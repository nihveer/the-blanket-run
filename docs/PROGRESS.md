# Progress log

Hand-off memory between sessions and roles. Newest entries at the bottom of each section.

## Current state

- **Current phase:** 2 complete (verified 2026-12-19 ~16:15 IST: Cognito sign-in, `/me` returns coordinator role, `/health` reports `tableReachable: true` from the live sandbox). Phases 0, 1, 2 complete.
- **Demo accounts:** coordinator "Azure" (in COORDINATORS group) exists in the sandbox user pool. Volunteer accounts (Asha, Ravi) still to be created in Phase 7. The production user pool (Phase 2H) is separate and needs its own accounts.
- **Repo:** https://github.com/nihveer/the-blanket-run (public)
- **Phase 3 (shared domain, planner, docs): complete.** 95 unit tests pass. Docs: `docs/data-model.md`, `docs/api-contract.md`.
- **Phase 4 (read API, seed, guarded reset): complete and verified live** (sandbox, 2026-12-19). Demo data is seeded (33 items).
- **Phase 5 (atomic claim engine): complete and verified live.** 141 tests green. 8 simultaneous claims on one bundle against real DynamoDB gave exactly one 201 and seven 409 BUNDLE_NOT_AVAILABLE; need ended at reserved 5 / remaining 10. Idempotent replay and release verified; demo data reset afterwards.
- **Scope:** the cut order is suspended and all optional scope is restored (see `plan.md`, `decisions.md`).
- **Phase 8 (Race Lab, Under-the-hood panel, polish): code complete, 165 tests green; real-AWS check of the Race Lab pending the owner's sign-in on the hosted site.**
- **Next phase:** 9 (QA, security, production verification). Owner must add their production account to the COORDINATORS group (production pool is separate from the sandbox pool), then sign out and in.
- **Sandbox deployed:** yes, 2026-12-19 15:55 IST, stack `amplify-theblanketrun-dell-sandbox-8add58627a` in ap-south-1 (CDK bootstrapped by the owner via CloudShell). Keep `npx ampx sandbox --profile blanketrun` running in a terminal while developing.
- **Production (Amplify Hosting) deployed:** no
- **Open issues:** AWS budgets ($0.01 zero-spend + $1 monthly) still to be created by the owner in Billing → Budgets.

## Environment (verified 2026-12-19)

- Node.js v24.24.0 (portable install at `C:\Users\dell\tools\node-v24.24.0-win-x64`, on the user PATH; the MSI installer failed with error 1603)
- npm 11.21.3, Git 2.56.1, GitHub CLI 2.108.0, AWS CLI 2.44.5
- AWS CLI profile `blanketrun` (region ap-south-1) signs in as IAM user `blanketrun-dev`
- GitHub account `nihveer`; commits use the GitHub noreply email

## Cost check (end of Phase 2 deploy)

Resource types in the sandbox stacks: ApiGateway (RestApi, Stage, Authorizer, Methods), Lambda (Function, Permissions), DynamoDB Table, Logs LogGroup (1-week retention), Cognito (UserPool, Client, Group, IdentityPool), IAM roles and policies, CDK metadata. None are on the forbidden list. Owner reminder: glance at Billing → Free tier and Budgets.

## Log

### submission-writer · Phase 10 · README, write-up, demo script

Done: `README.md`, `docs/writeup.md`, `docs/demo-script.md`, `docs/architecture.md` (Mermaid), `CREDITS.md`, `LICENSE`. Video link, live URL and screenshots are placeholders until the owner records and verifies them.
IMPORTANT: the hosting build does NOT deploy the backend. Production backend still runs the Phase 6 code until `npx ampx sandbox --once --identifier prod --outputs-out-dir <temp dir> --profile blanketrun` is run (needs owner approval). Race Lab and the coordinator-first validation fix are not live on production before that.
Open: owner records the video, verifies the live loop, submits the form before 23:59 IST.

### frontend-engineer + domain-engineer + ux-designer · Phase 8 · Race Lab, trace panel, polish

Done: `POST /admin/race-lab` (`raceLab.ts`: N concurrent `createClaim` calls as synthetic `Racer N`, coordinator + DEMO_MODE only, winner released afterwards, one 🧪 Simulation activity entry, no per-loser feed spam). Stale claims on a non-AVAILABLE bundle now go to DynamoDB instead of being pre-rejected, so the 409 trace shows the real failed transaction item. Error responses now carry `meta.trace` and `durationMs`. Fixed a mojibake separator in trace details. UI: Race Lab page (need/bundle pickers, slider 2-10, animated result rows, condition expression, honest copy) and the "Under the hood" drawer (header switch, off by default, last 10 calls with method, route, status, requestId, ms and trace lines; "ConditionalCheckFailed at item N"). Header wraps on mobile; trace toggle shortens under 640 px.
Checks: typecheck, lint, 165 tests (new: 10 racers give 1 WON / 9 BUNDLE_NOT_AVAILABLE, state restored, invariants hold; refused when demo mode off). Sign-in screen has no horizontal overflow at 375 px. Sidebar wordmark measured at 15rem: wraps to two lines and stays inside (the fix from 0ace7c8 already holds).
Coordinator badge: group parsing (`parseGroups`) handles `COORDINATORS`, `[COORDINATORS OTHER]` and arrays, with tests. "Volunteer" on production means the production pool's user is not in COORDINATORS (that pool is separate from the sandbox pool), or the token predates the change. Fix: Cognito console, production user pool, Users, add the user to COORDINATORS, then sign out and in.
Not verified: authenticated screens at 375/768/1280 and a keyboard pass need a signed-in session; Race Lab on real AWS needs the owner's coordinator sign-in after the Amplify build.
Open: Phase 9.

