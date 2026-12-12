#!/usr/bin/env node
// Read-only compatibility report for one task: which registered models the
// assignment allows, which of those discovery has seen, which a listing interface
// verified, which have no availability evidence, which are declared to lack a
// required capability, and which are excluded by the reservation.
//
// Availability comes only from the existing bounded discovery cache (or a fresh
// bounded listing run with --refresh); this module never runs inference and never
// infers a capability from a model name. Capabilities are used only when the
// registry declares them; otherwise the model is reported as unknown.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  KNOWN_CAPABILITIES,
  MODEL_GROUPS_FILE,
  canonicalModelId,
  loadModelGroups,
  modelIdentities,
  modelPolicyFor,
  parseBacklog,
  parseModelGroupRegistry,
} from './check-plan.mjs';
import { backlogFile } from './plan-assign.mjs';
import {
  CACHE_TTL_MS,
  DEFAULT_CACHE_PATH,
  buildDiscoveryCatalog,
  createFileCache,
  resolveModelDiscovery,
} from './plan-model-discovery.mjs';

export function registryFile(env = process.env) {
  return env.SALSA_PLAN_MODEL_GROUPS ? path.resolve(env.SALSA_PLAN_MODEL_GROUPS) : MODEL_GROUPS_FILE;
}

export function discoveryCachePath(env = process.env) {
  return env.SALSA_PLAN_MODEL_CACHE || DEFAULT_CACHE_PATH;
}

/**
 * Capability evidence declared in the registry under `model_capabilities`.
 * Absence is not evidence of absence: an undeclared model stays "unknown" and is
 * never treated as capable, and nothing is inferred from its name.
 */
export function loadModelCapabilities({ file = registryFile(), modelGroups, errors = [] } = {}) {
  const capabilities = new Map();
  if (!existsSync(file)) return capabilities;
  let document;
  try {
    document = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    errors.push(`model capabilities: ${error.message}`);
    return capabilities;
  }
  const declared = document?.model_capabilities;
  if (declared === undefined) return capabilities;
  if (!declared || typeof declared !== 'object' || Array.isArray(declared)) {
    errors.push('model capabilities: model_capabilities must be an object of model id → capability list');
    return capabilities;
  }
  const knownIds = new Set(modelIdentities(modelGroups).map((model) => model.id));
  for (const [identifier, list] of Object.entries(declared)) {
    const model = canonicalModelId(identifier, modelGroups);
    if (!model || !knownIds.has(model)) {
      errors.push(`model capabilities: "${identifier}" is not a registered model`);
      continue;
    }
    if (!Array.isArray(list)) {
      errors.push(`model capabilities: ${model} must be a list`);
      continue;
    }
    const known = [];
    for (const capability of list) {
      if (!KNOWN_CAPABILITIES.includes(capability)) {
        errors.push(`model capabilities: ${model} has unknown capability "${capability}"`);
        continue;
      }
      known.push(capability);
    }
    capabilities.set(model, new Set(known));
  }
  return capabilities;
}

/**
 * Read the discovery cache without probing. `status` is `missing`, `fresh`,
 * `stale`, or `error`; a stale catalog is still reported, with its age.
 */
export function readCachedDiscovery({
  cachePath = discoveryCachePath(), configured = [], now = new Date(),
} = {}) {
  if (!existsSync(cachePath)) {
    return { status: 'missing', at: null, ageHours: null, catalog: [], harnesses: [], cachePath };
  }
  try {
    const data = JSON.parse(readFileSync(cachePath, 'utf8'));
    const entries = data?.version === 1 && data.entries ? data.entries : {};
    const harnesses = Object.entries(entries).map(([name, entry]) => ({
      name,
      status: entry.availability,
      availability: entry.availability,
      models: Array.isArray(entry.models) ? entry.models : [],
      at: entry.at,
    }));
    const at = harnesses.map((harness) => harness.at).filter(Boolean).sort().at(-1) ?? null;
    const ageMs = at ? now.getTime() - Date.parse(at) : null;
    return {
      status: ageMs !== null && ageMs < CACHE_TTL_MS ? 'fresh' : 'stale',
      at,
      ageHours: ageMs === null ? null : Math.max(0, Math.round((ageMs / 3_600_000) * 10) / 10),
      catalog: buildDiscoveryCatalog({ configured, harnesses }),
      harnesses,
      cachePath,
    };
  } catch (error) {
    return { status: 'error', at: null, ageHours: null, catalog: [], harnesses: [], cachePath, error: error.message };
  }
}

