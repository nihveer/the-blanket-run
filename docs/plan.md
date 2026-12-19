# Plan and time budget

Deadline: **Sun 2026-12-20 23:59 IST** (form closes at midnight). Target submission: **22:30 IST**.
Phase 0 started: **Sat 2026-12-19 ~15:15 IST** (about 4 h later than the original plan, so the schedule is compressed).

| Block (IST)     | Phase                                                            | Budget |
| --------------- | ---------------------------------------------------------------- | ------ |
| Sat 15:15–16:00 | P0 Environment, repo, docs, agent files                          | 0.75 h |
| 16:00–17:45     | P1 Scaffold, design system, app shell                            | 1.75 h |
| 17:45–20:00     | P2 Amplify backend foundation (Auth, DynamoDB, REST API, Lambda) | 2.25 h |
| 20:00–20:30     | P2H Amplify Hosting connected to GitHub `main`                   | 0.5 h  |
| 20:30–22:00     | P3 Shared domain, planner, unit tests, docs                      | 1.5 h  |
| 22:00–23:15     | P4 Read endpoints, seed, reset                                   | 1.25 h |
| 23:15–01:30     | P5 Atomic claim engine                                           | 2.25 h |
| **01:30–08:30** | **Sleep**                                                        | 7 h    |
| Sun 08:30–10:30 | P6 Lifecycle, mid-route reconciliation                           | 2 h    |
| 10:30–15:00     | P7 Screens on the live API                                       | 4.5 h  |
| 15:00–16:30     | P8 Race Lab, trace panel, polish                                 | 1.5 h  |
| 16:30–18:00     | P9 QA, security, production verification                         | 1.5 h  |
| **18:00**       | **Feature freeze**                                               | —      |
| 18:00–19:15     | P10a README, write-up, diagram, credits                          | 1.25 h |
| 19:15–21:30     | P10b Rehearse, record, upload video                              | 2.25 h |
| 21:30–22:30     | P10c Final repo review, signed-out link check, submit            | 1 h    |
| 22:30–23:59     | Buffer                                                           | 1.5 h  |

## Cut order when behind (SUSPENDED 2026-12-19: the owner reports extended time)

Nothing has been cut. Every item below is back in scope and is built in full, in its normal phase:

1. Activity page (Phase 7) 2. AWS "Under the hood" trace panel (Phase 8) 3. Race Lab UI (Phase 8) 4. Need creation form (Phase 6 API, Phase 7 UI) 5. Bundle create and retire (Phase 6 and 7) 6. Distance labels (already in `/opportunities`) 7. Amplify Hosting (Phase 2H, full deployment).
   If time tightens again, re-enable the order above and record it in `decisions.md`.

## Never cut

Transactional claim, conflict UX, need-change policy, pickup and deliver, AWS visible in the video, README, write-up, incremental commits.
