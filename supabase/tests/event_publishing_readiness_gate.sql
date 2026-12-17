-- Disposable migrated database only; all fixture changes roll back.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/event_publishing_readiness_gate.sql
--
-- The server-side readiness gate (20261217000300_event_publishing_readiness_gate.sql)
-- is enforced inside materialize_event_submission(), so both the moderator
-- approval RPC and member self-publishing are covered. Blocking defects raise
-- 22023 with stable codes; advisory issues never block; authorization and the
-- submission lifecycle are unchanged.
\set ON_ERROR_STOP on
begin;
create schema rg_test;

create function rg_test.ok(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is distinct from true then raise exception 'FAILED: %', p_label; end if; end $$;

-- Runs one statement as a client role with a JWT, returning its single text result.
create function rg_test.run(p_role text, p_uid uuid, p_admin boolean, p_sql text) returns text language plpgsql as $$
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

create function rg_test.fails(p_role text, p_uid uuid, p_admin boolean, p_sql text, p_state text, p_label text)
returns void language plpgsql as $$
declare s text; m text;
begin
  begin
    perform rg_test.run(p_role, p_uid, p_admin, p_sql);
  exception when others then
    get stacked diagnostics s = returned_sqlstate, m = message_text;
    execute 'reset role';
    if s = p_state then return; end if;
    raise exception 'FAILED: % (expected %, got %: %)', p_label, p_state, s, m;
  end;
  raise exception 'FAILED: % (expected %, but it succeeded)', p_label, p_state;
end $$;

-- A pending submission inserted the way the client does; p_extra overrides fields.
create function rg_test.submit(p_owner uuid, p_extra jsonb default '{}') returns uuid language plpgsql as $$
declare v uuid := gen_random_uuid();
begin
  perform rg_test.run('authenticated', p_owner, false, format(
    'insert into public.event_submissions (id, submitter_id, status, submitted_data) values (%L, %L, ''pending'', %L) returning id::text',
    v, p_owner, jsonb_build_object(
      'title', 'Readiness Night', 'event_type', 'social', 'event_types', jsonb_build_array('social'),
      'city', 'boston', 'event_date', (now() + interval '5 days')::text, 'recurrence', '',
      'location', 'The Hall', 'address', '1 Main St', 'description', 'A real night of salsa and bachata dancing for everyone.',
      'price_type', 'free') || p_extra));
  return v;
end $$;

create function rg_test.pending(p_submission uuid) returns boolean language sql as $$
  select status = 'pending' and approved_event_id is null from public.event_submissions where id = p_submission
$$;

-- One approval attempt as a moderator, returning the raised codes or a success note.
create function rg_test.approve(p_admin uuid, p_submission uuid, p_terms uuid[])
returns text language plpgsql as $$
declare v text;
begin
  begin
    v := rg_test.run('authenticated', p_admin, true,
      format('select public.approve_event_submission(%L, %L)::text', p_submission, p_terms));
    return 'approved:' || v;
  exception when others then
    return sqlerrm;
  end;
end $$;

do $$
#variable_conflict use_variable
declare
  member uuid := gen_random_uuid();
  admin_u uuid := gen_random_uuid();
  tag text := 'rg-' || gen_random_uuid();
  sub uuid;
  bad text;
  result text;
  events_before bigint;
begin
  insert into auth.users (id, email, email_confirmed_at) values
    (member, tag || '-m@example.test', now()),
    (admin_u, tag || '-a@example.test', now());
  insert into public.profiles (id, status) values (member, 'active'), (admin_u, 'active')
  on conflict (id) do update set status = excluded.status;

  -- A complete submission is approvable, and advisory gaps (no flyer, no
  -- dance styles, no host) do not block.
  sub := rg_test.submit(member);
  events_before := (select count(*) from public.events);
  result := rg_test.approve(admin_u, sub, '{}');
  perform rg_test.ok(result like 'approved:%', 'complete submission approves: ' || result);
  perform rg_test.ok((select count(*) from public.events) = events_before + 1, 'approval created exactly one event');

  -- No place: the event names no venue and no address.
  sub := rg_test.submit(member, '{"location": "", "address": ""}');
  events_before := (select count(*) from public.events);
  result := rg_test.approve(admin_u, sub, '{}');
  perform rg_test.ok(result like '%place_missing%', 'missing place blocks: ' || result);
  perform rg_test.ok(rg_test.pending(sub), 'a blocked approval leaves the submission pending');
  perform rg_test.ok((select count(*) from public.events) = events_before, 'a blocked approval creates no event');

  -- No title: the materializer's own pre-check refuses it first, and the gate
  -- reports the same defect by its stable code for any payload that reaches it.
  sub := rg_test.submit(member, '{"title": "  "}');
  result := rg_test.approve(admin_u, sub, '{}');
  perform rg_test.ok(result like '%missing title%', 'missing title blocks: ' || result);
  perform rg_test.ok(rg_test.pending(sub), 'a titleless submission stays pending');

  -- Unreadable date.
  sub := rg_test.submit(member, '{"event_date": "next friday"}');
  result := rg_test.approve(admin_u, sub, '{}');
  perform rg_test.ok(result like '%date_invalid%', 'unreadable date blocks: ' || result);

  -- A city that is not a known metro.
  sub := rg_test.submit(member, '{"city": "atlantis"}');
  result := rg_test.approve(admin_u, sub, '{}');
  perform rg_test.ok(result like '%city_missing%', 'unknown city blocks: ' || result);

  -- Paid with an unreadable or non-positive amount.
  foreach bad in array array['abc', '0', '-5', ''] loop
    sub := rg_test.submit(member, jsonb_build_object('price_type', 'paid', 'price_amount', bad));
    result := rg_test.approve(admin_u, sub, '{}');
    perform rg_test.ok(result like '%price_amount_invalid%', 'paid amount ' || quote_literal(bad) || ' blocks: ' || result);
  end loop;

  -- Paid with a real amount, and an event with no price type at all, both pass.
  sub := rg_test.submit(member, '{"price_type": "paid", "price_amount": "15.00"}');
  perform rg_test.ok(rg_test.approve(admin_u, sub, '{}') like 'approved:%', 'a real paid amount approves');
  sub := rg_test.submit(member, '{"price_type": "", "description": "Dance."}');
  perform rg_test.ok(rg_test.approve(admin_u, sub, '{}') like 'approved:%', 'missing price type is advisory');

  -- A moderator's edited payload is what the gate reads.
  sub := rg_test.submit(member);
  perform rg_test.run('authenticated', admin_u, true,
    format('update public.event_submissions set edited_data = ''{"location": "", "address": ""}''::jsonb, edited_data_by = %L where id = %L returning id::text', admin_u, sub));
  result := rg_test.approve(admin_u, sub, '{}');
  perform rg_test.ok(result like '%place_missing%', 'the gate reads the effective (edited) payload: ' || result);

  -- Authorization is unchanged: members cannot approve, anon cannot call, and
  -- the gate functions are not client-callable.
  sub := rg_test.submit(member);
  perform rg_test.fails('authenticated', member, false,
    format('select public.approve_event_submission(%L, ''{}'')::text', sub), '42501', 'members still cannot approve');
  perform rg_test.fails('anon', null, false,
    format('select public.approve_event_submission(%L, ''{}'')::text', sub), '42501', 'anon cannot approve');
  perform rg_test.fails('authenticated', member, false,
    'select public.event_payload_readiness_errors(''{}''::jsonb)::text', '42501', 'gate function is not client-callable');
  perform rg_test.fails('authenticated', member, false,
    'select public.enforce_event_payload_readiness(''{}''::jsonb)::text', '42501', 'enforce function is not client-callable');

  -- The pure check itself, called as the migration owner, returns stable codes only.
  perform rg_test.ok(
    public.event_payload_readiness_errors('{"title": "", "event_type": "social", "city": "boston", "event_date": "bad", "location": "", "address": ""}')
      @> array['title_missing', 'date_invalid', 'place_missing'],
    'readiness codes are stable and complete for one payload');
  perform rg_test.ok(
    public.event_payload_readiness_errors('{"title": "Ok", "event_type": "social", "city": "boston", "event_date": "2030-01-01T00:00:00Z", "location": "Hall"}')
      = '{}',
    'a complete payload has no blocking codes');

  raise notice 'event_publishing_readiness_gate: all checks passed';
end $$;

rollback;
