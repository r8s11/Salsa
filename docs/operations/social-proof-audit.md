# Social-proof audit: only credible community signals (session 374)

What the public surfaces claim about popularity, attendance and trust, checked against the code and data on 2026-12-14. No fabricated signal was added.

## Audit of public signals

| Surface | What it shows | Source and period | Is it credible? |
| --- | --- | --- | --- |
| City picker | `N upcoming events` | `public_active_metros.upcoming_event_count`: approved events from `public_events` with `event_date >= now()` | Yes. A count of future approved listings, never people or attendance. |
| City picker (per borough/neighborhood) | same label | `public_active_locations` | Yes, same rule. |
| DJ profile | `Followers · N` | `public_dj_followers` RPC over real follow rows | Yes, a real aggregate. Private followers count but are never named. |
| Event page | flyer pager `1 of 3` | the event's own approved images | Yes, not a popularity claim. |
| Homepage / marketing | "Find Your Rhythm", "explore socials" | no number | Good: no invented social proof. |

Not found anywhere in the public UI: "going", "attending", "views", "trending", ratings or testimonials that are not real. Attendance is never shown, because it is not collected.

## The one evidence-backed signal, verified

The event count is the cleanest signal: it already carries a period ("upcoming"), a denominator (approved future listings), and it can never count an unapproved row, because the view is built on `public_events`.

- Aggregate permission: approved events are public by design.
- Small cohort: the label stays literal at 0 and 1 rather than rounding or hiding a small number.
- Unavailable state: when the city list fails to refresh, the UI says "Couldn't refresh cities. Showing the last available list." with a Try again button, rather than showing zero.
- Test: `src/features/metros/model/metro.test.ts` now pins `eventCountLabel` at 0, 1 and 4, stating the count with its period.

## What was deliberately omitted

- Attendance, "going", or RSVP counts on events: there is no approved aggregate of people, and a click is not attendance.
- Ratings or reviews of hosts: none exist, so none are shown.
- A "trending" or "most popular" badge: it would need a period and a denominator that the data does not establish.

## Checks

- `npx vitest run src/features/metros/model/metro.test.ts` passed 31 tests.
- `npm run check:docs` passed.
- No production data changed; no private activity is shown.

## Limits

- Follower counts are a real signal but a small sample for most DJs; they are shown as a plain number, not as a ranking.
- The count reflects what is approved and upcoming at page load, and it changes as events pass.
