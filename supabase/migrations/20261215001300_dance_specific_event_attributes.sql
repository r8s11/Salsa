-- Dance-specific event attributes (session 504).
--
-- The taxonomy already has Dance Styles and level attributes (Beginner-Friendly,
-- Intermediate, Advanced), but "Salsa" alone does not say On1 or On2, and
-- "Bachata" does not say Dominican. These are separate dance_style terms, so a
-- tag, filter and search use one shared vocabulary instead of free text.
--
-- Idempotent: the slug is unique, so re-running adds nothing.

insert into public.taxonomy_terms (category, name, slug, display_order, status, description)
values
  ('dance_style', 'Salsa On1', 'salsa-on1', 8, 'active', 'Salsa danced on the first beat (LA style)'),
  ('dance_style', 'Salsa On2', 'salsa-on2', 9, 'active', 'Salsa danced on the second beat (New York style)'),
  ('dance_style', 'Dominican Bachata', 'dominican-bachata', 10, 'active', 'Bachata danced in the Dominican style')
on conflict (slug) do nothing;

notify pgrst, 'reload schema';
