# Onboarding and user-journey verification

Entry point, required steps, first useful moment and failure state for each role,
verified on 2026-12-13. No onboarding flow was redesigned and no signup gate added.

## Journey table

| Journey | Entry route | Required steps | First useful moment | Failure state | How verified |
| --- | --- | --- | --- | --- | --- |
| New member | `/signin` (sign up) → `/onboarding` | display name, username, city (bio and avatar optional); Skip is allowed | the onboarding form saves and the member lands on the site | a taken or reserved username shows a message and blocks Continue; a save error shows a message | `OnboardingPage.test.tsx` (24 with RequireOnboarding), signed-out `/onboarding` redirects to sign-in at 390 |
| Dancer saving an instructor | instructor profile → Save | signed-in active member | the save persists (private saves table) | signed-out save asks to sign in | `save_instructor` RPC + `instructor_saves` primary key (session 405) |
| Claimant | entity page → claim | signed-in member, claim form | the claim request row is created | a duplicate or invalid claim is refused | claim path (documented); not run in browser here |
| Listing owner | `/host` | approved claim or owner membership | the host desk opens for the owned entity | a non-member gets the authorization refusal | `RequireOrganizer` guard + K133 role matrix (parrot) |
| Host | `/host` event creation | organizer membership | an event draft is created | unauthorized create is denied | `organizer_create_event` + K-cases |
| Artist publishing | `/events/:id/rsvp` or artist desk | artist account, event published | the RSVP page lists the event | a closed or paused listing reads unavailable | artist RSVP harness cases |
| Moderator first review | `/admin` submissions | reviewer role | the submission queue opens | non-reviewer is refused | `RequireReviewer` + K-cases |

## Verified obstacle and fix

**Obstacle:** none reproduced in the runs above. The one friction seen is that a
signed-out visitor to `/onboarding` is sent to sign-in with no explanation of what
onboarding is; that is the intended `RequireAuth` behavior and not a defect.
**Decision: no fix.** Adding a message would be a new copy flow, and the session
limits it to one verified obstacle.

## Journeys needing a human account

Claimant, listing owner, host, artist publishing and moderator review need a
signed-in account with a role. They are covered by the role-level acceptance
harness (parrot) and the guard tests, not by a fresh browser session here.

## Help links

No guide contradicts a journey seen here, so no help link changed.

## Notes

- Signed-out `/onboarding` and `/signin` were checked at 390 and 1280 wide; no horizontal overflow (390/390).
- The onboarding form was verified by its tests, not by a signed-in browser, because a fresh member account needs the dev stack's auth flow.
