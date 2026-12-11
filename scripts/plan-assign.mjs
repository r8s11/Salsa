#!/usr/bin/env node
// Model assignment management for the canonical planning workspace. This tool
// writes only the assignment fields in docs/plans/backlog.yaml. Actual execution
// history (`model`, `date`) is never touched, so a reservation stays separate
// from the run that eventually carried it out.
import {
  appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  assignmentView,
  canonicalizePolicyAssignment,
  filterViewTasks,
  loadModelGroups,
  modelOwnershipLabel,
  modelPolicyFor,
  normalizeRunner,
  parseBacklog,
  parseTracker,
  parseViewFilters,
  validateModelMetadata,
} from './check-plan.mjs';
import { claimsDirectory, listClaims } from './plan-claim.mjs';
import { withPlanLock } from './plan-lock.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const defaultBacklogPath = path.join(root, 'docs/plans/backlog.yaml');

export const ASSIGNMENT_KEYS = [
  'requested_model', 'requested_models', 'requested_model_groups',
  'preferred_model', 'fallback_models',
];

export function backlogFile(env = process.env) {
  return env.SALSA_PLAN_BACKLOG ? path.resolve(env.SALSA_PLAN_BACKLOG) : defaultBacklogPath;
}

export function trackerFile(file, env = process.env) {
  return env.SALSA_PLAN_TRACKER
    ? path.resolve(env.SALSA_PLAN_TRACKER)
    : path.join(path.dirname(file), 'phases.md');
}

// Mirrors the backlog assignment label into the tracker's Model cell. The row is
// located by session id; every other cell and every other line stays untouched.
// A legacy row without a Model column is upgraded in place: the missing Status,
// Model and Date cells are appended after Needs, so the row reaches the supported
// tracker shape instead of being refused.
export function applyTrackerAssignment(text, id, label, status = 'todo') {
  const { rows } = parseTracker(text);
  const row = rows.get(id);
  if (!row) {
    return { ok: false, reason: `phases.md has no tracker row for session ${id}; assignment not written` };
  }
  const lines = text.split(/\r?\n/);
  const cells = lines[row.line - 1].split('|');
  if (row.statusIndex < 0) {
    const upgraded = [...cells];
    upgraded.splice(upgraded.length - 1, 0, ` ${status} `, ` ${label} `, '  ');
    lines[row.line - 1] = upgraded.join('|');
    return {
      ok: true,
      text: lines.join('\n'),
      changed: true,
      upgraded: true,
      before: '',
      after: label,
    };
  }
  const cell = row.statusIndex + 2;
  if (cell >= cells.length - 1) {
    return {
      ok: false,
      reason: `phases.md:${row.line}: tracker row for session ${id} has no Model cell`,
    };
  }
  const before = cells[cell].trim();
  if (before === label) return { ok: true, text, changed: false, before, after: label };
  cells[cell] = ` ${label} `;
  lines[row.line - 1] = cells.join('|');
  return {
    ok: true, text: lines.join('\n'), changed: true, before, after: label,
  };
}

// Canonical metadata for one policy. `none` clears every assignment field.
export function assignmentMetadata(assignment) {
  switch (assignment.policy) {
    case 'one':
      return { requested_model: assignment.model };
    case 'models':
      return { requested_models: [...assignment.models] };
    case 'groups':
      return { requested_model_groups: [...assignment.groups] };
    case 'preferred':
      return {
        preferred_model: assignment.preferred,
        fallback_models: [...assignment.fallback],
      };
    case 'manual':
      return { requested_model: 'owner-choice' };
    case 'none':
      return {};
    default:
      throw new Error(`unsupported assignment policy: ${assignment.policy}`);
  }
}

export function assignmentLines(metadata) {
  return Object.entries(metadata).map(([key, value]) =>
    `    ${key}: ${Array.isArray(value) ? `[${value.map((item) => JSON.stringify(item)).join(', ')}]` : JSON.stringify(value)}`);
}

