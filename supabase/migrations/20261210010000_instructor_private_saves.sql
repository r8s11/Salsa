-- Phase 10, session 120: members save instructors privately.
-- Saves belong to the account: archiving the instructor hides them (the RPCs
-- read only active public instructors), a hard delete cascades, and deleting
-- the member's account cascades through profiles.
-- One generic error for unknown or archived instructors; never reveal whether
-- an instructor exists to a caller who can't save it.
begin;

create table public.instructor_saves (
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (instructor_id, user_id)
);
create index instructor_saves_user_idx on public.instructor_saves (user_id, created_at desc);
create index instructor_saves_instructor_idx on public.instructor_saves (instructor_id, created_at desc);

alter table public.instructor_saves enable row level security;
revoke all on table public.instructor_saves from public, anon, authenticated;

-- Save an active public instructor for the signed-in member. Idempotent.
create function public.save_instructor(p_instructor_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not public.account_is_active(auth.uid()) then
    raise exception 'Sign in to save this instructor.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.public_instructors i where i.id = p_instructor_id
  ) then
    raise exception 'This instructor is not available.' using errcode = 'P0002';
  end if;
  insert into public.instructor_saves (instructor_id, user_id)
  values (p_instructor_id, auth.uid())
  on conflict do nothing;
end $$;

-- Unsave an instructor. Deleting a missing row succeeds.
create function public.unsave_instructor(p_instructor_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to unsave this instructor.' using errcode = '42501';
  end if;
  delete from public.instructor_saves where instructor_id = p_instructor_id and user_id = auth.uid();
end $$;

-- The signed-in member's saved instructors, active public listings only.
create function public.list_saved_instructors(p_limit integer default 24, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Sign in to list saved instructors.' using errcode = '42501';
  end if;
  if coalesce(p_limit, 24) < 1 or coalesce(p_limit, 24) > 50 or coalesce(p_offset, 0) < 0 then
    raise exception 'Invalid page' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', i.id, 'name', i.name, 'slug', i.slug, 'description', i.description,
      'image_url', i.image_url, 'city', i.city, 'state_region', i.state_region,
      'country', i.country, 'metro_slug', i.metro_slug, 'saved_at', s.created_at
    ) order by s.created_at desc, i.name)
    from public.instructor_saves s
    join public.public_instructors i on i.id = s.instructor_id
    where s.user_id = v_uid
    order by s.created_at desc, i.name
    limit least(coalesce(p_limit, 24), 50) offset coalesce(p_offset, 0)
  ), '[]'::jsonb);
end $$;

revoke all on function public.save_instructor(uuid), public.unsave_instructor(uuid),
  public.list_saved_instructors(integer, integer)
from public, anon, authenticated;
grant execute on function public.save_instructor(uuid), public.unsave_instructor(uuid),
  public.list_saved_instructors(integer, integer) to authenticated;

notify pgrst, 'reload schema';
commit;
