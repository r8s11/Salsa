-- Shared event validation owner for every event submission interface.
--
-- One SQL function validates canonical event fields (required identity, city,
-- date, category selection, pricing, RSVP URL, media lengths, contact fields,
-- and dance styles). Create/update RPCs and the events row trigger all call it,
-- so direct RPC callers, the admin composer, organizer drafts, member
-- publication, and submission approval reject invalid events with the same
-- rules.

create or replace function public.event_payload_validate(p_payload jsonb)
returns text[]
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_types text[];
  v_date timestamptz;
  v_text text;
  v_price numeric;
  v_styles jsonb;
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Event details are required' using errcode = '22023';
  end if;

  if coalesce(btrim(p_payload ->> 'title'), '') = '' then
    raise exception 'Add a title' using errcode = '22023';
  end if;
  if char_length(btrim(p_payload ->> 'title')) > 120 then
    raise exception 'Event title must be 120 characters or fewer.' using errcode = '22023';
  end if;

  v_types := public.event_types_from_payload(p_payload, false);
  if v_types is null then
    raise exception 'Choose an event type' using errcode = '22023';
  end if;

  v_text := nullif(btrim(p_payload ->> 'city'), '');
  if v_text is null or not exists (select 1 from public.metros where slug = v_text) then
    raise exception 'Choose a city' using errcode = '22023';
  end if;

  begin
    v_date := nullif(btrim(p_payload ->> 'event_date'), '')::timestamptz;
  exception when others then
    v_date := null;
  end;
  if v_date is null then
    raise exception 'Choose an event date' using errcode = '22023';
  end if;

  if char_length(coalesce(p_payload ->> 'description', '')) > 2000 then
    raise exception 'Description must be 2000 characters or fewer.' using errcode = '22023';
  end if;
  if char_length(coalesce(p_payload ->> 'location', '')) > 300 then
    raise exception 'Venue name must be 300 characters or fewer.' using errcode = '22023';
  end if;
  if char_length(coalesce(p_payload ->> 'address', '')) > 300 then
    raise exception 'Address must be 300 characters or fewer.' using errcode = '22023';
  end if;
  if char_length(coalesce(p_payload ->> 'host', '')) > 300 then
    raise exception 'Host must be 300 characters or fewer.' using errcode = '22023';
  end if;
  if char_length(coalesce(p_payload ->> 'contact_instagram', '')) > 100 then
    raise exception 'Instagram handle must be 100 characters or fewer.' using errcode = '22023';
  end if;

  v_text := nullif(btrim(p_payload ->> 'price_type'), '');
  if v_text is not null and v_text not in ('free', 'paid') then
    raise exception 'Choose Free or Paid for the price.' using errcode = '22023';
  end if;
  if v_text = 'paid' then
    begin
      v_price := nullif(btrim(p_payload ->> 'price_amount'), '')::numeric;
    exception when others then
      v_price := null;
    end;
    if v_price is null or v_price <= 0 then
      raise exception 'Price amount must be a positive number.' using errcode = '22023';
    end if;
  end if;

  v_text := nullif(btrim(p_payload ->> 'rsvp_link'), '');
  if v_text is not null
     and (char_length(v_text) > 300 or v_text !~* '^https?://[^[:space:]]+$') then
    raise exception 'RSVP link must be a valid HTTP or HTTPS URL.' using errcode = '22023';
  end if;

  v_text := nullif(btrim(p_payload ->> 'contact_email'), '');
  if v_text is not null
     and (char_length(v_text) > 300
          or v_text !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then
    raise exception 'Contact email must be a valid email address.' using errcode = '22023';
  end if;

  v_text := nullif(btrim(p_payload ->> 'contact_website'), '');
  if v_text is not null
     and (char_length(v_text) > 300 or v_text !~* '^https?://[^[:space:]]+$') then
    raise exception 'Contact website must be a valid HTTP or HTTPS URL.' using errcode = '22023';
  end if;

  if jsonb_exists(p_payload, 'dance_styles')
     and jsonb_typeof(p_payload -> 'dance_styles') <> 'null' then
    v_styles := p_payload -> 'dance_styles';
    if jsonb_typeof(v_styles) <> 'array' then
      raise exception 'dance_styles must be an array' using errcode = '22023';
    end if;
    if exists (
      select 1 from jsonb_array_elements(v_styles) as style
       where jsonb_typeof(style) <> 'string'
    ) then
      raise exception 'dance_styles must contain only strings' using errcode = '22023';
    end if;
    if jsonb_array_length(v_styles) > 10 then
      raise exception 'You can select up to 10 dance styles.' using errcode = '22023';
    end if;
  end if;

  return v_types;
end $$;

revoke all on function public.event_payload_validate(jsonb) from public, anon, authenticated;

-- Every persisted event row passes the same validation owner. Named after the
-- event sync triggers so event_types/event_type and flyer fields are normalized
-- before validation.
create or replace function public.events_validate_canonical()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.event_payload_validate(jsonb_build_object(
    'title', new.title,
    'event_types', coalesce(new.event_types, case when new.event_type is not null then array[new.event_type] end),
    'city', new.city,
    'event_date', new.event_date,
    'description', new.description,
    'location', new.location,
    'address', new.address,
    'host', new.host,
    'price_type', new.price_type,
    'price_amount', new.price_amount,
    'rsvp_link', new.rsvp_link,
    'contact_email', new.contact_email,
    'contact_instagram', new.contact_instagram,
    'contact_website', new.contact_website,
    'dance_styles', new.dance_styles
  ));
  return new;
end $$;

revoke all on function public.events_validate_canonical() from public, anon, authenticated;

drop trigger if exists events_validate_canonical on public.events;
create trigger events_validate_canonical
  before insert or update of
    title, event_types, event_type, city, event_date, description, location, address,
    host, price_type, price_amount, rsvp_link, contact_email, contact_instagram,
    contact_website, dance_styles, status
  on public.events
  for each row execute function public.events_validate_canonical();

-- Member publication uses the shared validator, then applies the member-only
-- rules (current date, no weekly recurrence, HTTPS flyers).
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
  v_types := public.event_payload_validate(p_payload);
  v_date := (p_payload ->> 'event_date')::timestamptz;
  if v_date < now() - interval '1 day' then
    raise exception 'Choose a current event date' using errcode = '22023';
  end if;
  if coalesce(btrim(p_payload ->> 'recurrence'), '') <> '' then
    raise exception 'Repeating events are not published here yet' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(public.event_flyers_from_payload(p_payload)) as flyer(url)
              where flyer.url !~* '^https://[^[:space:]]+$') then
    raise exception 'Flyer links must start with https://' using errcode = '22023';
  end if;
  return v_types;
