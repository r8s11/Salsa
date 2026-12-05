begin;

create table public.school_instructor_relationships (
  school_id uuid not null references public.schools(id) on delete restrict,
  instructor_id uuid not null references public.instructors(id) on delete restrict,
  status text not null check (status in ('requested_by_instructor', 'invited_by_school', 'confirmed', 'declined', 'ended')),
  roles text[] not null default '{}',
  proposed_roles text[],
  proposed_by_side text check (proposed_by_side in ('school', 'instructor')),
  proposed_by_user_id uuid,
  revision integer not null check (revision > 0),
  updated_at timestamptz not null,
  primary key (school_id, instructor_id),
  check (status <> 'confirmed' or cardinality(roles) > 0),
  check ((proposed_roles is null) = (proposed_by_side is null)
     and (proposed_roles is null) = (proposed_by_user_id is null)),
  check (case status
    when 'requested_by_instructor' then proposed_by_side is not distinct from 'instructor'
    when 'invited_by_school' then proposed_by_side is not distinct from 'school'
    when 'confirmed' then true
    else proposed_by_side is null
  end)
);
create index school_instructor_relationships_instructor_idx
  on public.school_instructor_relationships (instructor_id, school_id);

create table public.school_instructor_relationship_history (
  school_id uuid not null,
  instructor_id uuid not null,
  revision integer not null,
  actor_user_id uuid not null,
  actor_side text not null check (actor_side in ('school', 'instructor')),
  action text not null check (action in ('request', 'invite', 'approve', 'decline', 'withdraw', 'end')),
  occurred_at timestamptz not null,
  before_state jsonb,
  after_state jsonb not null,
  primary key (school_id, instructor_id, revision),
  foreign key (school_id, instructor_id) references public.school_instructor_relationships on delete restrict
);

alter table public.school_instructor_relationships enable row level security;
alter table public.school_instructor_relationship_history enable row level security;
revoke all on public.school_instructor_relationships, public.school_instructor_relationship_history from public, anon, authenticated;

-- One definition for later roster and discovery readers; not a public endpoint.
create function public.school_instructor_is_current_appointment(p_school_id uuid, p_instructor_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.school_instructor_relationships r
    where r.school_id = p_school_id and r.instructor_id = p_instructor_id
      and r.status = 'confirmed' and 'instructor' = any(r.roles)
  );
$$;

create function public.school_instructor_relationship_change(
  p_school_id uuid, p_instructor_id uuid, p_side text, p_action text, p_revision integer, p_roles text[]
)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  r public.school_instructor_relationships%rowtype;
  v_before jsonb;
  v_actor uuid := auth.uid();
  v_proposing boolean := p_action in ('request', 'invite');
  v_roles text[];
