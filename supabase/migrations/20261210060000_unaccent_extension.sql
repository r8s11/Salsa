-- Create the unaccent extension for text normalization (city/school name slugs).

begin;

create extension if not exists unaccent with schema extensions;

commit;
