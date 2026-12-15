-- Workshop and class details on schedule entries (session 561).
--
-- A segment can be a workshop or class, which needs more than a title: the
-- dance style, the skill level, who teaches it and how long it runs. Rather
-- than copying names, the entry references the existing canonical records:
--
--   * dance_style_id / level_term_id point at taxonomy terms (one shared
--     vocabulary with the event's own styles, session 504);
--   * instructors are linked by instructor id in a join table, so the same
--     person is not stored as a free-text name twice.
-- Duration is already `starts_at`–`ends_at` on the entry.

begin;

alter table public.event_schedule_entries
  add column if not exists dance_style_id uuid references public.taxonomy_terms (id) on delete set null,
  add column if not exists level_term_id uuid references public.taxonomy_terms (id) on delete set null;

create table if not exists public.event_schedule_entry_instructors (
  entry_id      uuid not null references public.event_schedule_entries (id) on delete cascade,
  instructor_id uuid not null references public.instructors (id) on delete restrict,
  position      integer not null default 0,
  primary key (entry_id, instructor_id)
);
create index if not exists event_schedule_entry_instructors_instructor_idx
  on public.event_schedule_entry_instructors (instructor_id, entry_id);

alter table public.event_schedule_entry_instructors enable row level security;
revoke all on table public.event_schedule_entry_instructors from anon;
grant select, insert, update, delete on table public.event_schedule_entry_instructors to authenticated;

-- Same rule as the entry: whoever may edit the event's programming.
drop policy if exists "Managers write schedule entry instructors" on public.event_schedule_entry_instructors;
create policy "Managers write schedule entry instructors" on public.event_schedule_entry_instructors
  for all to authenticated
  using (exists (select 1 from public.event_schedule_entries s where s.id = entry_id and public.can_manage_event_schedule(s.event_id)))
  with check (exists (select 1 from public.event_schedule_entries s where s.id = entry_id and public.can_manage_event_schedule(s.event_id)));

drop policy if exists "Public reads approved schedule entry instructors" on public.event_schedule_entry_instructors;
create policy "Public reads approved schedule entry instructors" on public.event_schedule_entry_instructors
  for select to authenticated, anon
  using (exists (
    select 1 from public.event_schedule_entries s
    join public.events e on e.id = s.event_id
    where s.id = entry_id and s.visibility = 'public' and e.status = 'approved'
  ));

comment on column public.event_schedule_entries.dance_style_id is
  'Taxonomy dance style of this segment (shared with the event''s styles).';
comment on column public.event_schedule_entries.level_term_id is
  'Taxonomy level attribute (Beginner-Friendly, Intermediate, Advanced) of this segment.';
comment on table public.event_schedule_entry_instructors is
  'Canonical instructors teaching one schedule segment, ordered; no free-text names.';

notify pgrst, 'reload schema';
commit;
