-- 20261210070000 added p_school, p_specialty and p_language to
-- public_instructor_search. A changed argument list is a new function identity,
-- so PostgreSQL kept the previous 13-argument version beside the new one.
-- PostgREST then cannot choose a candidate when a request omits the added
-- parameters (PGRST203 "Could not choose the best candidate function"), which
-- breaks the directory search for every caller.
--
-- The current function keeps defaults for the added parameters, so the older
-- signature is redundant. Drop it; the grants on the current signature stay.
begin;

drop function if exists public.public_instructor_search(
  text, text, text, text, text, text, text, boolean, date, time, text, integer, integer
);

notify pgrst, 'reload schema';

commit;
