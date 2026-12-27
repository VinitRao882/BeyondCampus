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
  G --> H["Two-Step Reveal Gate (/recruiter/reveal)"]
```

1. **Zero-Pedigree Evaluation**: Candidate identities (`realName`, `college`, `collegeTier`, `cgpa`) are isolated behind `scoresLocked && identitiesRevealed`.
2. **Offline-Resilient PWA**: Task briefs and editor code auto-save to IndexedDB (`idb-keyval`) every 5 seconds via `useOfflineSync`.
3. **Metadata-Only Telemetry**: `useTelemetry` tracks 30s edit cadence, paste bursts (>40 chars flagged, without storing raw clipboard text), and `visibilitychange` tab switches.
4. **PII Redaction & Cryptographic Proof**: `redactPII` masks institutions, emails, and phone numbers in viva transcripts; `createSkillProofToken` signs a compact JWS (`header.payload.sha256`) verifiable via Web Crypto.

---

## Application Routes

| Route | Role | Key Capabilities |
| :--- | :--- | :--- |
| `/` | Landing | EN/HI hero, lean metrics strip, role workspace launcher |
| `/login` | Public | Supabase Auth (Email/Password) or Demo Role switcher when keys are blank |
| `/candidate/task` | Candidate (Protected) | Bilingual task brief, requirements, hidden test preview, offline brief cache |
| `/candidate/workspace` | Candidate | Python editor (`Tab` indent), IndexedDB 5s auto-save, live telemetry, simulated Judge0 runner |
| `/candidate/viva` | Candidate | 2-minute countdown timer, sample defense helper, live PII redaction detection |
| `/candidate/proof-card` | Candidate | Compact JWS (`SHA-256`) Proof Card, copy/verify signature, publish as `BC-104` |
| `/reviewer/console` | Reviewer | Queue filters, 30s edit cadence chart, redacted transcripts, `Clear` / `Uphold` / `Verified` actions |
| `/recruiter/dashboard` | Recruiter | Dynamic shortlist cutoff slider (`40–95`), ranked table, Blind Dossier sidebar |
| `/recruiter/comparison` | Recruiter | Résumé Baseline vs. Blind Shortlist bias impact KPIs & comparison table |
| `/recruiter/reveal` | Recruiter | Two-step Reveal Gate (Step 1: Lock Blind Scores → Step 2: Audited Reveal) + Audit Log |

---

## 3-Minute Demo Walkthrough

1. Open `/recruiter/comparison` to see the 3 synthetic baseline candidates:
   - **`BC-101` (Candidate A)**: Rejected by résumé screen (*Unranked college*), **5/5 tests + Strong defense → #1 Shortlisted** in Blind Mode.
   - **`BC-102` (Candidate B)**: Shortlisted by résumé screen (*Tier-1 college*), **2/5 tests + Weak defense → Not shortlisted** in Blind Mode.
   - **`BC-103` (Candidate C)**: Auto-flagged on a 180-char paste burst, **Cleared** after live adaptation in Reviewer Console (`rubricScore: 61 < 75` cutoff).
2. Run through `/candidate/task` → `/candidate/workspace` → `/candidate/viva` → `/candidate/proof-card` and click **Publish to Blind Review Queue** to add your live submission (`BC-104`) into `/reviewer/console` and `/recruiter/dashboard`.
3. Open `/recruiter/reveal`, lock blind scores first, then confirm the audited reveal to unlock identities.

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
- **Backend:** FastAPI, Pydantic v2, Uvicorn, isolated Python test-runner subprocess, Supabase Python SDK (`supabase`) + SQLite fallback
- **Offline Storage:** `idb-keyval` (IndexedDB) + `localStorage` workflow persistence
- **Security & Privacy:** Web Crypto / HMAC-SHA256 JWS Proof Cards, PII redaction, and Supabase RLS isolating `candidate_identities`
- **Testing & CI:** `node --test` (frontend) + `pytest` (backend) + GitHub Actions
