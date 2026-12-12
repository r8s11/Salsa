// Read-only model discovery across installed agent harnesses.
//
// Each known harness is either probed through its own documented listing
// interface (one bounded subprocess, hard timeout, capped output) or reported
// as having no supported listing interface. Successful listings are cached so
// repeated `plan:models` runs stay instant; failures are never cached and are
// retried on the next run. Nothing here assigns models, changes credentials or
// installs providers.
import { execFile } from 'node:child_process';
import { accessSync, constants, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const PROBE_TIMEOUT_MS = 10_000;
export const MAX_OUTPUT_BYTES = 512 * 1024;
export const MAX_MODELS_PER_HARNESS = 500;
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_CACHE_PATH = join(root, 'docs/plans/cache/plan-models-discovery.json');

const PROVIDER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
// Model segments may nest (`openrouter/recursive/flint-v1.1:free`) and carry
// provider suffixes, so `/` and `:` are valid after the first segment.
const MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/;

// Harnesses with a documented, non-interactive model-listing interface.
// `availability` is what the interface itself guarantees: a catalog listing is
// only `discovered`, while cursor-agent documents its list as account-scoped,
// so it can vouch for `verified` availability.
export const DISCOVERY_HARNESSES = [
  { name: 'opencode', command: 'opencode', args: ['models'], interface: 'opencode models', availability: 'discovered', parse: parseOpencodeModels },
  { name: 'pi', command: 'pi', args: ['--list-models'], interface: 'pi --list-models', availability: 'discovered', parse: parsePiModels },
  { name: 'cursor-agent', command: 'cursor-agent', args: ['models'], interface: 'cursor-agent models', availability: 'verified', parse: parseCursorModels },
];

// Installed harnesses this tool knows about but supports no listing interface
// for; they are reported, never probed (discovery stays bounded).
export const NO_LIST_INTERFACE = ['claude', 'codex', 'omp', 'hermes'];

function splitLines(text) {
  return String(text).split(/\r?\n/);
}

function pushUnique(out, seen, entry) {
  if (seen.has(entry.id)) return;
  seen.add(entry.id);
  out.push(entry);
}

/** `opencode models`: one `provider/model` id per line, nothing else. */
export function parseOpencodeModels(text) {
  const out = [];
  const seen = new Set();
  for (const raw of splitLines(text)) {
    if (out.length >= MAX_MODELS_PER_HARNESS) break;
    const line = raw.trim();
    if (!line || /\s/.test(line)) continue;
    const slash = line.indexOf('/');
    if (slash <= 0 || slash === line.length - 1) continue;
    const provider = line.slice(0, slash);
    const model = line.slice(slash + 1);
    if (!PROVIDER_PATTERN.test(provider) || !MODEL_PATTERN.test(model)) continue;
    pushUnique(out, seen, { provider, model, id: line, name: model });
  }
  return out;
}

/** `pi --list-models`: whitespace columns `provider model context …`, first line a header. */
export function parsePiModels(text) {
  const out = [];
  const seen = new Set();
  for (const raw of splitLines(text)) {
    if (out.length >= MAX_MODELS_PER_HARNESS) break;
    const row = raw.trim().split(/\s+/);
    if (row.length < 2) continue;
    const [provider, model] = row;
    if (provider === 'provider' && model === 'model') continue;
    if (!PROVIDER_PATTERN.test(provider) || !MODEL_PATTERN.test(model)) continue;
    pushUnique(out, seen, { provider, model, id: `${provider}/${model}`, name: model });
  }
  return out;
}

/** `cursor-agent models`: `id - Display Name` lines under an "Available models" header. */
export function parseCursorModels(text) {
  const out = [];
  const seen = new Set();
  for (const raw of splitLines(text)) {
    if (out.length >= MAX_MODELS_PER_HARNESS) break;
    const line = raw.trim();
    if (!line || line === 'Available models') continue;
    const match = /^(\S+)\s+-\s+(.+)$/.exec(line);
    if (!match) continue;
    const id = match[1];
    if (!MODEL_PATTERN.test(id)) continue;
    pushUnique(out, seen, { provider: null, model: id, id, name: match[2].trim() });
  }
  return out;
}

/** PATH lookup without a subprocess. Unix-only by design (this repo's scripts are). */
export function whichSync(command, { pathEnv = process.env.PATH ?? '', isExecutable = defaultIsExecutable } = {}) {
  if (!command || command.includes('/')) return null;
  for (const directory of pathEnv.split(delimiter)) {
    if (!directory) continue;
    const candidate = join(directory, command);
    if (isExecutable(candidate)) return candidate;
  }
  return null;
}

function defaultIsExecutable(candidate) {
  try {
    accessSync(candidate, constants.X_OK);
    return statSync(candidate).isFile();
  } catch {
    return false;
  }
}

async function defaultRun({ bin, args, timeoutMs = PROBE_TIMEOUT_MS, maxBuffer = MAX_OUTPUT_BYTES, execFileImpl = execFile }) {
  const result = await promisify(execFileImpl)(bin, args, {
    timeout: timeoutMs, maxBuffer, encoding: 'utf8', windowsHide: true,
  });
  return result.stdout;
}

function freshEntry(entry, harness, nowMs) {
  if (!entry || !Array.isArray(entry.models)) return false;
  if (entry.availability !== harness.availability) return false;
  const at = Date.parse(entry.at);
  return Number.isFinite(at) && nowMs - at < CACHE_TTL_MS;
}

/**
 * Probe every listing harness once (or reuse a fresh cache entry) and return
 * per-harness results. `cache` is `{ read(), write(data) }` or null; only
 * successful listings are written back, so a transient failure is retried.
 */
export async function discoverModels({
  harnesses = DISCOVERY_HARNESSES,
  which = whichSync,
  run = defaultRun,
  cache = null,
  refresh = false,
  now = () => new Date(),
} = {}) {
  const nowDate = now();
  const nowMs = nowDate.getTime();
  let cached = {};
  if (cache && !refresh) {
    try {
      const data = cache.read();
      if (data && data.version === 1 && data.entries && typeof data.entries === 'object') cached = data.entries;
    } catch { /* unreadable cache behaves as a miss */ }
  }
  const results = [];
  const keep = {};
  let probed = false;
  for (const harness of harnesses) {
    const entry = cached[harness.name];
    if (freshEntry(entry, harness, nowMs)) {
      keep[harness.name] = entry;
      results.push({
        name: harness.name, interface: harness.interface, status: harness.availability,
        count: entry.models.length, at: entry.at, source: 'cache', models: entry.models,
      });
      continue;
    }
    const bin = which(harness.command);
    if (!bin) {
      results.push({ name: harness.name, interface: harness.interface, status: 'not-installed', source: 'probe' });
      continue;
    }
    probed = true;
    try {
      const stdout = await run({ bin, args: harness.args, command: harness.command });
      const models = harness.parse(stdout);
      if (!models.length) {
        results.push({ name: harness.name, interface: harness.interface, status: 'empty', source: 'probe' });
        continue;
      }
      const at = nowDate.toISOString();
      keep[harness.name] = { at, availability: harness.availability, models };
      results.push({
        name: harness.name, interface: harness.interface, status: harness.availability,
        count: models.length, at, source: 'probe', models,
      });
    } catch (error) {
      const detail = String(error?.message ?? error).split('\n')[0].slice(0, 160);
      results.push({ name: harness.name, interface: harness.interface, status: 'error', detail, source: 'probe' });
    }
  }
  let cacheWritten = false;
  let cacheError = null;
  if (cache && probed) {
    try {
      cache.write({ version: 1, entries: keep });
      cacheWritten = true;
    } catch (error) {
      cacheError = String(error?.message ?? error).slice(0, 160);
    }
  }
  return { harnesses: results, cacheWritten, cacheError, at: nowDate.toISOString() };
}

export function createFileCache(filePath = DEFAULT_CACHE_PATH) {
  return {
    path: filePath,
    read() {
      return JSON.parse(readFileSync(filePath, 'utf8'));
    },
    write(data) {
      mkdirSync(dirname(filePath), { recursive: true });
      writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    },
  };
}

const INTERFACE_LESS_STATUS = (installed) => (installed ? 'no-interface' : 'not-installed');

/**
 * Full discovery pass for `plan:models`: listing harnesses plus the known
 * harnesses that have no supported interface (reported, never probed).
 */
export async function resolveModelDiscovery({
  enabled = true,
  refresh = false,
  env = process.env,
  cachePath = env.SALSA_PLAN_MODEL_CACHE || DEFAULT_CACHE_PATH,
  harnesses = DISCOVERY_HARNESSES,
  interfaceLess = NO_LIST_INTERFACE,
  which = whichSync,
  run = defaultRun,
  now = () => new Date(),
} = {}) {
  if (!enabled) {
    return { enabled: false, harnesses: [], cachePath: null, ttlHours: CACHE_TTL_MS / 3_600_000, probeTimeoutMs: PROBE_TIMEOUT_MS };
  }
  const cache = createFileCache(cachePath);
  const discovered = await discoverModels({ harnesses, which, run, cache, refresh, now });
  const skipped = interfaceLess.map((name) => ({
    name, interface: null, status: INTERFACE_LESS_STATUS(Boolean(which(name))), source: 'table',
  }));
  return {
    enabled: true,
    harnesses: [...discovered.harnesses, ...skipped],
    cachePath,
    cacheWritten: discovered.cacheWritten,
    cacheError: discovered.cacheError,
    ttlHours: CACHE_TTL_MS / 3_600_000,
    probeTimeoutMs: PROBE_TIMEOUT_MS,
  };
}

/**
 * Union of the configured registry and every sighting, with the status ladder:
 * configured (registry), discovered (catalog listing), verified available
 * (interface that vouches for availability). Sightings attach by exact
 * canonical id only — a bare id from one namespace never promotes another.
 */
export function buildDiscoveryCatalog({ configured = [], harnesses = [] } = {}) {
  const rows = new Map();
  for (const model of configured) {
    const slash = model.id.indexOf('/');
    rows.set(model.id, {
      provider: slash > 0 ? model.id.slice(0, slash) : null,
      model: slash > 0 ? model.id.slice(slash + 1) : model.id,
      id: model.id,
      name: slash > 0 ? model.id.slice(slash + 1) : model.id,
      configured: true,
      groups: model.groups ?? [],
      aliases: model.aliases ?? [],
      sightings: [],
    });
  }
  for (const harness of harnesses) {
    if (!Array.isArray(harness.models)) continue;
    for (const entry of harness.models) {
      let row = rows.get(entry.id);
      if (!row) {
        row = {
          provider: entry.provider, model: entry.model, id: entry.id, name: entry.name ?? entry.model,
          configured: false, groups: [], aliases: [], sightings: [],
        };
        rows.set(entry.id, row);
      }
      row.sightings.push({ harness: harness.name, availability: harness.status });
    }
  }
  return [...rows.values()]
    .map((row) => {
      const tags = [];
      if (row.configured) tags.push('configured');
      if (row.sightings.some((s) => s.availability === 'discovered')) tags.push('discovered');
      if (row.sightings.some((s) => s.availability === 'verified')) tags.push('verified available');
      return {
        provider: row.provider,
        model: row.model,
        id: row.id,
        name: row.name,
        configured: row.configured,
        groups: row.groups,
        aliases: row.aliases,
        harnesses: [...new Set(row.sightings.map((s) => s.harness))].sort(),
        status: tags.join(' · '),
      };
    })
    .sort((left, right) => (Number(right.configured) - Number(left.configured)) || left.id.localeCompare(right.id));
}

const HARNESS_LABELS = {
  discovered: 'discovered',
  verified: 'verified available',
  'not-installed': 'not installed',
  'no-interface': 'no supported listing interface',
  empty: 'interface returned no models — unverified',
  error: 'interface failed — unverified',
};

function describeHarness(harness) {
  const label = HARNESS_LABELS[harness.status] ?? harness.status;
  if (harness.status === 'not-installed' || harness.status === 'no-interface') return label;
  const base = `${harness.interface} · ${harness.status === 'error' || harness.status === 'empty' ? label : `${harness.count} models · ${label}`}`;
  if (harness.status === 'error') return `${harness.interface} · failed (${harness.detail}) — unverified`;
  const origin = harness.source === 'cache' ? `cache ${harness.at}` : 'fresh';
  return `${base} · ${origin}`;
}

const clip = (value, width) => (value.length > width ? `${value.slice(0, width - 1)}…` : value);

function pad(value, width) {
  return value.length >= width ? value : value + ' '.repeat(width - value.length);
}

export function formatDiscoveryReport(discovery, catalog) {
  const lines = [
    `Model discovery — read-only: no assignments, credentials or installs change. `
      + `Bounded to ${DISCOVERY_HARNESSES.length} listing probes × ${discovery.probeTimeoutMs / 1000}s, `
      + `${discovery.ttlHours}h cache at ${discovery.cachePath}.`,
    'Harnesses:',
  ];
  for (const harness of discovery.harnesses) lines.push(`  ${pad(harness.name, 14)} ${describeHarness(harness)}`);
  if (discovery.cacheError) lines.push(`  cache write failed: ${discovery.cacheError}`);
  const configured = catalog.filter((row) => row.configured).length;
  const discovered = catalog.filter((row) => row.status.includes('discovered')).length;
  const verified = catalog.filter((row) => row.status.includes('verified available')).length;
  lines.push('');
  lines.push(`Catalog (${catalog.length} models: ${configured} configured · ${discovered} discovered · `
    + `${verified} verified available — status tags overlap):`);
  const providerWidth = Math.max(8, ...catalog.map((row) => (row.provider ?? '—').length));
  const modelWidth = Math.min(30, Math.max(5, ...catalog.map((row) => row.model.length)));
  const idWidth = Math.min(44, Math.max(5, ...catalog.map((row) => row.id.length)));
  const harnessWidth = Math.min(24, Math.max(9, ...catalog.map((row) => (row.harnesses.join(', ') || '—').length)));
  lines.push(`  ${pad('provider', providerWidth)}  ${pad('model', modelWidth)}  ${pad('canonical id', idWidth)}  ${pad('harnesses', harnessWidth)}  status`);
  for (const row of catalog) {
    lines.push(
      `  ${pad(row.provider ?? '—', providerWidth)}  ${pad(clip(row.model, modelWidth), modelWidth)}  `
      + `${pad(clip(row.id, idWidth), idWidth)}  ${pad(clip(row.harnesses.join(', ') || '—', harnessWidth), harnessWidth)}  ${row.status}`,
    );
  }
  return lines;
}
