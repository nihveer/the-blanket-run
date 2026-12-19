# Test report (Phase 9, 2026-12-19)

| Check                   | Result                             |
| ----------------------- | ---------------------------------- |
| `npm run typecheck`     | clean                              |
| `npm run lint` (oxlint) | 0 warnings, 0 errors               |
| `npm test`              | 15 files, 172 tests passed         |
| `npm run build`         | succeeds (one chunk-size advisory) |
| `npm audit --omit=dev`  | 0 vulnerabilities                  |

## What the tests cover

State machines, need planner (cases D-K plus a 1000-run property test), invariants on seed and after a 300-step random stress run, zod schemas, claim engine (atomic claim, idempotent replay, release), lifecycle (pickup, deliver, redirect, return), need edit/cancel reconciliation, bundles, read routes, router and CORS, Race Lab (10 racers: 1 WON, 9 `BUNDLE_NOT_AVAILABLE`, state restored) and a 403 check on every coordinator-only route.

## Verified on real AWS (earlier phases, sandbox)

8 simultaneous claims on one bundle gave exactly one 201 and seven 409. Phase 7 browser run: reset, lost race, claim, pickup, need cut with preview, flag, redirect, deliver.

## Not done / not verified (honest list)

- `test:integration` (the six scenarios in section 16) has no config or tests in the repo; only the manual real-AWS runs above exist.
- Race Lab on real AWS and the full production loop need a signed-in coordinator and are the owner's manual check.
- Authenticated screens at 375/768/1280, keyboard-only and contrast passes were not run (no signed-in session in the tooling). Sign-in screen has no overflow at 375 px.
- CloudWatch error logs were not inspected (no signed-in session or log access in the tooling).

## Defect found and fixed

Volunteers got 400 (validation) instead of 403 on `POST /needs`, `PATCH /needs/:id` and `POST /bundles` when the body was invalid, because validation ran before the coordinator check. The check now runs first.
