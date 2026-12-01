-- Production-only history row 20261019174222 (fix_save_event_with_entities_timezone), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: none; this change exists only in production.
-- Statements as recorded by production (1). Archive only: do not run.

-- Fix series-linked event saves; retain signature, security and trigger validation.
DO $guard$
BEGIN
 IF md5(pg_get_functiondef('public.save_event_with_entities(uuid,jsonb,boolean)'::regprocedure)) <> '92e699a542d5c05a8f47d37b7047badf' THEN
   RAISE EXCEPTION 'save_event_with_entities changed since inspection; re-inspect before applying';
 END IF;
END
$guard$;
CREATE OR REPLACE FUNCTION public.save_event_with_entities(p_event_id uuid, p_payload jsonb, p_publish boolean DEFAULT NULL::boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
 v_uid uuid:=auth.uid(); e public.events%rowtype; v_id uuid; v_series uuid; v_venue uuid; v_org uuid; v_result jsonb; v_ctx jsonb; v_review jsonb; v_term_ids uuid[]; v_has_review boolean; v_image text;
 v_title text; v_description text; v_event_type text; v_city text; v_event_date timestamptz; v_event_time text; v_location text; v_address text; v_price_type text; v_price_amount numeric; v_rsvp text; v_host text; v_recurrence text; v_c_email text; v_c_ig text; v_c_web text; v_gallery text[]; v_timezone text;
begin
 if v_uid is null or not public.is_moderator() or not public.account_is_active(v_uid) then raise exception 'Moderator role required' using errcode='42501'; end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' then raise exception 'payload must be a JSON object' using errcode='22023'; end if;
 if p_event_id is not null then select * into e from events where id=p_event_id for update; if not found then raise exception 'Event not found' using errcode='P0002'; end if; end if;
 v_title:=nullif(btrim(p_payload->>'title'),''); v_description:=nullif(btrim(p_payload->>'description'),''); v_event_type:=nullif(btrim(p_payload->>'event_type'),''); v_city:=nullif(btrim(p_payload->>'city'),''); v_event_date:=nullif(btrim(p_payload->>'event_date'),'')::timestamptz; v_event_time:=nullif(btrim(p_payload->>'event_time'),''); v_location:=nullif(btrim(p_payload->>'location'),''); v_address:=nullif(btrim(p_payload->>'address'),''); v_price_type:=nullif(btrim(p_payload->>'price_type'),''); v_price_amount:=nullif(btrim(p_payload->>'price_amount'),'')::numeric; v_rsvp:=nullif(btrim(p_payload->>'rsvp_link'),''); v_host:=nullif(btrim(p_payload->>'host'),''); v_image:=nullif(btrim(p_payload->>'image_url'),''); v_recurrence:=nullif(btrim(p_payload->>'recurrence'),''); v_c_email:=nullif(btrim(p_payload->>'contact_email'),''); v_c_ig:=nullif(btrim(p_payload->>'contact_instagram'),''); v_c_web:=nullif(btrim(p_payload->>'contact_website'),'');
 v_gallery:=case when jsonb_typeof(p_payload->'gallery')='array' then array(select jsonb_array_elements_text(p_payload->'gallery')) else null end;
 if jsonb_exists(p_payload,'taxonomy_term_ids') and jsonb_typeof(p_payload->'taxonomy_term_ids')<>'null' then if jsonb_typeof(p_payload->'taxonomy_term_ids')<>'array' then raise exception 'taxonomy_term_ids must be an array' using errcode='22023'; end if; v_term_ids:=array(select distinct x::uuid from jsonb_array_elements_text(p_payload->'taxonomy_term_ids') x); if (select count(*) from taxonomy_terms where id=any(v_term_ids))<>cardinality(v_term_ids) then raise exception 'Unknown taxonomy term' using errcode='22023'; end if; elsif jsonb_exists(p_payload,'taxonomy_term_ids') then v_term_ids:='{}'; end if;
 if p_event_id is null and (v_title is null or v_event_type is null or v_city is null or v_event_date is null) then raise exception 'title, event_type, city and event_date are required' using errcode='22023'; end if;
 if p_event_id is not null and ((p_payload?'title' and v_title is null) or (p_payload?'event_type' and v_event_type is null) or (p_payload?'city' and v_city is null) or (p_payload?'event_date' and v_event_date is null)) then raise exception 'Required event fields cannot be blank' using errcode='22023'; end if;
 v_venue:=case when p_payload?'venue_id' then public.flyer_uuid_or_null(p_payload->>'venue_id') when p_event_id is not null then e.venue_id end;
 v_org:=case when p_payload?'organizer_id' then public.flyer_uuid_or_null(p_payload->>'organizer_id') when p_event_id is not null then e.organizer_id end;
 v_series:=case when p_payload?'series_id' then public.flyer_uuid_or_null(p_payload->>'series_id') when p_event_id is not null then e.series_id end;
 if p_payload?'venue_id' and nullif(p_payload->>'venue_id','') is not null and v_venue is null then raise exception 'Invalid venue_id' using errcode='22023'; end if;
 if p_payload?'organizer_id' and nullif(p_payload->>'organizer_id','') is not null and v_org is null then raise exception 'Invalid organizer_id' using errcode='22023'; end if;
 if p_payload?'series_id' and nullif(p_payload->>'series_id','') is not null and v_series is null then raise exception 'Invalid series_id' using errcode='22023'; end if;
 if v_series is not null and not exists(select 1 from event_series where id=v_series and status<>'archived') then raise exception 'Series not found or archived' using errcode='22023'; end if;
 -- Preserve an explicit event timezone; otherwise use the existing event value.
 v_timezone := case when p_payload ? 'timezone'
   then nullif(btrim(p_payload->>'timezone'), '') else e.timezone end;
 if v_timezone is not null and p_payload ? 'timezone' and not exists (
   select 1 from pg_catalog.pg_timezone_names where name = v_timezone
 ) then
   raise exception 'Invalid event timezone' using errcode = '22023';
 end if;
 -- Series-linked saves must have a valid timezone BEFORE the events trigger runs.
 if v_series is not null and (v_timezone is null or not exists (
   select 1 from pg_catalog.pg_timezone_names where name = v_timezone
 )) then
   select timezone into v_timezone from public.event_series where id = v_series;
 end if;
 v_has_review:=jsonb_exists(p_payload,'entity_review'); v_review:=case when v_has_review and jsonb_typeof(p_payload->'entity_review')='object' then p_payload->'entity_review' end;
 if v_has_review and jsonb_typeof(p_payload->'entity_review') not in ('object','null') then raise exception 'entity_review must be object or null' using errcode='22023'; end if;
 if p_event_id is null then
  insert into events(title,description,event_type,event_date,event_time,location,address,price_type,price_amount,rsvp_link,host,image_url,recurrence,contact_email,contact_instagram,contact_website,gallery,city,status,source_type,submitter_id,submitter_email,submitter_name,venue_id,organizer_id,series_id,timezone)
  values(v_title,v_description,v_event_type,v_event_date,v_event_time,v_location,v_address,v_price_type,v_price_amount,v_rsvp,v_host,v_image,v_recurrence,v_c_email,v_c_ig,v_c_web,v_gallery,v_city,case when coalesce(p_publish,false) then 'approved' else 'draft' end,case when public.is_admin() then 'admin' else 'moderator' end,v_uid,auth.jwt()->>'email','Salsa Segura',v_venue,v_org,v_series,v_timezone) returning id into v_id;
 else
  v_id:=p_event_id;
  update events set title=case when p_payload?'title' then v_title else title end,description=case when p_payload?'description' then v_description else description end,event_type=case when p_payload?'event_type' then v_event_type else event_type end,city=case when p_payload?'city' then v_city else city end,event_date=case when p_payload?'event_date' then v_event_date else event_date end,event_time=case when p_payload?'event_time' then v_event_time else event_time end,location=case when p_payload?'location' then v_location else location end,address=case when p_payload?'address' then v_address else address end,price_type=case when p_payload?'price_type' then v_price_type else price_type end,price_amount=case when p_payload?'price_amount' then v_price_amount else price_amount end,rsvp_link=case when p_payload?'rsvp_link' then v_rsvp else rsvp_link end,host=case when p_payload?'host' then v_host else host end,image_url=case when p_payload?'image_url' then v_image else image_url end,recurrence=case when p_payload?'recurrence' then v_recurrence else recurrence end,contact_email=case when p_payload?'contact_email' then v_c_email else contact_email end,contact_instagram=case when p_payload?'contact_instagram' then v_c_ig else contact_instagram end,contact_website=case when p_payload?'contact_website' then v_c_web else contact_website end,gallery=case when p_payload?'gallery' then v_gallery else gallery end,venue_id=v_venue,organizer_id=v_org,series_id=v_series,timezone=v_timezone,status=case when p_publish is null then status when p_publish then 'approved' else 'draft' end where id=v_id;
 end if;
 if v_review is not null then select image_url into v_image from events where id=v_id; v_ctx:=jsonb_build_object('source_type','flyer_extraction','event_id',v_id,'flyer_url',v_image); v_result:=public.flyer_apply_entity_review(v_review,v_ctx,v_venue,v_org); update events set venue_id=(v_result->>'venue_id')::uuid,organizer_id=(v_result->>'organizer_id')::uuid,entity_review=v_result->'review' where id=v_id; perform public.flyer_sync_event_links(v_id,v_result);
 elsif v_has_review then update events set entity_review=null where id=v_id; end if;
 if v_term_ids is not null then delete from event_taxonomy_terms where event_id=v_id; insert into event_taxonomy_terms(event_id,taxonomy_term_id) select v_id,unnest(v_term_ids) on conflict do nothing; end if;
 -- Entity review may have resolved or replaced canonical links; defaults follow that resolution.
 select venue_id,organizer_id into v_venue,v_org from events where id=v_id;
 if v_series is not null then update event_series set venue_id=coalesce(venue_id,v_venue),organizer_id=coalesce(organizer_id,v_org) where id=v_series; end if;
 return v_id;
end $function$
;
