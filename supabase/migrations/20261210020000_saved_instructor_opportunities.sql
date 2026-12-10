-- Phase 10, session 121: upcoming opportunities from the member's saved
-- instructors. One dated item per future, non-cancelled occurrence of an
-- approved event the member has a consented, non-withdrawn credit on.
-- Read-only, account-scoped: auth.uid() only, anon denied, no writes.
begin;

create or replace function public.saved_instructor_opportunities(
  p_limit integer default 24,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Sign in to view saved opportunities.' using errcode = '42501';
  end if;
  if coalesce(p_limit, 24) < 1 or coalesce(p_limit, 24) > 50 or coalesce(p_offset, 0) < 0 then
    raise exception 'Invalid page' using errcode = '22023';
  end if;
  return coalesce((
    with saved as (
      select s.instructor_id, i.name as instructor_name, i.slug as instructor_slug
      from public.instructor_saves s
      join public.public_instructors i on i.id = s.instructor_id
      where s.user_id = v_uid
    ),
    events as (
      select e.id as event_id, e.title, e.slug, e.event_date,
             e.educational_format, e.recurrence, e.recurrence_end_date,
             e.price_type, e.price_amount,
             s.instructor_id, s.instructor_name, s.instructor_slug,
             coalesce((select v.timezone from public.venues v where v.id = e.venue_id),
                      'America/New_York') as time_zone,
             (select jsonb_build_object('id', sc.id, 'name', sc.name, 'slug', sc.slug)
              from public.event_schools es
              join public.schools sc on sc.id = es.school_id
              where es.event_id = e.id
              order by sc.name
              limit 1) as school,
             (select jsonb_build_object('id', vn.id, 'name', vn.name, 'slug', vn.slug)
              from public.venues vn
              where vn.id = e.venue_id
              limit 1) as venue
      from saved s
      join public.events e on exists (
        select 1 from public.event_credits c
        where c.event_id = e.id
          and c.accepted_at is not null
          and c.listing_kind = 'instructor'
          and c.listing_id = s.instructor_id
          and not exists (
            select 1 from public.event_credit_removals r
            where r.event_id = c.event_id
              and r.listing_kind = c.listing_kind
              and r.listing_id = c.listing_id
          )
      )
      where e.status = 'approved'
    ),
    occurrences as (
      select ev.*, occ.local_date::date as occurrence_date
      from events ev
      cross join lateral generate_series(
        (timezone(ev.time_zone, ev.event_date))::date,
        case
          when ev.recurrence = 'weekly' then least(
            coalesce(ev.recurrence_end_date, (timezone(ev.time_zone, ev.event_date))::date + 83),
            (timezone(ev.time_zone, ev.event_date))::date + 83
          )
          else (timezone(ev.time_zone, ev.event_date))::date
        end,
        case when ev.recurrence = 'weekly' then interval '7 days' else interval '1 day' end
      ) as occ(local_date)
      where occ.local_date >= (timezone(ev.time_zone, now()))::date
        and not exists (
          select 1 from public.event_occurrence_cancellations x
          where x.event_id = ev.event_id
            and x.occurrence_date = occ.local_date
        )
    )
    select jsonb_agg(jsonb_build_object(
      'event_id', event_id,
      'title', title,
      'slug', slug,
      'occurrence_date', occurrence_date::text,
      'instructor_id', instructor_id,
      'instructor_name', instructor_name,
      'instructor_slug', instructor_slug,
      'school', school,
      'venue', venue,
      'price_state', case
        when price_type = 'free' then 'free'
        when price_type = 'paid' and price_amount is not null then 'amount'
        else 'unknown'
      end,
      'price_amount', price_amount,
      'currency', 'USD'
    ) order by occurrence_date, title)
    from (
      select * from occurrences
      order by occurrence_date, title
      limit least(coalesce(p_limit, 24), 50)
      offset coalesce(p_offset, 0)
    ) page
  ), '[]'::jsonb);
end $$;

revoke all on function public.saved_instructor_opportunities(integer, integer)
from public, anon, authenticated;
grant execute on function public.saved_instructor_opportunities(integer, integer)
to authenticated;

notify pgrst, 'reload schema';

commit;
