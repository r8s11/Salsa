-- Session 123: instructor announcements and availability-change alerts.
-- Adds a bounded announcement field to the instructor listing and an
-- announcement authoring RPC gated to owner/manager. Availability changes
-- (intake to/from 'open', hours edits) piggyback on the existing
-- instructor_intake_set / instructor_hours_save and enqueue one notice per
-- eligible saved follower through session 122's engagement outbox.
-- No new table: reuses member_engagement_notifications and instructor_saves.
-- Rate cap: one availability notice per instructor per day.
begin;

-- Announcement field on the instructor listing (bounded, nullable).
alter table public.instructors
  add column if not exists announcement text,
  add column if not exists announcement_at timestamptz;

alter table public.instructors
  drop constraint if exists instructors_announcement_length;
alter table public.instructors
  add constraint instructors_announcement_length check (
    announcement is null or char_length(announcement) between 1 and 500
  );

-- One availability notice per instructor per day (rate cap).
create table if not exists public.instructor_availability_notice_cap (
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  notice_date date not null,
  created_at timestamptz not null default now(),
  primary key (instructor_id, notice_date)
);
alter table public.instructor_availability_notice_cap enable row level security;
revoke all on public.instructor_availability_notice_cap from public, anon, authenticated;

-- Author an announcement. Owner or manager only. Clears when empty.
create or replace function public.instructor_announcement_save(
  p_instructor_id uuid,
  p_announcement text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_change_id text;
  v_facts jsonb;
  v_profile uuid;
begin
  -- Explicit authoring authority: owner or manager of the instructor desk.
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager']);

  -- Validate and persist the announcement.
  if p_announcement is null or btrim(p_announcement) = '' then
    update public.instructors
      set announcement = null, announcement_at = null
      where id = p_instructor_id;
    return;
  end if;

  update public.instructors
    set announcement = nullif(btrim(p_announcement), ''),
        announcement_at = clock_timestamp()
    where id = p_instructor_id;

  select announcement_at::text into v_change_id
  from public.instructors where id = p_instructor_id;
  v_change_id := p_instructor_id::text || ':announcement:' || v_change_id;

  select jsonb_build_object(
    'instructor_id', p_instructor_id,
    'announcement', announcement,
    'announcement_at', announcement_at::text
  ) into v_facts
  from public.instructors where id = p_instructor_id;

  -- Enqueue one notice per eligible saved follower (instructor_announcements).
  for v_profile in
    select s.user_id
    from public.instructor_saves s
    where s.instructor_id = p_instructor_id
      and public.member_notification_eligible(s.user_id, 'instructor_announcements')
  loop
    perform public.member_engagement_enqueue(
      v_profile, 'instructor_announcements', v_change_id, v_facts
    );
  end loop;
end $$;

-- Enqueue availability notices for saved followers when intake changes
-- meaningfully (to or from 'open'). Cancels pending notices on revert.
create or replace function public.instructor_availability_notify(
  p_instructor_id uuid,
  p_new_intake text,
  p_previous_intake text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_change_id text := p_instructor_id::text || ':availability';
  v_facts jsonb;
  v_profile uuid;
  v_effective text;
begin
  -- Paused or archived instructor sends nothing.
  select public.instructor_intake_effective(p_instructor_id) into v_effective;
  if v_effective <> 'open' then
    return;
  end if;

  -- Rate cap: one availability notice per instructor per day.
  if exists (
    select 1 from public.instructor_availability_notice_cap
    where instructor_id = p_instructor_id
      and notice_date = (clock_timestamp())::date
  ) then
    return;
  end if;

  -- Revert: intake moved away from 'open' — cancel pending notices.
  if p_previous_intake = 'open' and p_new_intake <> 'open' then
    update public.member_engagement_notifications n
      set status = 'suppressed', completed_at = clock_timestamp(),
          failure = 'superseded'
    where n.profile_id in (
      select s.user_id from public.instructor_saves s where s.instructor_id = p_instructor_id
    )
      and n.category = 'instructor_availability'
      and n.change_id = v_change_id
      and n.status = 'pending';
    return;
  end if;

  -- Meaningful change to 'open': enqueue one notice per eligible saved follower.
  if p_new_intake = 'open' then
    select jsonb_build_object(
      'instructor_id', p_instructor_id,
      'intake', 'open',
      'intake_effective', 'open'
    ) into v_facts;

    for v_profile in
      select s.user_id
      from public.instructor_saves s
      where s.instructor_id = p_instructor_id
        and public.member_notification_eligible(s.user_id, 'instructor_availability')
    loop
      perform public.member_engagement_enqueue(
        v_profile, 'instructor_availability', v_change_id, v_facts
      );
    end loop;

    insert into public.instructor_availability_notice_cap (instructor_id, notice_date)
    values (p_instructor_id, (clock_timestamp())::date)
    on conflict do nothing;
  end if;
end $$;

-- Hook availability notifications into intake changes.
create or replace function public.instructor_intake_set(
  p_instructor_id uuid,
  p_intake text
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  i public.instructors%rowtype;
  v_is_controller boolean;
  v_previous_intake text;
begin
  if p_intake is null or p_intake not in ('off', 'open', 'paused') then
    raise exception 'Unknown intake state' using errcode = '22023';
  end if;
  if auth.uid() is null or not public.account_is_active(auth.uid()) then
    raise exception 'Sign in to change inquiries.' using errcode = '42501';
  end if;
  select * into i from public.instructors where id = p_instructor_id for update;
  if not found then
    raise exception 'Listing not found' using errcode = 'P0002';
  end if;
  v_is_controller := i.controller_user_id is not null and i.controller_user_id = auth.uid();
  if p_intake = 'open' and (not v_is_controller or i.status <> 'active') then
    raise exception 'Only the verified instructor can open inquiries.' using errcode = '42501';
  end if;
  if not v_is_controller and not public.is_admin() then
    raise exception 'Only the verified instructor can change inquiries.' using errcode = '42501';
  end if;

  -- Capture previous intake before overwriting.
  select t.intake into v_previous_intake
  from public.instructor_teaching t where t.instructor_id = p_instructor_id;

  insert into public.instructor_teaching (instructor_id, intake, updated_by)
    values (p_instructor_id, p_intake, auth.uid())
  on conflict (instructor_id) do update set intake = excluded.intake, updated_at = now(), updated_by = excluded.updated_by;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (auth.uid(), 'instructor.intake_set', 'instructor', p_instructor_id,
    jsonb_build_object('intake', p_intake), 'instructor', p_instructor_id);

  -- Availability notification on meaningful change.
  perform public.instructor_availability_notify(p_instructor_id, p_intake, v_previous_intake);

  return public.instructor_intake_effective(p_instructor_id);
end $$;

-- Hook availability notifications into hours changes.
create or replace function public.instructor_hours_save(
  p_instructor_id uuid,
  p_time_zone text,
  p_windows jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  w jsonb;
  v_day smallint;
  v_start time;
  v_end time;
  v_zone text := nullif(btrim(p_time_zone), '');
  v_previous_intake text;
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager', 'editor']);
  if p_windows is null or jsonb_typeof(p_windows) <> 'array' then
    raise exception 'Hours must be a list.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_windows) > 42 then
    raise exception 'Up to 42 windows a week.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_windows) > 0 and v_zone is null then
    raise exception 'Choose a time zone for your hours.' using errcode = '22023';
  end if;
  if v_zone is not null and (v_zone !~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+)+$'
      or not exists (select 1 from pg_timezone_names z where z.name = v_zone)) then
    raise exception 'Unknown time zone: %', v_zone using errcode = '22023';
  end if;

  create temp table if not exists pg_temp.instructor_hours_new (weekday smallint, starts_at time, ends_at time) on commit drop;
  truncate pg_temp.instructor_hours_new;
  for w in select * from jsonb_array_elements(p_windows) loop
    begin
      v_day := (w ->> 'weekday')::smallint;
      v_start := (w ->> 'start')::time;
      v_end := (w ->> 'end')::time;
    exception when others then
      raise exception 'Each window needs a weekday and HH:MM start and end.' using errcode = '22023';
    end;
    if v_day is null or v_day not between 1 and 7 or v_start is null or v_end is null
       or w ->> 'start' !~ '^\d{2}:\d{2}$' or w ->> 'end' !~ '^\d{2}:\d{2}$' then
      raise exception 'Each window needs a weekday and HH:MM start and end.' using errcode = '22023';
    end if;
    if v_start = v_end then
      raise exception 'A window must end after it starts.' using errcode = '22023';
    end if;
    if v_end = time '00:00' then
      insert into pg_temp.instructor_hours_new values (v_day, v_start, time '24:00');
    elsif v_end > v_start then
      insert into pg_temp.instructor_hours_new values (v_day, v_start, v_end);
    else
      insert into pg_temp.instructor_hours_new values (v_day, v_start, time '24:00');
      insert into pg_temp.instructor_hours_new values ((v_day % 7) + 1, time '00:00', v_end);
    end if;
  end loop;
  if exists (
    select 1 from pg_temp.instructor_hours_new a join pg_temp.instructor_hours_new b
      on a.weekday = b.weekday and a.ctid < b.ctid and a.starts_at < b.ends_at and b.starts_at < a.ends_at) then
    raise exception 'Windows on the same day overlap.' using errcode = '22023';
  end if;

  delete from public.instructor_hours where instructor_id = p_instructor_id;
  insert into public.instructor_hours (instructor_id, weekday, starts_at, ends_at)
    select p_instructor_id, weekday, starts_at, ends_at from pg_temp.instructor_hours_new;
  insert into public.instructor_teaching (instructor_id, time_zone, updated_by)
    values (p_instructor_id, v_zone, auth.uid())
  on conflict (instructor_id) do update set time_zone = excluded.time_zone, updated_at = now(), updated_by = excluded.updated_by;

  -- Availability notification on hours change (meaningful change to open).
  select t.intake into v_previous_intake
  from public.instructor_teaching t where t.instructor_id = p_instructor_id;
  perform public.instructor_availability_notify(
    p_instructor_id, v_previous_intake, v_previous_intake
  );

  return public.instructor_hours_json(p_instructor_id);
end $$;

revoke all on function public.instructor_announcement_save(uuid, text) from public, anon, authenticated;
revoke all on function public.instructor_availability_notify(uuid, text, text) from public, anon, authenticated;
revoke all on function public.instructor_intake_set(uuid, text) from public, anon, authenticated;
revoke all on function public.instructor_hours_save(uuid, text, jsonb) from public, anon, authenticated;

grant execute on function public.instructor_announcement_save(uuid, text) to authenticated;
grant execute on function public.instructor_intake_set(uuid, text) to authenticated;
grant execute on function public.instructor_hours_save(uuid, text, jsonb) to authenticated;

notify pgrst, 'reload schema';

commit;
