-- Production-only history row 20260914014916 (anon_table_grant_hardening), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: none; this change exists only in production.
-- Statements as recorded by production (1). Archive only: do not run.

revoke select on table public.event_import_batches from anon;
revoke select on table public.event_submission_email_attempts from anon;
revoke select on table public.founder_request_notification_attempts from anon;
revoke select on table public.organizer_members from anon;
revoke select on table public.organizer_requests from anon;
revoke select on table public.organizers from anon;
revoke select on table public.platform_settings from anon;
