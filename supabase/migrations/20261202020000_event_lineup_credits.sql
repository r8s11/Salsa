-- Shared event posting, session 53: public lineup credits and removal consent.
--
-- 1. A credit names one participant in one role on one event. The participant
--    is a listing (dj, instructor, artist or organizer) or, without any claim,
--    a plain name. Roles: organizer, dj, instructor, musician, dance_performer.
--    A DJ listing credited as DJ is the existing event_djs performance link,
--    so DJ pages, followed nights and public_event_entities keep reading one
--    row. Every other credit is an event_credits row.
-- 2. The poster or a granted editor adds credits. A listed credit is public
--    at once and carries no acceptance (accepted_at stays null).
-- 3. Only an authorized representative of the claimed listing removes it:
--    owner or manager of the DJ, instructor or organizer listing; for an
--    artist listing, of its linked DJ or instructor listing. Removal drops
--    every credit of that identity on that event, whatever the role, and
--    records an event_credit_removals row. Never by display-name match.
-- 4. While that row exists, BEFORE INSERT triggers on event_djs,
--    event_instructors, event_artists and event_credits skip the identity on
--    that event for every writer: editors, role changes, admin linking,
--    listing requests, flyer imports and retries. A new invitation from the
--    poster or an editor becomes a private event_credit_invites row; only the
--    representative accepting it clears the removal and restores the credit.
-- 5. A name-only credit is attached to a listing only by a moderator through
--    event_credit_reconcile, which writes an audit record. Never automatic.
--
-- Unchanged: event_djs, event_instructors and event_artists contracts and
-- their public readers; join requests come in a later session.

begin;

-- ── 1. Tables ────────────────────────────────────────────────────────────────

alter table public.event_djs
  add column if not exists invited_by uuid references public.profiles (id) on delete set null,
  add column if not exists accepted_at timestamptz;

create table if not exists public.event_credits (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  role text not null check (role in ('organizer', 'dj', 'instructor', 'musician', 'dance_performer')),
  listing_kind text check (listing_kind in ('dj', 'instructor', 'artist', 'organizer')),
  listing_id uuid,
  display_name text check (display_name is null or char_length(btrim(display_name)) between 2 and 120),
  position integer not null default 0,
  invited_by uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint event_credits_participant check (
    (listing_kind is not null and listing_id is not null and display_name is null)
    or (listing_kind is null and listing_id is null and display_name is not null)),
  -- DJ performances live in event_djs.
  constraint event_credits_not_dj_performance check (not (role = 'dj' and listing_kind = 'dj'))
);

create unique index if not exists event_credits_listing_key
  on public.event_credits (event_id, role, listing_kind, listing_id) where listing_id is not null;
create unique index if not exists event_credits_name_key
  on public.event_credits (event_id, role, lower(btrim(display_name))) where listing_id is null;
create index if not exists event_credits_listing_idx on public.event_credits (listing_kind, listing_id);

create table if not exists public.event_credit_removals (
  event_id uuid not null references public.events (id) on delete cascade,
  listing_kind text not null check (listing_kind in ('dj', 'instructor', 'artist', 'organizer')),
  listing_id uuid not null,
  removed_by uuid references public.profiles (id) on delete set null,
  removed_at timestamptz not null default now(),
  primary key (event_id, listing_kind, listing_id)
);

create table if not exists public.event_credit_invites (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  role text not null check (role in ('organizer', 'dj', 'instructor', 'musician', 'dance_performer')),
  listing_kind text not null check (listing_kind in ('dj', 'instructor', 'artist', 'organizer')),
  listing_id uuid not null,
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (event_id, role, listing_kind, listing_id)
);

alter table public.event_credits enable row level security;
alter table public.event_credit_removals enable row level security;
alter table public.event_credit_invites enable row level security;
revoke all on table public.event_credits, public.event_credit_removals, public.event_credit_invites
  from public, anon, authenticated;

-- ── 2. Removal enforcement on every writer ───────────────────────────────────

-- Listing identities a link row touches: its own, plus the artist record that
-- wraps a DJ or instructor listing (and the reverse), so a removal holds when
-- the same person is re-added through another profile kind.
create or replace function public.event_credit_identities(p_kind text, p_id uuid)
returns table (listing_kind text, listing_id uuid)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_kind, p_id
  union select 'artist', a.id from public.artists a
   where (p_kind = 'dj' and a.dj_id = p_id) or (p_kind = 'instructor' and a.instructor_id = p_id)
  union select 'dj', a.dj_id from public.artists a where p_kind = 'artist' and a.id = p_id and a.dj_id is not null
  union select 'instructor', a.instructor_id from public.artists a
   where p_kind = 'artist' and a.id = p_id and a.instructor_id is not null;
