import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

/**
 * Booking and access checks K104-K107D. They run against the disposable local
 * stack the runner builds, so every helper they need arrives in `ctx`.
 */
export function createAdvancedChecks(ctx) {
 const { sql, q, hash, rpc, http, service, base, create, submit, roster, update,
  remove, denied, users, artist, otherArtist, organizer, ack, jwt, bin, pgEnv } = ctx;
 return {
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
async K125(){
  // Session 125: three labels, three sources, nothing inferred between them.
  const {owner,manager,unrelated,admin}=users;
  const read=(slugs,user=null)=>rpc('instructor_trust_labels',user,{p_slugs:slugs});
  const one=async(slug,user=null)=>(await read([slug],user))[0];
  const ana=sql("insert into public.instructors(name,slug,status,city) values('K125 Ana','k125-ana','active','boston') returning id;");
  const bo=sql("insert into public.instructors(name,slug,status,city) values('K125 Bo','k125-bo','active','boston') returning id;");
  const member=(id,role)=>sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(id)},${q(owner.id)},${q(role)},'active');`);
  member(ana,'owner');member(bo,'owner');
  // A manager's membership on the listing is control of the page but not ownership.
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(bo)},${q(manager.id)},'manager','active');`);
  sql(`insert into public.instructor_training_entries(instructor_id,kind,title,source,year_to,position) values(${q(ana)},'certification','K125 Certificate','K125 Studio',2024,0);`);
  const school=sql("insert into public.schools(name,slug,status,city) values('K125 School','k125-school','active','boston') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('school',${q(school)},${q(manager.id)},'manager','active');`);
  let revision=0;
  const link=(status,roles=[])=>{
   revision++;
   const list=roles.length?`array[${roles.map(r=>q(r)).join(',')}]::text[]`:"'{}'::text[]";
   // The table's own checks tie a pending state to its proposer; the projection only reads status and roles.
   const pending=status==='requested_by_instructor'||status==='invited_by_school';
   const proposal=pending?`${list},${q(status==='requested_by_instructor'?'instructor':'school')},${q(owner.id)}`:'null,null,null';
   sql(`insert into public.school_instructor_relationships(school_id,instructor_id,status,roles,proposed_roles,proposed_by_side,proposed_by_user_id,revision,updated_at) values(${q(school)},${q(ana)},${q(status)},${list},${proposal},${revision},now()) on conflict (school_id,instructor_id) do update set status=excluded.status,roles=excluded.roles,proposed_roles=excluded.proposed_roles,proposed_by_side=excluded.proposed_by_side,proposed_by_user_id=excluded.proposed_by_user_id,revision=excluded.revision,updated_at=excluded.updated_at;`);
  };

  // 1. An owned profile with no appointment shows control and its stated training only.
  const owned=await one('k125-ana');
  assert.equal(owned.control.state,'owned');
  assert.equal(owned.affiliation,undefined);
  assert.equal(owned.credential.state,'stated');
  assert.equal(owned.credential.count,1);
  assert.match(owned.credential.label,/stated by the instructor/i);
  assert.ok(!/verified/i.test(owned.credential.label));
  assert.match(owned.credential.explanation,/not verified/i);
  assert.equal(Object.hasOwn(owned.control,'count'),false);

  // 2. A manager alone is not control, and the unrelated member reads the same public labels.
  assert.equal((await one('k125-bo')).control.state,'owned');
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(bo)},${q(unrelated.id)},'manager','active');`);
  assert.deepEqual(await read(['k125-ana'],unrelated),await read(['k125-ana'],admin));
  assert.deepEqual(await read(['k125-ana'],null),await read(['k125-ana'],owner));

  // 3. Only a confirmed teaching appointment counts; every other state and role does not.
  for(const [status,roles] of [['requested_by_instructor',[]],['invited_by_school',[]],['declined',[]],['ended',[]],['confirmed',['founder']],['confirmed',['guest_instructor']],['confirmed',['former_instructor']],['confirmed',['collaborator']],['confirmed',['student_trainee']]]){
   link(status,roles);
   assert.equal((await one('k125-ana')).affiliation,undefined,`${status} ${roles.join('+')}`);
  }
  sql(`delete from public.school_instructor_relationships where school_id=${q(school)} and instructor_id=${q(ana)};`);revision=0;
  link('confirmed',['instructor']);
  const affiliated=await one('k125-ana');
  assert.equal(affiliated.affiliation.state,'confirmed');
  assert.equal(affiliated.affiliation.count,1);
  assert.equal(affiliated.control.state,'owned');

  // 4. Ending from the school side drops the label at once; history stays.
  await rpc('school_instructor_relationship_end',manager,{p_school_id:school,p_instructor_id:ana,p_side:'school',p_revision:revision});
  assert.equal((await one('k125-ana')).affiliation,undefined);
  assert.equal(sql(`select action from public.school_instructor_relationship_history where school_id=${q(school)} and instructor_id=${q(ana)} order by revision desc limit 1`),'end');
  assert.equal((await one('k125-ana')).control.state,'owned');

  // 5. Revoking control removes that label and leaves the credential as stated.
  sql(`update public.entity_members set status='removed' where entity_kind='instructor' and entity_id=${q(ana)} and user_id=${q(owner.id)};`);
  const revoked=await one('k125-ana');
  assert.equal(revoked.control,undefined);
  assert.equal(revoked.credential.state,'stated');

  // 6. No writer can set affiliation or a verified credential: the projection is stable and read-only.
  assert.equal(sql("select provolatile from pg_proc where proname='instructor_trust_labels'"),'s');
  // The harness also grants service_role; the public read needs anon and authenticated, never PUBLIC.
  assert.equal(sql("select string_agg(grantee::text,',' order by grantee) from information_schema.routine_privileges where routine_schema='public' and routine_name='instructor_trust_labels' and grantee in ('anon','authenticated')"),'anon,authenticated');
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and routine_name='instructor_trust_labels' and grantee='PUBLIC'"),'0');
  assert.equal(sql("select count(*) from information_schema.columns where table_name='instructor_training_entries' and column_name in ('verified','verified_at')"),'0');
  assert.equal(sql("select count(*) from information_schema.columns where table_name='instructor_profiles' and column_name like '%verified%'"),'0');
  for(const table of ['entity_members','entity_claims','school_instructor_relationships','instructor_training_entries']){
   for(const token of [null,jwt(unrelated)])assert.equal((await http(table,token)).ok,false,table);
  }

  // 7. Input and output bounds; one row per public slug, unknown slugs absent.
  const bad=async(args,code='22023')=>{const r=await http('rpc/instructor_trust_labels',null,args);assert.equal(r.ok,false,JSON.stringify(args).slice(0,60));assert.equal(r.data.code,code);};
  await bad({p_slugs:null});
  await bad({p_slugs:['ok',null]});
  await bad({p_slugs:Array.from({length:61},(_,i)=>`k125-${i}`)});
  assert.deepEqual(await read([]),[]);
  assert.deepEqual(await read(['k125-unknown']),[]);
  assert.equal((await read(['k125-ana','k125-ana','k125-bo'])).length,2);
 },
async K101(){
  // Session 114: the confirmed roster on both sides, and school-owned offers read live.
  const {manager,unrelated,admin}=users;
  const roster=(kind,slug,user=null)=>rpc('entity_roster',user,{p_kind:kind,p_slug:slug});
  const offers=(slug,user=null)=>rpc('instructor_school_offers',user,{p_slug:slug});
  const a=sql("insert into public.instructors(name,slug,status,city) values('K101 Ana','k101-ana','active','boston') returning id;");
  const b=sql("insert into public.instructors(name,slug,status,city) values('K101 Bo','k101-bo','active','boston') returning id;");
  const school=sql("insert into public.schools(name,slug,status,city) values('K101 School','k101-school','active','boston') returning id;");
  sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('school',${q(school)},${q(manager.id)},'manager','active');`);
  const revs={};
  const link=(instructor,status,roles=[])=>{
   revs[instructor]=(revs[instructor]??0)+1;
   const list=roles.length?`array[${roles.map(r=>q(r)).join(',')}]::text[]`:"'{}'::text[]";
   const pending=status==='requested_by_instructor'||status==='invited_by_school';
   const proposal=pending?`${list},${q(status==='requested_by_instructor'?'instructor':'school')},${q(manager.id)}`:'null,null,null';
   sql(`insert into public.school_instructor_relationships(school_id,instructor_id,status,roles,proposed_roles,proposed_by_side,proposed_by_user_id,revision,updated_at) values(${q(school)},${q(instructor)},${q(status)},${list},${proposal},${revs[instructor]},now()) on conflict (school_id,instructor_id) do update set status=excluded.status,roles=excluded.roles,proposed_roles=excluded.proposed_roles,proposed_by_side=excluded.proposed_by_side,proposed_by_user_id=excluded.proposed_by_user_id,revision=excluded.revision,updated_at=excluded.updated_at;`);
   return revs[instructor];
  };

  // 1. No link yet: both sides are empty, and an unknown or archived listing is absent.
  assert.deepEqual((await roster('school','k101-school')).items,[]);
  assert.deepEqual((await roster('instructor','k101-ana')).items,[]);
  assert.equal(await roster('school','k101-missing'),null);

  // 2. No non-qualifying state or role ever enters the roster.
  for(const [status,roles] of [['requested_by_instructor',[]],['invited_by_school',[]],['declined',[]],['ended',[]],['confirmed',['founder']],['confirmed',['guest_instructor']],['confirmed',['former_instructor']],['confirmed',['student_trainee']],['confirmed',['collaborator']]]){
   link(a,status,roles);
   assert.deepEqual((await roster('school','k101-school')).items,[],`${status} ${roles.join('+')}`);
   assert.deepEqual((await roster('instructor','k101-ana')).items,[],`${status} ${roles.join('+')}`);
  }

  // 3. A confirmed instructor appears on both sides; a guest-confirmed one does not.
  const revision=link(a,'confirmed',['instructor']);
  link(b,'confirmed',['guest_instructor']);
  const schoolRoster=await roster('school','k101-school');
  assert.deepEqual(schoolRoster.items.map(i=>i.slug),['k101-ana']);
  assert.equal(schoolRoster.items[0].name,'K101 Ana');
  assert.deepEqual((await roster('instructor','k101-ana')).items.map(s=>s.slug),['k101-school']);
  assert.deepEqual((await roster('instructor','k101-bo')).items,[]);
  // The public read is identical for an unrelated member and an admin.
  assert.deepEqual(await roster('school','k101-school',unrelated),schoolRoster);
  assert.deepEqual(await roster('school','k101-school',admin),schoolRoster);

  // 4. School offers appear only for a confirmed appointment and name their school.
  const klass=sql(`insert into public.school_classes(school_id,title,weekday,start_time,duration_minutes,instructor_id,drop_in_cents) values(${q(school)},'K101 On2',2,'18:30',60,${q(a)},2500) returning id;`);
  const privateOffer=sql(`insert into public.school_private_offers(school_id,title,duration_minutes,price_cents,instructor_id) values(${q(school)},'K101 Private',45,4000,${q(a)}) returning id;`);
  sql(`insert into public.school_private_offers(school_id,title,duration_minutes,price_cents,instructor_name) values(${q(school)},'K101 Named only',60,3000,'K101 Ana');`);
  sql(`insert into public.school_classes(school_id,title,weekday,start_time,duration_minutes,instructor_id) values(${q(school)},'K101 Guest class',3,'19:00',60,${q(b)});`);
  let items=await offers('k101-ana');
  assert.deepEqual(items.map(i=>[i.kind,i.title,i.school.slug]),[['class','K101 On2','k101-school'],['private','K101 Private','k101-school']]);
  assert.equal(items[0].start_time,'18:30');assert.equal(items[0].price_cents,2500);assert.equal(items[1].duration_minutes,45);
  assert.ok(!JSON.stringify(items).includes('K101 Guest class'),'another instructor\'s class is absent');
  assert.ok(!JSON.stringify(items).includes('K101 Named only'),'a free-text name never matches');
  assert.deepEqual(await offers('k101-bo'),[],'guest appointment owns no school offer');

  // 5. Pausing the source removes it, restoring brings it back: read live, never copied.
  sql(`update public.school_classes set status='paused' where id=${q(klass)};`);
  assert.deepEqual((await offers('k101-ana')).map(i=>i.title),['K101 Private']);
  sql(`update public.school_classes set status='active' where id=${q(klass)};`);
  assert.equal((await offers('k101-ana')).length,2);
  sql(`update public.school_classes set title='K101 On2 advanced' where id=${q(klass)};`);
  assert.equal((await offers('k101-ana')).find(i=>i.id===klass).title,'K101 On2 advanced');

  // 6. Ending the appointment removes school, instructor and offers at once; history stays.
  await rpc('school_instructor_relationship_end',manager,{p_school_id:school,p_instructor_id:a,p_side:'school',p_revision:revision});
  assert.deepEqual((await roster('school','k101-school')).items,[]);
  assert.deepEqual((await roster('instructor','k101-ana')).items,[]);
  assert.deepEqual(await offers('k101-ana'),[]);
  assert.equal(sql(`select action from public.school_instructor_relationship_history where school_id=${q(school)} and instructor_id=${q(a)} order by revision desc limit 1`),'end');

  // 7. Public fields only, no table access, no extra grants.
  assert.ok(!JSON.stringify(schoolRoster).includes('@'),'no email address in the public ref');
  for(const table of ['school_instructor_relationships','school_instructor_relationship_history','school_classes','school_private_offers']){
   for(const token of [null,jwt(unrelated)])assert.equal((await http(table,token)).ok,false,table);
  }
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and routine_name in ('entity_roster','instructor_school_offers') and grantee='PUBLIC'"),'0');
  assert.equal(sql("select count(*) from information_schema.routine_privileges where routine_schema='public' and routine_name in ('entity_roster','instructor_school_offers') and grantee in ('anon','authenticated')"),'4');
  assert.equal(sql("select provolatile from pg_proc where proname='entity_roster'"),'s');

  // 8. Input bounds.
  const bad=async(name,args,code='22023')=>{const r=await http(`rpc/${name}`,null,args);assert.equal(r.ok,false,JSON.stringify(args));assert.equal(r.data.code,code);};
  await bad('entity_roster',{p_kind:'venue',p_slug:'k101-school'});
  await bad('entity_roster',{p_kind:'school',p_slug:null});
  await bad('entity_roster',{p_kind:'school',p_slug:'x'.repeat(201)});
  await bad('instructor_school_offers',{p_slug:'x'.repeat(201)});
  assert.equal(await offers('k101-missing'),null);

  // 9. An archived school leaves both reads (its team is emptied first; the guard blocks archiving a staffed listing).
  sql(`update public.entity_members set status='removed' where entity_kind='school' and entity_id=${q(school)};`);
  sql(`update public.schools set status='archived' where id=${q(school)};`);
  assert.equal(sql(`select count(*) from public.schools where id=${q(school)} and status='active'`),'0');
  assert.deepEqual((await roster('school','k101-school'))?.items ?? [],[]);
  assert.deepEqual((await offers('k101-ana')) ?? [],[]);
 },
