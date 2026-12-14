#!/usr/bin/env node
// Shared task ownership for concurrent sessions. Claims live in the Git common
// directory so every worktree of this clone sees them; docs/plans itself is
// ignored and is not shared across worktrees. This tool never stashes, resets,
// overwrites or deletes working-tree changes, and never edits plan records.
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  capabilityOption, claimAssignmentBlocker, evaluateTask, getPrerequisiteBlocker,
  hasImplementationRecord, loadModelGroups, modelResolutionError, parseBacklog, parseTracker,
  withArchivedCompletions,
} from './check-plan.mjs';
import { withFileLock } from './plan-lock.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_TTL_MINUTES = 120;

export function planFile({ env = process.env } = {}) {
  return env.SALSA_PLAN_BACKLOG
    ? path.resolve(env.SALSA_PLAN_BACKLOG)
    : path.join(root, 'docs/plans/backlog.yaml');
}

export function trackerFile(planPath = planFile(), { env = process.env } = {}) {
  return env.SALSA_PLAN_TRACKER
    ? path.resolve(env.SALSA_PLAN_TRACKER)
    : path.join(path.dirname(planPath), 'phases.md');
}

export function claimsDirectory({ cwd = root, env = process.env, gitCommonDir } = {}) {
  if (env.SALSA_PLAN_CLAIMS_DIR) return path.resolve(env.SALSA_PLAN_CLAIMS_DIR);
  let common = gitCommonDir;
  if (!common) {
    try {
      common = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd, encoding: 'utf8' }).trim();
    } catch {
      common = '.git';
    }
  }
  return path.resolve(cwd, common, 'salsa-plan', 'claims');
}

export function claimState(claim, now = Date.now()) {
  const heartbeat = Date.parse(claim?.heartbeatAt ?? claim?.createdAt ?? '');
  if (!Number.isFinite(heartbeat)) return 'stale';
  const ttl = Number.isFinite(claim?.ttlMinutes) ? claim.ttlMinutes : DEFAULT_TTL_MINUTES;
  return heartbeat + ttl * 60_000 > now ? 'active' : 'stale';
}

export function readClaim(directory, id) {
  const file = path.join(directory, `${id}.json`);
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export function listClaims(directory, now = Date.now()) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory)
    .filter((name) => /^\d+\.json$/.test(name))
    .map((name) => readClaim(directory, name.replace(/\.json$/, '')))
    .filter(Boolean)
    .map((claim) => ({ ...claim, state: claimState(claim, now) }))
    .sort((left, right) => left.sessionId - right.sessionId);
}

function withClaimLock(directory, id, action) {
  return withFileLock(path.join(directory, `${id}.lock`), action, {
    timeoutMs: 0,
    busyReason: 'another claim operation is in progress for this task',
  });
}

// Claim acquisition takes the same backlog lock as assignment writes. The lock
// is held only while eligibility is re-read and the claim file is written.
function withPlanState(planFile, action, options = {}) {
  if (!planFile) return action();
  return withFileLock(`${planFile}.lock`, action, {
    busyReason: 'another planning operation is in progress for this plan; retry in a moment',
    ...options,
  });
}

