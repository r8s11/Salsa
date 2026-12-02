\set ON_ERROR_STOP on
begin;
do $$
declare
  member uuid := gen_random_uuid(); muted uuid := gen_random_uuid();
  dj uuid := gen_random_uuid(); gig uuid := gen_random_uuid(); recurring uuid := gen_random_uuid();
  tag text := left(dj::text, 8); digest jsonb;
begin
  insert into auth.users(id,email,email_confirmed_at) values
    (member, member || '@example.test', now()), (muted, muted || '@example.test', now());
  insert into public.djs(id,name,slug,status) values (dj, 'Night DJ ' || tag, 'night-dj-' || tag, 'active');
  insert into public.dj_follows(dj_id,user_id) values (dj,member),(dj,muted);
  insert into public.member_dj_blocks(dj_id,user_id) values (dj,muted);
  insert into public.events(id,title,city,event_date,status,event_type,location,recurrence) values
    (gig,'Upcoming '||tag,'boston',now()+interval '1 day','approved','social','Test hall',null),
    (recurring,'Weekly '||tag,'boston',now()-interval '6 days','approved','social','Test hall','weekly');
  insert into public.event_djs(event_id,dj_id) values (gig,dj),(recurring,dj);
  set local role service_role;
  if public.run_followed_dj_notifications() <> 2 then raise exception 'expected two nights'; end if;
  if public.run_followed_dj_notifications() <> 0 then raise exception 'duplicate notifications'; end if;
  digest := public.member_digest_events_for_member('new-york-city', now(), now()+interval '7 days', member);
  if jsonb_array_length(digest) <> 2 or not digest @> '[{"followedDj":true}]' then raise exception 'followed nights absent from digest'; end if;
  digest := public.member_digest_events_for_member('boston', now(), now()+interval '7 days', member);
  if jsonb_array_length(digest) <> 2 then raise exception 'city and followed picks duplicated'; end if;
  digest := public.member_digest_events_for_member('new-york-city', now(), now()+interval '7 days', muted);
  if digest <> '[]' then raise exception 'muted DJ appeared in followed picks'; end if;
  reset role;
  if exists(select 1 from public.notifications where user_id=muted) then raise exception 'muted DJ notified'; end if;
  set local role authenticated;
  begin
    perform public.run_followed_dj_notifications();
    raise exception 'member ran daily job';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
