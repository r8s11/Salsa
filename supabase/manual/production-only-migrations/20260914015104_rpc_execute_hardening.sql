-- Production-only history row 20260914015104 (rpc_execute_hardening), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: none; this change exists only in production.
-- Statements as recorded by production (1). Archive only: do not run.

revoke execute on function public.guard_event_attendee_immutable_columns() from anon, authenticated, public;
revoke execute on function public.guard_event_check_in_immutable_columns() from anon, authenticated, public;
revoke execute on function public.guard_submitter_submission_update() from anon, authenticated, public;
revoke execute on function public.normalize_authenticated_submission_email() from anon, authenticated, public;
revoke execute on function public.set_updated_at() from anon, authenticated, public;
revoke execute on function public.set_username_normalized() from anon, authenticated, public;
