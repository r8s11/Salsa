-- Session 360: an old public event link may state a verified cancellation.
-- The raw events table is not readable by anon (20260915000000 revoked it), so
-- this narrow SECURITY DEFINER read answers one question only: was this event
-- cancelled? It never returns drafts, pending, rejected or archived rows, so it
-- adds no existence oracle beyond a listing that was public before it was
-- cancelled. Archived (including moderation takedowns) stays undisclosed.

create function public.public_event_gone_status(p_ref text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when exists (
    select 1 from public.events e
    where (e.id::text = lower(p_ref) or e.slug = lower(p_ref))
      and e.status = 'cancelled'
  ) then 'cancelled' end;
$$;

revoke execute on function public.public_event_gone_status(text) from public;
grant execute on function public.public_event_gone_status(text) to anon, authenticated;
