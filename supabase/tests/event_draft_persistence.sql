-- Disposable migrated database only; all fixture changes roll back.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/event_draft_persistence.sql
\set ON_ERROR_STOP on
begin;
create schema dp_test;

create function dp_test.ok(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is distinct from true then raise exception 'FAILED: %', p_label; end if; end $$;

create function dp_test.run(p_role text, p_uid uuid, p_admin boolean, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', case when p_uid is null then '' else jsonb_build_object(
    'sub', p_uid, 'role', p_role, 'app_metadata', jsonb_build_object('role', case when p_admin then 'admin' else 'user' end))::text end, true);
  execute format('set local role %I', p_role);
  execute p_sql into v;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return v;
end $$;

do $$
#variable_conflict use_variable
declare
  owner_u uuid := gen_random_uuid();
  admin_u uuid := gen_random_uuid();
  tag text := 'dp-' || gen_random_uuid();
  org uuid := gen_random_uuid();
  draft_id uuid;
  composer_draft uuid;
  minimal jsonb := jsonb_build_object(
    'title', 'Incomplete Draft ' || tag,
    'event_type', 'social',
    'city', 'boston',
    'event_date', (now() + interval '8 days')::text
  );
begin
  insert into auth.users (id, email, email_confirmed_at)
  select u, 'dp-' || u || '@example.test', now() from unnest(array[owner_u, admin_u]) u;
  insert into public.profiles (id, status, display_name)
  select u, 'active', 'User ' || left(u::text, 4) from unnest(array[owner_u, admin_u]) u
  on conflict (id) do update set status = excluded.status;
  insert into public.organizers (id, name, status) values (org, 'Draft Org ' || tag, 'active');
  insert into public.organizer_members (organizer_id, user_id, member_role, status) values
    (org, owner_u, 'owner', 'active');

  -- Organizer draft accepts only the identifying fields and stores the rest as null.
  draft_id := dp_test.run('authenticated', owner_u, false, format(
    'select public.organizer_create_event(%L, %L, %L::jsonb, false)::text',
    gen_random_uuid(), org, minimal))::uuid;
  perform dp_test.ok(
    (select status = 'draft' and organizer_id = org and title = minimal ->> 'title'
        and event_type = 'social' and city = 'boston'
        and description is null and location is null and address is null
        and price_type is null and price_amount is null and rsvp_link is null
        and image_url is null
       from public.events where id = draft_id),
    'incomplete organizer draft did not keep partial fields');

  -- A later partial edit keeps existing data and leaves untouched fields null.
  perform dp_test.run('authenticated', owner_u, false, format(
    'select public.organizer_update_event(%L, %L::jsonb)::text',
    draft_id,
    jsonb_build_object('description', 'Added later', 'location', 'Main Hall')));
  perform dp_test.ok(
    (select status = 'draft' and title = minimal ->> 'title' and city = 'boston'
        and event_type = 'social' and event_date = (minimal ->> 'event_date')::timestamptz
        and description = 'Added later' and location = 'Main Hall'
        and address is null and price_type is null and rsvp_link is null
       from public.events where id = draft_id),
    'partial organizer edit did not preserve incomplete draft');

  -- The moderator composer also saves an incomplete draft.
  composer_draft := dp_test.run('authenticated', admin_u, true, format(
    'select public.save_event_with_entities(%L, null, %L::jsonb, false)::text',
    gen_random_uuid(),
    minimal || jsonb_build_object('title', 'Composer Draft ' || tag)))::uuid;
  perform dp_test.ok(
    (select status = 'draft' and title = 'Composer Draft ' || tag
        and description is null and location is null and address is null
        and event_time is null and recurrence is null
       from public.events where id = composer_draft),
    'incomplete composer draft did not persist partial information');
end $$;
rollback;
\echo 'PASS event draft persistence: incomplete events save as drafts and partial edits preserve data'
