-- School class changes: edit or cancel one date, or the selected date and all later dates.
--
-- A weekly class stays one row (school_classes) that holds the base pattern.
-- Changes are stored beside it as sparse overlays, never as a new row per week
-- and never by rewriting the base:
--   scope 'occurrence'  applies to exactly one local date;
--   scope 'future'      applies from that local date onward (the boundary date
--                       included once, because it is one row at one date).
-- Resolving a date applies, in order: base -> future changes dated on or before
-- the date (oldest first) -> the occurrence change for that date. So dates before
-- a future change are untouched (history), later explicit single-date changes
-- survive a future change, and the occurrence key (series_id, local date) never
-- moves, so existing date links stay valid.
--
-- Forward path: create the table and functions, then patch the two reads.
-- Rollback (nothing else depends on it):
--   drop function public.school_class_change_save(uuid, uuid, date, text, jsonb);
--   drop function public.school_class_change_clear(uuid, uuid, date, text);
--   re-run the entity_workspace and public_school_classes definitions from
--   20261202100000_school_class_series.sql, then
--   drop function public.school_class_changes_json(uuid);
--   drop table public.school_class_changes;

create function pg_temp.dj_patch(fn regprocedure, needle text, replacement text) returns void language plpgsql as $$
declare src text := pg_get_functiondef(fn);
begin
  if (length(src)-length(replace(src,needle,'')))/length(needle) <> 1 then raise exception 'Unexpected definition of %: %', fn, needle; end if;
  execute replace(src,needle,replacement);
end $$;

create table public.school_class_changes (
  id          uuid primary key default gen_random_uuid(),
  series_id   uuid not null references public.school_classes(id) on delete cascade,
  school_id   uuid not null references public.schools(id) on delete cascade,
  local_date  date not null,
  scope       text not null check (scope in ('occurrence', 'future')),
  changes     jsonb not null check (jsonb_typeof(changes) = 'object' and changes <> '{}'::jsonb),
  updated_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (series_id, local_date, scope)
);
create index school_class_changes_school_idx on public.school_class_changes (school_id);
alter table public.school_class_changes enable row level security;
revoke all on table public.school_class_changes from public, anon, authenticated;

-- The sparse overlays of one series, as the reads and the client resolver see them.
-- Past single-date changes stay stored as history but are not sent to readers.
create function public.school_class_changes_json(p_series_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'local_date', x.local_date, 'scope', x.scope, 'changes', x.changes
    ) order by x.local_date, x.scope), '[]'::jsonb)
    from public.school_class_changes x
   where x.series_id = p_series_id
     and (x.scope = 'future' or x.local_date >= current_date - 1);
$$;
revoke all on function public.school_class_changes_json(uuid) from public, anon, authenticated;

-- Allowed override keys, validated and normalised.
create function public.school_class_changes_clean(p_changes jsonb)
returns jsonb language plpgsql immutable set search_path = public, pg_temp as $$
declare
  k text;
  v jsonb;
  out jsonb := '{}'::jsonb;
  v_max int;
