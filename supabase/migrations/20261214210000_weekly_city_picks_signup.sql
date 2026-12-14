-- Session 289: double opt-in signup for one city's weekly picks.
-- The existing worker (member_digest_*) already sends at most one message per
-- week to confirmed members and has a one-click unsubscribe; this migration adds
-- the subscriber table and the signup / confirmation / idempotent RPCs around it.
-- Nothing here sends email. Only a confirmed, unexpired subscriber is ever sent to.
begin;

create table public.city_picks_subscribers (
  id uuid primary key default gen_random_uuid(),
  -- Normalized (trimmed, lowercased) address. The address is the identity so a
  -- repeat signup is idempotent and one person cannot stack cities.
  email text not null,
  city text not null references public.metros(slug) on update cascade,
  confirm_token uuid not null default gen_random_uuid(),
  unsubscribe_token uuid not null default gen_random_uuid(),
  confirmed_at timestamptz,
  expires_at timestamptz not null default clock_timestamp() + interval '7 days',
  last_sent_week date,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  unique (email)
);
-- At most one pending or confirmed row per token; tokens are looked up alone.
create unique index city_picks_confirm_token on public.city_picks_subscribers(confirm_token);
create unique index city_picks_unsubscribe_token on public.city_picks_subscribers(unsubscribe_token);
create index city_picks_confirmed_city on public.city_picks_subscribers(city) where confirmed_at is not null;

alter table public.city_picks_subscribers enable row level security;
revoke all on public.city_picks_subscribers from public, anon, authenticated;
grant all on public.city_picks_subscribers to service_role;

-- Minimal stored data: the address, the city, the two tokens and delivery state.
comment on table public.city_picks_subscribers is
  'One city weekly picks per address. Confirmation row is deleted on unsubscribe; see city_picks_unsubscribe.';

-- Signup. Always reports the same "check your email" answer, whether the address
-- is new, pending or already confirmed, so the form cannot be used to probe who
-- subscribed. A new or still-pending signup refreshes the city and token; a
-- confirmed one keeps its confirmed state and city (it can change city only
-- after unsubscribing) and receives no new confirmation mail.
create function public.city_picks_signup(p_email text, p_city text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare normalized text := lower(btrim(coalesce(p_email, ''))); row public.city_picks_subscribers;
begin
  if normalized !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(normalized) > 254 then
    raise exception 'Enter a valid email address' using errcode = '22023';
  end if;
  if not exists (select 1 from public.metros where slug = p_city) then
    raise exception 'Unknown city' using errcode = '22023';
  end if;
  insert into public.city_picks_subscribers (email, city) values (normalized, p_city)
  on conflict (email) do update set
    city = case when city_picks_subscribers.confirmed_at is null then excluded.city else city_picks_subscribers.city end,
    confirm_token = case when city_picks_subscribers.confirmed_at is null then gen_random_uuid() else city_picks_subscribers.confirm_token end,
    expires_at = case when city_picks_subscribers.confirmed_at is null then clock_timestamp() + interval '7 days' else city_picks_subscribers.expires_at end,
    updated_at = clock_timestamp()
  returning * into row;
  -- The caller's mail step sends a confirmation only for an unconfirmed row.
  return row.confirmed_at is null;
end $$;

-- Confirmation. A repeat click is successful and changes nothing. An expired
-- link does not confirm; the person signs up again for a fresh one.
create function public.city_picks_confirm(p_token uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare row public.city_picks_subscribers;
begin
  update public.city_picks_subscribers set confirmed_at = clock_timestamp(), updated_at = clock_timestamp(),
    expires_at = clock_timestamp()
  where confirm_token = p_token and confirmed_at is null and expires_at > clock_timestamp()
  returning * into row;
  if found then return true; end if;
  -- Replay of an already-confirmed token: still true, still one row.
  return exists (select 1 from public.city_picks_subscribers where confirm_token = p_token and confirmed_at is not null);
end $$;

-- One-click unsubscribe: deletes the row so no further picks are sent and the
-- stored address is gone. Unknown and replayed tokens reveal nothing and return true.
create function public.city_picks_unsubscribe(p_token uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_token is null then return false; end if;
  delete from public.city_picks_subscribers where unsubscribe_token = p_token;
  return true;
end $$;

-- The weekly sender asks this before sending: only a confirmed, unexpired
-- subscriber for that address and city, at most once per week.
create function public.city_picks_allowed(p_email text, p_city text, p_week_start date)
returns boolean language sql security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.city_picks_subscribers s
    where s.email = lower(btrim(p_email)) and s.city = p_city
      and s.confirmed_at is not null and s.confirmed_at < clock_timestamp() - interval '1 minute'
      and (s.last_sent_week is null or s.last_sent_week < p_week_start))
$$;

create function public.city_picks_mark_sent(p_email text, p_city text, p_week_start date)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.city_picks_subscribers set last_sent_week = p_week_start, updated_at = clock_timestamp()
  where email = lower(btrim(p_email)) and city = p_city and confirmed_at is not null
    and (last_sent_week is null or last_sent_week < p_week_start);
  return found;
end $$;

revoke all on function public.city_picks_signup(text,text), public.city_picks_confirm(uuid),
  public.city_picks_unsubscribe(uuid), public.city_picks_allowed(text,text,date),
  public.city_picks_mark_sent(text,text,date) from public;
grant execute on function public.city_picks_signup(text,text), public.city_picks_confirm(uuid),
  public.city_picks_unsubscribe(uuid) to anon, authenticated;
grant execute on function public.city_picks_allowed(text,text,date),
  public.city_picks_mark_sent(text,text,date) to service_role;

notify pgrst, 'reload schema';
commit;
