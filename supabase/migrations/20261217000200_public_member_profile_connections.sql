-- Mi Salsa: the public member profile gains two keys, `connections` and
-- `gallery`, in one rewrite of the function.
--
-- Every existing key keeps its name and its condition (`activity` still
-- appears only when stats_public). `connections` is a list of
-- {kind, name, slug, image_url}, built from entity_access_public_ref(), which
-- reads only active public listings. The ref also emits id, description,
-- city, website and instagram, so the four keys are selected explicitly.
-- `gallery` is the member's own photos, {url, alt, position}, ordered.
--
-- A connection whose listing is archived or inactive resolves to a null ref
-- and is omitted. A connection whose membership was removed is omitted too:
-- the row persists, but it shows only while the member still has active
-- owner/manager access (Open Question 3 default: hide). Disconnecting deletes
-- the row.
--
-- Down (new forward migration): restore the previous body, which is the
-- version in 20261214000000_member_username_management.sql:214.

begin;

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
         || jsonb_build_object(
              'connections',
              coalesce(
                (select jsonb_agg(
                          jsonb_build_object(
                            'kind',      c.entity_kind,
                            'name',      l.ref ->> 'name',
                            'slug',      l.ref ->> 'slug',
                            'image_url', l.ref ->> 'image_url'
                          )
                          order by c.created_at)
                   from public.member_connections c
                   cross join lateral (
                     select public.entity_access_public_ref(c.entity_kind, c.entity_id) as ref
                   ) l
                  where c.member_id = p.id
                    and l.ref is not null
                    and (
                      (c.entity_kind = 'organizer' and exists (
                        select 1 from public.organizer_members o
                         where o.organizer_id = c.entity_id
                           and o.user_id = p.id and o.status = 'active'
                           and o.member_role in ('owner', 'manager')))
                      or (c.entity_kind = 'series' and exists (
                        select 1 from public.series_members s
                         where s.series_id = c.entity_id
                           and s.principal_kind = 'user'
                           and s.principal_id = p.id and s.status = 'active'
                           and s.member_role in ('owner', 'manager')))
                      or (c.entity_kind not in ('organizer', 'series') and exists (
                        select 1 from public.entity_members e
                         where e.entity_kind = c.entity_kind
                           and e.entity_id = c.entity_id
                           and e.user_id = p.id and e.status = 'active'
                           and e.member_role in ('owner', 'manager')))
                    )),
                '[]'::jsonb)
            )
         || jsonb_build_object(
              'gallery',
              coalesce(
                (select jsonb_agg(jsonb_build_object('url', g.url, 'alt', g.alt, 'position', g.position)
                                  order by g.position)
                   from public.profile_gallery_photos g
                  where g.member_id = p.id),
                '[]'::jsonb)
            )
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

-- Grants unchanged: anon and authenticated may execute; the table stays
-- revoked from every client role.

commit;
