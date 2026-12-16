#!/usr/bin/env node
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const planDirectory = path.join(root, 'docs/plans');
const backlogPath = path.join(planDirectory, 'backlog.yaml');
const trackerPath = path.join(planDirectory, 'phases.md');

const OPEN_STATUSES = new Set(['todo', 'in progress', 'in review', 'blocked']);
const TRACKER_STATUSES = new Set([...OPEN_STATUSES, 'done', 'parked', 'cancelled']);
const TASK_KEYS = new Set([
  'id', 'title', 'stage', 'tag', 'status', 'source', 'playbook', 'acceptance',
  'model', 'requested_model', 'requested_models', 'requested_model_groups',
  'preferred_model', 'fallback_models', 'date', 'scope', 'needs', 'capabilities',
  'execution_approval', 'execution_hold', 'owner_work_request', 'owner_work_baseline',
]);
// Reservation and model-policy identifiers. Runner labels and provider ids are
// accepted; spaces and parentheses appear in existing runner names. Control
// characters, list separators and wildcards are not.
const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9 ._:/@()+~-]{0,119}$/;
const GROUP_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;
const MANUAL_MODEL = 'owner-choice';
// Explicit execution capabilities a task can declare as mandatory. A model name
// never implies one.
export const KNOWN_CAPABILITIES = [
  'terminal', 'edit', 'browser', 'images', 'accounts', 'database',
];
const REQUIRED_KEYS = ['id', 'title', 'stage', 'status', 'source', 'playbook', 'needs'];

function lineError(errors, file, line, message) {
  errors.push(`${file}:${line}: ${message}`);
}

function parseValue(raw, errors, file, line) {
  const value = raw.trim();
  if (value.startsWith('"')) {
    if (!value.endsWith('"')) {
      lineError(errors, file, line, 'unterminated quoted value');
      return value.slice(1);
    }
    try {
      return JSON.parse(value);
    } catch {
      lineError(errors, file, line, 'invalid quoted value');
      return value.slice(1, -1);
    }
  }
  if (value.startsWith('[')) {
    if (!value.endsWith(']')) {
      lineError(errors, file, line, 'unterminated inline list');
      return [];
    }
    const inner = value.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(',').map((part) => {
      const item = part.trim();
      return /^\d+$/.test(item) ? Number(item) : item.replace(/^"|"$/g, '');
    });
  }
  if (value === '') {
    lineError(errors, file, line, 'empty value');
    return '';
  }
  return value;
}

export function parseBacklog(text, errors) {
  const file = 'docs/plans/backlog.yaml';
  const tasks = [];
  let current = null;
  let topLevel = null;
  let sawTasks = false;
  const lines = text.split(/\r?\n/);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const lineNumber = index + 1;
    if (!line.trim() || line.trimStart().startsWith('#')) continue;

    if (/^\S/.test(line)) {
      const match = line.match(/^([a-z_]+):\s*(.*)$/);
      if (!match) {
        lineError(errors, file, lineNumber, 'unsupported top-level line');
        continue;
      }
      const [, key, value] = match;
      if (key === 'tasks') {
        if (value.trim()) lineError(errors, file, lineNumber, 'tasks must be a block list');
        sawTasks = true;
        topLevel = 'tasks';
        continue;
      }
      if (key === 'model_groups') {
        if (value.trim()) lineError(errors, file, lineNumber, 'model_groups must be a block map');
        topLevel = 'model_groups';
        continue;
      }
      if (key !== 'version') {
        lineError(errors, file, lineNumber, `unsupported top-level key: ${key}`);
      }
      continue;
    }

    if (topLevel === 'model_groups') {
      if (!/^  [A-Za-z0-9][A-Za-z0-9._-]*:/.test(line)) {
        lineError(errors, file, lineNumber, 'unsupported model_groups line');
      }
      continue;
    }

    const taskStart = line.match(/^  - id:\s*(.+)$/);
    if (taskStart) {
      if (topLevel !== 'tasks') {
        lineError(errors, file, lineNumber, 'task record outside tasks');
      }
      if (current) tasks.push(current);
      current = { line: lineNumber, values: {}, keyLines: {} };
      const idText = String(parseValue(taskStart[1], errors, file, lineNumber));
      const id = Number(idText);
      if (!Number.isInteger(id)) {
        lineError(errors, file, lineNumber, 'task id must be an integer');
      }
      current.values.id = id;
      current.keyLines.id = lineNumber;
      continue;
    }

    if (!current) {
      lineError(errors, file, lineNumber, 'field outside a task record');
      continue;
    }

    const field = line.match(/^    ([a-z_]+):\s*(.*)$/);
    if (!field) {
      lineError(errors, file, lineNumber, 'unsupported task line');
      continue;
    }

    const [, key, raw] = field;
    if (!TASK_KEYS.has(key)) {
      lineError(errors, file, lineNumber, `unsupported task key: ${key}`);
    }
    if (Object.hasOwn(current.values, key)) {
      lineError(
        errors,
        file,
        lineNumber,
        `duplicate key "${key}" for task ${current.values.id} (first on line ${current.keyLines[key]})`,
      );
      continue;
    }
    current.values[key] = parseValue(raw, errors, file, lineNumber);
    current.keyLines[key] = lineNumber;
  }

  if (current) tasks.push(current);
  if (!sawTasks) lineError(errors, file, 1, 'no task records found (missing tasks section)');

  return tasks.map(({ line, values }) => ({ line, ...values }));
}

// Optional top-level group registry. Groups may name runner labels or provider
// model ids; tasks refer to them by name in requested_model_groups.
export function parseModelGroups(text, errors = []) {
  const groups = new Map();
  const lines = text.split(/\r?\n/);
  let inGroups = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const lineNumber = index + 1;
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (/^\S/.test(line)) {
      const match = line.match(/^model_groups:\s*(.*)$/);
      inGroups = Boolean(match);
      if (match && match[1].trim()) {
        lineError(errors, 'docs/plans/backlog.yaml', lineNumber, 'model_groups must be a block map');
      }
      continue;
    }
    if (!inGroups) continue;
    const match = line.match(/^  ([A-Za-z0-9][A-Za-z0-9._-]*):\s*(.*)$/);
    if (!match) {
      lineError(errors, 'docs/plans/backlog.yaml', lineNumber, 'unsupported model_groups line');
      continue;
    }
    const [, name, raw] = match;
    const key = name.toLowerCase();
    if (groups.has(key)) {
      lineError(errors, 'docs/plans/backlog.yaml', lineNumber, `duplicate model group "${name}"`);
      continue;
    }
    const value = parseValue(raw, errors, 'docs/plans/backlog.yaml', lineNumber);
    if (!Array.isArray(value) || !value.length) {
      lineError(errors, 'docs/plans/backlog.yaml', lineNumber, `model group "${name}" must be a non-empty inline list`);
      continue;
    }
    const members = [];
    for (const member of value) {
      const identifier = String(member).trim();
      if (!MODEL_ID.test(identifier)) {
        lineError(errors, 'docs/plans/backlog.yaml', lineNumber, `model group "${name}" has invalid identifier "${member}"`);
        continue;
      }
      members.push(identifier);
    }
    groups.set(key, [...new Set(members.map(normalizeRunner))]);
  }
  return groups;
}

// Reusable groups live in a tracked registry so every checkout and worktree
// resolves the same names, even when docs/plans is not present. A backlog
// `model_groups:` block overrides a group of the same name, keeping groups
// configurable per planning workspace.
export const MODEL_GROUPS_FILE = path.join(root, 'scripts/plan-model-groups.json');
export const DEFAULT_MODEL_GROUP_NAMES = [
  'complex-engineering', 'general-development', 'economy', 'design', 'verification',
];

// Canonical ids and aliases share one normalized index. Group members may be
// canonical ids or declared aliases; both resolve to the canonical id. Provider
// prefixes stay distinct: openai/gpt-6.2-sol never equals opencode-go/gpt-6.2-sol.
export function indexModelIdentities(groups = new Map(), aliases = new Map()) {
  const canonical = new Map();
  for (const members of groups.values()) {
    for (const member of members) canonical.set(normalizeRunner(member), normalizeRunner(member));
  }
  for (const target of aliases.values()) canonical.set(target, target);
  return canonical;
}

function canonicalizeGroupMembers(groups, aliases) {
  const resolved = new Map();
  for (const [name, members] of groups) {
    resolved.set(name, [...new Set(members.map((member) =>
      aliases.get(normalizeRunner(member)) ?? normalizeRunner(member)))]);
  }
  return resolved;
}

