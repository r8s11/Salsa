#!/usr/bin/env node
// Interactive terminal review of open plan tasks. This is a thin keyboard layer
// over plan:view (assignment view), plan:assign (validated write plus audit) and
// the shared claims store. No assignment rule lives here.
import {
  existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  assignmentView,
  canonicalizePolicyAssignment,
  formatView,
  loadModelGroups,
  parseBacklog,
  filterViewTasks,
  getPrerequisiteBlocker,
  parseTracker,
  parseViewFilters,
} from './check-plan.mjs';
import {
  assignmentLines,
  assignmentMetadata,
  auditOwner,
  backlogFile,
  performAssignmentChange,
  policyFromOptions,
  trackerFile,
} from './plan-assign.mjs';
import { claimsDirectory, listClaims } from './plan-claim.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLAYBOOK_LIMIT = 180;

export function reviewSessionFile({ env = process.env } = {}) {
  if (env.SALSA_PLAN_REVIEW_SESSION) return path.resolve(env.SALSA_PLAN_REVIEW_SESSION);
  return path.resolve(claimsDirectory(), '..', 'review-session.json');
}

export function loadReviewSession({ file = reviewSessionFile() } = {}) {
  if (!existsSync(file)) return null;
  try {
    const state = JSON.parse(readFileSync(file, 'utf8'));
    return state && typeof state === 'object' ? state : null;
  } catch {
    return null;
  }
}

export function saveReviewSession(state, { file = reviewSessionFile() } = {}) {
  const record = { updatedAt: new Date().toISOString(), ...state };
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  return record;
}

export function clearReviewSession({ file = reviewSessionFile() } = {}) {
  if (existsSync(file)) unlinkSync(file);
}

export function searchTasks(entries, query) {
  const text = String(query ?? '').trim().toLowerCase();
  if (!text) return entries;
  return entries.filter((entry) => String(entry.id) === text
    || String(entry.id).startsWith(text)
    || String(entry.title ?? '').toLowerCase().includes(text));
}

export function filterReviewTasks(entries, filters, groups) {
  const matching = new Set(filterViewTasks(entries.map((entry) => entry.task), filters, groups));
  return searchTasks(entries, filters.query).filter((entry) => matching.has(entry.task)
    && (!filters.status || entry.status.toLowerCase() === filters.status.toLowerCase())
    && (!filters.policy || entry.policy === filters.policy.toLowerCase())
    && (!filters.blocked || entry.status === 'blocked' || entry.blockers.length));
}

export function parseReviewFilters(input, groups) {
  const parts = input.trim().split(/\s+/).filter(Boolean);
  const extra = { status: '', policy: '', blocked: false };
  const shared = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (part === '--blocked') extra.blocked = true;
    else if (part === '--status' || part === '--policy') {
      if (!parts[i + 1] || parts[i + 1].startsWith('--')) return { error: `${part} needs a value` };
      extra[part.slice(2)] = parts[++i].replace(/_/g, ' ');
    } else if (['--model', '--group'].includes(part)) {
      if (!parts[i + 1] || parts[i + 1].startsWith('--')) return { error: `${part} needs a value` };
      shared.push(part, parts[++i]);
    } else if (['--unassigned', '--reserved'].includes(part)) shared.push(part);
    else return { error: `unknown filter "${part}"` };
  }
  if (extra.policy && !['any', 'single', 'multiple', 'groups', 'preferred', 'manual'].includes(extra.policy.toLowerCase())) {
    return { error: 'policy must be any, single, multiple, groups, preferred or manual' };
  }
  const parsed = parseViewFilters(shared, groups);
  return parsed.error ? parsed : { ...parsed.filters, ...extra };
}

export function moveIndex(index, delta, length) {
  if (!length) return 0;
  return Math.min(length - 1, Math.max(0, index + delta));
}

