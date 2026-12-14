#!/usr/bin/env node
// Unpark sessions: set a tracker row from "parked" to "todo" and add the
// backlog record that dispatch reads when the session has none. Both files are
// staged and replaced through the same write path as plan:assign, so a lock,
// a validation failure or a broken file never leaves half a change behind.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseBacklog } from './check-plan.mjs';
import {
  appendAudit,
  auditFile,
  auditOwner,
  backlogFile,
  trackerFile,
  withBacklogLock,
  writePlanPair,
} from './plan-assign.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const STATUS_WORDS = new Set([
  'todo', 'in progress', 'in review', 'blocked', 'done', 'parked', 'cancelled',
]);

const quote = (value) => `"${String(value ?? '').replace(/"/g, '\\"')}"`;

// One record in the shape parseBacklog reads, appended at the end of the list,
// so an unparked session never jumps ahead of the approved dispatch order.
export function backlogRecordText({ id, title, playbook, needs = [], stage = '' }) {
  const list = [...needs].sort((a, b) => a - b);
  return [
    `  - id: ${Number(id)}`,
    `    title: ${quote(title)}`,
    `    stage: ${quote(stage)}`,
    '    status: "todo"',
    '    source: "phases.md"',
    `    playbook: ${quote(playbook)}`,
    `    needs: [${list.join(', ')}]`,
  ].join('\n');
}

export function appendBacklogRecord(text, record) {
  const body = String(text).replace(/\s+$/, '');
  return `${body}\n${record}\n`;
}

// A tracker row is `| id | group | title link | needs | status | model | date |`.
// The group cell can hold a status word too ("Parked (current plan)"), so the
// status is the last status word in the row, never the group column.
export function trackerRows(text) {
  const rows = new Map();
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    if (!line.includes('|')) return;
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells.length < 3 || !/^\d+$/.test(cells[0])) return;
    const id = Number(cells[0]);
    if (rows.has(id)) return;
    const statusCells = [];
    cells.forEach((cell, cellIndex) => {
      if (cellIndex >= 2 && STATUS_WORDS.has(cell.toLowerCase())) statusCells.push(cellIndex);
    });
    const statusIndex = statusCells.length ? statusCells[statusCells.length - 1] : -1;
    const linkCell = cells
      .map((cell) => cell.match(/^\[(.*)\]\(([^)]+)\)$/))
      .find(Boolean);
    rows.set(id, {
      id,
      line: index + 1,
      cells,
      statusIndex,
      status: statusIndex < 0 ? 'todo' : cells[statusIndex].toLowerCase(),
      needs: statusIndex > 0 ? cells[statusIndex - 1] : '',
      title: linkCell ? linkCell[1] : '',
      playbook: linkCell ? linkCell[2] : '',
    });
  });
  return rows;
}

// Every cell but the status cell stays byte-for-byte. When the group cell is
// itself a status word, the reader cannot tell it from the status, so the group
// becomes "Unparked"; that keeps the row readable for every tool.
export function trackerRowToTodo(text, id, needsText = null) {
  const row = trackerRows(text).get(Number(id));
  if (!row) return { ok: false, reason: `phases.md has no tracker row for session ${id}` };
  if (row.statusIndex < 0) {
    return { ok: false, reason: `phases.md:${row.line}: row for session ${id} has no status cell` };
  }
  const lines = text.split(/\r?\n/);
  const cells = lines[row.line - 1].split('|');
  const cell = row.statusIndex + 1;
  if (cell >= cells.length - 1) {
    return { ok: false, reason: `phases.md:${row.line}: row for session ${id} has no status value` };
  }
  const groupCell = 2;
  const groupIsStatus = cells.length > groupCell
    && STATUS_WORDS.has(String(cells[groupCell]).trim().toLowerCase());
  const needsCell = row.statusIndex >= 1 ? row.statusIndex : -1;
  const needsNow = needsCell >= 1 ? String(cells[needsCell]).trim() : '';
  const needsChange = needsText !== null && needsCell >= 1 && needsNow !== needsText;
  const statusAlreadyTodo = row.status === 'todo';
  if (statusAlreadyTodo && !groupIsStatus && !needsChange) return { ok: true, text, changed: false };
  if (!statusAlreadyTodo) cells[cell] = ' todo ';
  if (groupIsStatus) cells[groupCell] = ' Unparked ';
  if (needsChange) cells[needsCell] = ` ${needsText} `;
  lines[row.line - 1] = cells.join('|');
  return { ok: true, text: lines.join('\n'), changed: true };
}

