-- Shared event posting, session 54: members request a role on an existing
-- event; the poster or a granted editor approves or declines.
--
-- 1. event_credit_requests holds private self-requests, one pending per
--    (event, role, listing). The requester asks for a listing they represent
--    (owner or manager); there are no name-only self-requests. RLS is on and
--    clients reach it only through the SECURITY DEFINER functions below.
-- 2. Approving puts the credit on the public lineup through session 53's
--    event_credit_put; the credit grants no edit access. Two approvals, or an
--    approval racing a poster's invitation, leave one credit.
-- 3. A fresh self-request after removal records the participant's consent.
--    Approval restores that credit; a request predating removal cannot.
-- 4. Crossed invitations and requests settle matching pending requests.
--
-- Unchanged: the public lineup read, removal enforcement, edit grants.

begin;

-- ── 1. Requests ──────────────────────────────────────────────────────────────
-- Distinct members can share a display name. Never merge their personal
-- requests with each other or with a name-only invitation by name.
alter table public.event_credits
  add column personal_requester_id uuid references public.profiles(id) on delete cascade;
drop index public.event_credits_name_key;
create unique index event_credits_name_key
  on public.event_credits (event_id, role, lower(btrim(display_name)))
  where listing_id is null and personal_requester_id is null;
create unique index event_credits_personal_requester_key
  on public.event_credits (event_id, role, personal_requester_id)
  where personal_requester_id is not null;


create table if not exists public.event_credit_requests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  role text not null check (role in ('organizer', 'dj', 'instructor', 'musician', 'dance_performer')),
  listing_kind text check (listing_kind in ('dj', 'instructor', 'artist', 'organizer')),
  listing_id uuid,
  personal_name text,
  check ((listing_kind is not null and listing_id is not null and personal_name is null)
      or (listing_kind is null and listing_id is null and personal_name is not null and length(btrim(personal_name)) between 2 and 120)),
  requested_by uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'withdrawn')),
  note text check (note is null or char_length(note) <= 500),
  decided_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create unique index if not exists event_credit_requests_pending_key
  on public.event_credit_requests (event_id, role, listing_kind, listing_id) where status = 'pending';
create unique index if not exists event_credit_requests_personal_pending_key
  on public.event_credit_requests (event_id, role, requested_by) where status = 'pending' and listing_id is null;
create index if not exists event_credit_requests_requester_idx on public.event_credit_requests (requested_by, created_at desc);

comment on table public.event_credit_requests is
  'Private self-requests for a lineup role. Approval adds the credit; nothing here is public.';

alter table public.event_credit_requests enable row level security;
revoke all on table public.event_credit_requests from public, anon, authenticated;

