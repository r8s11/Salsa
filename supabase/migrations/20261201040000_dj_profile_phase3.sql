-- DJ profile Phase 3: performances, residencies, booking inquiries and the DJ directory.
--
-- Performances read the canonical event_djs links of approved events only, so linking or
-- unlinking a DJ on a published event changes the public profile on the next read. A weekly
-- event is one events row (recurrence = 'weekly'); it counts as upcoming while the calendar's
-- 12-week occurrence window is open, matching src/features/calendar/Calendar.tsx.
--
-- Residencies reference existing venues. Owners report them; only an administrator marks one
-- verified, with a note and an audit row. Any owner change resets the verification.
--
-- Booking inquiries go to the verified owner's private account email through the
-- dj-booking-inquiry Edge function (service role only). The address never leaves the
-- database except to that function. Owners opt in, and see inquiries in a private inbox.
begin;

create function pg_temp.dj_patch(fn regprocedure, needle text, replacement text) returns void language plpgsql as $$
declare src text := pg_get_functiondef(fn);
begin
  if (length(src)-length(replace(src,needle,'')))/length(needle) <> 1 then raise exception 'Unexpected definition of %: %', fn, needle; end if;
  execute replace(src,needle,replacement);
end $$;

-- ------------------------------------------------------------
-- 1. Tables
-- ------------------------------------------------------------

alter table public.djs add column booking_inquiries_enabled boolean not null default false;