### frontend-engineer + ux-designer + qa-engineer · Phase 7 · volunteer and coordinator screens

Done: Find a run (filters, `?needId=` focus, bundle tags, claim dialog with an idempotency key made when the dialog opens, inline "someone else got there first" on 409), My runs and run detail (one primary action per status, release/return behind confirms, mid-route review panel with ranked redirect options, IST timeline), Shelter needs (grouped by shelter, coordinator edit dialog with a live server dry-run preview of auto-releases and flags, version-conflict reload, new need), Inventory (per-point summary, add bundle, retire), Activity, coordinator Run board with review queue, Reset demo page with typed confirmation, recent activity on the dashboard. Every mutation invalidates the affected query keys.
Checks: format, typecheck, lint, 163 tests, build. Browser test on the dev sandbox as a coordinator: reset, lost race shown inline, claim, pickup, need cut 20 → 5 previewed as "will flag for review", run flagged, redirected to the HIGH-priority shelter, delivered; board, inventory and activity pages render; dev data reset afterwards.
Production backend updated to the Phase 6 code (Lambda hotswap, outputs unchanged).
Open: seed production via Reset demo on the hosted site; Phase 8 (Race Lab, Under-the-hood panel, polish).

### lead · Phase 1 · scaffold and visual foundation

Done: Vite 7 + React 19 + TS strict, Tailwind v4 tokens (Winter Tags × Night Map), base UI components, responsive shell and routes. Checks: typecheck, lint, tests and build green. Commits pushed.

### domain-engineer + qa-engineer · Phase 6 · run lifecycle and need changes

Done: `lifecycle.ts` (pickup, deliver with double-tap = "already processed", redirect options ranked by priority then distance, redirect, return), `needs.ts` (create; edit/cancel through the pure planner with `dryRun` preview; one transaction auto-releases CLAIMED runs, flags PICKED_UP runs NEEDS_REVIEW, writes system events; stale preview -> VERSION_CONFLICT), `bundles.ts` (create with a `LABEL#` reservation so labels stay unique under concurrency; retire only AVAILABLE). Routes wired in `claimRoutes.ts`.
Checks: typecheck, lint, 163 tests (13 files) green, including scenarios E, G-K and a 300-step random stress run that checks every invariant after each step.
Open: Phase 7 (screens on the live API).

### domain-engineer + qa-engineer · Phase 5 · atomic claim engine

Done: `tx.ts` (structured conditions/updates compiled to DynamoDB expressions, interpreted by `MemoryStore` in tests), `Store.transact`, `claims.ts` (`createClaim`: idempotency check, strong reads, 5-item TransactWrite, failure mapping by index, retry on TransactionConflict; `releaseClaim`), `POST /claims`, `POST /claims/:id/release`. Every response carries a `trace` for the Under-the-hood panel.
Bug found by tests and fixed: a double-click's second request failed at the bundle condition (index 0) before the idempotency condition (index 3), so it was reported as BUNDLE_NOT_AVAILABLE instead of replaying; the failure interpreter now checks the idempotency record first.
Design notes: bundle and claim use conditional Put (replace) so sparse GSI attributes stay correct; need uses atomic ADD so concurrent claims never overwrite each other.
Open: Phase 6.

### domain-engineer + cloud-architect · Phase 4 · read API

Done: `keys.ts` (only place key strings are built, sparse GSI attrs), `store.ts` (Store interface, DynamoDB impl, opaque cursors; `MemoryStore` for tests), `repo.ts` (Query-only reads, `resetAndSeed`), `readRoutes.ts` (dashboard, points, bundles, shelters, needs, opportunities, claims mine/active/:id, activity, guarded reset). `DEMO_MODE=true` set in `backend.ts`.
Checks: typecheck, lint, build, 112 tests green. Live on sandbox: reset-demo 200 (33 items), all 8 reads 200, dashboard shows 30/16/6 units available.
Note: leave the sandbox watcher off while editing; use `npx ampx sandbox --once --profile blanketrun` to deploy (the watcher redeploys on every save and hit lock errors).
Open: Phase 5 claim transaction.

### domain-engineer + qa-engineer + submission-writer · Phase 3 · shared domain

Done: `shared/` types, strict zod schemas, error codes, claim and bundle state machines, `planNeedChange` (CLAIMED-first auto-release, PICKED_UP flagged, indivisible over-detach), `checkInvariants`, deterministic fictional seed (52 units available, contested bundle B-301). Backend `DomainError` now re-exports the shared `RuleError`.
Checks: typecheck, lint, 95 tests (state machine pairs, planner cases D/E/F/G/K plus a 1000-run property test, invariants, schemas) all green.
Open: Phase 4 repositories and read endpoints.

### cloud-architect + frontend-engineer · Phase 2 · backend foundation

Done: Cognito auth (COORDINATORS group), single DynamoDB table with GSI1-3, REST API with Cognito authorizer, Lambda router with /health and /me, branded sign-in, authenticated API client. Sandbox deployed; unauthenticated GET /health returns 401 as expected.
Verified in the browser: signed in as coordinator, sidebar shows name, role and "AWS connected · ap-south-1".
Open: Phase 2H (connect GitHub in Amplify console for hosting), then Phase 3.

### lead · Phase 0 · repository baseline

Done: git init on `main`, `.gitignore`, `.editorconfig`, `.gitattributes`.
Checks: git commit succeeded (see `git log`).
Open issues / next owner: docs, agent files, GitHub repo creation, push.
