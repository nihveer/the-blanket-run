# Data model, invariants and transactions

Source of truth for Phases 4-6. Code mirrors this: `shared/domain/*` (types, state machines, planner, invariant checker) and `shared/seed/demoData.ts`.

## 1. Entities

| Entity             | Key fields                                                                                                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CollectionPoint    | `pointId`, `name`, `areaLabel`, `lat`, `lng`                                                                                                                                                                                      |
| Shelter            | `shelterId`, `name`, `areaLabel`, `lat`, `lng` (aggregate data only, no resident data)                                                                                                                                            |
| Bundle             | `bundleId`, `label` (`B-301`), `pointId`, `itemType`, `quantity` (1-20), `status`, `claimId?`, `version`                                                                                                                          |
| ShelterNeed        | `needId`, `shelterId`, `itemType`, `priority`, `requested`, `reserved`, `fulfilled`, `remaining`, `isCancelled`, `note?`, `version`                                                                                               |
| Claim ("run")      | `claimId`, `bundleId`, `pointId`, `needId`, `shelterId`, `itemType`, `quantity`, `volunteerId` (Cognito `sub`), `volunteerName` (first name), `status`, `reviewReason?`, `originalNeedId?`, `isSimulation`, timestamps, `version` |
| ActivityEvent      | `eventId`, `type`, `actorName`, `actorRole`, `entityIds`, `summary`, `occurredAt` (append-only)                                                                                                                                   |
| Idempotency record | `volunteerId`, `key`, `requestHash`, `claimId`, `expiresAt` (+48 h TTL)                                                                                                                                                           |

Item types: `BLANKET`, `JACKET_ADULT`, `JACKET_CHILD`. Priorities: `URGENT` (rank 1), `HIGH` (2), `NORMAL` (3).

**Claimable unit = one indivisible bundle.** A claim takes a whole bundle, so "the same bundle claimed twice" is a single, easy-to-explain race. Rejected alternative: a quantity pool, where two volunteers could each take part of a pile and the race is harder to demonstrate.

## 2. Accounting invariants (enforced server-side on every write)

For every shelter need:

```
requested, reserved, fulfilled, remaining  are integers >= 0
remaining = requested - fulfilled - reserved
reserved  = sum of quantity of attached claims in CLAIMED or PICKED_UP
fulfilled = sum of quantity of attached claims in DELIVERED
```

`remaining` is **stored**, not derived, because DynamoDB condition expressions cannot do arithmetic (`requested - fulfilled - reserved >= :q` is invalid). Every mutation updates `reserved`, `fulfilled` or `requested` and `remaining` in the same `UpdateExpression`, and claims condition on `remaining >= :q`.

Claims in `NEEDS_REVIEW` are **detached**: they do not count toward `reserved`. Detaching never makes `remaining` negative.

For every bundle: at most one active claim (CLAIMED, PICKED_UP or NEEDS_REVIEW), and `status`/`claimId` agree with it:

| Bundle status      | Claim it points at        |
| ------------------ | ------------------------- |
| AVAILABLE, RETIRED | none (`claimId` absent)   |
| RESERVED           | CLAIMED                   |
| IN_TRANSIT         | PICKED_UP or NEEDS_REVIEW |
| DELIVERED          | DELIVERED                 |

`checkInvariants()` in `shared/domain/checkInvariants.ts` verifies all of this. It runs in unit tests, after seeding, and after every integration test.

Derived need status (computed on read, never stored): `CANCELLED` if `isCancelled`; else `FULFILLED` if `requested > 0 && fulfilled >= requested`; else `IN_PROGRESS` if `fulfilled + reserved > 0`; else `OPEN`.

## 3. State machines

Code: `shared/domain/stateMachines.ts`. Anything not listed is rejected with `409 INVALID_TRANSITION`.

### Claim

