# Candidate-controlled interview invitations (PR #11)

## Live workflow
1. Recruiter reviews anonymized results, finalizes the cutoff and locks the task's scores. Existing human review and ranking rules are unchanged.
2. In Reveal Identities, invite eligible shortlisted, non-flagged candidates individually. Only the authenticated recruiter who owns a custom assessment may invite from it. Shared platform tasks allow independent invitations from different authorized recruiters.
3. Candidate opens My Dashboard → Interview invitations, sees the assessment and sending recruiter's profile label, and explicitly accepts the disclosed profile fields or declines. No identity is returned before acceptance, and no response is queued offline.
4. On refresh, only the consenting candidate's saved submission profile is available to that recruiter. No email, phone, photo or bio is added to the disclosed data. Reviewers remain blind. Re-locking hides identities for that recruiter without reopening scores or invalidating the accepted invitation; only already accepted invitations can be shown again.

Pending invitations expire after **seven days**, enforced against the server clock. No background job is necessary; expiration is derived on each read/response. Re-sending an expired invitation creates a separate record; duplicate active sends and same-decision retries are idempotent. Declined or accepted invitations cannot be overwritten or repeatedly sent. Acceptance does not expire after the response deadline. This MVP does not implement consent revocation, interview scheduling, mail delivery or employer verification; relocking cannot undo information a recipient already saw.

## API and persistence
- POST `/api/v1/recruiter/invitations?roundId=...` with `candidateId` (round-specific alias).
- GET `/api/v1/candidate/invitations` lists only the authenticated candidate's invitations across tasks.
- POST `/api/v1/candidate/invitations/{id}/respond?roundId=...` with `decision: accepted | declined`.
- Existing state/candidates/reveal/relock endpoints project only consented identities for the requesting recruiter. They do not expose the internal invitation map, candidate storage keys or recipient account IDs. All API responses carry `Cache-Control: no-store`.
- Invitations and audit events extend the existing private `recruitment_rounds.payload` JSON record; each transition uses the existing compare-and-swap version guard for SQLite and Supabase. Existing rows without invitations default to sealed, even if previously round-wide revealed. No destructive migration or new grants; the task-round migration must already be installed. Previous-cohort records are preserved. The three fictional legacy seed candidates and frontend mock demo retain their simulated reveal; legacy live identities are no longer returned through the old gate.
- Candidate inbox scans the existing task catalog and reads private rounds server-side. Adequate for this small prototype; index/paginate invitations before large-scale usage.
- Invite events are private to the inviting recruiter and reviewers (anonymous audit action only); candidates receive their own invitation statuses. Pending expiration is represented by the immutable deadline rather than a scheduled audit write.

## Review checklist
- Local authorization/regression tests cover no reveal before acceptance, single-recruiter visibility, cross-candidate/round/role denial, shortlist restrictions, rejection, expiry, retries, concurrent accept/decline, legacy reveal flags, re-lock and unchanged scores.
- Confirm the real Supabase task-round migration and service-role-only grants in approved staging. Test synthetic users with actual JWTs, including separate recruiters on a shared task, and verify server responses in both languages and on mobile. No actual interview or real candidate data required.
- Deploy the consent-enforcing backend before its matching frontend only after approval. Old frontend can no longer trigger unrestricted disclosure against the new backend. **Do not roll back to the pre-consent backend while real candidate data exists**, since it would reintroduce unrestricted round-wide disclosure. Keep the additive state and audit history on rollback.

## Local validation for this draft
- Baseline: 52 frontend tests and 46 backend tests passed.
- Updated: 54 frontend tests, 51 backend tests and production build passed. Existing large Vite chunk and Python dependency deprecation warnings remain.
- Local headless Chromium smoke with real FastAPI + SQLite and synthetic authentication: desktop recruiter locks/sends invitations; mobile Hindi candidate explicitly accepts; mobile English candidate declines; recruiter refreshes, re-locks/re-shows accepted identity; another recruiter stays blind. This is not a hosted Supabase JWT or physical-device validation.
