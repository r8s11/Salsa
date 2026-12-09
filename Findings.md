## 2026-12-01 — Triage

Every finding recorded before this entry, from 2026-11-27 to 2026-12-01, was checked against the code and moved into sessions in [docs/plans/phases.md](docs/plans/phases.md) (sessions 1–15). The original entries remain in git history. Append new findings below.

## 2026-12-01 — Triage (second)

The impeccable polish run and the critique + audit run on `src/features/entities/components/` (both 2026-12-01) were checked against the code and moved into [docs/plans/phases.md](docs/plans/phases.md): new sessions 35–39 (stage A), 40 (B), 44 (C), 41–43 and 45–48 (new stage J, directory and profile usability), and 49 (parked: apply DJ migrations to the dev database); session 8 widened to cover the entity-component type sizes and profile card radius. The original entries remain in git history. Append new findings below.

## 2026-12-03 — Triage

Checked the post-cutoff findings and both proposal lists against current source and existing handoffs. [Phases](docs/plans/phases.md) now assigns sessions 143–151 to DJ profiles, Discover filters, Desk review and time, account controls, tokens, chrome and DJ vinyl previews. Sessions 152–154 are parked for manual proof, owner decisions and rollout gates. Widened 62, 73, 76, 109 and 111; [the sessions 1–100 index](docs/plans/phases.md#archived-proposal-triage--2026-12-03) records earlier proposal dispositions.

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

## 2026-12-06 — Entity directory P1/P2 fixes (impeccable critique follow-up)

Impeccable critique on `src/features/entities/components/directory/EntityDirectoryPage.tsx` (2026-12-06T21-17-10Z, score 26/40) found five priority issues: two P1s (search state lost on Back/refresh/share; two city pickers / three names / silent city reset), two P2s (discover first-screen cognitive load; accessible names / live regions / focus), one P3 (typography drift vs DESIGN.md directory-display/directory-section-head).

Top three addressed, in commit `99f5da5` feat(directory): persist search in URL, unify city term, demote kind chips:

- **[P1] Search state now URL-backed for all kinds.** `useEntityDirectory` keeps `q`, `city`, `borough`, `kind`, and instructor teaching criteria in URL search params (`writeParams`), so a search survives Back, refresh, and sharing. Page-local `browseKind` state keeps hub shelf browsing from running a search or touching the URL.
- **[P1] City unification.** Any metro can pair with any kind — removed the per-kind `fetchDirectoryMetros` probe that silently reset a committed city when a kind had no results there. A search that finds nothing reports an honest empty state instead. Metro select visible label matches its `aria-label` ("Metropolitan area"). Hub heading and button unified to "All cities", matching the search shell.
- **[P2] Cognitive load on /discover first screen.** Kind chips demoted below query + city + Search (smaller chips, secondary group); `seeAll` scrolls into and focuses the results section (`tabIndex={-1}`); dropped the over-broad `aria-live="polite"` from the results grid wrapper.

Constraints honored: "Discover the scene" branding copy, hub chapters, and instructor fit criteria via `history.state` preserved.

Deferred to follow-up pass: remaining P2 accessibility items (label-in-name on metro select is fixed via label text; focus/state recovery after "See all" done) and P3 typography drift vs DESIGN.md `directory-display` / `directory-section-head`.

Verification: 53/53 tests pass across `useEntityDirectory`, `DiscoverHub`, `EntityPages`, `EntityDirectoryResults`, `entitiesRepo`; `tsc -b` clean; ESLint clean on all changed TS/TSX. Two tests updated that codified the old defective behavior ("Every city" term, silent city reset on kind choice).

Append new findings below.

## 2026-12-06 — Reference capture: events calendar UI (Downloads image)

Dark-mode events calendar discovery surface captured from the attached image (1568×1305):

- Top nav: ABOUT / CONTACT / SHOP (dropdown), an NYC city pill with location pin + chevron, red `ADD EVENT` button, bell icon, profile avatar
- "Events near me" dropdown: geolocation consent line ("Uses your approximate area once. Nothing is stored."), city pills each with upcoming-event count — New York City NY (35 upcoming, selected with checkmark), Boston MA (12 upcoming), Orlando FL (cut off at bottom); "NYC boroughs" submenu entry collapsed beneath NYC
- Date strip: TUE 1 … SUN 6 across the top of the calendar grid; SUN 6 highlighted in a purple circle as the selected day
- Right of the dropdown: red `+ NEW EVENT` pill button; Week / List / Cards view toggles below it

This is reference capture for calendar/discovery UI patterns (city selection with event counts, date strip with selected-day highlight, week/list/card toggles). Not yet compared against the current `/discover` design or the directory P1/P2 fixes just shipped (commit `99f5da5`).

## 2026-12-06 — Profile kit polish (impeccable polish)

Scope: `src/features/entities/profile-kit/` — the shared kit behind the instructor, school and DJ pages and the artist branch. Refinement only; no component API removed except one never-used field.

Defects fixed (not cosmetic):

- `ChipList.css` carried a verbatim duplicate of `.pf-chips__chip` and of its hover rule; the second copy also repeated four declarations inside the first. Removed.
- `ProfileHero` now falls back to the initials block when the portrait 404s. Before, the `<img>` was merely hidden, so the instructor hero kept an empty circle (and its own CSS hid the whole avatar, leaving a hole).
- `ProfileLinkCard` hardcoded `id="dj-url"`, a DJ-page name in a shared component that would collide if the card ever rendered twice. It now takes a generated id.
- `useShareLink` left its 1.8s reset timer running after unmount and started a second timer on retry; it now clears on unmount and before rescheduling.
- Empty and verified marks were text glyphs (`✓`). `LevelGrid` and `VerifiedBadge` now draw `Check` / `BadgeCheck` from the icon set the profiles already use, per DESIGN.md's "no glyphs in place of icons".
- `ActionGrid` had an `icon` string slot that no call site filled and that invited exactly that glyph use; removed.

System drift, fixed at the token level:

- **Type steps:** hero name and DJ identity name now use display-lg metrics (800, 1.1, −0.02em); section titles map to headline-lg 32/700 and headline-md 24/600 instead of 34/900 and 24/900. The two profile branches finally share one heading ramp.
- **Radii:** bare `px` radii (20, 18, 16, 14, 12, 10, 28, 22) snapped to the scale, cards to `--radius-lg` per DESIGN.md, the hero portrait to `--radius-xl`.
- **Colour:** literal white alphas, `#fff`, `#7d6a73`, `rgba(225,29,72,…)` and the gold alphas replaced by existing tokens (`--border*`, `--row-hover*`, `--field-glass`, `--text-dim`, `--text-bright`, `--red-dim`, `--red-border`, `--gold-dim`).
- **Missing token:** the same navy-to-plum placeholder gradient was declared verbatim in three components. Added `--gradient-portrait` and `--gradient-portrait-violet` to `src/styles/global.css`.
- **Elevation:** the hero portrait and DJ photo carried a 1px border plus a `0 24px 60px` black shadow (invisible on `--bg`, and the craft floor's ghost-card pattern). Border kept, shadow dropped.
- **Interaction:** hover states are now behind `(hover: hover)` and colour transitions behind `(prefers-reduced-motion: no-preference)`; one gold focus ring replaces the mix of site rose, gold and gold-light that depended on which page a kit control stood on; action pills and grid items gained a 44px target; long network labels wrap.

Verification: `tsc -b` clean, ESLint clean, 161/161 entity tests (three DJ assertions updated from `✓ Verified` to `Verified` because the glyph is gone). Rendered `/i/ana-rivera` with a stubbed `public_entity_detail` at 1280×1000 and 390×844: no horizontal overflow, one `main`, hero 72px/800 desktop and 46.8px/800 on the phone, section titles 32/700 and 28/700, cards `16px`/`24px`, portrait circle with the portrait gradient and initials fallback, no shadow. Not viewed: the DJ sleeve page (its kit pieces are covered by tests but DjIdentity/ProfileLinkCard were not screenshotted).

Append new findings below.

## 2026-12-06 — Profile frame unification (impeccable P1–P3 follow-up)

Scope: the public entity profiles. The earlier audit found three frames for one job — instructor and DJ on `pf-*`, school and venue on `ProfileShell`, artist and the organizer/series branch on page-local classes. All six now render one frame.

What changed:

- **One frame.** `ProfileShell.tsx` / `ProfileShell.css` deleted. `school`, `venue`, `artist` and the `organizer`/`series` branch render `pf-page` + `ProfileHero` + photo strip + two-column kit grid. `ProfileHero` gained a `note` slot so a flyer-provenance line sits under the tagline instead of between the location and the tagline.
- **One chip.** Every `style-chip` row is gone; styles, specialties and related styles render `ChipList`. `Chip` gained an optional `id` because the key was the display label.
- **One portrait.** New `ProfileAvatar` owns the photo and its initials fallback; `ProfileHero`, `DjIdentity`, `ProfileTile` and `InstructorPortrait` use it. `initialsOf` is the only initials rule (the instructor portrait used one letter), and the hero portrait is decorative (`alt=""`) because the name is the `h1` beside it.
- **One date rule.** School's private `nightDate` formatter is gone; rows come from `profileRowItems.ts` on the shared `eventDateParts` / `eventNightLabel`.
- **DJ palette.** All literal colours in `DjProfile.css` replaced by `--dj-*` tokens (accent swatches, sheen, inset, shadow) added to `global.css`; dead `.profile__*` overrides and `.dj-retro__styles` removed. The performance date tile is now `dj-gig__date`.
- **Focus.** The artist share pill no longer sets `disabled` after a copy, which dropped focus to the document.

Decisions worth knowing:

- The school's phone-only hero "next class" lead was kept as a small hero line at every width rather than dropped, so the next class is still on the first screen.
- Venue outbound links and every profile's share moved into the hero pills; the old door card's content now lives in the side cards, so nothing factual was lost.
- The artist page's duplicate description was removed: the tagline carries it, the "Our story" card that repeated it is gone.
- `PublicEntityPage.css` was trimmed to the event rows, DJ list and closing invitation; the hero/body/intro classes it no longer renders are deleted.

Verification: `tsc -b` clean, ESLint clean, 673 tests across `src/features/entities` and `src/pages` (45 files), including the new `SchoolVenueProfile.test.tsx` and updated `EntityPages` / `DjPhase3` assertions. Rendered with stubbed `public_entity_detail` at 1440×900 and 390×844: `/s/ritmo-academy`, `/v/havana-club`, `/a/marisol-vega`, `/o/salsa-circle` all show `.pf-hero`, zero horizontal overflow, gold link chips (`rgb(233, 195, 73)`), 96px phone portrait and 208px desktop portrait, and the initials fallback where a photo is missing.

Still open, recorded rather than fixed:

- The instructor page keeps its own `.inp` page frame, which now duplicates `.pf-page` almost verbatim. Collapsing it would also move the workspace preview, so it is a separate change.
- A city that is not in the loaded metros list still renders its raw slug in the location line (`boston, MA` when the metro lookup has not resolved). Pre-existing, and honest rather than wrong, but lowercase looks like a bug next to a title-cased hero.
- `RowList` inside a `ProfileCard` reads as a box in a box on the school's "Where classes meet" / "Listed with" cards. A borderless `dense` variant may be worth a token.
- The claim control's one-sided gold bar (workspace `EntityClaimControl`) is still there; it now shows on more pages because more pages render a footer.

## 2026-12-06 — Profile kit duplicate-code sweep (impeccable, salsa-profile-kit-dedupe)

Scope: `src/components/profile/` (kit, `sections/`) and `src/components/` (ui, desk, layout, marketing) for duplicate implementations. Review only; no edits in this run.

Fixed earlier this session (same day, separate run):

- Linked-profile kind→path ternary in `InstructorProfile.tsx`, `DjProfile.tsx`, `EntityWorkspaceProfilePage.tsx` → one `linkedProfileHref()` in `entities/model/index.ts`.
- Instructor `.inp` page frame duplicated `.pf-page` → instructor renders the shared frame; `InstructorProfile.css` 162 → 77 lines.
- Training / Certifications block copied twice in `ProfileSections.tsx` → one `EntryList`, meta joined once.
- Two Google Maps URL conventions (`maps.google.com/maps?q=` vs `google.com/maps/search/?api=1`) → one `mapsHref(query)` in `utils/ics.ts`; `mapsUrl` wraps it.
- `sections/profileTypes.tsx` shadowed `profile/profileTypes.ts` by basename → renamed `sectionTypes.tsx`.

Open in this sweep (not fixed):

1. **Share-status line + label copied 6×.** The same `role="status"` paragraph and the same `shareLabel={copied ? (shareState === "shared" ? "Shared" : "Link copied") : "Share"}` expression appear in `SchoolProfile.tsx:86,105`, `VenueProfile.tsx:53,66`, `InstructorProfile.tsx:87,98`, `DjProfile`, and `PublicEntityPage.tsx:181,305,323`. The state machine lives in `useShareLink`. Fix: export a `shareStatusText(state)` (and a `ShareStatus` component) from the same module. Watch: `PublicEntityPage:123` destructures as `state`, the others as `shareState`; instructor suppresses it in `preview`.
2. **Initials rule implemented 3×.** `initialsOf` (`profileUtils.ts`, first letter of 2 words, no `@` strip, no fallback), `avatarInitials` (`account/model/account.ts:132`, strips `@`, returns `"?"`), and a first-letter-only `initialsFor` (`account.ts:122` and a second one in `admin/model/usersQuery.ts:153`). `AccountAvatar.tsx` also hand-rolls the photo/initials fallback that `ProfileAvatar` already owns. Fix: one `initials(name)` in a shared util with the account rules, `ProfileAvatar` and `AccountAvatar` both on it.
3. **Gold-underline link rule repeated.** `color: var(--gold); font-weight: 600; text-decoration: underline; text-underline-offset: 0.2em` is declared in `profile.css:35` (`.pf-page__next a`), `profile.css:93` (`.pf-page__more`), `ProfileSections.css:4` (`.pf-sec__link`), `InstructorProfile.css:4` (`.inp__linked`), `DjProfile.css:854` (`.dj-retro__linked a`), plus 10 more outside the kit. The last two are byte-identical to `.pf-sec__link`. Fix: one `.pf-link` utility in `profile.css`; page rules keep only size or weight overrides.
4. **Empty-state photo fallback hand-rolled beside `SafeImage`.** `ProfileMediaStrip.tsx` keeps its own `failed` Set and filter; `SafeImage` (`sections/sectionTypes.tsx`) does the same job with `onError → hidden` for `GallerySection`. Two mechanisms for "drop a broken image". Fix: `ProfileMediaStrip` uses `SafeImage`-style failure handling, or `SafeImage` grows a `onFail` callback and both use it.
5. **Empty-state placeholder pair overlaps by design.** `EmptyBlock` (`pf-empty`, icon + title + text) and `EmptyNote` (`pf-empty-note`, title + text + cta) share the dashed border and title/body structure. Not identical: block is for a whole section, note for a slot in a card. Acceptable, but the dashed-border tokens are declared twice; a shared `.pf-empty-surface` base would remove that.
6. **Row shapes repeated.** `.pf-upcoming__body` and `.pf-rows__body` declare the identical five declarations (`display/flex-direction/gap:4px/flex:1/min-width:0`); `.pf-upcoming__event` repeats 6 of `.pf-rows__row`'s declarations. `.pf-actions__item` and `.pf-btn` share 9. Candidates for shared base classes, lowest priority, since each component is genuinely different in padding and radius.
7. **Dead kit CSS.** `.pf-btn` and `.pf-btn--sm` (`profile.css:149-190`) have no consumer: every `pf-btn` hit is the stylesheet and its focus-visible selector. The `.pf-page` frame, hero pill and action item cover the uses. Fix: delete `.pf-btn*` rules or move buttons onto them.
8. **ResidencyRow re-implements RowList markup.** `DjPerformances.tsx:74-88` writes `pf-rows__row`, `pf-rows__dot`, `pf-rows__body`, `pf-rows__when` by hand, with a raw `<a href>` instead of `Link`. `RowList` renders exactly this shape. Fix: map residencies to `RowItem[]` and use `RowList`.
9. **`UpcomingCard`'s more-link bypassed.** `DjPerformances.tsx:69` hand-writes `<Link className="pf-more pf-upcoming__more">Full calendar →</Link>` where `UpcomingCard` renders the same via `MoreLink`; `InstructorProfile.tsx:174` also repeats the literal. Fix: reuse `MoreLink` with the same class, or a constant for `"/calendar"` + label.

Verification of the earlier fixes: `npx tsc -b` exit 0; `npx vitest run src/utils/ics.test.ts src/features/events/components/event-modal/EventModal.test.tsx src/features/entities/tests/EntityPages.test.tsx` 107/107 passed; `npx eslint` on every changed file with `--max-warnings 0` exit 0.  
  
**SalsaSegura — School & Performance Team Findings**

## **1. Executive summary**

The existing database supports dance schools, instructors and artists independently. However, it lacks the relationships and media infrastructure necessary to properly showcase dance performance teams within school profiles.

A school should be more than a business listing. It should showcase its instructors, performance teams, classes, achievements and community.

## **2. Current findings**


| Area                | Finding                                                        | Priority |
| ------------------- | -------------------------------------------------------------- | -------- |
| School pictures     | 74 schools missing primary pictures at the latest audit        | High     |
| Performance teams   | No dedicated school-to-team relationship                       | High     |
| Artist directory    | Only four active artist records at the latest audit            | High     |
| Dance performers    | Only one registered individual dance performer                 | High     |
| School galleries    | No dedicated gallery table                                     | High     |
| Cover photographs   | No dedicated school cover image field                          | Medium   |
| Photo attribution   | No shared media attribution registry                           | High     |
| Social media        | Missing Instagram information across the audited schools       | Medium   |
| Performance history | Existing event-to-artist relationship can be reused            | Medium   |
| Ownership           | Existing entity claim infrastructure can potentially be reused | Medium   |


## **3. Recommended entity architecture**

Performance teams should be registered as group artists, rather than introducing another independent entity type that duplicates the existing artist model.  
  
![](data:image/svg+xml;charset=utf-8,%3Csvg%20font-family%3D%22-apple-system%2C%20%26quot%3Bsystem-ui%26quot%3B%2C%20%26quot%3BSegoe%20UI%26quot%3B%2C%20sans-serif%22%20font-weight%3D%22430%22%20data-d-component%3D%22svg%22%20fill%3D%22currentColor%22%20style%3D%22color%3Argb(255%2C%20255%2C%20255)%22%20viewBox%3D%220%200%20340%20280%22%20width%3D%22100%25%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Crect%20x%3D%2295%22%20y%3D%228%22%20width%3D%22150%22%20height%3D%2243%22%20rx%3D%228%22%20fill%3D%22%232563eb%22%20fill-opacity%3D%22.13%22%20stroke%3D%22%232563eb%22%2F%3E%3Ctext%20x%3D%22170%22%20y%3D%2226%22%20font-size%3D%2213%22%20font-weight%3D%22bold%22%20text-anchor%3D%22middle%22%20fill%3D%22currentColor%22%3EDance%20School%3C%2Ftext%3E%3Ctext%20x%3D%22170%22%20y%3D%2240%22%20font-size%3D%2210%22%20text-anchor%3D%22middle%22%20fill%3D%22currentColor%22%3EExisting%20schools%20entity%3C%2Ftext%3E%3Cpath%20d%3D%22M170%2051%20V72%20H56%20V90%20M170%2072%20V90%20M170%2072%20H284%20V90%22%20stroke%3D%22currentColor%22%20stroke-opacity%3D%22.45%22%20fill%3D%22none%22%2F%3E%3Crect%20x%3D%223%22%20y%3D%2290%22%20width%3D%22108%22%20height%3D%2242%22%20rx%3D%226%22%20fill%3D%22%2364748b%22%20fill-opacity%3D%22.10%22%20stroke%3D%22%2364748b%22%2F%3E%3Ctext%20x%3D%2257%22%20y%3D%22114%22%20font-size%3D%2210.5%22%20font-weight%3D%22600%22%20text-anchor%3D%22middle%22%20fill%3D%22currentColor%22%3EInstructors%3C%2Ftext%3E%3Crect%20x%3D%22116%22%20y%3D%2290%22%20width%3D%22108%22%20height%3D%2242%22%20rx%3D%226%22%20fill%3D%22%2364748b%22%20fill-opacity%3D%22.10%22%20stroke%3D%22%2364748b%22%2F%3E%3Ctext%20x%3D%22170%22%20y%3D%22114%22%20font-size%3D%2210.5%22%20font-weight%3D%22600%22%20text-anchor%3D%22middle%22%20fill%3D%22currentColor%22%3EPerformance%20teams%3C%2Ftext%3E%3Crect%20x%3D%22229%22%20y%3D%2290%22%20width%3D%22108%22%20height%3D%2242%22%20rx%3D%226%22%20fill%3D%22%2364748b%22%20fill-opacity%3D%22.10%22%20stroke%3D%22%2364748b%22%2F%3E%3Ctext%20x%3D%22283%22%20y%3D%22114%22%20font-size%3D%2210.5%22%20font-weight%3D%22600%22%20text-anchor%3D%22middle%22%20fill%3D%22currentColor%22%3EClasses%3C%2Ftext%3E%3Cpath%20d%3D%22M170%20132%20V153%22%20stroke%3D%22currentColor%22%20stroke-opacity%3D%22.5%22%2F%3E%3Crect%20x%3D%22103%22%20y%3D%22153%22%20width%3D%22134%22%20height%3D%2244%22%20rx%3D%227%22%20fill%3D%22%2316a34a%22%20fill-opacity%3D%22.1%22%20stroke%3D%22%2316a34a%22%2F%3E%3Ctext%20x%3D%22170%22%20y%3D%22171%22%20font-size%3D%2212%22%20font-weight%3D%22600%22%20text-anchor%3D%22middle%22%20fill%3D%22currentColor%22%3EArtist%20profiles%3C%2Ftext%3E%3Ctext%20x%3D%22170%22%20y%3D%22185%22%20font-size%3D%2210%22%20text-anchor%3D%22middle%22%20fill%3D%22currentColor%22%3EGroup%20%C2%B7%20Dance%20performer%3C%2Ftext%3E%3Cpath%20d%3D%22M170%20197%20V212%20H57%20V228%20M170%20212%20V228%20M170%20212%20H283%20V228%22%20stroke%3D%22currentColor%22%20stroke-opacity%3D%22.45%22%20fill%3D%22none%22%2F%3E%3Crect%20x%3D%223%22%20y%3D%22228%22%20width%3D%22108%22%20height%3D%2237%22%20rx%3D%226%22%20stroke%3D%22%2364748b%22%20fill%3D%22%2364748b%22%20fill-opacity%3D%22.10%22%2F%3E%3Ctext%20x%3D%2257%22%20y%3D%22250%22%20font-size%3D%2211%22%20text-anchor%3D%22middle%22%20fill%3D%22currentColor%22%3ETeam%20members%3C%2Ftext%3E%3Crect%20x%3D%22116%22%20y%3D%22228%22%20width%3D%22108%22%20height%3D%2237%22%20rx%3D%226%22%20stroke%3D%22%2364748b%22%20fill%3D%22%2364748b%22%20fill-opacity%3D%22.10%22%2F%3E%3Ctext%20x%3D%22170%22%20y%3D%22250%22%20font-size%3D%2211%22%20text-anchor%3D%22middle%22%20fill%3D%22currentColor%22%3EMedia%20gallery%3C%2Ftext%3E%3Crect%20x%3D%22229%22%20y%3D%22228%22%20width%3D%22108%22%20height%3D%2237%22%20rx%3D%226%22%20stroke%3D%22%2364748b%22%20fill%3D%22%2364748b%22%20fill-opacity%3D%22.10%22%2F%3E%3Ctext%20x%3D%22283%22%20y%3D%22250%22%20font-size%3D%2211%22%20text-anchor%3D%22middle%22%20fill%3D%22currentColor%22%3EPerformances%3C%2Ftext%3E%3C%2Fsvg%3E)

This architecture allows a performance team to have its own identity while remaining associated with one or multiple schools.

## **4. Recommended database additions**

### `school_performance_teams`

Connect existing school records to group artist profiles.


| Field               | Purpose                                             |
| ------------------- | --------------------------------------------------- |
| `id`                | Unique relationship ID                              |
| `school_id`         | References schools                                  |
| `artist_id`         | References artists                                  |
| `relationship_type` | Resident team, affiliated or independent            |
| `level`             | Student, amateur, semi-professional or professional |
| `status`            | Active, inactive or archived                        |
| `featured`          | Feature team on school profile                      |
| `position`          | Carousel display order                              |
| `source_url`        | Affiliation evidence                                |
| `verified_at`       | Last verification date                              |
| `created_at`        | Record creation date                                |
| `updated_at`        | Record modification date                            |


### `artist_members`

Supports individual dancers belonging to performance teams.


| Field              | Purpose                                    |
| ------------------ | ------------------------------------------ |
| `group_artist_id`  | Performance team                           |
| `member_artist_id` | Individual performer                       |
| `role`             | Dancer, director, choreographer or captain |
| `joined_at`        | Membership start                           |
| `left_at`          | Membership end                             |
| `status`           | Current membership status                  |


### `entity_media`

A shared media registry for schools, performers and other existing entities, with integrity-enforced entity references.


| Field             | Purpose                   |
| ----------------- | ------------------------- |
| Entity reference  | Media ownership           |
| `media_type`      | Image or video            |
| `media_role`      | Primary, cover or gallery |
| `storage_path`    | Supabase Storage location |
| `source_url`      | Original media source     |
| `copyright_owner` | Rights holder             |
| `license`         | Usage authorization       |
| `attribution`     | Photographer credit       |
| `review_status`   | Moderation status         |
| `position`        | Gallery order             |
| `alt_text`        | Accessibility             |


## **5. Recommended school profile experience**

[SYC Teams — Salsa y Control](https://images.openai.com/static-rsc-4/y4q92UFfkapIiKzd6tQTieODZOUbTL2TsnOnjvIGn5tumT9b_XZXJTR55fH4EMJvdwS4i9HnWpZk5uCZrfbihJQh0G5TWgnr2umHtLm5Rdraey4QC3BKlhV18eW45CGU3Kg4UsdFPblRSFzMnWKQPP3RZSGlJZEqghBtBJLuXIE?purpose=inline)

[salsaycontrol.com](http://salsaycontrol.com)

# **Salsa y Control**

Boston, Massachusetts · Salsa & Bachata

Overview

Classes

Instructors

++Teams++

Gallery

### **Performance teams**

[SYC Teams — Salsa y Control](https://images.openai.com/static-rsc-4/4qZ3Gj2fIb0yMUJKMuNk21oXnTe4ugohFeNXjSv76GSGP4j52C_wj__NbUfjELDNxwve-lMHBFm9nIQdoLZTED1wp_R2PfYRB_ct00hcrFClY1s4l0FEjTILxeg_xyoO4kSUIm5z9Y3R4MWN_XNPJN_jzQDK0JrWgfEfw1csYaA?purpose=inline)

**SyC Picante**

View team profile

[SYC Teams — Salsa y Control](https://images.openai.com/static-rsc-4/YeORyGtoKKAsdt2wBtk3CqUAt0WRee3u-odtu4_-DjgQVg1hXLT9pUkGi3TbHKs4Ttu2KghNwSqBvrYwaGCFx5yv7gFJnykCUEwDLL8XCQEg9HOknJqjQvLNONWtwCYCaQ7MOrUh-t17OpKMhtK6BXuvEIWrt-GDmqerwyK_kxw?purpose=inline)

**SyC Sabor**

View team profile

[SYC Teams — Salsa y Control](https://images.openai.com/static-rsc-4/m3coQyMtvTASFNMvFPimfmzEjq0t8Xu6AacYbRXe_yHKHO8TNDmXILid0CxuODR_KY7SxzNe3iMsngIVrZPRZTa5jqV8DQnSPlLLsdpTUqNgH1dVFfYs6LWXBEh7jDu5kirePTG9cf-x_iEfq58JwkvJJw8my5k6pzb-qU63Mp4?purpose=inline)

**SyC Sazón**

View team profile

### **Upcoming classes**

Automatically populated from the school's class schedule.

Illustrative school profile concept, not the current production interface.

## **6. Initial performance team candidates**


| School               | Team                  | Market |
| -------------------- | --------------------- | ------ |
| Salsa y Control      | SyC Picante           | Boston |
| Salsa y Control      | SyC Sabor             | Boston |
| Salsa y Control      | SyC Sazón             | Boston |
| Cucala Dance Company | Performance Company   | NYC    |
| Yamuleé              | Yamuleé Dance Company | NYC    |
| Balmir               | Balmir Dance Company  | NYC    |


Confirm current team names, affiliations, activity and image permissions before publishing.

## **7. Implementation phases**

### **Development checklist**

0 of 7

**Phase 1 — Database foundation**

Create relationship tables, constraints, permissions and indexes.

**Phase 2 — Data enrichment**

Register existing performance teams and associate them with their schools.

**Phase 3 — Media management**

Implement authorized photo imports, galleries and attribution.

**Phase 4 — School carousel**

Display linked performance teams dynamically on school pages.

**Phase 5 — Performer profiles**

Add members, biographies, videos, upcoming performances and booking options.

**Phase 6 — Owner management**

Allow authorized school and team managers to maintain their information.

**Phase 7 — Discovery**

Enable users to discover performance teams by city, dance style and upcoming events.

## **8. Strategic recommendation**

The biggest opportunity is connecting SalsaSegura's existing entities into a **dance community directory**, not simply adding more pictures.

A dancer discovering a school should be able to explore its instructors, performance teams and upcoming events. Similarly, someone watching a performance should be able to find the team, its school and available training opportunities.

This creates meaningful discovery paths while encouraging schools and performers to claim and maintain their own profiles.

**Implementation status:** These are findings from the existing database and proposed improvements. The new relationship tables, performance team records, media registry and school carousels have not yet been implemented.

## 2026-12-08 — session 124 (public instructor profile)

- Session 124 was already implemented in `231d398` (public renderer, desk preview, canonical share), but its tracker row still read `todo` with blank model and date, so the master summary undercounted done work. The row now records the re-verification run rather than the original implementation. Check the done rows against committed code before trusting a status count.
- The playbook's read paths are stale: `src/features/entities/profile-kit/` moved to `src/components/profile/` in `1a38ea4`. Sessions 114 and 120 read this playbook, so they will look for `ProfileHero.tsx` in the wrong folder.
- Browser evidence in the 124 handoff (disposable WebKit fixtures at 390 and 1280) cannot be reproduced in a harness without the eval `browser`, so a later run can only re-verify typecheck, lint and Vitest. Re-shoot the widths before a phase-14 report cites them.
- Swept every playbook for `src/` paths that no longer exist. The 15 files behind sessions 101–145 are clean again: `entitiesRepo`/`djBooking` moved into `api/`, `model.ts` is `model/index.ts`, tests moved into `tests/`, `Dj*` into `profiles/dj/`, `InstructorProfile` into `profiles/instructor/`, directory screens into `directory/`. 22 archived playbooks (003–058) still cite other pre-move paths (DJ, directory and repo files); leave archived history alone. Every `ProfileShell` path is gone: 111, 149, 152, 106, 116 and the archived 008, 035, 039–041, 045, 046, 048 now point at `src/components/profile/profile.css` (`.pf-page`), each with a note that their class names and line numbers predate `1a38ea4`. 098's `src/features/flyer-import/` is its own planned target, not a stale read, so it stays.
- `ProfileShell.tsx`/`.css` is genuinely gone: `1a38ea4` deleted it and its page frame now lives in `src/components/profile/profile.css` as `.pf-page`. Five archived playbooks (008, 040, 041, 045, 046) still name `ProfileShell` in their historical result paragraphs, where it records what those sessions did; read them as history, not as a file to open.

## 2026-12-08 — session 159 (reduced-motion scrolling)

- The global smooth-scroll rule is now inside `@media (prefers-reduced-motion: no-preference)`. Callers that pass no `behavior` inherit it, which covers AnalyticsMonitoring, ComposerIntro, AdminViewTabs, EntityDirectoryPage, DjPerformances, HelpGuidePage, ProductPage and AdminLayout without per-call checks.
- `ProfileEditPage` was the only caller forcing `behavior: "smooth"` and therefore bypassing the preference; it now inherits the computed value. `BulkFlyerImportPage` keeps `"instant"`, and `FormErrorSummary`, `InstructorInquiryEntry` and `SubmitEventPage` keep their explicit reduce-to-`auto` branches.
- Schedule-X's own stylesheet still sets `scroll-behavior: smooth` on `.sx__view-container` and `.sx__list-wrapper`. That is library-internal scrolling and outside this session's `html` rule; revisit it only if calendar paging proves to animate under reduced motion.
- Proof: built CSS keeps the media query; headless Chrome reports `smooth` normally and `auto` with `--force-prefers-reduced-motion`. No database change.

## 2026-12-08 — session 116 (teaching credits on the profile and desk)

- The 115 read `public_educational_events` has no event type, so an event left unclassified cannot fall back to "its existing type label" as the playbook asks. It renders with no format label instead. Closing that gap is a read change (new key), not a UI one.
- Recurrence arrives pre-expanded as `occurrences[{date, cancelled}]`, so the profile never expands weeks itself. That is why a weekly class can be one row with its next three dates while a cancelled date still shows in the past list.
- The desk panel needed no new RPC: `my_event_credit_requests`/`my_event_credit_invites` plus the existing accept, decline and remove functions gave every state the playbook asked for. Anything else would have been a new write path.
- Check order that worked: `tsc` first (it caught the test-mock spread typing), then scoped ESLint, then the two new Vitest files, then the six that already existed.
