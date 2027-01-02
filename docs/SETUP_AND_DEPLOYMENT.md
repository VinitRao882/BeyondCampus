# BeyondCampus technical setup and release reference

Baseline: 2 January 2027, main `f1fcda73448741b20ba59ebd58f0651c92c35282`. This describes the implementation and recorded deployment evidence; it does not authorize infrastructure changes.

## Local development

Install Git, Node.js 20+ and Python 3.12 (CI version). From the repository root:

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

In a separate terminal:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
$env:SQLITE_PATH = Join-Path $env:TEMP ("beyondcampus-" + [guid]::NewGuid() + ".db")
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

On Linux/macOS use `cp`, `source .venv/bin/activate` and a unique disposable `SQLITE_PATH`. Use a separate database from existing project data. Keep Supabase credentials blank for SQLite tests. For the local API, set `VITE_USE_MOCK_API=false`, `VITE_API_URL=http://127.0.0.1:8000/api/v1` and, for synthetic local role testing only, `VITE_AUTH_MODE=demo`. Restart Vite after editing the environment. Mock API/demo auth and SQLite are development tools, not evidence of hosted authorization or live evaluation. Do not expose the development server publicly.

```bash
# From the repository root:
npm test
npm run build
# From backend/ with the virtual environment active:
python -m pytest -q
```

