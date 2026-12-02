-- Session 102: public teaching offers, usual weekly hours and inquiry intake
-- on the existing instructor listing.
--
-- * Offers belong to the canonical instructors row (same UUID/slug). Styles
--   reuse taxonomy_terms (dance_style); locations reuse metros.slug.
-- * Public price (amount + currency + unit) is optional and all-or-none.
--   Unknown price is null, never 0. Private pricing lives in separate columns
--   that only the listing team reads.
-- * Usual hours are weekly local windows in one IANA zone. Hours are typical
--   availability, not inventory; no hours means "not listed", not "closed".
-- * Intake defaults to off. Only the verified controller
--   (instructors.controller_user_id, set by an admin) may open it.
--   Owner/manager/editor roles never grant it.
-- * Tables have RLS on and no client grants; access is only through the
--   SECURITY DEFINER RPCs below. public_instructors is untouched.

begin;

alter table public.instructors
  add column if not exists controller_user_id uuid references auth.users (id) on delete set null;

create table public.instructor_offers (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  service text not null check (service in (
    'private_lesson', 'group_class', 'workshop', 'corporate_event',
    'wedding_preparation', 'virtual_lesson', 'social_instruction', 'custom')),
  title text check (title is null or char_length(title) between 1 and 120),
  description text check (description is null or char_length(description) between 1 and 1000),
  audience text not null check (audience in ('private', 'group')),
  delivery text not null check (delivery in ('in_person', 'virtual', 'either')),
  levels text[] not null default '{}'
    check (levels <@ array['beginner', 'intermediate', 'advanced', 'all_levels']::text[]),
  metro_slug text references public.metros (slug) on update cascade on delete set null,
  price_cents integer check (price_cents is null or price_cents between 0 and 10000000),
  price_currency text check (price_currency is null or price_currency ~ '^[A-Z]{3}$'),
  price_unit text check (price_unit is null or price_unit in ('per_hour', 'per_lesson', 'per_person', 'per_package', 'per_event')),
  private_price_cents integer check (private_price_cents is null or private_price_cents between 0 and 10000000),
  private_notes text check (private_notes is null or char_length(private_notes) <= 500),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint instructor_offers_price_complete check (
    (price_cents is null and price_currency is null and price_unit is null)
    or (price_cents is not null and price_currency is not null and price_unit is not null))
);
create index instructor_offers_instructor_idx on public.instructor_offers (instructor_id, position);

create table public.instructor_offer_styles (
  offer_id uuid not null references public.instructor_offers (id) on delete cascade,
  term_id uuid not null references public.taxonomy_terms (id) on delete cascade,
  primary key (offer_id, term_id)
);

create table public.instructor_teaching (
  instructor_id uuid primary key references public.instructors (id) on delete cascade,
  intake text not null default 'off' check (intake in ('off', 'open', 'paused')),
  time_zone text,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create table public.instructor_hours (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7), -- ISO: 1 = Monday
  starts_at time not null,
  ends_at time not null check (ends_at <= time '24:00'),
  check (starts_at < ends_at)
);
create index instructor_hours_instructor_idx on public.instructor_hours (instructor_id, weekday, starts_at);

alter table public.instructor_offers enable row level security;
alter table public.instructor_offer_styles enable row level security;
alter table public.instructor_teaching enable row level security;
alter table public.instructor_hours enable row level security;
revoke all on table public.instructor_offers, public.instructor_offer_styles,
  public.instructor_teaching, public.instructor_hours from public, anon, authenticated;

-- ------------------------------------------------------------
-- Shared readers
-- ------------------------------------------------------------

create or replace function public.instructor_offer_json(o public.instructor_offers, p_private boolean)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'id', o.id, 'service', o.service, 'title', o.title, 'description', o.description,
    'audience', o.audience, 'delivery', o.delivery, 'levels', to_jsonb(o.levels),
    'metro_slug', o.metro_slug,
    'metro_name', (select m.name from public.metros m where m.slug = o.metro_slug),
    'price_cents', o.price_cents, 'price_currency', o.price_currency, 'price_unit', o.price_unit,
    'position', o.position,
    'styles', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug) order by t.display_order, t.name)
        from public.instructor_offer_styles s join public.taxonomy_terms t on t.id = s.term_id
       where s.offer_id = o.id and t.status = 'active'), '[]'::jsonb))
  || case when p_private then jsonb_build_object(
       'private_price_cents', o.private_price_cents, 'private_notes', o.private_notes)
     else '{}'::jsonb end;
$$;

