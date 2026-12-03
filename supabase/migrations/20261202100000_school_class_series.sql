-- School class series.
--
-- Bind the weekly timetable to one class series with a stable occurrence
-- identity (series_id + local date), then expand occurrences only for the
-- requested dates in the school's local time.
--
-- Forward path:
--   1. Add series_id to school_classes: each weekly class is its own series
--      (sessions 61-62 group occurrences under a shared series).
--   2. Backfill series_id = id for every existing class (idempotent, rerunnable).
--   3. Flag ambiguous old event matches in school_class_event_match_flags and
--      never merge them automatically.
-- Rollback:
--   drop table public.school_class_event_match_flags;
--   alter table public.school_classes drop column series_id;
--   (re-running the backfill restores series_id = id)

-- 1. series_id on school_classes (self-reference: each class is its own series)
alter table public.school_classes
  add column if not exists series_id uuid references public.school_classes(id) on delete set null;

-- Backfill: every existing class is its own series. Idempotent and rerunnable.
update public.school_classes
  set series_id = id
  where series_id is null;

-- 2. Ambiguous old event matches: flag, never merge automatically.
create table if not exists public.school_class_event_match_flags (
  school_class_id uuid not null references public.school_classes(id) on delete cascade,
  event_id        uuid not null references public.events(id) on delete cascade,
  reason          text not null,
  created_at      timestamptz not null default now(),
  primary key (school_class_id, event_id)
);
alter table public.school_class_event_match_flags enable row level security;
revoke all on table public.school_class_event_match_flags from public, anon, authenticated;
grant select on table public.school_class_event_match_flags to authenticated;

-- School managers review flags for the schools they manage.
create policy "School team reviews class-event match flags"
  on public.school_class_event_match_flags
  for select to authenticated
  using (
    exists (
      select 1 from public.entity_members m
      where m.entity_kind = 'school'
        and m.entity_id = (select school_id from public.school_classes where id = school_class_id)
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

-- Populate flags idempotently: a school class collides with an existing
-- approved class event when they share the school's city, title and start time.
insert into public.school_class_event_match_flags (school_class_id, event_id, reason)
select c.id, e.id,
  'Approved class event "' || e.title || '" already meets at the same time'
from public.school_classes c
join public.schools s on s.id = c.school_id and s.status = 'active'
join public.events e on e.status = 'approved'
  and e.event_type = 'class'
  and e.city = s.city
  and e.event_time = to_char(c.start_time, 'HH24:MI')
  and e.title ilike c.title
on conflict (school_class_id, event_id) do nothing;

-- 3. Public read of a city's active school classes (used by the calendar).
create or replace function public.public_school_classes(p_city text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'series_id', c.series_id, 'school_id', c.school_id, 'school_slug', s.slug,
      'title', c.title, 'weekday', c.weekday, 'start_time', to_char(c.start_time, 'HH24:MI'),
      'duration_minutes', c.duration_minutes,
      'location', s.address_line1, 'city', s.city
    ) order by c.weekday, c.start_time, c.title), '[]'::jsonb)
    from public.school_classes c
    join public.schools s on s.id = c.school_id and s.status = 'active'
   where c.status = 'active'
     and s.city = p_city;
$$;
revoke all on function public.public_school_classes(text) from public, anon, authenticated;
grant execute on function public.public_school_classes(text) to anon, authenticated;

