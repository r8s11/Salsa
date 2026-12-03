# Build phases

The index of session files in `docs/plans/sessions/`. Each numbered session is one change. Parked sessions are not approved. Numbers are never reused or renumbered.

- **Stages A–D (sessions 1–15):** the open items from `Findings.md` (runs dated 2026-11-27 to 2026-12-01), each checked against the code on 2026-12-01.
- **Sessions 35–49:** directory and profile findings from the 2026-12-01 polish, critique and audit runs (stages A–C, J, Parked).
- **Stages E–I (sessions 16–30):** DJ profile Phase 4, from the approved design in [`docs/superpowers/specs/2026-12-01-dj-phase4-community-design.md`](../superpowers/specs/2026-12-01-dj-phase4-community-design.md).
- **Stages K–L (sessions 50–62):** [Shared event posting and lineups](../superpowers/specs/2026-12-01-shared-event-posting-design.md). Run each session with **Sonnet**, starting at **50**. Use the DJ journey as the first end-to-end benchmark; posting rights apply to every registered member.
- **Stages M–P (sessions 63–82):** Management desk, poster workflows, publishing and partner onboarding. Start at **63** for the workflow baseline. Posting changes that depend on K–L wait for their listed prerequisites; early desk, poster and help work can proceed independently of K–L.
- **Stages Q–R (sessions 83–92):** Audience growth through signed-out discovery, practical visit information, and sharing. Start with **83–85** for newcomers, weekend plans and free events; partner distribution remains a separate approval.
- **Stage S (sessions 93–97):** A continual improvement routine built into ordinary work. Start with **93** and **94**, then use the signals from daily work to choose and verify one small improvement each week.
- **Stage T (sessions 98–99):** Two independent housekeeping starters. Run either when useful; no repo-wide reorganization is implied.
- **Stage U (session 100):** Final numbered session. A working session with the owner to set a leadership and governance rhythm; it can run without waiting for the rest of the roadmap.

**Out of scope:** a data-router migration, production deploys, unrelated redesigns, member-to-member friendships, direct messages, Favorites, Supabase Realtime, PostHog-based DJ metrics, general social feeds and social matchmaking. Finding an existing event to join instead of posting a duplicate is in scope for K.

## How to start any session

Paste this into the model, filling in the session number **N** and its file from the Status table:

> Work in `/Volumes/SANDISK USB/work/Salsa`. Read `AGENTS.md`, `docs/plans/phases-rules.md` and `docs/plans/sessions/<file>` only; do not read the rest of `docs/plans/`. Read only the files the session lists, plus whatever they import that you must change. Do that session and nothing else. When done, run its check and write a 3-line handoff note under **Handoff** in the session file. Then update only your row in the Status table of `docs/plans/phases.md`: find it with `grep -n '^| N |' docs/plans/phases.md` and edit that one line (status, model, date). Append any new concerns or findings to `Findings.md`.

## Stages

- **A:** Findings, broken or wrong behavior
- **B:** Findings, design-system conformance
- **C:** Findings, DJ profile usability
- **D:** Findings, admin shell
- **J:** Findings, directory and profile usability
- **E:** DJ Phase 4, follows, blocks and Top 7
- **F:** DJ Phase 4, guestbook and moderation
- **G:** DJ Phase 4, notifications
- **H:** DJ Phase 4, profile details and stats
- **I:** DJ Phase 4, release review
- **K:** DJ-first shared posting, delegated editing, lineup consent and duplicate prevention
- **L:** artist identity, entity posting, school recurrence and release checks
- **M:** task-first Host and admin desks, listing workspaces, requests and claims
- **N:** poster selection, failed-upload recovery, extraction and batch review
- **O:** event publishing, artist workshops, school scheduling and public handoff
- **P:** task-based guides, partner invitation and launch kit
- **Q:** first dance nights, weekend picks, budget, venue access and visitors
- **R:** music discovery, Spanish-language help, friend invites, partner referrals and pilot measurement
- **S:** daily desk sweep, friction capture, rotating journey checks, weekly review and one small trial
- **T:** behavior-preserving file organization for one feature and one build pipeline
- **U:** owner leadership, chair decisions and webmaster responsibilities
- **Parked:** not approved; needs an owner decision or a manual check.

## Dropped

These need no session:

