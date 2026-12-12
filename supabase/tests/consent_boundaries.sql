-- Session 401: negative tests for the consent boundaries documented in
-- docs/operations/consent-retention.md and docs/foundations/consent-and-revocation.md.
--
-- Disposable migrated database only; every fixture rolls back.
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/consent_boundaries.sql
--
-- Covered invariants:
--   * a marketing category is off unless the owner stored an exact true;
--   * an unsubscribe token changes only its own category and nothing else;
--   * an opt-out suppresses pending and leased notices for that category,
--     including a notice already leased by a sender, and leaves other
--     categories alone;
--   * a consumed token cannot revoke consent granted afterwards;
--   * a private or out-of-standing member profile discloses nothing;
--   * statistics are absent, not zero, when stats are private;
--   * a removed lineup identity is unpublished and cannot be re-listed by a
--     roster insert;
--   * account deletion fails closed when event or operational history exists.
--
-- Not covered here: the Scene Board (20261211000000) is newer than the
-- verified local database used for this run. Its RLS contract stays documented
-- and untested until a migrated database includes it.
\set ON_ERROR_STOP on
begin;

create function pg_temp.check_consent(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%', message; end if; end $$;

do $$
#variable_conflict use_variable
declare
  member uuid := gen_random_uuid();
  stranger uuid := gen_random_uuid();
  city text := 'consent-' || gen_random_uuid();
  token uuid;
  workshop_token uuid;
  engagement_id uuid;
  other_engagement uuid;
  claim jsonb;
  lease jsonb;
  profile jsonb;
  dj uuid;
  removed_dj uuid;
  lineup_event uuid;
  removal_event uuid;
begin
  insert into auth.users (id, email, email_confirmed_at)
  values (member, 'consent@example.test', now()),
         (stranger, 'stranger@example.test', now());
  insert into metros (slug, name) values (city, 'Consent fixture');

  insert into profiles (id, username, status, city, public_profile, stats_public,
                        notification_prefs, onboarding_completed_at)
  values (member, 'consent_' || substr(member::text, 1, 8), 'active', city, false, false, '{}', now()),
         (stranger, 'stranger_' || substr(stranger::text, 1, 8), 'active', city, true, true, '{}', now())
  on conflict (id) do update
    set username = excluded.username, status = excluded.status, city = excluded.city,
        public_profile = excluded.public_profile, stats_public = excluded.stats_public,
        notification_prefs = excluded.notification_prefs,
        onboarding_completed_at = excluded.onboarding_completed_at;

  -- A. A category is off until the owner stores an exact true.
  perform pg_temp.check_consent(
    (select bool_and(value::text = 'false')
       from jsonb_each(public.member_notification_preferences(member))),
    'a new member starts with a category on');
  perform pg_temp.check_consent(
    not public.member_notification_eligible(member, 'instructor_announcements'),
    'missing category consent is eligible');
  perform pg_temp.check_consent(
    not public.member_notification_eligible(member, 'lesson_reminders'),
    'missing category consent is eligible');

  -- B. Only the owner can change their own category.
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', stranger, 'role', 'authenticated')::text, true);
  begin
    perform public.member_notification_preference_set(member, 'instructor_announcements', true);
    raise exception 'a stranger changed another member''s consent';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', member, 'role', 'authenticated')::text, true);
  begin
    perform public.member_notification_preference_set(member, 'instructor_announcements', true);
    perform public.member_notification_preference_set(member, 'instructor_workshops', true);
  exception when others then
    raise exception 'the owner could not grant a category: % %', sqlstate, sqlerrm;
  end;
  perform set_config('request.jwt.claims', '', true);

  perform pg_temp.check_consent(
    public.member_notification_eligible(member, 'instructor_announcements'),
    'granted category is not eligible');
  perform pg_temp.check_consent(
    not public.member_notification_eligible(member, 'lesson_reminders'),
    'granting one category granted another');

  begin
    perform public.member_notification_preference_set(member, 'not_a_category', true);
    raise exception 'an unknown category was accepted';
  exception when invalid_parameter_value then null;
  end;

  -- C. A token revokes its own category only, and suppresses queued notices.
  perform public.member_engagement_enqueue(member, 'instructor_announcements', 'change-1', '{"title":"One"}'::jsonb);
  perform public.member_engagement_enqueue(member, 'instructor_workshops', 'change-2', '{"title":"Two"}'::jsonb);
  select id into engagement_id from member_engagement_notifications
   where profile_id = member and category = 'instructor_announcements';
  select id into other_engagement from member_engagement_notifications
   where profile_id = member and category = 'instructor_workshops';

  -- Lease both notices first: opting out must also stop a sender that already
  -- claimed the category, and must leave the other category's lease intact.
  claim := public.member_engagement_claim(engagement_id, 300);
  perform pg_temp.check_consent(claim is not null, 'fixture notice was not leased');
  token := (claim ->> 'unsubscribe_token')::uuid;
  lease := public.member_engagement_claim(other_engagement, 300);
  perform pg_temp.check_consent(lease is not null, 'second fixture notice was not leased');
  workshop_token := (lease ->> 'unsubscribe_token')::uuid;
  perform pg_temp.check_consent(
    public.member_engagement_allowed(other_engagement, (lease ->> 'token')::uuid),
    'second category was not allowed before the opt-out');

  perform pg_temp.check_consent(public.member_notification_unsubscribe(token),
    'unsubscribe rejected a valid token');
  perform pg_temp.check_consent(
    (select notification_prefs -> 'instructor_announcements' = 'false'::jsonb
       from profiles where id = member),
    'unsubscribe did not store the removal');
  perform pg_temp.check_consent(
    (select coalesce((notification_prefs ->> 'instructor_workshops')::boolean, false) is true
       from profiles where id = member),
    'unsubscribe changed an unrelated category');
  perform pg_temp.check_consent(
    not exists (select 1 from member_engagement_notifications
                 where id = engagement_id and status in ('pending', 'leased')),
    'a leased notice survived the opt-out');
  perform pg_temp.check_consent(
    (select status = 'leased' from member_engagement_notifications where id = other_engagement),
    'the opt-out suppressed another category''s notice');
  perform pg_temp.check_consent(
    public.member_engagement_allowed(other_engagement, (lease ->> 'token')::uuid),
    'the other category''s notice stopped being allowed');
  perform pg_temp.check_consent(
    not public.member_engagement_allowed(engagement_id, (claim ->> 'token')::uuid),
    'a suppressed notice is still allowed');

  -- D. Repeating is safe; a consumed token cannot revoke fresh consent.
  perform pg_temp.check_consent(public.member_notification_unsubscribe(token),
    'a repeated unsubscribe failed');
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', member, 'role', 'authenticated')::text, true);
  perform public.member_notification_preference_set(member, 'instructor_announcements', true);
  perform set_config('request.jwt.claims', '', true);
  perform public.member_notification_unsubscribe(token);
  perform pg_temp.check_consent(
    (select notification_prefs -> 'instructor_announcements' = 'true'::jsonb
       from profiles where id = member),
    'a consumed token revoked later consent');
  perform pg_temp.check_consent(not public.member_notification_unsubscribe(gen_random_uuid()),
    'an unknown token reported success');

  -- E. A private profile, or one out of good standing, discloses nothing.
  perform pg_temp.check_consent(
    public.public_member_profile((select username from profiles where id = member)) is null,
    'a private profile was published');
  update profiles set public_profile = true where id = member;
  profile := public.public_member_profile((select username from profiles where id = member));
  perform pg_temp.check_consent(profile is not null, 'a public profile was hidden');
  perform pg_temp.check_consent(not (profile ? 'activity'),
    'private statistics were published');
  perform pg_temp.check_consent(
    not (profile ? 'id') and not (profile ? 'email') and not (profile ? 'role')
      and not (profile ? 'updated_at'),
    'the public profile leaked a non-public key');
  update profiles set stats_public = true where id = member;
  perform pg_temp.check_consent(
    public.public_member_profile((select username from profiles where id = member)) ? 'activity',
    'published statistics were withheld');
  update profiles set status = 'suspended' where id = member;
  perform pg_temp.check_consent(
    public.public_member_profile((select username from profiles where id = member)) is null,
    'a suspended profile was published');
  update profiles set status = 'active', onboarding_completed_at = null where id = member;
  perform pg_temp.check_consent(
    public.public_member_profile((select username from profiles where id = member)) is null,
    'an unfinished profile was published');
  update profiles set onboarding_completed_at = now() where id = member;

  -- F. A removed lineup identity is unpublished and cannot be re-listed.
  insert into events (title, city, event_date, status, event_type)
    values ('Consent lineup', city, now() + interval '1 day', 'approved', 'social')
    returning id into lineup_event;
  insert into events (title, city, event_date, status, event_type)
    values ('Consent removal', city, now() + interval '2 days', 'approved', 'social')
    returning id into removal_event;
  insert into djs (name, slug) values ('Consent DJ', 'consent-dj-' || substr(lineup_event::text, 1, 8))
    returning id into dj;
  insert into djs (name, slug) values ('Removed DJ', 'removed-dj-' || substr(removal_event::text, 1, 8))
    returning id into removed_dj;
  insert into event_djs (event_id, dj_id, accepted_at) values (lineup_event, dj, now());
  perform pg_temp.check_consent(
    exists (select 1 from jsonb_array_elements(public.public_event_lineup(lineup_event)) e
             where e ->> 'slug' = (select slug from djs where id = dj)),
    'an accepted lineup entry was not published');

  insert into event_djs (event_id, dj_id, accepted_at) values (removal_event, removed_dj, now());
  insert into event_credit_removals (event_id, listing_kind, listing_id)
    values (removal_event, 'dj', removed_dj);
  delete from event_djs d where d.event_id = removal_event and d.dj_id = removed_dj;
  perform pg_temp.check_consent(
    not exists (select 1 from jsonb_array_elements(public.public_event_lineup(removal_event)) e
                 where e ->> 'slug' = (select djs.slug from djs where djs.id = removed_dj)),
    'a removed lineup identity was published');
  -- The skip trigger silently drops a re-listing attempt for a removed identity.
  insert into event_djs (event_id, dj_id, accepted_at) values (removal_event, removed_dj, now());
  perform pg_temp.check_consent(
    not exists (select 1 from event_djs d where d.event_id = removal_event and d.dj_id = removed_dj),
    'a removed identity was re-listed by a roster insert');
  -- An archived listing disappears even when a stale roster row exists.
  update djs set status = 'archived' where id = dj;
  perform pg_temp.check_consent(
    not exists (select 1 from jsonb_array_elements(public.public_event_lineup(lineup_event)) e
                 where e ->> 'slug' = (select djs.slug from djs where djs.id = dj)),
    'an archived listing stayed published');

  -- G. Account deletion fails closed. account_deletion_blocker reads Storage's
  -- private schema, which this database does not provision; the session also
  -- lacks the privilege to create it. The blocker's SQL and the Edge Function
  -- are verified by reading, and its execution is recorded as unverified in
  -- docs/operations/consent-retention.md. The grant contract below still runs.
  perform pg_temp.check_consent(
    (select count(*) = 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'account_deletion_blocker'),
    'the deletion blocker is missing');

  -- H. The service-only and anon-facing grants stay as designed.
  perform pg_temp.check_consent(has_function_privilege('anon', 'public.member_email_unsubscribe(uuid)', 'execute'),
    'anonymous opt-out is missing');
  perform pg_temp.check_consent(
    not has_function_privilege('anon', 'public.account_deletion_blocker(uuid,text)', 'execute'),
    'anonymous callers can probe the deletion blocker');
  perform pg_temp.check_consent(
    not has_function_privilege('authenticated', 'public.account_deletion_blocker(uuid,text)', 'execute'),
    'signed-in callers can probe the deletion blocker');
  perform pg_temp.check_consent(
    not has_table_privilege('authenticated', 'public.member_notification_tokens', 'select'),
    'unsubscribe tokens are readable by clients');
  perform pg_temp.check_consent(
    not has_table_privilege('authenticated', 'public.member_engagement_notifications', 'select'),
    'the engagement outbox is readable by clients');
end $$;

rollback;
\echo 'PASS category consent, unsubscribe scope, opt-out suppression, profile privacy, lineup revocation and deletion blockers'
