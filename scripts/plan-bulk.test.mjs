import { spawn, spawnSync } from "node:child_process";
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseBacklog, parseModelGroupRegistry } from "./check-plan.mjs";
import {
  assignmentOf,
  parseBulkSelection,
  performBulkAssignmentChange,
  policyFromOptions,
  readAudit,
  selectBulkTasks,
} from "./plan-assign.mjs";

const FIXTURE = `version: 1
model_groups:
  design: ["openai/gpt-6.2-astra", "anthropic/claude-opus-5-5"]
tasks:
  - id: 1
    title: "First metro task"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/001-first.md"
    needs: []
  - id: 2
    title: "Second task"
    stage: "S"
    status: "in review"
    source: "phases.md"
    playbook: "sessions/002-second.md"
    needs: []
    requested_model: "owner-choice"
  - id: 3
    title: "Third task"
    stage: "S"
    status: "blocked"
    source: "phases.md"
    playbook: "sessions/003-third.md"
    needs: [1]
    requested_model_groups: ["design"]
`;

const TRACKER = `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 1 | S | [First](sessions/001-first.md) | — | todo |  |  |
| 2 | S | [Second](sessions/002-second.md) | — | in review | reserved: owner-choice |  |
| 3 | S | [Third](sessions/003-third.md) | 1 | blocked | reserved: design |  |
`;

const GROUPS = parseModelGroupRegistry({
  version: 1,
  aliases: {
    Sol: "openai/gpt-6.2-sol",
    Opus: "anthropic/claude-opus-5-5",
    Astra: "openai/gpt-6.2-astra",
  },
  groups: {
    design: ["openai/gpt-6.2-astra", "anthropic/claude-opus-5-5"],
    frontier: ["openai/gpt-6.2-sol"],
    economy: ["opencode/deepseek-v4.1-flash-free"],
  },
});

let temporary = [];
afterEach(() => {
  for (const directory of temporary) rmSync(directory, { recursive: true, force: true });
  temporary = [];
});

function workspace({ tracker = TRACKER, backlog = FIXTURE } = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "plan-bulk-"));
  temporary.push(directory);
  const file = path.join(directory, "backlog.yaml");
  writeFileSync(file, backlog);
  const trackerPath = path.join(directory, "phases.md");
  if (tracker !== null) writeFileSync(trackerPath, tracker);
  return {
    directory,
    file,
    tracker: trackerPath,
    audit: path.join(directory, "assignments.log"),
    claims: path.join(directory, "claims"),
  };
}

const parseTasks = (text) => {
  const errors = [];
  const tasks = parseBacklog(text, errors);
  expect(errors).toEqual([]);
  return tasks;
};

const taskById = (text, id) => parseTasks(text).find((task) => task.id === id);

describe("bulk selection", () => {
  it("parses ids, status, search and assignment criteria", () => {
    expect(parseBulkSelection("ids 1,2").selector)
      .toEqual({ ids: [1, 2], status: null, search: null, assignment: null, all: false });
    expect(parseBulkSelection("status in-review").selector.status).toBe("in review");
    expect(parseBulkSelection("status:blocked").selector.status).toBe("blocked");
    expect(parseBulkSelection("search=metro task").selector.search).toBe("metro task");
    expect(parseBulkSelection("assigned").selector.assignment).toEqual({ has: true });
    expect(parseBulkSelection("unassigned").selector.assignment).toEqual({ has: false });
    expect(parseBulkSelection("assignment=model:Sol").selector.assignment)
      .toEqual({ model: "Sol" });
    expect(parseBulkSelection("assignment=group:design").selector.assignment)
      .toEqual({ group: "design" });
    expect(parseBulkSelection("all").selector.all).toBe(true);
    expect(parseBulkSelection("3").selector.ids).toEqual([3]);
  });

  it("rejects empty, unknown or malformed selections", () => {
    expect(parseBulkSelection("").error).toContain("choose a selection");
    expect(parseBulkSelection("banana").error).toContain("unknown selection");
    expect(parseBulkSelection("ids=x").error).toContain("numeric task ids");
    expect(parseBulkSelection("assignment=banana").error).toContain("assignment= needs");
    expect(parseBulkSelection("search=").error).toBe("search= needs text");
  });

  it("selects by id, status, search and existing assignment without changing tasks", () => {
    const tasks = parseTasks(FIXTURE);
    expect(selectBulkTasks(tasks, { ids: [1, 3] }).ids).toEqual([1, 3]);
    expect(selectBulkTasks(tasks, { status: "todo" }).ids).toEqual([1]);
    expect(selectBulkTasks(tasks, { search: "metro" }).ids).toEqual([1]);
    expect(selectBulkTasks(tasks, { assignment: { has: true } }).ids).toEqual([2, 3]);
    expect(selectBulkTasks(tasks, { assignment: { has: false } }).ids).toEqual([1]);
    expect(selectBulkTasks(tasks, { assignment: { model: "owner-choice" } }).ids).toEqual([2]);
    expect(selectBulkTasks(tasks, { assignment: { model: "Sol" } }).ids).toEqual([]);
    expect(selectBulkTasks(tasks, { assignment: { group: "design" } }).ids).toEqual([3]);
    expect(selectBulkTasks(tasks, {}, { groups: GROUPS }).ids).toEqual([1, 2, 3]);
    // Selection is read-only.
    expect(tasks.map((task) => task.id)).toEqual([1, 2, 3]);
  });

  it("reports actively claimed tasks instead of skipping them", () => {
    const selected = selectBulkTasks(parseTasks(FIXTURE), { ids: [1, 2] }, {
      claims: [{ sessionId: 2, owner: "agent-b", state: "active" }],
    });
    expect(selected.ids).toEqual([1, 2]);
    expect(selected.claimed.map((record) => record.id)).toEqual([2]);
  });
});

