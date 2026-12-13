# Media components inventory (2026-12-13)

Reference inventory of media components, their canonical sources and their states.
Compiled for session 419; validated against `src/` on 2026-12-13. Session 410 owns
workspace and interaction components; this document covers media only.

**States used here:**

| State | Meaning |
|---|---|
| implemented | Shipped in `src/` with at least one real call site |
| partial | Core works, a documented edge or policy part is missing |
| missing | No application source |
| approved-only | Owner-approved design with no source implementation |
| superseded | Replaced by another mechanism; keep only as history |

This is a document, not a snapshot: the app never imports from `design/`. Import the
canonical source listed in each row.

## Inventory

### Upload and normalization

| Component | Canonical source | Call sites | State |
|---|---|---|---|
| Member avatar/cover pipeline | `src/features/account/api/profileMedia.ts` (`validateProfileImage`, `computeCoverCrop`, `normalizeToWebp`, `uploadProfileMedia`, `withCacheBust`), `src/features/account/hooks/useProfileMedia.ts` | `src/pages/account/ProfileEditPage.tsx` | implemented |
| Instructor portrait/cover upload | `src/features/workspaces/api/instructorMedia.ts` (`uploadInstructorPhoto`) via `src/features/workspaces/api/djMedia.ts` (`prepareDjPhoto`) → edge function `instructor-profile-photo` | `src/features/workspaces/components/professional/ProfileMediaEditor.tsx` (`PhotoCover`) | implemented |
| Event flyer management | `src/features/events/model/eventFlyers.ts` (`MAX_FLYERS_PER_EVENT = 5`, `flyerInUseElsewhere`), `src/features/admin/components/events/AdminEventEditor.tsx` | admin and host event editors, bulk flyer import | implemented |

Rules: member media allows JPEG/PNG/WebP up to 5 MB and normalizes to WebP at 512²
(avatar) or 1600×600 (cover); object paths are stable (`<ownerId>/avatar.webp`,
`cover.webp`) with upsert, so replacement never accumulates history and every fresh
URL carries `?v=<millis>`. Instructor photos are JPEG-only, up to 4 MiB, re-encoded
client-side at quality 0.86 and accepted only under the `instructor-photos` bucket.
Server policy remains the second enforcement layer.

### Picker and crop

| Component | Canonical source | Call sites | State |
|---|---|---|---|
| Position picker (drag/keyboard) | `src/features/workspaces/components/ImagePositionPicker.tsx` | entity workspace photo forms | implemented |
| Crop geometry helper | `computeCoverCrop` / `normalizeToWebp(crop?)` in `src/features/account/api/profileMedia.ts` | member avatar/cover upload | implemented |

`ImagePositionPicker` writes a CSS `object-position` string (`"x% y%"`, empty =
centred) for the `cover` and `portrait` shapes the public page crops to; it works
with touch, pen and mouse. `normalizeToWebp` accepts caller-supplied `CropGeometry`
(`sx, sy, sw, sh`), so a drag-to-position step can drive the crop without a canvas
UI. No freeform crop editor exists.

### Strip and galleries

| Component | Canonical source | Call sites | State |
|---|---|---|---|
| Auto-derived event-flyer strip | `src/features/entities/model/profileMedia.mjs` (`profileMedia`, `STRIP_LIMIT = 5`), `src/features/entities/components/profiles/ProfileMediaStrip.tsx` + `.css` | entity public pages, prerenderer `scripts/public-routes/prerender-routes.mjs` | implemented |
| Owner-curated gallery display | `GallerySection` in `src/components/profile/sections/ProfileSections.tsx` | instructor public profile (`/i/:slug`) | implemented |
| Gallery editor (upload, alt, reorder) | `Gallery` in `src/features/workspaces/components/professional/ProfileMediaEditor.tsx` → `instructor_gallery_save` RPC | instructor professional workspace | implemented |
| Event photo album | `events.gallery` (`20260714000000_add_event_module_fields.sql`), Photo album tab in `src/pages/EventDetailPage.tsx` | event detail page | implemented |

**The flyer strip is not a gallery.** It is derived automatically from approved
events' flyers (up to 5, entity hero image excluded, caption = event title + UTC
date, each tile links to its event). It has no owner curation, ordering or
placements. The instructor gallery is owner-curated: up to 12 photos, alt text
required (1–250 chars server-side), order saved. The event album is a plain URL
list (`text[]`), not a media registry.

### Video and players

| Component | Canonical source | Call sites | State |
|---|---|---|---|
| Video link parser (client mirror) | `src/features/workspaces/components/professional/videoLinks.ts` (`parseVideoLink`, `videoKey`) | `ProfileMediaEditor.tsx` (`Videos`) | implemented |
| Video display (embeds) | `VideosSection` in `src/components/profile/sections/ProfileSections.tsx` | instructor public profile | implemented |
| Video editor | `Videos` in `ProfileMediaEditor.tsx` (≤6) → `instructor_videos_save` RPC | instructor professional workspace | implemented |
| DJ music player ("On my turntable") | `src/features/entities/components/profiles/dj/DjMusicPlayer.tsx`; provider parsing in `src/features/entities/model/dj/featuredMusic.ts` | DJ public profile (`/dj/:slug`) | implemented |

