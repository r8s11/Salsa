#!/usr/bin/env node
// Interactive management of the existing model-group registry
// (scripts/plan-model-groups.json) plus the supported backlog `model_groups`
// overrides. There is no second registry: every read and write goes through the
// same file and the same parser/validator as plan:view, plan:assign and plan:review.
//
// Group edits never touch a task's assignment except a rename, which rewrites the
// group name in every reference in the same transaction. A change that would empty
// a group, leave a dangling name, or make an actively claimed runner ineligible is
// refused before any file is staged.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import {
  MODEL_GROUPS_FILE,
  canonicalModelId,
  loadModelGroups,
  modelOwnershipLabel,
  parseBacklog,
  parseModelGroups,
  parseModelGroupRegistry,
  readModelGroupRegistry,
} from './check-plan.mjs';
import {
  applyTrackerAssignment,
  appendAudit,
  appendAuditMany,
  auditFile,
  auditOwner,
  backlogFile,
  trackerFile,
  withBacklogLock,
  writePlanPair,
} from './plan-assign.mjs';
import { claimsDirectory, listClaims } from './plan-claim.mjs';

const GROUP_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function groupsFile(env = process.env) {
  return env.SALSA_PLAN_MODEL_GROUPS ? path.resolve(env.SALSA_PLAN_MODEL_GROUPS) : MODEL_GROUPS_FILE;
}

