begin;

alter table public.notifications add column occurrence_number integer;
create unique index notifications_followed_night_idx
  on public.notifications (user_id, dj_id, subject_id, occurrence_number)
  where type = 'followed_dj_upcoming';

-- Use the same bounded weekly window as the DJ profile. Resolve weekly nights
-- in venue wall time when available; otherwise retain the event's UTC cadence.
create function public.followed_dj_nights(p_from timestamptz, p_to timestamptz, p_user uuid)
returns table (user_id uuid, dj_id uuid, event_id uuid, occurrence_number integer, starts_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select f.user_id, f.dj_id, e.id, week.n, night.starts_at
  from public.dj_follows f
  join public.djs d on d.id = f.dj_id and d.status = 'active'
  join public.event_djs ed on ed.dj_id = d.id
  join public.events e on e.id = ed.event_id and e.status = 'approved'
  left join public.venues v on v.id = e.venue_id
  cross join lateral generate_series(0, case when e.recurrence = 'weekly' then 12 else 0 end) week(n)
  cross join lateral (select coalesce((select name from pg_timezone_names where name = v.timezone), 'UTC') as zone) tz
  cross join lateral (select case when week.n = 0 then e.event_date else
    ((e.event_date at time zone tz.zone) + week.n * interval '1 week') at time zone tz.zone end as starts_at) night
  where (p_user is null or f.user_id = p_user)
    and e.event_date < p_to
    and (e.event_date >= p_from or (e.recurrence = 'weekly' and e.event_date >= p_from - interval '85 days'))
    and night.starts_at >= p_from and night.starts_at < p_to
    and public.account_is_active(f.user_id)
    and not exists (select 1 from public.member_dj_blocks b where b.user_id = f.user_id and b.dj_id = f.dj_id)
    and not public.dj_is_blocked(f.dj_id, f.user_id)
$$;

create function public.run_followed_dj_notifications() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare inserted integer;
begin
  insert into public.notifications (user_id, type, dj_id, subject_id, occurrence_number)
  select user_id, 'followed_dj_upcoming', dj_id, event_id, occurrence_number
    from public.followed_dj_nights(now(), now() + interval '168 hours', null)
  on conflict (user_id, dj_id, subject_id, occurrence_number) where type = 'followed_dj_upcoming' do nothing;
  get diagnostics inserted = row_count;
  perform public.notifications_cleanup();
  return inserted;
end $$;

-- Keep the existing city selection and cap. A followed night ranks ahead of
-- ordinary city picks, including when the DJ is playing outside the city.
create function public.member_digest_events_for_member(p_city text, p_from timestamptz, p_to timestamptz, p_profile_id uuid)
returns jsonb language sql security definer set search_path = public, pg_temp as $$
  with followed as (
    select distinct jsonb_build_object('title', e.title, 'startsAt', n.starts_at,
      'venueTimeZone', v.timezone, 'city', e.city, 'venueName', coalesce(v.name, e.location),
      'path', '/events/' || coalesce(nullif(e.slug, ''), e.id::text), 'followedDj', true) as item
    from public.followed_dj_nights(p_from, p_to, p_profile_id) n
    join public.public_events e on e.id = n.event_id
    left join public.venues v on v.id = e.venue_id
    where p_profile_id is not null
  ), picks as (
    select item, 0 as priority from followed
    union all
    select item, 1 from jsonb_array_elements(public.member_digest_events(p_city, p_from, p_to)) city(item)
    where not exists (select 1 from followed f
      where f.item->>'path' = city.item->>'path'
        and (f.item->>'startsAt')::timestamptz = (city.item->>'startsAt')::timestamptz)
  )
  select coalesce(jsonb_agg(item order by priority, (item->>'startsAt')::timestamptz, item->>'path'), '[]'::jsonb)
  from (select * from picks order by priority, (item->>'startsAt')::timestamptz, item->>'path' limit 12) bounded
$$;

revoke all on function public.followed_dj_nights(timestamptz, timestamptz, uuid),
  public.run_followed_dj_notifications(), public.member_digest_events_for_member(text, timestamptz, timestamptz, uuid)
from public, anon, authenticated;
grant execute on function public.run_followed_dj_notifications(),
  public.member_digest_events_for_member(text, timestamptz, timestamptz, uuid) to service_role;

notify pgrst, 'reload schema';
commit;