| From         | To            | Trigger                               | Actor                                      |
| ------------ | ------------- | ------------------------------------- | ------------------------------------------ |
| (none)       | CLAIMED       | claim                                 | volunteer                                  |
| CLAIMED      | PICKED_UP     | pickup                                | claim owner                                |
| CLAIMED      | RELEASED      | release                               | claim owner or coordinator                 |
| CLAIMED      | AUTO_RELEASED | need reduced or cancelled             | system, inside the coordinator's need edit |
| PICKED_UP    | DELIVERED     | deliver                               | claim owner                                |
| PICKED_UP    | NEEDS_REVIEW  | need reduced or cancelled             | system                                     |
| NEEDS_REVIEW | PICKED_UP     | redirect to another need (or restore) | claim owner or coordinator                 |
| NEEDS_REVIEW | RETURNED      | return goods to the collection point  | claim owner or coordinator                 |

Terminal: DELIVERED, RELEASED, AUTO_RELEASED, RETURNED.

### Bundle

`AVAILABLE -> RESERVED` (claim) · `RESERVED -> AVAILABLE` (release) · `RESERVED -> IN_TRANSIT` (pickup) · `IN_TRANSIT -> DELIVERED` (deliver) · `IN_TRANSIT -> AVAILABLE` (returned) · `AVAILABLE -> RETIRED` (coordinator). Bundle status always changes in the **same transaction** as its claim.

## 4. DynamoDB single-table design

Table: one table, `PAY_PER_REQUEST`. Keys `PK` (S) and `SK` (S). Three GSIs (`GSI1`, `GSI2`, `GSI3`, each with `GSInPK`/`GSInSK`, projection ALL). TTL attribute `expiresAt` is used only to clean up idempotency records and is never relied on for correctness.

| Entity          | PK                  | SK     | GSI1                                       | GSI2                                                                                | GSI3                                                                                                |
| --------------- | ------------------- | ------ | ------------------------------------------ | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| CollectionPoint | `POINT#<id>`        | `META` | `POINTS` / name                            | none                                                                                | none                                                                                                |
| Shelter         | `SHELTER#<id>`      | `META` | `SHELTERS` / name                          | none                                                                                | none                                                                                                |
| Bundle          | `BUNDLE#<id>`       | `META` | `POINT#<pointId>` / `BUNDLE#<label>`       | **sparse**, only while AVAILABLE: `AVAIL#<itemType>` / `<pointId>#<label>`          | none                                                                                                |
| ShelterNeed     | `NEED#<id>`         | `META` | `SHELTER#<shelterId>` / `NEED#<createdAt>` | **sparse**, only while not cancelled: `ACTIVE_NEEDS` / `<priorityRank>#<createdAt>` | none                                                                                                |
| Claim           | `CLAIM#<id>`        | `META` | `VOLUNTEER#<sub>` / `CLAIM#<createdAt>`    | `NEED#<needId>` / `CLAIM#<createdAt>`                                               | **sparse**, only while CLAIMED, PICKED_UP or NEEDS_REVIEW: `ACTIVE_CLAIMS` / `<status>#<createdAt>` |
| ActivityEvent   | `ACT#<id>`          | `META` | `FEED` / `<occurredAt>#<id>`               | `ENTITY#<claimId or needId>` / `<occurredAt>`                                       | none                                                                                                |
| Idempotency     | `IDEMP#<sub>#<key>` | `META` | none                                       | none                                                                                | none                                                                                                |

Sparse-index mechanics: set the GSI attributes when an item enters the state, and `REMOVE` them in the same `UpdateExpression` when it leaves. "Available" literally is index membership.

### Access patterns (no scans in user flows)

| #   | Pattern                          | Query                                                            |
| --- | -------------------------------- | ---------------------------------------------------------------- |
| 1   | List collection points           | GSI1 `POINTS`                                                    |
| 2   | Bundles at a point               | GSI1 `POINT#<id>`                                                |
| 3   | Available bundles of a type      | GSI2 `AVAIL#<type>`                                              |
| 4   | List shelters                    | GSI1 `SHELTERS`                                                  |
| 5   | Needs of a shelter               | GSI1 `SHELTER#<id>`                                              |
| 6   | Active needs by priority         | GSI2 `ACTIVE_NEEDS`                                              |
| 7   | My runs                          | GSI1 `VOLUNTEER#<sub>`                                           |
| 8   | Claims attached to a need        | GSI2 `NEED#<id>`                                                 |
| 9   | Coordinator board / review queue | GSI3 `ACTIVE_CLAIMS` (`begins_with NEEDS_REVIEW#` for the queue) |
| 10  | Activity feed                    | GSI1 `FEED`, newest first, with `Limit` and a cursor             |
| 11  | One run's timeline               | GSI2 `ENTITY#<claimId>`                                          |
| 12  | Any entity by id                 | `GetItem` on `PK`, `SK = META` (strongly consistent)             |