export function claimTask({
  directory,
  id,
  owner,
  runner,
  worktree,
  branch,
  head,
  uncommitted = [],
  baseline = { documented: [], checks: [] },
  ttlMinutes = DEFAULT_TTL_MINUTES,
  now = Date.now(),
  takeover = false,
  validate,
  planFile,
  holdMs = 0,
}) {
  if (!Number.isInteger(id)) return { ok: false, reason: 'task id must be an integer' };
  if (!owner) return { ok: false, reason: 'owner is required' };
  const acquire = () => withClaimLock(directory, id, () => {
    // Assignment validation runs under the same lock as the write, so a claim
    // can never race past a reservation or fall back to an unapproved model.
    if (typeof validate === 'function') {
      const reason = validate();
      if (reason) return { ok: false, reason };
    }
    const existing = readClaim(directory, id);
    if (existing) {
      const state = claimState(existing, now);
      if (state === 'active' && existing.owner !== owner) {
        return {
          ok: false,
          reason: `task ${id} is actively claimed by ${existing.owner} (heartbeat ${existing.heartbeatAt})`,
          claim: existing,
        };
      }
      if (state === 'stale' && existing.owner !== owner && !takeover) {
        return {
          ok: false,
          reason: `task ${id} has a stale claim by ${existing.owner} (heartbeat ${existing.heartbeatAt}); rerun with --takeover to replace it`,
          claim: existing,
        };
      }
    }
    const claim = {
      sessionId: id,
      owner,
      runner: runner ?? null,
      worktree,
      branch: branch ?? null,
      head: head ?? null,
      createdAt: existing && existing.owner === owner
        ? existing.createdAt
        : new Date(now).toISOString(),
      heartbeatAt: new Date(now).toISOString(),
      ttlMinutes,
      baseline,
      uncommitted,
    };
    try {
      writeFileSync(path.join(directory, `${id}.json`), `${JSON.stringify(claim, null, 2)}\n`);
    } catch (error) {
      return { ok: false, reason: `cannot record claim: ${error.message}` };
    }
    return { ok: true, claim };
  });
  return withPlanState(planFile, acquire, { holdMs });
}

export function heartbeatTask({ directory, id, owner, now = Date.now(), planFile }) {
  const run = () => withClaimLock(directory, id, () => {
    const existing = readClaim(directory, id);
    if (!existing) return { ok: false, reason: `task ${id} has no claim to refresh` };
    if (existing.owner !== owner) {
      return { ok: false, reason: `task ${id} is claimed by ${existing.owner}, not ${owner}` };
    }
    const claim = { ...existing, heartbeatAt: new Date(now).toISOString() };
    writeFileSync(path.join(directory, `${id}.json`), `${JSON.stringify(claim, null, 2)}\n`);
    return { ok: true, claim };
  });
  return withPlanState(planFile, run);
}

export function releaseTask({ directory, id, owner, planFile, expectedClaim, recordRelease }) {
  const run = () => withClaimLock(directory, id, () => {
    const existing = readClaim(directory, id);
    if (!existing) return { ok: false, reason: `task ${id} has no claim` };
    if (owner && existing.owner !== owner) {
      return {
        ok: false,
        reason: `task ${id} is claimed by ${existing.owner}; only that owner can release it`,
        claim: existing,
      };
    }
    if (expectedClaim && ['owner', 'createdAt', 'heartbeatAt', 'worktree', 'head']
      .some((key) => existing[key] !== expectedClaim[key])) {
      return { ok: false, reason: `claim ${id} changed after preview; inspect it again` };
    }
    try {
      unlinkSync(path.join(directory, `${id}.json`));
    } catch (error) {
      return { ok: false, reason: `cannot release claim: ${error.message}` };
    }
    if (recordRelease) {
      try {
        recordRelease(existing);
      } catch (error) {
        try {
          writeFileSync(path.join(directory, `${id}.json`), `${JSON.stringify(existing, null, 2)}\n`);
        } catch (restoreError) {
          return { ok: false, reason: `claim released but audit and restoration failed: ${error.message}; ${restoreError.message}` };
        }
        return { ok: false, reason: `release cancelled; audit failed: ${error.message}` };
      }
    }
    return { ok: true, claim: existing };
  });
  return withPlanState(planFile, run);
}

export function documentedBaselineFailures(rulesText) {
  const match = /Known pre-existing failures:\s*(.+)/.exec(rulesText ?? '');
  return match ? [match[1].trim()] : [];
}

export function collectUncommitted(statusText) {
  return (statusText ?? '')
    .split(/\r?\n/)
    .filter((line) => line.trim() && line.length > 3)
    .map((line) => ({
      status: line.slice(0, 2).trim(),
      path: line.slice(3).trim(),
    }));
}