$$;

revoke all on function public.event_credit_identities(text, uuid) from public, anon, authenticated;

create or replace function public.event_credit_is_removed(p_event_id uuid, p_kind text, p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.event_credit_identities(p_kind, p_id) i
      join public.event_credit_removals r
        on r.event_id = p_event_id and r.listing_kind = i.listing_kind and r.listing_id = i.listing_id);
$$;

revoke all on function public.event_credit_is_removed(uuid, text, uuid) from public, anon, authenticated;

-- Skips (never errors) so bulk imports and retries carry on without the row.
create or replace function public.event_credit_skip_removed()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_kind text := tg_argv[0];
  v_id uuid;
begin
  -- to_jsonb: each table names its listing column differently.
  v_id := (to_jsonb(new) ->> case v_kind
    when 'dj' then 'dj_id'
    when 'instructor' then 'instructor_id'
    when 'artist' then 'artist_id'
    else 'listing_id' end)::uuid;
  if v_kind = 'credit' then
    v_kind := new.listing_kind;
  end if;
  if v_id is not null and public.event_credit_is_removed(new.event_id, v_kind, v_id) then
    return null;
  end if;
  return new;
end $$;

revoke all on function public.event_credit_skip_removed() from public, anon, authenticated;

drop trigger if exists event_djs_skip_removed on public.event_djs;
create trigger event_djs_skip_removed before insert on public.event_djs
  for each row execute function public.event_credit_skip_removed('dj');
drop trigger if exists event_instructors_skip_removed on public.event_instructors;
create trigger event_instructors_skip_removed before insert on public.event_instructors
  for each row execute function public.event_credit_skip_removed('instructor');
drop trigger if exists event_artists_skip_removed on public.event_artists;
create trigger event_artists_skip_removed before insert on public.event_artists
  for each row execute function public.event_credit_skip_removed('artist');
drop trigger if exists event_credits_skip_removed on public.event_credits;
create trigger event_credits_skip_removed before insert on public.event_credits
  for each row execute function public.event_credit_skip_removed('credit');

-- ── 3. Authority helpers ─────────────────────────────────────────────────────

