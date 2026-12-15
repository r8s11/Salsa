-- Instructor, artist and event locations resolve consistently (session 466).
--
-- Schools (464) and venues/organizers (465) now resolve their city on write.
-- This extends the same resolution to the other three entity tables:
--
--   * instructors: `city` is a metro slug (public profiles filter on it),
--     so a free-text locality is normalized to the resolved metro;
--   * artists: `city` is display text, so the resolved metro is kept in a new
--     `metro_slug` column and the city text is left alone;
--   * events: `city` is already a FK to metros (the discovery key), so the
--     trigger only fills it when empty, from the venue's metro/address or the
--     event's own address text. A chosen city is never replaced, and a
--     borough/neighborhood stays on sublocation/neighborhood.
--
-- All three reuse metro_slug_for_locality (464) and resolve_or_create_metro
-- (456). Odd input never blocks the write: it stays unresolved for review.

begin;

alter table public.artists
  add column if not exists metro_slug text references public.metros (slug) on update cascade;

comment on column public.artists.metro_slug is
  'Canonical metro for the artist city, filled on write by artists_assign_metro. Null means unresolved.';

create index if not exists artists_metro_slug_idx on public.artists (metro_slug) where metro_slug is not null;

create or replace function public.instructors_assign_metro()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_city text := nullif(btrim(coalesce(new.city, '')), '');
  v_slug text;
begin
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
  if v_slug is not null then
    new.city := v_slug;
  end if;
  return new;
end $$;

drop trigger if exists instructors_assign_metro on public.instructors;
create trigger instructors_assign_metro
  before insert or update of city, state_region, country on public.instructors
  for each row execute function public.instructors_assign_metro();

create or replace function public.artists_assign_metro()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_slug text;
begin
  if new.metro_slug is not null
     and (tg_op = 'INSERT' or (new.city, new.state_region, new.country)
          is not distinct from (old.city, old.state_region, old.country)) then
    return new;
  end if;
  v_slug := public.metro_slug_for_locality(new.city, new.state_region, new.country);
  if v_slug is null
     and nullif(btrim(coalesce(new.city, '')), '') is not null
     and nullif(btrim(coalesce(new.state_region, '')), '') is not null
     and nullif(btrim(coalesce(new.country, '')), '') is not null
     and split_part(public.metro_identity_key('city', new.state_region, new.country), '|', 2) ~ '^[A-Z]{2}$'
     and split_part(public.metro_identity_key('city', new.state_region, new.country), '|', 3) ~ '^[A-Z]{2}$' then
    v_slug := public.resolve_or_create_metro(new.city, new.state_region, new.country);
  end if;
  new.metro_slug := v_slug;
  return new;
end $$;

drop trigger if exists artists_assign_metro on public.artists;
create trigger artists_assign_metro
  before insert or update of city, state_region, country, metro_slug on public.artists
  for each row execute function public.artists_assign_metro();

create or replace function public.events_assign_city()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_city text := nullif(btrim(coalesce(new.city, '')), '');
  v_slug text;
begin
  -- A registered metro slug is a deliberate choice: keep it. This includes the
  -- column default, so nothing is silently moved out of a city.
  if v_city is not null and exists (select 1 from public.metros m where m.slug = v_city) then
    return new;
  end if;

  -- The venue is the most authoritative source for an event's location.
  if new.venue_id is not null then
    select coalesce(v.metro_slug,
             public.metro_slug_for_locality(v.city, v.state_region, v.country))
      into v_slug
    from public.venues v where v.id = new.venue_id;
    if v_slug is not null then
      new.city := v_slug;
      return new;
    end if;
  end if;

  -- Otherwise the event's own city text, when it names a known locality.
  v_slug := public.metro_slug_for_locality(v_city, null, null);
  if v_slug is not null then
    new.city := v_slug;
  end if;
  return new;
end $$;

-- events.city is the discovery key (FK to metros.slug); text that resolves is
-- normalized, and anything that does not stays as the caller wrote it rather
-- than being filed under a guessed metro.
drop trigger if exists events_assign_city on public.events;
create trigger events_assign_city
  before insert or update of city, venue_id, address on public.events
  for each row execute function public.events_assign_city();

notify pgrst, 'reload schema';
commit;
