# BeyondCampus — Proof Over Pedigree

**Judge the skill, not the college.**

Team Cryptora · INCURSION 2027 · FH-4: Proof Over Pedigree (Blind Recruitment)

**[Open the live app](https://beyondcampus-cryptora.vercel.app/)** · [Verify a credential](https://beyondcampus-cryptora.vercel.app/verify) · [Technical setup](docs/SETUP_AND_DEPLOYMENT.md) · [Regression CI](https://github.com/VinitRao882/BeyondCampus/actions/runs/53293771792)

BeyondCampus is a skill-first recruitment prototype for early-career engineering talent. Instead of relying on college reputation or résumé keywords, recruiters review practical work, explanations and integrity evidence under a pseudonymous candidate ID. Candidates choose whether to share their identity with the inviting recruiter.

**Don't just submit code: defend it, adapt it, teach it, and choose when to reveal who you are.**

## Why it matters

A résumé can hide a capable fresher's potential. Our FH-4 demonstration uses three fictional candidates for the same role. With the default cutoff of 75:

| Candidate | Résumé-based decision | Blind skill-based decision |
| --- | --- | --- |
| BC-101 | Not shortlisted | Shortlisted (92/100) |
| BC-102 | Shortlisted | Not shortlisted (44/100) |
| BC-103 | Not shortlisted | Human-cleared, below cutoff (61/100) |

Two of three decisions change: BC-101 replaces BC-102. This is an **illustrative, simulated cohort**, not a study of hiring bias or measured improvement in fairness.

![Résumé versus skills comparison with three fictional candidates and two changed decisions](docs/screenshots/01-comparison.jpg)

## Judge walkthrough

1. **Recruiter:** create a private assessment and post a linked job from the recruiter dashboard.
2. **Candidate:** discover the job, apply, read the assessment, write Python code and run hidden tests in an isolated remote runner. Live Twist challenges candidates to adapt their work when applicable.
3. **Explain:** answer AI-assisted viva questions about the submitted solution. Optional TeachBack asks candidates to teach an AI learner, correct a misconception and predict an output.
4. **Prove:** obtain a server-signed Skill Proof Card; verify it using the public checker. Submit the result for anonymous review.
5. **Reviewer:** inspect limited integrity signals and review flagged work; these are evidence for a human decision, not a cheating verdict.
6. **Recruiter:** compare anonymous evidence, shortlist, close applications and lock the round before sending an interview invitation.
7. **Candidate:** accept or decline. Only an accepted, eligible invitation releases identity to that recruiter. Application, submission and shortlisting alone are not consent.
8. Try **Practice Lab**, English/Hindi, mobile navigation and local draft persistence separately from scored recruitment.

| Practical assessment (real synthetic demo run) | Public verification (same synthetic assessment) |
| --- | --- |
| ![Coding workspace showing five of five hidden tests passed](docs/screenshots/02-assessment.jpg) | ![Public checker showing verified credential, score and hidden-test result](docs/screenshots/03-proof-card.jpg) |

![Recruiter reveal gate with a pending invitation and identity still sealed](docs/screenshots/04-consent.jpg)

These cropped captures come from actual demo sessions, not mockups. Comparison is intentionally simulated; assessment and verification are real synthetic runs. The reveal image is from a separate round and shows pending consent, not successful identity disclosure.

## Capabilities and availability

| Capability | Status / scope |
| --- | --- |
| Job posting, applications, anonymous applicant pipeline | Hosted workflow exercised; backend `JOBS_ENABLED` controls admissions (off by default in code). |
| Practical coding, hidden tests, Live Twist | Implemented; remote runner and connectivity required. |
| AI Viva | Hosted Gemini-backed flow demonstrated; availability and quotas can affect execution. |
| TeachBack AI | Optional, feature-gated supplementary evidence; original score unchanged. |
| Signed Proof Card and public verifier | Hosted workflow exercised; server-signed HMAC-SHA256 (HS256). |
| Reviewer console, blind shortlisting, consent | Implemented; hosted synthetic acceptance testing reported invitation and consent flow. |
| Practice Lab | Hosted, isolated practice; does not change official results. |
| English/Hindi, responsive UI, PWA drafts | Implemented; local draft persistence demonstrated. Full disconnected restoration needs device verification. |
| Résumé-versus-blind comparison | Simulated three-candidate benchmark, not production applicant analytics. |

The live app is hosted on Vercel, with FastAPI on Render and Supabase for authentication and PostgreSQL. At the documentation baseline (2 January 2027), frontend commit `f1fcda7` and backend release merge `2e5221f` were live. Provider availability is not guaranteed; a later recorder received a viva service error. See [deployment evidence and limitations](docs/SETUP_AND_DEPLOYMENT.md).

## Architecture

```mermaid
flowchart LR
    UI["React / Vite PWA"] --> API["FastAPI · Render"]
    UI --> AUTH["Supabase Auth"]
    API --> DB["Supabase PostgreSQL · RLS"]
    API --> RUN["Remote runner · Vercel Sandbox / Judge0"]
    API --> AI["Gemini · Viva / TeachBack"]
    UI --> DRAFT["IndexedDB · local drafts"]
    API --> PROOF["HS256 signing / verification"]
```

The same assessment and review backend supports standalone and job-linked assessments. Jobs use private task publication, applicant authorization and server-derived pipeline state. Local development can use SQLite and labelled demo authentication/mock data.

## Privacy, integrity and limitations

- The backend controls scoring, private hidden tests, role authorization and recruiter-scoped identity disclosure.
- The rubric combines coding (70%) and defense (30%); optional TeachBack is supplementary.
- Proof Cards use compact JWS (`header.payload.signature`) with **HMAC-SHA256**. The issuer verifies signatures through the public checker; this is not public-key verification. Tokens exclude direct name/college fields.
- Best-effort PII redaction and limited paste/tab signals support human review. No mandatory webcam surveillance; TeachBack's optional camera preview is local.
- Drafts are saved on-device; real evaluation, applications, invitations and credential checks require the network. Job-only briefs require online authorization.
- This hackathon prototype uses synthetic records and is not validated for real hiring, population-level fairness or complete anonymity.

## Quick start

Requirements: Node.js 20+, Python 3.12 recommended (CI), Git.

```bash
npm ci
npm run dev
npm test
npm run build
```

The default frontend demo may use mock services. For the real local API, use environment templates and start FastAPI from `backend/`. Follow [setup, migrations, security and test guidance](docs/SETUP_AND_DEPLOYMENT.md). Never put private keys or demo passwords in Git.

## Team Cryptora — contributions

| Member | Contributions reflected in project history |
| --- | --- |
| Vinit Rao (@VinitRao882) | UI foundations, visual design, localization and frontend/auth fixes. |
| Janhavi (@janhavi2275) | Backend foundations, Supabase/auth, task and evaluation integration, account/recruiter flows and security features. |
| Ziyan Devnikar (@ziyandevnikar) | Assessment/proof security, sandbox integration, TeachBack, consent and jobs, integration/release coordination, testing and demo preparation. |
| Shivraj (@shivkalyankar18) | Coding evaluation, Judge0/Gemini viva integration and trust signals. |

Contributions overlap; this is not an exclusive ownership split. AI-assisted development and reviews (including GitHub Copilot) supported the team. See [commit history](https://github.com/VinitRao882/BeyondCampus/commits/main/) and [release PR #16](https://github.com/VinitRao882/BeyondCampus/pull/16).

## Further documentation

- [Setup, deployment and migration reconciliation](docs/SETUP_AND_DEPLOYMENT.md)
- [Interview consent](INTERVIEW_CONSENT.md) · [Review rounds](REVIEW_ROUNDS.md)
- [Job pipeline design history](JOB_PIPELINE.md) · [Phase 1 integration history](PHASE1_INTEGRATION.md)
- [Historical technical reference](docs/PRE_SUBMISSION_REFERENCE.md) · [Contributing](CONTRIBUTING.md)
