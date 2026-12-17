-- Mi Salsa: one explicit, member-controlled public connection per member and
-- listing pair. The connection is a public display choice, never a permission:
-- no policy or function reads it for authorization.
--
-- Management authority stays in entity_members (school, venue, instructor,
-- dj), series_members (series) and organizer_members (organizer). The RPC
-- checks the caller's own active owner/manager row at call time, and refuses
-- otherwise.
--
-- Client access is RPC-only, like member_friendships: the table is revoked
-- from every client role, the member reads their own state through
-- my_member_connections(), and the public reads connections only through
-- public_member_profile().
--
-- Down (new forward migration, never edit this one):
--   drop function public.my_member_connections();
--   drop function public.member_connection_set(text, uuid, boolean);
--   drop table public.member_connections;

begin;

create table public.member_connections (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references public.profiles (id) on delete cascade,
  entity_kind text not null
              check (entity_kind in ('school', 'venue', 'instructor', 'dj', 'series', 'organizer')),
  -- Polymorphic like entity_members.entity_id: no single FK target.
  entity_id   uuid not null,
  created_at  timestamptz not null default now(),
  unique (member_id, entity_kind, entity_id)
);
create index member_connections_member_idx
  on public.member_connections (member_id, created_at);

alter table public.member_connections enable row level security;
revoke all on table public.member_connections from public, anon, authenticated;

-- The caller's own rows, for the hub's toggle state. Never another member's.
create or replace function public.my_member_connections()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(
    jsonb_agg(jsonb_build_object('kind', c.entity_kind, 'id', c.entity_id) order by c.created_at),
    '[]'::jsonb)
    from public.member_connections c
   where c.member_id = auth.uid()
     and public.account_is_active(auth.uid());
$$;

revoke all on function public.my_member_connections() from public, anon, authenticated;
grant execute on function public.my_member_connections() to authenticated;

-- Connect or disconnect one listing. Returns the resulting state, so the
-- caller can reconcile without a second read. Idempotent.
--
-- Errors: 22023 for a null p_connected or an unknown kind; 42501 when the
-- caller holds no active owner/manager membership on that listing.
create or replace function public.member_connection_set(
  p_kind text,
  p_id uuid,
  p_connected boolean
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid  uuid := auth.uid();
  v_role text;
begin
  if p_connected is null then
    raise exception 'p_connected is required.' using errcode = '22023';
  end if;
  if p_kind is null
     or p_kind not in ('school', 'venue', 'instructor', 'dj', 'series', 'organizer') then
    raise exception 'Unknown connection kind.' using errcode = '22023';
  end if;
  if v_uid is null or not public.account_is_active(v_uid) then
    raise exception 'You do not manage this listing.' using errcode = '42501';
  end if;

  if p_kind = 'organizer' then
    select m.member_role into v_role
      from public.organizer_members m
     where m.organizer_id = p_id and m.user_id = v_uid and m.status = 'active';
  elsif p_kind = 'series' then
    select m.member_role into v_role
      from public.series_members m
     where m.series_id = p_id
       and m.principal_kind = 'user'
       and m.principal_id = v_uid
       and m.status = 'active';
  else
    select m.member_role into v_role
      from public.entity_members m
     where m.entity_kind = p_kind
       and m.entity_id = p_id
       and m.user_id = v_uid
       and m.status = 'active';
  end if;

  if v_role is null or v_role not in ('owner', 'manager') then
    raise exception 'You do not manage this listing.' using errcode = '42501';
  end if;

  if p_connected then
    insert into public.member_connections (member_id, entity_kind, entity_id)
    values (v_uid, p_kind, p_id)
    on conflict (member_id, entity_kind, entity_id) do nothing;
  else
    delete from public.member_connections
     where member_id = v_uid and entity_kind = p_kind and entity_id = p_id;
  end if;

  return p_connected;
end $$;

revoke all on function public.member_connection_set(text, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.member_connection_set(text, uuid, boolean) to authenticated;

commit;
