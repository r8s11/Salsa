-- Production-only history row 20260914014904 (storage_policy_hardening), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: none; this change exists only in production.
-- Statements as recorded by production (1). Archive only: do not run.

alter policy "Public can read event flyers"
on storage.objects
to public
using (
  bucket_id = 'event-flyers'
  and storage.allow_any_operation(array['object.get_authenticated_info', 'object.get_authenticated'])
);
