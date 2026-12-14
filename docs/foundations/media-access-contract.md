# Media access

## Purpose

State how an image is uploaded, stored and read. Use it before you add a bucket, a
path rule or an image field.

## Scope

Covers storage buckets and object policies, and the image columns that point at
them. It does not cover image styling; see `DESIGN.md`.

## Rules

1. Each purpose has its own bucket with a size limit and a MIME allow list. Do not
   add an unbounded bucket.
2. A public bucket is readable by anyone who has the object URL. Treat a public
   image as published. Do not put a private fact in a public bucket path.
3. A bucket with no public listing policy must stay that way when object names
   would reveal private IDs. The itinerary bucket comment states this reason.
4. Write access is a policy on `storage.objects`, not a UI rule. A bucket that only
   a trusted processor writes to has a restrictive insert policy for other roles.
5. Replacement must not break an old URL. Use a new path for a replacement image.
6. Store the object path, not a signed URL, unless the row also stores the expiry.
7. Re-encoding is a separate step. Do not assume an upload is re-encoded before it
   is public.
8. An image shows a person only with the consent that the surrounding purpose
   needs. See [consent-and-revocation.md](consent-and-revocation.md).

### Known buckets

| Bucket | Public | Limit | Types | Note |
| --- | --- | --- | --- | --- |
| `listing-images` | Yes | 5 MiB | JPEG, PNG, WebP | Replacement uses a new folder |
| `instructor-photos` | Yes | 4 MiB | JPEG | — |
| `dj-photos` | Yes | 4 MiB | JPEG | Only the trusted processor writes; readers get re-encoded JPEGs |
| `event-flyers` | Objects served publicly | Not recorded here | Not recorded here | Object policies in the upload migration |
| Itinerary images | Not listed | Not recorded here | Not recorded here | No public listing policy |

## Existing implementation references

| Topic | Source |
| --- | --- |
| Listing images | `20261205160000_listing_images.sql` |
| Instructor photos | `20261205120000_instructor_profile_media.sql` |
| DJ photos | `20261201020000_dj_profile_phase2.sql:98` |
| Profile media | `20260918000000_profile_media.sql` |
| Event flyer upload | `20260919201305_public_event_flyer_uploads.sql` |
| Itinerary poster storage | `20261103120000_weekly_itineraries.sql:579` |
| Multiple flyers per event | `docs/operations/events-and-geography.md` → **Multiple flyers per event** |
| Upload UI | `src/features/submit-event/hooks/useSubmitEventForm.ts` |
| Storage acceptance script | `scripts/storage-acceptance/verify.mjs` |

## Verification status

Bucket rows and policies in the four named migrations were read on 2026-12-12.
The event flyer and itinerary bucket definitions were only partly read. No upload
was performed.

## Related sessions

409 owns this contract. Consumers: 142, 208, 217, 409, 413, 414.

## Ownership

Session 409. A new bucket adds a row to the table above.



## Rights and access contract

Each media class names its bucket or field, its validator, who may upload, who may
publish, and what rights each actor holds. Rights are per purpose, not per account.
Entity ownership of a listing does not by itself grant publication rights to every
photograph associated with it.

### Media classes

| Media class | Bucket / field | Validator | Upload authority | Publish authority |
|---|---|---|---|---|
| Event flyer | `event-flyers` bucket | `validateEventFlyer` | Event submitter or editor via client Supabase call | Public once stored; no separate approval gate |
| Member avatar / cover | `profile-media` bucket | `validateProfileImage` | Profile owner via client Supabase call | Public when `public_profile` enabled on the member profile |
| Listing image | `listing-images` bucket | `validateEventFlyer` | Entity owner, manager or editor via client Supabase call | Public on the listing's public page |
| DJ photo | `dj-photos` bucket | `cleanJpeg` (Edge function) | DJ owner only, via `dj_photo_authorize` RPC | Public on the DJ page |
| Instructor photo | `instructor-photos` bucket | `cleanJpeg` (Edge function) | Instructor owner or manager via `instructor_photo_authorize` RPC | Public on the instructor page |

### Authority trace per upload path

