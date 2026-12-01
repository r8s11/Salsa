-- Local migrated database only. All fixtures roll back.
-- psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/dj_profile_phase1.sql
\set ON_ERROR_STOP on
begin;
create schema dp_test;
create function dp_test.ok(value boolean, label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'FAILED: %',label; end if; end $$;
create function dp_test.run(uid uuid, statement text, client text default 'authenticated') returns jsonb language plpgsql as $$
declare result jsonb;
begin
 perform set_config('request.jwt.claims', jsonb_build_object('sub',uid,'role',client,'app_metadata',jsonb_build_object('role','user'))::text,true);
 execute format('set local role %I',client);
 execute statement into result;
 reset role;
 return result;
end $$;
create function dp_test.fails(uid uuid, statement text, expected text, message text default null, client text default 'authenticated') returns void language plpgsql as $$
declare s text; m text;
begin
 begin perform dp_test.run(uid,statement,client);
 exception when others then
  reset role;
  get stacked diagnostics s=returned_sqlstate,m=message_text;
  if s=expected and (message is null or m=message) then return; end if;
  raise exception 'Unexpected failure: % % (wanted % %)',s,m,expected,message;
 end;
 raise exception 'Expected failure % for %',expected,statement;
end $$;
create function dp_test.save(id uuid, payload jsonb) returns text language sql as
$$ select format('select to_jsonb(public.entity_profile_save(%L,%L,%L::jsonb))','dj',id,payload) $$;
create function dp_test.top7(id uuid, items jsonb) returns text language sql as
$$ select format('select to_jsonb(public.dj_top_friends_save(%L,%L::jsonb))',id,items) $$;
create function dp_test.detail(slug text) returns jsonb language sql as
$$ select dp_test.run(null,format('select public.public_entity_detail(%L,%L)','dj',slug),'anon') $$;
create function dp_test.positions(d jsonb) returns int[] language sql as
$$ select coalesce(array_agg((x->>'position')::int order by n),'{}') from jsonb_array_elements(d->'dj_profile'->'top_friends') with ordinality t(x,n) $$;

do $$
declare
 owner_u uuid:=gen_random_uuid(); manager_u uuid:=gen_random_uuid(); editor_u uuid:=gen_random_uuid(); stranger uuid:=gen_random_uuid();
 fan uuid:=gen_random_uuid(); private_fan uuid:=gen_random_uuid(); banned_fan uuid:=gen_random_uuid();
 dj uuid:=gen_random_uuid(); legacy uuid:=gen_random_uuid(); other_dj uuid:=gen_random_uuid(); archived_dj uuid:=gen_random_uuid();
 artist uuid:=gen_random_uuid(); inst uuid:=gen_random_uuid(); school uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); venue uuid:=gen_random_uuid();
 tag text:=substr(replace(gen_random_uuid()::text,'-',''),1,10); row jsonb; d jsonb; u text;
 sp text:='https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';
 mx text:='https://www.mixcloud.com/dj-luz/friday-social-live/';
 bc text:='https://dj-luz.bandcamp.com/album/salsa-dura-vol-1';
 sc text:='https://soundcloud.com/dj-luz/live-set';
 all_kinds jsonb;