export function acceptanceExcerpt(task, readFile, planDirectory) {
  if (task.acceptance) {
    const text = readFile(path.join(planDirectory, task.acceptance));
    const line = text?.split(/\r?\n/).find((entry) => entry.trim() && !entry.trim().startsWith('#'));
    if (line) return line.trim().slice(0, PLAYBOOK_LIMIT);
  }
  const playbook = task.playbook ? readFile(path.join(planDirectory, task.playbook)) : null;
  const done = playbook?.match(/\*\*Done when:\*\*\s*([^\n]+)/i)?.[1]
    ?? playbook?.match(/^##+\s*Acceptance[^\n]*\n+([^#\n][^\n]*)/im)?.[1];
  return done ? done.trim().slice(0, PLAYBOOK_LIMIT) : 'see playbook';
}

export function buildReviewEntries(tasks, {
  claims = [], modelGroups = new Map(), planDirectory = root, getBlocker = () => null,
} = {}) {
  const cache = new Map();
  const read = (file) => {
    if (!cache.has(file)) {
      try {
        cache.set(file, readFileSync(file, 'utf8'));
      } catch {
        cache.set(file, null);
      }
    }
    return cache.get(file);
  };
  return tasks.map((task) => {
    const view = assignmentView(task, modelGroups);
    const claim = claims.find((entry) => entry.sessionId === task.id) ?? null;
    return {
      task,
      id: task.id,
      title: task.title,
      status: task.status,
      needs: task.needs ?? [],
      blockers: (task.needs ?? []).map((id) => ({ id, reason: getBlocker(id) }))
        .filter((blocker) => blocker.reason),
      playbook: task.playbook,
      scope: task.scope ?? 'not recorded',
      acceptance: acceptanceExcerpt(task, read, planDirectory),
      policy: view.policy,
      models: view.models,
      groups: view.groups,
      restriction: view.restriction,
      claim: claim
        ? { owner: claim.owner, state: claim.state, heartbeatAt: claim.heartbeatAt }
        : null,
    };
  });
}

export function reviewPanel(entry, {
  availableGroups = [], position = 1, total = 1, status = '', query = '', showHelp = false,
  filters = '', showDetails = false, showGroups = false, groupLines = [],
} = {}) {
  const lines = [
    `${entry.id} — ${entry.title}`,
    `Status: ${entry.status} · Needs: ${entry.needs.join(', ') || '—'}`,
    ...(entry.blockers?.length ? entry.blockers.map(({ id, reason }) => `Blocked: ${id} ${reason}`) : []),
    `Scope: ${entry.scope}`,
    `Acceptance: ${entry.acceptance}`,
    `Assignment: ${entry.policy} · Models: ${entry.models} · Groups: ${entry.groups}`,
    `Restriction: ${entry.restriction}`,
    `Claim: ${entry.claim
      ? `${entry.claim.owner} (${entry.claim.state}) heartbeat ${entry.claim.heartbeatAt}`
      : '—'}`,
    `Groups: ${availableGroups.join(', ') || 'none'}`,
  ];
  if (showDetails) lines.push('', 'Full scope and acceptance:', entry.details ?? 'Unavailable');
  if (showGroups) lines.push('', ...groupLines);
  if (filters) lines.push(`Filters: ${filters}`);
  if (query) lines.push(`Search: "${query}"`);
  if (status) lines.push(`» ${status}`);
  lines.push('');
  if (showHelp) {
    lines.push(
      'j / k or arrows  move        s  skip (no change)',
      '/  search    f  filters    d  full details    g  group members',
      'a  assign    u  clear      q  save position and exit',
    );
  } else {
    lines.push(`Task ${position}/${total} · j/k move · a assign · / search · f filter · d details · g groups · ? help · q exit`);
  }
  return lines;
}

// Parses the one-line review input into an existing assignment policy. The
// resulting object is validated and canonicalized by the shared assignment path.
export function parseAssignmentInput(text) {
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
  return policyFromOptions(values);
}

function optionValue(argv, name) {
  const index = argv.indexOf(name);
  if (index < 0) return null;
  const value = argv[index + 1];
  return value && !value.startsWith('--') ? value : '';
}

function waitForKey() {
  return new Promise((resolve) => {
    const listener = (str, key) => {
      process.stdin.removeListener('keypress', listener);
      resolve({ str, key });
    };
    process.stdin.on('keypress', listener);
  });
}

async function promptLine(question) {
  process.stdin.setRawMode(false);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await new Promise((resolve) => rl.question(question, resolve));
  } finally {
    rl.close();
    process.stdin.setRawMode(true);
    process.stdin.resume();
  }
}

async function promptConfirm(question) {
  const answer = await promptLine(`${question} [y/N] `);
  return /^y(es)?$/i.test(answer.trim());
}

