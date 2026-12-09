-- Local development seed. Dates are relative to "today in America/New_York"
-- so seeded events never age out of the calendar's forward-looking query
-- (fetchApprovedEvents filters event_date >= yesterday).
--
-- event_date is a timestamptz; the app (convert.ts) reads only event_date to
-- derive the displayed time and ignores event_time (a display-only label).
-- The DB session runs in UTC, so plain current_date would be the UTC date —
-- during the UTC/America-New_York date gap (roughly 20:00-24:00 UTC, when
-- New York is still "yesterday") that silently shifts every seeded event one
-- calendar day. The `base` CTE below anchors "today" to the New York wall
-- clock instead, and each row combines that date with its day offset and
-- stated local time, converting through `AT TIME ZONE 'America/New_York'` so
-- the displayed time always matches event_time regardless of when this seed
-- runs.
--
-- image_url uses picsum.photos (Lorem Picsum, no API key required) seeded per
-- event so each row gets a distinct, stable, deterministic generic photo for
-- the event card thumbnail and modal poster background.

with base as (
  select (now() AT TIME ZONE 'America/New_York')::date as ny_today
)
insert into public.events
  (title, description, event_type, city, event_date, event_time, location, address,
   price_type, price_amount, rsvp_link, image_url, status, submitter_name, submitter_email,
   contact_email, contact_instagram, contact_website)
select
  v.title, v.description, v.event_type, v.city,
  (b.ny_today + v.day_offset + v.time_of_day) AT TIME ZONE 'America/New_York',
  v.event_time_label, v.location, v.address,
  v.price_type, v.price_amount, v.rsvp_link,
  'https://picsum.photos/seed/' || v.image_seed || '/800/600',
  v.status, v.submitter_name, v.submitter_email,
  v.contact_email, v.contact_instagram, v.contact_website
from base b, (values
  ('Bachata Sensual Social', 'Weekly social with a beginner lesson at 8pm.',
   'social', 'boston', 2, time '20:00', '8:00 PM',
   'Dance Union', '16 Bow St, Somerville, MA',
   'paid', 15.00::numeric, 'https://example.com/rsvp/1', 'salsa-event-1', 'approved',
   'Seed Data', 'seed@local.dev', 'hola@studioazul.test', '@studioazul', null),

  ('Salsa On2 Workshop', 'Intermediate shines and partnerwork.',
   'workshop', 'boston', 5, time '14:00', '2:00 PM',
   'Metromovers', '373 Somerville Ave, Somerville, MA',
   'paid', 35.00::numeric, 'https://example.com/rsvp/2', 'salsa-event-2', 'approved',
   'Seed Data', 'seed@local.dev', null, null, null),

  ('Beginner Salsa Class', 'Six-week series, drop-ins welcome.',
   'class', 'boston', 8, time '19:00', '7:00 PM',
   'Salsa y Control', '1 Westinghouse Plaza, Boston, MA',
   'free', null::numeric, null, 'salsa-event-3', 'approved',
   'Seed Data', 'seed@local.dev', null, null, null),

  ('Mambo City Friday', 'NYC on2 social, live percussion.',
   'social', 'new-york-city', 3, time '21:00', '9:00 PM',
   'You Should Be Dancing', '412 8th Ave, New York, NY',
   'paid', 20.00::numeric, 'https://example.com/rsvp/4', 'salsa-event-4', 'approved',
   'Seed Data', 'seed@local.dev', null, null, 'https://example.test/mambo'),

  ('Rumba y Timbal Workshop', 'Afro-Cuban body movement.',
   'workshop', 'new-york-city', 11, time '13:00', '1:00 PM',
   'Ailey Extension', '405 W 55th St, New York, NY',
   'paid', 40.00::numeric, 'https://example.com/rsvp/5', 'salsa-event-5', 'approved',
   'Seed Data', 'seed@local.dev', null, null, null),

  ('On1 Foundations', 'Beginner-friendly on1 timing and basics.',
   'class', 'new-york-city', 6, time '18:30', '6:30 PM',
   'Dance Manhattan', '39 W 19th St, New York, NY',
   'paid', 25.00::numeric, 'https://example.com/rsvp/6', 'salsa-event-6', 'approved',
   'Seed Data', 'seed@local.dev', null, null, null),

  ('Sunday Salsa Social', 'Relaxed Sunday social with a rotating DJ lineup.',
   'social', 'new-york-city', 9, time '19:00', '7:00 PM',
   'SOB''s', '204 Varick St, New York, NY',
   'free', null::numeric, 'https://example.com/rsvp/7', 'salsa-event-7', 'approved',
   'Seed Data', 'seed@local.dev', null, null, null),

  ('Advanced Partnerwork Intensive', 'Fast-paced turn patterns for experienced dancers.',
   'workshop', 'new-york-city', 14, time '15:00', '3:00 PM',
   'Dance Manhattan', '39 W 19th St, New York, NY',
   'paid', 45.00::numeric, 'https://example.com/rsvp/8', 'salsa-event-8', 'approved',
   'Seed Data', 'seed@local.dev', null, null, null),

  ('Timba Thursdays', 'High-energy Cuban timba social with live band.',
   'social', 'boston', 6, time '21:00', '9:00 PM',
   'Havana Club at Villa Victoria', '85 W Newton St, Boston, MA',
   'paid', 12.00::numeric, 'https://example.com/rsvp/9', 'salsa-event-9', 'approved',
   'Seed Data', 'seed@local.dev', null, null, null),

  ('Cuban Salsa Fundamentals', 'Four-week series covering Casino basics and rueda calls.',
   'class', 'boston', 9, time '19:30', '7:30 PM',
   'Masacote Dance Studio', '25 Chester St, Somerville, MA',
   'paid', 60.00::numeric, null, 'salsa-event-10', 'approved',
   'Seed Data', 'seed@local.dev', null, null, null),

  ('Ladies Styling Workshop', 'Solo styling drills for shines and body movement.',
   'workshop', 'boston', 13, time '11:00', '11:00 AM',
   'Salsa y Control', '1 Westinghouse Plaza, Boston, MA',
   'paid', 30.00::numeric, 'https://example.com/rsvp/10', 'salsa-event-11', 'approved',
   'Seed Data', 'seed@local.dev', null, null, null),

  -- One pending row per city so the moderation path is exercisable locally.
  ('Unapproved Test Social', 'Should NOT appear on the public calendar.',
   'social', 'boston', 4, time '22:00', '10:00 PM',
   'Pending Venue', '1 Test St, Boston, MA',
   'free', null::numeric, null, 'salsa-event-12', 'pending',
   'Seed Data', 'seed@local.dev', null, null, null),

  ('Unapproved NYC Bachata Night', 'Should NOT appear on the public calendar.',
   'social', 'new-york-city', 7, time '21:30', '9:30 PM',
   'Pending Venue NYC', '1 Test Ave, New York, NY',
   'free', null::numeric, null, 'salsa-event-13', 'pending',
   'Seed Data', 'seed@local.dev', null, null, null)
) as v(title, description, event_type, city, day_offset, time_of_day, event_time_label,
       location, address, price_type, price_amount, rsvp_link, image_seed, status,
       submitter_name, submitter_email, contact_email, contact_instagram, contact_website);

