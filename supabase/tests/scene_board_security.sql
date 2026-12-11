-- Run only on a disposable migrated database on parrot. All fixtures roll back.
\set ON_ERROR_STOP on
begin;
create schema scene_test;
create function scene_test.ok(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is distinct from true then raise exception 'FAILED: %', p_label; end if; end $$;
create function scene_test.run(p_role text, p_uid uuid, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_uid, 'role', p_role, 'app_metadata', jsonb_build_object('role','admin'))::text, true);
  execute format('set local role %I', p_role);
  execute p_sql into v;
  execute 'reset role';
  return v;
end $$;
create function scene_test.denied(p_role text, p_uid uuid, p_sql text, p_label text) returns void language plpgsql as $$
declare s text;
begin
  begin
    perform scene_test.run(p_role, p_uid, p_sql);
  exception when others then
    get stacked diagnostics s = returned_sqlstate;
    execute 'reset role';
    if s = '42501' then return; end if;
    raise exception 'FAILED: %: got %', p_label, s;
  end;
  raise exception 'FAILED: %: succeeded', p_label;
end $$;
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); unconfirmed uuid := gen_random_uuid();
  suspended uuid := gen_random_uuid(); deleted uuid := gen_random_uuid(); missing uuid := gen_random_uuid();
  t1 uuid; t2 uuid; r uuid; before_count bigint; result jsonb; u uuid; role_name text; table_name text; op text;
  tag text := gen_random_uuid()::text;
