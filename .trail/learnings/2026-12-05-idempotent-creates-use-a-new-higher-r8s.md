---
title: Idempotent creates use a new higher-arity RPC overload
author: R8S
date: 2026-12-05
branch: main
id: l-5ffa1e5c
scope: repo
status: active
src: agent
touches:
  - "supabase/migrations/20261205190000_event_create_request_ids.sql"
  - "src/features/host/api/organizerAccessRepo.ts"
  - "src/features/events/api/eventsRepo.ts"
  - "src/pages/host/HostCreateEventPage.tsx"
  - "src/features/admin/hooks/useAdminEvents.ts"
  - "scripts/artist-rsvp-acceptance/verify.mjs"
---

## Decided
- Session 155 gave organizer_create_event and save_event_with_entities a client request id by adding 4-argument overloads (p_request_id first, no default) and leaving the 3-argument signatures untouched. PostgREST matches by argument name, so the old call shape keeps resolving to the old function and bulk import is unchanged.
- Deduplication copies member_publish_event (session 72): pg_advisory_xact_lock over 'event_create:<actor>:<request>', then return the stored event_id if the row exists.

## Tried and ruled out
- Adding p_request_id with a default to the existing signature: an overload with defaults would make the same call shape match two functions, so PostgREST could answer ambiguously.

## Watch out
- The frontend sends p_request_id, so the migration must be applied before deploying it; PostgREST rejects an unknown parameter.
- The 4-arg save_event_with_entities passes straight through when p_event_id is not null and records no request row — otherwise an edit would look like a create and pin the event to that request id forever.
---
