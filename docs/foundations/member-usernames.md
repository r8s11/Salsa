# Member usernames — DB01 handoff

`profiles.id` is the immutable identity. `profiles.username` is the canonical address, not an identity key. Friends, event editors, instructor delegates, DJ blocks and other permissions must keep resolving only **current** usernames or using IDs. Never use `public_member_profile` as an authorization lookup.

## Frontend contract

- Call `change_member_username(p_username text, p_expected_version integer)` with the signed-in member's JWT. Do not send a member ID. Read `username_version` with `username` from the member's own profile. An existing profile starts at version `0`; each new assignment or real rename advances it once.
- The RPC returns one JSON object: `{ "username": "new_name", "username_version": 2 }`. New assignments trim surrounding spaces and lowercase ASCII letters. A case-insensitive no-op returns the stored spelling and version, including legacy mixed-case names.
- Send the original `{ p_username, p_expected_version }` again after a transport failure. If the target is still current, the RPC succeeds without writing. A different target requires a matching version, even if the member has renamed away and back. On conflict, refetch and let the member confirm again; do not silently retry with the updated version.

| RPC error code | Meaning |
| --- | --- |
| `22023` | Invalid username or version, reserved unowned name, or no username assigned yet. Use onboarding for first assignment. |
| `23505` | Another member owns this current or historical name. |
| `PT409` | A newer username revision won. PostgREST returns HTTP 409. |
| `42501` | Caller has no active member authority, including anonymous, missing/deleted, or suspended account. |

`check_username_available(p_username text)` still returns a boolean for authenticated calls. It returns `false` for invalid syntax, an unowned reserved name, or another member's current or historical name. It returns `true` for the caller's own claims, including grandfathered reserved claims, and unclaimed non-reserved names. A client-side reserved-name check must not veto a server-confirmed owned name. Availability does not guarantee a later claim. The onboarding RPC keeps its existing arguments and `void` result. It can recover onboarding with the assigned name but cannot rename it.

`public_member_profile(p_username text)` returns the allowlisted JSON or `null`. Fields: `username`, `display_name`, `avatar_url`, `cover_url`, `bio`, `city`, `city_name`, `dance_styles`, `instagram`, `website`, `member_since`, optional `activity.events_hosted` (only when the activity switch is on), `connections`, and `gallery`. `gallery` is the member's own photo rail, `{url, alt, position}` per photo, at most three, written only through `profile_gallery_save` (`20261217000200_profile_gallery_photos.sql`). `connections` is a list of `{kind, name, slug, image_url}` for listings the member connected to their page: no id, role, membership or workspace data. A listing appears only while it is active and public and the member holds active `owner` or `manager` access (`20261217000100_public_member_profile_connections.sql`). Both current and historical names resolve case-insensitively to the same **current** `username`. Missing, private, suspended, deleted and incomplete profiles return `null` for all addresses.

For `/u/:username`, compare the route parameter to the exact returned `username`. If different, replace navigation to `/u/${encodeURIComponent(profile.username)}` before rendering username-dependent controls, preserving query and hash. Do not redirect on `null` or fetch error. Never persist a permanent redirect: privacy can change, a member can reclaim a prior name, and hard deletion releases claims. Render and share only the confirmed canonical URL. Aliases cannot be listed.

Add `username_version: number` to `OwnProfile` and `OWN_PROFILE_COLUMNS`; keep it and `username` out of `OwnProfileUpdate`. Type the RPC arguments as `{ p_username: string; p_expected_version: number }` and validate the JSON result as `{ username: string; username_version: number }` at the repository boundary. Keep `PublicMemberProfile` unchanged. If generating Supabase database types, regenerate after the migration. Update or invalidate `['profile', 'mine', memberId]` with the confirmed name and version. Invalidate the `['public-member-profile']` prefix (all cached aliases), `['member-friend-state']` and `['member-friend-requests']`. Clear any pending availability result. Refetch other mounted username-bearing relationship data before reusing it in identity-sensitive controls.

## Profile state synchronization (U08b)

One account-state source: the React Query entry `['profile', 'mine', memberId]`. There is no second account store, and `AuthContext` holds only the auth user, its session and the JWT role, never a profile copy.

