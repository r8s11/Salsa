# U08a — Username editor connection

The existing account repository calls `change_member_username` with a normalized username and the loaded `username_version`. It validates the confirmed response and preserves RPC error codes. The editor uses the availability RPC, including for grandfathered reserved usernames. It disables duplicate submits, retains the original revision for retry after an uncertain network failure, reports conflicts and authorization errors, and only shows success after confirmation. The unrestricted profile update payload does not contain a username.

`useChangeUsername` updates the private profile cache without replacing a newer revision and invalidates public-profile and member-friend caches. General profile saves preserve a newer cached username. Username-only profile changes do not replace unsaved presentation fields. Profile reads fall back to the existing projection when the connected database does not yet have `username_version`.

## Activation gate

Superseded by U06, U08b and U10. `PublicMemberProfilePage` now replaces a historical address with the canonical one, and `ProfileEditPage` passes `changeUsername` to the editor. The editor unlocks only when the loaded profile carries a `username_version`, which shows that the DB01 migration reached that database; otherwise it stays read only and states that the account cannot change its username right now. The `PREVIOUS_ADDRESS_NAVIGATION_READY` build flag is gone. U10 ran the database acceptance case (`DB01 PASS`) but no browser pass; see `member-usernames.md` for the remaining gap.

## Verification

Working-tree state, 2026-12-13 22:26–22:27 UTC:

- `npx vitest run src/features/account/api/accountRepo.test.ts src/features/account/components/UsernameEditor.test.tsx src/features/account/hooks/useChangeUsername.test.tsx src/pages/account/ProfileEditPage.test.tsx src/features/account/hooks/useOwnProfile.test.tsx` — 5 files, 72 tests passed. Covers repository RPC arguments and errors, invalid responses, grandfathered names, revision conflicts, network retry, duplicate submission, server-confirmed success, cache synchronization, and the locked page.
- `npx tsc -b --pretty false` — passed.
- `npx eslint src/features/account/api/accountRepo.ts src/features/account/api/accountRepo.test.ts src/features/account/components/UsernameEditor.tsx src/features/account/components/UsernameEditor.test.tsx src/features/account/hooks/useChangeUsername.ts src/features/account/hooks/useChangeUsername.test.tsx src/features/account/hooks/useUpdateOwnProfile.ts src/features/account/model/account.ts src/pages/account/ProfileEditPage.tsx src/pages/account/ProfileEditPage.test.tsx --max-warnings 0` — passed.
- `npx vitest run` — did not produce output or a suite result; no full-suite pass is claimed.

Evidence logs: `/tmp/u08-tests.log`, `/tmp/u08-tsc.log`, `/tmp/u08-eslint.log`, `/tmp/u08-all-tests.log` on the development machine. The DB01 migration and U07 interface were pre-existing uncommitted work in this shared tree; U08a did not commit or deploy them.
