# Phases (ultra-compressed)

Stale historical snapshot, not an authority or live mirror. Rows and summary can disagree with `backlog.yaml`; use `npm run plan:view` for the current open list. Do not dispatch from this file.

Sessions in `docs/plans/sessions/`. Cur:101-145 Ear:1-100 Arc:A*. Keys:A=fix B=tokens C=DJ-mobile D=admin-iso E=DJ-follow F=guestbook G=notif H=nostalgia I=safety J=usability K=post-auth L=artist-link M=desk N=poster O=post-start P=partner Q=discovery R=sharing S=routine T=import U=rhythm

Run: Work in `/Volumes/SANDISK USB/work/Salsa`. Read `AGENTS.md`, `phases-rules.md`, `sessions/<file>`. Do one session. Update row. Append `Findings.md`.

Start: Org=162(archived) Artist/DJ=137 Pilot=124,102,110 Infra=101(evidence) Constraints:roles/IDs fixed,unknown=absent,accept≠res,filters persist,no rank/fee/pay

Summary: todo=55(38/17/0) in_review=2(2/0/0) blocked=1(1/0/0) done=120(0/96/24) parked=7(4/3/0) total=185(45/116/24)

Gates: 106=exchange-proven 118=missing-evid 169→145 blocks 126→107 save≠marketing inquiry≠lesson 134→114=opt-rev 110→130=rec-only

## Current (101-145)
101|Public roster · **opus/ Sol/ astra**|Show current appointments and school-owned offers|114-public-roster-and-school-offers|124, 102|todo
102|School desks|Manage requests and appointments from both desks|113-school-roster-desk|112|in review|ernie-5.5|2026-12-05
103|Teaching credits|Show upcoming and past teaching events|116-teaching-credits-profile-and-desk|124, 115|todo
104|Trust labels|Distinguish ownership, affiliation and qualifications|125-trust-labels|101, 124|todo
105|Moderation|Report, moderate and dispute reviews before publication|127-reporting-moderation-disputes|107|todo
106|Public reviews · **opus/ Sol/ astra**|Publish eligible reviews and instructor responses|128-publish-reviews-and-responses|105|todo
107|Review eligibility|Require evidence and prevent self-reviews and duplicates|126-review-eligibility-and-proof|118, 104, 145|blocked
108|Private saves · **opus/ Sol/ astra**|Save and unsave instructors privately|120-account-private-saves|106, 124|todo
109|Saved opportunities|Find opportunities from saved instructors|121-saved-opportunities-feed|108, 103|todo
110|Preferences|Respect preferences and unsubscribe for inquiry and engagement alerts|122-preferences-and-inquiry-alerts|106|in review|ernie-5.5|2026-12-05
111|Instructor updates · **opus/ Sol/ astra**|Notify about announcements and availability|123-announcement-and-availability-alerts|109, 110|todo
112|Reminders · **opus/ Sol/ astra**|Remind eligible participants only about confirmed lessons|124-lesson-reminders|110, 115, 111, 113|todo
113|Activity notices|Notify about workshops and affiliation requests|129-workshop-and-affiliation-notifications|109, 110, 102|todo
114|Design only · **opus/ Sol/ astra**|Map ten optional revenue streams without implementing payments|134-future-revenue-architecture|118|todo
115|Metric definitions · **opus/ Sol/ astra**|Define what can be counted and who may see it|130-instructor-metric-dictionary|106|done|openrouter/nvidia/nemotron-3.5-super-vl:free|2026-12-10
116|Discovery counts · **opus/ Sol/ astra**|Count visits, appearances and booking-button interactions|131-anonymous-profile-counters|115, 125|todo
117|Inquiry outcomes|Measure replies, outcomes, saves and requested services|132-inquiry-outcome-aggregates|115, 108|todo
118|Analytics desk|Show privacy-safe instructor and admin aggregates|133-instructor-and-admin-analytics-desk|116, 117|todo
119|Authorization · **opus/ Sol/ astra**|Verify access and isolation across roles and entities|136-private-access-matrix|107, 101, 106, 118|todo
120|Guest privacy · **opus/ Sol/ astra**|Verify guest boundaries and confidential email delivery|137-guest-and-email-privacy|107, 110|todo
121|Retention · **opus/ Sol/ astra**|Reconcile account deletion and approved retention rules|138-deletion-retention|106, 113, 118, 112|todo
122|Audit evidence|Close the moderation and privacy audit|139-moderation-audit|119, 120, 121|todo
123|Migration|Rehearse Roosevelt's in-place profile migration|135-pilot-profile-migration|124, 101|todo
124|Public profile|Render, preview and share the profile|111-public-instructor-profile|108, 119|todo
125|Discovery UI|Search by teaching fit without relaxing filters|109-schools-and-discovery|126, 144|todo
126|Discovery contract|Match teaching fit, confirmed schools and availability|117-teaching-fit-directory-rpc|103, 108, 101|todo
127|Student QA · **opus/ Sol/ astra**|Prove anonymous, guest and signed-in student journeys|140-student-journey-qa|125, 103, 108, 123|todo
128|Staff QA · **opus/ Sol/ astra**|Prove school, instructor, moderator and multi-role journeys|141-staff-journey-qa|122, 127, 109, 111, 112|todo
129|Release rehearsal|Rehearse migration, deployment order and rollback locally|142-deployment-rehearsal|128|todo
130|Release decision|Decide release readiness from observed evidence|110-outcomes-and-release|118, 122, 127, 128, 129|todo
131|B · Design-system conformance · **opus/ Sol/ astra**|Gate smooth scrolling on reduced-motion preference|159-reduced-motion-scroll|71|done|deepseek/v4.1-flash-free|2026-12-08
132|J · Usability · **opus/ Sol/ astra**|Add the site-wide mobile baseline|156-site-wide-mobile-baseline|78|todo
133|N · Poster review|Match public submit flyer review to admin|157-submit-flyer-review|70|todo
134|N · Poster review|Report only extraction fields that changed|158-extraction-filled-feedback|70|todo
135|N · Poster review|Allow an accidental flyer skip to be undone|160-undo-flyer-skip|71|todo
136|N · Poster review|Recover an orphaned flyer after an uncertain save|161-uncertain-flyer-cleanup|72, 155|todo
137|P · Guides and partner growth · *opus/sol or Astra*|Walk from a new account to a shareable Artist or DJ page|164-artist-dj-first-profile-walkthrough|57, 58, 59, 62, 66, 76, 80, 150|todo
138|P · Guides and partner growth · **opus/ Sol/ astra**|Save the DJ first-profile video brief|165-dj-walkthrough-video-brief|137|todo
139|Q · Visit information · **opus/ Sol/ astra**|Scope reliable parking, music mix, peak arrival and venue ratings|166-dance-night-information-design|86, 88|todo
140|Q · Event discovery|Scan upcoming events one row at a time|167-compact-calendar-list|85, 88|todo
141|R · Member value · **opus/ Sol/ astra**|Define what a dancer's account lets them share|168-dancer-profile-design|20, 21, 22, 90|todo
142|Parked|Close unverified rendered states|152-owed-profile-and-workspace-proof|see file|parked
143|Parked|Decide held UI and instruction changes|153-owner-decisions-for-ui-and-instructions|see file|parked
144|Parked|Verify rollout prerequisites before any writes|154-dj-and-instructor-rollout-gates|see file|parked
145|Parked|Collect consented instructor pilot evidence|169-real-instructor-pilot-evidence|see file|parked

