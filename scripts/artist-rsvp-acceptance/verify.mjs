import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:net';
import { createHmac, randomUUID, createHash } from 'node:crypto';
import { createServer as createHttpServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createAdvancedChecks } from './checks-advanced.mjs';
import { seedLegacyUsername, verifyUsername } from './checks-username.mjs';
let gateway;

const root=resolve(import.meta.dirname,'../..');
const integrityObservations=process.argv.includes('--integrity-observations');
const caseIndex=process.argv.indexOf('--case');
const caseId=caseIndex===-1?'all':process.argv[caseIndex+1];
const serve=process.argv.includes('--serve');
const cases=['U1','U5','U8','U9','U10','U12','F1','F2','F4','F6','F7','F8','F10','R6','K50','K52','K53','K54','K86','K102','K103','K104','K105','K106','K107','K107D','K108','K108P','K119','K109','K110','K101','K112','K122','K123','K124','K125','K155','K163','K131','K132','K133','K134','K135'];
cases.push('DB01');
if (integrityObservations && (serve || caseIndex !== -1)) throw Error('Choose one verification mode');
if (!serve && !cases.includes(caseId) && caseId!=='all') throw Error(`Unknown database case: ${caseId}`);
const temp=await mkdtemp(join(tmpdir(),'artist-rsvp-'));
const bin=execFileSync('pg_config',['--bindir'],{encoding:'utf8'}).trim();
const secret='disposable-artist-rsvp-'+randomUUID();
const children=[]; let started=false;
const port=async()=>{const s=createServer();await new Promise((yes,no)=>s.once('error',no).listen(0,'127.0.0.1',yes));const p=s.address().port;await new Promise(yes=>s.close(yes));return p;};
const pgPort=integrityObservations ? 5432 : await port();
const apiPort=integrityObservations ? null : await port();
const run=(name,args,options={})=>execFileSync(join(bin,name),args,{encoding:'utf8',maxBuffer:8*1024*1024,...options});
const pgEnv={...Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith('PG'))),
 PGHOST:integrityObservations ? temp : '127.0.0.1',PGPORT:String(pgPort),PGUSER:'postgres',PGDATABASE:'postgres',
 ...(integrityObservations ? { PGOPTIONS: '-c client_min_messages=warning' } : {})};