export function parseModelGroupRegistry(document, errors = []) {
  const groups = new Map();
  const aliases = new Map();
  const origin = 'scripts/plan-model-groups.json';
  if (!document || typeof document !== 'object' || Array.isArray(document)) {
    errors.push(`${origin}: must be an object with a groups map`);
    return groups;
  }
  if (!document.groups || typeof document.groups !== 'object' || Array.isArray(document.groups)) {
    errors.push(`${origin}: groups must be an object`);
    return groups;
  }
  for (const [name, members] of Object.entries(document.groups)) {
    if (!GROUP_NAME.test(name)) {
      errors.push(`${origin}: invalid group name "${name}"`);
      continue;
    }
    if (!Array.isArray(members) || !members.length) {
      errors.push(`${origin}: group "${name}" must be a non-empty list`);
      continue;
    }
    const validated = [];
    for (const member of members) {
      if (typeof member !== 'string' || !MODEL_ID.test(member)) {
        errors.push(`${origin}: group "${name}" has invalid model identifier ${JSON.stringify(member)}`);
        continue;
      }
      validated.push(member);
    }
    if (!validated.length) continue;
    groups.set(name.toLowerCase(), [...new Set(validated.map(normalizeRunner))]);
  }
  // Registered models by basename: an alias that reads as the basename of two
  // providers is ambiguous, because the reader cannot tell which model it means.
  const byBasename = new Map();
  for (const member of new Set([...groups.values()].flat())) {
    const basename = normalizeRunner(member.split('/').pop());
    if (!byBasename.has(basename)) byBasename.set(basename, []);
    byBasename.get(basename).push(member);
  }
  if (document.aliases !== undefined) {
    if (!document.aliases || typeof document.aliases !== 'object' || Array.isArray(document.aliases)) {
      errors.push(`${origin}: aliases must be an object`);
    } else {
      for (const [alias, target] of Object.entries(document.aliases)) {
        if (!MODEL_ID.test(alias)) {
          errors.push(`${origin}: invalid alias "${alias}"`);
          continue;
        }
        const shared = byBasename.get(normalizeRunner(alias)) ?? [];
        if (shared.length > 1) {
          errors.push(`${origin}: alias "${alias}" is ambiguous: ${shared.join(', ')} `
            + 'share the basename; give the alias a distinct name');
          continue;
        }
        if (typeof target !== 'string' || !MODEL_ID.test(target)) {
          errors.push(`${origin}: alias "${alias}" has an invalid model identifier`);
          continue;
        }
        if (!target.includes('/')) {
          errors.push(`${origin}: alias "${alias}" must point to a provider-qualified model`);
          continue;
        }
        const key = normalizeRunner(alias);
        if (aliases.has(key)) {
          errors.push(`${origin}: duplicate model alias "${alias}"`);
          continue;
        }
        aliases.set(key, normalizeRunner(target));
      }
    }
  }
  const resolved = canonicalizeGroupMembers(groups, aliases);
  const memberIndex = new Map();
  for (const members of resolved.values()) {
    for (const member of members) memberIndex.set(member, member);
  }
  for (const [alias, target] of aliases) {
    // An alias may only shorten a model that a group already registers; a
    // mistyped target would otherwise introduce an unregistered identity.
    if (!memberIndex.has(target)) {
      errors.push(`${origin}: alias "${alias}" points to "${target}", which no model group registers`);
      aliases.delete(alias);
      continue;
    }
    if (memberIndex.has(alias) && memberIndex.get(alias) !== target) {
      errors.push(`${origin}: alias "${alias}" conflicts with canonical model "${memberIndex.get(alias)}"`);
    }
  }
  resolved.aliases = aliases;
  resolved.canonical = indexModelIdentities(resolved, aliases);
  return resolved;
}

export function readModelGroupRegistry(file = MODEL_GROUPS_FILE, errors = []) {
  if (!existsSync(file)) return new Map();
  try {
    return parseModelGroupRegistry(JSON.parse(readFileSync(file, 'utf8')), errors);
  } catch (error) {
    errors.push(`${path.relative(root, file)}: ${error.message}`);
    return new Map();
  }
}

export function mergeModelGroups(defaults = new Map(), overrides = new Map()) {
  const aliases = new Map(defaults instanceof Map ? (defaults.aliases ?? []) : []);
  const merged = canonicalizeGroupMembers(new Map(defaults), aliases);
  for (const [name, members] of overrides) {
    merged.set(name, [...new Set(members.map((member) =>
      aliases.get(normalizeRunner(member)) ?? normalizeRunner(member)))]);
  }
  merged.aliases = aliases;
  merged.canonical = indexModelIdentities(merged, aliases);
  return merged;
}

export function loadModelGroups({ backlogText = '', registry, errors = [] } = {}) {
  const defaults = registry instanceof Map
    ? registry
    : readModelGroupRegistry(MODEL_GROUPS_FILE, errors);
  const overrides = backlogText ? parseModelGroups(backlogText, errors) : new Map();
  return mergeModelGroups(defaults, overrides);
}

function normalizeNeeds(value, errors, origin) {
  if (value === undefined) return null;
  if (Array.isArray(value)) {
    return [...new Set(value.map((item) => {
      if (Number.isInteger(item)) return item;
      const text = String(item).trim();
      if (/^\d+$/.test(text)) return Number(text);
      if (/^(—|-|nothing)$/i.test(text)) return null;
      errors.push(`${origin}: unsupported dependency "${text}"`);
      return null;
    }).filter((item) => item !== null))].sort((a, b) => a - b);
  }
  const text = String(value).trim();
  if (/^(—|-|nothing)$/i.test(text)) return [];
  const ids = text.match(/\d+/g)?.map(Number) ?? [];
  if (!ids.length && text) errors.push(`${origin}: unsupported dependency list "${text}"`);
  return [...new Set(ids)].sort((a, b) => a - b);
}

function parsePlaybookNeeds(text) {
  const line = text.match(/^-?\s*\*\*Needs:\*\*\s*(.*)$/m);
  if (!line) return null;
  const value = line[1].trim();
  if (/^(—|-|nothing)\b/i.test(value)) return [];
  return [...new Set(value.match(/\d+/g)?.map(Number) ?? [])].sort((a, b) => a - b);
}

function sameNeeds(left, right) {
  if (left.length !== right.length) return false;
  const rightSet = new Set(right);
  return left.every((value) => rightSet.has(value));
}

export function parseTracker(text) {
  const rows = new Map();
  const duplicates = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const cells = lines[index].split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells.length < 3 || !/^\d+$/.test(cells[0])) continue;
    const id = Number(cells[0]);
    const statusIndex = cells.findIndex((cell) => TRACKER_STATUSES.has(cell.toLowerCase()));
    const status = statusIndex < 0 ? 'todo' : cells[statusIndex].toLowerCase();
    const needsCell = statusIndex < 0 ? cells[cells.length - 1] : cells[statusIndex - 1];
    const titleIndex = statusIndex < 0 ? cells.length - 2 : statusIndex - 2;
    const titleLink = cells[titleIndex]?.match(/^\[(.*)\]\(([^)]+)\)$/);
    const row = {
      line: index + 1,
      status,
      needsText: needsCell,
      title: titleLink?.[1],
      playbook: titleLink?.[2],
      cells,
      statusIndex,
    };
    if (rows.has(id)) {
      duplicates.push({ id, first: rows.get(id).line, second: row.line });
      continue;
    }
    rows.set(id, row);
  }
  return { rows, duplicates };
}

function archiveSessionIds() {
  const archive = path.join(planDirectory, 'phases-archive.md');
  if (!existsSync(archive)) return [];
  return [...parseTracker(readFileSync(archive, 'utf8')).rows.keys()];
}

// Archived done rows still prove completion. A finished earlier-work session moves
// to phases-archive.md, so its dependents must stay selectable without a second row
// in phases.md. When both files list an id, phases.md wins.
export function withArchivedCompletions(tracker, archiveTracker) {
  if (!archiveTracker) return tracker;
  const rows = new Map(archiveTracker.rows);
  for (const [id, row] of tracker.rows) rows.set(id, row);
  return { ...tracker, rows };
}

function playbookSessionIds() {
  const directory = path.join(planDirectory, 'sessions');
  if (!existsSync(directory)) return [];
  const ids = [];
  for (const source of [directory, path.join(directory, 'completed')]) {
    if (!existsSync(source)) continue;
    for (const entry of readdirSync(source)) {
      const match = entry.match(/^(\d+)-/);
      if (match) ids.push(Number(match[1]));
    }
  }
  return ids;
}

function taskLine(tasks, id) {
  return tasks.find((task) => task.id === id)?.line ?? 1;
}

// Walks the backlog `needs` graph depth first. Only open tasks are expanded; a
// prerequisite id outside the backlog is a finished session and cannot close a loop.
export function findDependencyCycles(tasks) {
  const needs = new Map(
    tasks.filter((task) => Number.isInteger(task.id)).map((task) => [task.id, task.needs ?? []]),
  );
  const state = new Map();
  const path = [];
  const seen = new Set();
  const cycles = [];
  const visit = (id) => {
    const status = state.get(id);
    if (status === 'done') return;
    if (status === 'visiting') {
      const start = path.indexOf(id);
      const cycle = [...path.slice(start), id];
      const key = [...new Set(cycle)].sort((left, right) => left - right).join(',');
      if (!seen.has(key)) {
        seen.add(key);
        cycles.push(cycle);
      }
      return;
    }
    if (!needs.has(id)) return;
    state.set(id, 'visiting');
    path.push(id);
    for (const need of needs.get(id)) visit(need);
    path.pop();
    state.set(id, 'done');
  };
  for (const id of needs.keys()) visit(id);
  return cycles;
}

// Reference and cycle checks for the canonical `needs` lists in backlog.yaml.
// A self-dependency stays reported with its original wording.
export function validateDependencies(tasks, knownIds) {
  const errors = [];
  const known = knownIds instanceof Set ? knownIds : new Set(knownIds);
  for (const task of tasks) {
    for (const need of task.needs ?? []) {
      if (!Number.isInteger(need)) continue;
      if (!known.has(need)) {
        errors.push(
          `backlog.yaml:${task.line}: session ${task.id} needs unknown session ${need}`,
        );
      }
    }
  }
  for (const cycle of findDependencyCycles(tasks)) {
    if (cycle.length === 2 && cycle[0] === cycle[1]) {
      errors.push(`backlog.yaml:${taskLine(tasks, cycle[0])}: session ${cycle[0]} depends on itself`);
      continue;
    }
    errors.push(
      `backlog.yaml:${taskLine(tasks, cycle[0])}: dependency cycle ${cycle.join(' -> ')}`,
    );
  }
  return errors;
}