// The playbook's `**Needs:**` line is the authority check:plan compares a
// record against, so the record and the tracker cell both copy it.
export function needsLine(text) {
  const line = String(text ?? '').match(/^\s*-?\s*\*\*Needs:\*\*\s*(.*)$/m);
  return line ? line[1].trim() : null;
}

// The tracker keeps "see file" and ranges as text; the record needs ids. The
// comparison in check:plan reads numbers from both sides, so ids are enough.
export function needsIds(text) {
  const value = String(text ?? '').trim();
  if (!value || /^(—|-|nothing)$/i.test(value)) return [];
  const ids = value.match(/\d+/g)?.map(Number) ?? [];
  return [...new Set(ids)].sort((a, b) => a - b);
}

/** Every tracker id whose status is "parked", in id order. */
export function parkedIds(trackerText) {
  return [...trackerRows(trackerText).values()]
    .filter((row) => row.status === 'parked')
    .map((row) => row.id)
    .sort((a, b) => a - b);
}

// Pure planning step: the new text of both files plus one detail per id. A row
// with no playbook link cannot become a backlog record, so it is refused, or
// skipped when the caller asks for the whole parked set.
export function unparkPlan({
  backlogText, trackerText, ids = [], allowSkip = false, readPlaybook = () => null,
}) {
  const errors = [];
  const tasks = parseBacklog(backlogText, errors);
  if (errors.length) {
    return { ok: false, reason: `docs/plans/backlog.yaml is inconsistent: ${errors[0]}` };
  }
  const details = [];
  const skipped = [];
  const missing = [];
  let tracker = trackerText;
  for (const raw of ids) {
    const id = Number(raw);
    const row = trackerRows(tracker).get(id);
    if (!row) return { ok: false, reason: `phases.md has no tracker row for session ${id}` };
    const record = tasks.find((task) => task.id === id);
    // Reviving a finished session is a product decision, not a status edit.
    if (!record && row.status !== 'parked') {
      return { ok: false, reason: `session ${id} is ${row.status}, not parked` };
    }
    if (!record && !row.playbook) {
      if (allowSkip) {
        skipped.push({ id, reason: 'no playbook link in phases.md' });
        continue;
      }
      return { ok: false, reason: `session ${id} has no playbook link in phases.md; add the link first` };
    }
    // The playbook is the authority for needs, so it settles a "see file" cell
    // and a stale one alike.
    const stated = record ? null : needsLine(readPlaybook(row.playbook));
    if (!record && stated === null) {
      if (allowSkip) {
        skipped.push({ id, reason: row.playbook ? 'playbook has no **Needs:** line' : 'no playbook link' });
        continue;
      }
      return { ok: false, reason: `session ${id} needs a **Needs:** line in ${row.playbook || 'its playbook'}` };
    }
    const needs = stated === null ? needsIds(row.needs) : needsIds(stated);
    const needsText = needs.length ? needs.join(', ') : '—';
    const applied = trackerRowToTodo(tracker, id, record ? null : needsText);
    if (!applied.ok) return applied;
    tracker = applied.text;
    if (!record) missing.push({ id, title: row.title || `Session ${id}`, playbook: row.playbook, needs });
    details.push({
      id,
      before: row.status,
      statusChanged: applied.changed,
      addedRecord: !record,
      title: row.title || `Session ${id}`,
      playbook: row.playbook,
    });
  }
  let backlog = backlogText;
  for (const item of missing) {
    backlog = appendBacklogRecord(backlog, backlogRecordText(item));
  }
  const afterErrors = [];
  parseBacklog(backlog, afterErrors);
  if (afterErrors.length) {
    return { ok: false, reason: `unpark would break docs/plans/backlog.yaml: ${afterErrors[0]}` };
  }
  const changed = details.some((detail) => detail.statusChanged || detail.addedRecord);
  return { ok: true, backlog, tracker, details, skipped, changed };
}

