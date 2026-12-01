
## 2026-12-01 — Triage

Every finding recorded before this entry, from 2026-11-27 to 2026-12-01, was checked against the code and moved into sessions in [docs/plans/phases.md](docs/plans/phases.md) (sessions 1–15). The original entries remain in git history. Append new findings below.

## 2026-12-01 — impeccable polish `src/features/entities/components/`

Fixed in this run: school "Full calendar" link uses a drawn arrow icon instead of the `→` glyph; directory event cards show the date in the event's metro zone instead of the viewer's (`EntityDirectoryResults.tsx`); past-night rows no longer dim their meta line below 4.5:1 (only the date tile recedes); the DJ directory "Only DJs with upcoming performances" checkbox sits beside its label, and its radios and checkbox are 44px targets; off-scale radii in `EntityDirectoryPage.css`, `ProfileMediaStrip.css`, `ProfileShell.css` and `DjDirectoryPage.css` now use the radius tokens.

### Recommended Actions

1. **DJ pages cannot be checked locally.** The dev database (`192.168.1.159:54331`) returns 404 for `rpc/public_dj_directory`, so `/djs` shows "We couldn't load DJs" and no DJ profile renders. Apply the DJ Phase 1–3 migrations to the dev database before any DJ UI session.
2. **Mobile reading order differs from tab order on profiles.** `ProfileShell.css` (860px query) sets `.profile__main { display: contents }` and `.profile__past { order: 1 }`, so on phones Past nights appears after the side column but is reached before it by keyboard and screen reader. Move the section in the markup instead of using CSS `order`.
3. **"Full calendar" overpromises.** `SchoolProfile.tsx` links to the unfiltered `/calendar`, not this school's classes. Link to a filtered view (the school's metro page or a calendar filter), or relabel it.
4. **Instructor nights are unbounded.** `InstructorProfile.tsx` renders every upcoming and past night; weekly classes gave `/i/marcus-delgado` ten past rows, while schools cap past nights at 6. Apply the same cap, or page the list as `DjPerformances` does.
5. **Instructor "Listed alongside" is one flat list of 13 mixed kinds.** Cities, dance styles, schools, venues and organizers share one list. Group them by kind, or show styles as chips as the school page does.
6. **DJ directory filter layout at desktop.** The Profile radio fieldset is about three times taller than the selects, so Metropolitan area, Genre and Show DJs sit at the bottom of an empty band (`DjDirectoryPage.css`). Lay the radios in a row on wide screens, or move them under the selects.
7. **Profile style chips are 32px tall.** `ProfileShell.css` `.profile__styles .style-chip { min-height: 32px }` on school pages; DESIGN.md asks for 44px public targets, and DJ style chips already have a 44px hit area. Extend the hit area without growing the chip.
8. **Literal colors with no token.** `ProfileShell.css` uses `#fff` for headings, hovers and the rose "Next up" card, `rgba()` hover tints, a rose border `rgba(225, 29, 72, 0.35)` and the hero scrim `rgb(11 19 38 / …)`; `DiscoverHub.css` has an `rgba()` hover. No white or on-rose token exists. Add tokens to `global.css` and DESIGN.md, then swap.
9. **Off-ramp type sizes.** The detector flags `0.625rem` and `1.0625rem` in `ProfileShell.css`, `1.0625rem` and `1.1875rem` in `DiscoverHub.css`, and `1.1rem` in `EntityDirectoryPage.css`. Snap them to ramp steps (0.6875, 1, 1.125rem). Display clamps above 24px are surface-specific under DESIGN.md and can stay.
10. **Profile cards use `--radius-xl` (24px).** `.profile__card` in `ProfileShell.css`; DESIGN.md Shapes says cards use `--radius-lg` (16px). Decide whether profile cards are an exception, then document or snap.
11. **One term for artists.** The Discover chapter is titled "Artists", but its link reads "All instructors" and its empty state "No instructors listed in … yet" (`DiscoverHub.tsx`). Pick one term.
12. **Directory description names two cities.** `EntityDirectoryPage.tsx` meta description says "across Boston, New York, and other dance communities"; same issue as the About description in phases session 4.

Already planned, not repeated here: metro slugs on location lines (phases session 3), DJ soft-retro radii and Georgia (session 7), DJ record picker, turntable order, Details panel and booking panel height (sessions 9 and 11–13).
