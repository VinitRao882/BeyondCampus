# BeyondCampus — Jobs and applicant pipeline (focused MVP)

## Branch relationship
This draft is stacked on PR #11 (`feat/ziyan-candidate-consent`, reviewed commit `c050e1ae56fca00cfbac7de4faa1c99448c2e428`). Review the jobs-only diff against that branch. After PR #11 is approved and merged, rebase/retarget separately; do not merge this draft into main first. Copilot PR #13 is independent; no App, Sidebar, Practice Lab or Copilot-test files are changed.

## End-to-end workflow
1. Recruiter creates a private job assessment draft (select the new checkbox in Task Publisher), refreshes jobs, and posts title/description linked to that assessment.
2. Candidate dashboard discovers open jobs and applies online. An idempotent application is private; applying is **not** identity consent.
3. Candidate starts the linked assessment, completes the existing code/viva/proof flow and publishes to review. Only applicants can publish into a linked round. Practice and career assessments not linked to jobs are unchanged.
4. Recruiter monitors an applicant-only alias list, opens the existing anonymous evidence dashboard, and closes applications. Existing applicants can finish until the recruiter locks scores. A locked round cannot reopen.
5. Existing Reveal Gate sends an eligible candidate a recruiter-specific invitation. Acceptance or decline updates the pipeline automatically on refresh; only existing consent logic releases identity. The pipeline itself never displays identity or submission identifiers.

## Architecture and security
- Two dedicated tables: jobs (one unique task FK, recruiter owner, title, description, status) and applications (composite unique job/candidate key, FK and timestamp). Separate from round entries, proof cards and identities.
- Job attachment creates/updates the existing round's CAS version and a private immutable job pointer in the same transaction. A concurrent publication based on an older version must retry. Existing nonempty/locked, previously attempted, shared, reserved or another recruiter's assessments cannot be attached. A closed job does not reopen. Independent review rounds are unchanged.
- Atomic SQLite transaction or Postgres service-role RPC serializes application with close; duplicate retry returns the original row, including after close. Job attachment and round version bump use a transaction in both stores.
- Stage is derived from the existing round and invitation state, never accepted from a client: applied, assessed, shortlisted/not shortlisted, assessment closed, invited, accepted, declined or expired. No second copy of scores or consent. The applicant alias is the existing round HMAC alias; candidate-facing application data omits that alias.
- All job routes require the appropriate role; ownership is checked server-side and candidate keys derive from authenticated identity. No raw account IDs, proof IDs, identity, private hidden tests or candidate keys are returned via the job API. RLS enabled; no anon/authenticated table or RPC grants. RPCs use invoker privileges and an empty search path.
- No job or application records are written to browser storage. Fetch is online/no-store and existing service worker bypasses API requests. No new dependencies, AI providers or paid services.
- Existing job-less assessment execution does not query new job tables. Paused job endpoints use one bounded indexed existence lookup; a genuinely uninstalled jobs table is tolerated, other storage errors fail closed. The private job pointer enforces application/closure guards even if the job UI flag is disabled.

## API
| Method | Endpoint | Role |
|---|---|---|
| GET | /jobs | Candidate |
| POST | /jobs/{id}/apply | Candidate |
| GET | /candidate/applications | Candidate |
| GET/POST | /recruiter/jobs | Recruiter |
| POST | /recruiter/jobs/{id}/close | Owning recruiter |
| GET | /recruiter/jobs/{id}/pipeline | Owning recruiter |
All are under /api/v1. All private responses inherit no-store. Input length validation, explicit close confirmation, empty/loading/error states, responsive English/Hindi controls.

## Safe local testing
Use a disposable SQLite path, not an existing project DB. From backend:
```bash
JOBS_ENABLED=true SQLITE_PATH=/tmp/beyondcampus-job-demo.db python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
PowerShell equivalent:
```powershell
$env:JOBS_ENABLED="true"
$env:SQLITE_PATH="$env:TEMP\beyondcampus-job-demo.db"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
Run frontend live-API demo mode (VITE_USE_MOCK_API=false, VITE_AUTH_MODE=demo) with its normal local API URL. Local role demo is synthetic, not a multi-account security test. Run backend pytest and npm test/npm run build.

## Release gate (not performed)
Backend JOBS_ENABLED defaults false. Deploying or enabling is not authorized by this draft. The additive SQL files `20270101170000_job_applications.sql` and `20270101173000_job_bound_task_publication.sql` in backend/supabase/migrations (also reflected in schema.sql) are prepared, **not applied**. Before approval, verify PR #11 migration and consent in staging; validate actual Postgres RPCs, constraints, RLS, JWTs and race behavior on isolated staging; enable jobs only after the schema is verified. Turning JOBS_ENABLED off pauses new job posting and admissions; owners can still list, close and review existing jobs, and existing applicants can see and complete their assessments. Admission retries for existing applications remain idempotent. Deploy the guarded backend before enabling job admissions; do not mix old and new workers during activation. Do not roll back to a backend that ignores job round pointers once applications exist.

