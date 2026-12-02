-- Session 57: multiple artist specialties while preserving the linked
-- instructor identity and old /i/:slug URLs.

begin;

create or replace function pg_temp.patch_fn(p_src text, p_old text, p_new text)
returns text
language plpgsql
as $$
begin
  if position(p_old in p_src) = 0 then
    raise notice 'Patch anchor missing: %', left(p_old, 180);
    return p_src;
  end if;
  return replace(p_src, p_old, p_new);
end $$;

alter table public.artists drop constraint if exists artists_roles_valid;
alter table public.artists add constraint artists_roles_valid
  check (
    cardinality(roles) > 0
    and roles <@ array['singer','musician','band','dance_performer','instructor']::text[]
  );

-- Public refs expose specialties without changing kind, route or identity.
create or replace function public.entity_access_public_ref(p_kind text,p_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare r jsonb;
begin
  case p_kind
  when 'series' then select jsonb_build_object('kind',p_kind,'id',s.id,'name',s.name,'slug',s.slug,'description',s.description,'image_url',s.image_url,'city',s.city,'state_region',null,'country',null,'address',null,'website',null,'instagram',null,'origin',null,'category',null) into r from event_series s where s.id=p_id and s.status='active';
  when 'organizer' then select jsonb_build_object('kind',p_kind,'id',o.id,'name',o.name,'slug',o.slug,'description',o.description,'image_url',o.logo_url,'city',o.primary_city,'state_region',o.state_region,'country',o.country,'address',null,'website',o.website,'instagram',o.instagram,'origin',null,'category',o.organizer_type) into r from organizers o where o.id=p_id and o.status='active';
  when 'venue' then select jsonb_build_object('kind',p_kind,'id',v.id,'name',v.name,'slug',v.slug,'description',null,'image_url',null,'city',v.city,'state_region',v.state_region,'country',v.country,'address',v.address_line1,'website',v.website,'instagram',v.instagram,'origin',null,'category',null) into r from venues v where v.id=p_id and v.status='active';
  when 'school' then select jsonb_build_object('kind',p_kind,'id',s.id,'name',s.name,'slug',s.slug,'description',s.description,'image_url',s.image_url,'city',s.city,'state_region',s.state_region,'country',s.country,'address',s.address_line1,'website',s.website,'instagram',s.instagram,'origin',null,'category',null) into r from schools s where s.id=p_id and s.status='active';
  when 'instructor' then select jsonb_build_object('kind',p_kind,'id',i.id,'name',i.name,'slug',i.slug,'description',coalesce(i.description,i.organization),'image_url',i.image_url,'city',i.city,'state_region',i.state_region,'country',i.country,'address',null,'website',i.website,'instagram',i.instagram,'origin',null,'category',null,'specialties',coalesce((select a.roles from public.artists a where a.instructor_id=i.id and a.status='active' limit 1),array['instructor']::text[])) into r from public.instructors i where i.id=p_id and i.status='active';
  when 'artist' then select jsonb_build_object('kind',p_kind,'id',a.id,'name',a.name,'slug',a.slug,'description',a.description,'image_url',a.image_url,'city',a.city,'state_region',a.state_region,'country',a.country,'address',null,'website',a.website,'instagram',a.instagram,'origin',null,'category',a.roles[1],'specialties',a.roles) into r from public.artists a where a.id=p_id and a.status='active';
  when 'dj' then select jsonb_build_object('kind',p_kind,'id',d.id,'name',d.name,'slug',d.slug,'description',d.description,'image_url',d.image_url,'city',d.city,'state_region',d.state_region,'country',d.country,'address',null,'website',d.website,'instagram',d.instagram,'origin',null,'category',null) into r from djs d where d.id=p_id and d.status='active';
  when 'city' then select jsonb_build_object('kind',p_kind,'id',m.id,'name',m.name,'slug',m.slug,'description',null,'image_url',null,'city',m.slug,'state_region',m.state_region,'country',m.country_code,'address',null,'website',null,'instagram',null,'origin',null,'category',null) into r from metros m where m.id=p_id and m.status='active';
  when 'style' then select jsonb_build_object('kind',p_kind,'id',t.id,'name',t.name,'slug',t.slug,'description',t.description,'image_url',null,'city',null,'state_region',null,'country',null,'address',null,'website',null,'instagram',null,'origin',null,'category',t.category) into r from taxonomy_terms t where t.id=p_id and t.status='active';
  when 'event' then select jsonb_build_object('kind',p_kind,'id',e.id,'name',e.title,'slug',e.slug,'description',e.description,'image_url',coalesce(e.image_url,e.poster_image_url),'city',e.city,'state_region',null,'country',null,'address',e.address,'website',null,'instagram',null,'origin',null,'category',e.event_type,'event_date',e.event_date) into r from events e where e.id=p_id and e.status='approved';
  else return null;
  end case;
  return r;
end $$;

revoke all on function public.entity_access_public_ref(text,uuid) from public,anon,authenticated;

-- Workspace reads show the linked artist specialties.
do $patch$
declare
  v text;
begin
  v := pg_get_functiondef('public.entity_workspace(text,uuid)'::regprocedure);
  v := pg_temp.patch_fn(v,
    $old$'instagram', i.instagram, 'description', i.description, 'image_url', i.image_url)$old$,
    $new$'instagram', i.instagram, 'description', i.description, 'image_url', i.image_url,
      'specialties', coalesce((select a.roles from public.artists a where a.instructor_id=i.id and a.status='active' limit 1), array['instructor']::text[]))$new$);
  execute v;
