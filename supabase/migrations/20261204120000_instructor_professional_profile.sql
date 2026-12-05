-- Session 108: structured professional profile on the existing instructor row.
--
-- * Everything attaches to public.instructors (same UUID/slug). Nothing here
--   is verified: training and certifications are "Listed by the instructor".
--   Only the controller is verified, by the existing claim process.
-- * Vocabularies reused: dance styles/substyles (taxonomy_terms dance_style,
--   parent_id), student levels (the 102 offer level set), metros (metros.slug),
--   neighborhoods (event_neighborhood_catalog), specialties (artists.roles via
--   entity_profile_save, unchanged). New: languages, as normalized rows.
-- * Three group saves (basics, selections, training). Each is one statement
--   block in one transaction: a refused save changes nothing in that group.
-- * Writes: owner/manager (admins pass entity_workspace_require). Editors,
--   delegates and unrelated members cannot. Intake and controller stay with
--   the 102 RPCs; nothing here touches them.
-- * Public read: public_instructor_profile(slug), active listings only; unknown
--   values are absent, never 0. public_instructors and public_entity_detail
--   are unchanged.

begin;

create table public.languages (
  code text primary key check (code ~ '^[a-z]{2,3}$'),
  name text not null check (char_length(name) between 1 and 60),
  display_order integer not null default 0,
  status text not null default 'active' check (status in ('active', 'inactive'))
);

insert into public.languages (code, name, display_order) values
  ('en', 'English', 1), ('es', 'Spanish', 2), ('pt', 'Portuguese', 3), ('fr', 'French', 4),
  ('ht', 'Haitian Creole', 5), ('it', 'Italian', 6), ('de', 'German', 7), ('nl', 'Dutch', 8),
  ('pl', 'Polish', 9), ('ru', 'Russian', 10), ('el', 'Greek', 11), ('he', 'Hebrew', 12),
  ('ar', 'Arabic', 13), ('hi', 'Hindi', 14), ('tl', 'Tagalog', 15), ('zh', 'Chinese', 16),
  ('ja', 'Japanese', 17), ('ko', 'Korean', 18);