## Earlier Done (1-100)
1|A|Local admin organizer-request counts|001-local-admin-organizer-request-counts||done|c-sonnet-5.5|2026-12-01
2|A|Username check ignores your own row|002-username-check-ignores-your-own-row||done|c-sonnet-5.5|2026-12-01
3|A|Metro names on location lines|003-metro-names-on-location-lines||done|c-sonnet-5.5|2026-12-01
4|A|About page description|004-about-page-description||done|c-sonnet-5.5|2026-12-01
5|B|About hero size and disc gradient|005-about-hero-size-and-disc-gradient||done|c-sonnet-5.5|2026-12-01
6|B|Onboarding colors and elevation|006-onboarding-colors-and-elevation||done|c-sonnet-5.5|2026-12-01
7|B|Document the DJ soft-retro exceptions|007-document-the-dj-soft-retro-exceptions||done|qwen3.8|2026-12-01
8|B|Snap public-entity and workspace radii and type|008-snap-public-entity-and-workspace-radii-and-type||done|qwen3.8|2026-12-01
9|C|Larger record picker on touch|009-larger-record-picker-on-touch||done|qwen3.8|2026-12-01
10|C|Taller claim footer links|010-taller-claim-footer-links||done|qwen3.8|2026-12-01
11|C|Turntable first on phones|011-turntable-first-on-phones||done|oai-gpt6.1|2026-12-01
12|C|Details panel for the desktop left column|012-details-panel-for-the-desktop-left-column||done|oai-gpt6.1|2026-12-01
13|C|Steady panel after a booking inquiry|013-steady-panel-after-a-booking-inquiry||done|c-sonnet-5.5|2026-12-01
14|C|Group the DJ workspace profile form|014-group-the-dj-workspace-profile-form||done|c-sonnet-5.5|2026-12-01
15|D|Keep admin resets out of embedded public renderers|015-keep-admin-resets-out-of-embedded-public-rendere||done|c-sonnet-5.5|2026-12-01
16|E|Follow a DJ (database)|016-follow-a-dj-database||done|c-sonnet-5.5|2026-12-01
17|E|Blocks (database)|017-blocks-database||done|c-opus-5.5|2026-12-01
18|E|Top 7 from followers|018-top-7-from-followers||done|c-opus-5.5|2026-12-01
19|E|Contact panel and follow UI|019-contact-panel-and-follow-ui||done|qwen4-max|2026-12-01
20|F|Guestbook database|020-guestbook-database||done|qwen4-max|2026-12-01
21|F|Guestbook UI|021-guestbook-ui||done|qwen4-max|2026-12-01
22|F|Reports and admin queue|022-reports-and-admin-queue||done|oai-gpt6.1|2026-12-01
23|G|Notifications database|023-notifications-database||done|c-opus-5.5|2026-12-01
24|G|Notifications bell|024-notifications-bell||done|c-opus-5.5|2026-12-02
25|G|Email preferences|025-email-preferences||done|c-opus-5.5|2026-12-02
26|G|Followed-DJ upcoming nights|026-followed-dj-upcoming-nights||done|oai-gpt6.2|2026-12-02
27|H|Nostalgic details and badges|027-nostalgic-details-and-badges||done|oai-gpt6.2|2026-12-02
28|H|Metrics tracking|028-metrics-tracking||done|oai-gpt6.2|2026-12-02
29|H|Stats page and visit counter|029-stats-page-and-visit-counter||done|oai-gpt6.2a|2026-12-02
30|I|Safety review and final report|030-safety-review-and-final-report||done|oai-gpt6.2a|2026-12-02
35|A|Profile date and Next up contrast|035-profile-date-and-next-up-contrast||done|c-sonnet-5.5|2026-12-01
36|A|Directories start on the chosen metro|036-directories-start-on-the-chosen-metro||done|c-sonnet-5.5|2026-12-01
37|A|Directory description without city names|037-directory-description-without-city-names||done|c-sonnet-5.5|2026-12-01
38|A|School Full calendar link goes somewhere specific|038-school-full-calendar-link||done|c-sonnet-5.5|2026-12-01
39|A|Focus order matches visual order|039-focus-order-matches-visual-order||done|c-sonnet-5.5|2026-12-01
40|B|Tokens for profile literal colors|040-tokens-for-profile-literal-colors||done|qwen3.8|2026-12-01
41|J|44px directory and profile targets|041-44px-directory-and-profile-targets||done|c-sonnet-5.5|2026-12-01
42|J|Bounded instructor and venue nights|042-bounded-instructor-and-venue-nights||done|c-sonnet-5.5|2026-12-01
43|J|Fewer type choices on Discover|043-fewer-type-choices-on-discover||done|c-sonnet-5.5|2026-12-01
44|C|DJ directory filters on one row|044-dj-directory-filters-on-one-row||done|c-opus-5.5|2026-12-02
45|J|Shorter profile hero on phones|045-shorter-profile-hero-on-phones||done|c-sonnet-5.5|2026-12-01
46|J|Venue profiles use the profile pattern|046-venue-profiles-use-the-profile-pattern||done|c-sonnet-5.5|2026-12-01
47|J|One request for cities with results|047-one-request-for-cities-with-results||done|c-sonnet-5.5|2026-12-01
48|J|Line breaks and kind labels|048-line-breaks-and-kind-labels||done|c-sonnet-5.5|2026-12-01
50|K|Publish a DJ night as any member|050-dj-posting-authority||done|c-opus-5.5|2026-12-02
51|K|Open shared posting from DJ workspace and calendar|051-dj-shared-post||done|c-opus-5.5|2026-12-02
52|K|Delegate event editing explicitly|052-event-editors||done|c-opus-5.5|2026-12-02
53|K|Publish lineup credits and protect removal consent|053-lineup-credits||done|c-opus-5.5|2026-12-02
54|K|Approve requests to join an existing event|054-join-requests||done|oai-gpt6.1|2026-12-02
55|K|Find the existing night before posting|055-dj-match||done|c-opus-5.5|2026-12-02
56|K|Manage invitations and join requests on one night|056-dj-lineup-desk||done|copilot|2026-12-02
57|L|Represent multiple artist specialties|057-artist-specialties||done|copilot|2026-12-02
58|L|Link separate DJ and artist profiles|058-dj-artist-link||done|copilot|2026-12-02
59|L|Add shared posting to entity workspaces|059-entity-posting||done|copilot|2026-12-02
60|L|Unify school classes and calendar occurrences|060-school-series||done|c-sonnet-5.5|2026-12-03
61|L|Edit one class or this and future classes|061-school-edit-scope||done|c-sonnet-5.5|2026-12-03
62|L|Verify shared posting and update user help|062-posting-release||done|c-sonnet-5.5|2026-12-03
63|M|Baseline the first management tasks|063-management-journey-baseline||done|oai-gpt6.2a|2026-12-02
64|M|Make the Host desk task-first|064-host-desk-next-actions||done|oai-gpt6.2a|2026-12-02
65|M|Make listing workspace status and navigation obvious|065-workspace-status-and-navigation||done|copilot|2026-12-02
66|M|Tell applicants what happens after a listing request or claim|066-listing-request-and-claim-next-step||done|c-sonnet-5.5|2026-12-03
67|M|Make the next review action clear in the admin desk|067-admin-review-desk-next-action||done|unrecorded|2026-12-02
68|N|Make poster selection self-explanatory|068-poster-picker-feedback||done|c-opus-5.5|2026-12-02
69|N|Recover from a failed poster upload without redoing the form|069-poster-upload-recovery||done|c-opus-5.5|2026-12-02
70|N|Make poster extraction suggestions easy to verify|070-flyer-suggestions-review||done|c-opus-5.5|2026-12-03
71|N|Make a batch of posters easier to review|071-bulk-flyer-review-flow||done|c-opus-5.5|2026-12-03
72|N|Show exactly what happened to each poster in a batch|072-bulk-flyer-save-outcomes||done|c-opus-5.5|2026-12-03
73|O|Make "Post an event" easier to start|073-choose-a-posting-start||done|c-opus-5.5|2026-12-03
74|O|Make artist workshop requirements clear before publishing|074-artist-workshop-publishing||done|c-opus-5.5|2026-12-03
76|O|Show managers what their listing edits affect|076-workspace-profile-public-preview||done|c-opus-5.5|2026-12-03
77|O|Give saved and published events different next steps|077-publish-result-and-share||done|c-opus-5.5|2026-12-04
78|P|Make help navigable by task instead of job title|078-help-task-finder||done|c-opus-5.5|2026-12-04
81|P|Give dance professionals a clear reason to join|081-partner-invitation-page||done|ernie-5.5|2026-12-03
82|P|Prepare a partner launch kit and validate the join journey|082-partner-launch-kit-and-pilot||done|ernie-5.5|2026-12-03
83|Q|Give beginners a first-night starting point|083-first-night-starter||done|ernie-5.5|2026-12-03
84|Q|Put published weekend picks where locals will find them|084-published-weekend-picks||done|ernie-5.5|2026-12-04
85|Q|Help budget-conscious dancers find free events|085-free-events-entry||done|ernie-5.5|2026-12-04