**Event flyer** (`src/features/events/api/eventFlyers.ts`, `event-flyers` bucket):
- Upload is a client-side Supabase Storage call from the submit page.
- Validation: `validateEventFlyer` checks MIME type (JPEG/PNG/WebP) and 5 MiB limit before upload.
- Path: `${ownerId}/${eventId}/${uuid}.${ext}` — no entity ownership check in client code; storage RLS is the server boundary.
- Negative cases: invalid MIME, oversized file, traversal in path, wrong-origin URL all refused before or at storage.
- Multi-upload is all-or-nothing: a failed upload removes already-stored flyers from that call.

**Member avatar / cover** (`src/features/account/api/profileMedia.ts`, `profile-media` bucket):
- Upload is a client-side Supabase Storage call from the profile editor.
- Validation: `validateProfileImage` checks MIME and 5 MiB limit; `normalizeToWebp` re-encodes to WebP at target geometry.
- Path: stable `${ownerId}/avatar.webp` or `${ownerId}/cover.webp`; replacement overwrites (upsert), no history kept.
- Cache busting: every fresh upload URL carries `?v=<millis>`; stored URL is plain public URL plus version query.
- Negative cases: non-image file, traversal, wrong bucket path all refused.
- Publish gate: media is public by bucket policy; visibility on the member page is controlled by `public_profile`.

**Listing image** (`src/features/admin/entities/api/entitiesRepo.ts`, `listing-images` bucket):
- Upload is a client-side Supabase Storage call from the admin entity editor.
- Validation: `validateEventFlyer` (same validator as event flyers) checks MIME and 5 MiB limit.
- Path: random `${uuid}.${ext}` — no stable path, no entity ID in the path.
- Authority: relies on storage RLS; client code performs no entity ownership check before upload.
- Negative cases: invalid MIME, oversized file refused at validation or storage.

**DJ photo** (`supabase/functions/dj-profile-photo/index.ts`, `dj-photos` bucket):
- Upload is an Edge Function call with `x-dj-id` and `x-photo-slot` headers and a Bearer JWT.
- Authorization: `dj_photo_authorize` RPC (`SECURITY DEFINER`) calls `entity_workspace_require('dj', p_id, array['owner'])` — only the DJ owner may authorize.
- JWT is forwarded to Supabase; on success, the function uses the service role key to write to storage.
- Validation: JPEG only, `cleanJpeg` re-encodes, `photoHash` names the object `${id}/${slot}/${hash}.jpg`.
- Negative cases: missing auth (401), invalid ID/slot (400), not authorized (403), wrong content type (415), unreadable/oversized (422).
- Registered in `dj_processed_photos` table with dedup preference.

**Instructor photo** (`supabase/functions/instructor-profile-photo/index.ts`, `instructor-photos` bucket):
- Upload is an Edge Function call with `x-instructor-id` and `x-photo-slot` headers and a Bearer JWT.
- Authorization: `instructor_photo_authorize` RPC (`SECURITY DEFINER`) calls `entity_workspace_require('instructor', p_id, array['owner', 'manager'])` — owner or manager may authorize.
- Same storage write pattern as DJ photo using the service role key.
- Validation: JPEG only, `cleanJpeg`, hash-based path `${id}/${slot}/${hash}.jpg`.
- Negative cases: same pattern as DJ photo, with "Only the instructor owner or a manager can upload photos." for 403.

### Rights distinction

