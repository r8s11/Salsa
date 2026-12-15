-- Organizer-managed ticket types for one event.
-- Money is stored as integer minor units with an explicit 3-letter currency.
-- All access goes through the organizer RPCs below; the table has no client grants.

create table if not exists public.event_ticket_types (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  description text,
  price_cents integer not null default 0,
  currency text not null default 'USD',
  quantity_limit integer,
  min_per_order integer not null default 1,
  max_per_order integer not null default 10,
  sales_start_at timestamptz,
  sales_end_at timestamptz,
  visibility text not null default 'public',
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_ticket_types_name_check
    check (char_length(btrim(name)) between 1 and 120),
  constraint event_ticket_types_description_check
    check (description is null or char_length(description) <= 2000),
  constraint event_ticket_types_price_check
    check (price_cents >= 0),
  constraint event_ticket_types_currency_check
    check (currency ~ '^[A-Z]{3}$'),
  constraint event_ticket_types_quantity_limit_check
    check (quantity_limit is null or quantity_limit >= 1),
  constraint event_ticket_types_min_per_order_check
    check (min_per_order >= 1),
  constraint event_ticket_types_max_per_order_check
    check (max_per_order >= 1),
  constraint event_ticket_types_order_range_check
    check (max_per_order >= min_per_order),
  constraint event_ticket_types_quantity_min_check
    check (quantity_limit is null or quantity_limit >= min_per_order),
  constraint event_ticket_types_sales_window_check
    check (sales_end_at is null or sales_start_at is null or sales_end_at > sales_start_at),
  constraint event_ticket_types_visibility_check
    check (visibility in ('public', 'hidden'))
);

create index if not exists event_ticket_types_event_id_idx
  on public.event_ticket_types (event_id, created_at);

alter table public.event_ticket_types enable row level security;
revoke all on table public.event_ticket_types from public, anon, authenticated;

comment on table public.event_ticket_types is
  'Organizer-managed ticket types for an event. Read and write through the organizer_ticket_type RPCs.';

drop trigger if exists event_ticket_types_set_updated_at on public.event_ticket_types;
create trigger event_ticket_types_set_updated_at
  before update on public.event_ticket_types
  for each row execute function public.set_updated_at();

