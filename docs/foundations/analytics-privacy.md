# Analytics privacy

## Purpose

State how product measurement stays safe for the people measured. Use it before
you add an event, a metric, a report or a dashboard.

## Scope

Covers collection, storage, aggregation and reporting. It does not cover the
marketing measurement plan in the external growth workspace.

## Rules

1. `docs/operations/analytics.md` is the authority for the current analytics
   baseline. Read it before you add a tool or an event.
2. PostHog uses memory-only persistence. No cookie or local storage survives a
   reload for anonymous visitors. Do not add one.
3. Umami measures visits without cookies. It is not a complete anonymity claim and
   is not a substitute for a privacy review.
4. All PostHog calls go through `src/shared/analytics/posthog.ts`. ESLint rejects a
   direct `posthog-js` import.
5. Do Not Track and Global Privacy Control stop collection. Honour them in every
   new path.
6. No visitor identifier is added to the first-party `event_touches` table.
7. An aggregate must not identify one person. Do not join an analytics fact to a
   named account and show it outside the admin area.
8. State the window, the time zone and the denominator of a score. A null result is
   not a zero.
9. An identity limit is part of the metric. Returning dancers depend on Umami's
   monthly identifier rotation and must be described that way.
10. Reporting commands use a server-side key. Never expose a reporting key to the
    browser.

## Existing implementation references

| Topic | Source |
| --- | --- |
| Baseline, events and signals | `docs/operations/analytics.md` |
| PostHog boundary | `src/shared/analytics/posthog.ts` |
| Privacy signal | `src/shared/analytics/privacySignal.ts` |
| Attribution | `src/shared/analytics/attribution.ts` |
| First-touch storage | `20261121000000_first_touch_attribution.sql` |
| Coverage score | `20261028000000_admin_coverage_score.sql`; `docs/operations/analytics.md` → **Recurring coverage** |
| Instructor metrics and limits | `docs/operations/instructor-metrics.md` |
| Returning dancers | `scripts/repeat-dancers.mjs`; `docs/operations/analytics.md` → **Weekly returning dancers** |
| KPI discipline | `docs/operations/agent-measurement.md` |

## Verification status

The documents above were read on 2026-12-12. The scripts and migrations were
listed, not read. No analytic event was sent and no report was produced.

## Related sessions

411 owns this contract. Consumers: 136–142, 208–263, 404, 411, 413.

## Ownership

Session 411. A new metric or event updates `docs/operations/analytics.md` first,
then this contract if a rule changes.

## Known gaps

- No small-count suppression rule is recorded in the documents read here. Session
  411 must set one before it publishes a new aggregate.
- Retention for analytics facts is not stated.
- The Umami identifier rotation instant still needs owner verification, as
  `docs/operations/analytics.md` states.
- No test asserts that a blocked signal stops a new event type.
- The admin analytics surfaces are not mapped to the metrics they show.

## Last verification date

2026-12-12.

## Session 411 verification (2026-12-13)

Stores verified by migration grep: `instructor_metric_daily` appears in `20261210050000_instructor_anonymous_counters` / `20261210080000_instructor_analytics_reads`; `dj_metric_daily` in `20261201200000_dj_metrics` / `20261201210000_dj_stats`. Rule restated: every shown count needs denominator, counting start, and reader; unavailable is not zero. Remaining gaps unchanged: no small-count suppression rule set yet, retention unstated, Umami rotation unverified, admin surfaces unmapped.
