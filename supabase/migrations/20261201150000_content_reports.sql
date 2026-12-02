begin;

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_kind text not null check (target_kind in ('dj', 'comment')),
  target_id uuid not null,
  reason text not null check (reason in ('spam', 'harassment', 'inappropriate', 'other')),
  note text check (length(note) <= 1000),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz
);
create unique index content_reports_one_open on public.content_reports(reporter_id, target_kind, target_id) where status = 'open';
create index content_reports_queue on public.content_reports(created_at desc) where status = 'open';
alter table public.content_reports enable row level security;
revoke all on table public.content_reports from public, anon, authenticated;

create function public.submit_content_report(p_target_kind text, p_target_id uuid, p_reason text, p_note text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not public.account_is_active(auth.uid()) then
    raise exception 'Sign in to report content.' using errcode = '42501';
  end if;
  if p_target_kind is null or p_target_kind not in ('dj', 'comment') or p_target_id is null
     or p_reason is null or p_reason not in ('spam', 'harassment', 'inappropriate', 'other')
     or length(coalesce(p_note, '')) > 1000 then
    raise exception 'Check the report details.' using errcode = '22023';
  end if;
  if not (case p_target_kind
    when 'dj' then exists (select 1 from public.djs where id = p_target_id and status = 'active')
    else exists (select 1 from public.dj_guestbook_comments c join public.djs d on d.id = c.dj_id
                 where c.id = p_target_id and c.status = 'visible' and c.deleted_at is null and d.status = 'active' and d.guestbook_enabled)
  end) then
    raise exception 'This content is not available.' using errcode = 'P0002';
  end if;
  insert into public.content_reports (reporter_id, target_kind, target_id, reason, note)
  values (auth.uid(), p_target_kind, p_target_id, p_reason, nullif(btrim(p_note), ''));
exception when unique_violation then
  raise exception 'You already have an open report for this content.' using errcode = '23505';
end $$;

create function public.admin_content_reports() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not public.is_platform_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
    'id', r.id, 'target_kind', r.target_kind, 'target_id', r.target_id, 'reason', r.reason,
    'note', r.note, 'status', r.status, 'created_at', r.created_at,
    'target_name', d.name, 'target_slug', d.slug, 'comment_body', c.body
  ) order by r.created_at, r.id)
  from public.content_reports r
  left join public.dj_guestbook_comments c on r.target_kind = 'comment' and c.id = r.target_id
  left join public.djs d on d.id = case when r.target_kind = 'dj' then r.target_id else c.dj_id end
  where r.status = 'open'), '[]'::jsonb);
end $$;

create function public.admin_resolve_content_report(p_report_id uuid, p_action text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.content_reports;
begin
  if auth.uid() is null or not public.is_platform_admin() or not public.account_is_active(auth.uid()) then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('hide', 'dismiss') then
    raise exception 'Unknown report action.' using errcode = '22023';
  end if;
  select * into r from public.content_reports where id = p_report_id for update;
  if r.id is null or r.status <> 'open' then
    raise exception 'This report is no longer open.' using errcode = 'P0002';
  end if;
  if p_action = 'hide' then
    if r.target_kind <> 'comment' then
      raise exception 'Only comments can be hidden here.' using errcode = '22023';
    end if;
    update public.dj_guestbook_comments set status = 'hidden' where id = r.target_id and deleted_at is null;
    if not found then raise exception 'This comment is no longer available.' using errcode = 'P0002'; end if;
  end if;
  update public.content_reports set status = case when p_action = 'hide' then 'actioned' else 'dismissed' end,
    reviewed_by = auth.uid(), reviewed_at = now() where id = r.id;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'content_report.' || p_action, 'content_report', r.id,
          jsonb_build_object('target_kind', r.target_kind, 'target_id', r.target_id));
end $$;

revoke all on function public.submit_content_report(text,uuid,text,text), public.admin_content_reports(), public.admin_resolve_content_report(uuid,text) from public, anon, authenticated;
grant execute on function public.submit_content_report(text,uuid,text,text), public.admin_content_reports(), public.admin_resolve_content_report(uuid,text) to authenticated;
notify pgrst, 'reload schema';
commit;