async function main() {
  const argv = process.argv.slice(2);
  const json = argv.includes('--json');
  const list = argv.includes('--list');
  const file = backlogFile();
  if (!existsSync(file)) {
    console.error('docs/plans/backlog.yaml is missing; the local plan is unavailable.');
    process.exitCode = 1;
    return;
  }
  const planDirectory = path.dirname(file);
  const completeText = optionValue(argv, '--complete');
  if (argv.includes('--complete')) {
    const id = Number(completeText);
    const errors = [];
    const backlog = readFileSync(file, 'utf8');
    const trackerPath = trackerFile(file);
    const tracker = existsSync(trackerPath) ? readFileSync(trackerPath, 'utf8') : null;
    const task = parseBacklog(backlog, errors).find((entry) => entry.id === id);
    let result;
    if (!/^\d+$/.test(completeText ?? '') || !Number.isSafeInteger(id) || !task || errors.length) {
      result = { ok: false, reason: errors[0] ?? 'provide an open task ID with --complete' };
    } else {
      const claim = listClaims(claimsDirectory()).find((entry) => entry.sessionId === id);
      const evidence = reviewEvidence({ file, task });
      result = planOwnerAction({
        file, id, action: 'agent-complete', owner: auditOwner(), runner: optionValue(argv, '--runner'),
        expectedClaim: claim, expectedEvidence: evidence.snapshot,
        expectedSnapshot: { backlog, tracker },
      });
    }
    if (json) process.stdout.write(`${JSON.stringify({ command: 'complete', taskId: id, ...result })}\n`);
    else (result.ok ? console.log : console.error)(result.ok ? `Task ${id} completed.` : result.reason);
    if (!result.ok) process.exitCode = 1;
    return;
  }
  const owner = optionValue(argv, '--owner') || auditOwner();
  const startText = optionValue(argv, '--start');
  const reset = argv.includes('--reset');
  const sessionPath = reviewSessionFile();
  if (reset) clearReviewSession({ file: sessionPath });
  const session = reset ? null : loadReviewSession({ file: sessionPath });

  let query = typeof session?.query === 'string' ? session.query : '';
  let status = '';
  let showHelp = false;
  let filterText = typeof session?.filterText === 'string' ? session.filterText : '';
  let showDetails = false;
  let showGroups = false;

  const load = () => {
    const errors = [];
    const text = readFileSync(file, 'utf8');
    const trackerPath = trackerFile(file);
    const trackerText = existsSync(trackerPath) ? readFileSync(trackerPath, 'utf8') : null;
    const tracker = trackerText === null ? null : parseTracker(trackerText);
    const readPlaybook = (name) => {
      const target = path.resolve(planDirectory, name);
      if (!target.startsWith(`${planDirectory}${path.sep}`) || !existsSync(target)) return null;
      return readFileSync(target, 'utf8');
    };
    const tasks = parseBacklog(text, errors);
    if (errors.length) return { ok: false, reason: errors[0] };
    return {
      ok: true,
      snapshot: { backlog: text, tracker: trackerText },
      tasks,
      groups: loadModelGroups({ backlogText: text, errors }),
      claims: listClaims(claimsDirectory()),
      getBlocker: (id) => tracker
        ? getPrerequisiteBlocker(id, tracker, readPlaybook)
        : 'tracker unavailable',
    };
  };
  const first = load();
  if (!first.ok) {
    console.error(first.reason);
    process.exitCode = 1;
    return;
  }
  let data = {
    ...first,
    entries: buildReviewEntries(first.tasks, {
      claims: first.claims, modelGroups: first.groups, planDirectory, getBlocker: first.getBlocker,
    }),
  };
  let filters = parseReviewFilters(filterText, data.groups);
  if (filters.error) { filterText = ''; filters = parseReviewFilters('', data.groups); }
  const filtered = () => filterReviewTasks(data.entries, { ...filters, query }, data.groups);
  let visible = filtered();
  const startId = startText ? Number(startText) : session?.lastId;
  let index = 0;
  if (Number.isInteger(startId)) {
    const found = visible.findIndex((entry) => entry.id === startId);
    if (found >= 0) index = found;
  }

  if (json) {
    process.stdout.write(`${JSON.stringify({ ok: true, command: 'review', tasks: data.entries }, null, 2)}\n`);
    return;
  }
  if (list) {
    process.stdout.write(formatView(data.tasks, {
      claims: data.claims, modelGroups: data.groups, compact: true,
    }));
    return;
  }
  if (!process.stdin.isTTY) {
    console.error('interactive review needs a TTY; use npm run plan:review -- --list');
    process.exitCode = 1;
    return;
  }

  readline.emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  const cleanup = () => {
    try {
      process.stdin.setRawMode(false);
    } catch {
      // The stream may already be closed.
    }
    process.stdin.pause();
  };
  const finish = () => {
    const lastId = visible[index]?.id ?? null;
    saveReviewSession({ query, filterText, lastId }, { file: sessionPath });
    cleanup();
    console.log(`\nSaved review position${lastId ? ` at ${lastId}` : ''}. Resume with: npm run plan:review`);
  };

  try {
    while (true) {
      process.stdout.write('\u001b[2J\u001b[H');
      const entry = visible[index];
      if (entry && showDetails && !entry.details) {
        const task = entry.task;
        const read = (name) => {
          if (!name) return null;
          const target = path.resolve(planDirectory, name);
          return target.startsWith(`${planDirectory}${path.sep}`) && existsSync(target)
            ? readFileSync(target, 'utf8') : null;
        };
        entry.details = `Scope: ${task.scope ?? 'not recorded'}\n`
          + `Acceptance: ${read(task.acceptance) ?? read(task.playbook) ?? 'unavailable'}`;
      }
      if (entry) {
        for (const line of reviewPanel(entry, {
          availableGroups: [...data.groups.keys()],
          position: index + 1,
          total: visible.length,
          status,
          query,
          filters: filterText, showDetails, showGroups,
          groupLines: [...data.groups].map(([name, members]) => `${name}: ${members.join(', ')}`),
          showHelp,
        })) {
          console.log(line);
        }
      } else {
        console.log(`No matching tasks. Press / to search, f to change filters, or q to exit.`);
        if (status) console.log(`» ${status}`);
      }
      const { str, key } = await waitForKey();
      status = '';
      if (key?.ctrl && key.name === 'c') {
        finish();
        return;
      }
      if (str === 'q') {
        finish();
        return;
      }
      if (str === '?') {
        showHelp = !showHelp;
        continue;
      }
      if (str === 'd' && entry) { showDetails = !showDetails; continue; }
      if (str === 'g') { showGroups = !showGroups; continue; }
      if (str === 'f') {
        const answer = await promptLine('Filters (--status in_review --model ID --group NAME --policy NAME --unassigned|--reserved --blocked; empty clears): ');
        const parsed = parseReviewFilters(answer, data.groups);
        if (parsed.error) { status = parsed.error; continue; }
        filterText = answer.trim();
        filters = parsed;
        visible = filtered();
        index = 0;
        continue;
      }
      if (str === '/' || (str === 's' && !entry)) {
        const answer = await promptLine('Search by ID or title (empty clears): ');
        query = answer.trim();
        visible = filtered();
        index = 0;
        status = query ? `${visible.length} match(es) for "${query}"` : '';
        continue;
      }
      if (str === 'j' || key?.name === 'down' || str === 's') {
        index = moveIndex(index, 1, visible.length);
        continue;
      }
      if (str === 'k' || key?.name === 'up') {
        index = moveIndex(index, -1, visible.length);
        continue;
      }
      if ((str === 'a' || str === 'u') && entry) {
        if (entry.claim?.state === 'active') {
          status = `Task ${entry.id} is actively claimed by ${entry.claim.owner}; assignment locked.`;
          continue;
        }
        let assignment;
        let preview;
        if (str === 'u') {
          assignment = { policy: 'none' };
          preview = ['  (clear every assignment field)'];
        } else {
          const answer = await promptLine('Assign (model X | models A,B | group g1,g2 | manual | clear): ');
          const parsed = parseAssignmentInput(answer);
          if (parsed.error) {
            status = parsed.error;
            continue;
          }
          const canonical = canonicalizePolicyAssignment(parsed.assignment, data.groups);
          if (canonical.error) {
            status = canonical.error;
            continue;
          }
          assignment = parsed.assignment;
          preview = assignmentLines(assignmentMetadata(canonical.assignment))
            .map((line) => `  ${line.trim()}`);
        }
        const confirmed = await promptConfirm(
          `Task ${entry.id} ${str === 'u' ? 'clear assignment' : 'set assignment'}?\n`
          + `${preview.join('\n')}\nConfirm`,
        );
        if (!confirmed) {
          status = 'Cancelled; no change.';
          continue;
        }
        const result = performAssignmentChange({
          file,
          id: entry.id,
          assignment,
          groups: data.groups,
          // Re-read claims at action time so a claim taken after the last render
          // still blocks the write.
          claims: listClaims(claimsDirectory()),
          command: str === 'u' ? 'unassign' : 'assign',
          owner,
          expectedSnapshot: data.snapshot,
          reloadClaims: true,
        });
        if (!result.ok) {
          status = result.reason;
          continue;
        }
        if (result.auditError || result.trackerError) {
          status = `WARNING: ${[result.trackerError, result.auditError].filter(Boolean).join(' · ')}`;
        } else {
          status = result.changed
            ? `${str === 'u' ? 'Cleared' : 'Assigned'} ${entry.id} → ${result.label || '(none)'}`
              + (result.audit ? ` · audited ${result.audit.at}` : '')
            : `Task ${entry.id} already ${result.label || 'unassigned'}.`;
        }
        const refreshed = load();
        if (!refreshed.ok) {
          status = refreshed.reason;
          continue;
        }
        data = {
          ...refreshed,
          entries: buildReviewEntries(refreshed.tasks, {
            claims: refreshed.claims, modelGroups: refreshed.groups, planDirectory, getBlocker: refreshed.getBlocker,
          }),
        };
        visible = filtered();
        const again = visible.findIndex((candidate) => candidate.id === entry.id);
        index = again >= 0 ? again : moveIndex(index, 0, visible.length);
      }
    }
  } finally {
    cleanup();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