-- supabase db reset applies migrations BEFORE running this seed, so the
-- 20260814000000_events_management_fields.sql backfill (which targets
-- pre-existing rows) never sees these inserts. Mirror it here so local dev
-- data matches what the same migration produces against real prod rows.
update public.events set source_type = case
  when submitter_email like '%@import.local' then 'imported'
  when submitter_name in ('Salsa Segura', 'Seed Data') then 'admin'
  else 'user_submission'
end;

update public.events
  set dance_styles = array_remove(array[
    case when (title || ' ' || coalesce(description, '')) ~* 'salsa|casino|rueda|on1|on2|mambo|timba' then 'salsa' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'bachata' then 'bachata' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'kizomba|urban kiz' then 'kizomba' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'merengue' then 'merengue' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'cha[ -]?cha' then 'cha-cha' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'zouk' then 'zouk' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'afro[ -]?cuban|rumba' then 'afro-cuban' end
  ], null);

-- ============================================================
-- Local dev entity seed: organizers, venues, instructors, schools, DJs
-- Idempotent via ON CONFLICT (slug) DO NOTHING so repeated resets are safe.
-- Linked to seeded events so the host desk and public entity surfaces have
-- something to display without creating new events.
-- ============================================================

insert into public.organizers (name, slug, description, website, instagram, organizer_type, primary_city, status) values
  ('Studio Azul', 'studio-azul', 'Boston-based salsa and bachata dance studio.', 'https://studioazul.test', '@studioazul', 'dance-studio', 'boston', 'active'),
  ('Mambo City Promotions', 'mambo-city', 'NYC on2 promoter with weekly socials and workshops.', 'https://mambo-city.test', '@mambocity', 'promoter', 'new-york-city', 'active'),
  ('Salsa y Control', 'salsa-y-control', 'Boston salsa school and social host.', 'https://salsaycontrol.test', '@salsaycontrol', 'dance-studio', 'boston', 'active')
on conflict (slug) do nothing;

insert into public.venues (name, slug, address_line1, city, state_region, postal_code, country, website, instagram, phone, status) values
  ('Dance Union', 'dance-union', '16 Bow St', 'Somerville', 'MA', '02143', 'US', null, '@danceunion', null, 'active'),
  ('You Should Be Dancing', 'you-should-be-dancing', '412 8th Ave', 'New York', 'NY', '10001', 'US', null, '@ysbd', null, 'active'),
  ('Metromovers', 'metromovers', '373 Somerville Ave', 'Somerville', 'MA', '02145', 'US', null, '@metromovers', null, 'active'),
  ('Havana Club at Villa Victoria', 'havana-club', '85 W Newton St', 'Boston', 'MA', '02118', 'US', null, '@havanaclubboston', null, 'active')
on conflict (slug) do nothing;

insert into public.instructors (name, slug, organization, city, website, instagram, status, source_type) values
  ('Ana Lucia', 'ana-lucia', 'Studio Azul', 'Boston', null, '@ana_lucia', 'active', 'admin'),
  ('Marcus Rivera', 'marcus-rivera', null, 'New York City', null, '@marcus_r', 'active', 'admin'),
  ('Keiko Tanaka', 'keiko-tanaka', 'Studio Azul', 'Boston', null, '@keiko_t', 'active', 'admin')
on conflict (slug) do nothing;

insert into public.schools (name, slug, address_line1, city, website, instagram, status, source_type) values
  ('Salsa y Control', 'salsa-y-control', '1 Westinghouse Plaza', 'Boston', null, '@salsaycontrol', 'active', 'admin'),
  ('Masacote Dance Studio', 'masacote', '25 Chester St', 'Somerville', null, '@masacote', 'active', 'admin')
on conflict (slug) do nothing;

insert into public.djs (name, slug, description, city, website, instagram, status) values
  ('DJ Sol', 'dj-sol', 'Boston bachata and salsa selector.', 'Boston', null, '@djsol', 'active'),
  ('DJ Luna', 'dj-luna', 'NYC on2 and classic salsa DJ.', 'New York City', null, '@djluna', 'active')
on conflict (slug) do nothing;

-- Link seeded events to their organizing entity (Boston -> Studio Azul, NYC -> Mambo City).
update public.events
  set organizer_id = (select id from public.organizers where slug = 'studio-azul')
  where city = 'boston' and organizer_id is null;
update public.events
  set organizer_id = (select id from public.organizers where slug = 'mambo-city')
  where city = 'new-york-city' and organizer_id is null;

-- Link seeded events to instructors, schools, and DJs that actually appear at them.
insert into public.event_instructors (event_id, instructor_id, position)
  select e.id, i.id, 0
  from public.events e
  join public.instructors i on i.slug = 'ana-lucia'
  where e.city = 'boston' and e.title in ('Bachata Sensual Social', 'Timba Thursdays')
  on conflict (event_id, instructor_id) do nothing;

insert into public.event_instructors (event_id, instructor_id, position)
  select e.id, i.id, 0
  from public.events e
  join public.instructors i on i.slug = 'marcus-rivera'
  where e.city = 'new-york-city' and e.title in ('Mambo City Friday', 'Rumba y Timbal Workshop')
  on conflict (event_id, instructor_id) do nothing;

insert into public.event_schools (event_id, school_id)
  select e.id, s.id
  from public.events e
  join public.schools s on s.slug = 'salsa-y-control'
  where e.city = 'boston' and e.title = 'Beginner Salsa Class'
  on conflict (event_id, school_id) do nothing;

insert into public.event_djs (event_id, dj_id, position)
  select e.id, d.id, 0
  from public.events e
  join public.djs d on d.slug = 'dj-sol'
  where e.city = 'boston' and e.title = 'Timba Thursdays'
  on conflict (event_id, dj_id) do nothing;

insert into public.event_djs (event_id, dj_id, position)
  select e.id, d.id, 0
  from public.events e
  join public.djs d on d.slug = 'dj-luna'
  where e.city = 'new-york-city' and e.title = 'Sunday Salsa Social'
  on conflict (event_id, dj_id) do nothing;

-- Additional dev entities so every surface has realistic volume.
-- Idempotent via ON CONFLICT (slug) DO NOTHING; repeated resets are safe.

insert into public.organizers (name, slug, description, website, instagram, organizer_type, primary_city, status) values
  ('Bachata Boston', 'bachata-boston', 'Weekly bachata socials and beginner series in Boston.', 'https://bachataboston.test', '@bachataboston', 'dance-studio', 'boston', 'active'),
  ('NYC Salsa Collective', 'nyc-salsa-collective', 'NYC on1 and on2 promoter with monthly socials.', 'https://nycsalsacollective.test', '@nycsalsacollective', 'promoter', 'new-york-city', 'active')
on conflict (slug) do nothing;