Embed rules (session 170 policy, embedded video only — never self-hosted):
a validated provider + identifier renders as an embed; an unsupported provider falls
back to an outbound link. Today's implementations split this:

- Instructor videos: `parseVideoLink` mirrors `public.instructor_videos_save`
  (https only, canonical host, identifier shape) and **rejects** unsupported
  providers at save time. YouTube renders via `youtube-nocookie.com`, Vimeo via
  `player.vimeo.com`; the provider link is always shown beside the iframe.
- DJ music: Spotify, SoundCloud, Apple Music, YouTube, Mixcloud build an embed URL;
  Bandcamp returns `embed: null` and renders as an outbound link, because its player
  needs a numeric album id the page URL does not carry. Nothing loads from a
  provider until the owner or visitor activates it (click-to-load iframe).

### Fallback and dialogs

| Component | Canonical source | Call sites | State |
|---|---|---|---|
| SafeImage (hide broken image) | `SafeImage` in `src/components/profile/sections/sectionTypes.tsx` | gallery/video sections | implemented |
| Strip tile failure drop | `onFail` state in `ProfileMediaStrip.tsx` (`shown = items.filter(...)`) | profile media strip | implemented |
| Media dialog / lightbox | not found in application source | — | missing |

Two separate broken-image paths exist (SafeImage hides the `img`; the strip drops
failed tiles). Consolidating them is SS-033, an advisory backlog row. There is no
gallery lightbox or media dialog; the only dialog near media is `ReportContent.tsx`,
which is a moderation report, not media viewing.

### Handoff

| Item | Canonical source | State |
|---|---|---|
| Token bridge for handed-off components | `src/styles/handoff-bridge.css` (defines `--ss-*` aliases of Ritmo Vivo tokens), imported by `src/styles/index.css` | partial — the bridge exists; no handed-off component consumes it yet |
| Approved gallery/player designs | `MediaGrid`, `PhotoStrip`, `TurntablePlayer` | approved-only — `grep -rn "MediaGrid\|PhotoStrip\|TurntablePlayer\|entity_media" src supabase/migrations` returns nothing (verified 2026-12-13) |
| Cross-entity media registry | `entity_media` (proposed relation) | missing — parked with session 173 |

## Approved handoffs and route mapping

Session 170 (decided 2026-12-11) approved: owner-curated galleries shown publicly,
one featured video per profile plus the DJ turntable player, embedded-only video
with outbound fallback, and route mapping with no new URL space. Photo fallback art
and documented DJ sleeve values are deferred and stay untouched.

Session 308 (2026-12-12) implemented the auto-derived flyer strip and the sitemap
image entries; it is not the approved owner-curated gallery.

Public routes already exist and are the mapping target; no redirects or new URL
space are needed:

| Approved handoff route | Existing route | Source |
|---|---|---|
| `/u/:slug` | `/u/:username` → `PublicMemberProfilePage` | `src/app/App.tsx` |
| `/instructors/:slug` | `/i/:slug` → `PublicEntityPage kind="instructor"` | `src/app/App.tsx` |
| `/schools/:slug` | `/s/:slug` → `PublicEntityPage kind="school"` | `src/app/App.tsx` |
| (DJ player surface) | `/dj/:slug` → `PublicEntityPage kind="dj"` | `src/app/App.tsx` |

## Dispositions

- Reuse, do not rebuild: `profileMedia.ts` pipeline, `parseVideoLink`,
  `featuredMusic.ts` provider parsing, `ImagePositionPicker`, `SafeImage`,
  `ProfileMediaStrip`, `GallerySection`/`VideosSection`, `DjMusicPlayer`.
- Approved, not built: `MediaGrid` (owner-curated cross-entity gallery),
  `PhotoStrip` (owner-curated strip), `TurntablePlayer` (featured video + turntable
  for non-DJ profiles). They need the session 173 media registry and an owner
  upload path first; route mapping is already settled.
- Missing, single owner: media registry (`entity_media`, session 173); albums and
  historical collections (beyond `events.gallery`); performance media; media
  dialogs/lightbox; focal points; a shared broken-image fallback (SS-033).
- Contradictions to route: unsupported-provider outbound fallback is a policy
  requirement (session 170) but instructor videos reject at save time — route to
  421 (media policy) if the outbound fallback must extend there. Replacement
  cleanup gaps route to 409/422 per the capability matrix entry
  `media-display-and-interactions` in `docs/foundations/capability-reuse-matrix.yaml`.
