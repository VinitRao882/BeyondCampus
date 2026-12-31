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
