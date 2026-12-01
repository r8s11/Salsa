-- admin_organizer_request_counts() exists in production via supabase/reconcile-prod-schema.sql
-- but in no migration, so local databases 404 on it. Same definition and grants; no-op on production.
create or replace function public.admin_organizer_request_counts()
returns table (id uuid)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'admin role required' using errcode = '42501'; end if;
  return query select r.id from public.organizer_requests r where r.status = 'pending';
end;
$$;

revoke execute on function public.admin_organizer_request_counts() from public, anon;
grant  execute on function public.admin_organizer_request_counts() to authenticated;
