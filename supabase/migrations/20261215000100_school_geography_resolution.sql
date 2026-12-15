-- School submissions resolve their city record (session 464).
--
-- Every writer of public.schools (admin entity editor, flyer extraction,
-- submission approval, imports) inserts rows; none of them sets metro_slug
-- reliably, so the public view had to guess with `lower(replace(city))`.
-- This adds one trigger so all of them share the same resolution:
--
--   1. Reuse: an existing metro whose canonical identity matches the
--      school's (city, region, country) tuple.
--   2. Reuse: an existing metro whose slug is the city's slug.
--   3. New York City boroughs and "New York" resolve to new-york-city, the
--      same mapping the earlier one-time backfill used.
--   4. Create: only when the region and country normalize to codes, through
--      resolve_or_create_metro (session 456), so "Testville, CA, US" becomes
--      one canonical record and the next submission reuses it.
--
-- Anything else stays unresolved (metro_slug null): the school keeps its own
-- address and is reviewed, never filed under a guessed metro.

begin;

-- Reuse-only lookup. Never creates and never raises on odd input.
create or replace function public.metro_slug_for_locality(p_city text, p_region text, p_country text)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_city text := btrim(regexp_replace(coalesce(p_city, ''), '\s+', ' ', 'g'));
  v_region text := upper(btrim(coalesce(p_region, '')));
  v_slug text;
begin
  if v_city = '' then return null; end if;

  -- 1. Canonical identity first: Salem NH never resolves to Salem MA.
  select m.slug into v_slug
  from public.metros m
  where public.metro_identity_key(m.name, coalesce(m.state_region, ''), m.country_code)
        = public.metro_identity_key(v_city, p_region, p_country)
  order by m.created_at
  limit 1;
  if v_slug is not null then return v_slug; end if;

  -- 2. The city is already spelled as a registered slug.
  v_slug := regexp_replace(lower(extensions.unaccent(v_city)), '[^a-z0-9]+', '-', 'g');
  v_slug := regexp_replace(v_slug, '(^-+|-+$)', '', 'g');
  if v_slug <> '' and exists (select 1 from public.metros m where m.slug = v_slug) then
    return v_slug;
  end if;

  -- 3. NYC boroughs and localities belong to the NYC metro. The list mirrors
  --    the backfill in 20261119202419_separate_school_metro_borough_from_address_city.sql.
  if v_region in ('NY', 'NEW YORK') and lower(v_city) in
    ('new york', 'new york city', 'manhattan', 'brooklyn', 'queens', 'bronx', 'the bronx',
     'staten island', 'long island city', 'astoria', 'jackson heights', 'glendale')
  then
    return 'new-york-city';
  end if;

  return null;
end $$;

comment on function public.metro_slug_for_locality(text,text,text) is
  'Existing metro for a free-text locality, or null. Reuses identity, slug and NYC borough mappings; never creates.';

-- Fill metro_slug on every school write. Only when it is empty, and only
-- creating a metro from a complete, normalizable tuple.
create or replace function public.schools_assign_metro()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_slug text;
  v_region text;
  v_country text;
begin
  if new.metro_slug is not null then
    return new;
  end if;

  v_slug := public.metro_slug_for_locality(new.city, new.state_region, new.country);

  if v_slug is null
     and nullif(btrim(coalesce(new.city, '')), '') is not null
     and nullif(btrim(coalesce(new.state_region, '')), '') is not null
     and nullif(btrim(coalesce(new.country, '')), '') is not null then
    -- Normalize first: a non-code region (e.g. a province) is left unresolved
    -- instead of raising and blocking the school insert.
    v_region := split_part(public.metro_identity_key('city', new.state_region, new.country), '|', 2);
    v_country := split_part(public.metro_identity_key('city', new.state_region, new.country), '|', 3);
    if v_region ~ '^[A-Z]{2}$' and v_country ~ '^[A-Z]{2}$' then
      v_slug := public.resolve_or_create_metro(new.city, new.state_region, new.country);
    end if;
  end if;

  if v_slug is not null then
    new.metro_slug := v_slug;
  end if;
  return new;
end $$;

drop trigger if exists schools_assign_metro on public.schools;
create trigger schools_assign_metro
  before insert or update of city, state_region, country, metro_slug on public.schools
  for each row execute function public.schools_assign_metro();

revoke all on function public.metro_slug_for_locality(text,text,text) from public;
grant execute on function public.metro_slug_for_locality(text,text,text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
commit;