- Fixed already: onboarding hidden input, username width, keyboard photo picker, Skip/Continue refresh, own-username "taken" on the client, and Phase 3 flyer and directory radii.
- Desk variants: the leftover impeccable variant block in `src/components/desk/Desk.tsx` was reverted on 2026-12-01; the Desk shows the original "Nothing set.".
- Tooling, not code: `impeccable hooks on`, reloading the harness, and the caution before any future `impeccable document` refresh.
- Keep as is: the About mobile spacing and the single shared VenueMapCard.
- Merged: the two DJ-form grouping findings (2026-11-30 item 6 and 2026-12-01 item 1) are session 14.

## Status


| #   | Stage  | Status | Session                                                                                                                | Needs                              | Model                        | Date       |
| --- | ------ | ------ | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ---------------------------- | ---------- |
| 1   | A      | done   | [Local admin organizer-request counts](sessions/001-local-admin-organizer-request-counts.md)                           | —                                  | claude-sonnet-5-5            | 2026-12-01 |
| 2   | A      | done   | [Username check ignores your own row](sessions/002-username-check-ignores-your-own-row.md)                             | —                                  | claude-sonnet-5-5            | 2026-12-01 |
| 3   | A      | done   | [Metro names on location lines](sessions/003-metro-names-on-location-lines.md)                                         | —                                  | claude-sonnet-5-5            | 2026-12-01 |
| 4   | A      | done   | [About page description](sessions/004-about-page-description.md)                                                       | —                                  | claude-sonnet-5-5            | 2026-12-01 |
| 35  | A      | done   | [Profile date and Next up contrast](sessions/035-profile-date-and-next-up-contrast.md)                                 | —                                  | claude-sonnet-5-5            | 2026-12-01 |
| 36  | A      | done   | [Directories start on the chosen metro](sessions/036-directories-start-on-the-chosen-metro.md)                         | —                                  | claude-sonnet-5-5            | 2026-12-01 |
| 37  | A      | done   | [Directory description without city names](sessions/037-directory-description-without-city-names.md)                   | —                                  | claude-sonnet-5-5            | 2026-12-01 |
| 38  | A      | done   | [School Full calendar link goes somewhere specific](sessions/038-school-full-calendar-link.md)                         | —                                  | claude-sonnet-5-5            | 2026-12-01 |
| 39  | A      | done   | [Focus order matches visual order](sessions/039-focus-order-matches-visual-order.md)                                   | 36                                 | claude-sonnet-5-5            | 2026-12-01 |
| 5   | B      | done   | [About hero size and disc gradient](sessions/005-about-hero-size-and-disc-gradient.md)                                 | —                                  | claude-sonnet-5-5            | 2026-12-01 |
| 6   | B      | done   | [Onboarding colors and elevation](sessions/006-onboarding-colors-and-elevation.md)                                     | —                                  | claude-sonnet-5-5            | 2026-12-01 |
| 7   | B      | done   | [Document the DJ soft-retro exceptions](sessions/007-document-the-dj-soft-retro-exceptions.md)                         | —                                  | qwen3.8-max                  | 2026-12-01 |
| 8   | B      | done   | [Snap public-entity and workspace radii and type](sessions/008-snap-public-entity-and-workspace-radii-and-type.md)     | 7, 40                              | qwen3.8-max                  | 2026-12-01 |
| 40  | B      | done   | [Tokens for profile literal colors](sessions/040-tokens-for-profile-literal-colors.md)                                 | 35                                 | qwen3.8-max                  | 2026-12-01 |
| 9   | C      | done   | [Larger record picker on touch](sessions/009-larger-record-picker-on-touch.md)                                         | —                                  | qwen3.8-max                  | 2026-12-01 |
| 10  | C      | done   | [Taller claim footer links](sessions/010-taller-claim-footer-links.md)                                                 | —                                  | qwen3.8-max                  | 2026-12-01 |
| 11  | C      | done   | [Turntable first on phones](sessions/011-turntable-first-on-phones.md)                                                 | —                                  | openai-codex/gpt-6.1-terra   | 2026-12-01 |
| 12  | C      | done   | [Details panel for the desktop left column](sessions/012-details-panel-for-the-desktop-left-column.md)                 | 11                                 | openai-codex/gpt-6.1-terra   | 2026-12-01 |
| 13  | C      | done   | [Steady panel after a booking inquiry](sessions/013-steady-panel-after-a-booking-inquiry.md)                           | —                                  | anthropic/claude-sonnet-5-5  | 2026-12-01 |
| 14  | C      | done   | [Group the DJ workspace profile form](sessions/014-group-the-dj-workspace-profile-form.md)                             | —                                  | anthropic/claude-sonnet-5-5  | 2026-12-01 |
| 44  | C      | done   | [DJ directory filters on one row](sessions/044-dj-directory-filters-on-one-row.md)                                     | 49                                 | anthropic/claude-opus-5-5    | 2026-12-02 |
| 15  | D      | done   | [Keep admin resets out of embedded public renderers](sessions/015-keep-admin-resets-out-of-embedded-public-rendere.md) | —                                  | anthropic/claude-sonnet-5-5  | 2026-12-01 |
| 41  | J      | done   | [44px directory and profile targets](sessions/041-44px-directory-and-profile-targets.md)                               | 40                                 | anthropic/claude-sonnet-5-5  | 2026-12-01 |
| 42  | J      | done   | [Bounded instructor and venue nights](sessions/042-bounded-instructor-and-venue-nights.md)                             | —                                  | anthropic/claude-sonnet-5-5  | 2026-12-01 |
| 43  | J      | done   | [Fewer type choices on Discover](sessions/043-fewer-type-choices-on-discover.md)                                       | 39                                 | anthropic/claude-sonnet-5-5  | 2026-12-01 |
| 45  | J      | done   | [Shorter profile hero on phones](sessions/045-shorter-profile-hero-on-phones.md)                                       | 39                                 | anthropic/claude-sonnet-5-5  | 2026-12-01 |
| 46  | J      | done   | [Venue profiles use the profile pattern](sessions/046-venue-profiles-use-the-profile-pattern.md)                       | 42                                 | anthropic/claude-sonnet-5-5  | 2026-12-01 |
| 47  | J      | done   | [One request for cities with results](sessions/047-one-request-for-cities-with-results.md)                             | 43                                 | anthropic/claude-sonnet-5-5  | 2026-12-01 |
| 48  | J      | done   | [Line breaks and kind labels](sessions/048-line-breaks-and-kind-labels.md)                                             | 43                                 | anthropic/claude-sonnet-5-5  | 2026-12-01 |
| 16  | E      | done   | [Follow a DJ (database)](sessions/016-follow-a-dj-database.md)                                                         | —                                  | anthropic/claude-sonnet-5-5  | 2026-12-01 |
| 17  | E      | done   | [Blocks (database)](sessions/017-blocks-database.md)                                                                   | 16                                 | anthropic/claude-opus-5-5    | 2026-12-01 |
| 18  | E      | done   | [Top 7 from followers](sessions/018-top-7-from-followers.md)                                                           | 16                                 | anthropic/claude-opus-5-5    | 2026-12-01 |
| 19  | E      | done   | [Contact panel and follow UI](sessions/019-contact-panel-and-follow-ui.md)                                             | 16, 17                             | alibaba-token-plan/qwen4-max | 2026-12-01 |
| 20  | F      | done   | [Guestbook database](sessions/020-guestbook-database.md)                                                               | 17                                 | alibaba-token-plan/qwen4-max | 2026-12-01 |
| 21  | F      | done   | [Guestbook UI](sessions/021-guestbook-ui.md)                                                                           | 20                                 | alibaba-token-plan/qwen4-max | 2026-12-01 |
| 22  | F      | done   | [Reports and admin queue](sessions/022-reports-and-admin-queue.md)                                                     | 19, 21                             | openai-codex/gpt-6.1-terra   | 2026-12-01 |
| 23  | G      | done   | [Notifications database](sessions/023-notifications-database.md)                                                       | 16, 20                             | anthropic/claude-opus-5-5    | 2026-12-01 |
| 24  | G      | done   | [Notifications bell](sessions/024-notifications-bell.md)                                                               | 23                                 | anthropic/claude-opus-5-5    | 2026-12-02 |
| 25  | G      | done   | [Email preferences](sessions/025-email-preferences.md)                                                                 | 23                                 | anthropic/claude-opus-5-5    | 2026-12-02 |
| 26  | G      | done   | [Followed-DJ upcoming nights](sessions/026-followed-dj-upcoming-nights.md)                                             | 23                                 | openai-codex/gpt-6.2-sol     | 2026-12-02 |
| 27  | H      | done   | [Nostalgic details and badges](sessions/027-nostalgic-details-and-badges.md)                                           | —                                  | openai-codex/gpt-6.2-sol     | 2026-12-02 |
| 28  | H      | done   | [Metrics tracking](sessions/028-metrics-tracking.md)                                                                   | 19                                 | openai-codex/gpt-6.2-sol     | 2026-12-02 |
| 29  | H      | done   | [Stats page and visit counter](sessions/029-stats-page-and-visit-counter.md)                                           | 27, 28                             | openai-codex/gpt-6.2-astra   | 2026-12-02 |
| 30  | I      | done   | [Safety review and final report](sessions/030-safety-review-and-final-report.md)                                       | 16–29                              | openai-codex/gpt-6.2-astra   | 2026-12-02 |
| 31  | Parked | parked | [In-app leave dialog (parked)](sessions/031-in-app-leave-dialog.md)                                                    | —                                  |                              |            |
| 32  | Parked | parked | [End-to-end DJ photo upload (owed check)](sessions/032-end-to-end-dj-photo-upload.md)                                  | —                                  |                              |            |
| 33  | Parked | parked | [First DJ music link (owed check)](sessions/033-first-dj-music-link.md)                                                | —                                  |                              |            |
| 34  | Parked | parked | [Member-to-member friends (parked)](sessions/034-member-to-member-friends.md)                                          | —                                  |                              |            |
| 49  | Parked | done   | [Apply DJ migrations to the dev database](sessions/049-apply-dj-migrations-to-dev-database.md)                         | see file                           | claude-opus-5-5              | 2026-12-01 |
| 50  | K      | done   | [Publish a DJ night as any member](sessions/050-dj-posting-authority.md)                                               | —                                  | anthropic/claude-opus-5-5    | 2026-12-02 |
| 51  | K      | done   | [Open shared posting from DJ workspace and calendar](sessions/051-dj-shared-post.md)                                   | 50                                 | anthropic/claude-opus-5-5    | 2026-12-02 |
| 52  | K      | done   | [Delegate event editing explicitly](sessions/052-event-editors.md)                                                     | 50                                 | anthropic/claude-opus-5-5    | 2026-12-02 |
| 53  | K      | done   | [Publish lineup credits and protect removal consent](sessions/053-lineup-credits.md)                                   | 52                                 | anthropic/claude-opus-5-5    | 2026-12-02 |
| 54  | K      | done   | [Approve requests to join an existing event](sessions/054-join-requests.md)                                            | 53                                 | openai-codex/gpt-6.1-terra   | 2026-12-02 |
| 55  | K      | done   | [Find the existing night before posting](sessions/055-dj-match.md)                                                     | 51, 54                             | anthropic/claude-opus-5-5    | 2026-12-02 |
| 56  | K      | done   | [Manage invitations and join requests on one night](sessions/056-dj-lineup-desk.md)                                    | 54, 55                             | github-copilot/auto          | 2026-12-02 |
| 57  | L      | done   | [Represent multiple artist specialties](sessions/057-artist-specialties.md)                                            | 56                                 | github-copilot/auto          | 2026-12-02 |
| 58  | L      | done   | [Link separate DJ and artist profiles](sessions/058-dj-artist-link.md)                                                 | 57                                 | github-copilot/auto          | 2026-12-02 |
| 59  | L      | done   | [Add shared posting to entity workspaces](sessions/059-entity-posting.md)                                               | 51, 57                             | github-copilot/auto          | 2026-12-02 |
| 60  | L      | done   | [Unify school classes and calendar occurrences](sessions/060-school-series.md)                                         | 59                                 | claude-sonnet-5-5            | 2026-12-03 |
| 61  | L      | done   | [Edit one class or this and future classes](sessions/061-school-edit-scope.md)                                         | 60                                 | claude-sonnet-5-5            | 2026-12-03 |
| 62  | L      | done   | [Verify shared posting and update user help](sessions/062-posting-release.md)                                          | 56, 58, 59, 61                     | claude-sonnet-5-5            | 2026-12-03 |
| 63  | M      | done   | [Baseline the first management tasks](sessions/063-management-journey-baseline.md)                                     | —                                  | openai-codex/gpt-6.2-astra   | 2026-12-02 |
| 64  | M      | done   | [Make the Host desk task-first](sessions/064-host-desk-next-actions.md)                                                | 63                                 | openai-codex/gpt-6.2-astra   | 2026-12-02 |
| 65  | M      | todo   | [Make listing workspace status and navigation obvious](sessions/065-workspace-status-and-navigation.md)                | 63                                 |                              |            |
| 66  | M      | done   | [Tell applicants what happens after a listing request or claim](sessions/066-listing-request-and-claim-next-step.md)   | 63                                 | claude-sonnet-5-5            | 2026-12-03 |
| 67  | M      | done   | [Make the next review action clear in the admin desk](sessions/067-admin-review-desk-next-action.md)                   | 63                                 | not recorded (`a729c2f`)     | 2026-12-02 |
| 68  | N      | done   | [Make poster selection self-explanatory](sessions/068-poster-picker-feedback.md)                                       | 63                                 | anthropic/claude-opus-5-5    | 2026-12-02 |
| 69  | N      | done   | [Recover from a failed poster upload without redoing the form](sessions/069-poster-upload-recovery.md)                 | 68                                 | anthropic/claude-opus-5-5    | 2026-12-02 |
| 70  | N      | done   | [Make poster extraction suggestions easy to verify](sessions/070-flyer-suggestions-review.md)                          | 68                                 | anthropic/claude-opus-5-5    | 2026-12-03 |
| 71  | N      | done   | [Make a batch of posters easier to review](sessions/071-bulk-flyer-review-flow.md)                                     | 68, 70                             | anthropic/claude-opus-5-5    | 2026-12-03 |
| 72  | N      | todo   | [Show exactly what happened to each poster in a batch](sessions/072-bulk-flyer-save-outcomes.md)                       | 71                                 |                              |            |
| 73  | O      | todo   | [Make “Post an event” easier to start](sessions/073-choose-a-posting-start.md)                                         | 62, 64, 68                         |                              |            |
| 74  | O      | todo   | [Make artist workshop requirements clear before publishing](sessions/074-artist-workshop-publishing.md)                | 62, 73                             |                              |            |
| 75  | O      | todo   | [Distinguish weekly classes from one-off school events](sessions/075-school-timetable-and-event-entry.md)              | 61, 65, 73                         |                              |            |
| 76  | O      | todo   | [Show managers what their listing edits affect](sessions/076-workspace-profile-public-preview.md)                      | 65                                 |                              |            |
| 77  | O      | todo   | [Give saved and published events different next steps](sessions/077-publish-result-and-share.md)                       | 73, 74, 75                         |                              |            |
| 78  | P      | todo   | [Make help navigable by task instead of job title](sessions/078-help-task-finder.md)                                   | 63                                 |                              |            |
| 79  | P      | todo   | [Write a poster-to-listing quickstart](sessions/079-organizer-poster-quickstart.md)                                    | 69, 72, 77, 78                     |                              |            |
| 80  | P      | todo   | [Write first-job guides for artists and listing managers](sessions/080-managed-listings-quickstarts.md)                | 66, 74, 75, 76, 78                 |                              |            |
| 81  | P      | todo   | [Give dance professionals a clear reason to join](sessions/081-partner-invitation-page.md)                             | 66, 78, 79, 80                     |                              |            |
| 82  | P      | todo   | [Prepare a partner launch kit and validate the join journey](sessions/082-partner-launch-kit-and-pilot.md)             | 77, 79, 80, 81                     |                              |            |
| 83  | Q      | todo   | [Give beginners a first-night starting point](sessions/083-first-night-starter.md)                                     | —                                  |                              |            |
| 84  | Q      | todo   | [Put published weekend picks where locals will find them](sessions/084-published-weekend-picks.md)                     | —                                  |                              |            |
| 85  | Q      | todo   | [Help budget-conscious dancers find free events](sessions/085-free-events-entry.md)                                    | —                                  |                              |            |
| 86  | Q      | todo   | [Let visitors check venue access before going](sessions/086-venue-visit-access-notes.md)                               | —                                  |                              |            |
| 87  | Q      | todo   | [Help visitors find a night in a city they are visiting](sessions/087-travel-dance-city-start.md)                      | 84                                 |                              |            |
| 88  | R      | todo   | [Give music fans a direct path to live bands and DJs](sessions/088-live-music-and-dj-paths.md)                         | 43                                 |                              |            |
| 89  | R      | todo   | [Welcome Spanish-speaking newcomers with a practical quickstart](sessions/089-spanish-first-visit-guide.md)            | 83                                 |                              |            |
| 90  | R      | todo   | [Make it easy to invite a friend to a dance night](sessions/090-seen-by-a-friend-sharing.md)                           | —                                  |                              |            |
| 91  | R      | todo   | [Turn partner flyers into a scannable path for dancers](sessions/091-partner-discovery-qr-pilot.md)                    | 82, 84                             |                              |            |
| 92  | R      | todo   | [Test which paths actually help people find something to attend](sessions/092-discovery-acquisition-pilot.md)          | 83, 84, 85, 86, 87, 88, 89, 90, 91 |                              |            |
| 93  | S      | todo   | [Start the day with one short desk sweep](sessions/093-daily-desk-sweep.md)                                            | —                                  |                              |            |
| 94  | S      | todo   | [Capture friction where it happens](sessions/094-capture-friction-while-working.md)                                    | —                                  |                              |            |
| 95  | S      | todo   | [Check one real user journey during normal work](sessions/095-rotating-real-journey-check.md)                          | 93, 94                             |                              |            |
| 96  | S      | todo   | [Turn everyday signals into one weekly priority](sessions/096-weekly-growth-and-friction-review.md)                    | 93, 94                             |                              |            |
| 97  | S      | todo   | [Close the loop on one small improvement](sessions/097-one-small-improvement-trial.md)                                 | 95, 96                             |                              |            |
| 98  | T      | todo   | [Put bulk flyer import files together](sessions/098-colocate-bulk-flyer-import.md)                                     | —                                  |                              |            |
| 99  | T      | todo   | [Put public-route build scripts together](sessions/099-colocate-public-route-scripts.md)                               | —                                  |                              |            |
| 100 | U      | todo   | [Build your owner and chair operating rhythm](sessions/100-owner-leadership-and-governance.md)                         | —                                  |                              |            |


