-- New task-specific review cohorts; legacy cohort remains unchanged.
create table if not exists public.recruitment_rounds (
  id text primary key,
  version integer not null check (version > 0),
  payload jsonb not null
);
alter table public.recruitment_rounds enable row level security;
revoke all on public.recruitment_rounds from public, anon, authenticated;
grant select, insert, update on public.recruitment_rounds to service_role;
