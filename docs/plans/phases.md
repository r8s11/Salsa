# Build phases

Every approved session lives in `docs/plans/sessions/`; completed session playbooks live in `docs/plans/sessions/completed/`. The **current instructor plan** (sessions 101–145) covers the instructor ecosystem; **earlier work** (sessions 1–100) archives completed and parked sessions. [Stage key](#stage-key) explains the letters. Each numbered session is one change. Parked sessions are not approved. Numbers are never reused or renumbered.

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

**For the completed organizer quickstart:** see [session 162](sessions/completed/162-organizer-poster-draft.md).
**For the Artist/DJ first-profile walkthrough:** see [session 164](sessions/164-artist-dj-first-profile-walkthrough.md); check its prerequisites before assigning.
**For optional role setup, workspace switching, and Members discovery:** see [the 20-task proposal (175–194)](#parked-current-plan).  
**For free local discussion and dance feedback:** see [the Scene Board and Practice Room proposal](sessions/195-scene-board-and-practice-room.md).  
**For instructor work:** choose the linked task in its phase below and follow its **Needs**, not its session number.
**Instructor infrastructure audit (reference only):** see [session 101](sessions/completed/101-instructor-audit.md).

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
| 112 | School relationships | [Record school and instructor relationships with counterpart approval](sessions/completed/112-school-instructor-relationships.md) | 108 | done |  |  |
| 114 | Public roster · **opus/ Sol/ astra** | [Show current appointments and school-owned offers](sessions/completed/114-public-roster-and-school-offers.md) | 111, 113 | done | deepseek/v4.1-flash-fast | 2026-12-08 |
| 113 | School desks | [Manage requests and appointments from both desks](sessions/completed/113-school-roster-desk.md) | 112 | done | openrouter/baidu/ernie-5.5-flash-preview:free | 2026-12-05 |

---

### P8 — Teaching credits & Event formats

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 115 | Event formats | [Define educational formats, recurrence and price states for teaching events](sessions/completed/115-educational-formats-and-recurrence.md) | 106 | done | ernie-5.5 | 2026-12-05 |
| 116 | Teaching credits | [Show upcoming and past teaching events](sessions/completed/116-teaching-credits-profile-and-desk.md) | 111, 115 | done | deepseek/v4.1-flash-fast | 2026-12-08 |

---

### P9 — Trust labels, Moderation, Reviews

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 125 | Trust labels | [Distinguish ownership, affiliation and qualifications](sessions/completed/125-trust-labels.md) | 114, 111 | done | deepseek/v4.1-flash-fast | 2026-12-08 |
| 127 | Moderation | [Report, moderate and dispute reviews before publication](sessions/127-reporting-moderation-disputes.md) | 126 | todo |  |  |
| 128 | Public reviews · **opus/ Sol/ astra** | [Publish eligible reviews and instructor responses](sessions/128-publish-reviews-and-responses.md) | 127 | todo |  |  |
| 126 | Review eligibility | [Require evidence and prevent self-reviews and duplicates](sessions/126-review-eligibility-and-proof.md) | 118, 125, 169 | blocked |  |  |

---

### P10 — Private saves, Preferences, Notifications

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 120 | Private saves · **opus/ Sol/ astra** | [Save and unsave instructors privately](sessions/completed/120-account-private-saves.md) | 106, 111 | done | gpt-5 | 2026-12-10 |
| 121 | Saved opportunities | [Find opportunities from saved instructors](sessions/completed/121-saved-opportunities-feed.md) | 120, 116 | done | openrouter/nvidia/nemotron-3.5-super-vl:free | 2026-12-10 |
| 122 | Preferences | [Respect preferences and unsubscribe for inquiry and engagement alerts](sessions/completed/122-preferences-and-inquiry-alerts.md) | 106 | done | subq/subq-savant-1.4 | 2026-12-10 |
| 123 | Instructor updates · **opus/ Sol/ astra** | [Notify about announcements and availability](sessions/completed/123-announcement-and-availability-alerts.md) | 121, 122 | done | openrouter/nvidia/nemotron-3.5-super-vl:free | 2026-12-10 |
| 124 | Reminders · **opus/ Sol/ astra** | [Remind eligible participants only about confirmed lessons](sessions/completed/124-lesson-reminders.md) | 122, 115 | done |  |  |
| 129 | Activity notices | [Notify about workshops and affiliation requests](sessions/completed/129-workshop-and-affiliation-notifications.md) | 121, 122, 113 | done |  |  |

---

### P11 — Revenue architecture (design only)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 134 | Design only · **opus/ Sol/ astra** | [Map ten optional revenue streams without implementing payments](sessions/completed/134-future-revenue-architecture.md) | 118 | done |  |  |

---

### P12 — Metrics & Analytics

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 130 | Metric definitions · **opus/ Sol/ astra** | [Define what can be counted and who may see it](sessions/completed/130-instructor-metric-dictionary.md) | 106 | done | openrouter/nvidia/nemotron-3.5-super-vl:free | 2026-12-10 |
| 131 | Discovery counts · **opus/ Sol/ astra** | [Count visits, appearances and booking-button interactions](sessions/completed/131-anonymous-profile-counters.md) | 130, 109 | done | openrouter/nvidia/nemotron-3.5-super-vl:free | 2026-12-10 |
| 132 | Inquiry outcomes | [Measure replies, outcomes, saves and requested services](sessions/completed/132-inquiry-outcome-aggregates.md) | 130, 120 | done | openrouter/nvidia/nemotron-3.5-super-vl:free | 2026-12-10 |
| 133 | Analytics desk | [Show privacy-safe instructor and admin aggregates](sessions/completed/133-instructor-and-admin-analytics-desk.md) | 131, 132 | done | openai-codex/gpt-6.2-sol (OMP) | 2026-12-10 |

---

### P13 — Authorization, Privacy, Retention, Audit

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 136 | Authorization · **opus/ Sol/ astra** | [Verify access and isolation across roles and entities](sessions/136-private-access-matrix.md) | 107, 114, 128, 133 | todo |  |  |
| 137 | Guest privacy · **opus/ Sol/ astra** | [Verify guest boundaries and confidential email delivery](sessions/completed/137-guest-and-email-privacy.md) | 107, 122 | done |  |  |
| 138 | Retention · **opus/ Sol/ astra** | [Reconcile account deletion and approved retention rules](sessions/138-deletion-retention.md) | 128, 129, 133, 124 | todo |  |  |
| 139 | Audit evidence | [Close the moderation and privacy audit](sessions/139-moderation-audit.md) | 136, 137, 138 | todo |  |  |

---

### P14 — Migration & Profile

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 101 | Pilot audit | [Audit the instructor pilot and its reusable contracts](sessions/completed/101-instructor-audit.md) |  | done |  |  |
| 102 | Pilot offer | [Publish a verified teaching offer and usual hours](sessions/completed/102-pilot-offer.md) | 101 | done |  |  |
| 103 | Pilot discovery | [Find the pilot by teaching fit](sessions/completed/103-pilot-discovery.md) | 102 | done |  |  |
| 104 | Inquiry records | [Store private inquiries and status history](sessions/completed/104-inquiry-records.md) | 102 | done |  |  |
| 105 | Private email links | [Deliver private email links and guest access](sessions/completed/105-private-email-links.md) | 104 | done |  |  |
| 106 | Pilot exchange | [Complete the first two-way exchange](sessions/completed/106-pilot-exchange.md) | 103, 105 | done |  |  |
| 108 | Pilot foundation | [Store and edit the structured professional profile](sessions/completed/108-professional-profile.md) | 106 | done |  |  |
| 135 | Migration | [Rehearse Roosevelt's in-place profile migration](sessions/completed/135-pilot-profile-migration.md) | 111, 114 | done | deepseek/v4.1-flash-fast | 2026-12-09 |
| 111 | Public profile | [Render, preview and share the profile](sessions/completed/111-public-instructor-profile.md) | 108, 119 | done | deepseek/v4.1-flash-fast | 2026-12-08 |

---

### P15 — Discovery, QA, Release

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 117 | Discovery contract | [Match teaching fit, confirmed schools and availability](sessions/completed/117-teaching-fit-directory-rpc.md) | 103, 108, 114 | done | openrouter/nvidia/nemotron-3.5-super-vl:free | 2026-12-10 |
| 118 | Usefulness gate | [Verify that connections are useful before reviews or commerce](sessions/completed/118-verified-usefulness-gate.md) | 106, 107 | done | Sonnet | 2026-12-05 |
| 140 | Student QA · **opus/ Sol/ astra** | [Prove anonymous, guest and signed-in student journeys](sessions/140-student-journey-qa.md) | 109, 116, 120, 135 | todo |  |  |
| 141 | Staff QA · **opus/ Sol/ astra** | [Prove school, instructor, moderator and multi-role journeys](sessions/141-staff-journey-qa.md) | 139, 140, 121, 123, 124 | todo |  |  |
| 142 | Release rehearsal | [Rehearse migration, deployment order and rollback locally](sessions/142-deployment-rehearsal.md) | 141 | todo |  |  |
| 110 | Release decision | [Decide release readiness from observed evidence](sessions/110-outcomes-and-release.md) | 118, 139, 140, 141, 142 | todo |  |  |

---

### Cross-cutting (tags: A, B, C, H, J, M, N, P, Q, R)

| # | Tag | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|---|
| 196 | A | A · Correctness | [Verify worker dispatch before execution](sessions/completed/196-verified-worker-dispatch.md) | — | done | openai-codex/gpt-6.2-sol (OMP) | 2026-12-10 |
| 201 | A | A · Correctness | [Trace Activity Detail stylesheet ownership](sessions/completed/201-admin-activity-detail-style-audit.md) | — | done | deepseek/v4.1-flash-fast | 2026-12-11 |
| 159 | B | B · Design-system conformance · **opus/ Sol/ astra** | [Gate smooth scrolling on reduced-motion preference](sessions/completed/159-reduced-motion-scroll.md) | 71 | done | deepseek/v4.1-flash-free | 2026-12-08 |
| 198 | B | B · Design-system conformance | [Audit adoption of existing admin primitives](sessions/completed/198-admin-primitive-adoption-audit.md) | — | done | openai-codex/gpt-6.1-terra | 2026-12-11 |
| 200 | B | B · Design-system conformance | [Restore the admin token gate](sessions/completed/200-admin-token-gate.md) | — | done | deepseek/v4.1-flash-fast | 2026-12-11 |
| 156 | J | J · Usability · **opus/ Sol/ astra** | [Add the site-wide mobile baseline](sessions/completed/156-site-wide-mobile-baseline.md) | 78 | done | deepseek/v4.1-flash-fast | 2026-12-09 |
| 172 | J | J · Usability · **opus/ Sol/ astra** | [Entity directory P2 accessibility and P3 typography follow-up](sessions/completed/172-entity-directory-p2-p3-followup.md) | — | done | deepseek/v4.1-flash-fast | 2026-12-09 |
| 197 | J | J · Usability | [Announce Discover results without rereading cards](sessions/completed/197-discover-result-announcements.md) | 172 | done |  |  |
| 157 | N | N · Poster review | [Match public submit flyer review to admin](sessions/completed/157-submit-flyer-review.md) | 70 | done | deepseek/v4.1-flash-fast | 2026-12-09 |
| 158 | N | N · Poster review | [Report only extraction fields that changed](sessions/completed/158-extraction-filled-feedback.md) | 70 | done | subq/subq-savant-1.4 | 2026-12-10 |
| 160 | N | N · Poster review | [Allow an accidental flyer skip to be undone](sessions/completed/160-undo-flyer-skip.md) | 71 | done | deepseek/v4.1-flash-fast | 2026-12-09 |
| 161 | N | N · Poster review | [Recover an orphaned flyer after an uncertain save](sessions/completed/161-uncertain-flyer-cleanup.md) | 72, 155 | done | deepseek/v4.1-flash-fast | 2026-12-10 |
| 80 | P | P | [Write first-job guides for artists and listing managers](sessions/080-managed-listings-quickstarts.md) | — | in review | reserved: openai/gpt-6.2-sol | 2026-12-10 |
| 164 | P | P · Guides and partner growth · *opus/sol or Astra* | [Walk from a new account to a shareable Artist or DJ page](sessions/164-artist-dj-first-profile-walkthrough.md) | 57, 58, 59, 66, 76, 80, 150 | todo |  |  |
| 165 | P | P · Guides and partner growth · **opus/ Sol/ astra** | [Save the DJ first-profile video brief](sessions/165-dj-walkthrough-video-brief.md) | 164 | todo |  |  |
| 79 | P | P · Guides and partner growth | [Write a poster-to-listing quickstart](sessions/completed/079-organizer-poster-quickstart.md) | 78, 162 | done |  |  |
| 86 | Q | Q · Visit information | [Let visitors check venue access before going](sessions/completed/086-venue-visit-access-notes.md) | — | done |  |  |
| 166 | Q | Q · Visit information · **opus/ Sol/ astra** | [Scope reliable parking, music mix, peak arrival and venue ratings](sessions/completed/166-dance-night-information-design.md) | 86, 88 | done | deepseek/v4.1-flash-fast | 2026-12-10 |
| 167 | Q | Q · Event discovery | [Scan upcoming events one row at a time](sessions/completed/167-compact-calendar-list.md) | 85, 88 | done | deepseek/v4.1-flash-fast | 2026-12-10 |
| 199 | Q | Q · Event discovery | [Specify weekly planning with saved schools](sessions/completed/199-saved-schools-weekly-calendar-spec.md) | — | done | openai-codex/gpt-6.2-sol | 2026-12-10 |
| 168 | R | R · Member value · **opus/ Sol/ astra** | [Define what a dancer's account lets them share](sessions/completed/168-dancer-profile-design.md) | 20, 21, 22, 90 | done | deepseek/v4.1-flash-fast | 2026-12-10 |

---

### Decisions (completed)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 170 | Owner decision | [Entity profile gallery adoption decision](sessions/completed/170-entity-profile-gallery-decision.md) | see file | done | deepseek/v4.1-flash-fast | 2026-12-11 |

### Parked (current plan)

Sessions 175–194 propose four tracks: **Find a role** (175, 179–183), **Do your work** (176–177, 184–189), **Discover members** (178, 190–193), and **Prove the journeys** (194). Follow **Needs**, not number order. All remain parked; none are in the approved backlog.

Use Ritmo Vivo for welcoming public surfaces and the quieter Listings Desk for work. Earn returns with real next actions and shareable pages, not streaks, urgency, or forced opt-in.

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 152 | Unparked | [Close unverified rendered states](sessions/152-owed-profile-and-workspace-proof.md) | 32, 33 | blocked |  |  |
| 153 | Unparked | [Decide held UI and instruction changes](sessions/completed/153-owner-decisions-for-ui-and-instructions.md) | — | done |  |  |
| 154 | Unparked | [Verify rollout prerequisites before any writes](sessions/154-dj-and-instructor-rollout-gates.md) | — | blocked |  |  |
| 169 | Unparked | [Collect consented instructor pilot evidence](sessions/169-real-instructor-pilot-evidence.md) | 118 | todo |  |  |
| 171 | Unparked | [PublicEntityPage open product decisions](sessions/171-public-entity-page-open-decisions.md) | — | blocked |  |  |
| 174 | Unparked | [Calendar reference capture comparison](sessions/completed/174-calendar-reference-capture-comparison.md) | — | done |  |  |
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
| 195 | Parked · R | [Scope the Scene Board and Practice Room](sessions/195-scene-board-and-practice-room.md) | — | blocked |  |  |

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
| 87 | Q | [Help visitors find a night in a city they are visiting](sessions/completed/087-travel-dance-city-start.md) | 84 | done |  |  |
| 88 | R | [Give music fans a direct path to live bands and DJs](sessions/completed/088-live-music-and-dj-paths.md) | 43 | done |  |  |
| 89 | R | [Welcome Spanish-speaking newcomers with a practical quickstart](sessions/completed/089-spanish-first-visit-guide.md) | 83 | done |  |  |
| 90 | R | [Make it easy to invite a friend to a dance night](sessions/completed/090-seen-by-a-friend-sharing.md) | — | done |  |  |
| 91 | R | [Turn partner flyers into a scannable path for dancers](sessions/completed/091-partner-discovery-qr-pilot.md) | 84 | done |  |  |
| 92 | R | [Test which paths actually help people find something to attend](sessions/092-discovery-acquisition-pilot.md) | 83, 84, 85, 86, 87, 88, 89, 90, 91 | blocked |  |  |
| 95 | S | [Check one real user journey during normal work](sessions/095-rotating-real-journey-check.md) | 93, 94 | todo |  |  |
| 96 | S | [Turn everyday signals into one weekly priority](sessions/096-weekly-growth-and-friction-review.md) | 94 | todo |  |  |
| 97 | S | [Close the loop on one small improvement](sessions/097-one-small-improvement-trial.md) | 95, 96 | todo |  |  |
| 100 | U | [Build your owner and chair operating rhythm](sessions/100-owner-leadership-and-governance.md) | — | todo | reserved: Sol |  |

---

### Parked (archive)

| # | Stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 31 | Unparked | [In-app leave dialog (parked)](sessions/completed/031-in-app-leave-dialog.md) | — | done |  |  |
| 32 | Unparked | [End-to-end DJ photo upload (owed check)](sessions/completed/032-end-to-end-dj-photo-upload.md) | — | done |  |  |
| 33 | Unparked | [First DJ music link (owed check)](sessions/completed/033-first-dj-music-link.md) | — | done |  |  |
| 34 | Unparked | [Member-to-member friends (parked)](sessions/completed/034-member-to-member-friends.md) | — | done |  |  |
| 49 | Unparked | [Apply DJ migrations to the dev database](sessions/completed/049-apply-dj-migrations-to-dev-database.md) | — | done |  |  |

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

- SS-007 (Correct flyer extraction reporting) already exists as **session 158** (docs/plans/sessions/completed/158-extraction-filled-feedback.md), stage N, status todo, needs 70. No duplicate session created.
- All other SS- IDs are proposed backlog IDs only; they map to no existing session until the orchestrator reconciles them against Git history, playbooks and current database contents (per the recommendation's own caveat).
- Backlog target: 90 proposed tasks plus 10 discovery capacity; archive completed work to keep the active backlog manageable.

*Last restructured: 2026-12-09*

## Scene Board and Practice Room · SC-01–SC-70

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 202 | R | [Inventory Scene Board and Practice Room reuse](sessions/completed/202-scene-sc-01.md) | — | done | openai-codex/gpt-6.2-sol | 2026-12-11 |
| 203 | R | [Interview consenting NYC and Boston dancers, venue managers, DJs, artists, schools and organizers](sessions/203-scene-sc-02.md) | 202 | blocked |  |  |
| 204 | R | [Pick the first city by available stewards and responders](sessions/204-scene-sc-03.md) | 206 | blocked | openai-codex/gpt-6.1-terra | 2026-12-11 |
| 205 | R | [Decide posting identity and audience](sessions/completed/205-scene-sc-04.md) | 202 | done | openai-codex/gpt-6.1-terra | 2026-12-11 |
| 206 | R | [Define fair criticism, no promotion spam, conflicts of interest, private safety-report routing, non-retaliation and moderator escalation](sessions/completed/206-scene-sc-05.md) | 202 | done | openai-codex/gpt-6.1-terra | 2026-12-11 |
| 207 | R | [Define metro-scoped routes and a visible city switcher](sessions/completed/207-scene-sc-06.md) | 205 | done | openai-codex/gpt-6.1-terra | 2026-12-11 |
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
| 272 | V | [Emit one valid DanceEvent graph per approved event page](sessions/completed/272-event-danceevent-graph.md) | — | done |  |  |
| 273 | V | [Add structured data to venue, school and instructor pages from their public details](sessions/completed/273-entity-structured-data.md) | — | done |  |  |
| 274 | V | [Add FAQ structured data only where a guide already answers the question](sessions/completed/274-faq-answer-markup.md) | — | done | deepseek/v4.1-flash-fast | 2026-12-11 |
| 275 | V | [Keep the sitemap fresh with real lastmod and no pending or private routes](sessions/completed/275-sitemap-freshness.md) | — | done | deepseek/v4.1-flash-fast | 2026-12-11 |
| 276 | V | [Give each metro with approved events its own indexable landing page](sessions/completed/276-metro-landing-canonical.md) | — | done |  |  |
| 277 | V | [Resolve duplicate public URLs with one canonical per event, metro and entity](sessions/completed/277-duplicate-url-canonical.md) | — | done |  |  |
| 278 | V | [Link every event to its city, venue and next event so crawlers reach the calendar](sessions/completed/278-internal-linking-calendar.md) | — | done |  |  |
| 279 | V | [Fix mobile LCP and layout shift on event pages with flyer images](sessions/completed/279-event-lcp-cls.md) | — | done |  |  |
| 280 | V | [Generate social preview images and alt text for events that have a flyer](sessions/completed/280-social-preview-images.md) | — | done |  |  |
| 281 | V | [Add breadcrumb and site-search structured data to directory pages](sessions/completed/281-breadcrumb-search-structured-data.md) | — | done |  |  |
| 282 | V | [Answer what is on this week in a city in the first screen](sessions/completed/282-city-week-answer.md) | — | done |  |  |
| 283 | V | [Publish an AI-crawler policy and a machine-readable summary of public listings](sessions/completed/283-ai-crawler-policy.md) | — | done |  |  |
| 284 | V | [Put who, what, when, where, price and level facts above the fold on event pages](sessions/completed/284-event-facts-above-fold.md) | — | done |  |  |
| 285 | V | [Verify Search Console and Bing Webmaster Tools and submit the sitemap](sessions/285-search-console-verification.md) | — | todo |  |  |
| 286 | V | [Add a weekly SEO smoke check for titles, canonicals, JSON-LD and status codes](sessions/completed/286-seo-smoke-check.md) | — | done |  |  |
| 287 | V | [Audit route metadata for thin, duplicated or missing titles and descriptions](sessions/completed/287-metadata-quality-audit.md) | — | done |  |  |
| 288 | V | [Ship a per-event share kit with link, message text and story text](sessions/288-event-share-kit.md) | — | blocked |  |  |
| 289 | V | [Add a double opt-in weekly city picks email with a working unsubscribe](sessions/completed/289-weekly-city-picks-email.md) | — | done |  |  |
| 290 | V | [Build an organizer landing page that starts a listing in one screen](sessions/completed/290-organizer-landing-page.md) | — | done |  |  |
| 291 | V | [Publish salsa classes near me pages only for metros with real classes](sessions/completed/291-classes-near-me-pages.md) | — | done |  |  |
| 292 | V | [Write a first-social guide that answers beginner questions before the event](sessions/completed/292-first-social-guide.md) | — | done |  |  |
| 293 | V | [Add tonight and this weekend paths with correct canonicals and empty states](sessions/completed/293-tonight-weekend-paths.md) | — | done |  |  |
| 294 | V | [Build a 48-hour visitor itinerary for each metro from approved events](sessions/completed/294-visitor-48-hour-itinerary.md) | — | done |  |  |
| 295 | V | [Give every venue page a crawlable summary with next events and transit](sessions/completed/295-venue-page-summary.md) | — | done |  |  |
| 296 | V | [Give school and instructor pages a schedule block and Course structured data](sessions/completed/296-school-course-data.md) | — | done |  |  |
| 297 | V | [Add a practical facts block for price, dress, level, arrival and accessibility](sessions/completed/297-practical-facts-block.md) | — | done |  |  |
| 298 | V | [Standardise UTM tagging on shared links and report landing source to event view](sessions/completed/298-utm-source-attribution.md) | — | done |  |  |
| 299 | V | [Return a useful response for expired events instead of a soft 404](sessions/completed/299-expired-event-handling.md) | — | done |  |  |
| 300 | V | [Publish an ICS feed of approved events for community calendars](sessions/completed/300-ics-feed-distribution.md) | — | done |  |  |
| 301 | V | [Build a partner link prospect list and a non-spammy outreach template](sessions/completed/301-partner-link-prospects.md) | — | done |  |  |

## Phase W — Technical discovery and index coverage

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 302 | W | [Notify participating search engines about changed public URLs](sessions/completed/302-indexnow-public-changes.md) | — | done |  |  |
| 303 | W | [Prove that search crawlers receive meaningful public HTML](sessions/completed/303-public-html-parity.md) | — | done |  |  |
| 304 | W | [Stop low-value filter combinations from consuming crawl capacity](sessions/completed/304-crawl-filter-budget.md) | — | done |  |  |
| 305 | W | [Make deeper directory results reachable without scrolling or clicking buttons](sessions/completed/305-directory-pagination.md) | — | done |  |  |
| 306 | W | [Recover backlinks from renamed public entity slugs](sessions/completed/306-slug-redirect-recovery.md) | — | done |  |  |
| 307 | W | [Give recurring dance nights a durable public series destination](sessions/completed/307-event-series-search.md) | — | done |  |  |
| 308 | W | [Make approved public gallery images discoverable in image search](sessions/completed/308-public-image-discovery.md) | — | done |  |  |
| 309 | W | [Make genuinely translated public pages discoverable across languages](sessions/completed/309-language-discovery.md) | — | done |  |  |
| 310 | W | [Recover visitors from broken public links](sessions/completed/310-public-broken-links.md) | — | done |  |  |
| 311 | W | [Map real search intent to existing SalsaSegura destinations](sessions/completed/311-search-intent-map.md) | — | done |  |  |

## Phase X — Local and evergreen search demand

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 312 | X | [Publish a useful Brooklyn salsa and bachata discovery guide](sessions/completed/312-borough-dance-discovery.md) | — | done |  |  |
| 313 | X | [Publish a Boston-area dance neighborhood guide](sessions/completed/313-boston-neighborhood-discovery.md) | — | done |  |  |
| 314 | X | [Create a NYC dance-by-subway guide for the 2, 5 and N lines](sessions/completed/314-dance-by-transit-nyc.md) | — | done |  |  |
| 315 | X | [Answer where to dance salsa on a budget](sessions/completed/315-affordable-dance-guide.md) | — | done |  |  |
| 316 | X | [Answer whether you need a partner to go salsa dancing](sessions/completed/316-no-partner-dance-guide.md) | — | done |  |  |
| 317 | X | [Explain salsa On1 versus On2 and where to learn each](sessions/completed/317-salsa-on1-on2-guide.md) | — | done |  |  |
| 318 | X | [Explain Dominican bachata and how to find it locally](sessions/completed/318-dominican-bachata-guide.md) | — | done |  |  |
| 319 | X | [Publish a practical salsa social etiquette reference](sessions/completed/319-salsa-social-etiquette.md) | — | done |  |  |
| 320 | X | [Help social dancers choose shoes for different floors](sessions/completed/320-dance-shoes-guide.md) | — | done |  |  |
| 321 | X | [Create a useful salsa and bachata vocabulary reference](sessions/completed/321-dance-vocabulary.md) | — | done |  |  |

## Phase Y — Answer-engine authority and original resources

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 322 | Y | [Publish how SalsaSegura verifies and updates event listings](sessions/completed/322-scene-data-methodology.md) | — | done |  |  |
| 323 | Y | [Expose verified public listing provenance and correction paths](sessions/completed/323-event-source-provenance.md) | — | done |  |  |
| 324 | Y | [Publish a dated original NYC and Boston dance-scene snapshot](sessions/completed/324-metro-scene-snapshot.md) | — | done |  |  |
| 325 | Y | [Create a sourced reference of recurring dance-night patterns](sessions/completed/325-recurring-night-reference.md) | — | done |  |  |
| 326 | Y | [Create a sourced guide to dance-floor types and venue characteristics](sessions/completed/326-venue-floor-guide.md) | — | done |  |  |
| 327 | Y | [Explain differences between socials, classes, workshops, festivals and live nights](sessions/completed/327-dance-calendar-explainer.md) | — | done |  |  |
| 328 | Y | [Publish an original salsa musicality listening guide](sessions/completed/328-salsa-music-listening-guide.md) | — | done |  |  |
| 329 | Y | [Create a practical salsa congress and festival planning reference](sessions/completed/329-festival-travel-planner.md) | — | done |  |  |
| 330 | Y | [Make corrections and editorial ownership visible on original resources](sessions/completed/330-public-editorial-corrections.md) | — | done |  |  |
| 331 | Y | [Benchmark SalsaSegura visibility in local AI and answer search](sessions/completed/331-answer-citation-benchmark.md) | — | done |  |  |

## Phase Z — Partner, community and creator distribution

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 332 | Z | [Build a lightweight embeddable upcoming-events widget for partners](sessions/completed/332-embeddable-city-calendar.md) | — | done |  |  |
| 333 | Z | [Create a school website referral kit](sessions/completed/333-school-website-calendar-kit.md) | — | done |  |  |
| 334 | Z | [Create a DJ and artist link-in-bio promotion kit](sessions/completed/334-dj-link-in-bio-kit.md) | — | done |  |  |
| 335 | Z | [Create venue table cards that drive repeat discovery](sessions/completed/335-venue-table-card-kit.md) | — | done |  |  |
| 336 | Z | [Prepare a story pitch for NYC and Boston local publications](sessions/completed/336-local-editorial-pitch.md) | — | done |  |  |
| 337 | Z | [Prepare a university dance-club resource pack](sessions/completed/337-university-dance-club-kit.md) | — | done |  |  |
| 338 | Z | [Prepare a concierge-ready dance discovery resource](sessions/completed/338-hotel-concierge-dance-kit.md) | — | done |  |  |
| 339 | Z | [Prepare useful local community answers with optional relevant links](sessions/completed/339-community-post-answers.md) | — | done |  |  |
| 340 | Z | [Produce a short-form city dance discovery campaign kit](sessions/completed/340-short-video-discovery-kit.md) | — | done |  |  |
| 341 | Z | [Create a public press and community resource page](sessions/completed/341-public-media-resource-kit.md) | — | done |  |  |

## Phase AA — Acquisition measurement and recovery

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 342 | AA | [Find and reclaim existing SalsaSegura mentions with broken or missing links](sessions/completed/342-existing-links-referral-audit.md) | — | done |  |  |
| 343 | AA | [Find pages losing relevant organic clicks to weak search snippets](sessions/completed/343-organic-snippet-opportunity.md) | — | done |  |  |
| 344 | AA | [Remove friction for visitors arriving from external links](sessions/completed/344-referral-landing-path-test.md) | — | done |  |  |
| 345 | AA | [Measure whether acquired visitors act on listings](sessions/completed/345-event-intent-click-metrics.md) | — | done |  |  |
| 346 | AA | [Establish a branded and nonbranded search baseline](sessions/completed/346-brand-search-baseline.md) | — | done |  |  |
| 347 | AA | [Measure AI-origin referral visits separately from citations](sessions/completed/347-ai-referral-measurement.md) | — | done |  |  |
| 348 | AA | [Identify high-demand content gaps without creating thin pages](sessions/completed/348-search-coverage-gap-monitor.md) | — | done |  |  |
| 349 | AA | [Find external referral destinations leading to stale or withdrawn events](sessions/completed/349-event-discovery-stale-link-check.md) | — | done |  |  |
| 350 | AA | [Create a measurable zero-paid-spend acquisition experiment board](sessions/completed/350-free-acquisition-experiment-board.md) | — | done |  |  |
| 351 | AA | [Design a ten-person real-user acquisition measurement cohort](sessions/completed/351-first-ten-acquisition-cohort.md) | — | done |  |  |

## Phase AB — Choice architecture and easier decisions

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 352 | AB | [Default to a useful public discovery view](sessions/completed/352-default-local-discovery.md) | — | done |  |  |
| 353 | AB | [Offer three intent-based starting choices](sessions/completed/353-three-intent-entry.md) | — | done |  |  |
| 354 | AB | [Make three dance-night choices easy to compare](sessions/completed/354-compare-three-events.md) | — | done |  |  |
| 355 | AB | [Turn an event decision into a personal plan](sessions/completed/355-calendar-plan-intention.md) | — | done |  |  |
| 356 | AB | [Rescue a dancer from a zero-result search](sessions/completed/356-no-result-recovery.md) | — | done |  |  |
| 357 | AB | [Remember a visitor's explicitly chosen city](sessions/completed/357-return-to-last-city.md) | — | done |  |  |
| 358 | AB | [Reduce uncertainty for people arriving alone](sessions/completed/358-first-visit-confidence.md) | — | done |  |  |
| 359 | AB | [Explain event cost in a decision-ready format](sessions/completed/359-price-mapping.md) | — | done |  |  |
| 360 | AB | [Provide clear feedback when an event changes](sessions/completed/360-event-change-feedback.md) | — | done |  |  |
| 361 | AB | [Remove one unnecessary barrier to anonymous discovery](sessions/completed/361-sludge-walkthrough.md) | — | done |  |  |

## Phase AC — Audience, permission and remarkability

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 362 | AC | [Define one smallest viable dancer audience](sessions/completed/362-smallest-audience.md) | — | done |  |  |
| 363 | AC | [Test one memorable SalsaSegura promise](sessions/completed/363-positioning-promise.md) | — | done |  |  |
| 364 | AC | [Create a genuinely useful weekend planning card worth forwarding](sessions/completed/364-remarkable-weekend-card.md) | — | done |  |  |
| 365 | AC | [Earn email permission by showing the value first](sessions/completed/365-permission-sample.md) | — | done |  |  |
| 366 | AC | [Express shared dancer identity without exclusion](sessions/completed/366-community-language.md) | — | done |  |  |
| 367 | AC | [Tell SalsaSegura's credible founder and community story](sessions/completed/367-trust-story.md) | — | done |  |  |
| 368 | AC | [Make a host's contribution valuable before asking for promotion](sessions/completed/368-dance-host-benefit.md) | — | done |  |  |
| 369 | AC | [Equip a willing local community steward to help others](sessions/completed/369-community-steward-kit.md) | — | done |  |  |
| 370 | AC | [Give dancers a reusable practice resource without a gate](sessions/completed/370-gift-before-ask.md) | — | done |  |  |
| 371 | AC | [Design a personal recommendation that helps one friend](sessions/completed/371-one-person-forward.md) | — | done |  |  |

## Phase AD — Referrals, trust and experiments

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 372 | AD | [Make a shared plan link useful to both people](sessions/completed/372-friend-plan-link.md) | — | done |  |  |
| 373 | AD | [Test search-entry language based on a real dancer's question](sessions/completed/373-visitor-choice-copy.md) | — | done |  |  |
| 374 | AD | [Use only credible community signals](sessions/completed/374-social-proof-audit.md) | — | done |  |  |
| 375 | AD | [Invite a return visit around a user-chosen routine](sessions/completed/375-return-prompt-choice.md) | — | done |  |  |
| 376 | AD | [Create a welcoming invitation for a small group](sessions/completed/376-community-invitation-card.md) | — | done |  |  |
| 377 | AD | [Make uncertainty a reason to trust and return](sessions/completed/377-transparent-uncertainty.md) | — | done |  |  |
| 378 | AD | [Give a visitor useful feedback after finding an event](sessions/completed/378-first-success-moment.md) | — | done |  |  |
| 379 | AD | [Match a partner's audience promise to the landing destination](sessions/completed/379-partner-promise-test.md) | — | done |  |  |
| 380 | AD | [Measure helpful behavior without manipulating visitors](sessions/completed/380-behavioral-experiment-guardrails.md) | — | done |  |  |
| 381 | AD | [Discover what makes SalsaSegura worth recommending](sessions/completed/381-recommendation-interview.md) | — | done |  |  |

## Phase AE — Shared Growth Foundations

Optional waves and cross-session reuse are documented in the external growth workspace. They are not prerequisites or changes to dispatch priority.

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 382 | AE | [Growth infrastructure inventory](sessions/completed/382-growth-infrastructure-inventory.md) | — | done | opencode/deepseek-v4.1-flash-free | 2026-12-12 |
| 383 | AE | [Canonical public growth data contract](sessions/completed/383-canonical-public-growth-data-contract.md) | — | done |  |  |
| 384 | AE | [Reusable content publishing foundation](sessions/completed/384-reusable-content-publishing-foundation.md) | — | done | opencode/deepseek-v4.1-flash-free | 2026-12-11 |
| 385 | AE | [Shared search-intent intelligence](sessions/completed/385-shared-search-intent-intelligence.md) | — | done |  |  |
| 386 | AE | [Audience intelligence and Jobs to Be Done](sessions/completed/386-audience-intelligence-jobs-to-be-done.md) | — | done |  |  |
| 387 | AE | [Shared SEO and AEO implementation utilities](sessions/completed/387-shared-seo-aeo-implementation-utilities.md) | — | done |  |  |
| 388 | AE | [Reusable discovery component foundation](sessions/completed/388-reusable-discovery-component-foundation.md) | — | done |  |  |
| 389 | AE | [Shared source verification and provenance](sessions/completed/389-shared-source-verification-provenance.md) | — | done |  |  |
| 390 | AE | [Shared distribution and sharing utilities](sessions/completed/390-shared-distribution-sharing-utilities.md) | — | done |  |  |
| 391 | AE | [Marketing messaging and brand knowledge](sessions/completed/391-marketing-messaging-brand-knowledge.md) | — | done |  |  |
| 392 | AE | [Unified growth analytics taxonomy](sessions/completed/392-unified-growth-analytics-taxonomy.md) | — | done |  |  |
| 393 | AE | [Lightweight experimentation foundation](sessions/393-lightweight-experimentation-foundation.md) | — | todo |  |  |
| 394 | AE | [Ethical behavioral design contract](sessions/completed/394-ethical-behavioral-design-contract.md) | — | done |  |  |
| 395 | AE | [Local market intelligence foundation](sessions/completed/395-local-market-intelligence-foundation.md) | — | done |  |  |
| 396 | AE | [Shared validation and agent execution contract](sessions/completed/396-shared-validation-agent-execution-contract.md) | — | done |  |  |

## Phase AF — Core Application Foundations

Shared application rules, inventories and verification contracts. Each session is
dependently executable and has no task prerequisites. Related sessions are reuse
references, not gates.

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 397 | AF | [Application capability inventory](sessions/completed/397-application-capability-inventory.md) | — | done |  |  |
| 398 | AF | [Identity, roles and authorization](sessions/completed/398-identity-roles-authorization.md) | — | done |  |  |
| 399 | AF | [Entity ownership and affiliations](sessions/completed/399-entity-ownership-affiliations.md) | — | done |  |  |
| 400 | AF | [Workflow lifecycle](sessions/completed/400-workflow-lifecycle.md) | — | done |  |  |
| 401 | AF | [Consent, privacy, retention and revocation](sessions/completed/401-consent-privacy-retention-revocation.md) | — | done |  |  |
| 402 | AF | [Audit and activity history](sessions/completed/402-audit-activity-history.md) | — | done |  |  |
| 403 | AF | [Notifications and reminders](sessions/completed/403-notifications-and-reminders.md) | — | done |  |  |
| 404 | AF | [Reporting, moderation and abuse controls](sessions/completed/404-reporting-moderation-abuse-controls.md) | — | done |  |  |
| 405 | AF | [Eligibility and evidence verification](sessions/completed/405-eligibility-evidence-verification.md) | — | done |  |  |
| 406 | AF | [Idempotency, credits and reversals](sessions/completed/406-idempotency-credits-reversals.md) | — | done |  |  |
| 407 | AF | [Dates, timezones and recurring occurrences](sessions/completed/407-dates-timezones-occurrences.md) | — | done |  |  |
| 408 | AF | [Visibility, caching and access invalidation](sessions/completed/408-visibility-caching-invalidation.md) | — | done |  |  |
| 409 | AF | [Media ownership, consent and access](sessions/completed/409-media-ownership-consent-access.md) | — | done |  |  |
| 410 | AF | [Workspace and interaction components](sessions/completed/410-workspace-interaction-components.md) | — | done |  |  |
| 411 | AF | [Privacy-safe aggregation and metrics](sessions/completed/411-privacy-safe-aggregation-metrics.md) | — | done |  |  |
| 412 | AF | [Test fixtures and scenario builders](sessions/completed/412-test-fixtures-scenario-builders.md) | — | done |  |  |
| 413 | AF | [Onboarding and user-journey verification](sessions/completed/413-onboarding-user-journey-verification.md) | — | done |  |  |
| 414 | AF | [Regression, migration and release validation](sessions/completed/414-regression-migration-release-validation.md) | — | done |  |  |
| 415 | AG | [Public design alignment](sessions/completed/415-public-design-alignment.md) | — | done |  |  |
| 416 | AG | [Admin composition](sessions/completed/416-admin-composition.md) | — | done |  |  |
| 417 | AG | [Desk and public verification](sessions/completed/417-desk-public-verification.md) | 415, 416 | done |  |  |

## Phase AH — Unified Media & Member Experience

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 173 | AH | [Performance teams and entity_media architecture decision](sessions/completed/173-performance-teams-entity-media-architecture.md) | — | done |  |  |
| 418 | AH | [Extend the media capability inventory](sessions/completed/418-media-capability-inventory.md) | — | done |  |  |
| 419 | AH | [Inventory media components and approved handoffs](sessions/completed/419-media-component-inventory.md) | — | done |  |  |
| 420 | AH | [Define the signature inline media experience](sessions/completed/420-signature-media-ux-contract.md) | — | done |  |  |
| 421 | AH | [Define the canonical media data contract](sessions/completed/421-canonical-media-data-contract.md) | 173, 409, 418 | done |  |  |
| 422 | AH | [Define media storage, processing and delivery](sessions/completed/422-media-storage-delivery-contract.md) | 421 | done |  |  |
| 423 | AH | [Implement shared media interfaces and validators](sessions/completed/423-shared-media-primitives.md) | 419, 421, 422 | done |  |  |
| 424 | AH | [Define member profile media integration](sessions/completed/424-member-media-integration-contract.md) | 173, 420, 421 | done |  |  |
| 425 | AH | [Define the shared inline media rail interface](sessions/completed/425-inline-media-rail-interface.md) | 419, 420 | done |  |  |
| 426 | AH | [Define upload, crop, curation and album workflows](sessions/completed/426-media-curation-workflows.md) | 420, 421, 422 | done |  |  |
| 427 | AH | [Prepare media fixtures and verification](sessions/completed/427-media-fixtures-verification.md) | 421, 422, 423 | done |  |  |

## Phase AM — Architecture discovery and audit (448–452)

SalsaSegura — Dynamic Geographic Discovery, Tasks 1–30: automatically create, resolve,
associate and expose cities and metros whenever users submit schools, venues, events,
instructors, organizers, artists or other supported entities, preserving existing
permissions, moderation and geographic preferences. Tracker letters continue the sequence
(AM–AR for the proposal's A–F, which collide with existing stages). Session numbers are
allocated next-free (448–477) because 428–447 already hold Tasks 31–50; numbers are never
renumbered, so this foundation block precedes AI–AL in the file but follows it numerically,
and AI–AL sessions list these foundation sessions in **Needs**. Completion of 448–477
means: new canonical cities recognized during submission without administrator intervention
(same-name cities in different regions distinct, reused by multiple entities); automatic
metro assignment where reliable, never blocking submission when unresolved; every entity
type on the shared resolution service; database-driven city/metro lists and filters with
no frontend deployment per new city; and public visibility still respecting approval and
RLS. Execute in numerical order unless a documented dependency allows safe parallelization;
never bypass moderation to make a location appear populated.

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 448 | AM | [Audit the existing geographic architecture](sessions/completed/448-audit-existing-geographic-architecture.md) | — | done |  |  |
| 449 | AM | [Map every entity's location relationships](sessions/completed/449-map-entity-location-relationships.md) | 448 | done |  |  |
| 450 | AM | [Audit current submission pipelines](sessions/completed/450-audit-submission-pipelines.md) | 448 | done |  |  |
| 451 | AM | [Identify hardcoded geographic options](sessions/completed/451-identify-hardcoded-geographic-options.md) | 448 | done |  |  |
| 452 | AM | [Document the target geographic architecture](sessions/completed/452-document-target-geographic-architecture.md) | 448, 449, 450, 451 | done |  |  |

## Phase AN — Canonical location foundation

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 453 | AN | [Define canonical city identity](sessions/completed/453-define-canonical-city-identity.md) | 452 | done |  |  |
| 454 | AN | [Implement city normalization](sessions/completed/454-implement-city-normalization.md) | 453 | done |  |  |
| 455 | AN | [Implement city lookup](sessions/completed/455-implement-city-lookup.md) | 453, 454 | done |  |  |
| 456 | AN | [Implement automatic city creation](sessions/456-implement-automatic-city-creation.md) | 455 | done |  |  |
| 457 | AN | [Establish geographic data integrity](sessions/457-establish-geographic-data-integrity.md) | 453, 456 | done |  |  |

## Phase AO — Location resolution and metro intelligence

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 458 | AO | [Implement address resolution](sessions/458-implement-address-resolution.md) | 452 | done |  |  |
| 459 | AO | [Validate coordinates and geographic consistency](sessions/459-validate-coordinates-and-geography.md) | 458 | done |  |  |
| 460 | AO | [Audit existing metro definitions](sessions/completed/460-audit-existing-metro-definitions.md) | 448 | done |  |  |
| 461 | AO | [Implement automatic metro assignment](sessions/461-implement-automatic-metro-assignment.md) | 458, 460 | done |  |  |
| 462 | AO | [Track metro assignment confidence and overrides](sessions/462-metro-assignment-confidence-overrides.md) | 461 | done |  |  |

## Phase AP — Submission workflow integration

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 463 | AP | [Create a shared geographic resolution service](sessions/463-shared-geographic-resolution-service.md) | 455, 458, 461, 462 | done |  |  |
| 464 | AP | [Integrate school submissions with geographic resolution](sessions/464-integrate-school-submissions.md) | 463 | done |  |  |
| 465 | AP | [Integrate venue and organizer submissions](sessions/465-integrate-venue-organizer-submissions.md) | 463 | done |  |  |
| 466 | AP | [Integrate instructor, artist and event submissions](sessions/466-integrate-instructor-artist-event-submissions.md) | 463 | done |  |  |
| 467 | AP | [Integrate imports and monitoring workflows](sessions/completed/467-integrate-imports-monitoring-workflows.md) | 463 | done |  |  |

## Phase AQ — Dynamic discovery and frontend integration

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 468 | AQ | [Replace hardcoded city lists with database queries](sessions/468-replace-hardcoded-city-lists.md) | 456 | done |  |  |
| 469 | AQ | [Replace hardcoded metro lists with metro records](sessions/469-replace-hardcoded-metro-lists.md) | 461, 468 | done |  |  |
| 470 | AQ | [Implement active geographic discovery eligibility](sessions/470-implement-active-geographic-discovery.md) | 468, 469 | done |  |  |
| 471 | AQ | [Integrate geographic filters across entity discovery](sessions/471-integrate-geographic-discovery-filters.md) | 470 | done |  |  |
| 472 | AQ | [Preserve geographic preferences and security boundaries](sessions/472-preserve-geographic-preferences-security.md) | 463, 470 | done |  |  |

## Phase AR — Migration, testing and reliability

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 473 | AR | [Reconcile existing geographic data](sessions/473-reconcile-existing-geographic-data.md) | 457, 460 | done |  |  |
| 474 | AR | [Implement geographic regression tests](sessions/474-geographic-regression-tests.md) | 457, 461, 462 | done |  |  |
| 475 | AR | [Test submission-to-discovery journeys](sessions/475-submission-to-discovery-integration-tests.md) | 464, 465, 466, 470 | done |  |  |
| 476 | AR | [Test concurrency, performance and failure recovery](sessions/476-concurrency-performance-failure-tests.md) | 474, 475 | done |  |  |
| 477 | AR | [Complete production readiness and documentation](sessions/477-production-readiness-documentation.md) | 473, 476 | todo |  |  |

## Phase AS — Event architecture investigation (Workers 01–10)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 478 | AS | [Audit event architecture across the repository](sessions/completed/478-event-architecture-audit.md) |  | done |  |  |
| 479 | AS | [Audit event database structures in Supabase](sessions/completed/479-event-database-audit.md) |  | done |  |  |
| 480 | AS | [Map organizer-to-event relationships and permissions](sessions/completed/480-organizer-event-relationships.md) |  | done |  |  |
| 481 | AS | [Audit event creation UX](sessions/completed/481-event-creation-ux-audit.md) |  | done |  |  |
| 482 | AS | [Map submission moderation and publishing lifecycle](sessions/completed/482-event-moderation-lifecycle.md) |  | done |  |  |
| 483 | AS | [Define calendar integration strategy for organizer events](sessions/completed/483-calendar-integration-strategy.md) |  | done |  |  |
| 484 | AS | [Map event relationships to venues and other entities](sessions/completed/484-event-entity-relationships.md) |  | done |  |  |
| 485 | AS | [Audit event test coverage and propose regression matrix](sessions/completed/485-event-testing-audit.md) |  | done |  |  |
| 486 | AS | [Document organizer journey and rank usability problems](sessions/completed/486-organizer-workflow-audit.md) |  | done |  |  |
| 487 | AS | [Produce Phase 1 event implementation blueprint](sessions/completed/487-phase-1-event-blueprint.md) | 478, 479, 480, 481, 482, 483, 484, 485, 486 | done |  |  |

## Phase AT — Event foundations specification (Workers 11–20)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 488 | AT | [Define complete event lifecycle and transitions](sessions/completed/488-event-lifecycle-spec.md) | 478, 482 | done |  |  |
| 489 | AT | [Create canonical event field specification](sessions/completed/489-event-field-specification.md) | 478, 479, 481 | done |  |  |
| 490 | AT | [Define event, series, and occurrence model](sessions/completed/490-event-occurrence-model.md) | 478, 479 | done |  |  |
| 491 | AT | [Define organizer ownership and authorization rules](sessions/completed/491-organizer-ownership-spec.md) | 480, 486 | done |  |  |
| 492 | AT | [Define publication and moderation rules](sessions/completed/492-event-publication-rules.md) | 478, 482 | done |  |  |
| 493 | AT | [Define event date and time standard](sessions/completed/493-event-date-time-standard.md) | 478, 479 | done |  |  |
| 494 | AT | [Define event location association rules](sessions/completed/494-event-location-spec.md) | 479, 484 | done |  |  |
| 495 | AT | [Define event participant relationships](sessions/completed/495-event-participant-relationships.md) | 484 | done |  |  |
| 496 | AT | [Define event programming and schedule segments](sessions/completed/496-event-programming-spec.md) | 484, 490 | done |  |  |
| 497 | AT | [Consolidate Workers 11-19 into event-management contract](sessions/completed/497-event-foundations-review.md) | 487, 488, 489, 490, 491, 492, 493, 494, 495, 496 | done |  |  |

## Phase AU — Event creation implementation (Workers 21–30)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 498 | AU | [Implement organizer event creation entry point](sessions/completed/498-event-creation-entry-point.md) | 486, 491 | done |  |  |
| 499 | AU | [Design and implement primary event creation layout](sessions/completed/499-event-creation-layout.md) | 481, 497 | done |  |  |
| 500 | AU | [Implement event basics section](sessions/completed/500-event-basics-form.md) | 489, 499 | done |  |  |
| 501 | AU | [Implement event date and time inputs](sessions/completed/501-event-date-time-form.md) | 493, 499 | done |  |  |
| 502 | AU | [Implement venue selection experience](sessions/completed/502-event-venue-selection.md) | 494, 499 | done |  |  |
| 503 | AU | [Implement event-type and category selection](sessions/completed/503-event-category-form.md) | 489, 499 | done |  |  |
| 504 | AU | [Implement dance-specific event attributes](sessions/504-event-dance-details-form.md) | 489, 499 | done |  |  |
| 505 | AU | [Improve event description editing experience](sessions/completed/505-event-description-editor.md) | 489, 499 | done |  |  |
| 506 | AU | [Implement event flyer image experience](sessions/completed/506-event-flyer-upload.md) | 499 | done |  |  |
| 507 | AU | [Improve movement through the creation form](sessions/507-creation-form-navigation.md) | 499, 500, 501, 502, 503, 504, 505, 506 | done |  |  |

## Phase AV — Event creation backend and hardening (Workers 31–40)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 508 | AV | [Implement shared event creation backend service](sessions/completed/508-event-creation-service.md) | 487, 497 | done |  |  |
| 509 | AV | [Implement server-side authorization for event creation](sessions/completed/509-event-creation-authorization.md) | 491, 497 | done |  |  |
| 510 | AV | [Implement reusable backend validation for events](sessions/completed/510-event-validation-service.md) | 489, 497 | done |  |  |
| 511 | AV | [Prevent accidental duplicate event submission](sessions/completed/511-duplicate-submission-protection.md) | 508 | done |  |  |
| 512 | AV | [Connect flyer uploads to event persistence](sessions/completed/512-event-media-integration.md) | 506, 508 | done |  |  |
| 513 | AV | [Persist canonical event entity relationships](sessions/completed/513-event-relationship-persistence.md) | 494, 495, 508 | done |  |  |
| 514 | AV | [Implement pre-submission event preview](sessions/completed/514-event-preview.md) | 499, 508 | done |  |  |
| 515 | AV | [Connect creation to submission, approval and publishing](sessions/completed/515-event-submission-workflow.md) | 492, 508 | done |  |  |
| 516 | AV | [Improve event creation failure handling](sessions/516-event-creation-error-handling.md) | 507, 508 | done |  |  |
| 517 | AV | [Build event creation integration regression tests](sessions/517-event-creation-regression-tests.md) | 508, 509, 510, 511, 512, 513, 514, 515, 516 | done |  |  |

## Phase AW — Draft management (Workers 41–50)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 518 | AW | [Implement draft status handling per event lifecycle](sessions/completed/518-draft-status-foundation.md) | 488, 497 | done |  |  |
| 519 | AW | [Implement secure organizer draft access rules](sessions/completed/519-secure-draft-ownership.md) | 491, 518 | done |  |  |
| 520 | AW | [Implement backend draft persistence service](sessions/completed/520-draft-persistence-service.md) | 508, 518 | done |  |  |
| 521 | AW | [Implement reusable draft autosave mechanism](sessions/521-draft-autosave.md) | 507, 520 | done |  |  |
| 522 | AW | [Implement visible draft-saving states](sessions/522-draft-save-indicator.md) | 521 | done |  |  |
| 523 | AW | [Allow recovery of in-progress drafts](sessions/523-draft-recovery.md) | 520, 521 | done |  |  |
| 524 | AW | [Implement organizer draft listing experience](sessions/524-draft-management-list.md) | 518, 520 | done |  |  |
| 525 | AW | [Protect drafts against conflicting concurrent updates](sessions/525-draft-conflict-protection.md) | 520, 521 | done |  |  |
| 526 | AW | [Implement approved draft cleanup and retention](sessions/526-draft-cleanup-retention.md) | 518, 520 | done |  |  |
| 527 | AW | [Test draft management reliability](sessions/527-draft-regression-tests.md) | 519, 521, 523, 524, 525, 526 | done |  |  |

## Phase AX — Event editing (Workers 51–60)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 528 | AX | [Implement organizer entry point for editing events](sessions/completed/528-event-editing-entry-point.md) | 491, 498 | done |  |  |
| 529 | AX | [Load existing event information into edit form](sessions/completed/529-existing-event-loading.md) | 513, 528 | done |  |  |
| 530 | AX | [Refactor forms to share create and edit components](sessions/530-shared-create-edit-form.md) | 499, 507, 529 | done |  |  |
| 531 | AX | [Implement backend event update service](sessions/531-event-update-service.md) | 508, 510 | done |  |  |
| 532 | AX | [Preserve entity relationships during event edits](sessions/532-event-relationship-preservation.md) | 513, 531 | done |  |  |
| 533 | AX | [Protect against simultaneous collaborator edits](sessions/533-concurrent-event-editing.md) | 525, 531 | done |  |  |
| 534 | AX | [Enforce server-side event edit permissions](sessions/completed/534-event-editing-permission.md) | 491, 509 | done |  |  |
| 535 | AX | [Implement reapproval rules for event modifications](sessions/535-event-reapproval-rules.md) | 492, 531 | done |  |  |
| 536 | AX | [Implement safe flyer replacement and removal for existing events](sessions/536-event-flyer-editing.md) | 506, 512, 531 | done |  |  |
| 537 | AX | [Test event editing loading, saving, authorization, concurrency, reapproval](sessions/537-event-editing-regression-tests.md) | 529, 531, 532, 533, 534, 535, 536 | done |  |  |

## Phase AY — Event entity connections (Workers 61–70)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 538 | AY | [Build shared entity picker component](sessions/538-entity-picker-foundation.md) | 484, 499 | done |  |  |
| 539 | AY | [Integrate venue records into event creation and editing](sessions/539-venue-connection.md) | 502, 538 | done |  |  |
| 540 | AY | [Improve organizer selection and association](sessions/540-organizer-connection.md) | 491, 538 | done |  |  |
| 541 | AY | [Associate events with existing dance schools](sessions/541-school-connection.md) | 513, 538 | done |  |  |
| 542 | AY | [Integrate instructor profiles into event management](sessions/542-instructor-connection.md) | 495, 538 | done |  |  |
| 543 | AY | [Integrate DJ and artist profiles into events](sessions/543-dj-artist-connection.md) | 495, 538 | done |  |  |
| 544 | AY | [Audit and validate event-entity relationship integrity](sessions/544-entity-relationship-integrity.md) | 513, 539, 540, 541, 542, 543 | done |  |  |
| 545 | AY | [Handle missing related entities inside event workflow](sessions/545-inline-entity-creation.md) | 492, 538 | done |  |  |
| 546 | AY | [Show approved events on associated entity profiles](sessions/546-public-profile-relationship-display.md) | 484, 539, 540, 541, 542, 543 | done |  |  |
| 547 | AY | [Test entity selection, saving, editing, permissions, display](sessions/547-entity-connection-regression-tests.md) | 538, 539, 540, 541, 542, 543, 544, 545, 546 | done |  |  |

## Phase AZ — Recurring events (Workers 71–80)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 548 | AZ | [Audit existing recurrence in database and calendar](sessions/completed/548-recurring-event-architecture-audit.md) | 479, 483, 490 | done |  |  |
| 549 | AZ | [Define event series and occurrence relationship](sessions/completed/549-event-series-model.md) | 490, 548 | done |  |  |
| 550 | AZ | [Implement persistence for recurring event series](sessions/550-event-series-persistence.md) | 508, 549 | done |  |  |
| 551 | AZ | [Implement weekly recurring schedules](sessions/551-weekly-recurrence.md) | 501, 550 | done |  |  |
| 552 | AZ | [Implement monthly and custom recurrence patterns](sessions/552-monthly-custom-recurrence.md) | 550 | done |  |  |
| 553 | AZ | [Keep recurring times correct across DST and timezone boundaries](sessions/553-recurrence-timezone.md) | 493, 550, 551 | done |  |  |
| 554 | AZ | [Implement per-occurrence exceptions](sessions/554-recurrence-exceptions.md) | 549, 550 | done |  |  |
| 555 | AZ | [Implement predictable series editing scopes](sessions/555-series-editing.md) | 530, 550, 554 | done |  |  |
| 556 | AZ | [Integrate recurring events into existing calendar views](sessions/556-recurring-calendar-integration.md) | 483, 553, 554 | done |  |  |
| 557 | AZ | [Test recurrence, exceptions, series editing, timezone, calendar](sessions/557-recurring-event-regression-tests.md) | 551, 552, 553, 554, 555, 556 | done |  |  |

## Phase BA — Event schedules and programming (Workers 81-90)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 558 | BA | [Audit existing schedule and session support](sessions/completed/558-schedule-architecture-audit.md) | 479, 490, 496 | done |  |  |
| 559 | BA | [Implement schedule entry persistence](sessions/559-event-schedule-persistence.md) | 549, 558 | done |  |  |
| 560 | BA | [Implement schedule entry create/edit/reorder/delete](sessions/560-schedule-entry-management.md) | 530, 559 | done |  |  |
| 561 | BA | [Support workshop and class schedule information](sessions/561-workshop-class-scheduling.md) | 504, 559 | done |  |  |
| 562 | BA | [Support DJ and performance schedule entries](sessions/562-dj-performance-scheduling.md) | 495, 543, 559 | done |  |  |
| 563 | BA | [Support rooms, stages and spaces per schedule entry](sessions/563-room-stage-management.md) | 494, 559 | done |  |  |
| 564 | BA | [Implement organizer schedule timeline UI](sessions/564-schedule-timeline-ui.md) | 499, 560 | done |  |  |
| 565 | BA | [Detect overlapping entries in same room/stage](sessions/565-schedule-conflict-detection.md) | 559, 563 | done |  |  |
| 566 | BA | [Implement public schedule display](sessions/566-public-schedule-presentation.md) | 546, 560, 561, 562 | done |  |  |
| 567 | BA | [Test schedule persistence, editing, ordering, conflicts, visibility](sessions/567-schedule-regression-tests.md) | 559, 560, 561, 562, 563, 565, 566 | done |  |  |

## Phase BB — Organizer command center and Phase 1 acceptance (Workers 91-100)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 568 | BB | [Audit and implement organizer dashboard foundation](sessions/568-organizer-command-center.md) | 486, 491, 524, 550, 559 | done |  |  |
| 569 | BB | [Implement organizer upcoming/past events list](sessions/569-upcoming-events-dashboard.md) | 518, 568 | done |  |  |
| 570 | BB | [Implement event status indicators and quick actions](sessions/570-event-status-quick-actions.md) | 488, 492, 568 | done |  |  |
| 571 | BB | [Implement truthful organizer overview metrics](sessions/571-organizer-overview-metrics.md) | 479, 568 | done |  |  |
| 572 | BB | [Audit RSVP, registration, guest and attendance models](sessions/completed/572-guest-list-architecture-audit.md) | 479, 484 | done |  |  |
| 573 | BB | [Implement per-event guest list interface](sessions/573-organizer-guest-list-interface.md) | 549, 568, 572 | done |  |  |
| 574 | BB | [Implement permitted guest list operations](sessions/574-guest-list-operations.md) | 572, 573 | done |  |  |
| 575 | BB | [Improve administrative event review experience](sessions/completed/575-event-approval-queue.md) | 482, 515 | done |  |  |
| 576 | BB | [Implement publishing readiness checklist](sessions/576-event-publishing-readiness.md) | 492, 510, 514 | done |  |  |
| 577 | BB | [Run end-to-end Phase 1 organizer journey acceptance audit](sessions/577-phase-1-integration-acceptance.md) | 517, 527, 537, 547, 557, 567, 574, 575, 576 | done |  |  |

## Phase BC — Phase 2 — Ticketing and Event Operations (orig. Tasks 448-472)

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 578 | BC | [Registration architecture audit (orig. Task 448)](sessions/completed/578-registration-architecture-audit.md) |  | done |  |  |
| 579 | BC | [Payment and checkout capability audit (orig. Task 449)](sessions/completed/579-payment-checkout-capability-audit.md) |  | done |  |  |
| 580 | BC | [Ticket inventory and capacity audit (orig. Task 450)](sessions/completed/580-ticket-inventory-capacity-audit.md) |  | done |  |  |
| 581 | BC | [Attendee and guest data audit (orig. Task 451)](sessions/completed/581-attendee-guest-data-audit.md) |  | done |  |  |
| 582 | BC | [QR and check-in architecture audit (orig. Task 452)](sessions/completed/582-qr-checkin-architecture-audit.md) |  | done |  |  |
| 583 | BC | [Ticket notifications and delivery audit (orig. Task 453)](sessions/completed/583-ticket-notifications-delivery-audit.md) |  | done |  |  |
| 584 | BC | [Cancellation, refund and transfer audit (orig. Task 454)](sessions/completed/584-cancellation-refund-transfer-audit.md) |  | done |  |  |
| 585 | BC | [Ticket types and pricing UX audit (orig. Task 455)](sessions/completed/585-ticket-types-pricing-ux-audit.md) |  | done |  |  |
| 586 | BC | [Attendee registration UX audit (orig. Task 456)](sessions/completed/586-attendee-registration-ux-audit.md) |  | done |  |  |
| 587 | BC | [Organizer ticket management UX audit (orig. Task 457)](sessions/completed/587-organizer-ticket-management-ux-audit.md) |  | done |  |  |
| 588 | BC | [Mobile ticketing and accessibility audit (orig. Task 458)](sessions/completed/588-mobile-ticketing-accessibility-audit.md) |  | done |  |  |
| 589 | BC | [Define ticket and order lifecycles (orig. Task 459)](sessions/completed/589-ticket-order-lifecycles.md) | 578, 581, 583, 584 | done |  |  |
| 590 | BC | [Define inventory and reservation rules (orig. Task 460)](sessions/completed/590-inventory-reservation-rules.md) | 580 | done |  |  |
| 591 | BC | [Define waitlist behavior (orig. Task 461)](sessions/completed/591-waitlist-behavior-spec.md) | 580, 581 | done |  |  |
| 592 | BC | [Define cancellation and refund policies (orig. Task 462)](sessions/completed/592-cancellation-refund-policies.md) | 579, 584 | done |  |  |
| 593 | BC | [Define pricing and fee transparency (orig. Task 463)](sessions/completed/593-pricing-fee-transparency.md) | 579, 585 | done |  |  |
| 594 | BC | [Define attendee registration questions (orig. Task 464)](sessions/completed/594-registration-questions-spec.md) | 581, 586 | done |  |  |
| 595 | BC | [Build ticket type management (orig. Task 465)](sessions/completed/595-ticket-type-management.md) | 578, 585, 589 | done |  |  |
| 596 | BC | [Build free registration and RSVP (orig. Task 466)](sessions/596-free-registration-rsvp.md) | 578, 581, 589, 594 | done |  |  |
| 597 | BC | [Build ticket inventory and capacity controls (orig. Task 467)](sessions/597-ticket-inventory-controls.md) | 580, 590 | done |  |  |
| 598 | BC | [Build checkout and order processing (orig. Task 468)](sessions/598-checkout-order-processing.md) | 579, 589, 592, 593, 597 | todo |  |  |
| 599 | BC | [Build ticket issuance and delivery (orig. Task 469)](sessions/599-ticket-issuance-delivery.md) | 583, 589, 596, 598 | todo |  |  |
| 600 | BC | [Build guest list and door check-in (orig. Task 470)](sessions/600-guest-list-door-checkin.md) | 581, 582, 588, 599 | todo |  |  |
| 601 | BC | [Build waitlist and ticket changes (orig. Task 471)](sessions/601-waitlist-ticket-changes.md) | 591, 592, 597, 598, 599 | todo |  |  |
| 602 | BC | [Phase 2 integration and acceptance (orig. Task 472)](sessions/602-phase-2-integration-acceptance.md) | 595, 596, 597, 598, 599, 600, 601 | todo |  |  |

## Phase AI — Advanced location resolution (428–432)

Additional Engineering Tasks — Geographic Intelligence and Scalability, extending Dynamic
Geographic Discovery (Tasks 1–30): these build on that location-resolution foundation and
reuse its geographic architecture rather than introducing competing systems. Phase letters
continue the tracker sequence (AI–AL); the proposal's G–J lettering collides with the
existing G (Notifications) and J (Usability) stages above. Completion of 428–447 means:
providers replaceable without application rewrites; structured validated address
autocomplete; a recovery path for unresolved locations; stable internal geographic
identity with controlled, cached external requests; versioned, explainable metro
boundaries including overlapping regions and multi-location entities; safe merge/split;
dynamic city/metro pages, geographic search, nearby recommendations, privacy-safe map
discovery and supported empty states; a central geographic admin dashboard; proactive
integrity monitoring and audit trail; canonical geographic SEO; and monitored, controlled
rollout with documented rollback.

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 428 | AI | [Build a provider-agnostic geocoding adapter](sessions/428-provider-agnostic-geocoding-adapter.md) | 458, 463 | done |  |  |
| 429 | AI | [Add intelligent address autocomplete to submission forms](sessions/429-intelligent-address-autocomplete.md) | 428 | done |  |  |
| 430 | AI | [Recover unresolved locations without inventing assignments](sessions/430-unresolved-location-recovery.md) | 428 | done |  |  |
| 431 | AI | [Match geographic identity through external references](sessions/431-geographic-identity-external-references.md) | 428 | done |  |  |
| 432 | AI | [Cache geocoding results and control provider usage](sessions/432-geocoding-caching-usage-controls.md) | 428, 431 | done |  |  |

## Phase AJ — Geographic intelligence and data governance

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 433 | AJ | [Manage authoritative geographic boundaries by version](sessions/433-geographic-boundary-management.md) | 431, 453, 462 | done |  |  |
| 434 | AJ | [Record explainable metro assignment decisions](sessions/434-explainable-metro-assignment.md) | 433 | done |  |  |
| 435 | AJ | [Support overlapping geographic discovery regions](sessions/435-overlapping-geographic-regions.md) | 433, 434 | done |  |  |
| 436 | AJ | [Support multiple locations per entity](sessions/436-multiple-locations-per-entity.md) | 431 | done |  |  |
| 437 | AJ | [Merge and split geographic records safely](sessions/437-safe-geographic-merge-split.md) | 433, 434, 436 | done |  |  |

## Phase AK — Geographic discovery experience

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 438 | AK | [Generate dynamic city and metro landing pages](sessions/438-dynamic-city-metro-landing-pages.md) | 435, 470 | done |  |  |
| 439 | AK | [Add geographic suggestions to platform search](sessions/439-geographic-search-autocomplete.md) | 435 | done |  |  |
| 440 | AK | [Recommend nearby cities and metros when a city lacks content](sessions/440-nearby-city-metro-recommendations.md) | 431, 438 | done |  |  |
| 441 | AK | [Add privacy-safe geographic map discovery](sessions/441-geographic-map-discovery.md) | 431, 438 | todo |  |  |
| 442 | AK | [Handle empty cities and metros without exposing moderation state](sessions/442-geographic-empty-states.md) | 438, 440 | done |  |  |

## Phase AL — Geographic operations, quality and long-term reliability

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 443 | AL | [Build an administrative geographic management dashboard](sessions/443-administrative-geographic-dashboard.md) | 430, 437 | done |  |  |
| 444 | AL | [Monitor geographic integrity on a schedule](sessions/444-geographic-integrity-monitoring.md) | 434, 437 | done |  |  |
| 445 | AL | [Record a geographic change audit trail](sessions/445-geographic-change-audit-trail.md) | 434, 437 | done |  |  |
| 446 | AL | [Canonicalize dynamic geographic pages for search](sessions/446-geographic-seo-canonical-urls.md) | 438 | done |  |  |
| 447 | AL | [Observe geographic operations and roll out in controls](sessions/completed/447-geographic-observability-rollout.md) | 444, 445 | done |  |  |


## Phase 2 — UI Component Tasks

| # | Phase / stage | Session | Needs | Status | Model | Date |
| 603 | BC | [TicketPriceInput — ticket price input](sessions/603-ticket-price-input-ui.md) | — | done |  |  |
| 604 | BC | [TicketQuantityInput — ticket quantity input](sessions/604-ticket-quantity-input-ui.md) | — | done |  |  |
| 605 | BC | [TicketSalesWindow — ticket sales window](sessions/605-ticket-sales-window-ui.md) | — | done |  |  |
| 606 | BC | [TicketVisibilityControl — ticket visibility control](sessions/606-ticket-visibility-control-ui.md) | — | done |  |  |
| 607 | BC | [TicketAvailabilityBadge — ticket availability badge](sessions/607-ticket-availability-badge-ui.md) | — | done |  |  |
| 608 | BC | [TicketCapacitySummary — ticket capacity summary](sessions/608-ticket-capacity-summary-ui.md) | — | done |  |  |
| 609 | BC | [TicketTypeCard — ticket type card](sessions/609-ticket-type-card-ui.md) | 607 | done |  |  |
| 610 | BC | [TicketTypeForm — ticket type form](sessions/610-ticket-type-form-ui.md) | 603,604,605,606 | done |  |  |
| 611 | BC | [TicketTypeList — ticket type list](sessions/611-ticket-type-list-ui.md) | 609 | done |  |  |
| 612 | BC | [TicketManagementPanel — ticket management panel](sessions/612-ticket-management-panel-ui.md) | 608,609,610,611 | done |  |  |
| 613 | BC | [TicketQuantitySelector — ticket quantity selector](sessions/613-ticket-quantity-selector-ui.md) | — | done |  |  |
| 614 | BC | [RegistrationQuestionField — registration question field](sessions/614-registration-question-field-ui.md) | — | done |  |  |
| 615 | BC | [LeadFollowPreference — lead follow preference](sessions/615-lead-follow-preference-ui.md) | — | done |  |  |
| 616 | BC | [AttendeeDetailsForm — attendee details form](sessions/616-attendee-details-form-ui.md) | — | done |  |  |
| 617 | BC | [RegistrationQuestionRenderer — registration question renderer](sessions/617-registration-question-renderer-ui.md) | 614,615 | done |  |  |
| 618 | BC | [RegistrationSummary — registration summary](sessions/618-registration-summary-ui.md) | — | done |  |  |
| 619 | BC | [RegistrationErrorState — registration error state](sessions/619-registration-error-state-ui.md) | — | done |  |  |
| 620 | BC | [TicketSelector — ticket selector](sessions/620-ticket-selector-ui.md) | 607,613 | done |  |  |
| 621 | BC | [RegistrationForm — registration form](sessions/621-registration-form-ui.md) | 614,615,616,617,618,619,620 | done |  |  |
| 622 | BC | [RegistrationPage — registration page](sessions/622-registration-page-ui.md) | 621 | done |  |  |
| 623 | BC | [OrderLineItem — order line item](sessions/623-order-line-item-ui.md) | — | done |  |  |
| 624 | BC | [FeeBreakdown — fee breakdown](sessions/624-fee-breakdown-ui.md) | — | done |  |  |
| 625 | BC | [DiscountCodeInput — discount code input](sessions/625-discount-code-input-ui.md) | — | done |  |  |
| 626 | BC | [FinalPriceSummary — final price summary](sessions/626-final-price-summary-ui.md) | — | done |  |  |
| 627 | BC | [OrderSummary — order summary](sessions/627-order-summary-ui.md) | 623,624,625,626 | done |  |  |
| 628 | BC | [PaymentMethodPanel — payment method panel](sessions/628-payment-method-panel-ui.md) | — | done |  |  |
| 629 | BC | [CheckoutActionBar — checkout action bar](sessions/629-checkout-action-bar-ui.md) | — | done |  |  |
| 630 | BC | [CheckoutProcessingState — checkout processing state](sessions/630-checkout-processing-state-ui.md) | — | done |  |  |
| 631 | BC | [CheckoutFailureState — checkout failure state](sessions/631-checkout-failure-state-ui.md) | — | done |  |  |
| 632 | BC | [CheckoutPage — checkout page](sessions/632-checkout-page-ui.md) | 627,628,629,630,631 | done |  |  |
| 633 | BC | [TicketStatusBadge — ticket status badge](sessions/633-ticket-status-badge-ui.md) | — | done |  |  |
| 634 | BC | [TicketDetails — ticket details](sessions/634-ticket-details-ui.md) | — | done |  |  |
| 635 | BC | [TicketQRCode — ticket QR code](sessions/635-ticket-qr-code-ui.md) | — | done |  |  |
| 636 | BC | [TicketDeliveryStatus — ticket delivery status](sessions/636-ticket-delivery-status-ui.md) | — | done |  |  |
| 637 | BC | [TicketDownloadAction — ticket download action](sessions/637-ticket-download-action-ui.md) | — | done |  |  |
| 638 | BC | [TicketCard — ticket card](sessions/638-ticket-card-ui.md) | 633,634,635,636,637 | done |  |  |
| 639 | BC | [TicketCollection — ticket collection](sessions/639-ticket-collection-ui.md) | 638 | done |  |  |
| 640 | BC | [RegistrationSuccessPage — registration success page](sessions/640-registration-success-page-ui.md) | 639 | done |  |  |
| 641 | BC | [AttendeeSearch — attendee search](sessions/641-attendee-search-ui.md) | — | done |  |  |
| 642 | BC | [AttendeeFilters — attendee filters](sessions/642-attendee-filters-ui.md) | — | done |  |  |
| 643 | BC | [AttendeeStatusBadge — attendee status badge](sessions/643-attendee-status-badge-ui.md) | — | done |  |  |
| 644 | BC | [AttendanceSummary — attendance summary](sessions/644-attendance-summary-ui.md) | — | done |  |  |
| 645 | BC | [GuestListExportAction — guest list export action](sessions/645-guest-list-export-action-ui.md) | — | done |  |  |
| 646 | BC | [ManualGuestEntry — manual guest entry](sessions/646-manual-guest-entry-ui.md) | — | done |  |  |
| 647 | BC | [AttendeeRow — attendee row](sessions/647-attendee-row-ui.md) | 643 | done |  |  |
| 648 | BC | [AttendeeTable — attendee table](sessions/648-attendee-table-ui.md) | 641,642,647 | done |  |  |
| 649 | BC | [AttendeeDetailDrawer — attendee detail drawer](sessions/649-attendee-detail-drawer-ui.md) | — | done |  |  |
| 650 | BC | [GuestListPanel — guest list panel](sessions/650-guest-list-panel-ui.md) | 644,645,646,648,649 | done |  |  |
| 651 | BC | [QRScannerPanel — QR scanner panel](sessions/651-qr-scanner-panel-ui.md) | — | done |  |  |
| 652 | BC | [CheckInDashboard — check-in dashboard](sessions/652-checkin-dashboard-ui.md) | 650,651 | done |  |  |
## Phase 3 — Growth Engine UI Sessions

| 692 | P3-UI | [PromoterProgramOverview — promoter program overview](sessions/692-promoter-program-overview.md) | — | done |  |  |
| 693 | P3-UI | [PromoterDirectory — promoter directory](sessions/693-promoter-directory.md) | — | done |  |  |
| 694 | P3-UI | [PromoterProfileCard — promoter profile card](sessions/694-promoter-profile-card.md) | — | done |  |  |
| 695 | P3-UI | [PromoterInviteDialog — promoter invite dialog](sessions/695-promoter-invite-dialog.md) | — | done |  |  |
| 696 | P3-UI | [PromoterApplicationForm — promoter application form](sessions/696-promoter-application-form.md) | — | done |  |  |
| 697 | P3-UI | [PromoterStatusBadge — promoter status badge](sessions/697-promoter-status-badge.md) | — | done |  |  |
| 698 | P3-UI | [PromoterAssignmentPanel — promoter assignment panel](sessions/698-promoter-assignment-panel.md) | 693,694 | done |  |  |
| 699 | P3-UI | [PromoterEventAccessSettings — promoter event access settings](sessions/699-promoter-event-access-settings.md) | — | done |  |  |
| 700 | P3-UI | [PromoterActivityFeed — promoter activity feed](sessions/700-promoter-activity-feed.md) | — | done |  |  |
| 701 | P3-UI | [PromoterPerformanceSummary — promoter performance summary](sessions/701-promoter-performance-summary.md) | — | done |  |  |
| 702 | P3-UI | [ReferralLinkGenerator — referral link generator](sessions/702-referral-link-generator.md) | — | done |  |  |
| 703 | P3-UI | [ReferralLinkCard — referral link card](sessions/703-referral-link-card.md) | — | done |  |  |
| 704 | P3-UI | [ReferralCodeManager — referral code manager](sessions/704-referral-code-manager.md) | — | done |  |  |
| 705 | P3-UI | [ReferralLinkShareSheet — referral link share sheet](sessions/705-referral-link-share-sheet.md) | — | done |  |  |
| 706 | P3-UI | [AttributionSourceBadge — attribution source badge](sessions/706-attribution-source-badge.md) | — | done |  |  |
| 707 | P3-UI | [ReferralClickStats — referral click stats](sessions/707-referral-click-stats.md) | — | done |  |  |
| 708 | P3-UI | [ReferralConversionFunnel — referral conversion funnel](sessions/708-referral-conversion-funnel.md) | — | done |  |  |
| 709 | P3-UI | [SalesAttributionTable — sales attribution table](sessions/709-sales-attribution-table.md) | — | done |  |  |
| 710 | P3-UI | [AttributionBreakdown — attribution breakdown](sessions/710-attribution-breakdown.md) | — | done |  |  |
| 711 | P3-UI | [AttributionFilters — attribution filters](sessions/711-attribution-filters.md) | — | done |  |  |
| 712 | P3-UI | [CommissionRuleCard — commission rule card](sessions/712-commission-rule-card.md) | — | done |  |  |
| 713 | P3-UI | [CommissionRuleForm — commission rule form](sessions/713-commission-rule-form.md) | — | done |  |  |
| 714 | P3-UI | [CommissionPreview — commission preview](sessions/714-commission-preview.md) | — | done |  |  |
| 715 | P3-UI | [CommissionBreakdown — commission breakdown](sessions/715-commission-breakdown.md) | — | done |  |  |
| 716 | P3-UI | [CommissionLedger — commission ledger](sessions/716-commission-ledger.md) | — | done |  |  |
| 717 | P3-UI | [CommissionStatusBadge — commission status badge](sessions/717-commission-status-badge.md) | — | done |  |  |
| 718 | P3-UI | [CommissionDetailDrawer — commission detail drawer](sessions/718-commission-detail-drawer.md) | — | done |  |  |
| 719 | P3-UI | [CommissionDisputePanel — commission dispute panel](sessions/719-commission-dispute-panel.md) | — | done |  |  |
| 720 | P3-UI | [PromoterEarningsSummary — promoter earnings summary](sessions/720-promoter-earnings-summary.md) | — | done |  |  |
| 721 | P3-UI | [CommissionExportAction — commission export action](sessions/721-commission-export-action.md) | — | done |  |  |
| 722 | P3-UI | [AudienceOverview — audience overview](sessions/722-audience-overview.md) | — | done |  |  |
| 723 | P3-UI | [ContactTable — contact table](sessions/723-contact-table.md) | — | done |  |  |
| 724 | P3-UI | [ContactProfileDrawer — contact profile drawer](sessions/724-contact-profile-drawer.md) | — | done |  |  |
| 725 | P3-UI | [AudienceSearch — audience search](sessions/725-audience-search.md) | — | done |  |  |
| 726 | P3-UI | [AudienceFilters — audience filters](sessions/726-audience-filters.md) | — | done |  |  |
| 727 | P3-UI | [AudienceSegmentBuilder — audience segment builder](sessions/727-audience-segment-builder.md) | 728 | done |  |  |
| 728 | P3-UI | [SegmentRuleEditor — segment rule editor](sessions/728-segment-rule-editor.md) | — | done |  |  |
| 729 | P3-UI | [AudienceTagManager — audience tag manager](sessions/729-audience-tag-manager.md) | — | done |  |  |
| 730 | P3-UI | [ConsentStatusBadge — consent status badge](sessions/730-consent-status-badge.md) | — | done |  |  |
| 731 | P3-UI | [ContactImportReview — contact import review](sessions/731-contact-import-review.md) | — | done |  |  |
| 732 | P3-UI | [CampaignList — campaign list](sessions/732-campaign-list.md) | — | done |  |  |
| 733 | P3-UI | [CampaignComposer — campaign composer](sessions/733-campaign-composer.md) | 734,735,736,737,738,739,740 | todo |  |  |
| 734 | P3-UI | [CampaignAudienceSelector — campaign audience selector](sessions/734-campaign-audience-selector.md) | 726,730 | todo |  |  |
| 735 | P3-UI | [CampaignTemplateGallery — campaign template gallery](sessions/735-campaign-template-gallery.md) | — | done |  |  |
| 736 | P3-UI | [EmailContentEditor — email content editor](sessions/736-email-content-editor.md) | — | done |  |  |
| 737 | P3-UI | [SMSMessageEditor — sms message editor](sessions/737-sms-message-editor.md) | — | done |  |  |
| 738 | P3-UI | [CampaignPreview — campaign preview](sessions/738-campaign-preview.md) | 736,737 | done |  |  |
| 739 | P3-UI | [CampaignSchedulePanel — campaign schedule panel](sessions/739-campaign-schedule-panel.md) | — | done |  |  |
| 740 | P3-UI | [CampaignSendConfirmationDialog — campaign send confirmation dialog](sessions/740-campaign-send-confirmation-dialog.md) | 738,739 | done |  |  |
| 741 | P3-UI | [CampaignStatusPanel — campaign status panel](sessions/741-campaign-status-panel.md) | — | done |  |  |
| 742 | P3-UI | [GrowthOverviewDashboard — growth overview dashboard](sessions/742-growth-overview-dashboard.md) | 743,744,745,746,747,748,749,750 | todo |  |  |
| 743 | P3-UI | [CampaignPerformanceCard — campaign performance card](sessions/743-campaign-performance-card.md) | — | done |  |  |
| 744 | P3-UI | [EmailEngagementSummary — email engagement summary](sessions/744-email-engagement-summary.md) | — | done |  |  |
| 745 | P3-UI | [SMSPerformanceSummary — sms performance summary](sessions/745-sms-performance-summary.md) | — | done |  |  |
| 746 | P3-UI | [AudienceGrowthChart — audience growth chart](sessions/746-audience-growth-chart.md) | — | done |  |  |
| 747 | P3-UI | [PromoterLeaderboard — promoter leaderboard](sessions/747-promoter-leaderboard.md) | — | done |  |  |
| 748 | P3-UI | [EventAcquisitionBreakdown — event acquisition breakdown](sessions/748-event-acquisition-breakdown.md) | — | done |  |  |
| 749 | P3-UI | [RepeatAttendeeMetrics — repeat attendee metrics](sessions/749-repeat-attendee-metrics.md) | — | done |  |  |
| 750 | P3-UI | [ConversionPerformanceChart — conversion performance chart](sessions/750-conversion-performance-chart.md) | — | done |  |  |
| 751 | P3-UI | [GrowthReportExport — growth report export](sessions/751-growth-report-export.md) | — | done |  |  |

---

### P3-IR — Integration Readiness (imported from IR-50 small-AI pack)

Imported from `SalsaSegura_IR_50_Small_AI_Prompts.md` (IR = Integration Readiness), renumbered IR-001→752 … IR-050→801 so `plan:next` can dispatch them. Waves 0–6 cover submission reliability, location entry, drafts, geographic auditability, recurring schedules, RSVP/capacity/checkout, promoter/audience/campaign operations, and a staging-readiness gate. Each row's playbook is `sessions/<id>-<slug>.md` and carries the source prompt as its task contract. Owner-gated rows (769 map provider, 786 QR dependency, 789 payment provider, 795 commission policy, 800 messaging provider) carry `execution_hold: "held"` in `backlog.yaml` until the named decision lands.

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 752 | P3-IR | [Reconcile the session log against the current repository](sessions/752-reconcile-session-log.md) | — | todo | | |
| 753 | P3-IR | [Resolve the duplicate “Your info” submission access regression](sessions/753-duplicate-your-info-submission-access.md) | 752 | todo | | |
| 754 | P3-IR | [Diagnose the five publish-acknowledgement test failures](sessions/754-publish-acknowledgement-test-failures.md) | 752 | todo | | |
| 755 | P3-IR | [Wire AddressAutocomplete into event submission](sessions/755-address-autocomplete-event-submission.md) | 752 | todo | | |
| 756 | P3-IR | [Wire AddressAutocomplete into venue forms](sessions/756-address-autocomplete-venue-forms.md) | 752 | todo | | |
| 757 | P3-IR | [Wire AddressAutocomplete into school forms](sessions/757-address-autocomplete-school-forms.md) | 752 | todo | | |
| 758 | P3-IR | [Add durable unresolved-location recovery persistence](sessions/758-unresolved-location-recovery-persistence.md) | 752 | todo | | |
| 759 | P3-IR | [Connect unresolved-location recovery to the admin geography page](sessions/759-unresolved-location-recovery-admin-geography.md) | 758 | todo | | |
| 760 | P3-IR | [Persist explainable metro assignments](sessions/760-explainable-metro-assignments.md) | 752 | todo | | |
| 761 | P3-IR | [Surface metro assignment explanations to authorized admins](sessions/761-metro-assignment-explanations-admin.md) | 760 | todo | | |
| 762 | P3-IR | [Wire geographic suggestions into the actual search experience](sessions/762-geographic-suggestions-search.md) | 752 | todo | | |
| 763 | P3-IR | [Persist and consume overlapping discovery regions](sessions/763-overlapping-discovery-regions.md) | 752 | todo | | |
| 764 | P3-IR | [Add safe deployment scheduling for geographic integrity checks](sessions/764-geographic-integrity-deployment-scheduling.md) | 752 | todo | | |
| 765 | P3-IR | [Instrument geographic operations at runtime](sessions/765-geographic-operations-instrumentation.md) | 752 | todo | | |
| 766 | P3-IR | [Preserve public redirects after a geographic rename](sessions/766-geographic-rename-public-redirects.md) | 752 | todo | | |
| 767 | P3-IR | [Expose safe geographic reconciliation in admin tools](sessions/767-geographic-reconciliation-admin-tools.md) | 752 | todo | | |
| 768 | P3-IR | [Choose a map/tiles approach: technical decision memo](sessions/768-map-tiles-technical-decision.md) | — | todo | | |
| 769 | P3-IR | [Implement the privacy-safe geographic discovery map](sessions/769-privacy-safe-geographic-discovery-map.md) | 768 | todo | | |
| 770 | P3-IR | [Wire autosave and visible saving states into event submission](sessions/770-autosave-event-submission.md) | 752 | todo | | |
| 771 | P3-IR | [Add a visible recovered-draft banner and dismissal flow](sessions/771-recovered-draft-banner-dismissal.md) | 770 | todo | | |
| 772 | P3-IR | [Apply safe autosave to organizer event editing](sessions/772-autosave-organizer-event-editing.md) | 770 | todo | | |
| 773 | P3-IR | [Add weekly recurrence controls to the event series form](sessions/773-weekly-recurrence-controls.md) | 752 | todo | | |
| 774 | P3-IR | [Add monthly nth-weekday recurrence controls](sessions/774-monthly-nth-weekday-recurrence.md) | 773 | todo | | |
| 775 | P3-IR | [Persist per-occurrence skip and move exceptions](sessions/775-per-occurrence-skip-move-exceptions.md) | 752 | todo | | |
| 776 | P3-IR | [Add occurrence-versus-future edit scope confirmation](sessions/776-occurrence-versus-future-edit-scope.md) | 775 | todo | | |
| 777 | P3-IR | [Complete room, stage and space editing controls](sessions/777-room-stage-space-editing.md) | 752 | todo | | |
| 778 | P3-IR | [Mount ScheduleTimeline on the organizer event page](sessions/778-schedule-timeline-organizer-event-page.md) | 777 | todo | | |
| 779 | P3-IR | [Mount PublicSchedule on event detail pages](sessions/779-public-schedule-event-detail.md) | 778 | todo | | |
| 780 | P3-IR | [Prove the recurring schedule journey end to end](sessions/780-recurring-schedule-journey-verification.md) | 773, 774, 775, 776, 777, 778, 779 | todo | | |
| 781 | P3-IR | [Make emailed registration cancellation links work](sessions/781-registration-cancellation-links.md) | 752 | todo | | |
| 782 | P3-IR | [Build organizer registration-question management UI](sessions/782-organizer-registration-question-ui.md) | 752 | todo | | |
| 783 | P3-IR | [Add organizer capacity controls](sessions/783-organizer-capacity-controls.md) | 752 | todo | | |
| 784 | P3-IR | [Add per-order quantity limits and inventory holds](sessions/784-per-order-quantity-limits-inventory-holds.md) | 752 | todo | | |
| 785 | P3-IR | [Select a QR decoder dependency: technical decision memo](sessions/785-qr-decoder-decision.md) | — | todo | | |
| 786 | P3-IR | [Implement actual QR scanning after dependency approval](sessions/786-qr-scanning-implementation.md) | 785 | todo | | |
| 787 | P3-IR | [Verify the complete free-RSVP journey](sessions/787-free-rsvp-journey-verification.md) | 781, 782, 783 | todo | | |
| 788 | P3-IR | [Choose an event payment provider: owner decision memo](sessions/788-event-payment-provider-decision.md) | — | todo | | |
| 789 | P3-IR | [Implement paid checkout only with the owner-selected provider](sessions/789-paid-checkout-provider-integration.md) | 788 | todo | | |
| 790 | P3-IR | [Design and implement the promoter data foundation](sessions/790-promoter-data-foundation.md) | 752 | todo | | |
| 791 | P3-IR | [Build promoter repositories and data hooks](sessions/791-promoter-repositories-data-hooks.md) | 790 | todo | | |
| 792 | P3-IR | [Complete promoter invitations, applications and assignment workflows](sessions/792-promoter-invitations-applications-assignments.md) | 791 | todo | | |
| 793 | P3-IR | [Implement referral links and referral-code persistence](sessions/793-referral-links-referral-codes.md) | 790 | todo | | |
| 794 | P3-IR | [Connect attribution metrics to actual referral activity](sessions/794-attribution-metrics-referral-activity.md) | 793 | todo | | |
| 795 | P3-IR | [Implement commission rules, ledger and dispute persistence](sessions/795-commission-rules-ledger-disputes.md) | 790 | todo | | |
| 796 | P3-IR | [Build audience/contact data access with explicit consent boundaries](sessions/796-audience-contact-data-access-consent.md) | 790 | todo | | |
| 797 | P3-IR | [Persist audience segments, filters and tags](sessions/797-audience-segments-filters-tags.md) | 796 | todo | | |
| 798 | P3-IR | [Implement contact import parsing, review and commit](sessions/798-contact-import-review-commit.md) | 796 | todo | | |
| 799 | P3-IR | [Persist campaign templates and campaign content](sessions/799-campaign-templates-content.md) | 796 | todo | | |
| 800 | P3-IR | [Integrate campaign scheduling, sending and delivery status](sessions/800-campaign-scheduling-sending-delivery.md) | 799 | todo | | |
| 801 | P3-IR | [Run the integration acceptance and staging-readiness gate](sessions/801-integration-acceptance-staging-readiness.md) | 752, 753, 754, 755, 756, 757, 758, 759, 760, 762, 764, 765, 770, 771, 772, 773, 775, 776, 777, 778, 779, 780, 781, 782, 783, 784, 786, 787, 788, 789, 790, 791, 792, 793, 796, 798, 800 | todo | | |

---

### P3-IR2 — Integration Readiness v2 (imported IR2 pack, 36 tasks)

Imported from the Integration & Operational Readiness Prompts (v2) pack, renumbered IR2-001→802 … IR2-036→837 after the v1 IR block (752–801). V2 supersedes overlapping v1 rows where the updated audit marks items complete or rescopes them (unresolved-location queue, recurrence/schedule mounting, submission test failures are complete in v2 — do not rebuild); v1 rows remain until parked by the owner. Owner-gated rows: 817 (QR decoder dependency approval), 832 (campaign delivery provider) carry `execution_hold: "held"` in `backlog.yaml`. 808/833/835 are decision-preparation/runbook tasks only — they do not authorize activation, deployment, or provider selection.

| # | Phase / stage | Session | Needs | Status | Model | Date |
|---|---|---|---|---|---|---|
| 802 | P3-IR2 | [Reconcile the backlog against the current repository](sessions/802-reconcile-backlog-baseline.md) | — | done |  |  |
| 803 | P3-IR2 | [Wire AddressAutocomplete into event submission](sessions/803-address-autocomplete-event-submission.md) | 802 | done |  |  |
| 804 | P3-IR2 | [Wire AddressAutocomplete into school and venue location forms](sessions/804-address-autocomplete-school-venue-forms.md) | 802, 803 | todo | | |
| 805 | P3-IR2 | [Connect geographic suggestions to `/discover`](sessions/805-geographic-suggestions-discover.md) | 802 | todo | | |
| 806 | P3-IR2 | [Apply discovery-region membership to geographic queries](sessions/806-discovery-region-membership-queries.md) | 805 | todo | | |
| 807 | P3-IR2 | [Persist and display geographic assignment explanations](sessions/807-geographic-assignment-explanations.md) | 802 | todo | | |
| 808 | P3-IR2 | [Prepare geographic monitoring activation evidence (owner gate)](sessions/808-geographic-monitoring-activation-evidence.md) | 802 | todo | | |
| 809 | P3-IR2 | [Integrate the reusable autosave hook with event drafts](sessions/809-autosave-hook-event-drafts.md) | 802 | todo | | |
| 810 | P3-IR2 | [Mount truthful AutosaveStatus in the submission experience](sessions/810-autosave-status-submission.md) | 809 | todo | | |
| 811 | P3-IR2 | [Expose recovered-draft banner and dismissal](sessions/811-recovered-draft-banner.md) | 809 | todo | | |
| 812 | P3-IR2 | [Map the existing artist RSVP contract before changing it](sessions/812-map-artist-rsvp-contract.md) | 802 | todo | | |
| 813 | P3-IR2 | [Define and persist artist RSVP question answers](sessions/813-artist-rsvp-question-answers.md) | 812 | todo | | |
| 814 | P3-IR2 | [Add artist RSVP question management and guest form UI](sessions/814-artist-rsvp-question-ui.md) | 813 | todo | | |
| 815 | P3-IR2 | [Verify and close artist RSVP cancellation/capacity/waitlist gaps](sessions/815-artist-rsvp-cancellation-capacity-verification.md) | 812, 813, 814 | todo | | |
| 816 | P3-IR2 | [Evaluate QR decoder options against the repository](sessions/816-qr-decoder-evaluation.md) | 802 | todo | | |
| 817 | P3-IR2 | [Implement camera decode lifecycle in QRScannerPanel](sessions/817-qr-camera-decode-lifecycle.md) | 816 | todo | | |
| 818 | P3-IR2 | [Connect decoded QR payloads to trusted ticket lookup and check-in](sessions/818-qr-trusted-check-in.md) | 817 | todo | | |
| 819 | P3-IR2 | [Design the promoter data contract and schema plan](sessions/819-promoter-data-contract-design.md) | 802 | todo | | |
| 820 | P3-IR2 | [Implement promoter schema, RLS, and audit foundation](sessions/820-promoter-schema-rls-audit.md) | 819 | todo | | |
| 821 | P3-IR2 | [Add promoter repository and typed service layer](sessions/821-promoter-repository-service-layer.md) | 820 | todo | | |
| 822 | P3-IR2 | [Connect promoter directory, profile, applications, and invitations](sessions/822-promoter-directory-applications-invitations.md) | 821 | todo | | |
| 823 | P3-IR2 | [Connect promoter assignments, event access, and activity feed](sessions/823-promoter-assignments-access-activity.md) | 821 | todo | | |
| 824 | P3-IR2 | [Implement referral links, codes, and click attribution persistence](sessions/824-referral-links-click-attribution.md) | 820, 821 | todo | | |
| 825 | P3-IR2 | [Connect promoter attribution and performance reporting](sessions/825-promoter-attribution-reporting.md) | 824 | todo | | |
| 826 | P3-IR2 | [Connect commission rules, ledger, and dispute records](sessions/826-commission-rules-ledger-disputes.md) | 820, 825 | todo | | |
| 827 | P3-IR2 | [Define consent and audience data contracts](sessions/827-consent-audience-data-contracts.md) | 802, 819 | todo | | |
| 828 | P3-IR2 | [Implement audience/contact persistence and consent enforcement](sessions/828-audience-contact-persistence-consent.md) | 820, 827 | todo | | |
| 829 | P3-IR2 | [Connect audience search, filters, segments, tags, and contact views](sessions/829-audience-search-segments-tags.md) | 828 | todo | | |
| 830 | P3-IR2 | [Build a safe contact import preview-and-commit pipeline](sessions/830-contact-import-preview-commit.md) | 828, 829 | todo | | |
| 831 | P3-IR2 | [Implement campaign persistence and scheduling lifecycle](sessions/831-campaign-persistence-scheduling.md) | 828, 829 | todo | | |
| 832 | P3-IR2 | [Build provider-neutral campaign delivery, suppression, and delivery reporting](sessions/832-campaign-delivery-suppression-reporting.md) | 831 | todo | | |
| 833 | P3-IR2 | [Prepare payment-provider decision brief (owner gate)](sessions/833-payment-provider-decision-brief.md) | 802 | todo | | |
| 834 | P3-IR2 | [Create payment integration readiness boundary](sessions/834-payment-integration-readiness-boundary.md) | 833 | todo | | |
| 835 | P3-IR2 | [Prepare monitoring instrumentation and scheduler runbook](sessions/835-monitoring-runbook.md) | 808 | todo | | |
| 836 | P3-IR2 | [Full signed-in integration walkthrough and acceptance matrix](sessions/836-signed-in-integration-walkthrough.md) | 802, 803, 804, 805, 806, 807, 809, 810, 811, 812, 813, 814, 815, 816, 818, 819, 820, 821, 822, 823, 824, 825, 826, 827, 828, 829, 830, 831, 834 | todo | | |
| 837 | P3-IR2 | [Final regression, security, and release-readiness review](sessions/837-final-regression-release-readiness.md) | 836 | todo | | |