export function runBaselineChecks(commands, { cwd = root, exec } = {}) {
  const run = exec ?? ((command, workingDirectory) => {
    try {
      const output = execFileSync('sh', ['-c', command], {
        cwd: workingDirectory,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      return { exitCode: 0, output };
    } catch (error) {
      return {
        exitCode: typeof error.status === 'number' ? error.status : 1,
        output: `${error.stdout ?? ''}${error.stderr ?? ''}`,
      };
    }
  });
  return commands.map((command) => {
    const result = run(command, cwd);
    const tail = String(result.output ?? '').trim().slice(-600);
    return { command, exitCode: result.exitCode, outputTail: tail };
  });
}

function optionValue(argv, name) {
  const index = argv.indexOf(name);
  if (index < 0) return null;
  const value = argv[index + 1];
  return value && !value.startsWith('--') ? value : '';
}

function optionValues(argv, name) {
  const values = [];
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] !== name) continue;
    const value = argv[index + 1];
    if (value && !value.startsWith('--')) values.push(value);
  }
  return values;
}

function snapshot() {
  const run = (args, trim = true) => {
    try {
      const output = execFileSync('git', args, { cwd: root, encoding: 'utf8' });
      return trim ? output.trim() : output;
    } catch {
      return null;
    }
  };
  return {
    head: run(['rev-parse', '--short', 'HEAD']),
    branch: run(['rev-parse', '--abbrev-ref', 'HEAD']),
    // Porcelain keeps a leading status space; trimming would shift the first path.
    status: run(['status', '--porcelain'], false) ?? '',
  };
}

function formatClaim(claim) {
  const lines = [
    `Claimed ${claim.sessionId} for ${claim.owner} (${claimState(claim)}).`,
    `  Worktree: ${claim.worktree}`,
    `  Branch: ${claim.branch ?? 'unknown'} · HEAD: ${claim.head ?? 'unknown'}`,
    `  Heartbeat: ${claim.heartbeatAt} · TTL: ${claim.ttlMinutes} min`,
  ];
  if (claim.uncommitted.length) {
    lines.push(`  Uncommitted at claim time (${claim.uncommitted.length}): ${claim.uncommitted
      .slice(0, 8)
      .map((entry) => `${entry.status} ${entry.path}`)
      .join(', ')}${claim.uncommitted.length > 8 ? ', …' : ''}`);
  } else {
    lines.push('  Uncommitted at claim time: none');
  }
  for (const failure of claim.baseline.documented ?? []) {
    lines.push(`  Documented baseline failure: ${failure}`);
  }
  for (const check of claim.baseline.checks ?? []) {
    lines.push(`  Baseline check: ${check.command} → exit ${check.exitCode}${check.outputTail
      ? ` (${check.outputTail.split('\n').slice(-1)[0].slice(0, 120)})` : ''}`);
  }
  return lines;
}

// Resolves a task's assignment policy from the canonical backlog. A missing plan
// means no reservation. A broken plan is refused instead of guessed, and grouped
// reservations never fall back to a model outside the resolved groups.
export function assignmentGuard(id, runner, {
  planFile: guardPlanFile = planFile(),
  groups,
} = {}) {
  if (!existsSync(guardPlanFile)) return null;
  // Re-read on every validation call. Claim acquisition calls this while holding
  // the planning-state lock, so an assignment change cannot slip underneath it.
  return () => {
    if (!existsSync(guardPlanFile)) return null;
    let text;
    try {
      text = readFileSync(guardPlanFile, 'utf8');
    } catch (error) {
      return `cannot read the plan to validate task ${id}: ${error.message}`;
    }
    const errors = [];
    const tasks = parseBacklog(text, errors);
    if (errors.length) {
      return `cannot validate task ${id}: docs/plans/backlog.yaml has ${errors.length} inconsistencies; run npm run check:plan`;
    }
    const task = tasks.find((entry) => entry.id === id);
    if (!task) return null;
    const resolved = groups instanceof Map ? groups : loadModelGroups({ backlogText: text });
    return claimAssignmentBlocker(task, runner, resolved);
  };
}

