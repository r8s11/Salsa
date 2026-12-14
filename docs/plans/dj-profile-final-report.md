# DJ profile — final report (Phases 1–4)

Session 30 release review, 2026-12-02. Read-only safety audit plus verification; **no deploy**. Owner decides production rollout from this report.

## Scope

DJ profile Phases 1–4: public soft-retro profile, owner workspace, performances, residencies, booking inquiries, directory (1–3); follows, Top 7, guestbook, reports/blocks, notifications, nostalgic details, metrics/Stats (4). Design contract: `docs/superpowers/specs/2026-12-01-dj-phase4-community-design.md`.

## Migrations

Phases 1–3: `20261017000000_dj_profiles`, `20261201000000_dj_profile_phase1`, `20261201020000_dj_profile_phase2`, `20261201040000_dj_profile_phase3`, `20261201050000_entity_claims_single_owner`, `20261201100000_dj_image_positions`.

Phase 4 (sessions 16–29): `20261201090000_dj_follows`, `20261201110000_dj_blocks`, `20261201120000_dj_top7_followers`, `20261201130000_dj_guestbook`, `20261201140000_dj_guestbook_own_comments`, `20261201150000_content_reports`, `20261201160000_notifications`, `20261201170000_dj_notification_emails`, `20261201180000_followed_dj_nights`, `20261201190000_dj_profile_details`, `20261201200000_dj_metrics`, `20261201210000_dj_stats`.

Edge functions: `dj-booking-inquiry`, `dj-notification-emails`, `dj-profile-photo`.

## RLS and grant review

Method: replayed every migration on a disposable PostgreSQL 17 cluster, then queried the live catalog (`pg_class.relrowsecurity`, `information_schema.role_table_grants`, `pg_proc.prosecdef`/`proconfig`, `information_schema.routine_privileges`).

**Every new Phase-4 table has RLS enabled and zero grants to `anon`, `authenticated`, or `PUBLIC`** — reachable only through SECURITY DEFINER RPCs:

| Table | RLS | Client grants |
|---|---|---|
| dj_follows | on | none |
| dj_blocks | on | none |
| member_dj_blocks | on | none |
| dj_top_friends | on | none |
| dj_guestbook_comments | on | none |
| dj_guestbook_abuse_counters | on | none |
| content_reports | on | none |
| notifications | on | none |
| dj_notification_emails | on | none |
| dj_metric_daily | on | none |
| dj_metric_salt | on | none |
| dj_visit_seen | on | none |
| dj_booking_inquiries | on | none |
| dj_booking_abuse_counters | on | none |
| dj_residencies | on | none |
| dj_processed_photos | on | none |

Pre-existing `djs` and `event_djs` carry client DML grants but are RLS-gated: `djs` write policy `is_admin()`; `event_djs` write `is_admin()`, read `is_moderator()`. Public reads go through projection views/RPCs, not raw tables.

**Functions:** all privileged RPCs are SECURITY DEFINER with `set search_path = public, pg_temp`. Owner-only actions gate on `dj_require_owner` (active profile + active owner membership + active DJ); administrators cannot act as the DJ. Public read RPCs (`public_dj_followers`, `public_dj_guestbook`, `dj_visit_count`, `public_entity_detail`) expose only public-safe fields. Service-only workers (`dj_notification_email_*`, `run_followed_dj_notifications`, `notifications_cleanup`, `dj_booking_inquiry_submit/delivery`) have no client EXECUTE.

Minor note (not a blocker): a few immutable validation helpers (`dj_music_url_is_valid`, `dj_music_links_are_valid`, `dj_social_links_are_valid`, `dj_social_links_normalize`, `dj_text_list`) lack an explicit `search_path`. They are non-SECURITY-DEFINER, run as the caller, and reference only built-ins/regex, so there is no privilege-escalation path; adding `search_path` would be cosmetic hardening.

## Account deletion and archive

FK delete rules verified against design §9:

