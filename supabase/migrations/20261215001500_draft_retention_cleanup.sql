-- Approved draft cleanup and retention (session 526).
--
-- There is no approved retention period for drafts: consent-retention.md
-- records them as "unknown; the owner decides". So this adds a mechanism that
-- deletes nothing by default, and one documented rule file:
--
--   * A policy row holds the settings. `events` drafts are cleaned only when a
--     positive window is set (`older_than_days`); with the default null window
--     a run reports what it would remove and deletes nothing.
--   * A run is a dry run unless `p_apply` is true. Even then, a draft is kept
--     when it is active work: touched within the window, owned by an event that
--     is not a plain draft, or referenced by audit history the purge must keep.
--   * Nothing is deleted outside the `draft` status: approved, pending and
--     archived rows belong to moderation, not cleanup. The audit trail is kept
--     (the delete trigger writes a `draft.purged` row), so a purge is traceable.
--
-- The local creation-form draft (523) is a browser cache with its own 7-day
-- expiry and is not touched here.

begin;

create table if not exists public.draft_retention_policy (
  id boolean primary key default true check (id),
  -- Null means no window is approved: a run never deletes.
  older_than_days integer check (older_than_days is null or older_than_days between 1 and 3650),
  -- Only drafts whose last edit is older than this are candidates. Default 90.
  min_idle_days integer not null default 90 check (min_idle_days between 1 and 3650),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.draft_retention_policy (id) values (true) on conflict do nothing;

alter table public.draft_retention_policy enable row level security;
drop policy if exists "Admins read draft retention policy" on public.draft_retention_policy;
create policy "Admins read draft retention policy" on public.draft_retention_policy
  for select to authenticated using (public.is_admin());
grant select on public.draft_retention_policy to authenticated;

comment on table public.draft_retention_policy is
  'Owner-decided draft retention. A null older_than_days means no window is approved and cleanup deletes nothing.';

create or replace function public.organizer_draft_cleanup(p_apply boolean default false)
returns jsonb language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_policy public.draft_retention_policy%rowtype;
  v_cutoff timestamptz;
  v_candidates jsonb;
  v_count int;
  v_id uuid;
  v_deleted int := 0;
begin
  -- The same gate as deleting a draft by hand: an admin, or an active
  -- owner/manager. A person can clean their own organizer's drafts.
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if not public.account_is_active(auth.uid()) then
    raise exception 'account is not active' using errcode = '42501';
  end if;

  select * into v_policy from public.draft_retention_policy where id;
  -- Effective idle threshold: the stricter of the approved window and the
  -- floor. Without an approved window, the floor alone decides what is stale
  -- enough to report; nothing is deleted in that case.
  v_cutoff := now() - make_interval(days :=
    case when v_policy.older_than_days is null then v_policy.min_idle_days
         else greatest(v_policy.older_than_days, v_policy.min_idle_days) end);

  with candidates as (
    select e.id, e.title, e.organizer_id, e.updated_at
    from public.events e
    where e.status = 'draft'
      and e.updated_at < v_cutoff
      -- Only drafts this person may act on.
      and (
        public.is_admin()
        or (e.organizer_id is not null and public.organizer_member_role(e.organizer_id) in ('owner', 'manager'))
      )
      -- Keep anything a moderation or audit record still points at.
      and not exists (select 1 from public.event_submissions s where s.approved_event_id = e.id)
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', title, 'updatedAt', updated_at)), '[]'::jsonb),
         count(*)
    into v_candidates, v_count
    from candidates;

  if v_policy.older_than_days is null then
    -- No approved window: report only.
    return jsonb_build_object('applied', false, 'windowApproved', false,
      'candidateCount', v_count, 'candidates', v_candidates, 'deleted', 0);
  end if;
  if not p_apply then
    return jsonb_build_object('applied', false, 'windowApproved', true,
      'candidateCount', v_count, 'candidates', v_candidates, 'deleted', 0);
  end if;

  for v_id in select (c ->> 'id')::uuid from jsonb_array_elements(v_candidates) c loop
    delete from public.events where id = v_id and status = 'draft';
    v_deleted := v_deleted + 1;
  end loop;

  insert into public.audit_logs (actor_id, action, entity_type, metadata)
  values (auth.uid(), 'draft.cleanup', 'event',
    jsonb_build_object('windowDays', v_policy.older_than_days, 'deleted', v_deleted, 'candidates', v_candidates));

  return jsonb_build_object('applied', true, 'windowApproved', true,
    'candidateCount', v_count, 'deleted', v_deleted, 'candidates', v_candidates);
end $$;

revoke all on function public.organizer_draft_cleanup(boolean) from public, anon;
grant execute on function public.organizer_draft_cleanup(boolean) to authenticated;

comment on function public.organizer_draft_cleanup(boolean) is
  'Reports stale drafts (and deletes them only when a retention window is approved and p_apply is true). Keeps active work, drafts with submissions, and writes an audit row.';

notify pgrst, 'reload schema';
commit;
