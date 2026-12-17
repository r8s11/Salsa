# Entity ownership and affiliation

## Purpose

State who controls a listing, an organizer profile or a DJ page, and how a
listing relates to another listing. Use it before you add a team role, a claim,
an invitation, an affiliation row or an ownership check.

## Scope

Covers the relations that decide authority over an entity, and the relations
that only record an affiliation. Affiliation consent, credit permission and
inquiry delegation are separate contracts:
[consent-and-revocation.md](consent-and-revocation.md),
[workflow-lifecycle.md](workflow-lifecycle.md) and
[authorization-contract.md](authorization-contract.md).

Performance teams and entity media are in scope as a documented association
contract only. `school_performance_teams`, `artist_members` and `entity_media`
are defined here; no migration, RPC, production write, deployment or UI creates
them in this session. Session 421 consumes this contract as its canonical media
data contract input; session 424 consumes the identity portion for member
profile media integration. Do not build a team affiliation against a planned
table — this contract is the plan.

## Canonical identifiers

| Thing | Canonical ID | Public key |
| --- | --- | --- |
| School | `schools.id` | `schools.slug` |
| Venue | `venues.id` | `venues.slug` |
| Instructor (the listing the product calls Artist) | `instructors.id` | `instructors.slug` |
| DJ | `djs.id` | `djs.slug` |
| Organizer | `organizers.id` | `organizers.slug` |
| Artist directory row | `artists.id` | `artists.slug` |
| Account | `auth.users.id`, mirrored by `profiles.id` | `profiles.username` |
| Event | `events.id` | `events.slug` |

Rules:

1. A relation stores the canonical ID. A display name never identifies a row.
2. `entity_members` and `entity_claims` are polymorphic: `entity_kind` plus
   `entity_id`. The kind is `school`, `venue`, `instructor` or `dj`. The value is
   the ID of the table the kind names. No foreign key enforces this, so the kind
   and the ID must be written together.
3. `artists` is a separate directory row, not a workspace. An artist has no team
   of its own. Representation comes from the linked instructor or DJ listing
   through `artists.instructor_id` and `artists.dj_id`, both unique.

## Relationship map

Each row is one existing table. No row may be merged into another, and no
generic relationship table may replace them.

| Relation | Table and key | Grants | Does not grant | Written by |
| --- | --- | --- | --- | --- |
| Listing team | `entity_members` on `(entity_kind, entity_id, user_id)` | Workspace access on that one listing, at `owner`, `manager` or `editor` | Any other listing, any event, any platform capability | `entity_member_add()`, `entity_member_update()`, claim approval, `admin_revoke_dj_owner()` |
| Organizer team | `organizer_members` on `(organizer_id, user_id)` | The organizer's events, at `owner`, `manager` or `editor` | Any listing team, any event the organizer does not own | `admin_assign_organizer_member()`, `admin_approve_organizer_request()`, founder provisioning, `admin_revoke_organizer_access()` |
| Event editor | `event_editors` on `(event_id, user_id)` | Edit of one published member event | The listing, the organizer, the event's credits | `event_editor_grant()`; only the poster |
| Lineup credit | `event_djs`, `event_instructors`, `event_artists`, `event_credits` | A public credit on one event | Any edit right, any ownership | `event_credit_add()`, flyer import, moderator reconcile |
| School–instructor affiliation | `school_instructor_relationships` on `(school_id, instructor_id)`, history in `school_instructor_relationship_history` | Consent to show the person on the school roster and the school on the instructor page | Profile editing on either side, roster control, credit control | `school_instructor_relationship_request/invite/approve/decline/withdraw/end()` |
| Artist–instructor identity link | `artists.instructor_id` (unique) | One directory row describes one instructor listing | The listing's team or profile | Admin entity save; the link is the same identity |
| Artist–DJ identity link | `artists.dj_id` (unique), requests in `artist_dj_link_requests` | One directory row describes one DJ page | Either listing's team, ownership or settings | `artist_dj_link_request()`, `artist_dj_link_decide()`, `artist_dj_link_unlink()` |
| DJ page control | `entity_members` with `entity_kind = 'dj'`, `member_role = 'owner'` | The DJ page, its private inbox, guestbook and stats | Any other listing, any event | Claim approval only; removal by `admin_revoke_dj_owner()` only |
| Inquiry delegation | `instructor_inquiry_assignments` | Answering another owner's inquiries | The listing, its team or its profile | `instructor_inquiry_assign()` |
| Public connection | `member_connections` on `(member_id, entity_kind, entity_id)` | One listing shown on the member's public page, while the member holds active `owner` or `manager` access | Any workspace permission, any team row, any event. No policy or function reads it for authorization | `member_connection_set()`; rows cascade from `profiles` |
| Member gallery | `profile_gallery_photos` on `(user_id, position)` | Up to three photos on the member's public page, alt text required | Any listing, any team, any event | `profile_gallery_save()` is the only writer; storage objects live under `profile-media/{user_id}/gallery/` |

