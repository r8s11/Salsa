-- Session 129: workshop and affiliation notices.
--
-- Two optional member-email kinds, both queued in session 122's engagement
-- outbox and rendered by the existing sender:
--
--   instructor_workshops    a published or materially rescheduled approved
--                           event that carries a consented, non-withdrawn
--                           instructor credit, sent once to each eligible
--                           saved follower of that instructor; a cancellation
--                           reaches only accounts already notified.
--   instructor_affiliation  one notice to the authorized counterpart of an
--                           affiliation request/invitation, and one to the
--                           authorized proposer on approve/decline/end;
--                           a withdrawal sends nothing.
--
-- Hooks are triggers, not rewritten RPCs, so every writer is covered:
--   events                                   (INSERT/UPDATE)
--   event_credits                            (INSERT, accepted_at)
--   school_instructor_relationship_history   (INSERT)
--
-- The credit trigger matters because the approval path inserts the event
-- before it applies the instructor review that creates the credit.
--
-- Claim-time suppression (the last check before a provider call) verifies the
-- current state again: a removed credit, an unapproved event or a moved date
-- drops a workshop notice; a revoked manager, an archived listing or a
-- superseded proposal drops an affiliation notice.
--
-- Facts carry public names, a public link and an optional price state only.
-- No private inquiry text, no counterpart address, no reply-to. Unknown price
-- is `unknown`, never `free`. No new sender and no live mail in this session.

begin;

-- ------------------------------------------------------------
-- 1. Claim-time state checks
-- ------------------------------------------------------------

-- Is this user still an active owner/manager of the listing? Mirrors the
-- authority the affiliation mutator requires, but takes an explicit user so
-- the service-role worker can ask it. Admins and unrelated members do not
-- qualify, and an archived listing has no workspace.
create or replace function public.member_engagement_manages(
  p_user_id uuid, p_kind text, p_id uuid
)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.entity_members m
    where m.entity_kind = p_kind and m.entity_id = p_id
      and m.user_id = p_user_id and m.status = 'active'
      and m.member_role in ('owner', 'manager')
      and exists (
        select 1 from public.entity_workspace_ref(p_kind, p_id) r
        where r.status <> 'archived'
      )
  );
$$;

-- A workshop row is still worth sending when the event is still approved, the
-- instructor is still public, the credit is still consented and not removed,
-- and the date in the facts is still the event date. A cancellation row only
-- needs its event.
create or replace function public.member_engagement_workshop_valid(
  p_event_id uuid, p_instructor_id uuid, p_kind text, p_event_start timestamptz
)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.events e
    where e.id = p_event_id
      and case
        when p_kind = 'cancelled' then true
        else e.status = 'approved'
          and (p_event_start is null or e.event_date = p_event_start)
          and p_instructor_id is not null
          and exists (
            select 1 from public.public_instructors i where i.id = p_instructor_id
          )
          and exists (
            select 1 from public.event_credits c
            where c.event_id = e.id and c.listing_kind = 'instructor'
              and c.listing_id = p_instructor_id and c.accepted_at is not null
              and not exists (
                select 1 from public.event_credit_removals r
                where r.event_id = c.event_id
                  and r.listing_kind = c.listing_kind
                  and r.listing_id = c.listing_id
              )
          )
      end
  );
$$;

-- An affiliation row is still worth sending when the recipient still manages
-- their side and, for a proposal, that revision is still the pending one.
-- Approve, decline and end stay valid while the pair exists.
create or replace function public.member_engagement_affiliation_valid(
  p_profile_id uuid, p_side text, p_school_id uuid, p_instructor_id uuid,
  p_action text, p_revision integer
)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select
    p_side in ('school', 'instructor')
    and public.member_engagement_manages(
      p_profile_id,
      p_side,
      case p_side when 'school' then p_school_id else p_instructor_id end
    )
    and exists (select 1 from public.schools s where s.id = p_school_id)
    and exists (select 1 from public.instructors i where i.id = p_instructor_id)
    and (
      p_action not in ('request', 'invite')
      or exists (
        select 1 from public.school_instructor_relationships r
        where r.school_id = p_school_id and r.instructor_id = p_instructor_id
          and r.revision = p_revision
          and r.proposed_by_side = case p_action when 'request' then 'instructor' else 'school' end
          and r.status = case p_action
            when 'request' then 'requested_by_instructor'
            else 'invited_by_school'
          end
      )
    );
