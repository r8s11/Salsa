-- Production-only history row 20261007004951 (school_instructor_entity_relationship), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: none; this change exists only in production.
-- Statements as recorded by production (1). Archive only: do not run.

create table if not exists public.school_instructors (
  school_id uuid not null references public.schools(id) on delete cascade,
  instructor_id uuid not null references public.instructors(id) on delete cascade,
  relationship_type text not null default 'instructor'
    check (relationship_type in ('instructor','owner','director','guest')),
  created_at timestamptz not null default now(),
  primary key (school_id, instructor_id)
);
create index if not exists school_instructors_instructor_id_idx on public.school_instructors(instructor_id);
alter table public.school_instructors enable row level security;
revoke all on public.school_instructors from public, anon, authenticated;
grant select, insert, update, delete on public.school_instructors to authenticated;
create policy "Admins manage school instructors" on public.school_instructors
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "Moderators read school instructors" on public.school_instructors
  for select to authenticated using ((select public.is_moderator()));
