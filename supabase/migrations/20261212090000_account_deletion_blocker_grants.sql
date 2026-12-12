-- Session 401: pin the account deletion blocker to the service role.
--
-- The function answers "does this account still own persisted history?" and
-- was intended to be server-only from 20260829235959. That migration revoked
-- PUBLIC, but an explicit anon/authenticated grant from an earlier definition
-- survives CREATE OR REPLACE and REVOKE ... FROM PUBLIC. A verified local
-- database still let anon and authenticated execute it, which turns the
-- blocker into an existence oracle for a user id or email.
--
-- Reversible and idempotent: only the execute privilege changes, no body,
-- data or signature. The Edge Function calls it with a service-role client.
begin;

revoke all on function public.account_deletion_blocker(uuid, text) from public;
revoke all on function public.account_deletion_blocker(uuid, text) from anon;
revoke all on function public.account_deletion_blocker(uuid, text) from authenticated;
grant execute on function public.account_deletion_blocker(uuid, text) to service_role;

comment on function public.account_deletion_blocker(uuid, text) is
  'Service-only deletion dependency check. Returns a blocker category, never row data. Not executable by anon or authenticated.';

notify pgrst, 'reload schema';

commit;
