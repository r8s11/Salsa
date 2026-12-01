-- Production-only history row 20261005000240 (event_series_draft_occurrences), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: none; this change exists only in production.
-- Statements as recorded by production (1). Archive only: do not run.

-- SalsaSegura: manually created event series and draft occurrences.
-- Admin-only v1. Existing events are not backfilled or republished.
-- All RPCs are SECURITY INVOKER and require an active authenticated admin.
-- Weekly cadence = recurrence_interval_days 7; biweekly = 14.
-- Monthly/complex schedules use explicit dates.
set lock_timeout = '5s';

create table public.event_series (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 200),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  organizer_id uuid references public.organizers(id) on delete set null,
  venue_id uuid references public.venues(id) on delete set null,
  logo_url text check (logo_url is null or logo_url ~ '^https://'),
  event_type text check (event_type in ('social','workshop','class','live_music','congress','club/bar')),
  city text references public.metros(slug) on update cascade,
  location text,
  address text,
  host text,
  dance_styles text[] not null default '{}',
  price_type text check (price_type in ('free','paid')),
  price_amount numeric check (price_amount is null or price_amount >= 0),
  rsvp_link text,
  contact_email text,
  contact_instagram text,
  contact_website text,
  timezone text not null default 'America/New_York',
  default_event_time text,
  default_start_time time,
  default_end_time time,
  end_day_offset smallint not null default 0 check (end_day_offset between 0 and 7),
  recurrence_interval_days integer check (recurrence_interval_days between 1 and 366),
  first_occurrence_date date,
  status text not null default 'active' check (status in ('active','archived')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_series_end_time_check check (
    default_end_time is null or
    (default_start_time is not null and
     (end_day_offset > 0 or default_end_time > default_start_time))
  )
);
create index event_series_organizer_idx on public.event_series(organizer_id);
create index event_series_venue_idx on public.event_series(venue_id);
create index event_series_city_idx on public.event_series(city);
create index event_series_created_by_idx on public.event_series(created_by);

alter table public.event_series enable row level security;
revoke all on public.event_series from public, anon, authenticated;
grant select, insert, update, delete on public.event_series to authenticated, service_role;
create policy "Active admins manage event series" on public.event_series
for all to authenticated
using ((select auth.uid()) is not null and (select public.is_admin()) and
       (select public.account_is_active(auth.uid())))
with check ((select auth.uid()) is not null and (select public.is_admin()) and
       (select public.account_is_active(auth.uid())));

create table public.event_series_taxonomy_terms (
  series_id uuid not null references public.event_series(id) on delete cascade,
  taxonomy_term_id uuid not null references public.taxonomy_terms(id) on delete cascade,
  primary key (series_id, taxonomy_term_id)
);
create index event_series_taxonomy_term_idx on public.event_series_taxonomy_terms(taxonomy_term_id);
alter table public.event_series_taxonomy_terms enable row level security;
revoke all on public.event_series_taxonomy_terms from public, anon, authenticated;
grant select, insert, update, delete on public.event_series_taxonomy_terms to authenticated, service_role;
create policy "Active admins manage series taxonomy" on public.event_series_taxonomy_terms
for all to authenticated
using ((select auth.uid()) is not null and (select public.is_admin()) and
       (select public.account_is_active(auth.uid())))
with check ((select auth.uid()) is not null and (select public.is_admin()) and
       (select public.account_is_active(auth.uid())));

alter table public.events
  add column series_id uuid references public.event_series(id) on delete restrict,
  add column series_occurrence_date date,
  add column series_logo_url text;
alter table public.events add constraint events_series_date_pair_check
check ((series_id is null) = (series_occurrence_date is null));
create unique index events_series_date_unique
on public.events(series_id, series_occurrence_date) where series_id is not null;

create function public.validate_event_series()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Unknown IANA timezone' using errcode = '22023';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.validate_event_series() from public, anon, authenticated;
create trigger event_series_validate before insert or update on public.event_series
for each row execute function public.validate_event_series();

-- Protect the new series fields without changing existing event policies.
-- Local date is derived from this occurrence's timezone, not future series edits.
create function public.validate_event_series_occurrence()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare
  v_changed boolean;
