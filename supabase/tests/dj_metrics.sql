\set ON_ERROR_STOP on
begin;
do $$
declare
  dj uuid := gen_random_uuid(); owner_id uuid := gen_random_uuid(); browser_id uuid := gen_random_uuid();
  slug text := 'metrics-' || dj; today date := (now() at time zone 'UTC')::date;
begin
  insert into auth.users(id,email) values (owner_id, owner_id || '@example.test');
  insert into public.djs(id,name,slug,status) values (dj,'Metrics DJ',slug,'active');
  insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values ('dj',dj,owner_id,'owner','active');
  insert into public.dj_metric_salt(day) values (today-1);
  insert into public.dj_visit_seen values (dj,today-1,'\x00',1,true);
  set local role anon;
  perform public.dj_track(slug,'visit',browser_id);
  perform public.dj_track(slug,'visit',browser_id);
  perform public.dj_track(slug,'music_play',browser_id);
  perform public.dj_track(slug,'share',browser_id);
  for i in 1..47 loop perform public.dj_track(slug,'event_click',browser_id); end loop;
  begin
    perform count(*) from public.dj_visit_seen;
    raise exception 'visitor records exposed';
  exception when insufficient_privilege then null;
  end;
  reset role;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated')::text,true);
  set local role authenticated;
  perform public.dj_track(slug,'visit',browser_id);
  reset role;
  if (select jsonb_object_agg(metric,count) from public.dj_metric_daily where dj_id=dj)
      is distinct from '{"visit":1,"music_play":1,"share":1,"event_click":46}'::jsonb then
    raise exception 'unexpected metric totals';
  end if;
  if not exists(select 1 from public.dj_visit_seen where dj_id=dj and day=today and calls=50 and octet_length(visitor_hash)=32)
    or exists(select 1 from public.dj_visit_seen where day<today) then raise exception 'hash, cap or eviction failed'; end if;
  if exists(select 1 from information_schema.columns where table_schema='public'
    and table_name in ('dj_metric_daily','dj_visit_seen') and column_name in ('user_id','ip','client_id')) then
    raise exception 'raw visitor identifier column';
  end if;
  insert into public.dj_metric_salt(day) values (today-1);
  insert into public.dj_visit_seen values (dj,today-1,'\x00',1,true);
  perform public.run_followed_dj_notifications();
  if exists(select 1 from public.dj_visit_seen where day<today) then raise exception 'daily purge failed'; end if;
end $$;
rollback;
