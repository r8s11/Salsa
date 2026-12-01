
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
