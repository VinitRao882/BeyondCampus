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
