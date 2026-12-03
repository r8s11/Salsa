import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reportIcsIntegrity } from '../import-integrity.mjs';

const proposal = {
  row: { title: 'Private fixture title', city: 'boston', event_type: 'social', event_date: '2099-01-01T20:00:00Z', status: 'pending' },
  hasProvenance: true, endAfterStart: false, timezoneValid: null,
};

test('solver unavailable and oversized batches leave proposals unchanged', () => {
  const notices = [];
  const warn = (message) => notices.push(message);
  const input = structuredClone(proposal);
  assert.doesNotThrow(() => reportIcsIntegrity([input], { python: '/nonexistent/integrity-python', warn }));
  reportIcsIntegrity(Array(201).fill(input), { warn });
  assert.deepEqual(input, proposal);
  assert.match(notices[0], /unavailable/);
  assert.match(notices[1], /exceeds 200 rows/);
});

test('reports exact conflicts and duration without transmitting event records in the report', () => {
  const notices = [];
  reportIcsIntegrity([proposal, proposal], { warn: (message) => notices.push(message) });
  assert.equal(notices.length, 1);
  assert.ok(!notices[0].includes(proposal.row.title));
  const report = JSON.parse(notices[0]);
  assert.equal(report.mode, 'shadow');
  for (const row of report.rows) {
    const status = Object.fromEntries(row.findings.map((item) => [item.code, item.status]));
    assert.equal(status.conflict_free, 'violation');
    assert.equal(status.end_after_start, 'violation');
    assert.equal(status.actor_allowed, 'inconclusive');
  }
});

test('surfaces a known existing match without requiring a complete database snapshot', () => {
  const notices = [];
  reportIcsIntegrity([proposal], {
    existingMatch: (row) => row === proposal.row,
    warn: (message) => notices.push(message),
  });
  const report = JSON.parse(notices[0]);
  assert.equal(report.rows[0].findings.find((item) => item.code === 'conflict_free').status, 'violation');
});