begin
  if tg_op = 'INSERT' then
    v_changed := new.series_id is not null or new.series_logo_url is not null;
  else
    v_changed := new.series_id is distinct from old.series_id
      or new.series_logo_url is distinct from old.series_logo_url;
  end if;
  if v_changed and not (
    auth.uid() is not null and public.is_admin() and public.account_is_active(auth.uid())
  ) then
    raise exception 'Active admin required to change series linkage or artwork defaults'
      using errcode = '42501';
  end if;
  if new.series_id is null then
    new.series_occurrence_date := null;
    new.series_logo_url := null;
  else
    if new.timezone is null or not exists (
      select 1 from pg_catalog.pg_timezone_names where name = new.timezone
    ) then
      raise exception 'Series occurrence requires a valid timezone' using errcode = '22023';
    end if;
    new.series_occurrence_date := (new.event_date at time zone new.timezone)::date;
  end if;
  return new;
end;
$$;
revoke all on function public.validate_event_series_occurrence() from public, anon, authenticated;
create trigger events_validate_series before insert or update on public.events
for each row execute function public.validate_event_series_occurrence();

create function public.suggest_next_event_series_date(p_series_id uuid)
returns date language plpgsql stable security invoker set search_path = ''
as $$
declare
  s public.event_series%rowtype;
  v_date date;
  v_today date;
begin
  if auth.uid() is null or not public.is_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Active admin required' using errcode = '42501';
  end if;
  select * into s from public.event_series where id = p_series_id and status = 'active';
  if not found then raise exception 'Active series not found' using errcode = '22023'; end if;
  if s.recurrence_interval_days is null then return null; end if;
  select max(series_occurrence_date) into v_date from public.events where series_id = s.id;
  if v_date is null then v_date := s.first_occurrence_date;
  else v_date := v_date + s.recurrence_interval_days; end if;
  if v_date is null then return null; end if;
  v_today := (now() at time zone s.timezone)::date;
  if v_date < v_today then
    v_date := v_date + (((v_today - v_date + s.recurrence_interval_days - 1)
                       / s.recurrence_interval_days) * s.recurrence_interval_days);
  end if;
  return v_date;
end;
$$;

create function public.create_event_series_occurrence(p_series_id uuid, p_date date)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare
  s public.event_series%rowtype;
  v_id uuid;
  v_status text;
  v_start timestamptz;
  v_end timestamptz;
begin
  if auth.uid() is null or not public.is_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Active admin required' using errcode = '42501';
  end if;
  if p_date is null then raise exception 'Review and provide an occurrence date' using errcode = '22023'; end if;
  -- Serializes clicks for a series, including batch creation and changes to defaults.
  select * into s from public.event_series where id = p_series_id and status = 'active' for update;
  if not found then raise exception 'Active series not found' using errcode = '22023'; end if;
  select id, status into v_id, v_status from public.events
    where series_id = s.id and series_occurrence_date = p_date;
  if found then
    if v_status = 'draft' then return v_id; end if;
    raise exception 'An occurrence already exists for this series and date' using errcode = '23505';
  end if;
  if s.default_start_time is not null then
    v_start := (p_date + s.default_start_time) at time zone s.timezone;
    -- Reject spring-forward nonexistent local times rather than silently shifting.
    if (v_start at time zone s.timezone) <> (p_date + s.default_start_time) then
      raise exception 'Start time does not exist on this date due to daylight saving time'
        using errcode = '22023';
    end if;
  end if;
  if s.default_end_time is not null then
    v_end := ((p_date + s.end_day_offset::integer) + s.default_end_time) at time zone s.timezone;
    if (v_end at time zone s.timezone) <> ((p_date + s.end_day_offset::integer) + s.default_end_time) then
      raise exception 'End time does not exist on this date due to daylight saving time'
        using errcode = '22023';
    end if;
  end if;
  insert into public.events (
    title, description, event_type, city, location, address, host, dance_styles,
    price_type, price_amount, rsvp_link, contact_email, contact_instagram, contact_website,
    organizer_id, venue_id, event_date, event_time, start_at, end_at, timezone,
    image_url, series_logo_url, series_id, series_occurrence_date, status, source_type, submitter_id
  ) values (
    s.name, s.description, s.event_type, s.city, s.location, s.address, s.host, s.dance_styles,
    s.price_type, s.price_amount, s.rsvp_link, s.contact_email, s.contact_instagram, s.contact_website,
    s.organizer_id, s.venue_id, coalesce(v_start, p_date::timestamp at time zone s.timezone),
    s.default_event_time, v_start, v_end, s.timezone,
    s.logo_url, s.logo_url, s.id, p_date, 'draft', 'admin', auth.uid()
  ) returning id into v_id;
  insert into public.event_taxonomy_terms(event_id, taxonomy_term_id)
  select v_id, st.taxonomy_term_id from public.event_series_taxonomy_terms st
  join public.taxonomy_terms t on t.id = st.taxonomy_term_id and t.status = 'active'
  where st.series_id = s.id;
  return v_id;
end;
$$;

