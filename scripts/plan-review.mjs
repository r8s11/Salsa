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
  APPROVAL_GROUP_KEYS,
  assignmentView,
  canonicalizePolicyAssignment,
  formatView,
  loadModelGroups,
  parseBacklog,
  filterViewTasks,
  getPrerequisiteBlocker,
  withArchivedCompletions,
  modelIdentities,
  modelOwnershipLabel,
  parseTracker,
  parseViewFilters,
} from './check-plan.mjs';
import {
  assignmentFromMetadata,
  assignmentLines,
  assignmentMetadata,
  assignmentOf,
  auditFile,
  auditOwner,
  backlogFile,
  parseAssignmentText,
  parseBulkSelection,
  previousAssignment,
  performAssignmentChange,
  performBulkAssignmentChange,
  readAudit,
  selectBulkTasks,
  trackerFile,
  ASSIGNMENT_KEYS,
} from './plan-assign.mjs';
import { claimsDirectory, listClaims } from './plan-claim.mjs';
import { preferenceReport, readPresets } from './plan-preferences.mjs';
import {
  compatibilityReport,
  compatibilitySummary,
  formatCompatibility,
  loadModelCapabilities,
  readCachedDiscovery,
} from './plan-compat.mjs';
import { runModelPicker } from './model-picker.mjs';
import { formatRecord } from './check-acceptance-evidence.mjs';
import { approvalIndex, approvalReportForPlan } from './plan-approvals.mjs';
import { planOwnerAction, releaseReviewClaim, reviewEvidence } from './plan-owner.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLAYBOOK_LIMIT = 180;
const OWNER_ACTIONS = {
  1: ['approve-execution', 'Approve execution'],
  2: ['hold', 'Place on hold'],
  3: ['unhold', 'Remove hold'],
  4: ['complete', 'Approve completion'],
  5: ['request-work', 'Request additional work'],
};
const cleanTerminal = (text) => text.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '');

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
    && (!filters.blocked || entry.status === 'blocked' || entry.blockers.length)
    && (!filters.approval
      || (filters.approval === 'any'
        ? Boolean(entry.approval)
        : entry.approval?.group === filters.approval)));
}

export function parseReviewFilters(input, groups) {
  const parts = input.trim().split(/\s+/).filter(Boolean);
  const extra = { status: '', policy: '', blocked: false, approval: '' };
  const shared = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (part === '--blocked') extra.blocked = true;
    else if (part === '--approvals' || part === '--approval') {
      if (!parts[i + 1] || parts[i + 1].startsWith('--')) return { error: `${part} needs a group` };
      const value = parts[++i].toLowerCase();
      if (value !== 'any' && !APPROVAL_GROUP_KEYS.includes(value)) {
        return { error: `${part} must be any or one of ${APPROVAL_GROUP_KEYS.join(', ')}` };
      }
      extra.approval = value;
    } else if (part === '--status' || part === '--policy') {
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
  approvals = new Map(),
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
      approval: approvals.get(task.id) ?? null,
    };
  });
}

export function reviewPanel(entry, {
  availableGroups = [], position = 1, total = 1, status = '', query = '', showHelp = false,
  filters = '', showDetails = false, showGroups = false, groupLines = [], compatibility = '',
} = {}) {
  const lines = [
    `${entry.id} — ${entry.title}`,
    `Status: ${entry.status} · Needs: ${entry.needs.join(', ') || '—'}`,
    ...(entry.task ? [
      `Execution approval: ${entry.task.execution_approval ?? 'approved (existing backlog)'}`
      + ` · Hold: ${entry.task.execution_hold ? 'held' : 'none'}`
      + ` · Acceptance: ${entry.status === 'in review' ? 'awaiting owner' : 'not approved'}`,
      ...(entry.task.owner_work_request ? [`Owner work request: ${cleanTerminal(entry.task.owner_work_request)}`] : []),
    ] : []),
    ...(entry.blockers?.length ? entry.blockers.map(({ id, reason }) => `Blocked: ${id} ${reason}`) : []),
    `Scope: ${entry.scope}`,
    `Acceptance: ${entry.acceptance}`,
    `Assignment: ${entry.policy} · Models: ${entry.models} · Groups: ${entry.groups}`,
    `Restriction: ${entry.restriction}`,
    ...(compatibility ? [`Compatibility: ${compatibility}`] : []),
    `Claim: ${entry.claim
      ? `${entry.claim.owner} (${entry.claim.state}) heartbeat ${entry.claim.heartbeatAt}`
      : '—'}`,
    `Groups: ${availableGroups.join(', ') || 'none'}`,
    ...(entry.approval ? [
      `Approval: ${entry.approval.label}`,
      `Reason: ${entry.approval.reason}`,
      `Required action: ${entry.approval.action}`,
      `Available evidence: ${entry.approval.evidence}`
        + ` · eligible for an owner action: ${entry.approval.eligible ? 'yes' : 'no'}`,
    ] : []),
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
      'a  pick models (search, space, enter)    u  clear    b  bulk assign    q  exit',
      'R  repeat last   C  copy from task   P  saved preset   i  compatibility',
      'o  owner actions    c  active/stale claims    r  release claim    e  evidence',
      'f accepts --approvals authorization|acceptance|assignment|decision|evidence|any',
    );
  } else {
    lines.push(`Task ${position}/${total} · j/k move · a/u model · b bulk · i compatibility · o owner actions · c claims · e evidence · ? help · q exit`);
  }
  return lines;
}

