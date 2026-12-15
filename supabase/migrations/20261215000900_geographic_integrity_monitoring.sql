-- Geographic integrity monitoring (session 444).
--
-- Runs on a schedule and only reads: it never corrects data. Every finding is
-- one row with a stable code, a severity and the record it concerns, so a
-- later session (or an administrator in 443) decides what to do.
--
-- Findings are recorded in `geographic_integrity_findings`, one run per call
-- (`run_id`), which is the auditable record of what was detected and when.
-- A finding that disappears is marked resolved on the next run; nothing is
-- deleted.

begin;

create table if not exists public.geographic_integrity_findings (
  id          uuid primary key default gen_random_uuid(),
  run_id      uuid not null,
  code        text not null,
  severity    text not null check (severity in ('critical', 'high', 'medium', 'low')),
  -- Which record: e.g. 'metro', 'school', 'venue'.
  entity_type text not null,
  entity_id   uuid,
  -- Human-readable subject, e.g. a slug or name (kept if the row is later removed).
  subject     text,
  details     jsonb not null default '{}'::jsonb,
  detected_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by_run uuid
);

create index if not exists geographic_integrity_findings_open_idx
  on public.geographic_integrity_findings (code, severity) where resolved_at is null;
create index if not exists geographic_integrity_findings_run_idx
  on public.geographic_integrity_findings (run_id);

comment on table public.geographic_integrity_findings is
  'Scheduled geographic integrity findings. Append-only per run; resolved rows are kept for history.';

alter table public.geographic_integrity_findings enable row level security;
create policy geographic_integrity_findings_admin_read on public.geographic_integrity_findings
  for select to authenticated using (public.is_platform_admin());
revoke all on table public.geographic_integrity_findings from anon, authenticated;
grant select on table public.geographic_integrity_findings to authenticated;
grant all on table public.geographic_integrity_findings to service_role;

-- Collect every inconsistency into one temporary list, then persist it.
create or replace function public.run_geographic_integrity_check()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_run uuid := gen_random_uuid();
  v_created int := 0;
  v_resolved int := 0;
  v_open jsonb;
