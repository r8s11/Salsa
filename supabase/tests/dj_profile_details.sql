\set ON_ERROR_STOP on
begin;
do $$
declare
  dj uuid := gen_random_uuid(); guest_dj uuid := gen_random_uuid();
  owner_id uuid := gen_random_uuid(); previous_id uuid := gen_random_uuid();
  tag text := left(dj::text, 8); invalid jsonb; extra jsonb;
  record_data jsonb := jsonb_build_object('title', repeat('r',80), 'artist', repeat('a',80), 'url', 'https://example.test/record');
  records jsonb;
begin
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id, owner_id || '@example.test', now()), (previous_id, previous_id || '@example.test', now());
  insert into public.djs(id,name,slug,status) values
    (dj, 'Details DJ', 'detail-dj-' || tag, 'active'), (guest_dj, 'Guest DJ', 'guest-dj-' || tag, 'active');
  insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status)
    values ('dj',dj,owner_id,'owner','active');
  insert into public.entity_claims(entity_kind,entity_id,user_id,relationship,status,reviewed_at) values
    ('dj',dj,owner_id,'self','approved','2026-06-15T23:55Z'),
    ('dj',dj,previous_id,'self','approved','2026-11-01T00:00Z'),
    ('dj',guest_dj,previous_id,'self','approved','2026-11-01T00:00Z');
  with gigs as (
    insert into public.events(title,city,event_date,status,event_type,location)
    select 'Test Night ' || tag || ' ' || n,'boston', now()+case when n=11 then interval '1 day' else -n * interval '1 day' end,
      case when n=12 then 'pending' else 'approved' end, 'social','Test Hall' from generate_series(1,12) n returning id
  ) insert into public.event_djs(event_id,dj_id) select id,dj from gigs;
  select jsonb_agg(record_data) into records from generate_series(1,10);

  set local role anon;
  extra := public.public_entity_detail('dj', 'detail-dj-' || tag)->'dj_profile';
  if extra->'show_visit_counter' is distinct from 'false'::jsonb then raise exception 'counter is not off by default'; end if;
  if extra->>'member_since' is distinct from '2026-06-15' then raise exception 'wrong claim date'; end if;
  if (extra->>'past_nights_count')::integer is distinct from 10 then raise exception 'wrong eligible night count'; end if;
  extra := public.public_entity_detail('dj', 'guest-dj-' || tag)->'dj_profile';
  if not (extra @> '{"claimed":false,"member_since":null,"past_nights_count":0}') then raise exception 'unclaimed DJ inherited facts'; end if;
  reset role;

  set local role authenticated;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', previous_id, 'role', 'authenticated')::text, true);
  begin
    perform public.entity_profile_save('dj',dj,'{"show_visit_counter":true}');
    raise exception 'non-owner wrote setting';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  perform public.entity_profile_save('dj',dj,jsonb_build_object('currently_listening', repeat('x',80),
    'musical_mood', repeat('x',40), 'favorite_records', records, 'show_visit_counter', true));
  extra := public.entity_workspace('dj',dj)->'entity';
  if extra->'favorite_records' is distinct from records or extra->'show_visit_counter' is distinct from 'true'::jsonb then
    raise exception 'saved details did not round-trip through workspace';
  end if;
  for invalid in select unnest(array[
    jsonb_build_object('currently_listening',repeat('x',81)), jsonb_build_object('musical_mood',repeat('x',41)),
    '{"currently_listening":12}'::jsonb, '{"show_visit_counter":"true"}'::jsonb,
    '{"favorite_records":{}}'::jsonb, '{"favorite_records":null}'::jsonb,
    jsonb_build_object('favorite_records', records || jsonb_build_array(record_data)),
    jsonb_build_object('favorite_records', jsonb_build_array(record_data || jsonb_build_object('title',repeat('x',81)))),
    jsonb_build_object('favorite_records', jsonb_build_array(record_data || jsonb_build_object('artist',repeat('x',81)))),
    '{"favorite_records":[{"title":"","artist":"A"}]}'::jsonb,
    '{"favorite_records":[{"title":"R","artist":"A","url":"http://example.test"}]}'::jsonb,
    '{"favorite_records":[{"title":"R","artist":"A","url":"https:///"}]}'::jsonb,
    '{"favorite_records":[{"title":"R","artist":"A","url":"javascript:alert(1)"}]}'::jsonb
  ]) loop
    begin
      perform public.entity_profile_save('dj',dj,invalid);
      raise exception 'invalid presentation accepted: %', invalid;
    exception when invalid_parameter_value then null;
    end;
  end loop;
  reset role;
  set local role anon;
  extra := public.public_entity_detail('dj', 'detail-dj-' || tag)->'dj_profile';
  if extra->'favorite_records' is distinct from records or extra->>'musical_mood' is distinct from repeat('x',40) then
    raise exception 'valid public data lost or changed';
  end if;
  reset role;
  set local role authenticated;
  perform public.entity_profile_save('dj',dj,'{"currently_listening":"", "musical_mood":null, "favorite_records":[], "show_visit_counter":false}');
  extra := public.entity_workspace('dj',dj)->'entity';
  if extra ? 'currently_listening' or extra ? 'musical_mood' or not (extra @> '{"favorite_records":[], "show_visit_counter":false}') then
    raise exception 'clearing did not persist';
  end if;
end $$;
rollback;
