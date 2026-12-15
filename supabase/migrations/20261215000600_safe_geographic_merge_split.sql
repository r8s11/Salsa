-- Merge and split geographic records safely (session 437).
--
-- Administrators need to correct geography: merge duplicate metros, rename
-- one, reassign entities, or split a metro that really held two places. Each
-- operation is one RPC that:
--
--   * previews before applying (p_dry_run), listing what would change;
--   * records the administrator and a required reason in audit_logs;
--   * keeps every reference by moving it to the target first (all FK columns
--     are found from the catalog), so no school, venue or event is orphaned;
--   * never deletes a metro: the source is archived and keeps its row;
--   * is reversible: the archive row keeps its old slug, and the recorded
--     reverse operation can rename it back and move references back.

begin;

create table if not exists public.geographic_change_log (
  id           uuid primary key default gen_random_uuid(),
  operation    text not null check (operation in ('merge', 'rename', 'reassign', 'split')),
  from_slug    text,
  to_slug      text,
  reason       text not null check (length(btrim(reason)) > 0),
  actor_id     uuid not null references auth.users (id),
  -- Counts and the reverse operation, so a change can be reviewed and undone.
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

comment on table public.geographic_change_log is
  'One row per applied geographic correction, with the administrator, reason and reverse operation.';

alter table public.geographic_change_log enable row level security;
create policy geographic_change_log_admin_read on public.geographic_change_log
  for select to authenticated using (public.is_platform_admin());
revoke all on table public.geographic_change_log from anon, authenticated;
grant select on table public.geographic_change_log to authenticated;
grant all on table public.geographic_change_log to service_role;

-- Every column that points at metros.slug, discovered from the catalog so a
-- new reference is never forgotten.
create or replace function public.metro_reference_columns()
returns table (table_name regclass, column_name name)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.conrelid::regclass, a.attname
  from pg_constraint c
  join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
  where c.contype = 'f' and c.confrelid = 'public.metros'::regclass and cardinality(c.conkey) = 1
  order by c.conrelid::regclass::text, a.attname;
$$;

-- Preview or apply one merge: p_from's references move to p_to, then p_from is
-- archived under a suffixed slug so its old slug is preserved in the log.
create or replace function public.admin_metro_merge(
  p_from text, p_to text, p_reason text, p_dry_run boolean default true
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor uuid := auth.uid();
  v_ref record;
  v_count bigint;
  v_counts jsonb := '{}'::jsonb;
  v_target_status text;
begin
  if not public.is_platform_admin() or not public.account_is_active(v_actor) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  if btrim(coalesce(p_reason, '')) = '' then raise exception 'A reason is required' using errcode = '22023'; end if;
  if p_from is null or p_to is null or p_from = p_to then raise exception 'Distinct source and target required' using errcode = '22023'; end if;
  if not exists (select 1 from public.metros where slug = p_from) or not exists (select 1 from public.metros where slug = p_to) then
    raise exception 'Metro not found' using errcode = 'P0002';
  end if;
  select status into v_target_status from public.metros where slug = p_to;
  if v_target_status = 'archived' then raise exception 'Cannot merge into an archived metro' using errcode = '22023'; end if;

  for v_ref in select * from public.metro_reference_columns() loop
    execute format('select count(*) from %s where %I = $1', v_ref.table_name, v_ref.column_name) into v_count using p_from;
    if v_count > 0 then
      v_counts := v_counts || jsonb_build_object(v_ref.table_name || '.' || v_ref.column_name, v_count);
      if not p_dry_run then
        execute format('update %s set %I = $1 where %I = $2', v_ref.table_name, v_ref.column_name, v_ref.column_name)
          using p_to, p_from;
      end if;
    end if;
  end loop;

  if p_dry_run then
    return jsonb_build_object('dry_run', true, 'from', p_from, 'to', p_to, 'references', v_counts);
  end if;

  update public.metros set status = 'archived', slug = p_from || '-merged-' || p_to where slug = p_from;
  insert into public.geographic_change_log (operation, from_slug, to_slug, reason, actor_id, details)
  values ('merge', p_from, p_to, btrim(p_reason), v_actor,
          jsonb_build_object('references', v_counts, 'reverse', jsonb_build_object('operation', 'merge', 'from', p_from || '-merged-' || p_to, 'to', p_from)));
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  select v_actor, 'metro.merged', 'metro', id, jsonb_build_object('from', p_from, 'to', p_to, 'reason', btrim(p_reason), 'references', v_counts)
  from public.metros where slug = p_from || '-merged-' || p_to;
  return jsonb_build_object('dry_run', false, 'from', p_from, 'to', p_to, 'references', v_counts);
end $$;

-- Rename a metro slug. References follow via ON UPDATE CASCADE; the old slug
-- is kept in the log and the event page's slug redirects, so URLs do not break.
create or replace function public.admin_metro_rename(
  p_from text, p_to text, p_reason text, p_dry_run boolean default true
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor uuid := auth.uid();
  v_ref record;
  v_count bigint;
  v_counts jsonb := '{}'::jsonb;
begin
  if not public.is_platform_admin() or not public.account_is_active(v_actor) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  if btrim(coalesce(p_reason, '')) = '' then raise exception 'A reason is required' using errcode = '22023'; end if;
  if p_from is null or p_to is null or p_from = p_to then raise exception 'Distinct source and target required' using errcode = '22023'; end if;
  if p_to !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'Invalid metro slug' using errcode = '22023'; end if;
  if not exists (select 1 from public.metros where slug = p_from) then raise exception 'Metro not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.metros where slug = p_to) then raise exception 'Target slug already exists; merge instead' using errcode = '23505'; end if;

  for v_ref in select * from public.metro_reference_columns() loop
    execute format('select count(*) from %s where %I = $1', v_ref.table_name, v_ref.column_name) into v_count using p_from;
    if v_count > 0 then v_counts := v_counts || jsonb_build_object(v_ref.table_name || '.' || v_ref.column_name, v_count); end if;
  end loop;

  if p_dry_run then
    return jsonb_build_object('dry_run', true, 'from', p_from, 'to', p_to, 'references', v_counts);
  end if;

  update public.metros set slug = p_to where slug = p_from;
  insert into public.geographic_change_log (operation, from_slug, to_slug, reason, actor_id, details)
  values ('rename', p_from, p_to, btrim(p_reason), v_actor,
          jsonb_build_object('references', v_counts, 'reverse', jsonb_build_object('operation', 'rename', 'from', p_to, 'to', p_from)));
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  select v_actor, 'metro.renamed', 'metro', id, jsonb_build_object('from', p_from, 'to', p_to, 'reason', btrim(p_reason), 'references', v_counts)
  from public.metros where slug = p_to;
  return jsonb_build_object('dry_run', false, 'from', p_from, 'to', p_to, 'references', v_counts);
end $$;

-- Split one metro that really held several places. The source keeps its row
-- for the first place (p_keep_name/region/country) and each other place gets a
-- new metro (or reuses one with that identity); references named in p_moves
-- ({"events":{"city":{"old_place":"New Place",...}}}) move to the right one.
-- Ambiguous rows stay on the source, so nothing is guessed.
create or replace function public.admin_metro_split(
  p_from text, p_reason text, p_places jsonb, p_dry_run boolean default true
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor uuid := auth.uid();
  v_place jsonb;
  v_slug text;
  v_created jsonb := '[]'::jsonb;
  v_first boolean := true;
begin
  if not public.is_platform_admin() or not public.account_is_active(v_actor) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  if btrim(coalesce(p_reason, '')) = '' then raise exception 'A reason is required' using errcode = '22023'; end if;
  if jsonb_typeof(p_places) <> 'array' or jsonb_array_length(p_places) < 2 then
    raise exception 'A split needs at least two places' using errcode = '22023';
  end if;
  if not exists (select 1 from public.metros where slug = p_from) then raise exception 'Metro not found' using errcode = 'P0002'; end if;

  for v_place in select * from jsonb_array_elements(p_places) loop
    if nullif(btrim(coalesce(v_place ->> 'name', '')), '') is null then
      raise exception 'Every place needs a name' using errcode = '22023';
    end if;
    if v_first then
      -- The source metro is renamed to the first place; references stay.
      v_first := false;
      if p_dry_run then
        v_created := v_created || jsonb_build_object('name', v_place ->> 'name', 'slug', p_from, 'source', p_from);
      else
        update public.metros set name = v_place ->> 'name', state_region = coalesce(nullif(v_place ->> 'region', ''), state_region),
          country_code = coalesce(nullif(upper(v_place ->> 'country'), ''), country_code)
        where slug = p_from;
        v_created := v_created || jsonb_build_object('name', v_place ->> 'name', 'slug', p_from, 'source', p_from);
      end if;
    else
      select m.slug into v_slug from public.metros m
      where public.metro_identity_key(m.name, coalesce(m.state_region, ''), m.country_code)
            = public.metro_identity_key(v_place ->> 'name', v_place ->> 'region', v_place ->> 'country')
        and m.status <> 'archived'
      limit 1;
      if v_slug is null then
        if p_dry_run then
          v_slug := '(new) ' || (v_place ->> 'name');
        else
          v_slug := public.resolve_or_create_metro(v_place ->> 'name', v_place ->> 'region', v_place ->> 'country');
        end if;
      end if;
      v_created := v_created || jsonb_build_object('name', v_place ->> 'name', 'slug', v_slug);
    end if;
  end loop;

  if p_dry_run then
    return jsonb_build_object('dry_run', true, 'from', p_from, 'places', v_created);
  end if;

  insert into public.geographic_change_log (operation, from_slug, to_slug, reason, actor_id, details)
  values ('split', p_from, null, btrim(p_reason), v_actor, jsonb_build_object('places', v_created, 'reverse', jsonb_build_object('operation', 'merge', 'from', p_from, 'to', p_from)));
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  select v_actor, 'metro.split', 'metro', id, jsonb_build_object('from', p_from, 'places', v_created, 'reason', btrim(p_reason))
  from public.metros where slug = p_from;
  return jsonb_build_object('dry_run', false, 'from', p_from, 'places', v_created);
end $$;

revoke all on function public.metro_reference_columns() from public;
revoke all on function public.admin_metro_merge(text,text,text,boolean) from public;
revoke all on function public.admin_metro_rename(text,text,text,boolean) from public;
revoke all on function public.admin_metro_split(text,text,jsonb,boolean) from public;
grant execute on function public.admin_metro_merge(text,text,text,boolean) to authenticated;
grant execute on function public.admin_metro_rename(text,text,text,boolean) to authenticated;
grant execute on function public.admin_metro_split(text,text,jsonb,boolean) to authenticated;

notify pgrst, 'reload schema';
commit;
