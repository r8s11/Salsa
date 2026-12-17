-- Mi Salsa member connections. Disposable migrated database only.
-- Fixture changes roll back.
--
-- Runs on the parrot fixture (see scripts/artist-rsvp-acceptance/verify.mjs):
-- the database has auth.users, the client roles and the Salsa migrations.
\set ON_ERROR_STOP on
begin;
create schema if not exists mc_test;
create function mc_test.ok(value boolean, label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'FAILED: %', label; end if; end $$;

-- Calls a function as the given member, with a JWT claim the database reads.
create function mc_test.as_member(uid uuid, fn text, args jsonb default '{}') returns jsonb language plpgsql as $$
declare result jsonb;
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  execute format('select to_jsonb(public.%s(%s))', fn,
    coalesce((select string_agg(format('%s => %L::%s', key, value,
                case when key = 'p_id' then 'uuid' when key = 'p_connected' then 'boolean' else 'text' end), ', ')
              from jsonb_each_text(args)), ''))
  into result;
  reset role;
  return result;
end $$;

create function mc_test.denied(uid uuid, fn text, args jsonb, expected text, label text) returns void language plpgsql as $$
begin
  begin
    perform mc_test.as_member(uid, fn, args);
  exception when others then
    if sqlerrm like 'FAILED:%' then raise; end if;
    perform mc_test.ok(sqlstate = expected, label || ' (' || sqlstate || ': ' || sqlerrm || ')');
    return;
  end;
  raise exception 'FAILED: % (no error)', label;
end $$;

do $$
declare
  owner_id   uuid := gen_random_uuid();
  manager_id uuid := gen_random_uuid();
  editor_id  uuid := gen_random_uuid();
  stranger   uuid := gen_random_uuid();
  org_id     uuid := gen_random_uuid();
  org_owner  uuid := gen_random_uuid();
  series_id  uuid := gen_random_uuid();
  series_own uuid := gen_random_uuid();
  school_id  uuid := gen_random_uuid();
  venue_id   uuid := gen_random_uuid();
  tag        text := replace(gen_random_uuid()::text, '-', '');
  payload    jsonb;
begin
  insert into auth.users (id, email, email_confirmed_at)
  values (owner_id, owner_id || '@example.test', now()),
         (manager_id, manager_id || '@example.test', now()),
         (editor_id, editor_id || '@example.test', now()),
         (stranger, stranger || '@example.test', now()),
         (org_owner, org_owner || '@example.test', now()),
         (series_own, series_own || '@example.test', now());
  update public.profiles
     set onboarding_completed_at = now(), public_profile = true,
         username = 'mc' || substr(tag, 1, 10), display_name = 'Connection Fixture'
   where id = owner_id;
  update public.profiles set onboarding_completed_at = now() where id in (manager_id, editor_id, stranger, org_owner, series_own);

  insert into public.schools (id, name, slug, status, city) values
    (school_id, 'Connection School', 'conn-school-' || tag, 'active', 'Boston'),
    (venue_id,  'Connection Venue',  'conn-venue-'  || tag, 'active', 'Boston');
  insert into public.organizers (id, name, slug, status) values
    (org_id, 'Connection Organizer', 'conn-org-' || tag, 'active');
  insert into public.event_series (id, name, slug, status) values
    (series_id, 'Connection Series', 'conn-series-' || tag, 'active');

  insert into public.entity_members (entity_kind, entity_id, user_id, member_role) values
    ('school', school_id, owner_id,   'owner'),
    ('school', school_id, manager_id, 'manager'),
    ('school', school_id, editor_id,  'editor'),
    ('venue',  venue_id,  owner_id,   'owner');
  insert into public.organizer_members (organizer_id, user_id, member_role) values
    (org_id, org_owner, 'owner');
  insert into public.series_members (series_id, principal_kind, principal_id, member_role) values
    (series_id, 'user', series_own, 'owner');

  -- Refusals first, so the table is empty for the read checks.
  perform mc_test.denied(editor_id, 'member_connection_set',
    jsonb_build_object('p_kind', 'school', 'p_id', school_id, 'p_connected', true), '42501', 'editor refused');
  perform mc_test.denied(stranger, 'member_connection_set',
    jsonb_build_object('p_kind', 'school', 'p_id', school_id, 'p_connected', true), '42501', 'non-member refused');
  perform mc_test.denied(owner_id, 'member_connection_set',
    jsonb_build_object('p_kind', 'dj', 'p_id', school_id, 'p_connected', true), '42501', 'wrong-kind row refused');
  perform mc_test.denied(owner_id, 'member_connection_set',
    jsonb_build_object('p_kind', 'moon', 'p_id', school_id, 'p_connected', true), '22023', 'unknown kind refused');
  perform mc_test.denied(owner_id, 'member_connection_set',
    jsonb_build_object('p_kind', 'school', 'p_id', school_id, 'p_connected', null), '22023', 'null state refused');

  begin
    set local role anon;
    perform public.member_connection_set('school', school_id, true);
    raise exception 'FAILED: anonymous execution succeeded';
  exception when insufficient_privilege then reset role;
  end;
  begin
    set local role authenticated;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
    perform 1 from public.member_connections limit 1;
    raise exception 'FAILED: direct table read succeeded';
  exception when insufficient_privilege then reset role;
  end;

  -- Owner and manager connect; each kind resolves its own membership table.
  perform mc_test.ok(mc_test.as_member(owner_id, 'member_connection_set',
    jsonb_build_object('p_kind', 'school', 'p_id', school_id, 'p_connected', true)) = 'true'::jsonb, 'owner connects');
  perform mc_test.ok(mc_test.as_member(manager_id, 'member_connection_set',
    jsonb_build_object('p_kind', 'school', 'p_id', school_id, 'p_connected', true)) = 'true'::jsonb, 'manager connects');
  perform mc_test.as_member(org_owner, 'member_connection_set',
    jsonb_build_object('p_kind', 'organizer', 'p_id', org_id, 'p_connected', true));
  perform mc_test.as_member(series_own, 'member_connection_set',
    jsonb_build_object('p_kind', 'series', 'p_id', series_id, 'p_connected', true));
  perform mc_test.ok((select count(*) from public.member_connections where member_id = owner_id) = 1, 'one row');

  -- Idempotent repeat keeps one row.
  perform mc_test.as_member(owner_id, 'member_connection_set',
    jsonb_build_object('p_kind', 'school', 'p_id', school_id, 'p_connected', true));
  perform mc_test.ok((select count(*) from public.member_connections where member_id = owner_id) = 1, 'idempotent connect');

  -- Own state read: kind and id only.
  payload := mc_test.as_member(owner_id, 'my_member_connections');
  perform mc_test.ok(payload = jsonb_build_array(jsonb_build_object('kind', 'school', 'id', school_id)), 'my connections');

  -- Public payload projects four keys and no IDs.
  payload := public.public_member_profile((select username from public.profiles where id = owner_id));
  perform mc_test.ok(jsonb_array_length(payload -> 'connections') = 1, 'public shows one');
  perform mc_test.ok((payload -> 'connections' -> 0) ?& array['kind', 'name', 'slug', 'image_url'], 'public keys');
  perform mc_test.ok(not ((payload -> 'connections' -> 0) ?| array['id', 'description', 'city', 'website', 'instagram', 'role']), 'no extra keys');
  perform mc_test.ok(payload -> 'connections' -> 0 ->> 'slug' = 'conn-school-' || tag, 'public slug');

  -- Team removal hides it and keeps the row (Open Question 3 default: hide).
  update public.entity_members set status = 'removed' where entity_id = school_id and user_id = owner_id;
  payload := public.public_member_profile((select username from public.profiles where id = owner_id));
  perform mc_test.ok(jsonb_array_length(payload -> 'connections') = 0, 'removal hides');
  perform mc_test.ok((select count(*) from public.member_connections where member_id = owner_id) = 1, 'removal keeps row');
  update public.entity_members set status = 'active' where entity_id = school_id and user_id = owner_id;
  payload := public.public_member_profile((select username from public.profiles where id = owner_id));
  perform mc_test.ok(jsonb_array_length(payload -> 'connections') = 1, 'access restored shows again');

  -- Archived listing is omitted. The archive guard refuses an active team,
  -- so the team goes first; the connection row stays throughout.
  update public.entity_members set status = 'removed' where entity_id = school_id;
  update public.schools set status = 'archived' where id = school_id;
  payload := public.public_member_profile((select username from public.profiles where id = owner_id));
  perform mc_test.ok(jsonb_array_length(payload -> 'connections') = 0, 'archived hidden');
  perform mc_test.ok((select count(*) from public.member_connections where member_id = owner_id) = 1, 'archived keeps row');
  update public.schools set status = 'active' where id = school_id;
  update public.entity_members set status = 'active' where entity_id = school_id;

  -- Private member gets a null payload.
  update public.profiles set public_profile = false where id = owner_id;
  perform mc_test.ok(public.public_member_profile((select username from public.profiles where id = owner_id)) is null, 'private member null');
  update public.profiles set public_profile = true where id = owner_id;

  -- Disconnect removes the row and leaves membership untouched.
  perform mc_test.as_member(owner_id, 'member_connection_set',
    jsonb_build_object('p_kind', 'school', 'p_id', school_id, 'p_connected', false));
  perform mc_test.ok((select count(*) from public.member_connections where member_id = owner_id) = 0, 'disconnect deletes');
  perform mc_test.ok((select count(*) from public.entity_members where entity_id = school_id and user_id = owner_id) = 1, 'membership kept');

  -- Gallery: one write path, own objects only, at most three.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  perform mc_test.ok(
    (select count(*) from public.profile_gallery_photos where member_id = owner_id) = 0, 'gallery starts empty');
  perform mc_test.ok(
    public.public_member_profile((select username from public.profiles where id = owner_id)) -> 'gallery' = '[]'::jsonb,
    'public gallery empty');
  begin
    perform public.profile_gallery_save(jsonb_build_array(
      jsonb_build_object('url', 'https://elsewhere.example/' || owner_id || '/gallery/a.webp', 'alt', 'Elsewhere')));
    raise exception 'FAILED: foreign url accepted';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.profile_gallery_save(jsonb_build_array(
      jsonb_build_object('url', 'http://127.0.0.1/storage/v1/object/public/profile-media/' || owner_id || '/gallery/a.webp', 'alt', '  ')));
    raise exception 'FAILED: blank alt accepted';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.profile_gallery_save(jsonb_build_array(
      jsonb_build_object('url', 'http://127.0.0.1/storage/v1/object/public/profile-media/' || owner_id || '/gallery/a.webp', 'alt', 'A'),
      jsonb_build_object('url', 'http://127.0.0.1/storage/v1/object/public/profile-media/' || owner_id || '/gallery/b.webp', 'alt', 'B'),
      jsonb_build_object('url', 'http://127.0.0.1/storage/v1/object/public/profile-media/' || owner_id || '/gallery/c.webp', 'alt', 'C'),
      jsonb_build_object('url', 'http://127.0.0.1/storage/v1/object/public/profile-media/' || owner_id || '/gallery/d.webp', 'alt', 'D')));
    raise exception 'FAILED: fourth photo accepted';
  exception when sqlstate '22023' then null;
  end;
  payload := public.profile_gallery_save(jsonb_build_array(
    jsonb_build_object('url', 'http://127.0.0.1/storage/v1/object/public/profile-media/' || owner_id || '/gallery/b.webp', 'alt', 'Second', 'position', 1),
    jsonb_build_object('url', 'http://127.0.0.1/storage/v1/object/public/profile-media/' || owner_id || '/gallery/a.webp', 'alt', 'First', 'position', 0)));
  perform mc_test.ok(jsonb_array_length(payload) = 2 and payload -> 0 ->> 'alt' = 'First', 'saved in position order');
  payload := public.public_member_profile((select username from public.profiles where id = owner_id));
  perform mc_test.ok(jsonb_array_length(payload -> 'gallery') = 2 and (payload -> 'gallery' -> 0) ?& array['url', 'alt', 'position'], 'public gallery keys');
  payload := public.profile_gallery_save(jsonb_build_array(
    jsonb_build_object('url', 'http://127.0.0.1/storage/v1/object/public/profile-media/' || owner_id || '/gallery/a.webp', 'alt', 'First', 'position', 0)));
  perform mc_test.ok(jsonb_array_length(payload) = 1 and (select count(*) from public.profile_gallery_photos where member_id = owner_id) = 1, 'replace deletes removed rows');
  begin
    set local role anon;
    perform public.profile_gallery_save('[]'::jsonb);
    raise exception 'FAILED: anonymous gallery write succeeded';
  exception when insufficient_privilege then reset role;
  end;
end $$;
rollback;
