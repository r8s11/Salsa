# Partner promise → destination test

One partner audience, two grounded promises, one destination, tagged links using the existing convention, and what to report with no traffic. Design only: nothing was sent.

## Audience and destination

- **Audience:** school students (people taking classes at one school).
- **Destination:** that school's public page, `entityHref({ kind: "school", slug })` → `/s/<slug>` (the route in `ENTITY_PATHS`). It shows the school's classes, instructors and upcoming nights, so a promise about "where to keep dancing" lands on a page that answers it.

## Two promises

Each promise is grounded in what the destination actually shows; neither claims a ranking, availability or a discount.

| Variant | Promise (message a school can put on its own site or handout) | Why it is grounded |
| --- | --- | --- |
| A (place) | "Find where to keep dancing after class: <school name>'s nights, classes and instructors in one page." | The school page lists upcoming nights and instructors from approved records. |
| B (next step) | "Your next social is a click away: see <school name>'s upcoming salsa and bachata nights." | The same page lists upcoming nights; it does not promise a specific event will exist on a given day. |

## Tagged links (existing convention)

Use `tagShareUrl` from `src/shared/analytics/attribution.ts`, the same helper as profile and event sharing:

```
tagShareUrl(canonicalUrl("/s/<school-slug>"), {
  medium: "partner",
  source: "school",          // the partner
  campaign: "school-handout", // the placement
  content: "<school-slug>",  // the destination
})
```

`utm_medium=partner` is already an allowed medium (`SHARE_MEDIUMS`), so no new convention is introduced. The canonical page URL is never modified; only the handed-out copy carries the tags.

## No-traffic fallback

With no partner traffic yet, report:

- the tagged URL for each school (checked by parsing it back: `utm_medium=partner`, `utm_source=school`, `utm_campaign=school-handout`);
- the destination page's current content (classes, instructors, upcoming nights) so the promise can be checked against it;
- that the referral event-detail rate is **not tracked** (no denominator), never zero or an estimate.

When traffic exists, the rate is partner-attributed event-detail opens ÷ partner-attributed sessions, over a stated window, from first-touch `utm_*` properties (the taxonomy in `docs/operations/analytics-event-taxonomy.md`).

## What not to claim

No ranking, no "best school", no guaranteed event on a date, no discount. A promise that names a night must check that the listing is approved and upcoming first.
