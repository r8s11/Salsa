-- Venue and organizer city records resolve themselves (session 465).
--
-- Venues and organizers store a free-text locality (`venues.city`,
-- `organizers.primary_city`) and, for organizers, a region/country. Nothing
-- turned that into a canonical metro, so a new venue or organizer needed
-- manual location setup. This adds one trigger per table, sharing
-- metro_slug_for_locality from session 464:
--
--   * venues have no canonical metro column, so their resolved metro is kept in
--     a new nullable `metro_slug` (discovery can filter on it), while city stays
--     the human-readable locality;
--   * organizers already point at a metro through `primary_city`, so an empty
--     primary_city is filled from the same resolution; an explicit value is
--     never replaced.
--
-- Resolution only creates a metro from a city plus a normalizable region and
-- country (through resolve_or_create_metro), and leaves anything else
-- unresolved for review instead of guessing.

begin;

alter table public.venues
  add column if not exists metro_slug text references public.metros (slug) on update cascade;

comment on column public.venues.metro_slug is
  'Canonical metro for the venue address, filled on write by venues_assign_metro. Null means unresolved.';

create index if not exists venues_metro_slug_idx on public.venues (metro_slug) where metro_slug is not null;

create or replace function public.venues_assign_metro()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_slug text;
begin
  -- Keep an explicit value unless the address changed under it.
  if new.metro_slug is not null
     and (tg_op = 'INSERT' or (new.city, new.state_region, new.country)
          is not distinct from (old.city, old.state_region, old.country)) then
    return new;
  end if;

  v_slug := public.metro_slug_for_locality(new.city, new.state_region, new.country);

  if v_slug is null
     and nullif(btrim(coalesce(new.city, '')), '') is not null
     and nullif(btrim(coalesce(new.state_region, '')), '') is not null
     and nullif(btrim(coalesce(new.country, '')), '') is not null then
    if split_part(public.metro_identity_key('city', new.state_region, new.country), '|', 2) ~ '^[A-Z]{2}$'
       and split_part(public.metro_identity_key('city', new.state_region, new.country), '|', 3) ~ '^[A-Z]{2}$' then
      v_slug := public.resolve_or_create_metro(new.city, new.state_region, new.country);
    end if;
  end if;

  new.metro_slug := v_slug;
  return new;
end $$;

drop trigger if exists venues_assign_metro on public.venues;
create trigger venues_assign_metro
  before insert or update of city, state_region, country, metro_slug on public.venues
  for each row execute function public.venues_assign_metro();

create or replace function public.organizers_assign_metro()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_city text := nullif(btrim(coalesce(new.primary_city, '')), '');
  v_slug text;
begin
  -- Already a registered metro, or nothing to resolve.
  if v_city is null or exists (select 1 from public.metros m where m.slug = v_city) then
    return new;
  end if;

  v_slug := public.metro_slug_for_locality(v_city, new.state_region, new.country);
  if v_slug is null
     and nullif(btrim(coalesce(new.state_region, '')), '') is not null
     and nullif(btrim(coalesce(new.country, '')), '') is not null
     and split_part(public.metro_identity_key('city', new.state_region, new.country), '|', 2) ~ '^[A-Z]{2}$'
     and split_part(public.metro_identity_key('city', new.state_region, new.country), '|', 3) ~ '^[A-Z]{2}$' then
    v_slug := public.resolve_or_create_metro(v_city, new.state_region, new.country);
  end if;

  -- primary_city holds a metro slug everywhere else in the schema, so a
  -- resolved locality is stored as its metro. Unresolved text is kept as is.
  if v_slug is not null then
    new.primary_city := v_slug;
  end if;
  return new;
end $$;

drop trigger if exists organizers_assign_metro on public.organizers;
create trigger organizers_assign_metro
  before insert or update of primary_city, state_region, country on public.organizers
  for each row execute function public.organizers_assign_metro();

notify pgrst, 'reload schema';
commit;
