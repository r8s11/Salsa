"""Executable abstractions of named runtime entry points, not runtime guards."""

from z3 import And, Bool, If, Implies, Not, Or, String

from .engine import Policy, search


def one_of(field, *values):
    return Or(*(field == value for value in values))


status, membership = String('status'), String('membership')
status_domain = one_of(status, 'draft', 'pending', 'approved', 'rejected', 'cancelled', 'archived')
member_domain = one_of(membership, 'none', 'editor', 'manager', 'owner')
signed_in, active_account, admin, moderator = map(Bool, ('signed_in', 'active_account', 'admin', 'moderator'))
claims_domain = And(Implies(Or(admin, moderator), signed_in), Not(And(admin, moderator)))
active_organizer, active_artist, entity_exists, entity_archived = map(
    Bool, ('active_organizer', 'active_artist', 'entity_exists', 'entity_archived'))
owner_manager = one_of(membership, 'owner', 'manager')
signed_active = And(signed_in, active_account)
reviewer = Or(admin, moderator)
can_host_manage = And(signed_active, active_organizer, owner_manager)
has_ack, required_fields = map(Bool, ('has_ack', 'required_fields'))
approvable_submission, taxonomy_valid, owned, confirmed_email, quota_available = map(
    Bool, ('approvable_submission', 'taxonomy_valid', 'owned', 'confirmed_email', 'quota_available'))
self_publish_enabled, registered_intake_open, recurring, payload_valid = map(
    Bool, ('self_publish_enabled', 'registered_intake_open', 'recurring', 'payload_valid'))
sole_admin_demotion, own_profile, target_exists, valid_role = map(
    Bool, ('sole_admin_demotion', 'own_profile', 'target_exists', 'valid_role'))
active_school, has_borough, metro_known, nyc_metro, valid_borough = map(
    Bool, ('active_school', 'has_borough', 'metro_known', 'nyc_metro', 'valid_borough'))
upcoming, metro_active, has_neighborhood, neighborhood_matches_parent = map(
    Bool, ('upcoming', 'metro_active', 'has_neighborhood', 'neighborhood_matches_parent'))
has_series, series_exists, source_imported = map(Bool, ('has_series', 'series_exists', 'source_imported'))
workshop, rsvp_enabled, valid_rsvp_settings, has_organizer, pending_claim = map(
    Bool, ('workshop', 'rsvp_enabled', 'valid_rsvp_settings', 'has_organizer', 'pending_claim'))
organizer_status = String('organizer_status')
sends_new_link = Bool('sends_new_link')
event_zone, series_zone, venue_zone = map(String, ('event_zone', 'series_zone', 'venue_zone'))
metro_zone_known = Bool('metro_zone_known')
zone_domain = And(*(one_of(zone, 'absent', 'invalid', 'valid') for zone in (event_zone, series_zone, venue_zone)))
strict_zone = If(event_zone != 'absent', event_zone == 'valid',
                 If(series_zone != 'absent', series_zone == 'valid',
                    If(venue_zone != 'absent', venue_zone == 'valid', metro_zone_known)))

ARTIST_SQL = '20261114235900_artist_workshop_rsvp.sql'
SUBMISSION_SQL = '20261120120000_registered_event_auto_publish.sql'
WORKSPACE_SQL = '20261008000000_entity_workspaces.sql'
GEOGRAPHY_SQL = '20261119202419_separate_school_metro_borough_from_address_city.sql'
ARTIST_MANAGE = And(signed_active, active_artist, owner_manager)

POLICIES = {
    'public_event': Policy(status == 'approved', ARTIST_SQL + ':public_events', status_domain),
    'active_location': Policy(And(status == 'approved', upcoming, metro_active),
                              '20261031000000_public_active_locations.sql', status_domain),
    'organizer_update': Policy(Or(And(signed_active, admin), can_host_manage),
                               '20260830000001_phase6_host_organizer_access.sql:organizer_update_event',
                               And(claims_domain, member_domain)),
    'organizer_publish': Policy(And(signed_active, active_organizer, Or(admin, owner_manager),
                                    status == 'draft', has_ack, required_fields),
                                ARTIST_SQL + ':organizer_publish_event; 20261109000000_organizer_publish_event.sql',
                                And(claims_domain, member_domain, status_domain)),
    'artist_manage': Policy(ARTIST_MANAGE, ARTIST_SQL + ':artist_event_require', member_domain),
    'artist_publish': Policy(And(ARTIST_MANAGE, status == 'draft', has_ack, Not(has_organizer),
                                 Not(has_series), Not(recurring), Or(Not(workshop), rsvp_enabled),
                                 valid_rsvp_settings), ARTIST_SQL + ':artist_event_publish',
                             And(member_domain, status_domain)),
    'moderator_approve': Policy(And(signed_active, reviewer, approvable_submission, required_fields, taxonomy_valid),
                                SUBMISSION_SQL + ':approve_event_submission (first approval)', claims_domain),
    'member_publish': Policy(And(signed_active, status == 'pending', owned, confirmed_email, quota_available,
                                 self_publish_enabled, registered_intake_open, Not(recurring), payload_valid),
                             SUBMISSION_SQL + ':publish_own_event_submission (first publication)', status_domain),
    'set_platform_role': Policy(And(signed_in, admin, Not(own_profile), target_exists,
                                    valid_role, Not(sole_admin_demotion)),
                                '20260815000000_users_management.sql:admin_set_user_role'),
    'entity_team_change': Policy(And(signed_active, entity_exists,
                                     Or(admin, And(Not(entity_archived), membership == 'owner'))),
                                 WORKSPACE_SQL + ':entity_workspace_require (team owner gate)', member_domain),
    'claim_approve': Policy(And(signed_active, admin, pending_claim),
                            WORKSPACE_SQL + ':admin_review_entity_claim'),
    'school_public': Policy(active_school, GEOGRAPHY_SQL + ':public_schools'),
    # PostgreSQL CHECK admits true and unknown (but not false).
    'school_borough': Policy(Or(Not(has_borough), And(valid_borough, Or(Not(metro_known), nyc_metro))),
                             GEOGRAPHY_SQL + ':schools_borough_in_nyc_check', Implies(nyc_metro, metro_known)),
    'event_neighborhood': Policy(Or(Not(has_neighborhood), neighborhood_matches_parent),
                                  '20261028120200_event_neighborhoods.sql:events_neighborhood_check'),
    'series_reference': Policy(Or(Not(has_series), series_exists),
                                '20260930000000_entity_accessibility.sql:events.series_id foreign key'),
    'organizer_link': Policy(Or(Not(sends_new_link), one_of(organizer_status, 'active', 'needs_review')),
                             '20261120000000_admin_organizer_assignment.sql:events_guard_organizer_status + FK',
                             one_of(organizer_status, 'active', 'needs_review', 'suspended', 'archived', 'missing')),
    'strict_timezone': Policy(strict_zone, 'src/shared/utils/timezone.ts:resolveEventTimeZone', zone_domain),
    'import_insert': Policy(And(signed_in, reviewer, source_imported),
                             '20260914000000_harden_event_source_type_provenance.sql:imported insert only', claims_domain),
}