begin
  insert into auth.users(id,email,email_confirmed_at,deleted_at) values
    (a,tag||'-a@example.test',now(),null),(b,tag||'-b@example.test',now(),null),
    (unconfirmed,tag||'-u@example.test',null,null),(suspended,tag||'-s@example.test',now(),null),
    (deleted,tag||'-d@example.test',now(),now());
  update public.profiles set onboarding_completed_at=now(), status='active' where id in (a,b,unconfirmed,suspended,deleted);
  update public.profiles set status='suspended' where id=suspended;
  perform scene_test.ok((select count(*)=0 from public.scene_pilot_metros), 'no metros enabled by default');
  insert into public.scene_pilot_metros(metro) values ('new-york-city'),('boston');
  update public.profiles set onboarding_completed_at=null where id=a;
  perform scene_test.ok(scene_test.run('authenticated',a,'select count(*)::text from public.scene_metros()')='2','confirmed active member does not require onboarding');
  perform scene_test.ok(scene_test.run('authenticated',a,'select public.scene_set_label(''Same'')')='Same','set label');
  perform scene_test.ok(scene_test.run('authenticated',b,'select public.scene_set_label(''Same'')')='Same','duplicate label allowed');
  update public.profiles set public_profile=false where id in (a,b);
  perform scene_test.ok((select bool_and(not public_profile) from public.profiles where id in (a,b)), 'private profiles remain private');
  t1 := scene_test.run('authenticated',a,'select public.scene_create_thread(''new-york-city'',''NY thread'',''NY body'')')::uuid;
  t2 := scene_test.run('authenticated',b,'select public.scene_create_thread(''boston'',''Boston thread'',''Boston body'')')::uuid;
  r := scene_test.run('authenticated',b,format('select public.scene_create_reply(''new-york-city'',%L,''NY reply'')',t1))::uuid;
  perform scene_test.run('authenticated',a,format('select public.scene_create_reply(''boston'',%L,''Boston reply'')',t2));
  perform scene_test.ok((select author_id=a from public.scene_threads where id=t1) and (select author_id=b from public.scene_threads where id=t2),'duplicate labels retain separate owners');
  result := scene_test.run('authenticated',a,'select coalesce(jsonb_agg(to_jsonb(x)),''[]''::jsonb)::text from public.scene_list_threads(''new-york-city'') x')::jsonb;
  perform scene_test.ok(jsonb_array_length(result)=1 and result->0->>'id'=t1::text and result->0->>'author_label'='Same','metro list and label');
  perform scene_test.ok(not (result->0 ?| array['author_id','user_id','email','legal_name','role','profile_url']), 'private identity absent');
  perform scene_test.ok(scene_test.run('authenticated',a,format('select count(*)::text from public.scene_get_thread(''new-york-city'',%L)',t1))='1','matching link');
  perform scene_test.ok(scene_test.run('authenticated',a,format('select count(*)::text from public.scene_list_replies(''new-york-city'',%L)',t1))='1','matching replies');
  perform scene_test.ok(scene_test.run('authenticated',a,format('select count(*)::text from public.scene_get_thread(''boston'',%L)',t1))='0','wrong metro private');
  perform scene_test.ok(scene_test.run('authenticated',a,format('select count(*)::text from public.scene_get_thread(''boston'',%L)',missing))='0','missing private');
  perform scene_test.ok(scene_test.run('authenticated',a,'select count(*)::text from public.scene_get_thread(''boston'',''malformed'')')='0','malformed private');
  perform scene_test.ok(scene_test.run('authenticated',a,'select count(*)::text from public.scene_search_threads(''boston'',''Boston'')')='1','search scoped');
  perform scene_test.denied('authenticated',a,format('select public.scene_create_reply(''boston'',%L,''no'')',t1),'wrong metro write');
  perform scene_test.denied('authenticated',a,'select public.scene_create_thread(''not-a-metro'',''no'',''no'')','unknown metro write');
  update public.metros set status='archived' where slug='boston';
  perform scene_test.denied('authenticated',a,'select count(*) from public.scene_list_threads(''boston'')','archived metro');
  perform scene_test.ok(scene_test.run('authenticated',a,'select count(*)::text from public.scene_metros()')='1','archived metro excluded');
  update public.metros set status='active' where slug='boston';
  delete from public.scene_pilot_metros where metro='boston';
  perform scene_test.ok(scene_test.run('authenticated',a,'select public.scene_set_label(''New label'')')='New label','label change');
  perform scene_test.ok(scene_test.run('authenticated',b,format('select author_label from public.scene_get_thread(''new-york-city'',%L)',t1))='New label','label change updates attribution');
  perform scene_test.denied('authenticated',a,'select count(*) from public.scene_list_threads(''boston'')','disabled metro');
  foreach u in array array[unconfirmed,suspended,deleted,missing] loop
    foreach op in array array[
      'select count(*) from public.scene_metros()',
      'select count(*) from public.scene_list_threads(''new-york-city'')',
      format('select count(*) from public.scene_get_thread(''new-york-city'',%L)',t1),
      format('select count(*) from public.scene_list_replies(''new-york-city'',%L)',t1),
      'select count(*) from public.scene_search_threads(''new-york-city'',''NY'')',
      'select public.scene_set_label(''no'')',
      'select public.scene_create_thread(''new-york-city'',''no'',''no'')',
      format('select public.scene_create_reply(''new-york-city'',%L,''no'')',t1)
    ] loop perform scene_test.denied('authenticated',u,op,'ineligible access'); end loop;
  end loop;
  perform scene_test.denied('anon',null,'select count(*) from public.scene_list_threads(''new-york-city'')','anonymous access');
  foreach role_name in array array['anon','authenticated'] loop
    foreach table_name in array array['scene_pilot_metros','scene_labels','scene_threads','scene_replies'] loop
      foreach op in array array['select','insert','update','delete'] loop
        perform scene_test.ok(not has_table_privilege(role_name,'public.'||table_name,op),role_name||' direct '||op||' '||table_name);
      end loop;
    end loop;
  end loop;
  select count(*) into before_count from public.scene_threads;
  update public.profiles set status='suspended' where id=a;
  perform scene_test.denied('authenticated',a,'select count(*) from public.scene_list_threads(''new-york-city'')','revoked session read');
  perform scene_test.denied('authenticated',a,'select public.scene_create_thread(''new-york-city'',''no'',''no'')','revoked session write');
  perform scene_test.ok((select count(*)=before_count from public.scene_threads),'denials persisted no threads');
  perform scene_test.ok((select count(*)=2 from public.scene_replies),'denials persisted no replies');
end $$;
rollback;