begin
  if p_school_id is null or p_instructor_id is null or p_revision is null or p_revision < 0 then
    raise exception 'Choose a school, instructor and relationship revision.' using errcode = '22023';
  end if;
  if p_side is null or p_side not in ('school', 'instructor') then
    raise exception 'Choose a relationship side.' using errcode = '22023';
  end if;
  if public.entity_workspace_require(p_side, case p_side when 'school' then p_school_id else p_instructor_id end,
      array['owner', 'manager']) not in ('owner', 'manager') then
    raise exception 'Only a listing owner or manager can act for that side.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.schools where id = p_school_id)
     or not exists (select 1 from public.instructors where id = p_instructor_id) then
    raise exception 'Choose an existing school and instructor.' using errcode = '22023';
  end if;
  if v_proposing then
    if p_roles is null or array_ndims(p_roles) is distinct from 1 or cardinality(p_roles) not between 1 and 6
       or not (p_roles <@ array['founder','instructor','guest_instructor','former_instructor','student_trainee','collaborator']) then
      raise exception 'Choose one or more supported relationship roles.' using errcode = '22023';
    end if;
    select array_agg(distinct role order by role) into v_roles from unnest(p_roles) as picked(role);
  end if;

  -- Lock even when the pair has no row yet. The first proposal wins, not the first approval.
  perform pg_advisory_xact_lock(hashtextextended('school_instructor_relationship:' || p_school_id::text || ':' || p_instructor_id::text, 0));
  select * into r from public.school_instructor_relationships
    where school_id = p_school_id and instructor_id = p_instructor_id;
  if found then
    v_before := to_jsonb(r);
  end if;
  if v_proposing and r.proposed_by_side is not null and p_revision in (r.revision - 1, r.revision) then
    -- A crossed proposal does not add roles or count as consent to the proposal that won.
    return v_before;
  end if;
  if p_revision <> coalesce(r.revision, 0) then
    raise exception 'Relationship changed; reload it before acting.' using errcode = '40001';
  end if;

  if v_proposing then
    if r.status = 'confirmed' and r.roles = v_roles then
      return v_before;
    end if;
    if r.status is distinct from 'confirmed' then
      r.status := case p_side when 'school' then 'invited_by_school' else 'requested_by_instructor' end;
    end if;
    r.proposed_roles := v_roles;
    r.proposed_by_side := p_side;
    r.proposed_by_user_id := v_actor;
  else
    if p_action = 'end' then
      if r.status is distinct from 'confirmed' then
        raise exception 'Only a confirmed relationship can be ended.' using errcode = '55000';
      end if;
      r.status := 'ended';
    else
      if r.proposed_by_side is null then
        raise exception 'There is no pending proposal.' using errcode = '55000';
      end if;
      if p_action = 'withdraw' then
        if r.proposed_by_side <> p_side then
          raise exception 'Only the proposing side can withdraw.' using errcode = '42501';
        end if;
        if r.status <> 'confirmed' then r.status := 'ended'; end if;
      else
        if r.proposed_by_side = p_side or r.proposed_by_user_id = v_actor then
          raise exception 'A counterpart must decide the proposal.' using errcode = '42501';
        end if;
        if p_action = 'approve' then
          r.roles := r.proposed_roles;
          r.status := 'confirmed';
        elsif r.status <> 'confirmed' then
          r.status := 'declined';
        end if;
      end if;
    end if;
    r.proposed_roles := null;
    r.proposed_by_side := null;
    r.proposed_by_user_id := null;
  end if;

  insert into public.school_instructor_relationships as link
    (school_id, instructor_id, status, roles, proposed_roles, proposed_by_side, proposed_by_user_id, revision, updated_at)
  values (p_school_id, p_instructor_id, r.status, coalesce(r.roles, '{}'), r.proposed_roles,
          r.proposed_by_side, r.proposed_by_user_id, p_revision + 1, clock_timestamp())
  on conflict (school_id, instructor_id) do update set
    status = excluded.status, roles = excluded.roles, proposed_roles = excluded.proposed_roles,
    proposed_by_side = excluded.proposed_by_side, proposed_by_user_id = excluded.proposed_by_user_id,
    revision = excluded.revision, updated_at = excluded.updated_at
  returning link.* into r;
  insert into public.school_instructor_relationship_history
    (school_id, instructor_id, revision, actor_user_id, actor_side, action, occurred_at, before_state, after_state)
  values (p_school_id, p_instructor_id, r.revision, v_actor, p_side, p_action, r.updated_at, v_before, to_jsonb(r));
  return to_jsonb(r);
end;
$$;

create function public.school_instructor_relationship_request(p_school_id uuid, p_instructor_id uuid, p_revision integer, p_roles text[])
returns jsonb language sql volatile security definer set search_path = public, pg_temp as $$
  select public.school_instructor_relationship_change(p_school_id, p_instructor_id, 'instructor', 'request', p_revision, p_roles);
$$;
create function public.school_instructor_relationship_invite(p_school_id uuid, p_instructor_id uuid, p_revision integer, p_roles text[])
returns jsonb language sql volatile security definer set search_path = public, pg_temp as $$
  select public.school_instructor_relationship_change(p_school_id, p_instructor_id, 'school', 'invite', p_revision, p_roles);
$$;
create function public.school_instructor_relationship_approve(p_school_id uuid, p_instructor_id uuid, p_side text, p_revision integer)
returns jsonb language sql volatile security definer set search_path = public, pg_temp as $$
  select public.school_instructor_relationship_change(p_school_id, p_instructor_id, p_side, 'approve', p_revision, null);
