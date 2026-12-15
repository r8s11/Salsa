-- Reapproval rules for event modifications (session 535).
--
-- The publication rules (blueprint § "Event publication and moderation rules",
-- session 492) say a reapproval happens when an edit changes material publicly
-- reviewed facts, while a moderator can still unpublish or archive and a
-- takedown wins. Before this, an approved event could have its title, date,
-- place, price, description, media or linked entities changed by an organizer
-- and stayed public with no review.
--
-- The rule implemented here:
--   * Only an edit to an already-approved event is considered, and only when
--     it stays approved (an archive or takedown is its own transition).
--   * Only material fields: title, description, date/time, city, venue name
--     and address, price, flyer and the linked venue/organizer.
--   * Only when a non-reviewer is acting (a signed-in organizer or member).
--     A moderator/admin edit is the review itself, and a system write with no
--     user (a migration or the scheduler) is left as it was, so maintenance
--     never mass-unpublishes the calendar.
--
-- The edit is not rejected: the event goes back to `pending` review with its
-- content intact, and a `event.reapproval_required` audit row records who
-- changed what. Nothing is republished silently.

begin;

create or replace function public.event_material_change(old public.events, new public.events)
returns text[] language sql immutable as $$
  select array_remove(array[
    case when new.title       is distinct from old.title       then 'title' end,
    case when new.description is distinct from old.description then 'description' end,
    case when new.event_date  is distinct from old.event_date  then 'event_date' end,
    case when new.event_time  is distinct from old.event_time  then 'event_time' end,
    case when new.city        is distinct from old.city        then 'city' end,
    case when new.location    is distinct from old.location    then 'location' end,
    case when new.address     is distinct from old.address     then 'address' end,
    case when new.price_type  is distinct from old.price_type  then 'price_type' end,
    case when new.price_amount is distinct from old.price_amount then 'price_amount' end,
    case when new.image_url   is distinct from old.image_url   then 'image_url' end,
    case when new.venue_id    is distinct from old.venue_id    then 'venue_id' end,
    case when new.organizer_id is distinct from old.organizer_id then 'organizer_id' end
  ], null)
$$;

create or replace function public.events_require_reapproval()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_changed text[];
begin
  if tg_op <> 'UPDATE'
     or old.status <> 'approved' or new.status <> 'approved'
     or auth.uid() is null          -- a system or migration write
     or public.is_moderator()      -- the reviewer's own edit
  then
    return new;
  end if;

  v_changed := public.event_material_change(old, new);
  if coalesce(cardinality(v_changed), 0) = 0 then
    return new;
  end if;

  new.status := 'pending';
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'event.reapproval_required', 'event', new.id,
          jsonb_build_object('changed', v_changed, 'from_status', 'approved', 'to_status', 'pending'));
  return new;
end $$;

revoke all on function public.events_require_reapproval() from public, anon, authenticated;
revoke all on function public.event_material_change(public.events, public.events) from public, anon, authenticated;

drop trigger if exists events_require_reapproval on public.events;
create trigger events_require_reapproval
  before update of title, description, event_date, event_time, city, location, address,
    price_type, price_amount, image_url, venue_id, organizer_id
  on public.events
  for each row execute function public.events_require_reapproval();

notify pgrst, 'reload schema';
commit;
