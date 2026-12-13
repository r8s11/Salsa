# Build phases

Every approved session lives in `docs/plans/sessions/`. The **current instructor plan** (sessions 101–145) covers the instructor ecosystem; **earlier work** (sessions 1–100) archives completed and parked sessions. [Stage key](#stage-key) explains the letters. Each numbered session is one change. Parked sessions are not approved. Numbers are never reused or renumbered.

[Approved backlog](backlog.yaml) is authoritative for open task scope, prerequisites and status. This index mirrors its rows and retains historical and parked records. Playbooks still own execution steps, acceptance and handoffs.

---

## Stage key

| Letter | Meaning |
|--------|---------|
| A | Broken behavior / correctness fixes |
| B | Design-system conformance (tokens, type, color, radius) |
| C | DJ profile usability (mobile, ordering, focus) |
| D | Admin/public renderer isolation |
| E | DJ follow (database) |
| F | Guestbook (database + UI + reports) |
| G | Notifications (database, bell, preferences, followed-DJ nights) |
| H | Nostalgic details, badges, metrics, stats |
| I | Safety review & final report |
| J | Usability (touch targets, phone layouts, chrome) |
| K | Shared event posting authority (any member) |
| L | Artist specialties, DJ/artist link, entity posting, school series |
| M | Management desk (Host, workspace status, listing requests, admin review) |
| N | Poster workflow (picker, upload recovery, extraction review, bulk review, outcomes) |
| O | Posting start, artist workshops, workspace preview, publish/share |
| P | Partner onboarding (help, invitation, launch kit) |
| Q | Signed-out discovery (first night, weekend picks, free events, venue access, travel) |
| R | Sharing & acquisition (live music paths, Spanish quickstart, friend invite, QR pilot, acquisition pilot) |
| S | Daily desk sweep, friction capture, rotating journey check, weekly review, small improvement |
| T | Bulk flyer import, public-route scripts |
| U | Owner & chair operating rhythm |
| V | Visitor growth from search, answers and distribution (SEO/AEO) |

---

## How to run a session

In a harness with this checkout open, say **“what's next?”**, **“do the next task”**, or **“do the next task, stop at escalation.”** [Next task rules](phases-rules.md#next-task) define selection, reservations, and handoff. Backlog order sets priority. The Model column records the actual runner, not an owner reservation.

For a specific task, give its ID (for example **“do 158”**). To reserve one for a different model, say **“reserve 133 for Sol”**. A normal next-task request skips reservations; it does not clear them or bypass prerequisites.

Run `npm run check:plan` before dispatch; it checks the backlog against each playbook and the tracker row. Run `npm run plan:view` to print the open-task table generated from `backlog.yaml`. Fix the backlog first, then mirror the row.

---

## Start here — Current instructor ecosystem entry points

**For the completed organizer quickstart:** see [session 162](sessions/162-organizer-poster-draft.md).
**For the Artist/DJ first-profile walkthrough:** see [session 164](sessions/164-artist-dj-first-profile-walkthrough.md); check its prerequisites before assigning.
**For optional role setup, workspace switching, and Members discovery:** see [the 20-task proposal (175–194)](#parked-current-plan).  
**For free local discussion and dance feedback:** see [the Scene Board and Practice Room proposal](sessions/195-scene-board-and-practice-room.md).  
**For instructor work:** choose the linked task in its phase below and follow its **Needs**, not its session number.
**Instructor infrastructure audit (reference only):** see [session 101](sessions/101-instructor-audit.md).

> Read one playbook, the [session rules](phases-rules.md), its backlog record, and its named prerequisites. Run only that session, record evidence, and sync its tracker row. No deployment, live email, or production write is authorized.

**Constraints:** Keep roles and entity IDs intact. Unknown facts stay absent. Acceptance, usual hours, and email delivery never confirm a reservation. Explicit discovery filters stay selected until the student changes them. No popularity ranking, fees, or payment processing.

---

## Historical summary — Through session 195

For current status, use the numbered rows below or the approved backlog.

| Status | Current plan (101–145) | Earlier work (1–100) | Archive (from current) | **Total** |
|--------|------------------------|----------------------|------------------------|-----------|
| todo | 21 | 14 | 0 | **35** |
| in review | 2 | 0 | 0 | **2** |
| blocked | 1 | 0 | 0 | **1** |
| done | 19 | 81 | 24 | **124** |
| **Total** | **71** | **100** | **24** | **195** |
| parked | 28 | 5 | 0 | **33** |
| **Total** | **71** | **100** | **24** | **195** |

---

Archived: 103 sessions (numbers 1–30, 35–48, 50–62, 63–85, 101–124, 143–151, 155, 162–163) in [phases-archive.md](phases-archive.md), last on 2026-12-08.

### P7 — Public roster & School desks

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 112 | School relationships | [Record school and instructor relationships with counterpart approval](sessions/112-school-instructor-relationships.md) | 108 | done |  |  |
| 114 | Public roster · **opus/ Sol/ astra** | [Show current appointments and school-owned offers](sessions/114-public-roster-and-school-offers.md) | 111, 113 | done | deepseek/v4.1-flash-fast | 2026-12-08 |
| 113 | School desks | [Manage requests and appointments from both desks](sessions/113-school-roster-desk.md) | 112 | done | openrouter/baidu/ernie-5.5-flash-preview:free | 2026-12-05 |

---

### P8 — Teaching credits & Event formats

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 115 | Event formats | [Define educational formats, recurrence and price states for teaching events](sessions/115-educational-formats-and-recurrence.md) | 106 | done | ernie-5.5 | 2026-12-05 |
| 116 | Teaching credits | [Show upcoming and past teaching events](sessions/116-teaching-credits-profile-and-desk.md) | 111, 115 | done | deepseek/v4.1-flash-fast | 2026-12-08 |

---

### P9 — Trust labels, Moderation, Reviews

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 125 | Trust labels | [Distinguish ownership, affiliation and qualifications](sessions/125-trust-labels.md) | 114, 111 | done | deepseek/v4.1-flash-fast | 2026-12-08 |
| 127 | Moderation | [Report, moderate and dispute reviews before publication](sessions/127-reporting-moderation-disputes.md) | 126 | todo |  |  |
| 128 | Public reviews · **opus/ Sol/ astra** | [Publish eligible reviews and instructor responses](sessions/128-publish-reviews-and-responses.md) | 127 | todo |  |  |
| 126 | Review eligibility | [Require evidence and prevent self-reviews and duplicates](sessions/126-review-eligibility-and-proof.md) | 118, 125, 169 | blocked |  |  |

---

### P10 — Private saves, Preferences, Notifications

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 120 | Private saves · **opus/ Sol/ astra** | [Save and unsave instructors privately](sessions/120-account-private-saves.md) | 106, 111 | done | gpt-5 | 2026-12-10 |
| 121 | Saved opportunities | [Find opportunities from saved instructors](sessions/121-saved-opportunities-feed.md) | 120, 116 | done | openrouter/nvidia/nemotron-3.5-super-vl:free | 2026-12-10 |
| 122 | Preferences | [Respect preferences and unsubscribe for inquiry and engagement alerts](sessions/122-preferences-and-inquiry-alerts.md) | 106 | done | subq/subq-savant-1.4 | 2026-12-10 |
| 123 | Instructor updates · **opus/ Sol/ astra** | [Notify about announcements and availability](sessions/123-announcement-and-availability-alerts.md) | 121, 122 | done | openrouter/nvidia/nemotron-3.5-super-vl:free | 2026-12-10 |
| 124 | Reminders · **opus/ Sol/ astra** | [Remind eligible participants only about confirmed lessons](sessions/124-lesson-reminders.md) | 122, 115 | done |  |  |
| 129 | Activity notices | [Notify about workshops and affiliation requests](sessions/129-workshop-and-affiliation-notifications.md) | 121, 122, 113 | todo |  |  |

---

### P11 — Revenue architecture (design only)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 134 | Design only · **opus/ Sol/ astra** | [Map ten optional revenue streams without implementing payments](sessions/134-future-revenue-architecture.md) | 118 | done |  |  |

---

### P12 — Metrics & Analytics

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 130 | Metric definitions · **opus/ Sol/ astra** | [Define what can be counted and who may see it](sessions/130-instructor-metric-dictionary.md) | 106 | done | openrouter/nvidia/nemotron-3.5-super-vl:free | 2026-12-10 |
| 131 | Discovery counts · **opus/ Sol/ astra** | [Count visits, appearances and booking-button interactions](sessions/131-anonymous-profile-counters.md) | 130, 109 | done | openrouter/nvidia/nemotron-3.5-super-vl:free | 2026-12-10 |
| 132 | Inquiry outcomes | [Measure replies, outcomes, saves and requested services](sessions/132-inquiry-outcome-aggregates.md) | 130, 120 | done | openrouter/nvidia/nemotron-3.5-super-vl:free | 2026-12-10 |
| 133 | Analytics desk | [Show privacy-safe instructor and admin aggregates](sessions/133-instructor-and-admin-analytics-desk.md) | 131, 132 | in review | openai-codex/gpt-6.2-sol (OMP) | 2026-12-10 |

---

### P13 — Authorization, Privacy, Retention, Audit

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 136 | Authorization · **opus/ Sol/ astra** | [Verify access and isolation across roles and entities](sessions/136-private-access-matrix.md) | 107, 114, 128, 133 | todo |  |  |
| 137 | Guest privacy · **opus/ Sol/ astra** | [Verify guest boundaries and confidential email delivery](sessions/137-guest-and-email-privacy.md) | 107, 122 | todo |  |  |
| 138 | Retention · **opus/ Sol/ astra** | [Reconcile account deletion and approved retention rules](sessions/138-deletion-retention.md) | 128, 129, 133, 124 | todo |  |  |
| 139 | Audit evidence | [Close the moderation and privacy audit](sessions/139-moderation-audit.md) | 136, 137, 138 | todo |  |  |

---

### P14 — Migration & Profile

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 101 | Pilot audit | [Audit the instructor pilot and its reusable contracts](sessions/101-instructor-audit.md) |  | done |  |  |
| 102 | Pilot offer | [Publish a verified teaching offer and usual hours](sessions/102-pilot-offer.md) | 101 | done |  |  |
| 103 | Pilot discovery | [Find the pilot by teaching fit](sessions/103-pilot-discovery.md) | 102 | done |  |  |
| 104 | Inquiry records | [Store private inquiries and status history](sessions/104-inquiry-records.md) | 102 | done |  |  |
| 105 | Private email links | [Deliver private email links and guest access](sessions/105-private-email-links.md) | 104 | done |  |  |
| 106 | Pilot exchange | [Complete the first two-way exchange](sessions/106-pilot-exchange.md) | 103, 105 | done |  |  |
| 108 | Pilot foundation | [Store and edit the structured professional profile](sessions/108-professional-profile.md) | 106 | done |  |  |
| 135 | Migration | [Rehearse Roosevelt's in-place profile migration](sessions/135-pilot-profile-migration.md) | 111, 114 | done | deepseek/v4.1-flash-fast | 2026-12-09 |
| 111 | Public profile | [Render, preview and share the profile](sessions/111-public-instructor-profile.md) | 108, 119 | done | deepseek/v4.1-flash-fast | 2026-12-08 |

---

### P15 — Discovery, QA, Release

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 117 | Discovery contract | [Match teaching fit, confirmed schools and availability](sessions/117-teaching-fit-directory-rpc.md) | 103, 108, 114 | done | openrouter/nvidia/nemotron-3.5-super-vl:free | 2026-12-10 |
| 118 | Usefulness gate | [Verify that connections are useful before reviews or commerce](sessions/118-verified-usefulness-gate.md) | 106, 107 | done | Sonnet | 2026-12-05 |
| 140 | Student QA · **opus/ Sol/ astra** | [Prove anonymous, guest and signed-in student journeys](sessions/140-student-journey-qa.md) | 109, 116, 120, 135 | todo |  |  |
| 141 | Staff QA · **opus/ Sol/ astra** | [Prove school, instructor, moderator and multi-role journeys](sessions/141-staff-journey-qa.md) | 139, 140, 121, 123, 124 | todo |  |  |
| 142 | Release rehearsal | [Rehearse migration, deployment order and rollback locally](sessions/142-deployment-rehearsal.md) | 141 | todo |  |  |
| 110 | Release decision | [Decide release readiness from observed evidence](sessions/110-outcomes-and-release.md) | 118, 139, 140, 141, 142 | todo |  |  |

---

### Cross-cutting (tags: A, B, C, H, J, M, N, P, Q, R)

| # | Tag | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|---|
| 196 | A | A · Correctness | [Verify worker dispatch before execution](sessions/196-verified-worker-dispatch.md) | — | done | openai-codex/gpt-6.2-sol (OMP) | 2026-12-10 |
| 201 | A | A · Correctness | [Trace Activity Detail stylesheet ownership](sessions/201-admin-activity-detail-style-audit.md) | — | done | deepseek/v4.1-flash-fast | 2026-12-11 |
| 159 | B | B · Design-system conformance · **opus/ Sol/ astra** | [Gate smooth scrolling on reduced-motion preference](sessions/159-reduced-motion-scroll.md) | 71 | done | deepseek/v4.1-flash-free | 2026-12-08 |
| 198 | B | B · Design-system conformance | [Audit adoption of existing admin primitives](sessions/198-admin-primitive-adoption-audit.md) | — | done | openai-codex/gpt-6.1-terra | 2026-12-11 |
| 200 | B | B · Design-system conformance | [Restore the admin token gate](sessions/200-admin-token-gate.md) | — | done | deepseek/v4.1-flash-fast | 2026-12-11 |
| 156 | J | J · Usability · **opus/ Sol/ astra** | [Add the site-wide mobile baseline](sessions/156-site-wide-mobile-baseline.md) | 78 | done | deepseek/v4.1-flash-fast | 2026-12-09 |
| 172 | J | J · Usability · **opus/ Sol/ astra** | [Entity directory P2 accessibility and P3 typography follow-up](sessions/172-entity-directory-p2-p3-followup.md) | — | done | deepseek/v4.1-flash-fast | 2026-12-09 |
| 197 | J | J · Usability | [Announce Discover results without rereading cards](sessions/197-discover-result-announcements.md) | 172 | done |  |  |
| 157 | N | N · Poster review | [Match public submit flyer review to admin](sessions/157-submit-flyer-review.md) | 70 | done | deepseek/v4.1-flash-fast | 2026-12-09 |
| 158 | N | N · Poster review | [Report only extraction fields that changed](sessions/158-extraction-filled-feedback.md) | 70 | done | subq/subq-savant-1.4 | 2026-12-10 |
| 160 | N | N · Poster review | [Allow an accidental flyer skip to be undone](sessions/160-undo-flyer-skip.md) | 71 | done | deepseek/v4.1-flash-fast | 2026-12-09 |
| 161 | N | N · Poster review | [Recover an orphaned flyer after an uncertain save](sessions/161-uncertain-flyer-cleanup.md) | 72, 155 | done | deepseek/v4.1-flash-fast | 2026-12-10 |
| 80 | P | P | [Write first-job guides for artists and listing managers](sessions/080-managed-listings-quickstarts.md) | — | in review | reserved: openai/gpt-6.2-sol | 2026-12-10 |
| 164 | P | P · Guides and partner growth · *opus/sol or Astra* | [Walk from a new account to a shareable Artist or DJ page](sessions/164-artist-dj-first-profile-walkthrough.md) | 57, 58, 59, 66, 76, 80, 150 | todo |  |  |
| 165 | P | P · Guides and partner growth · **opus/ Sol/ astra** | [Save the DJ first-profile video brief](sessions/165-dj-walkthrough-video-brief.md) | 164 | todo |  |  |
| 79 | P | P · Guides and partner growth | [Write a poster-to-listing quickstart](sessions/079-organizer-poster-quickstart.md) | 78, 162 | done |  |  |
| 86 | Q | Q · Visit information | [Let visitors check venue access before going](sessions/086-venue-visit-access-notes.md) | — | done |  |  |
| 166 | Q | Q · Visit information · **opus/ Sol/ astra** | [Scope reliable parking, music mix, peak arrival and venue ratings](sessions/166-dance-night-information-design.md) | 86, 88 | done | deepseek/v4.1-flash-fast | 2026-12-10 |
| 167 | Q | Q · Event discovery | [Scan upcoming events one row at a time](sessions/167-compact-calendar-list.md) | 85, 88 | done | deepseek/v4.1-flash-fast | 2026-12-10 |
| 199 | Q | Q · Event discovery | [Specify weekly planning with saved schools](sessions/199-saved-schools-weekly-calendar-spec.md) | — | done | openai-codex/gpt-6.2-sol | 2026-12-10 |
| 168 | R | R · Member value · **opus/ Sol/ astra** | [Define what a dancer's account lets them share](sessions/168-dancer-profile-design.md) | 20, 21, 22, 90 | done | deepseek/v4.1-flash-fast | 2026-12-10 |

---

### Decisions (completed)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 170 | Owner decision | [Entity profile gallery adoption decision](sessions/170-entity-profile-gallery-decision.md) | see file | done | deepseek/v4.1-flash-fast | 2026-12-11 |

### Parked (current plan)

Sessions 175–194 propose four tracks: **Find a role** (175, 179–183), **Do your work** (176–177, 184–189), **Discover members** (178, 190–193), and **Prove the journeys** (194). Follow **Needs**, not number order. All remain parked; none are in the approved backlog.

Use Ritmo Vivo for welcoming public surfaces and the quieter Listings Desk for work. Earn returns with real next actions and shareable pages, not streaks, urgency, or forced opt-in.

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 152 | Unparked | [Close unverified rendered states](sessions/152-owed-profile-and-workspace-proof.md) | 32, 33 | todo |  |  |
| 153 | Unparked | [Decide held UI and instruction changes](sessions/153-owner-decisions-for-ui-and-instructions.md) | — | done |  |  |
| 154 | Unparked | [Verify rollout prerequisites before any writes](sessions/154-dj-and-instructor-rollout-gates.md) | — | todo |  |  |
| 169 | Unparked | [Collect consented instructor pilot evidence](sessions/169-real-instructor-pilot-evidence.md) | 118 | todo |  |  |
| 171 | Unparked | [PublicEntityPage open product decisions](sessions/171-public-entity-page-open-decisions.md) | — | todo |  |  |
| 174 | Unparked | [Calendar reference capture comparison](sessions/174-calendar-reference-capture-comparison.md) | — | todo |  |  |
| 175 | Parked · P | [Find or start your professional listing](sessions/175-find-your-role-and-listing.md) | 164 | todo |  |  |
| 176 | Parked · M | [Switch between your profile and workspaces](sessions/176-switch-between-me-and-workspaces.md) | 175 | todo |  |  |
| 177 | Parked · M | [Make the artist desk’s first jobs obvious](sessions/177-make-first-workspace-jobs-obvious.md) | 176 | todo |  |  |
| 178 | Parked · R | [Let members choose to appear in a directory](sessions/178-opt-in-member-directory.md) | 168, 175, 177 | todo |  |  |
| 179 | Parked · P | [Make listing setup findable from Home](sessions/179-make-listing-setup-findable-from-home.md) | 175 | todo |  |  |
| 180 | Parked · P | [Find your existing listing before creating one](sessions/180-find-your-existing-listing-before-creating.md) | 175 | todo |  |  |
| 181 | Parked · P | [Guide the missing-listing and organizer requests](sessions/181-guide-the-missing-listing-and-organizer-request.md) | 180 | todo |  |  |
| 182 | Parked · P | [Show listing request progress and the next action](sessions/182-show-listing-request-progress.md) | 181 | todo |  |  |
| 183 | Parked · P | [Give an approved listing owner a useful first visit](sessions/183-welcome-approved-listing-owners.md) | 164, 176, 177, 182, 185, 186, 187 | todo |  |  |
| 184 | Parked · M | [Open an authorized workspace directly from Home](sessions/184-open-workspaces-from-home.md) | 176 | todo |  |  |
| 185 | Parked · M | [Make DJ profile, music and gig actions easy to find](sessions/185-make-dj-first-jobs-obvious.md) | 177 | todo |  |  |
| 186 | Parked · M | [Make venue details and upcoming events easy to find](sessions/186-make-venue-first-jobs-obvious.md) | 177 | todo |  |  |
| 187 | Parked · M | [Make organizer event and series work easy to start](sessions/187-make-organizer-first-jobs-obvious.md) | 177 | todo |  |  |
| 188 | Parked · M | [Preview a listing and share the published page](sessions/188-preview-and-share-published-listings.md) | 177, 185, 186, 187 | todo |  |  |
| 189 | Parked · M | [Offer one useful reason to return to the desk](sessions/189-resume-one-real-workspace-task.md) | 177, 185, 186, 187 | todo |  |  |
| 190 | Parked · R | [Serve only eligible, consenting directory members](sessions/190-serve-only-consenting-directory-members.md) | 178 | todo |  |  |
| 191 | Parked · R | [Browse consenting members in Discover](sessions/191-browse-members-in-discover.md) | 190, 192 | todo |  |  |
| 192 | Parked · R | [Report and remove unsafe member discovery](sessions/192-report-and-remove-member-discovery.md) | 178, 190 | todo |  |  |
| 193 | Parked · R | [Share a member page and give visitors a next step](sessions/193-share-your-member-page-and-find-a-local-night.md) | 178 | todo |  |  |
| 194 | Parked · J | [Prove that people can start, return and stay private](sessions/194-prove-first-use-return-and-privacy.md) | 175, 193 | todo |  |  |
| 195 | Parked · R | [Scope the Scene Board and Practice Room](sessions/195-scene-board-and-practice-room.md) | — | todo |  |  |

---

## Decision gates

- **106** proves the exchange in isolation (archived).
- **118** recorded missing real evidence. **169** owns collection and keeps **126** blocked until its criteria pass.
- A save is not marketing consent; an accepted inquiry is not a timed lesson.
- **134** (now **114**) covers optional business architecture only and cannot block basic discovery.
- **110** (now **130**) records the release recommendation; it does not authorize deployment.

---

## Earlier work (sessions 1–100)

Sessions 1–100, kept for reference. Each numbered session was one change. Parked sessions were not approved. Numbers are never reused or renumbered.

**Out of scope:** data-router migration, production deploys, unrelated redesigns, member-to-member friendships, direct messages, Favorites, Supabase Realtime, PostHog-based DJ metrics, general social feeds, social matchmaking. Finding an existing event to join instead of posting a duplicate is in scope for K.

### Stage index (earlier work)

| Stage | Range | Theme |
|-------|-------|-------|
| A–D | 1–15 | Findings.md open items (2026-11-27 to 2026-12-01) |
| A–C, J | 35–49 | Directory & profile polish, critique, audit |
| E–I | 16–30 | DJ profile Phase 4 |
| K–L | 50–62 | Shared event posting & lineups |
| M–P | 63–82 | Management desk, posters, publishing, partner onboarding |
| Q–R | 83–92 | Audience growth: discovery, visit info, sharing |
| S | 93–97 | Continual improvement routine |
| T | 98–99 | Housekeeping starters |
| U | 100 | Owner & chair operating rhythm |

---

### Earlier work — active status

| # | Stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 94 | S | [Capture friction where it happens](sessions/094-capture-friction-while-working.md) | — | blocked | openai-codex/gpt-6.1-terra | 2026-12-11 |

### To-do (unstarted from earlier roadmap)

| # | Stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 87 | Q | [Help visitors find a night in a city they are visiting](sessions/087-travel-dance-city-start.md) | 84 | done |  |  |
| 88 | R | [Give music fans a direct path to live bands and DJs](sessions/088-live-music-and-dj-paths.md) | 43 | done |  |  |
| 89 | R | [Welcome Spanish-speaking newcomers with a practical quickstart](sessions/089-spanish-first-visit-guide.md) | 83 | done |  |  |
| 90 | R | [Make it easy to invite a friend to a dance night](sessions/090-seen-by-a-friend-sharing.md) | — | done |  |  |
| 91 | R | [Turn partner flyers into a scannable path for dancers](sessions/091-partner-discovery-qr-pilot.md) | 84 | done |  |  |
| 92 | R | [Test which paths actually help people find something to attend](sessions/092-discovery-acquisition-pilot.md) | 83, 84, 85, 86, 87, 88, 89, 90, 91 | todo |  |  |
| 95 | S | [Check one real user journey during normal work](sessions/095-rotating-real-journey-check.md) | 93, 94 | todo |  |  |
| 96 | S | [Turn everyday signals into one weekly priority](sessions/096-weekly-growth-and-friction-review.md) | 94 | todo |  |  |
| 97 | S | [Close the loop on one small improvement](sessions/097-one-small-improvement-trial.md) | 95, 96 | todo |  |  |
| 100 | U | [Build your owner and chair operating rhythm](sessions/100-owner-leadership-and-governance.md) | — | todo | reserved: Sol |  |

---

### Parked (archive)

| # | Stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 31 | Unparked | [In-app leave dialog (parked)](sessions/031-in-app-leave-dialog.md) | — | done |  |  |
| 32 | Unparked | [End-to-end DJ photo upload (owed check)](sessions/032-end-to-end-dj-photo-upload.md) | — | done |  |  |
| 33 | Unparked | [First DJ music link (owed check)](sessions/033-first-dj-music-link.md) | — | done |  |  |
| 34 | Unparked | [Member-to-member friends (parked)](sessions/034-member-to-member-friends.md) | — | done |  |  |
| 49 | Unparked | [Apply DJ migrations to the dev database](sessions/049-apply-dj-migrations-to-dev-database.md) | — | done |  |  |

---

## Backlog intake — model task system recommendation (2026-12-09)

Source: pasted recommendation "Create a task system for your models" (attachment Pasted text #1) and "Master development backlog" (attachment #2). Advisory only — not reconciled against the repo, no session numbers assigned. The IDs below are proposed new backlog IDs, not replacements for existing session numbers.

### Model allocation

| Model | Role | Responsibilities |
|-------|------|------------------|
| GPT | Implementation and engineering | Database migrations, React and TypeScript changes, RPCs and RLS, shared components, refactoring, regression tests |
| Luna | Analysis and independent review | UX and accessibility audits, product requirements, architecture reviews, QA and acceptance criteria, data quality, implementation verification |

For critical changes, GPT implements and Luna independently reviews the result before the task is complete. Neither approves its own high-risk production changes.

### Priority definitions

| Priority | Meaning |
|----------|---------|
| P0 | Reliability, security or release blocker |
| P1 | Core functionality |
| P2 | Experience and maintainability |
| P3 | Optional refinement |

### Master development backlog (90 proposed tasks, 12 workstreams)

#### 1 — Repository and tracker integrity (6)

| ID | Task and completion condition | Model | Priority |
|----|-------------------------------|-------|----------|
| SS-001 | Reconcile session tracker with Git history. Mark implemented sessions correctly and preserve their original evidence. | Luna | P0 |
| SS-002 | Audit active playbooks for stale file paths. Preserve archived playbooks as historical records. | GPT | P1 |
| SS-003 | Add automated detection of invalid source paths referenced in active playbooks. | GPT | P2 |
| SS-004 | Compare development database schema against repository migrations and produce a migration-drift report. | Luna | P0 |
| SS-005 | Bring the development database up to date after migration approval. Verify required columns and RPCs. | GPT | P0 |
| SS-006 | Create reproducible local fixtures for schools, venues, DJs, instructors, artists, organizers, media and upcoming events. | GPT | P1 |

#### 2 — Event creation reliability (9)

| ID | Task and completion condition | Model | Priority |
|----|-------------------------------|-------|----------|
| SS-007 | Correct the flyer extraction banner to report only fields that actually changed. | GPT | P1 |
| SS-008 | Add flyer-versus-suggestion comparison to public event submissions. Show missing and conflicting dates, times and venues. | GPT | P1 |
| SS-009 | Design an idempotency strategy for event creation RPCs. Review concurrency, permissions and backward compatibility. | Luna | P0 |
| SS-010 | Implement request IDs and server-side deduplication for organizer_create_event. | GPT | P0 |
| SS-011 | Implement request IDs and server-side deduplication for save_event_with_entities. | GPT | P0 |
| SS-012 | Add uncertain-write recovery to single-event admin and host creation flows. | GPT | P0 |
| SS-013 | Implement safe orphaned-flyer detection and cleanup without deleting media referenced by existing events. | GPT | P1 |
| SS-014 | Add reversible skip functionality to bulk flyer review while the batch remains open. | GPT | P2 |
| SS-015 | Test event creation against simulated connection failures, duplicate requests, lost responses and partial uploads. | Luna | P0 |

#### 3 — Mobile and accessibility (8)

| ID | Task and completion condition | Model | Priority |
|----|-------------------------------|-------|----------|
| SS-016 | Gate global smooth scrolling behind prefers-reduced-motion: no-preference. | GPT | P1 |
| SS-017 | Implement mobile safe-area support using viewport-fit=cover, verifying headers, navigation and bottom controls. | GPT | P1 |
| SS-018 | Add appropriate light/dark browser theme colors and review mobile tap and touch behavior without suppressing necessary feedback. | GPT | P2 |
| SS-019 | Audit primary interactive controls for appropriate touch target sizes. | Luna | P1 |
| SS-020 | Fix mobile tab-bar overflow at 200% text scaling. | GPT | P1 |
| SS-021 | Prepare and execute physical-device Help table scrolling and text-scaling tests where devices are available. | Luna + Human | P1 |
| SS-022 | Verify VoiceOver and TalkBack announcements for Help navigation, permissions tables and sign-in Help links. | Luna + Human | P1 |
| SS-023 | Audit site-wide keyboard navigation, focus restoration, landmarks, status announcements and reduced-motion behavior. | Luna | P1 |

#### 4 — Design system improvements (5)

| ID | Task and completion condition | Model | Priority |
|----|-------------------------------|-------|----------|
| SS-024 | Resolve the existing 20px typography step against DESIGN.md. Formalize it or migrate consumers based on an approved decision. | Luna | P2 |
| SS-025 | Review shop popover elevation and shared portrait tokens. Preserve documented DJ sleeve styling and fallback artwork. | Luna | P2 |
| SS-026 | Apply approved typography, elevation and corner token changes to the design system. | GPT | P2 |
| SS-027 | Correct Discover typography drift against directory-display and directory-section-head. | GPT | P2 |
| SS-028 | Add automated design-token regression checks for modified components. | GPT | P3 |

#### 5 — Shared component improvements (9)

| ID | Task and completion condition | Model | Priority |
|----|-------------------------------|-------|----------|
| SS-029 | Extract shared ShareStatus and share-label formatting from the repeated profile implementations. Preserve preview behavior. | GPT | P2 |
| SS-030 | Consolidate initials generation into one utility with tests for missing names, usernames and multiword names. | GPT | P2 |
| SS-031 | Consolidate account and profile avatar fallback logic while preserving their distinct presentation. | GPT | P2 |
| SS-032 | Create a shared profile link style and remove duplicated gold-underline declarations. | GPT | P3 |
| SS-033 | Unify failed-image handling between SafeImage and ProfileMediaStrip. | GPT | P2 |
| SS-034 | Consolidate empty-state surface styling without removing contextual differences between EmptyBlock and EmptyNote. | GPT | P3 |
| SS-035 | Evaluate repeated row and button CSS. Extract shared bases only where behavior and design contracts genuinely match. | GPT | P3 |
| SS-036 | Remove unused .pf-btn CSS after verifying that no runtime consumers remain. | GPT | P3 |
| SS-037 | Replace manual DJ residency rows and repeated calendar links with existing shared components. | GPT | P2 |

#### 6 — Public entity profiles (7)

| ID | Task and completion condition | Model | Priority |
|----|-------------------------------|-------|----------|
| SS-038 | Decide whether instructor organization information should be a dedicated public field or management-only information. | Luna + Human | P1 |
| SS-039 | Implement the approved instructor organization visibility contract across workspace and public profile. | GPT | P1 |
| SS-040 | Fix unresolved metro display names without inventing or misrepresenting geographic information. | GPT | P2 |
| SS-041 | Review profile eyebrow labels across all entity types and standardize their purpose. | Luna | P2 |
| SS-042 | Introduce a dense, borderless row-list variant where nested cards create excessive visual framing. | GPT | P3 |
| SS-043 | Review the entity claim control's placement, visual emphasis and owner conversion path. | Luna | P2 |
| SS-044 | Verify all public profiles and workspace previews at 320, 390, 768 and 1280px, including DJ image cropping and missing media. | Luna | P1 |

#### 7 — Entity media infrastructure (11)

| ID | Task and completion condition | Model | Priority |
|----|-------------------------------|-------|----------|
| SS-045 | Audit existing entity image fields, storage buckets, upload paths and permissions. | Luna | P0 |
| SS-046 | Design the shared media registry with integrity-enforced entity associations, attribution and lifecycle states. | Luna | P1 |
| SS-047 | Implement approved media registry migrations, foreign keys, uniqueness rules and indexes. | GPT | P1 |
| SS-048 | Implement RLS policies for administrators, claimed entity owners, reviewers and anonymous visitors. | GPT | P0 |
| SS-049 | Implement private staging for unapproved media and controlled publication of approved assets. | GPT | P0 |
| SS-050 | Implement authenticated media uploads using existing Supabase Storage infrastructure where appropriate. | GPT | P1 |
| SS-051 | Add file validation, dimension limits, image optimization, checksums and duplicate detection. | GPT | P1 |
| SS-052 | Build an administrative image review queue with candidate comparisons, rights evidence and approval/rejection controls. | GPT | P1 |
| SS-053 | Implement a compatibility layer for existing image_url, logo_url and crop fields. | GPT | P1 |
| SS-054 | Create a reversible migration/backfill process for existing media. Unknown usage rights remain flagged for review. | GPT | P1 |
| SS-055 | Independently test media authorization, privacy, publication, removal and unauthorized access. | Luna | P0 |

#### 8 — Gallery and multimedia experience (7)

| ID | Task and completion condition | Model | Priority |
|----|-------------------------------|-------|----------|
| SS-056 | Compare handoff 2 components against the current profile kit and produce a reuse plan. | Luna | P1 |
| SS-057 | Integrate shared MediaGrid and PhotoStrip components using approved media records. | GPT | P1 |
| SS-058 | Implement responsive gallery expansion, labeled photos, overflow counts and keyboard-accessible media viewing. | GPT | P1 |
| SS-059 | Add safe featured-video embeds using validated provider URLs. Fall back to outbound links where embedding is unsupported. | GPT | P1 |
| SS-060 | Integrate the DJ TurntablePlayer while preserving the existing retro DJ identity and Top 7 experience. | GPT | P2 |
| SS-061 | Add gallery management to claimed entity workspaces with appropriate owner/reviewer permissions and public empty states. | GPT | P1 |
| SS-062 | Verify gallery loading performance, broken-image fallbacks, accessibility, attribution and mobile behavior. | Luna | P1 |

#### 9 — Performance teams (9)

| ID | Task and completion condition | Model | Priority |
|----|-------------------------------|-------|----------|
| SS-063 | Review existing artist types, school associations, event relationships and team ownership requirements. | Luna | P1 |
| SS-064 | Implement school_performance_teams with affiliation evidence, status and display ordering. | GPT | P1 |
| SS-065 | Implement artist_members with valid group/member relationships, membership periods and public visibility rules. | GPT | P1 |
| SS-066 | Extend authorized public entity data to return verified school/team relationships without exposing private data. | GPT | P1 |
| SS-067 | Implement the school performance-team carousel using dynamically linked group artists. | GPT | P1 |
| SS-068 | Extend performer profiles with affiliated schools, public team members, media and event appearances. | GPT | P1 |
| SS-069 | Implement school and team workspace relationship management with authorization checks. | GPT | P1 |
| SS-070 | Verify and prepare initial team records for Salsa y Control, Cucala, Yamuleé and Balmir; deduplicate against existing artists. | Luna | P1 |
| SS-071 | Test the complete school → team → performer → event discovery and management flow. | Luna | P1 |

#### 10 — Discovery and calendar (6)

| ID | Task and completion condition | Model | Priority |
|----|-------------------------------|-------|----------|
| SS-072 | Decide whether dance-style browsing should navigate to entity pages or act as a discovery filter. Define the primary job of /discover. | Luna + Human | P1 |
| SS-073 | Implement the approved dance-style discovery flow while preserving URL-backed search state. | GPT | P1 |
| SS-074 | Complete remaining directory accessibility fixes and verify Back, refresh, shared URLs and filter-state restoration. | GPT | P1 |
| SS-075 | Improve listing-claim and request-listing discovery paths without competing with the primary search experience. | GPT | P2 |
| SS-076 | Evaluate the captured calendar reference: city counts, borough selection, date strip, location consent and view toggles. | Luna | P2 |
| SS-077 | Implement approved calendar improvements using accurate event counts, existing filters and consistent metropolitan-area terminology. | GPT | P1 |

#### 11 — Entity enrichment and data quality (6)

| ID | Task and completion condition | Model | Priority |
|----|-------------------------------|-------|----------|
| SS-078 | Build an entity completeness dashboard showing missing photos, descriptions, websites, social links and geographic information. | GPT | P1 |
| SS-079 | Review missing school and performer photographs. Collect three initial candidates with documented usage rights. | Luna | P1 |
| SS-080 | Enrich missing venue, school and organizer descriptions using verified sources and reviewable changes. | Luna | P1 |
| SS-081 | Normalize website and social URLs, detect broken links and flag uncertain entity matches. | GPT | P2 |
| SS-082 | Audit address, coordinates, city, metro and borough relationships across NYC, Boston, Miami and Orlando. | Luna | P1 |
| SS-083 | Implement field-level provenance, last verification dates and review queues for subsequent enrichment batches. | GPT | P1 |

#### 12 — Release and independent acceptance (7)

| ID | Task and completion condition | Model | Priority |
|----|-------------------------------|-------|----------|
| SS-084 | Build an access matrix covering anonymous visitors, registered users, claimed owners, hosts, moderators and administrators. | Luna | P0 |
| SS-085 | Verify signup, email confirmation, password recovery and onboarding through production-equivalent flows. | Luna | P0 |
| SS-086 | Execute comprehensive regression tests for event creation, submission, discovery, profiles and media management. | GPT | P0 |
| SS-087 | Review migrations, RLS, public views, Storage authorization and API response exposure before release. | Luna | P0 |
| SS-088 | Capture reproducible desktop/mobile browser evidence and rerun the Help, Discover and profile audits. | Luna | P1 |
| SS-089 | Prepare deployment, migration sequencing, rollback procedures and post-deployment smoke tests. | GPT | P0 |
| SS-090 | Conduct an acceptance test with 10 independent real users. Document completion rates, confusion points and failures. | Luna + Human | P0 |

### Repository organization recommended (development/)

backlog.yaml — canonical task definitions
tracker.md — human-readable progress
findings.md — incoming audit observations
decisions.md — approved architecture and product decisions
dependencies.yaml — execution prerequisites
model-routing.yaml — model assignment rules
sessions/ — individual execution playbooks
evidence/ — tests, screenshots and review reports
archive/ — completed and superseded work

### Parallel execution lanes

| Lane | Scope |
|------|-------|
| A | Core reliability: events, authentication, database, security |
| B | Product development: profiles, galleries, teams, discovery |
| C | Quality assurance: audits, verification, enrichment, reviews |

Separate branches or worktrees for independent tasks; serialize shared database migrations. QA reviews committed changes rather than competing to edit the same files.

### What to avoid

- New gallery architecture when the shared profile kit and gallery handoff exist.
- 20 sessions on typography while event creation can still produce uncertain writes.
- Reopening fixed findings just because they remain in historical notes.
- Models importing or publishing pictures without established usage rights.
- Marking a task complete because the model says it is complete.
- Unrestricted model ownership of the whole codebase.

### Reconciliation

- SS-007 (Correct flyer extraction reporting) already exists as **session 158** (docs/plans/sessions/158-extraction-filled-feedback.md), stage N, status todo, needs 70. No duplicate session created.
- All other SS- IDs are proposed backlog IDs only; they map to no existing session until the orchestrator reconciles them against Git history, playbooks and current database contents (per the recommendation's own caveat).
- Backlog target: 90 proposed tasks plus 10 discovery capacity; archive completed work to keep the active backlog manageable.

*Last restructured: 2026-12-09*

## Scene Board and Practice Room · SC-01–SC-70

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 202 | R | [Inventory Scene Board and Practice Room reuse](sessions/202-scene-sc-01.md) | — | done | openai-codex/gpt-6.2-sol | 2026-12-11 |
| 203 | R | [Interview consenting NYC and Boston dancers, venue managers, DJs, artists, schools and organizers](sessions/203-scene-sc-02.md) | 202 | blocked |  |  |
| 204 | R | [Pick the first city by available stewards and responders](sessions/204-scene-sc-03.md) | 206 | blocked | openai-codex/gpt-6.1-terra | 2026-12-11 |
| 205 | R | [Decide posting identity and audience](sessions/205-scene-sc-04.md) | 202 | done | openai-codex/gpt-6.1-terra | 2026-12-11 |
| 206 | R | [Define fair criticism, no promotion spam, conflicts of interest, private safety-report routing, non-retaliation and moderator escalation](sessions/206-scene-sc-05.md) | 202 | done | openai-codex/gpt-6.1-terra | 2026-12-11 |
| 207 | R | [Define metro-scoped routes and a visible city switcher](sessions/207-scene-sc-06.md) | 205 | done | openai-codex/gpt-6.1-terra | 2026-12-11 |
| 208 | R | [Establish server-enforced membership and city visibility for threads and replies, including deep links, cache and logout behavior](sessions/208-scene-sc-07.md) | 205, 206, 207 | blocked | openai-codex/gpt-6.1-terra | 2026-12-11 |
| 209 | R | [Design a compact city view with Ask a local, I’d go if…, and What worked filters, plus a useful quiet-city state](sessions/209-scene-sc-08.md) | 207, 208 | todo |  |  |
| 210 | R | [Create lightweight post prompts for area, time, style and what would help](sessions/210-scene-sc-09.md) | 209 | todo |  |  |
| 211 | R | [Let members reply and mark one answer helpful](sessions/211-scene-sc-10.md) | 208, 210, 215, 216 | todo |  |  |
| 212 | R | [Link relevant approved events, venues and schools](sessions/212-scene-sc-11.md) | 210 | todo |  |  |
| 213 | R | [Merge similar requests without erasing authorship](sessions/213-scene-sc-12.md) | 211 | todo |  |  |
| 214 | R | [Add private bookmarks and optional reply alerts](sessions/214-scene-sc-13.md) | 211 | todo |  |  |
| 215 | R | [Add rate limits, link and spam policy, user mute/block, and scope-aware abuse tests](sessions/215-scene-sc-14.md) | 208, 210 | todo |  |  |
| 216 | R | [Add reports, authorized moderation, auditable edits/hides/restores and conflict handling](sessions/216-scene-sc-15.md) | 208, 210 | todo |  |  |
| 217 | R | [Prove keyboard and mobile usability, plain status labels, and readable English/Spanish prompts](sessions/217-scene-sc-16.md) | 209, 210, 211, 212, 213, 214, 215, 216 | todo |  |  |
| 218 | R | [Surface saved metro topics from existing desks](sessions/218-scene-sc-17.md) | 211, 217 | todo |  |  |
| 219 | R | [Give DJs local music prompts: styles, live music, tempo and what helps beginners](sessions/219-scene-sc-18.md) | 218 | todo |  |  |
| 220 | R | [Give venues a view of recurring practical asks: earlier hours, floor, lighting, arrival or access details](sessions/220-scene-sc-19.md) | 218 | todo |  |  |
| 221 | R | [Give artists a way to answer a technique question and see workshop demand without an unsolicited sales pitch](sessions/221-scene-sc-20.md) | 218 | todo |  |  |
| 222 | R | [Give schools signals for class level, schedule and the transition from lessons to a first social or supervised practice](sessions/222-scene-sc-21.md) | 218 | todo |  |  |
| 223 | R | [Let organizers test a time, area or format and link a published event when they actually act](sessions/223-scene-sc-22.md) | 218 | todo |  |  |
| 224 | R | [Close the loop on a request with Open → Considering → Trying → Event listed or an explained close](sessions/224-scene-sc-23.md) | 212, 223 | todo |  |  |
| 225 | R | [Trial a human-curated, opt-in city recap](sessions/225-scene-sc-24.md) | 224, 236 | todo |  |  |
| 226 | R | [Pilot text questions with real peer and invited instructor replies](sessions/226-scene-sc-25.md) | 205, 206, 215, 216 | blocked |  |  |
| 227 | R | [Compare no-host, approved existing-link and protected-upload options](sessions/227-scene-sc-26.md) | 226 | todo |  |  |
| 228 | R | [Decide minimum age, clip audience, per-post consent, recording guidelines, music rights and a removal request path for anyone shown](sessions/228-scene-sc-27.md) | 226, 227 | todo |  |  |
| 229 | R | [Define protected playback and upload review if approved](sessions/229-scene-sc-28.md) | 227, 228 | blocked |  |  |
| 230 | R | [Add a question-first composer with style, dance role if relevant, focus and an audience preview](sessions/230-scene-sc-29.md) | 226 | todo |  |  |
| 231 | R | [Give reviewers the three-part feedback format and optional timestamp](sessions/231-scene-sc-30.md) | 230 | todo |  |  |
| 232 | R | [Prove stop-sharing, post/clip deletion, moderation, expiry, unauthorized playback denial, and that previously issued access does not outlive the documented revocation window](sessions/232-scene-sc-31.md) | 229 | todo |  |  |
| 233 | R | [Let dancers save one practice takeaway privately and post an optional follow-up](sessions/233-scene-sc-32.md) | 231 | todo |  |  |
| 234 | R | [Seed a few clearly labeled staff prompts plus consented member examples](sessions/234-scene-sc-33.md) | 204, 217 | blocked |  |  |
| 235 | R | [Walk the loop: dancer asks → local answers → operator tries something → approved event or explained closure](sessions/235-scene-sc-34.md) | 224, 234 | todo |  |  |
| 236 | R | [Measure first useful reply, requests acted on, repeat contribution and moderation load, with denominators and consent](sessions/236-scene-sc-35.md) | 235 | todo |  |  |
| 237 | R | [Decide whether to continue, pause or expand to the second metro and eligible clips](sessions/237-scene-sc-36.md) | 236 | todo |  |  |
| 238 | R | [Compare private milestones with a private points track](sessions/238-scene-sc-37.md) | 236 | todo |  |  |
| 239 | R | [Sketch a My Dance Journey section in Me](sessions/239-scene-sc-38.md) | 238 | todo |  |  |
| 240 | R | [Let a dancer optionally log a past social as self-reported](sessions/240-scene-sc-39.md) | 239 | todo |  |  |
| 241 | R | [Evaluate opt-in, host-confirmed check-in only if members need proof](sessions/241-scene-sc-40.md) | 240 | blocked |  |  |
| 242 | R | [Define distinct practice, participation and contribution milestones](sessions/242-scene-sc-41.md) | 239 | todo |  |  |
| 243 | R | [Let a recipient thank a genuinely helpful reply or drill](sessions/243-scene-sc-42.md) | 211, 215, 216, 242 | todo |  |  |
| 244 | R | [Let members set a skill goal such as timing or weight transfer and save private progress notes](sessions/244-scene-sc-43.md) | 239 | todo |  |  |
| 245 | R | [Let a member opt in to show an individual accolade with an explanation and remove it anytime](sessions/245-scene-sc-44.md) | 244, 246 | todo |  |  |
| 246 | R | [Define idempotent awards and reversals for edited logs, removed posts, moderation and duplicate actions](sessions/246-scene-sc-45.md) | 240, 242 | todo |  |  |
| 247 | R | [Pilot after the core board shows value](sessions/247-scene-sc-46.md) | 236, 243, 244, 246 | blocked |  |  |
| 248 | R | [Decide who can recognize whom](sessions/248-scene-sc-47.md) | 239, 244, 245, 246 | todo |  |  |
| 249 | R | [Define a short milestone catalog with observable criteria, including a no-purchase path in a free practice session](sessions/249-scene-sc-48.md) | 248 | todo |  |  |
| 250 | R | [Offer Recognize progress in the instructor desk for eligible, consenting dancers only](sessions/250-scene-sc-49.md) | 249 | blocked |  |  |
| 251 | R | [Let dancers keep, decline, hide or remove an award](sessions/251-scene-sc-50.md) | 250 | todo |  |  |
| 252 | R | [Prove consent withdrawal blocks new awards, revoked or unrelated instructors cannot issue, retries do not double-award, and correction or moderation removes any associated points without exposing private notes](sessions/252-scene-sc-51.md) | 251 | todo |  |  |
| 253 | R | [Pilot with consenting dancers and instructors](sessions/253-scene-sc-52.md) | 252 | blocked |  |  |
| 254 | R | [Define session eligibility and who may issue points](sessions/254-scene-sc-53.md) | 239, 241, 246 | todo |  |  |
| 255 | R | [Offer a dancer opt-in for the specific session, including drop-ins](sessions/255-scene-sc-54.md) | 254 | blocked |  |  |
| 256 | R | [In the [School workspace](../../user-guides/schools.md), preview the confirmed recipients and issue the same fixed credit once per dancer per occurrence](sessions/256-scene-sc-55.md) | 255 | todo |  |  |
| 257 | R | [Show who issued the credit in the dancer’s private Journey](sessions/257-scene-sc-56.md) | 256 | todo |  |  |
| 258 | R | [Prove one-off workshops, repeated class dates, cancellations and reschedules, duplicate awards, opt-outs, and revoked staff access](sessions/258-scene-sc-57.md) | 257 | todo |  |  |
| 259 | R | [Define eligible socials and who can issue points](sessions/259-scene-sc-58.md) | 258 | todo |  |  |
| 260 | R | [Let dancers opt in at the door, including walk-ins](sessions/260-scene-sc-59.md) | 259 | blocked |  |  |
| 261 | R | [Let staff review confirmed attendance after the social and grant the same fixed credit at free and paid events](sessions/261-scene-sc-60.md) | 260 | todo |  |  |
| 262 | R | [Show the issuer and occurrence privately to the dancer](sessions/262-scene-sc-61.md) | 261 | todo |  |  |
| 263 | R | [Prove walk-ins, distinct dates in a recurring series, free socials, duplicate submissions, cancellations, reschedules and revoked organizer access](sessions/263-scene-sc-62.md) | 262 | todo |  |  |
| 264 | R | [Compare an informal “give one, ask one” prompt with a small credit balance](sessions/264-scene-sc-63.md) | 226 | todo |  |  |
| 265 | R | [Define eligible contributions: a specific observation and practical next step, not a rating, emoji or generic praise](sessions/265-scene-sc-64.md) | 264 | todo |  |  |
| 266 | R | [Define who can confirm usefulness: a recipient acknowledgment with a moderator path for disputes or no response](sessions/266-scene-sc-65.md) | 265 | todo |  |  |
| 267 | R | [Show available credits and explain what each request costs before asking](sessions/267-scene-sc-66.md) | 266 | blocked |  |  |
| 268 | R | [Keep a private history of earned, reserved, spent and returned credits](sessions/268-scene-sc-67.md) | 266 | todo |  |  |
| 269 | R | [Offer accessible ways to earn without uploading media, speaking as an expert, attending events, or buying anything](sessions/269-scene-sc-68.md) | 268 | todo |  |  |
| 270 | R | [Keep reviewer assignment voluntary and the queue fair](sessions/270-scene-sc-69.md) | 269 | todo |  |  |
| 271 | R | [After the free text pilot, test whether credits improve useful replies and completed requests compared with the informal prompt](sessions/271-scene-sc-70.md) | 226 | blocked |  |  |

## Visitor growth · search, answers and distribution (272–301)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 272 | V | [Emit one valid DanceEvent graph per approved event page](sessions/272-event-danceevent-graph.md) | — | done |  |  |
| 273 | V | [Add structured data to venue, school and instructor pages from their public details](sessions/273-entity-structured-data.md) | — | done |  |  |
| 274 | V | [Add FAQ structured data only where a guide already answers the question](sessions/274-faq-answer-markup.md) | — | done | deepseek/v4.1-flash-fast | 2026-12-11 |
| 275 | V | [Keep the sitemap fresh with real lastmod and no pending or private routes](sessions/275-sitemap-freshness.md) | — | done | deepseek/v4.1-flash-fast | 2026-12-11 |
| 276 | V | [Give each metro with approved events its own indexable landing page](sessions/276-metro-landing-canonical.md) | — | done |  |  |
| 277 | V | [Resolve duplicate public URLs with one canonical per event, metro and entity](sessions/277-duplicate-url-canonical.md) | — | done |  |  |
| 278 | V | [Link every event to its city, venue and next event so crawlers reach the calendar](sessions/278-internal-linking-calendar.md) | — | done |  |  |
| 279 | V | [Fix mobile LCP and layout shift on event pages with flyer images](sessions/279-event-lcp-cls.md) | — | done |  |  |
| 280 | V | [Generate social preview images and alt text for events that have a flyer](sessions/280-social-preview-images.md) | — | done |  |  |
| 281 | V | [Add breadcrumb and site-search structured data to directory pages](sessions/281-breadcrumb-search-structured-data.md) | — | done |  |  |
| 282 | V | [Answer what is on this week in a city in the first screen](sessions/282-city-week-answer.md) | — | done |  |  |
| 283 | V | [Publish an AI-crawler policy and a machine-readable summary of public listings](sessions/283-ai-crawler-policy.md) | — | done |  |  |
| 284 | V | [Put who, what, when, where, price and level facts above the fold on event pages](sessions/284-event-facts-above-fold.md) | — | done |  |  |
| 285 | V | [Verify Search Console and Bing Webmaster Tools and submit the sitemap](sessions/285-search-console-verification.md) | — | todo |  |  |
| 286 | V | [Add a weekly SEO smoke check for titles, canonicals, JSON-LD and status codes](sessions/286-seo-smoke-check.md) | — | done |  |  |
| 287 | V | [Audit route metadata for thin, duplicated or missing titles and descriptions](sessions/287-metadata-quality-audit.md) | — | done |  |  |
| 288 | V | [Ship a per-event share kit with link, message text and story text](sessions/288-event-share-kit.md) | — | todo |  |  |
| 289 | V | [Add a double opt-in weekly city picks email with a working unsubscribe](sessions/289-weekly-city-picks-email.md) | — | todo |  |  |
| 290 | V | [Build an organizer landing page that starts a listing in one screen](sessions/290-organizer-landing-page.md) | — | done |  |  |
| 291 | V | [Publish salsa classes near me pages only for metros with real classes](sessions/291-classes-near-me-pages.md) | — | done |  |  |
| 292 | V | [Write a first-social guide that answers beginner questions before the event](sessions/292-first-social-guide.md) | — | done |  |  |
| 293 | V | [Add tonight and this weekend paths with correct canonicals and empty states](sessions/293-tonight-weekend-paths.md) | — | done |  |  |
| 294 | V | [Build a 48-hour visitor itinerary for each metro from approved events](sessions/294-visitor-48-hour-itinerary.md) | — | done |  |  |
| 295 | V | [Give every venue page a crawlable summary with next events and transit](sessions/295-venue-page-summary.md) | — | done |  |  |
| 296 | V | [Give school and instructor pages a schedule block and Course structured data](sessions/296-school-course-data.md) | — | done |  |  |
| 297 | V | [Add a practical facts block for price, dress, level, arrival and accessibility](sessions/297-practical-facts-block.md) | — | done |  |  |
| 298 | V | [Standardise UTM tagging on shared links and report landing source to event view](sessions/298-utm-source-attribution.md) | — | done |  |  |
| 299 | V | [Return a useful response for expired events instead of a soft 404](sessions/299-expired-event-handling.md) | — | done |  |  |
| 300 | V | [Publish an ICS feed of approved events for community calendars](sessions/300-ics-feed-distribution.md) | — | done |  |  |
| 301 | V | [Build a partner link prospect list and a non-spammy outreach template](sessions/301-partner-link-prospects.md) | — | done |  |  |

## Phase W — Technical discovery and index coverage

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 302 | W | [Notify participating search engines about changed public URLs](sessions/302-indexnow-public-changes.md) | — | done |  |  |
| 303 | W | [Prove that search crawlers receive meaningful public HTML](sessions/303-public-html-parity.md) | — | done |  |  |
| 304 | W | [Stop low-value filter combinations from consuming crawl capacity](sessions/304-crawl-filter-budget.md) | — | done |  |  |
| 305 | W | [Make deeper directory results reachable without scrolling or clicking buttons](sessions/305-directory-pagination.md) | — | done |  |  |
| 306 | W | [Recover backlinks from renamed public entity slugs](sessions/306-slug-redirect-recovery.md) | — | done |  |  |
| 307 | W | [Give recurring dance nights a durable public series destination](sessions/307-event-series-search.md) | — | done |  |  |
| 308 | W | [Make approved public gallery images discoverable in image search](sessions/308-public-image-discovery.md) | — | done |  |  |
| 309 | W | [Make genuinely translated public pages discoverable across languages](sessions/309-language-discovery.md) | — | done |  |  |
| 310 | W | [Recover visitors from broken public links](sessions/310-public-broken-links.md) | — | done |  |  |
| 311 | W | [Map real search intent to existing SalsaSegura destinations](sessions/311-search-intent-map.md) | — | done |  |  |

## Phase X — Local and evergreen search demand

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 312 | X | [Publish a useful Brooklyn salsa and bachata discovery guide](sessions/312-borough-dance-discovery.md) | — | todo |  |  |
| 313 | X | [Publish a Boston-area dance neighborhood guide](sessions/313-boston-neighborhood-discovery.md) | — | done |  |  |
| 314 | X | [Create a NYC dance-by-subway guide for the 2, 5 and N lines](sessions/314-dance-by-transit-nyc.md) | — | todo |  |  |
| 315 | X | [Answer where to dance salsa on a budget](sessions/315-affordable-dance-guide.md) | — | done |  |  |
| 316 | X | [Answer whether you need a partner to go salsa dancing](sessions/316-no-partner-dance-guide.md) | — | done |  |  |
| 317 | X | [Explain salsa On1 versus On2 and where to learn each](sessions/317-salsa-on1-on2-guide.md) | — | done |  |  |
| 318 | X | [Explain Dominican bachata and how to find it locally](sessions/318-dominican-bachata-guide.md) | — | todo |  |  |
| 319 | X | [Publish a practical salsa social etiquette reference](sessions/319-salsa-social-etiquette.md) | — | done |  |  |
| 320 | X | [Help social dancers choose shoes for different floors](sessions/320-dance-shoes-guide.md) | — | done |  |  |
| 321 | X | [Create a useful salsa and bachata vocabulary reference](sessions/321-dance-vocabulary.md) | — | done |  |  |

## Phase Y — Answer-engine authority and original resources

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 322 | Y | [Publish how SalsaSegura verifies and updates event listings](sessions/322-scene-data-methodology.md) | — | done |  |  |
| 323 | Y | [Expose verified public listing provenance and correction paths](sessions/323-event-source-provenance.md) | — | done |  |  |
| 324 | Y | [Publish a dated original NYC and Boston dance-scene snapshot](sessions/324-metro-scene-snapshot.md) | — | done |  |  |
| 325 | Y | [Create a sourced reference of recurring dance-night patterns](sessions/325-recurring-night-reference.md) | — | done |  |  |
| 326 | Y | [Create a sourced guide to dance-floor types and venue characteristics](sessions/326-venue-floor-guide.md) | — | done |  |  |
| 327 | Y | [Explain differences between socials, classes, workshops, festivals and live nights](sessions/327-dance-calendar-explainer.md) | — | done |  |  |
| 328 | Y | [Publish an original salsa musicality listening guide](sessions/328-salsa-music-listening-guide.md) | — | done |  |  |
| 329 | Y | [Create a practical salsa congress and festival planning reference](sessions/329-festival-travel-planner.md) | — | done |  |  |
| 330 | Y | [Make corrections and editorial ownership visible on original resources](sessions/330-public-editorial-corrections.md) | — | done |  |  |
| 331 | Y | [Benchmark SalsaSegura visibility in local AI and answer search](sessions/331-answer-citation-benchmark.md) | — | done |  |  |

## Phase Z — Partner, community and creator distribution

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 332 | Z | [Build a lightweight embeddable upcoming-events widget for partners](sessions/332-embeddable-city-calendar.md) | — | done |  |  |
| 333 | Z | [Create a school website referral kit](sessions/333-school-website-calendar-kit.md) | — | done |  |  |
| 334 | Z | [Create a DJ and artist link-in-bio promotion kit](sessions/334-dj-link-in-bio-kit.md) | — | done |  |  |
| 335 | Z | [Create venue table cards that drive repeat discovery](sessions/335-venue-table-card-kit.md) | — | done |  |  |
| 336 | Z | [Prepare a story pitch for NYC and Boston local publications](sessions/336-local-editorial-pitch.md) | — | todo |  |  |
| 337 | Z | [Prepare a university dance-club resource pack](sessions/337-university-dance-club-kit.md) | — | todo |  |  |
| 338 | Z | [Prepare a concierge-ready dance discovery resource](sessions/338-hotel-concierge-dance-kit.md) | — | todo |  |  |
| 339 | Z | [Prepare useful local community answers with optional relevant links](sessions/339-community-post-answers.md) | — | todo |  |  |
| 340 | Z | [Produce a short-form city dance discovery campaign kit](sessions/340-short-video-discovery-kit.md) | — | todo |  |  |
| 341 | Z | [Create a public press and community resource page](sessions/341-public-media-resource-kit.md) | — | todo |  |  |

## Phase AA — Acquisition measurement and recovery

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 342 | AA | [Find and reclaim existing SalsaSegura mentions with broken or missing links](sessions/342-existing-links-referral-audit.md) | — | todo |  |  |
| 343 | AA | [Find pages losing relevant organic clicks to weak search snippets](sessions/343-organic-snippet-opportunity.md) | — | todo |  |  |
| 344 | AA | [Remove friction for visitors arriving from external links](sessions/344-referral-landing-path-test.md) | — | todo |  |  |
| 345 | AA | [Measure whether acquired visitors act on listings](sessions/345-event-intent-click-metrics.md) | — | todo |  |  |
| 346 | AA | [Establish a branded and nonbranded search baseline](sessions/346-brand-search-baseline.md) | — | todo |  |  |
| 347 | AA | [Measure AI-origin referral visits separately from citations](sessions/347-ai-referral-measurement.md) | — | todo |  |  |
| 348 | AA | [Identify high-demand content gaps without creating thin pages](sessions/348-search-coverage-gap-monitor.md) | — | todo |  |  |
| 349 | AA | [Find external referral destinations leading to stale or withdrawn events](sessions/349-event-discovery-stale-link-check.md) | — | todo |  |  |
| 350 | AA | [Create a measurable zero-paid-spend acquisition experiment board](sessions/350-free-acquisition-experiment-board.md) | — | todo |  |  |
| 351 | AA | [Design a ten-person real-user acquisition measurement cohort](sessions/351-first-ten-acquisition-cohort.md) | — | todo |  |  |

## Phase AB — Choice architecture and easier decisions

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 352 | AB | [Default to a useful public discovery view](sessions/352-default-local-discovery.md) | — | todo |  |  |
| 353 | AB | [Offer three intent-based starting choices](sessions/353-three-intent-entry.md) | — | todo |  |  |
| 354 | AB | [Make three dance-night choices easy to compare](sessions/354-compare-three-events.md) | — | todo |  |  |
| 355 | AB | [Turn an event decision into a personal plan](sessions/355-calendar-plan-intention.md) | — | todo |  |  |
| 356 | AB | [Rescue a dancer from a zero-result search](sessions/356-no-result-recovery.md) | — | todo |  |  |
| 357 | AB | [Remember a visitor's explicitly chosen city](sessions/357-return-to-last-city.md) | — | todo |  |  |
| 358 | AB | [Reduce uncertainty for people arriving alone](sessions/358-first-visit-confidence.md) | — | todo |  |  |
| 359 | AB | [Explain event cost in a decision-ready format](sessions/359-price-mapping.md) | — | todo |  |  |
| 360 | AB | [Provide clear feedback when an event changes](sessions/360-event-change-feedback.md) | — | todo |  |  |
| 361 | AB | [Remove one unnecessary barrier to anonymous discovery](sessions/361-sludge-walkthrough.md) | — | done |  |  |

## Phase AC — Audience, permission and remarkability

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 362 | AC | [Define one smallest viable dancer audience](sessions/362-smallest-audience.md) | — | todo |  |  |
| 363 | AC | [Test one memorable SalsaSegura promise](sessions/363-positioning-promise.md) | — | todo |  |  |
| 364 | AC | [Create a genuinely useful weekend planning card worth forwarding](sessions/364-remarkable-weekend-card.md) | — | todo |  |  |
| 365 | AC | [Earn email permission by showing the value first](sessions/365-permission-sample.md) | — | todo |  |  |
| 366 | AC | [Express shared dancer identity without exclusion](sessions/366-community-language.md) | — | todo |  |  |
| 367 | AC | [Tell SalsaSegura's credible founder and community story](sessions/367-trust-story.md) | — | todo |  |  |
| 368 | AC | [Make a host's contribution valuable before asking for promotion](sessions/368-dance-host-benefit.md) | — | todo |  |  |
| 369 | AC | [Equip a willing local community steward to help others](sessions/369-community-steward-kit.md) | — | todo |  |  |
| 370 | AC | [Give dancers a reusable practice resource without a gate](sessions/370-gift-before-ask.md) | — | todo |  |  |
| 371 | AC | [Design a personal recommendation that helps one friend](sessions/371-one-person-forward.md) | — | todo |  |  |

## Phase AD — Referrals, trust and experiments

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 372 | AD | [Make a shared plan link useful to both people](sessions/372-friend-plan-link.md) | — | todo |  |  |
| 373 | AD | [Test search-entry language based on a real dancer's question](sessions/373-visitor-choice-copy.md) | — | todo |  |  |
| 374 | AD | [Use only credible community signals](sessions/374-social-proof-audit.md) | — | todo |  |  |
| 375 | AD | [Invite a return visit around a user-chosen routine](sessions/375-return-prompt-choice.md) | — | todo |  |  |
| 376 | AD | [Create a welcoming invitation for a small group](sessions/376-community-invitation-card.md) | — | todo |  |  |
| 377 | AD | [Make uncertainty a reason to trust and return](sessions/377-transparent-uncertainty.md) | — | todo |  |  |
| 378 | AD | [Give a visitor useful feedback after finding an event](sessions/378-first-success-moment.md) | — | todo |  |  |
| 379 | AD | [Match a partner's audience promise to the landing destination](sessions/379-partner-promise-test.md) | — | todo |  |  |
| 380 | AD | [Measure helpful behavior without manipulating visitors](sessions/380-behavioral-experiment-guardrails.md) | — | todo |  |  |
| 381 | AD | [Discover what makes SalsaSegura worth recommending](sessions/381-recommendation-interview.md) | — | todo |  |  |

## Phase AE — Shared Growth Foundations

Optional waves and cross-session reuse are documented in the external growth workspace. They are not prerequisites or changes to dispatch priority.

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 382 | AE | [Growth infrastructure inventory](sessions/382-growth-infrastructure-inventory.md) | — | done | opencode/deepseek-v4.1-flash-free | 2026-12-12 |
| 383 | AE | [Canonical public growth data contract](sessions/383-canonical-public-growth-data-contract.md) | — | done |  |  |
| 384 | AE | [Reusable content publishing foundation](sessions/384-reusable-content-publishing-foundation.md) | — | done | opencode/deepseek-v4.1-flash-free | 2026-12-11 |
| 385 | AE | [Shared search-intent intelligence](sessions/385-shared-search-intent-intelligence.md) | — | done |  |  |
| 386 | AE | [Audience intelligence and Jobs to Be Done](sessions/386-audience-intelligence-jobs-to-be-done.md) | — | done |  |  |
| 387 | AE | [Shared SEO and AEO implementation utilities](sessions/387-shared-seo-aeo-implementation-utilities.md) | — | done |  |  |
| 388 | AE | [Reusable discovery component foundation](sessions/388-reusable-discovery-component-foundation.md) | — | todo |  |  |
| 389 | AE | [Shared source verification and provenance](sessions/389-shared-source-verification-provenance.md) | — | done |  |  |
| 390 | AE | [Shared distribution and sharing utilities](sessions/390-shared-distribution-sharing-utilities.md) | — | done |  |  |
| 391 | AE | [Marketing messaging and brand knowledge](sessions/391-marketing-messaging-brand-knowledge.md) | — | todo |  |  |
| 392 | AE | [Unified growth analytics taxonomy](sessions/392-unified-growth-analytics-taxonomy.md) | — | todo |  |  |
| 393 | AE | [Lightweight experimentation foundation](sessions/393-lightweight-experimentation-foundation.md) | — | todo |  |  |
| 394 | AE | [Ethical behavioral design contract](sessions/394-ethical-behavioral-design-contract.md) | — | todo |  |  |
| 395 | AE | [Local market intelligence foundation](sessions/395-local-market-intelligence-foundation.md) | — | todo |  |  |
| 396 | AE | [Shared validation and agent execution contract](sessions/396-shared-validation-agent-execution-contract.md) | — | todo |  |  |

## Phase AF — Core Application Foundations

Shared application rules, inventories and verification contracts. Each session is
dependently executable and has no task prerequisites. Related sessions are reuse
references, not gates.

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 397 | AF | [Application capability inventory](sessions/397-application-capability-inventory.md) | — | done |  |  |
| 398 | AF | [Identity, roles and authorization](sessions/398-identity-roles-authorization.md) | — | done |  |  |
| 399 | AF | [Entity ownership and affiliations](sessions/399-entity-ownership-affiliations.md) | — | done |  |  |
| 400 | AF | [Workflow lifecycle](sessions/400-workflow-lifecycle.md) | — | done |  |  |
| 401 | AF | [Consent, privacy, retention and revocation](sessions/401-consent-privacy-retention-revocation.md) | — | done |  |  |
| 402 | AF | [Audit and activity history](sessions/402-audit-activity-history.md) | — | done |  |  |
| 403 | AF | [Notifications and reminders](sessions/403-notifications-and-reminders.md) | — | todo |  |  |
| 404 | AF | [Reporting, moderation and abuse controls](sessions/404-reporting-moderation-abuse-controls.md) | — | todo |  |  |
| 405 | AF | [Eligibility and evidence verification](sessions/405-eligibility-evidence-verification.md) | — | todo |  |  |
| 406 | AF | [Idempotency, credits and reversals](sessions/406-idempotency-credits-reversals.md) | — | todo |  |  |
| 407 | AF | [Dates, timezones and recurring occurrences](sessions/407-dates-timezones-occurrences.md) | — | todo |  |  |
| 408 | AF | [Visibility, caching and access invalidation](sessions/408-visibility-caching-invalidation.md) | — | done |  |  |
| 409 | AF | [Media ownership, consent and access](sessions/409-media-ownership-consent-access.md) | — | done |  |  |
| 410 | AF | [Workspace and interaction components](sessions/410-workspace-interaction-components.md) | — | todo |  |  |
| 411 | AF | [Privacy-safe aggregation and metrics](sessions/411-privacy-safe-aggregation-metrics.md) | — | todo |  |  |
| 412 | AF | [Test fixtures and scenario builders](sessions/412-test-fixtures-scenario-builders.md) | — | todo |  |  |
| 413 | AF | [Onboarding and user-journey verification](sessions/413-onboarding-user-journey-verification.md) | — | todo |  |  |
| 414 | AF | [Regression, migration and release validation](sessions/414-regression-migration-release-validation.md) | — | todo |  |  |
| 415 | AG | [Public design alignment](sessions/415-public-design-alignment.md) | — | done |  |  |
| 416 | AG | [Admin composition](sessions/416-admin-composition.md) | — | done |  |  |
| 417 | AG | [Desk and public verification](sessions/417-desk-public-verification.md) | 415, 416 | done |  |  |

## Phase AH — Unified Media & Member Experience

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 173 | AH | [Performance teams and entity_media architecture decision](sessions/173-performance-teams-entity-media-architecture.md) | — | done |  |  |
| 418 | AH | [Extend the media capability inventory](sessions/418-media-capability-inventory.md) | — | done |  |  |
| 419 | AH | [Inventory media components and approved handoffs](sessions/419-media-component-inventory.md) | — | done |  |  |
| 420 | AH | [Define the signature inline media experience](sessions/420-signature-media-ux-contract.md) | — | done |  |  |
| 421 | AH | [Define the canonical media data contract](sessions/421-canonical-media-data-contract.md) | 173, 409, 418 | done |  |  |
| 422 | AH | [Define media storage, processing and delivery](sessions/422-media-storage-delivery-contract.md) | 421 | done |  |  |
| 423 | AH | [Implement shared media interfaces and validators](sessions/423-shared-media-primitives.md) | 419, 421, 422 | todo |  |  |
| 424 | AH | [Define member profile media integration](sessions/424-member-media-integration-contract.md) | 173, 420, 421 | todo |  |  |
| 425 | AH | [Define the shared inline media rail interface](sessions/425-inline-media-rail-interface.md) | 419, 420 | done |  |  |
| 426 | AH | [Define upload, crop, curation and album workflows](sessions/426-media-curation-workflows.md) | 420, 421, 422 | todo |  |  |
| 427 | AH | [Prepare media fixtures and verification](sessions/427-media-fixtures-verification.md) | 421, 422, 423 | todo |  |  |
