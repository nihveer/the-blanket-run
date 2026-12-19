# Deploy log

Facts only, no secrets and no account ids.

| When (IST)       | What                                                                                                             | Result                                                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 2026-12-19 15:55 | Sandbox backend deployed (`ampx sandbox`)                                                                        | OK                                                                                                       |
| 2026-12-19 16:35 | Sandbox redeploy with claim engine (`ampx sandbox --once`)                                                       | OK, live race verified                                                                                   |
| 2026-12-19       | Hosting config added: `amplify.yml`, hosted origin derived from `AWS_APP_ID` and `AWS_BRANCH`                    | Done                                                                                                     |
| 2026-12-19       | Amplify Hosting build 1 failed at `npm ci` (lock out of sync); build 2 failed in `vite build` reading font files | Fixed (lock regenerated; latin-only font subsets)                                                        |
| 2026-12-19       | Amplify Hosting build 3                                                                                          | **Deployment successful**; hosted URL, SPA rewrite, production account and sign-in check still to verify |

## Hosting setup (owner steps in the Amplify console)

1. Amplify console (region Asia Pacific Mumbai) > Create new app > GitHub > authorise > repo `the-blanket-run`, branch `main`.
2. Keep the detected `amplify.yml`. Create the suggested service role when asked.
3. After the first build: Hosting > Rewrites and redirects > add the SPA rule (source `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>`, target `/index.html`, type 200 rewrite).
4. Production has its own user pool and table: create an account on the hosted site and add it to the `COORDINATORS` group, then use "Reset demo data".

| 2026-12-19 | First Amplify build failed at `npm ci` (EUSAGE): package-lock.json was out of sync (zod 4 and @aws-cdk/toolkit-lib missing from the lock). Regenerated the lock; clean `npm ci` verified in an empty directory | Fixed |

| 2026-12-19 17:25 | Hosting uses Amplify Gen 3: `amplify.yml` is ignored and the backend is NOT deployed by the hosting build. Added `amplify.jsonc` (build + spa_fallback) | Done |
| 2026-12-19 17:23 | `ampx pipeline-deploy` with a made-up app id failed (the branch linker needs a real `d...` Amplify app id); stack rolled back | Not used |
| 2026-12-19 17:27 | Production backend deployed as a named sandbox: `ampx sandbox --once --identifier prod`; public outputs committed at `config/amplify_outputs.production.json` | OK |

To update the production backend: `npx ampx sandbox --once --identifier prod --profile blanketrun`, then regenerate the outputs file with `npx ampx generate outputs --stack <prod stack name> --out-dir config` and rename it.
| 2026-12-19 18:10 | Deployment r98eti5v3d (commit cbbbcab) active; hosted sign-in page confirmed in a private window. Build log confirmed `amplify.jsonc` is honoured (custom install command ran). An earlier deployment left a stale `index.html` in some CDN edges for a while | OK |
| 2026-12-19 19:40 | Production backend updated to Phase 6 code with `ampx sandbox --once --identifier prod --outputs-out-dir <temp>` (keeps the local dev outputs file); Lambda hotswap, outputs unchanged | OK |