create table public.instructor_profiles (
  instructor_id uuid primary key references public.instructors (id) on delete cascade,
  introduction text check (introduction is null or char_length(introduction) between 1 and 300),
  biography text check (biography is null or char_length(biography) between 1 and 5000),
  philosophy text check (philosophy is null or char_length(philosophy) between 1 and 1500),
  years_dancing smallint check (years_dancing is null or years_dancing between 0 and 80),
  years_teaching smallint check (years_teaching is null or years_teaching between 0 and 80),
  levels text[] not null default '{}'
    check (levels <@ array['beginner', 'intermediate', 'advanced', 'all_levels']::text[]),
  primary_metro_slug text references public.metros (slug) on update cascade on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create table public.instructor_profile_styles (
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  term_id uuid not null references public.taxonomy_terms (id) on delete cascade,
  primary key (instructor_id, term_id)
);

create table public.instructor_profile_languages (
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  language_code text not null references public.languages (code) on update cascade on delete cascade,
  primary key (instructor_id, language_code)
);

create table public.instructor_service_areas (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  metro_slug text not null references public.metros (slug) on update cascade on delete cascade,
  neighborhood text check (neighborhood is null or char_length(neighborhood) between 1 and 80),
  position integer not null default 0
);
create unique index instructor_service_areas_unique
  on public.instructor_service_areas (instructor_id, metro_slug, coalesce(neighborhood, ''));

create table public.instructor_training_entries (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  kind text not null check (kind in ('training', 'certification')),
  title text not null check (char_length(title) between 1 and 160),
  source text check (source is null or char_length(source) between 1 and 160),
  year_from smallint check (year_from is null or year_from between 1900 and 2100),
  year_to smallint check (year_to is null or year_to between 1900 and 2100),
  position integer not null,
  check (year_from is null or year_to is null or year_from <= year_to),
  check (kind = 'training' or year_from is null)
);
create index instructor_training_entries_idx on public.instructor_training_entries (instructor_id, position);

alter table public.languages enable row level security;
alter table public.instructor_profiles enable row level security;
alter table public.instructor_profile_styles enable row level security;
alter table public.instructor_profile_languages enable row level security;
alter table public.instructor_service_areas enable row level security;
alter table public.instructor_training_entries enable row level security;
revoke all on table public.languages, public.instructor_profiles, public.instructor_profile_styles,
  public.instructor_profile_languages, public.instructor_service_areas,
  public.instructor_training_entries from public, anon, authenticated;

-- ------------------------------------------------------------
-- Shared reader
-- ------------------------------------------------------------

-- p_team adds ids the editors need; the public shape carries names and slugs.
create or replace function public.instructor_profile_json(p_instructor_id uuid, p_team boolean)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'introduction', p.introduction,
    'biography', p.biography,
    'philosophy', p.philosophy,
    'years_dancing', p.years_dancing,
    'years_teaching', p.years_teaching,
    'levels', to_jsonb(coalesce(p.levels, '{}'::text[])),
    'primary_metro', (select jsonb_build_object('slug', m.slug, 'name', m.name)
       from public.metros m where m.slug = p.primary_metro_slug),
    'styles', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug,
          'parent_slug', parent.slug, 'parent_name', parent.name)
        order by coalesce(parent.display_order, t.display_order), coalesce(parent.name, t.name), parent.id nulls first, t.display_order, t.name)
        from public.instructor_profile_styles s
        join public.taxonomy_terms t on t.id = s.term_id and t.status = 'active'
        left join public.taxonomy_terms parent on parent.id = t.parent_id
       where s.instructor_id = p_instructor_id), '[]'::jsonb),
    'languages', coalesce((
      select jsonb_agg(jsonb_build_object('code', l.code, 'name', l.name) order by l.display_order, l.name)
        from public.instructor_profile_languages pl join public.languages l on l.code = pl.language_code
       where pl.instructor_id = p_instructor_id and l.status = 'active'), '[]'::jsonb),
    'service_areas', coalesce((
      select jsonb_agg(jsonb_build_object('metro_slug', a.metro_slug, 'metro_name', m.name,
          'neighborhood', a.neighborhood) order by a.position, a.id)
        from public.instructor_service_areas a join public.metros m on m.slug = a.metro_slug
       where a.instructor_id = p_instructor_id), '[]'::jsonb),
    'training', coalesce((
      select jsonb_agg(jsonb_build_object('title', e.title, 'source', e.source,
          'year_from', e.year_from, 'year_to', e.year_to) order by e.position)
        from public.instructor_training_entries e
       where e.instructor_id = p_instructor_id and e.kind = 'training'), '[]'::jsonb),
    'certifications', coalesce((
      select jsonb_agg(jsonb_build_object('title', e.title, 'source', e.source, 'year', e.year_to) order by e.position)
        from public.instructor_training_entries e
       where e.instructor_id = p_instructor_id and e.kind = 'certification'), '[]'::jsonb))
  || case when p_team then jsonb_build_object(
       'primary_metro_slug', p.primary_metro_slug,
       'style_ids', coalesce((select jsonb_agg(s.term_id order by s.term_id) from public.instructor_profile_styles s
          where s.instructor_id = p_instructor_id), '[]'::jsonb),
       'language_codes', coalesce((select jsonb_agg(pl.language_code order by pl.language_code)
          from public.instructor_profile_languages pl where pl.instructor_id = p_instructor_id), '[]'::jsonb),
       'entries', coalesce((
          select jsonb_agg(jsonb_build_object('kind', e.kind, 'title', e.title, 'source', e.source,
              'year_from', e.year_from, 'year_to', e.year_to) order by e.position)
            from public.instructor_training_entries e where e.instructor_id = p_instructor_id), '[]'::jsonb))
     else '{}'::jsonb end
  from (select 1) one
  left join public.instructor_profiles p on p.instructor_id = p_instructor_id;
$$;

-- ------------------------------------------------------------
-- Team read
-- ------------------------------------------------------------

