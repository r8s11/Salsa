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
 dj uuid:=gen_random_uuid(); orphan_dj uuid:=gen_random_uuid();
 owner_u uuid:=gen_random_uuid(); pub_u uuid:=gen_random_uuid(); priv_u uuid:=gen_random_uuid();
 late_u uuid:=gen_random_uuid(); blocked_u uuid:=gen_random_uuid(); writer_u uuid:=gen_random_uuid();
 old_read uuid:=gen_random_uuid(); old_unread uuid:=gen_random_uuid(); new_read uuid:=gen_random_uuid();
 list jsonb; res jsonb; first_id uuid; n int;
 email_key text:=repeat('c',64);
begin
 insert into auth.users(id,email,email_confirmed_at)
   select id,id||'@private.example',now() from unnest(array[owner_u,pub_u,priv_u,late_u,blocked_u,writer_u]) id;
 update public.profiles set onboarding_completed_at=now() where id=any(array[owner_u,pub_u,priv_u,late_u,blocked_u,writer_u]);
 update public.profiles set public_profile=true, username='pub'||tag where id=pub_u;
 update public.profiles set public_profile=false where id=priv_u;
 insert into public.djs(id,name,slug,status,booking_inquiries_enabled) values
   (dj,'Notify '||tag,'nt-'||tag,'active',true),(orphan_dj,'Orphan '||tag,'nto-'||tag,'active',true);
 insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values ('dj',dj,owner_u,'owner','active');
 insert into public.dj_blocks(dj_id,user_id) values (dj,blocked_u);

 -- Followers collapse into one unread row per owner per day; private actors stay unnamed.
 set local role authenticated;
 perform pg_temp.actor(pub_u); perform public.dj_follow(dj); perform public.dj_follow(dj); perform public.dj_follow(orphan_dj);
 perform pg_temp.actor(priv_u); perform public.dj_follow(dj);
 perform pg_temp.actor(blocked_u); perform public.dj_follow(dj);
 perform pg_temp.actor(owner_u);
 list:=public.my_notifications(20,null);
 perform pg_temp.check(jsonb_array_length(list)=1 and list->0->>'type'='dj_new_follower' and (list->0->>'count')::int=2,'one follower row with count 2');
 perform pg_temp.check(list->0->'actor'='null'::jsonb and list->0->'dj'->>'slug'='nt-'||tag,'latest private actor hidden, DJ linked');
 perform pg_temp.check(public.my_unread_notification_count()=1,'unread count 1');
 first_id:=(list->0->>'id')::uuid;
 perform pg_temp.check(public.mark_notifications_read(array[first_id],false)=1,'marked read');
 perform pg_temp.check(public.my_unread_notification_count()=0,'unread count 0 after read');
 perform pg_temp.actor(late_u); perform public.dj_follow(dj);
 perform pg_temp.actor(pub_u); perform public.dj_unfollow(dj); perform public.dj_follow(dj);
 perform pg_temp.actor(owner_u);
 list:=public.my_notifications(20,null);
 perform pg_temp.check(jsonb_array_length(list)=2 and (select count(*) from jsonb_array_elements(list) x
   where x->>'read_at' is null and (x->>'count')::int=2 and x->'actor'->>'slug'='pub'||tag)=1,'after read a new unread row starts; public actor named');
 reset role;
 perform pg_temp.check((select count(*) from public.notifications where user_id<>owner_u and dj_id in (dj,orphan_dj))=0,'unowned DJ and blocked follow notify nobody');

 -- Guestbook comments: one row each, with the awaiting-approval variant read live.
 set local role authenticated;
 perform pg_temp.actor(writer_u); perform public.dj_guestbook_post(dj,'Great set last night');
 perform pg_temp.actor(blocked_u); perform public.dj_guestbook_post(dj,'Blocked comment');
 perform pg_temp.actor(owner_u); perform public.dj_guestbook_post(dj,'Thanks all');
 perform public.dj_guestbook_settings_save(dj,true,true);
 perform pg_temp.actor(pub_u); perform public.dj_guestbook_post(dj,'Please play more bomba');
 reset role;
 select id into first_id from public.dj_guestbook_comments where dj_id=dj and author_id=pub_u;
 set local role authenticated;
 perform pg_temp.actor(owner_u);
 list:=public.my_notifications(20,null);
 perform pg_temp.check((select count(*) from jsonb_array_elements(list) x where x->>'type'='dj_guestbook_comment')=2,'two comment rows, none for blocked or owner');
 perform pg_temp.check((select x->>'awaiting_approval' from jsonb_array_elements(list) x where x->>'subject_id'=first_id::text)='true','pending variant');
 perform public.dj_guestbook_moderate(first_id,'approve');
 perform pg_temp.check((select x->>'awaiting_approval' from jsonb_array_elements(public.my_notifications(20,null)) x where x->>'subject_id'=first_id::text)='false','approved comment no longer pending');
 reset role;

 -- Booking inquiry: one row, no actor; a repeat inquiry adds nothing.
 set local role service_role;
 res:=public.dj_booking_inquiry_submit('nt-'||tag,'Ana','ana@example.com',null,current_date+30,'Bronx','social','We would love to book you for our night.',repeat('d',64),email_key,null);
 perform public.dj_booking_inquiry_submit('nt-'||tag,'Ana','ana@example.com',null,current_date+30,'Bronx','social','We would love to book you for our night.',repeat('d',64),email_key,null);
 reset role;
 perform pg_temp.check((select count(*) from public.notifications where user_id=owner_u and type='dj_booking_inquiry'
   and subject_id=(res->>'inquiry_id')::uuid and actor_id is null)=1,'one booking row');

 -- Users read and mark only their own rows.
 set local role authenticated;
 perform pg_temp.actor(writer_u);
 perform pg_temp.check(public.my_notifications(20,null)='[]'::jsonb and public.my_unread_notification_count()=0,'other member sees nothing');
 perform pg_temp.check(public.mark_notifications_read(null,true)=0,'mark all touches only own rows');
 perform pg_temp.check(public.mark_notifications_read(array(select (x->>'id')::uuid from jsonb_array_elements(list) x),false)=0,'cannot mark owner rows');
 begin perform count(*) from public.notifications; raise exception 'table readable'; exception when insufficient_privilege then null; end;
 begin perform public.notifications_cleanup(); raise exception 'member ran cleanup'; exception when insufficient_privilege then null; end;
 begin perform public.my_notifications(0,null); raise exception 'bad limit'; exception when invalid_parameter_value then null; end;
 begin perform public.mark_notifications_read(null,false); raise exception 'no target'; exception when invalid_parameter_value then null; end;
 begin perform public.mark_notifications_read(array[first_id],true); raise exception 'both targets'; exception when invalid_parameter_value then null; end;
 perform pg_temp.actor(owner_u);
 n:=public.my_unread_notification_count();
 perform pg_temp.check(n=4 and public.mark_notifications_read(null,true)=n,'owner marks all');
 perform pg_temp.check(public.my_unread_notification_count()=0,'nothing unread after mark all');
 -- Every row here shares one transaction time, so paging must break ties by id.
 list:=public.my_notifications(50,null);
 res:=public.my_notifications(2,null);
 res:=res||public.my_notifications(50,(res->1->>'created_at')::timestamptz,(res->1->>'id')::uuid);
 perform pg_temp.check(jsonb_array_length(list)=5 and res=list,'paging by cursor returns every row once in order');
 reset role;
 set local role anon;
 begin perform public.my_unread_notification_count(); raise exception 'anon counted'; exception when insufficient_privilege then null; end;
 reset role;

 -- Cleanup deletes only read rows older than 90 days.
 insert into public.notifications(id,user_id,type,dj_id,created_at,read_at) values
   (old_read,owner_u,'dj_booking_inquiry',dj,now()-interval '100 days',now()-interval '99 days'),
   (old_unread,owner_u,'dj_booking_inquiry',dj,now()-interval '100 days',null),
   (new_read,owner_u,'dj_booking_inquiry',dj,now()-interval '10 days',now()-interval '9 days');
 set local role service_role;
 perform pg_temp.check(public.notifications_cleanup()>=1,'cleanup ran');
 reset role;
 perform pg_temp.check(not exists(select 1 from public.notifications where id=old_read)
   and exists(select 1 from public.notifications where id=old_unread)
   and exists(select 1 from public.notifications where id=new_read),'only old read rows removed');

 perform pg_temp.check(not exists(select 1 from information_schema.routine_privileges
   where routine_schema='public' and grantee in ('PUBLIC','anon')
     and routine_name in ('my_notifications','my_unread_notification_count','mark_notifications_read','notifications_cleanup',
                          'notify_dj_new_follower','notify_dj_guestbook_comment','notify_dj_booking_inquiry')),'no PUBLIC or anon execute');
end $$;
rollback;
\echo dj_notifications: all checks passed
