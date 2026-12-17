-- Entity access invites.
--
-- An admin issues a single-use link for an existing listing (school, venue,
-- instructor, DJ, organizer or series) and sends it to the person in a DM.
-- Opening the link never burns it; an explicit Redeem click does, and the
-- member is granted owner (no active owner yet) or editor (already owned).
--
--   entity_access_invites   the links, as SHA-256 token hashes
--   series_members          the team of a series, including entity principals
--
-- Link-only by owner decision: no email binding. Possession is the
-- credential, so redeem requires a signed-in account (a link-preview
-- crawler can never burn it), the token is stored only as a hash and shown
-- once, and the admin can reset or revoke.
--
-- Follows founder_invitations (20260831000004): 32 random bytes hex-encoded,
-- extensions.digest(token, 'sha256') stored as token_hash, pgcrypto
-- schema-qualified because it lives in the extensions schema.

-- ------------------------------------------------------------
-- 1. Tables
-- ------------------------------------------------------------

create table if not exists public.entity_access_invites (
  id              uuid primary key default gen_random_uuid(),
  entity_kind     text not null check (entity_kind in ('school', 'venue', 'instructor', 'dj', 'organizer', 'series')),
  entity_id       uuid not null,
  -- Only the hash is stored; the plaintext token is returned once by the RPC.
  token_hash      text not null unique,
  created_by      uuid not null references auth.users(id) on delete cascade,
  -- The link was fetched (may be a DM preview crawler, not a person).
  first_opened_at timestamptz,
  opened_count    integer not null default 0,
  redeemed_at     timestamptz,
  redeemed_by     uuid references auth.users(id) on delete set null,
  revoked_at      timestamptz,
  revoked_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (redeemed_at is null or redeemed_by is not null)
);
-- One live link per listing, so the admin always knows which link is out.
-- Reset replaces token_hash on this row; revoke then create makes a new one.
create unique index if not exists entity_access_invites_live_idx
  on public.entity_access_invites (entity_kind, entity_id)
  where redeemed_at is null and revoked_at is null;

