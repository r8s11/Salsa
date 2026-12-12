// Owner model preferences for the plan tooling: favorites for the pickers and
// the recent models read from the existing assignment audit trail.
//
// This is a small local store, not a model registry: every identifier is
// resolved through canonicalModelId, the same resolver plan:assign, plan:review,
// plan:next and plan:claim use. Favorites only change list order and never task
// eligibility, reservations or model restrictions. Only model identifiers are
// written; no keys, tokens or provider credentials live here.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditFile, parseAssignmentText, readAudit } from './plan-assign.mjs';
import { claimsDirectory } from './plan-claim.mjs';
import {
  canonicalModelId,
  loadModelGroups,
  modelIdentities,
  modelResolutionError,
  normalizeRunner,
} from './check-plan.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PREFERENCES_ORIGIN = 'model preferences';
const RECENT_LIMIT = 6;

/** The shared local preferences file: beside the claims and audit log, per clone. */
export function preferencesFile({ env = process.env } = {}) {
  if (env.SALSA_PLAN_PREFS) return path.resolve(env.SALSA_PLAN_PREFS);
  return path.resolve(claimsDirectory({ env }), '..', 'model-preferences.json');
}

/** Favorites in stored order. A missing or unreadable file means no favorites. */
export function readPreferences({ file = preferencesFile() } = {}) {
  if (!existsSync(file)) return { favorites: [], error: null };
  try {
    const document = JSON.parse(readFileSync(file, 'utf8'));
    const favorites = Array.isArray(document?.favorites)
      ? [...new Set(document.favorites.filter((id) => typeof id === 'string' && id.trim())
        .map(normalizeRunner))]
      : [];
    return { favorites, error: null };
  } catch (error) {
    return { favorites: [], error: `${PREFERENCES_ORIGIN}: ${error.message}` };
  }
}

