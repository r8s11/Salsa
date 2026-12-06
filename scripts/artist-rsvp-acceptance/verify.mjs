import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:net';
import { createHmac, randomUUID, createHash } from 'node:crypto';
import { createServer as createHttpServer } from 'node:http';
import { pathToFileURL } from 'node:url';
let gateway;

const root=resolve(import.meta.dirname,'../..');
const integrityObservations=process.argv.includes('--integrity-observations');
const caseIndex=process.argv.indexOf('--case');
const caseId=caseIndex===-1?'all':process.argv[caseIndex+1];
const serve=process.argv.includes('--serve');
const cases=['U1','U5','U8','U9','U10','U12','F1','F2','F4','F6','F7','F8','F10','R6','K50','K52','K53','K54','K86','K102','K103','K104','K105','K106','K107','K107D','K108','K108P','K119','K109','K110','K112','K155','K163'];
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
 },
 async K104(){
  const member=k=>({id:randomUUID(),email:`${k}@fixture.example`,platform:'user'});
  const [A,B,M,S,C,R,A2]=['a','b','m','s','c','r','a2'].map(k=>member(`k104-${k}`));
  for(const u of [A,B,M,S,C,R,A2])sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(${q(u.id)},${q(u.email)},now(),'{"role":"user"}','{"display_name":"K104"}'); update public.profiles set onboarding_completed_at=now() where id=${q(u.id)};`);
  const listing=(slug,owners,controller,intake='open',status='active')=>{
   const id=sql(`insert into public.instructors(name,slug,status,city,controller_user_id) values(${q(`Teacher ${slug}`)},${q(slug)},${q(status)},'boston',${controller?q(controller.id):'null'}) returning id;`);
   for(const [u,role] of owners)sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(id)},${q(u.id)},${q(role)},'active');`);
   sql(`insert into public.instructor_teaching(instructor_id,intake,time_zone) values(${q(id)},${q(intake)},'America/New_York');`);return id;};
  const X=listing('k104-x',[[A,'owner'],[M,'manager']],A),Y=listing('k104-y',[[B,'owner']],B);
  listing('k104-paused',[[A,'owner']],A,'paused');listing('k104-unclaimed',[[A,'owner']],null);listing('k104-archived',[[A,'owner']],A,'open','archived');listing('k104-two',[[A,'owner'],[A2,'owner']],A);
  const school=sql("insert into public.schools(name,slug,status,city) values('K104 School','k104-school','active','boston') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('school',${q(school)},${q(S.id)},'manager','active');`);
  const outputs=[];const call=async(name,user,args,fail=false)=>{const r=await http(`rpc/${name}`,typeof user==='string'?user:user?jwt(user):null,args);if(!fail)assert.ok(r.ok,`${name}: ${JSON.stringify(r.data)}`);outputs.push(JSON.stringify(r.data));return r;};
  const ok=async(name,user,args)=>(await call(name,user,args)).data;
  const code=async(name,user,args)=>(await call(name,user,args,true)).data?.code;
  const form={p_slug:'k104-x',p_name:'Guest Dancer',p_email:null,p_service:'private_lesson',p_style_id:null,p_level:'beginner',p_participants:1,p_preferred_date:null,p_preferred_time:null,p_time_zone:null,p_format:'virtual',p_location:null,p_budget_note:null,p_details:null,p_offer_id:null,p_user_id:null};
  const reset=()=>sql('delete from public.instructor_inquiry_abuse_counters;');
  let n=0;const submit=(extra={})=>{n++;const email=extra.p_email??`guest-${n}@fixture.example`;return ok('instructor_inquiry_submit',service,{...form,p_email:email,p_ip_key:hash(`ip-${n}`),p_email_key:hash(String(email).toLowerCase()),...extra});};
  const fresh=async(extra={})=>{reset();const r=await submit(extra);assert.equal(r.status,'received');return r.inquiry_id;};
  const count=(t,w='true')=>sql(`select count(*) from public.${t} where ${w}`);
  // 1. No table access; grants.
  for(const t of ['instructor_inquiries','instructor_inquiry_messages','instructor_inquiry_events','instructor_inquiry_abuse_counters'])for(const tok of [jwt(C),null])assert.equal((await http(t,tok)).ok,false,t);
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and grantee in ('PUBLIC','anon') and (routine_name like 'instructor_inquir%' or routine_name like 'my_instructor_inquir%')"),'0');
  assert.equal(sql("select string_agg(grantee::text,',' order by grantee) from information_schema.routine_privileges where routine_schema='public' and routine_name='instructor_inquiry_submit' and grantee<>'postgres'"),'service_role');
  assert.notEqual((await http('rpc/instructor_inquiry_submit',jwt(C),{...form,p_email:'x@fixture.example',p_ip_key:hash('x'),p_email_key:hash('x')})).ok,true);
  // 2. Guest submit, details message, 24-hour duplicate.
  reset();const g=await submit({p_email:'Guest-Repeat@Fixture.example',p_details:'Hello, I would like a lesson.'});
  assert.equal(g.status,'received');assert.equal(g.instructor_slug,'k104-x');
  assert.equal(sql(`select status||'|'||guest_email||'|'||coalesce(requester_user_id::text,'-') from public.instructor_inquiries where id=${q(g.inquiry_id)}`),'new|guest-repeat@fixture.example|-');
  assert.equal(sql(`select string_agg(coalesce(from_status,'null')||'>'||to_status,',') from public.instructor_inquiry_events where inquiry_id=${q(g.inquiry_id)}`),'null>new');
  assert.equal(count('instructor_inquiry_messages',`inquiry_id=${q(g.inquiry_id)}`),'1');
  const again=await submit({p_email:'guest-repeat@fixture.example'});assert.equal(again.status,'received');assert.equal(again.deliver,false);
  assert.equal(count('instructor_inquiries',`instructor_id=${q(X)} and email_key=${q(hash('guest-repeat@fixture.example'))}`),'1');
  // 3. Member submit.
  reset();const mine=await submit({p_user_id:R.id,p_email:null,p_email_key:hash(R.email),p_name:'Rita Requester'});
  assert.equal(sql(`select requester_user_id||'|'||coalesce(guest_email,'-') from public.instructor_inquiries where id=${q(mine.inquiry_id)}`),`${R.id}|-`);
  assert.deepEqual((await ok('my_instructor_inquiries',R,{})).map(x=>x.id),[mine.inquiry_id]);
  assert.deepEqual(await ok('my_instructor_inquiries',C,{}),[]);
  // 4. Rate limit by ip_key; counters hold hashes only.
  reset();let last;for(let i=0;i<6;i++){const e=`burst-${i}@fixture.example`;last=await ok('instructor_inquiry_submit',service,{...form,p_slug:'k104-y',p_email:e,p_ip_key:hash('one-ip'),p_email_key:hash(e)});}
  assert.equal(last.status,'rate_limited');assert.ok(last.retry_after>0);
  assert.equal(count('instructor_inquiry_abuse_counters',"key<>'site' and key !~ '^[0-9a-f]{64}$'"),'0');
  // 5. Unavailable listings store nothing.
  for(const slug of ['k104-paused','k104-unclaimed','k104-archived','k104-two','k104-missing']){reset();const before=count('instructor_inquiries');assert.equal((await submit({p_slug:slug})).status,'unavailable',slug);assert.equal(count('instructor_inquiries'),before);}
  // 6. Invalid input.
  reset();for(const bad of [{p_email:'not-an-email'},{p_name:'x'.repeat(121)},{p_participants:0},{p_preferred_date:'2027-01-01',p_preferred_time:'18:00'},{p_preferred_time:'18:00',p_time_zone:'Mars/Base'},{p_format:'in_person',p_location:null},{p_details:'x'.repeat(2001)},{p_details:'see https://a.example https://b.example www.c.example'},{p_email:null}])
   assert.equal(await code('instructor_inquiry_submit',service,{...form,p_email:'v@fixture.example',p_ip_key:hash('v'),p_email_key:hash('v'),...bad}),'22023',JSON.stringify(bad));
  // 7. Only A reaches X's inquiries; everyone else sees the same not-found.
  const target=await fresh({p_details:'First message'});
  assert.ok((await ok('instructor_inquiry_inbox',A,{p_instructor_id:X})).some(x=>x.id===target));
  const missing=randomUUID();const notFound=async(name,user,args)=>{const r=await call(name,user,args,true);assert.equal(r.data?.code,'P0002',name);assert.equal(r.data?.message,'Inquiry not found.');};
  for(const u of [B,M,S,C,users.admin]){
   for(const id of [target,missing]){await notFound('instructor_inquiry_read',u,{p_inquiry_id:id});await notFound('instructor_inquiry_reply',u,{p_inquiry_id:id,p_body:'Hi'});await notFound('instructor_inquiry_set_status',u,{p_inquiry_id:id,p_status:'declined'});await notFound('my_instructor_inquiry',u,{p_inquiry_id:id});}
   await notFound('instructor_inquiry_inbox',u,{p_instructor_id:X});}
  assert.equal(sql(`select status from public.instructor_inquiries where id=${q(target)}`),'new');
  // 8. First provider read marks viewed once; requester reads change nothing.
  await ok('my_instructor_inquiry',R,{p_inquiry_id:mine.inquiry_id});assert.equal(sql(`select status from public.instructor_inquiries where id=${q(mine.inquiry_id)}`),'new');
  assert.equal((await ok('instructor_inquiry_read',A,{p_inquiry_id:target})).status,'viewed');
  const viewedAt=sql(`select viewed_at from public.instructor_inquiries where id=${q(target)}`);
  await ok('instructor_inquiry_read',A,{p_inquiry_id:target});assert.equal(sql(`select viewed_at from public.instructor_inquiries where id=${q(target)}`),viewedAt);
  // 9. First reply responds; later replies never regress.
  let t=await ok('instructor_inquiry_reply',A,{p_inquiry_id:target,p_body:'Happy to help.'});assert.equal(t.status,'responded');assert.ok(t.first_response_at);
  assert.equal(t.messages[0].author,'Guest Dancer');assert.equal(t.messages.at(-1).author,'Teacher k104-x');assert.equal(t.messages.at(-1).mine,true);
  const firstResponse=t.first_response_at;await ok('instructor_inquiry_reply',A,{p_inquiry_id:target,p_body:'One more thing.'});
  assert.equal(sql(`select status from public.instructor_inquiries where id=${q(target)}`),'responded');
  const mt=await ok('instructor_inquiry_reply',A,{p_inquiry_id:mine.inquiry_id,p_body:'Hi Rita'});assert.equal(mt.status,'responded');
  const rv=await ok('my_instructor_inquiry_reply',R,{p_inquiry_id:mine.inquiry_id,p_body:'Thanks!'});assert.equal(rv.status,'responded');assert.equal(rv.messages[0].author,'Teacher k104-x');assert.equal(rv.messages[0].mine,false);
  // 10. Matrix.
  const fromNew=await fresh();assert.equal(await code('instructor_inquiry_set_status',A,{p_inquiry_id:fromNew,p_status:'accepted'}),'55000');
  assert.equal(await code('instructor_inquiry_set_status',A,{p_inquiry_id:target,p_status:'completed'}),'55000');
  assert.equal((await ok('instructor_inquiry_set_status',A,{p_inquiry_id:target,p_status:'accepted'})).status,'accepted');
  await ok('instructor_inquiry_reply',A,{p_inquiry_id:target,p_body:'See you then.'});assert.equal(sql(`select first_response_at = ${q(firstResponse)}::timestamptz and status='accepted' from public.instructor_inquiries where id=${q(target)}`),'t');
  assert.equal((await ok('instructor_inquiry_set_status',A,{p_inquiry_id:target,p_status:'completed'})).status,'completed');
  assert.equal(await code('instructor_inquiry_reply',A,{p_inquiry_id:target,p_body:'Late'}),'55000');
  // Requester cancels from new, viewed, responded and accepted (member-owned inquiries on separate listings per day).
  const memberInquiry=async(prep)=>{sql(`update public.instructor_inquiries set created_at=now()-interval '2 days' where requester_user_id=${q(R.id)}`);reset();const id=(await submit({p_user_id:R.id,p_email:null,p_email_key:hash(R.email),p_name:'Rita Requester'})).inquiry_id;for(const step of prep)await step(id);return id;};
  const view=id=>ok('instructor_inquiry_read',A,{p_inquiry_id:id}),reply=id=>ok('instructor_inquiry_reply',A,{p_inquiry_id:id,p_body:'Reply'}),accept=id=>ok('instructor_inquiry_set_status',A,{p_inquiry_id:id,p_status:'accepted'});
  let completedByR;
  for(const prep of [[],[view],[reply],[reply,accept]]){const id=await memberInquiry(prep);assert.equal((await ok('my_instructor_inquiry_cancel',R,{p_inquiry_id:id})).status,'cancelled');assert.equal(await code('my_instructor_inquiry_reply',R,{p_inquiry_id:id,p_body:'Wait'}),'55000');}
  completedByR=await memberInquiry([reply,accept]);await ok('instructor_inquiry_set_status',A,{p_inquiry_id:completedByR,p_status:'completed'});
  assert.equal(await code('my_instructor_inquiry_cancel',R,{p_inquiry_id:completedByR}),'55000');
  const declined=await fresh();await reply(declined);await ok('instructor_inquiry_set_status',A,{p_inquiry_id:declined,p_status:'declined'});assert.equal(await code('instructor_inquiry_reply',A,{p_inquiry_id:declined,p_body:'More'}),'55000');
  // 12. Concurrent decline (A) and cancel (R) on a responded inquiry: one winner, the loser gets 55000.
  const race=await memberInquiry([reply]);
  const [d1,d2]=await Promise.all([http('rpc/instructor_inquiry_set_status',jwt(A),{p_inquiry_id:race,p_status:'declined'}),http('rpc/my_instructor_inquiry_cancel',jwt(R),{p_inquiry_id:race})]);
  assert.equal([d1,d2].filter(r=>r.ok).length,1);assert.equal([d1,d2].find(r=>!r.ok).data.code,'55000');
  // 11. Every inquiry's events form one linear chain with actor side and role.
  assert.equal(sql(`select count(*) from (select inquiry_id, from_status, lag(to_status) over (partition by inquiry_id order by seq) prev, row_number() over (partition by inquiry_id order by seq) rn from public.instructor_inquiry_events) e where (rn=1 and from_status is not null) or (rn>1 and from_status is distinct from prev)`),'0');
  assert.equal(sql(`select string_agg(to_status||':'||actor_side||'/'||actor_role,',' order by seq) from public.instructor_inquiry_events where inquiry_id=${q(target)}`),'new:system/system,viewed:provider/instructor,responded:provider/instructor,accepted:provider/instructor,completed:provider/instructor');
  // 13. client_key dedupe, thread cap, hourly cap.
  const dup=await fresh();const key=randomUUID();for(let i=0;i<2;i++)await ok('instructor_inquiry_reply',A,{p_inquiry_id:dup,p_body:'Once only',p_client_key:key});
  assert.equal(count('instructor_inquiry_messages',`inquiry_id=${q(dup)}`),'1');
  sql(`insert into public.instructor_inquiry_messages(inquiry_id,author_side,author_role,body,created_at) select ${q(dup)},'provider','instructor','old',now()-interval '3 hours' from generate_series(1,99);`);
  assert.equal(await code('instructor_inquiry_reply',A,{p_inquiry_id:dup,p_body:'101st'}),'22023');
  const hourly=await fresh();sql(`insert into public.instructor_inquiry_messages(inquiry_id,author_side,author_role,body) select ${q(hourly)},'provider','instructor','recent' from generate_series(1,20);`);
  assert.equal(await code('instructor_inquiry_reply',A,{p_inquiry_id:hourly,p_body:'21st'}),'22023');
  // 14. Deleting the requester keeps the thread for the instructor.
  sql(`delete from auth.users where id=${q(R.id)};`);
  assert.equal(sql(`select count(*) from public.instructor_inquiries where id=${q(mine.inquiry_id)} and requester_user_id is null`),'1');
  assert.equal((await ok('instructor_inquiry_read',A,{p_inquiry_id:mine.inquiry_id})).messages.length,2);
  // 15. No output ever carries an email address.
  assert.ok(outputs.every(o=>!o.includes('@')),'no email in RPC output');
  // Public projection unchanged.
  assert.equal(sql("select array_to_string(array_agg(column_name::text order by ordinal_position),',') from information_schema.columns where table_schema='public' and table_name='public_instructors'"),'kind,id,name,slug,description,image_url,city,state_region,country,address,website,instagram,metro_slug');
 },
 async K105(){
  const owner={id:randomUUID(),email:'k105-owner@fixture.example',platform:'user'};
  sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(${q(owner.id)},${q(owner.email)},now(),'{"role":"user"}','{}'); update public.profiles set onboarding_completed_at=now() where id=${q(owner.id)};`);
  const listing=slug=>{const id=sql(`insert into public.instructors(name,slug,status,controller_user_id) values(${q(slug)},${q(slug)},'active',${q(owner.id)}) returning id;`);sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(id)},${q(owner.id)},'owner','active'); insert into public.instructor_teaching(instructor_id,intake,time_zone) values(${q(id)},'open','America/New_York');`);return id;};
  const x=listing('k105-x'),y=listing('k105-y'),email='k105-guest@fixture.example';
  const make=id=>sql(`insert into public.instructor_inquiries(instructor_id,guest_email,email_key,requester_name,service,participants,format) values(${q(id)},${q(email)},${q(hash(email))},'Guest','private_lesson',1,'virtual') returning id;`);
  const a=make(x),b=make(y);
  sql(`insert into public.instructor_inquiry_messages(inquiry_id,author_side,author_role,body) values(${q(a)},'requester','requester','Opening message');`);
  sql(`insert into public.instructor_inquiry_messages(inquiry_id,author_side,author_role,body) values(${q(b)},'provider','instructor','First reply');`);
  assert.equal(sql(`select count(*) from public.instructor_inquiry_notifications where inquiry_id=${q(b)} and kind='requester_reply'`),'1');
  for(const table of ['instructor_inquiry_guest_links','instructor_inquiry_guest_sessions','instructor_inquiry_notifications','instructor_inquiry_abuse_counters'])for(const token of [null,jwt(users.unrelated)])assert.equal((await http(table,token)).ok,false,table);
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and grantee in ('PUBLIC','anon','authenticated') and (routine_name like 'instructor_inquiry_guest_%' or routine_name like 'instructor_inquiry_notification_%' or routine_name='instructor_inquiry_notifications_due')"),'0');
  assert.equal(sql(`select count(*) from public.instructor_inquiry_notifications where inquiry_id in (${q(a)},${q(b)}) and kind in ('requester_received','provider_new')`),'4');
  const call=(name,args)=>rpc(name,service,args);
  const link=hash('link-a'),session=hash('session-a');
  sql(`insert into public.instructor_inquiry_guest_links(inquiry_id,token_hash,expires_at) values(${q(a)},${q(link)},now()+interval '1 hour');`);
  const exchange=await call('instructor_inquiry_guest_exchange',{p_link_hash:link,p_session_hash:session,p_ip_key:hash('exchange')});assert.equal(exchange.inquiry_id,a);
  const invalid={status:'invalid'};
  assert.deepEqual(await call('instructor_inquiry_guest_exchange',{p_link_hash:link,p_session_hash:hash('second')}),invalid);
  for(const [label,expiry,revoked] of [['expired',"now()-interval '1 second'",'null'],['revoked',"now()+interval '1 hour'",'now()']]){
   const value=hash(label);sql(`insert into public.instructor_inquiry_guest_links(inquiry_id,token_hash,expires_at,revoked_at) values(${q(a)},${q(value)},${expiry},${revoked});`);
   assert.deepEqual(await call('instructor_inquiry_guest_exchange',{p_link_hash:value,p_session_hash:hash(`session-${label}`)}),invalid);
  }
  assert.deepEqual(await call('instructor_inquiry_guest_exchange',{p_link_hash:hash('missing'),p_session_hash:hash('other')}),invalid);
  assert.deepEqual(await call('instructor_inquiry_guest_read',{p_session_hash:session,p_inquiry_id:b}),invalid);
  assert.equal((await call('instructor_inquiry_guest_read',{p_session_hash:session,p_inquiry_id:a})).id,a);
  await call('instructor_inquiry_guest_reply',{p_session_hash:session,p_inquiry_id:a,p_body:'First reply',p_client_key:randomUUID()});
  await call('instructor_inquiry_guest_reply',{p_session_hash:session,p_inquiry_id:a,p_body:'Second reply',p_client_key:randomUUID()});
  assert.equal(sql(`select count(*) from public.instructor_inquiry_notifications where inquiry_id=${q(a)} and kind='provider_reply' and status='pending'`),'1');
  await call('instructor_inquiry_guest_signout',{p_session_hash:session,p_inquiry_id:a,p_all:false});
  assert.deepEqual(await call('instructor_inquiry_guest_read',{p_session_hash:session,p_inquiry_id:a}),invalid);
  const stillActive=hash('active-session'),oldLink=hash('older-link');
  sql(`insert into public.instructor_inquiry_guest_sessions(inquiry_id,session_hash,expires_at) values(${q(a)},${q(stillActive)},now()+interval '1 day'); insert into public.instructor_inquiry_guest_links(inquiry_id,token_hash,created_at,expires_at) values(${q(a)},${q(oldLink)},now()-interval '1 hour',now()+interval '1 day');`);
  const replace=args=>call('instructor_inquiry_guest_replace',args);
  assert.deepEqual(await replace({p_email:email,p_email_key:hash(email),p_ip_key:hash('ip-a')}),await replace({p_email:'unknown@fixture.example',p_email_key:hash('unknown'),p_ip_key:hash('ip-b')}));
  const notice=sql("select id from public.instructor_inquiry_notifications where kind='guest_replacement' order by created_at desc limit 1");
  const ids=await call('instructor_inquiry_notification_link_inquiries',{p_id:notice});
  assert.deepEqual(new Set(ids.map(v=>v.inquiry_id)),new Set([a,b]));
  const links=ids.map(v=>({inquiry_id:v.inquiry_id,token_hash:hash(v.inquiry_id)}));
  assert.equal(sql(`select revoked_at is null from public.instructor_inquiry_guest_links where token_hash=${q(oldLink)}`),'t');
  const claimed=await call('instructor_inquiry_notification_claim',{p_id:notice,p_links:links});assert.equal(claimed.links.length,2);
  assert.equal(await call('instructor_inquiry_notification_finish',{p_id:notice,p_token:claimed.token,p_status:'sent',p_provider_id:'fixture',p_failure:null}),true);
  assert.deepEqual(await call('instructor_inquiry_guest_exchange',{p_link_hash:oldLink,p_session_hash:hash('old-session')}),invalid);
  assert.equal((await call('instructor_inquiry_guest_read',{p_session_hash:stillActive,p_inquiry_id:a})).id,a);
  await replace({p_email:email,p_email_key:hash(email),p_ip_key:hash('ip-c')});
  await replace({p_email:email,p_email_key:hash(email),p_ip_key:hash('ip-d')});
  assert.equal((await replace({p_email:email,p_email_key:hash(email),p_ip_key:hash('ip-e')})).status,'rate_limited');
  const retryNotice=sql(`select id from public.instructor_inquiry_notifications where inquiry_id=${q(b)} and kind='requester_received'`);
  const retryLinks=[{inquiry_id:b,token_hash:hash('retry-link')}];
  const retryFirst=await call('instructor_inquiry_notification_claim',{p_id:retryNotice,p_links:retryLinks});
  assert.equal(await call('instructor_inquiry_notification_finish',{p_id:retryNotice,p_token:retryFirst.token,p_status:'failed',p_provider_id:null,p_failure:'transient'}),true);
  assert.equal(sql(`select status from public.instructor_inquiry_notifications where id=${q(retryNotice)}`),'pending');
  sql(`update public.instructor_inquiry_notifications set next_attempt_at=now() where id=${q(retryNotice)};`);
  const retrySecond=await call('instructor_inquiry_notification_claim',{p_id:retryNotice,p_links:retryLinks});
  assert.equal(retryFirst.idempotency_key,retrySecond.idempotency_key);
  assert.deepEqual(retryFirst.links,retrySecond.links);
  assert.equal(await call('instructor_inquiry_notification_finish',{p_id:retryNotice,p_token:retrySecond.token,p_status:'sent',p_provider_id:'retry-fixture',p_failure:null}),true);
  const providerNotice=sql(`select id from public.instructor_inquiry_notifications where inquiry_id=${q(a)} and kind='provider_reply' limit 1`);
  sql(`update public.instructor_teaching set intake='paused' where instructor_id=${q(x)};`);
  assert.equal(await call('instructor_inquiry_notification_allowed',{p_id:providerNotice}),true);
  const providerClaim=await call('instructor_inquiry_notification_claim',{p_id:providerNotice,p_links:[]});
  assert.equal(await call('instructor_inquiry_notification_finish',{p_id:providerNotice,p_token:providerClaim.token,p_status:'sent',p_provider_id:'fixture',p_failure:null}),true);
  await call('instructor_inquiry_guest_reply',{p_session_hash:stillActive,p_inquiry_id:a,p_body:'A later reply',p_client_key:randomUUID()});
  assert.equal(sql(`select count(*) from public.instructor_inquiry_notifications where inquiry_id=${q(a)} and kind='provider_reply'`),'2');
  const laterNotice=sql(`select id from public.instructor_inquiry_notifications where inquiry_id=${q(a)} and kind='provider_reply' and status='pending'`);
  sql(`update public.entity_members set status='removed' where entity_kind='instructor' and entity_id=${q(x)} and user_id=${q(owner.id)};`);
  assert.equal(await call('instructor_inquiry_notification_allowed',{p_id:laterNotice}),false);
  sql(`update public.entity_members set status='removed' where entity_kind='instructor' and entity_id=${q(y)}; update public.instructors set status='archived' where id=${q(y)};`);
  const archivedNotice=sql(`select id from public.instructor_inquiry_notifications where inquiry_id=${q(b)} and kind='requester_reply'`);
  assert.equal(await call('instructor_inquiry_notification_allowed',{p_id:archivedNotice}),false);
  const exhausted=laterNotice;
  sql(`update public.instructor_inquiry_notifications set first_attempt_at=now()-interval '24 hours' where id=${q(exhausted)};`);
  await call('instructor_inquiry_notifications_due',{p_limit:20});
  assert.equal(sql(`select failure from public.instructor_inquiry_notifications where id=${q(exhausted)}`),'exhausted');
  const freshSession=hash('fresh-session');sql(`insert into public.instructor_inquiry_guest_sessions(inquiry_id,session_hash,expires_at,last_used_at) values(${q(a)},${q(freshSession)},now()+interval '1 day',now()-interval '25 hours');`);
  assert.deepEqual(await call('instructor_inquiry_guest_read',{p_session_hash:freshSession,p_inquiry_id:a}),invalid);
  sql(`update public.instructor_inquiry_guest_sessions set last_used_at=now(),expires_at=now()-interval '1 second' where session_hash=${q(freshSession)};`);
  assert.deepEqual(await call('instructor_inquiry_guest_read',{p_session_hash:freshSession,p_inquiry_id:a}),invalid);
 },
