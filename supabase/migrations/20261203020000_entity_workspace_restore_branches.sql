-- Restore the entity_workspace branches that 20261202100000_school_class_series.sql dropped.
--
-- That migration re-created public.entity_workspace from its original 20261008000000 body, which
-- removed three later patches: the venue description and image_url (20261109120000), the
-- instructor specialties (20261202050000) and the whole DJ branch (20261017000000 onward). A DJ
-- workspace read then returned "entity": null and the workspace frame failed. The school
-- series_id and class changes added by sessions 60 and 61 stay.
--
-- Patched in place with pg_temp.dj_patch (each needle must match exactly once), so the existing
-- revoke and grant statements on the function are untouched. The instructor `else` becomes
-- `elsif p_kind = 'instructor'` again, so an unknown kind returns "entity": null as before session 60.
-- Rollback: re-run 20261202100000_school_class_series.sql's definition plus the session 61 patch
-- (this restores the defect), so prefer a forward fix.

create function pg_temp.dj_patch(fn regprocedure, needle text, replacement text) returns void language plpgsql as $$
declare src text := pg_get_functiondef(fn);
begin
  if (length(src)-length(replace(src,needle,'')))/length(needle) <> 1 then raise exception 'Unexpected definition of %: %', fn, needle; end if;
  execute replace(src,needle,replacement);
end $$;

select pg_temp.dj_patch('public.entity_workspace(text, uuid)',
  $$'instagram', v.instagram, 'phone', v.phone)$$,
  $$'instagram', v.instagram, 'phone', v.phone,
      'description', v.description, 'image_url', v.image_url)$$);

select pg_temp.dj_patch('public.entity_workspace(text, uuid)',
  $$  else
    select jsonb_build_object('id', i.id,$$,
  $$  elsif p_kind = 'instructor' then
    select jsonb_build_object('id', i.id,$$);

select pg_temp.dj_patch('public.entity_workspace(text, uuid)',
  $$'instagram', i.instagram, 'description', i.description, 'image_url', i.image_url)$$,
  $$'instagram', i.instagram, 'description', i.description, 'image_url', i.image_url,
      'specialties', coalesce((select a.roles from public.artists a where a.instructor_id=i.id and a.status='active' limit 1), array['instructor']::text[]))$$);

select pg_temp.dj_patch('public.entity_workspace(text, uuid)',
  $$into v_entity from public.instructors i where i.id = p_id;$$,
  $$into v_entity from public.instructors i where i.id = p_id;
  elsif p_kind = 'dj' then
    select jsonb_build_object('id', d.id, 'name', d.name, 'slug', d.slug, 'status', d.status, 'city', d.city,
      'state_region', d.state_region, 'country', d.country, 'website', d.website,
      'instagram', d.instagram, 'description', d.description, 'image_url', d.image_url, 'music_url', d.music_url,
      'tagline', d.tagline, 'cover_image_url', d.cover_image_url, 'specialties', to_jsonb(d.specialties),
      'influences', d.influences, 'interests', d.interests, 'social_links', d.social_links,
      'music_links', to_jsonb(d.music_links), 'top_friends', public.dj_workspace_top_friends(d.id)) || d.presentation
      into v_entity from public.djs d where d.id = p_id;$$);