-- 4. Expose series_id on the workspace class read.
create or replace function public.entity_workspace(p_kind text, p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_role text := public.entity_workspace_require(p_kind, p_id, array['owner', 'manager', 'editor']);
  v_entity jsonb;
  v_offerings jsonb := null;
begin
  if p_kind = 'school' then
    select jsonb_build_object('id', s.id, 'name', s.name, 'slug', s.slug, 'status', s.status, 'city', s.city,
      'state_region', s.state_region, 'country', s.country, 'address_line1', s.address_line1, 'postal_code', s.postal_code,
      'website', s.website, 'instagram', s.instagram, 'phone', s.phone, 'description', s.description, 'image_url', s.image_url)
      into v_entity from public.schools s where s.id = p_id;
    select jsonb_build_object(
      'classes', coalesce((select jsonb_agg(jsonb_build_object(
          'id', c.id, 'series_id', c.series_id, 'title', c.title, 'style_term_id', c.style_term_id, 'style_name', t.name, 'level', c.level,
          'weekday', c.weekday, 'start_time', to_char(c.start_time, 'HH24:MI'), 'duration_minutes', c.duration_minutes,
          'instructor_id', c.instructor_id, 'instructor_name', coalesce(i.name, c.instructor_name), 'instructor_slug', i.slug,
          'room', c.room, 'drop_in_cents', c.drop_in_cents, 'notes', c.notes, 'status', c.status
        ) order by c.weekday, c.start_time, c.title)
        from public.school_classes c
        left join public.taxonomy_terms t on t.id = c.style_term_id
        left join public.instructors i on i.id = c.instructor_id and i.status = 'active'
       where c.school_id = p_id), '[]'::jsonb),
      'privates', coalesce((select jsonb_agg(jsonb_build_object(
          'id', o.id, 'title', o.title, 'duration_minutes', o.duration_minutes, 'price_cents', o.price_cents,
          'instructor_id', o.instructor_id, 'instructor_name', coalesce(i.name, o.instructor_name), 'instructor_slug', i.slug,
          'notes', o.notes, 'status', o.status, 'position', o.position
        ) order by o.position, o.created_at)
        from public.school_private_offers o
        left join public.instructors i on i.id = o.instructor_id and i.status = 'active'
       where o.school_id = p_id), '[]'::jsonb),
      'plans', coalesce((select jsonb_agg(jsonb_build_object(
          'id', p.id, 'name', p.name, 'plan_type', p.plan_type, 'price_cents', p.price_cents, 'class_count', p.class_count,
          'valid_days', p.valid_days, 'notes', p.notes, 'status', p.status, 'position', p.position
        ) order by p.position, p.created_at)
        from public.school_price_plans p where p.school_id = p_id), '[]'::jsonb)
    ) into v_offerings;
  elsif p_kind = 'venue' then
    select jsonb_build_object('id', v.id, 'name', v.name, 'slug', v.slug, 'status', v.status, 'city', v.city,
      'state_region', v.state_region, 'country', v.country, 'address_line1', v.address_line1, 'address_line2', v.address_line2,
      'postal_code', v.postal_code, 'website', v.website, 'instagram', v.instagram, 'phone', v.phone)
      into v_entity from public.venues v where v.id = p_id;
  else
    select jsonb_build_object('id', i.id, 'name', i.name, 'slug', i.slug, 'status', i.status, 'city', i.city,
      'state_region', i.state_region, 'country', i.country, 'organization', i.organization, 'website', i.website,
      'instagram', i.instagram, 'description', i.description, 'image_url', i.image_url)
      into v_entity from public.instructors i where i.id = p_id;
  end if;

  return jsonb_build_object(
    'kind', p_kind,
    'role', v_role,
    'entity', v_entity,
    'members', coalesce((select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'email', u.email, 'display_name', pr.display_name,
        'member_role', m.member_role, 'created_at', m.created_at
      ) order by array_position(array['owner', 'manager', 'editor'], m.member_role), m.created_at)
      from public.entity_members m
      join auth.users u on u.id = m.user_id
      left join public.profiles pr on pr.id = m.user_id
     where m.entity_kind = p_kind and m.entity_id = p_id and m.status = 'active'), '[]'::jsonb),
    'upcoming', coalesce((select jsonb_agg(q.summary order by q.event_date)
      from (select public.entity_access_event_summary(x) as summary, x.event_date
              from public.entity_access_events(p_kind, p_id) x
             where x.event_date >= now() order by x.event_date limit 8) q), '[]'::jsonb),
    'offerings', v_offerings
  );
end $$;

create or replace function public.school_offering_save(p_school_id uuid, p_type text, p_id uuid, p_payload jsonb)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
  v_style uuid;
  v_instructor uuid;