Request records grant nothing while they are open. They are `entity_claims`,
`listing_requests`, `organizer_requests`, `artist_dj_link_requests` and
`school_instructor_relationships` rows in a pending state.

## Role ladder

`entity_members.member_role` and `organizer_members.member_role` share one
vocabulary: `owner`, `manager`, `editor`. There is no `viewer` role. The check
constraint is in `20261008000000_entity_workspaces.sql:31`, extended to `dj` at
`20261017000000_dj_profiles.sql:62`.

| Action | Seam | Owner | Manager | Editor | Platform admin |
| --- | --- | --- | --- | --- | --- |
| Read the workspace | `entity_workspace()` (`owner, manager, editor`) | yes | yes | yes | yes |
| Edit the public profile | `entity_profile_save()` (`owner, manager`) | yes | yes | no | yes |
| Maintain school offerings | `school_offering_save()` (`owner, manager, editor`) | yes | yes | yes | yes |
| Maintain the team | `entity_member_add()`, `entity_member_update()` (`owner`) | yes | no | no | yes |
| Contact a DJ's private inbox | `dj_require_owner()` | yes | no | no | no |

`entity_workspace_require()` returns `admin` before it reads any membership
row, so a platform admin passes every listing check as an owner. `dj_require_owner()`
is the one exception: it demands the membership row itself, so an admin cannot
read a DJ's private inquiries.

The client mirror is `canEditProfile()` and `canManageTeam()` in
`src/features/workspaces/model.ts`. It repeats these two columns only. It is a
convenience, never the decision.

## Authority boundaries

1. **Ownership is not affiliation.** A team role decides what a person may
   change. An affiliation row records that two entities work together. A credit,
   a school roster row and a linked profile each grant no edit right.
2. **A listing never grants an event.** An event belongs to its poster
   (`events.posted_by`) and, when it has one, to its organizer
   (`events.organizer_id`). A listing team member who is neither edits nothing.
3. **A school is not an instructor.** `school_instructor_relationships` is two
   sided: each side acts as its own listing team through
   `entity_workspace_require(p_side, …)`. Confirming an appointment never writes
   `entity_members`.
4. **Organizer membership and listing membership are separate.** They are
   different tables with different gates. `admin_approve_organizer_request()`
   writes `organizer_members`; it never writes `entity_members`.
5. **The directory row is not the listing.** `artists` holds display data only.
   `artist_profile_representative()` and `dj_profile_representative()` read the
   linked listing team, and require `owner` or `manager` there.
6. **A claim is a request.** Only an approved claim creates or extends
   membership, and only `admin_review_entity_claim()` may approve one.
7. **A listing request is not a claim.** An approved `listing_requests` row only
   records a decision. `missing_listing` adds a listing with no owner, and
   `event_link` adds `event_djs` or `event_instructors` only.
8. **Platform role grants no listing access.** `is_admin()` grants the workspace,
   because every listing gate names it. `is_moderator()` and `is_organizer()`
   grant none.

## Relationship lifecycle

