-- Only the socket-only disposable observer runs this file. Never point it at deployed data.
begin;
create temporary table integrity_observations(id text primary key, policy text, facts jsonb, observed boolean not null);

create function pg_temp.observe(p_id text, p_policy text, p_facts jsonb, stmt text,
  uid uuid default null, claim text default 'user', denied text default '42501', storage_check boolean default false)
returns void language plpgsql as $$
declare allowed boolean;
begin
  begin
    if not storage_check then
      perform set_config('request.jwt.claims', jsonb_build_object('sub', uid,
        'app_metadata', jsonb_build_object('role', claim),
        'role', case when uid is null then 'anon' else 'authenticated' end)::text, true);
      if uid is null then set local role anon; else set local role authenticated; end if;
    end if;
    execute stmt into allowed;
    reset role;
  exception when others then
    if sqlstate <> denied then raise; end if;
    allowed := false;
  end;
  perform set_config('request.jwt.claims', '', true);
  insert into integrity_observations values (p_id, p_policy, p_facts, allowed);
end $$;

do $$
declare
  tag text := 'integrity-' || gen_random_uuid();
  org uuid; other_org uuid; artist uuid; series uuid; eid uuid; artist_event uuid;
  member uuid := gen_random_uuid(); mgr uuid := gen_random_uuid(); editor uuid := gen_random_uuid();
  owner_uid uuid := gen_random_uuid(); admin_uid uuid := gen_random_uuid();
  reviewer_uid uuid := gen_random_uuid(); suspended uuid := gen_random_uuid();
  sid uuid; school uuid; s text; person record; command text;
  future_date timestamptz := now() + interval '5 days';
  ack jsonb := '{"admission_payments":true,"signup_counts":true,"guest_notices":true,"version":"2026-11-14"}';
