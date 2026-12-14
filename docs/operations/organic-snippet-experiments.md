# Organic snippet experiments (session 343)

Evidence-based, reversible copy experiments for five public pages. Nothing was changed in this session; the proposed strings are exact so the change and its revert are one-line edits in `src/shared/seo/routeMeta.json`.

## What was actually observed, and what was not

- Observed on 2026-12-14: the `<title>` and meta description each public page serves right now (read from the live pages).
- Not observed: click-through rate, impressions, rankings. No Search Console or analytics access was used here, so no CTR number appears. A weak snippet is a judgment about match with intent, backed by the served text, not a measured CTR.

## Five pages, baseline and reason

| # | URL | Served title (baseline 2026-12-14) | Served description | Why the snippet may miss intent |
| --- | --- | --- | --- | --- |
| 1 | https://www.salsasegura.com/classes | `Find Salsa & Bachata Events \| Salsa Segura` | `Find salsa, bachata, and Latin dance socials, classes, and workshops by city.…` | A searcher asking for classes gets the homepage's generic events snippet; the word "classes" is buried and no city is named. |
| 2 | https://www.salsasegura.com/lessons | `Dance Lessons \| Salsa Segura` | `Dance lessons are not listed yet. Browse current salsa and bachata events on the Salsa Segura calendar.` | The snippet opens with a negative ("not listed yet"), which is the first thing a searcher reads. |
| 3 | https://www.salsasegura.com/help | `Help \| Salsa Segura` | `Guides for dancers, DJs, venues, organizers, artists, and schools using Salsa Segura.` | "Help" alone names no subject; it could be help for anything. |
| 4 | https://www.salsasegura.com/djs | `DJ directory \| Salsa Segura` | `Find salsa and bachata DJs, see where they play next, and explore residencies and booking on Salsa Segura.` | The title does not say salsa or bachata, so it competes with generic DJ directories. |
| 5 | https://www.salsasegura.com/instructors | `Instructor directory \| Salsa Segura` | `Meet the instructors who teach salsa and bachata classes and workshops in Salsa Segura’s city-by-city guide.` | Same: "Instructor directory" could be any subject; the city angle is only in the description. |

The `/events/<city>` pages already match intent (city named in both title and description), so they are not in the experiment.

## Proposed copy (exact strings)

| # | URL | Proposed title | Proposed description |
| --- | --- | --- | --- |
| 1 | /classes | `Salsa & Bachata Classes by City \| Salsa Segura` | `Find salsa and bachata classes and workshops near you. Browse by city and check the level, venue and time before you go.` |
| 2 | /lessons | `Dance Lessons for Salsa & Bachata \| Salsa Segura` | `Looking for lessons? The calendar lists current salsa and bachata classes and events, and a free printable practice tracker is here.` |
| 3 | /help | `Salsa Segura Help & Guides \| Salsa Segura` | `Guides for dancers, hosts, DJs, venues, artists and schools: how to find events, submit one, claim a listing or fix an account issue.` |
| 4 | /djs | `Salsa & Bachata DJs \| Salsa Segura` | `Find salsa and bachata DJs by city, see where they play next, and explore residencies and booking.` |
| 5 | /instructors | `Salsa & Bachata Instructors \| Salsa Segura` | `Meet the instructors who teach salsa and bachata classes and workshops, city by city, with their styles and upcoming events.` |

Each keeps the existing `| Salsa Segura` suffix pattern, states only what the page shows, and makes no ranking or "best" claim.

## Reversible test plan

1. One page at a time, in this order: 2, 1, 3, 4, 5 (start with the clearest defect, the negative snippet).
2. Apply the change as a single edit to that page's `title` and `description` in `src/shared/seo/routeMeta.json`; run `npm run build` (prerender writes the new HTML) and confirm the served text with the same read used above.
3. Revert is `git revert` of that one commit; no other page shares the string.
4. Read the result only from a metric you are allowed to see: Search Console's per-URL average CTR and impressions for the same date window, or, without it, keep the change only if the snippet still matches intent on review. Compare 28 days before and after; a page with under 100 impressions is inconclusive.
5. Never compare across a season change, and never attribute a result to the copy alone if the page's content also changed.

## Measurement limits

- Baseline CTR is unknown here; the baseline is the served text, which is recorded above.
- With low traffic, the experiment may never reach a decision; that is an honest outcome, not a loss.
- This session made no change to any page.
