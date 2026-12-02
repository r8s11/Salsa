## 2026-12-01 — Triage

Every finding recorded before this entry, from 2026-11-27 to 2026-12-01, was checked against the code and moved into sessions in [docs/plans/phases.md](docs/plans/phases.md) (sessions 1–15). The original entries remain in git history. Append new findings below.

## 2026-12-01 — Triage (second)

The impeccable polish run and the critique + audit run on `src/features/entities/components/` (both 2026-12-01) were checked against the code and moved into [docs/plans/phases.md](docs/plans/phases.md): new sessions 35–39 (stage A), 40 (B), 44 (C), 41–43 and 45–48 (new stage J, directory and profile usability), and 49 (parked: apply DJ migrations to the dev database); session 8 widened to cover the entity-component type sizes and profile card radius. The original entries remain in git history. Append new findings below.

## 2026-12-01 — Session 6 onboarding browser check

- **Onboarding City select in WebKit.** At 390px and 1280px the native select measured 23px tall and showed pale text against a light control. When addressing the directory select issue in session 41, check this onboarding control too. Preserve keyboard behavior and verify a 44px target and 4.5:1 text contrast on iOS Safari.

## 2026-12-01 — Session 7 DJ soft-retro exceptions

- **The session 7 brief was stale on Georgia.** It said the Georgia heading is "used only by the golden-era theme"; `DjProfile.css:32-33` applies it to `classic-vinyl` and `golden-era` panel `h1`/`h2`. `DESIGN.md` documents both. Session 8 must read the new "DJ profile: soft-retro exceptions" section before snapping any radius in `DjProfile.css`: the 11px title bar and the three 10px corners are recorded as DJ-local, not tokens.
- **`npm run check:docs` fails on an uncommitted AGENTS.md edit, not on doc content.** The protected Trail block lost its "Learnings" subsection (trail tooling rewrite; `.trail/hook.cjs` is modified in the same tree), so its SHA-256 no longer matches the reviewed baseline and the script exits 1 with "AGENTS.md: protected Trail block differs from reviewed SHA-256 baseline". The same script prints "Documentation checks passed." at HEAD in a clean worktree. Needs an owner decision: restore the block, or accept the tooling rewrite and update the baseline in `scripts/docs-instructions.json` in the same change. Until then every doc session reports this failure.

## 2026-12-01 — Session 40 tokens for profile literal colors

- **`.env.local` points the dev app at a LAN Supabase that is down.** `VITE_SUPABASE_URL=http://192.168.1.159:54331` in `.env.local`; that host now answers ECONNREFUSED, so the long-running `vite --host` server on :5173 renders empty pages and city pickers ("Cities didn't load"). UI sessions must start their own vite with `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY` from `.env` (process env wins over `.env.local`) plus `VITE_POSTHOG_HOST` from `.env.local`, or revive the LAN stack. Session 40 verified against prod data on two throwaway servers (:5198 changed, :5199 HEAD), both since stopped.
- **No live data renders the rose "Next up" card or a non-past date tile.** Prod has 36 upcoming events, none with `artist_id`, and no instructor/school/DJ page shows `.profile__next`; the LAN snapshot did. `--on-rose`, `--glass-on-accent` and `--red-border` are therefore verified by byte equality with the literals they replaced, not by a rendered page. If the LAN database comes back, re-check those three on an instructor page with an upcoming class.
- **Hover-tint sprawl is deliberate.** Session 40 added three tertiary hover strengths (0.22/0.24/0.28) and two row-hover strengths (0.04/0.05) because collapsing them would change pixels. An owner who wants one hover tint per family should decide the target alpha and accept the visible change in the same session.

## 2026-12-01 — Session 8 snap public-entity and workspace radii and type