create table public.dj_residencies (
  id uuid primary key default gen_random_uuid(),
  dj_id uuid not null references public.djs(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  status text not null check (status in ('ongoing','former')),
  schedule_note text check (schedule_note is null or length(btrim(schedule_note)) between 1 and 80),
  verification text not null default 'self_reported' check (verification in ('self_reported','verified')),
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  verification_note text check (verification_note is null or length(verification_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (dj_id, venue_id),
  check ((verification = 'verified') = (verified_at is not null))
);
create index dj_residencies_venue_idx on public.dj_residencies (venue_id);

create table public.dj_booking_inquiries (
  id uuid primary key default gen_random_uuid(),
  dj_id uuid not null references public.djs(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  email text not null check (length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  organization text check (organization is null or length(btrim(organization)) between 1 and 160),
  event_date date not null,
  event_location text not null check (length(btrim(event_location)) between 2 and 200),
  event_type text not null check (event_type in ('social','workshop','concert','festival','private_party','wedding','corporate','other')),
  message text not null check (length(btrim(message)) between 20 and 2000),
  email_key text not null check (email_key ~ '^[0-9a-f]{64}$'),
  status text not null default 'new' check (status in ('new','replied','archived')),
  delivery text not null default 'pending' check (delivery in ('pending','sent','failed')),
  provider_id text check (provider_id is null or length(provider_id) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index dj_booking_inquiries_dj_idx on public.dj_booking_inquiries (dj_id, created_at desc);

create table public.dj_booking_abuse_counters (
  scope text not null,
  key text not null,
  window_start timestamptz not null,
  attempts integer not null,
  expires_at timestamptz not null,
  primary key (scope, key, window_start)
);

alter table public.dj_residencies enable row level security;
alter table public.dj_booking_inquiries enable row level security;
alter table public.dj_booking_abuse_counters enable row level security;
revoke all on public.dj_residencies, public.dj_booking_inquiries, public.dj_booking_abuse_counters from public, anon, authenticated;

-- ------------------------------------------------------------
-- 2. Shared helpers
-- ------------------------------------------------------------

create function public.dj_owner_id(p_dj_id uuid) returns uuid
language sql stable security definer set search_path=public,pg_temp as $$
  select m.user_id from public.entity_members m
   where m.entity_kind='dj' and m.entity_id=p_dj_id and m.member_role='owner' and m.status='active'
     and public.account_is_active(m.user_id)
   order by m.created_at, m.user_id limit 1
$$;

-- Owner-only actions: administrators cannot act as the DJ for private inquiries.
create function public.dj_require_owner(p_dj_id uuid) returns void
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null or not public.account_is_active(auth.uid())
     or public.dj_owner_id(p_dj_id) is distinct from auth.uid()
     or not exists(select 1 from public.djs where id=p_dj_id and status='active') then
    raise exception 'Only the verified owner of this DJ profile can do this.' using errcode='42501';
  end if;
end $$;

-- A weekly event stays upcoming while its 12-week calendar window is open. The hour of slack
-- covers DST shifts; the client resolves exact local occurrences in the event's zone.
create function public.dj_event_is_upcoming(e public.events) returns boolean
language sql stable set search_path=public,pg_temp as $$
  select e.event_date >= now() or (e.recurrence is not distinct from 'weekly' and e.event_date + interval '12 weeks 1 hour' >= now())
$$;

create function public.dj_event_sort_at(e public.events) returns timestamptz
language sql stable set search_path=public,pg_temp as $$
  select case
    when e.recurrence = 'weekly' and e.event_date < now() and public.dj_event_is_upcoming(e)
      then e.event_date + ceil(extract(epoch from now() - e.event_date) / 604800) * interval '1 week'
    when e.recurrence = 'weekly' and not public.dj_event_is_upcoming(e)
      then e.event_date + interval '12 weeks'
    else e.event_date
  end
$$;

create function public.dj_performance_item(e public.events) returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
  select jsonb_build_object(
    'id', e.id, 'slug', e.slug, 'title', e.title, 'event_date', e.event_date,
    'recurrence', e.recurrence,
    'event_types', to_jsonb(coalesce(nullif(e.event_types, '{}'::text[]), array[e.event_type])),
    'image_url', coalesce(e.image_url, e.poster_image_url),
    'city', e.city,
    'city_name', (select m.name from public.metros m where m.slug = e.city and m.status = 'active'),
    'sublocation', e.sublocation,
    'neighborhood', e.neighborhood,
    'location', e.location,
    'venue_time_zone', (select btrim(vn.timezone) from public.venues vn where vn.id = e.venue_id
                          and btrim(vn.timezone) ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$'),
    'venue', (select jsonb_build_object('name', v.name, 'slug', v.slug, 'city', v.city)
                from public.venues v where v.id = e.venue_id and v.status = 'active'))
$$;

create function public.dj_public_residencies(p_dj_id uuid) returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'status', r.status, 'schedule_note', r.schedule_note,
      'verified', r.verification = 'verified',
      'venue', public.entity_access_public_ref('venue', r.venue_id))
    order by r.verification = 'verified' desc, r.status = 'ongoing' desc, v.name, r.id), '[]'::jsonb)
  from public.dj_residencies r join public.venues v on v.id = r.venue_id and v.status = 'active'
  where r.dj_id = p_dj_id
$$;

-- Public profile gains ownership, booking availability and residencies. No private field.
select pg_temp.dj_patch('public.dj_public_profile(uuid)', $$'tagline', d.tagline,$$,
  $$'tagline', d.tagline,
    'claimed', public.dj_owner_id(d.id) is not null,
    'booking_open', d.booking_inquiries_enabled and public.dj_owner_id(d.id) is not null,
    'residencies', public.dj_public_residencies(d.id),$$);

-- ------------------------------------------------------------
-- 3. Public reads
-- ------------------------------------------------------------

create function public.public_dj_performances(p_slug text, p_scope text default 'upcoming', p_limit integer default 10, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_id uuid; v_items jsonb; v_total integer;
begin
  if p_scope not in ('upcoming','past') or coalesce(p_limit,0) not between 1 and 50 or coalesce(p_offset,-1) < 0 then
    raise exception 'invalid performance page' using errcode='22023';
  end if;
  select id into v_id from public.djs where slug = p_slug and status = 'active';
  if v_id is null then return null; end if;
  with gigs as (
    select e.id, public.dj_event_sort_at(e) as sort_at
      from public.events e
     where e.status = 'approved'
       and exists (select 1 from public.event_djs ed where ed.event_id = e.id and ed.dj_id = v_id)
       and public.dj_event_is_upcoming(e) = (p_scope = 'upcoming')
  ), page as (
    select g.id, g.sort_at, row_number() over (
             order by case when p_scope = 'upcoming' then g.sort_at end asc,
                      case when p_scope = 'past' then g.sort_at end desc, g.id) as n
      from gigs g
     order by n offset p_offset limit p_limit
  )
  select (select count(*) from gigs),
         coalesce((select jsonb_agg(public.dj_performance_item(e) order by p.n)
                     from page p join public.events e on e.id = p.id), '[]'::jsonb)
    into v_total, v_items;
  return jsonb_build_object('scope', p_scope, 'total', v_total, 'limit', p_limit, 'offset', p_offset, 'items', v_items);
end $$;

create function public.public_dj_directory(
  p_query text default '', p_metro text default null, p_borough text default null, p_genre text default null,
  p_upcoming boolean default false, p_claimed boolean default null, p_limit integer default 24, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_result jsonb; v_query text := btrim(coalesce(p_query, ''));
begin
  if coalesce(p_limit,0) not between 1 and 50 or coalesce(p_offset,-1) < 0 or length(v_query) > 100
     or (p_borough is not null and p_borough not in ('manhattan','brooklyn','queens','bronx','staten-island')) then
    raise exception 'invalid directory filter' using errcode='22023';
  end if;
  with base as (
    select d.id, d.name, d.slug, d.description, d.image_url, d.city, d.state_region, d.specialties, pd.metro_slug,
           nullif(btrim(d.presentation->>'display_name'), '') as display_name,
           case lower(btrim(d.city)) when 'manhattan' then 'manhattan' when 'brooklyn' then 'brooklyn'
             when 'queens' then 'queens' when 'bronx' then 'bronx' when 'the bronx' then 'bronx'
             when 'staten island' then 'staten-island' end as borough,
           public.dj_owner_id(d.id) is not null as claimed
      from public.djs d join public.public_djs pd on pd.id = d.id
  ), gigs as (
    select ed.dj_id, e.id, e.city, e.sublocation, public.dj_event_is_upcoming(e) as upcoming, public.dj_event_sort_at(e) as sort_at
      from public.event_djs ed join public.events e on e.id = ed.event_id and e.status = 'approved'
  ), genres as (
    select b.id as dj_id, t.slug, t.name
      from base b join public.taxonomy_terms t on t.category = 'dance_style' and t.status = 'active'
     where exists (select 1 from gigs g join public.event_taxonomy_terms ett on ett.event_id = g.id
                    where g.dj_id = b.id and ett.taxonomy_term_id = t.id)
        or exists (select 1 from unnest(b.specialties) s where s ilike '%' || t.name || '%')
  ), filtered as (
    select b.*,
      (select g.id from gigs g where g.dj_id = b.id and g.upcoming order by g.sort_at, g.id limit 1) as next_gig
      from base b
     where (v_query = '' or b.name ilike '%' || v_query || '%' or coalesce(b.display_name, '') ilike '%' || v_query || '%'
            or exists (select 1 from unnest(b.specialties) s where s ilike '%' || v_query || '%'))
       and (p_metro is null or b.metro_slug = p_metro
            or exists (select 1 from gigs g where g.dj_id = b.id and g.city = p_metro))
       and (p_borough is null or b.borough = p_borough
            or exists (select 1 from gigs g where g.dj_id = b.id and g.sublocation = p_borough and g.upcoming))
       and (p_genre is null or exists (select 1 from genres x where x.dj_id = b.id and x.slug = p_genre))
       and (p_claimed is null or b.claimed = p_claimed)
  ), qualified as (
    select f.* from filtered f where not p_upcoming or f.next_gig is not null
  )
  select jsonb_build_object(
    'total', (select count(*) from qualified),
    'limit', p_limit, 'offset', p_offset,
    'items', coalesce((select jsonb_agg(row_json order by has_next desc, sort_name, row_id) from (
      select q.next_gig is not null as has_next, lower(q.name) as sort_name, q.id as row_id,
        jsonb_build_object('kind','dj','id',q.id,'name',q.name,'slug',q.slug,'description',q.description,
          'image_url',q.image_url,'city',q.city,'state_region',q.state_region,'metro_slug',q.metro_slug,
          'borough',q.borough,'display_name',q.display_name,'claimed',q.claimed,
          'genres',coalesce((select jsonb_agg(x.name order by x.name) from genres x where x.dj_id=q.id),'[]'::jsonb),
          'next_gig',(select public.dj_performance_item(e) from public.events e where e.id = q.next_gig)) as row_json
        from qualified q
       order by q.next_gig is not null desc, lower(q.name), q.id
       offset p_offset limit p_limit) r), '[]'::jsonb))
    into v_result;
  return v_result;
end $$;

create function public.public_venue_resident_djs(p_slug text) returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
  select coalesce(jsonb_agg(public.entity_access_public_ref('dj', d.id) || jsonb_build_object(
      'display_name', nullif(btrim(d.presentation->>'display_name'), ''),
      'status', r.status, 'schedule_note', r.schedule_note, 'verified', r.verification = 'verified')
    order by r.verification = 'verified' desc, r.status = 'ongoing' desc, d.name, d.id), '[]'::jsonb)
  from public.venues v
  join public.dj_residencies r on r.venue_id = v.id
  join public.djs d on d.id = r.dj_id and d.status = 'active'
  where v.slug = p_slug and v.status = 'active'
$$;

-- ------------------------------------------------------------
-- 4. Residencies: owner edits, administrator verification
-- ------------------------------------------------------------

create function public.dj_workspace_residencies(p_dj_id uuid) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
  perform public.entity_workspace_require('dj', p_dj_id, array['owner']);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', r.id, 'venue_id', r.venue_id, 'venue_name', v.name, 'venue_slug', v.slug, 'venue_city', v.city,
      'venue_active', v.status = 'active', 'status', r.status, 'schedule_note', r.schedule_note,
      'verified', r.verification = 'verified', 'verified_at', r.verified_at)
    order by r.status = 'ongoing' desc, v.name, r.id)
    from public.dj_residencies r join public.venues v on v.id = r.venue_id where r.dj_id = p_dj_id), '[]'::jsonb);
end $$;

-- Replaces the DJ's residency list. Rows keep their id; any changed field resets verification.
create function public.dj_residencies_save(p_dj_id uuid, p_items jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare item jsonb; v_id uuid; v_venue uuid; v_status text; v_note text; v_keep uuid[] := '{}';
begin
  perform public.entity_workspace_require('dj', p_dj_id, array['owner']);
  perform 1 from public.djs where id = p_dj_id for update;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 10 then
    raise exception 'List up to 10 residencies.' using errcode='22023';
  end if;
  for item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(item) <> 'object' or exists (select 1 from jsonb_object_keys(item) k where k not in ('id','venue_id','status','schedule_note')) then
      raise exception 'Each residency needs a venue and a status.' using errcode='22023';
    end if;
    begin
      v_id := nullif(item->>'id','')::uuid;
      v_venue := (item->>'venue_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'Choose a listed venue for each residency.' using errcode='22023';
    end;
    v_status := item->>'status';
    v_note := nullif(btrim(coalesce(item->>'schedule_note','')), '');
    if v_venue is null or not exists (select 1 from public.venues where id = v_venue and status = 'active') then
      raise exception 'Choose a listed venue for each residency.' using errcode='22023';
    end if;
    if v_status is null or v_status not in ('ongoing','former') then
      raise exception 'Mark each residency as ongoing or former.' using errcode='22023';
    end if;
    if v_note is not null and length(v_note) > 80 then
      raise exception 'Keep the schedule note to 80 characters, like "Thursdays".' using errcode='22023';
    end if;
    if v_id is not null and not exists (select 1 from public.dj_residencies where id = v_id and dj_id = p_dj_id) then
      raise exception 'This residency no longer exists. Reload and try again.' using errcode='22023';
    end if;
    if v_id is not null then
      update public.dj_residencies set
        verification = case when venue_id = v_venue and status = v_status and schedule_note is not distinct from v_note then verification else 'self_reported' end,
        verified_at = case when venue_id = v_venue and status = v_status and schedule_note is not distinct from v_note then verified_at end,
        verified_by = case when venue_id = v_venue and status = v_status and schedule_note is not distinct from v_note then verified_by end,
        verification_note = case when venue_id = v_venue and status = v_status and schedule_note is not distinct from v_note then verification_note end,
        venue_id = v_venue, status = v_status, schedule_note = v_note, updated_at = now()
      where id = v_id;
    else
      insert into public.dj_residencies (dj_id, venue_id, status, schedule_note) values (p_dj_id, v_venue, v_status, v_note)
      returning id into v_id;
    end if;
    if v_id = any (v_keep) then raise exception 'List each residency once.' using errcode='22023'; end if;
    v_keep := v_keep || v_id;
  end loop;
  delete from public.dj_residencies where dj_id = p_dj_id and not (id = any (v_keep));
  return public.dj_workspace_residencies(p_dj_id);
exception when unique_violation then
  raise exception 'List each venue once.' using errcode='22023';
end $$;

create function public.admin_dj_residency_review(p_id uuid, p_verified boolean, p_note text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.dj_residencies;
begin
  if not public.is_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Administrator required.' using errcode='42501';
  end if;
  if p_verified and (nullif(btrim(p_note),'') is null or length(p_note) > 500) then
    raise exception 'Describe how you verified this residency, up to 500 characters.' using errcode='22023';
  end if;
  update public.dj_residencies set
    verification = case when p_verified then 'verified' else 'self_reported' end,
    verified_at = case when p_verified then now() end,
    verified_by = case when p_verified then auth.uid() end,
    verification_note = case when p_verified then btrim(p_note) end,
    updated_at = now()
  where id = p_id returning * into r;
  if r.id is null then raise exception 'Residency not found.' using errcode='P0002'; end if;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata, reason, target_type, target_id)
  values (auth.uid(), case when p_verified then 'dj_residency.verified' else 'dj_residency.unverified' end, 'dj', r.dj_id,
          jsonb_build_object('residency_id', r.id, 'venue_id', r.venue_id), nullif(btrim(p_note),''), 'dj', r.dj_id);
end $$;

-- ------------------------------------------------------------
-- 5. Booking inquiries
-- ------------------------------------------------------------

-- Service role only. Returns the owner address to the Edge function, never to a browser.
create function public.dj_booking_inquiry_submit(
  p_dj_slug text, p_name text, p_email text, p_organization text, p_event_date date, p_event_location text,
  p_event_type text, p_message text, p_ip_key text, p_email_key text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare d public.djs; v_owner uuid; v_to text; r public.dj_booking_inquiries; w timestamptz; s text; k text;
  ceiling integer; used integer; limited boolean := false; v_window timestamptz;
begin
  if p_name is null or length(btrim(p_name)) not between 1 and 120
     or p_email is null or length(btrim(p_email)) > 254 or btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or (p_organization is not null and length(btrim(p_organization)) > 160)
     or p_event_date is null or p_event_date < current_date - 1 or p_event_date > current_date + 730
     or p_event_location is null or length(btrim(p_event_location)) not between 2 and 200
     or p_event_type is null or p_event_type not in ('social','workshop','concert','festival','private_party','wedding','corporate','other')
     or p_message is null or length(btrim(p_message)) not between 20 and 2000
     or p_ip_key is null or p_ip_key !~ '^[0-9a-f]{64}$' or p_email_key is null or p_email_key !~ '^[0-9a-f]{64}$' then
    raise exception 'Enter valid booking details.' using errcode='22023';
  end if;
  select * into d from public.djs where slug = p_dj_slug and status = 'active';
  w := to_timestamp(floor(extract(epoch from now()) / 600) * 600);
  delete from public.dj_booking_abuse_counters where expires_at <= now();
  -- Fixed order serializes shared counters without deadlocks.
  foreach s in array array['site','dj_day','ip','email'] loop
    k := case s when 'site' then 'site' when 'dj_day' then coalesce(d.id::text, 'unknown') when 'ip' then p_ip_key else p_email_key end;
    ceiling := case s when 'site' then 300 when 'dj_day' then 20 when 'ip' then 5 else 3 end;
    v_window := case s when 'dj_day' then date_trunc('day', now()) else w end;
    insert into public.dj_booking_abuse_counters(scope, key, window_start, attempts, expires_at)
      values (s, k, v_window, 1, v_window + interval '25 hours')
      on conflict (scope, key, window_start) do update set attempts = least(public.dj_booking_abuse_counters.attempts + 1, ceiling + 1)
      returning attempts into used;
    limited := limited or used > ceiling;
  end loop;
  if limited then
    return jsonb_build_object('status','rate_limited','retry_after', greatest(1, ceil(extract(epoch from w + interval '10 minutes' - now()))::integer));
  end if;
  if d.id is null or not d.booking_inquiries_enabled then return jsonb_build_object('status','unavailable'); end if;
  v_owner := public.dj_owner_id(d.id);
  select lower(btrim(u.email)) into v_to from auth.users u where u.id = v_owner and nullif(btrim(u.email),'') is not null;
  if v_to is null then return jsonb_build_object('status','unavailable'); end if;
  -- One inquiry per sender and DJ per day; a repeat is acknowledged without another email.
  if exists (select 1 from public.dj_booking_inquiries where dj_id = d.id and email_key = p_email_key and created_at > now() - interval '24 hours') then
    return jsonb_build_object('status','received','deliver',false);
  end if;
  delete from public.dj_booking_inquiries where created_at < now() - interval '12 months';
  insert into public.dj_booking_inquiries(dj_id, name, email, organization, event_date, event_location, event_type, message, email_key)
  values (d.id, btrim(p_name), lower(btrim(p_email)), nullif(btrim(p_organization),''), p_event_date, btrim(p_event_location),
          p_event_type, btrim(p_message), p_email_key)
  returning * into r;
  return jsonb_build_object('status','received','deliver',true,'inquiry_id',r.id,'recipient_email',v_to,
    'dj_name', coalesce(nullif(btrim(d.presentation->>'display_name'),''), d.name), 'dj_slug', d.slug, 'dj_id', d.id);
end $$;

create function public.dj_booking_inquiry_delivery(p_id uuid, p_delivery text, p_provider_id text) returns boolean
language sql security definer set search_path=public,pg_temp as $$
  update public.dj_booking_inquiries set delivery = p_delivery, provider_id = left(p_provider_id, 200), updated_at = now()
   where id = p_id and delivery = 'pending' and p_delivery in ('sent','failed')
  returning true
$$;

create function public.dj_booking_inbox(p_dj_id uuid) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
  perform public.dj_require_owner(p_dj_id);
  return jsonb_build_object(
    'enabled', (select booking_inquiries_enabled from public.djs where id = p_dj_id),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', i.id, 'name', i.name, 'email', i.email, 'organization', i.organization, 'event_date', i.event_date,
        'event_location', i.event_location, 'event_type', i.event_type, 'message', i.message, 'status', i.status,
        'delivery', i.delivery, 'created_at', i.created_at) order by i.created_at desc, i.id)
      from public.dj_booking_inquiries i where i.dj_id = p_dj_id), '[]'::jsonb));
end $$;

create function public.dj_booking_settings_save(p_dj_id uuid, p_enabled boolean) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  perform public.dj_require_owner(p_dj_id);
  if p_enabled is null then raise exception 'Choose whether to accept inquiries.' using errcode='22023'; end if;
  update public.djs set booking_inquiries_enabled = p_enabled where id = p_dj_id;
end $$;

create function public.dj_booking_inquiry_update(p_id uuid, p_status text, p_delete boolean default false) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_dj uuid;
begin
  select dj_id into v_dj from public.dj_booking_inquiries where id = p_id;
  if v_dj is null then raise exception 'Inquiry not found.' using errcode='P0002'; end if;
  perform public.dj_require_owner(v_dj);
  if p_delete then delete from public.dj_booking_inquiries where id = p_id; return; end if;
  if p_status is null or p_status not in ('new','replied','archived') then
    raise exception 'Unknown inquiry status.' using errcode='22023';
  end if;
  update public.dj_booking_inquiries set status = p_status, updated_at = now() where id = p_id;
end $$;

-- ------------------------------------------------------------
-- 6. Grants
-- ------------------------------------------------------------

revoke all on function
  public.dj_owner_id(uuid), public.dj_require_owner(uuid), public.dj_event_is_upcoming(public.events),
  public.dj_event_sort_at(public.events), public.dj_performance_item(public.events), public.dj_public_residencies(uuid),
  public.public_dj_performances(text,text,integer,integer),
  public.public_dj_directory(text,text,text,text,boolean,boolean,integer,integer),
  public.public_venue_resident_djs(text), public.dj_workspace_residencies(uuid), public.dj_residencies_save(uuid,jsonb),
  public.admin_dj_residency_review(uuid,boolean,text),
  public.dj_booking_inquiry_submit(text,text,text,text,date,text,text,text,text,text),
  public.dj_booking_inquiry_delivery(uuid,text,text), public.dj_booking_inbox(uuid),
  public.dj_booking_settings_save(uuid,boolean), public.dj_booking_inquiry_update(uuid,text,boolean)
from public, anon, authenticated;

grant execute on function public.public_dj_performances(text,text,integer,integer),
  public.public_dj_directory(text,text,text,text,boolean,boolean,integer,integer),
  public.public_venue_resident_djs(text) to anon, authenticated;
grant execute on function public.dj_workspace_residencies(uuid), public.dj_residencies_save(uuid,jsonb),
  public.admin_dj_residency_review(uuid,boolean,text), public.dj_booking_inbox(uuid),
  public.dj_booking_settings_save(uuid,boolean), public.dj_booking_inquiry_update(uuid,text,boolean) to authenticated;
grant execute on function public.dj_booking_inquiry_submit(text,text,text,text,date,text,text,text,text,text),
  public.dj_booking_inquiry_delivery(uuid,text,text) to service_role;

notify pgrst, 'reload schema';
commit;