insert into public.venues (name, slug, address_line1, city, state_region, postal_code, country, website, instagram, phone, status) values
  ('The Dance Complex', 'the-dance-complex', '536 Massachusetts Ave', 'Cambridge', 'MA', '02139', 'US', null, '@dancecomplex', null, 'active'),
  ('Battery Dance', 'battery-dance', '380 Broadway', 'New York', 'NY', '10013', 'US', null, '@batterydance', null, 'active')
on conflict (slug) do nothing;

insert into public.instructors (name, slug, organization, city, website, instagram, status, source_type) values
  ('Carmen Diaz', 'carmen-diaz', 'Studio Azul', 'Boston', null, '@carmen_diaz', 'active', 'admin'),
  ('Luis Ortiz', 'luis-ortiz', null, 'New York City', null, '@luis_ortiz', 'active', 'admin')
on conflict (slug) do nothing;

insert into public.schools (name, slug, address_line1, city, website, instagram, status, source_type) values
  ('Ritmo Vivo', 'ritmo-vivo', '175 Brookline Ave', 'Boston', null, '@ritmovivo', 'active', 'admin'),
  ('Salsa Fever', 'salsa-fever', '210 W 19th St', 'New York', 'NY', null, '@salsafever', 'active', 'admin')
on conflict (slug) do nothing;

insert into public.djs (name, slug, description, city, website, instagram, status) values
  ('DJ Ritmo', 'dj-ritmo', 'Boston salsa and bachata selector.', 'Boston', null, '@djritmo', 'active'),
  ('DJ Sabor', 'dj-sabor', 'NYC on2 and classic salsa DJ.', 'New York City', null, '@djsabor', 'active')
on conflict (slug) do nothing;

insert into public.events
  (title, description, event_type, city, event_date, event_time, location, address,
   price_type, price_amount, rsvp_link, image_url, status, submitter_name, submitter_email,
   contact_email, contact_instagram, contact_website)
select
  v.title, v.description, v.event_type, v.city,
  (b.ny_today + v.day_offset + v.time_of_day) AT TIME ZONE 'America/New_York',
  v.event_time_label, v.location, v.address,
  v.price_type, v.price_amount, v.rsvp_link,
  'https://picsum.photos/seed/' || v.image_seed || '/800/600',
  v.status, v.submitter_name, v.submitter_email,
  v.contact_email, v.contact_instagram, v.contact_website
  ('Boston Bachata Social', 'Monthly bachata social with a beginner lesson.',
   'social', 'boston', 12, time '20:00', '8:00 PM',
   'The Dance Complex', '536 Massachusetts Ave, Cambridge, MA',
   'paid', 18.00::numeric, 'https://example.com/rsvp/21', 'salsa-event-21', 'approved',
   'Seed Data', '[EMAIL]', '[EMAIL]', '@bachataboston', null),

  ('NYC On1 Social', 'Weekly on1 social with live music.',
   'social', 'new-york-city', 13, time '21:00', '9:00 PM',
   'Battery Dance', '380 Broadway, New York, NY',
   'paid', 22.00::numeric, 'https://example.com/rsvp/22', 'salsa-event-22', 'approved',
   'Seed Data', '[EMAIL]', null, null, 'https://example.test/on1'),

  ('Sunday Rueda Workshop', 'Casino rueda for all levels.',
   'workshop', 'boston', 16, time '15:00', '3:00 PM',
   'The Dance Complex', '536 Massachusetts Ave, Cambridge, MA',
   'paid', 30.00::numeric, null, 'salsa-event-23', 'approved',
   'Seed Data', '[EMAIL]', null, null, null),

  ('Salsa Night NYC', 'Friday night salsa social, all levels welcome.',
   'social', 'new-york-city', 18, time '20:00', '8:00 PM',
   'Battery Dance', '380 Broadway, New York, NY',
   'free', null::numeric, 'https://example.com/rsvp/24', 'salsa-event-24', 'approved',
   'Seed Data', '[EMAIL]', null, null, null),

  -- One pending row per city so moderation stays exercisable with volume.
  ('Unapproved Boston Social', 'Should NOT appear on the public calendar.',
   'social', 'boston', 10, time '22:00', '10:00 PM',
   'Pending Venue Boston', '1 Test St, Boston, MA',
   'free', null::numeric, null, 'salsa-event-25', 'pending',
   'Seed Data', '[EMAIL]', null, null, null),

  ('Unapproved NYC Salsa Night', 'Should NOT appear on the public calendar.',
   'social', 'new-york-city', 15, time '21:30', '9:30 PM',
   'Pending Venue NYC 2', '1 Test Ave, New York, NY',
   'free', null::numeric, null, 'salsa-event-26', 'pending',
   'Seed Data', '[EMAIL]', null, null, null)
) as v(title, description, event_type, city, day_offset, time_of_day, event_time_label,
      location, address, price_type, price_amount, rsvp_link, image_seed, status,
      submitter_name, submitter_email, contact_email, contact_instagram, contact_website);

update public.events set source_type = case
  when submitter_email like '[EMAIL]' then 'imported'
  when submitter_name in ('Salsa Segura', 'Seed Data') then 'admin'
  else 'user_submission'
end where image_url like 'https://picsum.photos/seed/salsa-event-%' and source_type is distinct from
  case when submitter_email like '[EMAIL]' then 'imported'
       when submitter_name in ('Salsa Segura', 'Seed Data') then 'admin'
       else 'user_submission' end;

update public.events
  set dance_styles = array_remove(array[
    case when (title || ' ' || coalesce(description, '')) ~* 'salsa|casino|rueda|on1|on2|mambo|timba' then 'salsa' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'bachata' then 'bachata' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'kizomba|urban kiz' then 'kizomba' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'merengue' then 'merengue' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'cha[ -]?cha' then 'cha-cha' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'zouk' then 'zouk' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'afro[ -]?cuban|rumba' then 'afro-cuban' end
  ], null)
where image_url like 'https://picsum.photos/seed/salsa-event-%';

-- Link new events to organizers by city.
update public.events
  set organizer_id = (select id from public.organizers where slug = 'bachata-boston')
  where city = 'boston' and image_url like 'https://picsum.photos/seed/salsa-event-%' and organizer_id is null;
update public.events
  set organizer_id = (select id from public.organizers where slug = 'nyc-salsa-collective')
  where city = 'new-york-city' and image_url like 'https://picsum.photos/seed/salsa-event-%' and organizer_id is null;

-- Link new events to new instructors.
insert into public.event_instructors (event_id, instructor_id, position)
  select e.id, i.id, 0
  from public.events e
  join public.instructors i on i.slug = 'carmen-diaz'
  where e.city = 'boston' and e.image_url like 'https://picsum.photos/seed/salsa-event-%'
  on conflict (event_id, instructor_id) do nothing;

insert into public.event_instructors (event_id, instructor_id, position)
  select e.id, i.id, 0
  from public.events e
  join public.instructors i on i.slug = 'luis-ortiz'
  where e.city = 'new-york-city' and e.image_url like 'https://picsum.photos/seed/salsa-event-%'
  ('Salsa Fever NYC', 'salsa-fever-nyc', '210 W 19th St', 'New York', null, '@salsafevernyc', 'active', 'admin'),

