import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseBacklog, parseModelGroupRegistry } from "./check-plan.mjs";
import { applyGroupChange, loadState, previewGroupChange } from "./plan-groups.mjs";
import { readAudit } from "./plan-assign.mjs";

const REGISTRY = {
  version: 1,
  aliases: {
    Opus: "anthropic/claude-opus-5-5",
    Astra: "openai/gpt-6.2-astra",
    Sol: "openai/gpt-6.2-sol",
  },
  groups: {
    design: ["openai/gpt-6.2-astra", "anthropic/claude-opus-5-5"],
    frontier: ["openai/gpt-6.2-sol"],
    spare: ["opencode/deepseek-v4.1-flash-free"],
  },
};

const BACKLOG = `version: 1
model_groups:
  local: ["openai/gpt-6.2-sol"]
tasks:
  - id: 1
    title: "Design task"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/001-first.md"
    needs: []
    requested_model_groups: ["design"]
  - id: 2
    title: "Two groups"
    stage: "S"
    status: "in review"
    source: "phases.md"
    playbook: "sessions/002-second.md"
    needs: []
    requested_model_groups: ["design", "frontier"]
  - id: 3
    title: "Unassigned"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/003-third.md"
    needs: [1]
`;

const TRACKER = `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 1 | S | [Design task](sessions/001-first.md) | — | todo | reserved group: design |  |
| 2 | S | [Two groups](sessions/002-second.md) | — | in review | reserved groups: design, frontier |  |
| 3 | S | [Unassigned](sessions/003-third.md) | 1 | todo |  |  |
`;

let temporary = [];
afterEach(() => {
  for (const directory of temporary) rmSync(directory, { recursive: true, force: true });
  temporary = [];
});

function workspace({ registry = REGISTRY, backlog = BACKLOG } = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "plan-groups-"));
  temporary.push(directory);
  const file = path.join(directory, "backlog.yaml");
  writeFileSync(file, backlog);
  const registryFile = path.join(directory, "plan-model-groups.json");
  writeFileSync(registryFile, `${JSON.stringify(registry, null, 2)}\n`);
  const tracker = path.join(directory, "phases.md");
  writeFileSync(tracker, TRACKER);
  const claims = path.join(directory, "claims");
  mkdirSync(claims, { recursive: true });
  writeFileSync(path.join(directory, "assignments.log"), `${JSON.stringify({
    at: "2026-12-01T00:00:00.000Z", owner: "agent-old", command: "assign", taskId: 9, after: {},
  })}\n`);
  return {
    directory,
    file,
    registryFile,
    tracker,
    claims,
    audit: path.join(directory, "assignments.log"),
    state: () => loadState({ file, registryFile, claims: [] }),
  };
}

function claim(directory, id, runner) {
  writeFileSync(path.join(directory, `${id}.json`), JSON.stringify({
    sessionId: id,
    owner: "agent-claim",
    runner,
    worktree: "/repo",
    branch: "main",
    head: "6521109",
    createdAt: new Date().toISOString(),
    heartbeatAt: new Date().toISOString(),
    ttlMinutes: 120,
    baseline: { documented: [], checks: [] },
    uncommitted: [],
  }));
}

function apply(space, options) {
  return applyGroupChange({
    file: space.file,
    registryFile: space.registryFile,
    claims: [],
    audit: space.audit,
    owner: "agent-a",
    ...options,
  });
}

const registryGroups = (space) => JSON.parse(readFileSync(space.registryFile, "utf8")).groups;
const backlogText = (space) => readFileSync(space.file, "utf8");
const parseTasks = (space) => parseBacklog(backlogText(space), []);

describe("group listing", () => {
  it("views groups, members and the tasks using each group", () => {
    const space = workspace();
    const state = space.state();
    expect(state.ok).toBe(true);
    expect([...state.effective.keys()]).toEqual(expect.arrayContaining(["design", "frontier", "local"]));
    expect(state.effective.get("design")).toEqual([
      "openai/gpt-6.2-astra", "anthropic/claude-opus-5-5",
    ]);
    expect(state.overrides.has("local")).toBe(true);
    expect(state.tasks.filter((task) => (task.requested_model_groups ?? []).includes("design"))
      .map((task) => task.id)).toEqual([1, 2]);
  });

  it("lists through the CLI without writing anything", () => {
    const space = workspace();
    const before = readFileSync(space.registryFile, "utf8");
    const result = spawnSync(process.execPath, ["scripts/plan-groups.mjs", "list", "--tasks", "--json"], {
      cwd: path.resolve("."),
      env: {
        ...process.env,
        SALSA_PLAN_BACKLOG: space.file,
        SALSA_PLAN_MODEL_GROUPS: space.registryFile,
        SALSA_PLAN_TRACKER: space.tracker,
        SALSA_PLAN_AUDIT: space.audit,
        SALSA_PLAN_CLAIMS_DIR: space.claims,
      },
      encoding: "utf8",
    });
    expect(result.status).toBe(0);
    const payload = JSON.parse(result.stdout);
    expect(payload.groups.design.members).toHaveLength(2);
    expect(payload.groups.design.tasks).toEqual([1, 2]);
    expect(payload.groups.local.overridden).toBe(true);
    expect(readFileSync(space.registryFile, "utf8")).toBe(before);
  });
});