function playbookReader(planPath) {
  const directory = path.dirname(planPath);
  return (playbook) => {
    if (!playbook) return null;
    const file = path.resolve(directory, playbook);
    if (!file.startsWith(`${directory}${path.sep}`) || !existsSync(file)) return null;
    return readFileSync(file, 'utf8');
  };
}

// Claim-time eligibility uses the same evaluateTask decision as plan:next,
// plan:ready and plan:blocked. It re-reads the backlog, tracker and playbooks
// while the caller holds the planning-state lock.
export function claimEligibilityGuard(id, runner, {
  planFile: guardPlanFile = planFile(),
  capabilities,
  trackerFile: trackerOverride,
} = {}) {
  if (!existsSync(guardPlanFile)) return null;
  return () => {
    if (!existsSync(guardPlanFile)) return null;
    let text;
    try {
      text = readFileSync(guardPlanFile, 'utf8');
    } catch (error) {
      return `cannot read the plan to validate task ${id}: ${error.message}`;
    }
    const errors = [];
    const tasks = parseBacklog(text, errors);
    if (errors.length) {
      return `cannot validate task ${id}: docs/plans/backlog.yaml has ${errors.length} inconsistencies; run npm run check:plan`;
    }
    const task = tasks.find((entry) => entry.id === id);
    if (!task) return `task ${id} is not an open backlog record`;
    const groupErrors = [];
    const resolved = loadModelGroups({ backlogText: text, errors: groupErrors });
    if (groupErrors.length) {
      return `cannot validate task ${id}: ${groupErrors[0]}`;
    }
    const trackerPath = trackerOverride ?? trackerFile(guardPlanFile);
    const tracker = existsSync(trackerPath)
      ? parseTracker(readFileSync(trackerPath, 'utf8'))
      : parseTracker('');
    const archiveTrackerPath = path.join(path.dirname(trackerPath), 'phases-archive.md');
    const completionTracker = withArchivedCompletions(
      tracker,
      existsSync(archiveTrackerPath) ? parseTracker(readFileSync(archiveTrackerPath, 'utf8')) : null,
    );
    if (existsSync(trackerPath)) {
      const row = tracker.rows.get(id);
      if (!row) return `task ${id} has no tracker row`;
      if (['done', 'parked', 'cancelled'].includes(row.status)) {
        return `tracker status is "${row.status}"`;
      }
      if (row.status !== task.status) {
        return `tracker status "${row.status}" disagrees with backlog status "${task.status}"`;
      }
    }
    const readPlaybook = playbookReader(guardPlanFile);
    const getBlocker = (needId) => getPrerequisiteBlocker(needId, completionTracker, readPlaybook);
    const isImplemented = (candidate) => hasImplementationRecord(readPlaybook(candidate.playbook));
    const evaluation = evaluateTask(task, getBlocker, {
      runner,
      isImplemented,
      // Claiming without a capability declaration means the runner has none;
      // unlike selection, a claim cannot assume an unverified capability.
      capabilities: capabilities instanceof Set ? capabilities : new Set(),
      modelGroups: resolved,
    });
    return evaluation.eligible ? null : evaluation.reason;
  };
}

