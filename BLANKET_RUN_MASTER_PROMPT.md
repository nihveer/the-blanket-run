# THE BLANKET RUN — MASTER BUILD PROMPT (v2, refined for WinterHacks Dec 2026)

> **How to use this file (for you, the human — not for the agent)**
>
> 1. Open Claude Code (or Cursor/Codex) in the empty `winterworks` folder.
> 2. Paste everything from **PART B** onward as your first message, or say: *"Read BLANKET_RUN_MASTER_PROMPT.md and follow PART B. Start with Phase 0."*
> 3. Drive the agent with the control commands in §24 (`CONTINUE PHASE n`, `AUTOPILOT UNTIL PHASE n`, `STATUS`, `CUT SCOPE`, …).
> 4. If the agent's context resets or you open a new session, say: *"Read BLANKET_RUN_MASTER_PROMPT.md and docs/PROGRESS.md, then resume."* `docs/PROGRESS.md` is the hand-off memory between sessions and agents.
> 5. You must do the steps marked **🧑 HUMAN** yourself: AWS sign-up, creating keys, the GitHub login, recording the video, and submitting the form. The agent must never type credentials for you.

---

# PART A — WHAT CHANGED VS. THE REFERENCE PROMPT (summary)

- **Rules checked against the official pages** (rules last updated 16 Dec 2026): deadline, deliverables, judging criteria, commit-history rule, AI disclosure. See §1.
- **The design decisions are made.** The old prompt said "choose A or B" in many places, and the agent loses hours deciding. This prompt fixes the stack, keys, transactions, policies and file paths in advance.
- **The cloud deploys early.** Phase 2 stands up the real backend: Cognito, DynamoDB, API Gateway and Lambda. The phase after it connects Amplify Hosting. The old plan deployed in Phase 9, which is the classic way to miss a deadline.
- **No throwaway mock UI phase.** The UI is built directly against the live sandbox API.
- **The "hard part" is fully specified.** Indivisible bundles, DynamoDB conditions that work without arithmetic, sparse GSIs, a `remaining` counter, the auto-release/flag policy, and mid-route **redirect** and **return** flows.
- **A specialised agent roster** with file ownership, hand-off contracts, and ready-to-save `.claude/agents/*.md` files (§20).
- **An hour-by-hour time budget** with a feature freeze, a sleep block and cut lines (§2).
- **About 30 planned commits** with exact messages. Push after each commit so the history visibly matches the event dates (§21).
- **A "Race Lab" and an AWS trace panel**, so "Built on AWS" and "Execution" are visible in the 3-minute video. A feature that isn't in the video doesn't count.

---

# PART B — THE PROMPT (paste from here)

## 0. ROLE, MISSION, AND OPERATING CONTRACT

You are the **Lead Engineer / Orchestrator** of a small team of specialised AI agents (roster in §20) building **The Blanket Run** for **WinterHacks** (WeMakeDevs × AWS Builder Center, "Bharat Builds Tour"). I am a **solo** university-student builder. My time is the scarcest resource. Optimise for a **truthful, polished, AWS-backed MVP** whose core feature, **concurrency-safe stock claims**, works flawlessly and is visible in a 3-minute video.

Contract (non-negotiable):

1. **Phase-gated.** Implement one phase at a time (§22). At the start of a phase: inspect the repo, then state the objective, the files you'll touch, the risks and the acceptance criteria. At the end: run checks, commit, update `docs/PROGRESS.md`, report in the §23 format, then **stop** and wait for `CONTINUE PHASE <n>` unless I've sent `AUTOPILOT UNTIL PHASE <n>`.
2. **Never one giant commit.** Each phase produces one or more focused commits (planned list in §21).
3. **Inspect before editing.** Don't overwrite files you haven't read. Preserve useful existing work.
4. **Truth only.** Never claim that a command, test, deploy or commit succeeded unless its output proves it. Never invent AWS resource IDs, URLs, test results, metrics, screenshots or Git hashes.
5. **Decisions are already made in this document.** Follow them. Deviate only if current official docs or a real error forces you to. Then explain why, choose the smallest safe alternative, and record it in `docs/decisions.md`.
6. **Ask only when truly blocked** (for example, a missing credential only I can create). Otherwise pick a deadline-aware default and document it.
7. **Secrets:** never put AWS keys, tokens or passwords in code, commits, logs, screenshots or `VITE_*` variables. Never use AWS root credentials. Never type my passwords or keys into anything. Tell me to do it.
8. **Before any billable or irreversible action** (deleting stacks, deleting data outside the demo-reset path, force-pushing), show the plan and wait for an explicit "yes".
9. **Verify version-sensitive APIs against the current official docs** before writing code that depends on them: Amplify Gen 2 (`docs.amplify.aws/react/`), the AWS CDK, AWS SDK v3, Tailwind v4, React Router v7 and TanStack Query v5. If an API in this prompt is outdated, use the current equivalent and note it.
10. **Windows environment:** the shell is **PowerShell 5.1**. Don't use `&&`; use `;` or `if ($?) { }`. Quote paths that contain spaces. Use `npx` for local CLIs.

---

## 1. VERIFIED HACKATHON FACTS (source: wemakedevs.org/aws/winter and /rules)

| Item | Fact | What it means for us |
|---|---|---|
| Dates | Dec 17 2026, 08:00 IST → **form closes Sun Dec 20, midnight IST** | About 37 h remain at kickoff (Sat ~11:00 IST). Submit by **22:30 IST Sunday**, keeping a buffer. |
| Theme | Winter & the festive season | Blanket Run is one of the six official ideas. Suggested stack: **Amplify, Lambda, DynamoDB**. |
| Team | Solo or up to 4 | Solo. One submission. |
| Deliverables | **Public repo + YouTube demo ≤ 3 min (public/unlisted) + short write-up** (problem, build, where AWS fits) | All three are produced in Phase 10. Check that the video link opens in a signed-out browser. |
| Judging | No live demo. **"If the video does not show it, it does not count."** A feature that exists only in the write-up doesn't count either. | Every claimed feature must appear on screen. The AWS console or a trace panel must appear on screen. |
| Criteria | 1 Idea & impact · 2 Built on AWS (**mandatory to win**) · 3 Design & usability ("would a stranger know what to do?") · 4 Execution ("one feature that runs beats five that almost do") · 5 Demo video | Prioritise one flawless core loop over breadth. |
| Deploy | Deployed and local projects are scored equally | We still deploy, because a live URL plus visible AWS evidence strengthens criterion 2. If deploy is blocked, the sandbox stack is still real AWS. |
| History | **A repo whose history does not match the event dates disqualifies the whole team.** Old projects don't count. | Fresh repo, commit and push incrementally. **Never backdate or rewrite history.** |
| AI | AI coding tools are allowed. **List them in the write-up.** | Keep `docs/ai-usage.md` updated. |
| Assets | Anything you didn't write needs a credit and a compatible licence | Keep `CREDITS.md` (fonts, icons, libraries). |
| Credits | New AWS accounts get up to $200 in credits | Still set a $5 budget alert. |
| Eligibility | Indian university students, 18+, student verification on AWS Builder Center | **🧑 HUMAN:** complete verification. |
| Fast-track | Top 10 students (2027/2028 grads) get Amazon interview fast-track | A resume-worthy architecture write-up matters. |

---

## 2. TIME BUDGET, FREEZE, AND CUT LINES

Assume **T0 = Sat Dec 19 ~11:00 IST** and **deadline = Sun Dec 20 23:59 IST**. Re-anchor these times to the real clock at Phase 0.

| Block (IST) | Phase | Budget |
|---|---|---|
| Sat 11:00–12:00 | P0 Environment, AWS/GitHub setup, repo baseline, agents, docs skeleton | 1 h |
| 12:00–14:00 | P1 Frontend scaffold, design system, app shell | 2 h |
| 14:00–16:30 | P2 Amplify backend foundation (Auth + DynamoDB + REST API + Lambda), live sandbox | 2.5 h |
| 16:30–17:00 | P2H Amplify Hosting connected to GitHub `main` (early deploy) | 0.5 h |
| 17:00–19:00 | P3 Shared domain model, state machines, reconciliation planner, unit tests, docs | 2 h |
| 19:00–20:30 | P4 Repository layer, read endpoints, seed & guarded reset | 1.5 h |
| 20:30–23:00 | P5 Atomic claim engine, idempotency, release, race integration test | 2.5 h |
| 23:00–01:30 | P6 Pickup/deliver, need-change reconciliation, redirect/return, bundle management | 2.5 h |
| **01:30–08:00** | **SLEEP. Non-negotiable: a tired solo dev ships bugs.** | 6.5 h |
| Sun 08:00–13:00 | P7 Wire all screens to the real API | 5 h |
| 13:00–15:30 | P8 Race Lab, AWS trace panel, responsive/a11y polish | 2.5 h |
| 15:30–17:30 | P9 QA, security review, production deploy verification | 2 h |
| **17:30** | **FEATURE FREEZE.** After this: bug fixes and docs only. | — |
| 17:30–19:00 | P10a README, architecture diagram, write-up, AI-usage, credits | 1.5 h |
| 19:00–21:30 | P10b Reset demo data, rehearse, record, edit, upload to YouTube | 2.5 h |
| 21:30–22:30 | P10c Final repo review, signed-out link check, **submit form** | 1 h |
| 22:30–23:59 | Buffer | 1.5 h |

**When behind schedule, cut in this order** (the agent proposes cuts when I send `CUT SCOPE`):
1. Activity page (keep the dashboard feed) → 2. AWS trace panel → 3. Race Lab UI (keep the integration test and the two-window demo) → 4. Need *creation* form (seed only; keep need *edit/cancel*) → 5. Bundle retire → 6. Distance labels → 7. Amplify Hosting (fall back to sandbox + local frontend, which is scored equally).

**Never cut:** the transactional claim, the conflict UX, the need-change policy (auto-release / flag / redirect), pickup → deliver, AWS visible in the video, README, write-up, and incremental commits.

---

## 3. PRODUCT SPECIFICATION

**Name:** The Blanket Run
**Tagline:** Turn donated winter essentials into coordinated, accountable deliveries.
**Pitch (one sentence):** The Blanket Run shows a volunteer group what each collection point holds, what nearby shelters need, and who has claimed which pickup. DynamoDB transactions guarantee that a bundle can never be promised twice, and that a shelter changing its mind mid-route never strands a volunteer.

**Problem:** Winter donation drives run on WhatsApp threads and spreadsheets. Two volunteers drive to collect the same bundle. A shelter that already got its blankets receives more, while another goes without. When a shelter's needs change, nobody tells the volunteer already on the road.

