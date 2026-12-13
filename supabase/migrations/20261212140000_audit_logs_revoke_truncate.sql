-- Session 402: audit trail is append-only for client roles.
--
-- Closes the measured gap A-1: TRUNCATE bypasses RLS, so a table-level
-- TRUNCATE grant let any signed-in member erase the whole audit trail.
-- INSERT/UPDATE/DELETE were already refused by RLS (no write policy);
-- this removes the remaining destructive grant from client roles.
--
-- Rollback:
--   grant truncate on public.audit_logs to anon, authenticated;

revoke truncate on public.audit_logs from anon, authenticated;

notify pgrst, 'reload schema';
