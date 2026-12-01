begin;

-- Only explicitly public values go here. No join to auth.users or member profiles.
alter table public.djs add column presentation jsonb not null default '{}' check (
  jsonb_typeof(presentation) = 'object' and
  presentation - array['display_name','personal_status','booking_email','theme','accent','pattern','panel_header'] = '{}'::jsonb and
  length(presentation->>'display_name') <= 100 and length(presentation->>'personal_status') <= 140 and
  length(presentation->>'booking_email') <= 254 and
  (presentation->>'booking_email') ~ '^[A-Za-z0-9._%+''-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$' and
  (presentation->>'theme') in ('original','underground','classic-vinyl','neon-nights','golden-era') and
  (presentation->>'accent') in ('preset','berry','teal','gold') and
  (presentation->>'pattern') in ('preset','plain','dots','grooves') and
  (presentation->>'panel_header') in ('preset','solid','stripe')
);

-- Only the Edge processor may register a decoded, sanitized object for a listing.
create table public.dj_processed_photos (
  url text primary key, dj_id uuid not null references public.djs(id) on delete cascade,
  slot text not null check (slot in ('portrait','cover'))
);
alter table public.dj_processed_photos enable row level security;
revoke all on public.dj_processed_photos from public,anon,authenticated;
grant select,insert on public.dj_processed_photos to service_role;

-- Assert patch sites rather than replacing other entity kinds' deployed branches.
create function pg_temp.dj_patch(fn regprocedure, needle text, replacement text) returns void language plpgsql as $$
declare src text := pg_get_functiondef(fn);
begin
  if (length(src)-length(replace(src,needle,'')))/length(needle) <> 1 then raise exception 'Unexpected definition of %: %', fn, needle; end if;
  execute replace(src,needle,replacement);
end $$;

select pg_temp.dj_patch('public.dj_public_profile(uuid)', 'select jsonb_build_object(', 'select d.presentation || jsonb_build_object(');
select pg_temp.dj_patch('public.entity_workspace(text,uuid)', $$'top_friends', public.dj_workspace_top_friends(d.id))$$, $$'top_friends', public.dj_workspace_top_friends(d.id)) || d.presentation$$);
select pg_temp.dj_patch('public.dj_top_friends_save(uuid,jsonb)', $$array['owner', 'manager']$$, $$array['owner']$$);
select pg_temp.dj_patch('public.entity_profile_save(text,uuid,jsonb)', $$'social_links', 'music_links']$$, $$'social_links', 'music_links','display_name','personal_status','booking_email','theme','accent','pattern','panel_header','top_friends']$$);
select pg_temp.dj_patch('public.entity_profile_save(text,uuid,jsonb)', 'perform public.dj_profile_payload_check(p_payload);', $body$
    perform public.entity_workspace_require('dj', p_id, array['owner']);
    perform public.dj_profile_payload_check(p_payload);
    if p_payload ? 'top_friends' then perform public.dj_top_friends_save(p_id,p_payload->'top_friends'); end if;
    if exists (select 1 from jsonb_each(p_payload) kv where key = any(array['display_name','personal_status','booking_email','theme','accent','pattern','panel_header']) and jsonb_typeof(value) not in ('string','null')) then
      raise exception 'Profile settings must be text.' using errcode='22023';
    end if;
    for v_key in select unnest(array['image_url','cover_image_url']) loop
      if nullif(btrim(p_payload->>v_key),'') is not null
         and not exists(select 1 from public.djs d where d.id=p_id and (case v_key when 'image_url' then d.image_url else d.cover_image_url end)=p_payload->>v_key)
         and not exists(select 1 from public.dj_processed_photos where dj_id=p_id and slot=case v_key when 'image_url' then 'portrait' else 'cover' end and url=p_payload->>v_key) then
        raise exception 'Choose a validated photo uploaded for this DJ.' using errcode='22023';
      end if;
    end loop;
$body$);
select pg_temp.dj_patch('public.entity_profile_save(text,uuid,jsonb)', 'update public.djs set', $body$update public.djs set
    presentation = jsonb_strip_nulls(presentation || coalesce((select jsonb_object_agg(key,nullif(btrim(value),'')) from jsonb_each_text(p_payload) where key = any(array['display_name','personal_status','booking_email','theme','accent','pattern','panel_header'])), '{}'::jsonb)),$body$);

select pg_temp.dj_patch('public.entity_claim_submit(text,uuid,text,text)', 'insert into public.entity_claims', $body$if p_kind='dj' and (nullif(btrim(p_message),'') is null or p_relationship not in ('self','manager')) then
    raise exception 'Describe how an administrator can independently verify your affiliation.' using errcode='22023'; end if;
  insert into public.entity_claims$body$);
