// Alias management for the one plan model registry, scripts/plan-model-groups.json.
// This is a CLI over that file, not another registry: every change is validated
// by parseModelGroupRegistry and resolved by canonicalModelId, the same resolver
// plan:assign, plan:review, plan:next and plan:claim use.
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MODEL_GROUPS_FILE,
  canonicalModelId,
  normalizeRunner,
  parseBacklog,
  parseModelGroupRegistry,
} from './check-plan.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGISTRY_ORIGIN = 'scripts/plan-model-groups.json';
const DEFAULT_BACKLOG_FILE = path.join(root, 'docs/plans/backlog.yaml');

function sortAliases(aliases) {
  return Object.fromEntries(Object.entries(aliases).sort(([left], [right]) => left.localeCompare(right)));
}

function aliasObject(document) {
  return document?.aliases && typeof document.aliases === 'object' && !Array.isArray(document.aliases)
    ? document.aliases
    : {};
}

/** Read the registry document. The caller validates it before trusting a value. */
export function readRegistryDocument(file = MODEL_GROUPS_FILE) {
  if (!existsSync(file)) return { error: `${REGISTRY_ORIGIN} is missing` };
  try {
    return { document: JSON.parse(readFileSync(file, 'utf8')) };
  } catch (error) {
    return { error: `${REGISTRY_ORIGIN}: ${error.message}` };
  }
}

/** Validate a registry document through the canonical parser. */
export function validateRegistry(document) {
  const errors = [];
  const groups = parseModelGroupRegistry(document, errors);
  return { groups, aliases: groups.aliases ?? new Map(), errors };
}

/** Declared aliases with the model they resolve to and that model's groups. */
export function aliasEntries(groups) {
  const memberships = new Map();
  for (const [name, members] of groups) {
    for (const member of members) {
      const key = normalizeRunner(member);
      if (!memberships.has(key)) memberships.set(key, []);
      memberships.get(key).push(name);
    }
  }
  return [...(groups.aliases ?? [])]
    .map(([alias, model]) => ({
      alias,
      model,
      groups: [...new Set(memberships.get(normalizeRunner(model)) ?? [])].sort(),
    }))
    .sort((left, right) => left.alias.localeCompare(right.alias));
}

/**
 * Add or repoint nothing: an alias that already exists is refused, so a model
 * or provider is never substituted underneath a stored assignment. The new
 * mapping must parse, must name a provider-qualified registered model, and must
 * resolve to exactly the identifier it declares.
 */
export function addAlias(document, alias, target) {
  const name = normalizeRunner(alias);
  if (!name) return { ok: false, reason: 'an alias name is required' };
  const declaration = typeof target === 'string' ? target.trim() : '';
  if (!declaration) return { ok: false, reason: 'a provider-qualified model identifier is required' };

  const aliases = aliasObject(document);
  const existing = Object.keys(aliases).find((key) => normalizeRunner(key) === name);
  if (existing) {
    const current = normalizeRunner(aliases[existing]);
    return {
      ok: false,
      reason: current === normalizeRunner(declaration)
        ? `alias "${existing}" already points to ${aliases[existing]}`
        : `alias "${existing}" already points to ${aliases[existing]}; remove it before pointing it at another model`,
    };
  }

  const candidate = { ...document, aliases: { ...aliases, [name]: declaration } };
  const { groups, errors } = validateRegistry(candidate);
  if (errors.length) return { ok: false, reason: errors[0] };
  // Never silently substitute: the alias must resolve to the exact declared id.
  const resolved = canonicalModelId(name, groups);
  if (resolved !== normalizeRunner(declaration)) {
    return { ok: false, reason: `alias "${name}" resolves to ${resolved ?? 'nothing'}, not ${declaration}` };
  }
  return { ok: true, document: { ...document, aliases: sortAliases(candidate.aliases) } };
}

/**
 * Remove a declared alias. Open reservations that spell the alias keep their
 * meaning only while it exists, so they block removal until they finish or the
 * caller passes `force`.
 */
export function removeAlias(document, alias, { reservedBy = [], force = false } = {}) {
  const name = normalizeRunner(alias);
  const aliases = aliasObject(document);
  const existing = Object.keys(aliases).find((key) => normalizeRunner(key) === name);
  if (!existing) return { ok: false, reason: `no alias "${alias}" is declared` };
  if (reservedBy.length && !force) {
    return {
      ok: false,
      reason: `alias "${existing}" is used by open reservation(s) ${reservedBy.join(', ')}; `
        + 'complete or reassign them, or pass --force',
    };
  }
  const next = { ...aliases };
  delete next[existing];
  return { ok: true, document: { ...document, aliases: sortAliases(next) } };
}

