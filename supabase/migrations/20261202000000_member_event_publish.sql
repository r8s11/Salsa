-- Shared event posting, session 50: any registered member publishes an event
-- immediately and edits only the events they posted.
--
-- 1. events.posted_by / events.post_request_id record who posted the event and
--    the client's request id. Only SECURITY DEFINER writers set them: a direct
--    client insert or update of either column is rejected.
-- 2. member_publish_event() creates one approved event per (member, request id).
--    A retry returns the same event, whatever its status now is. Authorship,
--    acknowledgement stamps and source_type come from the server, never the
--    payload. It needs an active account, a confirmed email and the current
--    responsibility acknowledgement. It does not need an organizer, artist or
--    DJ membership, moderator approval or the registered_auto_publish switch.
-- 3. member_update_event() lets the poster change the facts of their own
--    published event. A stranger's id reads as missing. A taken-down
--    (archived), cancelled or otherwise unpublished event cannot be edited or
--    republished here.
--
-- Unchanged: guest suggestions still go to event_submissions as pending,
-- publish_own_event_submission and its switch, organizer and artist
-- publication, admin_take_down_event (source_type stays 'user_submission' so
-- moderators can take these events down), and every public projection.

-- ── 1. Authorship columns ────────────────────────────────────────────────────

alter table public.events
  add column if not exists posted_by uuid references auth.users(id) on delete set null,
  add column if not exists post_request_id uuid;

comment on column public.events.posted_by is
  'Member who published the event through member_publish_event; set by the server only.';
comment on column public.events.post_request_id is
  'Client request id of that publication; a retry with the same id returns the same event.';

create unique index if not exists events_member_post_request_key
  on public.events (posted_by, post_request_id)
  where post_request_id is not null;

create or replace function public.events_guard_member_authorship()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- Direct PostgREST clients run as anon/authenticated; the RPCs below run as
  -- the function owner.
  if current_user in ('anon', 'authenticated') and (
    (tg_op = 'INSERT' and (new.posted_by is not null or new.post_request_id is not null))
    or (tg_op = 'UPDATE' and (new.posted_by is distinct from old.posted_by
                              or new.post_request_id is distinct from old.post_request_id))
  ) then
    raise exception 'Event authorship is set by the server' using errcode = '42501';
  end if;
  return new;
end $$;

revoke all on function public.events_guard_member_authorship() from public, anon, authenticated;

drop trigger if exists events_guard_member_authorship on public.events;
create trigger events_guard_member_authorship
  before insert or update of posted_by, post_request_id on public.events
  for each row execute function public.events_guard_member_authorship();

-- ── 2. Shared validation ─────────────────────────────────────────────────────

-- Raises 22023 with the first problem; returns the event types to store.
create or replace function public.member_event_validate(p_payload jsonb)
returns text[]
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  v_types text[];
  v_date timestamptz;
begin
  if jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'Event details are required' using errcode = '22023';
  end if;
  if coalesce(btrim(p_payload ->> 'title'), '') = '' then
    raise exception 'Add a title' using errcode = '22023';
  end if;
  v_types := public.event_types_from_payload(p_payload, false);
  if v_types is null then
    raise exception 'Choose an event type' using errcode = '22023';
  end if;
  if coalesce(btrim(p_payload ->> 'city'), '') = '' then
    raise exception 'Choose a city' using errcode = '22023';
  end if;
  begin
    v_date := (p_payload ->> 'event_date')::timestamptz;
  exception when others then
    v_date := null;
  end;
  if v_date is null or v_date < now() - interval '1 day' then
    raise exception 'Choose a current event date' using errcode = '22023';
  end if;
  -- Weekly nights stay on the reviewed submission path until recurrence lands.
  if coalesce(btrim(p_payload ->> 'recurrence'), '') <> '' then
    raise exception 'Repeating events are not published here yet' using errcode = '22023';
  end if;
  if coalesce(p_payload ->> 'rsvp_link', '') <> ''
     and (char_length(p_payload ->> 'rsvp_link') > 2048
          or (p_payload ->> 'rsvp_link') !~* '^https?://[^[:space:]]+$') then
    raise exception 'The ticket or RSVP link must start with http:// or https://' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(public.event_flyers_from_payload(p_payload)) as flyer(url)
              where flyer.url !~* '^https://[^[:space:]]+$') then
    raise exception 'Flyer links must start with https://' using errcode = '22023';
  end if;
  return v_types;
end $$;

revoke all on function public.member_event_validate(jsonb) from public, anon, authenticated;

-- Replace the event's dance-style terms with the active terms the payload names.
-- Unknown styles are dropped, never created.
create or replace function public.member_event_set_dance_styles(p_event_id uuid, p_payload jsonb)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  delete from public.event_taxonomy_terms ett
   using public.taxonomy_terms t
   where ett.event_id = p_event_id and t.id = ett.taxonomy_term_id and t.category = 'dance_style';
  insert into public.event_taxonomy_terms (event_id, taxonomy_term_id)
  select p_event_id, t.id
    from public.taxonomy_terms t
   where t.category = 'dance_style'
     and t.status = 'active'
     and t.slug in (
       select lower(btrim(style))
         from jsonb_array_elements_text(
                case when jsonb_typeof(p_payload -> 'dance_styles') = 'array'
                     then p_payload -> 'dance_styles' else '[]'::jsonb end) as style)
  on conflict do nothing;
$$;

revoke all on function public.member_event_set_dance_styles(uuid, jsonb) from public, anon, authenticated;

