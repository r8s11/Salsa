---
title: Instructor discovery uses its own search RPC and keeps criteria in the URL
author: R8S
date: 2026-12-02
branch: main
id: l-8d03a6f7
scope: repo
status: active
src: agent
touches:
  - ".github/workflows/azure-static-web-apps-lemon-stone-01afe980f.yml"
  - Findings.md
  - README.md
  - scripts/artist-rsvp-acceptance/verify.mjs
  - scripts/import-ics.mjs
  - src/features/entities/EntityPages.test.tsx
  - src/features/entities/components/DjProfile.tsx
  - src/features/entities/components/EntityDirectoryPage.css
  - src/features/entities/components/EntityDirectoryPage.tsx
  - src/features/entities/components/EntityDirectoryResults.test.tsx
---

## Decided
- Session 103 added public_instructor_search instead of patching public_entity_directory; the frontend calls it only when lesson criteria are set, so plain name/city instructor search is unchanged.
- Service, style, level, private/group and format must all hold on one offer. all_levels covers any requested level but ranks below an exact level. in_person/virtual also match "either".
- A date+time is read in the searched metro's zone (metroTimeZone), then compared with the instructor's weekly windows in the instructor's zone. No hours or no zone never matches.
- Instructor directory criteria live in the URL (q, city, service, style, level, lesson, format, accepting, date, time); city= (empty) means all cities.
## Watch out
- Another session's 20261202050000_artist_specialties.sql failed verify.mjs replay (pg_temp.patch_fn) on 2026-12-02; K103 was run in a temp copy without it.
- jsdom drops the space before a visually hidden span in button names; use aria-label for "Remove <criterion>".
