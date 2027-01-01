-- BeyondCampus Supabase PostgreSQL Schema (Track 3: FH-4 Proof Over Pedigree)
-- Run this in Supabase Dashboard -> SQL Editor.
-- Strictly separates blind candidate evidence from restricted college/name identity vault.

create extension if not exists "pgcrypto";

-- 1. Practical Engineering Tasks
create table if not exists public.tasks (
  id text primary key,
  role jsonb not null,
  title jsonb not null,
  duration_minutes int not null default 25,
  difficulty jsonb not null,
  stack text[] not null default '{}',
  summary jsonb not null,
  requirements jsonb not null,
  hidden_tests_preview jsonb not null,
  starter_code text not null,
  solution_hint jsonb not null,
  created_at timestamptz not null default now()
);

-- 2. Blind Candidate Evidence (safe for Reviewer & Recruiter views)
create table if not exists public.candidates_blind (
  id text primary key,
  label text not null,
  task_id text not null references public.tasks(id),
  tests_passed int not null default 0,
  tests_total int not null default 5,
  rubric_score int not null default 0,
  viva_summary text not null default '',
  defense_rating text not null default 'Pending defense',
  evidence_status text not null check (evidence_status in ('verified', 'flagged', 'cleared')) default 'verified',
  telemetry jsonb not null default '{}'::jsonb,
  viva_transcript jsonb not null default '[]'::jsonb,
  reviewer_decision jsonb not null default '{}'::jsonb,
  resume_baseline text not null default 'Not shortlisted',
  blind_shortlist text not null default 'Not shortlisted',
  blind_rank int not null default 99,
  shortlisted boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 3. Restricted Identity Vault (NEVER readable directly from client/anon key)
create table if not exists public.candidate_identities (
  candidate_id text primary key references public.candidates_blind(id) on delete cascade,
  real_name text not null,
  college text not null,
  college_tier text not null,
  cgpa text not null
);

-- 4. Code Submissions & JWS Proof Cards
create table if not exists public.submissions (
  id text primary key,
  candidate_id text not null,
  task_id text not null references public.tasks(id),
  code text not null,
  passed_count int not null,
  total_count int not null,
  test_results jsonb not null,
  telemetry_logs jsonb not null default '{}'::jsonb,
  trust_signal text not null,
  proof_token text,
  created_at timestamptz not null default now()
);

-- Existing projects also need this additive migration.
alter table public.submissions add column if not exists viva_result jsonb;

-- 5. Singleton Reveal Gate State
create table if not exists public.reveal_state (
  id int primary key default 1 check (id = 1),
  shortlist_cutoff int not null default 75,
  scores_locked boolean not null default false,
  locked_at timestamptz,
  identities_revealed boolean not null default false,
  revealed_at timestamptz
);

-- 6. Immutable Audit Log
create table if not exists public.audit_log (
  id text primary key,
  action text not null,
  created_at timestamptz not null default now()
);

-- Enable Row-Level Security on all tables
alter table public.tasks enable row level security;
alter table public.candidates_blind enable row level security;
alter table public.candidate_identities enable row level security;
alter table public.submissions enable row level security;
alter table public.reveal_state enable row level security;
alter table public.audit_log enable row level security;

-- All task and evidence reads go through the API; hidden test inputs/outputs are private.
drop policy if exists "Public read tasks" on public.tasks;


drop policy if exists "Public read blind candidates" on public.candidates_blind;
-- Blind evidence is read through the authorized API, not directly by anon/authenticated.

-- Explicitly deny anon access to candidate_identities; FastAPI uses service_role ONLY after Reveal Gate unlock.
drop policy if exists "Deny anon identity read" on public.candidate_identities;
create policy "Deny anon identity read" on public.candidate_identities for select using (false);

-- 0. Authenticated User Profiles (role source of truth — never trust user_metadata)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('candidate', 'reviewer', 'recruiter')) default 'candidate',
  anonymous_code text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users view own profile" on public.profiles;
create policy "Users view own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