async R6(){const e=await rpc('organizer_create_event',users.organizer,{p_organizer_id:organizer,p_payload:{title:'Organizer draft',event_type:'social',city:'boston',event_date:base.event_date},p_publish:false});await denied('organizer_publish_event',users.organizer,{p_event_id:e,p_ack:{}});await rpc('organizer_publish_event',users.organizer,{p_event_id:e,p_ack:ack});assert.equal(sql(`select publication_ack_by from public.events where id=${q(e)}`),users.organizer.id);assert.equal((await http('events',jwt(users.organizer),{title:'Forged',event_type:'social',city:'boston',event_date:base.event_date,status:'pending',source_type:'artist',submitter_id:users.organizer.id})).ok,false);},
 async K106(){
  // A new class is its own series: series_id = id, and the public read exposes it.
  const school=sql("insert into public.schools(name,slug,status,city) values('K106 School','k106-school','active','boston') returning id;");
  const manager={id:randomUUID(),email:'k106-manager@fixture.example',platform:'user'};
  sql(`insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values(${q(manager.id)},${q(manager.email)},'{"role":"user"}','{"display_name":"K106 Manager"}'); update public.profiles set onboarding_completed_at=now() where id=${q(manager.id)};`);
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('school',${q(school)},${q(manager.id)},'manager','active');`);
  const salsa=sql("select id from public.taxonomy_terms where category='dance_style' and slug='salsa'");
  const classId=await rpc('school_offering_save',manager,{p_school_id:school,p_type:'class',p_id:null,p_payload:{title:'K106 Salsa',style_term_id:salsa,level:'beginner',weekday:2,start_time:'19:00',duration_minutes:60,status:'active'}});
  assert.equal(sql(`select series_id from public.school_classes where id=${q(classId)}`),classId,'new class is its own series');
  // The city public read returns the class once, with its series identity and school slug.
  const pub=await rpc('public_school_classes',null,{p_city:'boston'});
  const row=pub.find(r=>r.id===classId);
  assert.ok(row,'class appears in the city public read');
  assert.equal(row.series_id,classId);
  assert.equal(row.school_slug,'k106-school');
  assert.equal(row.start_time,'19:00');
  // The workspace read exposes series_id so the timetable binds to the same series.
  const ws=await rpc('entity_workspace',manager,{p_kind:'school',p_id:school});
  assert.equal(ws.offerings.classes.find(c=>c.id===classId).series_id,classId);
  // A paused class never appears in the public read.
  await rpc('school_offering_save',manager,{p_school_id:school,p_type:'class',p_id:classId,p_payload:{title:'K106 Salsa',style_term_id:salsa,level:'beginner',weekday:2,start_time:'19:00',duration_minutes:60,status:'paused'}});
  assert.equal((await rpc('public_school_classes',null,{p_city:'boston'})).some(r=>r.id===classId),false,'paused class hidden');
  // Anon and unrelated members cannot read the city class feed's write side or the workspace.
  await denied('school_offering_save',users.unrelated,{p_school_id:school,p_type:'class',p_id:null,p_payload:{title:'Forged',weekday:2,start_time:'19:00'}});
  assert.equal((await http('rpc/entity_workspace',null,{p_kind:'school',p_id:school})).ok,false);
 },
 async K107(){
  // One date vs this-and-later changes on a weekly Tuesday class (session 61).
  const school=sql("insert into public.schools(name,slug,status,city) values('K107 School','k107-school','active','boston') returning id;");
  const manager={id:randomUUID(),email:'k107-manager@fixture.example',platform:'user'};
  sql(`insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values(${q(manager.id)},${q(manager.email)},'{"role":"user"}','{"display_name":"K107 Manager"}'); update public.profiles set onboarding_completed_at=now() where id=${q(manager.id)};`);
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('school',${q(school)},${q(manager.id)},'manager','active');`);
  const classId=await rpc('school_offering_save',manager,{p_school_id:school,p_type:'class',p_id:null,p_payload:{title:'K107 Salsa',level:'beginner',weekday:2,start_time:'19:00',duration_minutes:60,status:'active'}});
  const tue=n=>sql(`select (current_date + ((2 - extract(isodow from current_date)::int + 7) % 7) + 7 + ${7*n})::date`);
  const [t1,t2,t3,t4,t5]=[0,1,2,3,4].map(tue);
  const save=(date,scope,changes)=>rpc('school_class_change_save',manager,{p_school_id:school,p_series_id:classId,p_local_date:date,p_scope:scope,p_changes:changes});
  const rows=()=>sql(`select local_date||':'||scope||':'||changes::text from public.school_class_changes where series_id=${q(classId)} order by local_date,scope`).split('\n').filter(Boolean);
  // Cancel one Tuesday: exactly one overlay row, adjacent dates carry nothing.
  await save(t2,'occurrence',{cancelled:true});
  assert.deepEqual(rows(),[`${t2}:occurrence:{"cancelled": true}`]);
  // A later explicit single-date exception, and an exception on the future boundary.
  await save(t4,'occurrence',{room:'Studio C'});
  await save(t3,'occurrence',{start_time:'18:30',room:'Studio A'});
  // Change the time from t3 onward: the boundary row is written once.
  await save(t3,'future',{start_time:'20:00'});
  await save(t3,'future',{start_time:'20:00'});
  assert.deepEqual(rows(),[
    `${t2}:occurrence:{"cancelled": true}`,
    `${t3}:future:{"start_time": "20:00"}`,
    `${t3}:occurrence:{"room": "Studio A"}`,
    `${t4}:occurrence:{"room": "Studio C"}`]);
  // Earlier dates (t1) have no overlay, so history is untouched; the base row is unchanged.
  assert.equal(sql(`select to_char(start_time,'HH24:MI') from public.school_classes where id=${q(classId)}`),'19:00');
  // Public and workspace reads carry the same overlays for the calendar and the timetable.
  const pub=(await rpc('public_school_classes',null,{p_city:'boston'})).find(r=>r.id===classId);
  assert.equal(pub.changes.length,4);
  assert.equal(pub.start_time,'19:00');
  const ws=await rpc('entity_workspace',manager,{p_kind:'school',p_id:school});
  assert.deepEqual(ws.offerings.classes.find(c=>c.id===classId).changes,pub.changes);
  // Restoring the cancelled date removes only that row.
  await rpc('school_class_change_clear',manager,{p_school_id:school,p_series_id:classId,p_local_date:t2,p_scope:'occurrence'});
  assert.equal(rows().length,3);
  // Refusals: not a meeting day, history, unknown key, empty change, unrelated member, anon.
  const wed=sql(`select (${q(t3)}::date + 1)::date`);
  await assert.rejects(()=>save(wed,'future',{start_time:'20:00'}),/meeting day/);
  await assert.rejects(()=>save(sql("select (current_date - ((extract(isodow from current_date)::int - 2 + 7) % 7) - 14)::date"),'occurrence',{cancelled:true}),/Past dates/);
  await assert.rejects(()=>save(t5,'occurrence',{weekday:3}),/Unknown change/);
  await assert.rejects(()=>save(t5,'future',{}),/Nothing to change/);
  await denied('school_class_change_save',users.unrelated,{p_school_id:school,p_series_id:classId,p_local_date:t5,p_scope:'occurrence',p_changes:{cancelled:true}});
  assert.equal((await http('rpc/school_class_change_save',null,{p_school_id:school,p_series_id:classId,p_local_date:t5,p_scope:'occurrence',p_changes:{cancelled:true}})).ok,false);
  assert.equal((await http('school_class_changes?select=id',null)).ok,false,'table is not client-readable');
 },
