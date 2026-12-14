-- Session 345: directions activations count as event intent touches.
-- Same contract as the other kinds: approved events only, silent no-op
-- otherwise, per-minute cap, no identity recorded.

alter table public.event_touches drop constraint if exists event_touches_kind_check;
alter table public.event_touches add constraint event_touches_kind_check
  check (kind in ('view', 'rsvp_click', 'ticket_click', 'share', 'directions_click'));

create or replace function public.record_event_touch(p_event_id uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.statement_timestamp();
  v_lock_key bigint;
  v_count integer;
begin
  if p_event_id is null or p_kind is null
     or p_kind not in ('view', 'rsvp_click', 'ticket_click', 'share', 'directions_click') then
    raise exception 'invalid touch' using errcode = '22023';
  end if;

  v_lock_key := pg_catalog.hashtextextended(
    p_event_id::text || ':' || p_kind || ':' || pg_catalog.floor(extract(epoch from v_now) / 60)::text,
    42
  );
  perform pg_catalog.pg_advisory_xact_lock(v_lock_key);

  select pg_catalog.count(*) into v_count
  from public.event_touches t
  where t.event_id = p_event_id and t.kind = p_kind
    and t.touched_at >= pg_catalog.date_trunc('minute', v_now)
    and t.touched_at < pg_catalog.date_trunc('minute', v_now) + interval '1 minute';
  if v_count >= 120 then return; end if;

  -- Unknown and non-public events are a silent no-op (no existence oracle).
  -- A directions touch additionally requires a mappable location, matching
  -- the client, which only renders a directions link when one exists.
  insert into public.event_touches (event_id, kind, touched_at)
  select e.id, p_kind, v_now
  from public.events e
  where e.id = p_event_id and e.status = 'approved'
    and (
      p_kind in ('view', 'share')
      or (p_kind = 'directions_click'
        and (nullif(pg_catalog.btrim(e.location), '') is not null
          or nullif(pg_catalog.btrim(e.address), '') is not null))
      or (nullif(pg_catalog.btrim(e.rsvp_link), '') is not null and (
        (p_kind = 'ticket_click' and e.price_type = 'paid')
        or (p_kind = 'rsvp_click' and e.price_type is distinct from 'paid')
      ))
    );
end;
$$;
revoke execute on function public.record_event_touch(uuid, text) from public, anon;
grant execute on function public.record_event_touch(uuid, text) to anon, authenticated;
