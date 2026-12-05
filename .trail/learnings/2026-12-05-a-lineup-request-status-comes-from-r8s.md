---
title: "A lineup request status comes from current credit state, not the request row"
author: R8S
date: 2026-12-05
branch: main
id: l-2a62475c
scope: repo
status: active
src: agent
touches:
  - src/features/workspaces/components/EventJoinRequests.tsx
---

## Decided
- `my_event_credit_requests()` reports `removed` when an approved request no longer has a current credit, using `event_credit_is_listed`. The request row keeps its decision; the derived status drives the workspace label.
## Tried and ruled out
- Reading only the request row: an approved request stayed "On the lineup" with a Remove credit button after the credit was gone.
## Watch out
- The workspace filters requests by listing id, so a derived status must stay per listing; a removed listing asking again is a fresh pending request.