function allowedIds(task, modelGroups, identities) {
  const policy = modelPolicyFor(task, modelGroups);
  if (policy.mode === 'manual') return { policy, ids: [] };
  if (policy.mode === 'any') return { policy, ids: identities.map((model) => model.id) };
  if (policy.mode === 'preferred') {
    return {
      policy,
      ids: [...new Set([policy.preferred, ...policy.fallback]
        .map((model) => canonicalModelId(model, modelGroups) ?? model))],
    };
  }
  return { policy, ids: policy.allowed };
}

/**
 * Compatibility categories for a task. Availability and capability evidence are
 * reported only when present; no model is selected and no fallback is proposed.
 */
export function compatibilityReport(task, {
  modelGroups = new Map(),
  catalog = [],
  discovery = { status: 'missing' },
  modelCapabilities = new Map(),
} = {}) {
  const identities = modelIdentities(modelGroups);
  const { policy, ids } = allowedIds(task, modelGroups, identities);
  const allowed = new Set(ids);
  const byId = new Map(catalog.map((row) => [row.id, row]));
  const required = Array.isArray(task.capabilities) ? [...task.capabilities] : [];
  const rows = [];

  const discoveryKnown = discovery.status === 'fresh' || discovery.status === 'stale';
  for (const id of ids) {
    const row = byId.get(id);
    const discovered = Boolean(row && /discovered|verified available/.test(row.status ?? ''));
    const verified = Boolean(row && /verified available/.test(row.status ?? ''));
    const declared = modelCapabilities.get(id) ?? null;
    const missing = declared ? required.filter((capability) => !declared.has(capability)) : [];
    rows.push({
      id,
      discovered: discoveryKnown && discovered,
      verified: discoveryKnown && verified,
      unknownAvailability: !discoveryKnown || !discovered,
      capabilityKnown: Boolean(declared),
      capabilities: declared ? [...declared] : [],
      missingCapabilities: missing,
    });
  }

  const restricted = policy.mode === 'any' || policy.mode === 'manual'
    ? []
    : identities.map((model) => model.id).filter((id) => !allowed.has(id));

  return {
    taskId: task.id,
    title: task.title,
    policy: { mode: policy.mode, groups: policy.groups, preferred: policy.preferred },
    requiredCapabilities: required,
    discovery: {
      status: discovery.status,
      at: discovery.at ?? null,
      ageHours: discovery.ageHours ?? null,
    },
    allowed: rows,
    counts: {
      allowed: rows.length,
      discoverable: rows.filter((row) => row.discovered).length,
      verified: rows.filter((row) => row.verified).length,
      unknownAvailability: rows.filter((row) => row.unknownAvailability).length,
      lackingCapabilities: rows.filter((row) => row.missingCapabilities.length).length,
      capabilityUnknown: rows.filter((row) => !row.capabilityKnown).length,
      restricted: restricted.length,
    },
    restricted,
  };
}

export function formatCompatibility(report) {
  const { counts } = report;
  const lines = [
    `Compatibility for task ${report.taskId} — ${report.title}`,
    `Restriction: ${report.policy.mode}${report.policy.groups.length ? ` · groups: ${report.policy.groups.join(', ')}` : ''}`
      + `${report.policy.preferred ? ` · preferred: ${report.policy.preferred}` : ''}`,
    `Required capabilities: ${report.requiredCapabilities.join(', ') || 'none'}`,
    `Discovery: ${report.discovery.status === 'missing'
      ? 'not cached (run npm run plan:models)'
      : report.discovery.status}${report.discovery.at ? ` · ${report.discovery.at}` : ''}`
      + `${report.discovery.ageHours !== null ? ` (${report.discovery.ageHours}h old)` : ''}`,
    `Allowed (${counts.allowed}) · discoverable ${counts.discoverable} · verified ${counts.verified}`
      + ` · unknown availability ${counts.unknownAvailability}`
      + ` · lacking capabilities ${counts.lackingCapabilities}`
      + ` · restricted by assignment ${counts.restricted}`,
  ];
  const group = (label, rows) => {
    if (!rows.length) return;
    lines.push(`${label}:`);
    for (const row of rows) {
      lines.push(`  ${row.id}${row.capabilities.length ? ` · capabilities: ${row.capabilities.join(', ')}` : ''}`
        + `${row.missingCapabilities.length ? ` · missing: ${row.missingCapabilities.join(', ')}` : ''}`);
    }
  };
  group('Verified accessible', report.allowed.filter((row) => row.verified));
  group('Currently discoverable only', report.allowed.filter((row) => row.discovered && !row.verified));
  group('Unknown availability', report.allowed.filter((row) => row.unknownAvailability));
  const lacking = report.allowed.filter((row) => row.missingCapabilities.length);
  group('Lacking required capabilities', lacking);
  if (report.restricted.length) {
    lines.push(`Restricted by the task assignment (${report.restricted.length}): ${report.restricted.join(', ')}`);
  }
  if (counts.capabilityUnknown && report.requiredCapabilities.length) {
    lines.push(`Capability evidence: ${counts.capabilityUnknown} allowed model(s) have no declared capabilities;`
      + ' they are not assumed capable.');
  }
  lines.push('Read-only: no model was selected, assigned or started.');
  return lines;
}