create or replace function public.instructor_hours_json(p_instructor_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'weekday', h.weekday,
      'start', to_char(h.starts_at, 'HH24:MI'),
      'end', case when h.ends_at = time '24:00' then '24:00' else to_char(h.ends_at, 'HH24:MI') end)
    order by h.weekday, h.starts_at), '[]'::jsonb)
    from public.instructor_hours h where h.instructor_id = p_instructor_id;
$$;

-- Effective public intake: open only while a verified, active controller exists.
create or replace function public.instructor_intake_effective(p_instructor_id uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when i.status <> 'active' or i.controller_user_id is null
      or not public.account_is_active(i.controller_user_id) then 'off'
    else coalesce((select t.intake from public.instructor_teaching t where t.instructor_id = i.id), 'off')
  end
  from public.instructors i where i.id = p_instructor_id;
$$;

-- ------------------------------------------------------------
-- Team read
-- ------------------------------------------------------------

create or replace function public.instructor_teaching_manage(p_instructor_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_controller uuid;
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager', 'editor']);
  select controller_user_id into v_controller from public.instructors where id = p_instructor_id;
  return jsonb_build_object(
    'offers', coalesce((select jsonb_agg(public.instructor_offer_json(o, true) order by o.position, o.created_at, o.id)
       from public.instructor_offers o where o.instructor_id = p_instructor_id), '[]'::jsonb),
    'hours', public.instructor_hours_json(p_instructor_id),
    'time_zone', (select t.time_zone from public.instructor_teaching t where t.instructor_id = p_instructor_id),
    'intake', coalesce((select t.intake from public.instructor_teaching t where t.instructor_id = p_instructor_id), 'off'),
    'intake_effective', public.instructor_intake_effective(p_instructor_id),
    'has_controller', v_controller is not null,
    'is_controller', v_controller is not null and v_controller = auth.uid());
end $$;

-- ------------------------------------------------------------
-- Offers
-- ------------------------------------------------------------

create or replace function public.instructor_offer_save(p_instructor_id uuid, p_offer_id uuid, p_payload jsonb)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
  v_levels text[];
  v_styles uuid[];
  v_price integer;
  v_private integer;
  v_metro text := nullif(btrim(p_payload ->> 'metro_slug'), '');
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager', 'editor']);
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Offer details are required.' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_payload -> 'levels', '[]')) <> 'array'
     or jsonb_typeof(coalesce(p_payload -> 'style_ids', '[]')) <> 'array' then
    raise exception 'Levels and styles must be lists.' using errcode = '22023';
  end if;
  -- Canonical order, so every reader lists levels beginner first.
  select coalesce(array_agg(x order by array_position(array['beginner', 'intermediate', 'advanced', 'all_levels'], x)), '{}')
    into v_levels
    from (select distinct x from jsonb_array_elements_text(coalesce(p_payload -> 'levels', '[]')) x) d;
  select coalesce(array_agg(distinct x::uuid), '{}') into v_styles
    from jsonb_array_elements_text(coalesce(p_payload -> 'style_ids', '[]')) x;
  if cardinality(v_styles) > 12 or cardinality(v_levels) > 4 then
    raise exception 'Too many styles or levels.' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_styles) s where not exists (
      select 1 from public.taxonomy_terms t where t.id = s and t.category = 'dance_style' and t.status = 'active')) then
    raise exception 'Choose dance styles from the list.' using errcode = '22023';
  end if;
  if v_metro is not null and not exists (select 1 from public.metros m where m.slug = v_metro) then
    raise exception 'Choose a city from the list.' using errcode = '22023';
  end if;
  v_price := (p_payload ->> 'price_cents')::integer;
  v_private := (p_payload ->> 'private_price_cents')::integer;

  if p_offer_id is null then
    if (select count(*) from public.instructor_offers where instructor_id = p_instructor_id) >= 30 then
      raise exception 'A listing can show up to 30 offers.' using errcode = '22023';
    end if;
    insert into public.instructor_offers (instructor_id, service, title, description, audience, delivery, levels,
      metro_slug, price_cents, price_currency, price_unit, private_price_cents, private_notes, position)
    values (p_instructor_id, p_payload ->> 'service', nullif(btrim(p_payload ->> 'title'), ''),
      nullif(btrim(p_payload ->> 'description'), ''), p_payload ->> 'audience', p_payload ->> 'delivery', v_levels,
      v_metro, v_price, upper(nullif(btrim(p_payload ->> 'price_currency'), '')), nullif(p_payload ->> 'price_unit', ''),
      v_private, nullif(btrim(p_payload ->> 'private_notes'), ''),
      coalesce((select max(position) + 1 from public.instructor_offers where instructor_id = p_instructor_id), 0))
    returning id into v_id;
  else
    update public.instructor_offers set
      service = p_payload ->> 'service',
      title = nullif(btrim(p_payload ->> 'title'), ''),
      description = nullif(btrim(p_payload ->> 'description'), ''),
      audience = p_payload ->> 'audience',
      delivery = p_payload ->> 'delivery',
      levels = v_levels,
      metro_slug = v_metro,
      price_cents = v_price,
      price_currency = upper(nullif(btrim(p_payload ->> 'price_currency'), '')),
      price_unit = nullif(p_payload ->> 'price_unit', ''),
      private_price_cents = v_private,
      private_notes = nullif(btrim(p_payload ->> 'private_notes'), ''),
      updated_at = now()
     where id = p_offer_id and instructor_id = p_instructor_id
    returning id into v_id;
    if v_id is null then
      raise exception 'Offer not found' using errcode = 'P0002';
    end if;
    delete from public.instructor_offer_styles where offer_id = v_id;
  end if;
  insert into public.instructor_offer_styles (offer_id, term_id) select v_id, s from unnest(v_styles) s;
  return v_id;
