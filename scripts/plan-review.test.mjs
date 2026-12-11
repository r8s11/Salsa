import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseModelGroupRegistry } from "./check-plan.mjs";
import { performAssignmentChange } from "./plan-assign.mjs";
import {
  acceptanceExcerpt,
  buildReviewEntries,
  filterReviewTasks,
  parseReviewFilters,
  clearReviewSession,
  loadReviewSession,
  moveIndex,
  parseAssignmentInput,
  reviewPanel,
  saveReviewSession,
  searchTasks,
} from "./plan-review.mjs";

const FIXTURE = `version: 1
tasks:
  - id: 11
    title: "First task"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/011-first.md"
    needs: [9]
    scope: "Design only"
  - id: 12
    title: "Second Alpha"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/012-second.md"
    needs: []
    requested_model: "Sol"
`;

const GROUPS = parseModelGroupRegistry({
  version: 1,
  aliases: { Sol: "openai/gpt-6.2-sol" },
  groups: {
    design: ["openai/gpt-6.2-astra"],
    economy: ["opencode/deepseek-v4.1-flash-free"],
  },
});

let temporary = [];
afterEach(() => {
  for (const directory of temporary) rmSync(directory, { recursive: true, force: true });
  temporary = [];
});

function workspace() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "plan-review-"));
  temporary.push(directory);
  const planDirectory = path.join(directory, "plans");
  mkdirSync(path.join(planDirectory, "sessions"), { recursive: true });
  writeFileSync(path.join(planDirectory, "backlog.yaml"), FIXTURE);
  writeFileSync(path.join(planDirectory, "sessions/011-first.md"), `# Session 11: First

## Handoff

**Done when:** All checks pass.
`);
  writeFileSync(path.join(planDirectory, "sessions/012-second.md"), "# Session 12: Second\n");
  return { directory, planDirectory, file: path.join(planDirectory, "backlog.yaml") };
}

const parseFixture = () => ({
  tasks: [
    {
      id: 11, title: "First task", status: "todo", needs: [9],
      playbook: "sessions/011-first.md", scope: "Design only",
    },
    {
      id: 12, title: "Second Alpha", status: "todo", needs: [],
      playbook: "sessions/012-second.md", requested_model: "Sol",
    },
  ],
});

function run(args, env) {
  try {
    return {
      status: 0,
      output: execFileSync("node", ["scripts/plan-review.mjs", ...args], {
        cwd: path.resolve("."), env: { ...process.env, ...env }, encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }),
    };
  } catch (error) {
    return { status: error.status, output: `${error.stdout ?? ""}${error.stderr ?? ""}` };
  }
}

describe("review entries", () => {
  it("shows scope, acceptance, restriction and claim state per task", () => {
    const { planDirectory } = workspace();
    const { tasks } = parseFixture();
    const entries = buildReviewEntries(tasks, {
      planDirectory,
      modelGroups: GROUPS,
      claims: [
        { sessionId: 11, owner: "agent-a", state: "stale", heartbeatAt: "2026-12-09T10:00:00.000Z" },
        { sessionId: 12, owner: "agent-b", state: "active", heartbeatAt: "2026-12-10T10:00:00.000Z" },
      ],
    });

    expect(entries[0]).toMatchObject({
      id: 11,
      title: "First task",
      status: "todo",
      needs: [9],
      scope: "Design only",
      acceptance: "All checks pass.",
      restriction: "none (any runner)",
      claim: { owner: "agent-a", state: "stale" },
    });
    expect(entries[1]).toMatchObject({
      policy: "single",
      models: "requested: Sol",
      restriction: "runner must be Sol",
      claim: { owner: "agent-b", state: "active" },
    });
  });

  it("falls back to the playbook when there is no acceptance file", () => {
    const { planDirectory } = workspace();

    expect(acceptanceExcerpt({ playbook: "sessions/012-second.md" },
      (file) => readFileSync(file, "utf8"), planDirectory))
      .toBe("see playbook");
  });

  it("renders a compact panel with groups and key hints", () => {
    const entry = buildReviewEntries(parseFixture().tasks, {
      modelGroups: GROUPS, planDirectory: workspace().planDirectory,
    })[1];
    const lines = reviewPanel(entry, {
      availableGroups: [...GROUPS.keys()],
      position: 2,
      total: 5,
      status: "Ready.",
      query: "alpha",
    });

    expect(lines[0]).toBe("12 — Second Alpha");
    expect(lines[1]).toBe("Status: todo · Needs: —");
    expect(lines.join("\n")).toContain("Scope: not recorded");
    expect(lines.join("\n")).toContain("Restriction: runner must be Sol");
    expect(lines.join("\n")).toContain("Groups: design, economy");
    expect(lines.join("\n")).toContain("Search: \"alpha\"");
    expect(lines.join("\n")).toContain("» Ready.");
    expect(lines.join("\n")).toContain("Task 2/5 · j/k move");
    expect(reviewPanel(entry, { availableGroups: [], showHelp: true }).join("\n"))
      .toContain("save position and exit");
  });
});

