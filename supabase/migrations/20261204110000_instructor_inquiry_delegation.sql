-- Session 107: per-inquiry delegation for instructor inquiries.
--
-- Reconciled with 104 (20261202080000) and 105 (20261202090000):
-- * instructor_inquiry_provider_role(instructor, uid) stays the verified
--   controller check for a listing. Delegation is per inquiry, so the per-inquiry
--   decision lives in the new instructor_inquiry_access_role(inquiry, uid), which
--   wraps provider_role and is the only thing provider_lock consults. Read, reply
--   and set_status all start with provider_lock.
-- * provider_lock now locks the inquiry row before deciding, so a revoke or
--   reassign that holds the row lock is seen by the next delegate call.
-- * The 104 transition matrix already lets any provider role accept or decline
--   and only role 'instructor' complete or cancel; it is unchanged.
-- * Owner-only actions (assign, revoke) use one generic 42501. Inquiry-level
--   calls keep 104's P0002 "Inquiry not found." for missing and unauthorized
--   alike, including a delegate whose grant ended. The owner inbox also keeps
--   P0002 so a delegate is refused exactly like a manager or stranger.
-- * Grants end when the authority that issued them ends (controller change or
--   loss, membership change, archive, deactivation of either account). Triggers
--   end them with reason 'authority_ended', so restoring the condition never
--   revives a grant. Access is also rechecked on every call.

begin;

-- ------------------------------------------------------------
-- 1. Assignments
-- ------------------------------------------------------------

create table public.instructor_inquiry_assignments (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null references public.instructor_inquiries (id) on delete cascade,
  delegate_user_id uuid not null references auth.users (id) on delete cascade,
  assigned_by uuid references auth.users (id) on delete set null,
  assigned_at timestamptz not null default now(),
  ended_at timestamptz,
  ended_by uuid references auth.users (id) on delete set null,
  ended_reason text check (ended_reason is null or ended_reason in ('revoked', 'replaced', 'authority_ended')),
  check ((ended_at is null) = (ended_reason is null))
);
create unique index instructor_inquiry_assignments_current_idx
  on public.instructor_inquiry_assignments (inquiry_id) where ended_at is null;
create index instructor_inquiry_assignments_delegate_idx
  on public.instructor_inquiry_assignments (delegate_user_id) where ended_at is null;
create index instructor_inquiry_assignments_history_idx
  on public.instructor_inquiry_assignments (inquiry_id, assigned_at);

alter table public.instructor_inquiry_assignments enable row level security;
revoke all on public.instructor_inquiry_assignments from public, anon, authenticated;

-- ------------------------------------------------------------
-- 2. Access decision (internal)
-- ------------------------------------------------------------

