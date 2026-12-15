-- Automatic city creation (session 456).
--
-- Until now a new city needed a migration or an admin using the metros table.
-- This adds one guarded resolver: given a name, region and country, it either
-- returns the existing metro slug or creates the canonical row.
--
-- Guards (see 453/455):
--   * Identity is the normalized (name, region, country) tuple, so Salem, NH
--     and Salem, MA stay distinct. Region and country are required: an
--     unresolved tuple would otherwise merge every same-named city.
--   * Region/country are normalized to uppercase codes by the caller's shared
--     frontend logic and re-validated here (US regions, ISO-like country).
--   * The slug is derived from the tuple and is unique: a race between two
--     callers resolves to one row (on conflict), never duplicates.
--   * Creating a metro alone surfaces nothing publicly: public_active_metros
--     still requires an approved upcoming event.
--
-- Only service_role may create rows (server-side submission intake). Signed-in
-- members may look up, which never creates.

begin;

-- Canonical identity key for an existing metro row, matching
-- src/features/metros/model/cityIdentity.ts (foldText: NFKD, strip marks,
-- drop apostrophes, '&' -> ' and ', non-alphanumerics -> spaces, lowercase).
create or replace function public.metro_identity_key(p_name text, p_region text, p_country text)
returns text language sql immutable set search_path = public, pg_temp as $$
  with folded as (
    select lower(extensions.unaccent(coalesce(p_name, ''))) as text
  ),
  -- Full US state/country names map to their codes, like normalizeRegionCode
  -- and normalizeCountryCode in cityIdentity.ts.
  region_code as (
    select coalesce(
      (select code from (values
        ('alabama','AL'),('alaska','AK'),('arizona','AZ'),('arkansas','AR'),('california','CA'),
        ('colorado','CO'),('connecticut','CT'),('delaware','DE'),('florida','FL'),('georgia','GA'),
        ('hawaii','HI'),('idaho','ID'),('illinois','IL'),('indiana','IN'),('iowa','IA'),
        ('kansas','KS'),('kentucky','KY'),('louisiana','LA'),('maine','ME'),('maryland','MD'),
        ('massachusetts','MA'),('michigan','MI'),('minnesota','MN'),('mississippi','MS'),
        ('missouri','MO'),('montana','MT'),('nebraska','NE'),('nevada','NV'),('new hampshire','NH'),
        ('new jersey','NJ'),('new mexico','NM'),('new york','NY'),('north carolina','NC'),
        ('north dakota','ND'),('ohio','OH'),('oklahoma','OK'),('oregon','OR'),('pennsylvania','PA'),
        ('rhode island','RI'),('south carolina','SC'),('south dakota','SD'),('tennessee','TN'),
        ('texas','TX'),('utah','UT'),('vermont','VT'),('virginia','VA'),('washington','WA'),
        ('west virginia','WV'),('wisconsin','WI'),('wyoming','WY'),('district of columbia','DC')
      ) as states(name, code) where states.name = lower(btrim(coalesce(p_region, '')))),
      upper(btrim(coalesce(p_region, '')))) as code
  ),
  country_code as (
    select coalesce(
      (select code from (values
        ('united states','us'),('united states of america','us'),('usa','us'),('u.s.','us'),('u.s.a.','us'),
        ('canada','ca'),('mexico','mx'),('united kingdom','gb'),('uk','gb'),('great britain','gb'),
        ('ireland','ie'),('france','fr'),('germany','de'),('spain','es'),('italy','it'),
        ('portugal','pt'),('australia','au'),('new zealand','nz')
      ) as countries(name, code) where countries.name = lower(btrim(coalesce(p_country, '')))),
      lower(btrim(coalesce(p_country, '')))) as code
  ),
  -- Word variants first, like the frontend's word-level St./Ft. rule, then
  -- punctuation, '&' and whitespace collapse.
  expanded as (
    select regexp_replace(
             regexp_replace(folded.text, '\mst\M', 'saint', 'g'),
             '\mft\M', 'fort', 'g') as text
    from folded
  ),
  cleaned as (
    select regexp_replace(
             regexp_replace(
               regexp_replace(expanded.text, '[''’]', '', 'g'),
               '&', ' and ', 'g'),
             '[^a-z0-9]+', ' ', 'g') as text
    from expanded
  )
  select concat_ws('|',
    nullif(btrim(regexp_replace(cleaned.text, '\s+', ' ', 'g')), ''),
    nullif(upper(region_code.code), ''),
    nullif(upper(country_code.code), ''))
  from cleaned, region_code, country_code;