describe("review navigation and search", () => {
  const entries = [
    { id: 11, title: "First task" },
    { id: 12, title: "Second Alpha" },
    { id: 134, title: "Revenue map" },
  ];

  it("searches by exact id, id prefix and title", () => {
    expect(searchTasks(entries, "12").map((entry) => entry.id)).toEqual([12]);
    expect(searchTasks(entries, "1").map((entry) => entry.id)).toEqual([11, 12, 134]);
    expect(searchTasks(entries, "alpha").map((entry) => entry.id)).toEqual([12]);
    expect(searchTasks(entries, "  ")).toHaveLength(3);
    expect(searchTasks(entries, "none")).toEqual([]);
  });

  it("combines search and validated assignment filters with blockers", () => {
    const entries = buildReviewEntries(parseFixture().tasks, {
      modelGroups: GROUPS, planDirectory: workspace().planDirectory,
      getBlocker: (id) => id === 9 ? 'tracker status is "todo", not "done"' : null,
    });
    const ids = (text, query = "") => filterReviewTasks(entries,
      { ...parseReviewFilters(text, GROUPS), query }, GROUPS).map((entry) => entry.id);
    expect(ids("--blocked --unassigned")).toEqual([11]);
    expect(ids("--reserved --status todo --policy single", "alpha")).toEqual([12]);
    expect(ids("--model Sol")).toEqual([12]);
    expect(ids("--group design")).toEqual([]);
    expect(parseReviewFilters("--group missing", GROUPS).error).toContain("unknown model group");
    expect(parseReviewFilters("--unassigned --reserved", GROUPS).error).toContain("cannot be combined");
    expect(reviewPanel(entries[0]).join("\n")).toContain('Blocked: 9 tracker status is "todo"');
  });

  it("moves within bounds without wrapping", () => {
    expect(moveIndex(0, 1, 3)).toBe(1);
    expect(moveIndex(0, -1, 3)).toBe(0);
    expect(moveIndex(2, 1, 3)).toBe(2);
    expect(moveIndex(5, -1, 0)).toBe(0);
  });
});

describe("review assignment input", () => {
  it("parses every supported policy through the shared option logic", () => {
    expect(parseAssignmentInput("model Sol").assignment)
      .toEqual({ policy: "one", model: "Sol" });
    expect(parseAssignmentInput("models Sol,OpenCode").assignment)
      .toEqual({ policy: "models", models: ["Sol", "OpenCode"] });
    expect(parseAssignmentInput("group design, economy").assignment)
      .toEqual({ policy: "groups", groups: ["design", "economy"] });
    expect(parseAssignmentInput("manual").assignment).toEqual({ policy: "manual" });
    expect(parseAssignmentInput("clear").assignment).toEqual({ policy: "none" });
    expect(parseAssignmentInput("any").assignment).toEqual({ policy: "none" });
    expect(parseAssignmentInput("prefer Sol fallback OpenCode,Opus").assignment)
      .toEqual({ policy: "preferred", preferred: "Sol", fallback: ["OpenCode", "Opus"] });
  });

  it("rejects unknown or incomplete input", () => {
    expect(parseAssignmentInput("").error).toContain("enter a policy");
    expect(parseAssignmentInput("banana").error).toContain("unknown policy");
    expect(parseAssignmentInput("model Sol,OpenCode").error)
      .toBe("model needs exactly one identifier; use models for several");
    expect(parseAssignmentInput("group").error).toBe("group needs one or more group names");
    expect(parseAssignmentInput("prefer").error).toBe("use prefer <model> fallback <a,b>");
  });
});