- **`.profile__card` now uses `--radius-lg`, not `--radius-xl`.** Snapped to match the sibling body cards (`.profile__places`); `--radius-xl` is reserved for the hero and documented in DESIGN.md Shapes. This is a visible 24px→16px change on profile body cards — expected conformance, not a regression.
- **Residual off-ramp values left on purpose (out of the session 8 brief):** `EntityDirectoryPage.css` `0.78rem` on `.entity-directory__result-kind`, and any off-ramp font sizes outside the named files. A future type-conformance pass should sweep the whole repo against the ramp (0.6875/0.75/0.8125/0.875/0.9375/1/1.125/1.25/1.375/1.5rem) rather than file-by-file.
- **Workspace editor surfaces were not rendered.** `/host` and `/admin` need sign-in, which a headless check cannot do without credentials (and signing up would be a production write). Their radius/type snaps (`InstructorField`, `workspace.css`, claim dialog) are verified by the `rg` check and token values only; re-check visually once a signed-in session is available.

## 2026-12-01 — Session 9 larger record picker on touch

- **The On My Turntable picker cannot be rendered from prod data.** `DjMusicPlayer` only draws `.dj-retro__records` when `tracks.length > 1`, and no prod DJ has two recognized music links (only `djsegura`, a single Spotify playlist); the LAN dev DB that had multi-record DJs is down. The 44px touch target is therefore verified by coarse-pointer emulation (Chromium + iPhone 13: `matchMedia('(pointer: coarse)')` true, CSSOM rule = 44px) rather than a rendered box. When the LAN database returns, re-measure a multi-record DJ page at a touch viewport to close the loop.

## 2026-12-01 — Session 10 taller claim footer links

- **Claim/help links use a 24px target, not the 44px house pattern.** The brief asked for "at least 24px" on secondary inline text links (the WCAG 2.5.8 minimum); `--` 44px remains for primary controls. Both `.entity-claim-control__link` and `.context-help a` now use `inline-flex` + `min-height: 24px` with font-size/line-height untouched, so text layout is unchanged. If a future audit wants these at 44px, that is a visible change to the footer/help rhythm and needs its own session.

Make sure that when I share a DJ profile, when you share a DJ profile artist or something, it shows in the style of a vinyl cover. Just something different, just like you do when you share events in Instagram or social media in the banner when you put it on your WhatsApp or something. Make sure it's something different, more theme like 70 fania and Salsa Segura Colors  
  
On the DJ profile, do not let any changes to the columns adjacent affect the column next door. Example, when somebody turns on the player, it expands vertically and it vertically expands the profile picture and heading of the profile.

## 2026-12-01 · impeccable polish src/features/workspaces/pages/

Fixed in this run: DJ booking/guestbook inquiry rows got a dedicated two-column grid with a labelled status line (Pending/Visible/Hidden instead of raw enum text), wrapping meta segments instead of dot-joined runs, and a 44px mailto target; guestbook rows no longer hang state in the 22px margin column. Mobile team rows keep role select and Remove side by side under the name; role selects and all body controls reach 44px on phones and coarse pointers; workspace inputs use 16px on phones so iOS does not zoom. Booking toggle checkbox uses --admin-brand instead of public --red and no longer stretches. Claims inbox: 44px back link and listing-title links, tightened heading/list rhythm, consistent note and action spacing.

Recommended Actions:
1. workspace.css:107 `.ws-denied__title` uses literal 1.25rem off the DESIGN.md type ramp (detector advisory, pre-existing); snap to a documented step in a future pass.
2. Desktop desk actions stay 34px by design contract (DESIGN.md desk-action height); phone/coarse-pointer coverage now 44px. No change requested.
3. Sessions 65/66 (docs/plans/phases.md) own workspace status/navigation and claim next-step copy; this run deliberately did not touch that scope.

## 2026-12-01 · impeccable polish src/features/admin/components/shell/ (modern-web-guidance)

