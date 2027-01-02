# Assessment-specific blind review

The previous release used one global reveal/lock record. A recruiter closing that cohort blocked all candidates, even those taking a different assessment. The new workflow derives the review round from the persisted submission's task ID. Each task owns its own review queue, cutoff, scores lock, identity reveal and audit log.

- Existing cohort and identities are not migrated, reset, or reopened. Staff can view them in "Previous cohort (read-only)". The synthetic three-candidate comparison remains available; real results have no simulated résumé baseline.
- Candidate submission is authorized from the stored coding/viva proof; nothing changes the 70:30 score or integrity flags. TeachBack remains supplementary.
- Recruiter-created tasks are scoped to their recorded recruiter owner. Built-in platform assessments are shared by authorized recruiters; use a newly created assessment for an independent hiring round. A closed assessment cannot be reopened by re-locking identities.
- Staff see a task-specific opaque candidate ID. Candidate views remain account-specific. Only the inviting recruiter can see a candidate’s identity after scores have locked and that candidate has accepted the invitation. See [INTERVIEW_CONSENT.md](INTERVIEW_CONSENT.md).
- The single-row optimistic version check prevents a stale write from reopening a locked round or overwriting a simultaneous review/cutoff. Direct client table access is denied.

## Release order

1. Apply additive `backend/supabase/migrations/20261231220000_task_scoped_rounds.sql` after verifying the production backup and target project. It creates only the new table and grants access to the backend service role.
2. Deploy backend then frontend from the same approved PR; do not deploy the new frontend against an older backend. Verify authenticated task-scoped state before enabling public traffic.
3. Smoke-test using synthetic accounts and an unused assessment: submit, review, lock, invite, accept/decline, refresh, re-lock and verify a different task remains open. Do not lock production hiring assessments as a test.

If deployment is rolled back, retain the new table and review records; do not delete them. Older versions will not display the new task-specific queues. Do not roll the backend back to the pre-consent reveal implementation while real identities are present; it does not enforce candidate consent.
