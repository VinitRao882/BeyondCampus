# BeyondCampus — Proof Over Pedigree

**Repository:** [VinitRao882/BeyondCampus](https://github.com/VinitRao882/BeyondCampus)
**Team:** Cryptora · Incursion 2027 (Track 3: FH-4 Proof Over Pedigree)
**Tagline:** *Judge the skill, not the college.*

BeyondCampus is a blind, skill-first hiring engine built for real day-one engineering evaluation. Candidates complete practical FastAPI debugging tasks in an offline-resilient PWA, record lightweight metadata-only process telemetry, defend their solution in a 2-minute auto-redacted viva, and earn a verifiable SHA-256 Skill Proof Card — while names, colleges, and CGPA remain locked behind a two-step **Reveal Gate**.

---

## Architecture & End-to-End Flow

```mermaid
flowchart LR
  A["Candidate Task Brief (/candidate/task)"] --> B["Code Workspace (/candidate/workspace)"]
  B --> C["2-Min Live Viva (/candidate/viva)"]
  C --> D["SHA-256 Proof Card (/candidate/proof-card)"]
  D --> E["Reviewer Console (/reviewer/console)"]
  E --> F["Recruiter Shortlist (/recruiter/dashboard)"]
  F --> G["Resume vs Blind Demo (/recruiter/comparison)"]
  G --> H["Consent-based Reveal Gate (/recruiter/reveal)"]
```

1. **Zero-Pedigree Evaluation**: Candidate identities (`realName`, `college`, `collegeTier`, `cgpa`) remain sealed in live rounds until scores are locked and the candidate accepts the specific recruiter’s interview invitation. See [INTERVIEW_CONSENT.md](INTERVIEW_CONSENT.md).
2. **Offline-Resilient PWA**: Task briefs and editor code auto-save to IndexedDB (`idb-keyval`) every 5 seconds via `useOfflineSync`.
3. **Metadata-Only Telemetry**: `useTelemetry` tracks 30s edit cadence, paste bursts (>40 chars flagged, without storing raw clipboard text), and `visibilitychange` tab switches.
4. **PII Redaction & Cryptographic Proof**: `redactPII` masks institutions, emails, and phone numbers in viva transcripts; `createSkillProofToken` signs a compact JWS (`header.payload.sha256`) the backend issues and verifies production credentials; the browser demo only checks simulated integrity.

---

## Application Routes

| Route | Role | Key Capabilities |
| :--- | :--- | :--- |
| `/` | Landing | EN/HI hero, lean metrics strip, role workspace launcher |
| `/login` | Public | Supabase Auth (Email/Password) or Demo Role switcher when keys are blank |
| `/candidate/task` | Candidate (Protected) | Bilingual task brief, requirements, hidden test preview, offline brief cache |
| `/candidate/workspace` | Candidate | Python editor (`Tab` indent), IndexedDB 5s auto-save, live telemetry, Judge0 remote evaluation or explicitly labelled demo simulation |
| `/candidate/viva` | Candidate | 2-minute countdown timer, sample defense helper, live PII redaction detection |
| `/candidate/proof-card` | Candidate | Compact JWS (`SHA-256`) Proof Card, copy/verify signature, publish using the authenticated anonymous candidate ID |
| `/verify` | Public | Verify a copied credential against the issuer or check simulated demo integrity |
| `/admin` | Reviewer | Provision eligible verified accounts |
| `/reviewer/console` | Reviewer | Queue filters, 30s edit cadence chart, redacted transcripts, `Clear` / `Uphold` / `Verified` actions |
| `/recruiter/dashboard` | Recruiter | Dynamic shortlist cutoff slider (`40–95`), ranked table, Blind Dossier sidebar and private test-case task publishing |
| `/recruiter/comparison` | Recruiter | Résumé Baseline vs. Blind Shortlist bias impact KPIs & comparison table |
| `/recruiter/reveal` | Recruiter | Lock blind scores → Invite shortlisted candidates → Reveal only after their acceptance + Audit Log |

---

## 3-Minute Demo Walkthrough

1. Open `/recruiter/comparison` to see the 3 synthetic baseline candidates:
   - **`BC-101` (Candidate A)**: Rejected by résumé screen (*Unranked college*), **5/5 tests + Strong defense → #1 Shortlisted** in Blind Mode.
   - **`BC-102` (Candidate B)**: Shortlisted by résumé screen (*Tier-1 college*), **2/5 tests + Weak defense → Not shortlisted** in Blind Mode.
   - **`BC-103` (Candidate C)**: Auto-flagged on a 180-char paste burst, **Cleared** after live adaptation in Reviewer Console (`rubricScore: 61 < 75` cutoff).
2. Run through `/candidate/task` → `/candidate/workspace` → `/candidate/viva` → `/candidate/proof-card` and click **Publish to Blind Review Queue** to add your submission (the active candidate ID; demo submissions are simulated) into `/reviewer/console` and `/recruiter/dashboard`.
3. Open `/recruiter/reveal`, lock blind scores first, then invite an eligible candidate. In a live round, the candidate accepts from My Dashboard and the recruiter refreshes the Reveal Gate. The fictional mock cohort retains its original simulated reveal.

---

## Environment Setup

### Prerequisites
- **Node.js `>=20.0.0`** (pinned in [`.nvmrc`](./.nvmrc)) and **npm**
- **Git** (for collaborating via [VinitRao882/BeyondCampus](https://github.com/VinitRao882/BeyondCampus))

### Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Create your local environment file from the template
cp .env.example .env.local   # PowerShell: Copy-Item .env.example .env.local

# 3. Start the Vite dev server
npm run dev

# 4. Run unit tests
npm test

# 5. Build production bundle
npm run build
```

### Environment Variables (`.env.example` → `.env.local`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | `http://localhost:8000/api/v1` | FastAPI backend base URL when live API mode is enabled |
| `VITE_USE_MOCK_API` | `true` | Uses local synthetic data & simulated Judge0 runner (`true` / `false`) |
| `VITE_SUPABASE_URL` | *(empty)* | Supabase project URL (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | *(empty)* | Client-safe Supabase publishable key (`sb_publishable_...`) |
| `VITE_AUTH_MODE` | `auto` | `auto` (Supabase Auth when configured, else Demo Role Auth), `supabase`, or `demo` |
| `VITE_APP_NAME` | `BeyondCampus` | Application display name |
| `VITE_DEFAULT_LANG` | `en` | Default UI language on first visit (`en` or `hi`) |
| `VITE_SHORTLIST_CUTOFF` | `75` | Default recruiter rubric shortlist cutoff (`40`–`95`) |
| `VITE_PASTE_FLAG_THRESHOLD` | `40` | Character length threshold above which paste bursts are flagged |

> **Note:** `.env`, `.env.local`, and `.env.*.local` are gitignored in [`.gitignore`](./.gitignore). Never commit secrets or personal credentials. Consistent editor formatting across Windows/macOS/Linux is enforced via [`.editorconfig`](./.editorconfig).

---

## Project Structure

```text
BeyondCampus-main/
├── .github/
│   ├── CODEOWNERS
│   ├── pull_request_template.md
│   ├── ISSUE_TEMPLATE/
│   └── workflows/ci.yml
├── backend/                 # FastAPI + Supabase backend
│   ├── app/                 # main.py, evaluator.py, security.py, store.py, schemas.py, config.py
│   ├── supabase/schema.sql  # Postgres + RLS schema isolating candidate_identities
│   ├── tests/test_api.py    # FastAPI TestClient & evaluator pytest suite
│   ├── .env.example
│   └── requirements.txt
├── src/
│   ├── components/          # Navbar, OfflineBanner, EvidenceBadge
│   ├── hooks/               # useBeyondCampusState, useI18n, useOfflineSync, useTelemetry
│   ├── pages/
│   │   ├── Landing.jsx
│   │   ├── candidate/       # TaskBrief, Workspace, LiveViva, ProofCard
│   │   ├── reviewer/        # Console
│   │   └── recruiter/       # Dashboard, Comparison, RevealGate
│   └── services/            # api.js, env.js, mockData.js, proof.js
├── tests/
│   └── beyondcampus.test.mjs
├── .editorconfig
├── .env.example
├── .nvmrc
├── CONTRIBUTING.md
├── package.json
└── vite.config.js
```

---

## 4-Member Team Ownership & GitHub Collaboration

BeyondCampus is partitioned into 4 tracks so all 4 team members can build in parallel on GitHub without merge conflicts:

| Member | Track | Owned Files / Modules |
| :--- | :--- | :--- |
| **Janhavi (`@janhavi2275`)** | FastAPI + Supabase Backend, Auth, Shared State, Services & Tests | `backend/*`, `src/services/*`, `src/context/AuthContext.jsx`, `src/pages/Auth.jsx`, `src/components/ProtectedRoute.jsx`, `src/hooks/useBeyondCampusState.js`, `tests/*` |
| **Vinit (`@VinitRao882`)** | Design System, Landing UI, Theme/Sidebar/Charts, CI & Repo Config | `src/pages/Landing.jsx`, `src/components/*`, `src/context/ThemeContext.jsx`, `src/index.css`, `.github/*` |
| **Ziyan (`@ziyandevnikar`)** | Candidate PWA, Task Brief, Code Workspace, Viva & Proof Card | `src/pages/candidate/*`, `src/hooks/useOfflineSync.js`, `src/hooks/useTelemetry.js`, `src/hooks/useI18n.js` |
| **Shivraj (`@shivkalyankar18`)** | Reviewer Console & Recruiter Portal (Dashboard, Comparison, Reveal Gate) | `src/pages/reviewer/*`, `src/pages/recruiter/*` |

Read [CONTRIBUTING.md](./CONTRIBUTING.md) for the complete 4-member branch workflow (`main` ← `dev` ← `feat/<member>-<scope>`), PR checklist, and Git initialization instructions.

---

## Backend Setup (FastAPI + Supabase)

The backend lives in [`backend/`](./backend/) and supports both **Supabase Postgres** (via `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`) and zero-config **local SQLite** fallback (`backend/data/beyondcampus.db`):

```bash
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1   # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
Copy-Item .env.example .env

# Run backend tests
pytest -q

# Start FastAPI server on http://localhost:8000
uvicorn app.main:app --reload --port 8000
```

To connect your frontend to the live FastAPI backend instead of mock data, set `VITE_USE_MOCK_API=false` in `.env.local`. To persist data in Supabase, run [`backend/supabase/schema.sql`](./backend/supabase/schema.sql) in the Supabase SQL Editor and add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to `backend/.env`.

---

## Tech Stack

- **Frontend:** React 18, Vite 6, React Router v7, Tailwind CSS v4, Lucide Icons
- **Backend:** FastAPI, Pydantic v2, Uvicorn, Judge0 remote evaluation, Gemini viva, Supabase Python SDK (`supabase`) + SQLite fallback
- **Offline Storage:** `idb-keyval` (IndexedDB) + `localStorage` workflow persistence
- **Security & Privacy:** Web Crypto / HMAC-SHA256 JWS Proof Cards, PII redaction, and Supabase RLS isolating `candidate_identities`
- **Testing & CI:** `node --test` (frontend) + `pytest` (backend) + GitHub Actions

## Final integrated API and deployment

Use **one** FastAPI entry point: from `backend/`, run `python -m uvicorn app.main:app --host 127.0.0.1 --port 8000`. The older `main:app` entry point now forwards to this same app. Do not deploy the old standalone evaluator modules. The mock UI remains the default unless `VITE_USE_MOCK_API=false`.

### Live staging (with synthetic data)

1. In a test Supabase project, run `backend/supabase/schema.sql` in the SQL editor. It is additive for existing submissions and removes public access to private task tests, identity and assessment evidence. Review any custom database policies separately before using real data. Back up the database first.
2. Create test accounts in Supabase Auth, then provision recruiter/reviewer roles in the protected profiles table as the authorized database administrator. Existing roles need checking. Do not expose the service key to the browser. Use synthetic profiles only.
3. Configure backend variables from `backend/.env.example`: Supabase URL/key, `AUTH_REQUIRED=true`, unique proof signing secret, Judge0 URL and credentials if needed, and Gemini key/model. Set `APP_ENV=production`, `ALLOW_LOCAL_PYTHON_EXEC=false`, and `CORS_ORIGINS` to the exact deployed frontend origin. Production startup rejects missing services and local execution. Use an authorized Judge0 sandbox with network disabled, resource limits and no host secrets. Do not route candidate code to an untrusted public service with personal data.
4. Deploy the backend as a Python service using root command `cd backend && python -m uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}` after installing `backend/requirements.txt`. Verify `/api/v1/health`; configured flags do not prove the services work.
5. Deploy the frontend as a static site: install `npm ci`, build `npm run build`, publish `dist`, configure SPA rewrite to `index.html`. Set `VITE_API_URL=https://YOUR-API/api/v1`, `VITE_USE_MOCK_API=false`, `VITE_AUTH_MODE=supabase`, `VITE_SUPABASE_URL` and the public publishable key. Rebuild after changing these variables.
6. In a fresh test browser, sign in as recruiter, create a Python stdin/stdout task with 1–5 secret expected-output cases, then sign in as candidate and choose it in Task Brief. Submit code, load stored viva questions, grade the answers, verify the proof, publish, review as reviewer, and lock and invite as recruiter, accept or decline as candidate, refresh and re-lock as recruiter. Repeat the default FastAPI task and the three synthetic candidate comparison. Verify a Judge0/Gemini outage yields an explicit error, not a credential.
7. Open the deployed app online first, then disconnect. Verify draft restoration and cached brief. Offline drafts are stored on that device; cannot run real assessments until connectivity returns. Test using actual mobile devices; browser cache can be evicted.

Development only: explicitly set `ALLOW_LOCAL_PYTHON_EXEC=true` for a trusted local evaluator test with no Judge0 URL. Never allow arbitrary public users to reach a development server. The development runner's AST checks are not a security boundary. With no Gemini key, the dev rubric is clearly labeled and must not be treated as real AI evaluation. Custom tasks require Judge0 even in development.

Built-in Judge0 tasks compare the returned values with server-held expected results; no remote pass/fail reports are trusted. Custom task test outputs are compared on the server. These are still assessment signals rather than proof that a person wrote code; AI scoring, browser telemetry and redaction remain imperfect and require human review. Synthetic seeded candidates are not evidence of real people or measured population-level fairness. Do not use the hackathon prototype for actual recruitment without further review of tenant isolation, transaction concurrency, privacy and evaluator abuse.

The supplied demo baseline uses fictional profiles from `src/services/mockData.js` / `backend/app/seed.py`, with manually selected scores and evidence flags. Show the résumé-versus-blind change for the same three fictional records; it illustrates the workflow, not a statistically valid measurement of hiring bias.

### FH-4 Must-Show Demo (official Final Hour dossier, pages 6–7)

- Use the same Python backend role and three fictional candidates: BC-101 (unranked college, strong work), BC-102 (well-known college, weak work), BC-103 (flagged paste, human-reviewed). For the default cutoff 75, the synthetic résumé shortlist is BC-102 and the blind shortlist is BC-101: one added, one removed, two of three decisions changed. The Comparison page computes those figures from the current demo cohort; additional submissions do not have a real résumé baseline.
- Demonstrate an actual reviewer decision before the recruiter locks/reveals identities, and show the employer-facing evidence. These are simulated hiring decisions, not actual recruitment results. The three seeded assessments are intentionally fictional, not results from real applicants.
- Demo the Hindi toggle, mobile-sized workspace, written viva alternative and offline draft restoration. Reconnect for actual Judge0/Gemini runs.
- Verified users may register as candidates. A reviewer can provision an eligible verified account without assessment activity via the role management panel; bootstrap the first reviewer securely in Supabase according to step 2. The public verifier at `/verify` accepts a copied JWS token; development/demo tokens are not production credentials.
- Live staging still requires the actual credentials, migrated database, deploy URLs, and a low-end mobile/slow-network check. Do not represent mocked providers as a live demo.


### Optional Vercel Sandbox execution provider

Deploy `sandbox-runner/` as a separate Vercel Hobby project (Other framework, OIDC enabled). Set a randomly generated `RUNNER_SECRET` as a sensitive production variable; set the identical value as `SANDBOX_RUNNER_TOKEN` only on Render. Set `CODE_EXECUTION_PROVIDER=vercel-sandbox` and `SANDBOX_RUNNER_URL` to the project's `/api/execute` HTTPS endpoint. Never add these secrets to the frontend or Git. Keep `ALLOW_LOCAL_PYTHON_EXEC=false`. Judge0 remains supported; select it with `CODE_EXECUTION_PROVIDER=judge0`. The runner executes in disposable network-denied microVMs, and FastAPI compares outputs against server-held expectations. Hobby quotas are capped; quota exhaustion returns an unavailable error, not a simulated passing result. Credentials record the actual engine.

### Optional TeachBack AI (feature-gated)

TeachBack is a supplemental, code-grounded defense after the ordinary Skill Proof Card. It uses the existing Gemini configuration: Teach (40), Correct (30), Apply (30). Each round has two criteria; full/partial/missed credit is calculated on the server. Partial credit is rounded down per criterion. Model scores are not accepted; positive grades need a verbatim quotation from the redacted answer. The AI can still misjudge technical correctness, so evidence is advisory and requires human judgment. The original 70:30 coding/viva rubric, integrity flags, reviewer decisions and shortlist ordering are unchanged.

- Apply `backend/supabase/migrations/20261231_teachback.sql` to an approved test database first. It creates a new private service-role-only table. Do not execute the entire schema on an existing production database.
- Set backend `TEACHBACK_ENABLED=true` and frontend `VITE_ENABLE_TEACHBACK=true` (live API mode); both default false. No new provider, model subscription or paid service is activated. Existing Gemini quota applies (four model requests for a complete session; failures may require retries).
- Candidate: complete ordinary coding/viva, open TeachBack from the sidebar or optional Proof Card branch, finish three rounds, then explicitly publish or attach via the original Proof Card while review is unlocked. Recruiter sees only criterion scores; reviewer gets redacted questions and supporting quotes. No automatic human clearance or identity reveal. Existing publications without TeachBack remain unchanged; if already reviewed or score-locked, no supplementary evidence can be newly published without an authorized new assessment cycle.
- The supplemental signed token links to the exact SHA-256 digest of the stored base credential and the stored round evidence. The public verification page detects the supplemental token automatically, even when new TeachBack sessions are disabled. It is not a replacement for the base token.
- Typed drafts and cached session are scoped to the account and submission in IndexedDB (local device, not an encrypted vault). Network loss permits draft editing, not AI scoring. Reconnect and reload to reconcile the round. Native speech recognition is optional and can use browser/vendor online services; typed input works without it. Optional camera preview remains local, no recording, upload, face analysis or scoring. Automatic identifier redaction is best effort; do not enter personal details.
- Enable only after migration and a staging walkthrough with real Gemini, Supabase roles, both languages, offline reload, microphone permission and camera cleanup on physical devices. Automated backend tests mock Gemini and use SQLite; they do not certify live credentials, security of browser hardware or physical devices. Disable both flags to hide the feature without deleting records.

TeachBack interaction update: Learner reflection and next question are produced with the grade in one Gemini request. Quotation matching tolerates whitespace and prose punctuation and maps back to the original redacted answer; unsupported quotations are visibly flagged for human review, never credited. The selected code line and browser-reported paste count are advisory only. The Apply round locks a prediction before remote execution of a new public case using the original stored submission; built-in tasks use a server-owned case and recruiter stdin/stdout tasks use a bounded AI-proposed example. Invalid custom cases use conceptual Apply without simulated execution. Prediction is supplementary, not proof of correctness or authorship. Reviewers can register agreement/disagreement separately from signed scores; the recruiter comparison remains supplementary only. No hidden test cases or expected answers are sent to Gemini. Full redacted answers are reviewer-only. Automatic redaction is best effort; free-tier AI provider data-use terms should be disclosed and synthetic data used for the demo.

Google deprecated Gemini 2.5 Flash on December 1, 2026 and routes its endpoint to Gemini 3.5 Flash-Lite; the example/default now explicitly selects `gemini-3.5-flash-lite`. Verify the existing Render `GEMINI_MODEL` value and the project's free-tier quota/availability in AI Studio before enabling (https://aistudio.google.com/docs/deprecations). No billing activation or service setting changes are part of this PR. TeachBack uses the configured model without automatic model discovery/fallback.

### Recruiter company metadata upgrade

Existing Supabase databases must apply `backend/supabase/migrations/20261231_recruiter_info.sql` before deploying the recruiter profile/task changes. The migration is additive and idempotent; previous tasks remain intact. The TeachBack migration is separate and must be applied before enabling TeachBack. Apply migrations to staging first. Skill matching is a discovery recommendation, not a restriction on assessment eligibility.