The only scan is the guarded demo reset, a bounded delete of a table that holds fewer than 200 items. It is coordinator-only, requires `DEMO_MODE`, and needs a typed confirmation.

### Consistency notes

- GSIs are eventually consistent, so a list can lag a write by about a second. **Correctness never depends on a GSI read.** Every guarantee comes from conditions on base-table items inside transactions.
- Key strings are built in exactly one place (`amplify/functions/api/src/keys.ts`, Phase 4).
- Hot keys such as `ACTIVE_NEEDS` are fine at demo scale. At real scale they would be sharded. This is a documented limitation.

## 5. Transactions

Rules for every write: `TransactWriteCommand` with `ReturnValuesOnConditionCheckFailure: 'ALL_OLD'`; map `TransactionCanceledException.CancellationReasons[i]` to a domain error **by index**, re-reading the item when the reason is ambiguous; server timestamps only; increment `version`; append an `ActivityEvent` in the same transaction; never surface raw AWS errors.

### Claim (`POST /claims`)

Pre-checks (strong reads, used only for helpful errors): bundle and need exist, item types match, `bundle.quantity <= need.remaining`. Then one transaction of five items:

1. **Bundle**: `SET status=RESERVED, claimId=:c, version=version+1 REMOVE GSI2PK, GSI2SK`; condition `status = :AVAILABLE AND itemType = :t`.
2. **Need**: `SET reserved=reserved+:q, remaining=remaining-:q, version=version+1`; condition `isCancelled = :false AND itemType = :t AND remaining >= :q`.
3. **Claim**: `Put` with status CLAIMED and GSI3 set; condition `attribute_not_exists(PK)`.
4. **Idempotency**: `Put` with `requestHash = sha256(bundleId|needId)`; condition `attribute_not_exists(PK)`.
5. **ActivityEvent**: `CLAIM_CREATED`.

Cancellation mapping: item 0 -> `409 BUNDLE_NOT_AVAILABLE`; item 1 -> re-read the need, cancelled gives `409 NEED_NOT_ACTIVE`, otherwise `409 NEED_CAPACITY_EXCEEDED`; item 2 -> retry once with a new id; item 3 -> same `requestHash` returns the original claim (200, `idempotentReplay`), a different hash gives `409 IDEMPOTENCY_KEY_REUSED`. After a 409 from item 0 or 1, a best-effort, non-transactional `CLAIM_REJECTED` event is written (labelled as such in code).

### Release, pickup, deliver, return, redirect

| Operation               | Claim                                                   | Bundle                            | Need                                                                                  |
| ----------------------- | ------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------- |
| Release (before pickup) | CLAIMED -> RELEASED, drop GSI3                          | RESERVED -> AVAILABLE, set GSI2   | `reserved-=q, remaining+=q` (cond `reserved >= q`)                                    |
| Pickup                  | CLAIMED -> PICKED_UP, set `pickedUpAt` (cond owner)     | RESERVED -> IN_TRANSIT            | none                                                                                  |
| Deliver                 | PICKED_UP -> DELIVERED, drop GSI3 (cond owner)          | IN_TRANSIT -> DELIVERED           | `reserved-=q, fulfilled+=q` (cond `reserved >= q`; `remaining` unchanged)             |
| Return to point         | NEEDS_REVIEW -> RETURNED, drop GSI3                     | IN_TRANSIT -> AVAILABLE, set GSI2 | none (already detached)                                                               |
| Redirect                | NEEDS_REVIEW -> PICKED_UP, set new `needId`/`shelterId` | none                              | target: `reserved+=q, remaining-=q` (cond not cancelled, same type, `remaining >= q`) |

