-- Session 123 (part 2): expose the instructor announcement in the desk read.
-- Add announcement and announcement_at to instructor_teaching_manage so the
-- professional page can read and display the current announcement in one call.
begin;

create or replace function public.instructor_teaching_manage(p_instructor_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_controller uuid;
begin
  perform public.entity_workspace_require('instructor', p_instructor_id, array['owner', 'manager', 'editor']);
  select controller_user_id into v_controller from public.instructors where id = p_instructor_id;
  return jsonb_build_object(
    'offers', coalesce((select jsonb_agg(public.instructor_offer_json(o, true) order by o.position, o.created_at, o.id)
       from public.instructor_offers o where o.instructor_id = p_instructor_id), '[]'::jsonb),
    'hours', public.instructor_hours_json(p_instructor_id),
    'time_zone', (select t.time_zone from public.instructor_teaching t where t.instructor_id = p_instructor_id),
    'intake', coalesce((select t.intake from public.instructor_teaching t where t.instructor_id = p_instructor_id), 'off'),
    'intake_effective', public.instructor_intake_effective(p_instructor_id),
    'announcement', (select i.announcement from public.instructors i where i.id = p_instructor_id),
    'announcement_at', (select i.announcement_at::text from public.instructors i where i.id = p_instructor_id),
    'has_controller', v_controller is not null,
    'is_controller', v_controller is not null and v_controller = auth.uid());
end $$;

revoke all on function public.instructor_teaching_manage(uuid) from public, anon, authenticated;
grant execute on function public.instructor_teaching_manage(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;
