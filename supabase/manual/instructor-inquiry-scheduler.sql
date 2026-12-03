-- OPERATOR-ONLY. Not a migration. Default invocation changes nothing.
-- Requires separate deployment authorization and verified sender/quota.
-- Vault: instructor_inquiry_worker_url, instructor_inquiry_scheduler_secret (>=32 chars).
\set ON_ERROR_STOP on
\if :{?activate}
\else
 \set activate false
\endif
\if :activate
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
do $$
begin
 if not exists(select 1 from vault.decrypted_secrets where name='instructor_inquiry_worker_url' and decrypted_secret ~ '^https://[^[:space:]]+/functions/v1/instructor-inquiry-notifications$')
    or not exists(select 1 from vault.decrypted_secrets where name='instructor_inquiry_scheduler_secret' and length(decrypted_secret)>=32) then
  raise exception 'Instructor inquiry scheduler secrets unavailable';
 end if;
 if to_regprocedure('public.instructor_inquiry_notifications_due(integer)') is null then raise exception 'Instructor inquiry notification migration unavailable'; end if;
end $$;
select cron.schedule('instructor-inquiry-notifications','* * * * *',$job$
 select net.http_post(
  url:=(select decrypted_secret from vault.decrypted_secrets where name='instructor_inquiry_worker_url'),
  headers:=jsonb_build_object('Content-Type','application/json','x-instructor-inquiry-scheduler-secret',(select decrypted_secret from vault.decrypted_secrets where name='instructor_inquiry_scheduler_secret')),
  body:='{}'::jsonb,timeout_milliseconds:=60000
 );
$job$);
commit;
\else
 \echo 'Instructor inquiry notification scheduler unchanged. Separate authorization and delivery verification required.'
\endif
-- Authorized rollback: SELECT cron.unschedule('instructor-inquiry-notifications');