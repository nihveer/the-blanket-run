# Decisions log

Format: decision, reason, rejected alternatives. Full detail lives in `BLANKET_RUN_MASTER_PROMPT.md` §4–§8.

## Locked stack

| Concern       | Decision                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| Frontend      | React 19, TypeScript (strict), Vite, Tailwind v4, React Router v7, TanStack Query v5                    |
| Auth          | Amplify Gen 2 `defineAuth` (Cognito), group `COORDINATORS`                                              |
| API           | API Gateway REST + Cognito authorizer, one `{proxy+}` route to a single Lambda `api` with a tiny router |
| Database      | One DynamoDB table, 3 GSIs (two sparse), on-demand capacity                                             |
| Shared code   | `shared/` imported by both frontend and Lambda                                                          |
| Tests         | Vitest unit tests, integration tests against the real sandbox table (`RUN_INTEGRATION=1`)               |
| Region        | ap-south-1                                                                                              |
| Hosting       | Amplify Hosting from GitHub `main`                                                                      |
| Visual design | "Winter Tags × Night Map", reference at `docs/design/ui-reference.html`                                 |

## Why these choices

- **Claims are bundle-level and indivisible.** A bundle can be reserved once, which makes the double-claim race easy to explain and to prove with a DynamoDB transaction.
- **`remaining` is stored on each need.** DynamoDB condition expressions cannot do arithmetic, so the counter is maintained by every write.
- **One Lambda, not one per route.** Fewer cold starts and less infrastructure for the same demo.

## Rejected alternatives

- Amplify Data / AppSync: hides DynamoDB transactions and makes custom conditional logic awkward.
- A Lambda per route: more infrastructure with no demo value.
- Quantity-pool inventory: much harder to explain same-bundle races.
- DynamoDB Local: needs Docker, which is not installed.

## Deviations

- 2026-12-19: Node.js 24 LTS is used locally instead of 22 (Node 24 is the current LTS line that installed cleanly).
- 2026-12-19: **Vite 7 + Vitest 4 instead of the Vite 8 template.** Windows Application Control on the dev machine blocks the unsigned native files of Rolldown (Vite 8) and Rollup. `package.json` therefore pins `vite@7`, `vitest@4`, `@testing-library/jest-dom@6` and overrides `rollup` with `@rollup/wasm-node` (WebAssembly, no native file). Amplify Hosting builds on Linux and is unaffected by the override.
- 2026-12-19: the owner reported extended time, so the cut order in `plan.md` is suspended and all previously optional scope (activity page, trace panel, Race Lab UI, need creation, bundle retire, hosting) is restored.
- 2026-12-19: the schedule starts at about 15:15 IST, roughly four hours later than the prompt assumed. See `plan.md`.
