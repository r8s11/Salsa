-- Shared event posting, session 52: the poster of a member-published event
-- grants and revokes event editors explicitly.
--
-- 1. event_editors holds one grant per (event, member). RLS is on and client
--    access is revoked; only the SECURITY DEFINER functions below touch it.
-- 2. Only the poster (events.posted_by) grants, revokes and lists editors.
--    Editors cannot delegate, cannot transfer ownership and cannot see the
--    grant list. A grant is not a lineup credit and is never public.
-- 3. member_update_event() now also accepts a current editor. The grant is
--    checked inside the write, so a revoked editor's save fails even when
--    their form was opened before the revocation.
-- 4. member_shared_events() returns the published events the caller may edit
--    as an editor, with only the columns the edit form needs (no submitter
--    contact, acknowledgement or request id).
--
-- Unchanged: artist workshop RSVP rosters, organizer and artist event
-- management, takedowns and every public projection.

begin;

-- ── 1. Grants ────────────────────────────────────────────────────────────────

create table if not exists public.event_editors (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  granted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index if not exists event_editors_user_idx on public.event_editors (user_id);

comment on table public.event_editors is
  'Members the poster allowed to edit a member-published event. Not a lineup credit; never public.';

alter table public.event_editors enable row level security;
revoke all on table public.event_editors from public, anon, authenticated;

-- Raises unless the caller posted this event; returns the caller.
create or replace function public.event_editor_require_poster(p_event_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.member_event_require_poster();
begin
  -- An editor, a stranger and a missing event all read the same.
  if not exists (select 1 from public.events e where e.id = p_event_id and e.posted_by = v_uid) then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;
  return v_uid;
end $$;

revoke all on function public.event_editor_require_poster(uuid) from public, anon, authenticated;

-- ── 2. Poster actions ────────────────────────────────────────────────────────

create or replace function public.event_editors_list(p_event_id uuid)
returns table (user_id uuid, username text, display_name text, granted_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.event_editor_require_poster(p_event_id);
  return query
    select ee.user_id, p.username, nullif(btrim(p.display_name), ''), ee.created_at
      from public.event_editors ee
      join public.profiles p on p.id = ee.user_id
     where ee.event_id = p_event_id
     order by ee.created_at, ee.user_id;
end $$;

revoke all on function public.event_editors_list(uuid) from public, anon, authenticated;
grant execute on function public.event_editors_list(uuid) to authenticated;

create or replace function public.event_editor_grant(p_event_id uuid, p_username text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.event_editor_require_poster(p_event_id);
  v_editor uuid;
begin
  if coalesce(btrim(p_username), '') = '' then
    raise exception 'Enter a username' using errcode = '22023';
  end if;
  select p.id into v_editor
    from public.profiles p
   where lower(p.username) = lower(ltrim(btrim(p_username), '@'));
  if v_editor is null or not public.account_is_active(v_editor) then
    raise exception 'No member has that username' using errcode = '22023';
  end if;
  if v_editor = v_uid then
    raise exception 'You already edit this event as its poster' using errcode = '22023';
  end if;
  -- Serialize grants on one event so the cap holds under concurrency.
  perform pg_advisory_xact_lock(hashtextextended('event_editor_grant:' || p_event_id::text, 0));
  if exists (select 1 from public.event_editors where event_id = p_event_id and user_id = v_editor) then
    return v_editor;
  end if;
  if (select count(*) from public.event_editors where event_id = p_event_id) >= 10 then
    raise exception 'An event can have at most 10 editors' using errcode = '22023';
  end if;
  insert into public.event_editors (event_id, user_id, granted_by) values (p_event_id, v_editor, v_uid);
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (v_uid, 'event.editor_granted', 'event', p_event_id,
          jsonb_build_object('editor_id', v_editor), 'event', p_event_id);
  return v_editor;
end $$;

revoke all on function public.event_editor_grant(uuid, text) from public, anon, authenticated;
grant execute on function public.event_editor_grant(uuid, text) to authenticated;

create or replace function public.event_editor_revoke(p_event_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.event_editor_require_poster(p_event_id);
begin
  delete from public.event_editors where event_id = p_event_id and user_id = p_user_id;
  if found then
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
    values (v_uid, 'event.editor_revoked', 'event', p_event_id,
            jsonb_build_object('editor_id', p_user_id), 'event', p_event_id);
  end if;
end $$;

revoke all on function public.event_editor_revoke(uuid, uuid) from public, anon, authenticated;
grant execute on function public.event_editor_revoke(uuid, uuid) to authenticated;

-- ── 3. Editor reads ──────────────────────────────────────────────────────────

create or replace function public.member_shared_events()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  -- No raise for signed-out or unconfirmed members: they have no grants they
  -- can use, and member_update_event still refuses them.
  v_uid uuid := auth.uid();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', e.id, 'title', e.title, 'description', e.description,
             'event_type', e.event_type, 'event_types', e.event_types,
             'event_date', e.event_date, 'event_time', e.event_time, 'recurrence', e.recurrence,
             'location', e.location, 'address', e.address, 'venue_id', e.venue_id,
             'price_type', e.price_type, 'price_amount', e.price_amount, 'rsvp_link', e.rsvp_link,
             'city', e.city, 'sublocation', e.sublocation, 'neighborhood', e.neighborhood,
             'image_url', e.image_url, 'image_urls', e.image_urls, 'status', e.status,
             'event_taxonomy_terms', coalesce((
               select jsonb_agg(jsonb_build_object(
                        'taxonomy_term_id', t.id,
                        'taxonomy_terms', jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug,
                                                             'category', t.category, 'status', t.status)))
                 from public.event_taxonomy_terms ett
                 join public.taxonomy_terms t on t.id = ett.taxonomy_term_id
                where ett.event_id = e.id), '[]'::jsonb))
           order by e.event_date, e.id)
      from public.event_editors ee
      join public.events e on e.id = ee.event_id
     where ee.user_id = v_uid and e.status = 'approved'), '[]'::jsonb);
end $$;

revoke all on function public.member_shared_events() from public, anon, authenticated;
grant execute on function public.member_shared_events() to authenticated;

-- ── 4. Editor writes ─────────────────────────────────────────────────────────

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
  v_as_editor boolean;
begin
  select * into e from public.events where id = p_event_id for update;
  -- The grant is read after the row lock, so a revocation that committed
  -- before this save is always seen.
  v_as_editor := found and e.posted_by is distinct from v_uid
    and exists (select 1 from public.event_editors ee where ee.event_id = p_event_id and ee.user_id = v_uid);
  -- Someone else's event, and one whose editor access was revoked, read
  -- exactly like a missing one.
  if not found or (e.posted_by is distinct from v_uid and not v_as_editor) then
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
          jsonb_build_object('title', d ->> 'title', 'as_editor', v_as_editor), 'event', p_event_id, d ->> 'title');
  return p_event_id;
end $$;

revoke all on function public.member_update_event(uuid, jsonb) from public, anon;
grant execute on function public.member_update_event(uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';

commit;
