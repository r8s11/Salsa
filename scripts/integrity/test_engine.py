import unittest

import z3

from .engine import classify, parity, search, shadow
from .policies import POLICIES, checks


class FormalChecks(unittest.TestCase):
    def test_discovery_and_strict_artist_scope(self):
        results = {result['id']: result for result in checks()}
        for key in ('public.approved-only', 'public.approved-reachable', 'artist.no-admin-override',
                    'host.matching-membership', 'review.active-privileged-account',
                    'member.quota', 'event.neighborhood-parent', 'event.series-exists',
                    'event.organizer-link-not-suspended', 'time.invalid-explicit-not-skipped',
                    'time.venue-fallback'):
            self.assertEqual(results[key]['outcome'], 'proved_within_model', key)

    def test_sql_unknown_can_admit_borough_without_metro(self):
        result = next(result for result in checks() if result['id'] == 'school.borough-requires-nyc')
        self.assertEqual(result['outcome'], 'counterexample')
        self.assertEqual(result['solver'], 'SAT')
        self.assertTrue(result['witness']['has_borough'])
        self.assertFalse(result['witness']['metro_known'])

    def test_inconsistent_assumptions_do_not_pass(self):
        atom = z3.Bool('test_premise')
        result = search(z3.And(atom, z3.Not(atom)), z3.BoolVal(True), (atom,))
        self.assertEqual((result['solver'], result['outcome']), ('UNSAT', 'contradiction'))

    def test_reports_timeout_separately_from_other_unknowns(self):
        self.assertEqual(classify(z3.unknown, 'timeout'), 'TIMEOUT')
        self.assertEqual(classify(z3.unknown, 'max. resource limit exceeded'), 'UNKNOWN')

    def test_parity_reports_labeled_mismatch_and_missing_evidence(self):
        observations = [
            {'id': 'matching', 'policy': 'public_event', 'facts': {'status': 'approved'}, 'observed': True},
            {'id': 'drift', 'policy': 'public_event', 'facts': {'status': 'draft'}, 'observed': True},
            {'id': 'missing', 'policy': 'public_event', 'facts': {}, 'observed': False},
        ]
        items = parity(POLICIES, observations)
        self.assertEqual([row['outcome'] for row in items], ['match', 'mismatch', 'inconclusive'])
        self.assertIs(items[1]['predicted'], False)
        self.assertIs(items[1]['observed'], True)


class IngestionShadow(unittest.TestCase):
    def test_import_transaction_is_never_inferred_from_record_fields(self):
        rows = shadow({'version': 1, 'rows': [{'id': 'ics-1', 'facts': {
            'channel': 'ics', 'intent': 'pending', 'has_provenance': True,
            'required_fields': True, 'actor_allowed': None, 'end_after_start': False,
        }}]})
        findings = {item['code']: item['status'] for item in rows[0]['findings']}
        self.assertEqual(findings['required_fields'], 'pass')
        self.assertEqual(findings['actor_allowed'], 'inconclusive')
        self.assertEqual(findings['end_after_start'], 'violation')
        self.assertNotIn('reviewed', findings)

    def test_bulk_publish_without_review_is_flagged(self):
        rows = shadow({'version': 1, 'rows': [{'id': 'flyer-1', 'facts': {
            'channel': 'bulk_flyer', 'intent': 'publish', 'reviewed': False,
        }}]})
        self.assertIn('violation', [item['status'] for item in rows[0]['findings'] if item['code'] == 'reviewed'])

    def test_private_or_duplicate_input_is_rejected(self):
        row = {'id': 'row-1', 'facts': {'channel': 'ics', 'intent': 'pending'}}
        with self.assertRaises(ValueError):
            shadow({'version': 1, 'rows': [row, row]})
        with self.assertRaises(ValueError):
            shadow({'version': 1, 'rows': [{**row, 'facts': {**row['facts'], 'email': 'fixture@example.test'}}]})


if __name__ == '__main__':
    unittest.main()
