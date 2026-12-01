-- Local migrated database only. All fixtures roll back.
-- psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/dj_music_url.sql
\set ON_ERROR_STOP on
begin;
create schema dm_test;
create function dm_test.ok(value boolean, label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'FAILED: %',label; end if; end $$;
create function dm_test.run(uid uuid, statement text, client text default 'authenticated') returns jsonb language plpgsql as $$
declare result jsonb;
begin
 perform set_config('request.jwt.claims', jsonb_build_object('sub',uid,'role',client,'app_metadata',jsonb_build_object('role','user'))::text,true);
 execute format('set local role %I',client);
 execute statement into result;
 reset role;
 return result;
end $$;
create function dm_test.fails(uid uuid, statement text, expected text, message text default null) returns void language plpgsql as $$
declare s text; m text;
begin
 begin perform dm_test.run(uid,statement);
 exception when others then
  reset role;
  get stacked diagnostics s=returned_sqlstate,m=message_text;
  if s=expected and (message is null or m=message) then return; end if;
  raise exception 'Unexpected failure: % %',s,m;
 end;
 raise exception 'Expected failure % for %',expected,statement;
end $$;
create function dm_test.save(kind text, id uuid, payload jsonb) returns text language sql as
$$ select format('select to_jsonb(public.entity_profile_save(%L,%L,%L::jsonb))',kind,id,payload) $$;
do $$
declare owner_u uuid:=gen_random_uuid(); manager_u uuid:=gen_random_uuid(); editor_u uuid:=gen_random_uuid(); stranger uuid:=gen_random_uuid();
 dj uuid:=gen_random_uuid(); archived uuid:=gen_random_uuid(); inst uuid:=gen_random_uuid();
 tag text:=gen_random_uuid()::text; row jsonb; who uuid; u text; msg constant text:='Music link must be a Spotify, Apple Music, SoundCloud or YouTube https:// link.';
 sp text:='https://open.spotify.com/track/'||repeat('a',22);
 good text[]:=array[
  'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC','https://open.spotify.com/album/'||repeat('B',22),'https://open.spotify.com/playlist/'||repeat('9',22),
  'https://soundcloud.com/dj-name_1/live-set-2024','https://soundcloud.com/dj-name/sets/summer-mix',
  'https://music.apple.com/us/album/some-album/1234567890','https://music.apple.com/us/album/some-album/1234567890?i=1234567891',
  'https://music.apple.com/gb/song/a-song/1234567890','https://music.apple.com/us/playlist/my-mix/pl.f4d106fed2bd41149aaacabb233eb5eb',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ','https://youtube.com/watch?v=dQw4w9WgXcQ','https://youtu.be/dQw4w9WgXcQ'];
 bad text[]:=array[
  'http://open.spotify.com/track/'||repeat('a',22),'javascript:alert(1)','data:text/html,x','//open.spotify.com/track/'||repeat('a',22),
  'https://evil.example/track/'||repeat('a',22),'https://open.spotify.com.evil.example/track/'||repeat('a',22),
  'https://user@open.spotify.com/track/'||repeat('a',22),'https://user:pw@open.spotify.com/track/'||repeat('a',22),
  'https://open.spotify.com@evil.example/track/'||repeat('a',22),'https://open.spotify.com:443/track/'||repeat('a',22),
  'https://open.spotify.com/artist/'||repeat('a',22),'https://open.spotify.com/track/'||repeat('a',21),'https://open.spotify.com/track/'||repeat('a',23),
  'https://open.spotify.com/track/'||repeat('a',22)||'?si=abc','https://open.spotify.com/track/'||repeat('a',22)||'#x','https://open.spotify.com/track/'||repeat('a',22)||'/',
  'https://open.spotify.com/track/'||repeat('a',22)||' ','https://open.spotify.com/track/'||repeat('a',22)||E'\n',' '||'https://open.spotify.com/track/'||repeat('a',22),
  'https://open.spotify.com/tr ack/'||repeat('a',22),'https://open.spotify.com/track/'||repeat('a',11)||E'\t'||repeat('a',10),
  'https://soundcloud.com/dj-name','https://soundcloud.com/dj-name/sets','https://soundcloud.com/dj-name/sets/','https://soundcloud.com/dj-name/a/b','https://soundcloud.com/dj name/track',
  'https://soundcloud.com/dj-name/track?utm_source=x','https://on.soundcloud.com/abc123',
  'https://music.apple.com/us/album/some-album/abc','https://music.apple.com/us/album/some-album','https://music.apple.com/usa/album/x/123','https://music.apple.com/us/artist/x/123',
  'https://music.apple.com/us/song/x/123?i=456','https://music.apple.com/us/playlist/x/123','https://music.apple.com/us/album/x/123?i=','https://music.apple.com/us/album/x/123?foo=1',
  'https://itunes.apple.com/us/album/x/123',
  'https://www.youtube.com/watch?v=short','https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=x','https://www.youtube.com/playlist?list=PLabc','https://www.youtube.com/embed/dQw4w9WgXcQ',
  'https://m.youtube.com/watch?v=dQw4w9WgXcQ','https://youtu.be/dQw4w9WgXcQ?t=5','https://youtu.be/short','https://youtu.be/dQw4w9WgXcQ/extra','https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ extra',
  'https://open.spotify.com/track/'||repeat('a',2041),
  'https://soundcloud.com/x/'||repeat('a',2048)];
begin
 insert into auth.users(id,email,email_confirmed_at) select x,x||'@example.test',now() from unnest(array[owner_u,manager_u,editor_u,stranger]) x;
 insert into public.djs(id,name,slug,city,status,description,website) values
  (dj,'DJ Music','dm-'||tag,'boston','active','Keep me','https://dj.example'),(archived,'Archived DJ','da-'||tag,'boston','archived',null,null);
 insert into public.instructors(id,name,slug,city,status) values (inst,'Instructor','di-'||tag,'boston','active');
 insert into public.entity_members(entity_kind,entity_id,user_id,member_role) values
  ('dj',dj,owner_u,'owner'),('dj',dj,manager_u,'manager'),('dj',dj,editor_u,'editor'),('dj',archived,manager_u,'manager'),('instructor',inst,manager_u,'manager');

 -- existing, pre-migration rows and ordinary saves stay null/unchanged
 perform dm_test.ok((select music_url is null from public.djs where id=dj),'new column defaults null');
 perform dm_test.fails(manager_u,dm_test.save('dj',dj,'{"description":"Edited"}'),'42501');
 perform dm_test.run(owner_u,dm_test.save('dj',dj,'{"description":"Edited"}'));
 perform dm_test.ok((select music_url is null and description='Edited' from public.djs where id=dj),'omitted music_url untouched');
 row:=dm_test.run(manager_u,format('select public.entity_workspace(%L,%L)','dj',dj))->'entity';
 perform dm_test.ok(row ? 'music_url' and row->'music_url'='null'::jsonb,'workspace returns explicit null');

 -- every supported shape saves, round-trips, and is returned by workspace and public detail
 foreach u in array good loop
  perform dm_test.run(owner_u,dm_test.save('dj',dj,jsonb_build_object('music_url',u)));
  perform dm_test.ok((select music_url=u from public.djs where id=dj),'saved '||u);
  row:=dm_test.run(editor_u,format('select public.entity_workspace(%L,%L)','dj',dj))->'entity';
  perform dm_test.ok(row->>'music_url'=u,'workspace shows '||u);
  row:=dm_test.run(null,format('select public.public_entity_detail(%L,%L)','dj','dm-'||tag),'anon')->'entity';
  perform dm_test.ok(row->>'music_url'=u,'public detail shows '||u);
 end loop;
 perform dm_test.ok(not exists(select 1 from unnest(good) g where not public.dj_music_url_is_valid(g)),'validator accepts good');

 -- every unsupported shape is refused by the RPC (22023) and the table constraint, leaving the last good value
 perform dm_test.run(owner_u,dm_test.save('dj',dj,jsonb_build_object('music_url',sp)));
 foreach u in array bad loop
  perform dm_test.fails(owner_u,dm_test.save('dj',dj,jsonb_build_object('music_url',u)),'22023',msg);
  begin update public.djs set music_url=u where id=dj; raise exception 'constraint did not reject %',u;
  exception when check_violation then null; end;
 end loop;
 perform dm_test.ok((select music_url=sp from public.djs where id=dj),'refused values leave stored value');
 perform dm_test.fails(owner_u,dm_test.save('dj',dj,'{"music_url":5}'),'22023',msg);
 perform dm_test.fails(owner_u,dm_test.save('dj',dj,'{"music_url":true}'),'22023',msg);
 perform dm_test.fails(owner_u,dm_test.save('dj',dj,'{"music_url":["x"]}'),'22023',msg);
 perform dm_test.ok((select max(char_length(x)) from unnest(bad) x)>2048,'oversize case exercised');
 -- 2048 boundary: valid shape padded exactly to the limit passes, one more fails
 perform dm_test.ok(public.dj_music_url_is_valid('https://soundcloud.com/x/'||repeat('a',2048-25)),'2048 accepted');
 perform dm_test.ok(not public.dj_music_url_is_valid('https://soundcloud.com/x/'||repeat('a',2049-25)),'2049 refused');

 -- clearing: empty, whitespace-only and JSON null clear; absent key does not
 foreach u in array array['""','"   "','null'] loop
  perform dm_test.run(owner_u,dm_test.save('dj',dj,'{"description":"Keep"}'));
  perform dm_test.run(owner_u,dm_test.save('dj',dj,jsonb_build_object('music_url',sp)));
  perform dm_test.run(owner_u,dm_test.save('dj',dj,('{"music_url":'||u||'}')::jsonb));
  perform dm_test.ok((select music_url is null and description='Keep' from public.djs where id=dj),'clear with '||u);
 end loop;
 perform dm_test.run(owner_u,dm_test.save('dj',dj,jsonb_build_object('music_url',sp,'website','https://dj.example/new')));
 perform dm_test.run(owner_u,dm_test.save('dj',dj,'{"website":"https://dj.example/other"}'));
 perform dm_test.ok((select music_url=sp and website='https://dj.example/other' from public.djs where id=dj),'other saves keep music_url');

 -- authorization unchanged
 perform dm_test.fails(editor_u,dm_test.save('dj',dj,jsonb_build_object('music_url',sp)),'42501');
 perform dm_test.fails(stranger,dm_test.save('dj',dj,jsonb_build_object('music_url',sp)),'42501');
 perform dm_test.fails(manager_u,dm_test.save('dj',archived,jsonb_build_object('music_url',sp)),'42501');
 perform dm_test.fails(null,dm_test.save('dj',dj,jsonb_build_object('music_url',sp)),'42501');
 perform dm_test.fails(owner_u,format('select to_jsonb(public.entity_profile_save(%L,%L,%L::jsonb))','dj',dj,'{"slug":"x"}'),'22023','Field slug cannot be edited here');
 perform dm_test.ok(not has_function_privilege('anon','public.entity_profile_save(text,uuid,jsonb)','execute'),'anon cannot save');
 perform dm_test.ok(has_function_privilege('authenticated','public.entity_profile_save(text,uuid,jsonb)','execute'),'authenticated keeps execute');
 perform dm_test.ok(not has_function_privilege('anon','public.entity_workspace(text,uuid)','execute'),'anon cannot read workspace');
 perform dm_test.ok(not has_function_privilege('anon','public.entity_access_public_ref(text,uuid)','execute'),'public ref stays internal');
 perform dm_test.ok(has_function_privilege('anon','public.public_entity_detail(text,text)','execute'),'public detail stays public');

 -- non-DJ kinds: music_url is not an editable field and is not projected
 perform dm_test.fails(manager_u,dm_test.save('instructor',inst,jsonb_build_object('music_url',sp)),'22023','Field music_url cannot be edited here');
 perform dm_test.fails(manager_u,dm_test.save('instructor',inst,'{"music_url":""}'),'22023','Field music_url cannot be edited here');
 perform dm_test.run(manager_u,dm_test.save('instructor',inst,'{"description":"Still works"}'));
 perform dm_test.ok((select description='Still works' from public.instructors where id=inst),'instructor save unchanged');
 row:=dm_test.run(manager_u,format('select public.entity_workspace(%L,%L)','instructor',inst))->'entity';
 perform dm_test.ok(not row ? 'music_url','instructor workspace has no music_url');
 row:=dm_test.run(null,format('select public.public_entity_detail(%L,%L)','instructor','di-'||tag),'anon')->'entity';
 perform dm_test.ok(not row ? 'music_url','instructor public ref has no music_url');

 -- public DJ key set is the old set plus music_url only
 row:=dm_test.run(null,format('select public.public_entity_detail(%L,%L)','dj','dm-'||tag),'anon')->'entity';
 perform dm_test.ok((select array_agg(k order by k) from jsonb_object_keys(row) k)=(select array_agg(k order by k) from unnest(array['kind','id','name','slug','description','image_url','city','state_region','country','address','website','instagram','origin','category','music_url']) k),'public DJ exact keys');
 perform dm_test.ok(not has_table_privilege('anon','public.djs','select'),'no anonymous table access');
end $$;
rollback;