export function compatibilitySummary(report) {
  const { counts } = report;
  const discovery = report.discovery.status === 'missing'
    ? 'discovery cache missing'
    : `discovery ${report.discovery.status}${report.discovery.ageHours !== null ? ` ${report.discovery.ageHours}h` : ''}`;
  return `Compatibility: ${counts.allowed} allowed · ${counts.discoverable} discoverable`
    + ` · ${counts.verified} verified · ${counts.unknownAvailability} unknown`
    + ` · ${counts.lackingCapabilities} lacking capabilities · ${counts.restricted} restricted`
    + ` · ${discovery}`;
}

export async function main(argv = process.argv.slice(2)) {
  const flags = { json: false, refresh: false, noDiscovery: false, taskId: null };
  const errors = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--json') flags.json = true;
    else if (argument === '--refresh') flags.refresh = true;
    else if (argument === '--no-discovery') flags.noDiscovery = true;
    else if (/^\d+$/.test(argument)) flags.taskId = Number(argument);
    else errors.push(`unknown option ${argument}`);
  }
  const fail = (reason) => {
    if (flags.json) process.stdout.write(`${JSON.stringify({ ok: false, reason }, null, 2)}\n`);
    else console.error(reason);
    process.exitCode = 1;
  };
  if (errors.length) return fail(errors[0]);
  if (!Number.isInteger(flags.taskId)) return fail('usage: plan-compat.mjs <taskId> [--refresh] [--no-discovery] [--json]');

  const file = backlogFile();
  const backlogText = existsSync(file) ? readFileSync(file, 'utf8') : null;
  if (backlogText === null) return fail('docs/plans/backlog.yaml is missing; the local plan is unavailable.');
  const parseErrors = [];
  const tasks = parseBacklog(backlogText, parseErrors);
  if (parseErrors.length) return fail(`docs/plans/backlog.yaml is inconsistent: ${parseErrors[0]}`);
  const task = tasks.find((entry) => entry.id === flags.taskId);
  if (!task) return fail(`task ${flags.taskId} is not an open backlog record`);

  const registry = registryFile();
  if (!existsSync(registry)) return fail(`${path.basename(registry)} is missing; the model registry is unavailable.`);
  const defaults = parseModelGroupRegistry(JSON.parse(readFileSync(registry, 'utf8')), parseErrors);
  const modelGroups = loadModelGroups({ backlogText, registry: defaults, errors: parseErrors });
  if (parseErrors.length) return fail(parseErrors[0]);
  const capabilityErrors = [];
  const modelCapabilities = loadModelCapabilities({ file: registry, modelGroups, errors: capabilityErrors });
  if (capabilityErrors.length) return fail(capabilityErrors[0]);

  const configured = modelIdentities(modelGroups);
  let discovery;
  if (flags.noDiscovery) {
    discovery = { status: 'disabled', at: null, ageHours: null, catalog: [], cachePath: null };
  } else if (flags.refresh) {
    const resolved = await resolveModelDiscovery({ enabled: true, refresh: true });
    const harnesses = resolved.harnesses.filter((harness) => Array.isArray(harness.models));
    discovery = {
      status: 'fresh',
      at: resolved.harnesses.map((harness) => harness.at).filter(Boolean).sort().at(-1) ?? null,
      ageHours: 0,
      catalog: buildDiscoveryCatalog({ configured, harnesses }),
      harnesses: resolved.harnesses,
      cachePath: resolved.cachePath,
    };
  } else {
    discovery = readCachedDiscovery({ configured });
  }
  const report = compatibilityReport(task, { modelGroups, catalog: discovery.catalog, discovery, modelCapabilities });
  if (flags.json) {
    process.stdout.write(`${JSON.stringify({ ok: true, command: 'compat', report }, null, 2)}\n`);
    return;
  }
  for (const line of formatCompatibility(report)) console.log(line);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