$$;

-- The last pre-send check now also re-reads the notice's own state. A row the
-- member no longer has a live claim on is suppressed by the worker, not sent.
create or replace function public.member_engagement_allowed(p_id uuid, p_token uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1
    from public.member_engagement_notifications n
    join public.profiles p on p.id = n.profile_id
    where n.id = p_id and n.lease_token = p_token and n.status = 'leased'
      and n.lease_expires_at > clock_timestamp()
      and p.status = 'active'
      and coalesce((p.notification_prefs ->> n.category)::boolean, false)
      and exists (
        select 1 from auth.users u
        where u.id = n.profile_id and u.deleted_at is null
          and (u.banned_until is null or u.banned_until <= clock_timestamp())
      )
      and (
        n.category not in ('instructor_workshops', 'instructor_affiliation')
        or (
          n.category = 'instructor_workshops'
          and public.member_engagement_workshop_valid(
            nullif(n.facts ->> 'event_id', '')::uuid,
            nullif(n.facts ->> 'instructor_id', '')::uuid,
            n.facts ->> 'kind',
            nullif(n.facts ->> 'event_start', '')::timestamptz
          )
        )
        or (
          n.category = 'instructor_affiliation'
          and public.member_engagement_affiliation_valid(
            n.profile_id,
            n.facts ->> 'recipient_side',
            nullif(n.facts ->> 'school_id', '')::uuid,
            nullif(n.facts ->> 'instructor_id', '')::uuid,
            n.facts ->> 'action',
            nullif(n.facts ->> 'revision', '')::integer
          )
        )
      )
  );
$$;

-- ------------------------------------------------------------
-- 2. Workshop notices
-- ------------------------------------------------------------

-- One notice per (event, instructor, follower) on publish, one per reschedule
-- date, and one account-level notice on cancellation. Dedupe is session 122's
-- (category, change id, profile). Both the event trigger and the credit
-- trigger call this, so the first publish is caught whichever row lands first.
create or replace function public.event_instructor_workshop_enqueue(
  p_event_id uuid, p_kind text
)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e public.events%rowtype;
  v_zone text;
  v_price_state text;
  v_credit record;
  v_profile uuid;
  v_key text;
  v_facts jsonb;