function main() {
  const argv = process.argv.slice(2);
  const [command, idText] = argv;
  const json = argv.includes('--json');
  const directory = claimsDirectory();
  const planPath = planFile();
  const owner = optionValue(argv, '--owner')
    || process.env.SALSA_AGENT_ID
    || `${os.userInfo().username}@${os.hostname()}`;
  const runner = optionValue(argv, '--runner') || null;
  const takeover = argv.includes('--takeover');
  const ttlText = optionValue(argv, '--ttl');
  const ttlMinutes = ttlText ? Number(ttlText) : DEFAULT_TTL_MINUTES;
  if (ttlText !== null && (!Number.isFinite(ttlMinutes) || ttlMinutes <= 0)) {
    console.error('--ttl needs a positive number of minutes');
    process.exitCode = 1;
    return;
  }
  const capabilityOptionResult = capabilityOption(argv);
  if (capabilityOptionResult.error) {
    console.error(capabilityOptionResult.error);
    process.exitCode = 1;
    return;
  }
  const capabilities = capabilityOptionResult.value;
  const id = Number(idText);
  const needsId = ['claim', 'release', 'heartbeat'].includes(command);
  if (needsId && !Number.isInteger(id)) {
    console.error(`${command} needs a numeric task id`);
    process.exitCode = 1;
    return;
  }

  if (command === 'status') {
    const claims = listClaims(directory);
    if (json) {
      process.stdout.write(`${JSON.stringify({ directory, claims }, null, 2)}\n`);
      return;
    }
    console.log(`Claims directory: ${directory}`);
    if (!claims.length) {
      console.log('No claims recorded.');
      return;
    }
    for (const claim of claims) {
      console.log(`- ${claim.sessionId} ${claim.owner} [${claim.state}] heartbeat ${claim.heartbeatAt}`
        + ` · ${claim.branch ?? 'unknown'} @ ${claim.head ?? 'unknown'} · ${claim.worktree}`);
    }
    return;
  }

  if (command === 'claim') {
    if (runner) {
      const backlogText = existsSync(planPath) ? readFileSync(planPath, 'utf8') : '';
      const problem = modelResolutionError(runner, loadModelGroups({ backlogText }));
      if (problem) {
        console.error(problem);
        process.exitCode = 1;
        return;
      }
    }
    const git = snapshot();
    const rules = existsSync(path.join(root, 'docs/plans/phases-rules.md'))
      ? readFileSync(path.join(root, 'docs/plans/phases-rules.md'), 'utf8')
      : '';
    const baselineCommands = optionValues(argv, '--baseline');
    const result = claimTask({
      directory,
      id,
      owner,
      runner,
      worktree: root,
      branch: git.branch,
      head: git.head,
      uncommitted: collectUncommitted(git.status),
      baseline: {
        documented: documentedBaselineFailures(rules),
        checks: baselineCommands.length
          ? runBaselineChecks(baselineCommands, { cwd: root })
          : [],
      },
      ttlMinutes,
      takeover,
      planFile: planPath,
      validate: () => {
        const backlogText = existsSync(planPath) ? readFileSync(planPath, 'utf8') : '';
        const groups = loadModelGroups({ backlogText });
        const problem = runner ? modelResolutionError(runner, groups) : null;
        if (problem) return problem;
        return claimEligibilityGuard(id, runner, {
          planFile: planPath,
          capabilities,
        })?.() ?? null;
      },
    });
    if (json) {
      process.stdout.write(`${JSON.stringify({ directory, ...result }, null, 2)}\n`);
    } else if (result.ok) {
      for (const line of formatClaim(result.claim)) console.log(line);
    } else {
      console.error(result.reason);
    }
    if (!result.ok) process.exitCode = 1;
    return;
  }

  if (command === 'heartbeat') {
    const result = heartbeatTask({ directory, id, owner, planFile: planPath });
    if (json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    else if (result.ok) console.log(`Refreshed claim ${id} for ${owner} at ${result.claim.heartbeatAt}.`);
    else console.error(result.reason);
    if (!result.ok) process.exitCode = 1;
    return;
  }

  if (command === 'release') {
    const result = releaseTask({ directory, id, owner, planFile: planPath });
    if (json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    else if (result.ok) console.log(`Released ${id} (${result.claim.owner}).`);
    else console.error(result.reason);
    if (!result.ok) process.exitCode = 1;
    return;
  }

  console.error('usage: plan-claim.mjs <claim|release|heartbeat|status> [id] '
    + '[--owner <id>] [--runner <model>] [--capabilities <list>] [--ttl <minutes>] '
    + '[--takeover] [--baseline "<command>"] [--json]');
  process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