$$;

comment on function public.metro_identity_key(text,text,text) is
  'Normalized city identity key (name|region|country). Mirrors cityIdentity.ts; used only inside metro resolver functions.';

-- Resolve or create one metro. Returns the slug. Never updates an existing row
-- (a correction is an admin action, not an automatic one).
create or replace function public.resolve_or_create_metro(
  p_name text,
  p_region text,
  p_country text,
  p_latitude double precision default null,
  p_longitude double precision default null
) returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_region text := upper(btrim(coalesce(p_region, '')));
  v_country text := upper(btrim(coalesce(p_country, '')));
  v_key text;
  v_slug text;
  v_base text;
  v_n int := 1;
  v_existing text;
begin
  if v_name = '' then
    raise exception 'City name is required' using errcode = '22023';
  end if;
  -- An unresolved tuple would merge every same-named city, so both are
  -- required before any normalization.
  if btrim(coalesce(p_region, '')) = '' or btrim(coalesce(p_country, '')) = '' then
    raise exception 'Region and country are required to create a city' using errcode = '22023';
  end if;
  -- Region and country are stored as the canonical code: a full state name
  -- resolves to its USPS code, like the identity key.
  v_region := upper(split_part(public.metro_identity_key('city', v_region, v_country), '|', 2));
  v_country := upper(split_part(public.metro_identity_key('city', v_region, v_country), '|', 3));
  if v_region !~ '^[A-Z]{2}$' then
    raise exception 'A two-letter region code is required' using errcode = '22023';
  end if;
  if v_country !~ '^[A-Z]{2}$' then
    raise exception 'A two-letter country code is required' using errcode = '22023';
  end if;
  if (p_latitude is null) <> (p_longitude is null) then
    raise exception 'Latitude and longitude must be given together' using errcode = '22023';
  end if;

  v_key := public.metro_identity_key(v_name, v_region, v_country);

  select m.slug into v_existing
  from public.metros m
  where public.metro_identity_key(m.name, coalesce(m.state_region, ''), m.country_code) = v_key
  order by m.created_at
  limit 1;
  if v_existing is not null then
    return v_existing;
  end if;

  -- Slug from the identity tuple: name, region, country, lowercase.
  v_base := regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g');
  v_base := regexp_replace(v_base, '(^-+|-+$)', '', 'g');
  v_base := v_base || '-' || lower(v_region) || '-' || lower(v_country);
  v_slug := v_base;
  -- A different city may already own the same slug text (e.g. punctuation
  -- variants): suffix a counter rather than merging distinct identities.
  while exists (select 1 from public.metros where slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;

  begin
    insert into public.metros (slug, name, state_region, country_code, latitude, longitude)
    values (v_slug, v_name, v_region, v_country, p_latitude, p_longitude);
  exception when unique_violation then
    -- Concurrent caller inserted a row with this slug first.
    select m.slug into v_existing from public.metros m where m.slug = v_slug;
    if v_existing is not null then return v_existing; end if;
    raise;
  end;
  return v_slug;
end $$;

-- Member-facing lookup: same identity rules, never creates.
create or replace function public.find_metro(
  p_name text,
  p_region text,
  p_country text
) returns text language sql stable security definer set search_path = public, pg_temp as $$
  select m.slug
  from public.metros m
  where public.metro_identity_key(m.name, coalesce(m.state_region, ''), m.country_code)
        = public.metro_identity_key(p_name, p_region, p_country)
  order by m.created_at
  limit 1;
$$;

revoke all on function public.metro_identity_key(text,text,text) from public;
revoke all on function public.resolve_or_create_metro(text,text,text,double precision,double precision) from public;
revoke all on function public.find_metro(text,text,text) from public;
grant execute on function public.resolve_or_create_metro(text,text,text,double precision,double precision) to service_role;
grant execute on function public.find_metro(text,text,text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
commit;