begin
  if p_kind not in ('published', 'rescheduled', 'cancelled') then return; end if;
  select * into e from public.events where id = p_event_id;
  if not found then return; end if;

  select v.timezone into v_zone from public.venues v where v.id = e.venue_id;
  v_zone := coalesce(v_zone, 'America/New_York');

  -- Unknown price is its own state; never shown as free.
  v_price_state := case
    when e.price_type = 'free' then 'free'
    when e.price_type = 'paid' and e.price_amount is not null then 'amount'
    else 'unknown'
  end;

  if p_kind = 'cancelled' then
    v_key := 'event:' || e.id::text || ':cancelled';
    v_facts := jsonb_build_object(
      'event_id', e.id,
      'event_title', e.title,
      'event_slug', coalesce(nullif(e.slug, ''), e.id::text),
      'event_start', to_jsonb(e.event_date),
      'time_zone', v_zone,
      'kind', 'cancelled',
      'price_state', v_price_state,
      'price_amount', e.price_amount
    );
    -- Only accounts a workshop notice already reached, never the whole save
    -- list: a cancellation is not a new publication.
    for v_profile in
      select distinct n.profile_id
      from public.member_engagement_notifications n
      where n.category = 'instructor_workshops'
        and n.change_id like 'event:' || e.id::text || ':instructor:%'
        and public.member_notification_eligible(n.profile_id, 'instructor_workshops')
    loop
      perform public.member_engagement_enqueue(
        v_profile, 'instructor_workshops', v_key, v_facts
      );
    end loop;
    return;
  end if;

  -- A notice belongs to one consented instructor credit, so one event with two
  -- credited instructors is two changes, each to that instructor's followers.
  for v_credit in
    select c.listing_id as instructor_id, i.name, i.slug
    from public.event_credits c
    join public.public_instructors i on i.id = c.listing_id
    where c.event_id = e.id
      and c.listing_kind = 'instructor'
      and c.accepted_at is not null
      and not exists (
        select 1 from public.event_credit_removals r
        where r.event_id = c.event_id
          and r.listing_kind = c.listing_kind
          and r.listing_id = c.listing_id
      )
  loop
    v_key := 'event:' || e.id::text || ':instructor:' || v_credit.instructor_id::text || ':'
      || case
        when p_kind = 'published' then 'published'
        else 'rescheduled:' || to_char(e.event_date at time zone 'UTC', 'YYYYMMDDHH24MISS')
      end;
    v_facts := jsonb_build_object(
      'event_id', e.id,
      'event_title', e.title,
      'event_slug', coalesce(nullif(e.slug, ''), e.id::text),
      'event_start', to_jsonb(e.event_date),
      'time_zone', v_zone,
      'kind', p_kind,
      'price_state', v_price_state,
      'price_amount', e.price_amount,
      'instructor_id', v_credit.instructor_id,
      'instructor_name', v_credit.name,
      'instructor_slug', v_credit.slug
    );
    for v_profile in
      select s.user_id
      from public.instructor_saves s
      where s.instructor_id = v_credit.instructor_id
        and public.member_notification_eligible(s.user_id, 'instructor_workshops')
    loop
      perform public.member_engagement_enqueue(
        v_profile, 'instructor_workshops', v_key, v_facts
      );
    end loop;
  end loop;
end $$;

-- Publish (INSERT or a draft flipping to approved), a material reschedule
-- (approved event whose date moved), and cancellation.
create or replace function public.events_instructor_workshop_notify()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'approved' then
      perform public.event_instructor_workshop_enqueue(new.id, 'published');
    end if;
  elsif new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    perform public.event_instructor_workshop_enqueue(new.id, 'cancelled');
  elsif new.status = 'approved'
    and (old.status is distinct from 'approved' or new.event_date is distinct from old.event_date) then
    perform public.event_instructor_workshop_enqueue(
      new.id,
      case when old.status = 'approved' then 'rescheduled' else 'published' end
    );
  end if;
  return new;
end $$;

create trigger events_instructor_workshop_notice
after insert or update on public.events
for each row execute function public.events_instructor_workshop_notify();

-- The approval path publishes the event before the moderated entity review
-- writes the credit, so a consent that arrives later still notifies once.
-- Re-accepting an already accepted credit re-runs the same change id.
create or replace function public.event_credit_instructor_workshop_notify()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.listing_kind = 'instructor' and new.accepted_at is not null then
    if tg_op = 'INSERT' or old.accepted_at is distinct from new.accepted_at then
      perform public.event_instructor_workshop_enqueue(new.event_id, 'published');
    end if;
  end if;
  return new;
end $$;

create trigger event_credit_instructor_workshop_notice
after insert or update of accepted_at on public.event_credits
for each row execute function public.event_credit_instructor_workshop_notify();

-- ------------------------------------------------------------
-- 3. Affiliation notices
-- ------------------------------------------------------------

