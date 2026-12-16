# NYC and Boston dance scene snapshot

As of December 12, 2026, the approved public listings cover 72 upcoming salsa and bachata events in Boston and New York City: 36 in each city.

This snapshot shares what the public record shows so dancers and scene partners can see the same facts. It counts public listing coverage. It does not count attendance, venues, organizers, or popularity.

## Boston

Boston has 36 approved upcoming listings.

**Primary formats**

| Format | Listings |
| --- | ---: |
| Social | 25 |
| Class | 6 |
| Workshop | 3 |
| Live music | 2 |

The public records contain no missing primary format.

**Dance styles**

| Dance style | Listings |
| --- | ---: |
| Afro-Cuban | 6 |
| Salsa | 6 |

Small dance-style groups with fewer than 5 listings are suppressed; the public records leave 26 of 36 listings without a dance-style term.

## New York City

New York City has 36 approved upcoming listings.

**Primary formats**

| Format | Listings |
| --- | ---: |
| Social | 28 |
| Class | 4 |
| Live music | 2 |
| Workshop | 2 |

The public records contain no missing primary format.

**Dance styles**

| Dance style | Listings |
| --- | ---: |
| Salsa | 7 |

Small dance-style groups with fewer than 5 listings are suppressed; the public records leave 26 of 36 listings without a dance-style term.

## Missing data and limits

- A listing can have more than one event type or dance-style term.
- This table uses the primary `event_type`, not all selected categories.
- Missing style terms are not interpreted as another style.
- Small style groups are omitted to keep a thin part of the catalog from creating misleading comparisons.
- The snapshot does not rank venues or claim that one scene is larger.
- Records can change when hosts publish, edit, cancel or remove listings.

## Method

The snapshot uses only approved rows from the public `public_events` projection.

The reproducible export command is:

`npm run snapshot:scene -- --as-of 2026-12-12T23:41:34Z --markdown`

The command filters approved listings from Boston and New York City where `event_date` is at or after the snapshot timestamp. It counts the primary format and active dance-style taxonomy terms, reports missing fields, and suppresses small style groups.

The source changes as the public directory changes. Re-run the command with a current timestamp for a later snapshot.

## Find a night

Choose a city and find a night that fits. Browse the [Boston calendar](https://www.salsasegura.com/events/boston), [New York City calendar](https://www.salsasegura.com/events/new-york-city), or the [Salsa Segura calendar](https://www.salsasegura.com/calendar).
