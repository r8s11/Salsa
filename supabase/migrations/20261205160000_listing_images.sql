begin;

-- Listing images outlive the staff account that chose them. Use immutable keys
-- outside the owner's profile-media folder so replacements cannot break old URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-images', 'listing-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Active administrators can upload listing images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'listing-images'
  and public.is_admin()
  and public.account_is_active(auth.uid())
  and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
);

commit;
