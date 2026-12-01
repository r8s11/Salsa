-- Production-only history row 20260914014927 (service_only_rpc_hardening), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: none; this change exists only in production.
-- Statements as recorded by production (1). Archive only: do not run.

revoke execute on function public.account_deletion_blocker(uuid, text) from anon, authenticated, public;
grant execute on function public.account_deletion_blocker(uuid, text) to service_role;
