-- Apply only after approval, before enabling TeachBack.
create table if not exists public.teachback_sessions (
  submission_id text primary key references public.submissions(id) on delete cascade,
  version integer not null check (version >= 0),
  payload jsonb not null
);
alter table public.teachback_sessions drop constraint if exists teachback_sessions_version_check;
alter table public.teachback_sessions add constraint teachback_sessions_version_check check (version >= 0);
alter table public.teachback_sessions enable row level security;
revoke all on public.teachback_sessions from public, anon, authenticated;
grant select, insert, update, delete on public.teachback_sessions to service_role;