function readDocument(file) {
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

function writeDocument(document, file) {
  mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp-${process.pid}`;
  writeFileSync(temporary, `${JSON.stringify(document, null, 2)}\n`, { flag: 'wx' });
  try {
    renameSync(temporary, file);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
  return document;
}

/** Write only the favorites list, preserving saved presets in the same file. */
export function writePreferences(favorites, { file = preferencesFile() } = {}) {
  const document = readDocument(file);
  writeDocument({ ...document, version: 1, favorites }, file);
  return { version: 1, favorites };
}

const PRESET_POLICIES = new Set(['one', 'models', 'groups', 'preferred', 'manual', 'none']);
const PRESET_NAME = /^[a-z0-9][a-z0-9._-]*$/i;

/** Validates the shape saved presets must keep; identifiers are resolved at use. */
export function validPresetAssignment(assignment) {
  if (!assignment || typeof assignment !== 'object' || !PRESET_POLICIES.has(assignment.policy)) {
    return false;
  }
  const strings = (list) => Array.isArray(list) && list.length
    && list.every((item) => typeof item === 'string' && item.trim());
  switch (assignment.policy) {
    case 'one':
      return typeof assignment.model === 'string' && Boolean(assignment.model.trim());
    case 'models':
      return strings(assignment.models);
    case 'groups':
      return strings(assignment.groups);
    case 'preferred':
      return typeof assignment.preferred === 'string' && Boolean(assignment.preferred.trim())
        && strings(assignment.fallback);
    default:
      return true;
  }
}

/** Saved assignment presets from the shared local file. Invalid entries are skipped. */
export function readPresets({ file = preferencesFile() } = {}) {
  const document = readDocument(file);
  const raw = document?.presets;
  if (raw === undefined) return { presets: {}, error: null };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { presets: {}, error: `${PREFERENCES_ORIGIN}: presets must be an object` };
  }
  const presets = {};
  for (const [name, assignment] of Object.entries(raw)) {
    if (PRESET_NAME.test(name) && validPresetAssignment(assignment)) presets[name] = assignment;
  }
  return { presets, error: null };
}

/** Save or replace a preset. The assignment text is parsed by the shared parser. */
export function savePreset(name, text, { file = preferencesFile() } = {}) {
  const presetName = String(name ?? '').trim();
  if (!PRESET_NAME.test(presetName)) {
    return { ok: false, reason: 'preset name must start with a letter or digit and use letters, digits, . _ -' };
  }
  const parsed = parseAssignmentText(text);
  if (parsed.error) return { ok: false, reason: parsed.error };
  if (!validPresetAssignment(parsed.assignment)) return { ok: false, reason: 'preset assignment is incomplete' };
  const document = readDocument(file);
  const presets = { ...(readPresets({ file }).presets), [presetName]: parsed.assignment };
  writeDocument({ ...document, version: 1, presets }, file);
  return { ok: true, name: presetName, assignment: parsed.assignment, presets };
}

export function removePreset(name, { file = preferencesFile() } = {}) {
  const presetName = String(name ?? '').trim();
  const { presets, error } = readPresets({ file });
  if (error) return { ok: false, reason: error };
  if (!presets[presetName]) return { ok: false, reason: `no saved preset "${presetName}"` };
  const next = { ...presets };
  delete next[presetName];
  const document = readDocument(file);
  writeDocument({ ...document, version: 1, presets: next }, file);
  return { ok: true, name: presetName, presets: next };
}

/**
 * Mark a registered model as a favorite. Unknown, unqualified or ambiguous
 * identifiers are refused by the shared resolver, so a favorite always names a
 * real identity and never a guessed provider.
 */
export function addFavorite(identifier, { file = preferencesFile(), modelGroups } = {}) {
  if (!(modelGroups instanceof Map)) return { ok: false, reason: 'the model registry is unavailable' };
  const problem = modelResolutionError(identifier, modelGroups);
  if (problem) return { ok: false, reason: problem };
  const model = canonicalModelId(identifier, modelGroups);
  const { favorites, error } = readPreferences({ file });
  if (error) return { ok: false, reason: error };
  if (favorites.includes(model)) return { ok: true, changed: false, model, favorites };
  const next = [...favorites, model];
  writePreferences(next, { file });
  return { ok: true, changed: true, model, favorites: next };
}

/** Remove a favorite by the identifier the owner knows, even after a delisting. */
export function removeFavorite(identifier, { file = preferencesFile(), modelGroups } = {}) {
  const known = modelGroups instanceof Map ? canonicalModelId(identifier, modelGroups) : null;
  const model = known ?? normalizeRunner(identifier);
  const { favorites, error } = readPreferences({ file });
  if (error) return { ok: false, reason: error };
  if (!favorites.includes(model)) return { ok: false, reason: `${model} is not a favorite` };
  const next = favorites.filter((favorite) => favorite !== model);
  writePreferences(next, { file });
  return { ok: true, changed: true, model, favorites: next };
}

function assignedModels(metadata) {
  if (!metadata || typeof metadata !== 'object') return [];
  return [
    metadata.requested_model,
    ...(Array.isArray(metadata.requested_models) ? metadata.requested_models : []),
    metadata.preferred_model,
    ...(Array.isArray(metadata.fallback_models) ? metadata.fallback_models : []),
  ].filter((id) => typeof id === 'string' && id && id !== 'owner-choice');
}

/**
 * Recently assigned models, newest first, from the append-only assignment audit.
 * Entries are read through the registry, so a model the registry does not know
 * never appears as a recent choice.
 */
export function recentModels(entries, modelGroups, { limit = RECENT_LIMIT } = {}) {
  const models = [];
  for (const entry of [...(entries ?? [])].reverse()) {
    for (const identifier of assignedModels(entry?.after)) {
      const model = canonicalModelId(identifier, modelGroups);
      if (model && !models.includes(model)) models.push(model);
    }
    if (models.length >= limit) break;
  }
  return models.slice(0, limit);
}

/** Favorites first, everything else in the order the resolver ranked it. */
export function orderChoices(choices, favorites = []) {
  const wanted = new Set(favorites);
  return [
    ...choices.filter((choice) => wanted.has(choice.id)),
    ...choices.filter((choice) => !wanted.has(choice.id)),
  ];
}

function modelSummary(model, modelGroups) {
  return modelIdentities(modelGroups).find((entry) => entry.id === model) ?? {
    id: model, groups: [], aliases: [],
  };
}

export function preferenceReport(modelGroups, { file = preferencesFile(), limit = RECENT_LIMIT } = {}) {
  const { favorites, error } = readPreferences({ file });
  if (error) return { ok: false, reason: error };
  return {
    ok: true,
    favorites: favorites.map((model) => modelSummary(model, modelGroups)),
    recent: recentModels(readAudit({ file: auditFile(), limit: 200 }), modelGroups, { limit }),
    file,
  };
}

function describePreset(assignment) {
  switch (assignment.policy) {
    case 'one': return `model ${assignment.model}`;
    case 'models': return `models ${assignment.models.join(',')}`;
    case 'groups': return `group ${assignment.groups.join(',')}`;
    case 'preferred': return `prefer ${assignment.preferred} fallback ${assignment.fallback.join(',')}`;
    case 'manual': return 'manual';
    default: return 'any';
  }
}

function parseArgs(argv) {
  const flags = { json: false };
  const positionals = [];
  for (const argument of argv) {
    if (argument === '--json') flags.json = true;
    else if (argument.startsWith('--')) return { error: `unsupported option "${argument}"` };
    else positionals.push(argument);
  }
  return { flags, positionals };
}

export function main(argv = process.argv.slice(2)) {
  const parsed = parseArgs(argv);
  const [command, ...rest] = parsed.positionals;
  const emit = (payload, lines, code = 0) => {
    if (parsed.flags?.json) process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    else for (const line of lines) console.log(line);
    if (code) process.exitCode = code;
  };
  const fail = (reason) => {
    if (parsed.flags?.json) process.stdout.write(`${JSON.stringify({ ok: false, reason }, null, 2)}\n`);
    else console.error(reason);
    process.exitCode = 1;
  };
  if (parsed.error) return fail(parsed.error);

  const errors = [];
  const backlog = path.join(root, 'docs/plans/backlog.yaml');
  const backlogText = existsSync(backlog) ? readFileSync(backlog, 'utf8') : '';
  const modelGroups = loadModelGroups({ backlogText, errors });
  if (errors.length) return fail(errors[0]);
  const file = preferencesFile();

  if (command === 'preset') {
    const [action, name, ...textParts] = rest;
    if (action === 'save') {
      if (!name || !textParts.length) {
        return fail('usage: plan-preferences.mjs preset save <name> <model X | models A,B | group g1,g2 | prefer A fallback B | manual | any>');
      }
      const result = savePreset(name, textParts.join(' '), { file });
      if (!result.ok) return fail(result.reason);
      return emit({ ok: true, command: 'preset', action: 'save', ...result }, [
        `Preset saved: ${result.name} → ${result.assignment.policy}`,
      ]);
    }
    if (action === 'remove') {
      if (!name) return fail('usage: plan-preferences.mjs preset remove <name>');
      const result = removePreset(name, { file });
      if (!result.ok) return fail(result.reason);
      return emit({ ok: true, command: 'preset', action: 'remove', ...result }, [
        `Preset removed: ${result.name}.`,
      ]);
    }
    if (action === undefined || action === 'list') {
      const listed = readPresets({ file });
      if (listed.error) return fail(listed.error);
      const entries = Object.entries(listed.presets);
      return emit({ ok: true, command: 'preset', action: 'list', presets: listed.presets }, entries.length
        ? entries.map(([preset, assignment]) => `${preset}: ${describePreset(assignment)}`)
        : ['No saved presets. Add one with: npm run plan:presets -- save <name> <policy>']);
    }
    return fail('usage: plan-preferences.mjs preset <list|save|remove> [name] [policy text]');
  }

  if (command === 'add') {
    const identifier = rest.join(' ').trim();
    if (!identifier) return fail('usage: plan-preferences.mjs add <model|alias>');
    const result = addFavorite(identifier, { file, modelGroups });
    if (!result.ok) return fail(result.reason);
    return emit(
      { ok: true, command: 'add', model: result.model, changed: result.changed, favorites: result.favorites },
      [result.changed ? `Favorite added: ${result.model}.` : `${result.model} is already a favorite.`],
    );
  }

  if (command === 'remove') {
    const identifier = rest.join(' ').trim();
    if (!identifier) return fail('usage: plan-preferences.mjs remove <model|alias>');
    const result = removeFavorite(identifier, { file, modelGroups });
    if (!result.ok) return fail(result.reason);
    return emit(
      { ok: true, command: 'remove', model: result.model, favorites: result.favorites },
      [`Favorite removed: ${result.model}.`],
    );
  }

  const report = preferenceReport(modelGroups, { file });
  if (!report.ok) return fail(report.reason);
  if (command === 'recent') {
    return emit(
      { ok: true, command: 'recent', recent: report.recent },
      report.recent.length ? report.recent.map((model) => `${model} · recent`) : ['No assigned model recorded yet.'],
    );
  }
  if (command !== undefined && command !== 'list' && command !== 'favorites') {
    return fail('usage: plan-preferences.mjs <list|add|remove|recent> [model|alias] [--json]');
  }
  return emit(
    {
      ok: true,
      command: 'list',
      file: report.file,
      favorites: report.favorites.map(({ id }) => id),
      recent: report.recent,
    },
    [
      ...(report.favorites.length
        ? report.favorites.map(({ id, groups, aliases }) => `★ ${id}`
          + `${aliases.length ? ` · aliases: ${aliases.join(', ')}` : ''}`
          + `${groups.length ? ` · groups: ${groups.join(', ')}` : ''}`)
        : ['No favorites yet. Add one with: npm run plan:favorites -- add <model>']),
      ...(report.recent.length ? ['', 'Recently assigned:', ...report.recent.map((id) => `  ${id}`)] : []),
    ],
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