-- Link new events to new schools.
insert into public.event_schools (event_id, school_id)
  select e.id, s.id
  from public.events e
  join public.schools s on s.slug = 'ritmo-vivo'
  where e.city = 'boston' and e.image_url like 'https://picsum.photos/seed/salsa-event-%'
  on conflict (event_id, school_id) do nothing;

insert into public.event_schools (event_id, school_id)
  select e.id, s.id
  from public.events e
  join public.schools s on s.slug = 'salsa-fever'
  where e.city = 'new-york-city' and e.image_url like 'https://picsum.photos/seed/salsa-event-%'
  on conflict (event_id, school_id) do nothing;

-- Link new events to new DJs.
insert into public.event_djs (event_id, dj_id, position)
  select e.id, d.id, 0
  from public.events e
  join public.djs d on d.slug = 'dj-ritmo'
  where e.city = 'boston' and e.image_url like 'https://picsum.photos/seed/salsa-event-%'
  on conflict (event_id, dj_id) do nothing;

insert into public.event_djs (event_id, dj_id, position)
  select e.id, d.id, 0
  from public.events e
  join public.djs d on d.slug = 'dj-sabor'
  where e.city = 'new-york-city' and e.image_url like 'https://picsum.photos/seed/salsa-event-%'
  on conflict (event_id, dj_id) do nothing;
-- ============================================================
-- Large dev seed: many more organizers, venues, instructors,
-- schools, DJs and events for realistic surface volume.
-- Idempotent via ON CONFLICT (slug) DO NOTHING.
-- ============================================================

-- More organizers
insert into public.organizers (name, slug, description, website, instagram, organizer_type, primary_city, status) values
  ('Ritmo Vivo Events', 'ritmo-vivo-events', 'Boston-based Latin dance event producer.', 'https://ritmovivoevents.test', '@ritmovivoevents', 'dance-studio', 'boston', 'active'),
  ('Salsa Fever Promotions', 'salsa-fever-promotions', 'NYC salsa promoter with weekly socials.', 'https://salsafeverpromo.test', '@salsafeverpromo', 'promoter', 'new-york-city', 'active'),
  ('Bachata Nights', 'bachata-nights', 'Boston bachata-focused social series.', 'https://bachatanights.test', '@bachatanights', 'dance-studio', 'boston', 'active'),
  ('Mambo Social Club', 'mambo-social-club', 'NYC on2 and classic mambo socials.', 'https://mambosocialclub.test', '@mambosocialclub', 'promoter', 'new-york-city', 'active'),
  ('Cuban Motion', 'cuban-motion', 'Boston Cuban salsa and rumba events.', 'https://cubanmotion.test', '@cubanmotion', 'dance-studio', 'boston', 'active'),
  ('On1 NYC', 'on1-nyc', 'NYC on1 salsa social host.', 'https://on1nyc.test', '@on1nyc', 'promoter', 'new-york-city', 'active'),
  ('Latin Heat', 'latin-heat', 'Boston multi-genre Latin dance nights.', 'https://latinheat.test', '@latinheat', 'dance-studio', 'boston', 'active'),
  ('Salsa Steps NYC', 'salsa-steps-nyc', 'NYC beginner-friendly salsa socials.', 'https://salsastepsnyc.test', '@salsastepsnyc', 'promoter', 'new-york-city', 'active'),
  ('Bachata Garden', 'bachata-garden', 'Boston bachata and kizomba socials.', 'https://bachatagarden.test', '@bachatagarden', 'dance-studio', 'boston', 'active'),
  ('NYC Dance Promo', 'nyc-dance-promo', 'NYC event producer for Latin nights.', 'https://nycdancepromo.test', '@nycdancepromo', 'promoter', 'new-york-city', 'active'),
  ('Sabor Boston', 'sabor-boston', 'Boston salsa and bachata nights.', 'https://saborboston.test', '@saborboston', 'dance-studio', 'boston', 'active'),
  ('Latin Pulse NYC', 'latin-pulse-nyc', 'NYC weekly Latin dance series.', 'https://latinpulse.test', '@latinpulse', 'promoter', 'new-york-city', 'active'),
  ('Cuban Saturdays', 'cuban-saturdays', 'Boston Cuban dance Saturdays.', 'https://cubansaturdays.test', '@cubansaturdays', 'dance-studio', 'boston', 'active'),
  ('NYC Social Circle', 'nyc-social-circle', 'NYC social dance circle.', 'https://nycsocialcircle.test', '@nycsocialcircle', 'promoter', 'new-york-city', 'active'),
  ('Salsa Fusion', 'salsa-fusion', 'Boston fusion Latin dance events.', 'https://salsafusion.test', '@salsafusion', 'dance-studio', 'boston', 'active')
on conflict (slug) do nothing;

-- More venues
insert into public.venues (name, slug, address_line1, city, state_region, postal_code, country, website, instagram, phone, status) values
  ('Ritmo Studio', 'ritmo-studio', '200 Brookline Ave', 'Boston', 'MA', '02215', 'US', null, '@ritmostudio', null, 'active'),
  ('Salsa Loft NYC', 'salsa-loft-nyc', '500 W 52nd St', 'New York', 'NY', '10019', 'US', null, '@salsaloftnyc', null, 'active'),
  ('Bachata Hall', 'bachata-hall', '150 Tremont St', 'Boston', 'MA', '02111', 'US', null, '@bachatahall', null, 'active'),
  ('Mambo Room', 'mambo-room', '250 W 55th St', 'New York', 'NY', '10019', 'US', null, '@mamboroom', null, 'active'),
  ('Cuban Corner', 'cuban-corner', '300 Massachusetts Ave', 'Boston', 'MA', '02115', 'US', null, '@cubancorner', null, 'active'),
  ('On1 Studio', 'on1-studio', '400 W 42nd St', 'New York', 'NY', '10036', 'US', null, '@on1studio', null, 'active'),
  ('Latin Heat Space', 'latin-heat-space', '180 Boylston St', 'Boston', 'MA', '02116', 'US', null, '@latinheatspace', null, 'active'),
  ('Salsa Steps Studio', 'salsa-steps-studio', '600 W 181st St', 'New York', 'NY', '10033', 'US', null, '@salsasstepsstudio', null, 'active'),
  ('Bachata Garden Hall', 'bachata-garden-hall', '220 Tremont St', 'Boston', 'MA', '02111', 'US', null, '@bachatagardenhall', null, 'active'),
  ('NYC Dance Hall', 'nyc-dance-hall', '350 W 50th St', 'New York', 'NY', '10019', 'US', null, '@nycdancehall', null, 'active'),
  ('Sabor Hall', 'sabor-hall', '160 Brookline Ave', 'Boston', 'MA', '02215', 'US', null, '@saborhall', null, 'active'),
  ('Latin Pulse Studio', 'latin-pulse-studio', '550 W 53rd St', 'New York', 'NY', '10019', 'US', null, '@latinpulsestudio', null, 'active'),
  ('Cuban Saturday Hall', 'cuban-saturday-hall', '280 Massachusetts Ave', 'Boston', 'MA', '02115', 'US', null, '@cubansaturdayhall', null, 'active'),
  ('NYC Social Hall', 'nyc-social-hall', '450 W 52nd St', 'New York', 'NY', '10019', 'US', null, '@nycsocialhall', null, 'active'),
  ('Salsa Fusion Hall', 'salsa-fusion-hall', '190 Boylston St', 'Boston', 'MA', '02116', 'US', null, '@salsafusionhall', null, 'active')
