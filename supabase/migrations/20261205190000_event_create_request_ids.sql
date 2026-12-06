-- Session 155: an uncertain event save must be safe to retry.
--
-- organizer_create_event() and save_event_with_entities() carried no idempotency
-- key. When the answer never arrived the client knew neither "saved" nor
-- "failed", so it could not offer a retry: sending the form again could create a
-- second event. Each create attempt now carries a client request id, and the
-- same (actor, request id) answers with the event the first attempt created.
--
-- This mirrors member_publish_event(p_request_id, p_payload) from session 72:
-- same advisory lock, same "return the existing event" behavior, whatever the
-- event's status has become since.
--
-- The 3-argument signatures stay exactly as they are. Bulk import and every
-- other caller keep their behavior; only the 4-argument overloads deduplicate.
-- An update (p_event_id not null) is not a create and passes straight through.

-- ── 1. Request records ───────────────────────────────────────────────────────

create table if not exists public.event_create_requests (
  actor_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  rpc text not null check (rpc in ('organizer_create_event', 'save_event_with_entities')),
  event_id uuid not null references public.events(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (actor_id, request_id)
);

comment on table public.event_create_requests is
  'One row per client create attempt: a retry with the same request id returns this event instead of creating another.';

alter table public.event_create_requests enable row level security;
revoke all on public.event_create_requests from public, anon, authenticated;
grant all on public.event_create_requests to service_role;

-- ── 2. Organizer create ──────────────────────────────────────────────────────

create or replace function public.organizer_create_event(
  p_request_id uuid,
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
  v_uid uuid := auth.uid();
  v_event_id uuid;
begin
  if p_request_id is null then
    raise exception 'A request id is required' using errcode = '22023';
  end if;
  if v_uid is null then
    raise exception 'Organizer owner or manager access required.' using errcode = '42501';
  end if;
  -- One create per actor and request id, even for concurrent retries.
  perform pg_advisory_xact_lock(hashtextextended('event_create:' || v_uid::text || ':' || p_request_id::text, 0));
  select r.event_id into v_event_id
    from public.event_create_requests r
   where r.actor_id = v_uid and r.request_id = p_request_id;
  if found then
    return v_event_id;
  end if;

  v_event_id := public.organizer_create_event(p_organizer_id, p_payload, p_publish);

  insert into public.event_create_requests (actor_id, request_id, rpc, event_id)
  values (v_uid, p_request_id, 'organizer_create_event', v_event_id);
  return v_event_id;
end $$;

revoke all on function public.organizer_create_event(uuid, uuid, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.organizer_create_event(uuid, uuid, jsonb, boolean) to authenticated;

-- ── 3. Admin and moderator create ────────────────────────────────────────────

create or replace function public.save_event_with_entities(
  p_request_id uuid,
  p_event_id uuid,
  p_payload jsonb,
  p_publish boolean default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_event_id uuid;
begin
  -- Editing an existing event is not a create: no request id, no deduplication.
  if p_event_id is not null then
    return public.save_event_with_entities(p_event_id, p_payload, p_publish);
  end if;
  if p_request_id is null then
    raise exception 'A request id is required' using errcode = '22023';
  end if;
  if v_uid is null or not public.is_moderator() or not public.account_is_active(v_uid) then
    raise exception 'Moderator role required' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('event_create:' || v_uid::text || ':' || p_request_id::text, 0));
  select r.event_id into v_event_id
    from public.event_create_requests r
   where r.actor_id = v_uid and r.request_id = p_request_id;
  if found then
    return v_event_id;
  end if;

  v_event_id := public.save_event_with_entities(p_event_id, p_payload, p_publish);

  insert into public.event_create_requests (actor_id, request_id, rpc, event_id)
  values (v_uid, p_request_id, 'save_event_with_entities', v_event_id);
  return v_event_id;
end $$;

revoke all on function public.save_event_with_entities(uuid, uuid, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.save_event_with_entities(uuid, uuid, jsonb, boolean) to authenticated;

notify pgrst, 'reload schema';
