
## 2026-12-01 — Triage

Every finding recorded before this entry, from 2026-11-27 to 2026-12-01, was checked against the code and moved into sessions in [docs/plans/phases.md](docs/plans/phases.md) (sessions 1–15). The original entries remain in git history. Append new findings below.

## 2026-12-01 — Triage (second)

The impeccable polish run and the critique + audit run on `src/features/entities/components/` (both 2026-12-01) were checked against the code and moved into [docs/plans/phases.md](docs/plans/phases.md): new sessions 35–39 (stage A), 40 (B), 44 (C), 41–43 and 45–48 (new stage J, directory and profile usability), and 49 (parked: apply DJ migrations to the dev database); session 8 widened to cover the entity-component type sizes and profile card radius. The original entries remain in git history. Append new findings below.

## 2026-12-01 — Session 6 onboarding browser check

- **Onboarding City select in WebKit.** At 390px and 1280px the native select measured 23px tall and showed pale text against a light control. When addressing the directory select issue in session 41, check this onboarding control too. Preserve keyboard behavior and verify a 44px target and 4.5:1 text contrast on iOS Safari.

## 2026-12-01 — Session 7 DJ soft-retro exceptions

- **The session 7 brief was stale on Georgia.** It said the Georgia heading is "used only by the golden-era theme"; `DjProfile.css:32-33` applies it to `classic-vinyl` and `golden-era` panel `h1`/`h2`. `DESIGN.md` documents both. Session 8 must read the new "DJ profile: soft-retro exceptions" section before snapping any radius in `DjProfile.css`: the 11px title bar and the three 10px corners are recorded as DJ-local, not tokens.
- **`npm run check:docs` fails on an uncommitted AGENTS.md edit, not on doc content.** The protected Trail block lost its "Learnings" subsection (trail tooling rewrite; `.trail/hook.cjs` is modified in the same tree), so its SHA-256 no longer matches the reviewed baseline and the script exits 1 with "AGENTS.md: protected Trail block differs from reviewed SHA-256 baseline". The same script prints "Documentation checks passed." at HEAD in a clean worktree. Needs an owner decision: restore the block, or accept the tooling rewrite and update the baseline in `scripts/docs-instructions.json` in the same change. Until then every doc session reports this failure.