end $$;

revoke all on function public.member_event_validate(jsonb) from public, anon, authenticated;

-- Organizer creation validates its payload through the shared owner before the
-- canonical writer inserts the draft.
create or replace function public.organizer_create_event(
  p_organizer_id uuid,
  p_payload jsonb,
  p_publish boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  eid uuid;
begin
  perform public.event_payload_validate(p_payload);
  if p_publish then
    perform public.event_responsibility_require(p_payload -> 'publication_ack');
  end if;
  eid := public.organizer_create_event_canonical(
    p_organizer_id, p_payload - 'publication_ack', false);
  if p_publish then
    perform public.organizer_publish_event(eid, p_payload -> 'publication_ack');
  end if;
  return eid;
end $$;

-- Artist creation uses the same payload validator.
create or replace function public.artist_event_create(
  p_artist_id uuid,
  p_payload jsonb,
  p_publish boolean
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  eid uuid;
  canonical jsonb;
begin
  perform public.artist_event_require(p_artist_id);
  if jsonb_typeof(p_payload) is distinct from 'object'
     or p_payload ?| array['artist_id','organizer_id','source_type','series_id','recurrence',
                           'status','publication_ack_by','publication_ack_at',
                           'publication_ack_version','submitter_id'] then
    raise exception 'Artist ownership and publication identity are server-controlled.'
      using errcode = '22023';
  end if;
  perform public.artist_event_settings_validate(p_payload);
  canonical := p_payload - array['rsvp_enabled','rsvp_closed','rsvp_limit','publication_ack'];
  perform public.event_payload_validate(canonical);
  eid := public.artist_event_create_canonical(p_artist_id, canonical, false);
  update public.events
     set rsvp_enabled = coalesce((p_payload ->> 'rsvp_enabled')::boolean, false),
         rsvp_closed = coalesce((p_payload ->> 'rsvp_closed')::boolean, false),
         rsvp_limit = (p_payload ->> 'rsvp_limit')::integer
   where id = eid;
  perform public.artist_event_validate((select e from public.events e where id = eid));
  if p_publish then
    perform public.artist_event_publish(eid, p_payload -> 'publication_ack');
  end if;
  return eid;
end $$;

notify pgrst, 'reload schema';