CI runs frontend tests/build and backend tests using Node 20 and Python 3.12. See [CI workflow](../.github/workflows/ci.yml) and [successful baseline run](https://github.com/VinitRao882/BeyondCampus/actions/runs/53293771792).

## Routes and roles

| Route | Access / purpose |
| --- | --- |
| `/`, `/login`, `/signup`, `/verify` | Public landing, authentication and credential checker |
| `/profile` | Signed-in profile |
| `/candidate/dashboard` | Candidate overview, jobs, applications and invitations |
| `/candidate/task`, `/candidate/workspace` | Task brief, editor, hidden tests and Live Twist when applicable |
| `/candidate/viva`, `/candidate/proof-card` | Code explanation, credential and submission for review |
| `/candidate/teachback`, `/candidate/practice` | Optional TeachBack, isolated practice |
| `/recruiter/dashboard` | Task publisher, jobs, pipeline, anonymous review and shortlisting |
| `/recruiter/comparison`, `/recruiter/reveal` | Advisory synthetic comparison, locked-round consent gate |
| `/reviewer/console`, `/admin` | Reviewer/admin access routes |

See [App.jsx](../src/App.jsx) for guards. The API is responsible for authorization.

## Environment and hosting

Use the [frontend](../.env.example) and [backend](../backend/.env.example) templates. Never commit credentials.

- **Frontend (Vercel):** `npm ci`, `npm run build`, output `dist`, SPA route fallback. Set `VITE_API_URL` to the approved API ending in `/api/v1`, `VITE_USE_MOCK_API=false`, `VITE_AUTH_MODE=supabase`, `VITE_SUPABASE_URL` and client-safe `VITE_SUPABASE_PUBLISHABLE_KEY`. Rebuild after changing public build-time variables. Never put a service-role key, signing key or runner token in a VITE variable.
- **Backend (Render):** install `backend/requirements.txt`; start from backend with `python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT`. `app.main:app` is canonical. Set `APP_ENV=production`, `AUTH_REQUIRED=true`, `ALLOW_LOCAL_PYTHON_EXEC=false`, exact CORS origins, Supabase URL and private service-role or secret key, and a strong unique `PROOF_SIGNING_SECRET`. Do not rotate signing material casually: existing credentials may depend on it.
- **Remote evaluation:** `CODE_EXECUTION_PROVIDER=vercel-sandbox` requires HTTPS `SANDBOX_RUNNER_URL` and private `SANDBOX_RUNNER_TOKEN` (matching runner-side `RUNNER_SECRET`). See [sandbox-runner](../sandbox-runner/). Judge0 is also supported; configure endpoint, credentials, language ID and timeout as needed. Use only approved isolated runners with resource limits and restricted networking; never allow untrusted local execution. Production startup validates required configuration; providers can still be unavailable.
- **AI:** set approved `GEMINI_MODEL` and `GEMINI_API_KEY` privately; example model is `gemini-3.5-flash-lite`. Confirm access and quota. Development fallback scoring is not equivalent to real Gemini evaluation.
- **Flags:** `JOBS_ENABLED` defaults false; activate only after job schema/permissions are verified. Pausing stops new admissions/posting but preserves existing applicant access and owner management. `TEACHBACK_ENABLED` and `VITE_ENABLE_TEACHBACK` default false. Existing proof verification should remain available. Default flags do not prove deployed configuration.
- Use approved synthetic accounts. Candidate signup and privileged role provisioning follow server rules. Never publish shared privileged demo credentials; coordinate access privately.

## Supabase migration reconciliation

For a new isolated project review [schema.sql](../backend/supabase/schema.sql), which consolidates schema and job changes. Never blindly replay it or every historical migration against existing production data. Back up and verify recovery, inspect actual schema/grants/history, and test approved missing changes in staging first.

Repository artifacts in logical feature/dependency order (not replay commands):

| File under [backend/supabase/migrations](../backend/supabase/migrations/) | Purpose |
| --- | --- |
| `20261231_recruiter_info.sql` | Recruiter/profile metadata |
| `20261231_teachback.sql` | Private TeachBack sessions/evidence |
| `20261231213000_atomic_shortlist_cutoff.sql` | Atomic shortlist/cutoff |
| `20261231220000_task_scoped_rounds.sql` | Assessment-specific rounds, locking and invitations |
| `20270101170000_job_applications.sql` | Jobs/applications and transactional RPCs |
| `20270101173000_job_bound_task_publication.sql` | Private job-only task publication and applicant guards |

**Historical collision:** the first two files both use version `20261231`. Hosted ledger IDs differ from repository filenames. Do not blindly use `supabase db push`, rename/replay historical SQL or repair the ledger. Reconcile the physical schema and migration history with the owner first.

Production ledger inspected on 2 January included `teachback_sessions_private_evidence` (20261231090917), `atomic_shortlist_cutoff` (20261231164809), `task_scoped_rounds` (20261231164818), `job_applications` (20270102083350) and `job_bound_task_publication` (20270102083405). Recruiter metadata is not separately identifiable by that filename; ledger evidence alone does not establish full schema parity. No migration was applied for this documentation update.

## Security and operational boundaries

- Server roles and authenticated identity determine access. RLS and explicit grants protect job data, private evidence and identities. Verify actual hosted grants, RPC execution roles, empty search paths, policies and concurrency during staging work.
- Job publication binds a private draft and round/job pointer transactionally. Job-only assessments are not public catalog tasks; applications are idempotent and authorization is checked before reading, running or publishing. Do not roll back to code ignoring job pointers after applications exist.
- Scores and review decisions lock per round. Reveal requires locked scores plus the specific recruiter's eligible accepted invitation. Pending, declined and expired invitations keep identity sealed. See [consent](../INTERVIEW_CONSENT.md) and [rounds](../REVIEW_ROUNDS.md).
- The backend issues and verifies HS256 JWS (`header.payload.signature`, HMAC-SHA256). Public verification uses issuer-held signing material, not a public key. TeachBack's supplementary token links to a SHA-256 digest of the base credential; base 70:30 scoring is unchanged.
- Redaction is best-effort, not complete anonymity. AI rubric scoring and process metadata require human judgment. Do not expose PII, actual secrets, private tests or reusable tokens in docs/video.
- On-device drafts and cached public briefs support intermittent connectivity. Sensitive job briefs require online application checks, real evaluation needs connectivity, and browser cache may be evicted. Practice Lab is separate from official scores.

## Recorded release evidence

As checked on 2 January 2027:

| Component | Recorded state |
| --- | --- |
| GitHub main | `f1fcda73448741b20ba59ebd58f0651c92c35282`; successful [CI](https://github.com/VinitRao882/BeyondCampus/actions/runs/53293771792) |
| Combined release | [PR #16](https://github.com/VinitRao882/BeyondCampus/pull/16) merged at `2e5221fc2756f273af1a33a2da0c1445a1f44f91`, integrating consent, jobs and Practice Lab |
| Vercel | [Production alias](https://beyondcampus-cryptora.vercel.app/) points to READY frontend from `f1fcda7` |
| Render | Live backend deployment from release merge `2e5221f`; not the identical frontend SHA |
| Supabase | Production ledger records both job migrations above |

The team reported a synthetic hosted acceptance run covering application, coding, Gemini viva, proof verification including tamper rejection, anonymous shortlisting, invitation/acceptance and Practice Lab isolation. Raw recordings separately demonstrate 5/5 code and public proof verification; screenshots show pending consent, not completed reveal. A later recorder received HTTP 503 from viva question generation. Online reload draft persistence was reported, but genuine disconnection/restoration was not conclusively verified. This is not a fresh authenticated end-to-end run, SLA or production security certification.

For a future authorized release: confirm exact commits/CI, recovery and migration compatibility; verify staging using synthetic roles and hosted Postgres RLS/RPC; test role denials, runner/viva failure behavior, genuine versus tampered credentials, applicant-only access, application/closure races, locked-round consent and Practice Lab isolation. Test offline restore with network disabled; reconnect for real evaluation. Verify mobile/Hindi and keyboard paths. Only then consider approved production deployment and activation. No real recruitment decisions should rely on this prototype without further privacy, security, fairness and operational review.

## Historical design references

[Prior README technical reference](PRE_SUBMISSION_REFERENCE.md), [job pipeline evolution](../JOB_PIPELINE.md), [phase 1 integration](../PHASE1_INTEGRATION.md), [interview consent](../INTERVIEW_CONSENT.md), [review rounds](../REVIEW_ROUNDS.md). Historical branch notes and old test totals are not current release status. The README's contributions table describes overlapping work, not exclusive ownership.
