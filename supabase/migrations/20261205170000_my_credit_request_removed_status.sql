begin;

-- A self-request keeps its historical decision, but an approved request whose
-- credit the representative later removed must not read as a current credit.
-- The request row stays the record; the status is derived from current state.
create or replace function public.my_event_credit_requests()
returns table (id uuid, event_id uuid, event_title text, event_date timestamptz, role text,
               listing_kind text, listing_id uuid, status text, created_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select r.id, r.event_id, e.title, e.event_date, r.role, r.listing_kind, r.listing_id,
         case
           when r.status = 'approved' and r.listing_id is not null
            and not public.event_credit_is_listed(r.event_id, r.role, r.listing_kind, r.listing_id)
           then 'removed'
           else r.status
         end,
         r.created_at
    from public.event_credit_requests r
    join public.events e on e.id = r.event_id
   where r.requested_by = auth.uid()
   order by r.created_at desc
   limit 200;
$$;

revoke all on function public.my_event_credit_requests() from public, anon, authenticated;
grant execute on function public.my_event_credit_requests() to authenticated;

notify pgrst, 'reload schema';

commit;