- `useChangeUsername` (`src/features/account/hooks/useChangeUsername.ts`) merges only the confirmed `username` and `username_version` into that entry, keeps a newer cached revision, and invalidates `['public-member-profile']`, `['member-friend-state']` and `['member-friend-requests']`. Every profile reader (header avatar, profile page, editor, layouts, city context, onboarding gate) subscribes to the same key, so it re-renders with the new address without a refetch.
- `useOwnProfile` (`src/features/account/hooks/useOwnProfile.ts`) drops a fetched row whose `username_version` is lower than the cached one, so a read that started before the rename cannot restore the previous username.
- `UsernameEditor` cancels its pending availability timer and invalidates the in-flight check on confirmation, so a late answer cannot replace the saved state. A failed mutation changes no cached field.
- `PublicMemberProfilePage` renders `<Navigate replace>` to `/u/${member.username}`, preserving query and hash, when the segment is not the exact current username. This is the `PublicEntityPage` renamed-slug pattern: a lister call resolves an old address to the current one and the hop ends there. The comparison is exact, so the canonical address compares equal on arrival and the hop cannot chain or loop. The lowercased query key is shared by both spellings, so a case-only difference settles without another request. A null result (private, suspended, deleted, missing) and a fetch error never redirect, and nothing is remembered for a later visit.
- Account switching and sign-out clear the cache through `applySession` in `AuthContext` (`queryClient.clear()` on a different user or role), so no profile entry survives a change of account.

`ProfileEditPage` always passes the authorized mutation. `UsernameEditor` unlocks only when the loaded profile carries a `username_version`, which proves the DB01 migration reached that database. Without it the field stays read only and says the account cannot change its username right now. No build flag controls this, so a frontend that reaches a database without the migration cannot offer a broken save.

Verified on the working tree, 2026-12-13: five vitest files passed 76 tests at 17:46 UTC (`useOwnProfile`, `useChangeUsername`, `UsernameEditor`, `PublicMemberProfilePage`, `ProfileEditPage`); `npx tsc -b` and ESLint passed. At 17:53 UTC the canonical redirect was re-verified with the `<Navigate replace>` form: `npx vitest run src/pages/PublicMemberProfilePage.test.tsx src/features/account/api/publicMemberProfile.test.ts src/app/App.test.tsx` passed 25 tests in 3 files, `npx tsc -b` exit 0, ESLint exit 0. The tests use mocked RPCs in jsdom; no browser session ran a real rename and no real historical address was opened.

## Integrated acceptance (U09)

Checked on 2026-12-13 against the working tree. Evidence classes are stated per group; a `PASS` below means only the named evidence class ran.

**SQL/HTTP on Parrot** (`DB01 PASS`, disposable PostgreSQL 17 fixture, 174 migrations replayed, signed test JWTs, real PostgREST). Command: `node scripts/artist-rsvp-acceptance/verify.mjs --case DB01` with the fixture `PATH`. The repo subset was copied to `/tmp/u09/Salsa`; the fixture cluster is disposable and was torn down.

| Check | Result | Assertion |
| --- | --- | --- |
| U09-DB-01 Authorized rename | PASS | Confirmed `{username, username_version}` matches the sent name |
| U09-DB-02 Anonymous mutation denied | PASS | No JWT → `42501` |
| U09-DB-03 Service role and guest mutation denied | PASS | `service_role` and anonymous auth user → `42501` |
| U09-DB-04 Suspended account denied | PASS | Rename and onboarding → `42501` while suspended |
| U09-DB-05 Invalid and reserved names | PASS | `22023` for `events`, `a!`, `AdMiN`, `OrganiZer`, `Key` |
| U09-DB-06 Duplicate and concurrent claims | PASS | One winner, one `23505` |
| U09-DB-07 Concurrent renames | PASS | One winner, one `PT409` |
| U09-DB-08 Historical username ownership | PASS | Loser cannot claim the previous name; owner can |
| U09-DB-09 Reclaiming an owned previous username | PASS | Owner rename back to its own history succeeds |
| U09-DB-10 Onboarding bypass prevention | PASS | `set_onboarding_profile` cannot change an assigned name (`22023`) |
| U09-DB-11 Atomic rollback | PASS | Forced constraint failure → `23514`, claim released, identity unchanged |
| U09-DB-12 Immutable member IDs and profile fields | PASS | Profile row identical without `username`, `username_version`, `updated_at`; claims keyed by member ID |
| U09-DB-13 Existing relationships preserved | PASS | Friend request and state survive each rename |
| U09-DB-14 Direct username column update denied | PASS | `PATCH profiles` on `username` / `username_version` → `42501` |

**SQL/HTTP, public surface** (same fixture).