- Member delete (`auth.users` → `profiles`): `dj_follows`, `dj_guestbook_comments`, `dj_blocks`, `member_dj_blocks`, `notifications` cascade; `content_reports.reporter_id` set null (report kept for admins); `dj_notification_emails` cascade.
- DJ listing delete: `dj_follows`, `dj_blocks`, `member_dj_blocks`, `dj_top_friends`, `dj_guestbook_comments`, `dj_metric_daily`, `dj_visit_seen`, `notifications`, `dj_booking_inquiries`, `dj_residencies`, `dj_processed_photos` cascade.
- Archive vs delete: archiving sets `djs.status` non-active; public RPCs filter `status='active'` so follows/comments/Top 7/metrics are hidden but retained; restoring brings them back. Only hard delete cascades. `event_djs → djs` is RESTRICT, so a DJ with linked events must be unlinked/archived before hard delete (intentional).

## Test results

- **Component/repo (Vitest):** 12 files, **223/223 pass** — DjPhase3, DjContactActions, DjGuestbook, DjMusicPlayer, ReportContent, DjGuestbookPage, DjStatsPage, EntityWorkspaceProfilePage, Header, ProfileEditPage, AccountPage, public_projections.
- **SQL acceptance (replayed cluster):** 9/10 pass — dj_profile_phase2/3, dj_metrics, dj_music_url, dj_notification_emails, dj_notifications, dj_profile_details, dj_stats, followed_dj_nights.
- **Known pre-existing failures (not regressions, left untouched):**
  - `dj_profile_phase1.sql` "Pick #2" — stale fixture expects the old Top7 error; session 18 restricted picks to DJs/venues/following-members and changed the message. Fixture predates the restriction.
  - `EntityPages.test.tsx` "Los Angeles day and time" (×2) and `format.test.ts` (×5) — ICU locale formatting on this machine.
- `npx tsc --noEmit -p tsconfig.json`: 0 errors. ESLint on changed files: 0 warnings.

## Browser walk-through (real dev app, headless WebKit)

Dev DB caught up to the repo (sessions 18, 20–29 applied after a `pg_dump` backup); DJ `dj-test-segura` seeded with owner `owner@salsa.local`, counter on, metrics. Sessions minted via GoTrue admin API. No horizontal overflow at any width.

| Role | 1280 | 390 | Contact actions |
|---|---|---|---|
| Signed out | ✓ | ✓ | Sign in to follow; no Report/Block; counter shown |
| Member (non-owner) | ✓ | ✓ | Follow, Share, Report, Block |
| Owner | ✓ | ✓ | Share, Report only (no self-follow/self-block); Stats page reads |
| Blocked member | ✓ | ✓ | Follow/Block removed (matches signed-out for interactive actions) |

Owner Stats page: 7-day {12,5,3,7}, 30-day {47,5,3,7}, "Tracking since Nov 7, 2026", approximate/capped note; grid 4-across at 1280, 2-across at 390. Public counter "47 visits · unique visitors per day, approximate" at both widths.

## Outstanding issues

1. Stale `dj_profile_phase1.sql` Top7 fixture (above) — update the fixture to the session-18 rule in a follow-up; not a product defect.
2. ICU date-format test failures are environment-specific, not code defects.
3. Validation helpers without `search_path` — cosmetic hardening only.
4. Weekly digest (`send-member-digest`) and `dj-notification-emails` worker are implemented but not deployed/scheduled; followed-DJ nights and opt-in emails go live only when those are activated (separate operational approval).

## Production readiness

Code and schema are verified locally and on dev. **Not deployed.** Before production:

1. Apply Phase-4 migrations to production in order (production currently lags; `schema_migrations` history is incomplete — reconcile per `salsa-devdb-migration-catchup`, backup first).
2. Deploy the frontend only after its migrations are applied (AGENTS.md ordering).
3. Activate email delivery (`dj-notification-emails`, weekly digest) only with separate operational authorization: trusted ingress, verified sender/quota, owned-inbox receipt, provider idempotency, scheduler activation evidence.
4. Push triggers the Azure deploy — push only on the owner's explicit yes.

**Recommendation:** safe to proceed to production rollout once the owner approves the migration apply + deploy sequence. No security blocker found in the RLS/grant, deletion, or role-gating review.
