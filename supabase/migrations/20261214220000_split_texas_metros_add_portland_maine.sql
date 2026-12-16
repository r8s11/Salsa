-- Split the statewide "texas" metro into Houston, Dallas and Austin, and
-- register Portland, Maine.
--
-- texas was one regional metro centred on Austin; its events belonged to no
-- single city. Renaming the slug keeps every dependent row (events.city,
-- profiles.city, event_series.city, itineraries.city, schools.metro_slug,
-- instructor offers and service areas, scene threads, picks subscribers and
-- platform_settings.default_city all follow via ON UPDATE CASCADE), and the
-- existing row was centred on Austin, so the renamed metro is Austin.
-- Houston and Dallas start empty; admins move rows with the metro editor.
-- A metro row alone surfaces nothing: public_active_metros still needs an
-- approved upcoming event.
--
-- Portland, Maine is NOT Portland, Oregon: the slug says which one it is.
-- All three metros share America/Chicago (Texas) and America/New_York
-- (Maine) with zones already in metroTimeZones.json.

-- schools.metro_slug is the one dependent foreign key without ON UPDATE
-- CASCADE (NO ACTION), so it is detached for the rename and reattached after,
-- in one transaction so no reader sees a school without a metro.
begin;
create temp table texas_schools on commit drop as
  select id from public.schools where metro_slug = 'texas';
update public.schools set metro_slug = null where metro_slug = 'texas';

update public.metros
set slug = 'austin', name = 'Austin', state_region = 'TX',
    latitude = 30.2672, longitude = -97.7431
where slug = 'texas';

update public.schools set metro_slug = 'austin'
where id in (select id from texas_schools);
commit;

insert into public.metros (slug, name, state_region, country_code, latitude, longitude)
values
  ('houston',        'Houston',  'TX', 'US', 29.7604, -95.3698),
  ('dallas',         'Dallas',   'TX', 'US', 32.7767, -96.7970),
  ('portland-maine', 'Portland', 'ME', 'US', 43.6591, -70.2568)
on conflict (slug) do nothing;

-- public.artist_event_notice_zone mirrored shared/utils/timezone.ts with a
-- literal 'texas' branch; keep the two in step after the split.
create or replace function public.artist_event_notice_zone(p_event public.events)
returns text language sql stable security definer set search_path=public,pg_temp as $$
  select coalesce(
    (select btrim(v.timezone) from public.venues v where v.id=p_event.venue_id
      and exists(select 1 from pg_timezone_names z where z.name=btrim(v.timezone))),
    case lower(btrim(p_event.city))
      when 'chicago' then 'America/Chicago'
      when 'austin' then 'America/Chicago' when 'dallas' then 'America/Chicago'
      when 'houston' then 'America/Chicago'
      when 'los-angeles' then 'America/Los_Angeles' when 'san-francisco' then 'America/Los_Angeles'
      when 'london' then 'Europe/London' else 'America/New_York' end);
$$;
