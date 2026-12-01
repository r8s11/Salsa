-- Run against a disposable migrated database. All fixtures roll back.
\set ON_ERROR_STOP on
begin;
create function pg_temp.actor(uid uuid, platform text default 'user') returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated','app_metadata',jsonb_build_object('role',platform))::text,true)::text;
$$;
do $$
declare dj uuid:=gen_random_uuid(); claimant uuid:=gen_random_uuid(); admin_u uuid:=gen_random_uuid(); competitor uuid:=gen_random_uuid(); claim uuid; competing uuid; info jsonb; preset text;
begin
 insert into auth.users(id,email,email_confirmed_at) select id,id||'@private.example',now() from unnest(array[claimant,admin_u,competitor]) id;
 update public.profiles set onboarding_completed_at=now() where id=any(array[claimant,admin_u,competitor]);
 insert into public.djs(id,name,slug,city,status) values(dj,'Directory identity',dj::text,'boston','active');
 perform pg_temp.actor(claimant);
 set local role authenticated;
 begin perform public.entity_claim_submit('dj',dj,'self',' '); raise exception 'Blank claim accepted'; exception when invalid_parameter_value then null; end;
 claim:=public.entity_claim_submit('dj',dj,'self','Contact our published booking desk.');
 begin perform public.entity_claim_submit('dj',dj,'self','Second request'); raise exception 'Duplicate claim accepted'; exception when unique_violation then null; end;
 begin perform public.entity_profile_save('dj',dj,'{"display_name":"Too early"}'); raise exception 'Pending user could edit'; exception when insufficient_privilege then null; end;
 begin perform public.admin_review_entity_claim(claim,true,'I approve'); raise exception 'Claimant approved self'; exception when insufficient_privilege then null; end;
 perform pg_temp.actor(competitor); competing:=public.entity_claim_submit('dj',dj,'manager','Contact the venue.');
 perform pg_temp.actor(admin_u,'admin');
 begin perform public.admin_review_entity_claim(claim,true,' '); raise exception 'No verification'; exception when invalid_parameter_value then null; end;
 perform public.admin_review_entity_claim(claim,true,'Confirmed with the established agent.');
 begin perform public.admin_review_entity_claim(competing,true,'Checked'); raise exception 'Competing owner accepted'; exception when check_violation then null; end;
 perform public.admin_review_entity_claim(competing,false,'Already owned');
 perform pg_temp.actor(claimant);
 begin perform public.entity_member_add('dj',dj,competitor||'@private.example','owner'); raise exception 'Transfer allowed'; exception when insufficient_privilege then null; end;
 begin perform public.entity_member_update('dj',dj,claimant,'manager',false); raise exception 'Owner demoted'; exception when insufficient_privilege then null; end;
 begin perform public.entity_profile_save('dj',dj,'{"image_url":"https://untrusted.example/photo.jpg"}'); raise exception 'Unprocessed media accepted'; exception when invalid_parameter_value then null; end;
 perform public.dj_photo_authorize(dj);
 foreach preset in array array['original','underground','classic-vinyl','neon-nights','golden-era'] loop
   perform public.entity_profile_save('dj',dj,jsonb_build_object('theme',preset,'display_name','Stage identity','booking_email','bookings@example.test','personal_status','Playing Friday','top_friends','[]'::jsonb));
   info:=public.public_entity_detail('dj',dj::text);
   if info->'dj_profile'->>'theme' is distinct from preset or info->'entity'->>'name' is distinct from 'Directory identity' or info->'dj_profile'->>'display_name' is distinct from 'Stage identity' or info->'dj_profile'->>'booking_email' is distinct from 'bookings@example.test' or info::text like '%@private.example%' then raise exception 'Public projection mismatch'; end if;
 end loop;
 begin perform public.entity_profile_save('dj',dj,'{"theme":"body{display:none}"}'); raise exception 'Arbitrary theme accepted'; exception when check_violation then null; end;
 begin perform public.entity_profile_save('dj',dj,'{"display_name":"Not committed","top_friends":[{"position":8}]}'); raise exception 'Invalid picks saved'; exception when invalid_parameter_value then null; end;
 if public.entity_workspace('dj',dj)->'entity'->>'display_name' is distinct from 'Stage identity' then raise exception 'Partial edit persisted'; end if;
 perform public.entity_profile_save('dj',dj,'{"booking_email":""}');
 if public.public_entity_detail('dj',dj::text)->'dj_profile' ? 'booking_email' then raise exception 'Cleared contact published'; end if;
 perform pg_temp.actor(admin_u,'admin'); perform public.admin_revoke_dj_owner(dj,claimant,'Affiliation ended');
 perform pg_temp.actor(claimant);
 begin perform public.entity_profile_save('dj',dj,'{"personal_status":"Revoked"}'); raise exception 'Revoked owner saved'; exception when insufficient_privilege then null; end;
 begin perform public.dj_photo_authorize(dj); raise exception 'Revoked owner uploaded'; exception when insufficient_privilege then null; end;
 reset role;
 if (select count(*) from public.audit_logs where target_id=dj and action in ('entity_claim.approved','entity_claim.rejected','dj_owner.revoked') and actor_id=admin_u) <> 3 then raise exception 'Ownership audit incomplete'; end if;
end $$;
rollback;