begin
  perform public.entity_workspace_require('school', p_school_id, array['owner', 'manager', 'editor']);
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'payload must be a JSON object' using errcode = '22023';
  end if;

  v_instructor := nullif(p_payload->>'instructor_id', '')::uuid;
  if v_instructor is not null and not exists (select 1 from public.instructors where id = v_instructor and status = 'active') then
    raise exception 'Unknown instructor' using errcode = '22023';
  end if;

  if p_type = 'class' then
    v_style := nullif(p_payload->>'style_term_id', '')::uuid;
    if v_style is not null and not exists (
      select 1 from public.taxonomy_terms where id = v_style and category = 'dance_style' and status = 'active'
    ) then
      raise exception 'Unknown dance style' using errcode = '22023';
    end if;
    if p_id is null then
      insert into public.school_classes (school_id, title, style_term_id, level, weekday, start_time, duration_minutes,
        instructor_id, instructor_name, room, drop_in_cents, notes, status)
      values (p_school_id, btrim(p_payload->>'title'), v_style, coalesce(nullif(p_payload->>'level', ''), 'all'),
        (p_payload->>'weekday')::smallint, (p_payload->>'start_time')::time,
        coalesce(nullif(p_payload->>'duration_minutes', '')::int, 60), v_instructor,
        nullif(btrim(p_payload->>'instructor_name'), ''), nullif(btrim(p_payload->>'room'), ''),
        nullif(p_payload->>'drop_in_cents', '')::int, nullif(btrim(p_payload->>'notes'), ''),
        coalesce(nullif(p_payload->>'status', ''), 'active'))
      returning id into v_id;
      -- A new class is its own series: stable occurrence identity is (series_id, local date).
      update public.school_classes set series_id = v_id where id = v_id;
    else
      update public.school_classes set
        title = btrim(p_payload->>'title'), style_term_id = v_style, level = coalesce(nullif(p_payload->>'level', ''), 'all'),
        weekday = (p_payload->>'weekday')::smallint, start_time = (p_payload->>'start_time')::time,
        duration_minutes = coalesce(nullif(p_payload->>'duration_minutes', '')::int, 60), instructor_id = v_instructor,
        instructor_name = nullif(btrim(p_payload->>'instructor_name'), ''), room = nullif(btrim(p_payload->>'room'), ''),
        drop_in_cents = nullif(p_payload->>'drop_in_cents', '')::int, notes = nullif(btrim(p_payload->>'notes'), ''),
        status = coalesce(nullif(p_payload->>'status', ''), 'active'), updated_at = now()
       where id = p_id and school_id = p_school_id
      returning id into v_id;
    end if;
  elsif p_type = 'private' then
    if p_id is null then
      insert into public.school_private_offers (school_id, title, duration_minutes, price_cents, instructor_id,
        instructor_name, notes, status, position)
      values (p_school_id, btrim(p_payload->>'title'), coalesce(nullif(p_payload->>'duration_minutes', '')::int, 60),
        (p_payload->>'price_cents')::int, v_instructor, nullif(btrim(p_payload->>'instructor_name'), ''),
        nullif(btrim(p_payload->>'notes'), ''), coalesce(nullif(p_payload->>'status', ''), 'active'),
        coalesce(nullif(p_payload->>'position', '')::int,
          (select coalesce(max(position) + 1, 0) from public.school_private_offers where school_id = p_school_id)))
      returning id into v_id;
    else
      update public.school_private_offers set
        title = btrim(p_payload->>'title'), duration_minutes = coalesce(nullif(p_payload->>'duration_minutes', '')::int, 60),
        price_cents = (p_payload->>'price_cents')::int, instructor_id = v_instructor,
        instructor_name = nullif(btrim(p_payload->>'instructor_name'), ''), notes = nullif(btrim(p_payload->>'notes'), ''),
        status = coalesce(nullif(p_payload->>'status', ''), 'active'),
        position = coalesce(nullif(p_payload->>'position', '')::int, position), updated_at = now()
       where id = p_id and school_id = p_school_id
      returning id into v_id;
    end if;
  elsif p_type = 'plan' then
    if p_id is null then
      insert into public.school_price_plans (school_id, name, plan_type, price_cents, class_count, valid_days, notes, status, position)
      values (p_school_id, btrim(p_payload->>'name'), coalesce(nullif(p_payload->>'plan_type', ''), 'class_pack'),
        (p_payload->>'price_cents')::int, nullif(p_payload->>'class_count', '')::int, nullif(p_payload->>'valid_days', '')::int,
        nullif(btrim(p_payload->>'notes'), ''), coalesce(nullif(p_payload->>'status', ''), 'active'),
        coalesce(nullif(p_payload->>'position', '')::int,
          (select coalesce(max(position) + 1, 0) from public.school_price_plans where school_id = p_school_id)))
      returning id into v_id;
    else
      update public.school_price_plans set
        name = btrim(p_payload->>'name'), plan_type = coalesce(nullif(p_payload->>'plan_type', ''), 'class_pack'),
        price_cents = (p_payload->>'price_cents')::int, class_count = nullif(p_payload->>'class_count', '')::int,
        valid_days = nullif(p_payload->>'valid_days', '')::int, notes = nullif(btrim(p_payload->>'notes'), ''),
        status = coalesce(nullif(p_payload->>'status', ''), 'active'),
        position = coalesce(nullif(p_payload->>'position', '')::int, position), updated_at = now()
       where id = p_id and school_id = p_school_id
      returning id into v_id;
    end if;
  else
    raise exception 'Unknown offering type' using errcode = '22023';
  end if;

  if v_id is null then
    raise exception 'Offering not found' using errcode = 'P0002';
  end if;
  return v_id;
end $$;