## Earlier Todo (1-100)
75|O|Distinguish weekly classes from one-off school events|075-school-timetable-and-event-entry|61, 65, 73|todo
79|P|Write a poster-to-listing quickstart|079-organizer-poster-quickstart|69, 72, 77, 78|todo
80|P|Write first-job guides for artists and listing managers|080-managed-listings-quickstarts|66, 74, 75, 76, 78|todo
86|Q|Let visitors check venue access before going|086-venue-visit-access-notes|—|todo
87|Q|Help visitors find a night in a city they are visiting|087-travel-dance-city-start|84|todo
88|R|Give music fans a direct path to live bands and DJs|088-live-music-and-dj-paths|43|todo
89|R|Welcome Spanish-speaking newcomers with a practical quickstart|089-spanish-first-visit-guide|83|todo
90|R|Make it easy to invite a friend to a dance night|090-seen-by-a-friend-sharing|—|todo
91|R|Turn partner flyers into a scannable path for dancers|091-partner-discovery-qr-pilot|82, 84|todo
92|R|Test which paths actually help people find something to attend|092-discovery-acquisition-pilot|83, 84, 85, 86, 87, 88, 89, 90, 91|todo
93|S|Start the day with one short desk sweep|093-daily-desk-sweep|—|todo
94|S|Capture friction where it happens|094-capture-friction-while-working|—|todo
95|S|Check one real user journey during normal work|095-rotating-real-journey-check|93, 94|todo
96|S|Turn everyday signals into one weekly priority|096-weekly-growth-and-friction-review|93, 94|todo
97|S|Close the loop on one small improvement|097-one-small-improvement-trial|95, 96|todo
98|T|Put bulk flyer import files together|098-colocate-bulk-flyer-import|—|todo
99|T|Put public-route build scripts together|099-colocate-public-route-scripts|—|todo
100|U|Build your owner and chair operating rhythm|100-owner-leadership-and-governance|—|todo

