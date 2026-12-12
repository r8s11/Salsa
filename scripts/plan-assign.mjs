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
  canonicalModelId,
  canonicalizePolicyAssignment,
  filterViewTasks,
  loadModelGroups,
  modelIdentities,
  modelOwnershipLabel,
  modelPolicyFor,
  parseBacklog,
  parseTracker,
  parseViewFilters,
  validateModelMetadata,
} from './check-plan.mjs';
import { claimsDirectory, listClaims } from './plan-claim.mjs';
import { withPlanLock } from './plan-lock.mjs';
import {
  buildDiscoveryCatalog,
  formatDiscoveryReport,
  resolveModelDiscovery,
} from './plan-model-discovery.mjs';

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
export function applyTrackerAssignment(text, id, label, status = 'todo', { syncStatus = false, date = '' } = {}) {
  const { rows } = parseTracker(text);
  const row = rows.get(id);
  if (!row) {
    return { ok: false, reason: `phases.md has no tracker row for session ${id}; assignment not written` };
  }
  const lines = text.split(/\r?\n/);
  const cells = lines[row.line - 1].split('|');
  if (row.statusIndex < 0) {
    const upgraded = [...cells];
    upgraded.splice(upgraded.length - 1, 0, ` ${status} `, ` ${label} `, ` ${date} `);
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
  if (syncStatus && cell + 1 >= cells.length - 1) {
    return { ok: false, reason: `phases.md:${row.line}: tracker row for session ${id} has no Date cell` };
  }
  if (before === label && (!syncStatus || (row.status === status && cells[cell + 1].trim() === date))) {
    return { ok: true, text, changed: false, before, after: label };
  }
  cells[cell] = ` ${label} `;
  if (syncStatus) {
    cells[cell - 1] = ` ${status} `;
    cells[cell + 1] = ` ${date} `;
  }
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

export function editTaskFields(text, task, changes) {
  const lines = text.split(/\r?\n/);
  const range = recordRange(lines, task.id);
  if (!range) return null;
  if (changes === null) {
    return lines.filter((line, index) => index < range.start || index >= range.end
      || (index > range.start && !/^    [a-z_]+:/.test(line))).join('\n');
  }
  const fields = new Set(Object.keys(changes));
  const updated = lines.filter((line, index) => index <= range.start || index >= range.end
    || !fields.has(line.match(/^    ([a-z_]+):/)?.[1]));
  updated.splice(range.start + 1, 0, ...assignmentLines(
    Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)),
  ));
  return updated.join('\n');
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

// Flat, sorted catalog derived only from the resolved registry.
export function modelCatalog(groups = new Map()) {
  return modelIdentities(groups);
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
      ? history.map((entry) => `${entry.at} ${entry.owner} ${entry.command} ${entry.taskId}`
        + (entry.label === undefined ? '' : ` → ${entry.label || '(none)'}`))
      : ['No plan owner actions recorded yet.']);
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

// One append for a whole bulk change: every entry lands in a single write, so a
// failure cannot leave half of the batch recorded.
export function appendAuditMany(entries, { file = auditFile(), now = new Date() } = {}) {
  if (!entries.length) return [];
  const records = entries.map((entry) => ({ at: now.toISOString(), ...entry }));
  mkdirSync(path.dirname(file), { recursive: true });
  appendFileSync(file, records.map((record) => `${JSON.stringify(record)}\n`).join(''));
  return records;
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

// Assignment text shared by plan:review and saved presets: "model Sol",
// "models A,B", "group design", "prefer A fallback B", "manual" or "any".
export function parseAssignmentText(text) {
  const value = String(text ?? '').trim();
  if (!value) return { error: 'enter a policy, for example model Sol or group design' };
  const [head, ...tail] = value.split(/\s+/);
  const rest = tail.join(' ').trim();
  const lower = head.toLowerCase();
  const values = {
    model: undefined, models: [], groups: [], prefer: undefined, fallback: [], manual: false,
  };
  const list = () => rest.split(',').map((part) => part.trim()).filter(Boolean);
  if (lower === 'clear' || lower === 'none' || lower === 'any') {
    return { assignment: { policy: 'none' } };
  }
  if (lower === 'manual') return { assignment: { policy: 'manual' } };
  if (lower === 'model') {
    const items = list();
    if (items.length !== 1) return { error: 'model needs exactly one identifier; use models for several' };
    values.model = items[0];
  } else if (lower === 'models') {
    values.models = list();
    if (!values.models.length) return { error: 'models needs a comma-separated list' };
  } else if (lower === 'group' || lower === 'groups') {
    values.groups = list();
    if (!values.groups.length) return { error: 'group needs one or more group names' };
  } else if (lower === 'prefer') {
    const match = /^prefer\s+(\S+)(?:\s+fallback\s+(.+))?$/i.exec(value);
    if (!match) return { error: 'use prefer <model> fallback <a,b>' };
    values.prefer = match[1];
    values.fallback = (match[2] ?? '').split(',').map((part) => part.trim()).filter(Boolean);
  } else {
    return {
      error: `unknown policy "${head}"; use model, models, group, manual, prefer, or clear`,
    };
  }
  const policy = policyFromOptions(values);
  if (policy.error) return policy;
  return { assignment: policy.assignment };
}

// Reads an assignment back from recorded metadata (audit `after`, or a task).
// Priority follows the write order in assignmentMetadata, so a preset or a
// repeated assignment keeps the policy it was saved with.
export function assignmentFromMetadata(metadata = {}) {
  if (metadata.preferred_model) {
    return {
      policy: 'preferred',
      preferred: metadata.preferred_model,
      fallback: [...(metadata.fallback_models ?? [])],
    };
  }
  if (Array.isArray(metadata.requested_models) && metadata.requested_models.length) {
    return { policy: 'models', models: [...metadata.requested_models] };
  }
  if (Array.isArray(metadata.requested_model_groups) && metadata.requested_model_groups.length) {
    return { policy: 'groups', groups: [...metadata.requested_model_groups] };
  }
  if (metadata.requested_model === 'owner-choice') return { policy: 'manual' };
  if (metadata.requested_model) return { policy: 'one', model: metadata.requested_model };
  return { policy: 'none' };
}

/** Latest recorded assignment change, newest first, for the repeat shortcut. */
export function previousAssignment(entries = []) {
  for (const entry of [...entries].reverse()) {
    if (entry?.command !== 'assign' || !entry.after) continue;
    const assignment = assignmentFromMetadata(entry.after);
    if (assignment.policy === 'none') continue;
    return { assignment, entry };
  }
  return null;
}

function parseOptions(argv) {
  const values = {
    model: undefined, models: [], groups: [], prefer: undefined, fallback: [], manual: false,
    any: false, owner: undefined, ids: [], status: undefined, search: undefined,
    assigned: false, unassigned: false, assignedModel: undefined, assignedGroup: undefined,
    all: false,
  };
  const flags = {
    dryRun: false, json: false, allowClaimed: false, audit: false, refresh: false,
    noDiscovery: false, yes: false,
  };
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
      case '--refresh':
        flags.refresh = true;
        break;
      case '--no-discovery':
        flags.noDiscovery = true;
        break;
      case '--owner': {
        const value = take();
        if (value === null) return { error: '--owner needs a value' };
        values.owner = value;
        break;
      }
      case '--ids': {
        const value = take();
        if (value === null) return { error: '--ids needs a comma-separated list' };
        values.ids.push(...splitList(value).map(Number));
        break;
      }
      case '--status': {
        const value = take();
        if (value === null) return { error: '--status needs a task status' };
        values.status = value.toLowerCase();
        break;
      }
      case '--search': {
        const value = take();
        if (value === null) return { error: '--search needs text' };
        values.search = value;
        break;
      }
      case '--assigned':
        values.assigned = true;
        break;
      case '--unassigned':
        values.unassigned = true;
        break;
      case '--assigned-model': {
        const value = take();
        if (value === null) return { error: '--assigned-model needs a model identifier' };
        values.assignedModel = value;
        break;
      }
      case '--assigned-group': {
        const value = take();
        if (value === null) return { error: '--assigned-group needs a group name' };
        values.assignedGroup = value;
        break;
      }
      case '--all':
        values.all = true;
        break;
      case '--yes':
        flags.yes = true;
        break;
      default:
        return { error: `unknown option ${flag}` };
    }
  }
  return { values, flags, positionals };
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

// Stage both files before replacing either. Roll back if a replacement or the
// caller's required audit write fails.
export function writePlanPair(changes, finalize = () => {}) {
  const staged = [];
  const applied = [];
  try {
    for (const { file, before, text } of changes) {
      if (text === before) continue;
      const temporary = `${file}.tmp-${process.pid}`;
      writeFileSync(temporary, text, { flag: 'wx' });
      staged.push({ file, before, temporary });
    }
    for (const change of staged) {
      renameSync(change.temporary, change.file);
      applied.push(change);
    }
    finalize();
    return { ok: true };
  } catch (error) {
    const restoration = [];
    for (const { file, before } of applied.reverse()) {
      try { writeFileSync(file, before); } catch (failure) { restoration.push(failure.message); }
    }
    return { ok: false, reason: `plan update failed: ${error.message}`
      + (restoration.length ? `; restoration failed: ${restoration.join('; ')}` : '') };
  } finally {
    for (const { temporary } of staged) rmSync(temporary, { force: true });
  }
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
  requireAudit = false,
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
    if (requireAudit && trackerText === null) return { ok: false, reason: 'review requires a tracker to mirror the assignment' };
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
    const changes = [{ file, before: backlogText, text: result.text }];
    if (tracker?.changed) changes.push({ file: tracker.file, before: trackerText, text: tracker.text });
    const recordAudit = () => {
      payload.audit = appendAudit({
        owner,
        command,
        taskId: id,
        before: result.before,
        after: result.after,
        label,
        worktree: root,
      }, { file: audit ?? auditFile() });
    };
    const saved = writePlanPair(changes, requireAudit ? recordAudit : undefined);
    if (!saved.ok) return saved;
    if (!requireAudit) {
      try { recordAudit(); } catch (error) {
        payload.auditError = `assignment written, but the audit entry failed: ${error.message}`;
      }
    }
    return payload;
  }, { holdMs });
}