// Parses the one-line review input into an existing assignment policy. The
// resulting object is validated and canonicalized by the shared assignment path.
// Shared with saved presets; the parser lives beside the validated write path.
export const parseAssignmentInput = parseAssignmentText;

export const POLICY_HEADS = new Set([
  'model', 'models', 'group', 'groups', 'prefer', 'manual', 'clear', 'none', 'any',
]);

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
  let showClaims = false;

  const load = () => {
    const errors = [];
    const text = readFileSync(file, 'utf8');
    const trackerPath = trackerFile(file);
    const trackerText = existsSync(trackerPath) ? readFileSync(trackerPath, 'utf8') : null;
    const archivePath = path.join(planDirectory, 'phases-archive.md');
    const archiveText = existsSync(archivePath) ? readFileSync(archivePath, 'utf8') : null;
    const tracker = trackerText === null ? null : withArchivedCompletions(
      parseTracker(trackerText),
      archiveText === null ? null : parseTracker(archiveText),
    );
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
  // Approval classification and the rows share one snapshot, so a filter never
  // disagrees with the panel. Evidence is read for in-review tasks only.
  const decorate = (state) => {
    const approvals = approvalReportForPlan({
      file,
      tasks: state.tasks,
      getBlocker: state.getBlocker,
      modelGroups: state.groups,
    });
    return {
      ...state,
      approvalReport: approvals,
      entries: buildReviewEntries(state.tasks, {
        claims: state.claims,
        modelGroups: state.groups,
        planDirectory,
        getBlocker: state.getBlocker,
        approvals: approvalIndex(approvals),
      }),
    };
  };
  let data = decorate(first);
  // Read-only availability evidence: the cached bounded discovery listing plus
  // any capabilities the registry declares. No probe and no inference runs here.
  const compatContext = () => {
    const errors = [];
    const cached = readCachedDiscovery({ configured: modelIdentities(data.groups) });
    return {
      discovery: cached,
      catalog: cached.catalog,
      modelCapabilities: loadModelCapabilities({ modelGroups: data.groups, errors }),
    };
  };
  let compat = compatContext();
  const compatibilityFor = (task) => compatibilityReport(task, {
    modelGroups: data.groups,
    catalog: compat.catalog,
    discovery: compat.discovery,
    modelCapabilities: compat.modelCapabilities,
  });
  // Favorites and recent models come from the local preferences file and the
  // existing assignment audit. They only order the picker; eligibility is unaffected.
  const preferences = preferenceReport(data.groups);
  const favoriteModels = preferences.ok ? preferences.favorites.map(({ id }) => id) : [];
  const recentModelsUsed = preferences.ok ? preferences.recent : [];
  if (!preferences.ok) console.warn(cleanTerminal(preferences.reason));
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

  const refresh = (id) => {
    const next = load();
    if (!next.ok) { status = next.reason; return; }
    data = decorate(next);
    compat = compatContext();
    visible = filtered();
    const again = visible.findIndex((candidate) => candidate.id === id);
    index = again >= 0 ? again : moveIndex(index, 0, visible.length);
  };
  // Quick assignment shortcuts. Each one only proposes an assignment: the
  // caller previews it and asks for confirmation before the validated write.
  const proposeShortcut = async (kind) => {
    if (kind === 'R') {
      const previous = previousAssignment(readAudit({ file: auditFile(), limit: 100 }));
      if (!previous) return { error: 'No previous assignment recorded yet.' };
      return {
        assignment: previous.assignment,
        origin: `Repeat task ${previous.entry.taskId} assignment from ${previous.entry.at}`,
      };
    }
    if (kind === 'C') {
      const answer = await promptLine('Copy the model assignment from task id (empty cancels): ');
      if (!answer.trim()) return { cancelled: true };
      const sourceId = Number(answer.trim());
      if (!Number.isInteger(sourceId)) return { error: 'copy needs a numeric task id' };
      const source = data.tasks.find((task) => task.id === sourceId);
      if (!source) return { error: `task ${sourceId} is not an open backlog record` };
      const assignment = assignmentFromMetadata(assignmentOf(source));
      if (assignment.policy === 'none') return { error: `task ${sourceId} has no assignment to copy` };
      return {
        assignment,
        origin: `Copy assignment from task ${sourceId} (${modelOwnershipLabel(source)})`,
      };
    }
    if (kind === 'P') {
      const listed = readPresets();
      if (listed.error) return { error: listed.error };
      const names = Object.keys(listed.presets);
      if (!names.length) {
        return {
          error: 'No saved presets. Add one with: npm run plan:presets -- save <name> <policy>',
        };
      }
      const answer = await promptLine(`Presets: ${names.join(', ')}. Apply which (empty cancels): `);
      if (!answer.trim()) return { cancelled: true };
      const name = answer.trim();
      if (!listed.presets[name]) {
        return { error: `unknown preset "${name}"; saved: ${names.join(', ')}` };
      }
      return { assignment: listed.presets[name], origin: `Preset "${name}"` };
    }
    return { error: 'unknown assignment shortcut' };
  };

  if (json) {
    process.stdout.write(`${JSON.stringify({
      ok: true, command: 'review', approvals: data.approvalReport.counts, tasks: data.entries,
    }, null, 2)}\n`);
    return;
  }
  if (list) {
    process.stdout.write(formatView(data.tasks, {
      claims: data.claims,
      modelGroups: data.groups,
      compact: true,
      approvalCounts: data.approvalReport.counts,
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
          compatibility: entry ? compatibilitySummary(compatibilityFor(entry.task)) : '',
          showHelp,
        })) {
          console.log(line);
        }
      } else {
        console.log(`No matching tasks. Press / to search, f to change filters, or q to exit.`);
        if (status) console.log(`» ${status}`);
      }
      if (showClaims) {
        const claims = listClaims(claimsDirectory());
        console.log('\nClaims · r release an owned claim');
        if (!claims.length) console.log('No claims recorded.');
        for (const claim of claims) {
          console.log(cleanTerminal(`${claim.sessionId} ${claim.owner} [${claim.state}] heartbeat ${claim.heartbeatAt}`
            + ` · ${claim.branch ?? 'unknown'} @ ${claim.head ?? 'unknown'} · ${claim.worktree}`));
        }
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
      if (str === 'c') { showClaims = !showClaims; continue; }
      if (str === 'r') {
        const claims = listClaims(claimsDirectory());
        const answer = await promptLine('Release which claim ID? (empty cancels): ');
        const claim = claims.find(({ sessionId }) => String(sessionId) === answer.trim());
        if (!claim) { status = answer.trim() ? 'No claim with that ID.' : 'Cancelled; no change.'; continue; }
        if (claim.owner !== owner) {
          status = `Only claim owner ${cleanTerminal(claim.owner)} can release ${claim.sessionId}.`;
          continue;
        }
        if (!await promptConfirm(cleanTerminal(`Release claim ${claim.sessionId} (${claim.owner}, ${claim.state}, heartbeat ${claim.heartbeatAt})?`))) {
          status = 'Cancelled; no change.';
          continue;
        }
        const result = releaseReviewClaim({ file, owner, claim });
        status = result.ok ? `Released claim ${claim.sessionId}.` : result.reason;
        refresh(entry?.id);
        continue;
      }
      if (str === 'e' && entry) {
        const evidence = reviewEvidence({ file, task: entry.task });
        console.log(cleanTerminal([...formatRecord(evidence.record), '', 'Implementation handoff:', evidence.handoff || '(none)',
          '', ...evidence.blockers.map((reason) => `Cannot approve: ${reason}`)].join('\n')));
        await promptLine('Press Enter to return. ');
        continue;
      }
      if (str === 'o' && entry) {
        const answer = await promptLine(`Task ${entry.id} — 1 approve execution · 2 hold · 3 remove hold · 4 approve completion · 5 request work (empty cancels): `);
        const choice = OWNER_ACTIONS[answer.trim()];
        if (!Array.isArray(choice)) { status = 'Cancelled; no change.'; continue; }
        const [action, label] = choice;
        // Owner approval resolves a verified task only. Missing evidence is never
        // an approval, and an unfinished prerequisite is never bypassed.
        if (action === 'complete' && entry.approval && entry.approval.group !== 'acceptance') {
          status = `Task ${entry.id} is not awaiting acceptance approval: ${entry.approval.reason}`;
          continue;
        }
        if (action === 'complete' && entry.approval && !entry.approval.eligible) {
          status = `Task ${entry.id} cannot be accepted: ${entry.approval.reason}`;
          continue;
        }
        const note = action === 'request-work' ? (await promptLine('Additional work (empty cancels): ')).trim() : undefined;
        if (note === '') { status = 'Cancelled; no change.'; continue; }
        let expectedEvidence;
        if (action === 'complete') {
          const evidence = reviewEvidence({ file, task: entry.task });
          console.log(cleanTerminal([...formatRecord(evidence.record), '', evidence.handoff].join('\n')));
          if (evidence.blockers.length) {
            console.log(cleanTerminal(evidence.blockers.map((reason) => `Cannot approve: ${reason}`).join('\n')));
            await promptLine('Press Enter to return. ');
            continue;
          }
          expectedEvidence = evidence.snapshot;
        }
        const effect = action === 'complete' ? '\nMark tracker done and remove the task from the open backlog.'
          : note ? `\nWork request: ${cleanTerminal(note)}` : '';
        if (!await promptConfirm(`Task ${entry.id} — ${label}?${effect}\nConfirm`)) {
          status = 'Cancelled; no change.';
          continue;
        }
        const result = planOwnerAction({ file, id: entry.id, action, note, owner, expectedEvidence, expectedSnapshot: data.snapshot });
        status = result.ok ? (result.changed ? `${label}: recorded for task ${entry.id}.` : 'No change needed.') : result.reason;
        refresh(entry.id);
        continue;
      }
      if (str === 'f') {
        const answer = await promptLine('Filters (--status in_review --model ID --group NAME --policy NAME --unassigned|--reserved --blocked --approvals GROUP; empty clears): ');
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
      if (str === 'i' && entry) {
        for (const line of formatCompatibility(compatibilityFor(entry.task))) {
          console.log(cleanTerminal(line));
        }
        status = 'Compatibility report printed above; read-only.';
        continue;
      }
      if (str === 'b' && data.tasks.length) {
        // Bulk selection is read-only; the same preview/confirm gate protects
        // every id before one atomic, validated write.
        const answer = await promptLine(
          'Select tasks (ids=11,12 | status=todo | search=text | assigned | unassigned | '
          + 'assignment=model:<id> | all; empty cancels): ',
        );
        if (!answer.trim()) {
          status = 'Bulk assignment cancelled.';
          continue;
        }
        const parsedSelector = parseBulkSelection(answer);
        if (parsedSelector.error) {
          status = parsedSelector.error;
          continue;
        }
        const selected = selectBulkTasks(data.tasks, parsedSelector.selector, {
          groups: data.groups,
          claims: listClaims(claimsDirectory()),
        });
        if (!selected.tasks.length) {
          status = 'No open task matches that bulk selection.';
          continue;
        }
        if (selected.claimed.length) {
          status = `Rejected: ${selected.claimed
            .map((record) => `task ${record.id} is actively claimed by ${record.claim.owner}`)
            .join('; ')}; no task was changed.`;
          continue;
        }
        for (const record of selected.tasks) {
          console.log(cleanTerminal(`  ${record.id} — ${record.title} [${record.status}]`
            + ` · now: ${record.label || '(none)'}`));
        }
        // The batch preview below is the single confirmation, so the picker
        // returns its selection without asking again.
        const picked = await runModelPicker({
          modelGroups: data.groups,
          favorites: favoriteModels,
          recent: recentModelsUsed,
          commandHeads: [...POLICY_HEADS],
          readKey: waitForKey,
          write: (line) => console.log(cleanTerminal(line)),
        });
        if (picked.cancelled) {
          status = 'Cancelled; no change.';
          continue;
        }
        const parsed = picked.command
          ? parseAssignmentInput(picked.command)
          : picked.models.length === 1
            ? { assignment: { policy: 'one', model: picked.models[0] } }
            : { assignment: { policy: 'models', models: picked.models } };
        if (parsed.error) {
          status = parsed.error;
          continue;
        }
        const canonical = canonicalizePolicyAssignment(parsed.assignment, data.groups);
        if (canonical.error) {
          status = canonical.error;
          continue;
        }
        const metadata = assignmentMetadata(canonical.assignment);
        const firstTask = data.tasks.find((task) => task.id === selected.ids[0]);
        const base = { ...firstTask };
        for (const key of ASSIGNMENT_KEYS) delete base[key];
        const targetLabel = modelOwnershipLabel({ ...base, ...metadata });
        const confirmed = await promptConfirm(
          `Assign ${selected.tasks.length} task(s) → ${targetLabel || '(none)'}?\n`
          + selected.tasks.map((record) => `  ${record.id}: ${record.label || '(none)'} → ${targetLabel || '(none)'}`).join('\n')
          + '\nConfirm',
        );
        if (!confirmed) {
          status = 'Cancelled; no change.';
          continue;
        }
        const bulk = performBulkAssignmentChange({
          file,
          ids: selected.ids,
          assignment: parsed.assignment,
          groups: data.groups,
          claims: listClaims(claimsDirectory()),
          command: 'assign',
          owner,
          expectedSnapshot: data.snapshot,
          requireAudit: true,
          reloadClaims: true,
        });
        if (!bulk.ok) {
          status = bulk.reason;
          continue;
        }
        status = bulk.changed
          ? `Assigned ${bulk.tasks.filter((row) => row.changed).length} task(s) → ${targetLabel || '(none)'}`
            + (bulk.audit?.length ? ` · audited ${bulk.audit[0].at}` : '')
          : 'Every selected task already had this assignment.';
        refresh();
        continue;
      }
      if (['a', 'u', 'R', 'C', 'P'].includes(str) && entry) {
        if (entry.claim?.state === 'active') {
          status = `Task ${entry.id} is actively claimed by ${entry.claim.owner}; assignment locked.`;
          continue;
        }
        let assignment;
        let preview;
        let origin = `Task ${entry.id} ${str === 'u' ? 'clear assignment' : 'set assignment'}?`;
        if (str === 'u') {
          assignment = { policy: 'none' };
          preview = ['  (clear every assignment field)'];
        } else if (str === 'R' || str === 'C' || str === 'P') {
          const proposed = await proposeShortcut(str);
          if (proposed.cancelled) {
            status = 'Cancelled; no change.';
            continue;
          }
          if (proposed.error) {
            status = proposed.error;
            continue;
          }
          assignment = proposed.assignment;
          origin = proposed.origin;
        } else {
          // Searchable keyboard picker. Typing one of the policy commands still
          // hands the line back, so the previous text-based entry stays available.
          const picked = await runModelPicker({
            modelGroups: data.groups,
            favorites: favoriteModels,
            recent: recentModelsUsed,
            commandHeads: [...POLICY_HEADS],
            readKey: waitForKey,
            write: (line) => console.log(cleanTerminal(line)),
            confirm: promptConfirm,
          });
          if (picked.cancelled) {
            status = 'Cancelled; no change.';
            continue;
          }
          const parsed = picked.command
            ? parseAssignmentInput(picked.command)
            : picked.models.length === 1
              ? { assignment: { policy: 'one', model: picked.models[0] } }
              : { assignment: { policy: 'models', models: picked.models } };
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
          `${origin}\n${preview.join('\n')}\nConfirm`,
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
          requireAudit: true,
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
        refresh(entry.id);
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
