-- Existing membership writers go through the one grant rule.
--
-- 20261216130000_entity_access_invites.sql added entity_access_grant: owner
-- when the listing has no active owner, else a fallback role, decided under a
-- per-listing advisory lock. This migration replays the two functions that
-- already decided that rule themselves, unchanged except for the grant:
--
--   admin_review_entity_claim     (20261008000000_entity_workspaces.sql)
--   admin_assign_organizer_member (20261120000100_organizers_unique_name_city.sql)
--
-- Semantics per owner decision: a claim approval grants owner or editor
-- (was owner or manager), and an organizer assignment grants the chosen role
-- unless the organizer has no owner, in which case it grants owner.
-- Everything else in both bodies (messages, audit rows, return shapes) is kept
-- exactly as it was.

-- ------------------------------------------------------------
-- 1. Claim approval
-- ------------------------------------------------------------

create or replace function public.admin_review_entity_claim(p_claim_id uuid, p_approve boolean, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c public.entity_claims%rowtype;
  v_role text;
begin
  if not public.is_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  select * into c from public.entity_claims where id = p_claim_id for update;
  if not found then
    raise exception 'Claim not found' using errcode = 'P0002';
  end if;
  if c.status <> 'pending' then
    raise exception 'This claim was already decided.' using errcode = '23514';
  end if;

  if p_approve then
    v_role := public.entity_access_grant(c.entity_kind, c.entity_id, c.user_id, null, 'editor');
  end if;

  update public.entity_claims
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewer_id = auth.uid(), reviewed_at = now(), review_note = nullif(btrim(p_note), '')
   where id = c.id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, reason, target_type, target_id)
  values (auth.uid(), case when p_approve then 'entity_claim.approved' else 'entity_claim.rejected' end,
    c.entity_kind, c.entity_id, jsonb_build_object('claim_id', c.id, 'user_id', c.user_id, 'member_role', v_role),
    nullif(btrim(p_note), ''), c.entity_kind, c.entity_id);

  return jsonb_build_object('claim_id', c.id, 'approved', p_approve, 'member_role', v_role);
end $$;

revoke all on function public.admin_review_entity_claim(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.admin_review_entity_claim(uuid, boolean, text) to authenticated;

-- ------------------------------------------------------------
-- 2. Organizer assignment
-- ------------------------------------------------------------

create or replace function public.admin_assign_organizer_member(
  p_user_id       uuid,
  p_organizer_id  uuid default null,
  p_member_role   text default 'editor',
  p_new_organizer jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org       uuid := p_organizer_id;
  v_status    text;
  v_user      record;
  v_member    public.organizer_members%rowtype;
  v_outcome   text;
  v_prev_role text;
  v_created   boolean := false;
  v_constraint text;
  v_role      text;
begin
  if not public.is_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  if p_member_role is null or p_member_role not in ('owner', 'manager', 'editor') then
    raise exception 'Choose a team role: Owner, Manager or Editor.' using errcode = '22023';
  end if;
  if (p_organizer_id is null) = (p_new_organizer is null) then
    raise exception 'Choose an existing organizer or provide details for a new one.' using errcode = '22023';
  end if;

  select id, role, status into v_user from public.profiles where id = p_user_id;
  if v_user.id is null then
    raise exception 'User not found' using errcode = 'P0002';
  end if;
  if v_user.status <> 'active' then
    raise exception 'This account is % and cannot join an organizer team. Restore access first.', v_user.status
      using errcode = '22023';
  end if;

  if p_new_organizer is not null then
    -- Reuses the admin entity pipeline, including its duplicate-organizer
    -- refusal, so a new profile is created in this same transaction.
    begin
      v_org := (public.admin_entity_save('organizer', null, p_new_organizer) ->> 'id')::uuid;
    exception when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint in ('organizers_identity_uidx', 'organizers_slug_unique_idx')
         or sqlerrm = 'Duplicate or ambiguous organizer' then
        raise exception 'An organizer named % already exists. Assign the user to it instead.',
          btrim(p_new_organizer ->> 'name') using errcode = '23505';
      end if;
      raise;
    end;
    v_created := true;
  end if;

  select status into v_status from public.organizers where id = v_org for update;
  if v_status is null then
    raise exception 'Organizer not found' using errcode = 'P0002';
  end if;
  if v_status <> 'active' then
    raise exception 'Organizer is % and cannot receive new team members. Activate it first.', v_status
      using errcode = '22023';
  end if;

  select * into v_member from public.organizer_members
   where organizer_id = v_org and user_id = p_user_id for update;

  -- Last-owner protection stays here: the grant must never demote the only owner.
  if v_member.user_id is not null and v_member.status = 'active'
     and v_member.member_role = 'owner' and p_member_role <> 'owner'
     and not exists (
       select 1 from public.organizer_members
        where organizer_id = v_org and status = 'active'
          and member_role = 'owner' and user_id <> p_user_id
     ) then
    raise exception 'This is the only active Owner of the organizer. Assign another Owner first.'
      using errcode = '23514';
  end if;

  if v_member.user_id is null then
    v_outcome := 'created';
  elsif v_member.status = 'removed' then
    v_outcome := 'reactivated';
    v_prev_role := v_member.member_role;
  elsif v_member.member_role = p_member_role then
    v_outcome := 'unchanged';
    v_prev_role := v_member.member_role;
  else
    v_outcome := 'role_changed';
    v_prev_role := v_member.member_role;
  end if;

  if v_outcome <> 'unchanged' then
    v_role := public.entity_access_grant('organizer', v_org, p_user_id, p_member_role);
  else
    v_role := v_member.member_role;
  end if;

  if v_outcome <> 'unchanged' then
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (auth.uid(), 'organizer.member_assigned', 'organizer', v_org,
            jsonb_build_object(
              'user_id', p_user_id,
              'member_role', v_role,
              'previous_role', v_prev_role,
              'outcome', v_outcome,
              'organizer_created', v_created
            ));
  end if;

  return jsonb_build_object(
    'organizer_id', v_org,
    'user_id', p_user_id,
    'member_role', v_role,
    'status', 'active',
    'outcome', v_outcome,
    'previous_role', v_prev_role,
    'organizer_created', v_created,
    'user_platform_role', v_user.role
  );
end;
$$;

revoke all on function public.admin_assign_organizer_member(uuid, uuid, text, jsonb) from public, anon;
grant execute on function public.admin_assign_organizer_member(uuid, uuid, text, jsonb) to authenticated;

notify pgrst, 'reload schema';
