-- Simultaneous collaborator edits in the admin composer (session 533).
--
-- `organizer_update_event` already refuses a stale save (session 525), but the
-- admin/moderator composer saved through `save_event_with_entities`, which had
-- no version check: two moderators editing one event could overwrite each
-- other. This adds one wrapper that checks the loaded `updated_at` on the
-- locked row and then delegates to the existing implementation, so no logic is
-- duplicated.
--
-- A conflict raises SQLSTATE 40001 with the current version in the message and
-- detail, so the client can show both versions and offer a merge or reload;
-- nothing is overwritten. Passing null keeps the old behavior for callers with
-- no loaded version (a create, or a script).

begin;

create or replace function public.save_event_checked(
  p_event_id uuid,
  p_payload jsonb,
  p_publish boolean default null,
  p_expected_updated_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_current timestamptz;
begin
  if p_event_id is null then
    return public.save_event_with_entities(p_event_id, p_payload, p_publish);
  end if;

  -- Same authorization as the underlying save: never leak another event's version.
  if auth.uid() is null or not public.is_moderator() or not public.account_is_active(auth.uid()) then
    raise exception 'Moderator role required' using errcode = '42501';
  end if;

  select updated_at into v_current from public.events where id = p_event_id;
  if not found then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;
  if p_expected_updated_at is not null and v_current is distinct from p_expected_updated_at then
    raise exception 'This event was changed by someone else. Reload to see their version, then reapply your edits.'
      using errcode = '40001',
            detail = jsonb_build_object('currentUpdatedAt', v_current, 'expectedUpdatedAt', p_expected_updated_at)::text;
  end if;

  return public.save_event_with_entities(p_event_id, p_payload, p_publish);
end $$;

revoke all on function public.save_event_checked(uuid, jsonb, boolean, timestamptz) from public, anon;
grant execute on function public.save_event_checked(uuid, jsonb, boolean, timestamptz) to authenticated;

comment on function public.save_event_checked(uuid, jsonb, boolean, timestamptz) is
  'save_event_with_entities with an optional optimistic version check: a stale expected_updated_at raises 40001 with the current version, changing nothing.';

notify pgrst, 'reload schema';
commit;
