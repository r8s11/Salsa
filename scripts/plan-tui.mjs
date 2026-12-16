#!/usr/bin/env node
// Full-screen terminal browser for the plan: the approved dispatch backlog
// (docs/plans/backlog.yaml) and the session index (docs/plans/Phases.md).
//
// Layering: parsing -> entries (domain) -> state -> key reducer -> frame.
// `renderFrame` is a pure function of state, data and terminal size, and keys
// only produce state changes plus named effects, so every screen can be
// rendered and driven headless in tests without a TTY.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  MODEL_GROUPS_FILE,
  loadModelGroups,
  parseBacklog,
  readModelGroupRegistry,
} from './check-plan.mjs';
import { backlogFile, performAssignmentChange } from './plan-assign.mjs';
import { applyUnpark } from './plan-unpark.mjs';
import { claimsDirectory, listClaims } from './plan-claim.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const defaultRoot = path.resolve(here, '..');

export const MIN_COLS = 70;
export const MIN_ROWS = 18;
// The plan owns session ids 0-1000; the id list covers the whole range.
export const ID_MAX = 1000;
const HEADER_ROWS = 3;
const FOOTER_ROWS = 2;
const DETAIL_MIN_COLS = 100;
const LIST_MAX_COLS = 66;

export const INDEX_STATUSES = ['todo', 'in progress', 'in review', 'blocked', 'done', 'parked', 'cancelled'];
const STATUS_SET = new Set(INDEX_STATUSES);
export const STATUS_FILTERS = ['all', 'todo', 'in review', 'blocked', 'done', 'parked'];
// Status glyphs — bracketed badges for quick scanning.
const STATUS_GLYPH = {
  todo: '[○]',
  'in progress': '[▶]',
  'in review': '[◐]',
  blocked: '[!]',
  done: '[✓]',
  parked: '[·]',
  cancelled: '[×]',
  'not indexed': '[○]',
  absent: '[·]',
  unknown: '[?]',
  missing: '[?]',
};
// Brighter, more distinct ANSI palette.
const STATUS_CODE = {
  todo: '90',
  'in progress': '96',
  'in review': '93',
  blocked: '91',
  done: '92',
  parked: '90',
  cancelled: '90',
  'not indexed': '90',
  absent: '91',
  unknown: '90',
  missing: '90',
};
// Accent palette for UI chrome.
const UI_CODE = {
  border: '36',      // cyan
  borderDim: '2;36', // dim cyan
  header: '1;97',    // bright white bold
  subheader: '2;37', // dim white
  label: '2;36',     // dim cyan
  value: '37',       // white
  valueDim: '2;37',  // dim white
  accent: '95',      // magenta
  muted: '90',       // gray
  success: '92',     // green
  warning: '93',     // yellow
  error: '91',       // red
  info: '96',        // cyan
};

// Sort orders. `dispatch` keeps the file order: backlog priority, or document
// order for the index. Every other order is stable and falls back to the id.
export const SORTS = ['dispatch', 'id', 'status', 'model', 'date', 'title'];
const SORT_LABEL = {
  dispatch: 'dispatch order',
  id: 'id',
  status: 'status',
  model: 'model',
  date: 'date (newest)',
  title: 'title',
};
const STATUS_RANK = {
  blocked: 0,
  'in review': 1,
  'in progress': 2,
  todo: 3,
  parked: 4,
  cancelled: 5,
  done: 6,
};

const RESET = '\x1b[0m';
const ANSI = /\x1b\[[0-9;]*m/g;

export function style(text, codes, color = true) {
  return color && codes ? `\x1b[${codes}m${text}${RESET}` : text;
}

// --- Text width -----------------------------------------------------------
// Layout math uses terminal display width, never string length. One grapheme
// can hold several code points (ZWJ sequences, flags, combining marks).
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
const WIDE = /[\u1100-\u115F\u2E80-\u303E\u3041-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uA000-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE6F\uFF01-\uFF60\uFFE0-\uFFE6]|[\u{1F1E6}-\u{1F1FF}]|[\u{1F300}-\u{1FAFF}]|[\u{20000}-\u{3FFFD}]/u;
const ZERO_WIDTH = /[\u0300-\u036F\u0483-\u0489\u0591-\u05BD\u0610-\u061A\u064B-\u065F\u200B-\u200F\u20D0-\u20F0\uFE00-\uFE0F\uFEFF]/;

// A grapheme takes the width of its leading code point: a combining mark or
// variation selector after a base character adds no cell.
export function graphemeWidth(grapheme) {
  if (!grapheme) return 0;
  const lead = [...grapheme][0] ?? '';
  if (WIDE.test(lead)) return 2;
  if (ZERO_WIDTH.test(lead)) return 0;
  return 1;
}

export function displayWidth(text) {
  const plain = String(text ?? '').replace(ANSI, '');
  let width = 0;
  for (const { segment } of segmenter.segment(plain)) width += graphemeWidth(segment);
  return width;
}

export function truncateToWidth(text, width) {
  const plain = String(text ?? '');
  if (width <= 0) return '';
  if (displayWidth(plain) <= width) return plain;
  const budget = width - 1;
  let used = 0;
  let out = '';
  for (const { segment } of segmenter.segment(plain)) {
    const size = graphemeWidth(segment);
    if (used + size > budget) break;
    used += size;
    out += segment;
  }
  return `${out}…`;
}

export function padToWidth(text, width) {
  const value = String(text ?? '');
  const missing = width - displayWidth(value);
  return missing > 0 ? value + ' '.repeat(missing) : value;
}

export function wrapToWidth(text, width) {
  const limit = Math.max(1, width);
  const lines = [];
  for (const paragraph of String(text ?? '').split(/\r?\n/)) {
    if (!paragraph) {
      lines.push('');
      continue;
    }
    let rest = paragraph;
    while (displayWidth(rest) > limit) {
      let used = 0;
      let cut = 0;
      let lastSpace = 0;
      for (const { segment, index } of segmenter.segment(rest)) {
        const size = graphemeWidth(segment);
        if (used + size > limit) break;
        used += size;
        cut = index + segment.length;
        if (segment === ' ') lastSpace = cut;
      }
      const breakAt = lastSpace > 0 ? lastSpace : Math.max(1, cut);
      lines.push(rest.slice(0, breakAt).trimEnd());
      rest = rest.slice(breakAt).trimStart();
    }
    lines.push(rest);
  }
  return lines;
}

// --- Parsing --------------------------------------------------------------
// Greedy on the text: a session title can itself contain a markdown link, so
// the session link is the one whose text closes at the last `](` in the cell.
const LINK = /^\[(.*)\]\(([^)]+)\)$/;

