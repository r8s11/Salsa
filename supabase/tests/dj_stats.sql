-- Acceptance for session 29's owner stats and public visit counter RPCs
-- (dj_stats, dj_visit_count). Disposable migrated database only; everything rolls
-- back. Roles exercised: anon, member, owner, blocked member, admin.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/dj_stats.sql
\set ON_ERROR_STOP on
begin;
create schema djstats_test;

create function djstats_test.ok(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is distinct from true then raise exception 'FAILED: %', p_label; end if; end $$;

-- Runs one statement as a client role with the given JWT, returning its single text result.
create function djstats_test.run(p_role text, p_uid uuid, p_admin boolean, p_sql text) returns text language plpgsql as $$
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

create function djstats_test.fails(p_role text, p_uid uuid, p_admin boolean, p_sql text, p_state text, p_label text)
returns void language plpgsql as $$
declare s text; m text;
begin
  begin
    perform djstats_test.run(p_role, p_uid, p_admin, p_sql);
  exception when others then
    get stacked diagnostics s = returned_sqlstate, m = message_text;
    if s = p_state then return; end if;
    raise exception 'FAILED: % (expected %, got %: %)', p_label, p_state, s, m;
  end;
  raise exception 'FAILED: % (expected %, but it succeeded)', p_label, p_state;
end $$;

do $$
#variable_conflict use_variable
declare
  owner_id uuid := gen_random_uuid(); member_id uuid := gen_random_uuid();
  blocked_id uuid := gen_random_uuid(); admin_id uuid := gen_random_uuid();
  extra_id uuid := gen_random_uuid(); gone_id uuid := gen_random_uuid();
  dj uuid := gen_random_uuid(); quiet uuid := gen_random_uuid();
  untracked uuid := gen_random_uuid(); off uuid := gen_random_uuid();
  archived uuid := gen_random_uuid(); review uuid := gen_random_uuid();
  slug text := 'stats-' || dj; quiet_slug text := 'quiet-' || quiet;
  untracked_slug text := 'fresh-' || untracked; off_slug text := 'off-' || off;
  archived_slug text := 'gone-' || archived; review_slug text := 'review-' || review;
  today date := (now() at time zone 'UTC')::date;
  zeros jsonb := jsonb_build_object('visit', 0, 'music_play', 0, 'share', 0, 'event_click', 0);
  want jsonb; got text;
begin
  insert into auth.users(id, email) values
    (owner_id, owner_id || '@example.test'), (member_id, member_id || '@example.test'),
    (blocked_id, blocked_id || '@example.test'), (admin_id, admin_id || '@example.test'),
    (extra_id, extra_id || '@example.test'), (gone_id, gone_id || '@example.test');
  update public.profiles set onboarding_completed_at = now()
   where id in (owner_id, member_id, blocked_id, admin_id, extra_id, gone_id);
  update public.profiles set status = 'suspended' where id = gone_id;

  insert into public.djs(id, name, slug, presentation) values
    (dj, 'Stats DJ', slug, '{"show_visit_counter": true}'),
    (quiet, 'Quiet DJ', quiet_slug, '{"show_visit_counter": true}'),
    (untracked, 'Fresh DJ', untracked_slug, '{"show_visit_counter": true}'),
    (off, 'Counter Off DJ', off_slug, '{}');
  insert into public.djs(id, name, slug, status, presentation) values
    (archived, 'Archived DJ', archived_slug, 'archived', '{"show_visit_counter": true}'),
    (review, 'Review DJ', review_slug, 'needs_review', '{"show_visit_counter": true}');
  insert into public.entity_members(entity_kind, entity_id, user_id, member_role, status)
  select 'dj', x.id, owner_id, 'owner', 'active' from (values (dj), (quiet), (untracked)) x(id);
  insert into public.dj_blocks(dj_id, user_id) values (dj, blocked_id);
  insert into public.dj_follows(dj_id, user_id) values (dj, member_id), (dj, extra_id), (dj, gone_id);

  insert into public.dj_booking_inquiries(dj_id, name, email, event_date, event_location, event_type, message, email_key)
  values (dj, 'Ada', 'ada@example.test', today + 30, 'Ballroom A', 'social',
          'Would love to book you for our social.', repeat('a', 64)),
         (dj, 'Bo', 'bo@example.test', today + 40, 'Ballroom B', 'wedding',
          'Wedding reception, four hours, your call.', repeat('b', 64)),
         (dj, 'Cy', 'cy@example.test', today + 50, 'Loft C', 'private_party',
          'Private birthday party in a loft space.', repeat('c', 64)),
         (quiet, 'Di', 'di@example.test', today + 60, 'Hall D', 'workshop',
          'Workshop afterparty, short set requested.', repeat('d', 64));
  update public.dj_booking_inquiries set status = 'replied' where email = 'bo@example.test';
  update public.dj_booking_inquiries set status = 'archived' where email = 'cy@example.test';

  insert into public.dj_metric_daily(dj_id, day, metric, count) values
    (dj, today, 'visit', 2), (dj, today - 3, 'music_play', 1), (dj, today - 6, 'event_click', 4),
    (dj, today - 7, 'share', 3), (dj, today - 8, 'event_click', 5), (dj, today - 29, 'visit', 7),
    (dj, today - 30, 'visit', 9), (dj, today - 40, 'visit', 11),
    (quiet, today - 40, 'visit', 1);

  -- Grants: owner-only read, public counter.
  perform djstats_test.ok(
    has_function_privilege('anon', 'public.dj_stats(uuid)', 'EXECUTE') is false
    and has_function_privilege('authenticated', 'public.dj_stats(uuid)', 'EXECUTE'),
    'dj_stats is authenticated-only');
  perform djstats_test.ok(
    has_function_privilege('anon', 'public.dj_visit_count(text)', 'EXECUTE')
    and has_function_privilege('authenticated', 'public.dj_visit_count(text)', 'EXECUTE'),
    'dj_visit_count is public');

  -- Owner-only: anon, member, blocked member and admin are all refused (42501).
  perform djstats_test.fails('anon', null, false, format('select public.dj_stats(%L)::text', dj), '42501', 'anon denied stats');
  perform djstats_test.fails('authenticated', member_id, false, format('select public.dj_stats(%L)::text', dj), '42501', 'member denied stats');
  perform djstats_test.fails('authenticated', blocked_id, false, format('select public.dj_stats(%L)::text', dj), '42501', 'blocked member denied stats');
  perform djstats_test.fails('authenticated', admin_id, true, format('select public.dj_stats(%L)::text', dj), '42501', 'admin cannot act as the DJ');
  perform djstats_test.fails('authenticated', owner_id, false, 'select public.dj_stats(null)::text', '42501', 'unknown dj denied');

  -- Owner payload: 7-day and 30-day UTC windows ending today, first recorded day,
  -- follower total counting only active accounts, every inquiry received.
  got := djstats_test.run('authenticated', owner_id, false, format('select public.dj_stats(%L)::text', dj));
  want := jsonb_build_object(
    'tracking_since', (today - 40)::text,
    'days_7', jsonb_build_object('visit', 2, 'music_play', 1, 'share', 0, 'event_click', 4),
    'days_30', jsonb_build_object('visit', 9, 'music_play', 1, 'share', 3, 'event_click', 9),
    'followers', 2,
    'inquiries', 3);
  perform djstats_test.ok(got::jsonb = want, 'owner stats payload');

  -- Tracked but silent lately: real zeros, not untracked.
  got := djstats_test.run('authenticated', owner_id, false, format('select public.dj_stats(%L)::text', quiet));
  want := jsonb_build_object('tracking_since', (today - 40)::text, 'days_7', zeros, 'days_30', zeros,
    'followers', 0, 'inquiries', 1);
  perform djstats_test.ok(got::jsonb = want, 'zero counts with tracking_since');

  -- Nothing recorded yet: tracking_since null, no fabricated date.
  got := djstats_test.run('authenticated', owner_id, false, format('select public.dj_stats(%L)::text', untracked));
  want := jsonb_build_object('tracking_since', null, 'days_7', zeros, 'days_30', zeros,
    'followers', 0, 'inquiries', 0);
  perform djstats_test.ok(got::jsonb = want, 'untracked page reads null, not a date');

  -- Public counter: total visits, null when the counter is hidden or the listing is
  -- hidden/inactive. Visits are instrumented, so 0 is a real zero.
  got := djstats_test.run('anon', null, false, format('select public.dj_visit_count(%L)::text', slug));
  perform djstats_test.ok(got = '29', 'anon reads the visit tally');
  got := djstats_test.run('authenticated', member_id, false, format('select public.dj_visit_count(%L)::text', slug));
  perform djstats_test.ok(got = '29', 'member reads the same tally');
  got := djstats_test.run('authenticated', owner_id, false, format('select public.dj_visit_count(%L)::text', untracked_slug));
  perform djstats_test.ok(got = '0', 'instrumented zero stays zero');
  got := djstats_test.run('anon', null, false, format('select public.dj_visit_count(%L)::text', off_slug));
  perform djstats_test.ok(got is null, 'hidden counter reads null');
  got := djstats_test.run('anon', null, false, format('select public.dj_visit_count(%L)::text', archived_slug));
  perform djstats_test.ok(got is null, 'archived listing reads null');
  got := djstats_test.run('anon', null, false, format('select public.dj_visit_count(%L)::text', review_slug));
  perform djstats_test.ok(got is null, 'inactive listing reads null');
  got := djstats_test.run('anon', null, false, format('select public.dj_visit_count(%L)::text', 'no-such-dj'));
  perform djstats_test.ok(got is null, 'unknown slug reads null');
end $$;
rollback;