// ---- Bulk assignment -------------------------------------------------------
// Selection is read-only. It resolves tasks by id, status, search text or the
// assignment already on record, and reports claimed tasks instead of skipping
// them, so the caller can reject the whole batch before previewing.

export function assignmentValues(task) {
  return Object.values(assignmentOf(task)).flat().map((value) => String(value));
}

function matchesAssignment(task, wanted, groups) {
  if (!wanted) return true;
  if (wanted.has === true) return hasAssignment(task);
  if (wanted.has === false) return !hasAssignment(task);
  if (wanted.model) {
    const canonical = canonicalModelId(wanted.model, groups) ?? wanted.model.toLowerCase();
    return assignmentValues(task).some((value) =>
      (canonicalModelId(value, groups) ?? value.toLowerCase()) === canonical);
  }
  if (wanted.group) {
    return (task.requested_model_groups ?? []).includes(wanted.group);
  }
  return true;
}

/** Parse "ids 11,12 | status=todo | search=metro | assigned | all" text. */
export function parseBulkSelection(raw) {
  const text = String(raw ?? '').trim();
  if (!text) {
    return { error: 'choose a selection: ids=11,12, status=todo, search=text, assigned, unassigned, assignment=model:<id> or all' };
  }
  const selector = {
    ids: null, status: null, search: null, assignment: null, all: false,
  };
  let rest = text;
  const searchMatch = text.match(/(?:^|\s)search=(.*)$/s);
  if (searchMatch) {
    selector.search = searchMatch[1].trim();
    if (!selector.search) return { error: 'search= needs text' };
    rest = text.slice(0, text.indexOf('search=', searchMatch.index)).trim();
  }
  const tokens = rest.split(/\s+/).filter(Boolean);
  for (let offset = 0; offset < tokens.length; offset += 1) {
    const token = tokens[offset];
    const [rawKey, ...valueParts] = token.split(/[=:]/);
    const key = rawKey.toLowerCase();
    let value = valueParts.join(':').trim();
    if (!value && ['ids', 'status', 'assignment'].includes(key)
      && tokens[offset + 1] && !tokens[offset + 1].includes('=')) {
      value = tokens[offset + 1];
      offset += 1;
    }
    switch (key) {
      case 'all':
        selector.all = true;
        break;
      case 'assigned':
        selector.assignment = { has: true };
        break;
      case 'unassigned':
        selector.assignment = { has: false };
        break;
      case 'ids': {
        const ids = value.split(',').map((part) => Number(part.trim()));
        if (!ids.length || ids.some((id) => !Number.isInteger(id) || id <= 0)) {
          return { error: `ids= needs numeric task ids, got "${value}"` };
        }
        selector.ids = [...new Set(ids)];
        break;
      }
      case 'status':
        if (!value) return { error: 'status= needs a task status' };
        selector.status = value.toLowerCase().replace(/[-_]/g, ' ');
        break;
      case 'assignment': {
        const [kind, ...name] = value.split(':');
        const target = name.join(':').trim();
        if (kind === 'model' && target) selector.assignment = { model: target };
        else if (kind === 'group' && target) selector.assignment = { group: target };
        else if (kind === 'none') selector.assignment = { has: false };
        else return { error: 'assignment= needs model:<id>, group:<name> or none' };
        break;
      }
      default:
        if (/^\d+(,\d+)*$/.test(token)) {
          selector.ids = [...new Set(token.split(',').map(Number))];
        } else {
          return { error: `unknown selection "${token}"` };
        }
    }
  }
  if (!selector.ids && !selector.status && !selector.search
    && !selector.assignment && !selector.all) {
    return { error: 'choose at least one selection criterion' };
  }
  return { selector };
}

