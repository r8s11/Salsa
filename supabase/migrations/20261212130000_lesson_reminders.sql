-- Session 124: reminders remain isolated from the live engagement sender.
begin;

-- Keep the existing sender's signatures, grants and all other categories intact.
do $patch$
declare v text;
begin
  v := pg_get_functiondef('public.member_engagement_due(timestamptz,integer)'::regprocedure);
  if position('category <> ''lesson_reminders''' in v) = 0 then
    if (length(v)-length(replace(v, 'where status = ''pending'' and next_attempt_at <= p_now', ''))) / length('where status = ''pending'' and next_attempt_at <= p_now') <> 1 then
      raise exception 'lesson reminder due anchor drift';
    end if;
    execute replace(v, 'where status = ''pending'' and next_attempt_at <= p_now', 'where category <> ''lesson_reminders'' and status = ''pending'' and next_attempt_at <= p_now');
  end if;
  v := pg_get_functiondef('public.member_engagement_claim(uuid,integer)'::regprocedure);
  if position('category <> ''lesson_reminders''' in v) = 0 then
    if (length(v)-length(replace(v, 'where id = p_id and status = ''pending''', ''))) / length('where id = p_id and status = ''pending''') <> 1 then
      raise exception 'lesson reminder claim anchor drift';
    end if;
    execute replace(v, 'where id = p_id and status = ''pending''', 'where id = p_id and category <> ''lesson_reminders'' and status = ''pending''');
  end if;
end $patch$;

