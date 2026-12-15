-- schools.metro_slug follows a metro rename (session 437).
--
-- Every other reference to metros.slug has ON UPDATE CASCADE, so a corrected
-- or merged metro slug follows to its dependents. schools.metro_slug was
-- created without it (20261119202419), and the Texas split migration had to
-- detach and reattach schools by hand because of that. This replaces the
-- constraint with the same rule the rest of the schema uses, in one
-- transaction, so a rename (admin_metro_rename) cannot fail halfway.

begin;

alter table public.schools drop constraint if exists schools_metro_slug_fkey;
alter table public.schools
  add constraint schools_metro_slug_fkey
  foreign key (metro_slug) references public.metros (slug)
  on update cascade;

notify pgrst, 'reload schema';
commit;