export function selectBulkTasks(tasks, selector = {}, { groups = new Map(), claims = [] } = {}) {
  const chosen = tasks.filter((task) => {
    if (selector.ids && !selector.ids.includes(task.id)) return false;
    if (selector.status && String(task.status).toLowerCase() !== selector.status) return false;
    if (selector.search) {
      const haystack = [task.id, task.title, task.playbook, ...(task.needs ?? []), ...assignmentValues(task)]
        .join(' ').toLowerCase();
      if (!haystack.includes(selector.search.toLowerCase())) return false;
    }
    return matchesAssignment(task, selector.assignment, groups);
  });
  const records = chosen.map((task) => assignmentRecord(task, claims));
  return {
    ok: true,
    ids: chosen.map((task) => task.id),
    tasks: records,
    claimed: records.filter((record) => record.claim),
  };
}

function claimBlockersFor(ids, claims, { allowClaimed }) {
  return ids.map((id) => assignmentClaimBlocker(id, claims, { allowClaimed })).filter(Boolean);
}

// All-or-nothing bulk write. Every id is checked for a live claim, parsed and
// validated before the first file is staged; the tracker rows are updated in
// the same transaction, and one batched audit write follows the rename.
export function performBulkAssignmentChange({
  file,
  ids = [],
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
  requireAudit = false,
} = {}) {
  const unique = [...new Set(ids.map(Number))];
  if (!unique.length) return { ok: false, reason: 'bulk assignment needs at least one task id' };
  if (unique.some((id) => !Number.isInteger(id) || id <= 0)) {
    return { ok: false, reason: 'bulk assignment ids must be positive integers' };
  }
  if (!existsSync(file)) {
    return { ok: false, reason: 'docs/plans/backlog.yaml is missing; the local plan is unavailable.' };
  }
  return withBacklogLock(file, () => {
    const effectiveClaims = reloadClaims
      ? mergeClaims(claims, listClaims(claimsDirectory()))
      : claims;
    const blockers = claimBlockersFor(unique, effectiveClaims, { allowClaimed });
    if (blockers.length) {
      return { ok: false, reason: blockers.join('; '), taskIds: unique, rejected: 'claimed' };
    }
    const canonical = canonicalizePolicyAssignment(assignment, groups);
    if (canonical.error) return { ok: false, reason: canonical.error, taskIds: unique };
    const backlogText = readFileSync(file, 'utf8');
    const trackerPath = trackerOverride ?? trackerFile(file);
    const trackerText = existsSync(trackerPath) ? readFileSync(trackerPath, 'utf8') : null;
    if (expectedSnapshot && (expectedSnapshot.backlog !== backlogText
      || expectedSnapshot.tracker !== trackerText)) {
      return { ok: false, reason: 'planning files changed during review; restart review before saving' };
    }
    if (requireAudit && trackerText === null) {
      return { ok: false, reason: 'review requires a tracker to mirror the assignment' };
    }

    let text = backlogText;
    let tracker = trackerText;
    const rows = [];
    for (const id of unique) {
      const result = planAssignment({ text, id, assignment: canonical.assignment, groups });
      if (!result.ok) {
        return {
          ok: false, reason: `task ${id}: ${result.reason}`, taskIds: unique, failedTaskId: id,
        };
      }
      text = result.text;
      const row = {
        id,
        title: result.task.title,
        status: result.task.status,
        before: result.before,
        after: result.after,
        label: modelOwnershipLabel(result.afterTask),
        changed: result.changed,
      };
      if (tracker !== null) {
        const applied = applyTrackerAssignment(
          tracker, id, row.label, result.afterTask.status,
        );
        if (!applied.ok) {
          return {
            ok: false, reason: applied.reason, taskIds: unique, failedTaskId: id,
          };
        }
        tracker = applied.text;
        row.tracker = { changed: applied.changed, before: applied.before, after: applied.after };
      }
      rows.push(row);
    }

    const trackerChanged = tracker !== null && tracker !== trackerText;
    const changed = text !== backlogText || trackerChanged;
    const payload = {
      ok: true,
      command,
      owner,
      taskIds: unique,
      changed,
      dryRun,
      tasks: rows,
      tracker: tracker === null
        ? null
        : { file: trackerPath, changed: trackerChanged, rows: rows.map((row) => ({ id: row.id, ...(row.tracker ?? { changed: false }) })) },
    };
    if (dryRun || !write) return payload;
    if (!changed) return payload;
    const changes = [];
    if (text !== backlogText) changes.push({ file, before: backlogText, text });
    if (trackerChanged) changes.push({ file: trackerPath, before: trackerText, text: tracker });
    const recordAudit = () => {
      payload.audit = appendAuditMany(rows
        .filter((row) => row.changed || row.tracker?.changed)
        .map((row) => ({
          owner,
          command,
          taskId: row.id,
          before: row.before,
          after: row.after,
          label: row.label,
          worktree: root,
          bulk: unique.length,
        })), { file: audit ?? auditFile() });
    };
    const saved = writePlanPair(changes, requireAudit ? recordAudit : undefined);
    if (!saved.ok) return saved;
    if (!requireAudit) {
      try { recordAudit(); } catch (error) {
        payload.auditError = `assignments written, but the audit entry failed: ${error.message}`;
      }
    }
    return payload;
  });
}