-- Index the occurrence by its position in the authored series, not its date:
-- moving the series updates the same pending reminder instead of duplicating it.
create view public.lesson_reminder_candidates as
select e.id as event_id, i.id as instructor_id, m.user_id as profile_id,
       e.id::text || ':' || i.id::text || ':' || k.n::text as change_id,
       occ.starts_at,
       jsonb_build_object('instructor_name', i.name, 'instructor_slug', i.slug,
         'event_title', e.title, 'event_slug', coalesce(nullif(e.slug,''),e.id::text),
         'event_start', to_char(occ.starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
         'time_zone', v.timezone) as facts
from public.events e
join public.venues v on v.id=e.venue_id
join pg_catalog.pg_timezone_names z on z.name=v.timezone
join public.instructors i on i.status='active' and (
  e.artist_id=i.id or exists (
    select 1 from public.event_credits c
    where c.event_id=e.id and c.role='instructor' and c.listing_kind='instructor'
      and c.listing_id=i.id and c.accepted_at is not null
      and not exists (select 1 from public.event_credit_removals r
        where r.event_id=e.id and r.listing_kind='instructor' and r.listing_id=i.id)
  )
)
join public.entity_members m on m.entity_kind='instructor' and m.entity_id=i.id
  and m.member_role='owner' and m.status='active'
join auth.users u on u.id=m.user_id and u.deleted_at is null
  and (u.banned_until is null or u.banned_until <= now())
cross join lateral generate_series(
  case when e.recurrence='weekly' then greatest(0, ((timezone(v.timezone,now())::date - timezone(v.timezone,e.event_date)::date) / 7) - 1) else 0 end,
  case when e.recurrence='weekly' then greatest(0, ((timezone(v.timezone,now())::date + 83 - timezone(v.timezone,e.event_date)::date) / 7)) else 0 end
) k(n)
cross join lateral (select case when k.n=0 then e.event_date else ((timezone(v.timezone,e.event_date) + k.n * interval '7 days') at time zone v.timezone) end as starts_at,
  (timezone(v.timezone,e.event_date)::date + k.n * 7) as local_date) occ
where e.status='approved' and (e.event_type in ('class','workshop') or e.event_types && array['class','workshop']::text[])
  and (e.recurrence is null or e.recurrence='weekly')
  and (e.recurrence_end_date is null or occ.local_date <= e.recurrence_end_date)
  and not exists (select 1 from public.event_occurrence_cancellations x where x.event_id=e.id and x.occurrence_date=occ.local_date)
  and e.created_at <= occ.starts_at - interval '24 hours'
  and i.slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  and coalesce(nullif(e.slug,''),e.id::text) ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  and public.member_notification_eligible(m.user_id,'lesson_reminders');
revoke all on public.lesson_reminder_candidates from public, anon, authenticated;

-- Called by a privileged scheduler; this migration does not activate one.
create function public.lesson_reminders_schedule()
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  insert into public.member_engagement_notifications(profile_id,category,change_id,facts,next_attempt_at)
  select profile_id,'lesson_reminders',change_id,facts,starts_at - interval '24 hours'
  from public.lesson_reminder_candidates c where starts_at > now()
    and (starts_at > now() + interval '24 hours' or exists (
      select 1 from public.member_engagement_notifications n
      where n.category='lesson_reminders' and n.change_id=c.change_id and n.profile_id=c.profile_id))
  on conflict(category,change_id,profile_id) do update
    set facts=excluded.facts, next_attempt_at=excluded.next_attempt_at,
      status=case when member_engagement_notifications.facts->>'event_start' is distinct from excluded.facts->>'event_start'
        and excluded.next_attempt_at <= now() then 'suppressed' else 'pending' end,
      completed_at=case when member_engagement_notifications.facts->>'event_start' is distinct from excluded.facts->>'event_start'
        and excluded.next_attempt_at <= now() then clock_timestamp() else null end
    where member_engagement_notifications.status='pending';
  update public.member_engagement_notifications n
    set status='suppressed',completed_at=clock_timestamp(),lease_token=null,lease_expires_at=null
    where n.category='lesson_reminders' and n.status in ('pending','leased')
      and not exists (select 1 from public.lesson_reminder_candidates c
        where c.change_id=n.change_id and c.profile_id=n.profile_id and c.starts_at > now());
end $$;

-- The stub claims a lease but never calls a provider or returns an address.
create function public.lesson_reminder_stub_claim(p_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare n public.member_engagement_notifications%rowtype; c record; v_token uuid := gen_random_uuid();
begin
  select * into n from public.member_engagement_notifications where id=p_id and category='lesson_reminders' for update;
  if not found or not (n.status='pending' or (n.status='leased' and n.lease_expires_at <= clock_timestamp())) then return null; end if;
  select * into c from public.lesson_reminder_candidates where change_id=n.change_id and profile_id=n.profile_id and starts_at > now();
  if not found or (n.facts->>'event_start' is distinct from c.facts->>'event_start' and c.starts_at <= now() + interval '24 hours') then
    update public.member_engagement_notifications set status='suppressed',completed_at=clock_timestamp(),lease_token=null,lease_expires_at=null where id=p_id;
    return null;
  end if;
  update public.member_engagement_notifications set facts=c.facts,next_attempt_at=c.starts_at - interval '24 hours' where id=p_id;
  if c.starts_at - interval '24 hours' > now() then
    update public.member_engagement_notifications set status='pending',lease_token=null,lease_expires_at=null where id=p_id;
    return null;
  end if;
  update public.member_engagement_notifications set status='leased',lease_token=v_token,
    lease_expires_at=clock_timestamp()+interval '5 minutes',attempts=attempts+1,
    first_attempt_at=coalesce(first_attempt_at,clock_timestamp()) where id=p_id;
  return jsonb_build_object('id',n.id,'token',v_token,'facts',c.facts,'idempotency_key',n.category || ':' || n.change_id || ':' || n.profile_id::text);
end $$;
create function public.lesson_reminder_stub_allowed(p_id uuid,p_token uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select exists (select 1 from public.member_engagement_notifications n
    join public.lesson_reminder_candidates c on c.change_id=n.change_id and c.profile_id=n.profile_id
    where n.id=p_id and n.category='lesson_reminders' and n.status='leased'
      and n.lease_token=p_token and n.lease_expires_at>clock_timestamp()
      and c.starts_at>now() and c.starts_at-interval '24 hours'<=now() and c.facts=n.facts);
$$;
create function public.lesson_reminder_stub_finish(p_id uuid,p_token uuid,p_delivered boolean)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare n public.member_engagement_notifications%rowtype;
begin
  select * into n from public.member_engagement_notifications
    where id=p_id and category='lesson_reminders' and status='leased'
      and lease_token=p_token and lease_expires_at>clock_timestamp() for update;
  if not found then return false; end if;
  if not public.lesson_reminder_stub_allowed(p_id,p_token) then
    update public.member_engagement_notifications set status='suppressed',completed_at=clock_timestamp(),lease_token=null,lease_expires_at=null where id=p_id;
  elsif p_delivered then
    update public.member_engagement_notifications set status='sent',completed_at=clock_timestamp(),lease_token=null,lease_expires_at=null where id=p_id;
  else
    update public.member_engagement_notifications set status='pending',lease_token=null,lease_expires_at=null where id=p_id;
  end if;
  return true;
end $$;
revoke all on function public.lesson_reminders_schedule(), public.lesson_reminder_stub_claim(uuid),
  public.lesson_reminder_stub_allowed(uuid,uuid), public.lesson_reminder_stub_finish(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.lesson_reminders_schedule(), public.lesson_reminder_stub_claim(uuid),
  public.lesson_reminder_stub_allowed(uuid,uuid), public.lesson_reminder_stub_finish(uuid,uuid,boolean) to service_role;
notify pgrst, 'reload schema';
commit;