/** Backlog tasks that reserve the alias by name (legacy reservations included). */
export function reservationsUsingAlias(tasks, alias) {
  const name = normalizeRunner(alias);
  if (!name) return [];
  const ids = [];
  for (const task of tasks ?? []) {
    const values = [
      task.requested_model,
      ...(Array.isArray(task.requested_models) ? task.requested_models : []),
      task.preferred_model,
    ];
    if (values.some((value) => value && normalizeRunner(value) === name)) ids.push(task.id);
  }
  return ids;
}

export function readReservationTasks(file = DEFAULT_BACKLOG_FILE) {
  if (!existsSync(file)) return [];
  const errors = [];
  const tasks = parseBacklog(readFileSync(file, 'utf8'), errors);
  return errors.length ? [] : tasks;
}

/** Write the registry in place, staged so a failed write leaves the old file. */
export function writeRegistryDocument(document, file = MODEL_GROUPS_FILE) {
  const temporary = `${file}.tmp-${process.pid}`;
  writeFileSync(temporary, `${JSON.stringify(document, null, 2)}\n`, { flag: 'wx' });
  try {
    renameSync(temporary, file);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
}

function parseArgs(argv) {
  const positionals = [];
  const flags = { json: false, force: false, registry: MODEL_GROUPS_FILE, backlog: DEFAULT_BACKLOG_FILE };
  for (let index = 0; index < argv.length; index += 1) {
    const [flag, inline] = argv[index].split(/=(.*)/s);
    if (flag === '--json') { flags.json = true; continue; }
    if (flag === '--force') { flags.force = true; continue; }
    if (flag === '--registry' || flag === '--backlog') {
      const value = inline ?? argv[index + 1];
      if (!value || (inline === undefined && value.startsWith('--'))) {
        return { error: `${flag} needs a file path` };
      }
      if (inline === undefined) index += 1;
      flags[flag.slice(2)] = path.resolve(value);
      continue;
    }
    if (flag.startsWith('--')) return { error: `unsupported option "${flag}"` };
    positionals.push(argv[index]);
  }
  return { positionals, flags };
}

export function main(argv = process.argv.slice(2)) {
  const [command, ...rest] = argv;
  const parsed = parseArgs(rest);
  const emit = (payload, lines, code = 0) => {
    if (parsed.flags?.json) process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    else for (const line of lines) console.log(line);
    if (code) process.exitCode = code;
  };
  const fail = (reason) => {
    if (parsed.flags?.json) process.stdout.write(`${JSON.stringify({ ok: false, command, reason }, null, 2)}\n`);
    else console.error(reason);
    process.exitCode = 1;
  };
  if (parsed.error) return fail(parsed.error);

  const registry = readRegistryDocument(parsed.flags.registry);
  if (registry.error) return fail(registry.error);
  const validated = validateRegistry(registry.document);
  if (validated.errors.length) return fail(validated.errors[0]);

  if (command === 'list' || command === undefined) {
    const aliases = aliasEntries(validated.groups);
    return emit(
      { ok: true, command: 'list', registry: REGISTRY_ORIGIN, aliases },
      aliases.length
        ? aliases.map(({ alias, model, groups }) => `${alias} → ${model}${groups.length ? ` · ${groups.join(', ')}` : ''}`)
        : ['No aliases are declared.'],
    );
  }

  if (command === 'add') {
    const [alias, target] = parsed.positionals;
    if (!alias || !target) return fail('usage: plan-alias.mjs add <alias> <provider/model>');
    const result = addAlias(registry.document, alias, target);
    if (!result.ok) return fail(result.reason);
    writeRegistryDocument(result.document, parsed.flags.registry);
    const model = canonicalModelId(alias, validateRegistry(result.document).groups);
    return emit(
      { ok: true, command: 'add', alias: normalizeRunner(alias), model, registry: REGISTRY_ORIGIN },
      [`Added alias ${normalizeRunner(alias)} → ${model}.`],
    );
  }

  if (command === 'remove') {
    const [alias] = parsed.positionals;
    if (!alias) return fail('usage: plan-alias.mjs remove <alias> [--force]');
    const reservedBy = reservationsUsingAlias(readReservationTasks(parsed.flags.backlog), alias);
    const result = removeAlias(registry.document, alias, { reservedBy, force: parsed.flags.force });
    if (!result.ok) return fail(result.reason);
    writeRegistryDocument(result.document, parsed.flags.registry);
    return emit(
      { ok: true, command: 'remove', alias: normalizeRunner(alias), registry: REGISTRY_ORIGIN },
      [`Removed alias ${normalizeRunner(alias)}.`],
    );
  }

  return fail('usage: plan-alias.mjs <list|add|remove> [alias] [provider/model] [--json] [--force]');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