function recordRange(lines, id) {
  const starts = [];
  lines.forEach((line, index) => {
    const match = line.match(/^  - id:\s*(\d+)\s*$/);
    if (match) starts.push({ id: Number(match[1]), index });
  });
  const position = starts.findIndex((entry) => entry.id === id);
  if (position < 0) return null;
  const start = starts[position].index;
  let end = position + 1 < starts.length ? starts[position + 1].index : lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^\S/.test(lines[index])) {
      end = Math.min(end, index);
      break;
    }
  }
  return { start, end };
}

// Rewrites one record's assignment lines in place, preserving every other line
// byte-for-byte. New fields go where the old ones were, otherwise after the last
// populated line of the record.
export function applyAssignment(text, id, assignment) {
  const lines = text.split(/\r?\n/);
  const range = recordRange(lines, id);
  if (!range) return { ok: false, reason: `task ${id} is not an open backlog record` };
  const removed = [];
  for (let index = range.start + 1; index < range.end; index += 1) {
    const match = lines[index].match(/^    ([a-z_]+):/);
    if (match && ASSIGNMENT_KEYS.includes(match[1])) removed.push(index);
  }
  const insertAt = removed.length
    ? removed[0]
    : (() => {
      let last = range.start;
      for (let index = range.start + 1; index < range.end; index += 1) {
        if (lines[index].trim()) last = index;
      }
      return last + 1;
    })();
  const insert = assignmentLines(assignmentMetadata(assignment));
  const kept = [];
  lines.forEach((line, index) => {
    if (index === insertAt) kept.push(...insert);
    if (removed.includes(index)) return;
    kept.push(line);
  });
  if (insertAt >= lines.length) kept.push(...insert);
  return { ok: true, text: kept.join('\n'), changed: true };
}

// Validates the proposed record against the merged group registry, applies it in
// memory, then re-parses the result. Nothing is written unless every step passes.
export function planAssignment({ text, id, assignment, groups = new Map() }) {
  const errors = [];
  const tasks = parseBacklog(text, errors);
  if (errors.length) {
    return { ok: false, reason: `cannot edit the plan: ${errors[0]}` };
  }
  const task = tasks.find((entry) => entry.id === id);
  if (!task) return { ok: false, reason: `task ${id} is not an open backlog record` };
  const metadata = assignmentMetadata(assignment);
  const base = { ...task };
  for (const key of ASSIGNMENT_KEYS) delete base[key];
  const problems = validateModelMetadata({ ...base, ...metadata }, groups);
  if (problems.length) return { ok: false, reason: problems.join('; ') };
  const applied = applyAssignment(text, id, assignment);
  if (!applied.ok) return applied;
  const afterErrors = [];
  const afterTasks = parseBacklog(applied.text, afterErrors);
  if (afterErrors.length) {
    return { ok: false, reason: `edited plan would be invalid: ${afterErrors[0]}` };
  }
  const after = afterTasks.find((entry) => entry.id === id);
  if (!after || JSON.stringify(assignmentOf(after)) !== JSON.stringify(metadata)) {
    return { ok: false, reason: 'edited record does not match the requested assignment' };
  }
  return {
    ok: true,
    text: applied.text,
    before: assignmentOf(task),
    after: metadata,
    task,
    afterTask: after,
    changed: JSON.stringify(assignmentOf(task)) !== JSON.stringify(metadata),
  };
}

export function assignmentOf(task) {
  const metadata = {};
  for (const key of ASSIGNMENT_KEYS) {
    if (task[key] !== undefined) metadata[key] = task[key];
  }
  return metadata;
}

export function hasAssignment(task) {
  return ASSIGNMENT_KEYS.some((key) => task[key] !== undefined);
}

export function assignmentClaimBlocker(id, claims = [], { allowClaimed = false } = {}) {
  if (allowClaimed) return null;
  const active = claims.find((claim) => claim.sessionId === id && claim.state === 'active');
  if (!active) return null;
  return `task ${id} is actively claimed by ${active.owner} (heartbeat ${active.heartbeatAt}); `
    + 'rerun with --allow-claimed only when the owner authorized the change';
}