// Read-only registry + discovery report. Discovery probes are bounded and
// cached (see plan-model-discovery.mjs); this command never assigns a model,
// touches credentials or installs a provider.
async function runModels(flags, file) {
  const errors = [];
  const backlogText = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const groups = loadModelGroups({ backlogText, errors });
  if (errors.length) {
    fail(flags, 'models', { taskId: null }, errors[0]);
    return;
  }
  const configured = modelCatalog(groups);
  const discovery = await resolveModelDiscovery({ enabled: !flags.noDiscovery, refresh: flags.refresh });
  const catalog = discovery.enabled ? buildDiscoveryCatalog({ configured, harnesses: discovery.harnesses }) : [];
  const discoveryPayload = discovery.enabled
    ? {
        enabled: true,
        cachePath: discovery.cachePath,
        cacheWritten: discovery.cacheWritten,
        cacheError: discovery.cacheError ?? null,
        ttlHours: discovery.ttlHours,
        probeTimeoutMs: discovery.probeTimeoutMs,
        harnesses: discovery.harnesses.map(({ models: _models, ...summary }) => summary),
      }
    : { enabled: false };
  output(flags, {
    ok: true,
    command: 'models',
    registry: 'scripts/plan-model-groups.json',
    groups: Object.fromEntries(groups),
    models: Object.fromEntries(configured.map((model) => [model.id, model])),
    aliases: Object.fromEntries(groups.aliases ?? []),
    discovery: discoveryPayload,
    ...(discovery.enabled ? { catalog } : {}),
  }, [
    ...formatGroupLines(groups),
    '',
    ...(discovery.enabled
      ? formatDiscoveryReport(discovery, catalog)
      : ['Model discovery disabled (--no-discovery); registry only.']),
  ]);
}