-- 'instructor' for the verified controller (104), 'delegate' for the holder of a
-- current assignment issued by the listing's current verified controller to an
-- active account, otherwise null.
create or replace function public.instructor_inquiry_access_role(p_inquiry_id uuid, p_uid uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when public.instructor_inquiry_provider_role(q.instructor_id, p_uid) is not null then 'instructor'
    when exists (
      select 1 from public.instructor_inquiry_assignments a
        join public.instructors i on i.id = q.instructor_id
       where a.inquiry_id = q.id and a.ended_at is null and a.delegate_user_id = p_uid
         and a.assigned_by = i.controller_user_id
         and public.instructor_inquiry_provider_role(q.instructor_id, a.assigned_by) is not null
         and public.account_is_active(p_uid)) then 'delegate'
  end
    from public.instructor_inquiries q
   where q.id = p_inquiry_id and p_uid is not null;
$$;

-- Lock first, then decide, so a concurrent revoke or reassign is respected.
create or replace function public.instructor_inquiry_provider_lock(p_inquiry_id uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_role text;
begin
  perform 1 from public.instructor_inquiries where id = p_inquiry_id for update;
  v_role := public.instructor_inquiry_access_role(p_inquiry_id, auth.uid());
  if v_role is null then
    perform public.instructor_inquiry_not_found();
  end if;
  return v_role;
end $$;

-- Ends current grants whose issuing authority or delegate account no longer holds.
create or replace function public.instructor_inquiry_assignments_sweep(p_instructor_id uuid, p_user_id uuid)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v integer;
begin
  update public.instructor_inquiry_assignments a
     set ended_at = now(), ended_reason = 'authority_ended'
    from public.instructor_inquiries q
    join public.instructors i on i.id = q.instructor_id
   where a.inquiry_id = q.id and a.ended_at is null
     and (p_instructor_id is null or q.instructor_id = p_instructor_id)
     and (p_user_id is null or a.delegate_user_id = p_user_id or a.assigned_by = p_user_id)
     and (a.assigned_by is distinct from i.controller_user_id
          or public.instructor_inquiry_provider_role(q.instructor_id, a.assigned_by) is null
          or not public.account_is_active(a.delegate_user_id));
  get diagnostics v = row_count;
  return v;
end $$;

create or replace function public.instructor_inquiry_assignments_authority_changed() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_table_name = 'entity_members' then
    if (tg_op = 'DELETE' and old.entity_kind = 'instructor') then
      perform public.instructor_inquiry_assignments_sweep(old.entity_id, null);
    elsif tg_op = 'UPDATE' and old.entity_kind = 'instructor' then
      perform public.instructor_inquiry_assignments_sweep(old.entity_id, null);
    end if;
  elsif tg_table_name = 'instructors' then
    perform public.instructor_inquiry_assignments_sweep(new.id, null);
  elsif tg_table_name = 'profiles' then
    perform public.instructor_inquiry_assignments_sweep(null, new.id);
  end if;
  return null;
end $$;

create trigger instructor_inquiry_assignments_member_change
  after update or delete on public.entity_members
  for each row execute function public.instructor_inquiry_assignments_authority_changed();
create trigger instructor_inquiry_assignments_instructor_change
  after update of status, controller_user_id on public.instructors
  for each row execute function public.instructor_inquiry_assignments_authority_changed();
create trigger instructor_inquiry_assignments_profile_change
  after update of status on public.profiles
  for each row execute function public.instructor_inquiry_assignments_authority_changed();

-- ------------------------------------------------------------
-- 3. Output
-- ------------------------------------------------------------

-- Requester side (members and guests): a delegate's message reads
-- "{instructor name} team"; nobody on this side learns who wrote it.
create or replace function public.instructor_inquiry_json(p_inquiry_id uuid, p_side text, p_detail boolean)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
      'id', q.id, 'status', q.status,
      'instructor', jsonb_build_object('id', i.id, 'name', i.name, 'slug', i.slug),
      'requester_name', q.requester_name,
      'service', q.service, 'offer_id', q.offer_id,
      'style', case when t.id is null then null else jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug) end,
      'level', q.level, 'participants', q.participants,
      'preferred_date', q.preferred_date, 'preferred_time', to_char(q.preferred_time, 'HH24:MI'), 'time_zone', q.time_zone,
      'format', q.format, 'location', q.location, 'budget_note', q.budget_note,
      'viewed_at', q.viewed_at, 'first_response_at', q.first_response_at, 'closed_at', q.closed_at,
      'created_at', q.created_at, 'updated_at', q.updated_at,
      'message_count', (select count(*) from public.instructor_inquiry_messages m where m.inquiry_id = q.id))
    || case when not p_detail then '{}'::jsonb else jsonb_build_object(
      'messages', coalesce((select jsonb_agg(jsonb_build_object(
          'seq', m.seq, 'side', m.author_side, 'role', m.author_role,
          'author', case when m.author_side = 'requester' then q.requester_name
                         when m.author_role = 'delegate' then i.name || ' team'
                         else i.name end,
          'mine', m.author_side = p_side,
          'body', m.body, 'created_at', m.created_at) order by m.seq)
        from public.instructor_inquiry_messages m where m.inquiry_id = q.id), '[]'::jsonb),
      'events', coalesce((select jsonb_agg(jsonb_build_object(
          'seq', e.seq, 'from', e.from_status, 'to', e.to_status, 'actor_side', e.actor_side, 'actor_role', e.actor_role,
          'created_at', e.created_at) order by e.seq)
        from public.instructor_inquiry_events e where e.inquiry_id = q.id), '[]'::jsonb)) end
    from public.instructor_inquiries q
    join public.instructors i on i.id = q.instructor_id
    left join public.taxonomy_terms t on t.id = q.style_id
   where q.id = p_inquiry_id;