const sql=(text)=>run('psql',['-X','-qAt','-v','ON_ERROR_STOP=1'],{env:pgEnv,input:text}).trim();
const q=v=>`'${String(v).replaceAll("'","''")}'`;
const hash=v=>createHash('sha256').update(v).digest('hex');
function jwt(user,role='authenticated') {const b=v=>Buffer.from(JSON.stringify(v)).toString('base64url');const head=b({alg:'HS256',typ:'JWT'});const body=b({role,sub:user?.id,app_metadata:{role:user?.platform??'user'},email:user?.email,exp:Math.floor(Date.now()/1000)+86400});const unsigned=`${head}.${body}`;return `${unsigned}.${createHmac('sha256',secret).update(unsigned).digest('base64url')}`;}
const service=jwt(null,'service_role');
async function http(path,token,body,method=body===undefined?'GET':'POST') {
 const response=await fetch(`http://127.0.0.1:${apiPort}/${path}`,{method,headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 const text=await response.text();let data;try{data=JSON.parse(text)}catch{data=text}return {ok:response.ok,status:response.status,data};
}
async function rpc(name,user,args,allowFailure=false){const res=await http(`rpc/${name}`,typeof user==='string'?user:user?jwt(user):null,args);if(!allowFailure)assert.ok(res.ok,`${name}: ${JSON.stringify(res.data)}`);return res.data;}
const ack={admission_payments:true,signup_counts:true,guest_notices:true,version:'2026-11-14'};
const base={title:'Musicality, with intention.',event_type:'workshop',event_types:['class','workshop'],city:'new-york-city',event_date:'2099-12-05T19:00:00Z',event_time:'14:00',price_type:'paid',rsvp_link:'https://artist.example/pay',rsvp_enabled:true,rsvp_limit:30,publication_ack:ack};
let users,artist,otherArtist,organizer;
async function create(payload={},published=true,actor=users.owner){return rpc('artist_event_create',actor,{p_artist_id:artist,p_payload:{...base,...payload},p_publish:published});}
async function submit(event,email,extra={}){return rpc('artist_rsvp_submit',service,{p_event_id:event,p_name:'Guest',p_email:email,p_role:'undecided',p_ip_key:hash(randomUUID()),p_email_key:hash(email.trim().toLowerCase()),...extra});}
const roster=event=>rpc('artist_rsvp_list',users.owner,{p_event_id:event});
const update=(r,changes,actor=users.owner)=>rpc('artist_rsvp_update',actor,{p_rsvp_id:r.id,p_expected_version:r.version,p_changes:changes});
const remove=r=>rpc('artist_rsvp_remove',users.owner,{p_rsvp_id:r.id,p_expected_version:r.version});
async function denied(name,actor,args){const data=await rpc(name,actor,args,true);assert.ok(data?.code,`${name} should deny`);return data;}
const bootstrap=`
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role authenticator login noinherit;
grant anon,authenticated,service_role to authenticator;
create schema extensions; create extension pgcrypto with schema extensions; create extension "uuid-ossp" with schema extensions; create extension pg_trgm with schema extensions; create extension unaccent with schema extensions; create extension citext with schema extensions;
alter database postgres set search_path=public,extensions;
create schema auth; create schema storage;
create table auth.users(id uuid primary key,instance_id uuid,aud text,role text default 'authenticated',email text,encrypted_password text,email_confirmed_at timestamptz,invited_at timestamptz,created_at timestamptz default now(),updated_at timestamptz default now(),last_sign_in_at timestamptz,banned_until timestamptz,raw_app_meta_data jsonb default '{}',raw_user_meta_data jsonb default '{}',confirmation_token text,recovery_token text,email_change text,email_change_token_new text,email_change_token_current text,reauthentication_token text,phone_change text,phone_change_token text,is_sso_user boolean default false,is_anonymous boolean default false,deleted_at timestamptz);
create table auth.identities(id uuid default gen_random_uuid() primary key,provider_id text,user_id uuid references auth.users,provider text,identity_data jsonb,created_at timestamptz,updated_at timestamptz,last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt()->>'role' $$;
create function auth.email() returns text language sql stable as $$ select auth.jwt()->>'email' $$;
create table storage.buckets(id text primary key,name text,public boolean default false,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets,name text,owner uuid,owner_id text,metadata jsonb default '{}',created_at timestamptz default now(),updated_at timestamptz default now());
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
create function storage.filename(name text) returns text language sql immutable as $$ select (string_to_array(name,'/'))[array_length(string_to_array(name,'/'),1)] $$;
create function storage.extension(name text) returns text language sql immutable as $$ select reverse(split_part(reverse(name),'.',1)) $$;
grant usage on schema public,auth,storage,extensions to anon,authenticated,service_role;
grant execute on all functions in schema auth,storage,extensions to anon,authenticated,service_role;
grant all on all tables in schema auth,storage to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant select,insert,update,delete on tables to anon,authenticated;
alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
`;
async function fixtures(){
 users=Object.fromEntries(['owner','manager','editor','unrelated','organizer','admin','inactive'].map(k=>[k,{id:randomUUID(),email:`${k}@fixture.example`,platform:k==='admin'?'admin':'user'}]));
 for(const [key,u] of Object.entries(users))sql(`insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values(${q(u.id)},${q(u.email)},${q(JSON.stringify({role:u.platform}))},'{"display_name":"Fixture User"}'); update public.profiles set onboarding_completed_at=now() where id=${q(u.id)};`);
 sql(`update public.profiles set status='suspended' where id=${q(users.inactive.id)};`);
 artist=sql("insert into public.instructors(name,slug,status,city) values('Ari Rivera','ari-rivera','active','new-york-city') returning id;");
 otherArtist=sql("insert into public.instructors(name,slug,status) values('Other Artist','other-artist','active') returning id;");
 for(const [key,role] of [['owner','owner'],['manager','manager'],['editor','editor'],['inactive','owner']])sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(artist)},${q(users[key].id)},${q(role)},'active');`);
 sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(otherArtist)},${q(users.unrelated.id)},'owner','active');`);
 organizer=sql("insert into public.organizers(name,status) values('Fixture Organizer','active') returning id;");
 sql(`insert into public.organizer_members(organizer_id,user_id,member_role,status) values(${q(organizer)},${q(users.organizer.id)},'owner','active');`);
}
const checks={
 async K124(){
  const owner=users.owner;
  const hoursUser={id:randomUUID(),email:'k124hours@fixture.example'};
  sql(`insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data)
    values(${q(hoursUser.id)},${q(hoursUser.email)},'{"role":"user"}','{}');
    update public.profiles set notification_prefs='{"lesson_reminders":true}'::jsonb where id=${q(hoursUser.id)}`);
  const hoursInstructor=sql("insert into public.instructors(name,slug,status) values('K124 Hours','k124-hours','active') returning id");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status)
      values('instructor',${q(hoursInstructor)},${q(hoursUser.id)},'owner','active');
    insert into public.instructor_teaching(instructor_id,intake,time_zone) values(${q(hoursInstructor)},'open','America/New_York');
    insert into public.instructor_hours(instructor_id,weekday,starts_at,ends_at) values(${q(hoursInstructor)},1,'10:00','11:00');
    insert into public.instructor_inquiries(instructor_id,requester_user_id,email_key,requester_name,service,participants,preferred_date,preferred_time,time_zone,format,status)
      values(${q(hoursInstructor)},${q(users.unrelated.id)},${q(hash(users.unrelated.email))},'K124 Student','private_lesson',1,current_date+3,'10:00','America/New_York','virtual','accepted')`);
  const venue=sql("insert into public.venues(name,slug,status,city,timezone) values('K124 Venue','k124-venue','active','boston','America/New_York') returning id");
  sql(`update public.profiles set notification_prefs=coalesce(notification_prefs,'{}'::jsonb)||'{"lesson_reminders":true}'::jsonb where id=${q(owner.id)}`);
  const late=sql(`insert into public.events(title,slug,event_type,event_types,event_date,status,venue_id,created_at)
    values('K124 Late','k124-late','class',array['class'],now()+interval '2 hours','approved',${q(venue)},now()) returning id`);
  sql(`insert into public.event_credits(event_id,role,listing_kind,listing_id,accepted_at)
    values(${q(late)},'instructor','instructor',${q(artist)},now())`);
  const event=sql(`insert into public.events(title,slug,event_type,event_types,event_date,status,venue_id,created_at)
    values('K124 Lesson','k124-lesson','class',array['class'],now()+interval '3 days','approved',${q(venue)},now()) returning id`);
  sql(`insert into public.event_credits(event_id,role,listing_kind,listing_id,accepted_at)
    values(${q(event)},'instructor','instructor',${q(artist)},now())`);
  const schedule=()=>rpc('lesson_reminders_schedule',service,{});
  await schedule(); await schedule();
  assert.equal(sql(`select count(*) from public.member_engagement_notifications where category='lesson_reminders' and change_id like ${q(late+':%')}`),'0','late-created event is never queued');
  assert.equal(sql(`select count(*) from public.member_engagement_notifications where category='lesson_reminders' and profile_id=${q(hoursUser.id)}`),'0','usual hours and an accepted inquiry are not confirmed occurrences');
  assert.equal(sql(`select count(*) from public.member_engagement_notifications where category='lesson_reminders' and change_id like ${q('%:'+hoursInstructor+':%')}`),'0','accepted inquiry cannot create a student reminder');
  const rows=()=>sql(`select id from public.member_engagement_notifications where category='lesson_reminders' and profile_id=${q(owner.id)} and change_id like ${q(event+':%')}`);
  const id=rows(); assert.match(id,/^[0-9a-f-]{36}$/);
  assert.equal(sql(`select count(*) from public.member_engagement_notifications where id=${q(id)}`),'1');
  const before=sql(`select next_attempt_at from public.member_engagement_notifications where id=${q(id)}`);
  sql(`update public.events set event_date=event_date+interval '1 day' where id=${q(event)}`);
  await schedule(); assert.equal(rows(),id,'reschedule keeps the identity');
  assert.notEqual(sql(`select next_attempt_at from public.member_engagement_notifications where id=${q(id)}`),before);
  assert.equal(await rpc('member_engagement_claim',service,{p_id:id,p_lease_seconds:120}),null,'live sender cannot claim reminders');
  assert.equal((await rpc('member_engagement_due',service,{p_now:'2200-01-01T00:00:00Z',p_limit:50})).some(r=>r.id===id),false);
  for(const actor of [null,users.unrelated]){
   assert.equal((await http('rpc/lesson_reminders_schedule',actor,{})).ok,false);
   assert.equal((await http('rpc/lesson_reminder_stub_claim',actor,{p_id:id})).ok,false);
   assert.equal((await http('member_engagement_notifications',actor)).ok,false);
  }
  sql(`update public.profiles set notification_prefs=notification_prefs||'{"lesson_reminders":false}'::jsonb where id=${q(owner.id)}`);
  assert.equal(await rpc('lesson_reminder_stub_claim',service,{p_id:id}),null);
  assert.equal(sql(`select status from public.member_engagement_notifications where id=${q(id)}`),'suppressed','opt-out suppresses at claim');
  sql(`update public.profiles set notification_prefs=notification_prefs||'{"lesson_reminders":true}'::jsonb where id=${q(owner.id)};
    update public.member_engagement_notifications set status='pending',completed_at=null where id=${q(id)}`);
  sql(`insert into public.event_credit_removals(event_id,listing_kind,listing_id) values(${q(event)},'instructor',${q(artist)})`);
  assert.equal(await rpc('lesson_reminder_stub_claim',service,{p_id:id}),null);
  assert.equal(sql(`select status from public.member_engagement_notifications where id=${q(id)}`),'suppressed','withdrawn credit is suppressed at claim');
  sql(`delete from public.event_credit_removals where event_id=${q(event)} and listing_kind='instructor' and listing_id=${q(artist)};
    update public.member_engagement_notifications set status='pending',completed_at=null where id=${q(id)}`);
  sql(`update public.events set status='cancelled' where id=${q(event)}`);
  assert.equal(await rpc('lesson_reminder_stub_claim',service,{p_id:id}),null);
  assert.equal(sql(`select status from public.member_engagement_notifications where id=${q(id)}`),'suppressed');
  const next=sql(`insert into public.events(title,slug,event_type,event_types,event_date,status,venue_id,created_at)
    values('K124 Moved','k124-moved','class',array['class'],now()+interval '3 days','approved',${q(venue)},now()) returning id`);
  sql(`insert into public.event_credits(event_id,role,listing_kind,listing_id,accepted_at)
    values(${q(next)},'instructor','instructor',${q(artist)},now())`);
  await schedule();
  const moved=sql(`select id from public.member_engagement_notifications where category='lesson_reminders' and profile_id=${q(owner.id)} and change_id like ${q(next+':%')}`);
  sql(`update public.events set event_date=now()+interval '2 hours' where id=${q(next)}`);
  await schedule();
  assert.equal(sql(`select status from public.member_engagement_notifications where id=${q(moved)}`),'suppressed','rescheduling inside the lead never sends immediately');

  const retryEvent=sql(`insert into public.events(title,slug,event_type,event_types,event_date,status,venue_id,created_at)
    values('K124 Retry','k124-retry','class',array['class'],now()+interval '3 days','approved',${q(venue)},now()) returning id`);
  sql(`insert into public.event_credits(event_id,role,listing_kind,listing_id,accepted_at)
    values(${q(retryEvent)},'instructor','instructor',${q(artist)},now())`);
  await schedule();
  const retry=sql(`select id from public.member_engagement_notifications where category='lesson_reminders' and profile_id=${q(owner.id)} and change_id like ${q(retryEvent+':%')}`);
  // Simulate the clock reaching the lead without changing the candidate facts.
  sql(`update public.events set event_date=now()+interval '23 hours',created_at=now()-interval '2 days' where id=${q(retryEvent)};
    update public.member_engagement_notifications n set facts=c.facts,next_attempt_at=now()-interval '1 minute'
    from public.lesson_reminder_candidates c where n.id=${q(retry)} and c.change_id=n.change_id and c.profile_id=n.profile_id`);
  const first=await rpc('lesson_reminder_stub_claim',service,{p_id:retry});
  assert.ok(first?.token); assert.equal(await rpc('lesson_reminder_stub_claim',service,{p_id:retry}),null);
  assert.equal(await rpc('lesson_reminder_stub_allowed',service,{p_id:retry,p_token:first.token}),true);
  assert.equal(await rpc('lesson_reminder_stub_finish',service,{p_id:retry,p_token:first.token,p_delivered:false}),true);
  const second=await rpc('lesson_reminder_stub_claim',service,{p_id:retry});
  assert.equal(second.idempotency_key,first.idempotency_key);
  assert.equal(await rpc('lesson_reminder_stub_finish',service,{p_id:retry,p_token:first.token,p_delivered:true}),false);
  assert.equal(await rpc('lesson_reminder_stub_finish',service,{p_id:retry,p_token:second.token,p_delivered:true}),true);
  assert.equal(await rpc('lesson_reminder_stub_claim',service,{p_id:retry}),null,'completed stub cannot be claimed again');
 },
 async K122(){
  // Session 122: category preferences, one-click opt-out and the engagement outbox.
  const {owner,manager,unrelated,admin}=users;
  const pref=(user)=>rpc('member_notification_preferences',user,{p_profile_id:user.id});
  const setPref=(user,category,enabled)=>rpc('member_notification_preference_set',user,{p_profile_id:user.id,p_category:category,p_enabled:enabled},true);

  // 1. Defaults are off; only the owner can read or write their own row.
  const defaults=await pref(owner);
  assert.deepEqual(Object.keys(defaults).sort(),['instructor_affiliation','instructor_announcements','instructor_availability','instructor_workshops','lesson_reminders']);
  assert.ok(Object.values(defaults).every(value=>value===false),'every new category defaults off');
  const code=async(user,category,enabled,target=user)=>((await rpc('member_notification_preference_set',user,{p_profile_id:target.id,p_category:category,p_enabled:enabled},true))?.code??null);
  assert.equal(await code(unrelated,'instructor_announcements',true,owner),'42501','a stranger cannot set another preference');
  assert.equal(await code(admin,'instructor_announcements',true,owner),'42501','an admin has no special write');
  assert.equal(await code(owner,'unknown_category',true),'22023','an unknown category is rejected');
  assert.equal(await code(users.inactive,'instructor_announcements',true),'42501','a deactivated account cannot opt in');
  assert.deepEqual(await pref(owner),defaults,'a refused write changes nothing');

  // 2. One category at a time; activation is not consent.
  await setPref(owner,'instructor_announcements',true);
  assert.equal((await pref(owner)).instructor_announcements,true);
  assert.equal((await pref(owner)).instructor_workshops,false);
  sql(`insert into public.instructor_saves(user_id,instructor_id) values(${q(owner.id)},${q(artist)});`);
  assert.equal((await pref(owner)).instructor_availability,false,'a save is not consent');

  // 3. Eligibility: active account and category on.
  const eligible=(user,category)=>rpc('member_notification_eligible',service,{p_profile_id:user.id,p_category:category});
  assert.equal(await eligible(owner,'instructor_announcements'),true);
  assert.equal(await eligible(owner,'instructor_workshops'),false);
  assert.equal(await eligible(users.inactive,'instructor_announcements'),false);
  sql(`update public.profiles set status='suspended' where id=${q(manager.id)};`);
  await setPref(manager,'instructor_announcements',true).catch(()=>{});
  assert.equal(await eligible(manager,'instructor_announcements'),false,'a deactivated account is not eligible');
  sql(`update public.profiles set status='active' where id=${q(manager.id)};`);

  // 4. Dedupe by (category, change id, recipient): a retry returns one row.
  const enqueue=(user)=>rpc('member_engagement_enqueue',service,{p_profile_id:user.id,p_category:'instructor_announcements',p_change_id:'k122-change-1',p_facts:{instructor_id:artist,instructor_name:'Ari Rivera',instructor_slug:'ari-rivera'}});
  const first=await enqueue(owner),retry=await enqueue(owner);
  assert.equal(first,retry,'a retry reuses the same row');
  assert.equal(sql(`select count(*) from public.member_engagement_notifications where change_id='k122-change-1' and profile_id=${q(owner.id)}`),'1');
  assert.equal(((await http('rpc/member_engagement_enqueue',service,{p_profile_id:owner.id,p_category:'instructor_announcements',p_change_id:' ',p_facts:{}})).data).code,'22023','a blank change id is rejected');

  // 5. Claim returns the recipient and one opt-out token; allowed and finish follow the lease.
  const due=await rpc('member_engagement_due',service,{p_now:new Date().toISOString(),p_limit:10});
  assert.ok(due.some(row=>row.id===first));
  const claim=await rpc('member_engagement_claim',service,{p_id:first,p_lease_seconds:120});
  assert.equal(claim.category,'instructor_announcements');
  assert.equal(claim.recipient_email,owner.email);
  assert.match(claim.unsubscribe_token,/^[0-9a-f-]{36}$/);
  assert.equal(await rpc('member_engagement_allowed',service,{p_id:first,p_token:claim.token}),true);
  const second=await rpc('member_engagement_claim',service,{p_id:first,p_lease_seconds:120});
  assert.equal(second,null,'a leased row is not claimable twice');

  // 6. Opt-out: anon-callable, category-only, idempotent, silent for unknown tokens.
  await setPref(owner,'instructor_workshops',true);
  assert.equal(await rpc('member_notification_unsubscribe',null,{p_token:claim.unsubscribe_token}),true);
  assert.equal((await pref(owner)).instructor_announcements,false);
  assert.equal((await pref(owner)).instructor_workshops,true,'one token never changes another category');
  assert.equal(await rpc('member_notification_unsubscribe',null,{p_token:claim.unsubscribe_token}),true,'a replay is a no-op');
  assert.equal(await rpc('member_notification_unsubscribe',null,{p_token:randomUUID()}),false,'an unknown token reveals nothing');
  assert.equal(sql(`select status from public.member_engagement_notifications where id=${q(first)}`),'suppressed','an opt-out stops the leased row');

  // 7. A removed owner and a deactivated account are suppressed, not sent.
  await setPref(owner,'instructor_availability',true);
  const removed=await rpc('member_engagement_enqueue',service,{p_profile_id:manager.id,p_category:'instructor_availability',p_change_id:'k122-change-2',p_facts:{}});
  sql(`update public.profiles set status='suspended' where id=${q(manager.id)};`);
  assert.equal(await eligible(manager,'instructor_availability'),false);
  const removedClaim=await rpc('member_engagement_claim',service,{p_id:removed,p_lease_seconds:120});
  assert.equal(await rpc('member_engagement_allowed',service,{p_id:removed,p_token:removedClaim.token}),false,'a deactivated account is not allowed');
  assert.equal(await rpc('member_engagement_finish',service,{p_id:removed,p_lease:removedClaim.token,p_status:'suppressed',p_provider_id:null,p_failure:null}),true);
  assert.equal(sql(`select status from public.member_engagement_notifications where id=${q(removed)}`),'suppressed');
  sql(`update public.profiles set status='active' where id=${q(manager.id)};`);

  // 8. A stale lease cannot finish; a delivered row is never re-sent.
  const stale=await rpc('member_engagement_enqueue',service,{p_profile_id:owner.id,p_category:'instructor_availability',p_change_id:'k122-change-3',p_facts:{}});
  const staleClaim=await rpc('member_engagement_claim',service,{p_id:stale,p_lease_seconds:120});
  assert.equal(await rpc('member_engagement_finish',service,{p_id:stale,p_lease:randomUUID(),p_status:'sent',p_provider_id:'x',p_failure:null}),false);
  assert.equal(await rpc('member_engagement_finish',service,{p_id:stale,p_lease:staleClaim.token,p_status:'sent',p_provider_id:'provider-1',p_failure:null}),true);
  assert.equal(await rpc('member_engagement_claim',service,{p_id:stale,p_lease_seconds:120}),null);
  assert.equal(((await http('rpc/member_engagement_finish',service,{p_id:stale,p_lease:staleClaim.token,p_status:'nonsense',p_provider_id:null,p_failure:null})).data).code,'22023','an unknown outcome is rejected');

  // 9. No table access; grants are the documented ones.
  for(const table of ['member_notification_tokens','member_engagement_notifications']){
   for(const token of [null,jwt(unrelated)])assert.equal((await http(table,token)).ok,false,table);
  }
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and routine_name='member_notification_unsubscribe' and grantee='PUBLIC'"),'0');
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and routine_name='member_notification_unsubscribe' and grantee in ('anon','authenticated')"),'2');
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and routine_name='member_engagement_allowed' and grantee in ('PUBLIC','anon','authenticated')"),'0');
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and routine_name='member_engagement_allowed' and grantee='service_role'"),'1');
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and routine_name in ('member_notification_preferences','member_notification_preference_set','member_notification_eligible','member_engagement_enqueue','member_engagement_due','member_engagement_finish','member_engagement_claim') and grantee in ('PUBLIC','anon')"),'0');
 },
 async K86(){
  const match='visit-access-fixture';
  const publishedSlug=`${match}-public`, privateSlug=`${match}-private`;
  const venue=sql(`insert into public.venues(name,slug,status,city) values('Access Fixture Venue',${q(publishedSlug)},'active','boston') returning id;`);
  const unpublished=sql(`insert into public.venues(name,slug,status,city) values('Private Access Fixture Venue',${q(privateSlug)},'needs_review','boston') returning id;`);
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role) values
   ('venue',${q(venue)},${q(users.manager.id)},'manager'),('venue',${q(venue)},${q(users.editor.id)},'editor'),('venue',${q(unpublished)},${q(users.manager.id)},'manager');`);
  const patch=(value,id=venue)=>({p_kind:'venue',p_id:id,p_payload:{visit_access_note:value}});
  const save=(value,id)=>rpc('entity_profile_save',users.manager,patch(value,id));
  const detail=slug=>rpc('public_entity_detail',null,{p_kind:'venue',p_slug:slug});
  const workspace=id=>rpc('entity_workspace',users.manager,{p_kind:'venue',p_id:id});
  assert.equal((await detail(publishedSlug)).venue_visit_access_note,null);
  for(const actor of [null,users.unrelated,users.editor]){
   assert.equal((await denied('entity_profile_save',actor,patch('Unauthorized change'))).code,'42501');
  }
  for(const value of [['Stairs'], 'x'.repeat(601)]){
   assert.equal((await denied('entity_profile_save',users.manager,patch(value))).code,'22023');
  }
  const max='x'.repeat(600);
  await save(max);
  assert.equal((await detail(publishedSlug)).venue_visit_access_note,max);
  const note='<b>Two steps</b> at the entrance.\nLift inside.';
  await save(` \t${note}\n `);
  await rpc('entity_profile_save',users.manager,{p_kind:'venue',p_id:venue,p_payload:{website:'https://venue.example'}});
  assert.equal((await workspace(venue)).entity.visit_access_note,note);
  assert.equal((await detail(publishedSlug)).venue_visit_access_note,note);
  await save('Private arrival note',unpublished);
  assert.equal((await workspace(unpublished)).entity.visit_access_note,'Private arrival note');
  assert.equal(await detail(privateSlug),null);
  const directory=await rpc('public_entity_directory',null,{p_kind:'venue',p_query:'Access Fixture Venue'});
  assert.deepEqual(directory.map(row=>row.slug),[publishedSlug]);
  assert.ok(!Object.hasOwn(directory[0],'visit_access_note')&&!Object.hasOwn(directory[0],'venue_visit_access_note'));
  for(const blank of [' \t\n ',null]){
   await save(note);
   await save(blank);
   assert.equal((await workspace(venue)).entity.visit_access_note,null);
   assert.equal((await detail(publishedSlug)).venue_visit_access_note,null);
  }
 },
 async U1(){for(const u of [users.owner,users.manager]){const e=await create({},false,u);assert.equal((await http(`public_events?id=eq.${e}`,null)).data.length,0);await rpc('artist_event_update',u,{p_event_id:e,p_payload:{title:'Edited workshop'}});await rpc('artist_event_publish',u,{p_event_id:e,p_ack:ack});const row=JSON.parse(sql(`select row_to_json(e) from public.events e where id=${q(e)}`));assert.equal(row.publication_ack_by,u.id);assert.equal(row.publication_ack_version,ack.version);assert.equal(row.organizer_id,null);assert.equal(sql(`select count(*) from public.event_instructors where event_id=${q(e)} and instructor_id=${q(artist)}`),'1');assert.equal((await http(`public_events?id=eq.${e}`,null)).data.length,1);assert.ok((await rpc('artist_event_list',u,{p_artist_id:artist})).some(x=>x.id===e));}},
 async U5(){const e=await create();await Promise.all(Array.from({length:28},(_,i)=>submit(e,`u5-${i}@fixture.example`)));const s=await rpc('artist_rsvp_summary',null,{p_event_id:e});assert.equal(s.main_list_count,28);assert.equal(s.rsvp_limit,30);assert.equal(s.artist_name,'Ari Rivera');const p=(await http(`public_events?id=eq.${e}`,null)).data[0];assert.equal(p.rsvp_link,null);for(const obj of [s,p])for(const key of ['email','name','rows','confirmed','roles','publication_ack_by'])assert.equal(Object.hasOwn(obj,key),false);const draft=await create({},false);assert.equal(await rpc('artist_rsvp_summary',null,{p_event_id:draft}),null);},
 async U8(){const e=await create({rsvp_limit:1});await submit(e,'u8-main@fixture.example');await submit(e,'u8-wait@fixture.example');let rs=await roster(e);let r=await update(rs.rows.find(x=>x.placement==='main_list'),{confirmed:true});assert.equal(r.contacted,false);r=await update(r,{confirmed:true});assert.equal(sql(`select count(*) from public.artist_rsvp_notifications where event_id=${q(e)} and kind='acceptance'`),'1');await denied('artist_rsvp_update',users.owner,{p_rsvp_id:rs.rows.find(x=>x.placement==='waitlist').id,p_expected_version:1,p_changes:{confirmed:true}});},
 async U9(){const e=await create();await Promise.all(Array.from({length:31},(_,i)=>submit(e,`u9-${i}@fixture.example`)));const rs=await roster(e);assert.equal(rs.totals.main_list,30);assert.equal(rs.totals.waitlist,1);assert.equal(rs.totals.confirmed,0);for(const kind of ['capacity_full','new_waitlist','waitlist_receipt'])assert.equal(sql(`select count(*) from public.artist_rsvp_notifications where event_id=${q(e)} and kind=${q(kind)}`),'1');},
 async U10(){
  const e=await create({rsvp_limit:2});for(let i=0;i<4;i++)await submit(e,`u10-${i}@fixture.example`);
  let rs=await roster(e);await remove(rs.rows.find(x=>x.placement==='main_list'));await submit(e,'u10-new@fixture.example');
  rs=await roster(e);assert.equal(rs.totals.main_list,1);assert.equal(rs.totals.waitlist,3);
  const r=await update(rs.rows.find(x=>x.placement==='waitlist'),{promote:true});assert.equal(r.placement,'main_list');assert.equal(r.confirmed,false);
  assert.equal(sql(`select count(*) from public.artist_rsvp_notifications where event_id=${q(e)} and kind='acceptance'`),'0');
  await denied('artist_event_update',users.owner,{p_event_id:e,p_payload:{rsvp_limit:1}});assert.equal((await roster(e)).totals.main_list,2);
 },
 async U12(){const e=await create({rsvp_limit:1});await submit(e,'u12-main@fixture.example');await submit(e,'u12-wait@fixture.example');let r=await update((await roster(e)).rows.find(x=>x.placement==='main_list'),{confirmed:true});r=await update(r,{confirmed:false});assert.equal(sql(`select count(*) from public.artist_rsvp_notifications where event_id=${q(e)} and kind='withdrawal'`),'1');r=await update(r,{confirmed:true});await rpc('artist_event_update',users.owner,{p_event_id:e,p_payload:{event_date:'2099-12-06T19:00:00Z'}});assert.equal(sql(`select count(*) from public.artist_rsvp_notifications where event_id=${q(e)} and kind='date_update'`),'2');assert.equal((await roster(e)).totals.confirmed,1);await rpc('artist_event_update',users.owner,{p_event_id:e,p_payload:{event_date:'2099-12-06T14:00:00-05:00',event_time:'2 PM'}});assert.equal(sql(`select count(*) from public.artist_rsvp_notifications where event_id=${q(e)} and kind='date_update'`),'2');await rpc('save_event_with_entities',users.admin,{p_event_id:e,p_payload:{event_date:'2099-12-07T19:00:00Z'},p_publish:null});assert.equal(sql(`select count(*) from public.artist_rsvp_notifications where event_id=${q(e)} and kind='date_update'`),'4');sql(`update public.events set status='cancelled' where id=${q(e)};`);assert.equal((await roster(e)).totals.confirmed,0);assert.equal(sql(`select count(*) from public.artist_rsvp_notifications where event_id=${q(e)} and kind='withdrawal'`),'2');},
 async F1(){const e=await create();await submit(e,'private@fixture.example');const r=(await roster(e)).rows[0];for(const u of [null,users.editor,users.unrelated,users.organizer,users.admin,users.inactive]){for(const [name,args] of [['artist_event_get',{p_artist_id:artist,p_event_id:e}],['artist_event_list',{p_artist_id:artist}],['artist_event_update',{p_event_id:e,p_payload:{title:'forged'}}],['artist_rsvp_list',{p_event_id:e}],['artist_rsvp_update',{p_rsvp_id:r.id,p_expected_version:r.version,p_changes:{confirmed:true}}],['artist_rsvp_remove',{p_rsvp_id:r.id,p_expected_version:r.version}]])await denied(name,u,args);for(const table of ['artist_event_rsvps','artist_rsvp_notifications','artist_rsvp_abuse_counters'])assert.equal((await http(table,u?jwt(u):null)).ok,false);}assert.equal((await rpc('artist_rsvp_list',users.manager,{p_event_id:e})).rows[0].email,r.email);},
 async F2(){
  for(const publication_ack of [undefined,{}, {...ack,guest_notices:false},{...ack,version:'old'},{...ack,actor:users.owner.id},{...ack,at:'2099-01-01'}])await denied('artist_event_create',users.owner,{p_artist_id:artist,p_payload:{...base,publication_ack},p_publish:true});
  for(const change of [{rsvp_enabled:false},{rsvp_enabled:'true'},{rsvp_closed:null},{rsvp_limit:'30'},{rsvp_link:'javascript:alert(1)'},{rsvp_link:'https://user:pass@artist.example/'},{organizer_id:organizer},{artist_id:otherArtist},{source_type:'admin'},{recurrence:'weekly'},{series_id:randomUUID()}])await denied('artist_event_create',users.owner,{p_artist_id:artist,p_payload:{...base,...change},p_publish:true});
  const draft=await create({},false);
  for(const payload of [{artist_id:otherArtist},{recurrence:null},{rsvp_enabled:'true'},{rsvp_limit:1.5}])await denied('artist_event_update',users.owner,{p_event_id:draft,p_payload:payload});
  const orgDraft=await rpc('organizer_create_event',users.organizer,{p_organizer_id:organizer,p_payload:{title:'Old client draft',event_type:'social',city:'boston',event_date:base.event_date},p_publish:false});
  const old=await http('rpc/organizer_publish_event',jwt(users.organizer),{p_event_id:orgDraft});assert.equal(old.ok,false);assert.equal(old.status,404);
  assert.equal(sql(`select status from public.events where id=${q(orgDraft)}`),'draft');
  const unavailable=await create();await rpc('artist_event_update',users.owner,{p_event_id:unavailable,p_payload:{rsvp_closed:true}});assert.deepEqual(await submit(unavailable,'closed@fixture.example'),{status:'unavailable'});
  assert.deepEqual(await submit(draft,'draft@fixture.example'),{status:'unavailable'});
  const past=await create({event_date:'2000-01-01T19:00:00Z'});assert.deepEqual(await submit(past,'past@fixture.example'),{status:'unavailable'});
  const disabled=await create({event_type:'social',event_types:['social'],rsvp_enabled:false});assert.deepEqual(await submit(disabled,'disabled@fixture.example'),{status:'unavailable'});
  const inactive=await create();sql(`update public.instructors set status='needs_review' where id=${q(artist)}`);try{assert.deepEqual(await submit(inactive,'inactive@fixture.example'),{status:'unavailable'});}finally{sql(`update public.instructors set status='active' where id=${q(artist)}`);}
 },
 async F4(){const e=await create();const first=await submit(e,'dedupe@fixture.example');let r=await update((await roster(e)).rows[0],{name:'Original',contacted:true,confirmed:true});const replies=await Promise.all([' DEDUPE@fixture.example ','dedupe@FIXTURE.example'].map(email=>submit(e,email,{p_name:'Overwrite',p_role:'leader'})));for(const x of replies)assert.deepEqual(x,first);const rs=await roster(e);assert.equal(rs.rows.length,1);assert.equal(rs.rows[0].name,'Original');assert.equal(rs.rows[0].role,'undecided');assert.equal(rs.rows[0].confirmed,true);assert.equal(sql(`select count(*) from public.artist_rsvp_notifications where event_id=${q(e)} and kind='main_receipt'`),'1');},
 async F6(){
  await checks.U9();const e=await create({rsvp_limit:1});for(let i=0;i<3;i++)await submit(e,`race-${i}@fixture.example`);
  let rs=await roster(e);await remove(rs.rows.find(x=>x.placement==='main_list'));
  const race=await Promise.all(rs.rows.filter(x=>x.placement==='waitlist').map(r=>rpc('artist_rsvp_update',users.owner,{p_rsvp_id:r.id,p_expected_version:r.version,p_changes:{promote:true}},true)));
  assert.equal(race.filter(x=>!x.code).length,1);assert.equal((await roster(e)).totals.main_list,1);
  for(let round=0;round<4;round++){
   const limited=await create({rsvp_limit:2});await submit(limited,`race-base-${round}@fixture.example`);const first=(await roster(limited)).rows[0];
   await Promise.all([rpc('artist_event_update',users.owner,{p_event_id:limited,p_payload:{rsvp_limit:1}},true),submit(limited,`race-new-${round}@fixture.example`),remove(first)]);
   const final=await roster(limited);assert.ok(final.totals.main_list<=final.event.rsvp_limit);assert.equal(final.rows.length,1);assert.equal(final.totals.confirmed,0);
  }
 },
 async F7(){const e=await create();await submit(e,'old@fixture.example');let r=await update((await roster(e)).rows[0],{confirmed:true});const stale={...r};r=await update(r,{email:'corrected@fixture.example'});assert.equal(r.confirmed,true);assert.equal(r.contact_version,2);await denied('artist_rsvp_update',users.owner,{p_rsvp_id:stale.id,p_expected_version:stale.version,p_changes:{confirmed:false}});r=await update(r,{name:'Correction',role:'leader',contacted:true});const pending=JSON.parse(sql(`select json_agg(n) from public.artist_rsvp_notifications n where event_id=${q(e)} and kind='acceptance'`));assert.ok(pending.some(n=>n.recipient_email==='old@fixture.example'&&n.status==='suppressed'));const current=pending.find(n=>n.recipient_email==='corrected@fixture.example');assert.equal(await rpc('artist_rsvp_notification_allowed',service,{p_id:current.id}),true);await submit(e,'conflict@fixture.example');await denied('artist_rsvp_update',users.owner,{p_rsvp_id:r.id,p_expected_version:r.version,p_changes:{email:'conflict@fixture.example'}});},
 async F8(){
  const e=await create();
  const fault=async(action)=>{
   const before=sql(`select jsonb_build_object('event',(select to_jsonb(e) from public.events e where id=${q(e)}),'rows',(select coalesce(jsonb_agg(r order by id),'[]') from public.artist_event_rsvps r where event_id=${q(e)}),'intents',(select count(*) from public.artist_rsvp_notifications where event_id=${q(e)}))`);
   sql(`create function public.fixture_fail_intent() returns trigger language plpgsql as $$ begin raise exception 'isolated intent failure'; end $$; create trigger fixture_fail_intent before insert on public.artist_rsvp_notifications for each row execute function public.fixture_fail_intent();`);
   try{await action();const after=sql(`select jsonb_build_object('event',(select to_jsonb(e) from public.events e where id=${q(e)}),'rows',(select coalesce(jsonb_agg(r order by id),'[]') from public.artist_event_rsvps r where event_id=${q(e)}),'intents',(select count(*) from public.artist_rsvp_notifications where event_id=${q(e)}))`);assert.equal(after,before);}
   finally{sql('drop trigger fixture_fail_intent on public.artist_rsvp_notifications; drop function public.fixture_fail_intent();');}
  };
  await fault(()=>denied('artist_rsvp_submit',service,{p_event_id:e,p_name:'Guest',p_email:'atomic@fixture.example',p_role:'leader',p_ip_key:hash('atomic'),p_email_key:hash('atomic-email')}));
  await submit(e,'atomic@fixture.example');let r=(await roster(e)).rows[0];
  await fault(()=>denied('artist_rsvp_update',users.owner,{p_rsvp_id:r.id,p_expected_version:r.version,p_changes:{confirmed:true}}));
  r=await update(r,{confirmed:true});
  await fault(()=>denied('artist_rsvp_update',users.owner,{p_rsvp_id:r.id,p_expected_version:r.version,p_changes:{confirmed:false}}));
  await fault(()=>denied('artist_rsvp_remove',users.owner,{p_rsvp_id:r.id,p_expected_version:r.version}));
  await fault(()=>denied('artist_event_update',users.owner,{p_event_id:e,p_payload:{event_date:'2099-12-08T19:00:00Z'}}));
  let deletionFailed=false;try{sql(`delete from public.events where id=${q(e)}`)}catch{deletionFailed=true}assert.ok(deletionFailed);
  await remove(r);const n=JSON.parse(sql(`select row_to_json(n) from public.artist_rsvp_notifications n where event_id=${q(e)} and kind='withdrawal'`));
  assert.equal(n.rsvp_id,null);assert.equal(n.recipient_email,'atomic@fixture.example');assert.equal(await rpc('artist_rsvp_notification_allowed',service,{p_id:n.id}),true);
 },
 async F10(){
  sql('truncate public.artist_rsvp_abuse_counters');const e=await create();const ip=hash('shared-ip');
  const res=await Promise.all(Array.from({length:31},(_,i)=>submit(e,`limit-${i}@fixture.example`,{p_ip_key:ip})));
  assert.equal(res.filter(x=>x.status==='received').length,30);const throttled=res.find(x=>x.status==='rate_limited');assert.ok(throttled.retry_after>0&&throttled.retry_after<=600);
  sql('truncate public.artist_rsvp_abuse_counters');const email=await create();
  const duplicates=await Promise.all(Array.from({length:5},()=>submit(email,'same-limit@fixture.example')));assert.equal(duplicates.filter(x=>x.status==='received').length,3);assert.equal((await roster(email)).rows.length,1);
  assert.equal(sql(`select count(*) from public.artist_rsvp_notifications where event_id=${q(email)} and kind='main_receipt'`),'1');
  for(const [scope,ceiling] of [['event',200],['site',1000]]){
   sql('truncate public.artist_rsvp_abuse_counters');const target=await create();const key=scope==='event'?target:'site';
   sql(`insert into public.artist_rsvp_abuse_counters(scope,key,window_start,attempts,expires_at) values(${q(scope)},${q(key)},to_timestamp(floor(extract(epoch from now())/600)*600),${ceiling-2},now()+interval '24 hours')`);
   const race=await Promise.all(Array.from({length:5},(_,i)=>submit(target,`${scope}-${i}@fixture.example`)));assert.equal(race.filter(x=>x.status==='received').length,2);assert.equal((await roster(target)).rows.length,2);
  }
  sql('truncate public.artist_rsvp_abuse_counters');const w=await create();
  sql(`insert into public.artist_rsvp_abuse_counters(scope,key,window_start,attempts,expires_at) values('site','site',to_timestamp(floor(extract(epoch from now())/600)*600)-interval '10 minutes',1001,now()+interval '1 hour'),('ip',${q(hash('expired'))},now()-interval '25 hours',31,now()-interval '1 hour')`);
  assert.equal((await submit(w,'new-window@fixture.example')).status,'received');assert.equal(sql(`select count(*) from public.artist_rsvp_abuse_counters where expires_at<=now()`),'0');
  assert.equal(sql(`select count(*) from public.artist_rsvp_abuse_counters where key like '%@%' or key='192.0.2.1'`),'0');
  const due=await rpc('artist_rsvp_notifications_due',service,{p_limit:999});assert.ok(due.length<=20);const n=due[0];
  const claim=await rpc('artist_rsvp_notification_claim',service,{p_id:n});assert.equal(await rpc('artist_rsvp_notification_claim',service,{p_id:n}),null);
  sql(`update public.artist_rsvp_notifications set lease_expires_at=now()-interval '1 second' where id=${q(n)}`);
  const again=await rpc('artist_rsvp_notification_claim',service,{p_id:n});assert.equal(again.idempotency_key,claim.idempotency_key);assert.deepEqual(again.facts,claim.facts);assert.notEqual(again.token,claim.token);
  assert.equal(await rpc('artist_rsvp_notification_finish',service,{p_id:n,p_token:claim.token,p_status:'sent',p_provider_id:'old',p_failure:null}),false);
  assert.equal(await rpc('artist_rsvp_notification_finish',service,{p_id:n,p_token:again.token,p_status:'failed',p_provider_id:null,p_failure:'ambiguous'}),true);assert.equal(sql(`select status from public.artist_rsvp_notifications where id=${q(n)}`),'pending');
  assert.equal(sql(`select next_attempt_at>now()+interval '14 minutes' and next_attempt_at<=now()+interval '15 minutes' from public.artist_rsvp_notifications where id=${q(n)}`),'t');
  sql(`update public.artist_rsvp_notifications set attempts=5,next_attempt_at=now()-interval '1 second' where id=${q(n)}`);await rpc('artist_rsvp_notifications_due',service,{p_limit:20});assert.equal(sql(`select status||':'||failure from public.artist_rsvp_notifications where id=${q(n)}`),'failed:exhausted');
  const expired=due[1];sql(`update public.artist_rsvp_notifications set first_attempt_at=now()-interval '23 hours',attempts=1 where id=${q(expired)}`);assert.equal(await rpc('artist_rsvp_notification_claim',service,{p_id:expired}),null);
  await rpc('artist_rsvp_notifications_due',service,{p_limit:20});assert.equal(sql(`select status from public.artist_rsvp_notifications where id=${q(expired)}`),'failed');
 },
 // Session 50: any registered member publishes and edits only their own event.
 async K50(){
  const member=k=>({id:randomUUID(),email:`${k}@fixture.example`,platform:'user'});
  const dj=member('k50-dj'),dancer=member('k50-dancer'),unconfirmed=member('k50-unconfirmed');
  for(const u of [dj,dancer,unconfirmed])sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(${q(u.id)},${q(u.email)},${u===unconfirmed?'null':'now()'},'{"role":"user"}','{"display_name":"K50 Member"}'); update public.profiles set onboarding_completed_at=now() where id=${q(u.id)};`);
  const djListing=sql("insert into public.djs(name,slug) values('DJ Fixture','dj-fixture-k50') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('dj',${q(djListing)},${q(dj.id)},'owner','active');`);
  assert.equal(sql(`select count(*) from public.organizer_members where user_id in (${q(dj.id)},${q(dancer.id)})`),'0');
  const night={title:'Friday salsa night',event_type:'social',city:'boston',event_date:base.event_date,dance_styles:['salsa'],publication_ack:ack};
  const publish=(u,payload,request=randomUUID())=>rpc('member_publish_event',u,{p_request_id:request,p_payload:payload});
  const row=e=>JSON.parse(sql(`select row_to_json(x) from (select title,status,source_type,posted_by,submitter_id,publication_ack_by from public.events where id=${q(e)}) x`));
  const isPublic=async e=>(await http(`public_events?id=eq.${e}`,null)).data.length===1;
  // A DJ without organizer membership and a non-DJ both publish; anon reads both immediately.
  const request=randomUUID();const djNight=await publish(dj,night,request);
  const dancerNight=await publish(dancer,{...night,title:'Bachata social'});
  for(const e of [djNight,dancerNight])assert.ok(await isPublic(e));
  assert.deepEqual(row(djNight),{title:'Friday salsa night',status:'approved',source_type:'user_submission',posted_by:dj.id,submitter_id:dj.id,publication_ack_by:dj.id});
  // A retry returns the same event and creates nothing.
  assert.equal(await publish(dj,{...night,title:'Retried title'},request),djNight);
  assert.equal(sql(`select count(*) from public.events where posted_by=${q(dj.id)}`),'1');
  // Authorship and status come from the server, not the payload.
  const forged=await publish(dancer,{...night,title:'Forged',posted_by:dj.id,submitter_id:dj.id,status:'pending',source_type:'moderator'});
  assert.deepEqual(row(forged),{title:'Forged',status:'approved',source_type:'user_submission',posted_by:dancer.id,submitter_id:dancer.id,publication_ack_by:dancer.id});
  assert.equal((await http('events',jwt(dancer),{title:'Direct',event_type:'social',city:'boston',event_date:base.event_date,status:'pending',source_type:'user_submission',submitter_id:dancer.id,posted_by:dj.id})).ok,false);
  // Acknowledgement, a signed-in active account and a confirmed email are still required.
  await denied('member_publish_event',dancer,{p_request_id:randomUUID(),p_payload:{...night,publication_ack:{}}});
  assert.equal((await http('rpc/member_publish_event',null,{p_request_id:randomUUID(),p_payload:night})).ok,false);
  await denied('member_publish_event',unconfirmed,{p_request_id:randomUUID(),p_payload:night});
  sql(`update auth.users set email_confirmed_at=now() where id=${q(users.inactive.id)};`);
  await denied('member_publish_event',users.inactive,{p_request_id:randomUUID(),p_payload:night});
  await denied('member_publish_event',dancer,{p_request_id:randomUUID(),p_payload:{...night,recurrence:'weekly'}});
  // The poster edits; a stranger cannot, by RPC or direct update.
  await rpc('member_update_event',dj,{p_event_id:djNight,p_payload:{...night,title:'Friday salsa night, late set'}});
  assert.equal((await http(`public_events?id=eq.${djNight}`,null)).data[0].title,'Friday salsa night, late set');
  await denied('member_update_event',dancer,{p_event_id:djNight,p_payload:{...night,title:'Hijacked'}});
  await http(`events?id=eq.${djNight}`,jwt(dancer),{title:'Hijacked'},'PATCH');
  assert.equal(row(djNight).title,'Friday salsa night, late set');
  // After a takedown the poster cannot edit or republish it.
  await rpc('admin_take_down_event',users.admin,{p_event_id:djNight,p_reason:'Fixture takedown'});
  await denied('member_update_event',dj,{p_event_id:djNight,p_payload:night});
  await http(`events?id=eq.${djNight}`,jwt(dj),{status:'approved'},'PATCH');
  assert.equal(await publish(dj,night,request),djNight);
  assert.equal(row(djNight).status,'archived');assert.equal(await isPublic(djNight),false);
  // Guest suggestions stay pending and private (the /submit guest insert).
  const guestId=randomUUID();
  const guest=await http('event_submissions',null,{id:guestId,submitter_id:null,submitter_email:'guest@fixture.example',submitter_name:'Guest',status:'pending',submitted_data:{title:'Guest suggestion',event_type:'social',city:'boston',event_date:base.event_date}});
  assert.ok(guest.ok,JSON.stringify(guest.data));
  assert.equal(sql(`select status||':'||(approved_event_id is null) from public.event_submissions where id=${q(guestId)}`),'pending:true');
  assert.equal(sql("select count(*) from public.events where title='Guest suggestion'"),'0');
 },
 // Session 52: only the poster grants and revokes event editors; revocation holds on writes.
 async K52(){
  const member=k=>({id:randomUUID(),email:`${k}@fixture.example`,platform:'user'});
  const poster=member('k52-poster'),helper=member('k52-editor'),other=member('k52-other');
  for(const [u,name] of [[poster,'k52poster'],[helper,'k52editor'],[other,'k52other']])sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(${q(u.id)},${q(u.email)},now(),'{"role":"user"}','{"display_name":"K52 Member"}'); update public.profiles set onboarding_completed_at=now(),username=${q(name)} where id=${q(u.id)};`);
  const night={title:'Saturday salsa',event_type:'social',city:'boston',event_date:base.event_date,dance_styles:['salsa'],publication_ack:ack};
  const event=await rpc('member_publish_event',poster,{p_request_id:randomUUID(),p_payload:night});
  const another=await rpc('member_publish_event',poster,{p_request_id:randomUUID(),p_payload:{...night,title:'Sunday bachata'}});
  // No grant, no edit.
  await denied('member_update_event',helper,{p_event_id:event,p_payload:night});
  // The poster grants by username (leading @ and any case); a repeat is idempotent.
  assert.equal(await rpc('event_editor_grant',poster,{p_event_id:event,p_username:'@K52Editor'}),helper.id);
  assert.equal(await rpc('event_editor_grant',poster,{p_event_id:event,p_username:'k52editor'}),helper.id);
  assert.deepEqual((await rpc('event_editors_list',poster,{p_event_id:event})).map(x=>[x.user_id,x.username]),[[helper.id,'k52editor']]);
  await denied('event_editor_grant',poster,{p_event_id:event,p_username:'k52poster'});
  await denied('event_editor_grant',poster,{p_event_id:event,p_username:'nobody_here'});
  // The editor changes the time; the public calendar shows it and authorship stays.
  const later='2099-12-05T23:30:00Z';
  await rpc('member_update_event',helper,{p_event_id:event,p_payload:{...night,event_date:later,event_time:'18:30'}});
  assert.equal(new Date((await http(`public_events?id=eq.${event}`,null)).data[0].event_date).toISOString(),new Date(later).toISOString());
  assert.equal(sql(`select posted_by from public.events where id=${q(event)}`),poster.id);
  // The editor's shared list carries the form fields, not the poster's private ones.
  const shared=await rpc('member_shared_events',helper,{});
  assert.deepEqual(shared.map(x=>x.id),[event]);
  for(const key of ['submitter_email','submitter_name','submitter_id','posted_by','post_request_id','publication_ack_by'])assert.equal(Object.hasOwn(shared[0],key),false);
  assert.deepEqual(shared[0].event_taxonomy_terms.map(x=>x.taxonomy_terms.slug),sql(`select coalesce(string_agg(t.slug,','),'') from public.event_taxonomy_terms ett join public.taxonomy_terms t on t.id=ett.taxonomy_term_id where ett.event_id=${q(event)}`).split(',').filter(Boolean));
  // The editor cannot delegate, revoke, list grants or edit another night.
  await denied('event_editor_grant',helper,{p_event_id:event,p_username:'k52other'});
  await denied('event_editor_revoke',helper,{p_event_id:event,p_user_id:helper.id});
  await denied('event_editors_list',helper,{p_event_id:event});
  await denied('member_update_event',helper,{p_event_id:another,p_payload:{...night,title:'Hijacked'}});
  assert.equal(sql(`select title from public.events where id=${q(another)}`),'Sunday bachata');
  // Grants are not readable or writable directly.
  assert.equal((await http('event_editors',jwt(helper))).ok,false);
  assert.equal((await http('event_editors',jwt(other),{event_id:event,user_id:other.id})).ok,false);
  // An edit grant gives no private artist RSVP access.
  const workshop=await create();
  for(const e of [event,workshop])await denied('artist_rsvp_list',helper,{p_event_id:e});
  // Revocation holds on the next write, whatever the open form still shows.
  await rpc('event_editor_revoke',poster,{p_event_id:event,p_user_id:helper.id});
  await denied('member_update_event',helper,{p_event_id:event,p_payload:{...night,title:'Stale form'}});
  assert.equal(sql(`select title from public.events where id=${q(event)}`),'Saturday salsa');
  assert.deepEqual(await rpc('member_shared_events',helper,{}),[]);
  assert.deepEqual(await rpc('event_editors_list',poster,{p_event_id:event}),[]);
  assert.equal(sql(`select count(*) from public.audit_logs where entity_id=${q(event)} and action in ('event.editor_granted','event.editor_revoked')`),'2');
  await rpc('member_update_event',poster,{p_event_id:event,p_payload:{...night,title:'Saturday salsa, poster edit'}});
  // Nothing is executable by PUBLIC or anon.
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and grantee in ('PUBLIC','anon') and routine_name in ('event_editors_list','event_editor_grant','event_editor_revoke','member_shared_events','member_update_event','event_editor_require_poster')"),'0');
  assert.equal((await http('rpc/event_editor_grant',null,{p_event_id:event,p_username:'k52other'})).ok,false);
 },
 // Session 53: public lineup credits; only a representative removes one, and only their consent restores it.
 async K53(){
  const member=k=>({id:randomUUID(),email:`${k}@fixture.example`,platform:'user'});
  const poster=member('k53-poster'),helper=member('k53-editor'),djRep=member('k53-dj'),stranger=member('k53-stranger');
  for(const [u,name] of [[poster,'k53poster'],[helper,'k53editor'],[djRep,'k53dj'],[stranger,'k53stranger']])sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(${q(u.id)},${q(u.email)},now(),'{"role":"user"}','{"display_name":"K53 Member"}'); update public.profiles set onboarding_completed_at=now(),username=${q(name)} where id=${q(u.id)};`);
  const djId=sql("insert into public.djs(name,slug,status) values('DJ Consent','dj-consent-k53','active') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('dj',${q(djId)},${q(djRep.id)},'owner','active');`);
  // The same person's artist record, linked to the DJ listing.
  const djArtist=sql(`insert into public.artists(name,slug,roles,status,dj_id) values('Consent Live','consent-live-k53','{dance_performer}','active',${q(djId)}) returning id;`);
  const night={title:'Lineup night',event_type:'social',city:'boston',event_date:base.event_date,publication_ack:ack};
  const publish=t=>rpc('member_publish_event',poster,{p_request_id:randomUUID(),p_payload:{...night,title:t}});
  const event=await publish('Lineup night'),other=await publish('Other night');
  await rpc('event_editor_grant',poster,{p_event_id:event,p_username:'k53editor'});
  const add=(u,e,role,kind,id,name=null)=>rpc('event_credit_add',u,{p_event_id:e,p_role:role,p_listing_kind:kind,p_listing_id:id,p_display_name:name});
  const lineup=e=>rpc('public_event_lineup',null,{p_event_id:e});
  const removeArgs={p_event_id:event,p_listing_kind:'dj',p_listing_id:djId};
  // A first invitation is public at once and does not claim acceptance.
  assert.equal(await add(poster,event,'dj','dj',djId),'listed');
  assert.equal(await add(helper,event,'musician',null,null,'Maria Live'),'listed');
  assert.equal(await add(poster,other,'dj','dj',djId),'listed');
  await denied('event_credit_add',stranger,{p_event_id:event,p_role:'dj',p_listing_kind:null,p_listing_id:null,p_display_name:'Gatecrasher'});
  let l=await lineup(event);
  assert.deepEqual(l.map(x=>[x.role,x.name,x.kind,x.accepted]),[['dj','DJ Consent','dj',false],['musician','Maria Live',null,false]]);
  for(const x of l)assert.deepEqual(Object.keys(x).sort(),['accepted','kind','name','role','slug']);
  // The DJ credit reuses the one event_djs performance row.
  assert.equal(sql(`select count(*) from public.event_djs where event_id=${q(event)} and dj_id=${q(djId)}`),'1');
  assert.equal(sql(`select count(*) from public.event_credits where event_id=${q(event)} and listing_id=${q(djId)}`),'0');
  // Only the claimed representative removes the credit; never by name.
  for(const u of [poster,helper,stranger])await denied('event_credit_remove_self',u,removeArgs);
  await rpc('event_credit_remove_self',djRep,removeArgs);
  assert.deepEqual((await lineup(event)).map(x=>x.name),['Maria Live']);
  assert.deepEqual((await lineup(other)).map(x=>[x.name,x.accepted]),[['DJ Consent',false]]);
  // Neither editor, role change, linked profile, admin link, import nor retry restores it.
  assert.equal(await add(helper,event,'dj','dj',djId),'invited');
  assert.equal(await add(poster,event,'musician','dj',djId),'invited');
  assert.equal(await add(poster,event,'dance_performer','artist',djArtist),'invited');
  assert.equal(await add(poster,event,'dj','dj',djId),'invited');
  await rpc('admin_dj_set_event',users.admin,{p_dj_id:djId,p_event_id:event,p_linked:true});
  sql(`insert into public.event_djs(event_id,dj_id) values(${q(event)},${q(djId)}); insert into public.event_artists(event_id,artist_id) values(${q(event)},${q(djArtist)}); insert into public.event_credits(event_id,role,listing_kind,listing_id) values(${q(event)},'organizer','dj',${q(djId)});`);
  assert.deepEqual((await lineup(event)).map(x=>x.name),['Maria Live']);
  assert.equal(sql(`select count(*) from public.event_credit_invites where event_id=${q(event)}`),'3');
  // The fresh invitation stays private until the representative consents.
  assert.equal((await http('event_credit_invites',jwt(djRep))).ok,false);
  assert.deepEqual(await rpc('my_event_credit_invites',stranger,{}),[]);
  assert.deepEqual((await rpc('my_event_credit_invites',djRep,{})).map(x=>x.role).sort(),['dance_performer','dj','musician']);
  await denied('event_credit_accept_invite',poster,removeArgs);
  await rpc('event_credit_accept_invite',djRep,removeArgs);
  const restored=(await lineup(event)).map(x=>[x.role,x.name,x.accepted]);
  assert.deepEqual(restored[0],['dj','DJ Consent',true]);
  assert.deepEqual(restored.slice(1).map(String).sort(),[['dance_performer','Consent Live',true],['musician','DJ Consent',true],['musician','Maria Live',false]].map(String).sort());
  assert.equal(sql(`select count(*) from public.event_credit_removals where event_id=${q(event)}`),'0');
  // A name-only credit reaches a listing only through an audited moderator reconciliation.
  const nameOnly=sql(`select id from public.event_credits where event_id=${q(event)} and display_name='Maria Live'`);
  const maria=sql("insert into public.artists(name,slug,roles,status) values('Maria Live','maria-live-k53','{musician}','active') returning id;");
  for(const u of [poster,helper])await denied('event_credit_reconcile',u,{p_credit_id:nameOnly,p_listing_kind:'artist',p_listing_id:maria});
  await rpc('event_credit_reconcile',users.admin,{p_credit_id:nameOnly,p_listing_kind:'artist',p_listing_id:maria});
  assert.ok((await lineup(event)).some(x=>x.name==='Maria Live'&&x.kind==='artist'&&x.slug==='maria-live-k53'));
  assert.equal(sql(`select count(*) from public.audit_logs where entity_id=${q(event)} and action='event.credit_reconciled'`),'1');
  // Grants, removals and pending invitations are not public or directly reachable.
  for(const table of ['event_credits','event_credit_removals','event_credit_invites'])assert.equal((await http(table,jwt(poster))).ok,false);
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and grantee in ('PUBLIC','anon') and routine_name like 'event_credit%'"),'0');
  assert.equal((await http('rpc/event_credit_add',null,{p_event_id:event,p_role:'dj',p_listing_kind:null,p_listing_id:null,p_display_name:'Anon'})).ok,false);
 },
 // Session 54: private self-requests; poster and editors decide; crossed actions leave one credit.
 async K54(){
  const member=k=>({id:randomUUID(),email:`${k}@fixture.example`,platform:'user'});
  const poster=member('k54-poster'),helper=member('k54-editor'),djRep=member('k54-dj'),stranger=member('k54-stranger');
  for(const [u,name] of [[poster,'k54poster'],[helper,'k54editor'],[djRep,'k54dj'],[stranger,'k54stranger']])sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(${q(u.id)},${q(u.email)},now(),'{"role":"user"}','{"display_name":"K54 Member"}'); update public.profiles set onboarding_completed_at=now(),username=${q(name)} where id=${q(u.id)};`);
  const djId=sql("insert into public.djs(name,slug,status) values('DJ Request','dj-request-k54','active') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('dj',${q(djId)},${q(djRep.id)},'owner','active');`);
  const night={title:'Request night',event_type:'social',city:'boston',event_date:base.event_date,publication_ack:ack};
  const event=await rpc('member_publish_event',poster,{p_request_id:randomUUID(),p_payload:night});
  const other=await rpc('member_publish_event',poster,{p_request_id:randomUUID(),p_payload:{...night,title:'Other request night'}});
  await rpc('event_editor_grant',poster,{p_event_id:event,p_username:'k54editor'});
  const request=(u,e,role,note=null)=>rpc('event_credit_request',u,{p_event_id:e,p_role:role,p_listing_kind:'dj',p_listing_id:djId,p_note:note});
  const lineup=e=>rpc('public_event_lineup',null,{p_event_id:e});
  // A self-request needs representation, stays private, and is one per role.
  await denied('event_credit_request',stranger,{p_event_id:event,p_role:'dj',p_listing_kind:'dj',p_listing_id:djId,p_note:null});
  await denied('event_credit_request',poster,{p_event_id:event,p_role:'dj',p_listing_kind:'dj',p_listing_id:djId,p_note:null});
  assert.equal(await request(djRep,event,'dj','Playing the late set'),'requested');
  assert.equal(await request(djRep,event,'dj'),'requested');
  assert.equal(sql(`select count(*) from public.event_credit_requests where event_id=${q(event)} and status='pending'`),'1');
  assert.equal((await http('event_credit_requests',jwt(djRep))).ok,false);
  assert.deepEqual(await lineup(event),[]);
  assert.deepEqual(await rpc('my_event_credit_requests',stranger,{}),[]);
  assert.equal((await rpc('my_event_credit_requests',djRep,{}))[0].status,'pending');
  // Only the poster or an editor sees the queue and decides; an unrelated organizer cannot.
  await denied('event_credit_requests_for_event',users.organizer,{p_event_id:event});
  await denied('event_credit_requests_for_event',stranger,{p_event_id:event});
  const queue=await rpc('event_credit_requests_for_event',poster,{p_event_id:event});
  assert.equal(queue.length,1);assert.equal(queue[0].listing_name,'DJ Request');assert.equal(queue[0].note,'Playing the late set');
  for(const key of ['requested_by','requester_name'])assert.ok(Object.hasOwn(queue[0],key));
  const rid=queue[0].id;
  await denied('event_credit_request_decide',users.organizer,{p_request_id:rid,p_approve:true});
  await denied('event_credit_request_decide',stranger,{p_request_id:rid,p_approve:true});
  await denied('event_credit_request_decide',poster,{p_request_id:rid,p_approve:null});
  assert.equal(sql(`select status from public.event_credit_requests where id=${q(rid)}`),'pending');
  // Concurrent approvals serialize and leave one credit.
  const approvals=await Promise.all([
    rpc('event_credit_request_decide',helper,{p_request_id:rid,p_approve:true}),
    rpc('event_credit_request_decide',poster,{p_request_id:rid,p_approve:true})
  ]);
  assert.deepEqual(approvals.sort(),['already_decided','approved']);
  assert.equal(await rpc('event_credit_add',poster,{p_event_id:event,p_role:'dj',p_listing_kind:'dj',p_listing_id:djId,p_display_name:null}),'listed');
  assert.equal(sql(`select count(*) from public.event_djs where event_id=${q(event)} and dj_id=${q(djId)}`),'1');
  assert.deepEqual((await lineup(event)).map(x=>[x.name,x.accepted]),[['DJ Request',true]]);
  // The credit grants no editing.
  await denied('member_update_event',djRep,{p_event_id:event,p_payload:night});
  // Decline on another night; the requester can ask again.
  assert.equal(await request(djRep,other,'dj'),'requested');
  const rid2=(await rpc('event_credit_requests_for_event',poster,{p_event_id:other}))[0].id;
  assert.equal(await rpc('event_credit_request_decide',poster,{p_request_id:rid2,p_approve:false}),'declined');
  assert.deepEqual(await lineup(other),[]);
  assert.equal(await request(djRep,other,'dj'),'requested');
  // Crossed actions: a pending request plus the poster's invitation is one credit, approved.
  assert.equal(await rpc('event_credit_add',poster,{p_event_id:other,p_role:'dj',p_listing_kind:'dj',p_listing_id:djId,p_display_name:null}),'listed');
  assert.equal(sql(`select count(*) from public.event_djs where event_id=${q(other)} and dj_id=${q(djId)}`),'1');
  assert.equal(sql(`select count(*) from public.event_credit_requests where event_id=${q(other)} and status='pending'`),'0');
  assert.deepEqual((await lineup(other)).map(x=>[x.name,x.accepted]),[['DJ Request',true]]);
  // Concurrent invite and request must converge without duplicates or deadlocks.
  const racing=await rpc('member_publish_event',poster,{p_request_id:randomUUID(),p_payload:{...night,title:'Race night'}});
  await Promise.all([
    request(djRep,racing,'dj'),
    rpc('event_credit_add',poster,{p_event_id:racing,p_role:'dj',p_listing_kind:'dj',p_listing_id:djId,p_display_name:null})
  ]);
  assert.equal(sql(`select count(*) from public.event_djs where event_id=${q(racing)} and dj_id=${q(djId)}`),'1');
  assert.equal(sql(`select count(*) from public.event_credit_requests where event_id=${q(racing)} and status='pending'`),'0');
  // A new self-request after removal stays private until the poster approves.
  const third=await rpc('member_publish_event',poster,{p_request_id:randomUUID(),p_payload:{...night,title:'Third night'}});
  await rpc('event_credit_remove_self',djRep,{p_event_id:third,p_listing_kind:'dj',p_listing_id:djId});
  assert.equal(await request(djRep,third,'dj'),'requested');
  assert.deepEqual(await lineup(third),[]);
  const rid3=(await rpc('event_credit_requests_for_event',poster,{p_event_id:third}))[0].id;
  assert.equal(await rpc('event_credit_request_decide',poster,{p_request_id:rid3,p_approve:true}),'approved');
  assert.deepEqual((await lineup(third)).map(x=>x.name),['DJ Request']);
  // A request made before a subsequent removal must not restore the listing.
  assert.equal(await request(djRep,third,'musician'),'requested');
  const rid4=(await rpc('event_credit_requests_for_event',poster,{p_event_id:third}))[0].id;
  await rpc('event_credit_remove_self',djRep,{p_event_id:third,p_listing_kind:'dj',p_listing_id:djId});
  assert.equal(await rpc('event_credit_request_decide',poster,{p_request_id:rid4,p_approve:true}),'blocked');
  assert.deepEqual(await lineup(third),[]);
  assert.equal(await request(djRep,third,'dj'),'requested');
  assert.equal(await rpc('event_credit_add',poster,{p_event_id:third,p_role:'dj',p_listing_kind:'dj',p_listing_id:djId,p_display_name:null}),'listed');
  assert.deepEqual((await lineup(third)).map(x=>x.name),['DJ Request']);
  // Withdraw one's own pending request; nobody else can.
  assert.equal(await request(djRep,other,'musician'),'requested');
  const rid5=(await rpc('event_credit_requests_for_event',poster,{p_event_id:other}))[0].id;
  await rpc('event_credit_request_withdraw',stranger,{p_request_id:rid5});
  assert.equal(sql(`select status from public.event_credit_requests where id=${q(rid5)}`),'pending');
  await rpc('event_credit_request_withdraw',djRep,{p_request_id:rid5});
  assert.equal(sql(`select status from public.event_credit_requests where id=${q(rid5)}`),'withdrawn');
  const personal={p_event_id:other,p_role:'dance_performer',p_listing_kind:null,p_listing_id:null,p_note:null};
  assert.equal(await rpc('event_credit_request',stranger,personal),'requested');
  assert.equal(await rpc('event_credit_request',stranger,personal),'requested');
  const personalQueue=await rpc('event_credit_requests_for_event',poster,{p_event_id:other});
  assert.equal(personalQueue.length,1);
  assert.equal(personalQueue[0].listing_name,'K54 Member');
  assert.equal(await rpc('event_credit_request_decide',poster,{p_request_id:personalQueue[0].id,p_approve:true}),'approved');
  assert.ok((await lineup(other)).some(x=>x.name==='K54 Member'&&x.kind===null&&x.slug===null));
  // Equal display names belong to different people, not one deduplicated identity.
  assert.equal(await rpc('event_credit_request',djRep,personal),'requested');
  const secondPersonal=(await rpc('event_credit_requests_for_event',poster,{p_event_id:other}))[0];
  assert.equal(await rpc('event_credit_request_decide',poster,{p_request_id:secondPersonal.id,p_approve:true}),'approved');
  assert.equal((await lineup(other)).filter(x=>x.name==='K54 Member'&&x.role==='dance_performer').length,2);
  await rpc('event_credit_add',poster,{p_event_id:other,p_role:'dance_performer',p_listing_kind:null,p_listing_id:null,p_display_name:'K54 Member'});
  await rpc('event_credit_withdraw',poster,{p_event_id:other,p_role:'dance_performer',p_listing_kind:null,p_listing_id:null,p_display_name:'K54 Member'});
  assert.equal((await lineup(other)).filter(x=>x.name==='K54 Member'&&x.role==='dance_performer').length,2);
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and grantee in ('PUBLIC','anon') and routine_name like 'event_credit_request%'"),'0');
 },
 async K102(){
  const teach=()=>rpc('public_instructor_teaching',null,{p_slug:'ari-rivera'});
  const salsa=sql("select id from public.taxonomy_terms where category='dance_style' and slug='salsa'");
  // Nothing set: no offers, hours not listed, intake off. Unknown is not closed-for-good or free.
  assert.deepEqual(await teach(),{offers:[],hours:[],time_zone:null,intake:'off'});
  const offer={service:'private_lesson',audience:'private',delivery:'in_person',levels:['beginner'],style_ids:[salsa],metro_slug:'boston'};
  const unpriced=await rpc('instructor_offer_save',users.owner,{p_instructor_id:artist,p_offer_id:null,p_payload:offer});
  let pub=(await teach()).offers;assert.equal(pub.length,1);assert.equal(pub[0].price_cents,null);assert.equal(pub[0].price_currency,null);assert.deepEqual(pub[0].levels,['beginner']);assert.equal(pub[0].styles[0].slug,'salsa');
  await rpc('instructor_offer_save',users.editor,{p_instructor_id:artist,p_offer_id:null,p_payload:{...offer,service:'group_class',audience:'group',levels:['advanced','beginner','advanced'],price_cents:2500,price_currency:'usd',price_unit:'per_person',private_price_cents:1800,private_notes:'Studio rate'}});
  pub=(await teach()).offers;assert.equal(pub[1].price_cents,2500);assert.equal(pub[1].price_currency,'USD');assert.deepEqual(pub[1].levels,['beginner','advanced']);
  assert.ok(pub.every(o=>!('private_price_cents' in o)&&!('private_notes' in o)),'public read omits private pricing');
  const team=await rpc('instructor_teaching_manage',users.manager,{p_instructor_id:artist});assert.equal(team.offers[1].private_price_cents,1800);assert.equal(team.has_controller,false);
  // Half a price, a bad level or a foreign style fails.
  for(const bad of [{price_cents:100},{levels:['expert']},{style_ids:[randomUUID()]},{service:'karaoke'},{metro_slug:'atlantis'}])await denied('instructor_offer_save',users.owner,{p_instructor_id:artist,p_offer_id:null,p_payload:{...offer,...bad}});
  // An unrelated listing's owner and anon cannot touch this listing.
  await denied('instructor_offer_save',users.unrelated,{p_instructor_id:artist,p_offer_id:unpriced,p_payload:offer});
  await denied('instructor_offer_delete',users.unrelated,{p_instructor_id:artist,p_offer_id:unpriced});
  await denied('instructor_hours_save',users.unrelated,{p_instructor_id:artist,p_time_zone:'America/New_York',p_windows:[]});
  await denied('instructor_teaching_manage',users.unrelated,{p_instructor_id:artist});
  assert.equal((await http('rpc/instructor_teaching_manage',null,{p_instructor_id:artist})).ok,false);
  assert.equal((await http('instructor_offers',jwt(users.owner))).ok,false);
  assert.equal((await http('instructor_hours',null)).ok,false);
  // Two Monday windows round-trip separately; an overnight Sunday window splits into Monday.
  const week=[{weekday:1,start:'10:00',end:'12:00'},{weekday:1,start:'18:00',end:'21:30'},{weekday:7,start:'22:00',end:'01:00'}];
  await rpc('instructor_hours_save',users.owner,{p_instructor_id:artist,p_time_zone:'America/New_York',p_windows:week});
  const saved=await teach();assert.equal(saved.time_zone,'America/New_York');
  assert.deepEqual(saved.hours,[{weekday:1,start:'00:00',end:'01:00'},{weekday:1,start:'10:00',end:'12:00'},{weekday:1,start:'18:00',end:'21:30'},{weekday:7,start:'22:00',end:'24:00'}]);
  // Invalid windows fail atomically: the saved week stays.
  for(const [zone,windows] of [['America/New_York',[...week,{weekday:1,start:'11:00',end:'13:00'}]],['America/New_York',[{weekday:2,start:'09:00',end:'09:00'}]],['Mars/Olympus',[{weekday:2,start:'09:00',end:'10:00'}]],['EST',[{weekday:2,start:'09:00',end:'10:00'}]],[null,[{weekday:2,start:'09:00',end:'10:00'}]],['America/New_York',[{weekday:8,start:'09:00',end:'10:00'}]],['America/New_York',[{weekday:2,start:'9am',end:'10:00'}]]])
   await denied('instructor_hours_save',users.owner,{p_instructor_id:artist,p_time_zone:zone,p_windows:windows});
  assert.deepEqual((await teach()).hours,saved.hours);
  // Unclaimed (no verified controller): nobody on the team can open intake.
  for(const u of [users.owner,users.manager])await denied('instructor_intake_set',u,{p_instructor_id:artist,p_intake:'open'});
  await denied('admin_instructor_controller_set',users.owner,{p_instructor_id:artist,p_user_id:users.owner.id});
  await rpc('admin_instructor_controller_set',users.admin,{p_instructor_id:artist,p_user_id:users.owner.id});
  await denied('instructor_intake_set',users.manager,{p_instructor_id:artist,p_intake:'open'});
  await denied('instructor_intake_set',users.admin,{p_instructor_id:artist,p_intake:'open'});
  assert.equal(await rpc('instructor_intake_set',users.owner,{p_instructor_id:artist,p_intake:'open'}),'open');
  assert.equal((await teach()).intake,'open');assert.equal((await rpc('instructor_teaching_manage',users.owner,{p_instructor_id:artist})).is_controller,true);
  assert.equal(await rpc('instructor_intake_set',users.admin,{p_instructor_id:artist,p_intake:'paused'}),'paused');
  await rpc('instructor_intake_set',users.owner,{p_instructor_id:artist,p_intake:'open'});
  // Removing the controller closes intake.
  await rpc('admin_instructor_controller_set',users.admin,{p_instructor_id:artist,p_user_id:null});
  assert.equal((await teach()).intake,'off');
  await rpc('instructor_offer_delete',users.owner,{p_instructor_id:artist,p_offer_id:unpriced});
  assert.equal((await teach()).offers.length,1);
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and grantee in ('PUBLIC','anon') and routine_name in ('instructor_teaching_manage','instructor_offer_save','instructor_offer_delete','instructor_hours_save','instructor_intake_set','admin_instructor_controller_set','instructor_offer_json','instructor_hours_json','instructor_intake_effective')"),'0');
  assert.equal(sql("select array_to_string(array_agg(column_name::text order by ordinal_position),',') from information_schema.columns where table_schema='public' and table_name='public_instructors'"),'kind,id,name,slug,description,image_url,city,state_region,country,address,website,instagram,metro_slug');
 },
 async K103(){
  const salsa=sql("select id from public.taxonomy_terms where category='dance_style' and slug='salsa'");
  const teacher=(name,city,zone,intake=null)=>{
   const id=sql(`insert into public.instructors(name,slug,status,city) values(${q(name)},${q(name.toLowerCase().replaceAll(' ','-'))},'active',${city===null?'null':q(city)}) returning id;`);
   if(zone)sql(`insert into public.instructor_teaching(instructor_id,time_zone,intake) values(${q(id)},${q(zone)},${q(intake??'off')});`);
   if(intake)sql(`update public.instructors set controller_user_id=${q(users.owner.id)} where id=${q(id)};`);
   return id;};
  const offer=(id,o)=>{const oid=sql(`insert into public.instructor_offers(instructor_id,service,audience,delivery,levels,metro_slug) values(${q(id)},${q(o.service??'private_lesson')},${q(o.audience??'private')},${q(o.delivery??'in_person')},${q(`{${o.levels.join(',')}}`)},${o.metro===null?'null':q(o.metro??'boston')}) returning id;`);sql(`insert into public.instructor_offer_styles(offer_id,term_id) values(${q(oid)},${q(salsa)});`);};
  const hours=(id,rows)=>{for(const [d,s,e] of rows)sql(`insert into public.instructor_hours(instructor_id,weekday,starts_at,ends_at) values(${q(id)},${d},${q(s)},${q(e)});`);};
  // A: private advanced + group beginner (must not match private beginner).
  const a=teacher('K103 Adv','boston','America/New_York');offer(a,{levels:['advanced']});offer(a,{service:'group_class',audience:'group',levels:['beginner']});hours(a,[[2,'18:00','21:00']]);
  // B: private beginner, split Tuesday windows, verified and accepting.
  const b=teacher('K103 Beg','boston','America/New_York','open');offer(b,{levels:['beginner']});hours(b,[[2,'10:00','12:00'],[2,'18:00','20:00']]);
  // C: private beginner, no hours. D: private beginner, paused. E: same offer but in New York.
  const c=teacher('K103 Nohours','boston',null);offer(c,{levels:['beginner']});
  const d=teacher('K103 Paused','boston','America/New_York','paused');offer(d,{levels:['beginner']});hours(d,[[2,'18:00','20:00']]);
  const e=teacher('K103 Elsewhere','new-york-city','America/New_York');offer(e,{levels:['beginner'],metro:null});hours(e,[[2,'18:00','20:00']]);
  // F: virtual beginner lessons in London time, for DST.
  const f=teacher('K103 London',null,'Europe/London');offer(f,{levels:['all_levels'],delivery:'virtual',metro:null});hours(f,[[2,'17:00','18:00']]);
  const find=async(args)=>(await rpc('public_instructor_search',null,{p_query:'K103',...args})).map(r=>r.name);
  const beginner={p_city:'boston',p_audience:'private',p_level:'beginner',p_style:'salsa'};
  // Exact combination on one offer: A's group-beginner + private-advanced does not count; E is another city.
  assert.deepEqual(await find(beginner),['K103 Beg','K103 Nohours','K103 Paused']);
  assert.deepEqual(await find({p_city:'boston',p_audience:'group',p_level:'beginner'}),['K103 Adv']);
  // Removing only the city brings E (and F's all-levels virtual offer, ranked below exact levels).
  assert.deepEqual(await find({p_audience:'private',p_level:'beginner',p_style:'salsa'}),['K103 Beg','K103 Elsewhere','K103 Nohours','K103 Paused','K103 London']);
  // Time: unknown hours never match; paused stays listed; split windows each count.
  const tue='2027-03-16';
  assert.deepEqual(await find({...beginner,p_date:tue,p_time:'18:30',p_zone:'America/New_York'}),['K103 Beg','K103 Paused']);
  assert.deepEqual(await find({...beginner,p_date:tue,p_time:'11:00',p_zone:'America/New_York'}),['K103 Beg']);
  assert.deepEqual(await find({...beginner,p_date:tue,p_time:'15:00',p_zone:'America/New_York'}),[]);
  assert.deepEqual(await find({...beginner,p_date:tue}),['K103 Beg','K103 Paused']);
  assert.deepEqual(await find({...beginner,p_date:'2027-03-17'}),[]);
  // Accepting inquiries: only the verified, open listing.
  assert.deepEqual(await find({...beginner,p_accepting:true}),['K103 Beg']);
  // DST: 13:30 New York is 17:30 London on Mar 16 (US moved, UK not) but 18:30 on Mar 30.
  const london={p_query:'K103 London',p_level:'beginner',p_delivery:'virtual',p_time:'13:30',p_zone:'America/New_York'};
  assert.deepEqual((await rpc('public_instructor_search',null,{...london,p_date:'2027-03-16'})).map(r=>r.name),['K103 London']);
  assert.deepEqual((await rpc('public_instructor_search',null,{...london,p_date:'2027-03-30'})).map(r=>r.name),[]);
  // Stable pagination after filters: no gaps or repeats.
  const pages=[];for(let o=0;o<3;o++)pages.push(...await find({...beginner,p_limit:1,p_offset:o}));
  assert.deepEqual(pages,['K103 Beg','K103 Nohours','K103 Paused']);
  // No matches is an empty list; bad input is an error, not zero results.
  assert.deepEqual(await find({...beginner,p_city:'chicago'}),[]);
  for(const bad of [{p_level:'expert'},{p_time:'18:00'},{p_date:tue,p_time:'18:00',p_zone:'Mars/Base'},{p_limit:500}])assert.equal((await http('rpc/public_instructor_search',null,{p_query:'K103',...bad})).ok,false);
  const row=(await rpc('public_instructor_search',null,{p_query:'K103 Beg'}))[0];assert.equal(row.intake,'open');assert.equal(row.kind,'instructor');assert.ok(!('controller_user_id' in row));
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and routine_name='public_instructor_search' and grantee='PUBLIC'"),'0');
  // Equal-fit listings still sort by name when the later listing has more activity.
  sql(`insert into public.instructor_metric_daily(instructor_id,day,metric,source,count) values
    (${q(c)},(now() at time zone 'UTC')::date,'view','directory',1),
    (${q(d)},(now() at time zone 'UTC')::date,'view','directory',90),
    (${q(d)},(now() at time zone 'UTC')::date,'appearance','na',120);
    insert into public.instructor_saves(instructor_id,user_id) values
    (${q(d)},${q(users.unrelated.id)}),(${q(d)},${q(users.organizer.id)});`);
  assert.deepEqual(await find(beginner),pages);
  sql(`delete from public.instructor_metric_daily where instructor_id in (${q(c)},${q(d)});
    delete from public.instructor_saves where instructor_id=${q(d)};`);
 },
 async K131(){
   sql("insert into public.instructor_metric_armed(metric,armed_at) values('view',current_date),('appearance',current_date),('book_click',current_date) on conflict(metric) do update set armed_at=current_date");
   assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and routine_name in ('instructor_track','instructor_track_batch') and grantee in ('PUBLIC','anon')"),'2');
   const c1=randomUUID(),c2=randomUUID(),c3=randomUUID();
   await rpc('instructor_track',null,{p_slug:'ari-rivera',p_metric:'view',p_source:'direct_or_unknown',p_client_id:c1});
   assert.equal(sql("select coalesce(sum(count),0) from public.instructor_metric_daily where metric='view'"),'1');
   await rpc('instructor_track',null,{p_slug:'ari-rivera',p_metric:'view',p_source:'direct_or_unknown',p_client_id:c1});
   assert.equal(sql("select coalesce(sum(count),0) from public.instructor_metric_daily where metric='view'"),'1');
   await rpc('instructor_track',null,{p_slug:'ari-rivera',p_metric:'view',p_source:'direct_or_unknown',p_client_id:c2});
   assert.equal(sql("select coalesce(sum(count),0) from public.instructor_metric_daily where metric='view'"),'2');
   await denied('instructor_track',null,{p_slug:'ari-rivera',p_metric:'view',p_source:'bogus',p_client_id:c3});
   await rpc('instructor_track',null,{p_slug:randomUUID(),p_metric:'view',p_source:'direct_or_unknown',p_client_id:c3});
   assert.equal(sql("select coalesce(sum(count),0) from public.instructor_metric_daily where metric='view'"),'2');
   await rpc('instructor_track_batch',null,{p_slugs:['ari-rivera'],p_source:'na',p_client_id:c3});
   assert.equal(sql("select coalesce(sum(count),0) from public.instructor_metric_daily where metric='appearance'"),'1');
   sql("delete from public.instructor_metric_armed where metric='book_click'");
   await rpc('instructor_track',null,{p_slug:'ari-rivera',p_metric:'book_click',p_source:'na',p_client_id:c3});
   assert.equal(sql("select coalesce(sum(count),0) from public.instructor_metric_daily where metric='book_click'"),'0');
   sql("insert into public.instructor_metric_armed(metric,armed_at) values('book_click',current_date) on conflict(metric) do update set armed_at=current_date");
 },
 async K132(){
   sql(`update public.instructors set controller_user_id=${q(users.owner.id)} where id=${q(artist)}`);
   sql(`update public.profiles set status='active' where id=${q(users.owner.id)}`);
   sql(`delete from public.entity_members where entity_kind='instructor' and entity_id=${q(artist)}`);
   sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(artist)},${q(users.owner.id)},'owner','active')`);
    // K102 closes intake when it removes the controller at the end, so this must
    // reopen an existing row rather than trust it: `on conflict do nothing` left
    // intake 'off' and the first submit answered 'unavailable'.
    sql(`insert into public.instructor_teaching(instructor_id,intake,time_zone) values(${q(artist)},'open','America/New_York') on conflict (instructor_id) do update set intake='open', time_zone='America/New_York'`);
   const rA=users.manager,rB=users.editor,rC=users.unrelated;
  const sub=(user,extra={})=>rpc('instructor_inquiry_submit',service,{
    p_slug:'ari-rivera',p_name:'Guest',p_email:user.email,p_service:'private_lesson',p_style_id:null,
    p_level:'beginner',p_participants:1,p_preferred_date:null,p_preferred_time:null,p_time_zone:null,
    p_format:'virtual',p_location:null,p_budget_note:null,p_details:null,p_offer_id:null,
    p_ip_key:hash('ip-'+user.email),p_email_key:hash(user.email.toLowerCase()),p_user_id:user.id,...extra});
  const iA=await sub(rA);assert.equal(iA.status,'received');
  const iB=await sub(rB);assert.equal(iB.status,'received');
  const iC=await sub(rC);assert.equal(iC.status,'received');
  await rpc('instructor_inquiry_reply',users.owner,{p_inquiry_id:iA.inquiry_id,p_body:'Hello',p_client_key:null});
  await rpc('instructor_inquiry_reply',users.owner,{p_inquiry_id:iB.inquiry_id,p_body:'Hi',p_client_key:null});
  await rpc('my_instructor_inquiry_reply',rA,{p_inquiry_id:iA.inquiry_id,p_body:'Thanks',p_client_key:null});
  await rpc('instructor_inquiry_set_status',users.owner,{p_inquiry_id:iA.inquiry_id,p_status:'accepted'});
  await rpc('instructor_inquiry_set_status',users.owner,{p_inquiry_id:iB.inquiry_id,p_status:'accepted'});
  await rpc('instructor_inquiry_set_status',users.owner,{p_inquiry_id:iB.inquiry_id,p_status:'completed'});
  const from='2026-01-01';const to='2099-12-31';
  const rows=sql(`select * from public.instructor_outcomes_by_day(${q(artist)},${q(from)},${q(to)})`);
  const sum=(k)=>rows.split('\n').filter(Boolean).reduce((s,l)=>s+Number(l.split('|')[k]||0),0);
  assert.equal(sum(1),3);assert.equal(sum(2),2);assert.equal(sum(3),1);assert.equal(sum(4),2);assert.equal(sum(5),1);
  const otherRows=sql(`select * from public.instructor_outcomes_by_day(${q(otherArtist)},${q(from)},${q(to)})`);
  assert.equal(otherRows.split('\n').filter(Boolean).length,0);
  const cohorts=sql(`select * from public.instructor_weekly_cohorts(${q(artist)},${q(from)},${q(to)})`);
  assert.ok(cohorts.includes('3'),'cohorts inquiries');
  assert.equal(cohorts.split('\n').filter(Boolean).length,1);
  const mix=sql(`select * from public.instructor_requested_mix(${q(artist)},${q(from)},${q(to)})`);
  assert.ok(mix.includes('private_lesson'),'mix service');
  assert.ok(mix.includes('not_specified'),'mix not_specified bucket');
  // Earlier cases save this instructor for other members; the count below is
  // about these two rows only.
  sql(`delete from public.instructor_saves where instructor_id=${q(artist)}`);
  sql(`insert into public.instructor_saves(instructor_id,user_id) values(${q(artist)},${q(users.manager.id)}),(${q(artist)},${q(users.editor.id)})`);
  const saves=sql(`select * from public.instructor_saves_count(${q(artist)},${q(from)},${q(to)})`);
  assert.equal(saves.split('|')[1],'2');
  sql(`delete from public.instructor_saves where instructor_id=${q(artist)} and user_id=${q(users.manager.id)}`);
  const savesAfter=sql(`select * from public.instructor_saves_count(${q(artist)},${q(from)},${q(to)})`);
  assert.equal(savesAfter.split('|')[1],'1');
  const since=sql(`select public.instructor_tracking_since(${q(artist)})`);
  assert.ok(since!=='null'&&since!==''&&since!==null,'since set');
  const sinceOther=sql(`select public.instructor_tracking_since(${q(otherArtist)})`);
  assert.ok(sinceOther===null||sinceOther==='','no inquiries -> empty since');
  for(const f of ['instructor_outcomes_by_day','instructor_weekly_cohorts','instructor_requested_mix','instructor_saves_count','instructor_tracking_since']){
    assert.equal(sql(`select count(*) from information_schema.routine_privileges where routine_schema='public' and routine_name=${q(f)} and grantee in ('PUBLIC','anon','authenticated')`),'0');
  }
  assert.equal((await rpc('instructor_outcomes_by_day',null,{p_instructor_id:artist,p_from:from,p_to:to},true))?.code,'42501');
  assert.equal((await rpc('instructor_outcomes_by_day',users.unrelated,{p_instructor_id:artist,p_from:from,p_to:to},true))?.code,'42501');
 },
 async K133(){
  const member=(name)=>{
   const user={id:randomUUID(),email:`${name}@fixture.example`,platform:'user'};
   sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
      values(${q(user.id)},${q(user.email)},now(),'{"role":"user"}','{}');
      update public.profiles set onboarding_completed_at=now(),username=${q(name)} where id=${q(user.id)};`);
   return user;
  };
  const [delegate,schoolManager,requester]=['k133delegate','k133school','k133student'].map(member);
  const listing=(slug,controller,roles=[])=>{
   const id=sql(`insert into public.instructors(name,slug,status,controller_user_id)
     values(${q(slug)},${q(slug)},'active',${q(controller.id)}) returning id;`);
   sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values
     ${[[controller,'owner'],...roles].map(([user,role])=>`('instructor',${q(id)},${q(user.id)},${q(role)},'active')`).join(',')};`);
   return id;
  };
  const target=listing('k133-instructor',users.owner,[[users.manager,'manager'],[users.editor,'editor']]);
  const elsewhere=listing('k133-elsewhere',users.unrelated);
  const empty=listing('k133-empty',users.owner);
  const inactive=listing('k133-inactive',users.inactive);
  const adminOwned=listing('k133-admin-owned',users.admin);
  const school=sql("insert into public.schools(name,slug,status) values('K133 School','k133-school','active') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status)
      values('school',${q(school)},${q(schoolManager.id)},'manager','active');
    insert into public.school_instructor_relationships(school_id,instructor_id,status,roles,revision,updated_at)
      values(${q(school)},${q(target)},'confirmed',array['instructor'],1,now());`);
  const today=sql("select (now() at time zone 'UTC')::date");
  const day=`date ${q(today)}`;
  const start=(offset)=>sql(`select ${day}-${offset}`);
  const createInquiry=(id,offset,user)=>{
   const email=user?.email??'k133guest@fixture.example';
   return sql(`insert into public.instructor_inquiries
     (instructor_id,requester_user_id,guest_email,email_key,requester_name,service,participants,format,created_at)
     values(${q(id)},${user?q(user.id):'null'},${user?'null':q(email)},${q(hash(email))},
       'K133 private requester','private_lesson',1,'virtual',((${day}-${offset})+time '00:05') at time zone 'UTC')
     returning id;`);
  };
  const delegated=createInquiry(target,6,requester);
  const guestInquiry=createInquiry(target,29,null);
  createInquiry(target,30,requester);
  createInquiry(elsewhere,0,requester);
  const args={p_instructor_id:target};
  const owner=(id=target)=>rpc('instructor_owner_stats',users.owner,{p_instructor_id:id});
  const untracked={state:'not_tracked',value:null,since:null};
  const measured=(value,since)=>({state:'measured',value,since});
  const outcomes={inquiries:untracked,replied:untracked,accepted:untracked,completed:untracked};
  const ownerUntracked={...outcomes,two_way:untracked,view:untracked,appearance:untracked,book_click:untracked};
  const pair=(days_7,days_30=days_7)=>({days_7,days_30});

  // This fixture must also run after K131, which arms counters in its disposable database.
  sql("delete from public.instructor_metric_armed;");
  assert.deepEqual(await owner(),pair(ownerUntracked),'existing inquiries do not establish a counting start');
  assert.deepEqual(await owner(empty),pair(ownerUntracked),'no activity does not establish measured zero');
  assert.deepEqual(await rpc('admin_instructor_stats',users.admin,{}),pair(outcomes));

  const guestSession=hash('K133 guest session');
  sql(`insert into public.instructor_inquiry_guest_sessions(inquiry_id,session_hash,expires_at)
      values(${q(guestInquiry)},${q(guestSession)},now()+interval '1 hour');`);
  assert.equal((await rpc('instructor_inquiry_guest_read',service,{p_session_hash:guestSession,p_inquiry_id:guestInquiry})).id,guestInquiry);
  assert.deepEqual(await rpc('instructor_inquiry_assign',users.owner,{p_inquiry_ids:[delegated],p_username:'k133delegate'}),
    {assigned:1,replaced:0,unchanged:0});
  const replyArgs={p_inquiry_id:delegated,p_client_key:null};
  await rpc('instructor_inquiry_reply',delegate,{...replyArgs,p_body:'K133 private delegate reply'});
  await rpc('instructor_inquiry_reply',users.owner,{...replyArgs,p_body:'K133 private owner reply'});
  await rpc('my_instructor_inquiry_reply',requester,{...replyArgs,p_body:'K133 private requester reply'});
  await rpc('instructor_inquiry_set_status',delegate,{p_inquiry_id:delegated,p_status:'accepted'});
  await rpc('instructor_inquiry_set_status',users.owner,{p_inquiry_id:delegated,p_status:'completed'});

  for(const [label,actor,id] of [
   ['member',requester,target],['manager',users.manager,target],['editor',users.editor,target],
   ['delegate',delegate,target],['school manager',schoolManager,target],['unrelated owner',users.unrelated,target],
   ['owner of another listing',users.owner,elsewhere],['inactive controller',users.inactive,inactive],
   ['admin',users.admin,target],['admin who controls the listing',users.admin,adminOwned],['missing listing',users.owner,randomUUID()],
  ]){
   const denial=await denied('instructor_owner_stats',actor,{p_instructor_id:id});
   assert.equal(denial.code,'P0002',label);
   assert.equal(denial.message,'Inquiry not found.',label);
  }
  for(const actor of [null,guestSession]){
   assert.equal((await http('rpc/instructor_owner_stats',actor,args)).ok,false,'anon/guest owner RPC');
   assert.equal((await http('rpc/admin_instructor_stats',actor,{})).ok,false,'anon/guest admin RPC');
  }
  assert.equal((await denied('admin_instructor_stats',users.owner,{})).code,'42501');
  assert.equal((await denied('admin_instructor_stats',delegate,{})).code,'42501');
  assert.equal((await http('rpc/instructor_owner_stats',jwt(users.owner),{...args,p_include_segments:true})).ok,false);
  assert.equal((await http('rpc/admin_instructor_stats',jwt(users.admin),{p_instructor_id:target})).ok,false);
  for(const table of [
   'instructor_metric_daily','instructor_metric_armed','instructor_metric_salt','instructor_metric_seen',
   'instructor_inquiries','instructor_inquiry_messages','instructor_inquiry_events','instructor_inquiry_assignments',
   'instructor_inquiry_guest_sessions','instructor_saves',
  ])for(const token of [null,jwt(users.owner),jwt(users.admin)]){
   const response=await http(table,token);
   assert.equal(response.ok,false,`${table} must not be directly readable`);
  }
  for(const name of ['instructor_tracking_since','instructor_outcomes_by_day','instructor_weekly_cohorts','instructor_requested_mix','instructor_saves_count']){
   assert.equal(sql(`select count(*) from information_schema.routine_privileges where routine_schema='public'
     and routine_name=${q(name)} and grantee in ('PUBLIC','anon','authenticated')`),'0',name);
  }

  sql(`insert into public.instructor_metric_armed(metric,armed_at) values ('view',${day}-29),('appearance',${day}-2);
    insert into public.instructor_metric_daily(instructor_id,day,metric,source,count) values
    (${q(target)},${day}-30,'view','social',70),
    (${q(target)},${day}-29,'view','search_engine',8),
    (${q(target)},${day}-7,'view','social',4),
    (${q(target)},${day}-6,'view','directory',2),
    (${q(target)},${day}-6,'view','school_page',3),
    (${q(target)},${day}+1,'view','social',90),
    (${q(target)},${day}-3,'appearance','na',40),
    (${q(target)},${day}-1,'book_click','na',50),
    (${q(elsewhere)},${day}-6,'view','directory',80);
    insert into public.instructor_saves(instructor_id,user_id) values
    (${q(target)},${q(requester.id)}),(${q(elsewhere)},${q(requester.id)});`);
  const viewSince=start(29), appearance=measured(0,start(2));
  const short={...ownerUntracked,view:measured(5,viewSince),appearance};
  const long={...short,view:measured(17,viewSince)};
  const expected=pair(short,long);
  assert.deepEqual(await owner(),expected,'only armed, in-window UTC buckets; no sources or inquiry details');
  assert.deepEqual(await owner(empty),pair({...ownerUntracked,view:measured(0,viewSince),appearance}));
  assert.deepEqual(await rpc('instructor_owner_stats',users.unrelated,{p_instructor_id:elsewhere}),
    pair({...short,view:measured(80,viewSince)}),'a controller only reads their own listing');
  assert.deepEqual(await rpc('admin_instructor_stats',users.admin,{}),pair(outcomes),'no per-listing data, segments or unsupported totals');

  const readInZone=(zone,user,select)=>JSON.parse(sql(`set role authenticated;
    set request.jwt.claims=${q(JSON.stringify({role:'authenticated',sub:user.id,app_metadata:{role:user.platform}}))};
    set timezone=${q(zone)}; select ${select};`));
  for(const zone of ['Pacific/Kiritimati','Pacific/Pago_Pago']){
   assert.deepEqual(readInZone(zone,users.owner,`public.instructor_owner_stats(${q(target)})`),expected,zone);
   assert.deepEqual(readInZone(zone,users.admin,'public.admin_instructor_stats()'),pair(outcomes),zone);
  }

  sql(`insert into public.instructor_metric_armed(metric,armed_at) values ('book_click',${day});`);
  assert.deepEqual(await owner(),pair({...short,book_click:measured(0,today)},{...long,book_click:measured(0,today)}));
  await rpc('instructor_track',null,{p_slug:'k133-instructor',p_metric:'book_click',p_source:'na',p_client_id:randomUUID()});
  assert.deepEqual(await owner(),pair({...short,book_click:measured(1,today)},{...long,book_click:measured(1,today)}));
  sql(`update public.entity_members set status='removed' where entity_kind='instructor'
    and entity_id=${q(target)} and user_id=${q(users.owner.id)};`);
  assert.equal((await denied('instructor_owner_stats',users.owner,args)).code,'P0002','revoked controller');
 },
 async K134(){
  // Session 345: directions_click counts only for approved events with a
  // mappable location; unknown kinds refuse; no identity is stored.
  const k134venue=sql("insert into public.venues(name,slug,status,city,timezone) values('K134 Venue','k134-venue','active','boston','America/New_York') returning id");
  const withPlace=sql(`insert into public.events(title,slug,event_type,event_types,event_date,status,venue_id,location,address,created_at)
    values('K134 Directions','k134-directions','social',array['social'],now()+interval '1 day','approved',${q(k134venue)},'K134 Hall','1 Test Way',now()) returning id`);
  const noPlace=sql(`insert into public.events(title,slug,event_type,event_types,event_date,status,venue_id,created_at)
    values('K134 NoPlace','k134-no-place','social',array['social'],now()+interval '1 day','approved',${q(k134venue)},now()) returning id`);
  const count=(id)=>sql(`select count(*) from public.event_touches where event_id=${q(id)} and kind='directions_click'`);
  await rpc('record_event_touch',null,{p_event_id:withPlace,p_kind:'directions_click'});
  assert.equal(count(withPlace),'1','directions touch recorded for a located approved event');
  await rpc('record_event_touch',null,{p_event_id:withPlace,p_kind:'directions_click'});
  assert.equal(count(withPlace),'2','each activation counts, like share');
  await rpc('record_event_touch',null,{p_event_id:noPlace,p_kind:'directions_click'});
  assert.equal(count(noPlace),'0','no directions touch without a location');
  await denied('record_event_touch',null,{p_event_id:withPlace,p_kind:'bogus'});
  assert.equal(count(withPlace),'2','unknown kinds refused');
 },
 async K135(){
  // Session 360: an old deep link may state a verified cancellation, but the
  // status read never discloses drafts, pending or rejected records.
  const orgEvent=(status)=>sql(`insert into public.events(title,slug,event_type,event_types,event_date,status,organizer_id,created_at)
    values(${q(`K135 ${status}`)},${q(`k135-${status}`)},'social',array['social'],now()+interval '2 days',${q(status)},${q(organizer)},now()) returning id`);
  const cancelled=orgEvent('cancelled'), pending=orgEvent('pending'), rejected=orgEvent('rejected'), approved=orgEvent('approved');
  const gone=(ref)=>sql(`set role anon; select coalesce(public.public_event_gone_status(${q(ref)}),'none');`);
  assert.equal(gone(cancelled),'cancelled','a cancelled event answers with its verified status by id');
  assert.equal(gone('k135-cancelled'),'cancelled','the same answer by slug');
  for(const [id,label] of [[pending,'pending'],[rejected,'rejected'],[approved,'approved'],[randomUUID(),'unknown']]){
   assert.equal(gone(id),'none',`${label} discloses no gone status`);
  }
  assert.equal(sql("select has_table_privilege('anon','public.events','select')::text"),'false','anon still holds no raw events read');
 },
};
async function browserStack(){
 const paid=await create();for(let i=0;i<28;i++)await submit(paid,`browser-${i}@fixture.example`);
 const free=await create({title:'Free rhythm workshop',price_type:'free',rsvp_link:null});
 const closed=await create({title:'Closed workshop'});await rpc('artist_event_update',users.owner,{p_event_id:closed,p_payload:{rsvp_closed:true}});
 const waiting=await create({title:'Waiting room workshop',rsvp_limit:1});await submit(waiting,'main@fixture.example');await submit(waiting,'waiting@fixture.example');await update((await roster(waiting)).rows.find(r=>r.placement==='main_list'),{confirmed:true});
 sql(`update public.artist_rsvp_notifications set status='failed',failure='ambiguous' where event_id=${q(waiting)} and kind='acceptance';`);
 const orgDraft=await rpc('organizer_create_event',users.organizer,{p_organizer_id:organizer,p_payload:{title:'Organizer draft for checklist',event_type:'social',city:'boston',event_date:base.event_date},p_publish:false});
 // A night published by an ordinary member (session 50), editable only by them.
 sql(`update auth.users set email_confirmed_at=now() where id=${q(users.unrelated.id)};`);
 const memberNight=await rpc('member_publish_event',users.unrelated,{p_request_id:randomUUID(),p_payload:{title:'Member salsa night',event_type:'social',city:'boston',event_date:base.event_date,publication_ack:ack}});
 // Session 84: a published weekend itinerary for the current dance week, so the homepage strip has a live case.
 const weekendWeek=sql("select to_char(date_trunc('week', now() at time zone 'America/New_York')::date,'YYYY-MM-DD')");
 const weekendEvent=sql(`insert into public.events(title,slug,event_type,city,event_date,status) values('Weekend picks fixture','weekend-picks-fixture','social','new-york-city',(date_trunc('week', now() at time zone 'America/New_York') + interval '5 days 23 hours') at time zone 'America/New_York','approved') returning id;`);
 const weekendItinerary=sql(`insert into public.itineraries(city,week_start,time_zone,title,description,status,published_at) values('new-york-city',${q(weekendWeek)},'America/New_York','Weekend picks fixture','Five nights to dance','published',now()) returning id;`);
 sql(`insert into public.itinerary_items(itinerary_id,event_id,role,position) values(${q(weekendItinerary)},${q(weekendEvent)},'featured',1);`);
 // Session 52: the fixture "editor" member can be granted edit access by username.
 sql(`update auth.users set email_confirmed_at=now() where id=${q(users.editor.id)}; update public.profiles set username='fixture_editor' where id=${q(users.editor.id)};`);
 // A DJ listing that member manages (session 51 workspace entry point).
 const dj=sql("insert into public.djs(name,slug,status) values('DJ Fixture','dj-fixture','active') returning id;");
 sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('dj',${q(dj)},${q(users.unrelated.id)},'owner','active');`);
 // Session 55: a second DJ, managed by the editor member, joins an existing night.
 const secondDj=sql("insert into public.djs(name,slug,status) values('DJ Second','dj-second','active') returning id;");
 sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('dj',${q(secondDj)},${q(users.editor.id)},'owner','active');`);
 // Instructor discovery (session 103): Ari teaches private advanced + group beginner; Bea private beginner in Boston; Nia the same in New York.
 const salsaTerm=sql("select id from public.taxonomy_terms where category='dance_style' and slug='salsa'");
 for(const [id,name,city,offers] of [[artist,null,null,[['private','advanced'],['group','beginner']]],[null,'Bea Beginner','boston',[['private','beginner']]],[null,'Nia Nueva','new-york-city',[['private','beginner']]]]){
  const teacherId=id??sql(`insert into public.instructors(name,slug,status,city) values(${q(name)},${q(name.toLowerCase().replace(' ','-'))},'active',${q(city)}) returning id;`);
  sql(`insert into public.instructor_teaching(instructor_id,time_zone) values(${q(teacherId)},'America/New_York') on conflict do nothing; insert into public.instructor_hours(instructor_id,weekday,starts_at,ends_at) values(${q(teacherId)},2,'18:00','20:00');`);
  for(const [audience,level] of offers){const offerId=sql(`insert into public.instructor_offers(instructor_id,service,audience,delivery,levels,metro_slug) values(${q(teacherId)},${q(audience==='group'?'group_class':'private_lesson')},${q(audience)},'in_person',${q(`{${level}}`)},null) returning id;`);sql(`insert into public.instructor_offer_styles(offer_id,term_id) values(${q(offerId)},${q(salsaTerm)});`);}
 }
 // Session 106: the exchange fixture. Clearly not the pilot: invented names, a Boston beginner private salsa offer, usual hours, intake open.
 const inquiryInstructor=sql(`insert into public.instructors(name,slug,status,city,controller_user_id) values('Inquiry Fixture','inquiry-fixture','active','boston',${q(users.owner.id)}) returning id;`);
 sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(inquiryInstructor)},${q(users.owner.id)},'owner','active'),('instructor',${q(inquiryInstructor)},${q(users.manager.id)},'manager','active'); insert into public.instructor_teaching(instructor_id,intake,time_zone) values(${q(inquiryInstructor)},'open','America/New_York'); insert into public.instructor_hours(instructor_id,weekday,starts_at,ends_at) values(${q(inquiryInstructor)},4,'18:00','21:00');`);
 const inquiryOffer=sql(`insert into public.instructor_offers(instructor_id,service,audience,delivery,levels,metro_slug) values(${q(inquiryInstructor)},'private_lesson','private','in_person','{beginner}',null) returning id;`);sql(`insert into public.instructor_offer_styles(offer_id,term_id) values(${q(inquiryOffer)},${q(salsaTerm)});`);
 for(const key of ['requester','secondOwner','schoolManager']){users[key]={id:randomUUID(),email:`${key.toLowerCase()}@fixture.example`,platform:'user'};sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(${q(users[key].id)},${q(users[key].email)},now(),'{"role":"user"}','{"display_name":"Fixture User"}'); update public.profiles set onboarding_completed_at=now() where id=${q(users[key].id)};`);}
 const secondInstructor=sql(`insert into public.instructors(name,slug,status,city,controller_user_id) values('Second Inquiry Fixture','second-inquiry-fixture','active','boston',${q(users.secondOwner.id)}) returning id;`);
 sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(secondInstructor)},${q(users.secondOwner.id)},'owner','active'); insert into public.instructor_teaching(instructor_id,intake,time_zone) values(${q(secondInstructor)},'open','America/New_York');`);
 const school=sql("insert into public.schools(name,slug,status,city) values('Fixture School','fixture-school','active','boston') returning id;");
sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('school',${q(school)},${q(users.schoolManager.id)},'manager','active');`);
 const venue=sql("insert into public.venues(name,slug,status,city,address_line1) values('Fixture Venue','fixture-venue','active','boston','5 Main St') returning id;");
 sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role) values('venue',${q(venue)},${q(users.manager.id)},'manager');`);
 // Session 107: two delegate members and four requester inquiries on the exchange fixture (one already cancelled).
 for(const [key,username] of [['delegateOne','fixture_d1'],['delegateTwo','fixture_d2']]){users[key]={id:randomUUID(),email:`${key.toLowerCase()}@fixture.example`,platform:'user'};sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(${q(users[key].id)},${q(users[key].email)},now(),'{"role":"user"}','{"display_name":"Fixture Delegate"}'); update public.profiles set onboarding_completed_at=now(),username=${q(username)} where id=${q(users[key].id)};`);}
 sql(`update public.profiles set username='fixture_owner' where id=${q(users.owner.id)} and username is null;`);
 const delegation=Object.fromEntries([['q1','Ana Learner','new'],['q2','Ben Learner','new'],['q3','Cy Learner','new'],['q4','Dee Learner','cancelled']].map(([k,name,status])=>[k,sql(`insert into public.instructor_inquiries(instructor_id,requester_user_id,email_key,requester_name,service,participants,format,status,created_at) values(${q(inquiryInstructor)},${q(users.requester.id)},${q(hash(users.requester.email))},${q(name)},'private_lesson',1,'virtual',${q(status)},now()-interval '1 hour') returning id;`)]));
 const session=u=>({access_token:jwt(u),refresh_token:`local-fixture-${u.id}`,expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,token_type:'bearer',user:{id:u.id,email:u.email,aud:'authenticated',role:'authenticated',app_metadata:{role:u.platform,provider:'email',providers:['email']},user_metadata:{display_name:'Fixture User'},created_at:'2026-11-15T00:00:00Z',email_confirmed_at:'2026-11-15T00:00:00Z'}});
 const sessions=Object.fromEntries(Object.entries(users).map(([key,u])=>[key,session(u)]));
 const fixture={artist,organizer,dj,secondDj,inquiryInstructor,secondInstructor,school,venue,delegation,events:{paid,free,closed,waiting,orgDraft,memberNight},sessions};
 const guestPort=await port(),inquiryPort=await port();
 gateway=createHttpServer(async(request,response)=>{
  const origin=request.headers.origin;
  if(origin&&['http://localhost:5199','http://127.0.0.1:5199'].includes(origin))response.setHeader('Access-Control-Allow-Origin',origin);
  response.setHeader('Access-Control-Allow-Headers','authorization,apikey,content-type,x-client-info,x-supabase-api-version,prefer,range,accept-profile,content-profile,x-inquiry-session');
  response.setHeader('Access-Control-Allow-Methods','GET,POST,PATCH,DELETE,OPTIONS');
  response.setHeader('Access-Control-Expose-Headers','Content-Range,Retry-After');
  const json=(status,value)=>{response.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});response.end(JSON.stringify(value));};
  if(request.method==='OPTIONS'){response.writeHead(204);response.end();return;}
  const url=new URL(request.url,'http://localhost:54321');
  if(url.pathname==='/__fixtures'){json(200,fixture);return;}
  if(url.pathname==='/auth/v1/user'){
   const token=request.headers.authorization?.replace(/^Bearer /i,'');const current=Object.values(sessions).find(s=>s.access_token===token);
   json(current?200:401,current?current.user:{error:'Local fixture session required'});return;
  }
  if(url.pathname==='/auth/v1/logout'){json(200,{});return;}
  if(url.pathname.startsWith('/auth/v1/')){json(400,{error:'Use the owned local fixture session; this gateway does not implement GoTrue.'});return;}
  if(['/batch/','/batch','/flags/','/flags','/decide/'].includes(url.pathname)){json(200,{featureFlags:{},errorsWhileComputingFlags:false});return;}
  let target;
  if(url.pathname.startsWith('/rest/v1/'))target=`http://127.0.0.1:${apiPort}/${url.pathname.slice(9)}${url.search}`;
  else if(url.pathname==='/functions/v1/artist-rsvp-submit')target=`http://127.0.0.1:${guestPort}/`;
  else if(url.pathname==='/functions/v1/instructor-inquiry')target=`http://127.0.0.1:${inquiryPort}/intake`;
  else if(url.pathname==='/functions/v1/instructor-inquiry-guest')target=`http://127.0.0.1:${inquiryPort}/guest`;
  // Harness only: ?dispatch=1 runs the notification worker (no scheduler here); ?fail=1|0 makes the stub sender fail or recover.
  else if(url.pathname==='/__inquiry-mail')target=`http://127.0.0.1:${inquiryPort}/mail${url.search}`;
  else {json(404,{error:'Not supported by isolated local harness'});return;}
  try{
   const headers=new Headers(Object.entries(request.headers).flatMap(([key,value])=>value===undefined?[]:[[key,Array.isArray(value)?value.join(','):value]]));headers.delete('host');headers.delete('connection');
   if(headers.get('authorization')==='Bearer local-anon-key')headers.set('authorization',`Bearer ${jwt(null,'anon')}`);
   if(target.includes(`:${guestPort}/`)||target.includes(`:${inquiryPort}/`))headers.set('x-forwarded-for',request.socket.remoteAddress??'unknown');
   const remote=await fetch(target,{method:request.method,headers,...(!['GET','HEAD'].includes(request.method)?{body:request,duplex:'half'}:{})});
   response.statusCode=remote.status;for(const [key,value] of remote.headers)if(!['transfer-encoding','connection','content-encoding','content-length'].includes(key))response.setHeader(key,value);
   response.end(Buffer.from(await remote.arrayBuffer()));
  }catch{json(503,{error:'Isolated local service unavailable'});}
 });
 const listening=Promise.withResolvers();gateway.once('error',listening.reject);gateway.listen(54321,'127.0.0.1',listening.resolve);await listening.promise;
 const adapter=join(temp,'guest.ts');
 await writeFile(adapter,`import { runtimeDependencies } from ${JSON.stringify(pathToFileURL(join(root,'supabase/functions/artist-rsvp-submit/index.ts')).href)};\nimport { createArtistRsvpSubmit } from ${JSON.stringify(pathToFileURL(join(root,'supabase/functions/_shared/artistRsvpSubmit.ts')).href)};\nconst handler=createArtistRsvpSubmit(runtimeDependencies());Deno.serve({hostname:"127.0.0.1",port:${guestPort}},handler);\n`);
 const guest=spawn('deno',['run',`--allow-net=127.0.0.1:${guestPort},127.0.0.1:54321`,`--allow-env=SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY,RSVP_RATE_LIMIT_SECRET,RSVP_ALLOWED_ORIGINS`,adapter],{env:{...process.env,SUPABASE_URL:'http://127.0.0.1:54321',SUPABASE_SERVICE_ROLE_KEY:service,RSVP_RATE_LIMIT_SECRET:randomUUID()+randomUUID(),RSVP_ALLOWED_ORIGINS:'http://localhost:5199,http://127.0.0.1:5199'},stdio:['ignore','ignore','pipe']});children.push(guest);
 const inquiryAdapter=join(temp,'inquiry.ts');
 await writeFile(inquiryAdapter,`import {runtimeDependencies as intakeDeps} from ${JSON.stringify(pathToFileURL(join(root,'supabase/functions/instructor-inquiry/index.ts')).href)};\nimport {runtimeDependencies as guestDeps} from ${JSON.stringify(pathToFileURL(join(root,'supabase/functions/instructor-inquiry-guest/index.ts')).href)};\nimport {runtimeDependencies as workerDeps} from ${JSON.stringify(pathToFileURL(join(root,'supabase/functions/instructor-inquiry-notifications/index.ts')).href)};\nimport {createInstructorInquiry} from ${JSON.stringify(pathToFileURL(join(root,'supabase/functions/_shared/instructorInquiry.ts')).href)};\nimport {createInstructorInquiryGuest} from ${JSON.stringify(pathToFileURL(join(root,'supabase/functions/_shared/instructorInquiryGuest.ts')).href)};\nimport {createInstructorInquiryWorker} from ${JSON.stringify(pathToFileURL(join(root,'supabase/functions/_shared/instructorInquiryWorker.ts')).href)};\nconst mails=[];let fail=false;const worker=workerDeps();worker.send=async(mail,key)=>{if(fail)return {data:null,error:{message:"stub sender failure"}};mails.push({mail,key});return {data:{id:"stub"},error:null}};const run=()=>createInstructorInquiryWorker(worker)(new Request("http://local",{method:"POST",headers:{"x-instructor-inquiry-scheduler-secret":worker.secret}}));const deps=intakeDeps();deps.dispatch=async()=>{await run()};const intake=createInstructorInquiry(deps),guest=createInstructorInquiryGuest(guestDeps());Deno.serve({hostname:"127.0.0.1",port:${inquiryPort}},async r=>{const u=new URL(r.url);if(u.pathname==="/mail"){if(u.searchParams.has("fail"))fail=u.searchParams.get("fail")==="1";if(u.searchParams.get("dispatch")==="1")await (await run()).text();return Response.json(mails)}return u.pathname==="/intake"?intake(r):guest(r)});\n`);
 const inquiry=spawn('deno',['run',`--allow-net=127.0.0.1:${inquiryPort},127.0.0.1:54321`,`--allow-env=SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY,INSTRUCTOR_INQUIRY_ALLOWED_ORIGINS,INSTRUCTOR_INQUIRY_RATE_LIMIT_SECRET,INSTRUCTOR_INQUIRY_LINK_SECRET,INSTRUCTOR_INQUIRY_SCHEDULER_SECRET,RESEND_API_KEY,AUTH_EXTERNAL_URL,AUTH_EMAIL_FROM`,inquiryAdapter],{env:{...process.env,SUPABASE_URL:'http://127.0.0.1:54321',SUPABASE_SERVICE_ROLE_KEY:service,INSTRUCTOR_INQUIRY_ALLOWED_ORIGINS:'http://localhost:5199,http://127.0.0.1:5199',INSTRUCTOR_INQUIRY_RATE_LIMIT_SECRET:'r'.repeat(32),INSTRUCTOR_INQUIRY_LINK_SECRET:'l'.repeat(32),INSTRUCTOR_INQUIRY_SCHEDULER_SECRET:'s'.repeat(32),RESEND_API_KEY:'local-stub',AUTH_EXTERNAL_URL:'http://localhost:5199',AUTH_EMAIL_FROM:'Salsa <local@fixture.example>'},stdio:['ignore','ignore','pipe']});children.push(inquiry);
 let guestLog='';guest.stderr.on('data',chunk=>guestLog+=chunk);let ready=false;
 for(let i=0;i<100;i++){try{if((await fetch(`http://127.0.0.1:${guestPort}/`,{method:'OPTIONS'})).status===204){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,50));}assert.ok(ready,guestLog);
 let inquiryLog='';inquiry.stderr.on('data',chunk=>inquiryLog+=chunk);let inquiryReady=false;
 for(let i=0;i<100;i++){try{if((await fetch(`http://127.0.0.1:${inquiryPort}/guest`,{method:'OPTIONS'})).status===204){inquiryReady=true;break;}}catch{}await new Promise(r=>setTimeout(r,50));}assert.ok(inquiryReady,inquiryLog);
 console.log('LOCAL_RSVP_READY '+JSON.stringify({gateway:'http://localhost:54321',fixtures:'http://localhost:54321/__fixtures',artist,events:fixture.events}));
 console.log('VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY=local-anon-key VITE_POSTHOG_KEY=phc_local VITE_POSTHOG_HOST=http://localhost:54321 VITE_GOOGLE_CLIENT_ID= npx vite --port 5199 --strictPort');
 await Promise.withResolvers().promise;
}
async function cleanup(){
 if(gateway){gateway.closeAllConnections();const closed=Promise.withResolvers();gateway.close(closed.resolve);await closed.promise;gateway=null;}
 for(const child of children)if(child.exitCode===null){const exited=Promise.withResolvers();child.once('exit',exited.resolve);child.kill('SIGTERM');await exited.promise;}
 if(started){run('pg_ctl',['-D',join(temp,'data'),'-m','immediate','-w','stop'],{stdio:'ignore'});started=false;}await rm(temp,{recursive:true,force:true});
}
let cleaning=false;for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{if(cleaning)return;cleaning=true;cleanup().then(()=>process.exit(0));});
try{
 run('initdb',['-D',join(temp,'data'),'-U','postgres','-A','trust','--no-locale'],{stdio:'ignore'});
 const listen=integrityObservations ? '-h ""' : '-h 127.0.0.1';
 run('pg_ctl',['-D',join(temp,'data'),'-l',join(temp,'postgres.log'),'-o',`-p ${pgPort} ${listen} -k ${temp}`,'-w','start'],{stdio:'ignore'});started=true;
 sql(bootstrap);
 for(const name of (await readdir(join(root,'supabase/migrations'))).filter(x=>x.endsWith('.sql')).sort()){
  if(!integrityObservations && ['all','DB01'].includes(caseId) && name === '20261214000000_member_username_management.sql') seedLegacyUsername(sql);
  try{sql(await readFile(join(root,'supabase/migrations',name),'utf8'));}catch(e){throw Error(`Migration failed: ${name}`,{cause:e});}
 }
 if(integrityObservations){
  console.log(sql(await readFile(join(root,'scripts/integrity/database-observations.sql'),'utf8')));
 } else {
  sql(await readFile(join(root,'scripts/artist-rsvp-acceptance/verify.sql'),'utf8'));
  const config=join(temp,'postgrest.conf');await writeFile(config,`db-uri = "postgresql://authenticator@127.0.0.1:${pgPort}/postgres"\ndb-schemas = "public"\ndb-anon-role = "anon"\ndb-extra-search-path = "public,extensions"\njwt-secret = "${secret}"\nserver-host = "127.0.0.1"\nserver-port = ${apiPort}\n`);
  const api=spawn('postgrest',[config],{stdio:['ignore','ignore','pipe']});children.push(api);let apiLog='';api.stderr.on('data',x=>apiLog+=x);let ready=false;for(let i=0;i<100;i++){try{const r=await fetch(`http://127.0.0.1:${apiPort}/`);if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,50));}assert.ok(ready,apiLog);
  await fixtures();
  Object.assign(checks, createAdvancedChecks({
    sql, q, hash, rpc, http, service, base, create, submit, roster, update, remove,
    denied, users, artist, otherArtist, organizer, ack, jwt, bin, pgEnv,
  }));
  checks.DB01 = async () => {
    await verifyUsername({ sql, q, http, jwt, service });
    if (process.env.DB01_ADVISORS === '1') {
      execFileSync('supabase', ['db', 'advisors', '--db-url',
        `postgresql://postgres@127.0.0.1:${pgPort}/postgres?sslmode=disable`, '--type', 'security', '--level', 'info',
      ], { stdio: 'inherit' });
    }
  };
  if(serve)await browserStack();
  for(const id of caseId==='all'?cases:[caseId]){await checks[id]();console.log(`${id} PASS`);}
 }
}catch(error){console.error(error);process.exitCode=1;}finally{await cleanup();}