select pg_temp.dj_patch('public.admin_review_entity_claim(uuid,boolean,text)', 'if p_approve then', $body$if c.entity_kind='dj' and p_approve then
    perform 1 from public.djs where id=c.entity_id and status='active' for update;
    if not found or not public.account_is_active(c.user_id) then raise exception 'The DJ and claimant must be active.' using errcode='23514'; end if;
    if c.user_id=auth.uid() or nullif(btrim(p_note),'') is null then raise exception 'A different administrator must document independent verification.' using errcode='22023'; end if;
    if exists(select 1 from public.entity_members where entity_kind='dj' and entity_id=c.entity_id and status='active' and member_role='owner') then
      raise exception 'This DJ already has an owner. Review existing ownership first.' using errcode='23514'; end if;
  end if;
  if p_approve then$body$);

-- Generic team upserts cannot promote, demote or silently replace a DJ owner.
select pg_temp.dj_patch('public.entity_member_add(text,uuid,text,text)', 'insert into public.entity_members', $body$if p_kind='dj' and (p_role='owner' or exists(select 1 from public.entity_members where entity_kind=p_kind and entity_id=p_id and user_id=v_user and member_role='owner' and status='active')) then
    raise exception 'DJ ownership changes require administrator review.' using errcode='42501'; end if;
  insert into public.entity_members$body$);
select pg_temp.dj_patch('public.entity_member_update(text,uuid,uuid,text,boolean)', 'update public.entity_members', $body$if p_kind='dj' and (p_role='owner' or exists(select 1 from public.entity_members where entity_kind=p_kind and entity_id=p_id and user_id=p_user_id and member_role='owner' and status='active')) then
    raise exception 'DJ ownership changes require administrator review.' using errcode='42501'; end if;
  update public.entity_members$body$);
-- Serialize all membership decisions on the listing, including concurrent team upserts.
do $$ declare fn regprocedure; begin
  foreach fn in array array['public.entity_member_add(text,uuid,text,text)'::regprocedure,'public.entity_member_update(text,uuid,uuid,text,boolean)'::regprocedure] loop
    perform pg_temp.dj_patch(fn, 'perform public.entity_workspace_require', 'if p_kind=''dj'' then perform 1 from public.djs where id=p_id for update; end if; perform public.entity_workspace_require');
  end loop;
end $$;

create function public.admin_revoke_dj_owner(p_id uuid,p_user_id uuid,p_reason text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if not public.is_admin() or not public.account_is_active(auth.uid()) then raise exception 'Administrator required.' using errcode='42501'; end if;
  if nullif(btrim(p_reason),'') is null or length(p_reason)>2000 then raise exception 'Give a reason, up to 2,000 characters.' using errcode='22023'; end if;
  perform 1 from public.djs where id=p_id for update;
  update public.entity_members set status='removed',updated_at=now() where entity_kind='dj' and entity_id=p_id and user_id=p_user_id and member_role='owner' and status='active';
  if not found then raise exception 'Active DJ owner not found.' using errcode='P0002'; end if;
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata,reason,target_type,target_id) values(auth.uid(),'dj_owner.revoked','dj',p_id,jsonb_build_object('user_id',p_user_id),btrim(p_reason),'dj',p_id);
end $$;
revoke all on function public.admin_revoke_dj_owner(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.admin_revoke_dj_owner(uuid,uuid,text) to authenticated;

create function public.dj_photo_authorize(p_id uuid) returns void language plpgsql stable security definer set search_path=public,pg_temp as $$
begin perform public.entity_workspace_require('dj',p_id,array['owner']); end $$;
revoke all on function public.dj_photo_authorize(uuid) from public,anon,authenticated;
grant execute on function public.dj_photo_authorize(uuid) to authenticated;

-- Only the trusted image processor writes here; public readers receive re-encoded JPEGs.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('dj-photos','dj-photos',true,4194304,array['image/jpeg']);
create policy dj_processor_only_insert on storage.objects as restrictive for insert to authenticated, anon with check (bucket_id <> 'dj-photos');
create policy dj_processor_only_update on storage.objects as restrictive for update to authenticated, anon using (bucket_id <> 'dj-photos') with check (bucket_id <> 'dj-photos');
create policy dj_processor_only_delete on storage.objects as restrictive for delete to authenticated, anon using (bucket_id <> 'dj-photos');
notify pgrst,'reload schema';
commit;