// Session 155: a create retried after a lost response returns the event it already made.
async K155(){
 const req=()=>randomUUID();
 const orgPayload={title:'K155 retry night',event_type:'social',city:'boston',event_date:base.event_date};
 const organizerRequest=req();
 const createOrganizerRetry=id=>rpc('organizer_create_event',users.organizer,{p_request_id:id,p_organizer_id:organizer,p_payload:orgPayload,p_publish:false});
 const a=await createOrganizerRetry(organizerRequest);
 // A lost response resends the same attempt: one event, returned twice.
 assert.equal(await createOrganizerRetry(organizerRequest),a,'a retry returns the first event');
 assert.equal(sql(`select count(*) from public.events where title='K155 retry night'`),'1');
 assert.equal(sql(`select count(*) from public.event_create_requests where actor_id=${q(users.organizer.id)} and request_id=${q(organizerRequest)}`),'1');
 // A retry still answers with that event after it changed status.
 await rpc('organizer_publish_event',users.organizer,{p_event_id:a,p_ack:ack});
 assert.equal(await createOrganizerRetry(organizerRequest),a,'a retry returns the same event whatever its status');
 // A fresh attempt has a fresh id and makes its own event.
 const other=await createOrganizerRetry(req());
 assert.notEqual(other,a,'a new request id creates another event');
 // The admin create path deduplicates the same way.
 const adminPayload={title:'K155 admin retry',event_type:'social',city:'boston',event_date:base.event_date};
 const adminRequest=req();
 const createAdminRetry=id=>rpc('save_event_with_entities',users.admin,{p_request_id:id,p_event_id:null,p_payload:adminPayload,p_publish:false});
 const admin1=await createAdminRetry(adminRequest);
 assert.equal(await createAdminRetry(adminRequest),admin1,'the admin retry returns the first event');
 assert.equal(sql(`select count(*) from public.events where title='K155 admin retry'`),'1');
 // Editing an existing event is not a create: it writes no request record.
 await rpc('save_event_with_entities',users.admin,{p_request_id:req(),p_event_id:admin1,p_payload:{title:'K155 admin retry, edited'},p_publish:null});
 assert.equal(sql(`select title from public.events where id=${q(admin1)}`),'K155 admin retry, edited');
 assert.equal(sql(`select count(*) from public.event_create_requests where event_id=${q(admin1)}`),'1');
 // A request id is required, and the write paths keep their own authorization.
 await assert.rejects(()=>createOrganizerRetry(null),/request id/);
 await denied('save_event_with_entities',users.organizer,{p_request_id:req(),p_event_id:null,p_payload:adminPayload,p_publish:false});
 assert.equal((await http('rpc/organizer_create_event',null,{p_request_id:req(),p_organizer_id:organizer,p_payload:orgPayload,p_publish:false})).ok,false,'anon cannot create');
 // The request records are never client-readable.
 assert.equal((await http('event_create_requests?select=*',jwt(users.organizer))).ok,false);
},
// Session 163: an approved request whose credit was removed reads as removed, not as a current credit.
async K163(){
 const member=k=>({id:randomUUID(),email:`${k}@fixture.example`,platform:'user'});
 const poster=member('k163-poster'),djRep=member('k163-dj'),stranger=member('k163-stranger');
 for(const [u,name] of [[poster,'k163poster'],[djRep,'k163dj'],[stranger,'k163stranger']])sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(${q(u.id)},${q(u.email)},now(),'{"role":"user"}','{"display_name":"K163 Member"}'); update public.profiles set onboarding_completed_at=now(),username=${q(name)} where id=${q(u.id)};`);
 const djId=sql("insert into public.djs(name,slug,status) values('DJ Removed','dj-removed-k163','active') returning id;");
 sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('dj',${q(djId)},${q(djRep.id)},'owner','active');`);
 const night={title:'Removed credit night',event_type:'social',city:'boston',event_date:base.event_date,publication_ack:ack};
 const publish=t=>rpc('member_publish_event',poster,{p_request_id:randomUUID(),p_payload:{...night,title:t}});
 const event=await publish('Removed credit night'),other=await publish('Still listed night');
 const ask=(eid)=>rpc('event_credit_request',djRep,{p_event_id:eid,p_role:'dj',p_listing_kind:'dj',p_listing_id:djId,p_note:null});
 const mine=()=>rpc('my_event_credit_requests',djRep,{});
 const lineup=eid=>rpc('public_event_lineup',null,{p_event_id:eid});
 // A pending request is still pending.
 assert.equal(await ask(event),'requested');
 let rows=await mine();
 assert.equal(rows.length,1);
 assert.equal(rows[0].status,'pending');
 const first=rows[0].id;
 // Approval makes it a current credit.
 assert.equal(await rpc('event_credit_request_decide',poster,{p_request_id:first,p_approve:true}),'approved');
 assert.equal((await mine())[0].status,'approved');
 assert.ok((await lineup(event)).some(x=>x.name==='DJ Removed'&&x.role==='dj'));
 // A second night's approved request stays current after the first credit is removed.
 assert.equal(await ask(other),'requested');
 const second=(await mine()).find(x=>x.event_id===other).id;
 await rpc('event_credit_request_decide',poster,{p_request_id:second,p_approve:true});
 // Self-removal keeps the request row but the credit is gone.
 await rpc('event_credit_remove_self',djRep,{p_event_id:event,p_listing_kind:'dj',p_listing_id:djId});
 rows=await mine();
 assert.equal(rows.find(x=>x.event_id===event).status,'removed');
 assert.equal(rows.find(x=>x.event_id===other).status,'approved');
 assert.deepEqual(await lineup(event),[]);
 assert.ok((await lineup(other)).some(x=>x.name==='DJ Removed'));
 // A removed listing asking again is a fresh pending request, never a current credit.
 assert.equal(await ask(event),'requested');
 assert.equal((await mine()).find(x=>x.event_id===event).status,'pending');
 assert.deepEqual(await lineup(event),[]);
 // The private request list is never another member's.
 assert.deepEqual(await rpc('my_event_credit_requests',stranger,{}),[]);
},
 // Session 62: release check. Posting never rewrites existing URLs, and no posting role reads an artist roster.
 async K108(){
  const member=k=>({id:randomUUID(),email:`${k}@fixture.example`,platform:'user'});
  const poster=member('k108-poster'),helper=member('k108-editor'),djRep=member('k108-dj');
  for(const [u,name] of [[poster,'k108poster'],[helper,'k108editor'],[djRep,'k108dj']])sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(${q(u.id)},${q(u.email)},now(),'{"role":"user"}','{"display_name":"K108 Member"}'); update public.profiles set onboarding_completed_at=now(),username=${q(name)} where id=${q(u.id)};`);
  const legacy=await create({title:'K108 legacy workshop'});
  await submit(legacy,'k108-guest@fixture.example');
  const snapshot=()=>sql(`select coalesce(string_agg(k||':'||id||':'||slug,'|' order by k,id),'') from (select 'event' k,id::text,coalesce(slug,'') slug from public.events where status='approved' union all select 'dj',id::text,slug from public.djs union all select 'instructor',id::text,slug from public.instructors) x`);
  const before=snapshot();assert.ok(before.includes(legacy));
  const djId=sql("insert into public.djs(name,slug,status) values('K108 DJ','dj-k108','active') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('dj',${q(djId)},${q(djRep.id)},'owner','active');`);
  const night={title:'K108 night',event_type:'social',city:'boston',event_date:base.event_date,publication_ack:ack};
  const event=await rpc('member_publish_event',poster,{p_request_id:randomUUID(),p_payload:night});
  await rpc('event_editor_grant',poster,{p_event_id:event,p_username:'k108editor'});
  await rpc('event_credit_add',poster,{p_event_id:event,p_role:'dj',p_listing_kind:'dj',p_listing_id:djId,p_display_name:'K108 DJ'});
  await rpc('member_update_event',helper,{p_event_id:event,p_payload:{...night,title:'K108 night, edited'}});
  // Every URL that existed before the journey is unchanged; the new night is additive.
  const after=snapshot();for(const row of before.split('|').filter(Boolean))assert.ok(after.split('|').includes(row),`changed: ${row}`);
  assert.ok(after.includes(event));
  assert.equal((await http(`public_events?id=eq.${legacy}`,null)).data[0].title,'K108 legacy workshop');
  assert.equal((await http(`public_djs?slug=eq.dj-k108`,null)).data.length,1);
  assert.equal((await http(`public_instructors?slug=eq.ari-rivera`,null)).data.length,1);
  assert.equal((await roster(legacy)).rows.length,1);
  // Posting, editing and lineup credit give no roster access on the artist event or on the new night.
  for(const actor of [poster,helper,djRep,null]){await denied('artist_rsvp_list',actor,{p_event_id:legacy});await denied('artist_rsvp_list',actor,{p_event_id:event});}
  const lineup=await rpc('public_event_lineup',null,{p_event_id:event});assert.equal(lineup.length,1);
  for(const key of Object.keys(lineup[0]))assert.ok(!/email|phone|contact|requested_by|user_id|note/i.test(key),`public lineup exposes ${key}`);
  assert.equal(sql(`select count(*) from public.event_editors where event_id=${q(event)}`),'1');
  assert.equal((await roster(legacy)).rows.length,1);
 },
 async K108P(){
  // Session 108: structured professional profile. Only owner and manager write; anon reads public fields of active listings.
  const prof=()=>rpc('public_instructor_profile',null,{p_slug:'ari-rivera'});
  const manage=u=>rpc('instructor_profile_manage',u,{p_instructor_id:artist});
  const basics=(u,payload)=>rpc('instructor_profile_basics_save',u,{p_instructor_id:artist,p_payload:payload});
  const picks=(u,payload)=>rpc('instructor_profile_selections_save',u,{p_instructor_id:artist,p_payload:payload});
  const training=(u,entries)=>rpc('instructor_profile_training_save',u,{p_instructor_id:artist,p_entries:entries});
  const salsa=sql("select id from public.taxonomy_terms where category='dance_style' and slug='salsa'");
  const sub=sql(`insert into public.taxonomy_terms(category,name,slug,status,parent_id) values('dance_style','K108 On2','k108-on2','active',${q(salsa)}) returning id;`);
  const retired=sql("insert into public.taxonomy_terms(category,name,slug,status) values('dance_style','K108 Retired','k108-retired','archived') returning id;");
  const member={id:randomUUID(),email:'k108p-member@fixture.example',platform:'user'},schoolManager={id:randomUUID(),email:'k108p-school@fixture.example',platform:'user'};
  for(const u of [member,schoolManager])sql(`insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values(${q(u.id)},${q(u.email)},'{"role":"user"}','{"display_name":"K108P"}'); update public.profiles set onboarding_completed_at=now() where id=${q(u.id)};`);
  const school=sql("insert into public.schools(name,slug,status,city) values('K108P School','k108p-school','active','boston') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('school',${q(school)},${q(schoolManager.id)},'manager','active');`);
  // Nothing set: unknown values are absent, never 0 or empty text.
  const empty=await prof();assert.equal(empty.years_dancing,undefined);assert.equal(empty.years_teaching,undefined);assert.equal(empty.biography,undefined);assert.equal(empty.styles,undefined);assert.deepEqual(empty.specialties,['instructor']);
  // Years are independent; blank text saves as absent.
  await basics(users.owner,{introduction:'  Patient on2 teacher.  ',biography:'   ',years_teaching:6});
  let p=await prof();assert.equal(p.introduction,'Patient on2 teacher.');assert.equal(p.years_teaching,6);assert.equal(p.years_dancing,undefined);assert.equal(p.biography,undefined);
  await basics(users.manager,{introduction:'Patient on2 teacher.',years_dancing:0,years_teaching:null});
  p=await prof();assert.equal(p.years_dancing,0);assert.equal(p.years_teaching,undefined);
  // Selections: styles with a substyle, levels, languages, metro and places; partial keys leave the rest alone.
  await picks(users.owner,{style_ids:[salsa,sub,sub],levels:['advanced','beginner','advanced']});
  await picks(users.manager,{language_codes:['es','en'],primary_metro_slug:'new-york-city',service_areas:[{metro_slug:'new-york-city',neighborhood:'harlem'},{metro_slug:'boston',neighborhood:null}]});
  p=await prof();
  assert.deepEqual(p.styles.map(s=>[s.slug,s.parent_slug??null]),[['salsa',null],['k108-on2','salsa']]);
  assert.deepEqual(p.levels,['beginner','advanced']);assert.deepEqual(p.languages.map(l=>l.code),['en','es']);
  assert.equal(p.primary_metro.slug,'new-york-city');assert.deepEqual(p.service_areas.map(a=>[a.metro_slug,a.neighborhood]),[['new-york-city','harlem'],['boston',null]]);
  assert.ok(!('style_ids' in p)&&!('entries' in p)&&!('primary_metro_slug' in p),'public read omits team ids');
  // A bad group save changes nothing in that group.
  const before=JSON.stringify(await manage(users.owner));
  for(const bad of [{style_ids:[salsa,randomUUID()]},{style_ids:[retired]},{style_ids:['not-a-uuid']},{levels:['beginner','expert']},{language_codes:['en','xx']},{primary_metro_slug:'atlantis'},
   {service_areas:[{metro_slug:'boston',neighborhood:'harlem'}]},{service_areas:[{metro_slug:'boston'},{metro_slug:'boston'}]},{language_codes:['en'],service_areas:[{metro_slug:'atlantis'}]},{color:'red'}])
   assert.equal((await denied('instructor_profile_selections_save',users.owner,{p_instructor_id:artist,p_payload:bad})).code,'22023');
  for(const bad of [{years_dancing:-1},{years_teaching:2.5},{years_teaching:'6'},{introduction:'x'.repeat(301)},{biography:7}])
   assert.equal((await denied('instructor_profile_basics_save',users.owner,{p_instructor_id:artist,p_payload:{introduction:'Changed',years_teaching:9,...bad}})).code,'22023');
  assert.equal(JSON.stringify(await manage(users.owner)),before);
  // Training order persists; certifications keep one year; a bad entry keeps the saved list.
  const entries=[{kind:'training',title:'Mambo intensive',source:'A studio',year_from:2015,year_to:2017},{kind:'certification',title:'Teacher course',source:'An academy',year_to:2019},{kind:'training',title:'Bachata lab'}];
  await training(users.owner,entries);
  await training(users.manager,[entries[2],entries[0],entries[1]]);
  p=await prof();assert.deepEqual(p.training.map(e=>e.title),['Bachata lab','Mambo intensive']);assert.deepEqual(p.certifications,[{title:'Teacher course',source:'An academy',year:2019}]);
  assert.deepEqual((await manage(users.owner)).profile.entries.map(e=>e.title),['Bachata lab','Mambo intensive','Teacher course']);
  for(const bad of [[...entries,{kind:'training',title:'  '}],[{kind:'certification',title:'X',year_from:2010}],[{kind:'training',title:'X',year_from:2020,year_to:2010}],[{kind:'award',title:'X'}],Array.from({length:31},()=>entries[2])])
   assert.equal((await denied('instructor_profile_training_save',users.owner,{p_instructor_id:artist,p_entries:bad})).code,'22023');
  assert.deepEqual((await prof()).training.map(e=>e.title),['Bachata lab','Mambo intensive']);
  // Only owner and manager (and platform admins) write or read the team view.
  for(const actor of [null,member,users.editor,users.unrelated,schoolManager,users.inactive]){
   await denied('instructor_profile_manage',actor,{p_instructor_id:artist});
   await denied('instructor_profile_basics_save',actor,{p_instructor_id:artist,p_payload:{introduction:'Hijack'}});
   await denied('instructor_profile_selections_save',actor,{p_instructor_id:artist,p_payload:{levels:[]}});
   await denied('instructor_profile_training_save',actor,{p_instructor_id:artist,p_entries:[]});
  }
  assert.equal((await prof()).introduction,'Patient on2 teacher.');
  // A manager edits the profile but never intake or the controller.
  await denied('instructor_intake_set',users.manager,{p_instructor_id:artist,p_intake:'open'});
  await denied('admin_instructor_controller_set',users.manager,{p_instructor_id:artist,p_user_id:users.manager.id});
  // Archived listing: nothing public, even with a stored profile.
  const gone=sql("insert into public.instructors(name,slug,status) values('K108P Gone','k108p-gone','active') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(gone)},${q(users.unrelated.id)},'owner','active');`);
  await rpc('instructor_profile_basics_save',users.unrelated,{p_instructor_id:gone,p_payload:{introduction:'Hidden soon'}});
  assert.equal((await rpc('public_instructor_profile',null,{p_slug:'k108p-gone'})).introduction,'Hidden soon');
  sql(`delete from public.entity_members where entity_kind='instructor' and entity_id=${q(gone)}; update public.instructors set status='archived' where id=${q(gone)}`);
  assert.equal(await rpc('public_instructor_profile',null,{p_slug:'k108p-gone'}),null);
  // Grants: no anon/public execute on writes or helpers; no client grant on new tables.
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and grantee in ('PUBLIC','anon') and routine_name in ('instructor_profile_manage','instructor_profile_basics_save','instructor_profile_selections_save','instructor_profile_training_save','instructor_profile_json','instructor_profile_text','instructor_profile_int')"),'0');
  assert.equal(sql("select count(*) from information_schema.role_table_grants where table_schema='public' and grantee in ('PUBLIC','anon','authenticated') and table_name in ('languages','instructor_profiles','instructor_profile_styles','instructor_profile_languages','instructor_service_areas','instructor_training_entries')"),'0');
  assert.equal(sql("select count(*) from pg_class where relname in ('languages','instructor_profiles','instructor_profile_styles','instructor_profile_languages','instructor_service_areas','instructor_training_entries') and not relrowsecurity"),'0');
  for(const table of ['instructor_profiles','languages'])assert.equal((await http(table,jwt(users.owner))).ok,false);
  assert.equal(sql("select array_to_string(array_agg(column_name::text order by ordinal_position),',') from information_schema.columns where table_schema='public' and table_name='public_instructors'"),'kind,id,name,slug,description,image_url,city,state_region,country,address,website,instagram,metro_slug');
 },

 async K119(){
  // Session 119: profile media. Owner/manager write; caps, alt text and the provider allowlist enforced by SQL.
  const media=u=>rpc('instructor_media_manage',u,{p_instructor_id:artist});
  const pub=()=>rpc('public_instructor_profile',null,{p_slug:'ari-rivera'});
  const gallery=(u,p)=>rpc('instructor_gallery_save',u,{p_instructor_id:artist,p_photos:p});
  const videos=(u,p)=>rpc('instructor_videos_save',u,{p_instructor_id:artist,p_videos:p});
  const links=(u,p)=>rpc('instructor_links_save',u,{p_instructor_id:artist,p_links:p});
  const base=sql("select id from public.instructors where slug='ari-rivera'");
  const url=`http://localhost/storage/v1/object/public/instructor-photos/${base}/portrait/a.jpg`;
  const member={id:randomUUID(),email:'[EMAIL]',platform:'user'},schoolManager={id:randomUUID(),email:'[EMAIL]',platform:'user'};
  for(const u of [member,schoolManager])sql(`insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values(${q(u.id)},${q(u.email)},'{"role":"user"}','{"display_name":"K119"}'); update public.profiles set onboarding_completed_at=now() where id=${q(u.id)};`);
  const school=sql("insert into public.schools(name,slug,status,city) values('K119 School','k119-school','active','boston') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('school',${q(school)},${q(schoolManager.id)},'manager','active');`);
  assert.deepEqual((await media(users.owner)).gallery,[]);assert.equal((await pub()).gallery,undefined);
  // Alt text is required; a foreign URL and an over-cap list are refused.
  for(const bad of [[{url,alt:'  '}],[{url,alt:'x'.repeat(251)}],[{url:'https://evil.example/a.jpg',alt:'Dancer'}],Array.from({length:13},()=>({url,alt:'Dancer'}))])
   assert.equal((await denied('instructor_gallery_save',users.owner,{p_instructor_id:artist,p_photos:bad})).code,'22023');
  await gallery(users.owner,[{url,alt:'Teaching on2'},{url:url.replace('a.jpg','b.jpg'),alt:'Partner work'}]);
  await gallery(users.manager,[{url:url.replace('a.jpg','b.jpg'),alt:'Partner work'},{url,alt:'Teaching on2'}]);
  assert.deepEqual((await pub()).gallery.map(p=>p.alt),['Partner work','Teaching on2']);
  // Videos: allowlist and id shape; order persists; no markup is stored.
  for(const bad of [[{provider:'vimeo',video_id:'<script>'}],[{provider:'dailymotion',video_id:'x'}],[{provider:'youtube',video_id:'../../etc'}],[{provider:'youtube',video_id:'ok',title:'x'.repeat(161)}],Array.from({length:7},()=>({provider:'youtube',video_id:'ok1'})),[{provider:'youtube',video_id:'ok1'},{provider:'youtube',video_id:'ok1'}]])
   assert.equal((await denied('instructor_videos_save',users.owner,{p_instructor_id:artist,p_videos:bad})).code,'22023');
  await videos(users.owner,[{provider:'youtube',video_id:'abc_1',title:'Basic turn'},{provider:'vimeo',video_id:'76979871'}]);
  await videos(users.manager,[{provider:'vimeo',video_id:'76979871'},{provider:'youtube',video_id:'abc_1',title:'Basic turn'}]);
  assert.deepEqual((await pub()).videos.map(v=>[v.provider,v.video_id]),[['vimeo','76979871'],['youtube','abc_1']]);
  // Links: canonicalised; unknown network and off-site paste refused; a bad link keeps the saved map.
  for(const bad of [{myspace:'https://x'},{youtube:'https://vimeo.com/1'},{tiktok:'http://tiktok.com/@a'},{facebook:'https://www.facebook.com/'},{spotify:'https://open.spotify.com/album/1'},{bandcamp:'https://www.bandcamp.com'}])
  await links(users.owner,{youtube:'https://m.youtube.com/@NiaCruz',soundcloud:'https://soundcloud.com/nia',mixcloud:'https://www.mixcloud.com/nia/',bandcamp:'https://nia.bandcamp.com',spotify:'https://open.spotify.com/intl-de/artist/abc'});
  assert.deepEqual((await pub()).links,{youtube:'https://www.youtube.com/@NiaCruz',soundcloud:'https://soundcloud.com/nia',mixcloud:'https://www.mixcloud.com/nia/',bandcamp:'https://nia.bandcamp.com',spotify:'https://open.spotify.com/artist/abc'});
  await links(users.manager,{youtube:'https://www.youtube.com/@NiaCruz'});
  assert.deepEqual((await pub()).links,{youtube:'https://www.youtube.com/@NiaCruz'});
  // Only owner and manager (and admins) write or read the team view.
  for(const actor of [null,member,users.editor,users.unrelated,schoolManager,users.inactive]){
   await denied('instructor_media_manage',actor,{p_instructor_id:artist});
   await denied('instructor_gallery_save',actor,{p_instructor_id:artist,p_photos:[]});
   await denied('instructor_videos_save',actor,{p_instructor_id:artist,p_videos:[]});
   await denied('instructor_links_save',actor,{p_instructor_id:artist,p_links:{}});
   assert.equal((await http('rpc/instructor_photo_authorize',actor,{p_id:artist})).ok,false);
  }
  await denied('instructor_intake_set',users.manager,{p_instructor_id:artist,p_intake:'open'});
  // Grants and tables.
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and grantee in ('PUBLIC','anon') and routine_name in ('instructor_media_manage','instructor_gallery_save','instructor_videos_save','instructor_links_save','instructor_photo_authorize','instructor_gallery_json','instructor_videos_json','instructor_social_link','instructor_social_links_json')"),'0');
  assert.equal(sql("select count(*) from information_schema.role_table_grants where table_schema='public' and grantee in ('PUBLIC','anon','authenticated') and table_name in ('instructor_gallery_photos','instructor_videos','instructor_social_links')"),'0');
  assert.equal(sql("select count(*) from pg_class where relname in ('instructor_gallery_photos','instructor_videos','instructor_social_links') and not relrowsecurity"),'0');
  assert.equal((await http('instructor_gallery_photos',jwt(users.owner))).ok,false);
  assert.equal(sql("select array_to_string(array_agg(column_name::text order by ordinal_position),',') from information_schema.columns where table_schema='public' and table_name='public_instructors'"),'kind,id,name,slug,description,image_url,city,state_region,country,address,website,instagram,metro_slug');
 },
 async K112(){
  const people=Object.fromEntries(['school-owner','school-manager','member','delegate','foreign-manager','other-owner'].map(name=>[name,{id:randomUUID(),email:`k112-${name}@fixture.example`,platform:'user'}]));
  for(const [name,actor] of Object.entries(people))sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(${q(actor.id)},${q(actor.email)},now(),'{"role":"user"}','{"display_name":"K112 Actor"}'); update public.profiles set onboarding_completed_at=now(),username=${name==='delegate'?q('k112delegate'):'null'} where id=${q(actor.id)};`);
  const [SO,SM,member,delegate,foreignManager,otherOwner]=Object.values(people);
  const addMember=(kind,id,actor,role)=>sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values(${q(kind)},${q(id)},${q(actor.id)},${q(role)},'active');`);
  const addSchool=slug=>{const id=sql(`insert into public.schools(name,slug,status,city) values(${q(slug)},${q(slug)},'active','boston') returning id;`);addMember('school',id,SO,'owner');addMember('school',id,SM,'manager');return id;};
  const instructor=sql(`insert into public.instructors(name,slug,status,city,controller_user_id) values('K112 Instructor','k112-instructor','active','boston',${q(users.owner.id)}) returning id;`);
  addMember('instructor',instructor,users.owner,'owner');
  addMember('instructor',instructor,users.manager,'manager');
  addMember('instructor',instructor,users.editor,'editor');
  const school=addSchool('k112-school');
  const other=sql("insert into public.instructors(name,slug,status,city) values('Other K112','k112-other','active','boston') returning id;");
  addMember('instructor',other,otherOwner,'owner');
  addMember('instructor',other,foreignManager,'manager');
  const pair={p_school_id:school,p_instructor_id:instructor};
  const fn=op=>`school_instructor_relationship_${op}`;
  const propose=(op,actor,revision,roles,p=pair)=>rpc(fn(op),actor,{...p,p_revision:revision,p_roles:roles});
  const decide=(op,actor,side,revision,p=pair)=>rpc(fn(op),actor,{...p,p_side:side,p_revision:revision});
  const reject=(op,actor,args)=>denied(fn(op),actor,{...pair,...args});
  const current=(s=school)=>sql(`select public.school_instructor_is_current_appointment(${q(s)},${q(instructor)});`);
  const schoolList=()=>rpc(fn('list_for_school'),SM,{p_school_id:school});
  const learner=sql(`insert into public.instructor_inquiries(instructor_id,requester_user_id,email_key,requester_name,service,participants,format,status,created_at) values(${q(instructor)},${q(member.id)},${q(hash(member.email))},'K112 Student','private_lesson',1,'virtual','new',now()-interval '1 hour') returning id;`);
  await rpc('instructor_inquiry_assign',users.owner,{p_inquiry_ids:[learner],p_username:'k112delegate'});
  assert.equal((await rpc('instructor_inquiry_read',delegate,{p_inquiry_id:learner})).status,'viewed');
  for(const actor of [null,member,delegate,foreignManager,otherOwner,users.editor,users.admin]){
   const args={...pair,p_revision:0,p_roles:['instructor']};
   assert.equal((await http(`rpc/${fn('request')}`,actor?jwt(actor):null,args)).ok,false);
   assert.equal((await http(`rpc/${fn('list_for_school')}`,actor?jwt(actor):null,{p_school_id:school})).ok,false);
  }
  assert.equal((await reject('request',users.owner,{p_revision:0,p_roles:['guest']})).code,'22023');
  assert.equal((await reject('request',users.owner,{p_revision:0,p_roles:[]})).code,'22023');
  assert.equal((await reject('request',users.owner,{p_school_id:randomUUID(),p_revision:0,p_roles:['instructor']})).code,'22023');
  assert.deepEqual(await schoolList(),[]);
  const [request,invite]=await Promise.all([
   propose('request',users.manager,0,['instructor']),
   propose('invite',SO,0,['guest_instructor']),
  ]);
  assert.deepEqual(request,invite);
  assert.equal(request.revision,1);
  assert.equal((await schoolList()).length,1);
  assert.equal(current(),'f');
  const fromSchool=request.status==='invited_by_school';
  const receiver=fromSchool?users.owner:SM;
  const receiverSide=fromSchool?'instructor':'school';
  const sender=fromSchool?SO:users.manager;
  const senderSide=fromSchool?'school':'instructor';
  assert.equal((await reject('approve',sender,{p_side:senderSide,p_revision:1})).code,'42501');
  const withdrawn=await decide('withdraw',sender,senderSide,1);
  assert.equal(withdrawn.status,'ended');
  assert.equal((await reject('approve',receiver,{p_side:receiverSide,p_revision:1})).code,'40001');
  assert.equal((await reject('request',users.owner,{p_revision:0,p_roles:['instructor']})).code,'40001');
  const pending=await propose('request',users.owner,withdrawn.revision,['founder']);
  const declined=await decide('decline',SO,'school',pending.revision);
  assert.equal(declined.status,'declined');
  assert.equal((await reject('request',users.owner,{p_revision:withdrawn.revision,p_roles:['founder']})).code,'40001');
  const again=await propose('request',users.owner,declined.revision,['founder']);
  const founder=await decide('approve',SM,'school',again.revision);
  assert.equal(current(),'f');
  const collaboration=await propose('invite',SO,founder.revision,['collaborator']);
  assert.deepEqual(collaboration.roles,['founder']);
  const collaborator=await decide('approve',users.manager,'instructor',collaboration.revision);
  assert.equal(current(),'f');
  const guestProposal=await propose('invite',SO,collaborator.revision,['guest_instructor']);
  const guest=await decide('approve',users.manager,'instructor',guestProposal.revision);
  assert.equal(current(),'f');
  const appointment=await propose('request',users.manager,guest.revision,['instructor','founder']);
  const confirmed=await decide('approve',SM,'school',appointment.revision);
  assert.equal(current(),'t');
  assert.equal((await schoolList())[0].current_teaching_appointment,true);
  assert.equal((await rpc(fn('list_for_instructor'),users.manager,{p_instructor_id:instructor}))[0].school_id,school);
  const edit=await propose('invite',SO,confirmed.revision,['founder']);
  assert.equal(current(),'t');
  const keep=await decide('decline',users.owner,'instructor',edit.revision);
  assert.deepEqual(keep.roles,['founder','instructor']);
  for(const actor of [SO,SM]){
   await denied('instructor_inquiry_inbox',actor,{p_instructor_id:instructor});
   await denied('instructor_inquiry_read',actor,{p_inquiry_id:learner});
   await denied('instructor_inquiry_reply',actor,{p_inquiry_id:learner,p_body:'No grant'});
   await denied('instructor_profile_basics_save',actor,{p_instructor_id:instructor,p_payload:{biography:'No grant'}});
  }
  const ended=await decide('end',users.owner,'instructor',keep.revision);
  assert.equal(ended.status,'ended');
  assert.equal(current(),'f');
  const [stored]=await schoolList();
  assert.equal(stored.history.length,ended.revision);
  assert.equal(stored.history.at(-1).action,'end');
  assert.equal(stored.history.at(-1).actor_user_id,users.owner.id);
  // An account managing both listings still cannot consent to its own proposal.
  addMember('school',school,users.owner,'manager');
  const dualProposal=await propose('request',users.owner,ended.revision,['instructor']);
  assert.equal((await reject('approve',users.owner,{p_side:'school',p_revision:dualProposal.revision})).code,'42501');
  const restored=await decide('approve',SO,'school',dualProposal.revision);
  const remove=await propose('invite',SO,restored.revision,['former_instructor','student_trainee']);
  assert.equal(current(),'t');
  const removed=await decide('approve',users.manager,'instructor',remove.revision);
  assert.equal(current(),'f');
  const schoolEnd=await decide('end',SM,'school',removed.revision);
  assert.equal(schoolEnd.status,'ended');
  assert.equal((await schoolList())[0].history.length,schoolEnd.revision);
  const grants=sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and (routine_name like 'school_instructor_relationship_%' or routine_name='school_instructor_is_current_appointment') and grantee in ('PUBLIC','anon')");
  assert.equal(grants,'0');
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and grantee='authenticated' and (routine_name like 'school_instructor_relationship_%' or routine_name='school_instructor_is_current_appointment')"),'8');
  assert.equal(sql("select count(*) from information_schema.role_table_grants where table_schema='public' and table_name in ('school_instructor_relationships','school_instructor_relationship_history') and grantee in ('PUBLIC','anon','authenticated')"),'0');
  assert.equal(sql("select count(*) from pg_class where relname in ('school_instructor_relationships','school_instructor_relationship_history') and relrowsecurity"),'2');
  for(const table of ['school_instructor_relationships','school_instructor_relationship_history']){
   assert.equal((await http(table,jwt(SO))).ok,false);
   assert.equal((await http(table,null)).ok,false);
  }
 },
 async K109(){
  // Every workspace kind returns a non-null entity with its later-patch fields (the replay once passed with a null DJ entity).
  const owner={id:randomUUID(),email:'k109-owner@fixture.example',platform:'user'};
  sql(`insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values(${q(owner.id)},${q(owner.email)},'{"role":"user"}','{"display_name":"K109 Owner"}'); update public.profiles set onboarding_completed_at=now() where id=${q(owner.id)};`);
  const member=(kind,id)=>sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values(${q(kind)},${q(id)},${q(owner.id)},'owner','active');`);
  const djId=sql("insert into public.djs(name,slug,status,city,tagline) values('K109 DJ','dj-k109','active','boston','Loud and kind') returning id;");member('dj',djId);
  const teacher=sql("insert into public.instructors(name,slug,status,city) values('K109 Teacher','k109-teacher','active','boston') returning id;");member('instructor',teacher);
  const venue=sql("insert into public.venues(name,slug,status,city,description,image_url) values('K109 Venue','k109-venue','active','boston','Wood floor','https://img.example/v.jpg') returning id;");member('venue',venue);
  const school=sql("insert into public.schools(name,slug,status,city) values('K109 School','k109-school','active','boston') returning id;");member('school',school);
  const dj=await rpc('entity_workspace',owner,{p_kind:'dj',p_id:djId});
  assert.equal(dj.kind,'dj');assert.equal(dj.role,'owner');assert.ok(dj.entity,'DJ workspace entity is not null');
  assert.equal(dj.entity.id,djId);assert.equal(dj.entity.slug,'dj-k109');assert.equal(dj.entity.tagline,'Loud and kind');
  for(const key of ['specialties','music_links','top_friends','social_links','cover_image_url','music_url'])assert.ok(Object.hasOwn(dj.entity,key),`DJ entity lacks ${key}`);
  const inst=await rpc('entity_workspace',owner,{p_kind:'instructor',p_id:teacher});
  assert.ok(inst.entity,'instructor workspace entity is not null');assert.equal(inst.entity.slug,'k109-teacher');
  assert.deepEqual(inst.entity.specialties,['instructor'],'instructor specialties default');
  const ven=await rpc('entity_workspace',owner,{p_kind:'venue',p_id:venue});
  assert.equal(ven.entity.description,'Wood floor');assert.equal(ven.entity.image_url,'https://img.example/v.jpg');
  const sch=await rpc('entity_workspace',owner,{p_kind:'school',p_id:school});
  assert.equal(sch.entity.slug,'k109-school');assert.ok(Array.isArray(sch.offerings.classes));
  // Access is unchanged: an unrelated member and anon are refused, and the function stays authenticated-only.
  await denied('entity_workspace',users.unrelated,{p_kind:'dj',p_id:djId});
  assert.equal((await http('rpc/entity_workspace',null,{p_kind:'dj',p_id:djId})).ok,false);
  assert.equal(sql("select has_function_privilege('anon','public.entity_workspace(text,uuid)','execute')::text||has_function_privilege('authenticated','public.entity_workspace(text,uuid)','execute')::text"),'falsetrue');
 },
 async K110(){
  // Artist photo framing: an owner saves it, the workspace and the public page read it, bad formats are refused.
  const owner={id:randomUUID(),email:'[EMAIL]',platform:'user'};
  sql(`insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values(${q(owner.id)},${q(owner.email)},'{"role":"user"}','{"display_name":"K110 Owner"}'); update public.profiles set onboarding_completed_at=now() where id=${q(owner.id)};`);
  const id=sql("insert into public.instructors(name,slug,status,city,image_url) values('K110 Artist','k110-artist','active','boston','https://img.example/a.jpg') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(id)},${q(owner.id)},'owner','active');`);
  await rpc('entity_profile_save',owner,{p_kind:'instructor',p_id:id,p_payload:{image_position:'30% 70%'}});
  assert.equal(sql(`select image_position from public.instructors where id=${q(id)};`),'30% 70%');
  const ws=await rpc('entity_workspace',owner,{p_kind:'instructor',p_id:id});
  assert.equal(ws.entity.image_position,'30% 70%','workspace read keeps the framing');
  const detail=await rpc('public_entity_detail',null,{p_kind:'instructor',p_slug:'k110-artist'});
  assert.equal(detail.entity.image_position,'30% 70%','public page can crop the portrait');
  // A malformed position is refused by the check constraint, not stored.
  const bad=await http('rpc/entity_profile_save',jwt(owner),{p_kind:'instructor',p_id:id,p_payload:{image_position:'300% 10%'}});
  assert.equal(bad.status,400,'out-of-range position is rejected');
  assert.equal(sql(`select coalesce(image_position,'centred') from public.instructors where id=${q(id)};`),'30% 70%');
  // Centring clears the value again.
  await rpc('entity_profile_save',owner,{p_kind:'instructor',p_id:id,p_payload:{image_position:''}});
  assert.equal(sql(`select coalesce(image_position,'centred') from public.instructors where id=${q(id)};`),'centred');
 },
 // Session 107 (named K107D: K107 is the school-class case). Per-inquiry delegation.
 async K107D(){
  const member=(k,username)=>{const u={id:randomUUID(),email:`${k}@fixture.example`,platform:'user',username};sql(`insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(${q(u.id)},${q(u.email)},now(),'{"role":"user"}','{"display_name":"K107D"}'); update public.profiles set onboarding_completed_at=now(),username=${q(username)} where id=${q(u.id)};`);return u;};
  const [O,O2,B,D1,D2,R,M,E,S,U,MZ]=['o','o2','b','d1','d2','r','m','e','s','u','mz'].map(k=>member(`k107d-${k}`,`k107d${k}`));
  const listing=(slug,controller,others=[])=>{const id=sql(`insert into public.instructors(name,slug,status,city,controller_user_id) values(${q(`Teacher ${slug}`)},${q(slug)},'active','boston',${q(controller.id)}) returning id;`);
   for(const [u,role] of [[controller,'owner'],...others])sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(id)},${q(u.id)},${q(role)},'active');`);
   sql(`insert into public.instructor_teaching(instructor_id,intake,time_zone) values(${q(id)},'open','America/New_York');`);return id;};
  const X=listing('k107d-x',O,[[M,'manager'],[E,'editor']]),Y=listing('k107d-y',B),Z=listing('k107d-z',MZ);
  const school=sql("insert into public.schools(name,slug,status,city) values('K107D School','k107d-school','active','boston') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('school',${q(school)},${q(S.id)},'manager','active');`);
  const make=(instr,requester,status='new')=>sql(`insert into public.instructor_inquiries(instructor_id,requester_user_id,email_key,requester_name,service,participants,format,status) values(${q(instr)},${q(requester.id)},${q(hash(requester.email))},'Rita Requester','private_lesson',1,'virtual',${q(status)}) returning id;`);
  const [Q1,Q2,Q3]=[1,2,3].map(()=>make(X,R)),Q4=make(X,R,'cancelled'),Q5=make(Y,MZ),Q6=make(X,D2);
  const outputs=[];
  const call=async(name,user,args)=>{const r=await http(`rpc/${name}`,typeof user==='string'?user:user?jwt(user):null,args);outputs.push(JSON.stringify(r.data));return r;};
  const ok=async(name,user,args)=>{const r=await call(name,user,args);assert.ok(r.ok,`${name}: ${JSON.stringify(r.data)}`);return r.data;};
  const fail=async(name,user,args,code)=>{const r=await call(name,user,args);assert.equal(r.ok,false,`${name} should fail`);if(code)assert.equal(r.data?.code,code,`${name}: ${JSON.stringify(r.data)}`);return r.data;};
  const assign=(ids,username,actor=O)=>ok('instructor_inquiry_assign',actor,{p_inquiry_ids:ids,p_username:username});
  const snapshot=()=>sql(`select coalesce(string_agg(inquiry_id||':'||delegate_user_id||':'||coalesce(ended_reason,'-'),'|' order by id),'') from public.instructor_inquiry_assignments`);
  const current=id=>sql(`select coalesce((select delegate_user_id::text from public.instructor_inquiry_assignments where inquiry_id=${q(id)} and ended_at is null),'none')`);
  const notFound=async(user,id)=>{for(const [name,args] of [['instructor_inquiry_read',{p_inquiry_id:id}],['instructor_inquiry_reply',{p_inquiry_id:id,p_body:'Hello'}],['instructor_inquiry_set_status',{p_inquiry_id:id,p_status:'declined'}]]){const d=await fail(name,user,args,'P0002');assert.equal(d.message,'Inquiry not found.');}};
  const listed=async user=>(await ok('my_assigned_inquiries',user,{})).map(x=>x.id).sort();

  // 1. Grants: the table is closed; authenticated executes only the client RPCs.
  for(const tok of [null,jwt(U),jwt(O)])assert.equal((await http('instructor_inquiry_assignments',tok)).ok,false);
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and grantee in ('PUBLIC','anon') and (routine_name like '%instructor_inquir%' or routine_name like 'my_assigned_inquir%')"),'0');
  assert.equal(sql("select string_agg(distinct routine_name,',' order by routine_name) from information_schema.routine_privileges where routine_schema='public' and grantee='authenticated' and (routine_name like '%instructor_inquir%' or routine_name like 'my_assigned_inquir%')"),
   'instructor_inquiry_assign,instructor_inquiry_inbox,instructor_inquiry_read,instructor_inquiry_reply,instructor_inquiry_revoke,instructor_inquiry_set_status,my_assigned_inquiries,my_instructor_inquiries,my_instructor_inquiry,my_instructor_inquiry_cancel,my_instructor_inquiry_reply');
  assert.equal((await http('rpc/instructor_inquiry_assign',null,{p_inquiry_ids:[Q1],p_username:'k107dd1'})).ok,false);

  // 2. O assigns Q1-Q3 to D1 in one call; D1 reaches exactly those.
  assert.deepEqual(await assign([Q1,Q2,Q3],'@K107DD1'),{assigned:3,replaced:0,unchanged:0});
  assert.deepEqual(await listed(D1),[Q1,Q2,Q3].sort());
  const notice=JSON.parse(sql(`select row_to_json(n) from public.instructor_inquiry_notifications n where kind='delegate_assigned' and recipient_id=${q(D1.id)}`));
  assert.equal(notice.facts.count,3);assert.equal(notice.inquiry_id,null);
  assert.deepEqual(Object.keys(notice.facts).sort(),['count','instructor_id','instructor_name','instructor_slug','kind']);
  const claimed=await rpc('instructor_inquiry_notification_claim',service,{p_id:notice.id,p_links:[]});
  assert.equal(claimed.recipient_email,D1.email);assert.equal(claimed.target_type,'delegate');
  for(const id of [Q4,Q5])await notFound(D1,id);

  // 3. D1 reads, replies, accepts and declines; may not complete or cancel; owner-only calls are refused.
  assert.equal((await ok('instructor_inquiry_read',D1,{p_inquiry_id:Q1})).status,'viewed');
  const replied=await ok('instructor_inquiry_reply',D1,{p_inquiry_id:Q1,p_body:'Hi from the team.'});
  assert.equal(replied.status,'responded');assert.equal(replied.messages.at(-1).mine,true);
  assert.equal(sql(`select author_role||'|'||author_user_id from public.instructor_inquiry_messages where inquiry_id=${q(Q1)} order by seq desc limit 1`),`delegate|${D1.id}`);
  assert.equal(sql(`select string_agg(to_status||':'||actor_role,',' order by seq) from public.instructor_inquiry_events where inquiry_id=${q(Q1)}`),'viewed:delegate,responded:delegate');
  assert.equal((await ok('instructor_inquiry_set_status',D1,{p_inquiry_id:Q1,p_status:'accepted'})).status,'accepted');
  for(const s of ['completed','cancelled'])await fail('instructor_inquiry_set_status',D1,{p_inquiry_id:Q1,p_status:s},'55000');
  await ok('instructor_inquiry_reply',D1,{p_inquiry_id:Q2,p_body:'Reply'});
  assert.equal((await ok('instructor_inquiry_set_status',D1,{p_inquiry_id:Q2,p_status:'declined'})).status,'declined');
  const refusals={};
  for(const [k,u] of Object.entries({D1,M,E,S,U})){
   const a=await fail('instructor_inquiry_assign',u,{p_inquiry_ids:[Q3],p_username:'k107dd2'},'42501');
   const v=await fail('instructor_inquiry_revoke',u,{p_inquiry_ids:[Q3]},'42501');
   const i=await fail('instructor_inquiry_inbox',u,{p_instructor_id:X},'P0002');
   refusals[k]=[a.message,v.message,i.message].join('|');}
  assert.equal(new Set(Object.values(refusals)).size,1,'delegate is refused exactly like M, E, S and U');

  // 4. Whole-call rejections change nothing.
  const before=snapshot();
  assert.equal((await fail('instructor_inquiry_assign',O,{p_inquiry_ids:[Q3,Q4],p_username:'k107dd2'},'55000')).code,'55000');
  const foreign=await fail('instructor_inquiry_assign',O,{p_inquiry_ids:[Q3,Q5],p_username:'k107dd2'},'42501');
  const unknown=await fail('instructor_inquiry_assign',O,{p_inquiry_ids:[Q3,randomUUID()],p_username:'k107dd2'},'42501');
  assert.equal(foreign.message,unknown.message);
  await fail('instructor_inquiry_revoke',O,{p_inquiry_ids:[Q3,Q5]},'42501');
  await fail('instructor_inquiry_assign',O,{p_inquiry_ids:[Q3,Q6],p_username:'k107dd2'},'22023');
  for(const ids of [[],Array.from({length:51},()=>randomUUID())]){await fail('instructor_inquiry_assign',O,{p_inquiry_ids:ids,p_username:'k107dd2'},'22023');await fail('instructor_inquiry_revoke',O,{p_inquiry_ids:ids},'22023');}
  // A second owner is never eligible (the extra owner is removed again: provider notices need a sole owner).
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(X)},${q(O2.id)},'owner','active');`);
  for(const name of ['k107do','k107do2','nobody-here'])await fail('instructor_inquiry_assign',O,{p_inquiry_ids:[Q3],p_username:name},'22023');
  sql(`delete from public.entity_members where entity_kind='instructor' and entity_id=${q(X)} and user_id=${q(O2.id)};`);
  assert.equal(snapshot(),before,'rejected calls changed nothing');
  assert.deepEqual(await assign([Q3,Q3],'k107dd1'),{assigned:0,replaced:0,unchanged:1});

  // 12a. A student reply after assignment notifies the delegate, not the owner.
  await ok('my_instructor_inquiry_reply',R,{p_inquiry_id:Q1,p_body:'Great, thank you.'});
  const replyNotice=sql(`select id from public.instructor_inquiry_notifications where inquiry_id=${q(Q1)} and kind='provider_reply' and status='pending'`);
  const recipient=()=>JSON.parse(sql(`select coalesce(public.instructor_inquiry_notification_recipient(${q(replyNotice)}),'null'::jsonb)`));
  assert.deepEqual([recipient().user_id,recipient().target_type],[D1.id,'delegate']);

  // 5. Reassigning Q1 to D2 replaces D1 in the same statement.
  assert.deepEqual(await assign([Q1],'k107dd2'),{assigned:1,replaced:1,unchanged:0});
  assert.equal(sql(`select string_agg(delegate_user_id||':'||coalesce(ended_reason,'current'),',' order by assigned_at) from public.instructor_inquiry_assignments where inquiry_id=${q(Q1)}`),`${D1.id}:replaced,${D2.id}:current`);
  await notFound(D1,Q1);const missing=randomUUID();await notFound(D1,missing);
  assert.ok(!(await listed(D1)).includes(Q1));
  assert.equal((await ok('instructor_inquiry_read',D2,{p_inquiry_id:Q1})).id,Q1);
  assert.deepEqual(await assign([Q1],'k107dd2'),{assigned:0,replaced:0,unchanged:1});
  assert.equal(recipient().user_id,D2.id,'pending reply notice now goes to D2');
  assert.equal(sql(`select count(*) from public.instructor_inquiry_notifications where kind='delegate_assigned' and recipient_id=${q(D2.id)}`),'1');

  // 6. Revoke.
  assert.equal(await ok('instructor_inquiry_revoke',O,{p_inquiry_ids:[Q2]}),1);
  assert.equal(sql(`select ended_reason from public.instructor_inquiry_assignments where inquiry_id=${q(Q2)}`),'revoked');
  await notFound(D1,Q2);
  assert.equal(await ok('instructor_inquiry_revoke',O,{p_inquiry_ids:[Q4]}),0);

  // 7. One current row per inquiry; concurrent assigns leave exactly one.
  assert.throws(()=>sql(`insert into public.instructor_inquiry_assignments(inquiry_id,delegate_user_id,assigned_by) values(${q(Q1)},${q(D1.id)},${q(O.id)});`),/instructor_inquiry_assignments_current_idx/);
  const race=await Promise.all([http('rpc/instructor_inquiry_assign',jwt(O),{p_inquiry_ids:[Q3],p_username:'k107dd2'}),http('rpc/instructor_inquiry_assign',jwt(O),{p_inquiry_ids:[Q3],p_username:'k107dd1'})]);
  assert.ok(race.every(r=>r.ok),JSON.stringify(race.map(r=>r.data)));
  assert.equal(sql(`select count(*) from public.instructor_inquiry_assignments where inquiry_id=${q(Q3)} and ended_at is null`),'1');
  assert.equal(sql(`select count(*) from public.instructor_inquiry_assignments where inquiry_id=${q(Q3)} and ended_at is not null and ended_reason<>'replaced'`),'0');
  assert.equal(sql("select count(*) from (select inquiry_id from public.instructor_inquiry_assignments where ended_at is null group by inquiry_id having count(*)>1) x"),'0');

  // 8. A revoke or reassign holding the row wins over a delegate reply that starts during it.
  const held=(statement)=>new Promise((yes,no)=>{const p=spawn(join(bin,'psql'),['-X','-qAt','-v','ON_ERROR_STOP=1'],{env:pgEnv});let err='';p.stderr.on('data',d=>err+=d);p.on('close',c=>c===0?yes():no(Error(err)));
   p.stdin.end(`begin; select set_config('request.jwt.claims',${q(JSON.stringify({sub:O.id,role:'authenticated'}))},true); ${statement}; select pg_sleep(2); commit;`);});
  for(const [label,statement,expectReason] of [['revoke',id=>`select public.instructor_inquiry_revoke(array[${q(id)}]::uuid[])`,'revoked'],['reassign',id=>`select public.instructor_inquiry_assign(array[${q(id)}]::uuid[],'k107dd2')`,'replaced']]){
   const Qr=make(X,R);await assign([Qr],'k107dd1');
   const holding=held(statement(Qr));await new Promise(r=>setTimeout(r,500));
   const reply=await http('rpc/instructor_inquiry_reply',jwt(D1),{p_inquiry_id:Qr,p_body:`Racing ${label}`});await holding;
   assert.equal(reply.ok,false,label);assert.equal(reply.data.code,'P0002',label);
   assert.equal(sql(`select count(*) from public.instructor_inquiry_messages where inquiry_id=${q(Qr)} and author_user_id=${q(D1.id)}`),'0',label);
   assert.equal(sql(`select ended_reason from public.instructor_inquiry_assignments where inquiry_id=${q(Qr)} and delegate_user_id=${q(D1.id)}`),expectReason);}

  // 10. History and labels: only the owner sees who acted.
  const ownerView=await ok('instructor_inquiry_read',O,{p_inquiry_id:Q1});
  assert.equal(ownerView.assignee.username,'k107dd2');
  assert.deepEqual(ownerView.assignment_history.map(h=>[h.delegate,h.assigned_by,h.ended_by,h.ended_reason]),[['k107dd1','k107do','k107do','replaced'],['k107dd2','k107do',null,null]]);
  const teamMessage=ownerView.messages.find(m=>m.role==='delegate');
  assert.equal(teamMessage.replied_by,'k107dd1');assert.equal(teamMessage.mine,false);assert.equal(teamMessage.author,'Teacher k107d-x');
  const studentView=await ok('my_instructor_inquiry',R,{p_inquiry_id:Q1});
  const d2View=await ok('instructor_inquiry_read',D2,{p_inquiry_id:Q1});
  for(const view of [studentView,d2View]){
   for(const key of ['assignee','assignment_history'])assert.equal(Object.hasOwn(view,key),false);
   assert.ok(!JSON.stringify(view).includes('k107dd1'),'no other delegate username');
   const m=view.messages.find(x=>x.role==='delegate');assert.equal(m.author,'Teacher k107d-x team');assert.equal(Object.hasOwn(m,'replied_by')&&m.replied_by!==null,false);}
  const inboxRows=await ok('instructor_inquiry_inbox',O,{p_instructor_id:X,p_assigned:true});
  assert.ok(inboxRows.every(r=>r.assignee));assert.ok(inboxRows.some(r=>r.id===Q1&&r.assignee.username==='k107dd2'));
  assert.ok((await ok('instructor_inquiry_inbox',O,{p_instructor_id:X,p_assigned:false})).every(r=>r.assignee===null));
  assert.ok(sql(`select count(*) from public.audit_logs where action in ('instructor_inquiry.assigned','instructor_inquiry.revoked') and entity_id=${q(X)}`)>0);

  // 12b. Notices follow authority.
  const d1Pending=()=>sql(`select id from public.instructor_inquiry_notifications where kind='delegate_assigned' and recipient_id=${q(D1.id)} and status='pending' order by created_at desc limit 1`);
  const allowed=id=>sql(`select public.instructor_inquiry_notification_allowed(${q(id)})`);
  const Qn=make(X,R);await assign([Qn],'k107dd1');const pendingD1=d1Pending();assert.equal(allowed(pendingD1),'t');
  const d1Rows=sql(`select string_agg(quote_literal(inquiry_id),',') from public.instructor_inquiry_assignments a join public.instructor_inquiries q on q.id=a.inquiry_id where a.delegate_user_id=${q(D1.id)} and a.ended_at is null and q.instructor_id=${q(X)}`);
  await ok('instructor_inquiry_revoke',O,{p_inquiry_ids:d1Rows.split(',').map(x=>x.replaceAll("'",''))});
  assert.equal(allowed(pendingD1),'f','pending notice to a former delegate is suppressed');
  await ok('instructor_inquiry_revoke',O,{p_inquiry_ids:[Q1]});
  assert.deepEqual([recipient().user_id,recipient().target_type],[O.id,'provider'],'after revoke the reply notice goes to the owner');

  // 13. Multi-role member: owner of Z, delegate on one X inquiry, requester on Q5. No call mixes them.
  const Qz=make(Z,R),Qm=make(X,R);await assign([Qm],'k107dmz');
  assert.deepEqual((await ok('instructor_inquiry_inbox',MZ,{p_instructor_id:Z})).map(x=>x.id),[Qz]);
  await fail('instructor_inquiry_inbox',MZ,{p_instructor_id:X},'P0002');
  assert.deepEqual(await listed(MZ),[Qm]);
  assert.deepEqual((await ok('my_instructor_inquiries',MZ,{})).map(x=>x.id),[Q5]);
  await notFound(MZ,Q5);
  await fail('my_instructor_inquiry',MZ,{p_inquiry_id:Qm},'P0002');
  await fail('instructor_inquiry_assign',MZ,{p_inquiry_ids:[Qm],p_username:'k107dd2'},'42501');
  assert.equal((await ok('instructor_inquiry_read',MZ,{p_inquiry_id:Qm})).id,Qm);

  // 9. Ending authority ends the grant; restoring the condition does not revive it.
  for(const [label,end,restore] of [
   ['controller',`update public.instructors set controller_user_id=null where id=${q(X)}`,`update public.instructors set controller_user_id=${q(O.id)} where id=${q(X)}`],
   ['membership',`update public.entity_members set status='removed' where entity_kind='instructor' and entity_id=${q(X)} and user_id=${q(O.id)}`,`update public.entity_members set status='active' where entity_kind='instructor' and entity_id=${q(X)} and user_id=${q(O.id)}`],
   // The team guard normally forbids archiving a staffed listing; bypass it to prove the grant ends on archive alone.
   ['archive',`alter table public.instructors disable trigger instructors_block_archive_with_team; update public.instructors set status='archived' where id=${q(X)}; alter table public.instructors enable trigger instructors_block_archive_with_team`,`update public.instructors set status='active' where id=${q(X)}`],
   ['deactivate',`update public.profiles set status='suspended' where id=${q(D1.id)}`,`update public.profiles set status='active' where id=${q(D1.id)}`]]){
   const Qa=make(X,R);await assign([Qa],'k107dd1');assert.equal((await ok('instructor_inquiry_read',D1,{p_inquiry_id:Qa})).id,Qa);
   sql(end+';');await notFound(D1,Qa);
   sql(restore+';');await notFound(D1,Qa);assert.equal(current(Qa),'none',label);
   assert.equal(sql(`select ended_reason from public.instructor_inquiry_assignments where inquiry_id=${q(Qa)}`),'authority_ended',label);
   await assign([Qa],'k107dd1');assert.equal((await ok('instructor_inquiry_read',D1,{p_inquiry_id:Qa})).id,Qa,`${label}: explicit reassignment restores access`);}

  // 11. No email address in any output.
  assert.ok(outputs.every(o=>!o.includes('@fixture')),'no email address in RPC output');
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
  try{sql(await readFile(join(root,'supabase/migrations',name),'utf8'));}catch(e){throw Error(`Migration failed: ${name}`,{cause:e});}
 }
 if(integrityObservations){
  console.log(sql(await readFile(join(root,'scripts/integrity/database-observations.sql'),'utf8')));
 } else {
  sql(await readFile(join(root,'scripts/artist-rsvp-acceptance/verify.sql'),'utf8'));
  const config=join(temp,'postgrest.conf');await writeFile(config,`db-uri = "postgresql://authenticator@127.0.0.1:${pgPort}/postgres"\ndb-schemas = "public"\ndb-anon-role = "anon"\ndb-extra-search-path = "public,extensions"\njwt-secret = "${secret}"\nserver-host = "127.0.0.1"\nserver-port = ${apiPort}\n`);
  const api=spawn('postgrest',[config],{stdio:['ignore','ignore','pipe']});children.push(api);let apiLog='';api.stderr.on('data',x=>apiLog+=x);let ready=false;for(let i=0;i<100;i++){try{const r=await fetch(`http://127.0.0.1:${apiPort}/`);if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,50));}assert.ok(ready,apiLog);
  await fixtures();
  if(serve)await browserStack();
  for(const id of caseId==='all'?cases:[caseId]){await checks[id]();console.log(`${id} PASS`);}
 }
}catch(error){console.error(error);process.exitCode=1;}finally{await cleanup();}