-- Poster or current editor of a member-posted event; returns the caller.
create or replace function public.event_credit_require_manager(p_event_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.member_event_require_poster();
begin
  if not exists (
    select 1 from public.events e
     where e.id = p_event_id and e.status = 'approved'
       and (e.posted_by = v_uid
            or exists (select 1 from public.event_editors ee where ee.event_id = e.id and ee.user_id = v_uid))) then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;
  return v_uid;
end $$;

revoke all on function public.event_credit_require_manager(uuid) from public, anon, authenticated;

-- Owner or manager of the claimed listing, by membership only.
create or replace function public.event_credit_is_representative(p_kind text, p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and public.account_is_active(auth.uid()) and (
    exists (
      select 1 from public.event_credit_identities(p_kind, p_id) i
        join public.entity_members m
          on m.entity_kind = i.listing_kind and m.entity_id = i.listing_id
       where m.user_id = auth.uid() and m.status = 'active' and m.member_role in ('owner', 'manager'))
    or (p_kind = 'organizer' and exists (
      select 1 from public.organizer_members m
       where m.organizer_id = p_id and m.user_id = auth.uid() and m.status = 'active'
         and m.member_role in ('owner', 'manager'))));
$$;

revoke all on function public.event_credit_is_representative(text, uuid) from public, anon, authenticated;

create or replace function public.event_credit_listing_exists(p_kind text, p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case p_kind
    when 'dj' then exists (select 1 from public.djs where id = p_id and status <> 'archived')
    when 'instructor' then exists (select 1 from public.instructors where id = p_id and status <> 'archived')
    when 'artist' then exists (select 1 from public.artists where id = p_id and status = 'active')
    when 'organizer' then exists (select 1 from public.organizers where id = p_id and status = 'active')
    else false end;
$$;

revoke all on function public.event_credit_listing_exists(text, uuid) from public, anon, authenticated;

-- Writes one public credit for a listing; the triggers still apply.
create or replace function public.event_credit_put(
  p_event_id uuid, p_role text, p_kind text, p_id uuid, p_by uuid, p_accepted boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_role = 'dj' and p_kind = 'dj' then
    insert into public.event_djs (event_id, dj_id, position, invited_by, accepted_at)
    values (p_event_id, p_id,
            (select coalesce(max(position) + 1, 0) from public.event_djs where event_id = p_event_id),
            p_by, case when p_accepted then now() end)
    on conflict (event_id, dj_id) do update
      set accepted_at = coalesce(public.event_djs.accepted_at, excluded.accepted_at);
  else
    insert into public.event_credits (event_id, role, listing_kind, listing_id, position, invited_by, accepted_at)
    values (p_event_id, p_role, p_kind, p_id,
            (select coalesce(max(position) + 1, 0) from public.event_credits where event_id = p_event_id),
            p_by, case when p_accepted then now() end)
    on conflict (event_id, role, listing_kind, listing_id) where listing_id is not null do update
      set accepted_at = coalesce(public.event_credits.accepted_at, excluded.accepted_at);
  end if;
end $$;

revoke all on function public.event_credit_put(uuid, text, text, uuid, uuid, boolean) from public, anon, authenticated;

-- ── 4. Poster and editor actions ─────────────────────────────────────────────

-- Returns 'listed' (public now) or 'invited' (private: the listing removed
-- itself from this event and must accept before it shows again).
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
    on conflict (event_id, role, lower(btrim(display_name))) where listing_id is null do nothing;
    return 'listed';
  end if;

  if not public.event_credit_listing_exists(p_listing_kind, p_listing_id) then
    raise exception 'Listing not found' using errcode = 'P0002';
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

-- Takes one credit off the lineup without blocking it from coming back.
create or replace function public.event_credit_withdraw(
  p_event_id uuid, p_role text, p_listing_kind text, p_listing_id uuid, p_display_name text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := public.event_credit_require_manager(p_event_id);
begin
  if p_listing_id is null then
    delete from public.event_credits
     where event_id = p_event_id and role = p_role and listing_id is null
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
                             'display_name', p_display_name),
          'event', p_event_id);
end $$;

revoke all on function public.event_credit_withdraw(uuid, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.event_credit_withdraw(uuid, text, text, uuid, text) to authenticated;

-- ── 5. Representative actions ────────────────────────────────────────────────

create or replace function public.event_credit_remove_self(p_event_id uuid, p_listing_kind text, p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not public.event_credit_is_representative(p_listing_kind, p_listing_id) then
    raise exception 'Only a representative of this listing can remove it' using errcode = '42501';
  end if;
  if not exists (select 1 from public.events where id = p_event_id) then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('event_credit:' || p_event_id::text, 0));
  -- Record the removal first: from here on every writer skips this identity.
  insert into public.event_credit_removals (event_id, listing_kind, listing_id, removed_by)
  values (p_event_id, p_listing_kind, p_listing_id, v_uid)
  on conflict (event_id, listing_kind, listing_id) do nothing;
  delete from public.event_djs d using public.event_credit_identities(p_listing_kind, p_listing_id) i
   where d.event_id = p_event_id and i.listing_kind = 'dj' and d.dj_id = i.listing_id;
  delete from public.event_instructors x using public.event_credit_identities(p_listing_kind, p_listing_id) i
   where x.event_id = p_event_id and i.listing_kind = 'instructor' and x.instructor_id = i.listing_id;
  delete from public.event_artists x using public.event_credit_identities(p_listing_kind, p_listing_id) i
   where x.event_id = p_event_id and i.listing_kind = 'artist' and x.artist_id = i.listing_id;
  delete from public.event_credits c using public.event_credit_identities(p_listing_kind, p_listing_id) i
   where c.event_id = p_event_id and c.listing_kind = i.listing_kind and c.listing_id = i.listing_id;
  delete from public.event_credit_invites c using public.event_credit_identities(p_listing_kind, p_listing_id) i
   where c.event_id = p_event_id and c.listing_kind = i.listing_kind and c.listing_id = i.listing_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (v_uid, 'event.credit_removed_by_participant', 'event', p_event_id,
          jsonb_build_object('listing_kind', p_listing_kind, 'listing_id', p_listing_id), 'event', p_event_id);
end $$;

revoke all on function public.event_credit_remove_self(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.event_credit_remove_self(uuid, text, uuid) to authenticated;

-- Private invitations waiting on listings the caller represents.
create or replace function public.my_event_credit_invites()
returns table (event_id uuid, event_title text, event_date timestamptz, role text,
               listing_kind text, listing_id uuid, invited_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select i.event_id, e.title, e.event_date, i.role, i.listing_kind, i.listing_id, i.created_at
    from public.event_credit_invites i
    join public.events e on e.id = i.event_id and e.status = 'approved'
   where public.event_credit_is_representative(i.listing_kind, i.listing_id)
   order by e.event_date, i.created_at;
$$;

revoke all on function public.my_event_credit_invites() from public, anon, authenticated;
grant execute on function public.my_event_credit_invites() to authenticated;

-- The representative's explicit consent: clears the removal and publishes
-- every pending invitation for that identity on the event.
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
end $$;

revoke all on function public.event_credit_decline_invite(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.event_credit_decline_invite(uuid, text, uuid) to authenticated;

-- ── 6. Moderator reconciliation of a name-only credit ────────────────────────

create or replace function public.event_credit_reconcile(p_credit_id uuid, p_listing_kind text, p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  c public.event_credits%rowtype;
begin
  if not public.is_moderator() or not public.account_is_active(v_uid) then
    raise exception 'Moderator role required' using errcode = '42501';
  end if;
  select * into c from public.event_credits where id = p_credit_id and listing_id is null for update;
  if not found then
    raise exception 'Name-only credit not found' using errcode = 'P0002';
  end if;
  if not public.event_credit_listing_exists(p_listing_kind, p_listing_id) then
    raise exception 'Listing not found' using errcode = 'P0002';
  end if;
  if public.event_credit_is_removed(c.event_id, p_listing_kind, p_listing_id) then
    raise exception 'That listing removed itself from this event' using errcode = '42501';
  end if;
  delete from public.event_credits where id = c.id;
  perform public.event_credit_put(c.event_id, c.role, p_listing_kind, p_listing_id, c.invited_by, false);
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (v_uid, 'event.credit_reconciled', 'event', c.event_id,
          jsonb_build_object('credit_id', c.id, 'display_name', c.display_name, 'role', c.role,
                             'listing_kind', p_listing_kind, 'listing_id', p_listing_id),
          'event', c.event_id);
end $$;

revoke all on function public.event_credit_reconcile(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.event_credit_reconcile(uuid, text, uuid) to authenticated;

-- ── 7. Public lineup ─────────────────────────────────────────────────────────

-- Public credits of an approved event: role, name and, for an active
-- listing, its kind and slug. No inviter, member or pending invitation.
-- "accepted" is true only after the participant's representative accepted.
create or replace function public.public_event_lineup(p_event_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with credits as (
    select 0 as grp, d.position, 'dj'::text as role, 'dj'::text as listing_kind, d.dj_id as listing_id,
           null::text as display_name, d.accepted_at is not null as accepted
      from public.event_djs d where d.event_id = p_event_id
    union all
    select 1, c.position, c.role, c.listing_kind, c.listing_id, c.display_name, c.accepted_at is not null
      from public.event_credits c where c.event_id = p_event_id
  ), named as (
    select cr.*, coalesce(
             case cr.listing_kind
               when 'dj' then (select jsonb_build_object('name', x.name, 'slug', x.slug) from public.djs x where x.id = cr.listing_id and x.status = 'active')
               when 'instructor' then (select jsonb_build_object('name', x.name, 'slug', x.slug) from public.instructors x where x.id = cr.listing_id and x.status = 'active')
               when 'artist' then (select jsonb_build_object('name', x.name, 'slug', x.slug) from public.artists x where x.id = cr.listing_id and x.status = 'active')
               when 'organizer' then (select jsonb_build_object('name', x.name, 'slug', x.slug) from public.organizers x where x.id = cr.listing_id and x.status = 'active')
             end,
             case when cr.listing_id is null then jsonb_build_object('name', cr.display_name, 'slug', null) end) as who
      from credits cr
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'role', n.role,
           'name', n.who ->> 'name',
           'kind', case when n.listing_id is null then null else n.listing_kind end,
           'slug', n.who ->> 'slug',
           'accepted', n.accepted)
         order by n.grp, n.position, n.who ->> 'name'), '[]'::jsonb)
    from named n
   where n.who is not null
     and exists (select 1 from public.events e where e.id = p_event_id and e.status = 'approved');
$$;

revoke all on function public.public_event_lineup(uuid) from public, anon, authenticated;
grant execute on function public.public_event_lineup(uuid) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