function printUsage() {
  console.error('usage: plan-assign.mjs <models|assign|unassign|assignments> [ids...] '
    + '[--model <id|alias> | --models <a,b> | --group <name> | --prefer <id> --fallback <a,b> '
    + '| --manual | --any] [--dry-run] [--json] [--allow-claimed]');
  console.error('       bulk: --ids 11,12 | --status <status> | --search <text> | --assigned '
    + '| --unassigned | --assigned-model <id> | --assigned-group <name> | --all  (preview; --yes saves)');
  console.error('       plan-assign.mjs models [--json] [--refresh] [--no-discovery]  (read-only)');
}

export function main() {
  const argv = process.argv.slice(2);
  const [command, ...rest] = argv;
  if (command === 'assignments') {
    runAssignments(rest);
    return;
  }
  const parsed = parseOptions(rest);
  const flags = parsed.flags ?? { dryRun: false, json: argv.includes('--json') };
  if (parsed.error) {
    printUsage();
    fail(flags, command, { taskId: null }, parsed.error);
    return;
  }
  const file = backlogFile();

  if (command === 'models') {
    runModels(flags, file).catch((error) => {
      fail(flags, command, { taskId: null }, error instanceof Error ? error.message : String(error));
    });
    return;
  }

  const plan = loadPlan(file);
  if (!plan.ok) {
    fail(flags, command, { taskId: null }, plan.reason);
    return;
  }
  const claims = listClaims(claimsDirectory());

  if (command !== 'assign' && command !== 'unassign') {
    printUsage();
    process.exitCode = 1;
    return;
  }

  const values = parsed.values;
  const positionalIds = [];
  for (const positional of parsed.positionals ?? []) {
    const numeric = Number(positional);
    if (!Number.isInteger(numeric) || numeric <= 0) {
      fail(flags, command, { taskId: null }, `${command} needs numeric task ids, got "${positional}"`);
      return;
    }
    positionalIds.push(numeric);
  }
  const declaredAssignment = [values.assigned, values.unassigned, values.assignedModel !== undefined,
    values.assignedGroup !== undefined].filter(Boolean).length;
  if (declaredAssignment > 1) {
    fail(flags, command, { taskId: null }, 'choose one assignment filter: --assigned, --unassigned, --assigned-model or --assigned-group');
    return;
  }
  const selector = {
    ids: [...new Set([...positionalIds, ...values.ids])].length
      ? [...new Set([...positionalIds, ...values.ids])]
      : null,
    status: values.status ?? null,
    search: values.search ?? null,
    assignment: values.assigned
      ? { has: true }
      : values.unassigned
        ? { has: false }
        : values.assignedModel !== undefined
          ? { model: values.assignedModel }
          : values.assignedGroup !== undefined
            ? { group: values.assignedGroup }
            : null,
    all: values.all,
  };
  const usesSelection = Boolean(selector.status || selector.search || selector.assignment
    || selector.all || (selector.ids?.length ?? 0) > 1);
  if (!selector.ids && !usesSelection) {
    fail(flags, command, { taskId: null }, `${command} needs a task id or a bulk selection`);
    return;
  }
  const policy = command === 'unassign'
    ? { assignment: { policy: 'none' } }
    : (values ? policyFromOptions(values) : { error: 'no policy given' });
  if (policy.error) {
    fail(flags, command, { taskId: selector.ids?.[0] ?? null }, policy.error);
    return;
  }

  if (usesSelection) {
    const selected = selectBulkTasks(plan.tasks, selector, { groups: plan.groups, claims });
    if (!selected.tasks.length) {
      fail(flags, command, { taskId: null }, 'no open task matches the bulk selection');
      return;
    }
    if (selected.claimed.length) {
      fail(flags, command, { taskIds: selected.ids }, `rejected: ${selected.claimed
        .map((record) => `task ${record.id} is actively claimed by ${record.claim.owner}`)
        .join('; ')}; no task was changed`);
      return;
    }
    const canonical = canonicalizePolicyAssignment(policy.assignment, plan.groups);
    if (canonical.error) {
      fail(flags, command, { taskIds: selected.ids }, canonical.error);
      return;
    }
    const metadata = assignmentMetadata(canonical.assignment);
    const targetTask = plan.tasks.find((entry) => entry.id === selected.ids[0]);
    const targetBase = { ...targetTask };
    for (const key of ASSIGNMENT_KEYS) delete targetBase[key];
    const targetLabel = modelOwnershipLabel({ ...targetBase, ...metadata });
    const previewLines = [
      `Bulk preview: ${selected.tasks.length} task(s) → ${targetLabel || '(none)'}`,
      ...selected.tasks.map((record) =>
        `  ${record.id} — ${record.title} [${record.status}] · now: ${record.label || '(none)'}`),
    ];
    if (flags.dryRun || !flags.yes) {
      output(flags, {
        ok: true,
        command,
        preview: true,
        dryRun: flags.dryRun,
        taskIds: selected.ids,
        target: metadata,
        label: targetLabel,
        tasks: selected.tasks,
      }, [
        ...previewLines,
        flags.dryRun ? 'Dry run: no file written.' : 'Preview only: no file written. Re-run with --yes to save.',
      ]);
      return;
    }
    const bulk = performBulkAssignmentChange({
      file,
      ids: selected.ids,
      assignment: policy.assignment,
      groups: plan.groups,
      claims,
      command,
      owner: values.owner ?? auditOwner(),
      allowClaimed: flags.allowClaimed,
      reloadClaims: true,
    });
    if (!bulk.ok) {
      fail(flags, command, { taskIds: selected.ids }, bulk.reason);
      return;
    }
    const changed = bulk.tasks.filter((row) => row.changed).length;
    output(flags, { ...bulk, preview: false }, [
      ...previewLines,
      bulk.changed
        ? `Assigned ${changed} task(s) → ${targetLabel || '(none)'}; tracker and audit updated.`
        : 'Every selected task already had this assignment; nothing written.',
      'Actual execution history (model, date) was not changed.',
    ]);
    if (bulk.auditError) {
      console.error(`AUDIT FAILED: ${bulk.auditError}`);
      process.exitCode = 1;
    }
    return;
  }

  const id = selector.ids[0];
  const task = plan.tasks.find((entry) => entry.id === id);
  if (!task) {
    fail(flags, command, { taskId: id }, `task ${id} is not an open backlog record`);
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