describe("bulk assignment", () => {
  it("assigns one model to every selected task with tracker sync and batched audit", () => {
    const { file, tracker, audit } = workspace();
    const result = performBulkAssignmentChange({
      file,
      tracker,
      audit,
      ids: [1, 2],
      assignment: { policy: "one", model: "Sol" },
      groups: GROUPS,
      owner: "agent-a",
    });

    expect(result.ok).toBe(true);
    expect(result.changed).toBe(true);
    expect(result.tasks.map((row) => row.id)).toEqual([1, 2]);
    const text = readFileSync(file, "utf8");
    expect(assignmentOf(taskById(text, 1))).toEqual({ requested_model: "openai/gpt-6.2-sol" });
    expect(assignmentOf(taskById(text, 2))).toEqual({ requested_model: "openai/gpt-6.2-sol" });
    // Unselected tasks and execution history stay untouched.
    expect(assignmentOf(taskById(text, 3))).toEqual({ requested_model_groups: ["design"] });
    expect(taskById(text, 1)).not.toHaveProperty("date");
    const trackerText = readFileSync(tracker, "utf8");
    expect(trackerText).toContain("| 1 | S | [First](sessions/001-first.md) | — | todo | reserved: openai/gpt-6.2-sol |  |");
    expect(trackerText).toContain("| 2 | S | [Second](sessions/002-second.md) | — | in review | reserved: openai/gpt-6.2-sol |  |");
    expect(trackerText).toContain("| 3 | S | [Third](sessions/003-third.md) | 1 | blocked | reserved: design |  |");
    const history = readAudit({ file: audit });
    expect(history).toHaveLength(2);
    expect(history.map((entry) => entry.taskId)).toEqual([1, 2]);
    expect(history[0]).toMatchObject({ owner: "agent-a", command: "assign", bulk: 2 });
  });

  it("supports several models, model groups and any eligible model", () => {
    const multi = workspace();
    expect(performBulkAssignmentChange({
      file: multi.file,
      tracker: multi.tracker,
      audit: multi.audit,
      ids: [1],
      assignment: { policy: "models", models: ["Sol", "Opus"] },
      groups: GROUPS,
    }).ok).toBe(true);
    expect(assignmentOf(taskById(readFileSync(multi.file, "utf8"), 1))).toEqual({
      requested_models: ["openai/gpt-6.2-sol", "anthropic/claude-opus-5-5"],
    });

    const groups = workspace();
    expect(performBulkAssignmentChange({
      file: groups.file,
      tracker: groups.tracker,
      audit: groups.audit,
      ids: [1, 2],
      assignment: { policy: "groups", groups: ["design"] },
      groups: GROUPS,
    }).ok).toBe(true);
    expect(assignmentOf(taskById(readFileSync(groups.file, "utf8"), 1)))
      .toEqual({ requested_model_groups: ["design"] });

    const any = workspace();
    expect(performBulkAssignmentChange({
      file: any.file,
      tracker: any.tracker,
      audit: any.audit,
      ids: [2, 3],
      assignment: policyFromOptions({ ...policyFromOptionsInput(), any: true }).assignment,
      groups: GROUPS,
    }).ok).toBe(true);
    const text = readFileSync(any.file, "utf8");
    expect(assignmentOf(taskById(text, 2))).toEqual({});
    expect(assignmentOf(taskById(text, 3))).toEqual({});
  });

  it("previews without writing when dryRun or write is false", () => {
    const { file, tracker, audit } = workspace();
    const before = readFileSync(file, "utf8");
    const preview = performBulkAssignmentChange({
      file,
      tracker,
      audit,
      ids: [1, 2, 3],
      assignment: { policy: "one", model: "Opus" },
      groups: GROUPS,
      dryRun: true,
    });
    expect(preview.ok).toBe(true);
    expect(preview.tasks).toHaveLength(3);
    expect(preview.changed).toBe(true);
    expect(readFileSync(file, "utf8")).toBe(before);
    expect(existsSync(audit)).toBe(false);

    const previewOnly = performBulkAssignmentChange({
      file,
      tracker,
      audit,
      ids: [1],
      assignment: { policy: "one", model: "Opus" },
      groups: GROUPS,
      write: false,
    });
    expect(previewOnly.ok).toBe(true);
    expect(readFileSync(file, "utf8")).toBe(before);
  });

  it("rejects the whole batch when one task is actively claimed", () => {
    const { file, tracker, audit } = workspace();
    const before = readFileSync(file, "utf8");
    const trackerBefore = readFileSync(tracker, "utf8");
    const result = performBulkAssignmentChange({
      file,
      tracker,
      audit,
      ids: [1, 2],
      assignment: { policy: "one", model: "Sol" },
      groups: GROUPS,
      claims: [{ sessionId: 2, owner: "agent-b", state: "active", heartbeatAt: "2026-12-11T00:00:00.000Z" }],
    });

    expect(result.ok).toBe(false);
    expect(result.reason).toContain("task 2 is actively claimed by agent-b");
    expect(readFileSync(file, "utf8")).toBe(before);
    expect(readFileSync(tracker, "utf8")).toBe(trackerBefore);
    expect(existsSync(audit)).toBe(false);
  });

  it("rejects the whole batch when a tracker row is missing", () => {
    const { file, tracker, audit } = workspace({
      tracker: TRACKER.split("\n").filter((line) => !line.startsWith("| 3 |")).join("\n"),
    });
    const before = readFileSync(file, "utf8");
    const trackerBefore = readFileSync(tracker, "utf8");
    const result = performBulkAssignmentChange({
      file,
      tracker,
      audit,
      ids: [1, 2, 3],
      assignment: { policy: "one", model: "Sol" },
      groups: GROUPS,
    });

    expect(result.ok).toBe(false);
    expect(result.reason).toContain("no tracker row for session 3");
    expect(readFileSync(file, "utf8")).toBe(before);
    expect(readFileSync(tracker, "utf8")).toBe(trackerBefore);
    expect(existsSync(audit)).toBe(false);
  });

  it("rejects the whole batch when an identifier cannot be canonicalized", () => {
    const { file, tracker, audit } = workspace();
    const before = readFileSync(file, "utf8");
    const result = performBulkAssignmentChange({
      file,
      tracker,
      audit,
      ids: [1, 2],
      assignment: { policy: "one", model: "ghost" },
      groups: GROUPS,
    });

    expect(result.ok).toBe(false);
    expect(readFileSync(file, "utf8")).toBe(before);
    expect(existsSync(audit)).toBe(false);
  });

  it("reports no change and writes no audit entry for a repeated batch", () => {
    const { file, tracker, audit } = workspace();
    const base = {
      file, tracker, audit, ids: [1, 3], groups: GROUPS, assignment: { policy: "one", model: "Sol" },
    };
    expect(performBulkAssignmentChange(base).ok).toBe(true);
    const entries = readAudit({ file: audit, limit: 50 }).length;
    const again = performBulkAssignmentChange(base);
    expect(again.ok).toBe(true);
    expect(again.changed).toBe(false);
    expect(readAudit({ file: audit, limit: 50 })).toHaveLength(entries);
  });

  it("refuses to overwrite a snapshot that changed during review", () => {
    const { file, tracker, audit } = workspace();
    const snapshot = {
      backlog: readFileSync(file, "utf8"), tracker: readFileSync(tracker, "utf8"),
    };
    writeFileSync(file, FIXTURE.replace('title: "Second task"', 'title: "Changed"'));
    const result = performBulkAssignmentChange({
      file,
      tracker,
      audit,
      ids: [1, 2],
      assignment: { policy: "one", model: "Sol" },
      groups: GROUPS,
      expectedSnapshot: snapshot,
    });
    expect(result.ok).toBe(false);
    expect(result.reason).toContain("changed during review");
  });
});