end
$patch$;

-- Profile save adds specialties to the existing instructor/listing contract.
do $patch$
declare
  v text;
begin
  v := pg_get_functiondef('public.entity_profile_save(text,uuid,jsonb)'::regprocedure);
  v := pg_temp.patch_fn(v,
    $old$declare
  v_allowed text[];
  v_key text;
begin$old$,
    $new$declare
  v_allowed text[];
  v_key text;
  v_specialties text[];
begin$new$);
  v := pg_temp.patch_fn(v,
    $old$when 'instructor' then array['description', 'image_url', 'website', 'instagram', 'organization']$old$,
    $new$when 'instructor' then array['description', 'image_url', 'website', 'instagram', 'organization', 'specialties']$new$);
  v := pg_temp.patch_fn(v,
    $old$elsif p_kind = 'instructor' then
    update public.instructors set
      description  = case when p_payload ? 'description'  then nullif(btrim(p_payload->>'description'), '')  else description end,
      image_url    = case when p_payload ? 'image_url'    then nullif(btrim(p_payload->>'image_url'), '')    else image_url end,
      website      = case when p_payload ? 'website'      then nullif(btrim(p_payload->>'website'), '')      else website end,
      instagram    = case when p_payload ? 'instagram'    then nullif(btrim(p_payload->>'instagram'), '')    else instagram end,
      organization = case when p_payload ? 'organization' then nullif(btrim(p_payload->>'organization'), '') else organization end,
      updated_at   = now()
     where id = p_id;$old$,
    $new$elsif p_kind = 'instructor' then
    update public.instructors set
      description  = case when p_payload ? 'description'  then nullif(btrim(p_payload->>'description'), '')  else description end,
      image_url    = case when p_payload ? 'image_url'    then nullif(btrim(p_payload->>'image_url'), '')    else image_url end,
      website      = case when p_payload ? 'website'      then nullif(btrim(p_payload->>'website'), '')      else website end,
      instagram    = case when p_payload ? 'instagram'    then nullif(btrim(p_payload->>'instagram'), '')    else instagram end,
      organization = case when p_payload ? 'organization' then nullif(btrim(p_payload->>'organization'), '') else organization end,
      updated_at   = now()
     where id = p_id;

    if p_payload ? 'specialties' then
      if jsonb_typeof(p_payload->'specialties') <> 'array'
         or jsonb_array_length(p_payload->'specialties') > 3
      then
        raise exception 'Choose instructor, musician and dance performer specialties.' using errcode='22023';
      end if;
      select coalesce(array_agg(distinct btrim(value)), array[]::text[])
        into v_specialties
        from jsonb_array_elements_text(p_payload->'specialties') as elements(value)
       where btrim(value) in ('musician','dance_performer','instructor');
      if v_specialties is null or cardinality(v_specialties)=0 then
        v_specialties := array['instructor']::text[];
      elsif not ('instructor'=any(v_specialties)) then
        v_specialties := v_specialties || 'instructor';
      end if;
      if cardinality(v_specialties) > 3
         or exists (select 1 from unnest(v_specialties) s where s not in ('musician','dance_performer','instructor'))
      then
        raise exception 'Choose only instructor, musician or dance performer.' using errcode='22023';
      end if;

      update public.artists set roles=v_specialties, updated_at=now()
       where instructor_id=p_id;
      if not found then
        insert into public.artists(name,slug,entity_type,roles,description,image_url,city,state_region,country,website,instagram,status,source_type,instructor_id)
        select i.name,i.slug,'person',v_specialties,i.description,i.image_url,i.city,i.state_region,i.country,i.website,i.instagram,'active','admin',i.id
          from public.instructors i where i.id=p_id
        on conflict (slug) do update set instructor_id=excluded.instructor_id, roles=excluded.roles, status='active', updated_at=now();
      end if;
    end if;$new$);
  execute v;
end
$patch$;

commit;
