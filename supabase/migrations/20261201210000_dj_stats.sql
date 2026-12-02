-- DJ Phase 4, section 8: the owner's Stats read and the public visit counter.
--
-- tracking_since is the earliest day dj_metric_daily holds anything for the page --
-- "null until the first metric is recorded" (workspaces model). No launch date is
-- invented: dj_visit_seen and dj_metric_salt are purged daily, so nothing in the
-- schema records when tracking began and dj_metric_daily is the only evidence of
-- when counting actually started for a page. Counts are approximate by design
-- (design sections 8 and 10): visits are unique visitors per day, capped at 50
-- tracked actions per visitor per day, and never include the owner's own visits.
begin;

-- Owner-only stats for the workspace Stats page. Administrators cannot read it:
-- private page metrics belong to the DJ's verified owner (dj_require_owner), which
-- also refuses anon, non-owners and inactive accounts with SQLSTATE 42501.
create function public.dj_stats(p_dj_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_today date := (now() at time zone 'UTC')::date;
  v_since date;
  v_7 jsonb;
  v_30 jsonb;
begin
  perform public.dj_require_owner(p_dj_id);
  select min(day) into v_since from public.dj_metric_daily where dj_id = p_dj_id;
  -- Windows are the 7 / 30 UTC day buckets ending today, matching dj_track's day grain.
  select jsonb_build_object(
    'visit', coalesce(sum(count) filter (where metric = 'visit'), 0),
    'music_play', coalesce(sum(count) filter (where metric = 'music_play'), 0),
    'share', coalesce(sum(count) filter (where metric = 'share'), 0),
    'event_click', coalesce(sum(count) filter (where metric = 'event_click'), 0))
    into v_7
    from public.dj_metric_daily
   where dj_id = p_dj_id and day >= v_today - 6;
  select jsonb_build_object(
    'visit', coalesce(sum(count) filter (where metric = 'visit'), 0),
    'music_play', coalesce(sum(count) filter (where metric = 'music_play'), 0),
    'share', coalesce(sum(count) filter (where metric = 'share'), 0),
    'event_click', coalesce(sum(count) filter (where metric = 'event_click'), 0))
    into v_30
    from public.dj_metric_daily
   where dj_id = p_dj_id and day >= v_today - 29;
  return jsonb_build_object(
    'tracking_since', v_since,
    'days_7', v_7,
    'days_30', v_30,
    'followers', (select count(*) from public.dj_follows f
                   where f.dj_id = p_dj_id and public.account_is_active(f.user_id)),
    'inquiries', (select count(*) from public.dj_booking_inquiries i where i.dj_id = p_dj_id));
end $$;

revoke all on function public.dj_stats(uuid) from public, anon, authenticated;
grant execute on function public.dj_stats(uuid) to authenticated;

-- The tally behind the DJ page's opt-in visit counter. Null when the counter is
-- hidden (show_visit_counter off) or the listing is hidden/inactive (anything but
-- status 'active'), so a direct call cannot out the owner's hidden counter; an
-- unknown slug reads null the same way. Zero is honest here: page visits are
-- instrumented (dj_track fires on every page view), so 0 means no counted visits.
create function public.dj_visit_count(p_slug text)
returns bigint language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when d.status = 'active' and coalesce(d.presentation->>'show_visit_counter', 'false') = 'true'
    then (select coalesce(sum(m.count), 0) from public.dj_metric_daily m
           where m.dj_id = d.id and m.metric = 'visit')
    else null end
    from public.djs d where d.slug = p_slug
$$;

revoke all on function public.dj_visit_count(text) from public, anon, authenticated;
grant execute on function public.dj_visit_count(text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
