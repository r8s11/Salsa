# Recurring dance nights

As of December 12, 2026, the public approved record returned **0 weekly recurring rows** for Boston or New York City.

The directory therefore confirms no weekly cadence for either city in this snapshot. Both cities may still hold recurring nights; the public record does not confirm them. This page explains what the record shows and how to plan with real dates.

## How to read this result

- Do not infer a weekday or start time from a social media post, a flyer or one event listing.
- A pattern needs repeated approved occurrences that agree on the same cadence.
- Cancelled, rejected, draft and private rows do not establish a pattern.
- An exception can change the next date even when most occurrences follow a weekday.

## Use real occurrences

The best way to plan is with real dates. Find current approved dance nights on the [Boston calendar](https://www.salsasegura.com/events/boston), [New York City calendar](https://www.salsasegura.com/events/new-york-city), or the [Salsa Segura calendar](https://www.salsasegura.com/calendar).

Open an individual event and confirm:

- the date;
- the local start time;
- the venue;
- the city;
- the host or organizer;
- cancellation or exception notices.

One public occurrence is not enough to publish a weekly claim.

## Method

This reference queries approved rows in the public `public_events` projection where:

- `recurrence = weekly`;
- `city` is Boston or New York City;
- `status = approved`.

Reproduce or refresh the check with:

`npm run recurring-nights -- --as-of 2026-12-12T23:41:34Z --markdown`

The command reports:

- the snapshot timestamp;
- the number of approved recurring rows;
- confirmed series only when at least two approved occurrences support it;
- cancelled or pending rows excluded.

The public directory can change after the snapshot. A later result replaces this historical snapshot rather than being silently added to it.
