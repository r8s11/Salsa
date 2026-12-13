# Capability inventory

## Purpose

Name the application capabilities that exist today, their entry point and their
contract. Use it to find a mechanism before you build a new one.

## Scope

Capabilities that more than one feature depends on, plus shipped product
capabilities with a server rule. It lists where a capability starts; it does not
describe every screen.

## Inventory

"Entry point" is the first file or function to read. "State" is the highest
evidence level found on 2026-12-13.

| # | Capability | Entry point | State |
| --- | --- | --- | --- |
| 1 | Public event read | `public_events`; `src/features/events/api/eventsRepo.ts` | Verified |
| 2 | Event submission | `src/features/submit-event/hooks/useSubmitEventForm.ts`; `event_submissions` | Verified |
| 3 | Submission approval | `approve_event_submission()` in `20261120120000_registered_event_auto_publish.sql` | Verified |
| 4 | Member self-publish | `auto_publish_block_reason()` (`20261120120000` line 156); `platform_settings.registered_auto_publish_enabled` | Verified |
| 5 | Organizer event edit | `organizer_update_event()` (`20260830000001` line 250); `is_active_organizer_member()`, `organizer_member_role()` | Verified |
| 6 | Host attendance and check-in | `20260831000000_phase5_host_attendance.sql` | Verified |
| 7 | Artist workshop RSVP | `20261114235900_artist_workshop_rsvp.sql` | Documented |
| 8 | Entity workspace and team roles | `entity_members`; `entity_workspace_require()` in `20261008000000_entity_workspaces.sql` | Verified |
| 9 | Listing claim | `20261201050000_entity_claims_single_owner.sql` | Verified |
| 10 | School–instructor affiliation | `20261205120100_school_instructor_relationships.sql` | Verified |
| 11 | Instructor inquiry | `20261202080000_instructor_inquiries.sql` | Verified |
| 12 | Inquiry guest link and delegation | `20261202090000_instructor_inquiry_links.sql`; `20261204110000_instructor_inquiry_delegation.sql` | Verified |
| 13 | Participation credit request | `20261202030000_event_join_requests.sql` | Verified |
| 14 | Event lineup credits | `20261202020000_event_lineup_credits.sql` | Verified |
| 15 | Artist–DJ profile link | `20261202070000_dj_artist_profile_links.sql` | Verified |
| 16 | DJ guestbook | `20261201130000_dj_guestbook.sql`; `20261201140000_dj_guestbook_own_comments.sql` | Verified |
| 17 | Content report intake | `20261201150000_content_reports.sql` | Verified |
| 18 | DJ block | `20261201110000_dj_blocks.sql` | Verified |
| 19 | In-app notifications | `20261201160000_notifications.sql`; `my_notifications()` | Verified |
| 20 | Notification categories and opt-in | `member_notification_preferences()`, `member_notification_eligible()`, `member_engagement_enqueue()` (`20261205150000`); `docs/operations/notification-preferences.md` | Verified |
| 21 | Transactional and admin email | `supabase/functions/send-submission-email/`; `docs/operations/event-submission-email-notifications.md` | Documented |
| 22 | Public directory and discovery | `src/features/entities/components/directory/`; `public_entity_directory_metros` (`20261201080000`) | Verified |
| 23 | Instructor search | `20261202060000_public_instructor_search.sql` | Verified |
| 24 | Metro and neighborhood selection | `src/contexts/CityContext.tsx`; `docs/operations/events-and-geography.md` | Documented |
| 25 | Recurring series and class series | `20261202100000_school_class_series.sql`; `20261203010000_school_class_changes.sql` | Verified |
| 26 | Time and time zone display | `src/features/events/model/convert.ts`; `src/shared/utils/timezone.ts` | Verified |
| 27 | Calendar feed (.ics) and itineraries | `src/utils/ics.ts`; `docs/operations/seo-and-itineraries.md` | Documented |
| 28 | Public projections and prerendering | `public_events`, `public_active_locations`; `scripts/public-routes/` | Verified |
| 29 | Media upload and display | `supabase/migrations/20261205160000_listing_images.sql`; other bucket migrations | Verified |
| 37 | Member avatar and cover media | `src/features/account/api/profileMedia.ts`; `useProfileMedia.ts` | Verified |
| 38 | Event flyer uploads | `src/features/events/api/eventFlyers.ts`; `supabase/migrations/20260919201305_public_event_flyer_uploads.sql` | Verified |
| 39 | Instructor gallery and embedded videos | `src/features/workspaces/components/professional/ProfileMediaEditor.tsx`; `supabase/migrations/20261205120000_instructor_profile_media.sql` | Verified |
| 40 | Public approved-event photo strip | `src/features/entities/model/profileMedia.mjs`; `src/features/entities/components/profiles/ProfileMediaStrip.tsx` | Verified |
| 41 | Listing and profile photo processors | `supabase/functions/instructor-profile-photo/index.ts`; `supabase/functions/dj-profile-photo/index.ts` | Verified |
| 42 | Media deletion and replacement cleanup | `src/features/account/api/profileMedia.ts`; `src/features/events/api/eventFlyers.ts`; `scripts/storage-acceptance/verify.mjs` | Partial |
| 43 | Cross-entity owner-curated gallery | Not found for schools, venues, DJs or general member profiles; session 170 is a decision record | Missing |
| 44 | Photo albums and historical collections | `events.gallery` (`20260714000000_add_event_module_fields.sql`) is an event-level URL list with a Photo album tab in `src/pages/EventDetailPage.tsx`; no member or entity albums and no historical collections found | Partial |
| 45 | Performance media and member dance history | Not found in application source; proposed relations remain owned by session 173 | Missing |
| 46 | Authorized cross-entity media reuse | Not found in application source on 2026-12-13 | Missing |
| 47 | Media variants, focal points and safe deletion registry | No canonical asset/variant registry found; crop and cache-bust helpers are path-specific | Missing |
| 48 | Validated external video embeds | `src/features/workspaces/components/professional/videoLinks.ts`; `src/components/profile/sections/ProfileSections.tsx` | Verified |
| 49 | DJ music player | `src/features/entities/components/profiles/dj/DjMusicPlayer.tsx` | Verified |
| 30 | Operational analytics | `admin_coverage_score()` (`20261028000000` line 15); `docs/operations/analytics.md` | Verified |
| 31 | Instructor metrics | `docs/operations/instructor-metrics.md` | Documented |
| 32 | Scene board | `20261211000000_scene_board_security.sql` | Verified |
| 33 | Shop and checkout | `src/features/shopify/`; `docs/operations/shopify-storefront.md` | Documented |
| 34 | Auth, session and account security | `src/features/auth/`; `docs/operations/account-security-sessions-verification.md` | Documented |
| 35 | Moderation of reports | `content_reports`; `event_submissions` review | Verified |
| 36 | Row-level security predicates | `is_admin()`, `is_moderator()` (`20260817000000` line 25), `is_platform_admin()`, `entity_workspace_require()`; 61 migration files enable RLS, 105 policies | Verified |
| DB01 | Member username ownership and public aliases | [Member usernames](member-usernames.md); `change_member_username()`, `public_member_profile()` | Verified on Parrot |