function readDocument(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function loadState({
  file = backlogFile(), registryFile = groupsFile(), claims = listClaims(claimsDirectory()),
} = {}) {
  if (!existsSync(file)) return { ok: false, reason: 'docs/plans/backlog.yaml is missing; the local plan is unavailable.' };
  if (!existsSync(registryFile)) return { ok: false, reason: `${path.basename(registryFile)} is missing; group management needs the registry file.` };
  const errors = [];
  const backlogText = readFileSync(file, 'utf8');
  const tasks = parseBacklog(backlogText, errors);
  if (errors.length) return { ok: false, reason: `docs/plans/backlog.yaml is inconsistent: ${errors[0]}` };
  const overrides = parseModelGroups(backlogText, errors);
  if (errors.length) return { ok: false, reason: errors[0] };
  const defaults = readModelGroupRegistry(registryFile, errors);
  if (errors.length) return { ok: false, reason: errors[0] };
  const effective = loadModelGroups({ backlogText, registry: defaults, errors });
  if (errors.length) return { ok: false, reason: errors[0] };
  const trackerPath = trackerFile(file);
  return {
    ok: true,
    file,
    registryFile,
    trackerPath,
    trackerText: existsSync(trackerPath) ? readFileSync(trackerPath, 'utf8') : null,
    backlogText,
    tasks,
    overrides,
    defaults,
    effective,
    claims,
    document: readDocument(registryFile),
  };
}

export function tasksUsingGroup(tasks, group) {
  return tasks.filter((task) => (task.requested_model_groups ?? []).includes(group));
}

function resolveMember(identifier, effective) {
  const problem = !identifier?.trim();
  if (problem) return { error: 'a model identifier is required' };
  const model = canonicalModelId(identifier, effective);
  if (!model) {
    return { error: `"${identifier}" is not a registered model; add it to a group in the registry first` };
  }
  return { model };
}

function uniqueModels(list, effective) {
  const models = [];
  for (const identifier of list) {
    const resolved = resolveMember(identifier, effective);
    if (resolved.error) return resolved;
    if (!models.includes(resolved.model)) models.push(resolved.model);
  }
  return { models };
}

function claimBlockerForRemoval({ group, nextMembers, tasks, claims, effective }) {
  const after = new Map(effective);
  after.set(group, nextMembers);
  const blockers = [];
  for (const task of tasks) {
    const groups = task.requested_model_groups ?? [];
    if (!groups.includes(group)) continue;
    const claim = claims.find((entry) => entry.sessionId === task.id && entry.state === 'active');
    if (!claim) continue;
    if (!nextMembers.length) {
      blockers.push(`task ${task.id} would have an empty group restriction (claimed by ${claim.owner})`);
      continue;
    }
    if (!claim.runner) continue;
    const runner = canonicalModelId(claim.runner, effective);
    if (!runner) continue;
    const allowed = new Set(groups.flatMap((name) => after.get(name) ?? []));
    if (!allowed.has(runner)) {
      blockers.push(`task ${task.id} is actively claimed by ${claim.owner} running ${runner},`
        + ` which would leave group "${group}"`);
    }
  }
  return blockers;
}

/** Read-only preview of one group edit. */
export function previewGroupChange(state, { action, group, members = [], newName } = {}) {
  const { effective, overrides, tasks, claims } = state;
  const name = String(group ?? '').trim();
  if (action !== 'create' && !effective.has(name)) {
    return { ok: false, reason: `unknown model group "${name}"` };
  }
  if (action !== 'create' && overrides.has(name)) {
    return { ok: false, reason: `group "${name}" is overridden by docs/plans/backlog.yaml; edit that model_groups block instead` };
  }
  if (action === 'create') {
    if (!GROUP_NAME.test(name)) return { ok: false, reason: 'group name must start with a letter or digit and use letters, digits, . _ -' };
    if (overrides.has(name)) return { ok: false, reason: `group "${name}" is declared in docs/plans/backlog.yaml; edit that block instead` };
    if (effective.has(name)) return { ok: false, reason: `group "${name}" already exists` };
    if (!members.length) return { ok: false, reason: 'a new group needs at least one model; empty restrictions are not allowed' };
  }
  if (action === 'rename') {
    const target = String(newName ?? '').trim();
    if (!GROUP_NAME.test(target)) return { ok: false, reason: 'new group name must start with a letter or digit and use letters, digits, . _ -' };
    if (target === name) return { ok: false, reason: 'the new group name is unchanged' };
    if (overrides.has(target)) return { ok: false, reason: `group "${target}" is declared in docs/plans/backlog.yaml; choose another name` };
    if (effective.has(target)) return { ok: false, reason: `group "${target}" already exists` };
  }
  if ((action === 'add' || action === 'remove') && !members.length) {
    return { ok: false, reason: `${action} needs at least one model identifier` };
  }

  const resolved = uniqueModels(members, effective);
  if (resolved.error) return { ok: false, reason: resolved.error };
  const before = action === 'create' ? [] : [...(effective.get(name) ?? [])];
  let after = before;
  if (action === 'create') after = resolved.models;
  if (action === 'add') after = [...new Set([...before, ...resolved.models])];
  if (action === 'remove') {
    after = before.filter((model) => !resolved.models.includes(model));
    const missing = resolved.models.filter((model) => !before.includes(model));
    if (missing.length) return { ok: false, reason: `${missing.join(', ')} not in group "${name}"` };
    if (!after.length) return { ok: false, reason: `removing those models would leave group "${name}" empty` };
  }

  const affected = tasksUsingGroup(tasks, name).map((task) => {
    const claim = claims.find((entry) => entry.sessionId === task.id && entry.state === 'active');
    const renamed = action === 'rename'
      ? task.requested_model_groups.map((value) => (value === name ? String(newName).trim() : value))
      : [...task.requested_model_groups];
    const previewTask = { ...task, requested_model_groups: renamed };
    return {
      id: task.id,
      title: task.title,
      status: task.status,
      claim: claim ? { owner: claim.owner, state: claim.state, runner: claim.runner ?? null } : null,
      before: [...task.requested_model_groups],
      after: renamed,
      label: modelOwnershipLabel(previewTask),
    };
  });

  const blockers = action === 'remove'
    ? claimBlockerForRemoval({ group: name, nextMembers: after, tasks, claims, effective })
    : [];
  if (blockers.length) return { ok: false, reason: blockers.join('; '), affected };
  if (action === 'remove') {
    const afterGroups = new Map(effective);
    afterGroups.set(name, after);
    const remaining = new Set([...afterGroups.values()].flat());
    const dangling = [...(effective.aliases ?? new Map()).entries()]
      .filter(([, target]) => !remaining.has(target))
      .map(([alias]) => alias);
    if (dangling.length) {
      return {
        ok: false,
        reason: `removing those models would leave alias(es) ${dangling.join(', ')} without a registered model`,
        affected,
      };
    }
  }

  return {
    ok: true,
    action,
    group: name,
    newName: action === 'rename' ? String(newName).trim() : null,
    before,
    after,
    changed: JSON.stringify(before) !== JSON.stringify(after)
      || (action === 'rename' && name !== String(newName).trim()),
    affected,
  };
}

function rewriteGroupReferences(text, oldName, newName) {
  let matches = 0;
  const lines = text.split(/(?<=\n)/).map((line) => {
    if (!/^\s*requested_model_groups:\s*\[/.test(line)) return line;
    return line.replace(/^(\s*requested_model_groups:\s*\[)([^\]]*)(\].*)$/s, (whole, head, body, tail) => {
      const items = body.split(',').map((item) => item.trim()).filter(Boolean)
        .map((item) => {
          const name = item.replace(/^["']|["']$/g, '');
          if (name !== oldName) return item;
          matches += 1;
          return JSON.stringify(newName);
        });
      return `${head}${items.join(', ')}${tail}`;
    });
  });
  return { text: lines.join(''), matches };
}

function renameInDocument(document, oldName, newName) {
  const groups = {};
  for (const [name, members] of Object.entries(document.groups ?? {})) {
    groups[name === oldName ? newName : name] = members;
  }
  return { ...document, groups };
}

function documentFor(state, preview) {
  const document = structuredClone(state.document);
  document.groups ??= {};
  if (preview.action === 'create') document.groups[preview.group] = preview.after;
  if (preview.action === 'add' || preview.action === 'remove') {
    document.groups[preview.group] = preview.after;
  }
  if (preview.action === 'rename') return renameInDocument(document, preview.group, preview.newName);
  return document;
}

/**
 * Applies a group change under the canonical planning lock. Registry, backlog and
 * tracker are staged together; the audit entry is written inside the same commit,
 * so a failure restores every file. A rename rewrites all task references and the
 * tracker labels in that transaction.
 */
export function applyGroupChange({
  action,
  group,
  members = [],
  newName,
  file = backlogFile(),
  registryFile = groupsFile(),
  claims,
  owner = auditOwner(),
  audit = auditFile(),
  dryRun = false,
  write = true,
} = {}) {
  return withBacklogLock(file, () => {
    const state = loadState({
      file,
      registryFile,
      claims: claims ?? listClaims(claimsDirectory()),
    });
    if (!state.ok) return state;
    const preview = previewGroupChange(state, { action, group, members, newName });
    if (!preview.ok) return preview;

    let backlogText = state.backlogText;
    let trackerText = state.trackerText;
    let matches = 0;
    if (action === 'rename') {
      const rewritten = rewriteGroupReferences(backlogText, preview.group, preview.newName);
      backlogText = rewritten.text;
      matches = rewritten.matches;
      if (matches !== preview.affected.length) {
        return {
          ok: false,
          reason: `expected ${preview.affected.length} task reference(s) to "${preview.group}", rewrote ${matches}; nothing written`,
          affected: preview.affected,
        };
      }
      if (trackerText !== null) {
        const errors = [];
        const rewrittenTasks = parseBacklog(backlogText, errors);
        if (errors.length) return { ok: false, reason: `edited plan would be invalid: ${errors[0]}` };
        for (const task of rewrittenTasks.filter((entry) => preview.affected.some((row) => row.id === entry.id))) {
          const applied = applyTrackerAssignment(trackerText, task.id, modelOwnershipLabel(task), task.status);
          if (!applied.ok) return applied;
          trackerText = applied.text;
        }
      }
    }

    const document = documentFor(state, preview);
    const errors = [];
    const parsedRegistry = parseModelGroupRegistry(document, errors);
    parseBacklog(backlogText, errors);
    const effective = loadModelGroups({ backlogText, registry: parsedRegistry, errors });
    if (errors.length) return { ok: false, reason: `edited registry would be invalid: ${errors[0]}` };
    if (action === 'remove' && !(effective.get(preview.group) ?? []).length) {
      return { ok: false, reason: `group "${preview.group}" would be empty` };
    }

    const registryText = `${JSON.stringify(document, null, 2)}\n`;
    const registryBefore = readFileSync(registryFile, 'utf8');
    const changes = [
      { file: registryFile, before: registryBefore, text: registryText },
      { file, before: state.backlogText, text: backlogText },
    ];
    if (trackerText !== null && trackerText !== state.trackerText) {
      changes.push({ file: state.trackerPath, before: state.trackerText, text: trackerText });
    }
    const payload = {
      ok: true,
      action,
      group: preview.group,
      newName: preview.newName,
      before: preview.before,
      after: preview.after,
      changed: preview.changed || (trackerText !== null && trackerText !== state.trackerText),
      affected: preview.affected,
      dryRun,
    };
    if (dryRun || !write || !payload.changed) return payload;

    const recordAudit = () => {
      if (action === 'rename') {
        payload.audit = appendAuditMany(preview.affected.map((row) => ({
          owner,
          command: 'group-rename',
          taskId: row.id,
          before: { requested_model_groups: row.before },
          after: { requested_model_groups: row.after },
          label: row.label,
          group: { from: preview.group, to: preview.newName },
          worktree: root,
        })), { file: audit });
        return;
      }
      payload.audit = [appendAudit({
        owner,
        command: 'group-edit',
        taskId: null,
        group: preview.group,
        before: { members: preview.before },
        after: { members: preview.after },
        affectedTasks: preview.affected.map((row) => row.id),
        worktree: root,
      }, { file: audit })];
    };
    const saved = writePlanPair(changes, recordAudit);
    if (!saved.ok) return saved;
    return payload;
  });
}

// ---- CLI ------------------------------------------------------------------

function formatPreview(preview) {
  const lines = [];
  if (preview.action === 'rename') {
    lines.push(`Rename group "${preview.group}" → "${preview.newName}"`);
  } else {
    lines.push(`${preview.action === 'create' ? 'Create' : preview.action === 'add' ? 'Add models to' : 'Remove models from'} group "${preview.group}"`);
  }
  if (preview.action !== 'rename') {
    lines.push(`  before: ${preview.before.join(', ') || '(none)'}`);
    lines.push(`  after:  ${preview.after.join(', ') || '(none)'}`);
  }
  if (preview.affected.length) {
    lines.push(`Affected tasks (${preview.affected.length}):`);
    for (const row of preview.affected) {
      lines.push(`  ${row.id} — ${row.title} [${row.status}]${row.claim ? ` · claimed by ${row.claim.owner}` : ''}`);
      if (preview.action === 'rename') {
        lines.push(`    groups: ${row.before.join(', ')} → ${row.after.join(', ')}`);
      }
    }
  } else {
    lines.push('No task uses this group; no assignment changes.');
  }
  return lines;
}

function listLines(state, group) {
  const names = group ? [group] : [...state.effective.keys()].sort();
  const lines = [];
  for (const name of names) {
    const members = state.effective.get(name) ?? [];
    const overridden = state.overrides.has(name) ? ' · overridden by backlog.yaml' : '';
    lines.push(`${name} (${members.length})${overridden}`);
    for (const model of members) lines.push(`  ${model}`);
    const users = tasksUsingGroup(state.tasks, name);
    if (users.length) {
      lines.push(`  tasks: ${users.map((task) => task.id).join(', ')}`);
    }
  }
  return lines;
}

function runInteractive(state, { owner }) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (question) => new Promise((resolve) => rl.question(question, (answer) => resolve(answer.trim())));
  const confirm = async (question) => /^y(es)?$/i.test(await ask(`${question} [y/N] `));
  const refresh = () => {
    const next = loadState();
    if (next.ok) Object.assign(state, next);
    return next;
  };
  const menu = async () => {
    for (;;) {
      refresh();
      console.log(`\n${listLines(state).join('\n')}`);
      const action = (await ask('Group action (view/create/add/remove/rename/quit): ')).toLowerCase();
      if (!action || action === 'q' || action === 'quit') return;
      if (action === 'view') {
        const name = await ask('Group to view (empty lists all): ');
        if (name && !state.effective.has(name)) { console.log(`unknown group "${name}"`); continue; }
        console.log(listLines(state, name || undefined).join('\n'));
        const detail = name ? await ask('Show tasks using this group? [y/N] ') : '';
        if (/^y/i.test(detail)) console.log(tasksUsingGroup(state.tasks, name).map((task) => `${task.id} — ${task.title}`).join('\n') || 'No task uses this group.');
        continue;
      }
      const inputs = {};
      if (action === 'create') {
        inputs.group = await ask('New group name: ');
        inputs.members = (await ask('Models (comma-separated ids or aliases): ')).split(',').map((item) => item.trim()).filter(Boolean);
      } else if (action === 'add' || action === 'remove') {
        inputs.group = await ask('Group name: ');
        inputs.members = (await ask(`Models to ${action} (comma-separated): `)).split(',').map((item) => item.trim()).filter(Boolean);
      } else if (action === 'rename') {
        inputs.group = await ask('Current group name: ');
        inputs.newName = await ask('New group name: ');
      } else {
        console.log(`unknown action "${action}"`);
        continue;
      }
      const preview = previewGroupChange(state, { action, ...inputs });
      if (!preview.ok) { console.log(preview.reason); continue; }
      console.log(formatPreview(preview).join('\n'));
      if (!await confirm('Apply this change?')) { console.log('Cancelled; no change.'); continue; }
      const result = applyGroupChange({ action, ...inputs, owner });
      console.log(result.ok
        ? (result.changed ? `Applied ${action} on "${result.group}".` : 'No change needed.')
        : result.reason);
      refresh();
    }
  };
  return menu().finally(() => rl.close());
}

function parseCli(argv) {
  const flags = { json: false, yes: false, dryRun: false, tasks: false, owner: undefined };
  const positionals = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--json') flags.json = true;
    else if (argument === '--yes') flags.yes = true;
    else if (argument === '--dry-run') flags.dryRun = true;
    else if (argument === '--tasks') flags.tasks = true;
    else if (argument === '--owner') {
      const value = argv[index + 1];
      if (!value || value.startsWith('--')) return { error: '--owner needs a value' };
      flags.owner = value;
      index += 1;
    } else if (argument.startsWith('--')) return { error: `unknown option ${argument}` };
    else positionals.push(argument);
  }
  return { flags, positionals };
}

export async function main(argv = process.argv.slice(2)) {
  const parsed = parseCli(argv);
  const emit = (payload, lines, code = 0) => {
    if (parsed.flags?.json) process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    else for (const line of lines) console.log(line);
    if (code) process.exitCode = code;
  };
  const fail = (reason, extra = {}) => {
    if (parsed.flags?.json) process.stdout.write(`${JSON.stringify({ ok: false, ...extra, reason }, null, 2)}\n`);
    else console.error(reason);
    process.exitCode = 1;
  };
  if (parsed.error) return fail(parsed.error);
  const [action, ...rest] = parsed.positionals;
  const state = loadState();
  if (!state.ok) return fail(state.reason);

  if (action === undefined) {
    if (!process.stdin.isTTY) return emit({ ok: true, command: 'groups', groups: Object.fromEntries(state.effective) }, listLines(state));
    return runInteractive(state, { owner: parsed.flags.owner ?? auditOwner() });
  }
  if (action === 'list' || action === 'view') {
    const group = rest[0];
    if (group && !state.effective.has(group)) return fail(`unknown model group "${group}"`);
    const groups = Object.fromEntries([...state.effective.entries()]
      .filter(([name]) => !group || name === group)
      .map(([name, members]) => [name, {
        members,
        overridden: state.overrides.has(name),
        tasks: tasksUsingGroup(state.tasks, name).map((task) => task.id),
      }]));
    const lines = listLines(state, group);
    if (parsed.flags.tasks) {
      for (const [name, info] of Object.entries(groups)) {
        for (const id of info.tasks) {
          const task = state.tasks.find((entry) => entry.id === id);
          lines.push(`${name} · task ${id} — ${task.title} [${task.status}]${(state.claims.find((claim) => claim.sessionId === id && claim.state === 'active')) ? ' · actively claimed' : ''}`);
        }
      }
    }
    return emit({ ok: true, command: 'groups', registry: state.registryFile, groups }, lines);
  }

  const mutations = ['create', 'add', 'remove', 'rename'];
  if (!mutations.includes(action)) {
    return fail(`unknown command "${action}"; use list, view, create, add, remove or rename`);
  }
  let inputs;
  if (action === 'rename') {
    const [group, newName] = rest;
    if (!group || !newName) return fail('rename needs <old> <new>');
    inputs = { group, newName };
  } else {
    const [group, ...models] = rest;
    if (!group) return fail(`${action} needs a group name`);
    const members = models.flatMap((value) => value.split(',')).map((value) => value.trim()).filter(Boolean);
    if (action === 'create' && !members.length) return fail('create needs at least one model');
    if ((action === 'add' || action === 'remove') && !members.length) return fail(`${action} needs at least one model`);
    inputs = { group, members };
  }
  const preview = previewGroupChange(state, { action, ...inputs });
  if (!preview.ok) return fail(preview.reason, { affected: preview.affected ?? [] });
  const lines = formatPreview(preview);
  if (parsed.flags.dryRun || !parsed.flags.yes) {
    return emit({ ok: true, command: 'groups', preview: true, ...preview }, [
      ...lines,
      parsed.flags.dryRun ? 'Dry run: no file written.' : 'Preview only: no file written. Re-run with --yes to save.',
    ]);
  }
  const result = applyGroupChange({ action, ...inputs, owner: parsed.flags.owner ?? auditOwner() });
  if (!result.ok) return fail(result.reason, { affected: result.affected ?? [] });
  return emit({ ok: true, command: 'groups', preview: false, ...result }, [
    ...lines,
    result.changed ? `Applied ${action} on "${result.group}".` : 'No change needed.',
  ]);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
