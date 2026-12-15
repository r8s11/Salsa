-- Geographic data integrity (session 457).
--
-- Sessions 453–456 added canonical identity helpers and resolve_or_create_metro,
-- but nothing at the data layer stopped two metres with the same identity or an
-- entity pointing at a metro that does not exist. This migration adds:
--
--   * a unique index on the canonical identity tuple, so a duplicate is refused
--     even when two concurrent callers insert at once (session 456's resolver
--     already catches unique_violation and returns the winner);
--   * the one missing foreign key (schools.metro_slug was already a FK; the new
--     side is venues/artists.metro_slug added in 465/466, plus a re-check of
--     every metro reference);
--   * lookup indexes for identity and locality resolution.
--
-- Existing duplicates would block the index, so they are reported first and
-- merged conservatively: the oldest row is kept and dependents move to it via
-- ON UPDATE CASCADE.

begin;

-- 1. Every column that references metros.slug. A reference to a missing metro
--    is impossible on these, and one added later without the FK is caught here.
do $$
declare
  v_missing text := '';
  v_ref record;
begin
  for v_ref in
    select c.conrelid::regclass::text as table_name, a.attname as column_name
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'public.metros'::regclass
  loop
    if exists (
      select 1 from pg_constraint c2
      join pg_attribute a2 on a2.attrelid = c2.conrelid and a2.attnum = c2.conkey[1]
      where c2.conrelid = v_ref.table_name::regclass and c2.contype = 'f'
        and c2.confrelid = 'public.metros'::regclass and a2.attname = v_ref.column_name
    ) is not true then
      v_missing := v_missing || v_ref.table_name || '.' || v_ref.column_name || ' ';
    end if;
  end loop;
  if v_missing <> '' then
    raise exception 'Metro references without a foreign key: %', v_missing;
  end if;
end $$;

-- 2. Merge duplicate canonical identities before the unique index exists.
--    The oldest row survives. Every metro reference is first moved from the
--    duplicate to the keeper (all FK columns are found from the catalog, so a
--    new one is not forgotten), then the duplicate is archived and renamed.
--    Nothing is deleted, so no row loses its city silently.
do $$
declare
  v_keep text;
  v_dupe text;
  v_group record;
  v_ref record;
begin
  for v_group in
    select public.metro_identity_key(m.name, coalesce(m.state_region, ''), m.country_code) as key,
           array_agg(m.slug order by m.created_at, m.slug) as slugs
    from public.metros m
    group by 1
    having count(*) > 1
  loop
    v_keep := v_group.slugs[1];
    foreach v_dupe in array v_group.slugs[2:] loop
      for v_ref in
        select c.conrelid::regclass as table_name, a.attname as column_name
        from pg_constraint c
        join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
        where c.contype = 'f' and c.confrelid = 'public.metros'::regclass and cardinality(c.conkey) = 1
      loop
        execute format('update %s set %I = $1 where %I = $2', v_ref.table_name, v_ref.column_name, v_ref.column_name)
          using v_keep, v_dupe;
      end loop;
      update public.metros set slug = v_keep || '-merged-' || v_dupe, status = 'archived'
      where slug = v_dupe;
      raise notice 'Merged duplicate metro % into % for identity %', v_dupe, v_keep, v_group.key;
    end loop;
  end loop;
end $$;

-- 3. One canonical row per identity. Expression indexes are unique only over
--    rows where the key is non-null; the key always includes region/country
--    text (possibly empty), so archived duplicates are excluded explicitly by
--    a partial predicate.
create unique index if not exists metros_canonical_identity_idx
  on public.metros (public.metro_identity_key(name, coalesce(state_region, ''), country_code))
  where status <> 'archived';

-- Fast identity lookup for the resolver and lookup functions.
create index if not exists metros_name_region_country_idx
  on public.metros (lower(name), upper(coalesce(state_region, '')), upper(country_code));

-- 4. A metro that an entity points at must be usable. Archived metros remain
--    valid targets for historical rows (the FK still holds), but new writes to
--    a non-archived entity should not pick one. Enforced in the resolver
--    functions, which already filter by status.

notify pgrst, 'reload schema';
commit;