export function cleanCell(cell) {
  return String(cell ?? '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1$2')
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitRow(line) {
  const inner = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return inner.split('|').map((cell) => cell.trim());
}

// Rows are classified from the status cell, which anchors the layout for every
// table shape in the file (`# | stage | session | needs | status | model | date`
// and the cross-cutting shape with an extra tag column).
export function parsePhasesIndex(text) {
  const rows = [];
  let section = '';
  let group = '';
  for (const line of text.split(/\r?\n/)) {
    const heading = line.match(/^(#{2,4})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const title = cleanCell(heading[2]);
      if (level === 2) section = title;
      group = title;
      continue;
    }
    if (!line.trim().startsWith('|')) continue;
    const cells = splitRow(line);
    if (cells.every((cell) => /^:?-{2,}:?$/.test(cell))) continue;
    const idText = cells[0] ?? '';
    if (!/^\d+$/.test(idText)) continue;
    const linkIndex = cells.findIndex((cell) => LINK.test(cell));
    if (linkIndex < 0) continue;
    // Only a cell after the session link is a status: a stage can also be the
    // word "parked" in a heading-free table.
    const statusIndex = cells.findIndex(
      (cell, index) => index > linkIndex && STATUS_SET.has(cell.toLowerCase()),
    );
    if (statusIndex < 0) continue;
    const link = cells[linkIndex].match(LINK);
    const middle = cells.slice(1, linkIndex).map(cleanCell).filter(Boolean);
    const tag = middle.length && /^[A-Z]{1,2}$/.test(middle[0]) ? middle.shift() : '';
    const needs = statusIndex > 0 ? cleanCell(cells[statusIndex - 1]) : '';
    rows.push({
      id: Number(idText),
      title: cleanCell(link[1]),
      playbook: link[2].trim(),
      tag,
      stage: middle.join(' · '),
      needs,
      status: cells[statusIndex].toLowerCase(),
      model: cleanCell(cells[statusIndex + 1] ?? '') || '',
      date: cleanCell(cells[statusIndex + 2] ?? '') || '',
      group,
      section,
    });
  }
  return rows;
}

// Session playbooks are the third source of task ids: `sessions/114-name.md`.
// A session can hold several files, so the first file in name order wins, and
// the title comes from the heading when it has one.
const SESSION_FILE = /^(\d+)[-_](.*)\.md$/i;

export function parseSessionFiles(files, readText = null, directory = 'sessions') {
  const byId = new Map();
  for (const name of [...files].sort()) {
    const match = SESSION_FILE.exec(String(name));
    if (!match) continue;
    const id = Number(match[1]);
    if (byId.has(id)) continue;
    const relative = path.posix.join(directory, name);
    // Reading 400+ files on a slow disk delays startup, so the heading is only
    // read when a caller supplies the reader; otherwise the file name carries
    // the title.
    const text = readText ? readText(relative) : null;
    let title = '';
    if (typeof text === 'string') {
      const heading = text.split(/\r?\n/).find((line) => /^#\s+/.test(line)) ?? '';
      title = cleanCell(
        heading
          .replace(/^#\s+/, '')
          .replace(/^Session\s+\d+\s*[:—–-]?\s*/i, '')
          .replace(/^\d+\s*[:—–-]\s*/, ''),
      );
    }
    const slug = cleanCell(match[2].replace(/-+/g, ' '));
    byId.set(id, {
      id,
      title: title || (slug ? slug[0].toUpperCase() + slug.slice(1) : `Session ${id}`),
      file: relative,
    });
  }
  return [...byId.values()];
}

function needsText(value) {
  if (Array.isArray(value)) return value.join(', ');
  const text = String(value ?? '').trim();
  return !text || text === '—' ? '—' : text;
}

function makeEntry(fields) {
  return {
    id: fields.id,
    title: fields.title ?? '',
    status: String(fields.status ?? 'todo').toLowerCase(),
    stage: cleanCell(fields.stage ?? ''),
    phase: fields.phase ?? '',
    needs: needsText(fields.needs),
    model: cleanCell(fields.model ?? ''),
    date: cleanCell(fields.date ?? ''),
    playbook: fields.playbook ?? '',
    inBacklog: Boolean(fields.inBacklog),
    groups: [...(fields.groups ?? [])],
  };
}

export function buildEntries(backlog, phases) {
  const phaseById = new Map(phases.map((row) => [row.id, row]));
  const backlogEntries = backlog.map((task) => {
    const row = phaseById.get(task.id);
    return makeEntry({
      id: task.id,
      title: task.title,
      status: task.status,
      stage: task.stage,
      phase: row?.group ?? '',
      needs: task.needs,
      model: task.model ?? '',
      date: task.date ?? '',
      playbook: task.playbook,
      groups: task.requested_model_groups,
      inBacklog: true,
    });
  });
  const backlogIds = new Set(backlog.map((task) => task.id));
  const phaseEntries = phases.map((row) => makeEntry({
    ...row,
    phase: row.group,
    inBacklog: backlogIds.has(row.id),
  }));
  return { backlog: backlogEntries, phases: phaseEntries };
}

export function loadPlanData({
  root = defaultRoot,
  readText = (file) => readFileSync(file, 'utf8'),
  readDir = (directory) => readdirSync(directory),
  groupsFile = MODEL_GROUPS_FILE,
} = {}) {
  const planDirectory = path.join(root, 'docs/plans');
  const errors = [];
  let backlog = [];
  let phases = [];
  let backlogText = '';
  try {
    backlogText = readText(path.join(planDirectory, 'backlog.yaml'));
    backlog = parseBacklog(backlogText, errors);
  } catch (error) {
    errors.push(`docs/plans/backlog.yaml: ${error.message}`);
  }
  // The model groups come from the one registry plus the backlog overrides, so
  // the picker offers exactly the names plan:assign accepts.
  let modelGroups = new Map();
  let groupsError = '';
  try {
    const groupErrors = [];
    const registry = readModelGroupRegistry(groupsFile, groupErrors);
    modelGroups = loadModelGroups({ backlogText, registry, errors: groupErrors });
    if (groupErrors.length) {
      groupsError = groupErrors[0];
      modelGroups = new Map();
    }
  } catch (error) {
    groupsError = error.message;
  }
  try {
    phases = parsePhasesIndex(readText(path.join(planDirectory, 'Phases.md')));
  } catch (error) {
    errors.push(`docs/plans/Phases.md: ${error.message}`);
  }
  const sessionFiles = [];
  for (const directory of ['sessions', 'sessions/completed']) {
    try {
      const names = readDir(path.join(planDirectory, directory));
      sessionFiles.push(...parseSessionFiles(names, null, directory));
    } catch {
      // A missing folder is allowed: a fresh checkout has no completed folder.
    }
  }
  const sessions = sessionFiles.map((session) => makeEntry({
    id: session.id,
    title: session.title,
    status: 'not indexed',
    stage: 'session file',
    phase: 'session files',
    needs: '—',
    playbook: session.file,
  }));
  const cache = new Map();
  const readPlaybook = (relative) => {
    if (!relative) return null;
    if (cache.has(relative)) return cache.get(relative);
    let text = null;
    try {
      text = readText(path.join(planDirectory, relative));
    } catch {
      text = null;
    }
    cache.set(relative, text);
    return text;
  };
  const entries = { ...buildEntries(backlog, phases), sessions };
  // Every id in the range gets one row, so a gap is a visible row and not a
  // missing entry. Rows with no task and no file carry the `absent` status.
  const pool = taskPool({ entries });
  entries.ids = [];
  for (let id = 0; id <= ID_MAX; id += 1) {
    entries.ids.push(pool.get(id) ?? makeEntry({
      id,
      title: 'no task and no session file',
      status: 'absent',
    }));
  }
  return {
    backlog, phases, sessions, entries, errors, readPlaybook, modelGroups, groupsError,
  };
}

// --- State ----------------------------------------------------------------
export function createState(overrides = {}) {
  return {
    source: 'backlog',
    status: 'all',
    query: '',
    queryBefore: '',
    reverse: false,
    mode: 'list',
    cursor: 0,
    scroll: 0,
    sort: 'dispatch',
    notice: '',
    reader: null,
    color: true,
    // Parked ids are hidden from the list and are never written to the plan
    // files: parking is a view setting of this session only.
    parked: [],
    showParked: false,
    groupCursor: 0,
    groupTask: null,
    ...overrides,
  };
}

export function sortEntries(entries, sort = 'dispatch', reverse = false) {
  if (!sort || sort === 'dispatch') return reverse ? entries.slice().reverse() : entries.slice();
  const compare = {
    id: (a, b) => a.id - b.id,
    status: (a, b) => (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9) || a.id - b.id,
    model: (a, b) => (a.model || '\uffff').localeCompare(b.model || '\uffff') || a.id - b.id,
    date: (a, b) => String(b.date || '').localeCompare(String(a.date || '')) || a.id - b.id,
    title: (a, b) => a.title.localeCompare(b.title) || a.id - b.id,
  }[sort];
  if (!compare) return entries.slice();
  let result = entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => compare(a.entry, b.entry) || a.index - b.index)
    .map((item) => item.entry);
  return reverse ? result.reverse() : result;
}

export function visibleEntries(data, state) {
  const base = data.entries[state.source] ?? [];
  const query = state.query.trim().toLowerCase();
  const parked = new Set(state.parked ?? []);
  const filtered = base.filter((entry) => {
    if (!state.showParked && parked.has(entry.id)) return false;
    if (state.status !== 'all' && entry.status !== state.status) return false;
    if (!query) return true;
    return String(entry.id).startsWith(query)
      || String(entry.title ?? '').toLowerCase().includes(query)
      || String(entry.stage ?? '').toLowerCase().includes(query)
      || String(entry.model ?? '').toLowerCase().includes(query)
      || String(entry.phase ?? '').toLowerCase().includes(query);
  });
  return sortEntries(filtered, state.sort, state.reverse);
}

function listHeightFor(size) {
  return Math.max(1, (Number(size?.rows) || 30) - HEADER_ROWS - FOOTER_ROWS);
}

function clampState(state, data, size) {
  const total = visibleEntries(data, state).length;
  const cursor = Math.min(Math.max(0, state.cursor), Math.max(0, total - 1));
  const height = listHeightFor(size);
  const scroll = Math.min(Math.max(0, state.scroll), Math.max(0, total - height));
  return { ...state, cursor, scroll: Math.min(scroll, cursor) };
}

function focus(state, data, size, index) {
  const total = visibleEntries(data, state).length;
  const cursor = Math.min(Math.max(0, index), Math.max(0, total - 1));
  const height = listHeightFor(size);
  let scroll = state.scroll;
  if (cursor < scroll) scroll = cursor;
  if (cursor >= scroll + height) scroll = cursor - height + 1;
  return { ...state, cursor, scroll };
}

function resetFilters(state) {
  return { ...state, cursor: 0, scroll: 0 };
}

// Every task the plan knows, keyed by id. The index wins over the backlog so
// its status and title stay authoritative.
function taskPool(data) {
  const pool = new Map();
  for (const list of [
    data?.entries?.phases ?? [],
    data?.entries?.backlog ?? [],
    data?.entries?.sessions ?? [],
  ]) {
    for (const item of list) {
      const existing = pool.get(item.id);
      if (!existing) {
        pool.set(item.id, item);
        continue;
      }
      // The index row wins, but a backlog row can carry the only `needs` list.
      if (!hasNeeds(existing) && hasNeeds(item)) pool.set(item.id, { ...existing, needs: item.needs });
    }
  }
  return pool;
}

function hasNeeds(item) {
  const text = String(item?.needs ?? '').trim();
  return Boolean(text) && text !== '—';
}

// How much of an id range the browser can name: an index row, a session file
// that no row lists yet, or nothing at all.
export function coverage(data, from = 0, to = ID_MAX) {
  const pool = taskPool(data);
  const indexed = new Set([
    ...(data?.entries?.phases ?? []),
    ...(data?.entries?.backlog ?? []),
  ].map((item) => item.id));
  const out = { from, to, total: Math.max(0, to - from + 1), indexed: [], fileOnly: [], absent: [] };
  for (let id = from; id <= to; id += 1) {
    if (indexed.has(id)) out.indexed.push(id);
    else if (pool.has(id)) out.fileOnly.push(id);
    else out.absent.push(id);
  }
  return out;
}

// Resolve the `needs` ids of a task against every known entry, so the detail
// pane can show whether each prerequisite is done, open or unknown.
export function dependencies(entry, data) {
  const ids = String(entry?.needs ?? '')
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map(Number);
  if (!ids.length) return [];
  const pool = taskPool(data);
  return ids.map((id) => {
    const dep = pool.get(id);
    return {
      id,
      status: dep ? dep.status : 'missing',
      title: dep ? dep.title : 'not in the plan index',
    };
  });
}

// The other direction of `needs`: every task that lists `id` as a prerequisite.
// Every source is scanned, because one row of a task can hold the needs text
// that the other row leaves out.
export function dependents(id, data) {
  const target = Number(id);
  const out = [];
  const seen = new Set();
  for (const list of [
    data?.entries?.phases ?? [],
    data?.entries?.backlog ?? [],
    data?.entries?.sessions ?? [],
  ]) {
    for (const item of list) {
      if (item.id === target || seen.has(item.id)) continue;
      if (dependencies(item, data).some((dep) => dep.id === target)) {
        seen.add(item.id);
        out.push(item);
      }
    }
  }
  return out.sort((a, b) => a.id - b.id);
}

const DEPTH_LIMIT = 4;

// Both directions of the graph as a flat, depth-first list in draw order. A
// task reached twice stops there, so a cycle cannot loop the walk.
export function dependencyGraph(entry, data, maxDepth = DEPTH_LIMIT) {
  const needs = [];
  const blocks = [];
  if (!entry) return { needs, blocks };
  const seen = new Set([entry.id]);
  const pool = taskPool(data);
  const walk = (task, kind, depth) => {
    if (depth > maxDepth) return;
    const children = kind === 'needs'
      ? dependencies(task, data).map((dep) => ({ id: dep.id, status: dep.status, title: dep.title }))
      : dependents(task.id, data).map((item) => ({ id: item.id, status: item.status, title: item.title }));
    const bucket = kind === 'needs' ? needs : blocks;
    for (const child of children) {
      const repeated = seen.has(child.id);
      bucket.push({ ...child, kind, depth, repeated });
      if (repeated || child.status === 'missing' || child.status === 'not indexed') continue;
      seen.add(child.id);
      // Recurse with the real task from the pool: a graph node carries only id,
      // status and title, and `needs` lives on the task itself.
      const next = pool.get(child.id);
      if (next) walk(next, kind, depth + 1);
    }
  };
  walk(entry, 'needs', 1);
  walk(entry, 'blocks', 1);
  return { needs, blocks };
}

export function groupNames(data) {
  return [...(data?.modelGroups?.keys?.() ?? [])].sort((a, b) => a.localeCompare(b));
}

// Groups already on the selected task, so the picker can mark them.
export function taskGroups(data, id) {
  const task = (data?.backlog ?? []).find((item) => item.id === Number(id));
  return [...(task?.requested_model_groups ?? [])];
}

// Every write goes through the same validated path as plan:assign, so a claim,
// an unknown group or a stale plan is refused in the same words.
export function assignModelGroup({
  id,
  group,
  groups = new Map(),
  file = backlogFile(),
  claims = listClaims(claimsDirectory()),
  write = true,
}) {
  return performAssignmentChange({
    file,
    id: Number(id),
    assignment: group ? { policy: 'groups', groups: [group] } : { policy: 'none' },
    groups,
    claims,
    command: 'assign',
    write,
  });
}

// A dependency view is keyed by task id, so it can be rebuilt after a reload.
function dependencyView(state, data) {
  const id = state.deps?.id ?? 0;
  // An id with no task and no file still gets a view: the tasks that need it
  // must stay visible, or a broken prerequisite would look like no graph.
  const entry = taskPool(data).get(id) ?? makeEntry({
    id,
    title: 'not in the plan index',
    status: 'unknown',
    needs: '—',
  });
  const graph = dependencyGraph(entry, data);
  return { entry, ...graph, nodes: [...graph.needs, ...graph.blocks] };
}

function openDeps(state, data) {
  const entry = visibleEntries(data, state)[state.cursor];
  if (!entry) return { state, effect: null };
  return { state: { ...state, mode: 'deps', deps: { id: entry.id, cursor: 0 } }, effect: null };
}

// Put the list cursor on one task, whichever source holds it, with the filters
// cleared so the row cannot be hidden.
function focusTask(state, data, size, id) {
  const clean = {
    ...state,
    status: 'all',
    query: '',
    mode: 'list',
    deps: null,
    cursor: 0,
    scroll: 0,
    // A hidden row cannot take the cursor: focus always unparks the target.
    parked: (state.parked ?? []).filter((parkedId) => parkedId !== id),
  };
  const other = clean.source === 'backlog' ? 'phases' : 'backlog';
  const has = (source) => (data.entries[source] ?? []).some((item) => item.id === id);
  const source = has(clean.source) ? clean.source : has(other) ? other : clean.source;
  const next = { ...clean, source };
  const index = visibleEntries(data, next).findIndex((item) => item.id === id);
  return index >= 0 ? focus(next, data, size, index) : next;
}

// Index of the first row of each phase group in list order.
export function groupStarts(entries) {
  const starts = [];
  let last = null;
  entries.forEach((entry, index) => {
    const phase = entry.phase ?? '';
    if (phase !== last) {
      starts.push(index);
      last = phase;
    }
  });
  return starts;
}

function groupJump(state, data, size, direction) {
  const entries = visibleEntries(data, state);
  const starts = groupStarts(entries);
  if (!starts.length) return state;
  if (direction < 0) {
    const before = starts.filter((index) => index < state.cursor);
    return focus(state, data, size, before.length ? before[before.length - 1] : 0);
  }
  const after = starts.find((index) => index > state.cursor);
  return focus(state, data, size, after ?? entries.length - 1);
}

// Reader lines as drawn, after wrapping (or clipping) to the terminal width.
// `source` keeps the raw markdown line so a search match can be scrolled to.
export function readerLines(reader, width) {
  const source = reader?.lines ?? [];
  const limit = Math.max(1, Math.floor(Number(width) || 1));
  const out = [];
  source.forEach((line, index) => {
    if (reader?.wrap === false) {
      out.push({ text: truncateToWidth(line, limit), source: index });
      return;
    }
    for (const piece of wrapToWidth(line, limit)) out.push({ text: piece, source: index });
  });
  return out;
}

export function readerMatches(reader) {
  const query = String(reader?.query ?? '').trim().toLowerCase();
  if (!query) return [];
  return (reader?.lines ?? [])
    .map((line, index) => (String(line).toLowerCase().includes(query) ? index : -1))
    .filter((index) => index >= 0);
}

export function normalizeKey(input) {
  if (typeof input === 'string') {
    if (input.length === 1) return { name: input, sequence: input, ctrl: false, shift: false };
    const alias = { enter: 'return', esc: 'escape', down: 'down', up: 'up' };
    const name = alias[input] ?? input;
    return { name, sequence: '', ctrl: false, shift: false };
  }
  const key = input ?? {};
  const sequence = String(key.sequence ?? '');
  const named = key.name ?? (sequence.length === 1 ? sequence : '');
  // readline reports Shift+p as name 'p' with sequence 'P', so the sequence
  // decides the case: otherwise P, G and N would never match.
  const name = key.shift && sequence.length === 1 && /^[A-Z]$/.test(sequence) && /^[a-z]$/.test(named)
    ? sequence
    : named;
  return {
    name: name === 'enter' ? 'return' : name === 'esc' ? 'escape' : name,
    sequence,
    ctrl: Boolean(key.ctrl),
    shift: Boolean(key.shift),
  };
}

function openReader(state, data) {
  const entry = visibleEntries(data, state)[state.cursor];
  if (!entry || !entry.playbook) return { state, effect: null };
  const text = data.readPlaybook?.(entry.playbook) ?? null;
  const lines = text
    ? text.split(/\r?\n/).map((line) => line.replace(/\t/g, '  '))
    : ['', `Could not read ${entry.playbook}.`];
  return {
    state: {
      ...state,
      mode: 'reader',
      reader: {
        path: entry.playbook,
        title: `#${entry.id} ${entry.title}`,
        lines,
        scroll: 0,
        wrap: true,
        query: '',
        typing: false,
        match: 0,
      },
    },
    effect: null,
  };
}

export function applyKey(state, input, data, size = { cols: 100, rows: 30 }) {
  const key = normalizeKey(input);
  const height = listHeightFor(size);
  if (state.notice) state = { ...state, notice: '' };
  const quit = { state, effect: 'quit' };

  if (key.ctrl && key.name === 'c') return quit;

  if (state.mode === 'help') {
    const close = ['escape', 'q', '?', 'return'].includes(key.name);
    return { state: close ? { ...state, mode: 'list' } : state, effect: null };
  }

  if (state.mode === 'reader') {
    const reader = state.reader ?? { lines: [], scroll: 0 };
    const width = Math.max(1, Number(size?.cols) || 100);
    const display = readerLines(reader, width);
    const maxScroll = Math.max(0, display.length - height);
    const scrollTo = (value) => ({
      state: { ...state, reader: { ...reader, scroll: Math.min(Math.max(0, value), maxScroll) } },
      effect: null,
    });
    const jump = (direction) => {
      const matches = readerMatches(reader);
      if (!matches.length) return { state, effect: null };
      const next = (reader.match + direction + matches.length) % matches.length;
      const target = Math.max(0, display.findIndex((item) => item.source === matches[next]));
      return {
        state: {
          ...state,
          reader: { ...reader, match: next, scroll: Math.min(Math.max(0, target), maxScroll) },
        },
        effect: null,
      };
    };

    if (reader.typing) {
      if (key.name === 'return') {
        return { state: { ...state, reader: { ...reader, typing: false, match: 0 } }, effect: null };
      }
      if (key.name === 'escape') {
        return { state: { ...state, reader: { ...reader, typing: false, query: '' } }, effect: null };
      }
      if (key.name === 'backspace' || key.name === 'delete') {
        return { state: { ...state, reader: { ...reader, query: reader.query.slice(0, -1), match: 0 } }, effect: null };
      }
      const char = key.sequence && key.sequence.length === 1 ? key.sequence : /^[\x20-\x7e]$/.test(key.name) ? key.name : '';
      if (!char || key.ctrl) return { state, effect: null };
      return { state: { ...state, reader: { ...reader, query: `${reader.query}${char}`, match: 0 } }, effect: null };
    }

    if (key.name === 'escape' || key.name === 'q') {
      if (reader.query) return { state: { ...state, reader: { ...reader, query: '', match: 0 } }, effect: null };
      return { state: { ...state, mode: 'list' }, effect: null };
    }
    if (key.name === '/') {
      return { state: { ...state, reader: { ...reader, typing: true, query: '', match: 0 } }, effect: null };
    }
    if (key.name === 'n') return jump(1);
    if (key.name === 'N') return jump(-1);
    if (key.name === 'w') {
      return {
        state: { ...state, reader: { ...reader, wrap: reader.wrap === false, scroll: 0 } },
        effect: null,
      };
    }
    if (key.name === 'o') return { state, effect: { type: 'edit', path: reader.path } };
    if (key.name === 'j' || key.name === 'down') return scrollTo(reader.scroll + 1);
    if (key.name === 'k' || key.name === 'up') return scrollTo(reader.scroll - 1);
    if (key.name === 'pagedown' || (key.ctrl && key.name === 'd')) return scrollTo(reader.scroll + height);
    if (key.name === 'pageup' || (key.ctrl && key.name === 'u')) return scrollTo(reader.scroll - height);
    if (key.name === 'g' || key.name === 'home') return scrollTo(0);
    if (key.name === 'G' || key.name === 'end') return scrollTo(maxScroll);
    return { state, effect: null };
  }

  if (state.mode === 'deps') {
    const deps = state.deps ?? { id: 0, cursor: 0 };
    const view = dependencyView(state, data);
    const nodes = view.nodes;
    const close = { state: { ...state, mode: 'list', deps: null }, effect: null };
    if (key.name === 'escape' || key.name === 'q') return close;
    if (!nodes.length) return { state, effect: null };
    const selected = nodes[Math.min(Math.max(0, deps.cursor), nodes.length - 1)];
    const go = (index) => ({
      state: {
        ...state,
        deps: { ...deps, cursor: Math.min(Math.max(0, index), nodes.length - 1) },
      },
      effect: null,
    });
    if (key.name === 'd') {
      return { state: { ...state, deps: { id: selected.id, cursor: 0 } }, effect: null };
    }
    if (key.name === 'return') return { state: focusTask(state, data, size, selected.id), effect: null };
    if (key.name === 'j' || key.name === 'down') return go(deps.cursor + 1);
    if (key.name === 'k' || key.name === 'up') return go(deps.cursor - 1);
    if (key.name === 'pagedown' || (key.ctrl && key.name === 'd')) return go(deps.cursor + height);
    if (key.name === 'pageup' || (key.ctrl && key.name === 'u')) return go(deps.cursor - height);
    if (key.name === 'g' || key.name === 'home') return go(0);
    if (key.name === 'G' || key.name === 'end') return go(nodes.length - 1);
    return { state, effect: null };
  }

  if (state.mode === 'group') {
    const names = groupNames(data);
    const close = { state: { ...state, mode: 'list' }, effect: null };
    if (key.name === 'escape' || key.name === 'q') return close;
    if (!names.length) return close;
    const cursor = Math.min(Math.max(0, state.groupCursor ?? 0), names.length - 1);
    const go = (index) => ({
      state: { ...state, groupCursor: Math.min(Math.max(0, index), names.length - 1) },
      effect: null,
    });
    if (key.name === 'j' || key.name === 'down') return go(cursor + 1);
    if (key.name === 'k' || key.name === 'up') return go(cursor - 1);
    if (key.name === 'g' || key.name === 'home') return go(0);
    if (key.name === 'G' || key.name === 'end') return go(names.length - 1);
    if (key.name === 'return') {
      return { state: { ...state, mode: 'list' }, effect: { type: 'assign', id: state.groupTask, group: names[cursor] } };
    }
    if (key.name === 'c') {
      return { state: { ...state, mode: 'list' }, effect: { type: 'assign', id: state.groupTask, group: null } };
    }
    return { state, effect: null };
  }

  if (state.mode === 'search') {
    if (key.name === 'return') return { state: clampState({ ...state, mode: 'list' }, data, size), effect: null };
    if (key.name === 'escape') return { state: resetFilters({ ...state, mode: 'list', query: state.queryBefore }), effect: null };
    if (key.name === 'backspace' || key.name === 'delete') {
      return { state: clampState({ ...state, query: state.query.slice(0, -1) }, data, size), effect: null };
    }
    const char = key.sequence && key.sequence.length === 1 ? key.sequence : /^[\x20-\x7e]$/.test(key.name) ? key.name : '';
    if (!char || key.ctrl) return { state, effect: null };
    return { state: clampState({ ...state, query: state.query + char }, data, size), effect: null };
  }

  const total = visibleEntries(data, state).length;
  if (key.ctrl && key.name === 'd') {
    return { state: focus(state, data, size, state.cursor + height), effect: null };
  }
  if (key.ctrl && key.name === 'u') {
    return { state: focus(state, data, size, state.cursor - height), effect: null };
  }
  switch (key.name) {
    case 'q':
      return quit;
    case '?':
      return { state: { ...state, mode: 'help' }, effect: null };
    case 'r':
      return { state, effect: 'reload' };
    case 's': {
      const index = SORTS.indexOf(state.sort);
      const next = SORTS[(index + 1) % SORTS.length];
      return { state: resetFilters({ ...state, sort: next }), effect: null };
    }
    case 'v':
      return { state: { ...state, reverse: !state.reverse }, effect: null };
    case ']':
      return { state: groupJump(state, data, size, 1), effect: null };
    case '[':
      return { state: groupJump(state, data, size, -1), effect: null };
    case 'd':
      return openDeps(state, data);
    case 'u': {
      const entry = visibleEntries(data, state)[state.cursor];
      if (!entry) return { state, effect: null };
      if (entry.status !== 'parked') {
        return { state: { ...state, notice: `#${entry.id} is ${entry.status}, not parked` }, effect: null };
      }
      // Writing the plan needs a real file, so the reducer only names the effect.
      return { state, effect: { type: 'unpark', id: entry.id } };
    }
    case 'm': {
      const entry = visibleEntries(data, state)[state.cursor];
      if (!entry) return { state, effect: null };
      if (!groupNames(data).length) {
        const why = data?.groupsError ? `model groups unavailable: ${data.groupsError}` : 'no model group is registered';
        return { state: { ...state, notice: why }, effect: null };
      }
      return {
        state: { ...state, mode: 'group', groupTask: entry.id, groupCursor: 0, notice: '' },
        effect: null,
      };
    }
    case 'p': {
      const entry = visibleEntries(data, state)[state.cursor];
      if (!entry) return { state, effect: null };
      const parked = state.parked ?? [];
      const wasParked = parked.includes(entry.id);
      const next = wasParked ? parked.filter((id) => id !== entry.id) : [...parked, entry.id];
      // Parking hides the row, so the notice must say how to get it back.
      const sentence = wasParked
        ? `unparked #${entry.id}`
        : `parked #${entry.id} · ${next.length} parked · P shows`;
      return {
        state: clampState({ ...state, parked: next, notice: sentence }, data, size),
        effect: null,
      };
    }
    case 'P': {
      const showParked = !state.showParked;
      return {
        state: { ...state, showParked, notice: showParked ? 'showing parked tasks' : 'hiding parked tasks' },
        effect: null,
      };
    }
    case 'o': {
      const entry = visibleEntries(data, state)[state.cursor];
      if (!entry || !entry.playbook) return { state, effect: null };
      return { state, effect: { type: 'edit', path: entry.playbook } };
    }
    case 'j':
    case 'down':
      return { state: focus(state, data, size, state.cursor + 1), effect: null };
    case 'k':
    case 'up':
      return { state: focus(state, data, size, state.cursor - 1), effect: null };
    case 'pagedown':
      return { state: focus(state, data, size, state.cursor + height), effect: null };
    case 'pageup':
      return { state: focus(state, data, size, state.cursor - height), effect: null };
    case 'g':
    case 'home':
      return { state: focus(state, data, size, 0), effect: null };
    case 'G':
    case 'end':
      return { state: focus(state, data, size, total - 1), effect: null };
    case '1':
      return { state: resetFilters({ ...state, source: 'backlog' }), effect: null };
    case '2':
      return { state: resetFilters({ ...state, source: 'phases' }), effect: null };
    case '3':
      return { state: resetFilters({ ...state, source: 'ids' }), effect: null };
    case 'f': {
      const index = STATUS_FILTERS.indexOf(state.status);
      const next = STATUS_FILTERS[(index + 1) % STATUS_FILTERS.length];
      return { state: resetFilters({ ...state, status: next }), effect: null };
    }
    case 'F': {
      const index = STATUS_FILTERS.indexOf(state.status);
      const next = STATUS_FILTERS[(index - 1 + STATUS_FILTERS.length) % STATUS_FILTERS.length];
      return { state: resetFilters({ ...state, status: next }), effect: null };
    }
    case '/':
      return { state: { ...state, mode: 'search', queryBefore: state.query, query: '' }, effect: null };
    case 'return':
      // An id row often has no playbook, so Enter opens the graph instead.
      return state.source === 'ids' ? openDeps(state, data) : openReader(state, data);
    case 'escape':
      return { state: resetFilters({ ...state, query: '' }), effect: null };
    default:
      return { state, effect: null };
  }
}

// A refresh is only useful when the screen says it happened: the bar shows
// what was read, how much of it, and the clock time of the read.
export function refreshNotice(data, now = new Date()) {
  const backlog = (data?.entries?.backlog ?? []).length;
  const index = (data?.entries?.phases ?? []).length;
  const errors = (data?.errors ?? []).length;
  const clock = now.toTimeString().slice(0, 8);
  const problem = errors ? ` · ${errors} read error${errors === 1 ? '' : 's'}` : '';
  return `refreshed ${clock} · ${backlog} backlog · ${index} index${problem}`;
}

// --- Rendering ------------------------------------------------------------
function sourceLabel(state) {
  if (state.source === 'phases') return 'Phases index';
  return state.source === 'ids' ? `IDs 0-${ID_MAX}` : 'Backlog';
}

// One full-width bar: left text, right text, and a fill between them. Both
// sides are clipped, so a long filter state never pushes the line past `cols`.
function barLine(left, right, cols, code, color) {
  const rightText = truncateToWidth(right, Math.max(1, cols - 2));
  const room = cols - displayWidth(rightText);
  if (room <= 0) return style(padToWidth(rightText, cols), code, color);
  const leftText = truncateToWidth(left, Math.max(0, room - 1));
  const fill = ' '.repeat(Math.max(0, cols - displayWidth(leftText) - displayWidth(rightText)));
  return style(padToWidth(leftText + fill + rightText, cols), code, color);
}

function titleBar(state, data, cols, color) {
  const left = `  SalsaSegura plan  ·  ${sourceLabel(state)}  `;
  const right = ` ${data.entries.backlog.length} backlog · ${data.entries.phases.length} index · ${(data.entries.ids ?? []).length} ids  `;
  return barLine(left, right, cols, UI_CODE.header, color);
}

function filterBar(state, data, cols, color) {
  const shown = visibleEntries(data, state).length;
  const total = (data.entries[state.source] ?? []).length;
  const done = (data.entries[state.source] ?? []).filter((e) => e.status === 'done').length;
  const progress = total ? Math.round((done / total) * 100) : 0;
  const search = state.mode === 'search'
    ? `search: ${state.query || '…'}▌`
    : state.query
      ? `search: ${state.query}`
      : 'search: none';
  const parked = (state.parked ?? []).length;
  const tail = parked ? ` · ${parked} parked ${state.showParked ? 'shown' : 'hidden · P shows'}` : '';
  const left = ` status: ${state.status}  ·  sort: ${SORT_LABEL[state.sort] ?? state.sort}  ·  ${shown} of ${total} shown  ·  ${search}`;
  const right = state.notice
    ? ` ${state.notice}${tail} `
    : state.mode === 'search' ? ` Enter apply · Esc cancel${tail} ` : ` ${progress}% done${tail} · ? help `;
  return barLine(left, right, cols, state.notice ? UI_CODE.warning : UI_CODE.borderDim, color);
}

function sectionRule(label, width, color) {
  const inner = ` ${label} `;
  const fill = width - displayWidth(inner);
  const left = fill > 0 ? '─'.repeat(Math.floor(fill / 2)) : '';
  const right = fill > 0 ? '─'.repeat(Math.ceil(fill / 2)) : '';
  return style(left + inner + right, UI_CODE.border, color);
}

function rowText(entry, width, parked = false) {
  // Same width either way: a parked row trades its trailing space for `~`.
  const prefix = `#${entry.id}${parked ? '~' : ' '}`.padEnd(5);
  const glyph = STATUS_GLYPH[entry.status] ?? '[?]';
  const label = entry.status;
  if (width >= 50) return { text: `${prefix}${`${glyph} ${label}`.padEnd(14)}${entry.title}`, glyphIndex: 5, parkedIndex: parked ? 4 : -1 };
  if (width >= 34) return { text: `${prefix}${glyph} ${entry.title}`, glyphIndex: 5, parkedIndex: parked ? 4 : -1 };
  return { text: `${entry.id}${parked ? '~' : ''} ${entry.title}`, glyphIndex: -1, parkedIndex: parked ? String(entry.id).length : -1 };
}

// Empty results are a design state, not an empty screen: say what filtered the
// list out and which key brings rows back.
function emptyPane(state, width, height, color) {
  const allParked = (state.parked ?? []).length > 0 && !state.showParked;
  const hints = allParked
    ? [
      style('No tasks shown — all are parked.', UI_CODE.accent, color),
      `parked: ${(state.parked ?? []).length} hidden`,
      'Press P to show parked tasks.',
    ]
    : state.query || state.status !== 'all'
      ? [
        style('No task matches the current filters.', UI_CODE.accent, color),
        `status: ${state.status} · search: ${state.query || 'none'}`,
        'Press Esc to clear the search, or f to change the status.',
      ]
      : [style('No tasks found in this source.', UI_CODE.accent, color), 'Press r to reload the plan files.'];
  const lines = [];
  const top = Math.max(1, Math.floor(height / 3));
  for (let i = 0; i < top; i += 1) lines.push('');
  hints.forEach((hint, index) => {
    for (const piece of wrapToWidth(String(hint), Math.max(1, width - 2))) {
      lines.push(` ${piece}`);
    }
  });
  return lines.slice(0, height);
}

function listPane(state, data, width, height, color) {
  const entries = visibleEntries(data, state);
  const parkedSet = new Set(state.parked ?? []);
  if (!entries.length) return emptyPane(state, width, height, color);
  const lines = [];
  for (let i = 0; i < height; i += 1) {
    const entry = entries[state.scroll + i];
    if (!entry) {
      lines.push('');
      continue;
    }
    const selected = state.scroll + i === state.cursor;
    const isParked = parkedSet.has(entry.id);
    const zebra = i % 2 === 1 ? UI_CODE.muted : '';
    const { text, glyphIndex, parkedIndex } = rowText(entry, width, isParked);
    const clipped = truncateToWidth(text, width);
    if (selected) {
      // Selected row: inverse video with a leading ▸ marker.
      const marker = `▸ `;
      const markerWidth = displayWidth(marker);
      const body = padToWidth(clipped, width - markerWidth);
      lines.push(style(marker + body, '7', color));
      continue;
    }
    // Zebra striping on unselected rows.
    const base = zebra ? style(clipped, zebra, color) : clipped;
    // Colour the parked mark and the status glyph, in whichever order they fall.
    const marks = [
      { index: parkedIndex, code: UI_CODE.warning },
      { index: glyphIndex, code: STATUS_CODE[entry.status] ?? UI_CODE.muted },
    ]
      .filter((mark) => mark.index >= 0 && displayWidth(clipped) > mark.index)
      .sort((a, b) => a.index - b.index);
    if (!marks.length) {
      lines.push(base);
      continue;
    }
    let drawn = '';
    let at = 0;
    for (const mark of marks) {
      if (mark.index < at) continue;
      drawn += clipped.slice(at, mark.index)
        + style(clipped.slice(mark.index, mark.index + 1), mark.code, color);
      at = mark.index + 1;
    }
    lines.push(drawn + clipped.slice(at));
  }
  return lines;
}

function fieldLines(entry, width, color) {
  const glyph = STATUS_GLYPH[entry.status] ?? '[?]';
  const fields = [
    ['status', `${glyph} ${entry.status}`, STATUS_CODE[entry.status] ?? UI_CODE.muted],
    ['group', entry.phase || '—', UI_CODE.info],
    ['stage', entry.stage || '—', UI_CODE.value],
    ['needs', entry.needs, UI_CODE.warning],
    ['model', entry.model || 'unassigned', UI_CODE.info],
    ['date', entry.date || '—', UI_CODE.muted],
    ['backlog', entry.inBacklog ? 'yes' : 'no', UI_CODE.muted],
    ['parked', entry.parked ? 'yes — P shows parked' : 'no', entry.parked ? UI_CODE.warning : UI_CODE.muted],
  ];
  const valueWidth = Math.max(4, width - 10);
  const lines = [];
  for (const [label, value, code] of fields) {
    const wrapped = wrapToWidth(String(value), valueWidth);
    lines.push(`${style(label.toUpperCase().padEnd(8), UI_CODE.label, color)} ${style(wrapped[0] ?? '', code, color)}`);
    for (const extra of wrapped.slice(1)) lines.push(`${' '.repeat(10)}${style(extra, code, color)}`);
  }
  return lines;
}

function dependencyLines(entry, data, width, color) {
  const deps = dependencies(entry, data);
  if (!deps.length) return [];
  const lines = ['', style('dependencies', '1;36', color)];
  for (const dep of deps) {
    const glyph = STATUS_GLYPH[dep.status] ?? '?';
    const mark = dep.status === 'done' ? 'met' : dep.status === 'missing' ? 'unknown' : 'open';
    lines.push(style(`#${dep.id} ${glyph} ${dep.status} (${mark})`, STATUS_CODE[dep.status] ?? '2', color));
    for (const piece of wrapToWidth(dep.title, Math.max(1, width - 2))) lines.push(`  ${piece}`);
  }
  return lines;
}

// Rows of the dependency view. Section headings carry no node, and the cursor
// only ever rests on a node, so a heading can never be opened by mistake.
function depsRows(view, width, color) {
  const rows = [];
  const section = (label, list, empty) => {
    rows.push({ text: `▸ ${label} (${list.length})`, style: UI_CODE.info, node: null });
    if (!list.length) {
      rows.push({ text: `  ${empty}`, style: UI_CODE.muted, node: null });
      return;
    }
    for (const node of list) {
      const glyph = STATUS_GLYPH[node.status] ?? '[?]';
      const indent = '  '.repeat(Math.max(0, node.depth - 1));
      const suffix = node.repeated ? '  (seen above)' : '';
      const markStyle = node.status === 'done' ? UI_CODE.success : node.status === 'missing' ? UI_CODE.error : UI_CODE.warning;
      const markText = node.status === 'done' ? 'met' : node.status === 'missing' ? 'unknown' : 'open';
      rows.push({
        text: `${indent}└ #${node.id} ${glyph} ${node.status} (${markText})  ${node.title}${suffix}`,
        style: markStyle,
        node,
      });
    }
  };
  section('Needs — what this task waits for', view.needs, 'none recorded');
  rows.push({ text: '', style: '', node: null });
  section('Blocks — what waits for this task', view.blocks, 'nothing recorded');
  // Clip the plain text first: an ANSI escape has no display width, so it must
  // not be counted by the clip.
  return rows.map((row) => {
    const plain = truncateToWidth(row.text, width);
    return { ...row, plain, text: row.style ? style(plain, row.style, color) : plain };
  });
}

function depsFrame(state, data, cols, rows, color) {
  const view = dependencyView(state, data);
  const entry = view.entry;
  const id = entry?.id ?? state.deps?.id ?? 0;
  const title = entry?.title ?? 'not in the plan index';
  const header = style(padToWidth(
    `  Dependencies  ·  #${id} ${truncateToWidth(title, Math.max(1, cols - 25))}  `,
    cols,
  ), UI_CODE.header, color);
  const range = coverage(data);
  const summary = ` ${view.needs.length} upstream · ${view.blocks.length} downstream · depth limit ${DEPTH_LIMIT} · ids ${range.from}–${range.to}: ${range.indexed.length} indexed, ${range.fileOnly.length} session file, ${range.absent.length} absent`;
  const subheader = style(padToWidth(` ${truncateToWidth(summary, cols - 2)}`, cols), UI_CODE.subheader, color);
  const bodyHeight = Math.max(1, rows - HEADER_ROWS - FOOTER_ROWS);
  const body = [];
  if (!entry) {
    const notice = [`#${id} is not in the plan index.`, 'Press Esc to go back.'];
    for (let i = 0; i < bodyHeight; i += 1) {
      body.push(padToWidth(i < notice.length ? ` ${notice[i]}` : '', cols));
    }
    return [header, subheader, sectionRule('Dependencies', cols, color), ...body, sectionRule('Dependencies', cols, color), style(padToWidth(' Esc close ', cols), UI_CODE.muted, color)];
  }
  const lines = depsRows(view, Math.max(1, cols - 2), color);
  if (!view.nodes.length) {
    for (let i = 0; i < bodyHeight; i += 1) {
      const text = [`#${id} has no recorded prerequisites.`, 'Nothing in the plan needs this task yet.', 'Press Esc to go back, or d on another task.'][i];
      body.push(padToWidth(text ? ` ${text}` : '', cols));
    }
    return [header, subheader, sectionRule('Dependencies', cols, color), ...body, sectionRule('Dependencies', cols, color), style(padToWidth(' Esc close ', cols), UI_CODE.muted, color)];
  }
  const cursor = Math.min(Math.max(0, state.deps?.cursor ?? 0), view.nodes.length - 1);
  const cursorNode = view.nodes[cursor];
  const cursorLine = Math.max(0, lines.findIndex((line) => line.node === cursorNode));
  let scroll = Math.max(0, Math.min(cursorLine, lines.length - bodyHeight));
  if (cursorLine < scroll) scroll = cursorLine;
  if (cursorLine >= scroll + bodyHeight) scroll = cursorLine - bodyHeight + 1;
  for (let i = 0; i < bodyHeight; i += 1) {
    const line = lines[scroll + i];
    if (!line) {
      body.push(padToWidth('', cols));
      continue;
    }
    body.push(line.node === cursorNode
      ? style(padToWidth(` ▸ ${truncateToWidth(line.plain, cols - 4)}`, cols), '7', color)
      : padToWidth(`   ${line.text}`, cols));
  }
  return [
    header,
    subheader,
    sectionRule('Dependencies', cols, color),
    ...body,
    sectionRule('Dependencies', cols, color),
    style(padToWidth(truncateToWidth(' j/k move · Enter open the task · d re-root here · Esc close', cols), cols), UI_CODE.muted, color),
  ];
}

function detailPane(state, data, width, height, color) {
  const raw = visibleEntries(data, state)[state.cursor];
  if (!raw) return [style('no task selected', UI_CODE.muted, color)];
  const entry = { ...raw, parked: new Set(state.parked ?? []).has(raw.id) };
  const lines = [];
  lines.push(style(`#${entry.id}`, '1;' + UI_CODE.info.slice(2), color));
  for (const line of wrapToWidth(entry.title, width)) lines.push(style(line, '1', color));
  lines.push('');
  lines.push(...fieldLines(entry, width, color));
  lines.push(...dependencyLines(entry, data, width, color));
  lines.push('');
  lines.push(sectionRule('playbook', width, color));
  if (!entry.playbook) {
    lines.push(style('none recorded', UI_CODE.muted, color));
  } else {
    for (const line of wrapToWidth(entry.playbook, width)) lines.push(line);
    const text = data.readPlaybook?.(entry.playbook);
    if (text) {
      const preview = text.split(/\r?\n/).filter((line) => line.trim()).slice(0, 8);
      const wrapped = preview.flatMap((line) => wrapToWidth(line, width));
      if (wrapped.length) {
        lines.push('');
        lines.push(...wrapped.slice(0, Math.max(2, height - lines.length)));
      }
    }
  }
  return lines.slice(0, height);
}

function listFrame(state, data, cols, rows, color) {
  const bodyHeight = Math.max(1, rows - HEADER_ROWS - FOOTER_ROWS);
  const showDetail = cols >= DETAIL_MIN_COLS;
  const listWidth = showDetail ? Math.min(LIST_MAX_COLS, Math.floor(cols * 0.52)) : cols;
  const detailWidth = Math.max(1, cols - listWidth - 2);
  const list = listPane(state, data, listWidth, bodyHeight, color);
  const detail = showDetail ? detailPane(state, data, detailWidth, bodyHeight, color) : [];
  const body = [];
  for (let i = 0; i < bodyHeight; i += 1) {
    if (!showDetail) {
      body.push(padToWidth(list[i] ?? '', cols));
      continue;
    }
    body.push(
      padToWidth(list[i] ?? '', listWidth)
      + style('│', UI_CODE.border, color)
      + ' '
      + (detail[i] ?? ''),
    );
  }
  const footerText = ' j/k move · Enter read · d deps · m group · u unpark · p park · P show parked · / search · f filter · s sort · 1/2/3 source · ? help · q quit';
  return [
    titleBar(state, data, cols, color),
    filterBar(state, data, cols, color),
    sectionRule('Plan browser', cols, color),
    ...body,
    sectionRule('Plan browser', cols, color),
    style(padToWidth(truncateToWidth(footerText, cols), cols), UI_CODE.muted, color),
  ];
}

function readerFrame(state, data, cols, rows, color) {
  const reader = state.reader ?? { title: '', path: '', lines: [], scroll: 0 };
  const bodyHeight = Math.max(1, rows - HEADER_ROWS - FOOTER_ROWS);
  const display = readerLines(reader, cols);
  const matches = readerMatches(reader);
  const header = style(padToWidth(` ${truncateToWidth(reader.title || reader.path, cols - 2)}`, cols), UI_CODE.header, color);
  const query = reader.typing ? `${reader.query || ''}▌` : reader.query;
  const parts = [` docs/plans/${reader.path} `];
  if (query) {
    parts.push(`· search: ${query}`, `· ${matches.length} match${matches.length === 1 ? '' : 'es'}`);
  }
  if (state.notice) parts.push(`· ${state.notice}`);
  const subheader = style(padToWidth(` ${truncateToWidth(parts.join(' '), cols - 2)}`, cols), '2', color);
  const body = [];
  for (let i = 0; i < bodyHeight; i += 1) {
    body.push(padToWidth(truncateToWidth(display[reader.scroll + i]?.text ?? '', cols), cols));
  }
  const percent = display.length
    ? Math.round(Math.min(1, (reader.scroll + bodyHeight) / display.length) * 100)
    : 100;
  const footer = ` j/k scroll · n/N match · / search · w wrap ${reader.wrap === false ? 'off' : 'on'} · o edit · Esc close · ${percent}% `;
  return [
    header,
    subheader,
    sectionRule(reader.title || reader.path, cols, color),
    ...body,
    sectionRule(reader.title || reader.path, cols, color),
    style(padToWidth(truncateToWidth(footer, cols), cols), UI_CODE.muted, color),
  ];
}

const HELP_LINES = [
  'j k, ↑ ↓      move the selection',
  'g G           first or last task',
  'Ctrl+D Ctrl+U page down and up',
  '] [           next or previous phase group',
  '/             search id, title, stage, model, group',
  'f F           cycle the status filter',
  's             cycle the sort order',
  'v             toggle reverse sort',
  `1 2 3         backlog, index or ids 0-${ID_MAX}`,
  'd             what it needs and what needs it',
  'p P           park a task, or show parked tasks',
  'm             assign a model group',
  'u             unpark the selected task',
  'Enter         read the playbook in full',
  'o             open the playbook in $EDITOR',
  'r             refresh the plan files now',
  '?             close this help',
  'Esc           clear the search',
  'q             quit',
  '',
  'In the reader',
  'j k           scroll one line',
  '/             search inside the file',
  'n N           next or previous match',
  'w             wrap long lines on or off',
  'o             open the file in $EDITOR',
  'Esc q         close the reader',
  '',
  'In the dependency view',
  'j k           move between tasks',
  'Enter         open that task in the list',
  'd             re-root the view on that task',
  'Esc q         close the view',
];

function helpBox(color) {
  const width = Math.max(...HELP_LINES.map((line) => displayWidth(line))) + 4;
  const lines = [style(padToWidth(' Keys ', width), UI_CODE.header, color), sectionRule('Keys', width, color)];
  for (const line of HELP_LINES) {
    const plain = padToWidth(line, width - 2);
    // The key column is the first 14 cells; the rest stays plain.
    const head = plain.slice(0, 14);
    lines.push(` ${style(head, UI_CODE.info, color)}${plain.slice(14)} `);
  }
  return { width, lines };
}

function overlay(base, box, cols, rows) {
  const top = Math.max(0, Math.floor((rows - box.lines.length) / 2));
  const left = Math.max(0, Math.floor((cols - box.width) / 2));
  const out = [...base];
  box.lines.forEach((line, index) => {
    const row = top + index;
    if (row >= out.length) return;
    const before = padToWidth(truncateToWidth(String(out[row] ?? '').replace(ANSI, ''), left), left);
    out[row] = padToWidth(before + line, cols);
  });
  return out;
}

function minimumFrame(cols, rows, color) {
  const message = [
    style('Terminal too small', UI_CODE.error, color),
    `This browser needs at least ${MIN_COLS} columns and ${MIN_ROWS} rows.`,
    `Current size: ${cols} × ${rows}.`,
    'Resize the window, or run with --plain for text output.',
  ];
  const top = Math.max(0, Math.floor((rows - message.length) / 2));
  const lines = [];
  for (let i = 0; i < rows; i += 1) {
    const text = message[i - top] ?? '';
    const pad = Math.max(0, Math.floor((cols - displayWidth(text)) / 2));
    lines.push(padToWidth(`${' '.repeat(pad)}${truncateToWidth(text, cols)}`, cols));
  }
  if (!color) return lines;
  return lines.map((line, index) => (index === top ? style(line, '1;' + UI_CODE.error.slice(2), color) : line));
}

function groupBox(state, data, color) {
  const names = groupNames(data);
  const current = new Set(taskGroups(data, state.groupTask));
  const raw = names.map((name) => {
    const members = (data.modelGroups?.get?.(name) ?? []).length;
    return `${current.has(name) ? '●' : '○'} ${name.padEnd(24)} ${members} model${members === 1 ? '' : 's'}`;
  });
  const hint = ' Enter assign · c clear · Esc close ';
  const width = Math.min(72, Math.max(displayWidth(hint), ...raw.map((line) => displayWidth(line))) + 4);
  const lines = [
    style(padToWidth(`  Model group · task ${state.groupTask ?? '—'}  `, width), UI_CODE.header, color),
    sectionRule('Model group', width, color),
  ];
  const cursor = Math.min(Math.max(0, state.groupCursor ?? 0), Math.max(0, raw.length - 1));
  raw.forEach((line, index) => {
    const plain = padToWidth(line, width - 2);
    const selected = index === cursor ? style(plain.slice(1), '7', color) : plain.slice(1);
    lines.push(` ${style(plain.slice(0, 1), UI_CODE.info, color)}${selected} `);
  });
  lines.push(sectionRule('Model group', width, color));
  lines.push(` ${padToWidth(hint, width - 2)} `);
  return { width, lines };
}

export function renderFrame(state, data, size = { cols: 100, rows: 30 }) {
  const cols = Math.max(1, Number(size?.cols) || 100);
  const rows = Math.max(1, Number(size?.rows) || 30);
  const color = state.color !== false;
  if (cols < MIN_COLS || rows < MIN_ROWS) return minimumFrame(cols, rows, color);
  const base = state.mode === 'reader'
    ? readerFrame(state, data, cols, rows, color)
    : state.mode === 'deps'
      ? depsFrame(state, data, cols, rows, color)
      : listFrame(state, data, cols, rows, color);
  const lines = state.mode === 'help'
    ? overlay(base, helpBox(color), cols, rows)
    : state.mode === 'group'
      ? overlay(base, groupBox(state, data, color), cols, rows)
      : base;
  return lines.map((line) => padToWidth(line, cols));
}

// The dependency view as text, for pipes, CI and `--deps=<id>`.
export function dependenciesOutput(data, id) {
  const key = Number(id);
  const entry = taskPool(data).get(key) ?? makeEntry({
    id: key,
    title: 'not in the plan index',
    status: 'unknown',
    needs: '—',
  });
  const { needs, blocks } = dependencyGraph(entry, data);
  const tree = (list, empty) => (list.length
    ? list.map((node) => {
      const glyph = STATUS_GLYPH[node.status] ?? '?';
      const indent = '  '.repeat(Math.max(0, node.depth - 1));
      return `${indent}└ #${node.id} ${glyph} ${node.status}  ${node.title}${node.repeated ? '  (seen above)' : ''}`;
    })
    : [`  ${empty}`]);
  const range = coverage(data);
  return [
    `# #${entry.id} ${entry.title}`,
    `status: ${entry.status}${entry.needs && entry.needs !== '—' ? ` · needs ${entry.needs}` : ''}`,
    `id space: ${range.from}–${range.to} · ${range.indexed.length} indexed · ${range.fileOnly.length} session file · ${range.absent.length} absent`,
    '',
    `needs — what this task waits for (${needs.length})`,
    ...tree(needs, 'none recorded'),
    '',
    `blocks — what waits for this task (${blocks.length})`,
    ...tree(blocks, 'nothing recorded'),
  ].join('\n');
}

// Report what the id range resolves to, so a gap is visible before it hides a task.
export function coverageOutput(data, from = 0, to = ID_MAX) {
  const report = coverage(data, from, to);
  const line = (label, value) => `${label.padEnd(12)}${String(value).padStart(4)}`;
  const out = [
    `# Session ids ${report.from}-${report.to} (${report.total} ids)`,
    line('indexed', report.indexed.length),
    line('session file', report.fileOnly.length),
    line('absent', report.absent.length),
  ];
  if (report.fileOnly.length) out.push('', `session file only: ${report.fileOnly.join(', ')}`);
  if (report.absent.length) out.push('', `absent: ${report.absent.join(', ')}`);
  return out.join('\n');
}

export function plainOutput(data, { source = 'backlog', status = 'all', query = '', sort = 'dispatch', reverse = false } = {}) {
  const state = createState({ source, status, query, sort, reverse, color: false });
  const entries = visibleEntries(data, state);
  const order = sort === 'dispatch'
    ? (source === 'backlog' ? 'dispatch order' : 'document order')
    : `sorted by ${SORT_LABEL[sort] ?? sort}`;
  const head = source === 'backlog'
    ? `# Backlog (${entries.length} of ${data.entries.backlog.length}, ${order})`
    : source === 'ids'
      ? `# Session ids 0-${ID_MAX} (${entries.length} of ${(data.entries.ids ?? []).length}, ${order})`
      : `# Phases index (${entries.length} of ${data.entries.phases.length}, ${order})`;
  const lines = entries.map((entry) => {
    const group = entry.phase ? `  [${entry.phase}]` : '';
    return `#${entry.id}  ${entry.status.padEnd(9)}  ${entry.title}${group}`;
  });
  return [head, ...lines].join('\n');
}

// --- Terminal -------------------------------------------------------------
const HELP_TEXT = `plan:tui - full-screen browser for the plan

Usage
  npm run plan:tui                 open the browser
  npm run plan:tui -- --plain      print the list as text (also used when not a TTY)
  npm run plan:tui -- --json       print the entries as JSON
  npm run plan:tui -- --source=phases --status=todo --search=schools
  npm run plan:tui -- --deps=114    print what a task needs and what needs it
  npm run plan:tui -- --coverage    check that ids 0-${ID_MAX} resolve

Options
  --source=backlog|phases|ids  starting list (ids covers 0-${ID_MAX})
  --status=<status>         starting filter: ${STATUS_FILTERS.join(', ')}
  --sort=<order>            starting sort: ${SORTS.join(', ')}
  --search=<text>           starting search text
  --deps=<id>               print the dependency view for one task as text
  --coverage                print how many ids 0-${ID_MAX} resolve and how many are absent
  --plain                   plain text list
  --json                    machine-readable output
  --no-color                disable color
  --help                    this text

Data
  docs/plans/backlog.yaml   approved tasks in dispatch order
  docs/plans/Phases.md      session index: status, group, needs, playbook

Keys
  j k        move           g G          first/last
  /          search         f           cycle status filter
  s          sort           ] [         next/prev phase group
  d          dependency view 1 2 3      backlog/index/ids
  p          park a task    P          show parked tasks
  m          assign a model group (writes the plan files)
  u          unpark a parked task (writes the plan files)
  Enter      read the playbook  o      edit playbook
  r          refresh plan files  ?      help
  q          quit

Reader keys
  j k scroll · / search · n N match · w wrap · o edit · Esc close

Requirements: a TTY, UTF-8, at least ${MIN_COLS} columns and ${MIN_ROWS} rows.
Without a TTY the browser prints plain text instead.`;

function parseArgs(argv) {
  const options = { source: 'backlog', status: 'all', query: '', sort: 'dispatch', plain: false, json: false, color: true, help: false, deps: null, coverage: false };
  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--plain') options.plain = true;
    else if (arg === '--json') options.json = true;
    else if (arg === '--no-color' || arg === '--no-colour') options.color = false;
    else if (arg === '--coverage') options.coverage = true;
    else if (arg.startsWith('--source=')) {
      const value = arg.slice(9);
      options.source = value === 'phases' || value === 'ids' ? value : 'backlog';
    }
    else if (arg.startsWith('--status=')) options.status = arg.slice(9);
    else if (arg.startsWith('--sort=')) options.sort = arg.slice(7);
    else if (arg === '--reverse') options.reverse = true;
    else if (arg.startsWith('--search=')) options.query = arg.slice(9);
    else if (arg.startsWith('--deps=')) {
      const id = Number(arg.slice(7));
      options.deps = Number.isFinite(id) && id >= 0 ? id : null;
    }
  }
  if (!STATUS_FILTERS.includes(options.status)) options.status = 'all';
  if (!SORTS.includes(options.sort)) options.sort = 'dispatch';
  return options;
}

function supportsColor(options) {
  if (!options.color) return false;
  if (process.env.NO_COLOR) return false;
  if (process.env.TERM === 'dumb') return false;
  return Boolean(process.stdout.isTTY);
}

function terminalSize() {
  return {
    cols: Math.max(1, process.stdout.columns || 100),
    rows: Math.max(1, process.stdout.rows || 30),
  };
}

function runInteractive(options) {
  let data = loadPlanData();
  let state = createState({
    source: options.source,
    status: options.status,
    query: options.query,
    sort: options.sort,
    reverse: options.reverse,
    color: supportsColor(options),
  });
  const stdin = process.stdin;
  const stdout = process.stdout;
  let restored = false;

  const restore = () => {
    if (restored) return;
    restored = true;
    stdout.write(`${RESET}\x1b[?25h\x1b[?1049l`);
    if (stdin.isTTY && typeof stdin.setRawMode === 'function') stdin.setRawMode(false);
    stdin.pause();
  };

  const quit = (code = 0) => {
    restore();
    process.exit(code);
  };

  const draw = () => {
    const frame = renderFrame(state, data, terminalSize());
    stdout.write(`\x1b[H\x1b[2J${frame.join('\r\n')}`);
  };

  stdout.write('\x1b[?1049h\x1b[?25l');
  readline.emitKeypressEvents(stdin);
  if (typeof stdin.setRawMode === 'function') stdin.setRawMode(true);
  stdin.resume();

  // Hand the terminal to $EDITOR for one playbook, then take it back. No
  // editor means a notice in the bar, never a crash.
  const editPlaybook = (relative) => {
    const editor = String(process.env.VISUAL || process.env.EDITOR || '').trim();
    if (!editor) {
      state = { ...state, notice: 'set $EDITOR to open a file' };
      return;
    }
    const file = path.join(defaultRoot, 'docs/plans', relative);
    stdout.write(`${RESET}\x1b[?25h\x1b[?1049l`);
    if (stdin.isTTY && typeof stdin.setRawMode === 'function') stdin.setRawMode(false);
    const [command, ...args] = editor.split(/\s+/);
    const result = spawnSync(command, [...args, file], { stdio: 'inherit' });
    stdout.write('\x1b[?1049h\x1b[?25l');
    if (stdin.isTTY && typeof stdin.setRawMode === 'function') stdin.setRawMode(true);
    state = {
      ...state,
      notice: result.error ? `${command} failed: ${result.error.message}` : `closed ${command}`,
    };
  };

  let resizeTimer = null;
  const onResize = () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      state = { ...state };
      draw();
    }, 50);
  };
  stdout.on('resize', onResize);

  stdin.on('keypress', (sequence, key) => {
    const result = applyKey(state, key ?? { sequence }, data, terminalSize());
    state = result.state;
    if (result.effect === 'quit') {
      quit(0);
      return;
    }
    if (result.effect === 'reload') {
      data = loadPlanData();
      state = {
        ...state,
        notice: refreshNotice(data),
        cursor: Math.min(state.cursor, Math.max(0, visibleEntries(data, state).length - 1)),
      };
    }
    if (result.effect && result.effect.type === 'unpark') {
      const outcome = applyUnpark({ ids: [result.effect.id] });
      data = loadPlanData();
      const done = outcome.ok
        ? `#${result.effect.id} → todo${outcome.details?.[0]?.addedRecord ? ' · backlog record added' : ''}`
        : `unpark failed: ${outcome.reason}`;
      state = {
        ...state,
        notice: outcome.ok ? done : done,
        cursor: Math.min(state.cursor, Math.max(0, visibleEntries(data, state).length - 1)),
      };
    }
    if (result.effect && result.effect.type === 'assign') {
      const outcome = assignModelGroup({
        id: result.effect.id,
        group: result.effect.group,
        groups: data.modelGroups ?? new Map(),
      });
      data = loadPlanData();
      const done = result.effect.group
        ? `#${result.effect.id} → ${result.effect.group}`
        : `#${result.effect.id} assignment cleared`;
      const failure = `assign failed: ${outcome.reason}${outcome.auditError ? ` (${outcome.auditError})` : ''}`;
      state = {
        ...state,
        notice: outcome.ok ? done : failure,
        cursor: Math.min(state.cursor, Math.max(0, visibleEntries(data, state).length - 1)),
      };
    }
    if (result.effect && result.effect.type === 'edit') editPlaybook(result.effect.path);
    draw();
  });

  process.on('SIGINT', () => quit(130));
  process.on('SIGTERM', () => quit(143));
  process.on('exit', restore);
  process.on('uncaughtException', (error) => {
    restore();
    process.stderr.write(`${error?.stack ?? error}\n`);
    process.exit(1);
  });

  draw();
}

export function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) {
    process.stdout.write(`${HELP_TEXT}\n`);
    return 0;
  }
  const data = loadPlanData();
  if (options.coverage) {
    process.stdout.write(`${coverageOutput(data)}\n`);
    return 0;
  }
  if (options.deps !== null) {
    process.stdout.write(`${dependenciesOutput(data, options.deps)}\n`);
    return 0;
  }
  if (options.json) {
    const state = createState({ source: options.source, status: options.status, query: options.query, sort: options.sort, reverse: options.reverse });
    process.stdout.write(`${JSON.stringify(visibleEntries(data, state), null, 2)}\n`);
    return 0;
  }
  if (options.plain || !process.stdout.isTTY) {
    process.stdout.write(`${plainOutput(data, options)}\n`);
    return 0;
  }
  runInteractive(options);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
