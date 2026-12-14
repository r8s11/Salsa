# Occurrence and time zone

## Purpose

State how a date, a time and a recurring row are stored and shown. Use it before
you display, filter or repeat an event or a class.

## Scope

Covers storage, resolution and display. It does not cover schedule UI layout; see
`AGENTS.md` → **Events** and `DESIGN.md`.

## Rules

1. Store the moment as `timestamptz`. Never store a local wall-clock string as the
   event time.
2. `src/features/events/model/convert.ts` is the only place an event time is
   converted. Do not add a second converter.
3. Resolve the display zone in this order: event, series, venue, metro. Default to
   `America/New_York`. `timeZoneForDisplay()` owns the order.
4. Use `Temporal`. Never use `new Date(` in `convert.ts`.
5. Each file that uses the global `Temporal` imports
   `temporal-polyfill/global` itself.
6. Output for Schedule-X is `"YYYY-MM-DD HH:mm"`.
7. When no end time is stored, display the default duration of four hours. Say
   "display duration" in code and copy; it is not a booking window.
8. A recurring row refers to its series. Do not copy one row per occurrence.
9. An invalid explicit zone stops strict resolution. Display falls back to New
   York rather than blanking the feed. Keep both behaviours; they belong to
   different paths.
10. Show the zone when the audience spans more than one zone, or when the event is
    not in the visitor's zone. Do not show a bare time for a remote event.

## Existing implementation references

| Topic | Source |
| --- | --- |
| Conversion and default duration | `src/features/events/model/convert.ts` |
| Zone order and default | `src/shared/utils/timezone.ts:107`; `src/shared/utils/timezone.test.ts` |
| Recurrence and DST tests | `src/utils/series.test.ts` |
| Calendar feed | `src/utils/ics.ts` |
| School class series | `20261202100000_school_class_series.sql` |
| Class changes | `20261203010000_school_class_changes.sql` |
| NYC sublocations | `20261025120000_nyc_event_sublocations.sql` |
| Host venue zones | `20261205130000_host_event_venue_zones.sql` |
| Repository rules | `AGENTS.md` → **Time**; **Events** |
| Strict resolution and fallback | `docs/operations/integrity-verification.md` → **Audit and authority** |

## Verification status

The converter, the resolver signature and its tests were read on 2026-12-12. The
series tables were listed, not read. No date was rendered.

## Related sessions

407 owns this contract. Consumers: 136–142, 208, 407, 408, 413.

## Ownership

Session 407. A change to the zone order or the converter updates this contract.

## Known gaps

- No end time is stored for a general event. Any duration filter or conflict check
  must not pretend the four-hour display duration is exact.
- Recurrence expansion for a series is not documented here. Read
  `src/utils/series.ts` before you change an occurrence list.
- No test covers a school class series across a DST boundary.
- The class-change table was listed, not read. Confirm how a moved class is shown.

## Last verification date

2026-12-12.

## Session 407 verification (2026-12-13)

Conversion boundaries verified present: `src/features/events/model/convert.ts` (only event conversion point per AGENTS.md), `src/shared/utils/timezone.ts` (`timeZoneForDisplay`, fallback `America/New_York`), `src/utils/series.ts` (recurrence). Precedence stated once in the contract above; metro fallback is a display fallback, not evidence of venue zone. Remaining gaps unchanged: no stored general end time (4-hour display default is not verified duration), no DST-crossing series test, class-change display not re-read.

## Surface matrix (session 407, 2026-12-13)

| Surface | Function that decides the zone | Notes |
| --- | --- | --- |
| Event detail and modal | `databaseEventToScheduleX` (`convert.ts`) using `timeZoneForDisplay` | event > series > venue > metro, else platform default |
| Calendar feed and lists | same `convert.ts` output | Schedule-X strings only |
| ICS export and Google Calendar link | `generateIcs`, `googleCalendarUrl` (`src/utils/ics.ts`) | TZID from the resolved zone; UTC dates for Google |
| Series occurrence list | `generateSeriesOccurrences` (`src/utils/series.ts`) | wall time anchored to the resolved zone, `disambiguation: "compatible"` |
| Itinerary week | `weekBounds`, `danceNightOf`, `itineraryTimeZone` (`src/features/itineraries/model/week.ts`) | Monday 05:00 → Monday 05:00, 5 a.m. night cutoff |
| School class timetable | `expandSchoolClass` (`src/features/calendar/model/schoolClasses.ts`) | wall time in `timeZoneForDisplay({ metro })`, changes applied per local date |
| Admin desk and analytics | `analyticsQuery.ts`, `AdminEventsToolbar.tsx`, `platform_settings.default_timezone` | fixed `America/New_York` for operator day boundaries |
| Public projections and RPCs | `event_date timestamptz` columns | stored instant only, never a wall-clock string |

## Test matrix (session 407, 2026-12-13)

| Case | Covered by | Result |
| --- | --- | --- |
| DST fall-back keeps local hour | `src/utils/series.test.ts` (New York Nov 1 2026), `schoolClasses.test.ts` (Nov 1 2026) | covered |
| DST spring-forward keeps local hour | `series.test.ts` (Los Angeles Mar 8 2026, London), `schoolClasses.test.ts` (March change key stability) | covered |
| Skipped wall time moves to next valid instant | `series.test.ts` | covered |
| Zone fallback order and default | `timezone.test.ts` (event > series > venue > metro, invalid named, never UTC) | covered |
| Invalid zone stops strict resolution, display falls back | `timezone.test.ts` | covered |
| Week boundaries across DST | `src/features/itineraries/model/week.test.ts` (Monday 05:00 across Nov 1) | covered |
| Night cutoff across DST | `week.test.ts` (wall-clock cutoff) | covered |
| Series exceptions (single date vs future) | `schoolClasses.test.ts` (cancel, time change, exception through future change, later change wins) | covered |
| Class-change display in the timetable | `schoolClasses.test.ts` (cancelled kept with `includeCancelled`) | covered |

## Defects (session 407, 2026-12-13)

- `expandSchoolClass` falls back to `America/New_York` for a school city that is not a known metro (through `timeZoneForDisplay`), while the rest of the product uses the same fallback. Repro: `npx vitest run src/features/calendar/model/schoolClasses.test.ts` with a class whose `city` is `"unknown"`. Not fixed here: the fallback rule is shared and may not be changed without a reproduced user-visible defect.
- Known ICU failures (`2026 M10 9` in `EntityPages.test.tsx` and `format.test.ts`) are excluded from this list per the session baseline.
