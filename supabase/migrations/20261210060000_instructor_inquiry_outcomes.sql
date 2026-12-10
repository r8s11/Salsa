-- Session 132: aggregate inquiry outcomes, response cohorts, requested mix and saves.
-- Internal SECURITY DEFINER functions only: no client grant, no second counter, no
-- new tracking. Reads the 104 inquiry/message/event tables and the 120 saves table.
-- Every function takes a nullable instructor scope (null = platform-wide, used only
-- by 133's admin wrapper) and a UTC day range, and returns numbers and enumerated
-- keys only. Returns null `since` when there is no reliable start; never turns a
-- missing start into 0. No popularity ranking, no source/click/visitor columns, no
-- join to the 131 counters. Rows are returned only for buckets that have data;
-- empty buckets are not filled with zeros.
begin;

-- First reliable counting date per instructor: earliest inquiry created_at.
-- Null when the listing has no inquiries (Not tracked yet for 133).
create or replace function public.instructor_tracking_since(p_instructor_id uuid)
returns date
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_since date;
begin
  select min(created_at)::date into v_since
    from public.instructor_inquiries q
   where p_instructor_id is null or q.instructor_id = p_instructor_id;
  return v_since;
end $$;

-- Outcomes by day within [p_from, p_to] (UTC day buckets).
-- inquiries: inquiries created that day.
-- first_provider_replies: inquiries whose first provider message landed that day.
-- two_way_conversations: inquiries with a requester message after the first
--   provider reply, dated by that requester message.
-- accepted / completed: status events dated by event created_at.
create or replace function public.instructor_outcomes_by_day(
  p_instructor_id uuid,
  p_from date,
  p_to date
)
returns table (
  bucket_day date,
  inquiries int,
  first_provider_replies int,
  two_way_conversations int,
  accepted int,
  completed int
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_from date := coalesce(p_from, date '2000-01-01');
declare v_to date := coalesce(p_to, date '9999-12-31');
begin
  return query
  with first_provider as (
    select inquiry_id, min(created_at) as first_reply_at
      from public.instructor_inquiry_messages
     where author_side = 'provider'
     group by inquiry_id
  ),
  two_way as (
    select m.inquiry_id, min(m.created_at) as first_requester_after
      from public.instructor_inquiry_messages m
      join first_provider fp on fp.inquiry_id = m.inquiry_id
     where m.author_side = 'requester'
       and m.created_at > fp.first_reply_at
     group by m.inquiry_id
  ),
  events as (
    select q.created_at::date as bd, 'inquiries' as k
      from public.instructor_inquiries q
     where (p_instructor_id is null or q.instructor_id = p_instructor_id)
       and q.created_at::date between v_from and v_to
    union all
    select fp.first_reply_at::date, 'replies'
      from first_provider fp
      join public.instructor_inquiries q on q.id = fp.inquiry_id
     where (p_instructor_id is null or q.instructor_id = p_instructor_id)
       and fp.first_reply_at::date between v_from and v_to
    union all
    select tw.first_requester_after::date, 'two_way'
      from two_way tw
      join public.instructor_inquiries q on q.id = tw.inquiry_id
     where (p_instructor_id is null or q.instructor_id = p_instructor_id)
       and tw.first_requester_after::date between v_from and v_to
    union all
    select e.created_at::date, 'accepted'
      from public.instructor_inquiry_events e
      join public.instructor_inquiries q on q.id = e.inquiry_id
     where e.to_status = 'accepted'
       and (p_instructor_id is null or q.instructor_id = p_instructor_id)
       and e.created_at::date between v_from and v_to
    union all
    select e.created_at::date, 'completed'
      from public.instructor_inquiry_events e
      join public.instructor_inquiries q on q.id = e.inquiry_id
     where e.to_status = 'completed'
       and (p_instructor_id is null or q.instructor_id = p_instructor_id)
       and e.created_at::date between v_from and v_to
  )
  select bd as bucket_day,
         coalesce(sum((k = 'inquiries')::int), 0)::int,
         coalesce(sum((k = 'replies')::int), 0)::int,
         coalesce(sum((k = 'two_way')::int), 0)::int,
         coalesce(sum((k = 'accepted')::int), 0)::int,
         coalesce(sum((k = 'completed')::int), 0)::int
    from events
   group by bd
   order by bd;
end $$;

-- Weekly cohorts within [p_from, p_to]. week_start is Monday (UTC).
-- mature is false while no response window is approved (open decision in 130).
create or replace function public.instructor_weekly_cohorts(
  p_instructor_id uuid,
  p_from date,
  p_to date
)
returns table (
  week_start date,
  inquiries int,
  replied int,
  accepted int,
  completed int,
  mature boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_from date := coalesce(p_from, date '2000-01-01');
declare v_to date := coalesce(p_to, date '9999-12-31');
begin
  return query
  select date_trunc('week', created_at)::date as week_start,
         count(*)::int as inquiries,
         count(*) filter (where first_response_at is not null)::int as replied,
         count(*) filter (where exists (
           select 1 from public.instructor_inquiry_events e
           where e.inquiry_id = q.id and e.to_status = 'accepted'))::int as accepted,
         count(*) filter (where exists (
           select 1 from public.instructor_inquiry_events e
           where e.inquiry_id = q.id and e.to_status = 'completed'))::int as completed,
         false as mature
    from public.instructor_inquiries q
   where (p_instructor_id is null or q.instructor_id = p_instructor_id)
     and q.created_at::date between v_from and v_to
   group by 1
   order by 1;
end $$;

-- Requested mix: inquiries by service key and style key, plus a not-specified
-- bucket when either is null. The unit is an inquiry, not a person. Free text
-- never enters.
create or replace function public.instructor_requested_mix(
  p_instructor_id uuid,
  p_from date,
  p_to date
)
returns table (
  service text,
  style_id text,
  inquiries int
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_from date := coalesce(p_from, date '2000-01-01');
declare v_to date := coalesce(p_to, date '9999-12-31');
begin
  return query
  select coalesce(q.service, 'not_specified') as service,
         coalesce(q.style_id::text, 'not_specified') as style_id,
         count(*)::int as inquiries
    from public.instructor_inquiries q
   where (p_instructor_id is null or q.instructor_id = p_instructor_id)
     and q.created_at::date between v_from and v_to
   group by 1, 2
   order by 1, 2;
end $$;

-- Current number of accounts that have the instructor saved (snapshot as of p_to).
-- Count only: no list, no user id, no per-day series.
create or replace function public.instructor_saves_count(
  p_instructor_id uuid,
  p_from date,
  p_to date
)
returns table (
  day date,
  saves int
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_to date := coalesce(p_to, date '9999-12-31');
begin
  return query
  select v_to as day,
         count(*)::int as saves
    from public.instructor_saves s
   where (p_instructor_id is null or s.instructor_id = p_instructor_id)
     and s.created_at::date <= v_to;
end $$;

revoke all on function
  public.instructor_tracking_since(uuid),
  public.instructor_outcomes_by_day(uuid, date, date),
  public.instructor_weekly_cohorts(uuid, date, date),
  public.instructor_requested_mix(uuid, date, date),
  public.instructor_saves_count(uuid, date, date)
from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