create or replace function public.member_event_require_poster()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.account_is_active(v_uid) then
    raise exception 'An active account is required' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users u where u.id = v_uid and u.email_confirmed_at is not null) then
    raise exception 'Confirm your email before publishing' using errcode = '42501';
  end if;
  return v_uid;
end $$;

revoke all on function public.member_event_require_poster() from public, anon, authenticated;

-- ── 3. Publish ───────────────────────────────────────────────────────────────

create or replace function public.member_publish_event(p_request_id uuid, p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.member_event_require_poster();
  d jsonb := coalesce(p_payload, '{}'::jsonb) - 'publication_ack';
  v_types text[];
  v_flyers text[];
  v_event_id uuid;
  v_name text;
  v_email text;
begin
  if p_request_id is null then
    raise exception 'A request id is required' using errcode = '22023';
  end if;
  -- One publication per member and request id, even for concurrent retries.
  perform pg_advisory_xact_lock(hashtextextended('member_publish_event:' || v_uid::text || ':' || p_request_id::text, 0));
  select ev.id into v_event_id
    from public.events ev
   where ev.posted_by = v_uid and ev.post_request_id = p_request_id;
  if found then
    return v_event_id;
  end if;

  perform public.event_responsibility_require(p_payload -> 'publication_ack');
  v_types := public.member_event_validate(d);
  v_flyers := public.event_flyers_from_payload(d);
  select u.email into v_email from auth.users u where u.id = v_uid;
  select nullif(btrim(p.display_name), '') into v_name from public.profiles p where p.id = v_uid;

  insert into public.events (
    title, description, event_type, event_types, event_date, event_time, location, address,
    price_type, price_amount, rsvp_link, city, sublocation, neighborhood, status, source_type,
    submitter_id, submitter_name, submitter_email, image_url, image_urls,
    posted_by, post_request_id, publication_ack_by, publication_ack_version, publication_ack_at)
  values (
    btrim(d ->> 'title'), nullif(btrim(d ->> 'description'), ''), v_types[1], v_types,
    (d ->> 'event_date')::timestamptz, nullif(d ->> 'event_time', ''),
    nullif(btrim(d ->> 'location'), ''), nullif(btrim(d ->> 'address'), ''),
    nullif(d ->> 'price_type', ''), nullif(d ->> 'price_amount', '')::numeric, nullif(d ->> 'rsvp_link', ''),
    d ->> 'city',
    public.event_sublocation_resolve(d ->> 'city', d ->> 'sublocation', false),
    public.event_neighborhood_resolve(d ->> 'city', d ->> 'sublocation', d ->> 'neighborhood', false),
    'approved', 'user_submission',
    v_uid, v_name, v_email, v_flyers[1], v_flyers,
    v_uid, p_request_id, v_uid, '2026-11-14', now())
  returning id into v_event_id;

  perform public.member_event_set_dance_styles(v_event_id, d);

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id, target_name)
  values (v_uid, 'event.member_published', 'event', v_event_id,
          jsonb_build_object('request_id', p_request_id, 'title', d ->> 'title'),
          'event', v_event_id, d ->> 'title');
  return v_event_id;
end $$;

revoke all on function public.member_publish_event(uuid, jsonb) from public, anon;
grant execute on function public.member_publish_event(uuid, jsonb) to authenticated;

-- ── 4. Owner update ──────────────────────────────────────────────────────────

create or replace function public.member_update_event(p_event_id uuid, p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.member_event_require_poster();
  d jsonb := coalesce(p_payload, '{}'::jsonb) - 'publication_ack';
  e public.events%rowtype;
  v_types text[];
  v_flyers text[];
begin
  select * into e from public.events where id = p_event_id for update;
  -- Someone else's event reads exactly like a missing one.
  if not found or e.posted_by is distinct from v_uid then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;
  if e.status <> 'approved' then
    raise exception 'This event is no longer published and cannot be edited here' using errcode = '42501';
  end if;

  v_types := public.member_event_validate(d);
  v_flyers := public.event_flyers_from_payload(d);
  update public.events set
    title = btrim(d ->> 'title'),
    description = nullif(btrim(d ->> 'description'), ''),
    event_type = v_types[1],
    event_types = v_types,
    event_date = (d ->> 'event_date')::timestamptz,
    event_time = nullif(d ->> 'event_time', ''),
    location = nullif(btrim(d ->> 'location'), ''),
    address = nullif(btrim(d ->> 'address'), ''),
    price_type = nullif(d ->> 'price_type', ''),
    price_amount = nullif(d ->> 'price_amount', '')::numeric,
    rsvp_link = nullif(d ->> 'rsvp_link', ''),
    city = d ->> 'city',
    sublocation = public.event_sublocation_resolve(d ->> 'city', d ->> 'sublocation', false),
    neighborhood = public.event_neighborhood_resolve(d ->> 'city', d ->> 'sublocation', d ->> 'neighborhood', false),
    image_url = v_flyers[1],
    image_urls = v_flyers
  where id = p_event_id;

  perform public.member_event_set_dance_styles(p_event_id, d);

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id, target_name)
  values (v_uid, 'event.member_updated', 'event', p_event_id,
          jsonb_build_object('title', d ->> 'title'), 'event', p_event_id, d ->> 'title');
  return p_event_id;
end $$;

revoke all on function public.member_update_event(uuid, jsonb) from public, anon;
grant execute on function public.member_update_event(uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';
