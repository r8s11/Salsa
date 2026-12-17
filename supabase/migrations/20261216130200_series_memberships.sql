-- Series memberships join the workspace list.
--
-- my_entity_memberships() already powers the account switcher and Host access
-- (deriveHostCapabilities), so a series team appears wherever other managed
-- listings do instead of through a parallel reader. Rows keep the existing
-- shape; series rows resolve the caller's role through series_workspace_role
-- (direct membership, or one hop through an entity principal).
-- Organizers keep their own organizer_members path and are not listed here.

create or replace function public.my_entity_memberships()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(x.row order by array_position(array['school', 'venue', 'instructor', 'dj', 'series'], x.kind), x.name), '[]'::jsonb)
    from (
      select m.entity_kind as kind, r.name, jsonb_build_object(
          'kind', m.entity_kind, 'id', m.entity_id, 'name', r.name, 'slug', r.slug,
          'status', r.status, 'city', r.city, 'image_url', r.image_url, 'member_role', m.member_role
        ) as row
        from public.entity_members m
        cross join lateral public.entity_workspace_ref(m.entity_kind, m.entity_id) r
       where m.user_id = auth.uid() and m.status = 'active' and r.status <> 'archived'
         and public.account_is_active(auth.uid())
      union all
      select 'series', s.name, jsonb_build_object(
          'kind', 'series', 'id', s.id, 'name', s.name, 'slug', s.slug,
          'status', s.status, 'city', s.city, 'image_url', s.image_url, 'member_role', r.role
        )
        from public.event_series s
        cross join lateral (select public.series_workspace_role(s.id) as role) r
       where r.role is not null and s.status <> 'archived'
         and public.account_is_active(auth.uid())
    ) x;
$$;

revoke all on function public.my_entity_memberships() from public, anon, authenticated;
grant execute on function public.my_entity_memberships() to authenticated;

-- Superseded by the memberships list above; kept out of the public surface.
revoke all on function public.my_series_memberships() from public, anon, authenticated;