export function assignmentRecord(task, claims = []) {
  const active = claims.find((claim) => claim.sessionId === task.id && claim.state === 'active');
  return {
    id: task.id,
    title: task.title,
    status: task.status,
    assignment: assignmentOf(task),
    label: modelOwnershipLabel(task),
    claim: active
      ? { owner: active.owner, state: active.state, heartbeatAt: active.heartbeatAt }
      : null,
  };
}

export function assignmentRecords(tasks, claims = []) {
  return tasks.filter(hasAssignment).map((task) => assignmentRecord(task, claims));
}

// Flat, sorted catalog derived only from the resolved registry: group members,
// alias targets, and the aliases that resolve to each model.
export function modelCatalog(groups = new Map()) {
  const models = new Map();
  const ensure = (identifier) => {
    const key = normalizeRunner(identifier);
    if (!models.has(key)) models.set(key, { id: key, groups: [], aliases: [] });
    return models.get(key);
  };
  for (const [name, members] of groups) {
    for (const member of members) ensure(member).groups.push(name);
  }
  for (const [alias, target] of groups.aliases ?? []) {
    ensure(target).aliases.push(alias);
  }
  return [...models.values()]
    .map((entry) => ({
      ...entry,
      groups: [...new Set(entry.groups)].sort(),
      aliases: [...new Set(entry.aliases)].sort(),
    }))
    .sort((left, right) => left.id.localeCompare(right.id));
}

export function formatGroupLines(groups) {
  const catalog = modelCatalog(groups);
  const lines = [
    `Registered models (${catalog.length}):`,
    ...catalog.map((model) => `- ${model.id} · groups: ${model.groups.join(', ') || '—'}`
      + ` · aliases: ${model.aliases.join(', ') || '—'}`),
    '',
    'Model groups (scripts/plan-model-groups.json, overridden by backlog model_groups):',
  ];
  for (const [name, members] of groups) {
    lines.push(`- ${name} (${members.length}): ${members.join(', ')}`);
  }
  return lines;
}

// Read-only assignment report. Filters and matching reuse the same view logic as
// plan:view, so reporting cannot drift from selection or the tracker checks.
export function assignmentReportRecords(tasks, {
  claims = [], modelGroups = new Map(), filters = {},
} = {}) {
  return filterViewTasks(tasks, filters, modelGroups).map((task) => {
    const view = assignmentView(task, modelGroups);
    const policy = modelPolicyFor(task, modelGroups);
    const claim = claims.find((entry) => entry.sessionId === task.id) ?? null;
    return {
      id: task.id,
      title: task.title,
      status: task.status,
      needs: task.needs ?? [],
      playbook: task.playbook,
      assignment: assignmentOf(task),
      policy: view.policy,
      allowedModels: policy.allowed,
      allowedGroups: policy.groups,
      restriction: view.restriction,
      ownerChoice: policy.mode === 'manual',
      claim: claim
        ? { owner: claim.owner, state: claim.state, heartbeatAt: claim.heartbeatAt }
        : null,
    };
  });
}

function formatAssignmentReport(records, filters, total) {
  const notes = [];
  if (filters.only) notes.push(filters.only);
  if (filters.manual) notes.push('owner-choice');
  if (filters.group) notes.push(`group ${filters.group}`);
  if (filters.model) notes.push(`model ${filters.model}`);
  const lines = [
    `Open tasks: ${records.length} of ${total} · Filters: ${notes.join(', ') || 'none'}`,
  ];
  for (const record of records) {
    lines.push(
      `${record.id} — ${record.title} [${record.status}] · Needs: ${record.needs.join(', ') || '—'}`,
      `  Policy: ${record.policy} · Groups: ${record.allowedGroups.join(', ') || '—'}`,
      `  Allowed models: ${record.ownerChoice ? 'owner-choice' : record.allowedModels.join(', ') || '—'}`,
      `  Restriction: ${record.restriction}`,
      `  Claim: ${record.claim
        ? `${record.claim.owner} (${record.claim.state}) heartbeat ${record.claim.heartbeatAt}`
        : '—'}`,
    );
  }
  if (!records.length) lines.push('No open task matches the filters.');
  return lines;
}