## Out of scope
Multiple jobs per assessment, withdrawal/reopening, editing/deleting jobs, employers' verified identity, offer/hire decisions, email, pagination UI, notifications, multi-tenant queues, real candidate data and hosted deploy. No job-related change to the signed proof format, cutoffs or consent gate. Production database/concurrency and actual JWT validation are pending.

## Local regression evidence
- 7 new backend tests: ownership, one job per fresh assessment, public/private projection, complete application/assessment/invitation/consent/proof flow, close and duplicate races, attachment CAS invalidation, disabled feature and linked-round guards.
- 3 new frontend tests: open/closed catalog and own applications, bilingual stage labels and online/no-store networking.
- Browser smoke attempted on disposable local API and Vite servers, but the installed Chromium launcher lacks its browser executable. Desktop/mobile browser interaction is not verified in this environment. The production build and API regression suite do not substitute for hosted browser testing.

## Follow-up: Claude lifecycle findings
- Verified both defects. Disabled admissions now retain owner-only job management (including close), existing applicant status/history, and consent flow; discovery is empty while paused and new posting/application requests are rejected. Before first activation, an unlinked deployment returns 404 without touching job tables. Role promotion still protects existing applicants during a pause.
- Job attachment rejects any persisted submission for the task, even if unpublished. Before evaluating owned assessments (normal run or Live Twist), a monotonic private round marker reserves the task using the same CAS version as job attachment. The SQL RPC checks that marker and old submissions while holding the round row lock; SQLite performs equivalent checks in its write transaction. If attachment wins the race, the non-applicant is rejected before assessment execution. A server-observed attempt, including failed evaluation, conservatively prevents later attachment; use a new task. Offline/editor-only drafts are not visible to the server and are not deleted or rewritten.
- Recruiter eligible-task lists exclude attempts; the creation endpoint remains authoritative. The previous proof format and signed records are unchanged.
- Added regression coverage for paused owner close/lock, cross-owner denial, attempted-task rejection with proof preservation, both attachment/evaluation race orders, flag-off reservation and migration/schema guard/grant parity. Static SQL inspection is not a live Postgres RPC/RLS test.

Final follow-up validation: 66 backend tests, 58 frontend tests, production build passed locally. No hosted PostgreSQL, RLS/JWT or browser smoke sign-off.

## Second follow-up: private job-bound assessment publication
- This supersedes the monotonic reservation approach described above. A recruiter explicitly creates a private job draft with immutable `jobOnly` purpose (Postgres `tasks.job_only`, SQLite task payload). Standalone public assessments cannot be converted to jobs, even when unused; candidates can never make a draft ineligible by running an evaluator. An existing published job remains intact; the additive migration backfills its task purpose. Hidden tests remain server-only.
- Drafts are excluded from public catalog and staff rounds until attachment; direct brief and twist reads fail before publication. Once the atomic job/round-pointer transaction commits, authenticated applicants alone may fetch its brief/twist or run the assessment. Job-only tasks continue to be discovered through Jobs, not the public assessment catalog. Both stores reject attached/locked/nonempty/prior-attempt drafts; simultaneous attach and request either sees unpublished state or applicant authorization, never a standalone executable draft. The former persistent attempt marker is no longer written; historical markers are retained.
- Standalone assessment drafts/proofs are unchanged. New job-only brief data is not written to public offline cache; opening a job assessment requires an online application check. Existing account-scoped code drafts are retained (not deleted), and a loaded workspace can still edit/save offline.
- Disabled endpoints use indexed job table existence checks (limit one, owner/id filters where relevant), tolerating a missing optional table only if no round job marker exists; stale schema-cache and permission failures with existing markers fail closed. Pipeline load errors use a separate request-keyed terminal state and Retry action, and non-applicant 409 errors are no longer labelled as outages.
- Two historical migrations have the same `20261231_` version prefix (`recruiter_info` and `teachback`). Do not rename or apply historical migrations without checking the remote migration history; plan unique versions/repair only with explicit staging/release approval. New job migration versions are distinct.

Second follow-up verification: 76 backend tests, 61 frontend tests and production build passed locally on the corrected branch (synthetic SQLite and existing installed dependencies). Browser, actual hosted Postgres/RLS/JWT and migration application remain unverified.
