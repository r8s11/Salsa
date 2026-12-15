-- Disposable migrated database only; all fixture changes roll back.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/event_payload_validation.sql
\set ON_ERROR_STOP on
begin;
create schema epv_test;

create function epv_test.ok(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is distinct from true then raise exception 'FAILED: %', p_label; end if; end $$;

create function epv_test.run(p_role text, p_uid uuid, p_app_role text, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', case when p_uid is null then '' else jsonb_build_object(
    'sub', p_uid, 'role', p_role, 'app_metadata', jsonb_build_object('role', p_app_role))::text end, true);
  execute format('set local role %I', p_role);
  execute p_sql into v;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return v;
end $$;

create function epv_test.fails(p_role text, p_uid uuid, p_app_role text, p_sql text, p_state text, p_label text)
returns void language plpgsql as $$
declare s text; m text;
begin
  begin
    perform epv_test.run(p_role, p_uid, p_app_role, p_sql);
  exception when others then
    get stacked diagnostics s = returned_sqlstate, m = message_text;
    execute 'reset role';
    perform set_config('request.jwt.claims', '', true);
    if s = p_state then return; end if;
    raise exception 'FAILED: % (expected %, got %: %)', p_label, p_state, s, m;
  end;
  raise exception 'FAILED: % (expected %, but it succeeded)', p_label, p_state;
end $$;

do $$
#variable_conflict use_variable
declare
  admin_u uuid := gen_random_uuid();
  owner_u uuid := gen_random_uuid();
  member_u uuid := gen_random_uuid();
  moderator_u uuid := gen_random_uuid();
  tag text := 'epv-' || gen_random_uuid();
  org uuid := gen_random_uuid();
  pending uuid := gen_random_uuid();
  draft_id uuid;
  created_id uuid;
  base_payload jsonb := jsonb_build_object(
    'title', 'Validation Event ' || tag,
    'event_type', 'social',
    'city', 'boston',
    'event_date', (now() + interval '8 days')::text,
    'price_type', 'paid',
    'price_amount', '20'
  );
  ack jsonb := jsonb_build_object(
    'admission_payments', true,
    'signup_counts', true,
    'guest_notices', true,
    'version', '2026-11-14'
  );