create or replace function public.instructor_profile_manage(p_instructor_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager']);
  return jsonb_build_object(
    'profile', public.instructor_profile_json(p_instructor_id, true),
    'options', jsonb_build_object(
      'languages', coalesce((select jsonb_agg(jsonb_build_object('code', l.code, 'name', l.name) order by l.display_order, l.name)
         from public.languages l where l.status = 'active'), '[]'::jsonb),
      'neighborhoods', coalesce((select jsonb_agg(jsonb_build_object('metro_slug', n.city, 'borough', n.borough, 'slug', n.slug)
         order by n.city, n.borough nulls first, n.slug) from public.event_neighborhood_catalog() n), '[]'::jsonb)));
end $$;

-- ------------------------------------------------------------
-- Group saves
-- ------------------------------------------------------------

-- Optional bounded text: absent or blank -> null; wrong type or too long -> 22023.
create or replace function public.instructor_profile_text(p_payload jsonb, p_key text, p_max integer, p_label text)
returns text language plpgsql immutable set search_path = public, pg_temp as $$
declare v text;
begin
  if not (p_payload ? p_key) or jsonb_typeof(p_payload -> p_key) = 'null' then return null; end if;
  if jsonb_typeof(p_payload -> p_key) <> 'string' then
    raise exception '% must be text.', p_label using errcode = '22023';
  end if;
  v := nullif(btrim(p_payload ->> p_key), '');
  if v is not null and char_length(v) > p_max then
    raise exception '% is longer than % characters.', p_label, p_max using errcode = '22023';
  end if;
  return v;
end $$;

-- Optional bounded whole number: absent or null -> null.
create or replace function public.instructor_profile_int(p_payload jsonb, p_key text, p_min integer, p_max integer, p_label text)
returns integer language plpgsql immutable set search_path = public, pg_temp as $$
declare v numeric;
begin
  if not (p_payload ? p_key) or jsonb_typeof(p_payload -> p_key) = 'null' then return null; end if;
  if jsonb_typeof(p_payload -> p_key) <> 'number' then
    raise exception '% must be a whole number.', p_label using errcode = '22023';
  end if;
  v := (p_payload ->> p_key)::numeric;
  if v <> trunc(v) or v < p_min or v > p_max then
    raise exception '% must be a whole number from % to %.', p_label, p_min, p_max using errcode = '22023';
  end if;
  return v::integer;
end $$;

-- Basics replace the whole group: a missing field clears it.
create or replace function public.instructor_profile_basics_save(p_instructor_id uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_intro text; v_bio text; v_philosophy text; v_dancing integer; v_teaching integer;
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager']);
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Send the basics as an object.' using errcode = '22023';
  end if;
  v_intro := public.instructor_profile_text(p_payload, 'introduction', 300, 'Introduction');
  v_bio := public.instructor_profile_text(p_payload, 'biography', 5000, 'Biography');
  v_philosophy := public.instructor_profile_text(p_payload, 'philosophy', 1500, 'Teaching philosophy');
  v_dancing := public.instructor_profile_int(p_payload, 'years_dancing', 0, 80, 'Years dancing');
  v_teaching := public.instructor_profile_int(p_payload, 'years_teaching', 0, 80, 'Years teaching');

  insert into public.instructor_profiles as p (instructor_id, introduction, biography, philosophy,
      years_dancing, years_teaching, updated_at, updated_by)
  values (p_instructor_id, v_intro, v_bio, v_philosophy, v_dancing, v_teaching, now(), auth.uid())
  on conflict (instructor_id) do update set
    introduction = excluded.introduction, biography = excluded.biography,
    philosophy = excluded.philosophy, years_dancing = excluded.years_dancing,
    years_teaching = excluded.years_teaching, updated_at = now(), updated_by = auth.uid();
  return public.instructor_profile_json(p_instructor_id, true);
end $$;

-- Selections: only keys present change, all in one transaction. Keys:
-- style_ids, levels (Styles and levels); language_codes, primary_metro_slug,
-- service_areas (Languages and places).
create or replace function public.instructor_profile_selections_save(p_instructor_id uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_styles uuid[]; v_levels text[]; v_languages text[]; v_metro text;
  v_areas jsonb; v_area jsonb; v_hood text; v_index integer := 0;
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager']);
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Send the selections as an object.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_object_keys(p_payload) k
              where k not in ('style_ids', 'levels', 'language_codes', 'primary_metro_slug', 'service_areas')) then
    raise exception 'Unknown profile selection.' using errcode = '22023';
  end if;
  foreach v_hood in array array['style_ids', 'levels', 'language_codes', 'service_areas'] loop
    if p_payload ? v_hood and jsonb_typeof(p_payload -> v_hood) <> 'array' then
      raise exception 'Send % as a list.', v_hood using errcode = '22023';
    end if;
  end loop;

  insert into public.instructor_profiles (instructor_id) values (p_instructor_id)
  on conflict (instructor_id) do nothing;

  if p_payload ? 'style_ids' then
    if jsonb_array_length(p_payload -> 'style_ids') > 20 then
      raise exception 'Choose up to 20 styles.' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(p_payload -> 'style_ids') e
                where jsonb_typeof(e) <> 'string' or e #>> '{}' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
      raise exception 'Choose styles from the list.' using errcode = '22023';
    end if;
    select coalesce(array_agg(distinct (e #>> '{}')::uuid), '{}') into v_styles
      from jsonb_array_elements(p_payload -> 'style_ids') e;
    if (select count(*) from public.taxonomy_terms t
         where t.id = any (v_styles) and t.category = 'dance_style' and t.status = 'active') <> cardinality(v_styles) then
      raise exception 'Choose styles from the list.' using errcode = '22023';
    end if;
    delete from public.instructor_profile_styles where instructor_id = p_instructor_id;
    insert into public.instructor_profile_styles (instructor_id, term_id)
      select p_instructor_id, unnest(v_styles);
  end if;

  if p_payload ? 'levels' then
    if exists (select 1 from jsonb_array_elements(p_payload -> 'levels') e
                where jsonb_typeof(e) <> 'string'
                   or e #>> '{}' not in ('beginner', 'intermediate', 'advanced', 'all_levels')) then
      raise exception 'Choose student levels from the list.' using errcode = '22023';
    end if;
    select coalesce(array_agg(l order by array_position(array['beginner', 'intermediate', 'advanced', 'all_levels'], l)), '{}')
      into v_levels
      from (select distinct e #>> '{}' as l from jsonb_array_elements(p_payload -> 'levels') e) d;
    update public.instructor_profiles set levels = v_levels where instructor_id = p_instructor_id;
  end if;

  if p_payload ? 'language_codes' then
    if jsonb_array_length(p_payload -> 'language_codes') > 10 then
      raise exception 'Choose up to 10 languages.' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(p_payload -> 'language_codes') e
                where jsonb_typeof(e) <> 'string'
                   or not exists (select 1 from public.languages l where l.code = e #>> '{}' and l.status = 'active')) then
      raise exception 'Choose languages from the list.' using errcode = '22023';
    end if;
    select coalesce(array_agg(distinct e #>> '{}'), '{}') into v_languages
      from jsonb_array_elements(p_payload -> 'language_codes') e;
    delete from public.instructor_profile_languages where instructor_id = p_instructor_id;
    insert into public.instructor_profile_languages (instructor_id, language_code)
      select p_instructor_id, unnest(v_languages);
  end if;

  if p_payload ? 'primary_metro_slug' then
    if jsonb_typeof(p_payload -> 'primary_metro_slug') not in ('string', 'null') then
      raise exception 'Choose a city from the list.' using errcode = '22023';
    end if;
    v_metro := nullif(btrim(p_payload ->> 'primary_metro_slug'), '');
    if v_metro is not null and not exists (select 1 from public.metros m where m.slug = v_metro) then
      raise exception 'Choose a city from the list.' using errcode = '22023';
    end if;
    update public.instructor_profiles set primary_metro_slug = v_metro where instructor_id = p_instructor_id;
  end if;

  if p_payload ? 'service_areas' then
    v_areas := p_payload -> 'service_areas';
    if jsonb_array_length(v_areas) > 12 then
      raise exception 'List up to 12 places.' using errcode = '22023';
    end if;
    delete from public.instructor_service_areas where instructor_id = p_instructor_id;
    for v_area in select value from jsonb_array_elements(v_areas) loop
      if jsonb_typeof(v_area) <> 'object' or jsonb_typeof(v_area -> 'metro_slug') <> 'string'
         or not exists (select 1 from public.metros m where m.slug = v_area ->> 'metro_slug') then
        raise exception 'Choose each place''s city from the list.' using errcode = '22023';
      end if;
      if (v_area ? 'neighborhood') and jsonb_typeof(v_area -> 'neighborhood') not in ('string', 'null') then
        raise exception 'Choose neighborhoods from the list.' using errcode = '22023';
      end if;
      v_hood := nullif(btrim(v_area ->> 'neighborhood'), '');
      if v_hood is not null and not exists (select 1 from public.event_neighborhood_catalog() n
           where n.city = v_area ->> 'metro_slug' and n.slug = v_hood) then
        raise exception 'Choose neighborhoods from the list.' using errcode = '22023';
      end if;
      begin
        insert into public.instructor_service_areas (instructor_id, metro_slug, neighborhood, position)
        values (p_instructor_id, v_area ->> 'metro_slug', v_hood, v_index);
      exception when unique_violation then
        raise exception 'Each place can be listed once.' using errcode = '22023';
      end;
      v_index := v_index + 1;
    end loop;
  end if;

  update public.instructor_profiles set updated_at = now(), updated_by = auth.uid()
   where instructor_id = p_instructor_id;
  return public.instructor_profile_json(p_instructor_id, true);
end $$;

-- Training and certifications replace the whole ordered list; position is
-- the array index.
create or replace function public.instructor_profile_training_save(p_instructor_id uuid, p_entries jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_entry jsonb; v_index integer := 0; v_kind text; v_title text; v_source text;
  v_from integer; v_to integer;
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager']);
  if p_entries is null or jsonb_typeof(p_entries) <> 'array' then
    raise exception 'Send training as a list.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_entries) > 30 then
    raise exception 'List up to 30 training and certification entries.' using errcode = '22023';
  end if;
  delete from public.instructor_training_entries where instructor_id = p_instructor_id;
  for v_entry in select value from jsonb_array_elements(p_entries) loop
    if jsonb_typeof(v_entry) <> 'object' then
      raise exception 'Each entry needs a name.' using errcode = '22023';
    end if;
    v_kind := v_entry ->> 'kind';
    if v_kind is null or v_kind not in ('training', 'certification') then
      raise exception 'Each entry is training or a certification.' using errcode = '22023';
    end if;
    v_title := public.instructor_profile_text(v_entry, 'title', 160, 'Entry name');
    if v_title is null then
      raise exception 'Each entry needs a name.' using errcode = '22023';
    end if;
    v_source := public.instructor_profile_text(v_entry, 'source', 160,
      case v_kind when 'training' then 'Where or with whom' else 'Issuer' end);
    v_from := public.instructor_profile_int(v_entry, 'year_from', 1900, 2100, 'Start year');
    v_to := public.instructor_profile_int(v_entry, 'year_to', 1900, 2100, 'Year');
    if v_kind = 'certification' and v_from is not null then
      raise exception 'A certification has one year.' using errcode = '22023';
    end if;
    if v_from is not null and v_to is not null and v_from > v_to then
      raise exception 'The start year comes before the end year.' using errcode = '22023';
    end if;
    insert into public.instructor_training_entries (instructor_id, kind, title, source, year_from, year_to, position)
    values (p_instructor_id, v_kind, v_title, v_source, v_from, v_to, v_index);
    v_index := v_index + 1;
  end loop;

  insert into public.instructor_profiles (instructor_id, updated_by) values (p_instructor_id, auth.uid())
  on conflict (instructor_id) do update set updated_at = now(), updated_by = auth.uid();
  return public.instructor_profile_json(p_instructor_id, true);
end $$;

-- ------------------------------------------------------------
-- Public read
-- ------------------------------------------------------------

-- Active listings only (public_instructors). Unknown text, years and metro are
-- absent; empty lists are absent. Specialties reuse the linked artist roles.
create or replace function public.public_instructor_profile(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
  v_profile jsonb;
begin
  if p_slug is null or char_length(p_slug) > 200 then
    raise exception 'Invalid slug' using errcode = '22023';
  end if;
  select p.id into v_id from public.public_instructors p where p.slug = p_slug;
  if v_id is null then
    return null;
  end if;
  v_profile := public.instructor_profile_json(v_id, false)
    || jsonb_build_object('specialties',
         to_jsonb(coalesce((select a.roles from public.artists a where a.instructor_id = v_id and a.status = 'active' limit 1),
           array['instructor']::text[])),
         'listed_by_instructor', true);
  return (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
            from jsonb_each(v_profile)
           where value <> 'null'::jsonb and value <> '[]'::jsonb);
end $$;

revoke all on function public.instructor_profile_json(uuid, boolean) from public, anon, authenticated;
revoke all on function public.instructor_profile_text(jsonb, text, integer, text) from public, anon, authenticated;
revoke all on function public.instructor_profile_int(jsonb, text, integer, integer, text) from public, anon, authenticated;
revoke all on function public.instructor_profile_manage(uuid) from public, anon, authenticated;
revoke all on function public.instructor_profile_basics_save(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.instructor_profile_selections_save(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.instructor_profile_training_save(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.public_instructor_profile(text) from public, anon, authenticated;

grant execute on function public.instructor_profile_manage(uuid) to authenticated;
grant execute on function public.instructor_profile_basics_save(uuid, jsonb) to authenticated;
grant execute on function public.instructor_profile_selections_save(uuid, jsonb) to authenticated;
grant execute on function public.instructor_profile_training_save(uuid, jsonb) to authenticated;
grant execute on function public.public_instructor_profile(text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