-- Fires on the single affiliation history write, so every wrapper
-- (request/invite/approve/decline/withdraw/end) is covered. The recipient is
-- the other side on a proposal or an end, and the proposer on a decision.
-- `before_state` still holds proposed_by_side for decisions.
create or replace function public.school_instructor_affiliation_notify()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_recipient_side text;
  v_school_name text;
  v_school_slug text;
  v_instructor_name text;
  v_instructor_slug text;
  v_change_prefix text;
  v_change_id text;
  v_facts jsonb;
  v_profile uuid;
begin
  v_change_prefix := 'affiliation:' || new.school_id::text || ':' || new.instructor_id::text || ':';

  if new.action = 'withdraw' then
    -- A withdrawal is not a notice: stop anything still queued for the pair.
    update public.member_engagement_notifications
      set status = 'suppressed', completed_at = clock_timestamp(),
        lease_token = null, lease_expires_at = null, failure = 'superseded'
      where category = 'instructor_affiliation'
        and status in ('pending', 'leased')
        and change_id like v_change_prefix || '%';
    return new;
  end if;

  if new.action in ('request', 'invite') then
    v_recipient_side := case new.actor_side when 'school' then 'instructor' else 'school' end;
  elsif new.action in ('approve', 'decline') then
    v_recipient_side := new.before_state ->> 'proposed_by_side';
  elsif new.action = 'end' then
    v_recipient_side := case new.actor_side when 'school' then 'instructor' else 'school' end;
  else
    return new;
  end if;
  if v_recipient_side not in ('school', 'instructor') then return new; end if;

  select s.name, s.slug into v_school_name, v_school_slug
  from public.schools s where s.id = new.school_id;
  select i.name, i.slug into v_instructor_name, v_instructor_slug
  from public.instructors i where i.id = new.instructor_id;

  v_change_id := v_change_prefix || new.revision::text;
  v_facts := jsonb_build_object(
    'school_id', new.school_id,
    'school_name', v_school_name,
    'school_slug', v_school_slug,
    'instructor_id', new.instructor_id,
    'instructor_name', v_instructor_name,
    'instructor_slug', v_instructor_slug,
    'action', new.action,
    'revision', new.revision,
    'recipient_side', v_recipient_side
  );

  for v_profile in
    select m.user_id
    from public.entity_members m
    where m.entity_kind = v_recipient_side
      and m.entity_id = case v_recipient_side
        when 'school' then new.school_id else new.instructor_id end
      and m.member_role in ('owner', 'manager')
      and m.status = 'active'
      and m.user_id <> new.actor_user_id
      and public.member_notification_eligible(m.user_id, 'instructor_affiliation')
  loop
    perform public.member_engagement_enqueue(
      v_profile, 'instructor_affiliation', v_change_id, v_facts
    );
  end loop;
  return new;
end $$;

create trigger school_instructor_affiliation_notice
after insert on public.school_instructor_relationship_history
for each row execute function public.school_instructor_affiliation_notify();

-- ------------------------------------------------------------
-- 4. Grants
-- ------------------------------------------------------------

revoke all on function public.member_engagement_manages(uuid, text, uuid)
  from public, anon, authenticated;
revoke all on function public.member_engagement_workshop_valid(uuid, uuid, text, timestamptz)
  from public, anon, authenticated;
revoke all on function public.member_engagement_affiliation_valid(uuid, text, uuid, uuid, text, integer)
  from public, anon, authenticated;
revoke all on function public.event_instructor_workshop_enqueue(uuid, text)
  from public, anon, authenticated;
revoke all on function public.events_instructor_workshop_notify()
  from public, anon, authenticated;
revoke all on function public.event_credit_instructor_workshop_notify()
  from public, anon, authenticated;
revoke all on function public.school_instructor_affiliation_notify()
  from public, anon, authenticated;
revoke all on function public.member_engagement_allowed(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.member_engagement_allowed(uuid, uuid) to service_role;

notify pgrst, 'reload schema';

commit;