$$;

-- The current delegate of one inquiry, for the owner only.
create or replace function public.instructor_inquiry_assignee_json(p_inquiry_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('username', p.username, 'assigned_at', a.assigned_at)
    from public.instructor_inquiry_assignments a
    left join public.profiles p on p.id = a.delegate_user_id
   where a.inquiry_id = p_inquiry_id and a.ended_at is null;
$$;

-- Provider side. Messages are "mine" only when the caller wrote them. The owner
-- sees which delegate wrote each delegate message, the current assignee and the
-- assignment history; a delegate sees "{instructor name} team" for any other
-- delegate and no assignment fields.
create or replace function public.instructor_inquiry_provider_json(p_inquiry_id uuid, p_role text, p_detail boolean)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select public.instructor_inquiry_json(p_inquiry_id, 'provider', p_detail)
    || case when not p_detail then '{}'::jsonb else jsonb_build_object(
      'messages', coalesce((select jsonb_agg(jsonb_build_object(
          'seq', m.seq, 'side', m.author_side, 'role', m.author_role,
          'author', case when m.author_side = 'requester' then q.requester_name
                         when m.author_role = 'delegate' and (p_role = 'instructor' or m.author_user_id = auth.uid()) then i.name
                         when m.author_role = 'delegate' then i.name || ' team'
                         else i.name end,
          'replied_by', case when p_role = 'instructor' and m.author_role = 'delegate' then
                           (select p.username from public.profiles p where p.id = m.author_user_id) end,
          'mine', m.author_side = 'provider' and m.author_user_id is not distinct from auth.uid(),
          'body', m.body, 'created_at', m.created_at) order by m.seq)
        from public.instructor_inquiry_messages m where m.inquiry_id = q.id), '[]'::jsonb)) end
    || case when p_role <> 'instructor' then '{}'::jsonb else
      jsonb_build_object('assignee', public.instructor_inquiry_assignee_json(q.id))
      || case when not p_detail then '{}'::jsonb else jsonb_build_object(
        'assignment_history', coalesce((select jsonb_agg(jsonb_build_object(
            'delegate', d.username, 'assigned_by', b.username, 'assigned_at', a.assigned_at,
            'ended_at', a.ended_at, 'ended_by', e.username, 'ended_reason', a.ended_reason)
            order by a.assigned_at, a.id)
          from public.instructor_inquiry_assignments a
          left join public.profiles d on d.id = a.delegate_user_id
          left join public.profiles b on b.id = a.assigned_by
          left join public.profiles e on e.id = a.ended_by
         where a.inquiry_id = q.id), '[]'::jsonb)) end end
    from public.instructor_inquiries q
    join public.instructors i on i.id = q.instructor_id
   where q.id = p_inquiry_id;
$$;

-- ------------------------------------------------------------
-- 4. Provider RPCs (104 signatures kept, bodies use the per-inquiry role)
-- ------------------------------------------------------------

drop function public.instructor_inquiry_inbox(uuid, text, timestamptz, uuid, integer);
create function public.instructor_inquiry_inbox(
  p_instructor_id uuid, p_status text default null,
  p_before_created timestamptz default null, p_before_id uuid default null, p_limit integer default 20,
  p_assigned boolean default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p_limit is null or p_limit not between 1 and 50 or ((p_before_created is null) <> (p_before_id is null))
     or (p_status is not null and p_status not in ('new', 'viewed', 'responded', 'accepted', 'declined', 'completed', 'cancelled')) then
    raise exception 'Invalid page' using errcode = '22023';
  end if;
  if public.instructor_inquiry_provider_role(p_instructor_id, auth.uid()) is null then
    perform public.instructor_inquiry_not_found();
  end if;
  return coalesce((
    select jsonb_agg(public.instructor_inquiry_provider_json(q.id, 'instructor', false) order by q.created_at desc, q.id desc)
      from (select iq.id, iq.created_at from public.instructor_inquiries iq
             where iq.instructor_id = p_instructor_id and (p_status is null or iq.status = p_status)
               and (p_assigned is null or p_assigned = exists (
                     select 1 from public.instructor_inquiry_assignments a where a.inquiry_id = iq.id and a.ended_at is null))
               and (p_before_created is null or (iq.created_at, iq.id) < (p_before_created, p_before_id))
             order by iq.created_at desc, iq.id desc limit p_limit) q), '[]'::jsonb);
end $$;

create or replace function public.instructor_inquiry_read(p_inquiry_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_role text := public.instructor_inquiry_provider_lock(p_inquiry_id);
begin
  if (select status from public.instructor_inquiries where id = p_inquiry_id) = 'new' then
    perform public.instructor_inquiry_transition(p_inquiry_id, 'viewed', 'provider', v_role, auth.uid());
  end if;
  return public.instructor_inquiry_provider_json(p_inquiry_id, v_role, true);
end $$;

create or replace function public.instructor_inquiry_reply(p_inquiry_id uuid, p_body text, p_client_key uuid default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_role text := public.instructor_inquiry_provider_lock(p_inquiry_id);
begin
  perform public.instructor_inquiry_post(p_inquiry_id, 'provider', v_role, auth.uid(), p_body, p_client_key);
  return public.instructor_inquiry_provider_json(p_inquiry_id, v_role, true);
end $$;

create or replace function public.instructor_inquiry_set_status(p_inquiry_id uuid, p_status text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_role text := public.instructor_inquiry_provider_lock(p_inquiry_id);
begin
  if p_status is null or p_status not in ('accepted', 'declined', 'completed', 'cancelled') then
    raise exception 'Unknown inquiry status.' using errcode = '22023';
  end if;
  perform public.instructor_inquiry_transition(p_inquiry_id, p_status, 'provider', v_role, auth.uid());
  return public.instructor_inquiry_provider_json(p_inquiry_id, v_role, true);
end $$;

-- ------------------------------------------------------------
-- 5. Outbox: delegate notices
-- ------------------------------------------------------------

alter table public.instructor_inquiry_notifications
  drop constraint instructor_inquiry_notifications_kind_check,
  drop constraint instructor_inquiry_notifications_check,
  add column recipient_id uuid references auth.users (id) on delete cascade,
  add constraint instructor_inquiry_notifications_kind_check check (kind in (
    'requester_received', 'provider_new', 'provider_reply', 'requester_reply', 'guest_replacement', 'delegate_assigned')),
  add constraint instructor_inquiry_notifications_check
    check (inquiry_id is not null or kind in ('guest_replacement', 'delegate_assigned')),
  add constraint instructor_inquiry_notifications_recipient_check
    check ((recipient_id is not null) = (kind = 'delegate_assigned'));

-- The delegate who may act on one inquiry now, or null.
create or replace function public.instructor_inquiry_current_delegate(p_inquiry_id uuid)
returns uuid language sql stable security definer set search_path = public, pg_temp as $$
  select a.delegate_user_id from public.instructor_inquiry_assignments a
   where a.inquiry_id = p_inquiry_id and a.ended_at is null
     and public.instructor_inquiry_access_role(p_inquiry_id, a.delegate_user_id) = 'delegate';
$$;

create or replace function public.instructor_inquiry_member_address(p_user_id uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select lower(btrim(u.email)) from auth.users u
   where u.id = p_user_id and nullif(btrim(u.email), '') is not null and public.account_is_active(u.id);
$$;

-- Where one notice goes, resolved now. Null means the notice must be suppressed.
-- provider_reply goes to the current delegate, otherwise the owner.
create or replace function public.instructor_inquiry_notification_recipient(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  e public.instructor_inquiry_notifications;
  q public.instructor_inquiries;
  v_provider jsonb;
  v_email text;
  v_first uuid;
  v_delegate uuid;
begin
  select * into e from public.instructor_inquiry_notifications where id = p_id;
  if e.id is null then
    return null;
  end if;

  if e.kind = 'guest_replacement' then
    select value::uuid into v_first from jsonb_array_elements_text(e.facts->'inquiries') limit 1;
    select * into q from public.instructor_inquiries where id = v_first;
    if q.id is null or q.guest_email is null then
      return null;
    end if;
    return jsonb_build_object('target_type', 'guest', 'email', q.guest_email, 'user_id', null);
  end if;

  if e.kind = 'delegate_assigned' then
    v_email := public.instructor_inquiry_member_address(e.recipient_id);
    if v_email is null then
      return null;
    end if;
    return jsonb_build_object('target_type', 'delegate', 'email', v_email, 'user_id', e.recipient_id);
  end if;

  select * into q from public.instructor_inquiries where id = e.inquiry_id;
  if q.id is null then
    return null;
  end if;

  if e.kind = 'provider_reply' then
    v_delegate := public.instructor_inquiry_current_delegate(q.id);
    if v_delegate is not null then
      v_email := public.instructor_inquiry_member_address(v_delegate);
      if v_email is null then
        return null;
      end if;
      return jsonb_build_object('target_type', 'delegate', 'email', v_email, 'user_id', v_delegate);
    end if;
  end if;

  if e.kind in ('provider_new', 'provider_reply') then
    v_provider := public.instructor_inquiry_notification_provider(q.instructor_id);
    if v_provider is null then
      return null;
    end if;
    return jsonb_build_object('target_type', 'provider', 'email', v_provider->>'email', 'user_id', v_provider->>'user_id');
  end if;

  if q.requester_user_id is not null then
    if not public.account_is_active(q.requester_user_id) then
      return null;
    end if;
    select lower(btrim(u.email)) into v_email from auth.users u
     where u.id = q.requester_user_id and nullif(btrim(u.email), '') is not null;
    if v_email is null then
      return null;
    end if;
    return jsonb_build_object('target_type', 'member', 'email', v_email, 'user_id', q.requester_user_id);
  end if;

  if q.guest_email is null then
    return null;
  end if;
  return jsonb_build_object('target_type', 'guest', 'email', q.guest_email, 'user_id', null);
end $$;

-- Rechecks consent, authority and subject right before sending. A provider-side
-- notice goes out only while its recipient holds a provider role on that inquiry;
-- delegate_assigned only while the delegate still holds a grant on that listing.
create or replace function public.instructor_inquiry_notification_allowed(p_id uuid)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  e public.instructor_inquiry_notifications;
  q public.instructor_inquiries;
  v_open integer;
  v_recipient jsonb;
begin
  select * into e from public.instructor_inquiry_notifications where id = p_id;
  v_recipient := public.instructor_inquiry_notification_recipient(p_id);
  if e.id is null or v_recipient is null then
    return false;
  end if;

  if e.kind = 'guest_replacement' then
    select count(*) into v_open
      from public.instructor_inquiries inquiry
      join public.instructors i on i.id = inquiry.instructor_id
     where inquiry.id in (select value::uuid from jsonb_array_elements_text(e.facts->'inquiries'))
       and inquiry.guest_email is not null and i.status <> 'archived'
       and inquiry.status not in ('declined', 'cancelled', 'completed');
    return v_open = jsonb_array_length(e.facts->'inquiries');
  end if;

  if e.kind = 'delegate_assigned' then
    return exists (
      select 1 from public.instructor_inquiry_assignments a
        join public.instructor_inquiries iq on iq.id = a.inquiry_id
       where a.delegate_user_id = e.recipient_id and a.ended_at is null
         and iq.instructor_id::text = e.facts->>'instructor_id'
         and public.instructor_inquiry_access_role(iq.id, e.recipient_id) = 'delegate');
  end if;

  select * into q from public.instructor_inquiries where id = e.inquiry_id;
  if q.id is null then
    return false;
  end if;
  if not exists (select 1 from public.instructors i where i.id = q.instructor_id and i.status <> 'archived') then
    return false;
  end if;
  if e.kind in ('provider_reply', 'requester_reply') and q.status in ('declined', 'cancelled', 'completed') then
    return false;
  end if;
  if e.kind in ('provider_new', 'provider_reply')
     and public.instructor_inquiry_access_role(q.id, (v_recipient->>'user_id')::uuid) is null then
    return false;
  end if;
  return true;
end $$;

-- One content-free notice per delegate and listing; a pending, never-attempted
-- notice absorbs the count of later assignments.
create or replace function public.instructor_inquiry_enqueue_delegate_notice(
  p_delegate uuid, p_instructor_id uuid, p_count integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_instructor public.instructors;
  v_existing uuid;
  v_id uuid := gen_random_uuid();
begin
  if p_count is null or p_count < 1 then
    return;
  end if;
  select id into v_existing from public.instructor_inquiry_notifications
   where kind = 'delegate_assigned' and recipient_id = p_delegate and status = 'pending' and attempts = 0
     and facts->>'instructor_id' = p_instructor_id::text
   order by created_at limit 1 for update;
  if v_existing is not null then
    update public.instructor_inquiry_notifications
       set facts = jsonb_set(facts, '{count}', to_jsonb(coalesce((facts->>'count')::integer, 0) + p_count))
     where id = v_existing;
    return;
  end if;
  select * into v_instructor from public.instructors where id = p_instructor_id;
  insert into public.instructor_inquiry_notifications (id, kind, recipient_id, facts, idempotency_key)
  values (v_id, 'delegate_assigned', p_delegate,
    jsonb_build_object('instructor_id', v_instructor.id, 'instructor_slug', v_instructor.slug,
      'instructor_name', v_instructor.name, 'kind', 'delegate_assigned', 'count', p_count),
    'instructor-inquiry:' || v_id);
end $$;

-- ------------------------------------------------------------
-- 6. Owner and delegate RPCs
-- ------------------------------------------------------------

create or replace function public.instructor_inquiry_not_allowed()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  raise exception 'These conversations can''t be changed.' using errcode = '42501';
end $$;

-- Validates the selection and locks it in id order. Missing ids and rows the
-- caller does not control raise the same 42501. Returns the distinct ids.
create or replace function public.instructor_inquiry_owner_selection(p_inquiry_ids uuid[])
returns uuid[] language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_ids uuid[];
  v_locked integer;
begin
  select array_agg(distinct x order by x) into v_ids from unnest(p_inquiry_ids) x where x is not null;
  if coalesce(array_length(v_ids, 1), 0) not between 1 and 50 then
    raise exception 'Choose between 1 and 50 conversations.' using errcode = '22023';
  end if;
  if auth.uid() is null or not public.account_is_active(auth.uid()) then
    perform public.instructor_inquiry_not_allowed();
  end if;
  perform 1 from public.instructor_inquiries where id = any (v_ids) order by id for update;
  select count(*) into v_locked from public.instructor_inquiries q
   where q.id = any (v_ids) and public.instructor_inquiry_provider_role(q.instructor_id, auth.uid()) is not null;
  if v_locked <> array_length(v_ids, 1) then
    perform public.instructor_inquiry_not_allowed();
  end if;
  return v_ids;
end $$;

create or replace function public.instructor_inquiry_assign(p_inquiry_ids uuid[], p_username text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_ids uuid[] := public.instructor_inquiry_owner_selection(p_inquiry_ids);
  v_delegate uuid;
  r record;
  v_current uuid;
  v_assigned integer := 0;
  v_replaced integer := 0;
  v_unchanged integer := 0;
  v_new uuid[] := '{}';
begin
  if exists (select 1 from public.instructor_inquiries where id = any (v_ids)
              and status in ('declined', 'cancelled', 'completed')) then
    raise exception 'Closed conversations can''t be assigned.' using errcode = '55000';
  end if;
  if coalesce(btrim(p_username), '') = '' then
    raise exception 'Enter a username' using errcode = '22023';
  end if;
  select p.id into v_delegate from public.profiles p
   where lower(p.username) = lower(ltrim(btrim(p_username), '@'));
  if v_delegate is null or not public.account_is_active(v_delegate) then
    raise exception 'No member has that username' using errcode = '22023';
  end if;
  if v_delegate = v_uid or exists (
       select 1 from public.instructor_inquiries q
        where q.id = any (v_ids)
          and (q.requester_user_id = v_delegate
               or exists (select 1 from public.instructors i where i.id = q.instructor_id and i.controller_user_id = v_delegate)
               or exists (select 1 from public.entity_members m
                           where m.entity_kind = 'instructor' and m.entity_id = q.instructor_id
                             and m.user_id = v_delegate and m.member_role = 'owner' and m.status = 'active'))) then
    raise exception 'That member can''t be assigned these conversations.' using errcode = '22023';
  end if;

  for r in select q.id, q.instructor_id from public.instructor_inquiries q where q.id = any (v_ids) order by q.id loop
    select delegate_user_id into v_current from public.instructor_inquiry_assignments
     where inquiry_id = r.id and ended_at is null;
    if v_current = v_delegate then
      v_unchanged := v_unchanged + 1;
      continue;
    end if;
    if v_current is not null then
      update public.instructor_inquiry_assignments
         set ended_at = now(), ended_by = v_uid, ended_reason = 'replaced'
       where inquiry_id = r.id and ended_at is null;
      v_replaced := v_replaced + 1;
    end if;
    insert into public.instructor_inquiry_assignments (inquiry_id, delegate_user_id, assigned_by)
    values (r.id, v_delegate, v_uid);
    v_assigned := v_assigned + 1;
    v_new := v_new || r.id;
  end loop;

  for r in select q.instructor_id, count(*)::integer n from public.instructor_inquiries q
            where q.id = any (v_new) group by q.instructor_id loop
    perform public.instructor_inquiry_enqueue_delegate_notice(v_delegate, r.instructor_id, r.n);
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (v_uid, 'instructor_inquiry.assigned', 'instructor', r.instructor_id,
      jsonb_build_object('delegate_id', v_delegate,
        'inquiry_ids', (select jsonb_agg(q.id order by q.id) from public.instructor_inquiries q
                         where q.id = any (v_new) and q.instructor_id = r.instructor_id)));
  end loop;

  return jsonb_build_object('assigned', v_assigned, 'replaced', v_replaced, 'unchanged', v_unchanged);
end $$;

create or replace function public.instructor_inquiry_revoke(p_inquiry_ids uuid[])
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_ids uuid[] := public.instructor_inquiry_owner_selection(p_inquiry_ids);
  v_total integer := 0;
  r record;
begin
  for r in
    with ended as (
      update public.instructor_inquiry_assignments a
         set ended_at = now(), ended_by = v_uid, ended_reason = 'revoked'
       where a.inquiry_id = any (v_ids) and a.ended_at is null
      returning a.inquiry_id, a.delegate_user_id)
    select q.instructor_id,
           jsonb_agg(jsonb_build_object('inquiry_id', e.inquiry_id, 'delegate_id', e.delegate_user_id) order by e.inquiry_id) items,
           count(*)::integer n
      from ended e join public.instructor_inquiries q on q.id = e.inquiry_id
     group by q.instructor_id
  loop
    v_total := v_total + r.n;
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (v_uid, 'instructor_inquiry.revoked', 'instructor', r.instructor_id, jsonb_build_object('revoked', r.items));
  end loop;
  return v_total;
end $$;

-- A delegate's current assignments, newest first. No requester contact data.
create or replace function public.my_assigned_inquiries(
  p_limit integer default 20, p_before timestamptz default null, p_before_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p_limit is null or p_limit not between 1 and 50 or ((p_before is null) <> (p_before_id is null)) then
    raise exception 'Invalid page' using errcode = '22023';
  end if;
  if auth.uid() is null or not public.account_is_active(auth.uid()) then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(public.instructor_inquiry_provider_json(a.inquiry_id, 'delegate', false)
                     || jsonb_build_object('assigned_at', a.assigned_at)
                     order by a.assigned_at desc, a.inquiry_id desc)
      from (select x.inquiry_id, x.assigned_at from public.instructor_inquiry_assignments x
             where x.delegate_user_id = auth.uid() and x.ended_at is null
               and public.instructor_inquiry_access_role(x.inquiry_id, auth.uid()) = 'delegate'
               and (p_before is null or (x.assigned_at, x.inquiry_id) < (p_before, p_before_id))
             order by x.assigned_at desc, x.inquiry_id desc limit p_limit) a), '[]'::jsonb);
end $$;

-- ------------------------------------------------------------
-- 7. Grants
-- ------------------------------------------------------------

revoke all on function
  public.instructor_inquiry_access_role(uuid, uuid),
  public.instructor_inquiry_provider_lock(uuid),
  public.instructor_inquiry_assignments_sweep(uuid, uuid),
  public.instructor_inquiry_assignments_authority_changed(),
  public.instructor_inquiry_json(uuid, text, boolean),
  public.instructor_inquiry_assignee_json(uuid),
  public.instructor_inquiry_provider_json(uuid, text, boolean),
  public.instructor_inquiry_inbox(uuid, text, timestamptz, uuid, integer, boolean),
  public.instructor_inquiry_read(uuid),
  public.instructor_inquiry_reply(uuid, text, uuid),
  public.instructor_inquiry_set_status(uuid, text),
  public.instructor_inquiry_current_delegate(uuid),
  public.instructor_inquiry_member_address(uuid),
  public.instructor_inquiry_notification_recipient(uuid),
  public.instructor_inquiry_notification_allowed(uuid),
  public.instructor_inquiry_enqueue_delegate_notice(uuid, uuid, integer),
  public.instructor_inquiry_not_allowed(),
  public.instructor_inquiry_owner_selection(uuid[]),
  public.instructor_inquiry_assign(uuid[], text),
  public.instructor_inquiry_revoke(uuid[]),
  public.my_assigned_inquiries(integer, timestamptz, uuid)
from public, anon, authenticated;

grant execute on function public.instructor_inquiry_notification_allowed(uuid) to service_role;

grant execute on function
  public.instructor_inquiry_inbox(uuid, text, timestamptz, uuid, integer, boolean),
  public.instructor_inquiry_read(uuid),
  public.instructor_inquiry_reply(uuid, text, uuid),
  public.instructor_inquiry_set_status(uuid, text),
  public.instructor_inquiry_assign(uuid[], text),
  public.instructor_inquiry_revoke(uuid[]),
  public.my_assigned_inquiries(integer, timestamptz, uuid)
to authenticated;

notify pgrst, 'reload schema';
commit;
