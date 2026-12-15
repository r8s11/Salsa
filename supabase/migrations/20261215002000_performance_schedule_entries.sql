-- Performers on schedule entries (session 562).
--
-- A DJ set, a musical set or a dance performance is a schedule segment
-- (event_schedule_entries, session 559) with performers. Rather than a second
-- performance table, this links performers to the segment by canonical id, so
-- one person can hold several timed appearances in one event and the same
-- appearance is readable from the event's schedule:
--
--   role 'dj'         -> public.djs
--   role 'artist'     -> public.artists
--   role 'instructor' -> public.instructors  (a dance performance)
--
-- The event-level credits (event_djs, event_credits, session 543) stay the
-- record for who is ON the event; this records WHEN each set happens.

begin;

create table if not exists public.event_schedule_entry_performers (
  entry_id    uuid not null references public.event_schedule_entries (id) on delete cascade,
  role        text not null check (role in ('dj', 'artist', 'instructor')),
  performer_id uuid not null,
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  primary key (entry_id, role, performer_id)
);
create index if not exists event_schedule_entry_performers_performer_idx
  on public.event_schedule_entry_performers (role, performer_id);

-- One row points at exactly one of the three tables, checked by the trigger
-- below (a polymorphic reference cannot carry three foreign keys).
create or replace function public.event_schedule_entry_performer_check()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if not (case new.role
    when 'dj' then exists (select 1 from public.djs d where d.id = new.performer_id)
    when 'artist' then exists (select 1 from public.artists a where a.id = new.performer_id)
    when 'instructor' then exists (select 1 from public.instructors i where i.id = new.performer_id)
    else false end) then
    raise exception 'Performer not found for role %.', new.role using errcode = 'P0002';
  end if;
  return new;
end $$;
revoke all on function public.event_schedule_entry_performer_check() from public, anon, authenticated;

drop trigger if exists event_schedule_entry_performers_check on public.event_schedule_entry_performers;
create trigger event_schedule_entry_performers_check
  before insert or update on public.event_schedule_entry_performers
  for each row execute function public.event_schedule_entry_performer_check();

alter table public.event_schedule_entry_performers enable row level security;
revoke all on table public.event_schedule_entry_performers from anon;
grant select, insert, update, delete on table public.event_schedule_entry_performers to authenticated;

drop policy if exists "Managers write schedule entry performers" on public.event_schedule_entry_performers;
create policy "Managers write schedule entry performers" on public.event_schedule_entry_performers
  for all to authenticated
  using (exists (select 1 from public.event_schedule_entries s where s.id = entry_id and public.can_manage_event_schedule(s.event_id)))
  with check (exists (select 1 from public.event_schedule_entries s where s.id = entry_id and public.can_manage_event_schedule(s.event_id)));

drop policy if exists "Public reads approved schedule entry performers" on public.event_schedule_entry_performers;
create policy "Public reads approved schedule entry performers" on public.event_schedule_entry_performers
  for select to authenticated, anon
  using (exists (
    select 1 from public.event_schedule_entries s
    join public.events e on e.id = s.event_id
    where s.id = entry_id and s.visibility = 'public' and e.status = 'approved'
  ));

comment on table public.event_schedule_entry_performers is
  'Canonical performers (dj, artist, instructor) of one timed schedule segment, ordered; a person may appear in several segments.';

notify pgrst, 'reload schema';
commit;
