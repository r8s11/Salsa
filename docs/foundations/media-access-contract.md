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
