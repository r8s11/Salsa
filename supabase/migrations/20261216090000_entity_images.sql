begin;

-- Entity profile photos are uploaded by the people who manage the listing,
-- not pasted as URLs. One bucket, content-addressed keys so a replacement
-- never breaks a page that still shows the old URL.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('entity-images', 'entity-images', true, 5242880, array['image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Public pages show these images, so anonymous reads are explicit (the
-- bucket is public, but an explicit SELECT policy keeps older Storage
-- policy sets from answering 403 on the public object URLs).
grant select on storage.objects to anon, authenticated;

drop policy if exists "Public can read entity images" on storage.objects;
create policy "Public can read entity images"
on storage.objects for select
to public
using (bucket_id = 'entity-images');

-- Upload is the same authority that edits the profile: an active owner,
-- manager or editor of the listing named in the first path segment
-- (`<kind>/<id>/<folder>/<uuid>.webp`). entity_workspace_role already
-- resolves admin, membership and archived listings.
drop policy if exists "Listing managers insert entity images" on storage.objects;
create policy "Listing managers insert entity images"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'entity-images'
  and public.account_is_active(auth.uid())
  and coalesce(public.entity_workspace_role(
    (storage.foldername(name))[1],
    case
      when (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
      then ((storage.foldername(name))[2])::uuid
      else null
    end
  ), '') in ('admin', 'owner', 'manager', 'editor')
);

commit;