"Verified" means the named file or SQL object was read in this repository.
"Documented" means an existing maintained runbook states the behaviour and this
inventory did not re-read the code. A capability is never marked "missing" here
unless the search for it is named; absent mechanisms are listed under Known gaps.

## Existing implementation references

- Layout and ownership of each folder: `AGENTS.md` → **Layout**.
- Data access rule: components and hooks never call Supabase directly; they use a
  feature `api/*Repo.ts`.
- Privileged writes use RPCs, not direct table updates: `AGENTS.md` → **Events**.

## Verification status

Partly verified. Rows 1–6, 8–20, 22–23, 25–26, 28–30, 32, 35 and 36 were read
to the named file or function. Rows 7, 21, 27, 31, 33 and 34 restate an existing
maintained document. No capability was executed. Sources read on 2026-12-12.

## Related sessions

397 owns this inventory. Contracts in this folder cover sessions 398–414. Product
sessions named in each contract are the consumers.

## Ownership

Session 397. The owner of a capability adds or corrects its row.

## Known gaps
- Media rows distinguish source inspection from runtime proof. No storage upload or database policy was executed during session 418.
- The instructor gallery is not the event-flyer strip and neither is the owner-curated cross-entity gallery approved in session 170.
- Existing instructor video parsing accepts YouTube/Vimeo; the approved unsupported-provider outbound-link behavior is not demonstrated by this inventory.
- Instructor/DJ photo and listing-image replacement leave old objects and stale registrations; the server photo functions have no direct test. `listing-images` shows an INSERT policy only, so deletion/update policy behavior is unknown.

- No capability lists its known limits in one place. Each contract carries them.
- Reported capabilities (reviews, recognition, community requests, clip feedback)
  have no schema. They are absent from this table on purpose.
- Row 7 (artist RSVP) states tables and two trigger guards; the RSVP write path
  was not read.
- Row 21 states 26 edge functions; only the folder was listed.
- The shop (33), itinerary (27), instructor metrics (31) and auth (34) rows need
  the same detail as the event rows.
- `is_admin()` and `is_platform_admin()` both exist and are not reconciled. This
  is the authorization gap recorded in `authorization-contract.md`.

## Last verification date

2026-12-12.