| Start | Step | End state | Who may act |
| --- | --- | --- | --- |
| No relation | `entity_claim_submit()` | `entity_claims.status = 'pending'` | Any active account, on an unowned active listing |
| Pending claim | `admin_review_entity_claim(approve)` | `approved`, plus an `entity_members` row | An active admin |
| Pending claim | `admin_review_entity_claim(reject)` | `rejected`, no membership | An active admin |
| Approved claim | `entity_member_update(remove)` | `entity_members.status = 'removed'` | A listing owner or an admin |
| No relation | `entity_member_add()` | Active membership at the chosen role | A listing owner or an admin |
| Membership | `entity_member_update()` | New role, or `removed` | A listing owner or an admin |
| No relation (DJ) | `entity_claim_submit('dj', …)` | `pending`, with a required message | An active account, on an unowned active DJ page |
| Pending DJ claim | `admin_review_entity_claim(approve)` | Owner membership, or refusal | A different active admin, with a note |
| DJ owner | `admin_revoke_dj_owner()` | `removed`, audit row with a reason | An active admin |
| No relation (organizer) | `admin_approve_organizer_request()` | Organizer plus owner membership | An active admin |
| Organizer membership | `admin_assign_organizer_member()` | Created, reactivated or role changed | An active admin |
| Organizer membership | `admin_revoke_organizer_access()` | Revoked | An active admin |
| No relation (school ↔ instructor) | `…_request()` or `…_invite()` | `requested_by_instructor` or `invited_by_school` | Owner or manager of the acting side |
| Proposal | `…_approve()` | `confirmed`, with `roles` | Owner or manager of the other side, not the proposer |
| Proposal | `…_decline()` or `…_withdraw()` | `declined` or `ended` | The counterpart, or the proposing side |
| Confirmed appointment | `…_end()` | `ended`; the row and its history stay | Owner or manager of either side |
| No relation (artist ↔ DJ) | `artist_dj_link_request()` | Linked at once, or a pending request | A representative of one side |
| Pending link | `artist_dj_link_decide()` | `approved` and `artists.dj_id` set, or `declined` | A representative of the other side |
| Linked | `artist_dj_link_unlink()` | `dj_id` cleared | A representative of either side |

## Ownership change and revocation

1. **A listing keeps an owner.** `entity_member_update()` refuses to leave a
   listing with no active owner unless an admin makes the change. To hand over,
   add the next owner first, then demote the old one.
2. **No transfer path exists.** No RPC moves ownership from one account to
   another in one step. Read the gap list before you build one.
3. **Only admins change DJ ownership.** `entity_member_add()` and
   `entity_member_update()` refuse the `owner` role on a DJ, and refuse any
   change to an existing DJ owner. The claim path and `admin_revoke_dj_owner()`
   are the only writers.
4. **Only admins change organizer teams.** No member-facing RPC adds, promotes or
   removes an `organizer_members` row. `admin_assign_organizer_member()` refuses
   to demote the only active owner.
5. **Revocation took effect on the next request.** A removed membership, an
   archived listing and a suspended account each fail the next check:
   `entity_workspace_role()` returns null for an inactive account or an archived
   listing, and reads only `status = 'active'` rows.
6. **Revocation keeps the history.** Removal sets `status = 'removed'`; it never
   deletes the row. `school_instructor_relationship_history` keeps every
   transition with its actor, side and before/after state.
7. **A revoked person loses public attribution only if the representative asks.**
   A credit removal is a separate row, `event_credit_removals`. Ending a
   appointment removes the roster entry on the next read. Neither action touches
   the other.
8. **Access does not return by itself.** Reactivation is an explicit act:
   `entity_member_add()` with the same account, `admin_assign_organizer_member()`
   on a removed row, or a new approved claim.

## Public display

| Relation | Public | Where |
| --- | --- | --- |
| Listing team | No | Workspace and admin pages only |
| Organizer team | No | Host and admin pages only |
| Event editor | No | Never public; a grant is not a credit |
| Lineup credit | Yes | Event page, DJ page, artist page |
| Confirmed school–instructor appointment | Yes | `entity_roster()` on both listings, and school offers that name the instructor by ID |
| Artist–instructor and artist–DJ link | Yes | The directory row shows the linked profile |
| DJ ownership | One bit | `dj_public_profile.claimed`, plus `booking_open` |
| Claim, listing request, organizer request | The claimant's own list only | `/account/claims`, request pages |
| Inquiry delegation | No | Owner workspace only |

Public shapes are in `entity_access_public_ref()`. A public reader never returns
a user ID, an email or a membership row.

## Reusable implementation references