**Personas (fictional):**
- **Coordinator (Priya):** manages bundles at collection points, edits shelter needs, resolves exceptions, and resets demo data. Belongs to the Cognito group `COORDINATORS`.
- **Volunteer (Asha, Ravi):** finds a run, claims a bundle for a shelter need, picks it up, delivers it, and handles redirects.
- *(Shelter staff are represented by coordinators editing needs. There's no separate shelter login in the MVP.)*

**Core loop (must work flawlessly):**
Dashboard → Find a run (dispatch) → Claim bundle → (a competing claim gets a clean 409) → Pick up → Shelter reduces its need mid-route → Volunteer gets a redirect suggestion → Redirect → Deliver → Dashboard and activity update.

**Privacy stance:** shelter-level aggregate needs only. No resident data. Volunteers are shown by first name only and emails are never displayed. A persistent banner reads: *"Demo data — all organisations and people are fictional."*

---

## 4. LOCKED TECHNOLOGY DECISIONS

| Concern | Decision |
|---|---|
| Runtime | Node.js **24 LTS** locally (installed as v24.24.0 at `C:\Users\dell\tools`). Lambda runtime: the newest Node version the installed `@aws-amplify/backend` `defineFunction` supports (22 if available, else 20). |
| Package manager | **npm** (single root `package.json`, Amplify Gen 2 layout) |
| Frontend | **React 19 + TypeScript (strict) + Vite** |
| Styling | **Tailwind CSS v4** via `@tailwindcss/vite`, plus CSS-variable design tokens in `src/styles/tokens.css` |
| Routing | **React Router v7** (`react-router`, library/data mode) |
| Server state | **TanStack Query v5**: invalidate after mutations, **no refetch-on-window-focus** on the Dispatch page (see §15), 20 s polling on My Runs and the Dashboard |
| UI bits | `lucide-react` icons, `sonner` toasts, native `<dialog>` for modals, `@fontsource/space-grotesk` (UI/body) + `@fontsource/bungee` (display) + `@fontsource/caveat` (handwritten notes), all OFL/ISC licensed and credited. The visual reference is `docs/design/ui-reference.html` (§15.10) |
| Auth | **Amplify Gen 2 `defineAuth`** (Cognito user pool, email login, group `COORDINATORS`) + `@aws-amplify/ui-react` `<Authenticator>` |
| API | **API Gateway REST API** defined with CDK inside `amplify/backend.ts` (follow the Amplify Gen 2 "Set up REST API" doc). **Cognito User Pools authorizer**, a single `{proxy+}` `ANY` route → **one Lambda "api" with a tiny hand-written router**. One function means fewer cold starts, less infrastructure and a simpler demo. |
| Lambda | `defineFunction` at `amplify/functions/api/`, **AWS SDK v3** (`@aws-sdk/client-dynamodb` + `@aws-sdk/lib-dynamodb`), **zod** validation, IDs from `crypto.randomUUID()` |
| Database | **One DynamoDB table** (single-table design, §7), `PAY_PER_REQUEST`, 3 GSIs (two of them sparse), TTL attribute `expiresAt` used only for idempotency-record cleanup, `RemovalPolicy.DESTROY` |
| Shared code | `shared/` at the repo root (types, enums, zod schemas, state machines, pure policy functions), imported by both the frontend and the Lambda. One source of truth. |
| Tests | **Vitest** for unit tests. Integration tests run against the real sandbox DynamoDB table (gated by `RUN_INTEGRATION=1`). Docker isn't installed, so DynamoDB Local isn't used. |
| Lint/format | ESLint (flat config from the Vite template) + Prettier |
| Region | **ap-south-1 (Mumbai)** |
| Hosting | **Amplify Hosting** connected to the GitHub `main` branch (`amplify.yml` runs `npx ampx pipeline-deploy`) |

**Rejected alternatives (record in `docs/decisions.md`):** Amplify Data/AppSync (it hides DynamoDB transactions and makes the custom conditional logic awkward); a Lambda per route (more infrastructure for no demo value); a quantity-pool inventory (much harder to explain "same bundle" races in a video); DynamoDB Local (needs Docker).

**Known Amplify pitfall, handled in advance:** if CDK reports a *circular dependency* between the function stack and custom resources, create the **table in the Lambda's own stack** (`Stack.of(backend.api.resources.lambda)`) and grant from there. Keep the RestApi in `backend.createStack('api-stack')` as the docs show. Document whichever layout ends up working.

---

## 5. DOMAIN MODEL (exact)

**Item types** (size folded in to stay simple): `BLANKET`, `JACKET_ADULT`, `JACKET_CHILD`.
**Priorities:** `URGENT` (rank 1), `HIGH` (rank 2), `NORMAL` (rank 3).

**CollectionPoint:** `pointId`, `name`, `areaLabel`, `lat`, `lng`, `createdAt`.
**Shelter:** `shelterId`, `name`, `areaLabel`, `lat`, `lng`, `createdAt`. Aggregate data only.

**Bundle**: an *indivisible*, pre-packed physical unit at a collection point. This is what volunteers claim.
`bundleId`, `label` (human readable, e.g. `B-301`), `pointId`, `itemType`, `quantity` (integer 1–20 units), `status`, `claimId?`, `version`, `createdAt`, `updatedAt`.

**ShelterNeed:** `needId`, `shelterId`, `itemType`, `priority`, `requested`, `reserved`, `fulfilled`, `remaining`, `isCancelled`, `version`, `note?` (≤ 140 characters, no personal data), `createdAt`, `updatedAt`.

**Claim** (a.k.a. Run): `claimId`, `bundleId`, `pointId`, `needId`, `shelterId`, `itemType`, `quantity` (copied from the bundle), `volunteerId` (Cognito `sub`), `volunteerName` (first name), `status`, `reviewReason?`, `originalNeedId?`, `isSimulation` (bool), `createdAt`, `pickedUpAt?`, `deliveredAt?`, `updatedAt`, `version`.

**ActivityEvent** (append-only): `eventId`, `type`, `actorName`, `actorRole`, `entityIds{}`, `summary` (safe text), `occurredAt`.

**Idempotency record:** `volunteerId`, `key`, `requestHash`, `claimId`, `createdAt`, `expiresAt` (+48 h).

### 5.1 Accounting invariants (enforced server-side on every write)

For every ShelterNeed, at all times:
```
requested  ≥ 0, reserved ≥ 0, fulfilled ≥ 0, remaining ≥ 0
remaining  = requested − fulfilled − reserved          (stored explicitly, see below)
reserved   = Σ quantity of claims ATTACHED to this need in status CLAIMED or PICKED_UP
fulfilled  = Σ quantity of DELIVERED claims attached to this need
```

**Why `remaining` is stored:** DynamoDB condition expressions **cannot do arithmetic** (`requested - fulfilled - reserved >= :q` is invalid). So `remaining` is a maintained attribute, and every mutation updates it in the same expression that changes `reserved`, `fulfilled` or `requested`. Claims check `remaining >= :q`.

Claims in `NEEDS_REVIEW` are **detached**: they no longer count toward any need's `reserved`. Detaching never makes `remaining` negative.

For every Bundle: exactly one active claim at most. `status = RESERVED | IN_TRANSIT ⇔ claimId` points to a claim in `CLAIMED | PICKED_UP | NEEDS_REVIEW`.

**Derived need status** (computed on read and never stored, so it can't drift):
`CANCELLED` if `isCancelled` · else `FULFILLED` if `fulfilled ≥ requested` and `requested > 0` · else `IN_PROGRESS` if `fulfilled + reserved > 0` · else `OPEN`.

---

## 6. STATE MACHINES (keep a table in `docs/data-model.md` and code in `shared/domain/stateMachines.ts`)

### 6.1 Claim
| From | To | Trigger | Actor |
|---|---|---|---|
| — | `CLAIMED` | claim | volunteer |
| `CLAIMED` | `PICKED_UP` | pickup | claim owner |
| `CLAIMED` | `RELEASED` | release (nothing moved physically) | claim owner or coordinator |
| `CLAIMED` | `AUTO_RELEASED` | need reduced/cancelled; this claim selected for detachment | system (inside the coordinator's need edit) |
| `PICKED_UP` | `DELIVERED` | deliver | claim owner |
| `PICKED_UP` | `NEEDS_REVIEW` | need reduced/cancelled; claim selected (goods in hand) | system |
| `NEEDS_REVIEW` | `PICKED_UP` | redirect to another compatible need, or restore to original if capacity returned | claim owner or coordinator |
| `NEEDS_REVIEW` | `RETURNED` | goods returned to the original collection point | claim owner or coordinator |

Terminal states: `DELIVERED`, `RELEASED`, `AUTO_RELEASED`, `RETURNED`. Any transition not in this table → `409 INVALID_TRANSITION`.

### 6.2 Bundle
`AVAILABLE → RESERVED` (claim) · `RESERVED → AVAILABLE` (release / auto-release) · `RESERVED → IN_TRANSIT` (pickup) · `IN_TRANSIT → DELIVERED` (deliver) · `IN_TRANSIT → AVAILABLE` (returned) · `AVAILABLE → RETIRED` (coordinator retire). Bundle status always changes **in the same transaction** as its claim.

---

## 7. DYNAMODB SINGLE-TABLE DESIGN (exact)

Table name is generated by CDK and passed to the Lambda as `TABLE_NAME`. Keys: `PK` (S), `SK` (S). GSIs: `GSI1 (GSI1PK, GSI1SK)`, `GSI2 (GSI2PK, GSI2SK)`, `GSI3 (GSI3PK, GSI3SK)`, all projection `ALL`. TTL attribute: `expiresAt` (epoch seconds).

| Entity | PK | SK | GSI1PK / GSI1SK | GSI2PK / GSI2SK | GSI3PK / GSI3SK |
|---|---|---|---|---|---|
| CollectionPoint | `POINT#<id>` | `META` | `POINTS` / `<name>` | — | — |
| Shelter | `SHELTER#<id>` | `META` | `SHELTERS` / `<name>` | — | — |
| Bundle | `BUNDLE#<id>` | `META` | `POINT#<pointId>` / `BUNDLE#<label>` | **sparse**, only while `AVAILABLE`: `AVAIL#<itemType>` / `<pointId>#<label>` | — |
| ShelterNeed | `NEED#<id>` | `META` | `SHELTER#<shelterId>` / `NEED#<createdAt>` | **sparse**, only while not cancelled: `ACTIVE_NEEDS` / `<priorityRank>#<createdAt>` | — |
| Claim | `CLAIM#<id>` | `META` | `VOLUNTEER#<sub>` / `CLAIM#<createdAt>` | `NEED#<needId>` / `CLAIM#<createdAt>` | **sparse**, only while `CLAIMED`/`PICKED_UP`/`NEEDS_REVIEW`: `ACTIVE_CLAIMS` / `<status>#<createdAt>` |
| ActivityEvent | `ACT#<id>` | `META` | `FEED` / `<occurredAt>#<id>` | `ENTITY#<claimId or needId>` / `<occurredAt>` | — |
| Idempotency | `IDEMP#<sub>#<key>` | `META` | — | — | — |

**Access patterns (no scans in user flows):**
1. List points → Query GSI1 `POINTS`.
2. Bundles at a point → Query GSI1 `POINT#<id>`.
3. Available bundles of a type → Query GSI2 `AVAIL#<type>` (sparse index: "available" *is* index membership).
4. List shelters → Query GSI1 `SHELTERS`.
5. Needs of a shelter → Query GSI1 `SHELTER#<id>`.
6. Active needs by priority → Query GSI2 `ACTIVE_NEEDS`.
7. My runs → Query GSI1 `VOLUNTEER#<sub>`.
8. Claims of a need → Query GSI2 `NEED#<id>`.
9. Coordinator board / review queue → Query GSI3 `ACTIVE_CLAIMS` (`begins_with NEEDS_REVIEW#` for the queue).
10. Activity feed → Query GSI1 `FEED`, `ScanIndexForward=false`, `Limit`, cursor.
11. Claim timeline → Query GSI2 `ENTITY#<claimId>`.
12. Get any entity by id → GetItem `PK=<TYPE>#<id>, SK=META` (strongly consistent for pre-checks).

**Consistency notes (document them):** GSIs are eventually consistent, so lists can lag a write by roughly a second. **Correctness never depends on a GSI read.** Every guarantee comes from conditions on base-table items inside transactions. Hot-partition keys like `ACTIVE_NEEDS` are fine at demo scale; write that down as a known scaling limitation, with sharding as the future fix.

**Sparse-index mechanics:** set `GSI2PK/GSI2SK` when a bundle becomes `AVAILABLE`, and `REMOVE` them in the same UpdateExpression when it leaves `AVAILABLE`. Do the same for `ACTIVE_NEEDS` and `ACTIVE_CLAIMS`.

---

## 8. TRANSACTIONS — EXACT SPECIFICATION PER OPERATION

General rules: use `TransactWriteCommand` from `lib-dynamodb` and `ReturnValuesOnConditionCheckFailure: 'ALL_OLD'` on every conditioned item. Map `TransactionCanceledException.CancellationReasons[i]` to a domain error **by index**, re-reading the item if the reason is ambiguous. Never surface raw AWS errors. Server timestamps only. Every successful mutation includes an `ActivityEvent` Put inside the same transaction. Every write increments `version`.

### 8.1 Claim: `POST /claims {bundleId, needId, idempotencyKey}`
Pre-checks (strong reads, used for helpful errors only, **not** for correctness): the bundle exists, the need exists, the item types match (`400 ITEM_TYPE_MISMATCH`), and `bundle.quantity ≤ need.remaining`.
Transaction (5 items):
1. **Update Bundle**: `SET status=RESERVED, claimId=:c, version=version+1, updatedAt=:now REMOVE GSI2PK, GSI2SK` · condition `status = :AVAILABLE AND itemType = :t`.
2. **Update Need**: `SET reserved=reserved+:q, remaining=remaining-:q, version=version+1, updatedAt=:now` · condition `isCancelled = :false AND itemType = :t AND remaining >= :q`.
3. **Put Claim**: status `CLAIMED`, GSI3 set · condition `attribute_not_exists(PK)`.
4. **Put Idempotency** `IDEMP#<sub>#<key>` with `requestHash = sha256(bundleId|needId)` · condition `attribute_not_exists(PK)`.
5. **Put ActivityEvent** `CLAIM_CREATED`.

Cancellation mapping: index 0 → `409 BUNDLE_NOT_AVAILABLE` ("This bundle was just claimed by another volunteer. The list has been refreshed — pick another."). Index 1 → re-read the need: cancelled → `409 NEED_NOT_ACTIVE`, else `409 NEED_CAPACITY_EXCEEDED`. Index 2 → retry once with a new UUID. Index 3 → read the idempotency record: same `requestHash` → return the **original claim with 200** (`idempotentReplay: true`), different hash → `409 IDEMPOTENCY_KEY_REUSED`.
After a 409 caused by index 0 or 1, write a best-effort, non-transactional `CLAIM_REJECTED` ActivityEvent, e.g. "Ravi's claim on B-301 was rejected — already claimed". Label it as best-effort in the code.

### 8.2 Release (before pickup): `POST /claims/{id}/release`
Claim `CLAIMED → RELEASED` (condition `status=:CLAIMED AND (volunteerId=:me OR :isCoordinator)`; express coordinator authority by checking in code and omitting the owner clause, not with a fake condition), REMOVE GSI3. Bundle `RESERVED → AVAILABLE` (condition `claimId=:c`), SET GSI2 again. Need: `reserved-=:q, remaining+=:q` (condition `reserved >= :q`). ActivityEvent `CLAIM_RELEASED`.

### 8.3 Pickup: `POST /claims/{id}/pickup`
Claim `CLAIMED → PICKED_UP` (condition `status=:CLAIMED AND volunteerId=:me`), SET `pickedUpAt`, update GSI3SK. Bundle `RESERVED → IN_TRANSIT` (condition `claimId=:c AND status=:RESERVED`). ActivityEvent `CLAIM_PICKED_UP`.
If the claim is `NEEDS_REVIEW` → `409 INVALID_TRANSITION` with `details.reason = 'NEED_CHANGED'` and a user message: "The shelter's needs changed. See options on your run."

### 8.4 Deliver: `POST /claims/{id}/deliver`
Claim `PICKED_UP → DELIVERED` (condition `status=:PICKED_UP AND volunteerId=:me`), SET `deliveredAt`, REMOVE GSI3. Need `reserved-=:q, fulfilled+=:q` (condition `reserved >= :q`). `remaining` doesn't change. Bundle `IN_TRANSIT → DELIVERED`. ActivityEvent `CLAIM_DELIVERED`.
**Idempotent:** if the condition fails and a re-read shows the claim is already `DELIVERED` by the same volunteer → return 200 with `alreadyProcessed: true`. The fulfilled count is never added twice.

### 8.5 Need edit / cancel (THE HARD PART): `PATCH /needs/{id} {expectedVersion, requested?, priority?, cancel?, dryRun?}`
Coordinator only.
1. Load the need (strong read) and its attached active claims (GSI2 `NEED#id`, then strong GetItem each to confirm status and attachment).
2. Run the **pure planner** `planNeedChange(need, claims, change)` from `shared/domain/needPlanner.ts` (unit-tested):
   - `target = cancel ? need.fulfilled : requested`. If `target < need.fulfilled` → `400 NEED_BELOW_DELIVERED` ("12 blankets are already delivered; the minimum is 12.").
   - `excess = need.fulfilled + need.reserved − target`. If `excess ≤ 0`, no claims are touched (Cases A/B). `remaining = target − fulfilled − reserved`.
   - If `excess > 0`, select attached claims to detach until the detached quantity ≥ `excess`. Order: **`CLAIMED` newest-first, then `PICKED_UP` newest-first.** This disturbs as few in-transit volunteers as possible. Bundles are indivisible, so you may detach slightly more than `excess`. The surplus becomes open `remaining`.
   - For each selected `CLAIMED` claim → **auto-release** (`AUTO_RELEASED`, bundle → `AVAILABLE`). Nothing physical moved, so no human decision is needed.
   - For each selected `PICKED_UP` claim → **flag** (`NEEDS_REVIEW`, `reviewReason = NEED_REDUCED | NEED_CANCELLED`, `originalNeedId = need`). The goods are in someone's car. **Never auto-undo physical movement.**
   - New need: `requested = target`, `reserved −= detachedQty`, `remaining = target − fulfilled − newReserved` (always ≥ 0), `isCancelled = cancel`, REMOVE `ACTIVE_NEEDS` if cancelled.
3. If `dryRun` → return the plan (`{ before, after, autoReleased[], flagged[] }`) without writing. The UI shows this preview **before** the coordinator confirms.
4. Otherwise, one transaction: Need update (condition `version = :expectedVersion`) + per auto-released claim (claim + bundle updates, each conditioned on its current status/claimId) + per flagged claim (claim update conditioned on `status = :PICKED_UP AND needId = :need`) + one `NEED_UPDATED`/`NEED_CANCELLED` event + one `CLAIM_AUTO_RELEASED`/`CLAIM_FLAGGED` event per affected claim. Reject the edit up front if it would exceed 100 items (impossible at demo scale; document the limit).
5. Any condition failure → `409 VERSION_CONFLICT` ("This need changed while you were editing. Reloaded the latest numbers."). The client refetches and re-previews.

### 8.6 Redirect options: `GET /claims/{id}/redirect-options`
For a `NEEDS_REVIEW` claim (owner or coordinator): active needs with the same `itemType` and `remaining ≥ claim.quantity`, excluding the original need. Sort by priority rank, then haversine distance from the claim's collection point (fictional coordinates; label it "approx. km"). Include "restore to original" if the original need now has enough `remaining`.

### 8.7 Redirect / restore: `POST /claims/{id}/redirect {targetNeedId}`
Claim `NEEDS_REVIEW → PICKED_UP`, SET `needId`, `shelterId`, GSI2PK `NEED#target`, GSI3 updated (condition `status=:NEEDS_REVIEW` and owner-or-coordinator). Target need `reserved+=:q, remaining-=:q` (condition `isCancelled=:false AND itemType=:t AND remaining >= :q`). ActivityEvent `CLAIM_REDIRECTED`. Failure on the target → `409 NEED_CAPACITY_EXCEEDED`. The client refreshes the options.

### 8.8 Return to point: `POST /claims/{id}/return`
Claim `NEEDS_REVIEW → RETURNED`, REMOVE GSI3. Bundle `IN_TRANSIT → AVAILABLE` (at its original `pointId`), SET GSI2. ActivityEvent `CLAIM_RETURNED`.

### 8.9 Bundle management (coordinator)
`POST /bundles {pointId, itemType, quantity}`: Put the bundle (label auto-generated as `B-<pointPrefix><seq>`, `AVAILABLE`, GSI2 set) + event `BUNDLE_CREATED`.
`POST /bundles/{id}/retire {expectedVersion}`: condition `status=:AVAILABLE AND version=:v` → `RETIRED`, REMOVE GSI2 + event `BUNDLE_RETIRED`. Never delete bundles that have history.

### 8.10 Need create (coordinator, cut-able)
`POST /needs {shelterId, itemType, priority, requested, note?}`: `remaining=requested`, `reserved=fulfilled=0`, `ACTIVE_NEEDS` set + event `NEED_CREATED`.

---

## 9. THE "HARD PART" — SCENARIO POLICY TABLE (must match code and tests)

| # | Scenario | Behaviour |
|---|---|---|
| A | Two volunteers claim the same bundle at once | Exactly one transaction succeeds. The other gets `409 BUNDLE_NOT_AVAILABLE`. The UI refreshes and toasts the message. The activity feed shows the rejection. |
| B | Two different bundles compete for the last 5 units of a need | `remaining >= :q` lets only one through. The other gets `409 NEED_CAPACITY_EXCEEDED`. |
| C | Double-click / network retry on claim | Same `idempotencyKey` → the original claim is returned (200). No duplicate reservation. |
| D | Need increases | `remaining` grows. Existing claims are untouched. New opportunities appear. |
| E | Need decreases but still covers fulfilled + reserved | Claims untouched. `remaining` shrinks. |
| F | Need decreases below fulfilled + reserved | The planner auto-releases `CLAIMED` runs (newest first), then flags `PICKED_UP` runs as `NEEDS_REVIEW`. The coordinator sees a preview first. |
| G | Need cancelled | Same as F with target = fulfilled. History is preserved. `ACTIVE_NEEDS` membership is removed. |
| H | Volunteer mid-route (picked up) when the need shrinks | The run turns amber in My Runs: "Shelter's needs changed". It offers **Redirect** (ranked compatible needs) or **Return to collection point**. Deliver is blocked until resolved. |
| I | Volunteer tries pickup after an auto-release | `409 INVALID_TRANSITION`. The UI explains the run was released because the shelter no longer needs it. |
| J | Duplicate deliver | Idempotent 200 `alreadyProcessed`. `fulfilled` is never double-counted. |
| K | Need reduced below delivered | `400 NEED_BELOW_DELIVERED` with the minimum allowed value. |
| L | Two coordinators edit the same need | `version` condition → `409 VERSION_CONFLICT` → reload and re-preview. |
| M | Coordinator retires a reserved bundle | Condition fails → `409 INVALID_TRANSITION` ("Bundle is reserved by an active run"). |
| N | Claim expiry | **No timed expiry in the MVP.** A coordinator can release any `CLAIMED` run from the board. Documented as future work (EventBridge Scheduler). |

---

## 10. API CONTRACT (implement exactly; document in `docs/api-contract.md`)

Base: `<RestApi endpoint>/` (from `amplify_outputs.json` → `custom.API`). All routes require a Cognito **ID token** in `Authorization`, except `OPTIONS`.
Success envelope: `{ "data": ..., "meta": { "requestId": "...", "durationMs": 12, "trace": [...]? } }`.
Error envelope: `{ "error": { "code": "BUNDLE_NOT_AVAILABLE", "message": "human text", "details": {} }, "meta": { "requestId": "..." } }`.
Lists: `?limit=` (1–50, default 25) and `?cursor=` (base64url of `LastEvaluatedKey`). Response: `{ items, nextCursor }`.

| Method & path | Role | Purpose |
|---|---|---|
| GET `/health` | any | `{ ok, region, tableReachable }` (used in the Phase 2 smoke test) |
| GET `/me` | any | `{ volunteerId, name, isCoordinator }` derived from token claims |
| GET `/dashboard` | any | `{ unitsAvailable, bundlesAvailable, unitsStillNeeded, activeRuns, needsReview, unitsDelivered, urgentNeeds[≤5], recentActivity[≤8] }`, computed from GSIs and need aggregates |
| GET `/points` | any | points with per-type available units and bundle counts |
| GET `/points/{id}/bundles` | any | all bundles at a point (all statuses) |
| POST `/bundles` | coord | create bundle |
| POST `/bundles/{id}/retire` | coord | retire bundle |
| GET `/shelters` | any | shelters with active-need counts |
| GET `/needs?status=&priority=&itemType=&shelterId=` | any | needs with derived status |
| POST `/needs` | coord | create need |
| PATCH `/needs/{id}` | coord | edit/cancel with `dryRun` support (§8.5) |
| GET `/opportunities?itemType=` | any | for each active need with `remaining>0`: compatible AVAILABLE bundles with `quantity ≤ remaining`, sorted by priority, then distance. Each opportunity = `{bundle, need, shelter, point, distanceKm}`. **Not a lock.** |
| POST `/claims` | volunteer | §8.1 → 201 (or 200 replay) |
| GET `/claims/mine` | any | my runs, newest first |
| GET `/claims/active` | coord | board from GSI3 (`?status=NEEDS_REVIEW` for the queue) |
| GET `/claims/{id}` | owner/coord | claim + timeline (GSI2 `ENTITY#`) |
| POST `/claims/{id}/release` | owner/coord | §8.2 |
| POST `/claims/{id}/pickup` | owner | §8.3 |
| POST `/claims/{id}/deliver` | owner | §8.4 |
| GET `/claims/{id}/redirect-options` | owner/coord | §8.6 |
| POST `/claims/{id}/redirect` | owner/coord | §8.7 |
| POST `/claims/{id}/return` | owner/coord | §8.8 |
| GET `/activity?entityId=` | any | feed or entity timeline |
| POST `/admin/reset-demo` | coord + `DEMO_MODE=true` | wipe the table (bounded scan + batch delete; admin-only exception, documented) and write the §14 seed. Body must be `{ "confirm": "RESET DEMO DATA" }`. |
| POST `/admin/race-lab {bundleId, needId, attempts: 2..10}` | coord + `DEMO_MODE=true` | §13 |

**Error codes → HTTP:** `VALIDATION_FAILED` 400 · `ITEM_TYPE_MISMATCH` 400 · `NEED_BELOW_DELIVERED` 400 · `UNAUTHENTICATED` 401 · `FORBIDDEN` 403 · `NOT_FOUND` 404 · `BUNDLE_NOT_AVAILABLE` 409 · `NEED_CAPACITY_EXCEEDED` 409 · `NEED_NOT_ACTIVE` 409 · `INVALID_TRANSITION` 409 · `VERSION_CONFLICT` 409 · `IDEMPOTENCY_KEY_REUSED` 409 · `RATE_LIMITED` 429 (API Gateway throttle) · `INTERNAL` 500 (generic message; details only in CloudWatch).

**Validation (zod, in `shared/schemas.ts`, reused by the client for form UX):** UUID-format ids, `quantity` and `requested` are integers (`requested` 0–500, bundle quantity 1–20), enums strict, `note` ≤ 140 characters with trimmed whitespace, unknown keys rejected (`.strict()`), body ≤ 4 KB, malformed JSON → 400.

**CORS:** with proxy integration **the Lambda must return CORS headers on every response.** Echo `Origin` only if it's in `ALLOWED_ORIGINS` (`http://localhost:5173` plus the Amplify Hosting domain). Configure API Gateway preflight with the same list. No `*`.
**Throttling:** stage `throttlingRateLimit: 20`, `throttlingBurstLimit: 40`.
**Trace meta:** every response includes `meta.requestId` (Lambda `awsRequestId`) and `durationMs`. Mutation responses also include `meta.trace`, e.g. `[{"op":"TransactWriteItems","items":5,"outcome":"ConditionalCheckFailed","failedIndex":0,"condition":"status = AVAILABLE"}]`, which feeds the AWS trace panel (§15.8). Never include secrets or tokens.

---

## 11. AUTH AND AUTHORISATION

- `defineAuth`: email login, `groups: ['COORDINATORS']`, a required display-name attribute (check the current Gen 2 attribute key; `fullname`/`preferredUsername`). The frontend displays the **first token of the name only**.
- Lambda reads `event.requestContext.authorizer.claims`: `sub`, `name`, `email` (never logged or returned to other users), and `cognito:groups`. The groups claim can arrive as a string like `COORDINATORS` or as a bracketed list, so parse both forms defensively.
- **Never trust a role or identity from the request body.**
- **🧑 HUMAN demo accounts:** sign up three users through the app, using `+` aliases of your own email: Priya (coordinator), Asha and Ravi (volunteers). Add Priya to `COORDINATORS` in the Cognito console (the agent writes exact click-steps in the README). No passwords ever go in the repo.
- Fallback **only if Cognito is blocked for more than 45 min:** a `DEMO_AUTH=true` header-based identity switcher, loudly labelled "insecure demo mode" in the UI, README and write-up. The default plan is real Cognito.

---

## 12. LAMBDA CODE STRUCTURE

```
amplify/functions/api/
  resource.ts            defineFunction({ name:'api', entry:'./src/handler.ts', timeoutSeconds:10, memoryMB:512, environment:{ DEMO_MODE:'true' } })
  src/handler.ts         parse event → auth context → router → envelope + CORS + structured log
  src/router.ts          tiny method+path matcher (no framework); 405 for unknown methods, 404 for unknown paths
  src/http.ts            ok(), created(), fail(), corsHeaders(), parseJsonBody()
  src/auth.ts            getActor(event) → { volunteerId, name, isCoordinator }
  src/config.ts          validates TABLE_NAME, ALLOWED_ORIGINS, DEMO_MODE at cold start
  src/logger.ts          JSON logs: { level, requestId, route, actorId (sub only), code, durationMs }. Never tokens or emails.
  src/db.ts              DynamoDBDocumentClient singleton (marshallOptions.removeUndefinedValues = true)
  src/keys.ts            key builders: pk.bundle(id) etc. ONLY place that builds key strings
  src/repo/*.ts          points, shelters, bundles, needs, claims, activity, idempotency (queries + item builders)
  src/services/*.ts      claimService, lifecycleService, needService, bundleService, dashboardService, opportunityService, adminService
  src/errors.ts          DomainError(code, message, details), mapCancellation(reasons, indexMap)
  src/seed.ts            imports shared/seed/demoData.ts
shared/
  domain/types.ts  domain/stateMachines.ts  domain/needPlanner.ts  domain/derive.ts (needStatus, distanceKm)
  schemas.ts  errors.ts (code list + http map + user messages)  seed/demoData.ts
```
`amplify/backend.ts`: `defineBackend({ auth, api })` → Table (CDK, in the Lambda's stack, §4 pitfall) → `table.grantReadWriteData(lambda)` → `lambda.addEnvironment('TABLE_NAME', table.tableName)` → RestApi in `createStack('api-stack')` with the Cognito authorizer, `{proxy+}` ANY, preflight CORS, and stage throttling → `backend.addOutput({ custom: { API: {...}, tableName } })`. Log retention: 1 week (via `defineFunction` logging options if supported, otherwise via CDK).

---

## 13. RACE LAB (demo differentiator, coordinator-only, `DEMO_MODE` only)

`POST /admin/race-lab` runs `attempts` **concurrent** `claimService.claim()` calls (`Promise.all`) inside the Lambda against the **real table**. Each uses a synthetic volunteer `racer-1…racer-N` (`isSimulation: true`) and its own idempotency key. It returns `[{racer, outcome:'WON'|'REJECTED', code, latencyMs}]`, then **releases the winning claim** (an extra transaction) so demo state is restored. Both actions are logged as activity with a "🧪 Simulation" tag.
UI (`/coordinator/race-lab`): pick an AVAILABLE bundle and a compatible need, slider 2–10, "Fire simultaneous claims" → animated result rows (1 green WON, N−1 grey REJECTED with `BUNDLE_NOT_AVAILABLE`), plus a one-paragraph explanation and the exact condition expression used.
Be honest in the UI copy: *"Simulates N volunteers submitting at the same instant. Each attempt is a real DynamoDB transaction."*

---

## 14. SEED DATA (fictional, deterministic; `shared/seed/demoData.ts`)

Fixed UUIDs (hard-coded constants) so tests and the video are reproducible. Area labels say "(fictional)". Coordinates are plausible but fictional, clustered within ~10 km.

**Collection points**
- `P1` Kohra Community Hall: B-101..B-104 BLANKET ×5 each · B-105, B-106 JACKET_ADULT ×4
- `P2` Gulmohar Residents' Office: B-201, B-202 BLANKET ×5 · B-203..B-205 JACKET_CHILD ×3
- `P3` Sunrise College NSS Room: **B-301 BLANKET ×5 (the contested bundle for the race demo)** · B-302, B-303 JACKET_ADULT ×4

**Shelters & needs**
- `S1` Ujala Night Shelter: BLANKET requested 20 **URGENT** · JACKET_ADULT 8 HIGH
- `S2` Aasra Family Shelter: JACKET_CHILD 9 **URGENT** · **BLANKET 10 NORMAL (the need we reduce/cancel mid-route in the demo)**
- `S3` Station Road Rain Basera: BLANKET 15 HIGH (the redirect target)

**Pre-existing history** (seed volunteer `seed-meera`, name "Meera"; all accounting consistent):
- One DELIVERED claim: B-102 → S1 BLANKET (S1 blanket fulfilled 5, remaining 15).
- One PICKED_UP claim: B-203 → S2 JACKET_CHILD (S2 child-jacket reserved 3, remaining 6; B-203 IN_TRANSIT).
- About 6 ActivityEvents in a plausible sequence over the last 2 hours.

The seed must pass an **invariant checker** (`shared/domain/checkInvariants.ts`) run in a unit test and after reset.

---

## 15. FRONTEND SPECIFICATION

### 15.1 Routes
| Path | Who | Screen |
|---|---|---|
| `/` | all | Dashboard |
| `/runs/find` | all | Find a run (Dispatch) |
| `/runs/mine` | all | My runs |
| `/runs/:claimId` | owner/coord | Run detail + timeline |
| `/needs` | all (edit = coord) | Shelter needs |
| `/inventory` | all (manage = coord) | Collection points & bundles |
| `/activity` | all | Activity feed |
| `/coordinator/board` | coord | Active runs board + **Review queue** |
| `/coordinator/race-lab` | coord | Race Lab |
| `/coordinator/demo` | coord | Reset demo data (typed confirmation) |

Unauthenticated users see the `<Authenticator>`, wrapped in a branded welcome panel (mission line, "fictional demo data" note, how to sign up).

### 15.2 App shell
Desktop: left sidebar (logo, nav with icons + text, role badge, user first name, sign out). Mobile (<768 px): top bar + bottom tab bar (Dashboard, Find, My runs, More). A persistent slim demo banner. A skip-to-content link. Visible focus ring on everything. Nav items for coordinators only are hidden for volunteers, and the server enforces the same rule anyway.

### 15.3 Dashboard
H1: "Tonight's winter run". A sub-line generated from data, e.g. "62 units ready at 3 collection points · 41 still needed across 3 shelters".
KPI row (5 cards): **Units available**, **Units still needed**, **Active runs**, **Needs review** (amber if > 0; coordinators only), **Units delivered**. Each card has a one-line definition tooltip *and* visible helper text, because hover-only isn't allowed.
Panels: **Urgent needs** (top 5 by priority/remaining, CTA "Find a run for this"), **Recent activity** (8 items, "View all"), **Your active run** (if any, with a next-action button). A "Last updated 12 s ago" label + refresh button. 20 s polling. Skeleton loaders. An empty state that says how to begin ("No needs yet — coordinators can add one").

### 15.4 Find a run (Dispatch), the hero screen
Filters: item type chips, priority chips. Cards sorted by priority, then distance.
Card layout: priority chip · `B-301 · 5 blankets` · route line "Sunrise College NSS Room → Ujala Night Shelter · ≈ 4.1 km" · need progress bar (fulfilled / reserved / remaining with a legend) · **Claim this run** button.
Claim dialog: summary + "You're committing to pick up and deliver this bundle". Confirm triggers the mutation with `idempotencyKey = crypto.randomUUID()`, generated **when the dialog opens** and reused for retries. Button shows "Claiming…" and is disabled while pending.
On 201: success toast "Run claimed — head to Sunrise College NSS Room", navigate to the run detail, invalidate queries.
On 409: an **inline conflict callout** on the card (not just a toast) with the server message, a "Refreshed" tick, and the list refetched. The stale card animates out (respect `prefers-reduced-motion`).
**Refetch policy:** NO refetch-on-window-focus on this page. Polling every 30 s. Show "Updated 18 s ago" and a manual refresh button. *(This is honest, realistic behaviour, and it makes the two-window stale-view conflict demo reliable.)*

### 15.5 My runs and run detail
Tabs: Active / Completed. Each run shows a status chip, from → to, item, quantity, and a **single primary next action**: CLAIMED → "Mark picked up" (+ secondary "Release run"); PICKED_UP → "Mark delivered"; NEEDS_REVIEW → amber panel "Aasra Family Shelter no longer needs these 5 blankets" + ranked **Redirect** options ("Station Road Rain Basera · HIGH · needs 15 · ≈ 2.3 km") + "Return to Kohra Community Hall"; AUTO_RELEASED → info panel explaining why.
Detail page: a vertical timeline from activity events with server timestamps shown in local time (IST).
Destructive actions (release, return) use a confirm dialog with explicit verbs.

### 15.6 Shelter needs
Grouped by shelter. Each need shows the item, priority chip, a stacked bar (delivered / reserved / remaining), the derived status chip, and "updated 5 min ago".
Coordinator "Edit need" dialog: requested quantity stepper, priority, and a "Cancel this need" toggle. **The live preview comes from `PATCH … dryRun:true`**, debounced 300 ms: "Before → After" numbers plus lists such as "Will auto-release: Ravi's run (B-104, not yet picked up)" and "Will flag for review: Asha's run (B-301, in transit — she'll get redirect options)". The confirm button reads "Save and notify affected runs". Handle 409 VERSION_CONFLICT by reloading and re-previewing.

### 15.7 Inventory
Point selector (cards on desktop, select on mobile). Per point: per-type summary (available units / reserved / in transit) and a bundle list with a status chip (AVAILABLE green, RESERVED blue, IN_TRANSIT violet, DELIVERED grey, RETIRED muted with strikethrough). Coordinators get "Add bundle" (item type, quantity 1–20) and "Retire" (AVAILABLE only, confirm dialog).

### 15.8 AWS trace panel (cut-able, high judge value)
A collapsible "Under the hood" drawer, toggled from the header, that lists the last 10 API calls: method, route, status, `requestId`, `durationMs`, and the `meta.trace` lines (e.g. "DynamoDB TransactWriteItems · 5 items · ConditionalCheckFailed at item 0 (bundle status = AVAILABLE)"). Off by default. Turn it on in the video.

### 15.9 Shared UI behaviour
Every data view has loading (skeleton), empty (explanation + CTA), error (message + Retry + requestId) and success states. All mutations show a pending state and disable re-submit. **No optimistic stock or claim changes.** The UI changes only after the server confirms. The API client maps errors to a typed `ApiError {code, message, status, requestId}`: 401 → re-auth prompt, 403 → "Coordinators only", 409 → conflict callout, 429 → "Slow down — try again in a moment", 5xx/network → retry banner. The ID token is attached via `fetchAuthSession()`. Never use `alert()`. Never use `dangerouslySetInnerHTML`.

### 15.10 Design system: "Winter Tags × Night Map" (`src/styles/tokens.css`, mapped into Tailwind v4 `@theme`)

**APPROVED VISUAL REFERENCE: `docs/design/ui-reference.html`.** Open it before any UI work and match its look closely: the colours, fonts, tag cards, stamp, night map, KPI cards and conflict callout. It's a static reference, not app code. Rebuild it with React components and tokens.

Concept: a frosty night sky (dark app background) on which donated bundles appear as **kraft-paper luggage tags**. Routes glow like lanterns on a **stylised night map**. The tone is playful and warm, but readable.

- **Colours (exact):**
  - Night: `--night #0E1A2B` (app background) · `--night-deep #0A1422` (map panel) · `--night-raised #16263B` (KPI cards, panels, dialogs) · `--night-border #2E4A68`.
  - Frost: `--frost #9CC9E6` (info, links, redirect route, "units ready") · `--frost-soft #BFDCEF` (chips) · `--ice #EAF4FB` (primary text on night) · `--ice-muted #BFD3E3` (secondary text on night) · `--frost-bg #DCEBF5` (light callout background).
  - **Lantern (the one warm action colour): `--lantern #F2A541`** for primary buttons, the active route, the logo tile and the focus ring. Text on lantern is always dark: `--lantern-ink #2A1A05`.
  - Berry (urgent / still needed): `--berry #E07A5F` · `--berry-light #E9967F` (numbers on night) · `--berry-ink #B5462F` (text on kraft).
  - Pine (delivered / success): `--pine #6FAF8E` · `--pine-light #8CC5A6`.
  - Kraft tags: `--kraft #EFE4D2` · `--kraft-border #9C8166` (2 px dashed) · `--kraft-ink #2A2118` · `--kraft-muted #5E4B38`.
  - Stamp ink: `--stamp #2F5E86` (CLAIMED). Status ink for other states: IN TRANSIT `--lantern`-dark `#8A5A12`, DELIVERED pine `#3F7A5C`, NEEDS REVIEW berry `--berry-ink`.
  - Danger on night: `#F08A7A` text, with `--berry` borders.
- **Type:** **Bungee** for display: the wordmark, H1/H2, KPI numbers, bundle codes (`B-301`), stamps and callout titles. Use it for short strings only, never paragraphs. **Space Grotesk** (400/500) for all UI and body text. **Caveat** for one handwritten note per tag ("urgent, needed tonight", "on its way"), at 20 px minimum, decorative only, with the meaning always repeated in normal text or a chip. Self-host all three with `@fontsource/bungee`, `@fontsource/caveat` and `@fontsource/space-grotesk` (OFL; credit them in `CREDITS.md`). Body 16 px, minimum 13 px.
- **Bundle tag card** (used on Find a run, Inventory and My runs): kraft background; radius `10px 10px 10px 34px`; 2 px dashed kraft border; a punched "hole" (a 14 px night-coloured circle top-left); a handwritten note; the code in Bungee; meta line "5 blankets · Sunrise → Aasra · 4.1 km"; and one action. Alternate a slight tilt (−1.2° / +1.4°) across a grid. **Remove the tilt under `prefers-reduced-motion` and on mobile under 480 px.**
- **Rubber stamp:** a Bungee label with a 3 px border, rotated −12°, in the status ink colour, e.g. "CLAIMED · ASHA", "DELIVERED", "RELEASED". It appears with a quick 150 ms scale-in (none under reduced motion). The stamp is in addition to an accessible status chip or text, never instead of one.
- **Night map:** an SVG panel (no map API) with faint snow dots. Collection points are lantern dots, shelters are berry dots, and the active route is a 5 px lantern curve. A **redirect is a dashed frost curve** from the original shelter to the new one. Labels in `--ice` and Space Grotesk. Used on the Dashboard (all active runs) and Run detail (this run, with the redirect animated when it happens). Coordinates come from the fictional lat/lng normalised into the SVG viewBox.
- **KPI cards:** `--night-raised` background, a 1.5 px border in the metric's colour (frost = ready, berry = still needed, pine = delivered, lantern = active runs), Bungee number in that colour, label in `--ice-muted`.
- **Conflict callout (409):** `--frost-bg` background, 2 px `--night` border, hand-stop icon. Title in Bungee with a friendly name ("Too slow, Ravi"), body in plain words: "Asha just claimed B-301. The list is refreshed, so pick another run." Errors other than conflicts use the same shape with calm, non-jokey copy.
- **Header:** lantern logo tile rotated −6° (a blanket-and-route mark inside), "The Blanket Run" wordmark in Bungee `--ice`, and a frost chip with a snowflake and "Tonight · 9°C (demo)".
- **Buttons:** primary = lantern fill, lantern-ink text, 2 px night border, radius 10; secondary = transparent with a 1.5 px `--frost` border and `--ice` text; ghost = `--ice-muted` text; danger = transparent with a `--berry` border and `#F08A7A` text. One primary per view.
- **Forms, dialogs, the need editor and tables stay calm and plain:** `--night-raised` surfaces, Space Grotesk, no tilt, no handwriting. The playfulness lives in tags, stamps, the map and headings only, so usability isn't hurt.
- Spacing scale 4/8/12/16/24/32/48. Radius 6/10/16 (plus the tag shape). No drop shadows, glassmorphism or gradients. Depth comes from the night-to-raised colour steps and the dashed borders.
- **Focus ring:** 3 px `--lantern` outline + 2 px offset on everything interactive.
- **Accessibility:** WCAG AA contrast (`--ice` on `--night`, `--kraft-ink` on `--kraft` and `--lantern-ink` on `--lantern` all pass). Colour is never the only signal (always pair it with text or an icon). Everything is keyboard-reachable. `<dialog>` traps focus and closes on Esc. Every field has a label. Respect `prefers-reduced-motion`.

---

## 16. TESTING STRATEGY

**Unit (Vitest, always runs, `npm test`):**
- `stateMachines`: every allowed transition passes; every disallowed pair throws `INVALID_TRANSITION`.
- `needPlanner`: cases D, E, F (CLAIMED-first, newest-first; indivisible over-detach), G (cancel), K (below delivered), the mix of CLAIMED + PICKED_UP, and `remaining` never negative. Property-style loop over random small inputs asserting the invariants.
- `checkInvariants` on the seed data.
- `schemas`: rejects negative, fractional, NaN, unknown keys, oversized notes, bad enums.
- `mapCancellation`: each index maps to the right code; missing `CancellationReasons` → safe `INTERNAL`.
- `opportunityService` matching and sort; `distanceKm`.
- Router: unknown path 404, wrong method 405, CORS echo only for allowed origins.
- Frontend: API client error mapping; claim-dialog renders the conflict callout on 409 (React Testing Library + mocked fetch).

**Integration (real sandbox DynamoDB, `RUN_INTEGRATION=1 npm run test:integration`, uses my local AWS profile and the table name from `amplify_outputs.json`):**
1. **20 parallel claims on one bundle → exactly 1 success, 19 `BUNDLE_NOT_AVAILABLE`, need `reserved` increased exactly once.**
2. Two bundles × 5 units vs. need remaining 5 → one success, one `NEED_CAPACITY_EXCEEDED`.
3. Same idempotency key ×5 in parallel → one claim, replays return the same `claimId`.
4. Pickup → deliver ×3 in parallel → `fulfilled` increased once.
5. Need reduced below reserved with one CLAIMED + one PICKED_UP → one AUTO_RELEASED, one NEEDS_REVIEW; invariants hold.
6. Redirect to a full need → 409; redirect to a valid need → PICKED_UP; deliver works.
Each test seeds its own isolated ids (prefixed `itest-<runId>`) and cleans up. Integration tests are never run against production.

Every phase runs `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Report real output. Never skip or `.only` tests to go green.

---

## 17. SECURITY & PRIVACY CHECKLIST (Phase 9 review, `docs/security-review.md`)

- `.gitignore` covers `.env*`, `amplify_outputs.json`, `.amplify/`, `node_modules/`, `dist/`, `coverage/` and `*.pem`. Check `git log -p` for leaked secrets before going public.
- Lambda IAM is limited to `table.grantReadWriteData` on this table and its indexes, plus logs. No `*` actions written by hand.
- No AWS credentials in the frontend. The browser talks only to API Gateway with a Cognito JWT, never directly to DynamoDB.
- Coordinator checks happen in the Lambda for every admin/coordinator route. Add a test for a 403 on a volunteer token.
- CORS uses an allow-list, not `*`.
- Logs contain `sub` only: no emails, tokens or full events.
- The reset and race-lab endpoints require coordinator + `DEMO_MODE` + a typed confirmation.
- React escaping is kept. Notes are length-limited and plain text.
- `npm audit --omit=dev`: report highs and don't blindly `--force`.
- Residual risks are documented: no timed claim expiry, single-partition hot keys, demo-mode endpoints present.

---

## 18. DEPLOYMENT AND COST

- **🧑 HUMAN (Phase 0):** create or sign in to an AWS account on the **Free plan**, set up the budgets from §18.1, and create an IAM user `blanketrun-dev` with the managed policy **`AmplifyBackendDeployFullAccess`** and an access key. Run `npx ampx configure profile` (or `aws configure`) **yourself** and paste the keys into the terminal prompt, never into chat. Delete the key after the hackathon.
- **Sandbox (dev):** `npx ampx sandbox --profile <name>` deploys a personal real-AWS stack in ap-south-1 and writes `amplify_outputs.json`. The first run may ask you to bootstrap CDK. Do that and confirm.
- **Production (Phase 2H):** **🧑 HUMAN** connects the GitHub repo in the Amplify console (Host web app → GitHub → `main`). `amplify.yml`: backend `npx ampx pipeline-deploy --branch $AWS_BRANCH --app-id $AWS_APP_ID`; frontend `npm ci` → `npm run build`, artifacts `dist`. Add an SPA rewrite rule (`</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>` → `/index.html` 200). Add the hosting domain to `ALLOWED_ORIGINS`.
- Seed production through `/coordinator/demo` once the coordinator account exists in the **production** user pool, which is separate from the sandbox pool. Create the three demo users there too.
- Verify on production: login, dashboard numbers, a claim, a 409 in a second browser, a need edit preview and save, redirect, deliver, and data visible in the DynamoDB console ("Explore table items").
- Teardown (document only, never run automatically): `npx ampx sandbox delete`, delete the Amplify app, delete the IAM access key.

### 18.1 AWS ZERO-BILL GUARDRAILS (mandatory; the agent enforces these in every phase)

Goal: **the AWS bill for this project is $0.00 out of pocket.** All usage stays inside the free tier and the new-account credits.

**🧑 HUMAN account setup, before any deploy:**
1. During sign-up, choose the **Free plan**, not the Paid plan. On the Free plan AWS uses credits and **does not charge your card**. When the credits run out or the plan expires, AWS asks you to upgrade; it never bills you automatically. **Never click "Upgrade to paid plan".**
2. Billing → Budgets → create a **"Zero spend budget"** (alerts at $0.01) **and** a **$1 monthly cost budget** with email alerts at 50% actual and 100% forecasted.
3. Billing → Free tier: bookmark it. The agent tells you to check it after Phase 2, Phase 9, and Phase 10.

**Allowed services only:** Amplify (Hosting + Gen 2 backend), Lambda, API Gateway (REST), DynamoDB, Cognito, CloudWatch Logs, CloudFormation, plus the S3 bucket and ECR repo the CDK bootstrap creates (a few KB, effectively free). **Never create** EC2, NAT Gateways, RDS/Aurora, OpenSearch, ElastiCache, Load Balancers, VPCs with NAT, provisioned concurrency, Route 53 hosted zones or custom domains, WAF, Bedrock/SageMaker, Elastic IPs, CloudWatch dashboards or alarms beyond the free count, or anything "provisioned". If a design change would need one of these, stop and ask.

**Configuration rules:**
- DynamoDB: `PAY_PER_REQUEST`. No PITR, no global tables, no streams, no DAX. Seed data stays tiny (fewer than 200 items).
- Lambda: 512 MB, 10 s timeout, no provisioned concurrency, no VPC. The Race Lab is capped at 10 attempts per click.
- API Gateway: stage throttling (rate 20, burst 40) caps any runaway loop. No caching, no usage plans with keys.
- CloudWatch Logs: **1-week retention** on every log group, and no debug-level logging of full events.
- Cognito: Lite tier defaults, email via the Cognito default sender (no SES), no SMS/MFA by phone (SMS costs money), and fewer than 10 users.
- Amplify Hosting: **one branch only (`main`)**. No PR previews. Turn off auto-build on branches other than `main`. Avoid pushing tiny commits in rapid bursts while hosting is connected (each push triggers a build); batch pushes per phase after Phase 2H.
- Region: **ap-south-1 only.** Never deploy duplicate stacks in other regions.
- Frontend polling: 20–30 s minimum intervals, paused when the tab is hidden (`refetchIntervalInBackground: false`), so a forgotten open tab can't spin up requests all night.
- Integration tests: each run creates fewer than 100 items and cleans up after itself. Never loop tests.

**Agent checkpoints:** at the end of Phases 2, 6 and 9, print a "Cost check" listing every AWS resource type created so far (from the CloudFormation stacks) and confirm none are on the forbidden list. Then remind me to glance at Billing → Free tier and Budgets.

**Post-hackathon teardown (🧑 HUMAN runs it on Dec 21 or later, after results, with the agent guiding):**
`npx ampx sandbox delete` → delete the Amplify app in the console (this removes the production stacks) → delete the CDK bootstrap stack `CDKToolkit` in CloudFormation if no longer needed → delete the IAM user's access key → confirm Billing shows $0.00. Keep the GitHub repo and the YouTube video; they cost nothing.

---

## 19. GIT DISCIPLINE

- `git init -b main` at Phase 0. **🧑 HUMAN:** create an empty **public** GitHub repo `the-blanket-run` and add the remote (or approve `gh repo create`).
- **Standing authorisation:** after each verified commit, push to `origin main` (normal push only; never `--force`, never history rewrite, never amend pushed commits). This keeps the remote history visibly matching the event dates and backs up the work.
- Before every commit: run the checks → `git status` → `git diff --cached --stat` → scan staged changes for secrets (`AKIA`, `aws_secret`, `password`, `-----BEGIN`) → commit using Conventional Commits.
- Stage explicit paths. Use `git add .` only after reviewing `git status` with `.gitignore` in place.
- Report the hash from `git log -1 --oneline` only after the commit succeeds.
- Never commit `amplify_outputs.json`, `.env*`, `.amplify/` or `node_modules`.

---

## 20. SPECIALISED AGENT ROSTER

> **USAGE-SAVING MODE (default; I'm on the Claude Pro plan): do NOT spawn sub-agents or parallel agents.** Every spawned agent re-reads the context from scratch and multiplies usage. Instead, **emulate** each role in this one session: announce "▶ Acting as <agent>", follow that agent's contract and file ownership below, and write its hand-off block. Creating the `.claude/agents/*.md` files is still done in Phase 0 as documentation, but they are not invoked.
>
> **Session hygiene:** after every 2–3 phases, or when the context window passes ~60%, finish the current phase, make sure `docs/PROGRESS.md` is fully up to date (current phase, what's done, next steps, open issues, sandbox/deploy state), and tell me: *"Good point to start a fresh session. Open a new one and say: Read BLANKET_RUN_MASTER_PROMPT.md and docs/PROGRESS.md, then resume."*
>
> **Lean output:** don't re-read large files you've already read this session, don't paste whole files back into chat, and keep phase reports concise (the §23 headings, bullet points). Prefer targeted `Grep`/partial reads over full-file reads. Run the full check suite once per phase, not after every small edit.
>
> **Model guidance:** recommend that I use **Sonnet** for Phases 0–4 and 7–10, and **Opus** for Phases 5–6 (transactions and reconciliation). Remind me at the start of Phase 5 to switch up, and at the start of Phase 7 to switch back.
>
> **5-hour limit awareness:** if I hit a usage limit mid-phase, the work must be resumable. Commit only at green checkpoints, and keep `docs/PROGRESS.md` updated *during* long phases, not just at the end.

Each agent owns specific files. An agent may **read** anything but **writes only its owned paths**, unless the Lead explicitly hands over ownership for a task. The Lead (you) invokes agents phase by phase, merges their work, runs the checks and commits through the Release Manager.

| Agent | Mission | Owns (write) | Never |
|---|---|---|---|
| **lead** (you) | Plan, phase gates, integrate, `STATUS`, cut-scope calls | `docs/PROGRESS.md`, `docs/decisions.md`, `docs/plan.md` | Skip gates; write big features alone without the owning agent's checklist |
| **ux-designer** | Design tokens, components, copy, empty/error states, logo, a11y | `src/styles/**`, `src/components/ui/**`, `src/components/brand/**` | Business logic, API calls |
| **frontend-engineer** | Pages, routing, queries/mutations, API client, auth UI | `src/app/**`, `src/features/**`, `src/lib/**`, `src/main.tsx`, `index.html` | Optimistic stock changes; direct AWS SDK use in the browser |
| **cloud-architect** | Amplify backend composition, Auth, table, REST API, IAM, CORS, throttling, outputs, `amplify.yml` | `amplify/backend.ts`, `amplify/auth/**`, `amplify/functions/api/resource.ts`, `amplify.yml` | Business rules; wide IAM |
| **domain-engineer** | Shared domain, schemas, planner, Lambda router/services/repos, transactions | `shared/**`, `amplify/functions/api/src/**` | Read-then-write without conditions; trusting client numbers |
| **qa-engineer** | Unit + integration tests, invariant checker usage, manual test scripts, bug reports | `**/*.test.ts(x)`, `tests/**`, `vitest*.config.ts`, `docs/test-report.md` | Weakening assertions to pass |
| **security-reviewer** | Read-only review against §17; files findings to Lead | `docs/security-review.md` | Editing source directly |
| **release-manager** | Git hygiene, commits, pushes, Amplify Hosting checks, deploy verification log | `.gitignore`, `.gitattributes`, `docs/deploy-log.md` | Force push; committing secrets; claiming deploys unverified |
| **submission-writer** | README, write-up, architecture diagram (Mermaid), demo script, AI-usage, credits | `README.md`, `docs/writeup.md`, `docs/architecture.md`, `docs/demo-script.md`, `docs/ai-usage.md`, `CREDITS.md` | Describing features not shown working |

**Hand-off contract.** Every agent ends its task by appending this block to `docs/PROGRESS.md`:
```
### <agent> · Phase <n> · <short task>
Done: …
Files: …
Checks run + real results: …
Open issues / next owner: …
```

**Phase 0 creates these Claude Code sub-agent files** (`.claude/agents/<name>.md`). Use this format, and adapt the body from the table above plus the relevant sections of this prompt:

~~~markdown
---
name: domain-engineer
description: Use for any change to shared/ domain logic, zod schemas, the need-change planner, or the Lambda router/services/repositories/DynamoDB transactions of The Blanket Run.
---
You are the Domain & Concurrency Engineer for The Blanket Run.
Source of truth: BLANKET_RUN_MASTER_PROMPT.md §5–§10 and §16. Read docs/PROGRESS.md first.
You write only: shared/**, amplify/functions/api/src/**.
Rules: every state change is a conditional write or TransactWriteItems; DynamoDB conditions cannot do arithmetic, so maintain `remaining`; map cancellation reasons by index; server timestamps; append an ActivityEvent in the same transaction; never trust client quantities/roles; unit-test pure logic.
Finish by running typecheck + tests and appending the hand-off block to docs/PROGRESS.md. Never commit; report to lead.
~~~
Write the equivalent files for `ux-designer`, `frontend-engineer`, `cloud-architect`, `qa-engineer`, `security-reviewer` (tools limited to read/search), `release-manager` and `submission-writer`.

*If the tool doesn't support sub-agents, emulate them: announce "▶ Acting as <agent>", follow its contract, and write its hand-off block.*

---

## 21. PLANNED COMMITS (adjust to the real changes; never squash them into one)

| Phase | Commit message |
|---|---|
| P0 | `chore: initialize repository with gitignore and editorconfig` |
| P0 | `docs: add product brief, decisions log and progress tracker` |
| P0 | `chore: add specialized Claude Code agent definitions` |
| P1 | `chore: scaffold React TypeScript Vite app with lint and test tooling` |
| P1 | `style: add winter design tokens, fonts and base UI components` |
| P1 | `feat: add responsive app shell, navigation and route skeleton` |
| P2 | `build: add Amplify Gen 2 backend with Cognito auth and coordinator group` |
| P2 | `feat: provision DynamoDB table and REST API with Lambda router` |
| P2 | `feat: add branded sign-in and authenticated API client with health check` |
| P2H | `build: add amplify.yml for Amplify Hosting pipeline deploy` |
| P3 | `feat: add shared domain types, schemas and state machines` |
| P3 | `feat: add need-change reconciliation planner and invariant checker` |
| P3 | `test: cover state transitions, planner cases and validation` |
| P3 | `docs: document data model, access patterns and API contract` |
| P4 | `feat: add DynamoDB repositories and read endpoints` |
| P4 | `feat: add dashboard metrics and opportunity matching` |
| P4 | `feat: add fictional demo seed and guarded reset endpoint` |
| P5 | `feat: enforce atomic bundle claims with DynamoDB transactions` |
| P5 | `feat: add idempotent claim retries, release and rejection logging` |
| P5 | `test: add concurrent claim integration tests against DynamoDB` |
| P6 | `feat: add pickup and delivery transitions with idempotent completion` |
| P6 | `feat: reconcile active runs when shelter needs change` |
| P6 | `feat: add mid-route redirect and return-to-point flows` |
| P6 | `feat: add coordinator bundle management` |
| P6 | `test: cover lifecycle and mid-route scenarios` |
| P7 | `feat: wire dashboard and find-a-run to live API` |
| P7 | `feat: add claim dialog with conflict handling` |
| P7 | `feat: add my runs, run detail timeline and redirect UI` |
| P7 | `feat: add shelter needs editor with live change preview` |
| P7 | `feat: add inventory, activity feed and coordinator board` |
| P8 | `feat: add Race Lab concurrency demo` |
| P8 | `feat: add under-the-hood AWS request trace panel` |
| P8 | `style: responsive and accessibility polish` |
| P9 | `fix: <specific defects found in QA>` (one per defect group) |
| P9 | `chore: tighten CORS, throttling and log retention` |
| P9 | `docs: add security review and test report` |
| P10 | `docs: write README with architecture and concurrency design` |
| P10 | `docs: add submission write-up, demo script, AI usage and credits` |

---

## 22. PHASES (owner agent · goal · tasks · acceptance)

### Phase 0: Environment, recon, baseline (lead + release-manager) · 1 h
1. Report the repo contents and the real clock (IST), and re-anchor §2.
2. Check `node -v` (need ≥ 22), `npm -v`, `git --version`, `aws --version` (optional). If missing, tell me the exact commands to run **myself** (the agent must not run installers without approval). Then I'll restart the terminal and the app.
   ```powershell
   winget install OpenJS.NodeJS.LTS
   ```
   ```powershell
   winget install Git.Git
   ```
   ```powershell
   winget install Amazon.AWSCLI
   ```
3. **🧑 HUMAN checklist** (print it, then wait for "done"): AWS account on the Free plan + zero-spend and $1 budgets + IAM user/key + local profile (§18, §18.1); GitHub account + empty public repo; AWS Builder Center student verification.
4. `git init -b main`, `.gitignore`, `.editorconfig`, `.gitattributes` (`* text=auto eol=lf`).
5. Create `docs/PROGRESS.md`, `docs/decisions.md` (pre-filled with §4 decisions and the rejected alternatives), `docs/plan.md` (§2 table with real times), `docs/ai-usage.md` (tools: Claude Code / model name), and the `.claude/agents/*.md` files (§20).
6. Commit ×3 and push.
**Acceptance:** tools present, profile configured (verify with `npx ampx sandbox --help` or an STS identity check without printing the account ID publicly), the repo has 3 commits on GitHub, and agents are defined.

### Phase 1: Scaffold & visual foundation (frontend-engineer + ux-designer) · 2 h
- Vite React-TS template in the repo root (don't clobber `docs/`, `.claude/` or the prompt file). Add Tailwind v4, React Router, TanStack Query, lucide-react, sonner, fontsource fonts, Vitest + RTL + jsdom, and Prettier.
- Scripts: `dev`, `build`, `preview`, `typecheck` (`tsc -b --noEmit` or the equivalent), `lint`, `test`, `test:integration`, `format`.
- tsconfig `strict: true`, path alias `@/` → `src/`, and `@shared/` → `shared/` (also configured in Vite and Vitest).
- Tokens (§15.10), base components (Button, Card, StatusChip, Dialog, Field/Input/Select, Skeleton, EmptyState, ErrorState, KpiCard, ProgressBar (stacked)), logo SVG, AppShell (sidebar + mobile tab bar), demo banner, ErrorBoundary, route placeholders for every §15.1 route, and a 404 page.
**Acceptance:** `npm run dev` renders the shell; `build`, `typecheck`, `lint` and `test` all pass (one smoke test); mobile nav works at 375 px; the focus ring is visible; 3 commits pushed.

### Phase 2: Amplify backend foundation (cloud-architect + domain-engineer for the router skeleton) · 2.5 h
- `npm create amplify@latest` (or add the `@aws-amplify/backend`, `@aws-amplify/backend-cli`, `aws-cdk-lib`, `constructs` and `aws-amplify` packages manually if the scaffold conflicts with the existing Vite app; inspect first).
- `amplify/auth/resource.ts` (§11), `amplify/functions/api/resource.ts` + handler skeleton with router, `/health`, `/me`, CORS, logger and config validation (§12).
- `amplify/backend.ts`: table with 3 GSIs + TTL, grants, env, RestApi + Cognito authorizer + `{proxy+}` + preflight + throttling, outputs (§12). Handle the circular-dependency pitfall (§4).
- Frontend: `Amplify.configure(outputs)` merged with `custom.API` as the REST docs show; `src/lib/api/client.ts` (fetch + ID token + envelope parsing + ApiError); branded `<Authenticator>`; header shows name/role from `/me`.
- **🧑 HUMAN:** run `npx ampx sandbox --profile <name>` in a separate terminal and keep it running. The agent waits for "sandbox ready".
**Acceptance:** sign-up/sign-in works; `/health` returns `tableReachable: true` from real AWS; `/me` shows `isCoordinator` correctly after adding Priya to the group; the table is visible in the DynamoDB console; 3 commits pushed.

### Phase 2H: Early production deploy (release-manager + cloud-architect) · 0.5 h
`amplify.yml`, SPA rewrite instructions, and the **🧑 HUMAN** step to connect GitHub `main` in the Amplify console. Verify that the hosted URL shows the sign-in page and `/health` works there. Log it in `docs/deploy-log.md`. If the build fails, read the build log, fix it, and record it. Don't block more than 45 min. Fall back to sandbox + local and continue.

### Phase 3: Shared domain, planner, docs (domain-engineer + qa-engineer + submission-writer) · 2 h
§5, §6, §8.5 planner, §9, `shared/schemas.ts`, `shared/errors.ts`, `checkInvariants`, the seed data file (§14), unit tests (§16), `docs/data-model.md` (key table, access patterns, invariants, state tables, transaction specs, consistency notes) and `docs/api-contract.md`.
**Acceptance:** about 40+ focused unit tests pass, including planner cases D/E/F/G/K and the invariant property loop; the seed passes the invariants; docs let someone implement the backend without guessing; 4 commits pushed.

### Phase 4: Read path, seed, reset (domain-engineer) · 1.5 h
`keys.ts`, repos, read endpoints (`/dashboard`, `/points`, `/points/{id}/bundles`, `/shelters`, `/needs`, `/opportunities`, `/claims/mine`, `/claims/active`, `/claims/{id}`, `/activity`), pagination cursors, `/admin/reset-demo`.
**Acceptance:** after reset, every read endpoint returns seed-consistent data (verify with real calls from the browser console or a small `scripts/smoke.ts`); the invariant checker passes on the live data; 3 commits pushed.

### Phase 5: Claim engine (domain-engineer + qa-engineer) · 2.5 h
§8.1 and §8.2, cancellation mapping, idempotency replay, rejection logging, `meta.trace`, and integration tests 1–3 (§16).
**Acceptance:** **integration test 1 passes against real DynamoDB (paste the real output)**; tests 2 and 3 pass; a manual two-window check shows the 409; 3 commits pushed.

### Phase 6: Lifecycle & mid-route (domain-engineer + qa-engineer) · 2.5 h
§8.3–§8.10, integration tests 4–6.
**Acceptance:** the full scenario table §9 is implemented, and each row is covered by a unit or integration test (list the mapping in `docs/test-report.md`); invariants hold after each integration test; 5 commits pushed.

### Phase 7: Screens on the live API (frontend-engineer + ux-designer) · 5 h
§15.3–§15.7 and §15.9, the coordinator board + review queue, and the demo reset page. Query keys: `['dashboard']`, `['opportunities', filters]`, `['runs','mine']`, `['run', id]`, `['needs', filters]`, `['points']`, `['bundles', pointId]`, `['activity', entityId?]`, `['board', status?]`. Every mutation invalidates the affected keys.
**Acceptance:** the entire core loop (§3) works in the browser against the sandbox using the real accounts; the conflict and mid-route flows are clear to a first-time user; no hard-coded numbers anywhere; 5 commits pushed.

### Phase 8: Differentiators & polish (frontend-engineer + domain-engineer + ux-designer) · 2.5 h
Race Lab (§13), the AWS trace panel (§15.8), a responsive pass at 375/768/1280, a keyboard-only pass, contrast check, reduced-motion check, copy pass (plain, warm, short), favicon + `<title>` + meta description.
**Acceptance:** Race Lab shows 1 WON / N−1 REJECTED on real AWS; the trace panel shows the failed condition index on a 409; no horizontal overflow on mobile; 3 commits pushed.

### Phase 9: QA, security, production verification (qa-engineer + security-reviewer + release-manager) · 2 h
Run everything (§16), go through the §17 checklist, look at browser console and CloudWatch errors, check production end to end (§18), seed production, fix defects (one `fix:` commit per group), write `docs/test-report.md` and `docs/security-review.md`.
**Acceptance:** all checks green with real output; prod URL verified with the full loop; known issues listed honestly. **Feature freeze after this phase.**

### Phase 10: Submission (submission-writer + lead) · 5 h including recording
1. **README.md** order: title + tagline + badges (only real ones) → 1-paragraph problem → **demo video link** (placeholder until uploaded) + live URL (only if verified) → screenshots (only real ones, captured by me) → features with status labels (✅ implemented / 🧪 simulation / ⏳ future) → **architecture Mermaid diagram** (Browser → Amplify Hosting; Browser → Cognito; Browser → API Gateway (Cognito authorizer) → Lambda `api` → DynamoDB single table + 3 GSIs; CloudWatch Logs) → **"How double-claims are impossible"** (the transaction items, the conditions-can't-do-arithmetic insight, the sparse indexes, the idempotency key) → **"When a shelter changes its mind mid-route"** (policy table §9, condensed) → data model table → API table → local setup (prereqs, `npm ci`, profile, `npx ampx sandbox`, `npm run dev`, seed via UI) → tests (unit + integration commands with the latest real results) → deploy → security & privacy → limitations & future work (claim expiry via EventBridge Scheduler, SMS updates via SNS, real routing, shelter logins, sharded hot keys) → AI tools used → credits → licence (MIT).
2. **docs/writeup.md** (~300–450 words, pasteable into the form): Problem · Who it's for and why this season · What I built (core loop) · **Where AWS fits** (Amplify Hosting + Gen 2 IaC, Cognito, API Gateway, Lambda, DynamoDB transactions/GSIs, CloudWatch) · The hard part and how it's solved · What's next · AI tools used.
3. **docs/demo-script.md**: timestamped script (target 2:40, hard cap 2:55) with **two browser windows side by side** (normal = Asha, incognito = Ravi) plus a third tab for Priya:

| Time | Screen | Action | Voice-over (short) |
|---|---|---|---|
| 0:00–0:15 | Dashboard | Show the KPIs | "Winter drives run on WhatsApp. Two volunteers chase the same bundle; shelters change needs mid-route. The Blanket Run fixes that." |
| 0:15–0:35 | Inventory → Needs | Show B-301 at Sunrise; Ujala needs 15 more blankets | "What each point has, what each shelter asked for." |
| 0:35–1:05 | Find a run, both windows | Both windows show B-301. Asha claims B-301 **for Aasra Family Shelter's blanket need** (success). Ravi claims seconds later on his stale list → **conflict callout**, list refreshes | "Ravi's screen was stale. The DynamoDB transaction only lets the bundle move from AVAILABLE once." |
| 1:05–1:25 | Race Lab + trace panel | Fire 10 simultaneous claims → 1 WON, 9 REJECTED; open the trace showing `ConditionalCheckFailed` at item 0 | "Ten volunteers, same millisecond, one winner. Real AWS, not a mock." |
| 1:25–1:55 | Asha: pick up · Priya: edit need | Asha marks picked up. Priya reduces/cancels Aasra's blanket need → preview shows "flag Asha's run" → save | "The shelter changed its mind while Asha's on the road." |
| 1:55–2:20 | Asha: My runs | Amber review panel → redirect to Station Road (HIGH, ≈2.3 km) → deliver → dashboard and activity update | "Goods in hand are never silently undone. She's redirected to the next shelter that needs them." |
| 2:20–2:45 | Architecture + AWS console | Mermaid diagram → DynamoDB items → CloudWatch log line | "Amplify, Cognito, API Gateway, Lambda, DynamoDB transactions." |
| 2:45–2:55 | Closing card | Repo URL | "Every blanket promised once, delivered where it's needed." |

4. **Recording checklist:** reset demo data on prod → log in to the 3 accounts beforehand → browser zoom 110–125% → close personal tabs and notifications → hide bookmarks → trace panel on → rehearse twice → record at 1080p (OBS or the Xbox Game Bar is fine) → trim pauses → upload to YouTube as **Unlisted or Public** → **open the link in a signed-out/incognito window** → paste the link into the README and the write-up.
5. Final repo review: public, no secrets, README renders, the history shows incremental commits across the event dates, CREDITS and AI-usage complete.
6. **🧑 HUMAN:** submit the official form (one per team) before 23:59 IST, ideally by 22:30.
**Acceptance:** all three deliverables exist and are linked, the video is under 3:00 and shows AWS, and every README claim is visible in the video or repo.

---

## 23. REPORT FORMAT (end of every phase)

1. Phase and name · 2. Objective · 3. Repo findings · 4. Files created/edited (with reasons) · 5. Steps taken · 6. Decisions + rejected alternatives · 7. Commands run · 8. **Real** test/check output (summarised; paste failures) · 9. Manual verification checklist for me · 10. Known limitations/risks · 11. Commits made (hash + message, as git reported them) and push result · 12. Acceptance checklist ✅/❌ · 13. What I should see in the app now · 14. Time used vs. budget and an updated ETA · 15. "Type `CONTINUE PHASE <n+1>`" (or `AUTOPILOT` status).

---

## 24. CONTROL COMMANDS

- `CONTINUE PHASE n`: start phase n.
- `AUTOPILOT UNTIL PHASE n`: proceed through the phases without waiting, still committing and pushing per phase. **Stop immediately** on a failing check you can't fix in 15 min, on a 🧑 HUMAN step, or before anything billable or irreversible.
- `STATUS`: current phase, time vs. budget, repo/commit state, deploy state, test state, top 3 risks.
- `FIX: <bug>`: smallest scoped fix + regression test + `fix:` commit.
- `REVIEW`: inspect the current work against this prompt. No new features.
- `CUT SCOPE`: recommend cuts using the §2 order.
- `DEPLOY`: show the plan, wait for "yes", then deploy and verify.
- `SUBMISSION MODE`: freeze features; do Phase 10 only.
- Messages like "looks good" do **not** authorise deploys, force pushes or deletions.

---

## 25. ANTI-PATTERNS (never)

Generate the whole app in one response or commit · read-then-write claims · a condition expression with arithmetic · trusting client quantities, roles or identity · optimistic stock changes · disabled buttons as "concurrency control" · auto-undoing picked-up goods · negative `remaining` · double-counting deliveries · scans in user flows · direct DynamoDB access from the browser · `*` CORS or IAM · logging tokens or emails · real people or organisations in the seed data · claiming deploys, tests or URLs without proof · calling Race Lab a "real multi-user test" (it's a simulation of concurrent requests) · a feature in the README that isn't in the video or repo · backdating or rewriting Git history · adding features after the freeze · skipping sleep.

---

## 26. START

Begin **Phase 0** only. Report the real time and re-anchor the schedule, check the toolchain, print the 🧑 HUMAN checklist, and wait for my "done" before running `git init`. Your top responsibility: **a truthful, polished, AWS-backed Blanket Run with a provably atomic claim, a graceful mid-route story, clean incremental history, and all three submission deliverables before Sunday 22:30 IST.**
