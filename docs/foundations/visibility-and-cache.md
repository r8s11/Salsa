# Visibility and cache

## Purpose

State what is public, what is private, and when a copy of the data may be stale.
Use it before you add a public read, a projection or a cache.

## Scope

Covers projection views, client query cache, prerendered HTML and analytics
storage. It does not cover authorization predicates; see
[authorization-contract.md](authorization-contract.md).

## Rules

1. Only an approved event is public. Public reads use a projection view, never the
   raw table. Anonymous readers cannot select `events`.
2. A projection keeps its column order and appends new columns at the end. It
   keeps `security_invoker = false` and its existing `revoke` and `grant`
   statements.
3. Location rollup eligibility is separate from directory visibility. An active
   school can have a public page without a metro assignment.
4. Missing borough or neighborhood data does not hide a valid unfiltered city
   listing.
5. Moderator and owner reads go through their own path, not through a public view
   with a client-side filter.
6. Client cache defaults are global: `staleTime` five minutes and `retry` one, set
   in `src/app/providers.tsx`. Do not add a second client cache.
7. A public route builds static HTML after the build. If Supabase is configured and
   a fetch fails, the postbuild step fails the build.
8. Analytics storage is memory-only for PostHog. A reload is a new anonymous
   visitor. Do not add a persistent identifier to bridge sessions.
9. A blocked analytics signal (Do Not Track, Global Privacy Control) stops
   collection. Do not fetch the signal lazily.

## Existing implementation references

| Topic | Source |
| --- | --- |
| Public event view | `public.public_events`; latest rebuilds in `20261028120200_event_neighborhoods.sql` and later |
| Location rollup | `20261031000000_public_active_locations.sql` |
| Raw table lockdown | `20260915000000_lock_down_raw_public_tables.sql` |
| Projection security test | `supabase/migrations/public_projections.test.ts` |
| Claim ordering rule | `AGENTS.md` → **Database changes** |
| Read path | `src/features/events/api/eventsRepo.ts`; `src/features/events/hooks/useEvent.ts` |
| Cache defaults | `src/app/providers.tsx` |
| Prerender and sitemap | `scripts/public-routes/prerender-routes.mjs`; `scripts/public-routes/generate-sitemap.mjs` |
| Route list | `src/shared/seo/publicPaths.mjs`; `src/shared/seo/routeMeta.json` |
| Analytics storage | `docs/operations/analytics.md` → **Analytics baseline** |
| Prerender failure behaviour | `AGENTS.md` → **Environment** |

## Verification status

The view names, two migrations, the cache defaults and the projection test file
were read or listed on 2026-12-12. The deployed view definition was not read. No
query or build was run.

## Related sessions

408 owns this contract. Consumers: 136–142, 208–263, 407, 411, 414.

## Ownership

Session 408. A new public read updates this contract.

## Cache invalidation contract

Client query keys follow the `["<feature>", ...]` convention, defaults set in
`src/app/providers.tsx` (`staleTime` five minutes, `retry` one). A mutation or
authorization boundary invalidates the keys it touches:

| Query keys | Invalidated by | Reason |
| `["scene", userId, ...]` | Scene write or denial (`clearSceneCache`), auth sign-out, scene-user switch | Scene content is member-scoped and private |
| `["profile", "mine", userId]` | Auth sign-out, account update | Own profile is private |
| `["events", city, ...]` | Approve/reject/feature via RPC | Public event set changed |
| All query keys | Auth sign-out / external session revocation (`AuthContext.onAuthStateChange`) | Previously authorized protected data must not survive a permission change |

When a session is revoked externally (ban, demotion, sign-out on another device)
`AuthContext` clears the whole React Query cache so cached protected data is not
served after permissions change. Documented limit (authorization-contract A3):
a demoted moderator keeps reviewer RLS until the JWT refreshes.

## Known gaps

- The deployed `public_events` definition must be read from the database. The
  newest migration is not proof of the live shape.
- HTTP cache headers for the deployed host are not documented here.
- No test proves that a newly added view column did not move an existing one.
- Whether every public route uses the same filter set is not established. See
  `docs/operations/integrity-verification.md`.

## Last verification date

2026-12-12.