| Actor | Right | Basis | Limit |
|---|---|---|---|
| Uploader | Upload and replace their own media | Client call or Edge Function authorization | Bucket limits, MIME allow list, server RLS |
| Person depicted | No upload right; may request removal | Consent per purpose ([consent-and-revocation.md](#)) | No universal consent column; silence is not consent |
| Attribution | Named where the UI displays credit | Existing entity display rules | Not a separate media rights claim |
| Reuse authority | Republish within the same listing context | Entity owner or manager for listing media; DJ owner for DJ photos; member for profile media | Cross-entity reuse is not implied by ownership |
| Publication authority | Make media publicly visible | Bucket is public; page-level visibility switch controls display | Entity ownership alone does not grant publication rights to every photograph |

Unknown rights: if rights evidence does not exist for an image class, mark it "unknown rights" and list the decision needed. Do not assert permission that the repository cannot show.

### Revocation

| Stage | What is removed | What remains | Gate |
|---|---|---|---|
| Private staging | Staged object before publication | Nothing published yet | Uploader or authorized role |
| Publication | Public display on the entity page | Object remains in bucket; cached copies may persist | Entity owner or manager; member for profile media |
| Placement removal | Media removed from a listing/event placement | Object may remain in bucket; bucket-level deletion is separate | Entity owner or manager |
| Asset deletion | Object removed from bucket | Cached copies and CDN edge copies cannot be recalled | Owner of the media class; admin for platform-level removal |
| Account deletion | Account's media objects per retention rules | Objects needed for event history or credit records per retention | Deletion request passes blockers ([consent-and-revocation.md](#)) |

Removal states what is deleted and what remains cached or copied. No new bucket, CDN or media table is introduced.

### Negative authorization cases

- Unauthenticated request to DJ or instructor photo Edge Function: 401 "Sign in to upload."
- Unrelated user (not DJ owner/instructor owner or manager): 403 from the authorize RPC.
- Stale JWT claim after role demotion: the JWT claim is not re-checked against `profiles.role`; a demoted moderator retains reviewer RLS until token refresh ([authorization-contract.md](#) A3).
- Revoked DJ owner: `admin_revoke_dj_owner()` removes the role; the next request is refused ([authorization-contract.md](#) rule 3).
- Removed or archived membership: takes effect on the next request; never comes back by itself ([authorization-contract.md](#) rule 3).
- Traversal or wrong-origin URL in `parseEventFlyerPath` / `parseProfileMediaPath`: returns null, no delete issued.
- Invalid MIME or oversized file: refused at validation before any storage call.

## History and ownership

Session 398: authorization contract. Session 401: consent. Session 409: this rights and access contract. Session 421: data architecture (media asset, variant, placement, album responsibilities).

Consumers: 142, 208, 217, 409, 413, 414. Coordinate shared-file ownership with sessions 421, 422 and 426.




## Media data contract

### Canonical originals and derived variants

Each media class has one canonical original object in its bucket. Derived variants
(independent crops, thumbnails, re-encodings) are named by their source original
plus a variant suffix, never by a new independent identity. A variant references
its original by storage path; an original never references a variant.

### Placements

A placement is a reference from an entity (event, series, school, venue, instructor,
DJ, organizer, member profile) to a media object, with a slot (e.g. `image_url`,
`logo_url`, `cover`, `portrait`, `flyer`) and an optional display order. One media
object may have multiple placements across entities; one placement references one
media object. Placements do not copy or move the object.

### Albums

An album is a named, ordered collection of media objects owned by one entity.
Album membership is a placement with `slot = 'album'` plus an album name and order.
An object may belong to multiple albums; removing an object from an album does not
delete the object.

### Attribution

Attribution is stored with the placement, not the object: `attributed_to` names the
person or entity to credit, and `attribution_url` optionally links to a source.
Attribution does not confer reuse rights; see rights distinction in §Rights and
access contract.

### Independent crops

Independent crops are variants with their own crop geometry (sx, sy, sw, sh) derived
from one original. Each crop is stored as a separate object path with the variant
suffix; the original is never modified or deleted when a crop is added or removed.

### Historical event and series associations

Media placed on an event or series keeps its association even after the event
passes or the series is archived. Historical placements are not removed when the
listing changes status; they remain as read-only references. A placement on a
cancelled or archived event is marked `historical` but the object is retained.

### Reference integrity

A placement references its media object by storage path. If the object is deleted
from the bucket, all placements referencing it become dangling and must be resolved
before deletion (placement removal first, then asset deletion). A placement may not
reference an object in a different bucket.

### Removal versus deletion

| Action | What happens to the object | What happens to placements | Reversible |
|---|---|---|---|
| Placement removal | Object remains in bucket | Placement row removed; object unlinked from that entity/slot | Yes — re-place by path |
| Asset deletion | Object removed from bucket | All referencing placements become dangling; must be removed first | No — object is gone |
| Replacement | New object at a new path; old path retained | Old placements still reference the old path | No new placement needed for old path |

### Legacy-field compatibility

Existing `image_url` and `logo_url` columns on `schools`, `venues`, `instructors`,
`djs` and `artists` tables remain the canonical media references for those
entities. No new column is added. A legacy field value is a storage path in the
corresponding bucket; it is treated as a placement with `slot = 'image_url'`
or `slot = 'logo_url'`.

### Reversible migration boundaries

No migration is introduced in this session. Any future migration that adds media
tables or columns must be reversible: down migration removes the new schema
without touching existing `image_url`/`logo_url` data, bucket objects, or
placement rows. Migration boundaries are at the bucket level; no cross-bucket
migration is assumed.

### Unknown data responsibilities

If a data responsibility (owner, lifecycle, integrity rule, compatibility, rollback
path) cannot be verified from existing source, mark it "unknown" and list the
session that owns the decision. Do not assert a contract the repository cannot
show.




## Storage and delivery contract

### Storage stages and boundaries

| Stage | Boundary | What it does | Safe failure behavior |
|---|---|---|---|
| Client validation | Browser, before any storage call | MIME type, file size, dimensions via `validateEventFlyer` / `validateProfileImage` | Invalid input rejected before upload; user-facing error message |
| Upload | Supabase Storage bucket insert | Object written to bucket path; public URL generated | Failed upload aborts; multi-upload is all-or-nothing (already-stored objects removed) |
| Re-encoding | Edge Function or client canvas | JPEG/PNG/WebP → WebP; crop geometry applied | Re-encoding failure returns 422 "Unreadable or oversized photo" |
| Storage persistence | Supabase Storage bucket | Object stored at path; replication per bucket policy | Write failure returns 502; no partial state |
| Public delivery | Public bucket object URL | Anyone with URL can read; CDN edge caching | URL remains valid; replacement uses new path (rule 5) |
| Invalidation | Cache-bust query param (`?v=`) | New version forces fetch of replacement | Old cached copies may persist until TTL expiry |
| Orphan cleanup | Client-side `removeEventFlyerByPath` / `removeProfileMediaByPath` | Object removed from bucket on failed save or explicit remove | Path validated (no traversal, no wrong origin) before delete |

### Type/content validation

- Event flyers: JPEG/PNG/WebP, ≤5 MiB (`validateEventFlyer`)
- Member avatar/cover: JPEG/PNG/WebP, ≤5 MiB (`validateProfileImage`), re-encoded to WebP
- DJ photos: JPEG only, ≤4 MiB (`cleanJpeg` in Edge Function)
- Instructor photos: JPEG only, ≤4 MiB (`cleanJpeg` in Edge Function)
- Metadata: EXIF not stripped; EXIF handling unverified
- Orientation: not explicitly handled; `createImageBitmap` applies `imageOrientation: "from-image"` during normalization

### Optimized variants and compression

- Profile media normalized to WebP at 85% quality (`canvas.toBlob(resolve, "image/webp", 0.85)`)
- Avatar: 512×512 center-crop or custom crop geometry
- Cover: 1600×600 center-crop
- DJ/instructor photos: re-encoded JPEG via `cleanJpeg`, hash-based dedupe path `${id}/${slot}/${hash}.jpg`
- Variants are separate objects; original not modified when variant added or removed

### Caching and protected invalidation

- Profile media URLs carry cache-bust `?v=<millis>` on every fresh upload
- Stored URL is plain public URL plus version query; version param is not stored in the row
- Public buckets are readable by anyone with the object URL; treat public image as published
- No public listing policy on buckets where object names would reveal private IDs (itinerary bucket)
- Invalidation: new path for replacement (rule 5); old URL remains valid until object is deleted
- Cached copies and CDN edge copies cannot be recalled after asset deletion

### Upload retry/recovery

- Multi-upload (`uploadEventFlyers`): all-or-nothing; on failure, already-stored flyers removed, first error thrown
- Single upload: on failure, no object left behind (upsert: false for event flyers and listing images)
- Stale authorization: JWT not re-checked against `profiles.role`; demoted moderator retains reviewer RLS until token refresh
- Revoked DJ owner: `admin_revoke_dj_owner()` removes role; next request refused

### Quotas, dedupe, orphans

- Quotas: bucket `file_size_limit` and `allowed_mime_types` enforced at storage layer; no additional application-level quota
- Dedupe: DJ/instructor photo path uses content hash (`${id}/${slot}/${hash}.jpg`); `Prefer: resolution=ignore-duplicates` on DJ photo registration
- Orphans: no automated orphan cleanup; client-side `removeEventFlyerByPath` cleans up failed multi-uploads; `removeProfileMediaByPath` removes by stable path
- No retention rule written for replaced, rejected or archived images (known gap)

### Cost signals

- No paid service, CDN, or self-hosted video; Supabase Storage public buckets only
- No measurable performance targets established; metrics "not tracked yet"
- No test proves unauthenticated write to a private bucket is refused apart from storage acceptance script

### Measurable performance

- Metrics: none instrumented; read as "Not tracked yet", never 0
- Measurement commands: `npm run verify:storage:no-docker` (storage acceptance), `deno test` for Edge Functions
- Baseline: unknown; no performance targets invented


## Known gaps

- No retention or deletion rule is written for replaced, rejected or archived
  images.
- No rule covers a person who appears in a flyer but did not upload it.
- The event flyer and itinerary bucket limits and types are not recorded here. Read
  their migrations before you add a file type.
- No test proves that an unauthenticated write to a private bucket is refused, apart
  from the storage acceptance script.
- EXIF stripping is not verified.

## Last verification date

2026-12-12.

## Workflows (session 426, 2026-12-13)

Each workflow names its actor, source, state, failure and recovery, using only what the contract above already defines.

| Workflow | Actor | Source | States | Failure | Recovery |
| --- | --- | --- | --- | --- | --- |
| Select and preview | owner | browser file input | chosen, previewed, rejected | invalid MIME or size | clear message, choose again; nothing uploaded |
| Upload with progress | owner | the previewed file | uploading, done, error | network or storage refusal | retry the same file; a single upload leaves no object on error |
| Multi-upload | owner | several flyers | uploading, done, partial then rolled back | one object fails | already-stored objects are removed, first error shown, retry all |
| Recoverable draft | owner | stored path after a failed save | draft (object stored, row unsaved), saved, discarded | save fails after upload | the object path is kept in the form; save again or discard (which removes the object) |
| Crop and focal point | owner | the original | uncropped, cropping, cropped | unreadable image | 422 message; the original is untouched |
| Feature and order | owner | placements | ordered list | none defined | reorder is a placement change, never a copy |
| Albums | owner | media objects | in album, out of album | none defined | removing from an album never deletes the object |
| Reuse across entities | owner of each entity | one object, many placements | placed, unplaced | dangling placement if the object is deleted | remove placements first, then delete |
| Remove vs delete | owner | placement or object | removed (reversible) / deleted (irreversible) | delete with live placements | the UI must refuse delete while placements exist |
| Owner preview | owner | the public URL | private preview, published | preview is cached as public | treat a public-bucket URL as published; no recall after delete |

## Interrupted upload, revocation, reuse and crops

- **Interrupted upload:** a single upload that fails leaves no object; a multi-upload rolls back stored objects; a save that fails after an upload leaves a draft object that the owner can save or discard. No background resume exists.
- **Revocation:** a revoked owner's next request is refused (`admin_revoke_dj_owner` precedent); a stale JWT keeps old RLS until refresh.
- **Cross-entity reuse:** one object with several placements; deleting the object first would leave dangling placements, so placements are removed first.
- **Independent crops:** each crop is a separate variant path from the one original; removing a crop never touches the original or another crop.

## Implementation split

Each proposed task has one owner, one upstream artifact, one write scope and an observable acceptance. They are proposed only; no task is registered.

| Task | Owner | Required upstream | Write scope | Observable acceptance |
| --- | --- | --- | --- | --- |
| Media table and placement store | one foundation owner | this contract (§Media data contract) | new migration for `entity_media` and placements | a placement row resolves to a bucket path; a dangling path is refused |
| Upload + draft recovery UI | one frontend owner | the placement store | profile/event upload components | failed save keeps the path; discard removes the object |
| Crop editor | one frontend owner | the original path | crop variant writer | two independent crops of one original coexist |
| Album manager | one frontend owner | placement store with album fields | owner pages | removing from an album keeps the object |
| Reuse picker | one frontend owner | placement store | owner pages | one object placed on two entities |
| Delete guard | one backend owner | placement store | an RPC that refuses delete with live placements | delete is refused while a placement exists |

## Boundaries

No new storage pipeline, bucket or permission is defined here. The rights distinction, revocation and negative authorization cases in §Rights and access contract still apply unchanged.

## Gaps and upstream decisions

- Who implements the `entity_media` and placement tables is undecided (421 owns the data contract, 424 the identity mapping).
- No retention rule exists for replaced or archived media.
- EXIF stripping is unverified.
- The cover/avatar dimensions are fixed in code; a larger album image has no size rule yet.
