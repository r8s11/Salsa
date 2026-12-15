-- Protect organizer event edits against conflicting concurrent updates
-- (session 525).
--
-- Two tabs or two people editing the same event: without a check, the last
-- save silently overwrites the other's work. `organizer_update_event` now
-- takes the `updated_at` the editor loaded (`p_expected_updated_at`): when the
-- stored row is newer, the call raises a conflict instead of overwriting.
--
-- The check is on the server, in the same locked row the update uses, so it
-- cannot be bypassed by the client. Passing null keeps the old behavior for
-- callers that have no version (a fresh create flow, scripts).
--
-- Re-declared in full because a parameter cannot be added with
-- create-or-replace; the body is the current definition plus the guard.

begin;

drop function if exists public.organizer_update_event(uuid, jsonb);

create function public.organizer_update_event(
  p_event_id uuid,
  p_payload jsonb,
  p_expected_updated_at timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event    public.events%rowtype;
  v_role     text;
  v_keys     text[];
  v_bad      text[];
  v_allowed  constant text[] := array[
    'title','description','event_type','city','event_date','event_time',
    'location','address','price_type','price_amount','rsvp_link','recurrence',
    'contact_email','contact_instagram','contact_website','image_url','host',
    'dance_styles'
  ];
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if not public.account_is_active(auth.uid()) then
    raise exception 'account is not active' using errcode = '42501';
  end if;
  if p_payload is null or p_payload = '{}'::jsonb then
    raise exception 'nothing to update' using errcode = '22023';
  end if;
  if p_payload ? 'title' and nullif(btrim(p_payload ->> 'title'), '') is null then
    raise exception 'title must not be empty' using errcode = '22023';
  end if;

  select array_agg(k) into v_keys from jsonb_object_keys(p_payload) as k;
  select array_agg(k order by k)
    into v_bad
    from unnest(v_keys) as keys(k)
   where not (k = any(v_allowed));
  if v_bad is not null and cardinality(v_bad) > 0 then
    raise exception 'field not editable by organizers: %', v_bad using errcode = '42501';
  end if;

  select * into v_event from public.events where id = p_event_id for update;
  if v_event.id is null then
    raise exception 'event not found' using errcode = 'P0002';
  end if;

  -- The editor loaded this version; a newer row means someone else saved
  -- first. Refuse rather than overwrite their work.
  if p_expected_updated_at is not null and v_event.updated_at is distinct from p_expected_updated_at then
    raise exception 'This event was changed in another tab or by someone else. Reload it to see the latest version, then reapply your edits.'
      using errcode = '40001';
  end if;

  if not public.is_admin() then
    if v_event.organizer_id is null then
      raise exception 'event is not organizer-owned' using errcode = '42501';
    end if;
    if not exists (
      select 1 from public.organizers
       where id = v_event.organizer_id
         and status = 'active'
    ) then
      raise exception 'organizer is not active' using errcode = '42501';
    end if;
    v_role := public.organizer_member_role(v_event.organizer_id);
    if v_role is null or v_role not in ('owner', 'manager') then
      raise exception 'active owner or manager membership required' using errcode = '42501';
    end if;
  else
    v_role := 'platform';
  end if;

  update public.events e set
    title              = case when p_payload ? 'title'              then p_payload ->> 'title'              else e.title              end,
    description        = case when p_payload ? 'description'        then p_payload ->> 'description'        else e.description        end,
    event_type         = case when p_payload ? 'event_type'         then p_payload ->> 'event_type'         else e.event_type         end,
    city               = case when p_payload ? 'city'               then p_payload ->> 'city'               else e.city               end,
    event_date         = case when p_payload ? 'event_date'         then (p_payload ->> 'event_date')::timestamptz else e.event_date   end,
    event_time         = case when p_payload ? 'event_time'         then p_payload ->> 'event_time'         else e.event_time         end,
    location           = case when p_payload ? 'location'           then p_payload ->> 'location'           else e.location           end,
    address            = case when p_payload ? 'address'            then p_payload ->> 'address'            else e.address            end,
    price_type         = case when p_payload ? 'price_type'         then p_payload ->> 'price_type'         else e.price_type         end,
    price_amount       = case when p_payload ? 'price_amount'       then (p_payload ->> 'price_amount')::numeric  else e.price_amount  end,
    rsvp_link          = case when p_payload ? 'rsvp_link'          then p_payload ->> 'rsvp_link'          else e.rsvp_link          end,
    recurrence         = case when p_payload ? 'recurrence'         then p_payload ->> 'recurrence'         else e.recurrence         end,
    contact_email      = case when p_payload ? 'contact_email'      then p_payload ->> 'contact_email'      else e.contact_email      end,
    contact_instagram  = case when p_payload ? 'contact_instagram'  then p_payload ->> 'contact_instagram'  else e.contact_instagram  end,
    contact_website    = case when p_payload ? 'contact_website'    then p_payload ->> 'contact_website'    else e.contact_website    end,
    image_url          = case when p_payload ? 'image_url'          then p_payload ->> 'image_url'          else e.image_url          end,
    host               = case when p_payload ? 'host'               then p_payload ->> 'host'               else e.host               end,
    dance_styles       = case when p_payload ? 'dance_styles'
                              then (select coalesce(array_agg(x), '{}')
                                      from jsonb_array_elements_text(p_payload -> 'dance_styles') as x)
                              else e.dance_styles end
   where e.id = p_event_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'event.organizer_updated', 'event', p_event_id,
          jsonb_build_object(
            'organizer_id', v_event.organizer_id,
            'member_role', v_role,
            'fields', v_keys,
            'expected_updated_at', p_expected_updated_at
          ));
end;
$$;

revoke execute on function public.organizer_update_event(uuid, jsonb, timestamptz) from public, anon;
grant  execute on function public.organizer_update_event(uuid, jsonb, timestamptz) to authenticated;

notify pgrst, 'reload schema';
commit;
