"""Bounded proof, observation comparison, and redacted ingestion reports."""

import re
from dataclasses import dataclass

import z3
from z3.z3util import get_vars

MAX_ROWS = 200
ROW_ID = re.compile(r'[a-zA-Z0-9_-]{1,64}')


def classify(result, reason=''):
    if result == z3.sat:
        return 'SAT'
    if result == z3.unsat:
        return 'UNSAT'
    return 'TIMEOUT' if 'timeout' in reason.lower() else 'UNKNOWN'


def search(premise, violation, fields):
    solver = z3.Solver()
    solver.set(timeout=100, rlimit=50_000, random_seed=0)
    solver.add(premise)
    result = solver.check()
    if result == z3.unsat:
        return {'solver': 'UNSAT', 'outcome': 'contradiction'}
    if result == z3.sat:
        solver.add(violation)
        result = solver.check()
        if result == z3.unsat:
            return {'solver': 'UNSAT', 'outcome': 'proved_within_model'}
        if result == z3.sat:
            model = solver.model()
            witness = {}
            for field in fields:
                value = model.eval(field, model_completion=True)
                witness[str(field)] = z3.is_true(value) if z3.is_bool(value) else value.as_string()
            return {'solver': 'SAT', 'outcome': 'counterexample', 'witness': witness}
    reason = solver.reason_unknown()
    return {'solver': classify(result, reason), 'outcome': 'inconclusive', 'reason': reason}


@dataclass(frozen=True)
class Policy:
    decision: z3.BoolRef
    source: str
    domain: z3.BoolRef = z3.BoolVal(True)

    @property
    def fields(self):
        return sorted(get_vars(z3.And(self.domain, self.decision)), key=str)

    def predict(self, facts):
        fields = self.fields
        if not facts.keys() <= {str(field) for field in fields}:
            raise ValueError('Unmodeled observation facts')
        if any(facts.get(str(field)) is None for field in fields):
            return None
        assignments = []
        for field in fields:
            value = facts[str(field)]
            if z3.is_bool(field) and type(value) is bool:
                assignments.append((field, z3.BoolVal(value)))
            elif z3.is_string(field) and type(value) is str and ROW_ID.fullmatch(value):
                assignments.append((field, z3.StringVal(value)))
            else:
                raise ValueError('Invalid observation fact')
        if not z3.is_true(z3.simplify(z3.substitute(self.domain, *assignments))):
            raise ValueError('Observation outside policy domain')
        return z3.is_true(z3.simplify(z3.substitute(self.decision, *assignments)))


def parity(policies, observations):
    if not isinstance(observations, list) or not 1 <= len(observations) <= MAX_ROWS:
        raise ValueError('Expected 1–200 database observations')
    results = []
    seen = set()
    for row in observations:
        if (not isinstance(row, dict) or set(row) != {'id', 'policy', 'facts', 'observed'}
                or not isinstance(row['id'], str) or not ROW_ID.fullmatch(row['id'])
                or not isinstance(row['policy'], str) or row['policy'] not in policies
                or not isinstance(row['facts'], dict) or type(row['observed']) is not bool
                or row['id'] in seen):
            raise ValueError('Invalid or duplicate database observation')
        seen.add(row['id'])
        policy = policies[row['policy']]
        predicted = policy.predict(row['facts'])
        outcome = ('inconclusive' if predicted is None else
                   'match' if predicted == row['observed'] else 'mismatch')
        results.append(row | {'predicted': predicted, 'outcome': outcome, 'source': policy.source})
    return results


ADVICE = {
    'required_fields': 'Check the required event details for this import lane.',
    'reviewed': 'Confirm the extracted details against the flyer before saving.',
    'has_provenance': 'Keep the import source attached to the proposal.',
    'actor_allowed': 'Confirm write access through the existing database policy or RPC.',
    'relations_valid': 'Check selected entity IDs and their geographic relationships.',
    'conflict_free': 'Check exact candidate conflicts against existing records.',
    'end_after_start': 'An explicit end must follow the event start.',
    'timezone_valid': 'Check the timezone used to interpret or repeat the start time.',
    'intent_allowed': 'Keep feed imports pending and use the existing reviewed flyer write lanes.',
}


def shadow(payload):
    if (not isinstance(payload, dict) or payload.keys() - {'version', 'rows', 'batch_id'}
            or type(payload.get('version')) is not int or payload['version'] != 1
            or not isinstance(rows := payload.get('rows'), list) or len(rows) > MAX_ROWS
            or ('batch_id' in payload and (not isinstance(payload['batch_id'], str)
                                          or not ROW_ID.fullmatch(payload['batch_id'])))):
        raise ValueError('Expected a version 1 batch of at most 200 rows')
    reports = []
    evaluated = {}
    seen = set()
    for row in rows:
        if (not isinstance(row, dict) or set(row) != {'id', 'facts'}
                or not isinstance(row['id'], str) or not ROW_ID.fullmatch(row['id'])
                or not isinstance(row['facts'], dict) or row['id'] in seen):
            raise ValueError('Invalid or duplicate shadow row')
        seen.add(row['id'])
        facts = row['facts']
        channel, intent = facts.get('channel'), facts.get('intent')
        if (channel not in ('ics', 'bulk_flyer') or intent not in ('pending', 'draft', 'publish')
                or facts.keys() - ((ADVICE.keys() - {'intent_allowed'}) | {'channel', 'intent'})
                or any(type(value) is not bool and value is not None for key, value in facts.items()
                       if key not in ('channel', 'intent'))):
            raise ValueError('Invalid shadow facts')
        expected = {key: facts.get(key) for key in ADVICE if key != 'intent_allowed'}
        if channel == 'ics':
            del expected['reviewed']
        expected['intent_allowed'] = intent in (('pending',) if channel == 'ics' else ('draft', 'publish'))
        findings = []
        for code, value in expected.items():
            # Missing producer evidence cannot prove the obligation.
            key = code, value
            if key not in evaluated:
                if value is None:
                    solver, status = None, 'inconclusive'
                else:
                    fact = z3.Bool(code)
                    result = search(fact == value, z3.Not(fact), (fact,))
                    solver = result['solver']
                    status = {'counterexample': 'violation', 'proved_within_model': 'pass'}.get(
                        result['outcome'], 'inconclusive')
                evaluated[key] = {'code': code, 'status': status, 'solver': solver, 'message': ADVICE[code]}
            findings.append(evaluated[key])
        reports.append({'id': row['id'], 'findings': findings})
    return reports