begin
  insert into auth.users (id, email, email_confirmed_at)
  select u, 'epv-' || u || '@example.test', now()
    from unnest(array[admin_u, owner_u, member_u, moderator_u]) u;
  insert into public.profiles (id, status, display_name)
  select u, 'active', 'User ' || left(u::text, 4)
    from unnest(array[admin_u, owner_u, member_u, moderator_u]) u
  on conflict (id) do update set status = excluded.status;
  insert into public.organizers (id, name, slug, status)
  values (org, 'Validation Org ' || tag, 'epv-org-' || tag, 'active');
  insert into public.organizer_members (organizer_id, user_id, member_role, status)
  values (org, owner_u, 'owner', 'active');

  -- Shared validator itself rejects every canonical invalid field class.
  perform epv_test.fails('postgres', null, '', format(
    'select public.event_payload_validate(%L::jsonb)::text', base_payload - 'title'),
    '22023', 'title required');
  perform epv_test.fails('postgres', null, '', format(
    'select public.event_payload_validate((%L::jsonb) || jsonb_build_object(''title'', ''   ''))::text', base_payload),
    '22023', 'blank title');
  perform epv_test.fails('postgres', null, '', format(
    'select public.event_payload_validate((%L::jsonb) - ''event_type'')::text', base_payload),
    '22023', 'event type required');
  perform epv_test.fails('postgres', null, '', format(
    'select public.event_payload_validate((%L::jsonb) || jsonb_build_object(''event_type'', ''karaoke''))::text', base_payload),
    '22023', 'unknown event type');
  perform epv_test.fails('postgres', null, '', format(
    'select public.event_payload_validate((%L::jsonb) - ''city'')::text', base_payload),
    '22023', 'city required');
  perform epv_test.fails('postgres', null, '', format(
    'select public.event_payload_validate((%L::jsonb) || jsonb_build_object(''city'', ''atlantis''))::text', base_payload),
    '22023', 'unknown city');
  perform epv_test.fails('postgres', null, '', format(
    'select public.event_payload_validate((%L::jsonb) || jsonb_build_object(''event_date'', ''not-a-date''))::text', base_payload),
    '22023', 'invalid event date');
  perform epv_test.fails('postgres', null, '', format(
    'select public.event_payload_validate((%L::jsonb) || jsonb_build_object(''price_amount'', ''0''))::text', base_payload),
    '22023', 'non-positive paid price');
  perform epv_test.fails('postgres', null, '', format(
    'select public.event_payload_validate((%L::jsonb) || jsonb_build_object(''rsvp_link'', ''tickets.example''))::text', base_payload),
    '22023', 'non-http RSVP link');
  perform epv_test.fails('postgres', null, '', format(
    'select public.event_payload_validate((%L::jsonb) || jsonb_build_object(''contact_email'', ''not-an-email''))::text', base_payload),
    '22023', 'invalid contact email');
  perform epv_test.fails('postgres', null, '', format(
    'select public.event_payload_validate((%L::jsonb) || jsonb_build_object(''dance_styles'', (select jsonb_agg(''style'' || i) from generate_series(1,11) i)))::text', base_payload),
    '22023', 'too many dance styles');

  -- Organizer create uses the shared validator before inserting a draft.
  perform epv_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_create_event(%L, %L, %L::jsonb, false)::text',
    gen_random_uuid(), org, base_payload - 'title'),
    '22023', 'organizer create without title');
  perform epv_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_create_event(%L, %L, %L::jsonb, false)::text',
    gen_random_uuid(), org, base_payload - 'city'),
    '22023', 'organizer create without city');
  perform epv_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_create_event(%L, %L, %L::jsonb, false)::text',
    gen_random_uuid(), org, base_payload || jsonb_build_object('event_type', 'karaoke')),
    '22023', 'organizer create with unknown event type');
  perform epv_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_create_event(%L, %L, %L::jsonb, false)::text',
    gen_random_uuid(), org, base_payload || jsonb_build_object('rsvp_link', 'not-a-url')),
    '22023', 'organizer create with bad RSVP link');
  draft_id := epv_test.run('authenticated', owner_u, '', format(
    'select public.organizer_create_event(%L, %L, %L::jsonb, false)::text',
    gen_random_uuid(), org, base_payload))::uuid;
  perform epv_test.ok(draft_id is not null, 'valid organizer draft rejected');

  -- Organizer update and admin composer reject the same invalid fields.
  perform epv_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_update_event(%L, %L::jsonb)::text',
    draft_id, jsonb_build_object('rsvp_link', 'not-a-url')),
    '22023', 'organizer update with bad RSVP link');
  perform epv_test.fails('authenticated', owner_u, '', format(
    'select public.organizer_update_event(%L, %L::jsonb)::text',
    draft_id, jsonb_build_object('price_amount', '-5')),
    '22023', 'organizer update with negative paid price');
  perform epv_test.ok(
    (select price_amount = 20 and rsvp_link is null from public.events where id = draft_id),
    'failed organizer update changed the stored event');
  perform epv_test.fails('authenticated', admin_u, 'admin', format(
    'select public.save_event_with_entities(%L, null, %L::jsonb, false)::text',
    gen_random_uuid(), base_payload - 'city'),
    '22023', 'admin composer without city');
  perform epv_test.fails('authenticated', admin_u, 'admin', format(
    'select public.save_event_with_entities(%L, null, %L::jsonb, false)::text',
    gen_random_uuid(), base_payload || jsonb_build_object('price_amount', '0')),
    '22023', 'admin composer with zero paid price');
  perform epv_test.fails('authenticated', admin_u, 'admin', format(
    'select public.save_event_with_entities(%L, null, %L::jsonb, false)::text',
    gen_random_uuid(), base_payload || jsonb_build_object('contact_website', 'not-a-url')),
    '22023', 'admin composer with bad contact website');
  created_id := epv_test.run('authenticated', admin_u, 'admin', format(
    'select public.save_event_with_entities(%L, null, %L::jsonb, false)::text',
    gen_random_uuid(), base_payload))::uuid;
  perform epv_test.ok(created_id is not null, 'valid admin draft rejected');

  -- Member publication shares the field rules plus its current-date rule.
  perform epv_test.fails('authenticated', member_u, '', format(
    'select public.member_publish_event(%L, %L::jsonb)::text',
    gen_random_uuid(), (base_payload - 'title') || jsonb_build_object('publication_ack', ack)),
    '22023', 'member publish without title');
  perform epv_test.fails('authenticated', member_u, '', format(
    'select public.member_publish_event(%L, %L::jsonb)::text',
    gen_random_uuid(), base_payload || jsonb_build_object(
      'publication_ack', ack, 'event_date', (now() - interval '3 days')::text)),
    '22023', 'member publish with past date');
  perform epv_test.fails('authenticated', member_u, '', format(
    'select public.member_publish_event(%L, %L::jsonb)::text',
    gen_random_uuid(), base_payload || jsonb_build_object(
      'publication_ack', ack, 'dance_styles', (select jsonb_agg('style' || i) from generate_series(1,11) i))),
    '22023', 'member publish with too many dance styles');
  created_id := epv_test.run('authenticated', member_u, '', format(
    'select public.member_publish_event(%L, %L::jsonb)::text',
    gen_random_uuid(), base_payload || jsonb_build_object('publication_ack', ack)))::uuid;
  perform epv_test.ok(created_id is not null, 'valid member publish rejected');

  -- Moderator submission approval rejects missing required fields and invalid
  -- optional fields before publishing.
  insert into public.event_submissions (id, status, submitted_data)
  values (pending, 'pending', base_payload - 'title');
  perform epv_test.fails('authenticated', moderator_u, 'moderator', format(
    'select public.approve_event_submission(%L, ''{}'')::text', pending),
    'P0001', 'approval of submission without title');

  pending := gen_random_uuid();
  insert into public.event_submissions (id, status, submitted_data)
  values (pending, 'pending', base_payload || jsonb_build_object(
    'title', 'Invalid Approval ' || tag, 'rsvp_link', 'tickets.example'));
  perform epv_test.fails('authenticated', moderator_u, 'moderator', format(
    'select public.approve_event_submission(%L, ''{}'')::text', pending),
    '22023', 'approval of submission with bad RSVP link');
  perform epv_test.ok(
    not exists (select 1 from public.events where title = 'Invalid Approval ' || tag and status = 'approved'),
    'rejected submission published an event');
end $$;
rollback;
\echo 'PASS event payload validation: shared backend rules reject invalid events across every interface'