export function applyUnpark({
  ids = [],
  file = backlogFile(),
  tracker: trackerOverride,
  write = true,
  dryRun = false,
  allowSkip = false,
  readPlaybook: playbookReader,
  owner = auditOwner(),
  audit,
} = {}) {
  if (!existsSync(file)) {
    return { ok: false, reason: 'docs/plans/backlog.yaml is missing; the local plan is unavailable.' };
  }
  const trackerPath = trackerOverride ?? trackerFile(file);
  return withBacklogLock(file, () => {
    const backlogText = readFileSync(file, 'utf8');
    if (!existsSync(trackerPath)) {
      return { ok: false, reason: 'docs/plans/phases.md is missing; unpark needs the tracker row.' };
    }
    const trackerText = readFileSync(trackerPath, 'utf8');
    const planDirectory = path.dirname(file);
    const readPlaybook = playbookReader ?? ((relative) => {
      if (!relative) return null;
      const full = path.join(planDirectory, relative);
      return existsSync(full) ? readFileSync(full, 'utf8') : null;
    });
    const planned = unparkPlan({ backlogText, trackerText, ids, allowSkip, readPlaybook });
    if (!planned.ok) return planned;
    const payload = {
      ok: true,
      owner,
      changed: planned.changed,
      details: planned.details,
      skipped: planned.skipped,
      unparked: planned.details.length,
    };
    if (!planned.changed || dryRun || !write) return payload;
    const changes = [];
    if (planned.backlog !== backlogText) changes.push({ file, before: backlogText, text: planned.backlog });
    if (planned.tracker !== trackerText) {
      changes.push({ file: trackerPath, before: trackerText, text: planned.tracker });
    }
    const saved = writePlanPair(changes);
    if (!saved.ok) return saved;
    try {
      payload.audit = planned.details.map((detail) => appendAudit({
        owner,
        command: 'unpark',
        taskId: detail.id,
        before: detail.before,
        after: 'todo',
        label: detail.addedRecord ? 'backlog record added' : 'status only',
        worktree: root,
      }, { file: audit ?? auditFile() }));
    } catch (error) {
      payload.auditError = `unpark written, but the audit entry failed: ${error.message}`;
    }
    return payload;
  });
}

export function main(argv = process.argv.slice(2)) {
  const flags = argv.filter((arg) => arg.startsWith('--'));
  const ids = argv.filter((arg) => !arg.startsWith('--'));
  if (flags.includes('--help') || flags.includes('-h')) {
    process.stdout.write([
      'plan:unpark - make parked sessions available to workers',
      '',
      'Usage',
      '  npm run plan:unpark -- 152 153   unpark these ids',
      '  npm run plan:unpark -- --all     unpark every parked tracker row',
      '  npm run plan:unpark -- --all --dry-run',
      '',
      'An unpark sets the tracker Status to todo and adds the backlog record',
      'that dispatch reads when the session has none. Both writes are one',
      'validated step; a refused change writes nothing.',
      '',
    ].join('\n'));
    return 0;
  }
  const file = backlogFile();
  const trackerPath = trackerFile(file);
  const all = flags.includes('--all');
  let wanted = ids.map(Number).filter((id) => Number.isInteger(id) && id >= 0);
  if (all) {
    const text = existsSync(trackerPath) ? readFileSync(trackerPath, 'utf8') : '';
    wanted = parkedIds(text);
  }
  if (!wanted.length) {
    process.stdout.write('No parked session to unpark.\n');
    return 1;
  }
  const dryRun = flags.includes('--dry-run');
  const result = applyUnpark({
    ids: wanted,
    file,
    dryRun,
    write: !dryRun,
    allowSkip: all,
  });
  if (flags.includes('--json')) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return result.ok ? 0 : 1;
  }
  if (!result.ok) {
    process.stdout.write(`Unpark refused: ${result.reason}\n`);
    return 1;
  }
  const verb = dryRun ? 'would unpark' : 'unparked';
  process.stdout.write(`${verb} ${result.details.length} session${result.details.length === 1 ? '' : 's'}: ${result.details.map((detail) => detail.id).join(', ')}\n`);
  for (const detail of result.details) {
    process.stdout.write(`  #${detail.id} ${detail.before} → todo · ${detail.addedRecord ? 'backlog record added' : 'record already present'} · ${detail.title}\n`);
  }
  for (const skip of result.skipped ?? []) {
    process.stdout.write(`  skipped #${skip.id}: ${skip.reason}\n`);
  }
  if (result.auditError) process.stdout.write(`${result.auditError}\n`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
