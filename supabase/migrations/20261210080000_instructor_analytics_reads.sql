-- Session 133: privacy-safe owner and admin reads for instructor analytics.
begin;

create or replace function public.instructor_owner_stats(p_instructor_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_now date := (now() at time zone 'UTC')::date;
  v_controller uuid;
  v_role text;
  v_outcomes jsonb;
  v_days_7 jsonb;
  v_days_30 jsonb;
begin
  if p_instructor_id is null then
    raise exception 'Inquiry not found.' using errcode = 'P0002';
  end if;

  select i.controller_user_id into v_controller
  from public.instructors i
  where i.id = p_instructor_id and i.status = 'active';

  if v_controller is null or v_controller <> auth.uid() then
    raise exception 'Inquiry not found.' using errcode = 'P0002';
  end if;

  select public.entity_workspace_role('instructor', p_instructor_id) into v_role;
  if v_role is distinct from 'owner'
     or not public.account_is_active(auth.uid()) then
    raise exception 'Inquiry not found.' using errcode = 'P0002';
  end if;

  v_outcomes := jsonb_build_object(
    'inquiries', jsonb_build_object('state','not_tracked','value',null,'since',null),
    'replied', jsonb_build_object('state','not_tracked','value',null,'since',null),
    'two_way', jsonb_build_object('state','not_tracked','value',null,'since',null),
    'accepted', jsonb_build_object('state','not_tracked','value',null,'since',null),
    'completed', jsonb_build_object('state','not_tracked','value',null,'since',null)
  );

  v_days_7 := v_outcomes || jsonb_build_object(
    'view', public.instructor_counter_metric(p_instructor_id, 'view', v_now - 6, v_now),
    'appearance', public.instructor_counter_metric(p_instructor_id, 'appearance', v_now - 6, v_now),
    'book_click', public.instructor_counter_metric(p_instructor_id, 'book_click', v_now - 6, v_now)
  );
  v_days_30 := v_outcomes || jsonb_build_object(
    'view', public.instructor_counter_metric(p_instructor_id, 'view', v_now - 29, v_now),
    'appearance', public.instructor_counter_metric(p_instructor_id, 'appearance', v_now - 29, v_now),
    'book_click', public.instructor_counter_metric(p_instructor_id, 'book_click', v_now - 29, v_now)
  );

  return jsonb_build_object('days_7', v_days_7, 'days_30', v_days_30);
end $$;

create or replace function public.instructor_counter_metric(
  p_instructor_id uuid,
  p_metric text,
  p_from date,
  p_to date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_armed_at date;
  v_value bigint;
begin
  select armed_at into v_armed_at
  from public.instructor_metric_armed
  where metric = p_metric;

  if v_armed_at is null then
    return jsonb_build_object('state','not_tracked','value',null,'since',null);
  end if;

  select coalesce(sum(count), 0)::bigint into v_value
  from public.instructor_metric_daily
  where instructor_id = p_instructor_id
    and metric = p_metric
    and day between greatest(p_from, v_armed_at) and p_to;

  return jsonb_build_object(
    'state','measured',
    'value',v_value,
    'since',to_char(v_armed_at,'YYYY-MM-DD')
  );
end $$;

create or replace function public.admin_instructor_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_untracked jsonb := jsonb_build_object(
    'state','not_tracked','value',null,'since',null
  );
  v_metrics jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;

  v_metrics := jsonb_build_object(
    'inquiries', v_untracked,
    'replied', v_untracked,
    'accepted', v_untracked,
    'completed', v_untracked
  );
  return jsonb_build_object('days_7',v_metrics,'days_30',v_metrics);
end $$;

revoke all on function public.instructor_owner_stats(uuid) from public, anon, authenticated;
revoke all on function public.instructor_counter_metric(uuid, text, date, date) from public, anon, authenticated;
revoke all on function public.admin_instructor_stats() from public, anon, authenticated;
grant execute on function public.instructor_owner_stats(uuid) to authenticated;
grant execute on function public.admin_instructor_stats() to authenticated;

notify pgrst, 'reload schema';

commit;