| Question | Reuse | Source |
| --- | --- | --- |
| What is the caller's role on this listing? | `entity_workspace_role(kind, id)` | `20261008000000_entity_workspaces.sql:181` region |
| May the caller make this change? | `entity_workspace_require(kind, id, roles)` | same file |
| Which listings does the caller manage? | `my_entity_memberships()` | same file |
| Does this listing already have an owner? | `entity_has_owner(kind, id)` | `20261201050000_entity_claims_single_owner.sql:6` |
| What is the caller's organizer role? | `organizer_member_role(organizer_id)` | `20260830000001_phase6_host_organizer_access.sql:158` region |
| Is the caller an active member of this organizer? | `is_active_organizer_member(organizer_id)` | same file |
| Who controls this DJ page? | `dj_owner_id(dj_id)`; gate with `dj_require_owner()` | `20261201040000_dj_profile_phase3.sql:83`, `:94` |
| May the caller act for this artist or DJ profile? | `artist_profile_representative()`, `dj_profile_representative()` | `20261202070000_dj_artist_profile_links.sql` |
| Is this a current teaching appointment? | `school_instructor_is_current_appointment()` | `20261205120100_school_instructor_relationships.sql:31` |
| What is the confirmed roster? | `entity_roster(kind, slug)` | `20261205210000_school_roster_and_school_offers.sql:11` |
| Is this the poster of the event? | `event_editor_require_poster()` | `20261202010000_event_editors.sql:37` |
| May the caller remove this credit? | `event_credit_require_manager()` | `20261202020000_event_lineup_credits.sql:167` |

Do not add a predicate for a question in this table. Call the row's seam.

## Multi-entity and multi-role

One account may hold several memberships at once, at different roles on
different listings, and may be an organizer member at the same time.
`my_entity_memberships()` returns them all with `member_role` per row, and the
Host desk lists each. The account's platform role is separate and does not
change because of a membership. Nothing limits how many listings one person
manages, and nothing makes a role on one listing apply to another.

## Orphaned and inconsistent relationships

Read these before you trust a relation. Each one is code-derived; the runtime
behaviour was not executed.

- **O1. Polymorphic IDs have no foreign key.** `entity_members` and
  `entity_claims` store `entity_id` without a reference, so a deleted listing
  leaves team and claim rows behind. `entity_access_guard_delete()` blocks a
  hard delete for `schools`, `instructors`, `djs`, `organizers` and
  `event_series`, but only when event or member rows point at them, and it does
  not cover `venues` at all. Archive listings; do not delete them.
- **O2. A second school–instructor table exists in production only.**
  `public.school_instructors` (roles `instructor`, `owner`, `director`, `guest`)
  is recorded in `supabase/manual/production-only-migrations/` and has no repo
  equivalent. No migration or TypeScript file in this repository reads it. It is
  archived history; do not read from it or write to it. The contract is
  `school_instructor_relationships`.
- **O3. That table has direct grants.** `school_instructors` grants select,
  insert, update and delete to `authenticated`, with admin and moderator
  policies. That breaks the RPC-only rule every other relation follows. One more
  reason to leave it unused.
- **O4. One owner per listing is a rule, not an index.** No unique index
  restricts active `owner` rows in `entity_members`; the primary key is
  `(entity_kind, entity_id, user_id)`. `entity_has_owner()` and
  `admin_review_entity_claim()` keep the claim path to one owner, and the DJ
  RPCs keep the DJ page to one. A direct SQL insert can still add a second owner
  to a school, venue or instructor.
- **O5. Instructor inquiries need exactly one owner.**
  `instructor_inquiry_available()` requires a count of exactly one active owner,
  while `entity_member_add()` allows two. A second instructor owner silently
  closes new inquiries. Fix the ladder or the counter before you rely on either.
- **O6. The owner check disagrees about a suspended owner.**
  `entity_has_owner()` counts an owner only when the account is active, so a
  listing whose only owner is suspended is claimable again.
  `admin_review_entity_claim()` still sees that owner row and therefore grants
  the claimant `manager`, not `owner`. Such a listing can be left with no one
  able to act as owner except an admin.
- **O7. Organizer approval also writes a platform role.**
  `admin_approve_organizer_request()` sets `profiles.role` and the JWT claim to
  `organizer`. Server access still comes from `organizer_members`, because
  `is_organizer()` has no caller. Treat the claim as display state.
