# The Blanket Run

_Every blanket promised once, delivered where it's needed._

A winter relief coordination app: volunteers claim bundles of blankets and jackets for shelters, and the database guarantees a bundle is promised only once. Built by a two-person team (Chinta Niharika ([nihveer](https://github.com/nihveer)) and Avan Sahu ([avan14](https://github.com/avan14))) for WinterHacks on AWS.

## The problem

Winter donation drives run on chat threads and spreadsheets. Two volunteers chase the same bundle, and a shelter changes its needs while a volunteer is already on the road. The Blanket Run makes the claim atomic and gives goods in hand a safe way to be redirected.

## Demo

- Demo video: [https://youtu.be/c1Mf0C1DIzo](https://youtu.be/c1Mf0C1DIzo)
- Live site: _URL to be added once verified_ (sign-up is open; all data is fictional)
- Screenshots: _to be captured from the running app_

## Features

| Feature                                                                | Status                                                  |
| ---------------------------------------------------------------------- | ------------------------------------------------------- |
| Dashboard with live KPIs, urgent needs, recent activity                | ✅ implemented                                          |
| Find a run: filters, priority and distance sort, claim dialog          | ✅ implemented                                          |
| Atomic claim, one winner under contention, idempotent retries          | ✅ implemented                                          |
| My runs: pickup, deliver, release, review panel, redirect or return    | ✅ implemented                                          |
| Shelter needs with a live preview of what an edit will release or flag | ✅ implemented                                          |
| Inventory: add and retire bundles                                      | ✅ implemented                                          |
| Coordinator run board with review queue; activity feed                 | ✅ implemented                                          |
| Race Lab: up to 10 simultaneous claims on real DynamoDB                | 🧪 simulation (real transactions, synthetic volunteers) |
| "Under the hood" panel: last 10 API calls and transaction traces       | ✅ implemented                                          |
| Timed claim expiry, SMS updates, road routing, shelter logins          | ⏳ future                                               |

## Architecture

```mermaid
flowchart LR
  B[Browser · React + Vite] -->|static site| H[Amplify Hosting]
  B -->|sign in, ID token| C[Cognito user pool]
  B -->|HTTPS + JWT| G[API Gateway REST<br/>Cognito authorizer]
  G --> L[Lambda api]
  L -->|TransactWriteItems| D[(DynamoDB single table<br/>+ GSI1 GSI2 GSI3)]
  L -.-> W[CloudWatch Logs]
```

More detail: [docs/architecture.md](docs/architecture.md).

## How double-claims are impossible

A claim is one `TransactWriteItems` call with five writes: (0) the bundle goes AVAILABLE → RESERVED, conditioned on `status = AVAILABLE` and the version just read; (1) the shelter need's `reserved` and `remaining` are updated with an atomic ADD, conditioned on `remaining >= quantity` and not cancelled; (2) the claim record is created; (3) an idempotency record is created; (4) an activity event is written. If any condition fails, DynamoDB writes nothing. The loser gets `409 BUNDLE_NOT_AVAILABLE`.

- **Conditions can't do arithmetic**, so `remaining` is stored and kept exact by atomic updates rather than computed as `requested - fulfilled - reserved`.
- **Sparse indexes:** a bundle is in the "available" index only while it has the index attributes, so listing available stock is a Query, never a Scan.
- **Idempotency key:** the claim dialog makes a key when it opens; a double-click or retry returns the original claim instead of a second one.

## When a shelter changes its mind mid-route

| Situation                                            | What happens                                                                                                                                              |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Need goes up                                         | Remaining grows; existing runs untouched.                                                                                                                 |
| Need goes down but still covers reserved + delivered | Nothing is disturbed.                                                                                                                                     |
| Need goes below that                                 | Runs not yet picked up are released automatically (newest first); runs already picked up are flagged for review. The coordinator sees a preview first.    |
| Need cancelled                                       | Same as above with the target set to what is already delivered.                                                                                           |
| Volunteer has goods in hand                          | Review panel: redirect to the next best shelter (ranked by priority, then distance) or return to the collection point. Deliver is blocked until resolved. |
| Pickup after an auto-release                         | `409 INVALID_TRANSITION` with a plain explanation.                                                                                                        |
| Duplicate deliver                                    | Idempotent; the delivered count is never doubled.                                                                                                         |
| Need below delivered                                 | `400 NEED_BELOW_DELIVERED` with the minimum allowed.                                                                                                      |
| Two coordinators edit one need                       | Version check → `409 VERSION_CONFLICT`; reload and re-preview.                                                                                            |

## Data model and API

Single DynamoDB table (pay-per-request) with three GSIs. Full key table, invariants and transaction specs: [docs/data-model.md](docs/data-model.md). All routes, bodies and error codes: [docs/api-contract.md](docs/api-contract.md).

## Local setup

Prerequisites: Node.js 24, an AWS account on the Free plan with an IAM user and CLI profile (see `docs/deploy-log.md`).

```powershell
npm ci
npx ampx sandbox --profile blanketrun   # deploys a personal stack in ap-south-1, writes amplify_outputs.json
npm run dev
```

Sign up in the app, add your user to the `COORDINATORS` group in the Cognito console, sign in again, then open **Reset demo** to seed the fictional data.

## Tests

```powershell
npm run typecheck; npm run lint; npm test; npm run build
```

Latest run (2026-12-19): typecheck and lint clean, 172 tests pass, build succeeds, `npm audit --omit=dev` finds 0 vulnerabilities. Real-AWS contention checks and known gaps: [docs/test-report.md](docs/test-report.md).

## Deploy

Frontend: Amplify Hosting from `main`. Backend: deployed with Amplify Gen 2; steps in [docs/deploy-log.md](docs/deploy-log.md).

## Security and privacy

Identity and role come only from verified Cognito claims; coordinator routes are checked in the Lambda; CORS uses an allow-list; logs hold the user id only. Review: [docs/security-review.md](docs/security-review.md).

## Limitations and future work

No timed claim expiry (coordinators can release any claimed run); single-partition hot keys at large scale; demo-mode endpoints are present by design. Future: EventBridge Scheduler for expiry, SNS for SMS updates, real routing, shelter logins, sharded hot keys.

## AI tools used

Claude Code (Anthropic). See [docs/ai-usage.md](docs/ai-usage.md).

## Credits

[CREDITS.md](CREDITS.md)

## Licence

MIT