$$;
create function public.school_instructor_relationship_decline(p_school_id uuid, p_instructor_id uuid, p_side text, p_revision integer)
returns jsonb language sql volatile security definer set search_path = public, pg_temp as $$
  select public.school_instructor_relationship_change(p_school_id, p_instructor_id, p_side, 'decline', p_revision, null);
$$;
create function public.school_instructor_relationship_withdraw(p_school_id uuid, p_instructor_id uuid, p_side text, p_revision integer)
returns jsonb language sql volatile security definer set search_path = public, pg_temp as $$
  select public.school_instructor_relationship_change(p_school_id, p_instructor_id, p_side, 'withdraw', p_revision, null);
$$;
create function public.school_instructor_relationship_end(p_school_id uuid, p_instructor_id uuid, p_side text, p_revision integer)
returns jsonb language sql volatile security definer set search_path = public, pg_temp as $$
  select public.school_instructor_relationship_change(p_school_id, p_instructor_id, p_side, 'end', p_revision, null);
$$;

create function public.school_instructor_relationship_list(p_side text, p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p_id is null then
    raise exception 'Choose a listing.' using errcode = '22023';
  end if;
  if public.entity_workspace_require(p_side, p_id, array['owner', 'manager']) not in ('owner', 'manager') then
    raise exception 'Only a listing owner or manager can read its relationships.' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object(
      'school_name', s.name, 'school_slug', s.slug, 'instructor_name', i.name, 'instructor_slug', i.slug,
      'current_teaching_appointment', public.school_instructor_is_current_appointment(r.school_id, r.instructor_id),
      'history', (select jsonb_agg(to_jsonb(h) order by h.revision)
        from public.school_instructor_relationship_history h
        where h.school_id = r.school_id and h.instructor_id = r.instructor_id)
    ) order by r.updated_at desc, r.school_id, r.instructor_id), '[]'::jsonb)
    from public.school_instructor_relationships r
    join public.schools s on s.id = r.school_id
    join public.instructors i on i.id = r.instructor_id
    where (p_side = 'school' and r.school_id = p_id)
       or (p_side = 'instructor' and r.instructor_id = p_id)
  );
end;
$$;
create function public.school_instructor_relationship_list_for_instructor(p_instructor_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select public.school_instructor_relationship_list('instructor', p_instructor_id);
$$;
create function public.school_instructor_relationship_list_for_school(p_school_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select public.school_instructor_relationship_list('school', p_school_id);
$$;

revoke all on function public.school_instructor_is_current_appointment(uuid, uuid),
  public.school_instructor_relationship_change(uuid, uuid, text, text, integer, text[]),
  public.school_instructor_relationship_list(text, uuid) from public, anon, authenticated;
revoke all on function public.school_instructor_relationship_request(uuid, uuid, integer, text[]),
  public.school_instructor_relationship_invite(uuid, uuid, integer, text[]),
  public.school_instructor_relationship_approve(uuid, uuid, text, integer),
  public.school_instructor_relationship_decline(uuid, uuid, text, integer),
  public.school_instructor_relationship_withdraw(uuid, uuid, text, integer),
  public.school_instructor_relationship_end(uuid, uuid, text, integer),
  public.school_instructor_relationship_list_for_instructor(uuid),
  public.school_instructor_relationship_list_for_school(uuid) from public, anon, authenticated;
grant execute on function public.school_instructor_relationship_request(uuid, uuid, integer, text[]),
  public.school_instructor_relationship_invite(uuid, uuid, integer, text[]),
  public.school_instructor_relationship_approve(uuid, uuid, text, integer),
  public.school_instructor_relationship_decline(uuid, uuid, text, integer),
  public.school_instructor_relationship_withdraw(uuid, uuid, text, integer),
  public.school_instructor_relationship_end(uuid, uuid, text, integer),
  public.school_instructor_relationship_list_for_instructor(uuid),
  public.school_instructor_relationship_list_for_school(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
