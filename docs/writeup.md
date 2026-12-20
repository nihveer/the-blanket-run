# The Blanket Run: write-up

**Team.** Chinta Niharika ([nihveer](https://github.com/nihveer)) and Avan Sahu ([avan14](https://github.com/avan14)).

**Demo video.** [https://youtu.be/c1Mf0C1DIzo](https://youtu.be/c1Mf0C1DIzo)

**Repo.** [https://github.com/nihveer/the-blanket-run](https://github.com/nihveer/the-blanket-run)

**Problem.** Winter donation drives run on chat threads and spreadsheets. Two volunteers chase the same bundle of blankets, and a shelter changes its mind while a volunteer is already on the road with the goods.

**Who it's for, and why this season.** Volunteer drivers, drive coordinators and shelter staff during the cold weeks, when demand spikes and plans change by the hour.

**What we built.** A web app with one core loop: volunteers see what each collection point holds and what each shelter asked for, claim a bundle for a need, pick it up, and deliver it. Coordinators edit needs, review problem runs and watch the whole board. Every claim is reserved once, and every change is recorded in an activity feed.

**Where AWS fits.** Amplify Hosting serves the React app, and Amplify Gen 2 defines the backend as code. Cognito handles sign-in and a COORDINATORS group. API Gateway (REST, Cognito authorizer, throttled) fronts one Lambda. DynamoDB holds a single table with three sparse indexes, where claims are all-or-nothing transactions. CloudWatch Logs keep one week of request logs. Everything runs in ap-south-1 on pay-per-request settings.

**The hard part.** Two things. First, only one volunteer may get a bundle: a claim is one DynamoDB transaction that moves the bundle from AVAILABLE to RESERVED, bumps the shelter's reserved count and writes the claim, the idempotency record and the activity entry together. If any condition fails, nothing is written. DynamoDB conditions cannot do arithmetic, so the shelter's remaining count is stored and updated atomically. Second, when a shelter reduces a need mid-route, a planner works out what to do: claims not yet picked up are released automatically; goods already in hand are flagged for review so the volunteer can redirect them to the next shelter in need or return them. The coordinator sees this preview before saving. A Race Lab fires up to 10 simultaneous claims at the real table: one wins, the rest are rejected, and an "Under the hood" panel shows the failed transaction item.

**What's next.** Timed claim expiry (EventBridge Scheduler), SMS updates (SNS), real road routing, shelter logins, and sharded hot keys for larger drives.

**AI tools used.** Claude Code (Anthropic) for planning, code, tests and docs, reviewed by me.
