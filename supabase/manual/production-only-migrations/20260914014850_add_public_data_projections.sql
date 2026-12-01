-- Production-only history row 20260914014850 (add_public_data_projections), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: none; this change exists only in production.
-- Statements as recorded by production (1). Archive only: do not run.

create or replace view public.public_events
with (security_invoker = true)
as
select
  id,
  title,
  description,
  event_type,
  event_date,
  event_time,
  location,
  address,
  price_type,
  price_amount,
  rsvp_link,
  image_url,
  status,
  created_at,
  city,
  host,
  recurrence,
  gallery,
  contact_instagram,
  contact_website,
  source_type,
  dance_styles,
  updated_at,
  cancellation_reason,
  venue_id,
  organizer_id,
  start_at,
  end_at,
  timezone,
  doors_open_at,
  lesson_start_at,
  social_start_at,
  poster_image_url
from public.events
where status = 'approved';

comment on view public.public_events is
  'Public-safe event projection. Excludes submitter identity/contact fields and other non-public event data.';

grant select on public.public_events to anon, authenticated;

create or replace view public.public_profiles
with (security_invoker = true)
as
select
  id,
  username,
  username_normalized,
  display_name,
  avatar_url,
  bio,
  city,
  dance_styles,
  instagram,
  website,
  cover_url,
  public_profile,
  stats_public,
  created_at,
  updated_at
from public.profiles
where public_profile = true;

comment on view public.public_profiles is
  'Public-safe profile projection. Excludes role, account status/reason, and notification preferences.';

grant select on public.public_profiles to anon, authenticated;
