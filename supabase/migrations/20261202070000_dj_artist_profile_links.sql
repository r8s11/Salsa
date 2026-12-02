-- Session 58: explicit, bidirectional DJ and artist profile links.
-- IDs remain separate. A link never grants workspace membership or permissions.

begin;

create or replace function pg_temp.patch_fn(p_src text,p_old text,p_new text)
returns text language plpgsql as $$
begin
  if position(p_old in p_src)=0 then raise notice 'Patch anchor missing: %',left(p_old,180); return p_src; end if;
  return replace(p_src,p_old,p_new);
end $$;

create table if not exists public.artist_dj_link_requests (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artists(id) on delete cascade,
  dj_id uuid not null references public.djs(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete cascade,
  requesting_side text not null check (requesting_side in ('artist','dj')),
  status text not null default 'pending' check (status in ('pending','approved','declined','withdrawn')),
  decided_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create unique index if not exists artist_dj_link_requests_pending_key
  on public.artist_dj_link_requests (artist_id,dj_id) where status='pending';

alter table public.artist_dj_link_requests enable row level security;
revoke all on table public.artist_dj_link_requests from public,anon,authenticated;

create or replace function public.artist_profile_representative(p_artist_id uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select auth.uid() is not null
     and public.account_is_active(auth.uid())
     and exists (
       select 1 from public.artists a
       join public.entity_members m
         on m.entity_kind='instructor' and m.entity_id=a.instructor_id
        and m.user_id=auth.uid() and m.status='active'
        and m.member_role in ('owner','manager')
       where a.id=p_artist_id
     );
$$;

revoke all on function public.artist_profile_representative(uuid) from public,anon,authenticated;

create or replace function public.dj_profile_representative(p_dj_id uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select auth.uid() is not null
     and public.account_is_active(auth.uid())
     and exists (
       select 1 from public.entity_members m
       where m.entity_kind='dj' and m.entity_id=p_dj_id
         and m.user_id=auth.uid() and m.status='active'
         and m.member_role in ('owner','manager')
     );
$$;

revoke all on function public.dj_profile_representative(uuid) from public,anon,authenticated;

create or replace function public.artist_dj_link_request(p_artist_id uuid,p_dj_id uuid)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_artist boolean := public.artist_profile_representative(p_artist_id);
  v_dj boolean := public.dj_profile_representative(p_dj_id);
begin
  if v_uid is null or not public.account_is_active(v_uid) then
    raise exception 'Sign in to link profiles.' using errcode='42501';
  end if;
  if not exists (select 1 from public.artists where id=p_artist_id and status='active')
     or not exists (select 1 from public.djs where id=p_dj_id and status='active') then
    raise exception 'Profile not found.' using errcode='P0002';
  end if;
  if not v_artist and not v_dj then
    raise exception 'Represent one of these profiles to request a link.' using errcode='42501';
  end if;
  if v_artist and v_dj then
    update public.artists set dj_id=p_dj_id,updated_at=now() where id=p_artist_id;
    update public.artist_dj_link_requests set status='approved',decided_by=v_uid,decided_at=now()
     where artist_id=p_artist_id and dj_id=p_dj_id and status='pending';
    insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata,target_type,target_id)
    values(v_uid,'artist.dj_link','artist',p_artist_id,jsonb_build_object('dj_id',p_dj_id),'dj',p_dj_id);
    return 'linked';
  end if;
  insert into public.artist_dj_link_requests(artist_id,dj_id,requested_by,requesting_side)
  values(p_artist_id,p_dj_id,v_uid,case when v_artist then 'artist' else 'dj' end)
  on conflict (artist_id,dj_id) where status='pending' do nothing;
  return 'requested';
end $$;

revoke all on function public.artist_dj_link_request(uuid,uuid) from public,anon,authenticated;
grant execute on function public.artist_dj_link_request(uuid,uuid) to authenticated;

create or replace function public.artist_dj_link_decide(p_request_id uuid,p_approve boolean)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare
  r public.artist_dj_link_requests%rowtype;
  v_uid uuid := auth.uid();
begin
  select * into r from public.artist_dj_link_requests where id=p_request_id;
  if not found then raise exception 'Request not found.' using errcode='P0002'; end if;
  if r.status <> 'pending' then return 'already_decided'; end if;
  if (r.requesting_side='artist' and not public.dj_profile_representative(r.dj_id))
     or (r.requesting_side='dj' and not public.artist_profile_representative(r.artist_id)) then
    raise exception 'Only the other profile representative can decide this link.' using errcode='42501';
  end if;
  update public.artist_dj_link_requests
     set status=case when p_approve then 'approved' else 'declined' end,
         decided_by=v_uid,decided_at=now()
   where id=p_request_id;
  if p_approve then
    update public.artists set dj_id=r.dj_id,updated_at=now() where id=r.artist_id;
  end if;
  return case when p_approve then 'approved' else 'declined' end;
end $$;

revoke all on function public.artist_dj_link_decide(uuid,boolean) from public,anon,authenticated;
grant execute on function public.artist_dj_link_decide(uuid,boolean) to authenticated;

create or replace function public.artist_dj_link_unlink(p_artist_id uuid,p_dj_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if not public.artist_profile_representative(p_artist_id)
     and not public.dj_profile_representative(p_dj_id) then
    raise exception 'Represent one of these profiles to unlink it.' using errcode='42501';
  end if;
  update public.artists set dj_id=null,updated_at=now()
   where id=p_artist_id and dj_id=p_dj_id;
  update public.artist_dj_link_requests set status='withdrawn',decided_at=now()
   where artist_id=p_artist_id and dj_id=p_dj_id and status='pending';
end $$;

revoke all on function public.artist_dj_link_unlink(uuid,uuid) from public,anon,authenticated;
grant execute on function public.artist_dj_link_unlink(uuid,uuid) to authenticated;

create or replace function public.artist_dj_link_status(p_artist_id uuid,p_dj_id uuid)
returns text language sql stable security definer set search_path=public,pg_temp as $$
  select case
    when exists(select 1 from public.artists where id=p_artist_id and dj_id=p_dj_id) then 'linked'
    when exists(select 1 from public.artist_dj_link_requests
                where artist_id=p_artist_id and dj_id=p_dj_id and status='pending') then 'requested'
    else 'none'
  end;
$$;

revoke all on function public.artist_dj_link_status(uuid,uuid) from public,anon,authenticated;
grant execute on function public.artist_dj_link_status(uuid,uuid) to anon,authenticated;

create or replace function public.my_artist_dj_link_requests()
returns table (
  id uuid, artist_id uuid, artist_name text, artist_slug text,
  dj_id uuid, dj_name text, dj_slug text,
  requesting_side text, status text, created_at timestamptz
) language sql stable security definer set search_path=public,pg_temp as $$
  select r.id,r.artist_id,a.name,a.slug,r.dj_id,d.name,d.slug,r.requesting_side,r.status,r.created_at
    from public.artist_dj_link_requests r
    join public.artists a on a.id=r.artist_id
    join public.djs d on d.id=r.dj_id
   where r.status='pending'
     and (
       r.requested_by=auth.uid()
       or (r.requesting_side='artist' and public.dj_profile_representative(r.dj_id))
       or (r.requesting_side='dj' and public.artist_profile_representative(r.artist_id))
     )
   order by r.created_at desc;
$$;

revoke all on function public.my_artist_dj_link_requests() from public,anon,authenticated;
grant execute on function public.my_artist_dj_link_requests() to authenticated;

create or replace function public.artist_dj_link_withdraw(p_request_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  update public.artist_dj_link_requests
     set status='withdrawn',decided_at=now()
   where id=p_request_id and requested_by=auth.uid() and status='pending';
end $$;

revoke all on function public.artist_dj_link_withdraw(uuid) from public,anon,authenticated;
grant execute on function public.artist_dj_link_withdraw(uuid) to authenticated;

-- Public refs carry only the canonical linked profile, never IDs or permissions.
create or replace function public.entity_access_public_ref(p_kind text,p_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare r jsonb;
begin
  case p_kind
  when 'series' then select jsonb_build_object('kind',p_kind,'id',s.id,'name',s.name,'slug',s.slug,'description',s.description,'image_url',s.image_url,'city',s.city,'state_region',null,'country',null,'address',null,'website',null,'instagram',null,'origin',null,'category',null) into r from event_series s where s.id=p_id and s.status='active';
  when 'organizer' then select jsonb_build_object('kind',p_kind,'id',o.id,'name',o.name,'slug',o.slug,'description',o.description,'image_url',o.logo_url,'city',o.primary_city,'state_region',o.state_region,'country',o.country,'address',null,'website',o.website,'instagram',o.instagram,'origin',null,'category',o.organizer_type) into r from organizers o where o.id=p_id and o.status='active';
  when 'venue' then select jsonb_build_object('kind',p_kind,'id',v.id,'name',v.name,'slug',v.slug,'description',null,'image_url',null,'city',v.city,'state_region',v.state_region,'country',v.country,'address',v.address_line1,'website',v.website,'instagram',v.instagram,'origin',null,'category',null) into r from venues v where v.id=p_id and v.status='active';
  when 'school' then select jsonb_build_object('kind',p_kind,'id',s.id,'name',s.name,'slug',s.slug,'description',s.description,'image_url',s.image_url,'city',s.city,'state_region',s.state_region,'country',s.country,'address',s.address_line1,'website',s.website,'instagram',s.instagram,'origin',null,'category',null) into r from schools s where s.id=p_id and s.status='active';
  when 'instructor' then select jsonb_build_object(
    'kind',p_kind,'id',i.id,'name',i.name,'slug',i.slug,'description',coalesce(i.description,i.organization),
    'image_url',i.image_url,'city',i.city,'state_region',i.state_region,'country',i.country,'address',null,
    'website',i.website,'instagram',i.instagram,'origin',null,'category',null,
    'specialties',coalesce((select a.roles from public.artists a where a.instructor_id=i.id and a.status='active' limit 1),array['instructor']::text[]),
    'linked_profile',coalesce((select public.entity_access_public_ref('dj',a.dj_id) from public.artists a where a.instructor_id=i.id and a.dj_id is not null and a.status='active'),null)
  ) into r from public.instructors i where i.id=p_id and i.status='active';
  when 'artist' then select jsonb_build_object(
    'kind',p_kind,'id',a.id,'name',a.name,'slug',a.slug,'description',a.description,'image_url',a.image_url,
    'city',a.city,'state_region',a.state_region,'country',a.country,'address',null,'website',a.website,'instagram',a.instagram,
    'origin',null,'category',a.roles[1],'specialties',a.roles,
    'linked_profile',case when a.dj_id is not null then public.entity_access_public_ref('dj',a.dj_id) else null end
  ) into r from public.artists a where a.id=p_id and a.status='active';
  when 'dj' then select jsonb_build_object(
    'kind',p_kind,'id',d.id,'name',d.name,'slug',d.slug,'description',d.description,'image_url',d.image_url,
    'city',d.city,'state_region',d.state_region,'country',d.country,'address',null,'website',d.website,'instagram',d.instagram,
    'origin',null,'category',null,
    'linked_profile',coalesce(
      (select public.entity_access_public_ref('instructor',a.instructor_id) from public.artists a where a.dj_id=d.id and a.instructor_id is not null and a.status='active'),
      (select public.entity_access_public_ref('artist',a.id) from public.artists a where a.dj_id=d.id and a.status='active'))
  ) into r from djs d where d.id=p_id and d.status='active';
  when 'city' then select jsonb_build_object('kind',p_kind,'id',m.id,'name',m.name,'slug',m.slug,'description',null,'image_url',null,'city',m.slug,'state_region',m.state_region,'country',m.country_code,'address',null,'website',null,'instagram',null,'origin',null,'category',null) into r from metros m where m.id=p_id and m.status='active';
  when 'style' then select jsonb_build_object('kind',p_kind,'id',t.id,'name',t.name,'slug',t.slug,'description',t.description,'image_url',null,'city',null,'state_region',null,'country',null,'address',null,'website',null,'instagram',null,'origin',null,'category',t.category) into r from taxonomy_terms t where t.id=p_id and t.status='active';
  when 'event' then select jsonb_build_object('kind',p_kind,'id',e.id,'name',e.title,'slug',e.slug,'description',e.description,'image_url',coalesce(e.image_url,e.poster_image_url),'city',e.city,'state_region',null,'country',null,'address',e.address,'website',null,'instagram',null,'origin',null,'category',e.event_type,'event_date',e.event_date) into r from events e where e.id=p_id and e.status='approved';
  else return null;
  end case;
  return r;
end $$;

revoke all on function public.entity_access_public_ref(text,uuid) from public,anon,authenticated;

commit;
