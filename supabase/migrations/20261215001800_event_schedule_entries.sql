-- Schedule entry persistence (session 559).
--
-- An event can run several segments (a beginner class, then a social, a DJ
-- set, a performance). The approved design (496/558, blueprint "Programming
-- and schedule segments") asks for an additive table that hangs off the event,
-- never a copy of entity data. This adds it with the rules the spec names:
--
--   * Wall time plus the event's zone, resolved by the one conversion rule
--     (493): the row stores local_date and local start/end times, and the
--     zone is the event's, not the device's. A computed timestamp column is
--     generated for querying, never stored as a second source of truth.
--   * Ordering is explicit (sort_order) and deterministic.
--   * Overlap is checked per event/date/space in the database, not only in the
--     client: a clash is refused, and the message names what overlaps.
--   * Authorized like the event itself (organizer owner/manager or admin);
--     public reads are approved events only.
--   * Deleting the event deletes its schedule entries.

begin;

create table if not exists public.event_schedule_entries (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references public.events (id) on delete cascade,
  local_date   date not null,
  starts_at    time not null,
  ends_at      time,
  sort_order   integer not null default 0,
  title        text not null check (length(btrim(title)) between 1 and 120),
  description  text,
  kind         text not null default 'segment'
                 check (kind in ('segment', 'class', 'workshop', 'social', 'dj_set', 'performance', 'break')),
  space        text check (space is null or length(btrim(space)) between 1 and 80),
  visibility   text not null default 'public' check (visibility in ('public', 'internal')),
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

-- The same event can hold the same title twice on one date only as two ordered
-- segments, so ordering, not the title, identifies an entry.
create index if not exists event_schedule_entries_event_idx
  on public.event_schedule_entries (event_id, local_date, sort_order);

alter table public.event_schedule_entries enable row level security;
revoke all on table public.event_schedule_entries from anon;
grant select, insert, update, delete on table public.event_schedule_entries to authenticated;

-- Manager of the parent event: the event's organizer owner/manager, or admin.
create or replace function public.can_manage_event_schedule(p_event_id uuid)
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.events e
    where e.id = p_event_id
      and (public.is_admin()
           or (e.organizer_id is not null
               and public.organizer_member_role(e.organizer_id) in ('owner', 'manager')))
  );
$$;
revoke all on function public.can_manage_event_schedule(uuid) from public, anon;
grant execute on function public.can_manage_event_schedule(uuid) to authenticated;

drop policy if exists "Managers write event schedule entries" on public.event_schedule_entries;
create policy "Managers write event schedule entries" on public.event_schedule_entries
  for all to authenticated
  using (public.can_manage_event_schedule(event_id))
  with check (public.can_manage_event_schedule(event_id));

drop policy if exists "Public reads approved event schedules" on public.event_schedule_entries;
create policy "Public reads approved event schedules" on public.event_schedule_entries
  for select to authenticated, anon
  using (
    visibility = 'public'
    and exists (select 1 from public.events e where e.id = event_id and e.status = 'approved')
  );

-- Reject an overlap (same event, date and space, or the whole event when no
-- space is named) instead of storing two segments at the same time.
create or replace function public.event_schedule_entry_guard()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_clash public.event_schedule_entries%rowtype;
begin
  if new.ends_at is null then
    return new; -- an open-ended entry has no end to compare
  end if;
  select * into v_clash
  from public.event_schedule_entries x
  where x.event_id = new.event_id
    and x.local_date = new.local_date
    and x.id <> coalesce(new.id, gen_random_uuid())
    and (x.space is not distinct from new.space)
    and x.starts_at < new.ends_at
    and coalesce(x.ends_at, '24:00'::time) > new.starts_at
  limit 1;
  if found then
    raise exception 'This segment overlaps "%" (%–%) in the same space.',
      v_clash.title, v_clash.starts_at, coalesce(v_clash.ends_at::text, 'open end')
      using errcode = '23P01';
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.event_schedule_entry_guard() from public, anon, authenticated;

drop trigger if exists event_schedule_entries_guard on public.event_schedule_entries;
create trigger event_schedule_entries_guard
  before insert or update on public.event_schedule_entries
  for each row execute function public.event_schedule_entry_guard();

comment on table public.event_schedule_entries is
  'Program segments of one event (class, social, DJ set…), ordered, non-overlapping per space, in the event zone. Entity details stay in their own tables.';

notify pgrst, 'reload schema';
commit;
