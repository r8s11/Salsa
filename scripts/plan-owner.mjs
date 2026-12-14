import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { artifactExistsAt, inspectSessionEvidence } from './check-acceptance-evidence.mjs';
import { claimAssignmentBlocker, getPrerequisiteBlocker, hasHandoffEvidence, loadModelGroups, matchesReservation, modelOwnershipLabel, parseBacklog, parseTracker, validateTracker, withArchivedCompletions } from './check-plan.mjs';
import {
  appendAudit, applyTrackerAssignment, assignmentClaimBlocker, auditOwner, editTaskFields,
  trackerFile, withBacklogLock, writePlanPair,
} from './plan-assign.mjs';
import { claimsDirectory, listClaims, releaseTask } from './plan-claim.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const refusal = (reason) => ({ ok: false, reason });
const digest = (text) => createHash('sha256').update(text).digest('hex');
const read = (file) => {
  try { return readFileSync(file, 'utf8'); } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
};

function planDocument(file, name) {
  if (!name) return null;
  const directory = path.dirname(file);
  const target = path.resolve(directory, name);
  const relative = path.relative(directory, target);
  return !relative || relative === '..' || relative.startsWith(`..${path.sep}`) ? null : read(target);
}

function git(args) {
  try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return null; }
}

export function reviewEvidence({ file, task, findings = path.join(root, 'Findings.md') }) {
  const playbook = planDocument(file, task.playbook);
  const acceptance = planDocument(file, task.acceptance);
  const text = playbook ?? '';
  const headCommit = git(['rev-parse', '--short', 'HEAD']);
  const record = inspectSessionEvidence({
    id: task.id, playbook: task.playbook, text, headCommit, findings: read(findings) ?? '',
    artifactExists: (name) => artifactExistsAt(root, name),
    scriptStatus: (name) => {
      if (!artifactExistsAt(root, name)) return 'missing';
      const status = git(['status', '--porcelain', '--', name]);
      return status === null ? 'unknown' : status ? 'modified' : 'unchanged';
    },
    humanInput: task.owner_work_request !== undefined
      ? [`address the owner work request: ${task.owner_work_request}`]
      : [],
  });
  const [, start = '', rest = ''] = text.match(/^([\s\S]*?)^## Handoff\b[^\n]*\n([\s\S]*)/m) ?? [];
  const handoff = rest.split(/^##\s+/m)[0].trim();
  const blockers = [...record.acceptanceStatus.unmet, ...record.historicalReasons,
    ...record.missingFields.map((field) => `missing evidence field: ${field}`)];
  if (!headCommit) blockers.push('cannot verify the current checkout');
  if (!hasHandoffEvidence(text)) blockers.push('record positive Checks or Evidence in the handoff');
  if (task.acceptance && acceptance === null) blockers.push('linked acceptance document is unavailable');
  const declared = [start, acceptance ?? ''].flatMap((document) =>
    [...document.matchAll(/^[ \t]*(?:-[ \t]*)?(?:\*\*)?Mandatory checks:(?:\*\*)?[ \t]*([^\n]+)$/gim)]);
  // An eval's case headings are themselves requirements. A separate list must
  // not let an omitted eval case slip through completion.
  const evalCases = [...(acceptance ?? '').matchAll(/^###\s+([UFRD]\d+)\s+[—–-]\s+/gm)].map((match) => match[1]);
  const explicit = declared.flatMap(([, list]) => list.split(',').map((id) => id.trim()));
  const required = [...new Set([...explicit, ...evalCases])];
  if (!required.length || explicit.some((id) => !/^[\w-]+$/.test(id))) {
    blockers.push('record unambiguous mandatory check IDs in the acceptance document or playbook');
  }
  const checked = new Map();
  for (const [, id, result] of handoff.matchAll(/^\s*-\s+Check\s+([\w-]+):\s*([^\n]+)$/gm)) {
    checked.set(id, [...(checked.get(id) ?? []), result.trim()]);
  }
  for (const id of required) {
    const results = checked.get(id);
    if (results?.length !== 1 || !/^passed\s+[—–-]\s+\S/i.test(results[0])) {
      blockers.push(`mandatory check ${id} needs one passing evidence entry`);
    }
  }
  if (task.owner_work_request !== undefined
    && (digest(handoff) === task.owner_work_baseline
      || !handoff.split(/\r?\n/).includes(`- Addresses owner request: ${task.owner_work_request}`))) {
    blockers.push('refresh the handoff and address the owner work request');
  }
  // Blockers found outside the handoff (mandatory check IDs, current checkout,
  // owner work request) still produce a specific technical remediation.
  if (blockers.length && record.remediation.kind === 'none') {
    const requirements = [...new Set(blockers)].map((entry) => `Resolve: ${entry}.`);
    record.remediation = { kind: 'technical', label: 'technical blocker', requirements };
    record.blockedBy = { kind: 'technical', label: 'technical blocker', requirements };
    record.closureRequirements = [...record.closureRequirements, ...requirements];
  }
  return { record, blockers: [...new Set(blockers)], handoff, required, snapshot: digest(JSON.stringify([
    playbook, acceptance, record, required, blockers,
  ])) };
}

export function planOwnerAction({
  file, id, action, expectedSnapshot, expectedEvidence, expectedClaim, runner, groups, note, owner = auditOwner(),
  tracker = trackerFile(file), directory = claimsDirectory(), audit, findings,
}) {
  if (!expectedSnapshot || !owner) return refusal('preview and confirm the owner action first');
  return withBacklogLock(file, () => {
    const backlogText = read(file);
    const trackerText = read(tracker);
    if (expectedSnapshot.backlog !== backlogText || expectedSnapshot.tracker !== trackerText) {
      return refusal('planning files changed during review; inspect the task again');
    }
    if (backlogText === null || trackerText === null) return refusal('both planning files are required');
    const claims = listClaims(directory);
    const claim = claims.find((entry) => entry.sessionId === id);
    if (action === 'agent-complete') {
      if (!claim || claim.state !== 'active' || claim.owner !== owner) {
        return refusal('agent completion requires your active claim');
      }
      if (!expectedClaim || ['owner', 'createdAt', 'heartbeatAt', 'worktree', 'head', 'runner']
        .some((key) => claim[key] !== expectedClaim[key])) {
        return refusal('claim changed after preview; inspect it again');
      }
    } else {
      const locked = assignmentClaimBlocker(id, claims);
      if (locked) return refusal(locked);
    }
    const errors = [];
    const task = parseBacklog(backlogText, errors).find((entry) => entry.id === id);
    if (errors.length || !task) return refusal(errors[0] ?? `task ${id} is not open`);
    if (action === 'agent-complete') {
      const modelGroups = groups ?? loadModelGroups({ backlogText, errors });
      if (errors.length) return refusal(errors[0]);
      const actualRunner = runner || claim.runner;
      if (claim.runner && (!actualRunner || !matchesReservation(claim.runner, actualRunner, modelGroups))) {
        return refusal('runner does not match the active claim');
      }
      const problem = claimAssignmentBlocker(task, actualRunner, modelGroups);
      if (problem) return refusal(problem);
    }
    const parsed = parseTracker(trackerText);
    const archiveText = read(path.join(path.dirname(tracker), 'phases-archive.md'));
    const completionTracker = withArchivedCompletions(
      parsed,
      archiveText === null ? null : parseTracker(archiveText),
    );
    const row = parsed.rows.get(id);
    if (!row || parsed.duplicates.some((duplicate) => duplicate.id === id)) {
      return refusal(`phases.md needs one tracker row for session ${id}`);
    }
    if (row.statusIndex >= 0 && row.status !== task.status) return refusal('tracker and backlog status disagree');

    let changes;
    let evidence;
    switch (action) {
      case 'approve-execution':
        if (task.status !== 'todo') return refusal('execution approval applies to pending tasks');
        changes = { execution_approval: 'approved' };
        break;
      case 'hold': changes = { execution_hold: 'held' }; break;
      case 'unhold': changes = { execution_hold: undefined }; break;
      case 'request-work':
        if (task.status !== 'in review') return refusal('request additional work on an in-review task');
        if (typeof note !== 'string' || !note.trim() || /[\x00-\x1f\x7f-\x9f]/u.test(note)) {
          return refusal('enter a nonempty, single-line work request');
        }
        evidence = reviewEvidence({ file, task, findings });
        changes = { owner_work_request: note.trim(), owner_work_baseline: digest(evidence.handoff) };
        break;
      case 'complete':
      case 'agent-complete':
        if ((task.status !== 'in review' && !(action === 'agent-complete' && task.status === 'todo'))
          || task.execution_hold !== undefined) {
          return refusal('completion requires an eligible task that is not on hold');
        }
        evidence = reviewEvidence({ file, task, findings });
        if (action === 'agent-complete' && task.status === 'todo'
          && !/^[ \t]*[-*][ \t]*(?:\*\*)?(?:Files(?:\/symbols)?|Behavior|Deployment)(?:\*\*)?[ \t]*:[ \t]*\S/im.test(evidence.handoff)) {
          return refusal('record implementation files or behavior in the handoff before completing a todo task');
        }
        if (!expectedEvidence || evidence.snapshot !== expectedEvidence) return refusal('review the current evidence before approving');
        if (evidence.blockers.length) return refusal(evidence.blockers.join('; '));
        for (const need of task.needs ?? []) {
          const problem = getPrerequisiteBlocker(need, completionTracker, (name) => planDocument(file, name));
          if (problem) return refusal(`prerequisite ${need} ${problem}`);
        }
        changes = null;
        break;
      default: return refusal('unknown owner action');
    }

    const model = modelOwnershipLabel(task);
    const patched = applyTrackerAssignment(trackerText, id, model, task.status, { syncStatus: true, date: task.date ?? '' });
    if (!patched.ok) return patched;
    validateTracker([task], parseTracker(patched.text), errors);
    if (errors.length) return refusal(errors[0]);
    const closing = changes === null ? applyTrackerAssignment(patched.text, id, task.model ?? '', 'done', {
      syncStatus: true, date: task.date ?? '',
    }) : patched;
    if (!closing.ok) return closing;
    const backlog = editTaskFields(backlogText, task, changes);
    if (backlog === null) return refusal(`cannot edit task ${id}`);
    parseBacklog(backlog, errors);
    if (errors.length) return refusal(errors[0]);
    const before = changes === null ? { status: task.status } : Object.fromEntries(
      Object.keys(changes).map((key) => [key, task[key] ?? null]),
    );
    const after = changes === null ? { status: 'done', evidence: evidence.snapshot } : Object.fromEntries(
      Object.entries(changes).map(([key, value]) => [key, value ?? null]),
    );
    if (JSON.stringify(before) === JSON.stringify(after) && !patched.changed) return { ok: true, changed: false };
    const saved = writePlanPair([
      { file: tracker, before: trackerText, text: closing.text },
      { file, before: backlogText, text: backlog },
    ], () => appendAudit({ owner, command: action, taskId: id, before, after, worktree: root }, { file: audit }));
    return saved.ok ? { ok: true, changed: true } : saved;
  });
}

export function releaseReviewClaim({ file, directory = claimsDirectory(), owner = auditOwner(), claim, audit }) {
  if (!owner || !claim) return refusal('inspect and confirm a specific claim first');
  return releaseTask({
    directory, id: claim.sessionId, owner, planFile: file, expectedClaim: claim,
    recordRelease: (before) => appendAudit({
      owner, command: 'release-claim', taskId: claim.sessionId,
      before: { owner: before.owner, heartbeatAt: before.heartbeatAt, worktree: before.worktree },
      after: null, worktree: root,
    }, { file: audit }),
  });
}
