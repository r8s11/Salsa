-- Run against a disposable migrated database. All fixtures roll back.
\set ON_ERROR_STOP on
begin;
create function pg_temp.actor(uid uuid, platform text default 'user') returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated','app_metadata',jsonb_build_object('role',platform))::text,true)::text;
$$;
create function pg_temp.check(ok boolean, message text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAILED: %', message; end if; end $$;

do $$
declare
 tag text:=substr(md5(random()::text),1,8);
 dj uuid:=gen_random_uuid(); other_dj uuid:=gen_random_uuid(); venue uuid:=gen_random_uuid(); closed_venue uuid:=gen_random_uuid();
 owner_u uuid:=gen_random_uuid(); admin_u uuid:=gen_random_uuid(); editor_u uuid:=gen_random_uuid();
 gig uuid:=gen_random_uuid(); pending_gig uuid:=gen_random_uuid(); weekly_live uuid:=gen_random_uuid(); weekly_done uuid:=gen_random_uuid();
 salsa uuid; page jsonb; item jsonb; info jsonb; res jsonb; res_id uuid; inquiry jsonb; inq_id uuid; dir jsonb; i int;
 ip_key text:=repeat('a',64); email_key text:=repeat('b',64);
begin
 insert into auth.users(id,email,email_confirmed_at) select id,id||'@private.example',now() from unnest(array[owner_u,admin_u,editor_u]) id;
 update public.profiles set onboarding_completed_at=now() where id=any(array[owner_u,admin_u,editor_u]);
 insert into public.djs(id,name,slug,city,state_region,status,specialties) values
   (dj,'Phase Three '||tag,'p3-'||tag,'Bronx','NY','active',array['Salsa dura']),
   (other_dj,'Other '||tag,'p3o-'||tag,'Boston','MA','active','{}');
 insert into public.venues(id,name,slug,city,status,timezone) values
   (venue,'Gold Room '||tag,'gold-'||tag,'new-york-city','active','America/New_York'),
   (closed_venue,'Closed '||tag,'closed-'||tag,'new-york-city','archived',null);
 insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values
   ('dj',dj,owner_u,'owner','active'),('dj',dj,editor_u,'editor','active');
 select id into salsa from public.taxonomy_terms where slug='salsa';

 -- Performances: canonical links of approved events only.
 insert into public.events(id,title,city,event_date,status,event_type,venue_id,sublocation,location) values
   (gig,'Upcoming Gig '||tag,'new-york-city',now()+interval '3 days','approved','social',venue,'bronx','Gold Room'),
   (pending_gig,'Pending '||tag,'new-york-city',now()+interval '4 days','pending','social',venue,null,null),
   (weekly_live,'Weekly Live '||tag,'new-york-city',now()-interval '3 weeks'+interval '5 days','approved','class',venue,null,null),
   (weekly_done,'Weekly Done '||tag,'new-york-city',now()-interval '20 weeks','approved','social',venue,null,null);
 update public.events set recurrence='weekly' where id in (weekly_live,weekly_done);
 insert into public.event_taxonomy_terms(event_id,taxonomy_term_id) values (gig,salsa);
 for i in 1..12 loop
   insert into public.events(title,city,event_date,status,event_type) values ('Past '||i||' '||tag,'boston',now()-(i||' days')::interval,'approved','social');
 end loop;
 insert into public.event_djs(event_id,dj_id) select id,dj from public.events where title like 'Past % '||tag;
 insert into public.event_djs(event_id,dj_id) values (gig,dj),(pending_gig,dj),(weekly_live,dj),(weekly_done,dj);

 set local role anon;
 page:=public.public_dj_performances('p3-'||tag,'upcoming',10,0);
 perform pg_temp.check((page->>'total')::int=2,'upcoming = approved gig + live weekly, once each');
 perform pg_temp.check(page->'items'->0->>'id'=gig::text and page->'items'->1->>'id'=weekly_live::text,'upcoming order by next date');
 item:=page->'items'->0;
 perform pg_temp.check(item->'venue'->>'slug'='gold-'||tag and item->>'city_name'='New York City' and item->>'sublocation'='bronx'
   and item->>'venue_time_zone'='America/New_York' and item->'event_types'=to_jsonb(array['social']),'performance fields');
 perform pg_temp.check(page->'items'->1->>'recurrence'='weekly','weekly flagged');
 perform pg_temp.check(page::text not like '%Pending '||tag||'%','pending event hidden');
 page:=public.public_dj_performances('p3-'||tag,'past',5,5);
 perform pg_temp.check((page->>'total')::int=13 and jsonb_array_length(page->'items')=5,'past paginates, finished weekly included');
 perform pg_temp.check(page->'items'->0->>'title'='Past 6 '||tag,'past newest first, offset applied');
 perform pg_temp.check(public.public_dj_performances('missing-'||tag,'past',5,0) is null,'unknown DJ');
 begin perform public.public_dj_performances('p3-'||tag,'all',5,0); raise exception 'bad scope'; exception when invalid_parameter_value then null; end;
 reset role;

 -- Unlinking removes the gig; relinking restores it.
 delete from public.event_djs where event_id=gig and dj_id=dj;
 perform pg_temp.check((public.public_dj_performances('p3-'||tag,'upcoming',10,0)->>'total')::int=1,'unlinked gig removed');
 insert into public.event_djs(event_id,dj_id) values (gig,dj);
 perform pg_temp.check((public.public_dj_performances('p3-'||tag,'upcoming',10,0)->>'total')::int=2,'linked gig restored');

 -- Residencies: owner reports, editor refused, administrator verifies.
 perform pg_temp.actor(editor_u);
 set local role authenticated;
 begin perform public.dj_residencies_save(dj,jsonb_build_array(jsonb_build_object('venue_id',venue,'status','ongoing'))); raise exception 'editor saved'; exception when insufficient_privilege then null; end;
 perform pg_temp.actor(owner_u);
 begin perform public.dj_residencies_save(dj,jsonb_build_array(jsonb_build_object('venue_id',closed_venue,'status','ongoing'))); raise exception 'archived venue'; exception when invalid_parameter_value then null; end;
 begin perform public.dj_residencies_save(dj,jsonb_build_array(jsonb_build_object('venue_id',venue,'status','sometimes'))); raise exception 'bad status'; exception when invalid_parameter_value then null; end;
 begin perform public.dj_residencies_save(dj,jsonb_build_array(jsonb_build_object('venue_id',venue,'status','ongoing'),jsonb_build_object('venue_id',venue,'status','former'))); raise exception 'duplicate'; exception when invalid_parameter_value then null; end;
 res:=public.dj_residencies_save(dj,jsonb_build_array(jsonb_build_object('venue_id',venue,'status','ongoing','schedule_note','Thursdays')));
 res_id:=(res->0->>'id')::uuid;
 perform pg_temp.check((res->0->>'verified')::boolean=false,'owner entry is self-reported');
 begin perform public.admin_dj_residency_review(res_id,true,'Me'); raise exception 'owner verified'; exception when insufficient_privilege then null; end;
 perform pg_temp.actor(admin_u,'admin');
 begin perform public.admin_dj_residency_review(res_id,true,' '); raise exception 'no note'; exception when invalid_parameter_value then null; end;
 perform public.admin_dj_residency_review(res_id,true,'Venue manager confirmed by phone.');
 reset role;
 info:=public.public_entity_detail('dj','p3-'||tag);
 perform pg_temp.check((info->'dj_profile'->'residencies'->0->>'verified')::boolean and info->'dj_profile'->'residencies'->0->'venue'->>'slug'='gold-'||tag,'public verified residency');
 perform pg_temp.check((info->'dj_profile'->>'claimed')::boolean and not (info->'dj_profile'->>'booking_open')::boolean,'claimed, bookings closed by default');
 perform pg_temp.check((public.public_venue_resident_djs('gold-'||tag)->0->>'slug')='p3-'||tag,'venue lists resident DJ');
 perform pg_temp.check(exists(select 1 from public.audit_logs where action='dj_residency.verified' and target_id=dj and actor_id=admin_u),'verification audited');
 perform pg_temp.actor(owner_u);
 set local role authenticated;
 res:=public.dj_residencies_save(dj,jsonb_build_array(jsonb_build_object('id',res_id,'venue_id',venue,'status','ongoing','schedule_note','Thursdays')));
 perform pg_temp.check((res->0->>'verified')::boolean,'unchanged save keeps verification');
 res:=public.dj_residencies_save(dj,jsonb_build_array(jsonb_build_object('id',res_id,'venue_id',venue,'status','former','schedule_note','Thursdays')));
 perform pg_temp.check(not (res->0->>'verified')::boolean and res->0->>'id'=res_id::text,'owner change resets verification');

 -- Booking inquiries: opt-in, owner-only inbox, private recipient.
 begin perform public.dj_booking_inquiry_submit('p3-'||tag,'Ana','ana@example.test',null,current_date+30,'Bronx','social','Looking for a salsa DJ for our social night.',ip_key,email_key); raise exception 'browser submitted directly'; exception when insufficient_privilege then null; end;
 reset role;
 set local role service_role;
 perform pg_temp.check(public.dj_booking_inquiry_submit('p3-'||tag,'Ana','ana@example.test',null,current_date+30,'Bronx','social','Looking for a salsa DJ for our social night.',ip_key,email_key)->>'status'='unavailable','closed until owner opts in');
 reset role;
 perform pg_temp.actor(admin_u,'admin');
 set local role authenticated;
 begin perform public.dj_booking_settings_save(dj,true); raise exception 'admin opted in for DJ'; exception when insufficient_privilege then null; end;
 begin perform public.dj_booking_inbox(dj); raise exception 'admin read inbox'; exception when insufficient_privilege then null; end;
 perform pg_temp.actor(owner_u);
 perform public.dj_booking_settings_save(dj,true);
 reset role;
 set local role service_role;
 begin perform public.dj_booking_inquiry_submit('p3-'||tag,'Ana','ana@example.test',null,current_date-2,'Bronx','social','Looking for a salsa DJ for our social night.',ip_key,email_key); raise exception 'past date'; exception when invalid_parameter_value then null; end;
 begin perform public.dj_booking_inquiry_submit('p3-'||tag,'Ana','ana@example.test',null,current_date+30,'Bronx','rave','Looking for a salsa DJ for our social night.',ip_key,email_key); raise exception 'bad type'; exception when invalid_parameter_value then null; end;
 begin perform public.dj_booking_inquiry_submit('p3-'||tag,'Ana','ana@example.test',null,current_date+30,'Bronx','social','Too short',ip_key,email_key); raise exception 'short message'; exception when invalid_parameter_value then null; end;
 inquiry:=public.dj_booking_inquiry_submit('p3-'||tag,'Ana','ANA@example.test','Bronx Salsa Club',current_date+30,'Bronx','social','Looking for a salsa DJ for our social night.',ip_key,email_key);
 perform pg_temp.check(inquiry->>'status'='received' and (inquiry->>'deliver')::boolean and inquiry->>'recipient_email'=owner_u||'@private.example','recipient is the owner account');
 inq_id:=(inquiry->>'inquiry_id')::uuid;
 perform pg_temp.check(public.dj_booking_inquiry_delivery(inq_id,'sent','re_123'),'delivery recorded');
 perform pg_temp.check(public.dj_booking_inquiry_delivery(inq_id,'failed',null) is null,'delivery recorded once');
 inquiry:=public.dj_booking_inquiry_submit('p3-'||tag,'Ana','ana@example.test',null,current_date+30,'Bronx','social','Looking for a salsa DJ for our social night.',ip_key,email_key);
 perform pg_temp.check(inquiry->>'status'='received' and not (inquiry->>'deliver')::boolean,'repeat acknowledged without email');
 for i in 1..3 loop
   inquiry:=public.dj_booking_inquiry_submit('p3-'||tag,'Bot','bot'||i||'@example.test',null,current_date+30,'Bronx','social','Looking for a salsa DJ for our social night.',ip_key,repeat(i::text,64));
 end loop;
 perform pg_temp.check(inquiry->>'status'='rate_limited' and (inquiry->>'retry_after')::int between 1 and 600,'ip rate limit');
 reset role;
 info:=public.public_entity_detail('dj','p3-'||tag);
 perform pg_temp.check((info->'dj_profile'->>'booking_open')::boolean and info::text not like '%@private.example%' and info::text not like '%ana@example.test%','public projection stays private');
 perform pg_temp.actor(editor_u);
 set local role authenticated;
 begin perform public.dj_booking_inbox(dj); raise exception 'editor read inbox'; exception when insufficient_privilege then null; end;
 begin perform public.dj_booking_inquiry_update(inq_id,'archived'); raise exception 'editor updated'; exception when insufficient_privilege then null; end;
 perform pg_temp.actor(owner_u);
 inquiry:=public.dj_booking_inbox(dj);
 perform pg_temp.check((inquiry->>'enabled')::boolean and jsonb_array_length(inquiry->'items')=3 and inquiry::text like '%ana@example.test%','owner inbox');
 perform public.dj_booking_inquiry_update(inq_id,'replied');
 perform pg_temp.check(exists(select 1 from jsonb_array_elements(public.dj_booking_inbox(dj)->'items') x where x->>'id'=inq_id::text and x->>'status'='replied'),'status updated');
 perform public.dj_booking_inquiry_update(inq_id,null,true);
 perform pg_temp.check(jsonb_array_length(public.dj_booking_inbox(dj)->'items')=2,'inquiry deleted');
 reset role;
 update public.entity_members set status='removed' where entity_kind='dj' and entity_id=dj and user_id=owner_u;
 perform pg_temp.check(not (public.public_entity_detail('dj','p3-'||tag)->'dj_profile'->>'booking_open')::boolean,'no owner, no booking');
 set local role service_role;
 perform pg_temp.check(public.dj_booking_inquiry_submit('p3-'||tag,'Ana','late@example.test',null,current_date+30,'Bronx','social','Looking for a salsa DJ for our social night.',repeat('c',64),repeat('d',64))->>'status'='unavailable','revoked owner gets nothing');
 reset role;
 update public.entity_members set status='active' where entity_kind='dj' and entity_id=dj and user_id=owner_u;

 -- Directory filters, anonymous.
 set local role anon;
 dir:=public.public_dj_directory('', 'new-york-city', null, null, false, null, 24, 0);
 perform pg_temp.check(dir::text like '%p3-'||tag||'%' and dir::text not like '%p3o-'||tag||'%','metro filter');
 dir:=public.public_dj_directory(tag, null, 'bronx', 'salsa', true, true, 24, 0);
 perform pg_temp.check((dir->>'total')::int=1 and dir->'items'->0->>'borough'='bronx' and (dir->'items'->0->>'claimed')::boolean
   and dir->'items'->0->'next_gig'->>'id'=gig::text and dir->'items'->0->'genres' ? 'Salsa','borough, genre, upcoming, claimed');
 dir:=public.public_dj_directory(tag, null, null, null, false, false, 24, 0);
 perform pg_temp.check((dir->>'total')::int=1 and dir->'items'->0->>'slug'='p3o-'||tag,'unclaimed filter');
 dir:=public.public_dj_directory(tag, null, null, null, true, null, 24, 0);
 perform pg_temp.check((dir->>'total')::int=1,'upcoming filter drops DJ without gigs');
 perform pg_temp.check(public.public_dj_directory('', null, null, null, false, null, 50, 0)::text not like '%@private.example%','no private email');
 begin perform public.public_dj_directory('', null, 'hoboken', null, false, null, 24, 0); raise exception 'bad borough'; exception when invalid_parameter_value then null; end;
 begin perform public.dj_residencies_save(dj,'[]'); raise exception 'anon saved'; exception when insufficient_privilege then null; end;
 reset role;
end $$;
rollback;
