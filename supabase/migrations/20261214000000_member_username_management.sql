begin;

-- ALTER takes the profile write lock before backfill. Existing spelling and
-- reserved names are preserved; every existing claim participates immediately.
alter table public.profiles add column username_version integer not null default 0;
revoke update (username, username_version) on public.profiles from public, anon, authenticated;

create table public.member_username_ownership (
  username text primary key check (username collate "C" ~ '^[a-z0-9_]{3,24}$'),
  member_id uuid not null references public.profiles(id) on delete cascade
    deferrable initially deferred
);
create index member_username_ownership_member_idx on public.member_username_ownership(member_id);
alter table public.member_username_ownership enable row level security;
revoke all on table public.member_username_ownership from public, anon, authenticated, service_role;

insert into public.member_username_ownership(username, member_id)
select lower(username collate "C"), id from public.profiles where username is not null;

-- Keep the same reserved vocabulary as src/features/account/model/username.ts.
create function public.member_username_is_reserved(p_username text)
returns boolean
language sql immutable strict
set search_path = ''
as $$
  select p_username in ('admin', 'moderator', 'organizer', 'salsa', 'bachata',
    'salsasegura', 'submit', 'calendar', 'profile', 'account', 'signin', 'auth',
    'api', 'about', 'contact', 'events');
$$;

-- A single unique namespace covers current and historical names. Register the
-- new name in the same statement; the old claim already exists and never moves.
-- The FK is deferred so this also covers a named profile inserted by maintenance.
create function public.claim_profile_username()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.username_version := old.username_version;
    if new.username is not distinct from old.username then
      return new;
    end if;
  else
    new.username_version := 0;
    if new.username is null then
      return new;
    end if;
  end if;

  if new.username is null or btrim(new.username) collate "C" !~ '^[A-Za-z0-9_]{3,24}$' then
    raise exception 'Username must be 3-24 letters, numbers, or underscores.' using errcode = '22023';
  end if;
  new.username := lower(btrim(new.username) collate "C");

  if public.member_username_is_reserved(new.username) and not exists (
    select 1 from public.member_username_ownership o
    where o.username = new.username and o.member_id = new.id
  ) then
    raise exception 'That username is reserved.' using errcode = '22023';
  end if;

  insert into public.member_username_ownership as o(username, member_id)
  values (new.username, new.id)
  on conflict (username) do update set member_id = excluded.member_id
    where o.member_id = excluded.member_id;
  if not found then
    raise exception 'That username is already taken.' using errcode = '23505';
  end if;
  new.username_version := new.username_version + 1;
  return new;
end;
$$;

create trigger profiles_claim_username
before insert or update of username, username_version on public.profiles
for each row execute function public.claim_profile_username();

-- Call only after locking the profile. account_is_active also permits a
-- missing profile by design, so callers must check row existence separately.
create function public.member_username_caller_is_active(p_member_id uuid)
returns boolean
language sql stable
set search_path = ''
as $$
  select public.account_is_active(p_member_id) and exists (
    select 1 from auth.users u where u.id = p_member_id
      and u.deleted_at is null and not u.is_anonymous
  );
$$;

create function public.change_member_username(p_username text, p_expected_version integer)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_current text;
  v_version integer;
  v_username text := btrim(p_username);
begin
  select username, username_version into v_current, v_version
  from public.profiles where id = v_uid for update;
  if not found or not public.member_username_caller_is_active(v_uid) then
    raise exception 'An active member account is required.' using errcode = '42501';
  end if;
  if v_username is null or v_username collate "C" !~ '^[A-Za-z0-9_]{3,24}$'
    or p_expected_version is null or p_expected_version < 0 then
    raise exception 'A valid username and username version are required.' using errcode = '22023';
  end if;
  if v_current is null then
    raise exception 'Assign a username through onboarding first.' using errcode = '22023';
  end if;
  v_username := lower(v_username collate "C");

  -- Identical target is a safe retry even with an old version. All writes
  -- require the original version, including after a rename away and back.
  if v_username <> lower(v_current collate "C") then
    if p_expected_version <> v_version then
      raise exception 'Username changed. Reload before trying again.' using errcode = 'PT409';
    end if;
    update public.profiles set username = v_username where id = v_uid
      returning username, username_version into v_current, v_version;
  end if;
  return jsonb_build_object('username', v_current, 'username_version', v_version);
end;
$$;

