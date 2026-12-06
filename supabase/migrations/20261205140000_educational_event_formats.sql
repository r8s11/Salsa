-- Session 115 — educational formats, dated occurrences and price states on the
-- existing canonical event. Additive and nullable: an event with no format keeps
-- its current type label and is never reclassified or backfilled.
--
-- A private lesson is an instructor offer (102), not an event format, and never
-- appears here. A school-owned schedule or price stays at its source.

begin;

alter table public.events
  add column if not exists educational_format text,
  add column if not exists recurrence_end_date date;

alter table public.events
  drop constraint if exists events_educational_format_check;
alter table public.events
  add constraint events_educational_format_check check (
    educational_format is null or educational_format in (
      'recurring_class', 'single_class', 'workshop', 'progressive_course',
      'boot_camp', 'guest_appearance', 'festival_instruction', 'free_introduction'
    )
  );

alter table public.events
  drop constraint if exists events_recurrence_end_check;
alter table public.events
  add constraint events_recurrence_end_check check (
    recurrence_end_date is null or recurrence = 'weekly'
  );

-- Per-occurrence cancellation, keyed by the parent event. Never a copy of it.
create table if not exists public.event_occurrence_cancellations (
  event_id uuid not null references public.events (id) on delete cascade,
  occurrence_date date not null,
  cancelled_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (event_id, occurrence_date)
);

alter table public.event_occurrence_cancellations enable row level security;
revoke all on public.event_occurrence_cancellations from public, anon, authenticated;

-- One anon read for the instructor profile (116), the school profile and any
-- later opportunities list. Consented credits only: accepted, not removed, not
-- a pending invite, not an unconfirmed request.
create or replace function public.public_educational_events(
  p_instructor_id uuid default null,
  p_school_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_zone text := 'America/New_York';
begin
  if p_instructor_id is not null and p_school_id is not null then
    raise exception 'Choose one listing.' using errcode = '22023';
  end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id,
      'title', e.title,
      'slug', e.slug,
      'event_date', e.event_date,
      'time_zone', coalesce((select v.timezone from public.venues v where v.id = e.venue_id), v_zone),
      'educational_format', e.educational_format,
      'recurrence', e.recurrence,
      'recurrence_end_date', e.recurrence_end_date,
      'status', e.status,
      'cancelled', e.status = 'cancelled',
      'price_state', case
        when e.price_type = 'free' then 'free'
        when e.price_type = 'paid' and e.price_amount is not null then 'amount'
        else 'unknown'
      end,
      'price_amount', e.price_amount,
      'currency', 'USD',
      'school', (
        select jsonb_build_object('id', s.id, 'name', s.name, 'slug', s.slug)
        from public.event_schools es
        join public.schools s on s.id = es.school_id
        where es.event_id = e.id
        order by s.name
        limit 1
      ),
      'venue', (
        select jsonb_build_object('id', vn.id, 'name', vn.name, 'slug', vn.slug)
        from public.venues vn
        where vn.id = e.venue_id
        limit 1
      ),
      'credits', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'role', c.role,
          'listing_kind', c.listing_kind,
          'listing_id', c.listing_id,
          'display_name', c.display_name
        ) order by c.position, c.display_name), '[]'::jsonb)
        from public.event_credits c
        where c.event_id = e.id
          and c.accepted_at is not null
          and not exists (
            select 1 from public.event_credit_removals r
            where r.event_id = c.event_id
              and r.listing_kind = c.listing_kind
              and r.listing_id = c.listing_id
          )
          and (p_instructor_id is null or (c.listing_kind = 'instructor' and c.listing_id = p_instructor_id))
          and p_school_id is null
      ),
      'occurrences', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'date', occ.local_date::date,
          'cancelled', exists (
            select 1 from public.event_occurrence_cancellations x
            where x.event_id = e.id and x.occurrence_date = occ.local_date
          )
        ) order by occ.local_date), '[]'::jsonb)
        from generate_series(
          (timezone(coalesce((select v.timezone from public.venues v where v.id = e.venue_id), v_zone), e.event_date))::date,
          case
            when e.recurrence = 'weekly' then
              least(
                coalesce(e.recurrence_end_date, (timezone(coalesce((select v.timezone from public.venues v where v.id = e.venue_id), v_zone), e.event_date))::date + 83),
                (timezone(coalesce((select v.timezone from public.venues v where v.id = e.venue_id), v_zone), e.event_date))::date + 83
              )
            else (timezone(coalesce((select v.timezone from public.venues v where v.id = e.venue_id), v_zone), e.event_date))::date
          end,
          case when e.recurrence = 'weekly' then interval '7 days' else interval '1 day' end
        ) as occ(local_date)
      )
    ) order by e.event_date), '[]'::jsonb)
    from public.events e
    where e.status = 'approved'
      and (
        p_instructor_id is null and p_school_id is null
        or (p_school_id is not null and exists (
          select 1 from public.event_schools es where es.event_id = e.id and es.school_id = p_school_id
        ))
        or (p_instructor_id is not null and exists (
          select 1 from public.event_credits c
          where c.event_id = e.id
            and c.accepted_at is not null
            and c.listing_kind = 'instructor'
            and c.listing_id = p_instructor_id
            and not exists (
              select 1 from public.event_credit_removals r
              where r.event_id = c.event_id
                and r.listing_kind = c.listing_kind
                and r.listing_id = c.listing_id
            )
        ))
      )
      );
end;
$$;

revoke all on function public.public_educational_events(uuid, uuid) from public, anon, authenticated;
grant execute on function public.public_educational_events(uuid, uuid) to anon, authenticated;

notify pgrst, 'reload schema';

commit;