-- Series team management.
--
-- series_members (20261216130000_entity_access_invites.sql) stores user and
-- entity principals. This file adds the owner-facing mutations and widens
-- series_team with the series header, so the workspace has real data:
--
--   series_member_save      add / change / remove one principal (owner or admin)
--   series_member_add_user  the same, resolving a person by email
--
-- One-hop rule is structural: entity principals are school, venue, organizer,
-- instructor or DJ teams, and none of those tables can hold a series, so a
-- cycle back into the series cannot be created.

create or replace function public.series_team(p_series_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_role text := public.series_workspace_role(p_series_id);
begin
  if v_role is null then
    raise exception 'You do not manage this series.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'role', v_role,
    'series', (select jsonb_build_object(
        'id', s.id, 'name', s.name, 'slug', s.slug, 'status', s.status, 'city', s.city,
        'image_url', s.image_url, 'description', s.description,
        'organizer_id', s.organizer_id, 'organizer_name', o.name,
        'venue_id', s.venue_id, 'venue_name', v.name
      ) from public.event_series s
      left join public.organizers o on o.id = s.organizer_id
      left join public.venues v on v.id = s.venue_id
      where s.id = p_series_id),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
          'principal_kind', m.principal_kind, 'principal_id', m.principal_id,
          'member_role', m.member_role, 'status', m.status, 'created_at', m.created_at,
          'email', u.email, 'display_name', pr.display_name,
          'entity_name', case when m.principal_kind = 'entity' then (
            select coalesce(
              (select s.name from public.schools s where s.id = m.principal_id),
              (select v.name from public.venues v where v.id = m.principal_id),
              (select o.name from public.organizers o where o.id = m.principal_id),
              (select i.name from public.instructors i where i.id = m.principal_id),
              (select d.name from public.djs d where d.id = m.principal_id))
          ) end
        ) order by array_position(array['owner', 'manager', 'editor'], m.member_role), m.created_at)
        from public.series_members m
        left join auth.users u on m.principal_kind = 'user' and u.id = m.principal_id
        left join public.profiles pr on pr.id = m.principal_id and m.principal_kind = 'user'
       where m.series_id = p_series_id and m.status = 'active'), '[]'::jsonb)
  );
end $$;

-- Adds, changes or removes one principal on a series team.
create or replace function public.series_member_save(
  p_series_id uuid, p_principal_kind text, p_principal_id uuid,
  p_role text default 'editor', p_remove boolean default false
)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor_role text := public.series_workspace_role(p_series_id);
  v_existing text;
  v_role text;
begin
  if v_actor_role is null or v_actor_role not in ('owner', 'admin') then
    raise exception 'Only an owner can change this series team.' using errcode = '42501';
  end if;
  if p_principal_kind not in ('user', 'entity') then
    raise exception 'Unknown principal kind.' using errcode = '22023';
  end if;
  if not p_remove and p_role not in ('owner', 'manager', 'editor') then
    raise exception 'Unknown role.' using errcode = '22023';
  end if;

  if p_principal_kind = 'user' then
    if not exists (select 1 from public.profiles where id = p_principal_id) then
      raise exception 'User not found' using errcode = 'P0002';
    end if;
  elsif not exists (select 1 from public.schools where id = p_principal_id)
     and not exists (select 1 from public.venues where id = p_principal_id)
     and not exists (select 1 from public.organizers where id = p_principal_id)
     and not exists (select 1 from public.instructors where id = p_principal_id)
     and not exists (select 1 from public.djs where id = p_principal_id) then
    raise exception 'Listing not found' using errcode = 'P0002';
  end if;

  select member_role into v_existing from public.series_members
   where series_id = p_series_id and principal_kind = p_principal_kind
     and principal_id = p_principal_id and status = 'active'
   for update;

  if p_remove then
    if v_existing is null then
      raise exception 'That member is not on this team.' using errcode = 'P0002';
    end if;
    if v_existing = 'owner' and v_actor_role <> 'admin' and not exists (
      select 1 from public.series_members
       where series_id = p_series_id and status = 'active' and member_role = 'owner'
         and not (principal_kind = p_principal_kind and principal_id = p_principal_id)
    ) then
      raise exception 'A series needs at least one owner.' using errcode = '23514';
    end if;
    update public.series_members set status = 'removed', updated_at = now()
     where series_id = p_series_id and principal_kind = p_principal_kind and principal_id = p_principal_id;
    v_role := v_existing;
  else
    if v_existing = 'owner' and p_role <> 'owner' and v_actor_role <> 'admin' and not exists (
      select 1 from public.series_members
       where series_id = p_series_id and status = 'active' and member_role = 'owner'
         and not (principal_kind = p_principal_kind and principal_id = p_principal_id)
    ) then
      raise exception 'A series needs at least one owner.' using errcode = '23514';
    end if;
    insert into public.series_members (series_id, principal_kind, principal_id, member_role, status)
    values (p_series_id, p_principal_kind, p_principal_id, p_role, 'active')
    on conflict (series_id, principal_kind, principal_id)
      do update set member_role = excluded.member_role, status = 'active', updated_at = now();
    v_role := p_role;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (auth.uid(), case when p_remove then 'series_member.removed' else 'series_member.saved' end,
    'series', p_series_id,
    jsonb_build_object('principal_kind', p_principal_kind, 'principal_id', p_principal_id, 'member_role', v_role),
    'series', p_series_id);
  return v_role;
end $$;

-- Adds a person by email, refusing unknown emails (same contract as entity_member_add).
create or replace function public.series_member_add_user(p_series_id uuid, p_email text, p_role text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid;
begin
  select u.id into v_user from auth.users u where lower(u.email) = lower(btrim(p_email));
  if v_user is null then
    raise exception 'No Salsa Segura account uses that email. Ask them to sign up first.' using errcode = 'P0002';
  end if;
  perform public.series_member_save(p_series_id, 'user', v_user, p_role, false);
  return v_user;
end $$;

revoke all on function public.series_member_save(uuid, text, uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.series_member_add_user(uuid, text, text) from public, anon, authenticated;
grant execute on function public.series_member_save(uuid, text, uuid, text, boolean) to authenticated;
grant execute on function public.series_member_add_user(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