begin
  if p_changes is null or jsonb_typeof(p_changes) <> 'object' or p_changes = '{}'::jsonb then
    raise exception 'Nothing to change' using errcode = '22023';
  end if;
  for k, v in select * from jsonb_each(p_changes) loop
    if k = 'title' then
      if jsonb_typeof(v) <> 'string' or length(btrim(v #>> '{}')) not between 2 and 120 then
        raise exception 'Title must be 2 to 120 characters' using errcode = '22023';
      end if;
      out := out || jsonb_build_object(k, btrim(v #>> '{}'));
    elsif k = 'start_time' then
      if jsonb_typeof(v) <> 'string' or (v #>> '{}') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
        raise exception 'Start time must be HH:MM' using errcode = '22023';
      end if;
      out := out || jsonb_build_object(k, v #>> '{}');
    elsif k = 'duration_minutes' then
      if jsonb_typeof(v) <> 'number' or (v #>> '{}') !~ '^[0-9]+$' or (v #>> '{}')::int not between 15 and 480 then
        raise exception 'Duration must be 15 to 480 minutes' using errcode = '22023';
      end if;
      out := out || jsonb_build_object(k, (v #>> '{}')::int);
    elsif k in ('room', 'instructor_name', 'notes') then
      -- null clears the base value for that date; text is trimmed and bounded.
      v_max := (case k when 'notes' then 1000 when 'room' then 120 else 200 end);
      if jsonb_typeof(v) = 'null' then
        out := out || jsonb_build_object(k, null);
      elsif jsonb_typeof(v) = 'string' and length(btrim(v #>> '{}')) <= v_max then
        out := out || jsonb_build_object(k, nullif(btrim(v #>> '{}'), ''));
      else
        raise exception '% is too long', k using errcode = '22023';
      end if;
    elsif k = 'cancelled' then
      if jsonb_typeof(v) <> 'boolean' then
        raise exception 'cancelled must be true or false' using errcode = '22023';
      end if;
      out := out || jsonb_build_object(k, v);
    else
      raise exception 'Unknown change: %', k using errcode = '22023';
    end if;
  end loop;
  return out;
end $$;
revoke all on function public.school_class_changes_clean(jsonb) from public, anon, authenticated;

create function public.school_class_change_save(
  p_school_id uuid, p_series_id uuid, p_local_date date, p_scope text, p_changes jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_weekday smallint;
  v_clean jsonb := public.school_class_changes_clean(p_changes);
  v_existing jsonb;
  v_rest jsonb;
begin
  perform public.entity_workspace_require('school', p_school_id, array['owner', 'manager', 'editor']);
  if p_scope not in ('occurrence', 'future') then
    raise exception 'Scope must be occurrence or future' using errcode = '22023';
  end if;
  select c.weekday into v_weekday
    from public.school_classes c
   where c.id = p_series_id and c.series_id = c.id and c.school_id = p_school_id;
  if v_weekday is null then
    raise exception 'Class not found' using errcode = 'P0002';
  end if;
  if p_local_date is null or extract(isodow from p_local_date)::int <> v_weekday then
    raise exception 'That date is not a meeting day of this class' using errcode = '22023';
  end if;
  -- History is read-only. One day of slack covers schools west of UTC.
  if p_local_date < current_date - 1 then
    raise exception 'Past dates cannot be changed' using errcode = '22023';
  end if;

  insert into public.school_class_changes (series_id, school_id, local_date, scope, changes, updated_by)
  values (p_series_id, p_school_id, p_local_date, p_scope, v_clean, auth.uid())
  on conflict (series_id, local_date, scope)
  do update set changes = excluded.changes, updated_by = auth.uid(), updated_at = now();

  -- The selected date is the boundary of a future change: that edit supersedes
  -- any single-date override of the same fields on that date. Overrides on later
  -- dates are separate rows and are left alone.
  if p_scope = 'future' then
    select changes into v_existing from public.school_class_changes
     where series_id = p_series_id and local_date = p_local_date and scope = 'occurrence';
    if v_existing is not null then
      v_rest := v_existing - (select coalesce(array_agg(key), '{}') from jsonb_object_keys(v_clean) as key);
      if v_rest = '{}'::jsonb then
        delete from public.school_class_changes
         where series_id = p_series_id and local_date = p_local_date and scope = 'occurrence';
      else
        update public.school_class_changes set changes = v_rest, updated_at = now()
         where series_id = p_series_id and local_date = p_local_date and scope = 'occurrence';
      end if;
    end if;
  end if;
end $$;
revoke all on function public.school_class_change_save(uuid, uuid, date, text, jsonb) from public, anon, authenticated;
grant execute on function public.school_class_change_save(uuid, uuid, date, text, jsonb) to authenticated;

-- Undo one stored change (for example "restore this cancelled date").
create function public.school_class_change_clear(p_school_id uuid, p_series_id uuid, p_local_date date, p_scope text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.entity_workspace_require('school', p_school_id, array['owner', 'manager', 'editor']);
  if p_local_date is null or p_local_date < current_date - 1 then
    raise exception 'Past dates cannot be changed' using errcode = '22023';
  end if;
  delete from public.school_class_changes
   where series_id = p_series_id and school_id = p_school_id and local_date = p_local_date and scope = p_scope;
  if not found then
    raise exception 'Change not found' using errcode = 'P0002';
  end if;
end $$;
revoke all on function public.school_class_change_clear(uuid, uuid, date, text) from public, anon, authenticated;
grant execute on function public.school_class_change_clear(uuid, uuid, date, text) to authenticated;

-- Public read: add the overlays so the calendar resolves each requested date.
create or replace function public.public_school_classes(p_city text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'series_id', c.series_id, 'school_id', c.school_id, 'school_slug', s.slug,
      'title', c.title, 'weekday', c.weekday, 'start_time', to_char(c.start_time, 'HH24:MI'),
      'duration_minutes', c.duration_minutes,
      'location', s.address_line1, 'city', s.city,
      'room', c.room, 'instructor_name', c.instructor_name, 'notes', c.notes,
      'changes', public.school_class_changes_json(c.series_id)
    ) order by c.weekday, c.start_time, c.title), '[]'::jsonb)
    from public.school_classes c
    join public.schools s on s.id = c.school_id and s.status = 'active'
   where c.status = 'active'
     and s.city = p_city;
$$;
revoke all on function public.public_school_classes(text) from public, anon, authenticated;
grant execute on function public.public_school_classes(text) to anon, authenticated;

-- Workspace read: the timetable sees the same overlays as the calendar.
select pg_temp.dj_patch('public.entity_workspace(text, uuid)',
  $$'room', c.room, 'drop_in_cents', c.drop_in_cents, 'notes', c.notes, 'status', c.status$$,
  $$'room', c.room, 'drop_in_cents', c.drop_in_cents, 'notes', c.notes, 'status', c.status,
          'changes', public.school_class_changes_json(c.series_id)$$);