- **O8. Claim decisions for non-DJ kinds allow self-review.** Only the DJ branch
  refuses a decision by the claimant. An admin approving their own school claim
  gains no new right, because an admin already passes every listing gate.

## Verification status

Every RPC and table above was read on 2026-12-12, at the file and line named.
No database was queried: database testing runs on parrot only, and parrot was
not available. Nothing below was executed.

Existing SQL acceptance tests in this repository cover part of the contract and
were not re-run:

| Check | Test |
| --- | --- |
| Owner and manager edit, editor and stranger refused, archived listing refused | `supabase/tests/venue_profile_editing.sql` |
| Removed membership, archived listing and suspended account lose the role | `supabase/tests/claim_inbox.sql` |
| The only active organizer owner cannot be demoted | `supabase/tests/admin_organizer_assignment.sql` |
| DJ owner revocation removes the role | `supabase/tests/dj_profile_phase2.sql` |
| Listing requests grant no ownership | `supabase/tests/listing_requests.sql` |

Run these on parrot to close the gaps the tests do not cover:

```sql
-- V1 Cross-entity: the owner of school A writes school B. Expect 42501.
-- V2 Cross-kind: the owner of venue V calls entity_workspace('school', V). Expect 42501.
-- V3 Removed membership: set status = 'removed', then entity_workspace(kind, id). Expect 42501.
-- V4 Suspended account: profiles.status = 'suspended', then entity_workspace_role(kind, id). Expect null.
-- V5 Archived listing: schools.status = 'archived', then entity_member_add(kind, id, ...) as owner. Expect 42501.
-- V6 School-instructor: a non-member calls school_instructor_relationship_invite. Expect 42501.
--    The proposer calls ..._approve on their own proposal. Expect 42501.
-- V7 DJ: entity_member_add('dj', id, email, 'owner') as the DJ owner. Expect 42501.
--    A second claim on an owned DJ page. Expect 23514. After admin_revoke_dj_owner, dj_owner_id() is null.
-- V8 Event credit: an event editor and a listing editor call event_credit_remove. Expect 42501 for both.
-- V9 Inquiry delegation: an assignee with no inquiry assignment calls the owner inbox. Expect P0002.
```

The client mirror is pinned by `src/features/workspaces/model.test.ts`.

## Related sessions

399 owns this contract. Consumers: 113, 129, 164, 219–223, 400, 401, 409, 410.

## Ownership

Session 399. A change to a membership rule, an affiliation table or a role
ladder updates this document in the same change.

## Performance-team associations

Performance teams and entity media are defined as an association contract only. No migration, RPC, production write, deployment or UI creates them in this session. This contract serves as the canonical association structure consumed by:
- **Session 421** (canonical media data contract): maps media records to entity identities for public display.
- **Session 424** (member profile media integration): maps identity (owner/subject/consent) to profile media integration.

**School performance teams** (`school_performance_teams`):
- Structure: `school_id` → `team_id` → members
- Members: artists (`artists.id`), DJs (`djs.id`), instructors (`instructors.id`) each with `member_role` (`owner`, `manager`, `editor`) and `membership_period` (start/end)
- No foreign keys enforce `entity_kind` + `entity_id`; written as the polymorphic pattern used throughout entity-ownership.md
- Team names are artist/DJ selected; no two teams share a name within a school
- A school may have zero or more teams
- Team join/leave: record via entity membership lifecycle (existing `entity_member_add` / `entity_member_update` flow); departure sets `status = 'removed'` on the membership row
- Confirmation: team membership confirmed through existing claim approval flow; no new RPC needed. Consent follows [consent-and-revocation.md](consent-and-revocation.md): a grant is a stored confirmation with actor and time; silence is not consent; removal is a new row, not a deletion.

**Artist members** (`artist_members`):
- Structure: links one `artists.id` to one team
- One artist may belong to zero or one team at a time
- Membership period recorded with `membership_start` / `membership_end`
- An artist leaving a team: `membership_end` set; artist reverts to team-less state
- Contract only: a future `artist_members` link table (not created here) records this; the existing `artists` row remains the identity, no duplicate profile is created