## Proposed (unreviewed)

Added by the phases observer from brainstorming sessions. Promote an item into a session, or delete it.

- [ ] 2026-12-01 · 01a2331f: Merge Artist and Instructor into single term throughout data model, routes, and UI (why: decision needed on whether to unify these kinds or keep separate)
- [ ] 2026-12-01 · 01a2331f: Adapt DJ profile settings for phone editing with 44px controls and pinned section links (why: users primarily edit profiles on phones)
- [ ] 2026-12-01 · 01a2331f: Apply `20261201100000_dj_image_positions.sql` migration to production before deploying frontend with photo framing (why: saving profiles with framed photos will fail without it)
- [ ] 2026-12-01 · 01a2331f: Add photo framing preview in DJ profile settings matching public page crop (why: owners need to see how photos will appear before publishing)
- [ ] 2026-12-02 · 01a2331f: Push session 17 (blocks database) commit `5c319d2670` to repository (why: blocking/muting database layer complete and tested with 22 checks passing)
- [ ] 2026-12-02 · 01a2331f: Apply migrations `20261201090000`, `20261201100000`, `20261201110000` to production before deploying Edge function (why: new user-id field in booking inquiry requires schema updates)
- [ ] 2026-12-02 · 01a2331f: Save throwaway SQL test for blocking and muting to repository (why: 22-check test suite documents expected behavior and prevents regressions)
- [ ] 2026-12-02 · 01a2331f: Create frontend for DJ blocking and member muting UI (why: database layer complete and needs corresponding interface)
- [ ] 2026-12-02 · 01a2331f: Push session 17 blocks database commit to repository (why: database layer complete with 22 passing checks, unblocks sessions 18, 19, 20)
- [ ] 2026-12-02 · 01a2331f: Apply migration `20261201110000` to production before deploying dj-booking-inquiry Edge function (why: new user-id field in booking inquiry requires schema update)
- [ ] 2026-12-02 · 01a2331f: Save throwaway SQL test for blocking and muting to repository (why: 22-check test suite documents expected behavior and prevents regressions)
- [ ] 2026-12-02 · 01a2331f: Push session 17 blocks database commit `5c319d2670` to repository (why: database layer complete with 22 passing checks, unblocks downstream sessions)
- [ ] 2026-12-02 · 01a2331f: Apply migrations `20261201090000`, `20261201100000`, `20261201110000` to production before deploying (why: new user-id field in booking inquiry requires schema updates)
- [ ] 2026-12-02 · 01a2331f: Save throwaway SQL test for blocking and muting to repository (why: 22-check test suite documents expected behavior and prevents regressions)
- [ ] 2026-12-02 · 01a2331f: Create frontend for DJ blocking and member muting UI (why: database layer complete and needs corresponding interface)
- [ ] 2026-12-02 · 01a2331f: Commit desk component refinements to `src/components/desk/` after all checks pass (why: six defects fixed including Tonight color collision and loading state accessibility)
- [ ] 2026-12-02 · 01a2331f: Push session 23 (Notifications database) commit `0080758563` to repository (why: 3 test passes confirm triggers, paging, and access control work)
- [ ] 2026-12-02 · 01a2331f: Apply migration `20261201160000_notifications.sql` to production before deploying notification UI (why: frontend calls to `my_notifications()` will fail without schema)
- [ ] 2026-12-02 · 01a2331f: Push session 25 (Email preferences) commit `0fbeab3bc7` to repository (why: 118 Vitest passes, 5 Deno passes, all migrations replay cleanly)
- [ ] 2026-12-02 · 01a2331f: Apply migrations `20261201160000` and `20261201170000` to production before deploying notification sender (why: email queueing and sender require schema updates)
- [ ] 2026-12-02 · 01a2331f: Deploy `dj-notification-emails` worker with `DJ_NOTIFICATION_SCHEDULER_SECRET` before launch (why: enables scheduled sending of queued follower and comment emails)
- [ ] 2026-12-02 · 01a2331f: Run `supabase/manual/dj-notification-email-scheduler.sql` with `-v activate=true` on production before removing "Not sending yet" (why: activates scheduled email sends after live check passes)
- [ ] 2026-12-02 · 01a21003: Push session 54 (Approve requests to join an existing event) commit to repository (why: TypeScript and K54 checks pass, personal request form tested at 390px)
- [ ] 2026-12-02 · 01a21003: Push session 55 (Find the existing night before posting) commit `3c4d875` to repository (why: 418/420 tests pass, browser checks at 390px and 1280px confirm matching and role requests work)
- [ ] 2026-12-02 · 01a21003: Apply existing `fetchApprovedEventsBetween` RPC without new migrations (why: session 55 uses it for venue and title matching, no schema changes needed)
- [ ] 2026-12-02 · 01a21003: Test title matching on production-sized calendar in busy metro (why: unrelated nights could list up to 5 results, needs validation before launch)
- [ ] 2026-12-02 · 01a21003: Whether delegates get sign-in links vs. email
- [ ] 2026-12-02 · 01a21003: How students receive replies
- [ ] 2026-12-02 · 01a21003: How response tracking works
- [ ] 2026-12-02 · 01a21003: Privacy implications
- [ ] 2026-12-02 · 01a21003: Create private conversation UI for inquiries with email reply links (why: user decided students receive email links to read and reply on-site)
- [ ] 2026-12-02 · 01a21003: Send guests fresh short-lived sign-in links for inquiry conversations (why: user decided guests get temporary access without requiring accounts)
- [ ] 2026-12-02 · 01a21003: Require delegate sign-in to access assigned inquiry conversations (why: user decided old notifications cannot restore revoked access)
- [ ] 2026-12-02 · 01a21003: Create private conversation UI for inquiries with email reply links (why: user approved complete pilot journey with email replies for guests)
- [ ] 2026-12-02 · 01a21003: Send guests fresh short-lived sign-in links for inquiry conversations (why: user approved complete pilot journey with temporary access)
- [ ] 2026-12-02 · 01a21003: Require delegate sign-in to access assigned inquiry conversations (why: user approved complete pilot journey with specific revocable delegation)
- [ ] 2026-12-02 · 01a21003: One delegate per inquiry with reassignment removing previous access (why: user approved this as pilot default)
- [ ] 2026-12-02 · 01a21003: Pause inquiries stops new requests only, existing conversations continue (why: user approved this as pilot default)
- [ ] 2026-12-02 · 01a21003: Accepted inquiry status means willing to proceed, not time confirmed (why: user approved this as pilot default)