-- Additive, safe to rerun on existing deployments.
alter table public.tasks
  add column if not exists recruiter_info jsonb not null default '{}'::jsonb;
