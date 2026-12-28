# Phase 1: Server-authoritative assessment credentials and shortlist
Base: feat/janhavi-backend-auth @ ff9f28b6c911818346d9c8de8bae0af89309eae0.
Proposed isolated patch; no changes have been pushed. Review with backend and recruiter owners before merging.

## What changes
- Server derives a stable opaque candidate ID from authenticated user IDs (local demo remains BC-104).
- Viva and publishing require an owned, persisted submission; posted score counts, candidate IDs, evidence state and transcript cannot override stored results.
- Proof uses standard HS256 compact signature encoding; verification checks the exact issued token in the current submission.
- Frontend does not issue server-looking credentials on network error, or show a default certificate before finishing assessment. Demo hashes are clearly labeled. Removed nonfunctional decorative QR.
- An assessment rerun invalidates old UI proof. Publish is acknowledged by backend before UI success.
- Production configuration rejects missing authentication or default/short proof signing secret.

## Integration steps
1. Apply this change on a separate review branch based on the above backend branch, not directly on main.
2. Supabase: run the additive migration shown below in SQL Editor (fresh schema includes it).
   `alter table public.submissions add column if not exists viva_result jsonb;`
3. In production configure APP_ENV=production, AUTH_REQUIRED=true, a unique randomly generated secret of at least 32 characters, Supabase credentials, and explicit CORS. Keep secrets server-side. Set VITE_USE_MOCK_API=false for real frontend mode.
4. Existing demo tokens must be regenerated after migration; prior hex signatures are intentionally not accepted. Live candidate ID can differ from the legacy ID displayed in the auth header; map consistently in later integration.
5. Run backend tests from backend with `python -m pytest tests -q` and frontend `npm test`, `npm run build`.
6. Confirm the end-to-end workflow with the actual hosted Supabase and Judge0/Gemini before release.

## Not addressed
This is NOT a production-readiness claim. Local Python execution still needs replacement by isolated Judge0 integration; backend viva remains local rubric; Supabase migration and real auth must be tested by team. Identity vault and recruiter access policies, demo reset, global workflow state, browser account-scoped caches, offline queue, deployment and merge with main remain separate work. Only the invoice task has a configured evaluator. Demo mode remains synthetic; do not use real personal data. The synthetic live profile remains the original placeholder. HS256 requires server verification, not independent public-key verification.
