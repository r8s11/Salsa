---
title: "NYC/Boston search intents map to existing routes, not new pages"
author: R8S
date: 2026-12-12
branch: main
id: l-3d37950e
scope: repo
status: active
src: agent
---

Intent map for NYC/Boston lives in the external growth workspace (`search-intent-registry.yaml`, intents 017-032), not in this repo. Add intents there, with a verified route or a labelled gap, never a guessed volume.

## Decided
- Registry entries reuse existing routes first: metro home, calendar URL params (type/window/week/q/event), /djs?metro=, /organizers, /schools, /styles, /events/<metro>/classes, /discover?city=&borough= (noindex), event pages.
- Opportunistic ordering lives in the session handoff, not in the registry: a registry entry records a destination and its evidence, not a priority that goes stale.

## Watch out
- The borough filter is noindex by design (filterCombinationRobots), so it cannot carry a Brooklyn intent; that needs a real page.