Fixed in this run: AdminViewTabs selected state now styles from aria-selected with a constant font weight (no width jump on selection) and a pseudo-element border underline that survives forced-colors mode; tabs are 44px tall; the selected tab scrolls into view inside the tablist on selection (scrollIntoView block/inline nearest); phone/coarse-pointer view select is 44px at 16px so iOS does not zoom. Removed aria-controls from tabs (no screen reader uses it; Modern Web Guidance tabs guide) and the now-unused panelId prop across all 10 call sites; activity/venues/tags panels were role="region" with dangling aria-controls — now real tabpanels labelled by their selected tab, ids aligned (admin-activity-panel, admin-venues-panel, admin-taxonomy-panel). Sidebar collapse toggle 44px; page-header action buttons 44px on phones/coarse pointers; theme radios keep their wrapping label as the accessible name (redundant aria-label removed). jsdom scrollIntoView no-op polyfill added to src/test/setup.ts alongside the existing scrollTo mock.

Recommended Actions:
1. AdminPageHeader.css:10,36 literal 2.25rem/2.5rem h1 sizes are off the DESIGN.md type ramp (detector advisories, pre-existing); snap to documented steps in a future pass.
2. AdminFounderRequestsTable.test.tsx has 2 pre-existing timezone-sensitive failures ("Sep 1/Sep 2, 2026" local-date assertions); unrelated to this run, reported only.
3. Drawer is a custom overlay in AdminLayout (useAccessibleDialog), not the native dialog/popover pattern from the Modern Web Guidance navigation-drawer guide; converting it is a behavior-level change outside a polish run — candidate for a dedicated session.

## 2026-12-01 · impeccable polish src/features/host/components/ (modern-web-guidance)

Fixed in this run: HostDashboard content wrapped in .host-desk so its ContextHelp aside takes the operator palette (admin border/text/brand tokens) instead of the public Ritmo Vivo gold rule and inherited gold links; help links reach 44px on phones/coarse pointers. Shared desk.css phone/coarse media now give count links (awaiting review / drafts / nights ahead) and the "All my events" measure link 44px targets — agate type unchanged, hit area only. Desktop desk actions stay 34px per DESIGN.md.

Recommended Actions:
1. Session 64 (docs/plans/sessions/064-host-desk-next-actions.md) owns the task-first Host desk rework (next action per membership, listing actions beside listings); this run deliberately did not touch that scope.
2. ContextHelp's base styles (src/features/help/help.css) still use public --gold tokens on every surface; other operator surfaces embedding it (workspace pages) may want the same scoped override — candidate for a shared .admin-shell .context-help rule in a future pass.
3. toHostListing "tonight" check uses new Date(event_date).toDateString() in the viewer's zone (HostDashboard.tsx:275); the repo time rule prefers Temporal with the event/metro zone — behavior change, left for a dedicated session.

## 2026-12-01 — impeccable polish src/components/layout/

Fixed in this run: desktop nav hover no longer changes weight (1.4px neighbour shift); desktop Sign In demoted to gold-outline secondary (matches drawer and the header comment); drawer `◆` glyph markers replaced with lucide `Diamond`, Shop row marker hidden behind its toggle; dead hidden "Explore Salsa Segura" span removed; mobile sheet `overscroll-behavior: contain`; shop menu radius → `--radius-md`; hamburger and nav underline transitions honour reduced motion; forced-colors current-page cues for header links and dock tabs; dock hover gated on `(hover: hover)`; footer links left-align their text; error page uses the logo instead of a kicker label, `--text-muted` instead of undefined `--muted`, balanced h1; `html:has(.site-header)` scroll-padding clears the sticky header and phone dock (WCAG 2.4.11).

Recommended Actions:
1. `src/components/layout/Header.tsx` account menu: replace `<details>/<summary>` with a `<button aria-expanded>` + `popover="auto"` panel (Modern Web Guidance: summary role announces inconsistently); native popover would also replace the manual outside-click/Escape handlers.
2. `src/components/marketing/Hero.tsx:375` (`hero-ticker-dot`) and `src/pages/UserEventEditPage.tsx:413` still use `◆` glyphs as icons; DESIGN.md Don't bans glyph icons.
3. `src/components/layout/Footer.css` `.footer-link` keeps `min-width: 44px`, so short labels ("Call") carry trailing slack and uneven row gaps; consider an `::after` hit-area extension instead of a min-width box.
4. Detector, pre-existing: `Header.css:492` drawer label clamp 1.6rem–2.15rem off the type ramp; `Header.css:956` shop-menu shadow `rgba(0,0,0,0.6)` undocumented colour; `MobileTabBar.css:91` badge 0.625rem off the ramp.
5. `src/components/layout/GlassSurface.tsx` picks the SVG filter path by user-agent sniffing; prefer `CSS.supports("backdrop-filter", "url(#x)")` alone.

