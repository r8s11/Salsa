-- Disposable migrated database only. Fixture changes roll back.
-- psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/geographic_foundation.sql
--
-- Geographic foundation regression contract (sessions 456, 457, 461, 462, 473):
--   1. Canonical lookup finds an existing metro by name and region, and the
--      same city never creates a duplicate.
--   2. A new city is created once; a second resolve returns the same metro.
--   3. A region spelled as a full name still matches the metro's code.
--   4. School/venue writes resolve an existing metro instead of leaving null.
--   5. The integrity audit and the reconciliation report real problems and
--      only change what is safe.
\set ON_ERROR_STOP on
begin;
create schema gf_test;

create function gf_test.ok(value boolean, label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'FAILED: %', label; end if; end $$;

do $$
declare
  v_first text;
  v_second text;
  v_found text;
  v_school_metro text;
  v_venue_metro text;
  v_audit jsonb;
  v_reconcile jsonb;
  v_region text;
begin
  -- 1. Canonical lookup and no duplicate on resolve.
  v_first := public.resolve_or_create_metro('Boston', 'MA', 'US', 42.36::double precision, -71.06::double precision);
  v_second := public.resolve_or_create_metro('boston', 'Massachusetts', 'US', null, null);
  perform gf_test.ok(v_first = v_second, 'resolving the same city twice creates one metro');
  v_found := public.find_metro('Boston', 'Massachusetts', 'US');
  perform gf_test.ok(v_found = v_first, 'find_metro matches a full region name to the code');

  -- 2. A genuinely new city is created once.
  v_first := public.resolve_or_create_metro('Gf Test City', 'TX', 'US', 30.0::double precision, -97.0::double precision);
  v_second := public.resolve_or_create_metro('GF Test City', 'Texas', 'US', null, null);
  perform gf_test.ok(v_first = v_second, 'a new city resolves to one metro');
  perform gf_test.ok((select count(*) from public.metros where slug like 'gf-test-city%') = 1,
    'exactly one row exists for the new city');

  -- 3. Entity writes resolve their metro.
  insert into public.schools(name, slug, city, state_region) values ('Gf School', 'gf-school', 'Boston', 'MA');
  select metro_slug into v_school_metro from public.schools where slug = 'gf-school';
  perform gf_test.ok(v_school_metro = 'boston', 'a school in Boston resolves to boston');
  insert into public.venues(name, slug, city, state_region) values ('Gf Venue', 'gf-venue', 'Boston', 'MA');
  select metro_slug into v_venue_metro from public.venues where slug = 'gf-venue';
  perform gf_test.ok(v_venue_metro is not null, 'a venue with a city resolves a metro');

  -- 4. Audit reports, reconciliation only changes what is safe.
  update public.metros set state_region = 'Massachusetts' where slug = 'boston';
  v_audit := public.audit_geographic_data();
  perform gf_test.ok((v_audit->>'regionStoredAsName')::int >= 1, 'audit reports a region stored as a name');
  v_reconcile := public.reconcile_geographic_data(false);
  perform gf_test.ok((v_reconcile->>'applied')::boolean = false, 'audit-only call changes nothing');
  select state_region into v_region from public.metros where slug = 'boston';
  perform gf_test.ok(v_region = 'Massachusetts', 'audit-only leaves the value unchanged');
  v_reconcile := public.reconcile_geographic_data(true);
  select state_region into v_region from public.metros where slug = 'boston';
  perform gf_test.ok(v_region = 'MA', 'apply fixes the region code');
  perform gf_test.ok((select count(*) from public.metros where slug = 'boston') = 1, 'no metro is merged or deleted');
end $$;

rollback;