describe("creating and editing groups", () => {
  it("creates a group from registered models and audits the edit", () => {
    const space = workspace();
    const preview = previewGroupChange(space.state(), { action: "create", group: "review", members: ["Opus", "Astra"] });
    expect(preview.ok).toBe(true);
    expect(preview.after).toEqual(["anthropic/claude-opus-5-5", "openai/gpt-6.2-astra"]);
    expect(preview.affected).toEqual([]);

    expect(apply(space, { action: "create", group: "review", members: [] }).ok).toBe(false);
    const result = apply(space, { action: "create", group: "review", members: ["Opus", "Astra"] });
    expect(result.ok).toBe(true);
    expect(registryGroups(space).review).toEqual(["anthropic/claude-opus-5-5", "openai/gpt-6.2-astra"]);
    const history = readAudit({ file: space.audit, limit: 50 });
    expect(history.at(-1)).toMatchObject({
      command: "group-edit", group: "review", affectedTasks: [],
    });
    expect(history[0].owner).toBe("agent-old");
    // Assignments and tracker rows are untouched.
    expect(backlogText(space)).toBe(BACKLOG);
    expect(readFileSync(space.tracker, "utf8")).toBe(TRACKER);
  });

  it("adds and removes members without touching task assignments", () => {
    const space = workspace();
    expect(apply(space, { action: "add", group: "design", members: ["Sol"] }).ok).toBe(true);
    expect(registryGroups(space).design).toEqual([
      "openai/gpt-6.2-astra", "anthropic/claude-opus-5-5", "openai/gpt-6.2-sol",
    ]);
    expect(backlogText(space)).toBe(BACKLOG);

    expect(apply(space, { action: "remove", group: "design", members: ["Sol"] }).ok).toBe(true);
    expect(registryGroups(space).design).toHaveLength(2);
    expect(backlogText(space)).toBe(BACKLOG);
  });

  it("refuses an empty group, unknown models and an override shadow", () => {
    const space = workspace();
    expect(apply(space, { action: "remove", group: "frontier", members: ["Sol"] }).reason)
      .toContain("would leave group \"frontier\" empty");
    expect(apply(space, { action: "add", group: "design", members: ["openai/nope"] }).reason)
      .toContain("not a registered model");
    expect(apply(space, { action: "add", group: "local", members: ["Sol"] }).reason)
      .toContain("overridden by docs/plans/backlog.yaml");
    expect(apply(space, { action: "create", group: "local", members: ["Sol"] }).reason)
      .toContain("declared in docs/plans/backlog.yaml");
    expect(registryGroups(space)).toEqual(REGISTRY.groups);
  });

  it("refuses a change that would make an active claim ineligible", () => {
    const space = workspace();
    claim(space.claims, 1, "anthropic/claude-opus-5-5");
    const state = space.state();
    state.claims = [{
      sessionId: 1, owner: "agent-claim", state: "active", runner: "anthropic/claude-opus-5-5",
    }];
    const result = applyGroupChange({
      file: space.file,
      registryFile: space.registryFile,
      claims: state.claims,
      audit: space.audit,
      action: "remove",
      group: "design",
      members: ["Opus"],
    });
    expect(result.ok).toBe(false);
    expect(result.reason).toContain("actively claimed by agent-claim");
    expect(registryGroups(space)).toEqual(REGISTRY.groups);

    // A member whose alias would dangle is refused with an explicit reason.
    const danglingAlias = apply(space, { action: "remove", group: "design", members: ["Astra"] });
    expect(danglingAlias.ok).toBe(false);
    expect(danglingAlias.reason).toContain("alias(es) astra");

    // A member registered elsewhere, which no active claim runs on, can go.
    expect(apply(space, { action: "add", group: "design", members: ["opencode/deepseek-v4.1-flash-free"] }).ok)
      .toBe(true);
    const allowed = apply(space, { action: "remove", group: "design", members: ["opencode/deepseek-v4.1-flash-free"] });
    expect(allowed.ok).toBe(true);
    expect(registryGroups(space).design).toEqual([
      "openai/gpt-6.2-astra", "anthropic/claude-opus-5-5",
    ]);
  });
});