begin
 insert into auth.users(id,email,email_confirmed_at) select x,x||'@example.test',now()
   from unnest(array[owner_u,manager_u,editor_u,stranger,fan,private_fan,banned_fan]) x;
 update public.profiles set onboarding_completed_at=now() where id in (owner_u,manager_u,editor_u,stranger,fan,private_fan,banned_fan);
 update public.profiles set username='fan_'||tag, display_name='Marisol P' where id=fan;
 update public.profiles set username='quiet_'||tag, public_profile=false where id=private_fan;
 update public.profiles set username='gone_'||tag where id=banned_fan;
 update public.profiles set status='suspended' where id=banned_fan;

 insert into public.djs(id,name,slug,city,status,description,website,music_url) values
  (dj,'DJ Luz','dj-luz-'||tag,'boston','active','About me','https://luz.example',null),
  (legacy,'DJ Legacy','dj-legacy-'||tag,'boston','active','Old bio','https://legacy.example',sp),
  (other_dj,'Kiko Mambo '||tag,'kiko-'||tag,'boston','active',null,null,null),
  (archived_dj,'Archived Mambo '||tag,'arch-'||tag,'boston','archived',null,null,null);
 insert into public.artists(id,name,slug,roles,status) values (artist,'Orquesta Mambo '||tag,'orq-'||tag,array['band'],'active');
 insert into public.instructors(id,name,slug,city,status) values (inst,'Teacher Mambo '||tag,'inst-'||tag,'boston','active');
 insert into public.schools(id,name,slug,city,status) values (school,'Casa Mambo '||tag,'casa-'||tag,'boston','active');
 insert into public.organizers(id,name,slug,status) values (org,'Nights Mambo '||tag,'mn-'||tag,'active');
 insert into public.venues(id,name,slug,city,status) values (venue,'Havana Mambo '||tag,'hav-'||tag,'boston','active');
 insert into public.entity_members(entity_kind,entity_id,user_id,member_role) values
  ('dj',dj,owner_u,'owner'),('dj',dj,manager_u,'manager'),('dj',dj,editor_u,'editor');

 -- existing records stay intact; the old featured link becomes slot one
 perform dp_test.ok((select music_links='{}' and specialties='{}' and social_links='{}'::jsonb and tagline is null from public.djs where id=dj),'new columns default empty');
 update public.djs set music_url=sc where id=legacy;
 perform dp_test.ok((select music_links=array[sc] and description='Old bio' and website='https://legacy.example' from public.djs where id=legacy),'legacy music_url write keeps one slot and other fields');

 -- Existing image URLs remain valid when unchanged; new photos go through the processor.
 update public.djs set cover_image_url='https://img.example/cover.jpg' where id=dj;
 perform dp_test.run(owner_u,dp_test.save(dj,jsonb_build_object(
   'tagline','  Pumped for Friday  ','cover_image_url','https://img.example/cover.jpg',
   'specialties',jsonb_build_array('Salsa dura',' Bachata ','','Mambo'),
   'influences','Eddie Palmieri','interests','Vinyl digging',
   'social_links',jsonb_build_object('facebook','https://www.facebook.com/dj.luz.nyc','tiktok','https://www.tiktok.com/@djluz','mixcloud','https://www.mixcloud.com/dj-luz/','bandcamp',''),
   'music_links',jsonb_build_array(mx,sp,bc))));
 perform dp_test.ok((select tagline='Pumped for Friday' and specialties=array['Salsa dura','Bachata','Mambo'] and social_links=jsonb_build_object('facebook','https://www.facebook.com/dj.luz.nyc','tiktok','https://www.tiktok.com/@djluz','mixcloud','https://www.mixcloud.com/dj-luz/')
   and music_links=array[mx,sp,bc] and music_url=mx and description='About me' from public.djs where id=dj),'owner save normalizes and keeps other fields');
 perform dp_test.fails(manager_u,dp_test.save(dj,'{"tagline":"Not allowed"}'),'42501');
 perform dp_test.fails(manager_u,dp_test.top7(dj,'[]'),'42501');
 perform dp_test.run(owner_u,dp_test.save(dj,'{"tagline":"Booking spring dates"}'));
 perform dp_test.fails(editor_u,dp_test.save(dj,'{"tagline":"x"}'),'42501');
 perform dp_test.fails(stranger,dp_test.save(dj,'{"tagline":"x"}'),'42501');
 perform dp_test.fails(null,dp_test.save(dj,'{"tagline":"x"}'),'42501');

 -- readable refusals; the stored row is untouched after each
 perform dp_test.fails(owner_u,dp_test.save(dj,jsonb_build_object('tagline',repeat('a',141))),'22023','Status must be one line of 140 characters or fewer.');
 perform dp_test.fails(owner_u,dp_test.save(dj,jsonb_build_object('tagline',E'two\nlines')),'22023','Status must be one line of 140 characters or fewer.');
 perform dp_test.fails(owner_u,dp_test.save(dj,'{"cover_image_url":"http://img.example/c.jpg"}'),'22023','Cover image must be a full https:// link.');
 perform dp_test.fails(owner_u,dp_test.save(dj,'{"cover_image_url":"javascript:alert(1)"}'),'22023','Cover image must be a full https:// link.');
 foreach u in array array['["a","A"]','["1","2","3","4","5","6","7","8","9"]','"Salsa"','[1]',jsonb_build_array(repeat('a',41))::text] loop
  perform dp_test.fails(owner_u,dp_test.save(dj,jsonb_build_object('specialties',u::jsonb)),'22023','List up to 8 specialties, each 40 characters or fewer, without repeats.');
 end loop;
 perform dp_test.fails(owner_u,dp_test.save(dj,jsonb_build_object('influences',repeat('a',1001))),'22023','Influences must be 1,000 characters or fewer.');
 perform dp_test.fails(owner_u,dp_test.save(dj,jsonb_build_object('interests',repeat('a',1001))),'22023','Interests must be 1,000 characters or fewer.');
 foreach u in array array['{"myspace":"https://myspace.com/x"}','{"facebook":"https://evil.example/x"}','{"tiktok":"https://www.tiktok.com/djluz"}',
   '{"youtube":"javascript:alert(1)"}','{"spotify":"https://open.spotify.com.evil.example/artist/x"}','{"bandcamp":"https://dj.bandcamp.com/album/x"}',
   '{"soundcloud":5}','["https://soundcloud.com/x"]','{"facebook":"<iframe src=x>"}'] loop
  perform dp_test.fails(owner_u,dp_test.save(dj,jsonb_build_object('social_links',u::jsonb)),'22023','Social links must be profile links on Facebook, TikTok, YouTube, SoundCloud, Mixcloud, Spotify, Apple Music or Bandcamp.');
 end loop;
 foreach u in array array[
   jsonb_build_array(sp,sp)::text, jsonb_build_array(sp,mx,bc,sc,'https://youtu.be/dQw4w9WgXcQ','https://music.apple.com/us/album/x/123','https://open.spotify.com/album/'||repeat('B',22))::text,
   '["<iframe src=\"https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC\"></iframe>"]','["https://www.mixcloud.com/dj-luz/"]',
   '["https://www.mixcloud.com/dj-luz/show"]','["https://bandcamp.com/album/x"]','["https://evil.bandcamp.com.example/album/x"]','"'||sp||'"','[5]'] loop
  perform dp_test.fails(owner_u,dp_test.save(dj,jsonb_build_object('music_links',u::jsonb)),'22023','Add up to 6 music links from Spotify, SoundCloud, Apple Music, YouTube, Mixcloud or Bandcamp, each once.');
 end loop;
 perform dp_test.ok((select tagline='Booking spring dates' and specialties=array['Salsa dura','Bachata','Mambo'] and music_links=array[mx,sp,bc] from public.djs where id=dj),'refusals leave the stored row');
 begin update public.djs set music_links=array[sp,sp] where id=dj; raise exception 'constraint missed duplicate music links';
 exception when check_violation then null; end;
 begin update public.djs set social_links='{"x":"https://x.com/a"}' where id=dj; raise exception 'constraint missed unknown network';
 exception when check_violation then null; end;

 -- legacy single-link editor replaces slot one only; clearing it shifts the rest up
 perform dp_test.run(owner_u,format('select to_jsonb(public.entity_profile_save(%L,%L,%L::jsonb))','dj',dj,jsonb_build_object('music_url',sc)));
 perform dp_test.ok((select music_links=array[sc,sp,bc] and music_url=sc from public.djs where id=dj),'legacy music_url replaces first slot');
 perform dp_test.run(owner_u,dp_test.save(dj,jsonb_build_object('music_url',sp)));
 perform dp_test.ok((select music_links=array[sp,bc] from public.djs where id=dj),'legacy write of a later link moves it first once');
 perform dp_test.run(owner_u,dp_test.save(dj,'{"music_url":null}'));
 perform dp_test.ok((select music_links=array[bc] and music_url=bc from public.djs where id=dj),'legacy clear shifts up');
 perform dp_test.run(owner_u,dp_test.save(dj,jsonb_build_object('music_links',jsonb_build_array(mx,sp,bc))));
 perform dp_test.run(owner_u,dp_test.save(dj,'{"music_links":[]}'));
 perform dp_test.ok((select music_links='{}' and music_url is null from public.djs where id=dj),'empty list clears both');
 perform dp_test.run(owner_u,dp_test.save(dj,jsonb_build_object('music_links',jsonb_build_array(mx,sp,bc))));

 -- Top 7: every kind, sparse positions, order preserved
 all_kinds:=jsonb_build_array(
   jsonb_build_object('position',7,'kind','venue','id',venue),
   jsonb_build_object('position',1,'kind','dj','id',other_dj),
   jsonb_build_object('position',2,'kind','artist','id',artist),
   jsonb_build_object('position',3,'kind','instructor','id',inst),
   jsonb_build_object('position',4,'kind','school','id',school),
   jsonb_build_object('position',6,'kind','member','username',upper('fan_'||tag)),
   jsonb_build_object('position',5,'kind','organizer','id',org));
 perform dp_test.run(owner_u,dp_test.top7(dj,all_kinds));
 perform dp_test.ok((select count(*)=7 from public.dj_top_friends where dj_id=dj),'seven picks saved');
 d:=dp_test.detail('dj-luz-'||tag);
 perform dp_test.ok(dp_test.positions(d)=array[1,2,3,4,5,6,7],'public order by position');
 perform dp_test.ok((select array_agg(x->>'kind' order by (x->>'position')::int) from jsonb_array_elements(d->'dj_profile'->'top_friends') x)=array['dj','artist','instructor','school','organizer','member','venue'],'kinds preserved');
 row:=(select x from jsonb_array_elements(d->'dj_profile'->'top_friends') x where x->>'kind'='member');
 perform dp_test.ok(row=jsonb_build_object('position',6,'kind','member','name','Marisol P','slug','fan_'||tag,'image_url',null),'member card exposes only public fields');
 perform dp_test.ok((select bool_and(x ? 'name' and x ? 'slug' and x ? 'image_url' and not x ? 'email' and not x ? 'user_id') from jsonb_array_elements(d->'dj_profile'->'top_friends') x),'cards are allowlisted');
 perform dp_test.ok(d->'dj_profile'->>'tagline'='Booking spring dates' and d->'dj_profile'->'music_links'=jsonb_build_array(mx,sp,bc)
   and d->'dj_profile'->'specialties'=jsonb_build_array('Salsa dura','Bachata','Mambo'),'public profile extras');
 perform dp_test.ok(d->'entity'->>'music_url'=mx,'public ref keeps music_url as first link');

 perform dp_test.run(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position',3,'kind','artist','id',artist),jsonb_build_object('position',7,'kind','dj','id',other_dj))));
 perform dp_test.ok(dp_test.positions(dp_test.detail('dj-luz-'||tag))=array[3,7],'empty positions allowed; owner replaces whole list');

 -- refusals keep the saved list
 perform dp_test.fails(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position',1,'kind','dj','id',other_dj),jsonb_build_object('position',2,'kind','dj','id',other_dj))),'23505','Each position and each profile can appear only once in your Top 7.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position',1,'kind','dj','id',other_dj),jsonb_build_object('position',1,'kind','venue','id',venue))),'23505','Each position and each profile can appear only once in your Top 7.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position',8,'kind','venue','id',venue))),'22023','Each Top 7 pick needs a position from 1 to 7.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position',0,'kind','venue','id',venue))),'22023','Each Top 7 pick needs a position from 1 to 7.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position','1.5','kind','venue','id',venue))),'22023','Each Top 7 pick needs a position from 1 to 7.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position',1,'kind','dj','id',dj))),'22023','Your own profile cannot be in your Top 7.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position',1,'kind','dj','id',archived_dj))),'22023','Pick #1 is not a public Salsa Segura profile.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position',2,'kind','member','username','quiet_'||tag))),'22023','Pick #2 is not a public Salsa Segura profile.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position',2,'kind','member','username','gone_'||tag))),'22023','Pick #2 is not a public Salsa Segura profile.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position',2,'kind','member','id',fan))),'22023','Pick #2 is not a public Salsa Segura profile.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position',2,'kind','venue','id',gen_random_uuid()))),'22023','Pick #2 is not a public Salsa Segura profile.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,jsonb_build_array(jsonb_build_object('position',2,'kind','event','id',gen_random_uuid()))),'22023','Top 7 picks can be DJs, artists, instructors, schools, organizers, venues or members.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,all_kinds||jsonb_build_array(jsonb_build_object('position',1,'kind','dj','id',other_dj))),'22023','Your Top 7 holds up to seven picks.');
 perform dp_test.fails(owner_u,dp_test.top7(dj,'{}'),'22023','Your Top 7 holds up to seven picks.');
 perform dp_test.ok(dp_test.positions(dp_test.detail('dj-luz-'||tag))=array[3,7],'refusals keep the saved list');
 perform dp_test.fails(editor_u,dp_test.top7(dj,'[]'),'42501');
 perform dp_test.fails(stranger,dp_test.top7(dj,'[]'),'42501');
 perform dp_test.fails(null,dp_test.top7(dj,'[]'),'42501','permission denied for function dj_top_friends_save','anon');
 begin insert into public.dj_top_friends(dj_id,position,friend_kind,friend_id) values (dj,1,'dj',dj); raise exception 'self pick constraint missed';
 exception when check_violation then null; end;

 -- picks that stop being public disappear from the public page, stay flagged for the team
 perform dp_test.run(owner_u,dp_test.top7(dj,all_kinds));
 update public.venues set status='archived' where id=venue;
 update public.profiles set public_profile=false where id=fan;
 perform dp_test.ok(dp_test.positions(dp_test.detail('dj-luz-'||tag))=array[1,2,3,4,5],'hidden picks leave empty positions');
 row:=dp_test.run(editor_u,format('select public.entity_workspace(%L,%L)','dj',dj))->'entity';
 perform dp_test.ok((select array_agg((x->>'position')::int order by (x->>'position')::int) from jsonb_array_elements(row->'top_friends') x where not (x->>'available')::boolean)=array[6,7],'workspace flags unavailable picks');
 perform dp_test.ok((select bool_and(not x ? 'name' and not x ? 'slug') from jsonb_array_elements(row->'top_friends') x where not (x->>'available')::boolean),'unavailable picks disclose nothing');
 perform dp_test.ok(row->>'tagline'='Booking spring dates' and row->'music_links'=jsonb_build_array(mx,sp,bc) and row ? 'social_links' and row ? 'cover_image_url','workspace returns editable fields');
 update public.venues set status='active' where id=venue;
 update public.profiles set public_profile=true where id=fan;

 -- picker search: listings by name, members only by exact username, team only
 row:=dp_test.run(owner_u,format('select public.dj_top_friend_search(%L,%L)',dj,'mambo '||tag));
 perform dp_test.ok((select array_agg(x->>'kind' order by x->>'kind') from jsonb_array_elements(row) x)=array['artist','dj','instructor','organizer','school','venue'],'search finds each public kind, not archived or self');
 row:=dp_test.run(owner_u,format('select public.dj_top_friend_search(%L,%L)',dj,'@FAN_'||tag));
 perform dp_test.ok(jsonb_array_length(row)=1 and row->0->>'slug'='fan_'||tag and not row->0 ? 'id','exact username finds member without exposing ids');
 row:=dp_test.run(owner_u,format('select public.dj_top_friend_search(%L,%L)',dj,'fan_'));
 perform dp_test.ok(not exists(select 1 from jsonb_array_elements(row) x where x->>'kind'='member'),'partial username finds no member');
 row:=dp_test.run(owner_u,format('select public.dj_top_friend_search(%L,%L)',dj,'quiet_'||tag));
 perform dp_test.ok(row='[]'::jsonb,'private member not found');
 row:=dp_test.run(owner_u,format('select public.dj_top_friend_search(%L,%L)',dj,'%'));
 perform dp_test.ok(row='[]'::jsonb,'short query returns nothing');
 row:=dp_test.run(owner_u,format('select public.dj_top_friend_search(%L,%L)',dj,'%_'));
 perform dp_test.ok(row='[]'::jsonb,'wildcards are literal');
 perform dp_test.fails(editor_u,format('select public.dj_top_friend_search(%L,%L)',dj,'mambo'),'42501');
 perform dp_test.fails(stranger,format('select public.dj_top_friend_search(%L,%L)',dj,'mambo'),'42501');

 -- boundaries: direct table access, function grants, other kinds, archived DJs
 perform dp_test.fails(owner_u,'select to_jsonb(count(*)) from public.dj_top_friends','42501');
 perform dp_test.fails(null,'select to_jsonb(count(*)) from public.dj_top_friends','42501',null,'anon');
 perform dp_test.ok(not has_function_privilege('anon','public.dj_top_friends_save(uuid,jsonb)','execute'),'anon cannot save Top 7');
 perform dp_test.ok(not has_function_privilege('authenticated','public.dj_public_profile(uuid)','execute'),'profile extras stay internal');
 perform dp_test.ok(not has_function_privilege('authenticated','public.dj_top_friend_ref(text,uuid)','execute'),'friend card stays internal');
 perform dp_test.ok(has_function_privilege('anon','public.public_entity_detail(text,text)','execute'),'public detail stays public');
 row:=dp_test.run(null,format('select public.public_entity_detail(%L,%L)','instructor','inst-'||tag),'anon');
 perform dp_test.ok(not row ? 'dj_profile','other kinds have no dj_profile');
 perform dp_test.ok(dp_test.detail('arch-'||tag) is null,'archived DJ stays private');
 d:=dp_test.detail('dj-legacy-'||tag);
 perform dp_test.ok(d->'dj_profile'->'top_friends'='[]'::jsonb and d->'dj_profile'->'music_links'=jsonb_build_array(sc),'DJ without picks renders empty Top 7');
 delete from public.djs where id=archived_dj;
 perform dp_test.ok(true,'archived DJ without events can still be deleted');
end $$;
rollback;