-- A series team stores entity-level principals: a person, or another team
-- (a venue can be an editor of a series, and the reverse). Entity principals
-- resolve through that team's own members, one hop only, so no cycles.
create table if not exists public.series_members (
  series_id         uuid not null references public.event_series(id) on delete cascade,
  principal_kind    text not null default 'user' check (principal_kind in ('user', 'entity')),
  principal_id      uuid not null,
  member_role       text not null default 'editor' check (member_role in ('owner', 'manager', 'editor')),
  status            text not null default 'active' check (status in ('active', 'removed')),
  granted_via_invite uuid references public.entity_access_invites(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  primary key (series_id, principal_kind, principal_id)
);

alter table public.entity_access_invites enable row level security;
alter table public.series_members enable row level security;

-- RPC-only: authorization lives in the SECURITY DEFINER functions below.
revoke all on table public.entity_access_invites, public.series_members from public, anon, authenticated;

create trigger entity_access_invites_set_updated_at
  before update on public.entity_access_invites
  for each row execute function public.set_updated_at();
create trigger series_members_set_updated_at
  before update on public.series_members
  for each row execute function public.set_updated_at();

-- Audit rows name the listing kind they touched.
alter table public.audit_logs drop constraint if exists audit_logs_target_type_check;
alter table public.audit_logs add constraint audit_logs_target_type_check check (
  target_type is null or target_type = any (array[
    'event', 'event_submission', 'profile', 'organizer', 'venue', 'taxonomy_term', 'platform_settings',
    'school', 'instructor', 'dj', 'itinerary', 'series'
  ])
);

-- A series with an active team cannot silently disappear under them.
create or replace function public.series_block_archive_with_team()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'archived' and old.status is distinct from 'archived' and exists (
    select 1 from public.series_members m where m.series_id = new.id and m.status = 'active'
  ) then
    raise exception 'This series has an active team. Remove its members before archiving it.' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger event_series_block_archive_with_team before update of status on public.event_series
  for each row execute function public.series_block_archive_with_team();

-- ------------------------------------------------------------
-- 2. The one grant rule
-- ------------------------------------------------------------
-- Owner if the listing has no active owner, else the fallback role. Locked
-- per listing so two simultaneous grants cannot both see "no owner".

create or replace function public.entity_grant_lock(p_kind text, p_id uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  select pg_advisory_xact_lock(hashtext(p_kind || ':' || p_id::text));
$$;

create or replace function public.entity_team_has_owner(p_kind text, p_id uuid)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  return case p_kind
    when 'organizer' then exists (select 1 from public.organizer_members
      where organizer_id = p_id and status = 'active' and member_role = 'owner')
    when 'series' then exists (select 1 from public.series_members
      where series_id = p_id and status = 'active' and member_role = 'owner')
    else exists (select 1 from public.entity_members
      where entity_kind = p_kind and entity_id = p_id and status = 'active' and member_role = 'owner')
  end;
end $$;

-- Grants a membership on one listing. Returns the role granted.
--   school/venue/instructor/dj -> entity_members   (user_id = auth.users)
--   organizer                  -> organizer_members (user_id = profiles)
--   series                     -> series_members
create or replace function public.entity_access_grant(
  p_kind text, p_id uuid, p_user uuid, p_role text,
  p_fallback_role text default 'editor', p_invite_id uuid default null
)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_role text;
begin
  if p_user is null then
    raise exception 'A grant needs a user.' using errcode = '22023';
  end if;
  if p_kind not in ('school', 'venue', 'instructor', 'dj', 'organizer', 'series') then
    raise exception 'Unknown listing kind.' using errcode = '22023';
  end if;

  perform public.entity_grant_lock(p_kind, p_id);

  v_role := coalesce(p_role,
    case when public.entity_team_has_owner(p_kind, p_id) then p_fallback_role else 'owner' end);
  if v_role not in ('owner', 'manager', 'editor') then
    raise exception 'Unknown role.' using errcode = '22023';
  end if;

  if p_kind = 'organizer' then
    insert into public.organizer_members (organizer_id, user_id, member_role, status)
    values (p_id, p_user, v_role, 'active')
    on conflict (organizer_id, user_id)
      do update set member_role = excluded.member_role, status = 'active', updated_at = now();
  elsif p_kind = 'series' then
    insert into public.series_members (series_id, principal_kind, principal_id, member_role, status, granted_via_invite)
    values (p_id, 'user', p_user, v_role, 'active', p_invite_id)
    on conflict (series_id, principal_kind, principal_id)
      do update set member_role = excluded.member_role, status = 'active', updated_at = now();
  else
    insert into public.entity_members (entity_kind, entity_id, user_id, member_role, status)
    values (p_kind, p_id, p_user, v_role, 'active')
    on conflict (entity_kind, entity_id, user_id)
      do update set member_role = excluded.member_role, status = 'active', updated_at = now();
  end if;

  return v_role;
end $$;

-- ------------------------------------------------------------
-- 3. Existing listings visible to invites
-- ------------------------------------------------------------
-- Name and status of a listing that can receive an invite.

create or replace function public.entity_invite_ref(p_kind text, p_id uuid)
returns table (name text, slug text, status text, city text, image_url text)
language sql stable security definer set search_path = public, pg_temp as $$
  select r.name, r.slug, r.status, r.city, r.image_url from public.entity_workspace_ref(p_kind, p_id) r
  union all
  select o.name, o.slug, o.status, o.primary_city, o.logo_url from public.organizers o where p_kind = 'organizer' and o.id = p_id
  union all
  select s.name, s.slug, s.status, s.city, s.image_url from public.event_series s where p_kind = 'series' and s.id = p_id;
$$;

-- ------------------------------------------------------------
-- 4. Series team resolution
-- ------------------------------------------------------------
-- The caller's role on a series: a direct row, or one hop through an entity
-- principal (that entity's active user members inherit their role).
-- Entity principals never inherit through another entity principal.

create or replace function public.series_workspace_role(p_series_id uuid)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_role text;
begin
  if auth.uid() is null or not public.account_is_active(auth.uid()) then return null; end if;
  if public.is_admin() then return 'admin'; end if;
  if not exists (select 1 from public.event_series s where s.id = p_series_id and s.status = 'active') then return null; end if;

  select m.member_role into v_role from public.series_members m
   where m.series_id = p_series_id and m.principal_kind = 'user' and m.principal_id = auth.uid() and m.status = 'active';
  if v_role is not null then return v_role; end if;

  select m.member_role into v_role from public.series_members m
   where m.series_id = p_series_id and m.principal_kind = 'entity' and m.status = 'active'
     and (
       exists (select 1 from public.entity_members e
                where e.entity_id = m.principal_id
                  and e.entity_kind in ('school', 'venue', 'instructor', 'dj')
                  and e.user_id = auth.uid() and e.status = 'active')
       or exists (select 1 from public.organizer_members o
                where o.organizer_id = m.principal_id and o.user_id = auth.uid() and o.status = 'active')
     )
   order by array_position(array['owner', 'manager', 'editor'], m.member_role)
   limit 1;
  return v_role;
end $$;

-- ------------------------------------------------------------
-- 5. Public read for the invite page (anon)
-- ------------------------------------------------------------
-- Records "the link was fetched" (never burns it) and returns the listing
-- preview plus the role promise. No token, no hash, no internal ids.

create or replace function public.public_entity_access_invite(p_token text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_invite public.entity_access_invites%rowtype;
  v_ref record;
  v_owned boolean;
  v_state jsonb := jsonb_build_object('state', 'invalid');
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return v_state; end if;

  select * into v_invite from public.entity_access_invites
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found then return v_state; end if;

  select * into v_ref from public.entity_invite_ref(v_invite.entity_kind, v_invite.entity_id);
  if not found then return v_state; end if;

  v_owned := public.entity_team_has_owner(v_invite.entity_kind, v_invite.entity_id);

  if v_invite.redeemed_at is not null then
    return jsonb_build_object('state', 'redeemed', 'kind', v_invite.entity_kind, 'name', v_ref.name,
      'slug', v_ref.slug, 'city', v_ref.city, 'image_url', v_ref.image_url);
  end if;
  if v_invite.revoked_at is not null then
    return jsonb_build_object('state', 'revoked', 'kind', v_invite.entity_kind, 'name', v_ref.name,
      'slug', v_ref.slug, 'city', v_ref.city, 'image_url', v_ref.image_url);
  end if;
  if v_ref.status <> 'active' then
    return jsonb_build_object('state', 'unavailable', 'kind', v_invite.entity_kind, 'name', v_ref.name,
      'slug', v_ref.slug, 'city', v_ref.city, 'image_url', v_ref.image_url);
  end if;

  update public.entity_access_invites
     set first_opened_at = coalesce(first_opened_at, now()), opened_count = opened_count + 1
   where id = v_invite.id;

  return jsonb_build_object('state', 'valid', 'kind', v_invite.entity_kind, 'name', v_ref.name,
    'slug', v_ref.slug, 'city', v_ref.city, 'image_url', v_ref.image_url,
    'role_promise', case when v_owned then 'editor' else 'owner' end,
    'has_owner', v_owned);
end $$;

-- ------------------------------------------------------------
-- 6. Redeem (authenticated)
-- ------------------------------------------------------------
-- Locks the invite, burns it, grants membership in the same transaction.

create or replace function public.redeem_entity_access_invite(p_token text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_invite public.entity_access_invites%rowtype;
  v_ref record;
  v_role text;
begin
  if auth.uid() is null or not public.account_is_active(auth.uid()) then
    raise exception 'Sign in to redeem this invite.' using errcode = '42501';
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'This invite link is not valid.' using errcode = '22023';
  end if;

  select * into v_invite from public.entity_access_invites
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
   for update;
  if not found or v_invite.revoked_at is not null or v_invite.redeemed_at is not null then
    raise exception 'This invite link is no longer active.' using errcode = '22023';
  end if;

  select * into v_ref from public.entity_invite_ref(v_invite.entity_kind, v_invite.entity_id);
  if not found or v_ref.status <> 'active' then
    raise exception 'This listing is not available.' using errcode = '22023';
  end if;

  update public.entity_access_invites
     set redeemed_at = now(), redeemed_by = auth.uid()
   where id = v_invite.id;

  v_role := public.entity_access_grant(v_invite.entity_kind, v_invite.entity_id, auth.uid(), null, 'editor', v_invite.id);

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (auth.uid(), 'entity_access_invite.redeemed', v_invite.entity_kind, v_invite.entity_id,
    jsonb_build_object('invite_id', v_invite.id, 'member_role', v_role), v_invite.entity_kind, v_invite.entity_id);

  -- The redeemer now manages this listing, so its id is theirs to see; the
  -- anon preview stays slug-only.
  return jsonb_build_object('kind', v_invite.entity_kind, 'id', v_invite.entity_id, 'name', v_ref.name,
    'slug', v_ref.slug, 'member_role', v_role);
end $$;

-- ------------------------------------------------------------
-- 7. Admin management
-- ------------------------------------------------------------

create or replace function public.admin_entity_access_invite_create(p_kind text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_ref record;
  v_token text;
  v_invite public.entity_access_invites%rowtype;
begin
  if not public.is_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  select * into v_ref from public.entity_invite_ref(p_kind, p_id);
  if not found then raise exception 'Listing not found' using errcode = 'P0002'; end if;
  if v_ref.status <> 'active' then
    raise exception 'Only an active listing can receive an invite.' using errcode = '22023';
  end if;
  if exists (select 1 from public.entity_access_invites
              where entity_kind = p_kind and entity_id = p_id and redeemed_at is null and revoked_at is null) then
    raise exception 'This listing already has a live invite. Reset or revoke it first.' using errcode = '23505';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.entity_access_invites (entity_kind, entity_id, token_hash, created_by)
  values (p_kind, p_id, encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid())
  returning * into v_invite;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (auth.uid(), 'entity_access_invite.created', p_kind, p_id,
    jsonb_build_object('invite_id', v_invite.id), p_kind, p_id);

  return jsonb_build_object('id', v_invite.id, 'token', v_token, 'created_at', v_invite.created_at);
end $$;

-- New token on the same invite row: opened history stays, the old URL dies.
create or replace function public.admin_entity_access_invite_reset(p_invite_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_invite public.entity_access_invites%rowtype;
  v_token text;
begin
  if not public.is_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  select * into v_invite from public.entity_access_invites where id = p_invite_id for update;
  if not found then raise exception 'Invite not found' using errcode = 'P0002'; end if;
  if v_invite.redeemed_at is not null or v_invite.revoked_at is not null then
    raise exception 'Only a live invite can be reset.' using errcode = '22023';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  update public.entity_access_invites
     set token_hash = encode(extensions.digest(v_token, 'sha256'), 'hex')
   where id = p_invite_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (auth.uid(), 'entity_access_invite.reset', v_invite.entity_kind, v_invite.entity_id,
    jsonb_build_object('invite_id', v_invite.id), v_invite.entity_kind, v_invite.entity_id);

  return jsonb_build_object('id', v_invite.id, 'token', v_token);
end $$;

create or replace function public.admin_entity_access_invite_revoke(p_invite_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_invite public.entity_access_invites%rowtype;
begin
  if not public.is_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  select * into v_invite from public.entity_access_invites where id = p_invite_id for update;
  if not found then raise exception 'Invite not found' using errcode = 'P0002'; end if;
  if v_invite.redeemed_at is not null or v_invite.revoked_at is not null then
    raise exception 'Only a live invite can be revoked.' using errcode = '22023';
  end if;
  update public.entity_access_invites set revoked_at = now(), revoked_by = auth.uid() where id = p_invite_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (auth.uid(), 'entity_access_invite.revoked', v_invite.entity_kind, v_invite.entity_id,
    jsonb_build_object('invite_id', v_invite.id), v_invite.entity_kind, v_invite.entity_id);
end $$;

-- Newest invite for a listing, with who redeemed it and how often it opened.
create or replace function public.admin_entity_access_invite(p_kind text, p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
        'id', i.id, 'entity_kind', i.entity_kind, 'entity_id', i.entity_id,
        'state', case when i.redeemed_at is not null then 'redeemed'
                      when i.revoked_at is not null then 'revoked'
                      when i.first_opened_at is not null then 'opened'
                      else 'created' end,
        'first_opened_at', i.first_opened_at, 'opened_count', i.opened_count,
        'redeemed_at', i.redeemed_at, 'redeemed_by_email', ru.email,
        'revoked_at', i.revoked_at, 'created_at', i.created_at, 'created_by_email', cu.email)
      from public.entity_access_invites i
      left join auth.users ru on ru.id = i.redeemed_by
      left join auth.users cu on cu.id = i.created_by
     where i.entity_kind = p_kind and i.entity_id = p_id
     order by i.created_at desc
     limit 1
  );
end $$;

-- The series team as the owner sees it, with entity principals resolved.
create or replace function public.series_team(p_series_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_role text := public.series_workspace_role(p_series_id);
begin
  if v_role is null then
    raise exception 'You do not manage this series.' using errcode = '42501';
  end if;
  return jsonb_build_object('role', v_role, 'members', coalesce((
    select jsonb_agg(jsonb_build_object(
        'principal_kind', m.principal_kind, 'principal_id', m.principal_id,
        'member_role', m.member_role, 'status', m.status, 'created_at', m.created_at,
        'email', u.email, 'display_name', pr.display_name,
        'entity_name', case when m.principal_kind = 'entity' then (
          select coalesce(
            (select s.name from public.schools s where s.id = m.principal_id),
            (select v.name from public.venues v where v.id = m.principal_id),
            (select o.name from public.organizers o where o.id = m.principal_id),
            (select i.name from public.instructors i where i.id = m.principal_id))
        ) end
      ) order by array_position(array['owner', 'manager', 'editor'], m.member_role), m.created_at)
      from public.series_members m
      left join auth.users u on m.principal_kind = 'user' and u.id = m.principal_id
      left join public.profiles pr on pr.id = m.principal_id and m.principal_kind = 'user'
     where m.series_id = p_series_id and m.status = 'active'), '[]'::jsonb));
end $$;

-- The caller's series memberships, for the workspace list.
create or replace function public.my_series_memberships()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'kind', 'series', 'id', s.id, 'name', s.name, 'slug', s.slug, 'status', s.status,
      'city', s.city, 'image_url', s.image_url, 'member_role', r.role
    ) order by s.name), '[]'::jsonb)
    from public.event_series s
    cross join lateral (select public.series_workspace_role(s.id) as role) r
   where r.role is not null and s.status <> 'archived'
     and public.account_is_active(auth.uid());
$$;

-- ------------------------------------------------------------
-- 8. Grants
-- ------------------------------------------------------------

revoke all on function public.entity_grant_lock(text, uuid) from public, anon, authenticated;
revoke all on function public.entity_team_has_owner(text, uuid) from public, anon, authenticated;
revoke all on function public.entity_invite_ref(text, uuid) from public, anon, authenticated;
revoke all on function public.series_block_archive_with_team() from public, anon, authenticated;

revoke all on function
  public.entity_access_grant(text, uuid, uuid, text, text, uuid),
  public.public_entity_access_invite(text),
  public.redeem_entity_access_invite(text),
  public.admin_entity_access_invite_create(text, uuid),
  public.admin_entity_access_invite_reset(uuid),
  public.admin_entity_access_invite_revoke(uuid),
  public.admin_entity_access_invite(text, uuid),
  public.series_workspace_role(uuid),
  public.series_team(uuid),
  public.my_series_memberships()
from public, anon, authenticated;

grant execute on function public.public_entity_access_invite(text) to anon, authenticated;
grant execute on function
  public.redeem_entity_access_invite(text),
  public.admin_entity_access_invite_create(text, uuid),
  public.admin_entity_access_invite_reset(uuid),
  public.admin_entity_access_invite_revoke(uuid),
  public.admin_entity_access_invite(text, uuid),
  public.series_team(uuid),
  public.my_series_memberships()
to authenticated;

notify pgrst, 'reload schema';