-- Public self-registration ALWAYS creates 'candidate' only; recruiter and admin/reviewer roles require server-side admin provisioning.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, anonymous_code)
  values (
    new.id,
    'candidate',
    'BC-' || upper(substr(replace(new.id::text, '-', ''), 1, 6))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Seed singleton reveal_state row
insert into public.reveal_state (id, shortlist_cutoff, scores_locked, identities_revealed)
values (1, 75, false, false)
on conflict (id) do nothing;

-- Final integration: private custom test cases + assessment provenance + sealed candidate profile details.
alter table public.tasks add column if not exists hidden_cases jsonb not null default '[]'::jsonb;
alter table public.tasks add column if not exists recruiter_info jsonb not null default '{}'::jsonb;
alter table public.submissions add column if not exists engine text;
alter table public.submissions add column if not exists questions jsonb;
alter table public.profiles add column if not exists profile_details jsonb not null default '{}'::jsonb;
revoke select on public.tasks, public.candidates_blind, public.candidate_identities, public.submissions, public.audit_log, public.reveal_state from anon, authenticated;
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

-- Additive; no existing rows are changed by applying this migration.
-- Only the backend service role can invoke this function.
create or replace function public.bc_update_shortlist_cutoff(new_cutoff integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare locked boolean;
begin
  if new_cutoff is null or new_cutoff < 40 or new_cutoff > 95 then
    raise exception 'Cutoff must be between 40 and 95';
  end if;
  select scores_locked into locked from public.reveal_state where id = 1 for update;
  if not found or locked then return false; end if;
  update public.reveal_state set shortlist_cutoff = new_cutoff where id = 1;
  update public.candidates_blind set
    shortlisted = evidence_status <> 'flagged' and rubric_score >= new_cutoff,
    blind_shortlist = case
      when evidence_status = 'flagged' then 'Flagged — human review required'
      when evidence_status = 'cleared' then case when rubric_score >= new_cutoff then 'Cleared & shortlisted' else 'Cleared; not shortlisted' end
      when id = 'BC-101' and rubric_score >= new_cutoff then '#1 Shortlisted'
      when rubric_score >= new_cutoff then 'Shortlisted'
      else 'Not shortlisted' end;
  return true;
end;
$$;
revoke execute on function public.bc_update_shortlist_cutoff(integer) from public, anon, authenticated;
grant execute on function public.bc_update_shortlist_cutoff(integer) to service_role;

-- New task-specific review cohorts; legacy cohort remains unchanged.
create table if not exists public.recruitment_rounds (
  id text primary key,
  version integer not null check (version > 0),
  payload jsonb not null
);
alter table public.recruitment_rounds enable row level security;
revoke all on public.recruitment_rounds from public, anon, authenticated;
grant select, insert, update on public.recruitment_rounds to service_role;
-- Additive only. Do not apply until the consent PR and staging plan are approved.
create table if not exists public.jobs (
  id text primary key,
  task_id text not null unique references public.tasks(id) on delete restrict,
  recruiter_id text not null,
  title text not null check (char_length(title) between 3 and 160),
  description text not null check (char_length(description) between 10 and 2000),
  status text not null check (status in ('open','closed')),
  created_at timestamptz not null default now()
);
create table if not exists public.applications (
  job_id text not null references public.jobs(id) on delete restrict,
  candidate_key text not null,
  created_at timestamptz not null default now(),
  primary key (job_id, candidate_key)
);
create index if not exists submissions_task_id_idx on public.submissions(task_id);
create index if not exists jobs_recruiter_idx on public.jobs(recruiter_id);
create index if not exists jobs_status_idx on public.jobs(status);
create index if not exists applications_candidate_idx on public.applications(candidate_key);
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
revoke all on public.jobs, public.applications from public, anon, authenticated;
grant select, insert, update on public.jobs to service_role;
grant select, insert on public.applications to service_role;

-- Job attachment and round CAS invalidation must commit together.
create or replace function public.bc_create_job(job jsonb, empty_round jsonb)
returns setof public.jobs
language plpgsql security invoker set search_path = ''
as $$
declare state jsonb;
begin
  if job->>'task_id' = 'legacy' or not exists (
    select 1 from public.tasks t where t.id = job->>'task_id'
      and t.recruiter_info->>'recruiterUserId' = job->>'recruiter_id'
  ) then
    raise exception 'Owned assessment required';
  end if;
  insert into public.recruitment_rounds(id,version,payload)
    values (job->>'task_id',1,empty_round) on conflict (id) do nothing;
  select r.payload into state from public.recruitment_rounds r
    where r.id = job->>'task_id' for update;
  if coalesce((state->>'scoresLocked')::boolean,false)
     or coalesce(state->'entries','{}'::jsonb) <> '{}'::jsonb or state ? 'jobId'
     or coalesce((state->>'hasAssessmentAttempt')::boolean,false)
     or exists (select 1 from public.submissions s where s.task_id = job->>'task_id') then
    raise exception 'Fresh assessment required';
  end if;
  update public.recruitment_rounds set version = version+1,
    payload = jsonb_set(payload, '{jobId}', to_jsonb(job->>'id')) where id = job->>'task_id';
  return query insert into public.jobs(id,task_id,recruiter_id,title,description,status)
    values (job->>'id',job->>'task_id',job->>'recruiter_id',job->>'title',job->>'description','open')
    returning *;
end;
$$;
revoke execute on function public.bc_create_job(jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.bc_create_job(jsonb,jsonb) to service_role;

-- Row lock serializes application admission with closing applications.
-- Retries of an already submitted application are idempotent even after close.
create or replace function public.bc_apply_job(application jsonb)
returns setof public.applications
language plpgsql security invoker set search_path = ''
as $$
declare job_status text;
begin
  select j.status into job_status from public.jobs j
    where j.id = application->>'job_id' for update;
  if not found then raise exception 'Job not found'; end if;
  if exists (select 1 from public.applications a
             where a.job_id=application->>'job_id' and a.candidate_key=application->>'candidate_key') then
    return query select a.* from public.applications a
      where a.job_id=application->>'job_id' and a.candidate_key=application->>'candidate_key';
    return;
  end if;
  if job_status <> 'open' then raise exception 'Applications closed'; end if;
  return query insert into public.applications(job_id,candidate_key)
    values (application->>'job_id',application->>'candidate_key') returning *;
end;
$$;
revoke execute on function public.bc_apply_job(jsonb) from public, anon, authenticated;
grant execute on function public.bc_apply_job(jsonb) to service_role;

-- Private job assessment drafts are immutable in purpose. Existing standalone
-- tasks stay public; existing job associations are retained without changing evidence.
alter table public.tasks add column if not exists job_only boolean not null default false;
update public.tasks t set job_only=true where exists (
  select 1 from public.jobs j where j.task_id=t.id
);
-- Existing marker index also protects paused checks against a stale API schema cache.
create index if not exists recruitment_round_job_marker_idx
  on public.recruitment_rounds ((payload->>'jobId'))
  where payload->>'jobId' is not null;
-- Only service-role writes tasks; no public/browser grants added.
create or replace function public.bc_create_job(job jsonb, empty_round jsonb)
returns setof public.jobs
language plpgsql security invoker set search_path = ''
as $$
declare state jsonb;
begin
  if job->>'task_id' = 'legacy' or not exists (
    select 1 from public.tasks t where t.id = job->>'task_id'
      and t.recruiter_info->>'recruiterUserId' = job->>'recruiter_id' and t.job_only
  ) then
    raise exception 'Owned assessment required';
  end if;
  insert into public.recruitment_rounds(id,version,payload)
    values (job->>'task_id',1,empty_round) on conflict (id) do nothing;
  select r.payload into state from public.recruitment_rounds r
    where r.id = job->>'task_id' for update;
  if coalesce((state->>'scoresLocked')::boolean,false)
     or coalesce(state->'entries','{}'::jsonb) <> '{}'::jsonb or state ? 'jobId'
     or coalesce((state->>'hasAssessmentAttempt')::boolean,false)
     or exists (select 1 from public.submissions s where s.task_id = job->>'task_id') then
    raise exception 'Fresh assessment required';
  end if;
  update public.recruitment_rounds set version = version+1,
    payload = jsonb_set(payload, '{jobId}', to_jsonb(job->>'id')) where id = job->>'task_id';
  return query insert into public.jobs(id,task_id,recruiter_id,title,description,status)
    values (job->>'id',job->>'task_id',job->>'recruiter_id',job->>'title',job->>'description','open')
    returning *;
end;
$$;
revoke execute on function public.bc_create_job(jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.bc_create_job(jsonb,jsonb) to service_role;