describe("renaming groups", () => {
  it("rewrites every task reference, tracker label and audit entry", () => {
    const space = workspace();
    claim(space.claims, 1, "anthropic/claude-opus-5-5");
    const preview = previewGroupChange(space.state(), { action: "rename", group: "design", newName: "visual" });
    expect(preview.ok).toBe(true);
    expect(preview.affected.map((row) => row.id)).toEqual([1, 2]);
    expect(preview.affected[1].after).toEqual(["visual", "frontier"]);

    const result = apply(space, { action: "rename", group: "design", newName: "visual" });
    expect(result.ok).toBe(true);
    expect(Object.keys(registryGroups(space))).toEqual(["visual", "frontier", "spare"]);
    expect(registryGroups(space).visual).toEqual(REGISTRY.groups.design);
    const tasks = parseTasks(space);
    expect(tasks.find((task) => task.id === 1).requested_model_groups).toEqual(["visual"]);
    expect(tasks.find((task) => task.id === 2).requested_model_groups).toEqual(["visual", "frontier"]);
    expect(tasks.find((task) => task.id === 3)).not.toHaveProperty("requested_model_groups");
    // Active claim file is untouched, so the claim stays valid for the same members.
    expect(JSON.parse(readFileSync(path.join(space.claims, "1.json"), "utf8")).runner)
      .toBe("anthropic/claude-opus-5-5");
    const trackerText = readFileSync(space.tracker, "utf8");
    expect(trackerText).toContain("reserved group: visual");
    expect(trackerText).toContain("reserved group: visual, frontier");
    const history = readAudit({ file: space.audit, limit: 50 });
    expect(history.filter((entry) => entry.command === "group-rename").map((entry) => entry.taskId))
      .toEqual([1, 2]);
    expect(history[0].owner).toBe("agent-old");
  });

  it("refuses a duplicate name, an override target and an unchanged name", () => {
    const space = workspace();
    expect(apply(space, { action: "rename", group: "design", newName: "frontier" }).reason)
      .toContain("already exists");
    expect(apply(space, { action: "rename", group: "design", newName: "local" }).reason)
      .toContain("declared in docs/plans/backlog.yaml");
    expect(apply(space, { action: "rename", group: "design", newName: "design" }).reason)
      .toContain("unchanged");
    expect(apply(space, { action: "rename", group: "local", newName: "visual" }).reason)
      .toContain("overridden by docs/plans/backlog.yaml");
    expect(registryGroups(space)).toEqual(REGISTRY.groups);
  });

  it("validates the edited registry before writing", () => {
    const space = workspace();
    const result = apply(space, { action: "rename", group: "design", newName: "bad name" });
    expect(result.ok).toBe(false);
    expect(registryGroups(space)).toEqual(REGISTRY.groups);
    expect(readFileSync(space.tracker, "utf8")).toBe(TRACKER);
  });
});

describe("preview and apply gates", () => {
  it("previews without writing and leaves files byte-identical", () => {
    const space = workspace();
    const before = {
      registry: readFileSync(space.registryFile, "utf8"),
      backlog: readFileSync(space.file, "utf8"),
      tracker: readFileSync(space.tracker, "utf8"),
    };
    const preview = apply(space, { action: "rename", group: "design", newName: "visual", dryRun: true });
    expect(preview.ok).toBe(true);
    expect(preview.dryRun).toBe(true);
    expect(readFileSync(space.registryFile, "utf8")).toBe(before.registry);
    expect(readFileSync(space.file, "utf8")).toBe(before.backlog);
    expect(readFileSync(space.tracker, "utf8")).toBe(before.tracker);
  });

  it("is a no-op when a model is already a member", () => {
    const space = workspace();
    const result = apply(space, { action: "add", group: "design", members: ["Astra"] });
    expect(result.ok).toBe(true);
    expect(result.changed).toBe(false);
    expect(readAudit({ file: space.audit, limit: 50 })).toHaveLength(1);
  });

  it("passes the edited registry through the same parser as the plan", () => {
    const space = workspace();
    apply(space, { action: "add", group: "design", members: ["Sol"] });
    const errors = [];
    const parsed = parseModelGroupRegistry(JSON.parse(readFileSync(space.registryFile, "utf8")), errors);
    expect(errors).toEqual([]);
    expect(parsed.get("design")).toContain("openai/gpt-6.2-sol");
    expect(existsSync(path.join(space.directory, "plan-model-groups.json.lock"))).toBe(false);
  });
});
