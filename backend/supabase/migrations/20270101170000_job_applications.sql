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