function policyFromOptionsInput() {
  return { models: [], groups: [], fallback: [], manual: false, any: false };
}

describe("bulk CLI and concurrency", () => {
  const env = (workspace) => ({
    ...process.env,
    SALSA_PLAN_BACKLOG: workspace.file,
    SALSA_PLAN_TRACKER: workspace.tracker,
    SALSA_PLAN_AUDIT: workspace.audit,
    SALSA_PLAN_CLAIMS_DIR: workspace.claims,
  });

  const cli = (workspace, args) => spawnSync(process.execPath, ["scripts/plan-assign.mjs", ...args], {
    cwd: path.resolve("."),
    env: env(workspace),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

  it("previews a filtered batch and only writes with --yes", () => {
    const space = workspace();
    const before = readFileSync(space.file, "utf8");

    const preview = cli(space, ["assign", "--status", "todo", "--model", "Sol"]);
    expect(preview.status).toBe(0);
    expect(preview.stdout).toContain("Bulk preview: 1 task(s) → reserved: openai/gpt-6.2-sol");
    expect(preview.stdout).toContain("1 — First metro task [todo] · now: (none)");
    expect(preview.stdout).toContain("Preview only: no file written. Re-run with --yes to save.");
    expect(readFileSync(space.file, "utf8")).toBe(before);

    const dry = cli(space, ["assign", "--ids", "1,2", "--group", "design", "--dry-run"]);
    expect(dry.status).toBe(0);
    expect(dry.stdout).toContain("Bulk preview: 2 task(s) → reserved group: design");
    expect(dry.stdout).toContain("Dry run: no file written.");
    expect(readFileSync(space.file, "utf8")).toBe(before);

    const saved = cli(space, ["assign", "--ids", "1,2", "--model", "Sol", "--yes", "--json"]);
    expect(saved.status).toBe(0);
    const payload = JSON.parse(saved.stdout);
    expect(payload.command).toBe("assign");
    expect(payload.tasks.map((row) => row.id)).toEqual([1, 2]);
    expect(payload.audit).toHaveLength(2);
    expect(assignmentOf(taskById(readFileSync(space.file, "utf8"), 2)))
      .toEqual({ requested_model: "openai/gpt-6.2-sol" });
  });

  it("selects by existing assignment and rejects a claimed task", () => {
    const space = workspace();
    const selected = cli(space, ["assign", "--assigned-group", "design", "--model", "Sol"]);
    expect(selected.status).toBe(0);
    expect(selected.stdout).toContain("3 — Third task [blocked]");

    mkdirClaims(space.claims);
    writeFileSync(path.join(space.claims, "2.json"), JSON.stringify({
      sessionId: 2,
      owner: "agent-c",
      runner: "openai/gpt-6.2-sol",
      worktree: "/repo",
      branch: "main",
      head: "6521109",
      createdAt: new Date().toISOString(),
      heartbeatAt: new Date().toISOString(),
      ttlMinutes: 120,
      baseline: { documented: [], checks: [] },
      uncommitted: [],
    }));
    const rejected = cli(space, ["assign", "--ids", "1,2", "--model", "Sol", "--yes"]);
    expect(rejected.status).toBe(1);
    expect(`${rejected.stdout}${rejected.stderr}`).toContain("task 2 is actively claimed by agent-c");
  });

  it("serializes concurrent bulk writers without corrupting the plan", async () => {
    const space = workspace();
    const run = () => new Promise((resolve) => {
      const child = spawn(process.execPath, [
        "scripts/plan-assign.mjs", "assign", "--ids", "1,2,3", "--model", "Sol", "--yes",
      ], { cwd: path.resolve("."), env: env(space), stdio: ["ignore", "pipe", "pipe"] });
      child.on("close", (status) => resolve(status));
    });
    const statuses = await Promise.all([run(), run()]);
    expect(statuses.every((status) => status === 0 || status === 1)).toBe(true);
    expect(statuses).toContain(0);

    const text = readFileSync(space.file, "utf8");
    const tasks = parseTasks(text);
    expect(tasks.map((task) => task.id)).toEqual([1, 2, 3]);
    for (const task of tasks) {
      expect(assignmentOf(task)).toEqual({ requested_model: "openai/gpt-6.2-sol" });
    }
    const trackerText = readFileSync(space.tracker, "utf8");
    expect(trackerText.match(/reserved: openai\/gpt-6\.2-sol/g)).toHaveLength(3);
    // One winning batch, or a losing lock attempt that wrote nothing.
    expect(existsSync(`${space.file}.lock`)).toBe(false);
  });
});

function mkdirClaims(directory) {
  mkdirSync(directory, { recursive: true });
}