function runAssignments(argv) {
  const flags = {
    command: 'assignments',
    json: argv.includes('--json'),
    audit: argv.includes('--audit'),
  };
  const plan = loadPlan(backlogFile());
  if (!plan.ok) {
    fail(flags, 'assignments', { taskId: null }, plan.reason);
    return;
  }
  const claims = listClaims(claimsDirectory());
  if (flags.audit) {
    const history = readAudit();
    output(flags, { ok: true, command: 'assignments', audit: history }, history.length
      ? history.map((entry) => `${entry.at} ${entry.owner} ${entry.command} ${entry.taskId} → ${entry.label}`)
      : ['No assignment changes recorded yet.']);
    return;
  }
  const parsed = parseViewFilters(argv, plan.groups);
  if (parsed.error) {
    fail(flags, 'assignments', { taskId: null }, parsed.error);
    return;
  }
  const records = assignmentReportRecords(plan.tasks, {
    claims, modelGroups: plan.groups, filters: parsed.filters,
  });
  output(flags, {
    ok: true,
    command: 'assignments',
    filters: parsed.filters,
    count: records.length,
    tasks: records,
  }, formatAssignmentReport(records, parsed.filters, plan.tasks.length));
}

// Append-only local trail for assignment changes. It lives beside the shared
// claims so every worktree of one clone sees the same history; no external
// infrastructure is involved.
export function auditFile({ env = process.env } = {}) {
  if (env.SALSA_PLAN_AUDIT) return path.resolve(env.SALSA_PLAN_AUDIT);
  return path.resolve(claimsDirectory(), '..', 'assignments.log');
}

export function auditOwner(env = process.env) {
  return env.SALSA_AGENT_ID || `${os.userInfo().username}@${os.hostname()}`;
}

