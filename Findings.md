## 2026-12-01 — Triage

Every finding recorded before this entry, from 2026-11-27 to 2026-12-01, was checked against the code and moved into sessions in [docs/plans/phases.md](docs/plans/phases.md) (sessions 1–15). The original entries remain in git history. Append new findings below.

## 2026-12-01 — Triage (second)

The impeccable polish run and the critique + audit run on `src/features/entities/components/` (both 2026-12-01) were checked against the code and moved into [docs/plans/phases.md](docs/plans/phases.md): new sessions 35–39 (stage A), 40 (B), 44 (C), 41–43 and 45–48 (new stage J, directory and profile usability), and 49 (parked: apply DJ migrations to the dev database); session 8 widened to cover the entity-component type sizes and profile card radius. The original entries remain in git history. Append new findings below.

## 2026-12-03 — Triage

Checked the post-cutoff findings and both proposal lists against current source and existing handoffs. [Phases](docs/plans/phases.md) now assigns sessions 143–151 to DJ profiles, Discover filters, Desk review and time, account controls, tokens, chrome and DJ vinyl previews. Sessions 152–154 are parked for manual proof, owner decisions and rollout gates. Widened 62, 73, 76, 109 and 111; [the sessions 1–100 index](docs/plans/phases-through-100.md#proposal-triage--2026-12-03) records earlier proposal dispositions.

Closed implemented or superseded work rather than duplicating it. No production change or push was approved. Previous tracked entries remain in git history; recent critique evidence remains in `.impeccable/critique/`. Append new findings below.

## 2026-12-03 — `impeccable detect` (session 149)

### Recommended actions

- Decide whether to formalize the existing 20px workspace denied-title step or change it. Session 8's app ramp already includes 20px; DESIGN.md's named detector steps do not.
- Decide whether the public shop popover shadow and shared portrait elevation/corners need new design tokens. Preserve photo fallback art and the documented DJ sleeve values. Leave unrelated Discover heading ramps to their own pass.

## 2026-12-03 — session 70 (flyer suggestion review)

- `AdminEventEditor.applyExtraction` restores fields the admin edited after `applyExtractionToDraft`, but the "Filled …" banner still lists them (e.g. a deliberately cleared title is reported as filled). Report only fields that actually changed.
- The submit page (`SubmitEventPage`) renders `FlyerExtractionPanel` without `imageUrl` or `entered`, so public submitters get the "Needs review" label but no flyer-beside-suggestions view and no missing/conflicting date, time or venue flags. Decide whether to pass them there.

## 2026-12-03 — session 71 (bulk flyer review flow)

- `html { scroll-behavior: smooth; }` in `src/styles/global.css` has no `prefers-reduced-motion` guard. Every programmatic `scrollIntoView()` without an explicit `behavior` inherits it, including callers that pass `behavior: "auto"` for reduced motion (8 files call `scrollIntoView`). Gate the rule behind `prefers-reduced-motion: no-preference`.
- A skipped flyer in the bulk import cannot be brought back; its upload is removed. If skipping by mistake is common, offer "Undo skip" while the batch is open.

## 2026-12-03 — session 72 (bulk flyer save outcomes)

- `organizer_create_event` and `save_event_with_entities` take no idempotency key, so a lost response cannot be retried safely. They now throw `UncertainWriteError`, but the single-event create pages (`HostCreateEventPage`, the admin editor via `useAdminEvents`) only show the message and still let the person resubmit. Add a client request id the RPC deduplicates on, or give those pages the bulk import's "check first" state.
- An uncertain row's flyer upload is no longer cleaned up on leave, because the event may use it. If the event was never created, that file stays in storage.

## 2026-12-03 · Session 76 (workspace profile preview)

- Dev DB (parrot) lags the repo: `djs.image_position` does not exist, and the only dev DJ (`dj-test-segura`) has no photo; dev also has no storage service. The DJ crop acceptance (framing picker vs public portrait at 390/1280) cannot run on dev until migrations are applied (`salsa-devdb-migration-catchup`, needs approval) or it runs on the local `verify.mjs --serve` stack with a seeded photo.
- Instructor `organization` reaches the public page only through `public_entity_detail`'s `coalesce(description, organization)` fallback, so the workspace cannot honestly label it public or private. Decide whether Organization should be its own public field or management-only.

## 2026-12-04 · Session 78 (help task finder, mobile-native pass)

- Site-wide mobile baseline is missing: `index.html` has no `viewport-fit=cover`, one `theme-color` for both schemes, and no global `-webkit-tap-highlight-color: transparent` or `touch-action: manipulation` on controls. Session 78 scoped `touch-action` and coarse-pointer 44px targets to help navigation only; a site-wide baseline needs its own session and a real-phone check.
- Headless WebKit here does not emulate `(pointer: coarse)`, so coarse-pointer target sizes cannot be measured in the browser tool; confirm the help navigation's 44px targets on a phone.

## 2026-12-04 · impeccable layout — Help

The public index now leads with task links and a role jump. Guides keep their contents beside the prose on desktop and above it on narrow screens. The canonical Markdown and role metadata are unchanged.

### Recommended Actions

1. For the next `/help` polish pass, verify the two-column phone contents with OS text scaling on a physical device (`src/features/help/help.css`). Desktop browser reflow checks are not a substitute for that input mode.
2. Keep future guide tables inside their named, keyboard-focusable scroll regions. Check the widest new table at 320 px before publishing it (`src/features/help/markdown/MarkdownBlocks.tsx`).

## 2026-12-04 · impeccable typeset — Help

Help now separates guide subheads, metadata, navigation labels, and table text without changing copy or loading fonts.

### Recommended Actions

1. In the next `/help` polish pass, check long subheadings and permissions tables at increased OS text size on a physical phone.

## 2026-12-04 · impeccable adapt — Help

Two-column guide tables now fit narrow screens. Wider comparison tables retain their named, focusable horizontal scroll regions. Help navigation also keeps larger targets when a coarse pointer is available alongside a mouse.

### Recommended Actions

1. During `/help` polish, swipe the widest permissions table on iOS and Android. Verify horizontal table scrolling and vertical page scrolling with increased OS text size.

## 2026-12-04 · impeccable polish — Help

The Help index and guides now use the public layout's single main landmark. Context Help links meet the 44 px target on narrow screens even when the reported pointer is fine.

### Recommended Actions

1. Include the sign-in Help link and the four-column permissions table in the next physical-device accessibility smoke test. Check VoiceOver or TalkBack navigation and sideways table scrolling at increased text size.

## 2026-12-04 · impeccable audit — Help

Technical health: 15/20. Scope: public Help index, all seven guides, and source under `src/content/help/` and `src/features/help/`.

### Recommended Actions

1. **P1 · `$impeccable harden`:** Give the listing permissions matrix explicit Task row headers in `src/features/help/markdown/MarkdownBlocks.tsx`.
2. **P2 · `$impeccable harden`:** Offer an All guides link on unknown `/help/:slug` routes while keeping the not-found state (`src/features/help/pages/HelpGuidePage.tsx`).
3. **P3 · `$impeccable optimize`:** Share the parsed guide result between the contents list and article if modifying the renderer; no visible regression was observed.
4. **P2 · `$impeccable polish`:** Keep labelled table regions keyboard-focusable only when they overflow. Verify keyboard and screen-reader navigation before re-running the audit.

## 2026-12-04 · Help audit fixes — harden, optimize, polish

Added Task row headers, Help-specific 404 recovery, shared parsed guide data, and tab stops only for overflowing tables. WebKit exposed the task row headers and keyboard scrolling worked on the narrow permissions matrix.

### Recommended Actions

1. Confirm task and role announcements with VoiceOver or TalkBack before re-running the full Help audit.

## 2026-12-06 — Entity profiles gallery idea

- Public entity profile pages (schools, venues, artists, DJs) currently show a single portrait/fallback art plus text facts. A documented picture gallery (event flyers, venue interiors, headshots) and optional video gallery (class clips, live-music sets, practice footage) would let profiles show more evidence of what a night is actually like. Scope: add gallery slots to `EntityWorkspaceOverviewPage`/`public entity detail` surfaces and decide whether media comes from event flyers, direct uploads, or linked hosts; keep photo fallback art and documented DJ sleeve values untouched.
- Decide whether galleries live behind the workspace claim (management-only upload) or appear publicly, and whether video is embedded (YouTube/Vimeo-style) or self-hosted through Supabase Storage. Leave profile card radius and entity-component type sizes to session 8's existing widening.

## 2026-12-06 — Profile gallery handoff (`~/Downloads/handoff 2`)

A complete picture/video gallery system already exists in handoff and can be incorporated into entity profile pages:

- `MediaGrid` — featured video + photos + "+N more" (instructor/school pages). Scrollable five-up `PhotoStrip` (mobile) with `MediaPlaceholder` + `PlayBadge` empty states. Missing images fall back to initials, gradient tiles, or a labelled placeholder; nothing breaks on a missing URL.
- `TurntablePlayer` — sandboxed lazy `<iframe>` embed (DJ page), built from a server-side `embedUrl`; accept URLs only, never HTML. Shows a link card when no embed URL exists.
- Empty-state contract: pass `isOwner` to show "Add …" CTAs inside empty sections; public visitors see a neutral message. DJ page shows seven empty Top 7 slots for owners.
- Preview assets: `*-full.png` (populated), `*-empty.png` (new owner, no data), `*-mobile.png` (390px).
- No new dependencies; BEM-style classes with `pf-` shared prefix plus page roots (`djp`/`inp`/`scp`). Theming reads `--pf-accent`, `--pf-accent-2`, `--pf-on-accent`, `--pf-card` with fallbacks to site tokens.
- Integration points: `.pf-map__slot` (`data-map-slot`) in `MapCard` is a static map placeholder; DJ themes swap CSS variables via `data-theme` only; owner edit links point to `/dj/page`, `/instructor/page`, `/school/page`.
- Event/class dates arrive as ISO strings, formatted client-side; fictional preview data lives in `preview/main.tsx` (not part of the handoff).

### Recommended Actions

1. Decide whether to adopt `MediaGrid`/`PhotoStrip` for schools/venues/artists and `TurntablePlayer` for DJs, or keep the current single-portrait layout.
2. Wire gallery uploads through Supabase Storage (existing shop/storage path) or keep embed-only video; gate uploads behind the workspace claim.
3. If adopted, map handoff routes (`/u/:slug`, `/instructors/:slug`, `/schools/:slug`) to the site's existing public entity routes.

## 2026-12-06 — Adapt pass, PublicEntityPage + Breadcrumbs

Measured with headless Chrome at 320×800, 844×390 (landscape), 768×1024, 320 with a 32px root font, on both branches. Fixes:

- Hero height is now capped by the viewport (`70vh` alongside the existing width caps). At 844×390 the hero was 398 px tall inside a 390 px viewport, so no content was visible on first paint; it is 273 px now. Desktop keeps its 576 px cap.
- The two-column body collapses at 900 px, not 760. At 768 the side panel left the reading column 306 px wide; it is 568 px now. Tablet keeps one column below 900.
- Event rows cap the thumbnail column in px (`clamp(88px, 7rem, 112px)`, `clamp(72px, 5.5rem, 88px)` under 480) and size the image by the column's aspect ratio. With a 32px root font the 7rem thumbnail grew to 224 px, leaving the title a 24 px column and the row 1791 px tall; the row is now 498 px.
- The share button uses `min-inline-size: min(10rem, 100%)` so it cannot overflow its row when text scales (320 → 272).
- Hover states (event lift, action chip, breadcrumb link) sit behind `@media (hover: hover)`, so a tap does not leave a row stuck in its hover tint, and the lift also stays behind the reduced-motion guard.

Residual at 200% text: 58 px of horizontal scroll comes from `.mobile-tab-bar`, site chrome outside this page.

## 2026-12-06 — Polish pass, PublicEntityPage + Breadcrumbs

Breadcrumbs (`profile-kit/Breadcrumbs.tsx`, `.css`) now mark the trailing crumb with `aria-current="page"`, wrap instead of overflowing on long entity names, hover to `--text-bright` rather than a literal `#fff`, and show the house `--gold-light` focus ring. The link's 44 px target is unchanged.

The artist profile shares that focus ring, names its `<aside>`, and its share control now behaves like the instructor page's: "Link copied"/"Shared" labels, a `role="status"` line for the result, an enabled retry when sharing fails (it used to stay disabled with no message), and a `--done` tint only on success. Event thumbnails decode async. Hover lifts and chip transitions moved behind `prefers-reduced-motion: no-preference`; the colour change still happens instantly. The artist empty state is left-aligned like the public branch's.

Verified in Chrome at 1280 and 390 px with the entity RPC stubbed: `aria-current="page"` = "Duo Clave", share button background transparent, status line collapsed (`display: none`) until it has text, aside labelled "Duo Clave shows, places and contact", one `main`.

Still open, needs a product decision rather than polish: the eyebrow above the h1, the description printed twice, and the organizer branch having neither breadcrumbs nor a share action.

## 2026-12-06 — Delight pass, PublicEntityPage

Delight thesis: make the next night feel imminent. Upcoming rows now lead with how soon they are — "Tonight", "Today", "Tomorrow", the weekday, then the date — computed in the event's own zone from a shared `eventNightLabel` in `entities/model/format.ts`. Imminent labels are gold; the Upcoming shows panel's note switches from "Next 30 days" to the imminent label. Derived from `event_date` only, so no new claims.

`SchoolProfile` keeps its private `nightDate`, which also returns the date badge parts; folding it onto the shared helper is still open.

### Verified in the browser (2026-12-06)

Checked `/a/duo-clave` and `/o/brasa-socials-nyc` at 1280 and 390 px, with the entity RPC stubbed to a same-day event (dev data has no upcoming events and no artists). Confirmed: `Tonight · 8:30 PM` renders in `--gold` (computed `rgb(233, 195, 73)`), `Tomorrow` follows, the Upcoming shows note reads "Tonight", sidebar metas read "Tonight · 8:30 PM", and the page has one `main` landmark.

Two defects the view exposed, now fixed: the Share button had no background, so the `<button>` fell back to the UA button face and its pale label was unreadable; and upcoming rows repeated the full calendar date after the label ("Tonight · Dec 6, 2026, 8:30 PM"), which wrapped on phones — the label now carries the day and the row shows only the time. The zone test now fixes the clock, because relative labels depend on today.

Still open: the eyebrow above the h1, the description printed twice, and the organizer page's lack of a share action.

## 2026-12-06 — PublicEntityPage audit fixes

Audit (15/20) fixes applied: the artist branch's `<main>` became a `<div>`, so `MainLayout` again owns the page's only main landmark. Both profile heroes reserve a 2:1 box (3:2 under 760 px) before load and load with `fetchPriority="high"` and `decoding="async"`, which removes the hero-driven layout shift; no resized image URL is available, so the source upload is still served at full size. Related-entity rows and artist action buttons now meet 44 px.

Still open from the audit: description rendered twice, eyebrow kicker, unnamed aside, ungated hover motion, artist focus ring, duplicated page roots.

### Recommended Actions

1. View `/a/:slug` and an organizer page at 390 and 1280 px; the hero crop and the aspect-ratio boxes were not checked in a browser.

## 2026-12-06 — PublicEntityPage foundation pass

`PublicEntityPage.css` now maps its headings to documented steps: the page and artist `h1` share `display-lg` metrics (weight 800, 1.1 leading, −0.02em tracking) with the size capped at 4.5rem, and the event/related `h2` takes `headline-lg` weight and leading. The artist profile's `h1` had no rule at all, so it rendered at browser default size and family. The share-confirmed button now uses `--gold-dim` instead of a literal gold tint. `impeccable detect` reports no findings for the file.

### Recommended Actions

1. View `/a/:slug` and an organizer page at 390 and 1280 px; the heading change was not checked in a browser.

## 2026-12-06 — Artist profile mockup review (Downloads image)

Compared the attached performer profile mockup ("Duo Clave") against current public profile surfaces (`DjProfile`, `InstructorProfile`, `SchoolProfile`, `VenueProfile` and shared `profile-kit`). The mockup shows a single-portrait hero plus: role/location badges ("PERFORMER · BOSTON"), verified badge, tagline, social chips (Instagram, YouTube, Share), a five-up labeled media gallery (Stage shot, Lift, Performance video, Backstage, Festival crowd) with a centered featured video, "Our story", "Styles & levels" with offered/not-offered states (Beginner/Intermediate/Advanced), "Performances" leading with a featured video card plus duration ("Weekender 2025 · 3:10") and "+31 more", "Upcoming shows (Next 30 days)" with a Full calendar link, "Where they perform", a map of upcoming/recent stages (red = upcoming, grey = past) with a DIRECTIONS button, and contact/socials (Instagram, YouTube, TikTok, Email).

Already covered: hero photo/position, verified badge, city, tagline/bio, social chips + share, dance style chips, about section, upcoming/past performances, played-at places, media strip, contact grid, booking email, followers/guestbook (DJ only).

Missing or beneficial to add to the corresponding profiles:

- Map of upcoming & recent stages (red upcoming / grey past) with a DIRECTIONS link — `SchoolProfile` already renders `VenueMapCard`; `DjProfile` and `InstructorProfile` side panels lack it. Add a map slot.
- Featured video card with duration leading the Performances section — `DjUpcoming`/`DjPastShows` list performances but there is no featured video card with duration.
- Labeled five-up media gallery with "+N more" overflow and empty-state labels — `ProfileMediaStrip` is a simpler scrollable strip; the mockup's gallery has named slots and an overflow count.
- "Styles & levels" with level states (offered / not offered) — `InstructorProfile` `PracticeSection` has `levelsFromOffers`; the DJ profile has style chips only, no levels.
- "Next 30 days" label on the upcoming shows panel.
- Embedded video/turntable-style player for performance clips — `DjMusicPlayer` handles music links only.

Decide scope: adopt gallery/map/featured-video for performer profiles; keep photo fallback art and documented DJ sleeve values untouched; gate direct media uploads behind the workspace claim if added.  

**Recommended implementation (not applied)**

Shared entity_media asset registry with actual foreign keys or a canonical entity registry and integrity-enforced associations, not unvalidated polymorphic IDs. Fields: id, entity association, role (primary/logo/cover/gallery), source_page_url, source_image_url, creator, license_code, license_url, rights_basis, attribution_text, evidence_url, match_confidence, review_status, reviewer, reviewed_at, storage_bucket/path, checksum, MIME, dimensions, byte size, alt_text, crop/position, created_at, updated_at, last_verified_at, change_note. Keep unique primary per entity and role, deduplicate hashes, preserve current image_url/logo_url compatibility while moving toward a canonical media reference. Store pending assets privately, publish only approved objects, display attribution with public image, restrict writes/reviews by RLS and authorized roles. Existing listing-images accepts JPEG/PNG/WebP up to 5 MiB; DJ/instructor photo buckets currently JPEG-only up to 4 MiB. Reuse current workflows, do not modify storage metadata directly. Use authenticated Storage API; resize to appropriate 1200px target, record changes, verify served URL and image display.

## Additional data quality

Prioritize missing descriptions for venues, then schools and organizers; normalize website and social URLs; validate city/metro/borough consistency; review venue and school address and coordinates; record source provenance and last_verified_at for core fields; use a completeness dashboard and review queue. Do not fill unverified personal data. Run pilot of three licensed candidates, then expand in reviewable batches.  

 **3. Recommended dedicated database table**

I recommend introducing an `entity_media` registry rather than relying exclusively on individual `image_url` columns.


| Proposed field     | Purpose                                            |
| ------------------ | -------------------------------------------------- |
| Entity reference   | Link to an existing entity with enforced integrity |
| `media_type`       | Portrait, logo, cover or gallery                   |
| `source_url`       | Original source                                    |
| `storage_path`     | Supabase-hosted image                              |
| `creator`          | Photographer or copyright owner                    |
| `license`          | Usage rights                                       |
| `attribution`      | Required public credit                             |
| `review_status`    | Pending, approved or rejected                      |
| `match_confidence` | Confidence in entity matching                      |
| `last_verified_at` | Last verification date                             |
| `alt_text`         | Accessibility                                      |
| `checksum`         | Duplicate image detection                          |


Your database already has `listing-images`, `dj-photos`, and `instructor-photos` storage buckets. We should reuse them where appropriate rather than rebuild the storage infrastructure.

## **4. Recommended development backlog**


| Priority | Task                                                    |
| -------- | ------------------------------------------------------- |
| P0       | Implement the shared entity media registry              |
| P0       | Build an authenticated image import workflow            |
| P1       | Add an admin image review dashboard                     |
| P1       | Collect missing entity photos                           |
| P1       | Enrich missing descriptions and social links            |
| P2       | Validate addresses, websites and geographic assignments |
| P2       | Introduce entity completeness scores                    |
| P2       | Enable entity owners to replace and manage photographs  |


My recommendation is to make this a broader **Entity Enrichment System**, not just an image collection project. Every existing entity should gradually become a complete, trustworthy, independently useful profile.

The dedicated notebook is saved. The schema recommendations are documented but have not been applied to production.  
  
  
**Questions**  
  
1. If dance style is the most native thing on this page, why is it a browsable entity list and not a filter on results? Is "Browse

   by style" a discovery path or a dead end?

2. Is the kind chip row a filter or a form? It does both, instantly and on submit, and the interface never says so. Which one

   should it be?

3. What is this page's single job above the fold: find a person, find a place, or survey a city's scene? It currently answers all

   three before the user has chosen one.

4. For a two-sided directory, why does the owner's path ("Request a listing") get the same weight as "Search every category", and

   no "Claim this listing" at all?
