#!/usr/bin/env node
// Read-only decision and verification inbox for the canonical planning workspace.
// Evidence-complete technical tasks can be completed by their claiming agent.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  APPROVAL_GROUPS,
  APPROVAL_GROUP_KEYS,
  buildApprovalInbox,
  getPrerequisiteBlocker,
  loadModelGroups,
  parseBacklog,
  parseTracker,
} from './check-plan.mjs';
import { backlogFile, trackerFile } from './plan-assign.mjs';
import { reviewEvidence } from './plan-owner.mjs';

// "Available evidence" for the inbox, derived from the recorded handoff only.
export function summarizeEvidence(evidence) {
  const required = Array.isArray(evidence.required) ? evidence.required : [];
  const successes = evidence.record?.results?.successes?.length ?? 0;
  const failures = evidence.record?.results?.failures?.length ?? 0;
  const parts = [
    required.length
      ? `mandatory checks ${required.join(', ')}`
      : 'no mandatory check declared',
    `${successes} passing command${successes === 1 ? '' : 's'}`,
  ];
  if (failures) parts.push(`${failures} failing`);
  if (evidence.blockers?.length) {
    parts.push(`${evidence.blockers.length} blocker${evidence.blockers.length === 1 ? '' : 's'}`);
  }
  return parts.join(' · ');
}

// Verification is only meaningful for an in-review task; every other status
// reports no evidence instead of an empty pass.
export function evidenceForTask({ file, task, findings }) {
  if (task.status !== 'in review') return { available: false, blockers: [], summary: '—' };
  const evidence = reviewEvidence({ file, task, ...(findings ? { findings } : {}) });
  return { available: true, blockers: evidence.blockers, summary: summarizeEvidence(evidence) };
}

export function approvalReportForPlan({
  file, tasks, getBlocker = () => null, modelGroups = new Map(), findings,
}) {
  return buildApprovalInbox(tasks, {
    getBlocker,
    modelGroups,
    evidenceFor: (task) => evidenceForTask({ file, task, findings }),
  });
}

// Session id → approval item, so the interactive review can show and filter the
// same classification the inbox prints.
export function approvalIndex(report) {
  return new Map(
    Object.values(report.groups).flat().map((item) => [item.id, item]),
  );
}

export function formatApprovalInbox(report, { group = null } = {}) {
  const selected = APPROVAL_GROUPS.filter((entry) => !group || group === entry.key);
  const shown = selected.reduce((sum, entry) => sum + report.groups[entry.key].length, 0);
  const lines = [
    `Owner approval inbox · ${shown} of ${report.counts.total} approvals · `
    + `${APPROVAL_GROUPS.map((entry) => `${entry.key} ${report.groups[entry.key].length}`).join(', ')}`,
    'Missing verification evidence is agent work, not an owner approval; supply it and rerun the checks.',
  ];
  for (const entry of selected) {
    const items = report.groups[entry.key];
    lines.push('', `${entry.label} (${items.length})`);
    if (!items.length) {
      lines.push('  none');
      continue;
    }
    for (const item of items) {
      lines.push(
        `  ${item.id} — ${item.title} [${item.status}]`,
        `    Blocker: ${item.blockerLabel ?? (item.kind === 'human-input' ? 'human-input blocker' : 'technical blocker')}`,
        `    Reason: ${item.reason}`,
        `    Action: ${item.action}`,
        `    Evidence: ${item.evidence}`,
        `    Eligible for an owner action: ${item.eligible ? 'yes' : 'no'}`,
      );
    }
  }
  lines.push(
    '',
    'Complete verified work with npm run plan:review -- --complete <id>; '
    + 'use plan:review for owner decisions and assignments.',
  );
  return lines;
}

function optionValue(argv, names) {
  for (let index = 0; index < argv.length; index += 1) {
    const [flag, inline] = argv[index].split(/=(.*)/s);
    if (!names.includes(flag)) continue;
    if (inline !== undefined) return inline.trim();
    const next = argv[index + 1];
    return next && !next.startsWith('--') ? next.trim() : '';
  }
  return null;
}

async function main() {
  const argv = process.argv.slice(2);
  const json = argv.includes('--json');
  const selected = optionValue(argv, ['--group', '--approvals', '--approval']);
  if (selected !== null) {
    const values = selected.split(',').map((part) => part.trim()).filter(Boolean);
    if (!values.length || values.some((value) => !APPROVAL_GROUP_KEYS.includes(value))) {
      console.error(`--group takes one of: ${APPROVAL_GROUP_KEYS.join(', ')}, or all`);
      process.exitCode = 1;
      return;
    }
  }
  const groups = selected === null || selected === 'all'
    ? null
    : selected.split(',').map((part) => part.trim()).filter(Boolean);
  const file = backlogFile();
  if (!existsSync(file)) {
    console.error('docs/plans/backlog.yaml is missing; the local plan is unavailable.');
    process.exitCode = 1;
    return;
  }
  const errors = [];
  const text = readFileSync(file, 'utf8');
  const tasks = parseBacklog(text, errors);
  const modelGroups = loadModelGroups({ backlogText: text, errors });
  if (errors.length) {
    console.error(`docs/plans/backlog.yaml is inconsistent: ${errors[0]}`);
    process.exitCode = 1;
    return;
  }
  const trackerPath = trackerFile(file);
  const tracker = existsSync(trackerPath)
    ? parseTracker(readFileSync(trackerPath, 'utf8'))
    : null;
  const directory = path.dirname(file);
  const readPlaybook = (name) => {
    if (!name) return null;
    const target = path.resolve(directory, name);
    if (!target.startsWith(`${directory}${path.sep}`) || !existsSync(target)) return null;
    return readFileSync(target, 'utf8');
  };
  const getBlocker = (id) => (tracker
    ? getPrerequisiteBlocker(id, tracker, readPlaybook)
    : 'tracker unavailable');
  const report = approvalReportForPlan({ file, tasks, getBlocker, modelGroups });
  if (json) {
    const payload = {
      ok: true,
      command: 'approvals',
      counts: report.counts,
      groups: APPROVAL_GROUPS
        .filter((entry) => !groups || groups.includes(entry.key))
        .map((entry) => ({
          key: entry.key,
          label: entry.label,
          items: report.groups[entry.key],
        })),
    };
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  for (const line of formatApprovalInbox(report, { group: groups?.length === 1 ? groups[0] : null })) {
    console.log(line);
  }
  if (groups && groups.length > 1) {
    console.log(`\nSelected groups: ${groups.join(', ')}; one --group at a time narrows the inbox.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