create or replace function public.set_onboarding_profile(
  p_display_name text,
  p_username text,
  p_city text,
  p_bio text default null,
  p_avatar_url text default null
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_current text;
  v_username text := nullif(btrim(p_username), '');
  v_display text := nullif(btrim(p_display_name), '');
  v_city text := nullif(btrim(p_city), '');
  v_bio text := nullif(btrim(p_bio), '');
  v_avatar text := nullif(btrim(p_avatar_url), '');
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if v_display is null then
    raise exception 'Display name is required.' using errcode = '22023';
  end if;
  if v_username is null then
    raise exception 'Username is required.' using errcode = '22023';
  end if;
  if v_city is null then
    raise exception 'City is required.' using errcode = '22023';
  end if;
  if v_username collate "C" !~ '^[A-Za-z0-9_]{3,24}$' then
    raise exception 'Username must be 3-24 letters, numbers, or underscores.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.metros where slug = v_city) then
    raise exception 'Unknown city.' using errcode = '22023';
  end if;
  if v_avatar is not null and v_avatar !~* '^https?://' then
    raise exception 'Avatar URL must start with https://' using errcode = '22023';
  end if;
  if v_bio is not null and length(v_bio) > 600 then
    raise exception 'Bio must be 600 characters or fewer.' using errcode = '22023';
  end if;

  select username into v_current from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'No profile found for current user.' using errcode = 'P0002';
  end if;
  if not public.member_username_caller_is_active(v_uid) then
    raise exception 'An active member account is required.' using errcode = '42501';
  end if;
  if v_current is not null and lower(v_current collate "C") <> lower(v_username collate "C") then
    raise exception 'Use the username change operation to change an assigned username.' using errcode = '22023';
  end if;

  update public.profiles
     set display_name = v_display,
         username = coalesce(v_current, v_username),
         city = v_city,
         bio = v_bio,
         avatar_url = v_avatar,
         onboarding_completed_at = coalesce(onboarding_completed_at, now())
   where id = v_uid;
end;
$$;

create or replace function public.check_username_available(p_username text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select case
    when auth.uid() is null or p_username is null or
      btrim(p_username) collate "C" !~ '^[A-Za-z0-9_]{3,24}$' then false
    else coalesce(
      (select o.member_id = auth.uid() from public.member_username_ownership o
       where o.username = lower(btrim(p_username) collate "C")),
      not public.member_username_is_reserved(lower(btrim(p_username) collate "C"))
    )
  end;
$$;

create or replace function public.public_member_profile(p_username text)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'username',      p.username,
           'display_name',  nullif(btrim(p.display_name), ''),
           'avatar_url',    p.avatar_url,
           'cover_url',     p.cover_url,
           'bio',           p.bio,
           'city',          p.city,
           'city_name',     m.name,
           'dance_styles',  p.dance_styles,
           'instagram',     p.instagram,
           'website',       p.website,
           'member_since',  to_char(p.created_at at time zone 'UTC', 'YYYY-MM')
         )
         || case
              when p.stats_public then jsonb_build_object(
                'activity',
                jsonb_build_object(
                  'events_hosted',
                  (select count(*)
                     from public.events e
                    where e.submitter_id = p.id
                      and e.status = 'approved')
                )
              )
              else '{}'::jsonb
            end
    from public.member_username_ownership o
    join public.profiles p on p.id = o.member_id
    join auth.users u on u.id = p.id and u.deleted_at is null
    left join public.metros m on m.slug = p.city
   where p_username collate "C" ~ '^[A-Za-z0-9_]{3,24}$'
     and o.username = lower(p_username collate "C")
     and p.public_profile
     and p.status = 'active'
     and p.onboarding_completed_at is not null;
$$;

comment on function public.public_member_profile(text) is
  'Allowlisted public view of one active, onboarded, public member by current or historical username. Returns the current username, or NULL for hidden or missing profiles. Not a directory or an authorization lookup.';
comment on table public.member_username_ownership is
  'Current and historical claims. Never exposed directly. Hard account deletion removes all claims by cascade, without retaining usernames or member IDs.';

revoke all on function public.member_username_is_reserved(text), public.claim_profile_username(),
  public.member_username_caller_is_active(uuid), public.change_member_username(text, integer),
  public.set_onboarding_profile(text, text, text, text, text), public.check_username_available(text),
  public.public_member_profile(text) from public, anon, authenticated, service_role;
grant execute on function public.change_member_username(text, integer),
  public.set_onboarding_profile(text, text, text, text, text), public.check_username_available(text) to authenticated;
grant execute on function public.public_member_profile(text) to anon, authenticated;

commit;