exception
  when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
    raise exception 'Check the offer: %', sqlerrm using errcode = '22023';
end $$;

create or replace function public.instructor_offer_delete(p_instructor_id uuid, p_offer_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager', 'editor']);
  delete from public.instructor_offers where id = p_offer_id and instructor_id = p_instructor_id;
  if not found then
    raise exception 'Offer not found' using errcode = 'P0002';
  end if;
end $$;

-- ------------------------------------------------------------
-- Usual hours: replace the whole week atomically.
-- Input windows: [{weekday 1-7, start "HH:MM", end "HH:MM"}]. An end at or
-- before the start crosses midnight and is split across two days; "00:00" as
-- an end means midnight. Equal start and end, overlaps and bad zones fail.
-- ------------------------------------------------------------

create or replace function public.instructor_hours_save(p_instructor_id uuid, p_time_zone text, p_windows jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  w jsonb;
  v_day smallint;
  v_start time;
  v_end time;
  v_zone text := nullif(btrim(p_time_zone), '');
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager', 'editor']);
  if p_windows is null or jsonb_typeof(p_windows) <> 'array' then
    raise exception 'Hours must be a list.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_windows) > 42 then
    raise exception 'Up to 42 windows a week.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_windows) > 0 and v_zone is null then
    raise exception 'Choose a time zone for your hours.' using errcode = '22023';
  end if;
  if v_zone is not null and (v_zone !~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+)+$'
      or not exists (select 1 from pg_timezone_names z where z.name = v_zone)) then
    raise exception 'Unknown time zone: %', v_zone using errcode = '22023';
  end if;

  create temp table if not exists pg_temp.instructor_hours_new (weekday smallint, starts_at time, ends_at time) on commit drop;
  truncate pg_temp.instructor_hours_new;
  for w in select * from jsonb_array_elements(p_windows) loop
    begin
      v_day := (w ->> 'weekday')::smallint;
      v_start := (w ->> 'start')::time;
      v_end := (w ->> 'end')::time;
    exception when others then
      raise exception 'Each window needs a weekday and HH:MM start and end.' using errcode = '22023';
    end;
    if v_day is null or v_day not between 1 and 7 or v_start is null or v_end is null
       or w ->> 'start' !~ '^\d{2}:\d{2}$' or w ->> 'end' !~ '^\d{2}:\d{2}$' then
      raise exception 'Each window needs a weekday and HH:MM start and end.' using errcode = '22023';
    end if;
    if v_start = v_end then
      raise exception 'A window must end after it starts.' using errcode = '22023';
    end if;
    if v_end = time '00:00' then
      insert into pg_temp.instructor_hours_new values (v_day, v_start, time '24:00');
    elsif v_end > v_start then
      insert into pg_temp.instructor_hours_new values (v_day, v_start, v_end);
    else
      insert into pg_temp.instructor_hours_new values (v_day, v_start, time '24:00');
      insert into pg_temp.instructor_hours_new values ((v_day % 7) + 1, time '00:00', v_end);
    end if;
  end loop;
  if exists (
    select 1 from pg_temp.instructor_hours_new a join pg_temp.instructor_hours_new b
      on a.weekday = b.weekday and a.ctid < b.ctid and a.starts_at < b.ends_at and b.starts_at < a.ends_at) then
    raise exception 'Windows on the same day overlap.' using errcode = '22023';
  end if;

  delete from public.instructor_hours where instructor_id = p_instructor_id;
  insert into public.instructor_hours (instructor_id, weekday, starts_at, ends_at)
    select p_instructor_id, weekday, starts_at, ends_at from pg_temp.instructor_hours_new;
  insert into public.instructor_teaching (instructor_id, time_zone, updated_by)
    values (p_instructor_id, v_zone, auth.uid())
  on conflict (instructor_id) do update set time_zone = excluded.time_zone, updated_at = now(), updated_by = excluded.updated_by;
  return public.instructor_hours_json(p_instructor_id);
end $$;

-- ------------------------------------------------------------
-- Intake: only the verified controller opens it; controller or admin pause.
-- ------------------------------------------------------------

create or replace function public.instructor_intake_set(p_instructor_id uuid, p_intake text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  i public.instructors%rowtype;
  v_is_controller boolean;
begin
  if p_intake is null or p_intake not in ('off', 'open', 'paused') then
    raise exception 'Unknown intake state' using errcode = '22023';
  end if;
  if auth.uid() is null or not public.account_is_active(auth.uid()) then
    raise exception 'Sign in to change inquiries.' using errcode = '42501';
  end if;
  select * into i from public.instructors where id = p_instructor_id for update;
  if not found then
    raise exception 'Listing not found' using errcode = 'P0002';
  end if;
  v_is_controller := i.controller_user_id is not null and i.controller_user_id = auth.uid();
  if p_intake = 'open' and (not v_is_controller or i.status <> 'active') then
    raise exception 'Only the verified instructor can open inquiries.' using errcode = '42501';
  end if;
  if not v_is_controller and not public.is_admin() then
    raise exception 'Only the verified instructor can change inquiries.' using errcode = '42501';
  end if;
  insert into public.instructor_teaching (instructor_id, intake, updated_by)
    values (p_instructor_id, p_intake, auth.uid())
  on conflict (instructor_id) do update set intake = excluded.intake, updated_at = now(), updated_by = excluded.updated_by;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (auth.uid(), 'instructor.intake_set', 'instructor', p_instructor_id,
    jsonb_build_object('intake', p_intake), 'instructor', p_instructor_id);
  return public.instructor_intake_effective(p_instructor_id);
end $$;

create or replace function public.admin_instructor_controller_set(p_instructor_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  update public.instructors set controller_user_id = p_user_id, updated_at = now() where id = p_instructor_id;
  if not found then
    raise exception 'Listing not found' using errcode = 'P0002';
  end if;
  -- A new or removed controller starts closed; they reopen it themselves.
  update public.instructor_teaching set intake = 'off', updated_at = now(), updated_by = auth.uid()
   where instructor_id = p_instructor_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (auth.uid(), 'instructor.controller_set', 'instructor', p_instructor_id,
    jsonb_build_object('has_controller', p_user_id is not null), 'instructor', p_instructor_id);
end $$;

-- ------------------------------------------------------------
-- Public read
-- ------------------------------------------------------------

create or replace function public.public_instructor_teaching(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
begin
  if p_slug is null or char_length(p_slug) > 200 then
    raise exception 'Invalid slug' using errcode = '22023';
  end if;
  select p.id into v_id from public.public_instructors p where p.slug = p_slug;
  if v_id is null then
    return null;
  end if;
  return jsonb_build_object(
    'offers', coalesce((select jsonb_agg(public.instructor_offer_json(o, false) order by o.position, o.created_at, o.id)
       from public.instructor_offers o where o.instructor_id = v_id), '[]'::jsonb),
    'hours', public.instructor_hours_json(v_id),
    'time_zone', (select t.time_zone from public.instructor_teaching t where t.instructor_id = v_id),
    'intake', public.instructor_intake_effective(v_id));
end $$;

revoke all on function public.instructor_offer_json(public.instructor_offers, boolean) from public, anon, authenticated;
revoke all on function public.instructor_hours_json(uuid) from public, anon, authenticated;
revoke all on function public.instructor_intake_effective(uuid) from public, anon, authenticated;
revoke all on function public.instructor_teaching_manage(uuid) from public, anon, authenticated;
revoke all on function public.instructor_offer_save(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.instructor_offer_delete(uuid, uuid) from public, anon, authenticated;
revoke all on function public.instructor_hours_save(uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.instructor_intake_set(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_instructor_controller_set(uuid, uuid) from public, anon, authenticated;
revoke all on function public.public_instructor_teaching(text) from public, anon, authenticated;

grant execute on function public.instructor_teaching_manage(uuid) to authenticated;
grant execute on function public.instructor_offer_save(uuid, uuid, jsonb) to authenticated;
grant execute on function public.instructor_offer_delete(uuid, uuid) to authenticated;
grant execute on function public.instructor_hours_save(uuid, text, jsonb) to authenticated;
grant execute on function public.instructor_intake_set(uuid, text) to authenticated;
grant execute on function public.admin_instructor_controller_set(uuid, uuid) to authenticated;
grant execute on function public.public_instructor_teaching(text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