on conflict (slug) do nothing;

-- More instructors
insert into public.instructors (name, slug, organization, city, website, instagram, status, source_type) values
  ('Elena Rodriguez', 'elena-rodriguez', 'Studio Azul', 'Boston', null, '@elena_rodriguez', 'active', 'admin'),
  ('Diego Martinez', 'diego-martinez', null, 'New York City', null, '@diego_martinez', 'active', 'admin'),
  ('Sofia Chen', 'sofia-chen', 'Ritmo Vivo', 'Boston', null, '@sofia_chen', 'active', 'admin'),
  ('James Wilson', 'james-wilson', null, 'New York City', null, '@james_wilson', 'active', 'admin'),
  ('Maria Gonzalez', 'maria-gonzalez', 'Studio Azul', 'Boston', null, '@maria_gonzalez', 'active', 'admin'),
  ('Carlos Mendez', 'carlos-mendez', null, 'New York City', null, '@carlos_mendez', 'active', 'admin'),
  ('Isabella Rossi', 'isabella-rossi', 'Ritmo Vivo', 'Boston', null, '@isabella_rossi', 'active', 'admin'),
  ('Michael Torres', 'michael-torres', null, 'New York City', null, '@michael_torres', 'active', 'admin'),
  ('Lucia Fernandez', 'lucia-fernandez', 'Studio Azul', 'Boston', null, '@lucia_fernandez', 'active', 'admin'),
  ('Andre Silva', 'andre-silva', null, 'New York City', null, '@andre_silva', 'active', 'admin'),
  ('Carmen Ruiz', 'carmen-ruiz', 'Ritmo Vivo', 'Boston', null, '@carmen_ruiz', 'active', 'admin'),
  ('Omar Hassan', 'omar-hassan', null, 'New York City', null, '@omar_hassan', 'active', 'admin'),
  ('Valeria Kim', 'valeria-kim', 'Studio Azul', 'Boston', null, '@valeria_kim', 'active', 'admin'),
  ('Raul Jimenez', 'raul-jimenez', null, 'New York City', null, '@raul_jimenez', 'active', 'admin'),
  ('Paula Morales', 'paula-morales', 'Ritmo Vivo', 'Boston', null, '@paula_morales', 'active', 'admin')
on conflict (slug) do nothing;

-- More schools
insert into public.schools (name, slug, address_line1, city, website, instagram, status, source_type) values
  ('Ritmo Vivo Dance School', 'ritmo-vivo-dance-school', '175 Brookline Ave', 'Boston', null, '@ritmovivodance', 'active', 'admin'),
  ('Salsa Fever NYC', 'salsa-fever-nyc', '210 W 19th St', 'New York', null, '@salsafevernyc', 'active', 'admin'),
  ('Bachata Academy Boston', 'bachata-academy-boston', '200 Brookline Ave', 'Boston', null, '@bachataacademyboston', 'active', 'admin'),
  ('Mambo Academy NYC', 'mambo-academy-nyc', '250 W 55th St', 'New York', null, '@mamboacademy', 'active', 'admin'),
  ('Cuban Motion School', 'cuban-motion-school', '300 Massachusetts Ave', 'Boston', null, '@cubanmotionschool', 'active', 'admin'),
  ('On1 NYC School', 'on1-nyc-school', '400 W 42nd St', 'New York', null, '@on1nycschool', 'active', 'admin'),
  ('Latin Heat School', 'latin-heat-school', '180 Boylston St', 'Boston', null, '@latinheatschool', 'active', 'admin'),
  ('Salsa Steps School', 'salsa-steps-school', '600 W 181st St', 'New York', null, '@salsasstepsschool', 'active', 'admin'),
  ('Bachata Garden School', 'bachata-garden-school', '220 Tremont St', 'Boston', null, '@bachatagardenschool', 'active', 'admin'),
  ('NYC Dance School', 'nyc-dance-school', '350 W 50th St', 'New York', null, '@nycdanceschool', 'active', 'admin'),
  ('Sabor School Boston', 'sabor-school-boston', '160 Brookline Ave', 'Boston', null, '@saborschoolboston', 'active', 'admin'),
  ('Latin Pulse School NYC', 'latin-pulse-school-nyc', '550 W 53rd St', 'New York', null, '@latinpulseschool', 'active', 'admin'),
  ('Cuban Saturdays School', 'cuban-saturdays-school', '280 Massachusetts Ave', 'Boston', null, '@cubansaturdaesschool', 'active', 'admin'),
  ('NYC Social School', 'nyc-social-school', '450 W 52nd St', 'New York', null, '@nycsocialschool', 'active', 'admin'),
  ('Salsa Fusion School', 'salsa-fusion-school', '190 Boylston St', 'Boston', null, '@salsafusionschool', 'active', 'admin')
on conflict (slug) do nothing;

-- More DJs
insert into public.djs (name, slug, description, city, website, instagram, status) values
  ('DJ Caribe', 'dj-caribe', 'Boston salsa and bachata selector.', 'Boston', null, '@djcaribe', 'active'),
  ('DJ Fuego NYC', 'dj-fuego-nyc', 'NYC on2 and classic salsa DJ.', 'New York City', null, '@djfuegonyc', 'active'),
  ('DJ Ritmo Latino', 'dj-ritmo-latino', 'Boston Latin dance selector.', 'Boston', null, '@djritmolatino', 'active'),
  ('DJ Salsa NYC', 'dj-salsa-nyc', 'NYC salsa selector.', 'New York City', null, '@djsalsanyc', 'active'),
  ('DJ Bachata', 'dj-bachata', 'Boston bachata selector.', 'Boston', null, '@djbachata', 'active'),
  ('DJ Mambo NYC', 'dj-mambo-nyc', 'NYC mambo selector.', 'New York City', null, '@djmambonyc', 'active'),
  ('DJ Cubano', 'dj-cubano', 'Boston Cuban selector.', 'Boston', null, '@djcubano', 'active'),
  ('DJ On1 NYC', 'dj-on1-nyc', 'NYC on1 selector.', 'New York City', null, '@djon1nyc', 'active'),
  ('DJ Latin Heat', 'dj-latin-heat', 'Boston Latin selector.', 'Boston', null, '@djlatinheat', 'active'),
  ('DJ Salsa Steps NYC', 'dj-salsa-steps-nyc', 'NYC salsa steps selector.', 'New York City', null, '@djsalsastepsnyc', 'active'),
  ('DJ Bachata Garden', 'dj-bachata-garden', 'Boston bachata garden selector.', 'Boston', null, '@djbachatagarden', 'active'),
  ('DJ NYC Dance', 'dj-nyc-dance', 'NYC dance selector.', 'New York City', null, '@djnycdance', 'active'),
  ('DJ Sabor', 'dj-sabor-boston', 'Boston sabor selector.', 'Boston', null, '@djsaborboston', 'active'),
  ('DJ Latin Pulse NYC', 'dj-latin-pulse-nyc', 'NYC Latin pulse selector.', 'New York City', null, '@djlatinpulsenyc', 'active'),
  ('DJ Cuban Saturdays', 'dj-cuban-saturdays', 'Boston Cuban Saturdays selector.', 'Boston', null, '@djcubansaturdays', 'active')