-- Shared event ownership check: active platform admin, or an active owner or
-- manager of the event's active organizer. Editors keep read-only host access
-- and cannot manage ticket types.
create or replace function public.assert_event_ticket_manager(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_role text;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if not public.account_is_active(auth.uid()) then
    raise exception 'account is not active' using errcode = '42501';
  end if;

  select e.* into v_event from public.events e where e.id = p_event_id;
  if v_event.id is null then
    raise exception 'event not found' using errcode = 'P0002';
  end if;

  if not public.is_admin() then
    if v_event.organizer_id is null then
      raise exception 'event is not organizer-owned' using errcode = '42501';
    end if;
    if not exists (
      select 1 from public.organizers o
       where o.id = v_event.organizer_id
         and o.status = 'active'
    ) then
      raise exception 'organizer is not active' using errcode = '42501';
    end if;
    v_role := public.organizer_member_role(v_event.organizer_id);
    if v_role is null or v_role not in ('owner', 'manager') then
      raise exception 'active owner or manager membership required' using errcode = '42501';
    end if;
  end if;
end;
$$;

-- Validates and merges a ticket-type payload over an existing row (or defaults
-- for create). Kept internal so create and update enforce identical rules.
create or replace function public.validate_event_ticket_type_payload(
  p_payload jsonb,
  p_existing public.event_ticket_types
)
returns public.event_ticket_types
language plpgsql
set search_path = public
as $$
declare
  v_row public.event_ticket_types;
  v_allowed constant text[] := array[
    'name', 'description', 'price_cents', 'currency', 'quantity_limit',
    'min_per_order', 'max_per_order', 'sales_start_at', 'sales_end_at',
    'visibility', 'is_active'
  ];
  v_keys text[];
  v_bad text[];
  v_num numeric;
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'payload must be an object' using errcode = '22023';
  end if;

  select array_agg(k) into v_keys from jsonb_object_keys(p_payload) as k;
  select array_agg(k order by k) into v_bad
    from unnest(v_keys) as keys(k)
   where not (k = any(v_allowed));
  if v_bad is not null and cardinality(v_bad) > 0 then
    raise exception 'field not allowed: %', v_bad using errcode = '22023';
  end if;

  if p_existing.id is null then
    v_row.name := '';
    v_row.description := null;
    v_row.price_cents := 0;
    v_row.currency := 'USD';
    v_row.quantity_limit := null;
    v_row.min_per_order := 1;
    v_row.max_per_order := 10;
    v_row.sales_start_at := null;
    v_row.sales_end_at := null;
    v_row.visibility := 'public';
    v_row.is_active := true;
  else
    v_row := p_existing;
  end if;

  if p_payload ? 'name' then
    if jsonb_typeof(p_payload -> 'name') <> 'string' then
      raise exception 'name must be text' using errcode = '22023';
    end if;
    v_row.name := btrim(p_payload ->> 'name');
  end if;
  if v_row.name is null or v_row.name = '' then
    raise exception 'ticket type name is required' using errcode = '22023';
  end if;
  if char_length(v_row.name) > 120 then
    raise exception 'ticket type name is too long' using errcode = '22023';
  end if;

  if p_payload ? 'description' then
    if jsonb_typeof(p_payload -> 'description') = 'null' then
      v_row.description := null;
    elsif jsonb_typeof(p_payload -> 'description') <> 'string' then
      raise exception 'description must be text' using errcode = '22023';
    else
      v_row.description := nullif(btrim(p_payload ->> 'description'), '');
    end if;
  end if;
  if v_row.description is not null and char_length(v_row.description) > 2000 then
    raise exception 'description is too long' using errcode = '22023';
  end if;

  if p_payload ? 'price_cents' then
    if jsonb_typeof(p_payload -> 'price_cents') <> 'number' then
      raise exception 'price_cents must be a non-negative whole number' using errcode = '22023';
    end if;
    v_num := (p_payload ->> 'price_cents')::numeric;
    if v_num < 0 or v_num <> trunc(v_num) or v_num > 100000000 then
      raise exception 'price_cents must be a non-negative whole number' using errcode = '22023';
    end if;
    v_row.price_cents := v_num::integer;
  end if;

  if p_payload ? 'currency' then
    if jsonb_typeof(p_payload -> 'currency') <> 'string' then
      raise exception 'currency must be a 3-letter code' using errcode = '22023';
    end if;
    v_row.currency := upper(btrim(p_payload ->> 'currency'));
  end if;
  if v_row.currency is null or v_row.currency !~ '^[A-Z]{3}$' then
    raise exception 'currency must be a 3-letter code' using errcode = '22023';
  end if;

  if p_payload ? 'quantity_limit' then
    if jsonb_typeof(p_payload -> 'quantity_limit') = 'null' then
      v_row.quantity_limit := null;
    elsif jsonb_typeof(p_payload -> 'quantity_limit') <> 'number' then
      raise exception 'quantity_limit must be null or a positive whole number' using errcode = '22023';
    else
      v_num := (p_payload ->> 'quantity_limit')::numeric;
      if v_num < 1 or v_num <> trunc(v_num) or v_num > 1000000 then
        raise exception 'quantity_limit must be null or a positive whole number' using errcode = '22023';
      end if;
      v_row.quantity_limit := v_num::integer;
    end if;
  end if;

  if p_payload ? 'min_per_order' then
    if jsonb_typeof(p_payload -> 'min_per_order') <> 'number' then
      raise exception 'min_per_order must be a positive whole number' using errcode = '22023';
    end if;
    v_num := (p_payload ->> 'min_per_order')::numeric;
    if v_num < 1 or v_num <> trunc(v_num) or v_num > 1000 then
      raise exception 'min_per_order must be a positive whole number' using errcode = '22023';
    end if;
    v_row.min_per_order := v_num::integer;
  end if;

  if p_payload ? 'max_per_order' then
    if jsonb_typeof(p_payload -> 'max_per_order') <> 'number' then
      raise exception 'max_per_order must be a positive whole number' using errcode = '22023';
    end if;
    v_num := (p_payload ->> 'max_per_order')::numeric;
    if v_num < 1 or v_num <> trunc(v_num) or v_num > 1000 then
      raise exception 'max_per_order must be a positive whole number' using errcode = '22023';
    end if;
    v_row.max_per_order := v_num::integer;
  end if;

  if v_row.max_per_order < v_row.min_per_order then
    raise exception 'max_per_order must be greater than or equal to min_per_order' using errcode = '22023';
  end if;
  if v_row.quantity_limit is not null and v_row.quantity_limit < v_row.min_per_order then
    raise exception 'quantity_limit must be greater than or equal to min_per_order' using errcode = '22023';
  end if;

  if p_payload ? 'sales_start_at' then
    if jsonb_typeof(p_payload -> 'sales_start_at') = 'null'
       or btrim(coalesce(p_payload ->> 'sales_start_at', '')) = '' then
      v_row.sales_start_at := null;
    elsif jsonb_typeof(p_payload -> 'sales_start_at') <> 'string' then
      raise exception 'sales_start_at must be a timestamp' using errcode = '22023';
    else
      begin
        v_row.sales_start_at := (p_payload ->> 'sales_start_at')::timestamptz;
      exception when others then
        raise exception 'sales_start_at must be a valid timestamp' using errcode = '22023';
      end;
    end if;
  end if;

  if p_payload ? 'sales_end_at' then
    if jsonb_typeof(p_payload -> 'sales_end_at') = 'null'
       or btrim(coalesce(p_payload ->> 'sales_end_at', '')) = '' then
      v_row.sales_end_at := null;
    elsif jsonb_typeof(p_payload -> 'sales_end_at') <> 'string' then
      raise exception 'sales_end_at must be a timestamp' using errcode = '22023';
    else
      begin
        v_row.sales_end_at := (p_payload ->> 'sales_end_at')::timestamptz;
      exception when others then
        raise exception 'sales_end_at must be a valid timestamp' using errcode = '22023';
      end;
    end if;
  end if;

  if v_row.sales_start_at is not null and v_row.sales_end_at is not null
     and v_row.sales_end_at <= v_row.sales_start_at then
    raise exception 'sales_end_at must be after sales_start_at' using errcode = '22023';
  end if;

  if p_payload ? 'visibility' then
    if jsonb_typeof(p_payload -> 'visibility') <> 'string' then
      raise exception 'visibility must be public or hidden' using errcode = '22023';
    end if;
    v_row.visibility := btrim(p_payload ->> 'visibility');
  end if;
  if v_row.visibility is null or v_row.visibility not in ('public', 'hidden') then
    raise exception 'visibility must be public or hidden' using errcode = '22023';
  end if;

  if p_payload ? 'is_active' then
    if jsonb_typeof(p_payload -> 'is_active') <> 'boolean' then
      raise exception 'is_active must be a boolean' using errcode = '22023';
    end if;
    v_row.is_active := (p_payload ->> 'is_active')::boolean;
  end if;

  return v_row;
end;
$$;

revoke execute on function public.assert_event_ticket_manager(uuid) from public, anon, authenticated;
revoke execute on function public.validate_event_ticket_type_payload(jsonb, public.event_ticket_types) from public, anon, authenticated;

create or replace function public.organizer_list_ticket_types(p_event_id uuid)
returns setof public.event_ticket_types
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.assert_event_ticket_manager(p_event_id);
  return query
    select t.*
      from public.event_ticket_types t
     where t.event_id = p_event_id
     order by t.is_active desc, t.created_at asc, t.id asc;
end;
$$;

create or replace function public.organizer_create_ticket_type(p_event_id uuid, p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.event_ticket_types;
begin
  perform public.assert_event_ticket_manager(p_event_id);
  v_row := public.validate_event_ticket_type_payload(p_payload, null::public.event_ticket_types);
  insert into public.event_ticket_types (
    event_id, name, description, price_cents, currency, quantity_limit,
    min_per_order, max_per_order, sales_start_at, sales_end_at, visibility,
    is_active, created_by
  ) values (
    p_event_id, v_row.name, v_row.description, v_row.price_cents, v_row.currency,
    v_row.quantity_limit, v_row.min_per_order, v_row.max_per_order,
    v_row.sales_start_at, v_row.sales_end_at, v_row.visibility, v_row.is_active,
    auth.uid()
  )
  returning * into v_row;
  return v_row.id;
end;
$$;

create or replace function public.organizer_update_ticket_type(p_ticket_type_id uuid, p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.event_ticket_types;
  v_row public.event_ticket_types;
begin
  select t.* into v_existing
    from public.event_ticket_types t
   where t.id = p_ticket_type_id
   for update;
  if v_existing.id is null then
    raise exception 'ticket type not found' using errcode = 'P0002';
  end if;
  perform public.assert_event_ticket_manager(v_existing.event_id);
  if p_payload is null or p_payload = '{}'::jsonb then
    raise exception 'nothing to update' using errcode = '22023';
  end if;

  v_row := public.validate_event_ticket_type_payload(p_payload, v_existing);
  update public.event_ticket_types t set
    name = v_row.name,
    description = v_row.description,
    price_cents = v_row.price_cents,
    currency = v_row.currency,
    quantity_limit = v_row.quantity_limit,
    min_per_order = v_row.min_per_order,
    max_per_order = v_row.max_per_order,
    sales_start_at = v_row.sales_start_at,
    sales_end_at = v_row.sales_end_at,
    visibility = v_row.visibility,
    is_active = v_row.is_active,
    updated_at = now()
  where t.id = v_existing.id;
  return v_existing.id;
end;
$$;

create or replace function public.organizer_set_ticket_type_active(
  p_ticket_type_id uuid,
  p_is_active boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.event_ticket_types;
begin
  if p_is_active is null then
    raise exception 'p_is_active is required' using errcode = '22023';
  end if;
  select t.* into v_existing
    from public.event_ticket_types t
   where t.id = p_ticket_type_id
   for update;
  if v_existing.id is null then
    raise exception 'ticket type not found' using errcode = 'P0002';
  end if;
  perform public.assert_event_ticket_manager(v_existing.event_id);

  update public.event_ticket_types t set
    is_active = p_is_active,
    updated_at = now()
  where t.id = v_existing.id;
  return v_existing.id;
end;
$$;

revoke execute on function public.organizer_list_ticket_types(uuid) from public, anon;
revoke execute on function public.organizer_create_ticket_type(uuid, jsonb) from public, anon;
revoke execute on function public.organizer_update_ticket_type(uuid, jsonb) from public, anon;
revoke execute on function public.organizer_set_ticket_type_active(uuid, boolean) from public, anon;
grant execute on function public.organizer_list_ticket_types(uuid) to authenticated;
grant execute on function public.organizer_create_ticket_type(uuid, jsonb) to authenticated;
grant execute on function public.organizer_update_ticket_type(uuid, jsonb) to authenticated;
grant execute on function public.organizer_set_ticket_type_active(uuid, boolean) to authenticated;