## 2026-12-01 — impeccable polish src/components/desk/

Fixed in this run: set-column entry titles were unclassed links, so the admin shell's anchor rule painted them brand rose (#be123c / #fb7185 — the Tonight state colour) and underlined; they now carry `desk__entry-link` and read as strong type. Removed `.desk :focus-visible`, which only shrank focused controls' radius 8px→4px (the admin shell owns the ring). Open galley entries without a flyer no longer indent their detail behind an empty 132px column. `DeskSkeleton` now carries "Loading…" for assistive tech and stays visible in forced colors. `DeskMeasure` heading ids come from `useId` (titles could collide). Leaving rows collapse from natural height via `interpolate-size` where supported (Modern Web Guidance), falling back to the old midpoint drop.

Recommended Actions:
1. `src/components/desk/Desk.tsx` (`buildDivisions`, `formatEntryDate`, `formatEntryTime`) and `OperatorDesk.tsx` `isToday` bucket and print event times in the viewer's zone via `new Date`; the time rule wants `timeZoneForDisplay()` / Temporal. Needs a zone on `DeskListing` (behaviour change; same deviation as `toHostListing`).
2. `src/components/desk/desk.css` ≤639px: the sticky `.desk__rule` (date, Create event, counts) stands ~270px under the 64px admin topbar, ~40% of an 844px phone; consider letting only the counts row stick.
3. `src/styles/admin.css` `--admin-brand-ring` (50–60% rose) composites to ~2.3:1 on white and ~2.0:1 on dark — below the 3:1 non-text minimum; still used by `.admin-input/.admin-select/.admin-textarea:focus-visible`.
4. `src/components/desk/desk.css` mobile `.desk__rule` pads `env(safe-area-inset-top)` though it sits under the topbar, not the screen edge; harmless today only because `index.html` lacks `viewport-fit=cover`.
5. `src/components/desk/desk.css` `.desk__entry-flags` wears `--desk-unset` for "No venue/No flyer" on published rows; confirm missing data counts as Unset work under the State-Only Rule, or give flags a neutral ink.

## 2026-12-02 · session 25 (Email preferences)

1. `src/pages/account/ProfileEditPage.css` `.profile-edit-page__switch` renders 42×24px on phones and desktop (measured in a harness at 390 and 1280); only the switch is the control, so the notification and privacy toggles miss the 44px touch-target rule. Enlarge the hit area (padding or a label-wide button) without changing the drawn switch.
2. The DJ follower/comment emails need `20261201160000_notifications.sql` and `20261201170000_dj_notification_emails.sql` applied, the `dj-notification-emails` function deployed with `DJ_NOTIFICATION_SCHEDULER_SECRET`, and `supabase/manual/dj-notification-email-scheduler.sql` run with `-v activate=true` after a live send check. Until then the switches correctly say "Not sending yet".

## 2026-12-02 — phases session 51 (shared posting) follow-ups

- Production `supabase_migrations.schema_migrations` has no rows for `20261201060000`–`20261201210000` (16 DJ migrations), although their tables and functions exist in production. A future migration push would try to re-run them. Compare each against production and insert only the missing history rows.
- Member posts that keep entity links (venue, organizer, artist, school) still go to moderator review, by owner choice, until lineup credits land (sessions 52–53). Revisit once credits exist.
- "Post a night" and other `desk__action` links are 34px tall at desktop widths; check the desk action style against the 44px touch-target rule.
- The calendar dialog's flyer hint still says the poster is created "once it's approved", which reads wrong for members whose single events publish straight away.