begin
  insert into auth.users (id, email, email_confirmed_at)
  select u, u || '@example.test', now() from unnest(array[member,mgr,editor,owner_uid,admin_uid,reviewer_uid,suspended]) u;
  update public.profiles set status = case when id = suspended then 'suspended' else 'active' end,
    onboarding_completed_at = now() where id in (member,mgr,editor,owner_uid,admin_uid,reviewer_uid,suspended);
  insert into public.organizers(name,status) values (tag || ' A','active') returning id into org;
  insert into public.organizers(name,status) values (tag || ' B','active') returning id into other_org;
  insert into public.organizer_members(organizer_id,user_id,member_role,status) values
    (org,mgr,'manager','active'),(org,editor,'editor','active'),(other_org,owner_uid,'owner','active');
  insert into public.instructors(name,slug,status) values (tag,tag,'active') returning id into artist;
  insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values
    ('instructor',artist,owner_uid,'owner','active'),('instructor',artist,editor,'editor','active');
  insert into public.event_series(name,slug) values (tag,tag) returning id into series;

  insert into public.metros(slug,name) values (tag,tag);
  foreach s in array array['draft','pending','approved','rejected','cancelled','archived'] loop
    insert into public.events(title,event_type,city,event_date,status) values (tag,'social',tag,future_date,s) returning id into eid;
    perform pg_temp.observe('event-' || s, 'public_event', jsonb_build_object('status',s),
      format('select exists(select 1 from public.public_events where id=%L)',eid));
  end loop;
  -- Use this fixture's own metro so seed data cannot make a missing row look visible.
  command := format('select exists(select 1 from public.public_active_locations where city=%L)',tag);
  update public.metros set status='archived' where slug=tag;
  perform pg_temp.observe('location-archived', 'active_location', '{"status":"approved","upcoming":true,"metro_active":false}',command);
  update public.metros set status='active' where slug=tag;
  perform pg_temp.observe('location-active', 'active_location', '{"status":"approved","upcoming":true,"metro_active":true}',command);
  update public.events set event_date=now()-interval '1 day' where city=tag;
  perform pg_temp.observe('location-past', 'active_location', '{"status":"approved","upcoming":false,"metro_active":true}',command);

  insert into public.events(title,event_type,city,event_date,status,organizer_id)
    values (tag,'social','boston',future_date,'draft',org) returning id into eid;
  command := format('with changed as materialized (select public.organizer_update_event(%L,%L)) select count(*)=1 from changed',eid, jsonb_build_object('title',tag || ' updated'));
  for person in select * from (values
    ('manager',mgr,'user','manager'),('editor',editor,'user','editor'),
    ('other-owner',owner_uid,'user','none'),('admin',admin_uid,'admin','none')
  ) as people(label,uid,claim,membership) loop
    perform pg_temp.observe('host-' || person.label,'organizer_update',jsonb_build_object(
      'signed_in',true,'active_account',true,'admin',person.claim='admin','moderator',false,
      'active_organizer',true,'membership',person.membership),command,person.uid,person.claim);
  end loop;
  for person in select * from (values ('no-ack',false,'{}'::jsonb),('valid-ack',true,ack)) as a(label,has_ack,value) order by has_ack loop
    perform pg_temp.observe('host-' || person.label,'organizer_publish',jsonb_build_object(
      'signed_in',true,'active_account',true,'admin',false,'moderator',false,'active_organizer',true,
      'membership','manager','status','draft','has_ack',person.has_ack,'required_fields',true),
      format('with changed as materialized (select public.organizer_publish_event(%L,%L)) select count(*)=1 from changed',eid,person.value),
      mgr,denied=>'22023');
  end loop;

  insert into public.events(title,event_type,city,event_date,status,source_type,artist_id,rsvp_enabled,price_type)
    values (tag,'workshop','boston',future_date,'draft','artist',artist,false,'free') returning id into artist_event;
  command := format('select public.artist_rsvp_list(%L) is not null',artist_event);
  for person in select * from (values ('owner',owner_uid,'user','owner'),
    ('editor',editor,'user','editor'),('admin',admin_uid,'admin','none')
  ) as people(label,uid,claim,membership) loop
    perform pg_temp.observe('artist-' || person.label,'artist_manage',jsonb_build_object(
      'signed_in',true,'active_account',true,'active_artist',true,'membership',person.membership),command,person.uid,person.claim);
  end loop;
  command := format('with changed as materialized (select public.artist_event_publish(%L,%L)) select count(*)=1 from changed',artist_event,ack);
  for person in select * from (values ('rsvp-off',false),('rsvp-on',true)) as a(label,rsvp_enabled) order by rsvp_enabled loop
    update public.events set rsvp_enabled=person.rsvp_enabled where id=artist_event;
    perform pg_temp.observe('artist-' || person.label,'artist_publish',jsonb_build_object(
      'signed_in',true,'active_account',true,'active_artist',true,'membership','owner','status','draft',
      'has_ack',true,'has_organizer',false,'has_series',false,'recurring',false,
      'workshop',true,'rsvp_enabled',person.rsvp_enabled,'valid_rsvp_settings',true),command,owner_uid,denied=>'22023');
  end loop;

  for person in select * from (values ('reviewer',reviewer_uid,'moderator',true),
    ('member',member,'user',true),('suspended',suspended,'moderator',false)
  ) as people(label,uid,claim,active) loop
    insert into public.event_submissions(status,submitted_data) values ('pending',jsonb_build_object(
      'title',tag,'event_type','social','city','boston','event_date',future_date)) returning id into sid;
    perform pg_temp.observe('submission-' || person.label,'moderator_approve',jsonb_build_object(
      'signed_in',true,'active_account',person.active,'admin',false,'moderator',person.claim='moderator',
      'approvable_submission',true,'required_fields',true,'taxonomy_valid',true),
      format('select public.approve_event_submission(%L,''{}'') is not null',sid),person.uid,person.claim);
  end loop;
  for person in select * from (values ('switch-off',false,''),('recurring',true,'weekly'),('eligible',true,'')) as p(label,enabled,recurrence) loop
    update public.platform_settings set registered_auto_publish_enabled=person.enabled,allow_registered_user_submissions=true where singleton;
    insert into public.event_submissions(status,submitter_id,submitted_data) values ('pending',member,jsonb_build_object(
      'title',tag,'event_type','social','city','boston','event_date',future_date,'recurrence',person.recurrence)) returning id into sid;
    perform pg_temp.observe('member-' || person.label,'member_publish',jsonb_build_object(
      'signed_in',true,'active_account',true,'owned',true,'status','pending','confirmed_email',true,
      'quota_available',true,'self_publish_enabled',person.enabled,'registered_intake_open',true,
      'recurring',person.recurrence <> '', 'payload_valid',true),
      format('select (public.publish_own_event_submission(%L)->>''published'')::boolean',sid),member);
  end loop;

  insert into public.schools(name,slug,status,city) values(tag,tag,'active','Fixture Locality') returning id into school;
  perform pg_temp.observe('school-no-metro','school_public','{"active_school":true}',
    format('select exists(select 1 from public.public_schools where id=%L)',school));
  update public.schools set status='needs_review' where id=school;
  perform pg_temp.observe('school-needs-review','school_public','{"active_school":false}',
    format('select exists(select 1 from public.public_schools where id=%L)',school));
  perform pg_temp.observe('school-null-metro-borough','school_borough',
    '{"has_borough":true,"metro_known":false,"nyc_metro":false,"valid_borough":true}',
    format('update public.schools set borough=''brooklyn'' where id=%L returning borough is not null',school),
    denied=>'23514',storage_check=>true);

  perform pg_temp.observe('school-boston-borough','school_borough',
    '{"has_borough":true,"metro_known":true,"nyc_metro":false,"valid_borough":true}',
    format('update public.schools set metro_slug=''boston'',borough=''brooklyn'' where id=%L returning borough is not null',school),
    denied=>'23514',storage_check=>true);
  perform pg_temp.observe('school-nyc-borough','school_borough',
    '{"has_borough":true,"metro_known":true,"nyc_metro":true,"valid_borough":true}',
    format('update public.schools set metro_slug=''new-york-city'',borough=''brooklyn'' where id=%L returning borough is not null',school),
    denied=>'23514',storage_check=>true);
  update public.organizers set status='suspended' where id=other_org;
  perform pg_temp.observe('organizer-suspended-link','organizer_link','{"sends_new_link":true,"organizer_status":"suspended"}',
    format('update public.events set organizer_id=%L where id=%L returning organizer_id is not null',other_org,eid),
    denied=>'22023',storage_check=>true);
  update public.organizers set status='active' where id=other_org;
  perform pg_temp.observe('organizer-active-link','organizer_link','{"sends_new_link":true,"organizer_status":"active"}',
    format('update public.events set organizer_id=%L where id=%L returning organizer_id is not null',other_org,eid),
    denied=>'22023',storage_check=>true);
  -- Constraint outcomes, not role checks; evaluate valid controls alongside rejected links.
  perform pg_temp.observe('neighborhood-matched','event_neighborhood','{"has_neighborhood":true,"neighborhood_matches_parent":true}',
    format('update public.events set city=''new-york-city'',sublocation=''brooklyn'',neighborhood=''williamsburg'' where id=%L returning neighborhood is not null',eid),
    denied=>'22023',storage_check=>true);
  perform pg_temp.observe('neighborhood-wrong-parent','event_neighborhood','{"has_neighborhood":true,"neighborhood_matches_parent":false}',
    format('update public.events set neighborhood=''astoria'' where id=%L returning neighborhood is not null',eid),
    denied=>'22023',storage_check=>true);
  perform pg_temp.observe('series-present','series_reference','{"has_series":true,"series_exists":true}',
    format('update public.events set series_id=%L where id=%L returning series_id is not null',series,eid),denied=>'23503',storage_check=>true);
  perform pg_temp.observe('series-missing','series_reference','{"has_series":true,"series_exists":false}',
    format('update public.events set series_id=%L where id=%L returning series_id is not null',gen_random_uuid(),eid),denied=>'23503',storage_check=>true);

  command := format('insert into public.events(title,event_type,city,event_date,status,source_type) values (%L,''social'',''boston'',%L,''pending'',''imported'')',tag,future_date);
  -- Avoid RETURNING: anon lacks SELECT, so the probe measures INSERT rather than read-back permission.
  for person in select * from (values ('member',member,'user'),('reviewer',reviewer_uid,'moderator'),
    ('admin',admin_uid,'admin'),('anonymous',null::uuid,'user')
  ) as people(label,uid,claim) loop
    perform pg_temp.observe('import-' || person.label,'import_insert',jsonb_build_object('signed_in',person.uid is not null,
      'admin',person.claim='admin','moderator',person.claim='moderator','source_imported',true),
      'with inserted as (' || command || ') select true',person.uid,person.claim);
  end loop;
end $$;

select jsonb_agg(to_jsonb(o) order by id) from integrity_observations o;
rollback;