function validatePlaybook(task, errors) {
  const origin = `backlog.yaml:${task.line} (session ${task.id})`;
  if (typeof task.playbook !== 'string' || !task.playbook) return;
  const playbookPath = path.join(planDirectory, task.playbook);
  if (!playbookPath.startsWith(`${planDirectory}${path.sep}`) || !existsSync(playbookPath)) {
    errors.push(`${origin}: playbook not found: ${task.playbook}`);
    return;
  }
  const text = readFileSync(playbookPath, 'utf8');
  const heading = text.match(/^# Session\s+(\d+):/m);
  if (!heading) {
    errors.push(`${origin}: ${task.playbook} has no "# Session <id>:" heading`);
  } else if (Number(heading[1]) !== task.id) {
    errors.push(`${origin}: playbook heading names session ${heading[1]}, expected ${task.id}`);
  }
  const playbookNeeds = parsePlaybookNeeds(text);
  if (playbookNeeds === null) {
    errors.push(`${origin}: ${task.playbook} has no "**Needs:**" line`);
  } else if (Array.isArray(task.needs) && !sameNeeds(task.needs, playbookNeeds)) {
    errors.push(
      `${origin}: needs [${task.needs.join(', ')}] disagree with ${task.playbook} `
      + `[${playbookNeeds.join(', ')}]`,
    );
  }
  if (task.acceptance) {
    const acceptancePath = path.join(planDirectory, task.acceptance);
    if (!existsSync(acceptancePath)) {
      errors.push(`${origin}: acceptance file not found: ${task.acceptance}`);
    }
  }
}

// Validates one assignment policy: any (no fields), one specific model, a list
// of allowed models, named groups, preferred-with-fallback, or manual only.
export function validateModelMetadata(task, modelGroups = new Map()) {
  const errors = [];
  const policies = ['requested_model', 'requested_models', 'requested_model_groups', 'preferred_model']
    .filter((key) => task[key] !== undefined);
  if (policies.length > 1) {
    errors.push(`only one of ${policies.join(', ')} may be recorded`);
  }
  const strictIdentities = modelGroups instanceof Map
    && ((modelGroups.canonical?.size ?? 0) > 0 || modelGroups.size > 0);
  const identityOf = (value) =>
    canonicalModelId(value, modelGroups) ?? normalizeRunner(value);
  const checkKnown = (value, label) => {
    if (!strictIdentities || typeof value !== 'string' || !value.trim()) return;
    const problem = modelResolutionError(value, modelGroups);
    if (problem) errors.push(`${label} ${problem}`);
  };
  const checkId = (value, label) => {
    if (typeof value !== 'string' || !value.trim()) {
      errors.push(`${label} must be a non-empty model identifier`);
      return;
    }
    if (!MODEL_ID.test(value.trim())) {
      errors.push(`${label} "${value}" is not a valid model identifier`);
      return;
    }
    checkKnown(value, label);
  };
  if (task.requested_model !== undefined) {
    if (typeof task.requested_model !== 'string') {
      errors.push('requested_model must be a string');
    } else if (task.requested_model !== MANUAL_MODEL) {
      checkId(task.requested_model, 'requested_model');
    }
  }
  if (task.requested_models !== undefined) {
    if (!Array.isArray(task.requested_models)) {
      errors.push('requested_models must be an inline list');
    } else if (task.requested_models.length < 2) {
      errors.push('requested_models must list at least two models; use requested_model for one');
    } else {
      const seen = new Set();
      for (const model of task.requested_models) {
        checkId(model, 'requested_models');
        if (typeof model !== 'string') continue;
        const key = identityOf(model);
        if (seen.has(key)) errors.push(`requested_models repeats "${model}"`);
        seen.add(key);
      }
    }
  }
  if (task.requested_model_groups !== undefined) {
    if (!Array.isArray(task.requested_model_groups) || !task.requested_model_groups.length) {
      errors.push('requested_model_groups must be a non-empty inline list');
    } else {
      const declared = [...modelGroups.keys()];
      for (const group of task.requested_model_groups) {
        if (typeof group !== 'string' || !GROUP_NAME.test(group.trim())) {
          errors.push(`requested_model_groups has invalid group name "${group}"`);
          continue;
        }
        if (!modelGroups.has(group.trim().toLowerCase())) {
          errors.push(
            `unknown model group "${group}"${declared.length ? ` (declared: ${declared.join(', ')})` : ' (no model_groups declared)'}`,
          );
        }
      }
    }
  }
  if (task.preferred_model !== undefined || task.fallback_models !== undefined) {
    checkId(task.preferred_model, 'preferred_model');
    if (!Array.isArray(task.fallback_models) || !task.fallback_models.length) {
      errors.push('fallback_models must be a non-empty inline list');
    } else {
      for (const model of task.fallback_models) checkId(model, 'fallback_models');
      if (typeof task.preferred_model === 'string'
        && task.fallback_models.some((model) => identityOf(model) === identityOf(task.preferred_model))) {
        errors.push('preferred_model must not also be a fallback');
      }
    }
  }
  return errors;
}

function validateTask(task, errors, modelGroups = new Map()) {
  const origin = `backlog.yaml:${task.line} (session ${task.id})`;
  for (const key of REQUIRED_KEYS) {
    if (!Object.hasOwn(task, key)) errors.push(`${origin}: missing required key "${key}"`);
  }
  if (!OPEN_STATUSES.has(task.status)) {
    errors.push(`${origin}: status "${task.status}" is not an open status (${[...OPEN_STATUSES].join(', ')})`);
  }
  if (!Array.isArray(task.needs)) {
    errors.push(`${origin}: needs must be an inline list`);
  }
  if (task.capabilities !== undefined) {
    if (!Array.isArray(task.capabilities)) {
      errors.push(`${origin}: capabilities must be an inline list`);
    } else {
      for (const capability of task.capabilities) {
        if (!KNOWN_CAPABILITIES.includes(capability)) {
          errors.push(
            `${origin}: unknown capability "${capability}" (${KNOWN_CAPABILITIES.join(', ')})`,
          );
        }
      }
    }
  }
  if (task.execution_approval !== undefined && !['pending', 'approved'].includes(task.execution_approval)) {
    errors.push(`${origin}: execution_approval must be pending or approved`);
  }
  if (task.execution_hold !== undefined && task.execution_hold !== 'held') {
    errors.push(`${origin}: execution_hold must be held when set`);
  }
  if ((task.owner_work_request !== undefined || task.owner_work_baseline !== undefined)
    && (typeof task.owner_work_request !== 'string' || !task.owner_work_request.trim()
      || !/^[a-f0-9]{64}$/.test(task.owner_work_baseline ?? ''))) {
    errors.push(`${origin}: owner work request must have a note and a SHA-256 handoff baseline`);
  }
  if (Boolean(task.model) !== Boolean(task.date)) {
    errors.push(`${origin}: model and date must be recorded together`);
  }
  for (const message of validateModelMetadata(task, modelGroups)) {
    errors.push(`${origin}: ${message}`);
  }
  validatePlaybook(task, errors);
}

export function validateTracker(tasks, tracker, errors) {
  for (const duplicate of tracker.duplicates) {
    errors.push(
      `phases.md:${duplicate.second}: duplicate tracker row for session ${duplicate.id} `
      + `(first on line ${duplicate.first})`,
    );
  }
  for (const task of tasks) {
    const row = tracker.rows.get(task.id);
    if (!row) {
      errors.push(`phases.md: no tracker row for open session ${task.id}`);
      continue;
    }
    const trackerNeeds = normalizeNeeds(row.needsText, errors, `phases.md:${row.line} (session ${task.id})`);
    if (Array.isArray(task.needs) && !sameNeeds(task.needs, trackerNeeds ?? [])) {
      errors.push(
        `phases.md:${row.line}: needs [${(trackerNeeds ?? []).join(', ')}] disagree with `
        + `backlog.yaml session ${task.id} [${task.needs.join(', ')}]`,
      );
    }
    if (row.status !== task.status) {
      errors.push(
        `phases.md:${row.line}: status "${row.status}" disagrees with `
        + `backlog.yaml session ${task.id} "${task.status}"`,
      );
    }
    if (row.title !== task.title) {
      errors.push(
        `phases.md:${row.line}: title "${row.title ?? '(missing link)'}" disagrees with `
        + `backlog.yaml session ${task.id} "${task.title}"`,
      );
    }
    if (row.playbook !== task.playbook) {
      errors.push(
        `phases.md:${row.line}: playbook "${row.playbook ?? '(missing link)'}" disagrees with `
        + `backlog.yaml session ${task.id} "${task.playbook}"`,
      );
    }
    // Legacy index rows carry no Model/Date columns, so they cannot mirror an
    // assignment. Only status-bearing rows are checked.
    if (row.statusIndex >= 0) {
      const model = row.cells[row.statusIndex + 1] ?? '';
      const date = row.cells[row.statusIndex + 2] ?? '';
      const reservationTokens = modelAssignmentTokens(task);
      if (reservationTokens.length) {
        const expected = modelOwnershipLabel(task);
        if (!assignmentLabelMatches(model, expected)) {
          errors.push(
            `phases.md:${row.line}: model "${model || '(blank)'}" does not match `
            + `the backlog assignment "${expected}" for session ${task.id}`,
          );
        }
      } else if (task.model) {
        if (model !== task.model || date !== task.date) {
          errors.push(
            `phases.md:${row.line}: runner "${model || '(blank)'}" ${date || '(blank date)'} `
            + `disagrees with backlog.yaml session ${task.id} "${task.model}" ${task.date}`,
          );
        }
      } else if (model || date) {
        errors.push(
          `phases.md:${row.line}: records runner "${model}" ${date} but backlog.yaml `
          + `session ${task.id} has no actual runner`,
        );
      }
    }
  }
}

export function modelAssignmentTokens(task) {
  if (task.requested_model) return [task.requested_model];
  if (Array.isArray(task.requested_models)) return task.requested_models;
  if (Array.isArray(task.requested_model_groups)) return task.requested_model_groups;
  if (task.preferred_model) return [task.preferred_model, ...(task.fallback_models ?? [])];
  return [];
}

// The tracker may keep the earlier single-model spelling `Sol (reserved)` for a
// `reserved: Sol` backlog label. Any other difference is drift and fails.
export function assignmentLabelMatches(cell, expected) {
  const normalize = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
  const actual = normalize(cell);
  const wanted = normalize(expected);
  if (actual === wanted) return true;
  const legacy = /^(.*) \(reserved\)$/.exec(actual);
  return Boolean(legacy && wanted === `reserved: ${normalize(legacy[1])}`);
}

export function modelOwnershipLabel(task) {
  if (task.requested_model) return `reserved: ${task.requested_model}`;
  if (Array.isArray(task.requested_models) && task.requested_models.length) {
    return `reserved: ${task.requested_models.join(' or ')}`;
  }
  if (Array.isArray(task.requested_model_groups) && task.requested_model_groups.length) {
    return `reserved group: ${task.requested_model_groups.join(', ')}`;
  }
  if (task.preferred_model) {
    return `preferred: ${task.preferred_model}; fallback: ${(task.fallback_models ?? []).join(', ')}`;
  }
  return task.model ?? '';
}

function hasAssignmentMetadata(task) {
  return Boolean(task.requested_model
    || task.requested_models?.length
    || task.requested_model_groups?.length
    || task.preferred_model);
}

// Human-readable assignment view: what policy applies, which models or groups a
// runner must belong to, and what that restriction means before execution.
export function assignmentView(task, modelGroups = new Map()) {
  const policy = modelPolicyFor(task, modelGroups);
  const groups = Array.isArray(task.requested_model_groups) ? task.requested_model_groups : [];
  const label = {
    any: 'any', specific: 'single', allowed: 'multiple', groups: 'groups',
    preferred: 'preferred', manual: 'manual',
  }[policy.mode] ?? policy.mode;
  let models = '—';
  let restriction = 'none (any runner)';
  if (policy.mode === 'specific') {
    models = `requested: ${task.requested_model}`;
    restriction = `runner must be ${task.requested_model}`;
  } else if (policy.mode === 'manual') {
    models = 'owner-choice';
    restriction = 'administrative label; any runner';
  } else if (policy.mode === 'allowed') {
    models = task.requested_models.join(', ');
    restriction = `runner must be one of ${task.requested_models.join(', ')}`;
  } else if (policy.mode === 'groups') {
    const members = groups.flatMap((name) => modelGroups.get(normalizeRunner(name)) ?? []);
    models = members.length ? members.join(', ') : '—';
    restriction = `runner must be in ${groups.length === 1 ? 'group' : 'groups'} ${groups.join(', ')}`;
  } else if (policy.mode === 'preferred') {
    const fallback = Array.isArray(task.fallback_models) ? task.fallback_models : [];
    models = `preferred: ${task.preferred_model}; fallback: ${fallback.join(', ')}`;
    restriction = `runner must be ${task.preferred_model}, then ${fallback.join(', ')}`;
  }
  return {
    policy: label,
    models,
    groups: groups.join(', ') || '—',
    restriction,
  };
}

export function filterViewTasks(tasks, filters = {}, modelGroups = new Map()) {
  return tasks.filter((task) => {
    if (filters.only === 'unassigned' && hasAssignmentMetadata(task)) return false;
    if (filters.only === 'reserved' && !hasAssignmentMetadata(task)) return false;
    if (filters.manual && task.requested_model !== MANUAL_MODEL) return false;
    if (filters.group
      && !(task.requested_model_groups ?? [])
        .some((name) => normalizeRunner(name) === normalizeRunner(filters.group))) {
      return false;
    }
    if (filters.model
      && (!hasAssignmentMetadata(task) || task.requested_model === MANUAL_MODEL
        || !matchesModelPolicy(task, filters.model, modelGroups))) {
      return false;
    }
    return true;
  });
}

// Validates the review filters against the resolved group registry so a typo
// cannot silently list every task.
export function parseViewFilters(argv, modelGroups = new Map()) {
  const filters = { only: null, group: null, model: null, manual: false };
  for (let index = 0; index < argv.length; index += 1) {
    const [flag, inline] = argv[index].split(/=(.*)/s);
    if (flag === '--owner-choice' || flag === '--manual') {
      filters.manual = true;
      continue;
    }
    if (flag === '--unassigned' || flag === '--reserved') {
      const only = flag.slice(2);
      if (filters.only && filters.only !== only) {
        return { error: '--unassigned and --reserved cannot be combined' };
      }
      filters.only = only;
      continue;
    }
    if (flag !== '--group' && flag !== '--model') continue;
    let value = inline;
    if (value === undefined) {
      const next = argv[index + 1];
      if (next === undefined || next.startsWith('--')) {
        return { error: `${flag} needs a value` };
      }
      value = next;
      index += 1;
    }
    value = value.trim();
    if (flag === '--group') {
      if (!modelGroups.has(normalizeRunner(value))) {
        return {
          error: `unknown model group "${value}" (declared: ${[...modelGroups.keys()].join(', ') || 'none'})`,
        };
      }
      filters.group = value;
    } else {
      const problem = modelResolutionError(value, modelGroups);
      if (problem) return { error: `--model ${problem}` };
      filters.model = canonicalModelId(value, modelGroups) ?? value;
    }
  }
  return { filters };
}

function claimLabel(task, claims, { heartbeat = false } = {}) {
  const claim = claims.find((entry) => entry.sessionId === task.id);
  if (!claim) return '—';
  const state = claim.state === 'active' ? 'active' : 'stale';
  return heartbeat
    ? `${claim.owner} (${state}) heartbeat ${claim.heartbeatAt}`
    : `${claim.owner} (${state})`;
}

// Open-task review table in backlog order. Assignment columns come before the
// playbook so a restriction is visible before a runner starts the task.
export function formatView(tasks, {
  claims = [], modelGroups = new Map(), filters = {}, compact = false, approvalCounts = null,
} = {}) {
  const escape = (value) => String(value ?? '').replaceAll('|', '\\|').replace(/\s+/g, ' ').trim();
  const visible = filterViewTasks(tasks, filters, modelGroups);
  const notes = [];
  if (filters.only) notes.push(filters.only);
  if (filters.manual) notes.push('owner-choice');
  if (filters.group) notes.push(`group ${filters.group}`);
  if (filters.model) notes.push(`model ${filters.model}`);
  const footer = `Filters: ${notes.join(', ') || 'none'} · ${visible.length} of ${tasks.length} open tasks.`;
  const approvalLine = approvalCounts ? formatApprovalCounts(approvalCounts) : null;
  if (compact) {
    const blocks = ['<!-- Generated from docs/plans/backlog.yaml. Do not edit by hand. -->', ''];
    for (const [index, task] of visible.entries()) {
      const view = assignmentView(task, modelGroups);
      blocks.push(
        `${index + 1}. ${task.id} — ${task.title} [${task.status}]`,
        `   Stage: ${task.stage} · Needs: ${task.needs.join(', ') || '—'}`,
        `   Assignment: ${view.policy} · Models: ${view.models} · Groups: ${view.groups}`,
        `   Restriction: ${view.restriction}`,
        `   Claim: ${claimLabel(task, claims, { heartbeat: true })}`,
        `   Playbook: ${task.playbook}`,
        '',
      );
    }
    blocks.push(footer);
    if (approvalLine) blocks.push(approvalLine);
    return `${blocks.join('\n')}\n`;
  }
  const rows = visible.map((task, index) => {
    const view = assignmentView(task, modelGroups);
    return `| ${index + 1} | ${task.id} | ${escape(task.title)} | ${escape(task.status)} `
      + `| ${escape(task.stage)} | ${task.needs.join(', ') || '—'} | ${view.policy} `
      + `| ${escape(view.models)} | ${escape(view.groups)} | ${escape(view.restriction)} `
      + `| ${escape(claimLabel(task, claims))} `
      + `| [${escape(task.playbook)}](${escape(task.playbook)}) |`;
  });
  const lines = [
    '<!-- Generated from docs/plans/backlog.yaml. Do not edit by hand. -->',
    '',
    '| Priority | ID | Task | Status | Stage | Needs | Policy | Models | Groups '
      + '| Restriction | Claim | Playbook |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|',
    ...rows,
    '',
    footer,
    ...(approvalLine ? [approvalLine] : []),
  ];
  return `${lines.join('\n')}\n`;
}

// Owner approval inbox. A task lands in at most one group, and the groups keep
// three different things apart: owner authorization to execute, technical
// verification evidence, and owner acceptance of a verified task. Missing
// evidence is never an approval item, and an owner action never replaces a
// mandatory acceptance criterion.
export const APPROVAL_GROUPS = [
  { key: 'authorization', label: 'Awaiting owner authorization' },
  { key: 'acceptance', label: 'Awaiting acceptance approval' },
  { key: 'assignment', label: 'Awaiting model assignment' },
  { key: 'decision', label: 'Awaiting an owner decision' },
  { key: 'evidence', label: 'Blocked by missing verification evidence' },
];
export const APPROVAL_GROUP_KEYS = APPROVAL_GROUPS.map((group) => group.key);

// Older groups resolve by key; the label always comes from the canonical list.
export function approvalLabel(key) {
  return APPROVAL_GROUPS.find((group) => group.key === key)?.label ?? String(key ?? '—');
}

// Classifies one open task from existing metadata only. `evidence` is the result
// of the acceptance-evidence review, passed in so this stays pure and testable.
// An unavailable or incomplete verification record fails closed: it is evidence
// work, never an owner approval.
export function classifyApproval(task, { evidence = null } = {}) {
  const verification = evidence ?? { available: false, blockers: [], summary: '—' };
  const blockers = Array.isArray(verification.blockers) ? verification.blockers : [];
  const base = {
    id: task.id,
    title: task.title,
    status: task.status,
    evidence: verification.summary || '—',
  };
  const item = (group, reason, action, kind, eligible = false) => ({
    ...base,
    group,
    label: approvalLabel(group),
    reason,
    action,
    eligible,
    kind,
    blockerKind: kind,
    blockerLabel: kind === 'human-input' ? 'human-input blocker' : 'technical blocker',
  });
  if (task.execution_hold !== undefined) {
    return item('decision', 'the owner placed execution on hold',
      'remove the hold in plan:review when execution may resume', 'human-input');
  }
  if (task.status === 'blocked') {
    return item('decision', 'the task status is blocked',
      'decide the unblocking step before it can be selected again', 'human-input');
  }
  if (task.status === 'in review') {
    if (!verification.available) {
      return item('evidence', 'the verification record could not be read',
        'record the handoff and rerun the acceptance checks', 'technical');
    }
    if (blockers.length) {
      return item('evidence', blockers.join('; '),
        'supply the missing verification evidence and rerun the acceptance checks; '
        + 'owner approval cannot replace it', 'technical');
    }
    return null;
  }
  return null;
}

// Builds the inbox from open tasks. `evidenceFor` returns
// `{ available, blockers, summary }`; without it every in-review task fails
// closed into the evidence group.
export function buildApprovalInbox(tasks, {
  getBlocker = () => null, evidenceFor = null, modelGroups = new Map(),
} = {}) {
  const groups = Object.fromEntries(APPROVAL_GROUPS.map((group) => [group.key, []]));
  for (const task of tasks) {
    const prerequisite = (task.needs ?? [])
      .map((id) => ({ id, reason: getBlocker(id) }))
      .find((entry) => entry.reason);
    const evidence = typeof evidenceFor === 'function' ? evidenceFor(task) : null;
    const approval = classifyApproval(task, {
      policy: modelPolicyFor(task, modelGroups),
      prerequisite: prerequisite ? `${prerequisite.id} ${prerequisite.reason}` : null,
      evidence,
    });
    if (approval) groups[approval.group].push(approval);
  }
  const counts = Object.fromEntries(
    APPROVAL_GROUPS.map((group) => [group.key, groups[group.key].length]),
  );
  counts.total = APPROVAL_GROUPS.reduce((sum, group) => sum + counts[group.key], 0);
  return { groups, counts };
}

export function formatApprovalCounts(counts) {
  const parts = APPROVAL_GROUPS.map((group) => `${group.key} ${counts?.[group.key] ?? 0}`);
  return `Approvals: ${parts.join(' · ')} · total ${counts?.total ?? 0}`;
}

function handoffBody(text) {
  const heading = /^## Handoff\b[^\n]*\n/m.exec(text);
  if (!heading) return null;
  const start = heading.index + heading[0].length;
  const remainder = text.slice(start);
  const nextSection = remainder.search(/^##\s+/m);
  return (nextSection < 0 ? remainder : remainder.slice(0, nextSection)).trim();
}

export function hasHandoffEvidence(text) {
  const body = handoffBody(text);
  if (!body) return false;
  const evidenceLines = [...body.matchAll(/^\s*(?:[-*]\s*)?(?:\*\*)?(?:Evidence|Checks):(?:\*\*)?\s*(.*)$/gim)]
    .map((match) => match[1]);
  if (!evidenceLines.length || evidenceLines.some((line) => /\b(?:not run|blocked|failed?|unknown|incomplete)\b/i.test(line))) {
    return false;
  }
  return evidenceLines.some((line) =>
    /\b(?:passed?|successful?|exit(?: code)?\s*0|0 errors?)\b/i.test(line),
  );
}

// A playbook handoff with recorded files, checks, evidence or a closeout means the
// change was implemented. It never means the task is accepted: acceptance still
// needs a `done` tracker row and positive evidence.
export function hasImplementationRecord(text) {
  const body = handoffBody(text);
  if (!body) return false;
  if (/^#{2,3}\s+Closeout\b/m.test(body)) return true;
  return /^\s*[-*]\s*(\*\*)?(Files(\/symbols)?|Checks|Evidence|Behavior|Deployment|Rollback)(\*\*)?\s*:/m.test(body);
}

export function getPrerequisiteBlocker(id, tracker, readPlaybook) {
  const row = tracker.rows.get(id);
  if (!row) return 'has no tracker completion row';
  if (row.status !== 'done') return `tracker status is "${row.status}", not "done"`;
  if (!row.playbook) return 'has no linked playbook';
  const text = readPlaybook(row.playbook);
  if (typeof text !== 'string') return `playbook "${row.playbook}" is unavailable`;
  if (!hasHandoffEvidence(text)) return 'has no positive handoff evidence';
  return null;
}

// Runner and reservation identifiers use the backlog spelling: "Sol", "OpenCode",
// a provider model id such as "openrouter/...:free", or the "owner-choice"
// reservation. Comparison is exact apart from case and repeated whitespace, and
// never infers capability from a name.
export function normalizeRunner(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

// Every registered identity with its groups and declared aliases. This is the
// one catalog derived from the resolved registry; callers never keep a copy.
export function modelIdentities(modelGroups = new Map()) {
  const models = new Map();
  const ensure = (identifier) => {
    const key = normalizeRunner(identifier);
    if (!models.has(key)) models.set(key, { id: key, groups: [], aliases: [] });
    return models.get(key);
  };
  for (const [name, members] of modelGroups) {
    for (const member of members) ensure(member).groups.push(name);
  }
  for (const [alias, target] of modelGroups.aliases ?? []) ensure(target).aliases.push(alias);
  return [...models.values()]
    .map((entry) => ({
      ...entry,
      groups: [...new Set(entry.groups)].sort(),
      aliases: [...new Set(entry.aliases)].sort(),
    }))
    .sort((left, right) => left.id.localeCompare(right.id));
}

// Ranked, searchable matches over canonical ids, aliases, basenames and group
// names. A query that fits several models returns all of them, so a picker or an
// error can show the choices instead of choosing a provider.
export function searchModels(query, modelGroups = new Map()) {
  const text = normalizeRunner(query);
  const scored = [];
  for (const model of modelIdentities(modelGroups)) {
    const basename = model.id.split('/').pop();
    let rank = 0;
    if (!text) rank = 1;
    else if (model.id === text || model.aliases.includes(text)) rank = 5;
    else if (basename === text) rank = 4;
    else if (model.aliases.some((alias) => alias.startsWith(text))) rank = 3;
    else if (model.id.includes(text)) rank = 2;
    else if (basename.includes(text) || model.groups.some((group) => group.includes(text))) rank = 1;
    if (rank) scored.push({ ...model, rank });
  }
  return scored
    .sort((left, right) => right.rank - left.rank || left.id.localeCompare(right.id))
    .map(({ rank, ...model }) => model);
}

// Resolves an identifier to its canonical id, or null when the registry does
// not know it. A plain group map without a registry index still treats its
// members as canonical, so older callers keep working.
export function canonicalModelId(identifier, modelGroups = new Map()) {
  const normalized = normalizeRunner(identifier);
  if (!normalized) return null;
  if (!(modelGroups instanceof Map)) return null;
  if (modelGroups.aliases?.has(normalized)) return modelGroups.aliases.get(normalized);
  if (modelGroups.canonical?.has(normalized)) return normalized;
  for (const members of modelGroups.values()) {
    if (Array.isArray(members) && members.some((member) => normalizeRunner(member) === normalized)) {
      return normalized;
    }
  }
  return null;
}

// Rejection reason for an unknown or unqualified identifier. Never guesses a
// provider: a bare basename must be given as a provider-qualified id or alias.
export function modelResolutionError(identifier, modelGroups = new Map()) {
  const text = String(identifier ?? '').trim();
  if (!text) return 'a model identifier is required';
  if (!MODEL_ID.test(text)) return `"${text}" is not a valid model identifier`;
  if (canonicalModelId(text, modelGroups)) return null;
  const normalized = normalizeRunner(text);
  const candidates = [...(modelGroups?.canonical?.keys() ?? [])]
    .filter((id) => id.endsWith(`/${normalized}`));
  if (candidates.length > 1) {
    return `"${text}" is ambiguous across providers: ${candidates.join(', ')}; use one provider-qualified id`;
  }
  if (candidates.length === 1) {
    return `"${text}" is not provider-qualified; did you mean ${candidates[0]}?`;
  }
  if (!normalized.includes('/')) {
    return `"${text}" has no declared alias; use a provider-qualified model id`;
  }
  return `unknown model identifier "${text}"; add it to scripts/plan-model-groups.json`;
}

export function canonicalizePolicyAssignment(assignment, modelGroups = new Map()) {
  const resolve = (value, label) => {
    const problem = modelResolutionError(value, modelGroups);
    if (problem) return { error: `${label}: ${problem}` };
    return { value: canonicalModelId(value, modelGroups) ?? value };
  };
  if (assignment.policy === 'one') {
    const result = resolve(assignment.model, '--model');
    return result.error ? result : { assignment: { ...assignment, model: result.value } };
  }
  if (assignment.policy === 'models') {
    const models = [];
    for (const model of assignment.models) {
      const result = resolve(model, '--models');
      if (result.error) return result;
      models.push(result.value);
    }
    return { assignment: { ...assignment, models } };
  }
  if (assignment.policy === 'preferred') {
    const preferred = resolve(assignment.preferred, '--prefer');
    if (preferred.error) return preferred;
    const fallback = [];
    for (const model of assignment.fallback) {
      const result = resolve(model, '--fallback');
      if (result.error) return result;
      fallback.push(result.value);
    }
    return { assignment: { ...assignment, preferred: preferred.value, fallback } };
  }
  return { assignment };
}

export function matchesReservation(reservation, runner, modelGroups = new Map()) {
  const wanted = normalizeRunner(reservation);
  const actual = normalizeRunner(runner);
  if (!wanted || !actual) return false;
  return (canonicalModelId(reservation, modelGroups) ?? wanted)
    === (canonicalModelId(runner, modelGroups) ?? actual);
}

// Resolves the assignment policy without changing the legacy meaning of
// requested_model: one specific runner, or "owner-choice" for manual assignment.
export function modelPolicyFor(task, modelGroups = new Map()) {
  const groupNames = Array.isArray(task.requested_model_groups)
    ? task.requested_model_groups
    : [];
  const groupModels = groupNames.flatMap((name) =>
    modelGroups.get(String(name).trim().toLowerCase()) ?? []);
  const allowed = [
    ...(task.requested_model ? [task.requested_model] : []),
    ...(Array.isArray(task.requested_models) ? task.requested_models : []),
    ...groupModels,
  ];
  const mode = task.preferred_model
    ? 'preferred'
    : task.requested_model === MANUAL_MODEL
      ? 'manual'
      : task.requested_model
        ? 'specific'
        : (task.requested_models?.length)
          ? 'allowed'
          : groupNames.length
            ? 'groups'
            : 'any';
  return {
    mode,
    allowed: [...new Set(allowed.map(normalizeRunner).filter(Boolean))],
    groups: groupNames,
    preferred: task.preferred_model ?? null,
    fallback: Array.isArray(task.fallback_models) ? task.fallback_models : [],
  };
}

export function matchesModelPolicy(task, runner, modelGroups = new Map()) {
  const policy = modelPolicyFor(task, modelGroups);
  if (policy.mode === 'any' || policy.mode === 'manual') return true;
  if (!normalizeRunner(runner)) return false;
  if (policy.mode === 'preferred') {
    return [policy.preferred, ...policy.fallback]
      .some((model) => matchesReservation(model, runner, modelGroups));
  }
  return policy.allowed.some((model) => matchesReservation(model, runner, modelGroups));
}

export function modelPolicyLabel(task) {
  const policy = modelPolicyFor(task);
  if (policy.mode === 'specific' || policy.mode === 'manual') {
    return `reserved for ${task.requested_model}`;
  }
  if (policy.mode === 'allowed') {
    return `reserved for one of ${task.requested_models.join(', ')}`;
  }
  if (policy.mode === 'groups') {
    const noun = task.requested_model_groups.length === 1 ? 'group' : 'groups';
    return `reserved for ${noun} ${task.requested_model_groups.join(', ')}`;
  }
  if (policy.mode === 'preferred') {
    return `preferred for ${task.preferred_model}, fallback ${task.fallback_models.join(', ')}`;
  }
  return 'unassigned';
}

// Explicit model restrictions require a matching runner. The legacy
// owner-choice label does not identify a restricted model.
export function claimAssignmentBlocker(task, runner, modelGroups = new Map()) {
  const policy = modelPolicyFor(task, modelGroups);
  if (policy.mode === 'any' || policy.mode === 'manual') return null;
  const label = modelPolicyLabel(task);
  if (!normalizeRunner(runner)) {
    return `${label}; pass --runner <model> so the claim matches the assignment`;
  }
  if (matchesModelPolicy(task, runner, modelGroups)) return null;
  const allowed = (policy.mode === 'preferred'
    ? [policy.preferred, ...policy.fallback]
    : policy.allowed)
    .map((model) => canonicalModelId(model, modelGroups) ?? model);
  return `${label}; runner ${runner} is not allowed (allowed: ${allowed.join(', ') || 'none'})`;
}

// Lifecycle uses the existing backlog statuses plus the playbook handoff, so no
// new status value is needed. `accepted` is derived from the tracker, never from
// a commit.
export function lifecycleOf(task, { accepted = false, hasImplementation = false, blocked = false } = {}) {
  if (accepted) return 'accepted';
  if (task.status === 'blocked') return 'blocked';
  if (task.status === 'in review' || hasImplementation) return 'awaiting verification';
  if (blocked) return 'blocked';
  return 'pending';
}

// A blocked task must say WHY it is blocked. Kinds describe the next action, not
// a generic "awaiting review": missing capabilities are technical work, holds and
// blocked statuses are genuine human input, and missing evidence is verification.
// The existing prerequisite chain field (`blockedBy`) is kept for graph edges.
export const BLOCKER_KINDS = {
  technical: 'technical blocker',
  verification: 'verification blocker',
  'human-input': 'human-input blocker',
  model: 'model restriction',
  claim: 'claim',
  hold: 'execution hold',
};

export function workModeOf(task, { hasImplementation = false } = {}) {
  if (task.status === 'in review' || hasImplementation) return 'verification';
  return 'implementation';
}

export function classifyBlocker(task, reason = '', options = {}) {
  const text = String(reason ?? '');
  if (text.includes('missing capabilities')) {
    return {
      kind: 'technical',
      label: BLOCKER_KINDS.technical,
      remediation: `declare the required capability with --capabilities or run on an agent that has it: ${text.replace(/^missing capabilities:\s*/, '')}`,
      humanInput: false,
    };
  }
  if (task.execution_hold !== undefined || text.includes('on hold by owner')) {
    return {
      kind: 'hold',
      label: BLOCKER_KINDS.hold,
      remediation: 'remove the execution hold in plan:review when execution may resume',
      humanInput: true,
    };
  }
  if (task.status === 'blocked' || text.startsWith('status is "blocked"')) {
    return {
      kind: 'human-input',
      label: BLOCKER_KINDS['human-input'],
      remediation: 'decide the unblocking step in plan:review before selection',
      humanInput: true,
    };
  }
  if (/claim by|claimed by/.test(text) || options.claim) {
    return {
      kind: 'claim',
      label: BLOCKER_KINDS.claim,
      remediation: 'wait for the active claim to be released or take over a stale claim',
      humanInput: false,
    };
  }
  if (/reserved for|is not assigned|is not allowed/.test(text)) {
    return {
      kind: 'model',
      label: BLOCKER_KINDS.model,
      remediation: 'run with the reserved model or change the assignment in plan:review',
      humanInput: false,
    };
  }
  // Prerequisites and in-review acceptance gaps are agent work. A parked or
  // blocked upstream is genuine human input and is classified on its own node
  // in the prerequisite chain so the dependent task is not falsely human-gated.
  return {
    kind: 'verification',
    label: BLOCKER_KINDS.verification,
    remediation: options.remediation
      ?? 'supply the missing verification evidence or complete the prerequisite and rerun the checks',
    humanInput: false,
  };
}

export function missingCapabilitiesFor(task, capabilities) {
  if (!(capabilities instanceof Set)) return [];
  const required = Array.isArray(task.capabilities) ? task.capabilities : [];
  return required.filter((capability) => !capabilities.has(capability));
}

// The single eligibility decision shared by plan:next, plan:ready and
// plan:blocked, so reporting can never drift from selection.
export function evaluateTask(task, getBlocker, {
  runner,
  isImplemented,
  capabilities,
  modelGroups = new Map(),
  accepted = false,
  claims = [],
} = {}) {
  const hasImplementation = typeof isImplemented === 'function'
    ? Boolean(isImplemented(task))
    : Boolean(isImplemented);
  if (accepted) {
    return {
      eligible: false,
      lifecycle: 'accepted',
      reason: 'already accepted: tracker done with handoff evidence',
    };
  }
  const unmet = (task.needs ?? [])
    .map((id) => ({ id, reason: getBlocker(id) }))
    .filter(({ reason }) => reason);
  const missingCapabilities = missingCapabilitiesFor(task, capabilities);
  const lifecycle = lifecycleOf(task, {
    hasImplementation,
    blocked: task.status === 'blocked' || unmet.length > 0 || missingCapabilities.length > 0,
  });
  const blockedResult = (reason, options = {}) => {
    const blocker = classifyBlocker(task, reason, options);
    return {
      eligible: false,
      lifecycle,
      reason,
      mode: workModeOf(task, { hasImplementation }),
      blockerKind: blocker.kind,
      blockerLabel: blocker.label,
      remediation: blocker.remediation,
      humanInput: blocker.humanInput,
    };
  };
  if (task.execution_hold !== undefined) {
    return blockedResult('on hold by owner');
  }
  if (!['todo', 'in review'].includes(task.status)
    && !(task.status === 'in progress' && hasImplementation)) {
    return blockedResult(`status is "${task.status}"`);
  }
  const claim = claims.find((entry) => entry.sessionId === task.id);
  if (claim) {
    return blockedResult(`${claim.state} claim by ${claim.owner}`, { claim });
  }
  if (!matchesModelPolicy(task, runner, modelGroups)) {
    const reserved = modelPolicyLabel(task);
    const mismatch = task.requested_model ? 'is not assigned' : 'is not allowed';
    return blockedResult(runner ? `${reserved} (runner ${runner} ${mismatch})` : reserved);
  }
  if (missingCapabilities.length) {
    return blockedResult(`missing capabilities: ${missingCapabilities.join(', ')}`);
  }
  if (unmet.length) {
    return blockedResult(
      unmet.map(({ id, reason }) => `prerequisite ${id} ${reason}`).join('; '),
      { remediation: 'complete the prerequisite handoff and rerun its acceptance checks' },
    );
  }
  const needs = task.needs ?? [];
  let ownership = 'unassigned';
  if (task.requested_model === MANUAL_MODEL) {
    ownership = 'owner-choice (no model restriction)';
  } else if (task.requested_model) {
    ownership = `reserved for ${task.requested_model}, matched by runner ${runner}`;
  } else if (task.requested_models?.length) {
    ownership = `reserved for one of ${task.requested_models.join(', ')}, matched by runner ${runner}`;
  } else if (task.requested_model_groups?.length) {
    ownership = `reserved for group ${task.requested_model_groups.join(', ')}, matched by runner ${runner}`;
  } else if (task.preferred_model) {
    const preferredMatch = matchesReservation(task.preferred_model, runner, modelGroups);
    ownership = preferredMatch
      ? `preferred model ${task.preferred_model} matched by runner ${runner}`
      : `fallback model ${runner} matched (preferred ${task.preferred_model})`;
  }
  return {
    eligible: true,
    lifecycle,
    mode: workModeOf(task, { hasImplementation }),
    reason: `${lifecycle === 'awaiting verification' ? 'verify recorded work, do not rebuild; ' : ''}${ownership}; ${needs.length
      ? `prerequisites ${needs.join(', ')} done with evidence`
      : 'no prerequisites'}`,
  };
}

function taskRecord(task, evaluation, missingCapabilities = []) {
  return {
    id: task.id,
    title: task.title,
    playbook: task.playbook,
    status: task.status,
    requestedModel: task.requested_model ?? null,
    needs: task.needs ?? [],
    capabilities: task.capabilities ?? [],
    missingCapabilities,
    ...(task.requested_models ? { requestedModels: task.requested_models } : {}),
    ...(task.requested_model_groups
      ? { requestedModelGroups: task.requested_model_groups }
      : {}),
    ...(task.preferred_model
      ? { preferredModel: task.preferred_model, fallbackModels: task.fallback_models ?? [] }
      : {}),
    lifecycle: evaluation.lifecycle,
    mode: evaluation.mode ?? workModeOf(task),
    reason: evaluation.reason,
    ...(evaluation.blockerKind
      ? {
        blockerKind: evaluation.blockerKind,
        blockerLabel: evaluation.blockerLabel,
        remediation: evaluation.remediation,
        humanInput: Boolean(evaluation.humanInput),
      }
      : {}),
  };
}

// Generates the upstream dependency chain for a blocked task so agents do not
// have to walk `needs` themselves. Only open backlog records are expanded.
function prerequisiteTrail(task, tasksById, getBlocker, seen = new Set()) {
  const trail = [];
  for (const need of task.needs ?? []) {
    const reason = getBlocker(need);
    if (!reason) continue;
    const upstream = tasksById.get(need);
    const blockedBy = upstream && !seen.has(need)
      ? prerequisiteTrail(upstream, tasksById, getBlocker, new Set([...seen, need, task.id]))
      : [];
    const blocker = classifyBlocker(upstream ?? { id: need }, reason);
    trail.push({
      id: need,
      title: upstream?.title ?? null,
      playbook: upstream?.playbook ?? null,
      status: upstream?.status ?? null,
      reason,
      blockerKind: blocker.kind,
      blockerLabel: blocker.label,
      humanInput: blocker.humanInput,
      blockedBy,
    });
  }
  return trail;
}

export function buildSelectionReport(tasks, getBlocker, options = {}) {
  const tasksById = new Map(
    tasks.filter((task) => Number.isInteger(task.id)).map((task) => [task.id, task]),
  );
  const ready = [];
  const blocked = [];
  for (const task of tasks) {
    const evaluation = evaluateTask(task, getBlocker, options);
    if (evaluation.eligible) {
      ready.push(taskRecord(task, evaluation));
      continue;
    }
    blocked.push({
      ...taskRecord(task, evaluation, missingCapabilitiesFor(task, options.capabilities)),
      chain: prerequisiteTrail(task, tasksById, getBlocker),
    });
  }
  return { ready, blocked };
}

export function lifecycleCounts(report, accepted = 0) {
  const counts = { pending: 0, 'awaiting verification': 0, blocked: 0, accepted };
  for (const task of [...report.ready, ...report.blocked]) {
    counts[task.lifecycle] = (counts[task.lifecycle] ?? 0) + 1;
  }
  return counts;
}

export function capabilityOption(argv) {
  const values = [];
  let declared = false;
  for (let index = 0; index < argv.length; index += 1) {
    const [flag, inline] = argv[index].split(/=(.*)/s);
    if (flag !== '--capabilities' && flag !== '--capability') continue;
    declared = true;
    let raw = inline;
    if (raw === undefined) {
      const next = argv[index + 1];
      if (!next || next.startsWith('--')) {
        return { value: null, error: `${flag} needs a comma-separated capability list` };
      }
      raw = next;
    }
    if (!raw.trim()) {
      return { value: null, error: `${flag} needs a comma-separated capability list` };
    }
    for (const part of raw.split(',')) {
      const capability = part.trim().toLowerCase();
      if (!capability || capability === 'none') continue;
      if (!KNOWN_CAPABILITIES.includes(capability)) {
        return {
          value: null,
          error: `unknown capability "${part.trim()}" (${KNOWN_CAPABILITIES.join(', ')})`,
        };
      }
      values.push(capability);
    }
  }
  return { value: declared ? new Set(values) : null, error: null };
}

function commandOption(argv, names) {
  for (let index = 0; index < argv.length; index += 1) {
    const [flag, inline] = argv[index].split(/=(.*)/s);
    if (!names.includes(flag)) continue;
    if (inline !== undefined) {
      const value = inline.trim();
      return value
        ? { value, error: null }
        : { value: null, error: `${flag} needs a runner or model identifier` };
    }
    const next = argv[index + 1];
    if (!next || next.startsWith('--')) {
      return { value: null, error: `${flag} needs a runner or model identifier` };
    }
    return { value: next.trim(), error: null };
  }
  return { value: null, error: null };
}

export function selectNextTask(tasks, getBlocker, options = {}) {
  const skipped = [];
  for (const task of tasks) {
    const evaluation = evaluateTask(task, getBlocker, options);
    if (!evaluation.eligible) {
      skipped.push({
        id: task.id,
        reason: evaluation.reason,
        lifecycle: evaluation.lifecycle,
        mode: evaluation.mode,
        blockerKind: evaluation.blockerKind ?? null,
        blockerLabel: evaluation.blockerLabel ?? null,
        remediation: evaluation.remediation ?? null,
        humanInput: Boolean(evaluation.humanInput),
      });
      continue;
    }
    return { task, skipped };
  }
  return { task: null, skipped };
}

function formatTaskLines(task, prefix, indent) {
  const lines = [
    `${prefix}${task.id} — ${task.title} [${task.lifecycle}]`,
    `${indent}Playbook: ${task.playbook}`,
    `${indent}Work: ${task.mode ?? workModeOf(task)}`,
    `${indent}Reason: ${task.reason}`,
  ];
  if (task.blockerLabel) lines.push(`${indent}Blocker: ${task.blockerLabel}`);
  if (task.remediation && task.blockerKind) {
    lines.push(`${indent}Remediation: ${task.remediation}`);
  }
  if (task.capabilities?.length) {
    const missing = task.missingCapabilities?.length
      ? ` (missing: ${task.missingCapabilities.join(', ')})`
      : '';
    lines.push(`${indent}Capabilities: ${task.capabilities.join(', ')}${missing}`);
  }
  return lines;
}

function formatChain(nodes) {
  return nodes.map((node) => {
    const label = node.title ? `${node.id} (${node.title})` : `${node.id}`;
    const status = node.status ? ` [${node.status}]` : '';
    const kind = node.blockerLabel ? ` [${node.blockerLabel}]` : '';
    const nested = node.blockedBy.length ? ` -> ${formatChain(node.blockedBy)}` : '';
    return `${label}${status}${kind}: ${node.reason}${nested}`;
  }).join('; ');
}

export function formatReady(report, runner, accepted = 0) {
  const lines = runner ? [`Runner: ${runner}`] : [];
  const counts = lifecycleCounts(report, accepted);
  lines.push(
    `Lifecycle: pending ${counts.pending}, awaiting verification ${counts['awaiting verification']}, `
    + `blocked ${counts.blocked}, accepted ${counts.accepted} (tracker done with handoff evidence).`,
  );
  if (!report.ready.length) {
    lines.push('No eligible todo task found.');
    return lines;
  }
  lines.push(`Ready tasks (${report.ready.length}), in priority order:`);
  for (const [index, task] of report.ready.entries()) {
    lines.push(...formatTaskLines(task, `${index + 1}. `, '   '));
  }
  return lines;
}

export function formatBlocked(report, runner) {
  const lines = runner ? [`Runner: ${runner}`] : [];
  if (!report.blocked.length) {
    lines.push('No blocked todo task found.');
    return lines;
  }
  lines.push(`Blocked tasks (${report.blocked.length}):`);
  for (const task of report.blocked) {
    lines.push(...formatTaskLines(task, '- ', '  '));
    if (task.chain.length) lines.push(`  Chain: ${formatChain(task.chain)}`);
  }
  return lines;
}

async function main() {
  const errors = [];
  const runnerOption = commandOption(process.argv.slice(2), ['--runner', '--model']);
  if (runnerOption.error) {
    console.error(runnerOption.error);
    process.exitCode = 1;
    return;
  }
  const runner = runnerOption.value;
  const capabilityOptionResult = capabilityOption(process.argv.slice(2));
  if (capabilityOptionResult.error) {
    console.error(capabilityOptionResult.error);
    process.exitCode = 1;
    return;
  }
  const capabilities = capabilityOptionResult.value;
  if (!existsSync(backlogPath)) {
    console.error('docs/plans/backlog.yaml is missing; the local plan is unavailable.');
    process.exitCode = 1;
    return;
  }
  if (!existsSync(trackerPath)) {
    console.error('docs/plans/phases.md is missing; the local tracker is unavailable.');
    process.exitCode = 1;
    return;
  }

  const backlogText = readFileSync(backlogPath, 'utf8');
  const tasks = parseBacklog(backlogText, errors);
  const modelGroups = loadModelGroups({ backlogText, errors });
  if (runner) {
    const problem = modelResolutionError(runner, modelGroups);
    if (problem) {
      console.error(problem);
      process.exitCode = 1;
      return;
    }
  }
  const ids = new Set();
  for (const task of tasks) {
    if (!Number.isInteger(task.id)) continue;
    if (ids.has(task.id)) {
      errors.push(`backlog.yaml:${task.line}: duplicate task id ${task.id}`);
    }
    ids.add(task.id);
    validateTask(task, errors, modelGroups);
  }

  const tracker = parseTracker(readFileSync(trackerPath, 'utf8'));
  validateTracker(tasks, tracker, errors);
  const archiveTrackerPath = path.join(planDirectory, 'phases-archive.md');
  const completionTracker = withArchivedCompletions(
    tracker,
    existsSync(archiveTrackerPath) ? parseTracker(readFileSync(archiveTrackerPath, 'utf8')) : null,
  );

  for (const [id, row] of tracker.rows) {
    if (ids.has(id) && ['done', 'parked', 'cancelled'].includes(row.status)) {
      errors.push(
        `phases.md:${row.line}: session ${id} is "${row.status}" but still has an open backlog record`,
      );
    }
  }

  const knownIds = new Set([
    ...ids,
    ...tracker.rows.keys(),
    ...archiveSessionIds(),
    ...playbookSessionIds(),
  ]);
  errors.push(...validateDependencies(tasks, knownIds));

  if (errors.length) {
    console.error(`Plan records are inconsistent (${errors.length}):`);
    for (const error of [...errors].sort()) console.error(`- ${error}`);
    process.exitCode = 1;
    return;
  }
  const readPlaybook = (playbook) => {
    const file = path.resolve(planDirectory, playbook);
    if (!file.startsWith(`${planDirectory}${path.sep}`) || !existsSync(file)) return null;
    return readFileSync(file, 'utf8');
  };
  const getBlocker = (id) => (knownIds.has(id)
    ? getPrerequisiteBlocker(id, completionTracker, readPlaybook)
    : 'is not a known session');
  const isImplemented = (task) => {
    const text = readPlaybook(task.playbook);
    return typeof text === 'string' && hasImplementationRecord(text);
  };
  const { claimsDirectory, listClaims } = await import('./plan-claim.mjs');
  const options = { runner, isImplemented, capabilities, modelGroups, claims: listClaims(claimsDirectory()) };
  const acceptedCount = [...tracker.rows.keys()].filter((id) => getBlocker(id) === null).length;
  const json = process.argv.includes('--json');

  if (process.argv.includes('--ready') || process.argv.includes('--blocked')) {
    const blockedCommand = process.argv.includes('--blocked');
    const report = buildSelectionReport(tasks, getBlocker, options);
    if (json) {
      process.stdout.write(`${JSON.stringify({
        command: blockedCommand ? 'blocked' : 'ready',
        runner: runner ?? null,
        lifecycle: lifecycleCounts(report, acceptedCount),
        tasks: blockedCommand ? report.blocked : report.ready,
      }, null, 2)}\n`);
      return;
    }
    const lines = blockedCommand
      ? formatBlocked(report, runner)
      : formatReady(report, runner, acceptedCount);
    for (const line of lines) console.log(line);
    return;
  }

  if (process.argv.includes('--next')) {
    const selection = selectNextTask(tasks, getBlocker, options);
    const evaluation = selection.task
      ? evaluateTask(selection.task, getBlocker, options)
      : null;
    if (json) {
      const skipped = selection.skipped.map((entry) => {
        const { id, reason: skipReason, lifecycle } = entry;
        const task = tasks.find((candidate) => candidate.id === id);
        return {
          id,
          title: task?.title ?? null,
          playbook: task?.playbook ?? null,
          status: task?.status ?? null,
          requestedModel: task?.requested_model ?? null,
          ...(task?.requested_models ? { requestedModels: task.requested_models } : {}),
          ...(task?.requested_model_groups
            ? { requestedModelGroups: task.requested_model_groups }
            : {}),
          ...(task?.preferred_model
            ? { preferredModel: task.preferred_model, fallbackModels: task.fallback_models ?? [] }
            : {}),
          needs: task?.needs ?? [],
          capabilities: task?.capabilities ?? [],
          lifecycle,
          mode: entry.mode,
          reason: skipReason,
          blockerKind: entry.blockerKind,
          blockerLabel: entry.blockerLabel,
          remediation: entry.remediation,
          humanInput: entry.humanInput,
        };
      });
      process.stdout.write(`${JSON.stringify({
        command: 'next',
        runner: runner ?? null,
        task: selection.task
          ? {
            id: selection.task.id,
            title: selection.task.title,
            playbook: selection.task.playbook,
            status: selection.task.status,
            requestedModel: selection.task.requested_model ?? null,
            ...(selection.task.requested_models
              ? { requestedModels: selection.task.requested_models }
              : {}),
            ...(selection.task.requested_model_groups
              ? { requestedModelGroups: selection.task.requested_model_groups }
              : {}),
            ...(selection.task.preferred_model
              ? {
                preferredModel: selection.task.preferred_model,
                fallbackModels: selection.task.fallback_models ?? [],
              }
              : {}),
            needs: selection.task.needs ?? [],
            capabilities: selection.task.capabilities ?? [],
            lifecycle: evaluation.lifecycle,
            mode: evaluation.mode,
            reason: evaluation.reason,
          }
          : null,
        skipped,
      }, null, 2)}\n`);
      return;
    }
    if (runner) console.log(`Runner: ${runner}`);
    if (!selection.task) {
      console.log('No eligible task found.');
      if (selection.skipped.length) {
        console.log(`Blocked: ${selection.skipped.length} tasks; run npm run plan:blocked for reasons.`);
      }
      return;
    }
    console.log(
      `Next eligible task: ${selection.task.id} — ${selection.task.title} [${evaluation.lifecycle}]`,
    );
    console.log(`Playbook: ${selection.task.playbook}`);
    console.log(`Work: ${evaluation.mode}`);
    console.log(`Reason: ${evaluation.reason}`);
    if (selection.task.capabilities?.length) {
      console.log(`Capabilities: ${selection.task.capabilities.join(', ')}`);
    }
    const skippedCount = selection.skipped.length;
    if (skippedCount) {
      console.log(`Skipped before selection: ${skippedCount} tasks; run npm run plan:blocked for reasons.`);
    }
    return;
  }
  if (process.argv.includes('--format')) {
    const { filters, error: filterError } = parseViewFilters(
      process.argv.slice(2), modelGroups,
    );
    if (filterError) {
      console.error(filterError);
      process.exitCode = 1;
      return;
    }
    // Approval counts need the acceptance-evidence review, which reads the
    // playbooks; the dynamic import keeps the shared semantics module free of a
    // cycle with the owner and assignment tools.
    const { approvalReportForPlan } = await import('./plan-approvals.mjs');
    const approvals = approvalReportForPlan({
      file: backlogPath, tasks, getBlocker, modelGroups, findings: path.join(root, 'Findings.md'),
    });
    process.stdout.write(formatView(tasks, {
      claims: listClaims(claimsDirectory()),
      modelGroups,
      filters,
      compact: process.argv.includes('--compact'),
      approvalCounts: approvals.counts,
    }));
    return;
  }
  console.log(`Plan records are consistent: ${tasks.length} open tasks.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