export function appendAudit(entry, { file = auditFile(), now = new Date() } = {}) {
  const record = { at: now.toISOString(), ...entry };
  mkdirSync(path.dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify(record)}\n`);
  return record;
}

export function readAudit({ file = auditFile(), limit = 20 } = {}) {
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .slice(-limit);
}

const splitList = (raw) => String(raw ?? '').split(',').map((part) => part.trim()).filter(Boolean);

// Turns CLI policy flags into one assignment. Exactly one policy may be given.
export function policyFromOptions(values = {}) {
  const preferGiven = values.prefer !== undefined || values.fallback.length > 0;
  const declared = [
    values.model !== undefined,
    values.models.length > 0,
    values.groups.length > 0,
    preferGiven,
    values.manual === true,
    values.any === true,
  ].filter(Boolean).length;
  if (!declared) {
    return {
      error: 'choose one policy: --model, --models, --group, --prefer with --fallback, '
        + '--manual, or --any',
    };
  }
  if (declared > 1) return { error: 'only one assignment policy may be given' };
  if (values.any) return { assignment: { policy: 'none' } };
  if (values.manual) return { assignment: { policy: 'manual' } };
  if (values.model !== undefined) {
    if (!values.model) return { error: '--model needs a model identifier' };
    return { assignment: { policy: 'one', model: values.model } };
  }
  if (values.models.length) {
    if (values.models.length < 2) {
      return { error: '--models needs at least two identifiers; use --model for one' };
    }
    return { assignment: { policy: 'models', models: values.models } };
  }
  if (values.groups.length) {
    return { assignment: { policy: 'groups', groups: values.groups } };
  }
  if (values.prefer === undefined) {
    return { error: '--fallback needs --prefer <model>' };
  }
  if (!values.prefer) return { error: '--prefer needs a model identifier' };
  if (!values.fallback.length) {
    return { error: '--prefer needs at least one --fallback model' };
  }
  return {
    assignment: { policy: 'preferred', preferred: values.prefer, fallback: values.fallback },
  };
}

function parseOptions(argv) {
  const values = {
    model: undefined, models: [], groups: [], prefer: undefined, fallback: [], manual: false,
    any: false, owner: undefined,
  };
  const flags = { dryRun: false, json: false, allowClaimed: false, audit: false };
  const positionals = [];
  for (let index = 0; index < argv.length; index += 1) {
    if (!argv[index].startsWith('--')) {
      positionals.push(argv[index]);
      continue;
    }
    const [flag, inline] = argv[index].split(/=(.*)/s);
    const take = () => {
      if (inline !== undefined) return inline;
      const next = argv[index + 1];
      if (next === undefined || next.startsWith('--')) return null;
      index += 1;
      return next;
    };
    switch (flag) {
      case '--model': {
        const value = take();
        if (value === null) return { error: '--model needs a model identifier' };
        if (values.model !== undefined) return { error: '--model may be given once; use --models' };
        values.model = value;
        break;
      }
      case '--models': {
        const value = take();
        if (value === null) return { error: '--models needs a comma-separated list' };
        values.models.push(...splitList(value));
        break;
      }
      case '--group':
      case '--groups': {
        const value = take();
        if (value === null) return { error: `${flag} needs a group name` };
        values.groups.push(...splitList(value));
        break;
      }
      case '--prefer': {
        const value = take();
        if (value === null) return { error: '--prefer needs a model identifier' };
        values.prefer = value;
        break;
      }
      case '--fallback': {
        const value = take();
        if (value === null) return { error: '--fallback needs a model identifier or list' };
        values.fallback.push(...splitList(value));
        break;
      }
      case '--manual':
        values.manual = true;
        break;
      case '--any':
        values.any = true;
        break;
      case '--dry-run':
        flags.dryRun = true;
        break;
      case '--json':
        flags.json = true;
        break;
      case '--allow-claimed':
        flags.allowClaimed = true;
        break;
      case '--audit':
        flags.audit = true;
        break;
      case '--owner': {
        const value = take();
        if (value === null) return { error: '--owner needs a value' };
        values.owner = value;
        break;
      }
      default:
        return { error: `unknown option ${flag}` };
    }
  }
  return { values, flags, positionals };
}

function writeBacklog(file, text) {
  const temporary = `${file}.tmp-${process.pid}`;
  writeFileSync(temporary, text);
  renameSync(temporary, file);
}

// One backlog-wide lock for assignment writes and claim acquisition. The lock
// file lives beside the backlog, so separate processes (and worktrees pointing
// at one backlog) are serialized.
export function withBacklogLock(file, action, options = {}) {
  return withPlanLock(file, action, {
    busyReason: 'another assignment write is in progress for this plan; retry in a moment',
    ...options,
  });
}

function mergeClaims(provided, live) {
  const byId = new Map();
  for (const claim of [...provided, ...live]) {
    const previous = byId.get(claim.sessionId);
    if (!previous || (claim.state === 'active' && previous.state !== 'active')) {
      byId.set(claim.sessionId, claim);
    }
  }
  return [...byId.values()];
}

function output(flags, payload, textLines) {
  if (flags.json) {
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  for (const line of textLines) console.log(line);
}

function fail(flags, command, payload, message) {
  if (flags.json) output(flags, { ok: false, command, ...payload, reason: message }, []);
  else console.error(message);
  process.exitCode = 1;
}

function loadPlan(file) {
  if (!existsSync(file)) {
    return { ok: false, reason: 'docs/plans/backlog.yaml is missing; the local plan is unavailable.' };
  }
  const errors = [];
  const text = readFileSync(file, 'utf8');
  const tasks = parseBacklog(text, errors);
  if (errors.length) {
    return { ok: false, reason: `docs/plans/backlog.yaml is inconsistent: ${errors[0]}` };
  }
  const groups = loadModelGroups({ backlogText: text, errors });
  if (errors.length) return { ok: false, reason: errors[0] };
  return { ok: true, text, tasks, groups };
}

// The single validated write path used by plan:assign, plan:unassign and
// plan:review. It checks the claim, canonicalizes identities, validates the
// edited record, writes the backlog, then appends the audit entry.
export function performAssignmentChange({
  file,
  id,
  assignment,
  groups = new Map(),
  claims = [],
  command = 'assign',
  owner = auditOwner(),
  allowClaimed = false,
  dryRun = false,
  write = true,
  reloadClaims = false,
  tracker: trackerOverride,
  audit,
  expectedSnapshot,
  holdMs = 0,
}) {
  if (!existsSync(file)) {
    return { ok: false, reason: 'docs/plans/backlog.yaml is missing; the local plan is unavailable.' };
  }
  return withBacklogLock(file, () => {
    // A claim taken after the caller loaded claims still blocks the write.
    const effectiveClaims = reloadClaims
      ? mergeClaims(claims, listClaims(claimsDirectory()))
      : claims;
    const blocked = assignmentClaimBlocker(id, effectiveClaims, { allowClaimed });
    if (blocked) return { ok: false, reason: blocked };
    const canonical = canonicalizePolicyAssignment(assignment, groups);
    if (canonical.error) return { ok: false, reason: canonical.error };
    const backlogText = readFileSync(file, 'utf8');
    const trackerPath = trackerOverride ?? trackerFile(file);
    const trackerText = existsSync(trackerPath) ? readFileSync(trackerPath, 'utf8') : null;
    if (expectedSnapshot && (expectedSnapshot.backlog !== backlogText
      || expectedSnapshot.tracker !== trackerText)) {
      return { ok: false, reason: 'planning files changed during review; restart review before saving' };
    }
    const result = planAssignment({
      text: backlogText,
      id,
      assignment: canonical.assignment,
      groups,
    });
    if (!result.ok) return result;
    const label = modelOwnershipLabel(result.afterTask);

    let tracker = null;
    if (trackerText !== null) {
      const applied = applyTrackerAssignment(
        trackerText,
        id,
        modelOwnershipLabel(result.afterTask),
        result.afterTask.status,
      );
      if (!applied.ok) return applied;
      tracker = { file: trackerPath, ...applied };
    }
    const payload = {
      ok: true,
      command,
      taskId: id,
      owner,
      before: result.before,
      after: result.after,
      label,
      changed: result.changed,
      tracker: tracker
        ? {
          file: tracker.file,
          changed: tracker.changed,
          before: tracker.before,
          after: tracker.after,
        }
        : null,
    };
    // A repeated assignment still repairs a tracker cell that drifted from the
    // backlog, so the write runs whenever either file needs a change.
    if (dryRun || !write) return payload;
    if (!result.changed && !tracker?.changed) return payload;
    if (tracker?.changed) {
      // Both new files are staged before either rename, so a failure while
      // writing leaves the backlog and the tracker exactly as they were.
      const trackerTemp = `${tracker.file}.tmp-${process.pid}`;
      const backlogTemp = `${file}.tmp-${process.pid}`;
      const discard = () => {
        for (const temporary of [trackerTemp, backlogTemp]) {
          try {
            rmSync(temporary, { force: true });
          } catch {
            // A leftover temp file is harmless; the real files are untouched.
          }
        }
      };
      try {
        writeFileSync(trackerTemp, tracker.text);
        writeFileSync(backlogTemp, result.text);
      } catch (error) {
        discard();
        return { ok: false, reason: `assignment not written: ${error.message}` };
      }
      try {
        renameSync(trackerTemp, tracker.file);
      } catch (error) {
        discard();
        return { ok: false, reason: `tracker update failed; assignment discarded: ${error.message}` };
      }
      try {
        renameSync(backlogTemp, file);
      } catch (error) {
        try {
          writeFileSync(tracker.file, trackerText);
        } catch {
          // The tracker keeps the new label; the caller reports the failure below.
        }
        discard();
        return { ok: false, reason: `backlog update failed; tracker restored: ${error.message}` };
      }
    } else {
      writeBacklog(file, result.text);
    }
    try {
      payload.audit = appendAudit({
        owner,
        command,
        taskId: id,
        before: result.before,
        after: result.after,
        label,
        worktree: root,
      }, { file: audit ?? auditFile() });
    } catch (error) {
      payload.auditError = `assignment written, but the audit entry failed: ${error.message}`;
    }
    return payload;
  }, { holdMs });
}

export function main() {
  const argv = process.argv.slice(2);
  const [command, ...rest] = argv;
  if (command === 'assignments') {
    runAssignments(rest);
    return;
  }
  const parsed = parseOptions(rest);
  const idText = parsed.positionals?.[0];
  const flags = parsed.flags ?? { dryRun: false, json: argv.includes('--json') };
  if (parsed.error) {
    fail(flags, command, { taskId: null }, parsed.error);
    return;
  }
  const file = backlogFile();

  if (command === 'models') {
    const errors = [];
    const backlogText = existsSync(file) ? readFileSync(file, 'utf8') : '';
    const groups = loadModelGroups({ backlogText, errors });
    if (errors.length) {
      fail(flags, command, { taskId: null }, errors[0]);
      return;
    }
    output(flags, {
      ok: true,
      command,
      registry: 'scripts/plan-model-groups.json',
      groups: Object.fromEntries(groups),
      models: Object.fromEntries(modelCatalog(groups).map((model) => [model.id, model])),
      aliases: Object.fromEntries(groups.aliases ?? []),
    }, formatGroupLines(groups));
    return;
  }

  const plan = loadPlan(file);
  if (!plan.ok) {
    fail(flags, command, { taskId: null }, plan.reason);
    return;
  }
  const claims = listClaims(claimsDirectory());

  if (command !== 'assign' && command !== 'unassign') {
    console.error('usage: plan-assign.mjs <models|assign|unassign|assignments> [id] '
      + '[--model <id> | --models <a,b> | --group <name> | --prefer <id> --fallback <a,b> '
      + '| --manual | --any] [--dry-run] [--json] [--allow-claimed]');
    process.exitCode = 1;
    return;
  }

  const id = Number(idText);
  if (!Number.isInteger(id)) {
    fail(flags, command, { taskId: null }, `${command} needs a numeric task id`);
    return;
  }
  const task = plan.tasks.find((entry) => entry.id === id);
  if (!task) {
    fail(flags, command, { taskId: id }, `task ${id} is not an open backlog record`);
    return;
  }
  const policy = command === 'unassign'
    ? { assignment: { policy: 'none' } }
    : (parsed.values ? policyFromOptions(parsed.values) : { error: 'no policy given' });
  if (policy.error) {
    fail(flags, command, { taskId: id }, policy.error);
    return;
  }
  const result = performAssignmentChange({
    file,
    id,
    assignment: policy.assignment,
    groups: plan.groups,
    claims,
    command,
    owner: parsed.values.owner ?? auditOwner(),
    allowClaimed: flags.allowClaimed,
    dryRun: flags.dryRun,
    reloadClaims: true,
  });
  if (!result.ok) {
    fail(flags, command, { taskId: id }, result.reason);
    return;
  }
  const payload = {
    ...result,
    title: task.title,
    status: task.status,
    dryRun: flags.dryRun,
  };
  if (flags.dryRun) {
    const trackerLine = result.tracker?.changed
      ? `  Tracker model: "${result.tracker.before || '(blank)'}" → "${result.tracker.after || '(blank)'}"`
      : '  Tracker: unchanged';
    output(flags, { ...payload, plannedLines: assignmentLines(result.after) }, [
      `Dry run: ${command} ${id} → ${result.label || '(none)'}`,
      ...assignmentLines(result.after).map((line) => `  ${line.trim()}`),
      trackerLine,
      'No file written.',
    ]);
    return;
  }
  if (!result.changed && !result.tracker?.changed) {
    output(flags, payload, [
      `Task ${id} already has ${result.label || 'no assignment'}; nothing written.`,
    ]);
    return;
  }
  output(flags, payload, [
    result.changed
      ? (command === 'unassign'
        ? `Cleared the model assignment for ${id}.`
        : `Assigned ${id} → ${result.label}.`)
      : `Repaired the tracker Model cell for ${id} → ${result.label || '(blank)'}.`,
    'Actual execution history (model, date) was not changed.',
  ]);
  if (result.trackerError) {
    console.error(`TRACKER UPDATE FAILED: ${result.trackerError}`);
    console.error('The backlog has the new assignment, but the tracker still shows the old one. '
      + 'Fix the tracker before continuing.');
    process.exitCode = 1;
  }
  if (result.auditError) {
    console.error(`AUDIT FAILED: ${result.auditError}`);
    console.error('The backlog has the new assignment, but the local audit trail does not. '
      + `Report this and re-record it after fixing ${auditFile()}.`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