async K123(){
  // Session 135: rehearse Roosevelt's in-place mapping on a disposable copy.
  const {owner,unrelated,admin}=users;
  const pilotUuid='ec410901-a00d-47e6-b246-c02e8344cbfd';
  const slug='roosevelt-segura';
  const seed=(id,s=slug)=>{
   sql(`insert into public.instructors(id,name,slug,status,city,state_region,country,organization,image_url,controller_user_id) values(${q(id)},'Roosevelt Segura',${q(s)},'active','new-york-city','NY','US','SalsaSegura','https://media.example/roosevelt.jpg',${q(owner.id)});`);
   sql(`insert into public.instructor_profiles(instructor_id) values(${q(id)});`);
   sql(`insert into public.entity_members(entity_kind,entity_id,user_id,member_role,status) values('instructor',${q(id)},${q(owner.id)},'owner','active');`);
   sql(`insert into public.artists(name,slug,roles,status,instructor_id,image_url) values('Roosevelt Segura',${q(`${s}-artist`)},array['dance_performer'],'active',${q(id)},'https://media.example/roosevelt.jpg');`);
  };
  // Only the mapping's own fields: timestamps and actor columns are not facts.
  const snapshotSql=id=>`select jsonb_build_object(
    'instructor',(select jsonb_build_object('name',i.name,'slug',i.slug,'status',i.status,'city',i.city,'state_region',i.state_region,'country',i.country,'organization',i.organization,'image_url',i.image_url,'website',i.website,'instagram',i.instagram,'controller_user_id',i.controller_user_id) from public.instructors i where i.id=${q(id)}),
    'profile',(select jsonb_build_object('introduction',p.introduction,'biography',p.biography,'philosophy',p.philosophy,'years_dancing',p.years_dancing,'years_teaching',p.years_teaching,'levels',to_jsonb(p.levels),'primary_metro_slug',p.primary_metro_slug) from public.instructor_profiles p where p.instructor_id=${q(id)}),
    'styles',(select coalesce(jsonb_agg(t.slug order by t.slug),'[]'::jsonb) from public.instructor_profile_styles s join public.taxonomy_terms t on t.id=s.term_id where s.instructor_id=${q(id)}),
    'training',(select coalesce(jsonb_agg(jsonb_build_object('kind',e.kind,'title',e.title,'source',e.source) order by e.position),'[]'::jsonb) from public.instructor_training_entries e where e.instructor_id=${q(id)}),
    'offers',(select coalesce(jsonb_agg(jsonb_build_object('service',o.service,'audience',o.audience,'delivery',o.delivery,'price_cents',o.price_cents,'price_currency',o.price_currency,'price_unit',o.price_unit) order by o.service),'[]'::jsonb) from public.instructor_offers o where o.instructor_id=${q(id)}),
    'members',(select coalesce(jsonb_agg(jsonb_build_object('user_id',m.user_id,'role',m.member_role,'status',m.status) order by m.user_id),'[]'::jsonb) from public.entity_members m where m.entity_kind='instructor' and m.entity_id=${q(id)}),
    'artist',(select coalesce(jsonb_agg(jsonb_build_object('slug',a.slug,'image_url',a.image_url,'roles',a.roles) order by a.slug),'[]'::jsonb) from public.artists a where a.instructor_id=${q(id)}),
    'credits',(select count(*) from public.event_instructors c where c.instructor_id=${q(id)}),
    'relationships',(select count(*) from public.school_instructor_relationships r where r.instructor_id=${q(id)}));`;
  const snapshot=id=>sql(snapshotSql(id));
  const map=(id,s=slug)=>rpc('instructor_pilot_mapping',service,{p_instructor_id:id,p_slug:s});
  // The live procedure writes only what the diff reports, and merges the groups
  // that replace their whole list so nothing existing is dropped.
  const apply=async(id,diff)=>{
   const basics={},selections={},training=[],offers=[],styles=[];
   for(const c of diff.conflicts)if(c.group==='basics')basics[c.field]=c.current;
   for(const c of diff.changes){
    if(c.group==='basics')basics[c.field]=c.desired;
    else if(c.group==='levels')selections.levels=c.desired;
    else if(c.group==='metro')selections.primary_metro_slug=c.desired;
    else if(c.group==='styles')styles.push(c.term_id);
    else if(c.group==='training')training.push(c.desired);
    else if(c.group==='offers')offers.push(c.desired);
   }
   if(Object.keys(basics).length)await rpc('instructor_profile_basics_save',owner,{p_instructor_id:id,p_payload:basics});
   if(styles.length)selections.style_ids=[...(diff.current.style_ids??[]),...styles];
   if(Object.keys(selections).length)await rpc('instructor_profile_selections_save',owner,{p_instructor_id:id,p_payload:selections});
   if(training.length)await rpc('instructor_profile_training_save',owner,{p_instructor_id:id,p_entries:[...(diff.current.training??[]),...training]});
   for(const payload of offers)await rpc('instructor_offer_save',owner,{p_instructor_id:id,p_offer_id:null,p_payload:payload});
  };
  const undo=id=>`delete from public.instructor_offers where instructor_id=${q(id)}; delete from public.instructor_training_entries where instructor_id=${q(id)}; delete from public.instructor_profile_styles where instructor_id=${q(id)}; update public.instructor_profiles set introduction=null, biography=null, philosophy=null, levels='{}'::text[], primary_metro_slug=null where instructor_id=${q(id)};`;

  seed(pilotUuid);
  const H0=snapshot(pilotUuid);

  // 1. A mismatched UUID, a mismatched slug or a missing argument reads nothing and changes nothing.
  for(const args of [{p_instructor_id:randomUUID(),p_slug:slug},{p_instructor_id:pilotUuid,p_slug:'someone-else'},{p_instructor_id:null,p_slug:slug},{p_instructor_id:pilotUuid,p_slug:null}]){
   assert.equal((await rpc('instructor_pilot_mapping',service,args)).status,'refused',JSON.stringify(args).slice(0,80));
  }
  assert.equal(snapshot(pilotUuid),H0,'a refused run writes nothing');
  assert.equal(sql(`select count(*) from public.instructors where slug=${q(slug)}`),'1','a refused run never creates a listing');

  // 2. The dry run names the mapping, shows what it leaves alone and invents nothing.
  let diff=await map(pilotUuid);
  assert.equal(diff.status,'ready');
  assert.deepEqual(diff.conflicts,[]);
  assert.equal(diff.instructor.slug,slug);
  assert.deepEqual(diff.mapping.levels,['beginner']);
  assert.deepEqual(diff.mapping.styles.map(t=>t.slug),['salsa','bachata']);
  assert.equal(diff.mapping.primary_metro_slug,'new-york-city');
  assert.equal(diff.mapping.years_dancing,null);
  assert.equal(diff.mapping.years_teaching,null);
  assert.deepEqual(diff.mapping.not_stored.style_substyles,['Salsa On1','Salsa On2','Dominican bachata'],'substyles have no term, so prose keeps them');
  assert.equal(diff.mapping.not_stored.booking_preference,'SalsaSegura');
  assert.equal(diff.preserved.image_url,true);
  assert.equal(diff.preserved.controller_user_id,true);
  assert.equal(diff.preserved.active_members,1);
  assert.equal(diff.preserved.artist_link,true);
  assert.equal(diff.preserved.instructor_credit_rows,0);
  assert.equal(diff.preserved.intake,'off','a booking preference is not an activation');
  const groups=[...new Set(diff.changes.map(c=>c.group))].sort();
  assert.deepEqual(groups,['basics','levels','metro','offers','styles','training']);
  assert.equal(diff.changes.filter(c=>c.group==='basics').length,3);
  assert.equal(diff.changes.filter(c=>c.group==='offers').length,5);
  assert.equal(diff.changes.filter(c=>c.group==='training').length,3);
  assert.ok(!diff.changes.some(c=>c.field==='years_dancing'||c.field==='years_teaching'),'never writes an exact duration');
  const offerChanges=diff.changes.filter(c=>c.group==='offers').map(c=>c.desired);
  assert.deepEqual(offerChanges.map(o=>o.service).sort(),['corporate_event','group_class','private_lesson','wedding_preparation','workshop']);
  assert.ok(offerChanges.every(o=>o.price_cents===null&&o.price_currency===null&&o.price_unit===null),'no invented price');
  assert.equal(snapshot(pilotUuid),H0,'the dry run is read-only');

  // 3. Apply the reported changes, then the same mapping reports nothing left to do.
  await apply(pilotUuid,diff);
  const H1=snapshot(pilotUuid);
  assert.notEqual(H1,H0);
  diff=await map(pilotUuid);
  assert.equal(diff.status,'unchanged',JSON.stringify(diff.changes));
  assert.deepEqual(diff.changes,[],'second run changes nothing');
  assert.deepEqual(diff.conflicts,[]);
  await apply(pilotUuid,diff);
  assert.equal(snapshot(pilotUuid),H1,'an empty diff writes nothing');

  // 4. The undo list restores the original row inside a rolled-back transaction.
  assert.equal(sql(`begin; ${undo(pilotUuid)} ${snapshotSql(pilotUuid)} rollback;`),H0,'the undo list is complete');
  assert.equal(snapshot(pilotUuid),H1,'the rollback rehearsal leaves the applied state');

  // 5. The public profile shows only supported facts; rosters stay unchanged.
  const profile=await rpc('public_instructor_profile',null,{p_slug:slug});
  assert.deepEqual(profile.levels,['beginner']);
  assert.deepEqual(profile.styles.map(s=>s.slug),['salsa','bachata']);
  assert.equal(profile.listed_by_instructor,true);
  assert.match(profile.biography,/more than ten years/);
  assert.match(profile.biography,/Salsa On1/);
  assert.match(profile.biography,/Kuwait/);
  assert.match(profile.biography,/occasionally assist/i);
  for(const absent of ['years_dancing','years_teaching','languages','certifications']){
   assert.equal(Object.hasOwn(profile,absent),false,`${absent} stays absent`);
  }
  assert.ok(!JSON.stringify(profile).includes('price'),'no price on the profile');
  const teaching=await rpc('public_instructor_teaching',null,{p_slug:slug});
  assert.equal(teaching.intake,'off');
  assert.deepEqual(teaching.hours,[]);
  assert.equal(teaching.offers.length,5);
  assert.ok(teaching.offers.every(o=>o.price_cents===null&&o.price_currency===null&&o.price_unit===null));
  assert.deepEqual((await rpc('entity_roster',null,{p_kind:'instructor',p_slug:slug})).items,[],'no affiliation is inferred');
  assert.equal(snapshot(pilotUuid),H1,'the public reads write nothing');

  // 6. Existing prose conflicts are shown with both values and never overwritten.
  const conflictId=randomUUID(), conflictSlug='roosevelt-segura-conflict';
  seed(conflictId,conflictSlug);
  sql(`update public.instructor_profiles set philosophy='Keep this original paragraph.', years_dancing=12 where instructor_id=${q(conflictId)};`);
  const conflictDiff=await map(conflictId,conflictSlug);
  assert.equal(conflictDiff.status,'conflict');
  const prose=conflictDiff.conflicts.find(c=>c.field==='philosophy');
  assert.equal(prose.current,'Keep this original paragraph.');
  assert.match(prose.desired,/Enjoy the process/);
  assert.equal(conflictDiff.conflicts.find(c=>c.field==='years_dancing').current,12);
  const conflated=snapshot(conflictId);
  await apply(conflictId,conflictDiff);
  assert.equal(sql(`select philosophy from public.instructor_profiles where instructor_id=${q(conflictId)}`),'Keep this original paragraph.');
  assert.equal(sql(`select years_dancing from public.instructor_profiles where instructor_id=${q(conflictId)}`),'12');
  assert.equal(sql(`select biography from public.instructor_profiles where instructor_id=${q(conflictId)}`)!=='',true,'the other prose is still filled');
  assert.notEqual(snapshot(conflictId),conflated);
  const settled=await map(conflictId,conflictSlug);
  assert.deepEqual(settled.conflicts.map(c=>c.field).sort(),['philosophy','years_dancing'],'the owner decision stays open');

  // 7. Read-only, service-role only, no new table or client grant.
  assert.equal(sql("select provolatile from pg_proc where proname='instructor_pilot_mapping'"),'s');
  assert.equal(sql("select string_agg(grantee::text,',' order by grantee) from information_schema.routine_privileges where routine_schema='public' and routine_name='instructor_pilot_mapping' and grantee in ('anon','authenticated','service_role')"),'service_role');
  for(const token of [null,jwt(unrelated),jwt(admin),jwt(owner)]){
   assert.equal((await http('rpc/instructor_pilot_mapping',token,{p_instructor_id:pilotUuid,p_slug:slug})).ok,false,'no signed-in reader');
  }
 },
 };
}