on conflict (slug) do nothing;

with base as (
  select (now() AT TIME ZONE 'America/New_York')::date as ny_today
)
insert into public.events
  (title, description, event_type, city, event_date, event_time, location, address,
   price_type, price_amount, rsvp_link, image_url, status, submitter_name, submitter_email,
   contact_email, contact_instagram, contact_website)
select
  v.title, v.description, v.event_type, v.city,
  (b.ny_today + v.day_offset + v.time_of_day) AT TIME ZONE 'America/New_York',
  v.event_time_label, v.location, v.address,
  v.price_type, v.price_amount, v.rsvp_link,
  'https://picsum.photos/seed/' || v.image_seed || '/800/600',
  v.status, v.submitter_name, v.submitter_email,
  v.contact_email, v.contact_instagram, v.contact_website
from base b, (values
  -- Boston socials
  ('Saturday Bachata Social', 'Weekly Saturday bachata social.', 'social', 'boston', 21, time '20:00', '8:00 PM', 'Ritmo Studio', '200 Brookline Ave, Boston, MA', 'paid', 15.00::numeric, 'https://example.com/rsvp/31', 'salsa-event-31', 'approved', 'Seed Data', '[EMAIL]', '[EMAIL]', '@bachatanights', null),
  ('Sunday Salsa Fundamentals', 'Beginner salsa fundamentals series.', 'class', 'boston', 22, time '15:00', '3:00 PM', 'Ritmo Studio', '200 Brookline Ave, Boston, MA', 'paid', 25.00::numeric, 'https://example.com/rsvp/32', 'salsa-event-32', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Friday Latin Night', 'Friday night Latin social.', 'social', 'boston', 23, time '21:00', '9:00 PM', 'Latin Heat Space', '180 Boylston St, Boston, MA', 'paid', 20.00::numeric, 'https://example.com/rsvp/33', 'salsa-event-33', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Monday Bachata Class', 'Monday evening bachata class.', 'class', 'boston', 24, time '19:00', '7:00 PM', 'Bachata Garden Hall', '220 Tremont St, Boston, MA', 'paid', 18.00::numeric, null, 'salsa-event-34', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Tuesday Salsa Social', 'Tuesday night salsa social.', 'social', 'boston', 25, time '20:00', '8:00 PM', 'Sabor Hall', '160 Brookline Ave, Boston, MA', 'paid', 20.00::numeric, 'https://example.com/rsvp/35', 'salsa-event-35', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Wednesday Cuban Night', 'Wednesday Cuban social.', 'social', 'boston', 26, time '21:00', '9:00 PM', 'Cuban Saturday Hall', '280 Massachusetts Ave, Boston, MA', 'paid', 18.00::numeric, null, 'salsa-event-36', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Thursday Salsa Practice', 'Thursday salsa practice session.', 'workshop', 'boston', 27, time '19:00', '7:00 PM', 'Ritmo Studio', '200 Brookline Ave, Boston, MA', 'free', null::numeric, null, 'salsa-event-37', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Weekend Bachata Intensive', 'Weekend bachata intensive workshop.', 'workshop', 'boston', 28, time '14:00', '2:00 PM', 'Bachata Academy Boston', '200 Brookline Ave, Boston, MA', 'paid', 60.00::numeric, 'https://example.com/rsvp/38', 'salsa-event-38', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Friday Salsa Night', 'Friday night salsa social.', 'social', 'boston', 29, time '21:00', '9:00 PM', 'Sabor Hall', '160 Brookline Ave, Boston, MA', 'paid', 20.00::numeric, 'https://example.com/rsvp/39', 'salsa-event-39', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Saturday Social Mix', 'Saturday mix of salsa and bachata.', 'social', 'boston', 30, time '20:00', '8:00 PM', 'Latin Heat Space', '180 Boylston St, Boston, MA', 'paid', 20.00::numeric, null, 'salsa-event-40', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  -- NYC socials
  ('Saturday On1 Social', 'Saturday on1 salsa social.', 'social', 'new-york-city', 21, time '21:00', '9:00 PM', 'Salsa Loft NYC', '500 W 52nd St, New York, NY', 'paid', 20.00::numeric, 'https://example.com/rsvp/41', 'salsa-event-41', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Sunday Salsa Workshop', 'Sunday salsa workshop.', 'workshop', 'new-york-city', 22, time '14:00', '2:00 PM', 'Mambo Room', '250 W 55th St, New York, NY', 'paid', 35.00::numeric, 'https://example.com/rsvp/42', 'salsa-event-42', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Friday NYC Salsa', 'Friday NYC salsa night.', 'social', 'new-york-city', 23, time '21:00', '9:00 PM', 'On1 Studio', '400 W 42nd St, New York, NY', 'paid', 25.00::numeric, null, 'salsa-event-43', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Monday Bachata NYC', 'Monday NYC bachata night.', 'social', 'new-york-city', 24, time '20:00', '8:00 PM', 'Salsa Steps Studio', '600 W 181st St, New York, NY', 'paid', 20.00::numeric, 'https://example.com/rsvp/44', 'salsa-event-44', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Tuesday Salsa Class', 'Tuesday NYC salsa class.', 'class', 'new-york-city', 25, time '19:00', '7:00 PM', 'NYC Dance Hall', '350 W 50th St, New York, NY', 'paid', 25.00::numeric, null, 'salsa-event-45', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Wednesday Mambo Night', 'Wednesday NYC mambo night.', 'social', 'new-york-city', 26, time '21:00', '9:00 PM', 'Mambo Room', '250 W 55th St, New York, NY', 'paid', 20.00::numeric, null, 'salsa-event-46', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Thursday Salsa Social NYC', 'Thursday NYC salsa social.', 'social', 'new-york-city', 27, time '20:00', '8:00 PM', 'Salsa Loft NYC', '500 W 52nd St, New York, NY', 'paid', 20.00::numeric, 'https://example.com/rsvp/47', 'salsa-event-47', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Friday Night Latin', 'Friday night Latin social.', 'social', 'new-york-city', 28, time '21:00', '9:00 PM', 'On1 Studio', '400 W 42nd St, New York, NY', 'paid', 25.00::numeric, null, 'salsa-event-48', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Saturday Salsa Party', 'Saturday salsa party.', 'social', 'new-york-city', 29, time '21:00', '9:00 PM', 'Latin Pulse Studio', '550 W 53rd St, New York, NY', 'paid', 20.00::numeric, null, 'salsa-event-49', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Sunday Bachata Social', 'Sunday NYC bachata social.', 'social', 'new-york-city', 30, time '18:00', '6:00 PM', 'NYC Social Hall', '450 W 52nd St, New York, NY', 'paid', 18.00::numeric, 'https://example.com/rsvp/50', 'salsa-event-50', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  -- More Boston (31-50 offsets)
  ('Boston Salsa Cruise', 'Boston salsa cruise night.', 'social', 'boston', 31, time '20:00', '8:00 PM', 'Salsa Fusion Hall', '190 Boylston St, Boston, MA', 'paid', 22.00::numeric, 'https://example.com/rsvp/51', 'salsa-event-51', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Boston Bachata Cruise', 'Boston bachata cruise night.', 'social', 'boston', 32, time '21:00', '9:00 PM', 'Latin Heat Space', '180 Boylston St, Boston, MA', 'paid', 20.00::numeric, null, 'salsa-event-52', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Boston Salsa Social 2', 'Boston salsa social second edition.', 'social', 'boston', 33, time '20:00', '8:00 PM', 'Ritmo Studio', '200 Brookline Ave, Boston, MA', 'paid', 20.00::numeric, 'https://example.com/rsvp/53', 'salsa-event-53', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Boston Bachata Social 2', 'Boston bachata social second edition.', 'social', 'boston', 34, time '21:00', '9:00 PM', 'Bachata Garden Hall', '220 Tremont St, Boston, MA', 'paid', 18.00::numeric, null, 'salsa-event-54', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Boston Cuban Social', 'Boston Cuban social night.', 'social', 'boston', 35, time '20:00', '8:00 PM', 'Cuban Saturday Hall', '280 Massachusetts Ave, Boston, MA', 'paid', 18.00::numeric, 'https://example.com/rsvp/55', 'salsa-event-55', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Boston Social Mix', 'Boston social mix night.', 'social', 'boston', 36, time '21:00', '9:00 PM', 'Sabor Hall', '160 Brookline Ave, Boston, MA', 'paid', 20.00::numeric, null, 'salsa-event-56', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Boston Weekend Social', 'Boston weekend social.', 'social', 'boston', 37, time '20:00', '8:00 PM', 'Latin Heat Space', '180 Boylston St, Boston, MA', 'paid', 20.00::numeric, 'https://example.com/rsvp/57', 'salsa-event-57', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Boston Evening Social', 'Boston evening social.', 'social', 'boston', 38, time '21:00', '9:00 PM', 'Salsa Fusion Hall', '190 Boylston St, Boston, MA', 'paid', 22.00::numeric, null, 'salsa-event-58', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Boston Friday Social', 'Boston Friday social.', 'social', 'boston', 39, time '21:00', '9:00 PM', 'Ritmo Studio', '200 Brookline Ave, Boston, MA', 'paid', 20.00::numeric, 'https://example.com/rsvp/59', 'salsa-event-59', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('Boston Saturday Social', 'Boston Saturday social.', 'social', 'boston', 40, time '20:00', '8:00 PM', 'Latin Heat Space', '180 Boylston St, Boston, MA', 'paid', 20.00::numeric, null, 'salsa-event-60', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  -- More NYC (31-50 offsets)
  ('NYC Salsa Cruise', 'NYC salsa cruise night.', 'social', 'new-york-city', 31, time '21:00', '9:00 PM', 'Salsa Loft NYC', '500 W 52nd St, New York, NY', 'paid', 25.00::numeric, 'https://example.com/rsvp/61', 'salsa-event-61', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('NYC Bachata Cruise', 'NYC bachata cruise night.', 'social', 'new-york-city', 32, time '21:00', '9:00 PM', 'Mambo Room', '250 W 55th St, New York, NY', 'paid', 20.00::numeric, null, 'salsa-event-62', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('NYC Salsa Social 2', 'NYC salsa social second edition.', 'social', 'new-york-city', 33, time '21:00', '9:00 PM', 'On1 Studio', '400 W 42nd St, New York, NY', 'paid', 25.00::numeric, 'https://example.com/rsvp/63', 'salsa-event-63', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('NYC Bachata Social 2', 'NYC bachata social second edition.', 'social', 'new-york-city', 34, time '20:00', '8:00 PM', 'Salsa Steps Studio', '600 W 181st St, New York, NY', 'paid', 20.00::numeric, null, 'salsa-event-64', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('NYC Mambo Social', 'NYC mambo social night.', 'social', 'new-york-city', 35, time '21:00', '9:00 PM', 'Mambo Room', '250 W 55th St, New York, NY', 'paid', 20.00::numeric, 'https://example.com/rsvp/65', 'salsa-event-65', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('NYC Social Mix', 'NYC social mix night.', 'social', 'new-york-city', 36, time '21:00', '9:00 PM', 'NYC Dance Hall', '350 W 50th St, New York, NY', 'paid', 25.00::numeric, null, 'salsa-event-66', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('NYC Weekend Social', 'NYC weekend social.', 'social', 'new-york-city', 37, time '21:00', '9:00 PM', 'Latin Pulse Studio', '550 W 53rd St, New York, NY', 'paid', 20.00::numeric, 'https://example.com/rsvp/67', 'salsa-event-67', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('NYC Evening Social', 'NYC evening social.', 'social', 'new-york-city', 38, time '21:00', '9:00 PM', 'Salsa Loft NYC', '500 W 52nd St, New York, NY', 'paid', 25.00::numeric, null, 'salsa-event-68', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('NYC Friday Social', 'NYC Friday social.', 'social', 'new-york-city', 39, time '21:00', '9:00 PM', 'On1 Studio', '400 W 42nd St, New York, NY', 'paid', 25.00::numeric, 'https://example.com/rsvp/69', 'salsa-event-69', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  ('NYC Saturday Social', 'NYC Saturday social.', 'social', 'new-york-city', 40, time '21:00', '9:00 PM', 'Latin Pulse Studio', '550 W 53rd St, New York, NY', 'paid', 20.00::numeric, null, 'salsa-event-70', 'approved', 'Seed Data', '[EMAIL]', null, null, null),
  -- Pending rows
  ('Unapproved Boston Social 2', 'Should NOT appear on the public calendar.', 'social', 'boston', 45, time '22:00', '10:00 PM', 'Pending Venue Boston 2', '2 Test St, Boston, MA', 'free', null::numeric, null, 'salsa-event-71', 'pending', 'Seed Data', '[EMAIL]', null, null, null),
  ('Unapproved NYC Social 2', 'Should NOT appear on the public calendar.', 'social', 'new-york-city', 46, time '22:00', '10:00 PM', 'Pending Venue NYC 3', '2 Test Ave, New York, NY', 'free', null::numeric, null, 'salsa-event-72', 'pending', 'Seed Data', '[EMAIL]', null, null, null),
  ('Unapproved Boston Social 3', 'Should NOT appear on the public calendar.', 'social', 'boston', 47, time '22:00', '10:00 PM', 'Pending Venue Boston 3', '3 Test St, Boston, MA', 'free', null::numeric, null, 'salsa-event-73', 'pending', 'Seed Data', '[EMAIL]', null, null, null),
  ('Unapproved NYC Social 3', 'Should NOT appear on the public calendar.', 'social', 'new-york-city', 48, time '22:00', '10:00 PM', 'Pending Venue NYC 4', '3 Test Ave, New York, NY', 'free', null::numeric, null, 'salsa-event-74', 'pending', 'Seed Data', '[EMAIL]', null, null, null),
  ('Unapproved Boston Social 4', 'Should NOT appear on the public calendar.', 'social', 'boston', 49, time '22:00', '10:00 PM', 'Pending Venue Boston 4', '4 Test St, Boston, MA', 'free', null::numeric, null, 'salsa-event-75', 'pending', 'Seed Data', '[EMAIL]', null, null, null),
  ('Unapproved NYC Social 4', 'Should NOT appear on the public calendar.', 'social', 'new-york-city', 50, time '22:00', '10:00 PM', 'Pending Venue NYC 5', '4 Test Ave, New York, NY', 'free', null::numeric, null, 'salsa-event-76', 'pending', 'Seed Data', '[EMAIL]', null, null, null)
) as v(title, description, event_type, city, day_offset, time_of_day, event_time_label,
      location, address, price_type, price_amount, rsvp_link, image_seed, status,
      submitter_name, submitter_email, contact_email, contact_instagram, contact_website);

update public.events set source_type = 'admin'
  where image_url like 'https://picsum.photos/seed/salsa-event-%' and submitter_name = 'Seed Data'
    and source_type is distinct from 'admin';

update public.events
  set dance_styles = array_remove(array[
    case when (title || ' ' || coalesce(description, '')) ~* 'salsa|casino|rueda|on1|on2|mambo|timba' then 'salsa' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'bachata' then 'bachata' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'kizomba|urban kiz' then 'kizomba' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'merengue' then 'merengue' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'cha[ -]?cha' then 'cha-cha' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'zouk' then 'zouk' end,
    case when (title || ' ' || coalesce(description, '')) ~* 'afro[ -]?cuban|rumba' then 'afro-cuban' end
  ], null)
where image_url like 'https://picsum.photos/seed/salsa-event-%';

-- Link new events to organizers by city.
update public.events
  set organizer_id = (select id from public.organizers where slug = 'bachata-boston')
  where city = 'boston' and image_url like 'https://picsum.photos/seed/salsa-event-%' and organizer_id is null
    and title not like 'Unapproved%';
update public.events
  set organizer_id = (select id from public.organizers where slug = 'nyc-salsa-collective')
  where city = 'new-york-city' and image_url like 'https://picsum.photos/seed/salsa-event-%' and organizer_id is null
    and title not like 'Unapproved%';
update public.events
  set organizer_id = (select id from public.organizers where slug = 'studio-azul')
  where city = 'boston' and image_url like 'https://picsum.photos/seed/salsa-event-%' and organizer_id is null
    and title not like 'Unapproved%';
update public.events
  set organizer_id = (select id from public.organizers where slug = 'mambo-city')
  where city = 'new-york-city' and image_url like 'https://picsum.photos/seed/salsa-event-%' and organizer_id is null
    and title not like 'Unapproved%';

-- Link new events to instructors by city.
insert into public.event_instructors (event_id, instructor_id, position)
  select e.id, i.id, 0
  from public.events e
  join public.instructors i on i.city = e.city
  where e.image_url like 'https://picsum.photos/seed/salsa-event-%' and e.city = 'boston'
    and i.slug in ('ana-lucia','carmen-diaz','elena-rodriguez','maria-gonzalez','lucia-fernandez','valeria-kim')
    and e.title not like 'Unapproved%'
  on conflict (event_id, instructor_id) do nothing;

insert into public.event_instructors (event_id, instructor_id, position)
  select e.id, i.id, 0
  from public.events e
  join public.instructors i on i.city = e.city
  where e.image_url like 'https://picsum.photos/seed/salsa-event-%' and e.city = 'new-york-city'
    and i.slug in ('marcus-rivera','diego-martinez','james-wilson','carlos-mendez','michael-torres','andre-silva','omar-hassan','raul-jimenez')
    and e.title not like 'Unapproved%'
  on conflict (event_id, instructor_id) do nothing;

-- Link new events to schools by city.
insert into public.event_schools (event_id, school_id)
  select e.id, s.id
  from public.events e
  join public.schools s on s.city = e.city
  where e.image_url like 'https://picsum.photos/seed/salsa-event-%' and e.city = 'boston'
    and s.slug in ('salsa-y-control','masacote','ritmo-vivo-dance-school','bachata-academy-boston','cuban-motion-school','latin-heat-school','bachata-garden-school','sabor-school-boston','cuban-saturdays-school','salsa-fusion-school')
    and e.title not like 'Unapproved%'
  on conflict (event_id, school_id) do nothing;

insert into public.event_schools (event_id, school_id)
  select e.id, s.id
  from public.events e
  join public.schools s on s.city = e.city
  where e.image_url like 'https://picsum.photos/seed/salsa-event-%' and e.city = 'new-york-city'
    and s.slug in ('salsa-fever-nyc','mambo-academy-nyc','on1-nyc-school','salsa-steps-school','nyc-dance-school','latin-pulse-school-nyc','nyc-social-school')
    and e.title not like 'Unapproved%'
  on conflict (event_id, school_id) do nothing;

-- Link new events to DJs by city.
insert into public.event_djs (event_id, dj_id, position)
  select e.id, d.id, 0
  from public.events e
  join public.djs d on d.city = e.city
  where e.image_url like 'https://picsum.photos/seed/salsa-event-%' and e.city = 'boston'
    and d.slug in ('dj-sol','dj-ritmo','dj-caribe','dj-ritmo-latino','dj-bachata','dj-cubano','dj-latin-heat','dj-bachata-garden','dj-sabor-boston','dj-cuban-saturdays')
    and e.title not like 'Unapproved%'
  on conflict (event_id, dj_id) do nothing;

insert into public.event_djs (event_id, dj_id, position)
  select e.id, d.id, 0
  from public.events e
  join public.djs d on d.city = e.city
  where e.image_url like 'https://picsum.photos/seed/salsa-event-%' and e.city = 'new-york-city'
    and d.slug in ('dj-luna','dj-sabor','dj-fuego-nyc','dj-salsa-nyc','dj-mambo-nyc','dj-on1-nyc','dj-salsa-steps-nyc','dj-nyc-dance','dj-latin-pulse-nyc')
    and e.title not like 'Unapproved%'
  on conflict (event_id, dj_id) do nothing;
