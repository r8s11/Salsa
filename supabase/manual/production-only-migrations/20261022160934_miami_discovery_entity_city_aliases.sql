-- Production-only history row 20261022160934 (miami_discovery_entity_city_aliases), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: none; this change exists only in production.
-- Statements as recorded by production (1). Archive only: do not run.


CREATE OR REPLACE FUNCTION public.public_entity_directory(
  p_kind text DEFAULT NULL::text,
  p_query text DEFAULT ''::text,
  p_city text DEFAULT NULL::text,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
declare result jsonb;
begin
 if p_kind is not null and p_kind not in ('event','series','organizer','venue','school','instructor','city','style') then return '[]'::jsonb; end if;
 if coalesce(p_limit,50)<1 or coalesce(p_offset,0)<0 then raise exception 'invalid pagination' using errcode='22023'; end if;
 with candidates as (
   select 'event' k,e.id,e.title n,e.slug,e.city c,e.description d from events e where e.status='approved'
   union all select 'series',s.id,s.name,s.slug,s.city,s.description from event_series s where s.status='active'
   union all select 'organizer',o.id,o.name,o.slug,o.primary_city,o.description from organizers o where o.status='active'
   union all select 'venue',v.id,v.name,v.slug,v.city,null::text from venues v where v.status='active'
   union all select 'school',s.id,s.name,s.slug,s.city,s.description from schools s where s.status='active'
   union all select 'instructor',i.id,i.name,i.slug,i.city,coalesce(i.description,i.organization) from instructors i where i.status='active'
   union all select 'city',m.id,m.name,m.slug,m.slug,null::text from metros m where m.status='active'
   union all select 'style',t.id,t.name,t.slug,null::text,t.description from taxonomy_terms t where t.status='active'
 ), refs as (
   select c.k,c.n,c.slug,c.id,public.entity_access_public_ref(c.k,c.id) ref from candidates c
   where (p_kind is null or p_kind=c.k) and (coalesce(p_query,'')='' or c.n ilike '%'||coalesce(p_query,'')||'%' or coalesce(c.d,'') ilike '%'||coalesce(p_query,'')||'%')
     and (
       p_city is null
       or c.c=p_city
       or (
         p_city='miami'
         and c.k in ('school','venue','instructor')
         and lower(coalesce(c.c,'')) in ('miami','miami beach','north miami','north miami beach','doral','west miami','coral gables')
       )
       or exists(select 1 from public.entity_access_events(c.k,c.id) e where e.city=p_city)
     )
 ) select coalesce(jsonb_agg(q.ref order by q.k,q.n,q.id),'[]'::jsonb) into result from (select k,n,id,ref from refs where ref is not null order by k,n,id offset coalesce(p_offset,0) limit least(coalesce(p_limit,50),100)) q;
 return result;
end $function$;
