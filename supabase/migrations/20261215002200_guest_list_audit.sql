-- Audit-logged guest list operations (session 574).
--
-- The organizer can already add, edit, remove (never a checked-in attendee)
-- and check people in, all enforced by RLS on the event. What was missing is
-- the record: a change to the guest list left no trace. This adds one trigger
-- that writes an `audit_logs` row for each insert, update or delete of an
-- attendee, naming the event, the actor and the changed fields. It adds no
-- new operation and no financial processing; it only records what the
-- existing policies already allow.
--
-- The row is written as the actor (auth.uid()), so an audit entry can never
-- claim someone else did the change.

begin;

create or replace function public.event_attendee_audit()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_action text;
  v_metadata jsonb;
begin
  if tg_op = 'INSERT' then
    v_action := 'attendee.added';
    v_metadata := jsonb_build_object('display_name', new.display_name, 'category', new.category, 'party_size', new.party_size);
  elsif tg_op = 'UPDATE' then
    v_action := 'attendee.updated';
    v_metadata := jsonb_build_object(
      'changed', (select jsonb_object_agg(key, value)
                    from jsonb_each(to_jsonb(new)) value
                   where key in ('display_name', 'email', 'category', 'party_size', 'notes')
                     and to_jsonb(new) -> key is distinct from to_jsonb(old) -> key),
      'display_name', new.display_name);
  else
    v_action := 'attendee.removed';
    v_metadata := jsonb_build_object('display_name', old.display_name, 'category', old.category);
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata, target_type, target_id)
  values (auth.uid(), v_action, 'event_attendee', coalesce(new.id, old.id), v_metadata,
          'event', coalesce(new.event_id, old.event_id));
  return null; -- AFTER trigger
end $$;
revoke all on function public.event_attendee_audit() from public, anon, authenticated;

drop trigger if exists event_attendees_audit on public.event_attendees;
create trigger event_attendees_audit
  after insert or update or delete on public.event_attendees
  for each row execute function public.event_attendee_audit();

comment on function public.event_attendee_audit() is
  'Records each guest-list change in audit_logs (who, which event, which fields); it adds no permission.';

notify pgrst, 'reload schema';
commit;
