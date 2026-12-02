-- OPERATOR-ONLY. Not a migration. Default invocation changes nothing.
-- After separate deployment authorization, live ingress proof and verified sender/quota:
-- psql ... -v activate=true -f supabase/manual/dj-notification-email-scheduler.sql
-- Vault: dj_notification_worker_url (full HTTPS endpoint), dj_notification_scheduler_secret
-- (same >=32-character secret as DJ_NOTIFICATION_SCHEDULER_SECRET in the worker environment).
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
  if not exists(select 1 from vault.decrypted_secrets where name='dj_notification_worker_url' and decrypted_secret ~ '^https://[^[:space:]]+/functions/v1/dj-notification-emails$')
   or not exists(select 1 from vault.decrypted_secrets where name='dj_notification_scheduler_secret' and length(decrypted_secret)>=32) then
   raise exception 'DJ notification scheduler secrets unavailable';
  end if;
  if to_regprocedure('public.dj_notification_emails_due(integer)') is null then raise exception 'DJ notification email migration unavailable'; end if;
 end $$;
 select cron.schedule('dj-notification-emails','* * * * *',$job$
  select net.http_post(
   url:=(select decrypted_secret from vault.decrypted_secrets where name='dj_notification_worker_url'),
   headers:=jsonb_build_object('Content-Type','application/json','x-dj-notification-scheduler-secret',(select decrypted_secret from vault.decrypted_secrets where name='dj_notification_scheduler_secret')),
   body:='{}'::jsonb,timeout_milliseconds:=60000
  );
 $job$);
 commit;
\else
 \echo 'DJ notification email scheduler unchanged. Separate authorization, ingress and delivery verification required.'
\endif
-- Authorized rollback: SELECT cron.unschedule('dj-notification-emails');
-- Keep outbox rows and idempotency keys. Emails not sent within 23 hours of the follow or comment are marked exhausted, never sent late.
