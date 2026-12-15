-- Rooms, stages and spaces as records (session 563).
--
-- A multi-room event (a studio with two rooms, a venue with a main stage and
-- a lounge) needs each schedule entry to point at a real space, not a typed
-- string that can be spelled two ways. The approved design (496/558) names an
-- optional `schedule_spaces` table; this adds it per event and lets an entry
-- reference one.
--
-- The existing free-text `space` column stays (older rows, and an entry may
-- name a space before it is recorded); a row with both keeps them in step
-- through a trigger. Overlap is already checked per space on the entry.

begin;

create table if not exists public.event_spaces (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 80),
  kind        text not null default 'room' check (kind in ('room', 'stage', 'studio', 'outdoor', 'other')),
  capacity    integer check (capacity is null or capacity > 0),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  -- One name per event: "Main Stage" twice would split a track in two.
  unique (event_id, name)
);
create index if not exists event_spaces_event_idx on public.event_spaces (event_id, sort_order);

alter table public.event_schedule_entries
  add column if not exists space_id uuid references public.event_spaces (id) on delete set null;

alter table public.event_spaces enable row level security;
revoke all on table public.event_spaces from anon;
grant select, insert, update, delete on table public.event_spaces to authenticated;

drop policy if exists "Managers write event spaces" on public.event_spaces;
create policy "Managers write event spaces" on public.event_spaces
  for all to authenticated
  using (public.can_manage_event_schedule(event_id))
  with check (public.can_manage_event_schedule(event_id));

drop policy if exists "Public reads approved event spaces" on public.event_spaces;
create policy "Public reads approved event spaces" on public.event_spaces
  for select to authenticated, anon
  using (exists (select 1 from public.events e where e.id = event_id and e.status = 'approved'));

-- An entry's space must belong to its own event, and its text name follows the
-- record so the two views of the same fact never disagree.
create or replace function public.event_schedule_entry_space_guard()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_name text;
  v_event uuid;
begin
  if new.space_id is not null then
    select s.name, s.event_id into v_name, v_event from public.event_spaces s where s.id = new.space_id;
    if v_event is null then
      raise exception 'Space not found.' using errcode = 'P0002';
    end if;
    if v_event <> new.event_id then
      raise exception 'That space belongs to another event.' using errcode = '22023';
    end if;
    new.space := v_name;
  end if;
  return new;
end $$;
revoke all on function public.event_schedule_entry_space_guard() from public, anon, authenticated;

drop trigger if exists event_schedule_entries_space_guard on public.event_schedule_entries;
create trigger event_schedule_entries_space_guard
  before insert or update of space_id, space on public.event_schedule_entries
  for each row execute function public.event_schedule_entry_space_guard();

comment on table public.event_spaces is
  'Rooms, stages and studios of one event, as records; schedule entries reference one so tracks are stable.';

notify pgrst, 'reload schema';
commit;