Deliver is idempotent: if the condition fails and a re-read shows the claim already DELIVERED by the same volunteer, the call returns 200 `alreadyProcessed` and `fulfilled` is never added twice.

### Need edit or cancel (`PATCH /needs/{id}`): the hard part

1. Strong-read the need and its attached active claims (GSI2 `NEED#<id>`, then `GetItem` each).
2. `planNeedChange()` (`shared/domain/needPlanner.ts`, pure and unit-tested) produces the plan:
   - New target = `cancel ? fulfilled : requested`. Below `fulfilled` -> `400 NEED_BELOW_DELIVERED` with the minimum.
   - `excess = fulfilled + reserved - target`. If `excess <= 0`, no claim is touched.
   - Otherwise detach claims until the detached quantity covers `excess`: **CLAIMED newest first, then PICKED_UP newest first**, so as few in-transit volunteers as possible are disturbed.
   - CLAIMED runs are **auto-released** (AUTO_RELEASED, bundle back to AVAILABLE). Nothing physical moved, so no human decision is needed.
   - PICKED_UP runs are **flagged** (NEEDS_REVIEW with a reason). Goods are in someone's car, so the system never auto-undoes physical movement.
   - Bundles are indivisible, so slightly more than `excess` may be detached. The surplus becomes open `remaining`.
3. With `dryRun`, return the plan (`before`, `after`, `autoReleased`, `flagged`) without writing. The coordinator UI previews this before confirming.
4. Otherwise one transaction: need update (condition `version = :expectedVersion`) plus, per auto-released claim, a claim and a bundle update (each conditioned on current status/claimId), plus, per flagged claim, a claim update (condition `status = PICKED_UP AND needId = :need`), plus the activity events. Limited to 100 transaction items, which is unreachable at demo scale.
5. Any condition failure -> `409 VERSION_CONFLICT`. The client reloads and re-previews.

## 6. Scenario policy

| #   | Scenario                                             | Behaviour                                                                                            |
| --- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| A   | Two volunteers claim the same bundle at once         | One transaction succeeds, the other gets `409 BUNDLE_NOT_AVAILABLE`                                  |
| B   | Two bundles compete for the last units of a need     | `remaining >= :q` lets only one through, the other gets `409 NEED_CAPACITY_EXCEEDED`                 |
| C   | Double-click or network retry                        | Same `idempotencyKey` returns the original claim (200), no duplicate reservation                     |
| D   | Need increases                                       | `remaining` grows, claims untouched                                                                  |
| E   | Need decreases but still covers delivered + reserved | Claims untouched                                                                                     |
| F   | Need decreases below delivered + reserved            | Planner auto-releases CLAIMED runs, flags PICKED_UP runs; coordinator sees a preview first           |
| G   | Need cancelled                                       | Like F with target = fulfilled; history preserved; leaves `ACTIVE_NEEDS`                             |
| H   | Volunteer mid-route when the need shrinks            | Run shows amber with Redirect (ranked compatible needs) or Return; deliver is blocked until resolved |
| I   | Pickup after an auto-release                         | `409 INVALID_TRANSITION`; the UI explains why                                                        |
| J   | Duplicate deliver                                    | Idempotent 200 `alreadyProcessed`                                                                    |
| K   | Need reduced below delivered                         | `400 NEED_BELOW_DELIVERED` with the minimum                                                          |
| L   | Two coordinators edit one need                       | `version` condition gives `409 VERSION_CONFLICT`                                                     |
| M   | Retire a reserved bundle                             | Condition fails: `409 INVALID_TRANSITION`                                                            |
| N   | Claim expiry                                         | None in the MVP; a coordinator can release any CLAIMED run. Future work: EventBridge Scheduler       |

## 7. Privacy and demo data

Shelter-level aggregates only; no resident data. Volunteers appear by first name only; emails are never returned. All seed organisations and people are fictional (`shared/seed/demoData.ts`), and areas are labelled "(fictional)".
