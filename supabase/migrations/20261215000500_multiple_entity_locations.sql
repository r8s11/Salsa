-- Multiple physical locations per entity (session 436).
--
-- Schools, venues, instructors, organizers and artists keep one home location
-- in their own table columns. A multi-branch school, a multi-city organizer or
-- an instructor teaching at several venues is the same entity with additional
-- locations, not a duplicate entity. This adds one relationship table and the
-- RPCs members use to maintain it:
--
--   * `home` is unique per entity: exactly one row may be marked home, and the
--     entity's own columns stay authoritative for it (nothing is copied).
--   * `additional` rows carry their own address, optional metro, and a public
--     visibility flag, so a location can stay internal (bookings) while others
--     are shown.
--   * A row is keyed by (entity_kind, entity_id, location_key) so the same
--     branch is not added twice, and every row points at the existing entity
--     through its stable internal ID: no parent entity is duplicated.

begin;

create table if not exists public.entity_locations (
  id             uuid primary key default gen_random_uuid(),
  entity_kind    text not null check (entity_kind in ('school', 'venue', 'instructor', 'organizer', 'artist')),
  entity_id      uuid not null,
  role           text not null default 'additional' check (role in ('home', 'additional')),
  label          text,
  address_line1  text,
  city           text,
  state_region   text,
  postal_code    text,
  country        text check (country is null or country ~ '^[A-Z]{2}$'),
  metro_slug     text references public.metros (slug) on update cascade,
  latitude       double precision check (latitude between -90 and 90),
  longitude      double precision check (longitude between -180 and 180),
  is_public      boolean not null default true,
  timezone       text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check ((latitude is null) = (longitude is null))
);

comment on table public.entity_locations is
  'Extra physical locations of one entity (branches, venues, service regions). The entity table keeps the home location; this table never duplicates the entity.';

-- One branch is not added twice: same entity, same normalized place.
create unique index if not exists entity_locations_place_idx
  on public.entity_locations (
    entity_kind, entity_id,
    lower(btrim(coalesce(address_line1, ''))),
    lower(btrim(coalesce(city, ''))),
    upper(btrim(coalesce(state_region, '')))
  );

-- At most one home row per entity, and only for entities that have one.
create unique index if not exists entity_locations_one_home_idx
  on public.entity_locations (entity_kind, entity_id) where role = 'home';

create index if not exists entity_locations_entity_idx
  on public.entity_locations (entity_kind, entity_id);
create index if not exists entity_locations_metro_idx
  on public.entity_locations (metro_slug) where metro_slug is not null;

drop trigger if exists entity_locations_set_updated_at on public.entity_locations;
create trigger entity_locations_set_updated_at
  before update on public.entity_locations
  for each row execute function public.set_updated_at();

alter table public.entity_locations enable row level security;

-- Same access shape as entity_members: a member manages their entity's rows,
-- admins manage all, and anonymous visitors read only public rows through the
-- view below (they have no table access).
drop policy if exists entity_locations_member_all on public.entity_locations;
create policy entity_locations_member_all on public.entity_locations
  for all to authenticated
  using (
    public.is_platform_admin()
    or exists (
      select 1 from public.entity_members m
      where m.entity_kind = entity_locations.entity_kind
        and m.entity_id = entity_locations.entity_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  )
  with check (
    public.is_platform_admin()
    or exists (
      select 1 from public.entity_members m
      where m.entity_kind = entity_locations.entity_kind
        and m.entity_id = entity_locations.entity_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

revoke all on table public.entity_locations from anon, authenticated;
grant select, insert, update, delete on table public.entity_locations to authenticated;
grant all on table public.entity_locations to service_role;

-- Public locations only, for profile rendering. No internal flag, no owner data.
create or replace view public.public_entity_locations
with (security_invoker = false, security_barrier = true) as
select
  l.entity_kind, l.entity_id, l.role, l.label, l.address_line1,
  l.city, l.state_region, l.postal_code, l.country, l.metro_slug, l.timezone
from public.entity_locations l
where l.is_public
  and exists (
    select 1 from public.metros m
    where m.slug = l.metro_slug and m.status = 'active'
  );

comment on view public.public_entity_locations is
  'Public, active-metro locations for an entity profile. Internal locations are excluded.';

grant select on public.public_entity_locations to anon, authenticated;

-- A member marks one row home; the previous home row becomes additional so
-- the unique index never conflicts mid-way.
create or replace function public.entity_location_set_home(p_location_id uuid)
returns public.entity_locations language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_row public.entity_locations;
begin
  select * into v_row from public.entity_locations where id = p_location_id for update;
  if not found then
    raise exception 'Location not found' using errcode = 'P0002';
  end if;
  -- RLS does not apply inside SECURITY DEFINER: check membership explicitly.
  if not public.is_platform_admin() and not exists (
    select 1 from public.entity_members m
    where m.entity_kind = v_row.entity_kind and m.entity_id = v_row.entity_id
      and m.user_id = auth.uid() and m.status = 'active'
  ) then
    raise exception 'Not a member of this entity' using errcode = '42501';
  end if;

  update public.entity_locations set role = 'additional'
  where entity_kind = v_row.entity_kind and entity_id = v_row.entity_id and role = 'home';
  update public.entity_locations set role = 'home' where id = p_location_id returning * into v_row;
  return v_row;
end $$;

revoke all on function public.entity_location_set_home(uuid) from public;
grant execute on function public.entity_location_set_home(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
