-- Run against a disposable migrated database. All fixtures roll back.
\set ON_ERROR_STOP on
begin;
create function pg_temp.actor(uid uuid) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated')::text,true)::text;
$$;
create function pg_temp.check(ok boolean, message text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAILED: %', message; end if; end $$;

do $$
declare
 tag text:=substr(md5(random()::text),1,8);
 dj uuid:=gen_random_uuid(); quiet_dj uuid:=gen_random_uuid();
 owner_u uuid:=gen_random_uuid(); quiet_u uuid:=gen_random_uuid();
 pub_u uuid:=gen_random_uuid(); priv_u uuid:=gen_random_uuid(); writer_u uuid:=gen_random_uuid();
 ids jsonb; c jsonb; e_id uuid; n int;
begin
 insert into auth.users(id,email,email_confirmed_at)
   select id,id||'@private.example',now() from unnest(array[owner_u,quiet_u,pub_u,priv_u,writer_u]) id;
 update public.profiles set onboarding_completed_at=now() where id=any(array[owner_u,quiet_u,pub_u,priv_u,writer_u]);
 update public.profiles set public_profile=true, username='pub'||tag where id=pub_u;
 update public.profiles set public_profile=false where id=priv_u;
 -- The owner opts in to both; the quiet owner keeps the defaults (off).
 update public.profiles set notification_prefs='{"email_dj_followers":true,"email_dj_comments":true,"weekly_digest":false}' where id=owner_u;
 insert into public.djs(id,name,slug,status) values (dj,'Mail '||tag,'ml-'||tag,'active'),(quiet_dj,'Quiet '||tag,'mq-'||tag,'active');
 insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values
   ('dj',dj,owner_u,'owner','active'),('dj',quiet_dj,quiet_u,'owner','active');

 -- Followers: one email per collapsed row, private actors unnamed, nothing for defaults.
 set local role authenticated;
 perform pg_temp.actor(priv_u); perform public.dj_follow(dj); perform public.dj_follow(quiet_dj);
 perform pg_temp.actor(pub_u); perform public.dj_follow(dj); perform public.dj_follow(quiet_dj);
 reset role;
 perform pg_temp.check((select count(*) from public.dj_notification_emails where recipient_id=owner_u and kind='dj_new_follower')=1,'one follower email per collapsed row');
 perform pg_temp.check((select facts->'actor_name' from public.dj_notification_emails where recipient_id=owner_u)='null'::jsonb,'first follower private, so unnamed');
 perform pg_temp.check(not exists(select 1 from public.dj_notification_emails where recipient_id=quiet_u),'default-off owner gets no email');

 -- Comments: queued with the awaiting-approval variant fixed at enqueue.
 set local role authenticated;
 perform pg_temp.actor(owner_u); perform public.dj_guestbook_settings_save(dj,true,true);
 perform pg_temp.actor(writer_u); perform public.dj_guestbook_post(dj,'Loved the set');
 reset role;
 perform pg_temp.check((select (facts->>'awaiting_approval')::boolean from public.dj_notification_emails where kind='dj_guestbook_comment' and recipient_id=owner_u),'pending comment email');

 -- Worker path as service_role: claim reads the address now, finish records the outcome.
 set local role service_role;
 ids:=public.dj_notification_emails_due(20);
 perform pg_temp.check(jsonb_array_length(ids)=2,'two emails due');
 c:=public.dj_notification_email_claim((select id from public.dj_notification_emails where kind='dj_new_follower' and recipient_id=owner_u));
 perform pg_temp.check(c->>'recipient_email'=owner_u||'@private.example' and c->>'idempotency_key' like 'dj-notification:%','claim returns address and key');
 perform pg_temp.check(public.dj_notification_email_claim((c->>'id')::uuid) is null,'a leased email cannot be claimed twice');
 perform pg_temp.check(public.dj_notification_email_finish((c->>'id')::uuid,(c->>'token')::uuid,'sent','prov-1',null),'finish sent');
 reset role;

 -- Turning the preference off before sending suppresses the queued comment email.
 update public.profiles set notification_prefs=notification_prefs||'{"email_dj_comments":false}' where id=owner_u;
 select id into e_id from public.dj_notification_emails where kind='dj_guestbook_comment' and recipient_id=owner_u;
 set local role service_role;
 perform pg_temp.check(public.dj_notification_email_allowed(e_id) is false,'allowed rechecks consent');
 perform pg_temp.check(public.dj_notification_email_claim(e_id) is null,'claim refuses an opted-out email');
 reset role;
 perform pg_temp.check((select status||'/'||failure from public.dj_notification_emails where id=e_id)='suppressed/superseded','opted-out email suppressed');

 -- Comments still queue while follower emails stay on; a read notification is not emailed.
 update public.profiles set notification_prefs=notification_prefs||'{"email_dj_comments":true}' where id=owner_u;
 set local role authenticated;
 perform pg_temp.actor(pub_u); perform public.dj_guestbook_post(dj,'See you Friday');
 perform pg_temp.actor(owner_u); perform public.mark_notifications_read(null,true);
 reset role;
 select id into e_id from public.dj_notification_emails where kind='dj_guestbook_comment' and status='pending' and recipient_id=owner_u;
 set local role service_role;
 perform pg_temp.check(public.dj_notification_email_claim(e_id) is null,'read notification is not emailed');
 reset role;

 -- Old unsent emails expire instead of going out late.
 update public.dj_notification_emails set status='pending',failure=null,completed_at=null,created_at=now()-interval '2 days' where id=e_id;
 set local role service_role;
 perform public.dj_notification_emails_due(20);
 reset role;
 perform pg_temp.check((select status||'/'||failure from public.dj_notification_emails where id=e_id)='failed/exhausted','stale email exhausted');

 -- Members and anon cannot read the outbox or run the worker functions.
 set local role authenticated;
 perform pg_temp.actor(owner_u);
 begin perform count(*) from public.dj_notification_emails; raise exception 'outbox readable'; exception when insufficient_privilege then null; end;
 begin perform public.dj_notification_emails_due(20); raise exception 'member ran due'; exception when insufficient_privilege then null; end;
 begin perform public.dj_notification_email_claim(e_id); raise exception 'member claimed'; exception when insufficient_privilege then null; end;
 reset role;
 set local role anon;
 begin perform public.dj_notification_email_allowed(e_id); raise exception 'anon checked'; exception when insufficient_privilege then null; end;
 reset role;
 perform pg_temp.check(not exists(select 1 from information_schema.routine_privileges
   where routine_schema='public' and grantee in ('PUBLIC','anon','authenticated')
     and routine_name like '%dj_notification_email%'),'no client execute');
end $$;
rollback;
\echo dj_notification_emails: all checks passed