create function public.create_event_series_occurrences(p_series_id uuid, p_dates date[])
returns table (event_id uuid, occurrence_date date)
language plpgsql security invoker set search_path = ''
as $$
declare v_date date;
begin
  if auth.uid() is null or not public.is_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Active admin required' using errcode = '42501';
  end if;
  if p_dates is null or cardinality(p_dates) not between 1 and 12
     or array_position(p_dates, null) is not null then
    raise exception 'Provide 1 to 12 non-null dates' using errcode = '22023';
  end if;
  for v_date in select distinct d from unnest(p_dates) d order by d loop
    event_id := public.create_event_series_occurrence(p_series_id, v_date);
    occurrence_date := v_date;
    return next;
  end loop;
end;
$$;

create function public.create_event_series_from_event(
  p_event_id uuid, p_slug text, p_logo_url text default null,
  p_recurrence_interval_days integer default null, p_first_occurrence_date date default null
)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare
  e public.events%rowtype;
  v_series_id uuid;
  v_tz text;
  v_start time;
  v_end time;
  v_offset integer := 0;
begin
  if auth.uid() is null or not public.is_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Active admin required' using errcode = '42501';
  end if;
  select * into e from public.events where id = p_event_id;
  if not found then raise exception 'Source event not found' using errcode = '22023'; end if;
  v_tz := coalesce(nullif(e.timezone, ''), 'America/New_York');
  v_start := (e.start_at at time zone v_tz)::time;
  v_end := (e.end_at at time zone v_tz)::time;
  if e.start_at is not null and e.end_at is not null then
    v_offset := (e.end_at at time zone v_tz)::date - (e.start_at at time zone v_tz)::date;
  else
    v_end := null;
  end if;
  insert into public.event_series (
    name, slug, description, organizer_id, venue_id, logo_url, event_type, city,
    location, address, host, dance_styles, price_type, price_amount, rsvp_link,
    contact_email, contact_instagram, contact_website, timezone, default_event_time,
    default_start_time, default_end_time, end_day_offset,
    recurrence_interval_days, first_occurrence_date
  ) values (
    e.title, p_slug, e.description, e.organizer_id, e.venue_id, p_logo_url, e.event_type, e.city,
    e.location, e.address, e.host, e.dance_styles, e.price_type, e.price_amount, e.rsvp_link,
    e.contact_email, e.contact_instagram, e.contact_website, v_tz, e.event_time,
    v_start, v_end, v_offset, p_recurrence_interval_days, p_first_occurrence_date
  ) returning id into v_series_id;
  insert into public.event_series_taxonomy_terms(series_id, taxonomy_term_id)
    select v_series_id, taxonomy_term_id from public.event_taxonomy_terms where event_id = e.id;
  -- The source event is deliberately left intact; its dated flyer is never used as the logo.
  return v_series_id;
end;
$$;

revoke all on function public.suggest_next_event_series_date(uuid),
  public.create_event_series_occurrence(uuid,date),
  public.create_event_series_occurrences(uuid,date[]),
  public.create_event_series_from_event(uuid,text,text,integer,date)
from public, anon, authenticated;
grant execute on function public.suggest_next_event_series_date(uuid),
  public.create_event_series_occurrence(uuid,date),
  public.create_event_series_occurrences(uuid,date[]),
  public.create_event_series_from_event(uuid,text,text,integer,date)
to authenticated;

comment on table public.event_series is 'Admin-managed reusable defaults. Editing defaults never rewrites occurrences. No automatic scheduling or publishing.';
comment on column public.event_series.logo_url is 'Series logo / reusable artwork, not a dated flyer. Copied to occurrence image_url and series_logo_url.';
comment on column public.events.series_logo_url is 'Snapshot of series artwork for fallback; image_url is the current flyer or initial logo placeholder.';
comment on column public.events.series_occurrence_date is 'Local calendar date derived from event_date using the occurrence timezone. One occurrence per series/date.';
comment on function public.create_event_series_from_event(uuid,text,text,integer,date) is 'Copies reusable data and taxonomy; does not link, mutate, or copy dated artwork from the source event.';
comment on function public.create_event_series_occurrence(uuid,date) is 'Creates a draft after explicit date review. Repeated requests return the existing draft; published dates raise 23505.';
-- Preserve the existing public view's approved-only filter and permissions.
create or replace view public.public_events as
SELECT id,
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
    coalesce(image_url, series_logo_url) as image_url,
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
    poster_image_url,
    series_id,
    series_occurrence_date,
    series_logo_url
   FROM public.events
  WHERE status = 'approved'::text;
notify pgrst, 'reload schema';