begin
  -- A scheduled run may reuse one session: start from an empty list.
  drop table if exists _findings;
  create temp table _findings (
    code text, severity text, entity_type text, entity_id uuid, subject text, details jsonb
  ) on commit drop;

  -- Two live metros with one identity (the unique index should prevent it;
  -- this catches rows inserted before it or with a different country casing).
  insert into _findings
  select 'duplicate-metro-identity', 'critical', 'metro', (array_agg(m.id order by m.slug))[1], m2.key,
         jsonb_build_object('slugs', jsonb_agg(m.slug order by m.slug))
  from public.metros m
  cross join lateral (select public.metro_identity_key(m.name, coalesce(m.state_region, ''), m.country_code) as key) m2
  where m.status <> 'archived'
  group by m2.key having count(*) > 1;

  -- A live metro whose region or country is not a two-letter code.
  insert into _findings
  select 'invalid-metro-region', 'high', 'metro', m.id, m.slug,
         jsonb_build_object('state_region', m.state_region, 'country_code', m.country_code)
  from public.metros m
  where m.status <> 'archived'
    and (m.country_code !~ '^[A-Z]{2}$' or (m.state_region is not null and m.state_region !~ '^[A-Z]{2}$'));

  -- A metro with half a coordinate pair, or one outside the valid range.
  insert into _findings
  select 'invalid-metro-coordinates', 'high', 'metro', m.id, m.slug,
         jsonb_build_object('latitude', m.latitude, 'longitude', m.longitude)
  from public.metros m
  where (m.latitude is null) <> (m.longitude is null)
     or m.latitude not between -90 and 90 or m.longitude not between -180 and 180;

  -- Venue/artist metro references that point at an archived metro.
  insert into _findings
  select 'archived-metro-reference', 'medium', 'venue', v.id, v.slug,
         jsonb_build_object('metro_slug', v.metro_slug)
  from public.venues v join public.metros m on m.slug = v.metro_slug
  where m.status = 'archived'
  union all
  select 'archived-metro-reference', 'medium', 'artist', a.id, a.slug,
         jsonb_build_object('metro_slug', a.metro_slug)
  from public.artists a join public.metros m on m.slug = a.metro_slug
  where m.status = 'archived';

  -- A location row pointing at a metro that no longer exists (the FK should
  -- prevent it; a row restored from an old dump would not have it).
  insert into _findings
  select 'orphaned-location-metro', 'high', 'entity_location', l.id, l.label,
         jsonb_build_object('metro_slug', l.metro_slug)
  from public.entity_locations l
  where l.metro_slug is not null and not exists (select 1 from public.metros m where m.slug = l.metro_slug);

  -- Event with a city that is not a metro (inserted before the FK or via a
  -- restored dump).
  insert into _findings
  select 'event-unknown-city', 'high', 'event', e.id, e.title,
         jsonb_build_object('city', e.city)
  from public.events e
  where not exists (select 1 from public.metros m where m.slug = e.city);

  -- School with an address city but no metro: a submission that never resolved.
  insert into _findings
  select 'school-missing-metro', 'medium', 'school', s.id, s.slug,
         jsonb_build_object('city', s.city, 'state_region', s.state_region, 'country', s.country)
  from public.schools s
  where s.metro_slug is null and nullif(btrim(coalesce(s.city, '')), '') is not null;

  -- A US entity whose region text is not a two-letter code.
  insert into _findings
  select 'invalid-us-region', 'medium', 'school', s.id, s.slug,
         jsonb_build_object('state_region', s.state_region, 'country', s.country)
  from public.schools s
  where upper(coalesce(s.country, '')) = 'US' and nullif(btrim(coalesce(s.state_region, '')), '') is not null
    and btrim(s.state_region) !~ '^[A-Za-z]{2}$'
  union all
  select 'invalid-us-region', 'medium', 'venue', v.id, v.slug,
         jsonb_build_object('state_region', v.state_region, 'country', v.country)
  from public.venues v
  where upper(coalesce(v.country, '')) = 'US' and nullif(btrim(coalesce(v.state_region, '')), '') is not null
    and btrim(v.state_region) !~ '^[A-Za-z]{2}$';

  -- A venue with a city but no resolved metro (the 465 trigger did not fire).
  insert into _findings
  select 'venue-missing-metro', 'low', 'venue', v.id, v.slug,
         jsonb_build_object('city', v.city, 'state_region', v.state_region)
  from public.venues v
  where v.metro_slug is null and nullif(btrim(coalesce(v.city, '')), '') is not null;

  insert into public.geographic_integrity_findings
    (run_id, code, severity, entity_type, entity_id, subject, details)
  select v_run, f.code, f.severity, f.entity_type, f.entity_id, f.subject, f.details
  from _findings f
  where not exists (
    select 1 from public.geographic_integrity_findings o
    where o.resolved_at is null and o.code = f.code
      and o.entity_type = f.entity_type and o.entity_id is not distinct from f.entity_id
      and o.subject is not distinct from f.subject)
  ;
  get diagnostics v_created = row_count;

  -- Resolve open findings this run no longer reports.
  update public.geographic_integrity_findings o
  set resolved_at = now(), resolved_by_run = v_run
  where o.resolved_at is null
    and not exists (
      select 1 from _findings f
      where f.code = o.code and f.entity_type = o.entity_type
        and f.entity_id is not distinct from o.entity_id and f.subject is not distinct from o.subject)
  ;
  get diagnostics v_resolved = row_count;

  select coalesce(jsonb_agg(jsonb_build_object(
    'code', f.code, 'severity', f.severity, 'entityType', f.entity_type,
    'subject', f.subject, 'details', f.details
  ) order by case f.severity when 'critical' then 0 when 'high' then 1 when 'medium' then 2 else 3 end, f.code, f.subject), '[]'::jsonb)
  into v_open from _findings f;

  insert into public.audit_logs (actor_id, action, entity_type, metadata)
  values (auth.uid(), 'geography.integrity_run', 'metro',
          jsonb_build_object('run_id', v_run, 'created', v_created, 'resolved', v_resolved,
                             'by_severity', v_open));

  return jsonb_build_object('runId', v_run, 'created', v_created, 'resolved', v_resolved,
    'bySeverity', jsonb_build_object(
      'critical', (select count(*) from _findings where severity = 'critical'),
      'high', (select count(*) from _findings where severity = 'high'),
      'medium', (select count(*) from _findings where severity = 'medium'),
      'low', (select count(*) from _findings where severity = 'low')),
    'open', v_open);
end $$;

-- Scheduled runs have no user; the function reads auth.uid() only for the audit row,
-- which may be null, so the scheduler can call it directly.
revoke all on function public.run_geographic_integrity_check() from public;
grant execute on function public.run_geographic_integrity_check() to service_role;

notify pgrst, 'reload schema';
commit;
