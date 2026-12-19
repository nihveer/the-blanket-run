# Security review (section 17), Phase 9

| Item | Status | Evidence |
|---|---|---|
| Secrets ignored and absent from history | Pass | `.gitignore` covers `.env*`, `amplify_outputs.json`, `.amplify/`, `*.pem`, `node_modules`, `dist`, `coverage`. `git log -p --all` search for `AKIA…`, `aws_secret_access_key`, private-key headers: no hits. Only `config/amplify_outputs.production.json` is tracked, by design (pool ids and API address, public identifiers). |
| Lambda IAM least privilege | Pass | `table.grantReadWriteData` on the one table and indexes; no hand-written `*` actions in `amplify/backend.ts`. |
| No AWS credentials in the frontend | Pass | Browser calls API Gateway with a Cognito ID token only. |
| Coordinator checks in the Lambda | Pass | `requireCoordinator` on every admin/coordinator route; `coordinatorGuard.test.ts` asserts 403 for a volunteer on 7 routes. Fixed: validation used to run first on 3 routes. |
| CORS allow-list | Pass | Origin echoed only if on the list, never `*` (router tests). |
| Logs hold `sub` only | Pass | `logger.ts` whitelists requestId, route, status, duration, actor sub, code. |
| Reset and Race Lab guarded | Pass | coordinator + `DEMO_MODE`; reset needs the typed phrase. The Race Lab has a UI click but no typed phrase (it restores its own data and is capped at 10); accepted deviation. |
| XSS | Pass | No `dangerouslySetInnerHTML` or `alert(` in `src`; notes are length-limited plain text. |
| Dependencies | Pass | `npm audit --omit=dev`: 0 vulnerabilities. |
| Zero-bill config | Pass | PAY_PER_REQUEST, Lambda 512 MB / 10 s, log retention 1 week, throttle 20/40, Race Lab capped at 10. |

## Residual risks
No timed claim expiry; single-partition hot keys; demo-mode endpoints are present in production by design; table `removalPolicy` is DESTROY (hackathon data).
Owner reminder: check Billing, Free tier and Budgets now.
