-- Mi Salsa: the member gallery, two or three personal photos on /u/:username.
--
-- One write path. The owner uploads bytes to the existing profile-media bucket
-- under {user_id}/gallery/<uuid>.webp (the bucket policies already key on the
-- first folder segment = auth.uid(), 20260918000000_profile_media.sql:55), then
-- profile_gallery_save() replaces the owner's metadata rows in one
-- transaction. The table itself is never written by the client.
--
-- Unlike instructor_gallery_photos (keyed on instructor_id, written by a
-- processor function), this table belongs to the member and is written by the
-- member through the RPC.
--
-- Down (new forward migration):
--   drop function public.profile_gallery_save(jsonb);
--   drop table public.profile_gallery_photos;

begin;

create table public.profile_gallery_photos (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.profiles (id) on delete cascade,
  url        text not null check (url ~ '^https?://' and char_length(url) <= 2048),
  alt        text not null check (char_length(alt) between 1 and 250),
  position   integer not null check (position between 0 and 2),
  created_at timestamptz not null default now(),
  unique (member_id, url),
  unique (member_id, position)
);
create index profile_gallery_photos_member_idx
  on public.profile_gallery_photos (member_id, position);

alter table public.profile_gallery_photos enable row level security;
revoke all on table public.profile_gallery_photos from public, anon, authenticated;

-- The owner reads their own rows. No insert, update or delete policy: the RPC
-- below is the only writer.
create policy "Members read their own gallery"
on public.profile_gallery_photos
for select
to authenticated
using (member_id = auth.uid());

grant select on table public.profile_gallery_photos to authenticated;

/**
 * Replace the caller's gallery with p_photos, a JSON array of
 * {url, alt, position?}. At most three rows; each url must be an object the
 * caller owns in profile-media under {uid}/gallery/, so a member can never
 * point the gallery at someone else's file.
 *
 * Returns the saved rows. Rows removed by this call are deleted first; the
 * caller deletes their storage objects afterwards.
 */
create or replace function public.profile_gallery_save(p_photos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid    uuid := auth.uid();
  v_prefix text;
  v_rows   jsonb;
begin
  if v_uid is null or not public.account_is_active(v_uid) then
    raise exception 'You cannot edit this gallery.' using errcode = '42501';
  end if;
  if p_photos is null or jsonb_typeof(p_photos) <> 'array' then
    raise exception 'p_photos must be an array.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_photos) > 3 then
    raise exception 'At most three photos.' using errcode = '22023';
  end if;

  v_prefix := '/storage/v1/object/public/profile-media/' || v_uid || '/gallery/';

  if exists (
    select 1
      from jsonb_array_elements(p_photos) photo
     where jsonb_typeof(photo) <> 'object'
        or nullif(btrim(photo ->> 'url'), '') is null
        or nullif(btrim(photo ->> 'alt'), '') is null
        or char_length(btrim(photo ->> 'alt')) > 250
        or strpos(photo ->> 'url', v_prefix) = 0
        or strpos(split_part(photo ->> 'url', v_prefix, 2), '/') > 0
        or split_part(photo ->> 'url', v_prefix, 2) !~ '^[A-Za-z0-9-]+\.webp$'
  ) then
    raise exception 'Each photo needs your own uploaded image and alt text.' using errcode = '22023';
  end if;

  delete from public.profile_gallery_photos
   where member_id = v_uid
     and url not in (select photo ->> 'url' from jsonb_array_elements(p_photos) photo);

  insert into public.profile_gallery_photos (member_id, url, alt, position)
  select v_uid, photo ->> 'url', btrim(photo ->> 'alt'),
         coalesce((photo ->> 'position')::int, (ord - 1)::int)
    from jsonb_array_elements(p_photos) with ordinality as t(photo, ord)
  on conflict (member_id, url) do update
    set alt = excluded.alt, position = excluded.position;

  select coalesce(jsonb_agg(jsonb_build_object('url', g.url, 'alt', g.alt, 'position', g.position)
                           order by g.position), '[]'::jsonb)
    into v_rows
    from public.profile_gallery_photos g
   where g.member_id = v_uid;
  return v_rows;
end $$;

revoke all on function public.profile_gallery_save(jsonb) from public, anon, authenticated;
grant execute on function public.profile_gallery_save(jsonb) to authenticated;

commit;
