-- Production-only history row 20260914014737 (function_search_path_hardening), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: none; this change exists only in production.
-- Statements as recorded by production (1). Archive only: do not run.

alter function public.slugify(text) set search_path = pg_catalog;
alter function public.category_of(text, text) set search_path = pg_catalog;
