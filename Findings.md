
## 2026-11-27 — impeccable recraft (new-work, surface scope) — /about

Recommended Actions:
- Built "Lit Cities" composition: dot-world map with live per-city glows from `public_active_metros`, disc as origin marker tied to Boston, city ledger, review route, directory index, two-audience close. Community-first copy added.
- Finish review: `fix`. Both material fixes applied (fallback copy no longer claims coverage; direction contract updated so the disc sits beside Boston rather than covering the lit cities).
- Open advisory: hero h1 `clamp(2.5rem, 4vw, 3.75rem)` is off the DESIGN.md type ramp; disc gradient literals (#ef2c58, #9c1035) carried from the previous page. Document or tokenise.
- Open: `routeMeta.about.description` still reads as a contact-page description; rewrite for the About page.

## 2026-11-27 — impeccable doctor / design-compact

Recommended Actions:
- Enable the design detector with `impeccable hooks on` if wanted.
- Check the short-link example and palette declarations against source before any future `impeccable document` refresh. Compaction preserves the full spec; it does not reconcile those findings.

## 2026-11-27 — impeccable document / hooks on / polish

Recommended Actions:
- Use the merged DESIGN.md and its sidecar for current guidance. The full reference remains intact; doctor now reports document length only.
- Reload the supported harness to pick up the installed design hook.
- Keep the About mobile spacing change and the single shared VenueMapCard on school profiles. Do not ship live-preview scripts or unresolved Desk variants.

## 2026-11-30 — Impeccable: DJ profile (soft-retro reference)

Recommended actions:
- Preserve the supplied rounded portrait, inset music deck, and fitted title-bar corners as DJ-local exceptions; the detector flagged their radii and shadow as advisory.
- Before publishing, check the first DJ-supplied music link in its third-party player. The provider can restrict playback even for a valid URL.

## 2026-11-30 — impeccable polish (onboarding page, src/pages/account/OnboardingPage)

Recommended Actions:
- Fixed: define `.onboarding-page__visually-hidden`; the native "Choose File" control and the loading status text were visible.
- Fixed: username field stretches to full width on phones (column flex row used `align-items: flex-start`).
- Fixed: photo picker is keyboard-reachable through the real file input; focus ring drawn on the visible label.
- Fixed: Skip and Continue refresh the cached own profile before leaving, so RequireOnboarding no longer bounces back to /onboarding.
- Fixed: the person's current username no longer reads as "taken".
- Open (advisory): replace literal colors at OnboardingPage.css lines 50, 252, 253, 304 with DESIGN.md tokens.
- Open: card declares both a border and a wide soft shadow; pick one elevation.
- Open: `check_username_available` RPC counts the caller's own row; exclude `auth.uid()` server-side in a future migration.

## 2026-11-30 — impeccable detect + critique pass: DJ profile Phase 1 (`/dj/:slug`, DJ workspace Profile)

Recommended Actions
1. [P2] Location line shows the metro slug in lower case ("DJ · new york city, NY, US"). `entityLocation()` passes `city` through raw; map metro slugs to metro names for DJ, instructor and venue pages.
2. [P2] Mobile reading order puts "Contacting" and "profile link" panels before On My Turntable (about 1.5 screens down at 390px). Consider moving the turntable directly under the identity panel on narrow screens without breaking DOM/visual order (e.g. render it inside the left column below identity on < 761px).
3. [P2] Desktop left column ends well above the right column. Fill only with real data (e.g. a "Details" table: based in, specialties, residencies) rather than placeholders.
4. [P3] Record picker buttons in On My Turntable are 36px tall; raise to 44px on `(pointer: coarse)`.
5. [P3] Legacy radii in DjProfile.css (11px panel heading, 10px photo/deck/iframe) sit outside the DESIGN.md radius scale; snap to `--radius` / `--radius-md` or document the soft-retro exceptions in DESIGN.md.
6. [P3] Workspace Profile form for DJs is long (18 fields). Group into fieldsets (Profile, Music, Social links) with headings.
7. [P3] Claim footer "Sign in" / "Help with signing in" links measure under 24px tall (pre-existing, shared EntityClaimControl).

## 2026-12-01 — DJ profile Phase 2 (impeccable fallback review; launcher unavailable)

Recommended Actions:
1. Group the long DJ profile form into labelled sections (Identity, Photos, Music, Links, Appearance) with jump links for mobile.
2. Replace the confirm()-based in-app leave warning with an in-app dialog once the router uses a data router (`useBlocker`).
3. Admin shell styles leak into embedded public renderers (`header` reset, unclassed link color). Scope those resets to admin-owned components instead of per-surface overrides.
4. Add the missing `admin_organizer_request_counts` migration or remove its callers; admin pages get 404 locally.
5. Run an end-to-end photo upload against a local Edge runtime and Storage before deploying `dj-profile-photo`.

## 2026-12-01 · impeccable detect (DJ profile Phase 3)

Recommended Actions:
- Fixed in Phase 3: new flyer and directory radii now use `--radius-sm`, `--radius` and `--radius-md`.
- Open: DjProfile.css uses Georgia for the classic-vinyl and golden-era panel headings; add a serif to DESIGN.md typography or swap it for a documented face.
- Open: pre-existing off-scale radii (10px, 11px, 14px) and type sizes in DjProfile.css, PublicEntityPage.css and workspace.css; map them to the DESIGN.md scale in a separate pass.
- Open: after a Book This DJ inquiry is sent, the confirmation replaces the form; consider keeping the panel height stable so the page does not jump on phones.