## Earlier Parked (1-100)
31|Parked|In-app leave dialog (parked)|031-in-app-leave-dialog||parked
32|Parked|End-to-end DJ photo upload (owed check)|032-end-to-end-dj-photo-upload||parked
49|Parked|Apply DJ migrations to the dev database|049-apply-dj-migrations-to-dev-database||parked

## Archive (A-prefixed)
A101|P1 · Audit|Verify identity, access and reuse|101-instructor-audit|—|done|c-opus-5.5|2026-12-02
A102|P14 · Pilot foundation|Publish a verified teaching offer and usual hours|102-pilot-offer|101|done|c-opus-5.5|2026-12-02
A103|P15 · Discovery foundation|Find the pilot by teaching fit|103-pilot-discovery|102|done|c-opus-5.5|2026-12-02
A104|P13 · Privacy foundation|Store private inquiries and status history|104-inquiry-records|102|done|c-opus-5.5|2026-12-02
A105|P10 · Delivery foundation|Deliver private email links and guest access|105-private-email-links|104|done|oai-gpt6.1|2026-12-02
A106|P15 · Pilot exchange|Complete the first two-way exchange|106-pilot-exchange|103, 105|done|c-opus-5.5|2026-12-02
A107|P13 · Delegation|Assign, transfer and revoke selected inquiries|107-scoped-delegation|106|done|c-opus-5.5|2026-12-04
A108|P14 · Profile foundation|Store and edit the structured professional profile|108-professional-profile|106|done|c-opus-5.5|2026-12-04
A112|P7 · Relationships|Record school relationships and counterpart approval|112-school-instructor-relationships|108|done|gpt6.2|2026-12-05
A115|P8 · Event formats|Represent educational formats on canonical events|115-educational-formats-and-recurrence|106|done|ernie-5.5|2026-12-05
A118|P15 · Pilot evidence|Verify useful inquiries and successful connections|118-verified-usefulness-gate|106, 107|done|c-opus-5.5|2026-12-04
A119|P14 · Profile media|Validate profile uploads and edit media|119-profile-media-upload-and-editor|108|done|c-opus-5.5|2026-12-04
A143|C · DJ profile usability|Restore mobile player order and booking focus|143-dj-profile-action-order|11, 13|done|oai-gpt6.2|2026-12-03
A144|A · Broken behavior|Keep Discover type selection truthful across cities|144-discover-city-type-state|36, 43|done|oai-gpt6.2|2026-12-03
A145|M · Listings Desk|Keep review context while editing entity records|145-admin-entity-edit-controls|63|done|oai-gpt6.2|2026-12-03
A146|A · Broken behavior|Use the event zone for Desk dates|146-desk-event-time-zones|64|done|ernie-5.5|2026-12-05
A147|M · Listings Desk|Free phone space and keep Desk cues legible|147-desk-small-screen-usability|64, 65|done|oai-gpt6.2|2026-12-03
A148|J · Usability|Make account controls usable on phones|148-account-touch-controls|6, 25, 41|done|oai-gpt6.2|2026-12-03
A149|B · Design-system conformance|Align reported type and color deviations with the design system|149-ui-token-conformance|7, 8, 40, 143|done|oai-gpt6.2|2026-12-03
A150|H · DJ sharing|Share a DJ profile with a vinyl-sleeve preview|150-dj-vinyl-share|143|done|oai-gpt6.2|2026-12-03
A151|J · Usability|Keep public chrome clear of content and readable on phones|151-public-chrome-targets|143|done|c-sonnet-5.5|2026-12-03
A155|A · Broken behavior|Make uncertain event saves safe to retry|155-uncertain-event-save-retry|72|done|deepseek-v4.1|2026-12-05
A162|A · Broken behavior|Save the organizer's first poster draft|162-organizer-poster-draft|69, 73|done|oai-gpt6.2|2026-12-05
A163|A · Broken behavior|Show when a lineup credit was removed|163-removed-lineup-status|54, 62|done|oai-gpt6.2|2026-12-05

*2026-12-07*