-- Already on the lineup in this role (through the identity's linked listings)?
create or replace function public.event_credit_is_listed(p_event_id uuid, p_role text, p_kind text, p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (p_role = 'dj' and exists (
            select 1 from public.event_djs d cross join lateral public.event_credit_identities(p_kind, p_id) i
             where d.event_id = p_event_id and i.listing_kind = 'dj' and d.dj_id = i.listing_id))
      or exists (
            select 1 from public.event_credits c cross join lateral public.event_credit_identities(p_kind, p_id) i
             where c.event_id = p_event_id and c.role = p_role
               and c.listing_kind = i.listing_kind and c.listing_id = i.listing_id);
$$;

revoke all on function public.event_credit_is_listed(uuid, text, text, uuid) from public, anon, authenticated;

-- ── 2. Self-requests ─────────────────────────────────────────────────────────

-- Returns 'requested', 'invited', or 'already_listed'.
create or replace function public.event_credit_request(
  p_event_id uuid, p_role text, p_listing_kind text, p_listing_id uuid, p_note text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.member_event_require_poster();
  v_name text;
begin
  if p_role is null or p_role not in ('organizer', 'dj', 'instructor', 'musician', 'dance_performer') then
    raise exception 'Choose a lineup role' using errcode = '22023';
  end if;
  if p_note is not null and char_length(p_note) > 500 then
    raise exception 'Keep the note under 500 characters' using errcode = '22023';
  end if;
  if p_listing_kind is null and p_listing_id is null then
    select nullif(btrim(display_name), '') into v_name from public.profiles where id = v_uid;
    if v_name is null or char_length(v_name) not between 2 and 120 then
      raise exception 'Add a display name to your profile first' using errcode = '22023';
    end if;
  elsif p_listing_kind is null or p_listing_id is null
     or not public.event_credit_listing_exists(p_listing_kind, p_listing_id) then
    raise exception 'Listing not found' using errcode = 'P0002';
  elsif not public.event_credit_is_representative(p_listing_kind, p_listing_id) then
    raise exception 'Only a representative of this listing can request a role' using errcode = '42501';
  end if;
  if not exists (select 1 from public.events where id = p_event_id and status = 'approved') then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('event_credit:' || p_event_id::text, 0));
  if p_listing_id is null then
    insert into public.event_credit_requests(event_id, role, requested_by, personal_name, note)
    values (p_event_id, p_role, v_uid, v_name, nullif(btrim(p_note), ''))
    on conflict (event_id, role, requested_by) where status = 'pending' and listing_id is null do nothing;
    return 'requested';
  end if;
  if public.event_credit_is_listed(p_event_id, p_role, p_listing_kind, p_listing_id) then
    return 'already_listed';
  end if;
  -- Crossed actions: the poster already invited this role; asking is consent.
  if not public.event_credit_is_removed(p_event_id, p_listing_kind, p_listing_id)
     and exists (select 1 from public.event_credit_invites
              where event_id = p_event_id and role = p_role and listing_kind = p_listing_kind and listing_id = p_listing_id) then
    delete from public.event_credit_invites
     where event_id = p_event_id and role = p_role and listing_kind = p_listing_kind and listing_id = p_listing_id;
    perform public.event_credit_put(p_event_id, p_role, p_listing_kind, p_listing_id, v_uid, true);
    insert into public.event_credit_requests (event_id, role, listing_kind, listing_id, requested_by, note, status, decided_by, decided_at)
    values (p_event_id, p_role, p_listing_kind, p_listing_id, v_uid, nullif(btrim(p_note), ''), 'approved', v_uid, now())
    on conflict (event_id, role, listing_kind, listing_id) where status = 'pending'
      do update set status = 'approved', decided_by = v_uid, decided_at = now();
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
    values (v_uid, 'event.credit_request_crossed', 'event', p_event_id,
            jsonb_build_object('role', p_role, 'listing_kind', p_listing_kind, 'listing_id', p_listing_id), 'event', p_event_id);
    return 'invited';
  end if;
  insert into public.event_credit_requests (event_id, role, listing_kind, listing_id, requested_by, note)
  values (p_event_id, p_role, p_listing_kind, p_listing_id, v_uid, nullif(btrim(p_note), ''))
  on conflict (event_id, role, listing_kind, listing_id) where status = 'pending' do nothing;
  return 'requested';
end $$;

revoke all on function public.event_credit_request(uuid, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.event_credit_request(uuid, text, text, uuid, text) to authenticated;

create or replace function public.event_credit_request_withdraw(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.event_credit_requests set status = 'withdrawn', decided_at = now()
   where id = p_request_id and requested_by = auth.uid() and status = 'pending';
end $$;

revoke all on function public.event_credit_request_withdraw(uuid) from public, anon, authenticated;
grant execute on function public.event_credit_request_withdraw(uuid) to authenticated;

-- The caller's own requests with their status; never anyone else's.
create or replace function public.my_event_credit_requests()
returns table (id uuid, event_id uuid, event_title text, event_date timestamptz, role text,
               listing_kind text, listing_id uuid, status text, created_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select r.id, r.event_id, e.title, e.event_date, r.role, r.listing_kind, r.listing_id, r.status, r.created_at
    from public.event_credit_requests r
    join public.events e on e.id = r.event_id
   where r.requested_by = auth.uid()
   order by r.created_at desc
   limit 200;
$$;

revoke all on function public.my_event_credit_requests() from public, anon, authenticated;
grant execute on function public.my_event_credit_requests() to authenticated;

-- ── 3. Poster and editor decisions ───────────────────────────────────────────

-- Pending requests on one event the caller may manage; includes the note the
-- requester wrote for the poster, never their contact details.
create or replace function public.event_credit_requests_for_event(p_event_id uuid)
returns table (id uuid, role text, listing_kind text, listing_id uuid, listing_name text, listing_slug text,
               requested_by uuid, requester_name text, note text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.event_credit_require_manager(p_event_id);
  return query
    select r.id, r.role, r.listing_kind, r.listing_id,
           coalesce(
             case r.listing_kind
               when 'dj' then (select x.name from public.djs x where x.id = r.listing_id)
               when 'instructor' then (select x.name from public.instructors x where x.id = r.listing_id)
               when 'artist' then (select x.name from public.artists x where x.id = r.listing_id)
               when 'organizer' then (select x.name from public.organizers x where x.id = r.listing_id)
             end, r.personal_name, ''),
           case r.listing_kind
             when 'dj' then (select x.slug from public.djs x where x.id = r.listing_id)
             when 'instructor' then (select x.slug from public.instructors x where x.id = r.listing_id)
             when 'artist' then (select x.slug from public.artists x where x.id = r.listing_id)
             when 'organizer' then (select x.slug from public.organizers x where x.id = r.listing_id)
           end,
           r.requested_by, nullif(btrim(p.display_name), ''), r.note, r.created_at
      from public.event_credit_requests r
      left join public.profiles p on p.id = r.requested_by
     where r.event_id = p_event_id and r.status = 'pending'
     order by r.created_at, r.id;
end $$;

revoke all on function public.event_credit_requests_for_event(uuid) from public, anon, authenticated;
grant execute on function public.event_credit_requests_for_event(uuid) to authenticated;

-- 'approved', 'blocked' (the listing removed itself; only its own consent
-- restores it), or 'already_decided'. Repeated approvals leave one credit.
create or replace function public.event_credit_request_decide(p_request_id uuid, p_approve boolean)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  r public.event_credit_requests%rowtype;
begin
  if v_uid is null then
    raise exception 'An active account is required' using errcode = '42501';
  end if;
  if p_approve is null then
    raise exception 'Choose approve or decline' using errcode = '22023';
  end if;
  select * into r from public.event_credit_requests where id = p_request_id;
  if not found then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;
  perform public.event_credit_require_manager(r.event_id);
  perform pg_advisory_xact_lock(hashtextextended('event_credit:' || r.event_id::text, 0));
  select * into r from public.event_credit_requests where id = p_request_id for update;
  -- Access may have been revoked while this transaction waited for the lock.
  perform public.event_credit_require_manager(r.event_id);
  if r.status <> 'pending' then
    return 'already_decided';
  end if;
  update public.event_credit_requests
     set status = case when p_approve then 'approved' else 'declined' end, decided_by = v_uid, decided_at = now()
   where id = r.id;
  if p_approve then
    if r.listing_id is null then
      insert into public.event_credits(event_id, role, display_name, invited_by, personal_requester_id)
      values (r.event_id, r.role, r.personal_name, r.requested_by, r.requested_by)
      on conflict (event_id, role, personal_requester_id) where personal_requester_id is not null do nothing;
    else
    -- A fresh self-request is the representative's consent, but an older
    -- request cannot undo a later removal.
    if exists (
      select 1 from public.event_credit_removals removal
      join public.event_credit_identities(r.listing_kind, r.listing_id) identity
        on identity.listing_kind = removal.listing_kind and identity.listing_id = removal.listing_id
      where removal.event_id = r.event_id and removal.removed_at >= r.created_at
    ) then
      update public.event_credit_requests set status = 'declined' where id = r.id;
      return 'blocked';
    end if;
    delete from public.event_credit_removals removal
    using public.event_credit_identities(r.listing_kind, r.listing_id) identity
    where removal.event_id = r.event_id and removal.listing_kind = identity.listing_kind
      and removal.listing_id = identity.listing_id;
    perform public.event_credit_put(r.event_id, r.role, r.listing_kind, r.listing_id, r.requested_by, true);
    -- One credit per (event, role, identity): a crossed invitation is settled.
    delete from public.event_credit_invites i using public.event_credit_identities(r.listing_kind, r.listing_id) k
     where i.event_id = r.event_id and i.role = r.role and i.listing_kind = k.listing_kind and i.listing_id = k.listing_id;
    end if;
  end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (v_uid, case when p_approve then 'event.credit_request_approved' else 'event.credit_request_declined' end,
          'event', r.event_id,
          jsonb_build_object('request_id', r.id, 'role', r.role, 'listing_kind', r.listing_kind, 'listing_id', r.listing_id),
          'event', r.event_id);
  return case when p_approve then 'approved' else 'declined' end;
end $$;

revoke all on function public.event_credit_request_decide(uuid, boolean) from public, anon, authenticated;
grant execute on function public.event_credit_request_decide(uuid, boolean) to authenticated;

-- ── 4. Crossed invitations (session 53 refined) ──────────────────────────────

create or replace function public.event_credit_add(
  p_event_id uuid, p_role text, p_listing_kind text, p_listing_id uuid, p_display_name text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.event_credit_require_manager(p_event_id);
  v_name text := nullif(btrim(p_display_name), '');
  v_requester uuid;
begin
  if p_role is null or p_role not in ('organizer', 'dj', 'instructor', 'musician', 'dance_performer') then
    raise exception 'Choose a lineup role' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('event_credit:' || p_event_id::text, 0));

  if p_listing_id is null then
    if v_name is null or char_length(v_name) not between 2 and 120 then
      raise exception 'Enter a name between 2 and 120 characters' using errcode = '22023';
    end if;
    if (select count(*) from public.event_credits where event_id = p_event_id) >= 50 then
      raise exception 'A lineup can have at most 50 credits' using errcode = '22023';
    end if;
    insert into public.event_credits (event_id, role, display_name, position, invited_by)
    values (p_event_id, p_role, v_name,
            (select coalesce(max(position) + 1, 0) from public.event_credits where event_id = p_event_id), v_uid)
    on conflict (event_id, role, lower(btrim(display_name))) where listing_id is null and personal_requester_id is null do nothing;
    return 'listed';
  end if;

  if not public.event_credit_listing_exists(p_listing_kind, p_listing_id) then
    raise exception 'Listing not found' using errcode = 'P0002';
  end if;
  -- A poster invitation also approves a matching self-request. Reuse the
  -- decision path so an older request cannot override a later removal.
  select id into v_requester from public.event_credit_requests
   where event_id = p_event_id and role = p_role and listing_kind = p_listing_kind and listing_id = p_listing_id
     and status = 'pending' for update;
  if found and public.event_credit_request_decide(v_requester, true) = 'approved' then
    return 'listed';
  end if;
  if public.event_credit_is_removed(p_event_id, p_listing_kind, p_listing_id) then
    insert into public.event_credit_invites (event_id, role, listing_kind, listing_id, invited_by)
    values (p_event_id, p_role, p_listing_kind, p_listing_id, v_uid)
    on conflict (event_id, role, listing_kind, listing_id) do nothing;
    return 'invited';
  end if;
  perform public.event_credit_put(p_event_id, p_role, p_listing_kind, p_listing_id, v_uid, false);
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (v_uid, 'event.credit_added', 'event', p_event_id,
          jsonb_build_object('role', p_role, 'listing_kind', p_listing_kind, 'listing_id', p_listing_id),
          'event', p_event_id);
  return 'listed';
end $$;

revoke all on function public.event_credit_add(uuid, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.event_credit_add(uuid, text, text, uuid, text) to authenticated;

create or replace function public.event_credit_accept_invite(p_event_id uuid, p_listing_kind text, p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_invite record;
begin
  if not public.event_credit_is_representative(p_listing_kind, p_listing_id) then
    raise exception 'Only a representative of this listing can accept' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('event_credit:' || p_event_id::text, 0));
  if not exists (select 1 from public.event_credit_invites c
                   join public.event_credit_identities(p_listing_kind, p_listing_id) i
                     on c.listing_kind = i.listing_kind and c.listing_id = i.listing_id
                  where c.event_id = p_event_id) then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  delete from public.event_credit_removals r using public.event_credit_identities(p_listing_kind, p_listing_id) i
   where r.event_id = p_event_id and r.listing_kind = i.listing_kind and r.listing_id = i.listing_id;
  -- Consent covers the person on this event, under each linked listing.
  for v_invite in
    delete from public.event_credit_invites c using public.event_credit_identities(p_listing_kind, p_listing_id) i
     where c.event_id = p_event_id and c.listing_kind = i.listing_kind and c.listing_id = i.listing_id
    returning c.role, c.listing_kind, c.listing_id, c.invited_by
  loop
    perform public.event_credit_put(p_event_id, v_invite.role, v_invite.listing_kind, v_invite.listing_id,
                                    v_invite.invited_by, true);
    update public.event_credit_requests r set status = 'approved', decided_by = v_uid, decided_at = now()
      from public.event_credit_identities(p_listing_kind, p_listing_id) i
     where r.event_id = p_event_id and r.status = 'pending' and r.role = v_invite.role
       and r.listing_kind = i.listing_kind and r.listing_id = i.listing_id;
  end loop;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (v_uid, 'event.credit_invite_accepted', 'event', p_event_id,
          jsonb_build_object('listing_kind', p_listing_kind, 'listing_id', p_listing_id), 'event', p_event_id);
end $$;

revoke all on function public.event_credit_accept_invite(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.event_credit_accept_invite(uuid, text, uuid) to authenticated;

create or replace function public.event_credit_decline_invite(p_event_id uuid, p_listing_kind text, p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.event_credit_is_representative(p_listing_kind, p_listing_id) then
    raise exception 'Only a representative of this listing can decline' using errcode = '42501';
  end if;
  delete from public.event_credit_invites
   where event_id = p_event_id and listing_kind = p_listing_kind and listing_id = p_listing_id;
  update public.event_credit_requests r set status = 'withdrawn', decided_at = now()
    from public.event_credit_identities(p_listing_kind, p_listing_id) i
   where r.event_id = p_event_id and r.status = 'pending'
     and r.listing_kind = i.listing_kind and r.listing_id = i.listing_id;
end $$;

revoke all on function public.event_credit_decline_invite(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.event_credit_decline_invite(uuid, text, uuid) to authenticated;

create or replace function public.event_credit_withdraw(
  p_event_id uuid, p_role text, p_listing_kind text, p_listing_id uuid, p_display_name text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public.event_credit_require_manager(p_event_id);
begin
  if p_listing_id is null then
    delete from public.event_credits
     where event_id = p_event_id and role = p_role and listing_id is null
       and personal_requester_id is null
       and lower(btrim(display_name)) = lower(btrim(p_display_name));
  elsif p_role = 'dj' and p_listing_kind = 'dj' then
    delete from public.event_djs where event_id = p_event_id and dj_id = p_listing_id;
  else
    delete from public.event_credits
     where event_id = p_event_id and role = p_role and listing_kind = p_listing_kind and listing_id = p_listing_id;
  end if;
  delete from public.event_credit_invites
   where event_id = p_event_id and role = p_role and listing_kind = p_listing_kind and listing_id = p_listing_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (v_uid, 'event.credit_withdrawn', 'event', p_event_id,
          jsonb_build_object('role', p_role, 'listing_kind', p_listing_kind, 'listing_id', p_listing_id,
                             'display_name', p_display_name), 'event', p_event_id);
end $$;

notify pgrst, 'reload schema';

commit;
