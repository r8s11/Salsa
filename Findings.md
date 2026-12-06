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