| Check | Result | Assertion |
| --- | --- | --- |
| U09-PUB-01 Previous address resolves | PASS | `public_member_profile(previous)` returns the current username |
| U09-PUB-02 Several renames, no chain | PASS | Multihop history resolves in one lookup; the page hops once |
| U09-PUB-03 Private profile stays private | PASS | `null` while `public_profile = false` |
| U09-PUB-04 Suspended and deleted unavailable | PASS | `null` while suspended or soft-deleted |
| U09-PUB-05 Alias exposes no extra fields | PASS | Key allowlist identical for old and current names |
| U09-PUB-06 Alias grants no permission | PASS | Friend request by a historical name → `P0002`; no table or function privilege |

**Mocked rendering (jsdom, Vitest)**: U09-PUB-07 public metadata — PASS for title, canonical and `noindex, follow` in the component. Not checked in a browser or in a prerendered page.

**Browser (mobile and desktop)**: U09-BR-01 to U09-BR-10 are BLOCKED. The repository has no browser verification harness, and the editor is locked, so an edit, availability, save, copy and recovery run cannot exist in a running app yet. They stay unverified.

Decision (U10 closeout): the feature is enabled through the runtime gate above. The forward-promise message is removed; the only remaining locked note states that the account cannot change its username right now. U09's browser group is still unrun, because the repository has no browser harness. That gap is recorded here and must be closed by an owner browser pass or a preview environment; nothing in this repository claims it as verified.

## Database contract

See [`20261214000000_member_username_management.sql`](../../supabase/migrations/20261214000000_member_username_management.sql). The migration backfills claims without rewriting usernames or relationships. A profile trigger enforces claims for every writer; row locks serialize onboarding and rename for one member, and the ownership primary key arbitrates across members. Historical names point to member IDs, never other names. No clients or service-role jobs have direct registry access. The app's hard-delete path deletes the Auth user and cascades through the profile to every claim. No username tombstone is retained; non-reserved names become available. Soft-deleted accounts do not resolve publicly, and their claims remain until hard deletion.

Writer audit: the effective username writer before DB01 was `set_onboarding_profile`. Auth signup, profile repair and admin invites insert profiles without a username; normal account edits have no username update privilege. The original onboarding migration's writer is superseded. The member-friend, event-editor, instructor-delegation and DJ username consumers still match `profiles.username` directly. Maintenance and fixture writes also pass through the new trigger.

Roll out the database before deploying the rename UI. Existing clients can continue reading public profiles and completing onboarding without changing assigned names. To roll back the UI, leave the migration in place; existing signatures still work. If a database issue requires disabling rename, revoke authenticated execution of `change_member_username(text, integer)` with a forward migration. Do not remove claim history or restore the old onboarding writer.

## Verification

- Parrot disposable Docker fixture: PostgreSQL 17, PostgREST 14.16, Supabase CLI 2.120.0. `DB01_ADVISORS=1 node scripts/artist-rsvp-acceptance/verify.mjs --case DB01` → `DB01 PASS` on 2026-12-13 UTC (`/tmp/db01-advisors.log`). Fixture replayed 174 migrations, including a seed with a pre-upgrade mixed-case reserved username. The test-only build failed because onboarding accepted a reserved name (`/tmp/db01-red.log`). Tested working-tree snapshot, SHA-256 prefixes: migration `62b63696c6bd`, fixture runner `6eb7d5063ec8`, DB01 cases `30ceed73676d`.
- Assertions exercise old RPC signatures, both ownership races, stale/repeated requests, forced rollback after registry write, reclaim, multihop rename, public payload allowlist, private/incomplete/suspended/deleted hiding, direct writes and grants, preservation of profile data and friendship, and hard-delete cascade. Catalog checks cover RLS, function search paths, signatures, validated constraints, and indexes.
- `DB01_ADVISORS=1` runs `supabase db advisors --db-url <disposable-loopback-URL> --type security --level info` before fixture teardown. DB01's table was reported as `rls_enabled_no_policy` (INFO), intentional deny-by-default; no policy or table grant is needed. The advisor was not run against production.
- Existing event-editor fixture: `node scripts/artist-rsvp-acceptance/verify.mjs --case K52` → `K52 PASS` (`/tmp/db01-k52.log`). The optional full artist-RSVP suite timed out after `F6 PASS` at the 120-second command limit; no full-suite pass is claimed (`/tmp/db01-regression.log`).
- Reproduce by running the command above on Parrot with PostgreSQL utilities (`pg_config`, `initdb`, `pg_ctl`, `psql`), `postgrest`, and `supabase` in the fixture environment. The runner creates a random-port cluster, replays migrations, uses signed test JWTs, and tears down the cluster. No production migration or deployment ran.
