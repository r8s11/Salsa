-- Session 146 — the Desk must read the event's own time zone, but ordinary
-- Host users cannot SELECT public.venues (admin-only policy since
-- 20260902000012_venues.sql), so the venue embed in
-- public.organizerAccessRepo.fetchOrganizerEvents resolves to null and the
-- Desk silently falls back to the metro or platform zone.
--
-- This exposes exactly one fact — the linked venue's IANA zone — for events the
-- caller may already read, and nothing else about the venue. It is not a new
-- table and grants no venue row access.

create or replace function public.host_event_venue_zones()
returns table (event_id uuid, timezone text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select e.id as event_id, v.timezone as timezone
  from public.events e
  join public.venues v on v.id = e.venue_id
  where e.venue_id is not null
    and v.timezone is not null
    and (
      e.organizer_id is not null and public.is_active_organizer_member(e.organizer_id)
      or e.posted_by = auth.uid()
      or exists (select 1 from public.event_editors ee where ee.event_id = e.id and ee.user_id = auth.uid())
    );
$$;

comment on function public.host_event_venue_zones() is
  'Session 146: venue IANA zone for events the caller may read. Venue rows stay admin-only.';

revoke all on function public.host_event_venue_zones() from public;
revoke all on function public.host_event_venue_zones() from anon;
grant execute on function public.host_event_venue_zones() to authenticated;