def checks():
    # Each case searches for a violation of an expectation under a satisfiable scenario.
    cases = (
        ('public.approved-only', 'public_event', status != 'approved', True, 'Keep non-approved rows out of public discovery.'),
        ('public.approved-reachable', 'public_event', status == 'approved', False, 'Keep approved rows discoverable without optional geography.'),
        ('locations.upcoming-active', 'active_location', Or(Not(upcoming), Not(metro_active)), True, 'Limit location inventory to upcoming events in active metros.'),
        ('host.matching-membership', 'organizer_update', And(Not(admin), membership == 'none'), True, 'Check active membership on the target organizer.'),
        ('host.editor-read-only', 'organizer_update', And(Not(admin), membership == 'editor'), True, 'Keep organizer editors view-only.'),
        ('host.manager-reachable', 'organizer_update', And(signed_active, active_organizer, membership == 'manager'), False, 'Allow an active manager of the target organizer to edit.'),
        ('host.publish-draft-with-ack', 'organizer_publish', Or(status != 'draft', Not(has_ack)), True, 'Keep draft and acknowledgement guards on host publication.'),
        ('artist.no-admin-override', 'artist_manage', And(signed_active, membership == 'none'), True, 'Keep artist ownership checks separate from platform and organizer roles.'),
        ('artist.single-date', 'artist_publish', Or(has_series, recurring, has_organizer), True, 'Keep artist publication single-date and artist-owned.'),
        ('artist.workshop-rsvp', 'artist_publish', And(workshop, Not(rsvp_enabled)), True, 'Require website RSVP for artist workshops only.'),
        ('review.active-privileged-account', 'moderator_approve', Or(Not(active_account), Not(reviewer)), True, 'Require a live reviewer role to materialize an approval.'),
        ('member.quota', 'member_publish', Or(Not(quota_available), recurring, Not(owned)), True, 'Reserve member auto-publish for eligible single-event submissions.'),
        ('account.no-self-grant', 'set_platform_role', own_profile, True, 'Keep role changes server-controlled and deny self-changes.'),
        ('account.member-not-admin', 'set_platform_role', Not(admin), True, 'Do not translate entity ownership into platform authority.'),
        ('entity.team-scoped', 'entity_team_change', And(Not(admin), membership != 'owner'), True, 'Require an owner on the listing for team changes.'),
        ('entity.claim-admin', 'claim_approve', Not(admin), True, 'Keep claim approval with active platform admins.'),
        ('school.active-reachable', 'school_public', active_school, False, 'Do not hide active schools based on unrelated geography.'),
        ('school.borough-requires-nyc', 'school_borough', And(has_borough, Not(nyc_metro)), True, 'Review the nullable-metro CHECK and existing data before changing it.'),
        ('event.neighborhood-parent', 'event_neighborhood', And(has_neighborhood, Not(neighborhood_matches_parent)), True, 'Check optional neighborhoods against their actual parent.'),
        ('event.series-exists', 'series_reference', And(has_series, Not(series_exists)), True, 'Keep the series foreign key for explicit links.'),
        ('event.organizer-link-not-suspended', 'organizer_link', And(sends_new_link, one_of(organizer_status, 'suspended', 'archived', 'missing')), True, 'Keep a new organizer link valid; do not reinterpret an unchanged historical link.'),
        ('time.invalid-explicit-not-skipped', 'strict_timezone', And(event_zone == 'absent', series_zone == 'invalid', venue_zone == 'valid'), True, 'Surface an invalid series timezone rather than falling through to the venue.'),
        ('time.venue-fallback', 'strict_timezone', And(event_zone == 'absent', series_zone == 'absent', venue_zone == 'valid'), False, 'Use a valid venue timezone when no event or series timezone is set.'),
        ('import.no-anonymous-write', 'import_insert', Not(signed_in), True, 'Do not grant ordinary public sessions imported-event writes.'),
        ('import.no-member-write', 'import_insert', Not(reviewer), True, 'Use the authorized ingestion lane instead of an ordinary member session.'),
    )
    for rule_id, name, scenario, should_deny, remediation in cases:
        policy = POLICIES[name]
        violation = policy.decision if should_deny else Not(policy.decision)
        yield {'id': rule_id, 'policy': name, 'source': policy.source, 'remediation': remediation,
               **search(And(policy.domain, scenario), violation, policy.fields)}
