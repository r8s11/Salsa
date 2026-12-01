-- The caller's own profile must not make their current username read as taken.
-- SECURITY DEFINER: profiles RLS lets a member read only their own row, so an
-- invoker-rights check could never see another member's username. It still
-- returns only a boolean.
create or replace function public.check_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select not exists (
    select 1 from public.profiles
    where lower(username) = lower(btrim(p_username))
      and id is distinct from auth.uid()
  );
$$;

revoke execute on function public.check_username_available(text) from public, anon;
grant  execute on function public.check_username_available(text) to authenticated;
