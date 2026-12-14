-- Allow first-time username assignment from the profile editor (NULL -> username)
-- without requiring onboarding first. When the current username is NULL there is
-- no previous version to conflict with, so the expected-version check is skipped
-- and username_version starts at 1.
create or replace function public.change_member_username(p_username text, p_expected_version integer)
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
  if v_username is null or v_username collate "C" !~ '^[A-Za-z0-9_]{3,24}$' then
    raise exception 'A valid username is required.' using errcode = '22023';
  end if;
  -- Initial assignment (v_current is null) does not require expected_version:
  -- there is no prior version to conflict with.
  if v_current is not null then
    if p_expected_version is null or p_expected_version < 0 then
      raise exception 'A username version is required.' using errcode = '22023';
    end if;
  end if;
  v_username := lower(v_username collate "C");

  if v_current is null then
    -- First-time assignment: start version at 1.
    update public.profiles set username = v_username, username_version = 1 where id = v_uid
      returning username, username_version into v_current, v_version;
  elsif v_username <> lower(v_current collate "C") then
    if p_expected_version <> v_version then
      raise exception 'Username changed. Reload before trying again.' using errcode = 'PT409';
    end if;
    update public.profiles set username = v_username where id = v_uid
      returning username, username_version into v_current, v_version;
  end if;
  return jsonb_build_object('username', v_current, 'username_version', v_version);
end;
$$;
