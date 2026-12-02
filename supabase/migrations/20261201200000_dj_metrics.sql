begin;

create table public.dj_metric_daily (
  dj_id uuid not null references public.djs(id) on delete cascade,
  day date not null,
  metric text not null check (metric in ('visit','music_play','share','event_click')),
  count integer not null check (count > 0),
  primary key (dj_id,day,metric)
);
create table public.dj_metric_salt (
  day date primary key,
  salt bytea not null default extensions.gen_random_bytes(32)
);
create table public.dj_visit_seen (
  dj_id uuid not null references public.djs(id) on delete cascade,
  day date not null references public.dj_metric_salt(day) on delete cascade,
  visitor_hash bytea not null,
  calls integer not null check (calls between 1 and 50),
  visited boolean not null,
  primary key (dj_id,day,visitor_hash)
);
create index dj_visit_seen_day_idx on public.dj_visit_seen(day);
alter table public.dj_metric_daily enable row level security;
alter table public.dj_metric_salt enable row level security;
alter table public.dj_visit_seen enable row level security;
revoke all on public.dj_metric_daily, public.dj_metric_salt, public.dj_visit_seen from public, anon, authenticated;

create function public.dj_track(p_slug text, p_metric text, p_client_id uuid default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  d uuid;
  member uuid := auth.uid();
  utc_day date := (now() at time zone 'UTC')::date;
  day_salt bytea;
  fingerprint bytea;
  was_visited boolean;
begin
  if p_metric is null or p_metric not in ('visit','music_play','share','event_click') then
    raise exception 'Unknown DJ metric.' using errcode = '22023';
  end if;
  if member is null and p_client_id is null then return; end if;
  select id into d from public.djs where slug = p_slug and status = 'active';
  if d is null or (member is not null and public.dj_owner_id(d) = member) then return; end if;

  select salt into day_salt from public.dj_metric_salt where day = utc_day;
  if not found then
    delete from public.dj_metric_salt where day < utc_day;
    insert into public.dj_metric_salt(day) values (utc_day) on conflict do nothing;
    select salt into day_salt from public.dj_metric_salt where day = utc_day;
  end if;
  fingerprint := extensions.hmac(convert_to(d::text || ':' ||
    coalesce('member:' || member::text, 'browser:' || p_client_id::text), 'UTF8'), day_salt, 'sha256');
  insert into public.dj_visit_seen as seen(dj_id,day,visitor_hash,calls,visited)
  values (d,utc_day,fingerprint,1,false)
  on conflict (dj_id,day,visitor_hash) do update set calls = seen.calls + 1 where seen.calls < 50
  returning visited into was_visited;
  if not found or (p_metric = 'visit' and was_visited) then return; end if;
  if p_metric = 'visit' then
    update public.dj_visit_seen set visited = true where dj_id = d and day = utc_day and visitor_hash = fingerprint;
  end if;
  insert into public.dj_metric_daily as daily(dj_id,day,metric,count) values (d,utc_day,p_metric,1)
  on conflict (dj_id,day,metric) do update set count = daily.count + 1;
end $$;

-- Reuse the daily notification job to expire identifiers even when nobody visits.
do $$
declare fn text := pg_get_functiondef('public.run_followed_dj_notifications()'::regprocedure);
  needle text := 'perform public.notifications_cleanup();';
begin
  if (length(fn) - length(replace(fn, needle, ''))) / length(needle) <> 1 then
    raise exception 'Unexpected daily notification job';
  end if;
  execute replace(fn, needle, needle || E'\n  delete from public.dj_metric_salt where day < (now() at time zone ''UTC'')::date;');
end $$;

revoke all on function public.dj_track(text,text,uuid) from public, anon, authenticated;
grant execute on function public.dj_track(text,text,uuid) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
