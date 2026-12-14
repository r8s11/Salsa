# Test fixture and scenario catalogue

What each existing test kit builds, where it drifts, and the one naming and
date-base rule to follow. This is an audit: no test stack was replaced and
nothing was seeded.

## Catalogue

| Kit | Location | Builds | Invariants |
| --- | --- | --- | --- |
| Metro inventory | `src/test/mockMetros.ts` | `mockActiveMetroQuery` (Boston, New York City, Miami, 2 events each, far-future next event) and `mockActiveLocationQuery` (NYC Brooklyn/Bushwick, NYC Queens, Boston Allston) | used by 30 test files; slugs and coordinates fixed; `nextEventAt` is 2099 so nothing is ever "past" |
| DOM setup | `src/test/setup.ts` | jest-dom matchers, `scrollTo`/`scrollIntoView` no-ops, `localStorage`/`sessionStorage` polyfill, `promise.withResolvers` typing | global; no fixture data |
| Event (database row) | per-file `const event: DatabaseEvent` in `EventDetailPage.test.tsx`, `PublicArtistRsvpPage.test.tsx`, `types/events.test.ts` | a full row with taxonomy, venue and contact fields | three independent copies that drift: each adds or omits fields it happens to need |
| Event (Schedule-X) | per-file `const event: ScheduleXEvent` in `CalendarListView.test.tsx`, `ShareableEventPoster.test.tsx`, `InstagramStoryShare.test.tsx`, `ics.test.ts` | display-shaped event | four copies with different `start`/`end` and price fields |
| Entity detail | per-file `const school: EntityDetail`, `const venue: VenueDetailRow` | one profile row per kind | no shared builder; each test defines only the fields it renders |
| RSVP acceptance | `scripts/artist-rsvp-acceptance/verify.mjs` | disposable Postgres 17 with all migrations, roles (owner, manager, editor, delegate, school manager, unrelated owner, admin, inactive, guest), instructors, schools, inquiries, events | the K-cases assume earlier cases' fixtures; some cases share one database (noted in K133's comment) |
| Username acceptance | `scripts/artist-rsvp-acceptance/checks-username.mjs` | legacy username seed before one migration (DB01) | one case, one migration hook |
| Auth store | `src/features/account/api/*.test.ts` | mocked Supabase client per call | asserts the shape sent, not a stored row |

## Naming and date-base rule

- **Fixed clock:** any test about "upcoming", "tonight", a week or an expiry
  sets the clock with `vi.useFakeTimers({ toFake: ["Date"] })` and
  `vi.setSystemTime(...)`, and restores it after.
- **Fixed zone:** temporal expectations name their zone explicitly
  (`America/New_York` and a second zone for the cross-zone case); never the
  machine zone.
- **Fixed ids:** ids are stable literals or `randomUUID()` only where the test
  never asserts on them; slugs are lowercase and match the metro fixture.
- **Date base:** future fixtures use a far-future date (2099) so they never
  expire; DST cases use the named real transition dates (Nov 1 2026,
  Mar 8 2026). A test must not depend on "today".

## Gap list

- No shared `DatabaseEvent` builder: three copies drift.
- No shared `ScheduleXEvent` builder: four copies drift.
- No entity builder for school, venue, instructor, artist, DJ or organizer.
- Member roles are covered by the RSVP harness only, not by Vitest.
- Pending and cancelled events appear in the harness, not in the page tests.
- Recurring series, media and cross-timezone cases exist only in the harness.

## Smallest shared builder

No builder is added yet. The rule for adding one: a shared `makeEvent`
(overrides applied to one complete `DatabaseEvent` default) can be adopted by
the two page tests that already assert the same fields with no assertion
change. It is proposed, not built, because this audit found drift but no
behavior defect to justify touching the test stack now.
