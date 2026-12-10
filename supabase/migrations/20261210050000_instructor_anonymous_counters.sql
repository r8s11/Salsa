-- Session 131: anonymous instructor counters (profile views, search appearances,
-- Book Instructor clicks). Counting is unarmed until the owner runs the arming
-- statement documented in the session 131 handoff. Modeled on the DJ metrics
-- migration (salt table, seen table with call cap, track RPC), domain-separated
-- from DJ tracking and between listings. No raw browser identifier persists.
begin;

-- Daily counts per instructor per metric per source category.
create table public.instructor_metric_daily (
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  day       date not null,
  metric    text not null check (metric in ('view', 'appearance', 'book_click')),
  source    text not null check (source in (
    'direct_or_unknown', 'directory', 'school_page', 'search_engine',
    'social', 'other_site', 'na'
  )),
  count     integer not null check (count > 0),
  primary key (instructor_id, day, metric, source)
);

-- Per-day salt, purged daily by the existing notification job.
create table public.instructor_metric_salt (
  day date primary key,
  salt bytea not null default extensions.gen_random_bytes(32)
);

-- Short-lived dedupe keys scoped to metric family, instructor and day.
-- Capped call count (50) bounds write amplification; visited flag marks a
-- view/appearance as counted once per visitor per day.
create table public.instructor_metric_seen (
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  day       date not null references public.instructor_metric_salt (day) on delete cascade,
  metric    text not null check (metric in ('view', 'appearance', 'book_click')),
  visitor_hash bytea not null,
  calls     integer not null check (calls between 1 and 50),
  visited   boolean not null default false,
  primary key (instructor_id, day, metric, visitor_hash)
);

-- One row per metric with the date counting began. Ships empty; counting
-- writes nothing for an unarmed metric. Arming is a documented SQL statement
-- run only after the owner's yes.
create table public.instructor_metric_armed (
  metric text not null primary key check (metric in ('view', 'appearance', 'book_click')),
  armed_at date not null
);

create index instructor_metric_daily_idx on public.instructor_metric_daily (instructor_id, day);
create index instructor_metric_seen_idx on public.instructor_metric_seen (instructor_id, day);

alter table public.instructor_metric_daily enable row level security;
alter table public.instructor_metric_salt enable row level security;
alter table public.instructor_metric_seen enable row level security;
alter table public.instructor_metric_armed enable row level security;
revoke all on public.instructor_metric_daily, public.instructor_metric_salt,
  public.instructor_metric_seen, public.instructor_metric_armed
from public, anon, authenticated;

-- Track one metric and source for one listing. Returns without writing when the
-- metric is unarmed, the listing is unknown/inactive/unclaimed, the caller is on
-- the instructor's active team, or the per-visitor cap is reached.
create or replace function public.instructor_track(
  p_slug text,
  p_metric text,
  p_source text,
  p_client_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_utc_day date := (now() at time zone 'UTC')::date;
  v_day_salt bytea;
  v_fingerprint bytea;
  v_was_visited boolean;
  v_armed boolean;
  v_is_team boolean;
begin
  if p_metric is null or p_metric not in ('view', 'appearance', 'book_click') then
    raise exception 'Unknown instructor metric.' using errcode = '22023';
  end if;
  if p_source is null or p_source not in (
    'direct_or_unknown', 'directory', 'school_page', 'search_engine',
    'social', 'other_site', 'na'
  ) then
    raise exception 'Unknown instructor metric source.' using errcode = '22023';
  end if;
  if p_metric <> 'view' and p_source <> 'na' then
    raise exception 'Source must be na for appearance and click metrics.' using errcode = '22023';
  end if;

  select exists(select 1 from public.instructor_metric_armed where metric = p_metric) into v_armed;
  if not v_armed then return; end if;

  select id into v_id from public.instructors where slug = p_slug;
  if v_id is null then return; end if;

  select exists (
    select 1 from public.entity_members em
    where em.entity_kind = 'instructor' and em.entity_id = v_id
      and em.member_role in ('owner', 'manager', 'editor')
      and em.status = 'active'
      and em.user_id = auth.uid()
  ) into v_is_team;
  if v_is_team then return; end if;

  select salt into v_day_salt from public.instructor_metric_salt where day = v_utc_day;
  if not found then
    delete from public.instructor_metric_salt where day < v_utc_day;
    insert into public.instructor_metric_salt(day) values (v_utc_day) on conflict do nothing;
    select salt into v_day_salt from public.instructor_metric_salt where day = v_utc_day;
  end if;

  v_fingerprint := extensions.hmac(convert_to(v_id::text || ':' ||
    coalesce('member:' || auth.uid()::text, 'browser:' || p_client_id::text), 'UTF8'), v_day_salt, 'sha256');

  insert into public.instructor_metric_seen as seen (instructor_id, day, metric, visitor_hash, calls, visited)
  values (v_id, v_utc_day, p_metric, v_fingerprint, 1, false)
  on conflict (instructor_id, day, metric, visitor_hash) do update
    set calls = seen.calls + 1 where seen.calls < 50
  returning visited into v_was_visited;
  if not found then return; end if;

  if p_metric in ('view', 'appearance') then
    if v_was_visited then return; end if;
    update public.instructor_metric_seen
      set visited = true
      where instructor_id = v_id and day = v_utc_day and metric = p_metric and visitor_hash = v_fingerprint;
  end if;

  insert into public.instructor_metric_daily as daily (instructor_id, day, metric, source, count)
  values (v_id, v_utc_day, p_metric, p_source, 1)
  on conflict (instructor_id, day, metric, source) do update
    set count = daily.count + 1;
end $$;

-- Track a batch of appearances (slugs only, max 50, source always 'na').
create or replace function public.instructor_track_batch(
  p_slugs text[],
  p_source text,
  p_client_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_slug text;
begin
  if p_source is null or p_source <> 'na' then
    raise exception 'Batch appearances require source na.' using errcode = '22023';
  end if;
  if array_length(p_slugs, 1) > 50 then
    raise exception 'Batch appearances limited to 50 slugs.' using errcode = '22023';
  end if;
  foreach v_slug in array p_slugs loop
    perform public.instructor_track(v_slug, 'appearance', 'na', p_client_id);
  end loop;
end $$;

revoke all on function public.instructor_track(text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.instructor_track_batch(text[], text, uuid) from public, anon, authenticated;
grant execute on function public.instructor_track(text, text, text, uuid) to anon, authenticated;
grant execute on function public.instructor_track_batch(text[], text, uuid) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