**Entity media** (`entity_media`):
- Purpose: maps entity identity records (`schools.id`, `venues.id`, `instructors.id`, `djs.id`, `artists.id`) to media artifacts
- Preserves existing fields: `image_url` and `logo_url` on each entity table are the primary media references
- No new storage pipeline: Supabase Storage paths follow existing conventions per entity kind
- Owner selection: the entity owner selects which `image_url` / `logo_url` values appear publicly; selected values are never changed without owner consent
- Compatibility: existing `image_url` / `logo_url` fields on `schools`, `venues`, `instructors`, `djs`, `artists` tables are the canonical references; nothing new is added
- Visibility: media the owner has selected appears in public entity profiles; selected media is never auto-removed

**Role independence**: DJ, instructor, musical artist and organizer are additive independent roles. One account may hold memberships across multiple kinds simultaneously through the existing polymorphic `entity_members` pattern. No separate individual dancer identity or profile activation is created — the profile remains one `profiles` row.

**Association contract consumers**:
- Session 421 (`docs/plans/sessions/completed/421-canonical-media-data-contract.md`): receives this contract as its media data input; uses it to resolve entity → media mappings
- Session 424 (`docs/plans/sessions/completed/424-member-media-integration-contract.md`): receives the identity portion (owner/subject/consent) for profile media integration

Recorded: 2026-12-13, session 173.

## Known gaps

- No transfer path moves a listing from one owner to another in one step. Add
  the next owner, then demote the old one.
- No RPC lets an admin add or change a non-DJ team member directly. The admin
  team section is read-only. An admin acts through the owner RPCs, which accept
  `admin` as a role.
- `venues` has no hard-delete guard, unlike the other four listing kinds (O1).
- O5 and O6 disagree about how many owners a listing may have. Decide the rule
  before you build on either.
- Performance teams and entity media have no schema yet: contract defined in §Performance-team associations (session 173). Session 421 consumes it for its canonical media data contract; session 424 consumes the identity portion. Neither may build against this contract without first recording which owner implements the tables.
- No SQL test covers the school–instructor transitions, and none covers
  cross-entity denial for schools or instructors.
- An artist directory row has no team of its own; representation is derived.

## Last verification date

2026-12-12. Association section (§Performance-team associations): 2026-12-13, session 173.

## Member integration (session 424, 2026-12-13)

One individual keeps one member identity: a `profiles` row, reached at `/u/:username` through `public_member_profile`. Optional media, dance history, performances and team relationships map onto it as follows. Every row is a mapping or an explicit gap; no schema, UI or permission changed here.

| Capability | Owner control | Public boundary | Verified? | Source or gap |
| --- | --- | --- | --- | --- |
| Avatar and cover media | the member uploads and changes them in the profile editor | shown only when `public_profile` is true; a null value hides the slot | self-provided, not verified | `profiles.avatar_url`, `cover_url`; `public_member_profile` allowlist |
| Dance styles | the member selects them | listed publicly | self-reported | `profiles.dance_styles` |
| Social links (Instagram, website) | the member edits them | listed publicly | self-reported | `profiles.instagram`, `website` |
| Dance history | none stored | none | not established | gap: no history table; the profile has no years/levels |
| Performances | team membership (performance team) | not public on the member page | confirmed through claim approval | §Performance-team associations; no schema yet |
| Team relationship | school performance team membership | hidden on the member page; a lineup credit is public on the event | confirmed | `event_credits`; teams have no schema |
| Activity stat (events hosted) | the member's `stats_public` switch | present only when `stats_public` is true | computed from approved events | `public_member_profile` |
| Visibility switches | `public_profile` (address resolves only when true) and `stats_public` | a private profile returns null, and the page gets the same 404 as an absent one | n/a | `ProfileEditPage.tsx`, `public_member_profile` |

- **Empty sections are hidden:** the page renders only fields the RPC returns, so a null avatar, bio or link is absent rather than an empty box.
- **Self-reported vs confirmed:** style, bio, links, avatar and history are the member's own statement; team and performance links come from an approved claim or credit and are never shown as the member's own claim.
- **Canonical member/team association:** a team link is an `entity_members` row on the school team plus an `event_credits` row when the person performs; the member page shows neither count as a verified fact.
- **Owner-routed contradiction:** the performance-team and `entity_media` tables have no owner implementation yet (§Performance-team associations), so media beyond avatar/cover has no storage path; sessions 421 and 426 own it.