describe("review session persistence", () => {
  it("saves, loads and clears the resume position", () => {
    const { directory } = workspace();
    const file = path.join(directory, "review-session.json");

    expect(loadReviewSession({ file })).toBeNull();
    const saved = saveReviewSession({ query: "alpha", lastId: 12 }, { file });
    expect(saved.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(loadReviewSession({ file })).toMatchObject({ query: "alpha", lastId: 12 });

    clearReviewSession({ file });
    expect(existsSync(file)).toBe(false);
    expect(loadReviewSession({ file })).toBeNull();
  });

  it("ignores a corrupt session file", () => {
    const { directory } = workspace();
    const file = path.join(directory, "review-session.json");
    writeFileSync(file, "not json");

    expect(loadReviewSession({ file })).toBeNull();
  });
});

describe("concurrent review changes", () => {
  it("does not write the backlog when the tracker cannot be staged", () => {
    const { planDirectory, file } = workspace();
    const tracker = path.join(planDirectory, "phases.md");
    const trackerText = `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 11 | S | [First task](sessions/011-first.md) | — | todo |  |  |
`;
    writeFileSync(tracker, trackerText);
    mkdirSync(`${tracker}.tmp-${process.pid}`);
    const result = performAssignmentChange({
      file, tracker, id: 11, assignment: { policy: "manual" }, groups: GROUPS,
    });
    expect(result.ok).toBe(false);
    expect(readFileSync(file, "utf8")).toBe(FIXTURE);
    expect(readFileSync(tracker, "utf8")).toBe(trackerText);
  });

  it("refuses to overwrite a plan changed since it was displayed", () => {
    const { file } = workspace();
    const snapshot = { backlog: readFileSync(file, "utf8"), tracker: null };
    const updated = snapshot.backlog.replace('title: "First task"', 'title: "Changed task"');
    writeFileSync(file, updated);
    const result = performAssignmentChange({
      file, id: 11, assignment: { policy: "manual" }, groups: GROUPS,
      expectedSnapshot: snapshot,
    });
    expect(result.ok).toBe(false);
    expect(result.reason).toContain("changed during review");
    expect(readFileSync(file, "utf8")).toBe(updated);
  });
});

describe("review assignment writes", () => {
  it("uses the validated path, canonicalizes aliases and appends the audit entry", () => {
    const { directory, file } = workspace();
    const audit = path.join(directory, "assignments.log");

    const result = performAssignmentChange({
      file,
      id: 11,
      assignment: { policy: "one", model: "Sol" },
      groups: GROUPS,
      claims: [],
      owner: "agent-a",
      audit,
    });

    expect(result.ok).toBe(true);
    expect(result.after).toEqual({ requested_model: "openai/gpt-6.2-sol" });
    expect(readFileSync(file, "utf8")).toContain('    requested_model: "openai/gpt-6.2-sol"');
    const entry = JSON.parse(readFileSync(audit, "utf8").trim());
    expect(entry).toMatchObject({
      owner: "agent-a", command: "assign", taskId: 11, label: "reserved: openai/gpt-6.2-sol",
    });
  });

  it("refuses an actively claimed task and leaves backlog and audit untouched", () => {
    const { directory, file } = workspace();
    const audit = path.join(directory, "assignments.log");

    const result = performAssignmentChange({
      file,
      id: 12,
      assignment: { policy: "groups", groups: ["design"] },
      groups: GROUPS,
      claims: [{
        sessionId: 12, owner: "agent-b", state: "active", heartbeatAt: "2026-12-10T10:00:00.000Z",
      }],
      audit,
    });

    expect(result.ok).toBe(false);
    expect(result.reason).toContain("actively claimed by agent-b");
    expect(readFileSync(file, "utf8")).toBe(FIXTURE);
    expect(existsSync(audit)).toBe(false);
  });

  it("clears an assignment and reports no change for a repeat", () => {
    const { directory, file } = workspace();
    const audit = path.join(directory, "assignments.log");
    const base = { file, groups: GROUPS, claims: [], owner: "agent-a", audit };

    expect(performAssignmentChange({ ...base, id: 12, assignment: { policy: "none" } }).ok)
      .toBe(true);
    expect(readFileSync(file, "utf8")).not.toContain("requested_model");

    const repeat = performAssignmentChange({ ...base, id: 12, assignment: { policy: "none" } });
    expect(repeat.changed).toBe(false);
    expect(readFileSync(audit, "utf8").trim().split("\n")).toHaveLength(1);
  });
});

describe("review CLI", () => {
  it("lists tasks and prints structured entries without a TTY", () => {
    const { directory, file } = workspace();
    const claims = path.join(directory, "claims");
    const env = {
      SALSA_PLAN_BACKLOG: file,
      SALSA_PLAN_CLAIMS_DIR: claims,
      SALSA_PLAN_REVIEW_SESSION: path.join(directory, "session.json"),
    };

    const listed = run(["--list"], env);
    expect(listed.status).toBe(0);
    expect(listed.output).toContain("11 — First task [todo]");
    expect(listed.output).toContain("Restriction: none (any runner)");

    const json = run(["--json"], env);
    expect(json.status).toBe(0);
    const payload = JSON.parse(json.output);
    expect(payload.tasks).toHaveLength(2);
    expect(payload.tasks[1]).toMatchObject({
      id: 12, restriction: "runner must be Sol", claim: null,
    });
  });

  it("reports a missing plan instead of starting", () => {
    const { directory } = workspace();
    const result = run([], {
      SALSA_PLAN_BACKLOG: path.join(directory, "missing.yaml"),
      SALSA_PLAN_CLAIMS_DIR: path.join(directory, "claims"),
    });

    expect(result.status).toBe(1);
    expect(result.output).toContain("backlog.yaml is missing");
  });
});
