import { execFileSync, spawn } from "node:child_process";
import {
  existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, utimesSync, writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseBacklog, parseModelGroupRegistry } from "./check-plan.mjs";
import {
  ASSIGNMENT_KEYS,
  appendAudit,
  applyAssignment,
  assignmentClaimBlocker,
  assignmentLines,
  assignmentMetadata,
  assignmentOf,
  assignmentRecords,
  formatGroupLines,
  hasAssignment,
  planAssignment,
  policyFromOptions,
  readAudit,
  withBacklogLock,
} from "./plan-assign.mjs";

const FIXTURE = `version: 1
model_groups:
  design: ["openai/gpt-6.2-astra", "anthropic/claude-opus-5-5"]
tasks:
  - id: 1
    title: "First"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/001-first.md"
    needs: []
  - id: 2
    title: "Second"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/002-second.md"
    model: "openai/gpt-6.2-sol"
    date: "2026-12-10"
    needs: [1]
    requested_model: "owner-choice"
`;

const TRACKER = `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 1 | S | [First](sessions/001-first.md) | — | todo |  |  |
| 2 | S | [Second](sessions/002-second.md) | 1 | todo | reserved: owner-choice |  |`;

const GROUPS = parseModelGroupRegistry({
  version: 1,
  aliases: {
    Sol: "openai/gpt-6.2-sol",
    OpenCode: "opencode/big-pickle",
  },
  groups: {
    design: ["openai/gpt-6.2-astra", "anthropic/claude-opus-5-5"],
    economy: ["opencode/deepseek-v4.1-flash-free"],
    frontier: ["openai/gpt-6.2-sol"],
    experimental: ["opencode/big-pickle"],
  },
});

const parse = (text) => {
  const errors = [];
  const tasks = parseBacklog(text, errors);
  expect(errors).toEqual([]);
  return tasks;
};

const apply = (assignment, id = 1) => planAssignment({
  text: FIXTURE,
  id,
  assignment,
  groups: GROUPS,
});

let temporary = [];
afterEach(() => {
  for (const directory of temporary) rmSync(directory, { recursive: true, force: true });
  temporary = [];
});

function workspace({ tracker = TRACKER, backlog = FIXTURE } = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "plan-assign-"));
  temporary.push(directory);
  const file = path.join(directory, "backlog.yaml");
  writeFileSync(file, backlog);
  const trackerPath = path.join(directory, "phases.md");
  if (tracker !== null) writeFileSync(trackerPath, tracker);
  return { directory, file, tracker: trackerPath };
}

function run(args, {
  file,
  claims,
  audit = path.join(path.dirname(file), "assignments.log"),
}) {
  const env = { ...process.env, SALSA_PLAN_BACKLOG: file, SALSA_PLAN_AUDIT: audit };
  if (claims) env.SALSA_PLAN_CLAIMS_DIR = claims;
  try {
    const stdout = execFileSync("node", ["scripts/plan-assign.mjs", ...args], {
      cwd: path.resolve("."),
      env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { status: 0, stdout };
  } catch (error) {
    return { status: error.status, stdout: `${error.stdout ?? ""}${error.stderr ?? ""}` };
  }
}

function activeClaim(directory, id) {
  writeFileSync(path.join(directory, `${id}.json`), `${JSON.stringify({
    sessionId: id,
    owner: "agent-a",
    runner: "openai/gpt-6.2-sol",
    worktree: "/repo",
    branch: "main",
    head: "6521109",
    createdAt: new Date().toISOString(),
    heartbeatAt: new Date().toISOString(),
    ttlMinutes: 120,
    baseline: { documented: [], checks: [] },
    uncommitted: [],
  }, null, 2)}\n`);
}

describe("assignment policies", () => {
  it("maps every policy to its documented backlog fields", () => {
    expect(assignmentMetadata({ policy: "one", model: "Sol" }))
      .toEqual({ requested_model: "Sol" });
    expect(assignmentMetadata({ policy: "models", models: ["Sol", "OpenCode"] }))
      .toEqual({ requested_models: ["Sol", "OpenCode"] });
    expect(assignmentMetadata({ policy: "groups", groups: ["design"] }))
      .toEqual({ requested_model_groups: ["design"] });
    expect(assignmentMetadata({
      policy: "preferred", preferred: "Sol", fallback: ["OpenCode"],
    })).toEqual({ preferred_model: "Sol", fallback_models: ["OpenCode"] });
    expect(assignmentMetadata({ policy: "manual" })).toEqual({ requested_model: "owner-choice" });
    expect(assignmentMetadata({ policy: "none" })).toEqual({});
  });

  it("formats assignment lines with the backlog indentation and quoting", () => {
    expect(assignmentLines({ requested_model: "Sol" }))
      .toEqual(['    requested_model: "Sol"']);
    expect(assignmentLines({ requested_models: ["Sol", "OpenCode"] }))
      .toEqual(['    requested_models: ["Sol", "OpenCode"]']);
    expect(assignmentLines({ requested_model_groups: ["design"] }))
      .toEqual(['    requested_model_groups: ["design"]']);
    expect(assignmentLines({ preferred_model: "Sol", fallback_models: ["OpenCode"] }))
      .toEqual(['    preferred_model: "Sol"', '    fallback_models: ["OpenCode"]']);
  });

  it("reads assignment flags into exactly one policy", () => {
    expect(policyFromOptions({
      model: undefined, models: [], groups: [], fallback: [], manual: true,
    }).assignment).toEqual({ policy: "manual" });
    expect(policyFromOptions({
      model: "Sol", models: [], groups: [], fallback: [], manual: false,
    }).assignment).toEqual({ policy: "one", model: "Sol" });
    expect(policyFromOptions({
      model: undefined, models: ["Sol", "OpenCode"], groups: [], fallback: [], manual: false,
    }).assignment).toEqual({ policy: "models", models: ["Sol", "OpenCode"] });
    expect(policyFromOptions({
      model: undefined, models: [], groups: ["design", "economy"], fallback: [], manual: false,
    }).assignment).toEqual({ policy: "groups", groups: ["design", "economy"] });
    expect(policyFromOptions({
      model: undefined, models: [], groups: [], prefer: "Sol", fallback: ["OpenCode"],
      manual: false,
    }).assignment).toEqual({
      policy: "preferred", preferred: "Sol", fallback: ["OpenCode"],
    });
  });

  it("rejects missing, mixed and incomplete policies", () => {
    const empty = { model: undefined, models: [], groups: [], fallback: [], manual: false };
    expect(policyFromOptions(empty).error).toContain("choose one policy");
    expect(policyFromOptions({ ...empty, model: "Sol", manual: true }).error)
      .toBe("only one assignment policy may be given");
    expect(policyFromOptions({ ...empty, models: ["Sol"] }).error)
      .toBe("--models needs at least two identifiers; use --model for one");
    expect(policyFromOptions({ ...empty, fallback: ["OpenCode"] }).error)
      .toBe("--fallback needs --prefer <model>");
    expect(policyFromOptions({ ...empty, prefer: "Sol", fallback: [] }).error)
      .toBe("--prefer needs at least one --fallback model");
  });
});

describe("assignment edits", () => {
  it("assigns one model without touching another record", () => {
    const result = apply({ policy: "one", model: "Sol" });

    expect(result.ok).toBe(true);
    expect(result.changed).toBe(true);
    const tasks = parse(result.text);
    expect(tasks[0].requested_model).toBe("Sol");
    expect(tasks[1].requested_model).toBe("owner-choice");
  });

  it("assigns multiple models and groups", () => {
    const multiple = apply({ policy: "models", models: ["Sol", "OpenCode"] });
    expect(parse(multiple.text)[0].requested_models).toEqual(["Sol", "OpenCode"]);

    const grouped = apply({ policy: "groups", groups: ["design"] });
    expect(parse(grouped.text)[0].requested_model_groups).toEqual(["design"]);
  });

  it("assigns a preferred model with fallbacks and a manual policy", () => {
    const preferred = apply({ policy: "preferred", preferred: "Sol", fallback: ["OpenCode"] });
    const task = parse(preferred.text)[0];
    expect(task.preferred_model).toBe("Sol");
    expect(task.fallback_models).toEqual(["OpenCode"]);

    const manual = apply({ policy: "manual" });
    expect(parse(manual.text)[0].requested_model).toBe("owner-choice");
  });

  it("replaces an existing assignment in place instead of appending", () => {
    const first = apply({ policy: "one", model: "Sol" });
    const second = planAssignment({
      text: first.text,
      id: 1,
      assignment: { policy: "groups", groups: ["design"] },
      groups: GROUPS,
    });

    expect(second.ok).toBe(true);
    expect(second.text.match(/requested_model_groups:/g)).toHaveLength(1);
    expect(second.text).not.toContain('requested_model: "Sol"');
    expect(second.text.indexOf("needs: []")).toBeLessThan(second.text.indexOf("requested_model_groups"));
  });

  it("clears assignments while preserving actual execution history", () => {
    const result = apply({ policy: "none" }, 2);

    expect(result.ok).toBe(true);
    const task = parse(result.text)[1];
    for (const key of ASSIGNMENT_KEYS) expect(task[key]).toBeUndefined();
    expect(task.model).toBe("openai/gpt-6.2-sol");
    expect(task.date).toBe("2026-12-10");
    expect(result.text).toContain('    model: "openai/gpt-6.2-sol"');
    expect(result.text).toContain('    date: "2026-12-10"');
  });

  it("validates identifiers, groups and ids before returning text", () => {
    expect(apply({ policy: "one", model: "bad|model" }).reason)
      .toContain("is not a valid model identifier");
    expect(apply({ policy: "groups", groups: ["missing"] }).reason)
      .toContain('unknown model group "missing"');
    expect(apply({ policy: "one", model: "Sol" }, 99).reason)
      .toBe("task 99 is not an open backlog record");
  });

  it("does not report a change when the assignment already matches", () => {
    const result = apply({ policy: "manual" }, 2);

    expect(result.ok).toBe(true);
    expect(result.changed).toBe(false);
    expect(result.before).toEqual({ requested_model: "owner-choice" });
    expect(result.after).toEqual({ requested_model: "owner-choice" });
  });

  it("applies the assignment directly without validation when forced", () => {
    const applied = applyAssignment(FIXTURE, 1, { policy: "one", model: "Sol" });

    expect(applied.ok).toBe(true);
    expect(parse(applied.text)[0].requested_model).toBe("Sol");
  });
});

describe("assignment reporting and claim protection", () => {
  it("lists only records that carry assignment metadata", () => {
    const records = assignmentRecords(parse(FIXTURE), []);

    expect(records).toEqual([
      {
        id: 2,
        title: "Second",
        status: "todo",
        assignment: { requested_model: "owner-choice" },
        label: "reserved: owner-choice",
        claim: null,
      },
    ]);
    expect(hasAssignment(parse(FIXTURE)[0])).toBe(false);
    expect(assignmentOf(parse(FIXTURE)[1])).toEqual({ requested_model: "owner-choice" });
  });

  it("blocks assignment changes on an actively claimed task", () => {
    const active = [{
      sessionId: 2, owner: "agent-a", state: "active", heartbeatAt: "2026-12-10T10:00:00.000Z",
    }];

    expect(assignmentClaimBlocker(2, active)).toContain("actively claimed by agent-a");
    expect(assignmentClaimBlocker(2, active, { allowClaimed: true })).toBeNull();
    expect(assignmentClaimBlocker(1, active)).toBeNull();
    expect(assignmentClaimBlocker(2, [{ ...active[0], state: "stale" }])).toBeNull();
  });

  it("formats resolved groups for plan:models", () => {
    const lines = formatGroupLines(GROUPS);

    expect(lines[0]).toBe("Registered models (5):");
    expect(lines).toContain("Model groups (scripts/plan-model-groups.json, overridden by backlog model_groups):");
    expect(lines).toContain("- design (2): openai/gpt-6.2-astra, anthropic/claude-opus-5-5");
    expect(lines).toContain("- economy (1): opencode/deepseek-v4.1-flash-free");
  });
});

describe("assignment CLI", () => {
  it("dry-runs without writing and then assigns a group", () => {
    const { file } = workspace();

    const audit = path.join(path.dirname(file), "assignments.log");
    const dry = run(["assign", "1", "--group", "design", "--dry-run", "--json"], { file, audit });
    expect(dry.status).toBe(0);
    expect(JSON.parse(dry.stdout)).toMatchObject({
      ok: true,
      command: "assign",
      taskId: 1,
      dryRun: true,
      after: { requested_model_groups: ["design"] },
    });
    expect(readFileSync(file, "utf8")).toBe(FIXTURE);
    expect(existsSync(audit)).toBe(false);

    const written = run(["assign", "1", "--group", "design", "--json"], { file, audit });
    expect(written.status).toBe(0);
    const parsed = JSON.parse(written.stdout);
    expect(parsed.label).toBe("reserved group: design");
    expect(parsed.before).toEqual({});
    const text = readFileSync(file, "utf8");
    expect(text).toContain('    requested_model_groups: ["design"]');
    expect(text).toContain('    model: "openai/gpt-6.2-sol"');
    expect(text).toContain('    date: "2026-12-10"');
  });

  it("records an append-only audit entry for each change", () => {
    const { file } = workspace();
    const audit = path.join(path.dirname(file), "assignments.log");

    const written = run(["assign", "1", "--model", "Sol", "--owner", "agent-a", "--json"], { file, audit });
    expect(written.status).toBe(0);
    expect(JSON.parse(written.stdout).audit).toMatchObject({
      owner: "agent-a", command: "assign", taskId: 1, before: {},
      label: "reserved: openai/gpt-6.2-sol",
    });

    const lines = readFileSync(audit, "utf8").trim().split("\n");
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]).after).toEqual({ requested_model: "openai/gpt-6.2-sol" });
    expect(JSON.parse(lines[0]).at).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const history = JSON.parse(run(["assignments", "--audit", "--json"], { file, audit }).stdout);
    expect(history.audit).toHaveLength(1);
    expect(history.audit[0].owner).toBe("agent-a");

    run(["unassign", "1", "--owner", "agent-b", "--json"], { file, audit });
    expect(readAudit({ file: audit })).toHaveLength(2);
  });

  it("bounds and tolerates the audit read", () => {
    const directory = mkdtempSync(path.join(os.tmpdir(), "plan-audit-"));
    temporary.push(directory);
    const file = path.join(directory, "assignments.log");
    const now = new Date("2026-12-10T10:00:00Z");

    appendAudit({ owner: "agent-a", command: "assign", taskId: 1, label: "reserved: Sol" }, { file, now });
    appendAudit({ owner: "agent-b", command: "unassign", taskId: 1, label: "" }, { file, now });
    writeFileSync(file, `${readFileSync(file, "utf8")}not json\n`);

    expect(readAudit({ file, limit: 1 })).toEqual([{
      at: now.toISOString(), owner: "agent-b", command: "unassign", taskId: 1, label: "",
    }]);
    expect(readAudit({ file: path.join(directory, "missing.log") })).toEqual([]);
  });

  it("reports every open task with policy, allowed models, groups and claims", () => {
    const { directory, file } = workspace();
    const claims = path.join(directory, "claims");
    execFileSync("mkdir", ["-p", claims]);
    activeClaim(claims, 1);

    const before = readFileSync(file, "utf8");
    const report = JSON.parse(run(["assignments", "--json"], { file, claims }).stdout);

    expect(readFileSync(file, "utf8")).toBe(before);
    expect(report.count).toBe(2);
    expect(report.tasks.map((task) => task.id)).toEqual([1, 2]);
    expect(report.tasks[0]).toMatchObject({
      id: 1,
      policy: "any",
      allowedModels: [],
      allowedGroups: [],
      ownerChoice: false,
      claim: { owner: "agent-a", state: "active" },
    });
    expect(report.tasks[1]).toMatchObject({
      id: 2,
      policy: "manual",
      ownerChoice: true,
      restriction: "administrative label; any runner",
      assignment: { requested_model: "owner-choice" },
    });

    const human = run(["assignments"], { file, claims });
    expect(human.stdout).toContain("Open tasks: 2 of 2");
    expect(human.stdout).toContain("Allowed models: owner-choice");
    expect(human.stdout).toContain("Claim: agent-a (active)");
  });

  it("filters assignments by unassigned, reserved, owner-choice, group and model", () => {
    const { file } = workspace();

    expect(JSON.parse(run(["assignments", "--unassigned", "--json"], { file }).stdout)
      .tasks.map((task) => task.id)).toEqual([1]);
    expect(JSON.parse(run(["assignments", "--reserved", "--json"], { file }).stdout)
      .tasks.map((task) => task.id)).toEqual([2]);
    expect(JSON.parse(run(["assignments", "--owner-choice", "--json"], { file }).stdout)
      .tasks.map((task) => task.id)).toEqual([2]);
    expect(JSON.parse(run(["assignments", "--manual", "--json"], { file }).stdout)
      .tasks.map((task) => task.id)).toEqual([2]);

    const assigned = run(["assign", "1", "--group", "design", "--json"], { file });
    expect(assigned.status).toBe(0);
    expect(JSON.parse(run(["assignments", "--group", "design", "--json"], { file }).stdout)
      .tasks.map((task) => task.id)).toEqual([1]);
    expect(JSON.parse(run(["assignments", "--model", "Sol", "--json"], { file }).stdout)
      .tasks.map((task) => task.id)).toEqual([]);

    run(["assign", "1", "--model", "Sol", "--json"], { file });
    expect(JSON.parse(run(["assignments", "--model", "Sol", "--json"], { file }).stdout)
      .tasks.map((task) => task.id)).toEqual([1]);
    expect(JSON.parse(run(["assignments", "--reserved", "--model", "Sol", "--json"], { file }).stdout)
      .tasks.map((task) => task.id)).toEqual([1]);

    const unknownGroup = run(["assignments", "--group", "missing"], { file });
    expect(unknownGroup.status).toBe(1);
    expect(unknownGroup.stdout).toContain("unknown model group");
    const unknownModel = run(["assignments", "--model", "opencode/not-a-model"], { file });
    expect(unknownModel.status).toBe(1);
    expect(unknownModel.stdout).toContain("unknown model identifier");
  });

  it("reports the registry models, groups and membership without writing", () => {
    const { file, tracker } = workspace();
    const before = { backlog: readFileSync(file, "utf8"), tracker: readFileSync(tracker, "utf8") };

    const models = JSON.parse(run(["models", "--json"], { file }).stdout);

    expect(models.groups.design).toEqual([
      "openai/gpt-6.2-astra", "anthropic/claude-opus-5-5",
    ]);
    expect(models.groups.economy).toContain("opencode/deepseek-v4.1-flash-free");
    expect(models.models["openai/gpt-6.2-astra"]).toEqual({
      id: "openai/gpt-6.2-astra",
      groups: ["complex-engineering", "design"],
      aliases: ["astra"],
    });
    expect(models.models["openai/gpt-6.2-sol"]).toEqual({
      id: "openai/gpt-6.2-sol",
      groups: ["complex-engineering", "general-development"],
      aliases: ["sol"],
    });
    expect(models.models["openai/gpt-6-luna"]).toEqual({
      id: "openai/gpt-6-luna",
      groups: ["economy"],
      aliases: ["luna"],
    });
    expect(models.aliases).toEqual({
      astra: "openai/gpt-6.2-astra",
      flash: "opencode-go/deepseek-v4.1-flash",
      luna: "openai/gpt-6-luna",
      opus: "anthropic/claude-opus-5-5",
      sol: "openai/gpt-6.2-sol",
      sonnet: "anthropic/claude-sonnet-5-5",
    });

    const human = run(["models"], { file }).stdout;
    expect(human).toContain("Registered models (");
    expect(human).toContain("openai/gpt-6.2-astra · groups: complex-engineering, design");
    expect(human).toContain("Model groups");
    expect(readFileSync(file, "utf8")).toBe(before.backlog);
    expect(readFileSync(tracker, "utf8")).toBe(before.tracker);
  });

  it("refuses to change an actively claimed assignment without authorization", () => {
    const { directory, file } = workspace();
    const claims = path.join(directory, "claims");
    execFileSync("mkdir", ["-p", claims]);
    activeClaim(claims, 2);

    const refused = run(["unassign", "2"], { file, claims });
    expect(refused.status).toBe(1);
    expect(refused.stdout).toContain("actively claimed by agent-a");
    expect(readFileSync(file, "utf8")).toBe(FIXTURE);

    const allowed = run(["unassign", "2", "--allow-claimed", "--json"], { file, claims });
    expect(allowed.status).toBe(0);
    expect(JSON.parse(allowed.stdout).after).toEqual({});
    expect(parse(readFileSync(file, "utf8"))[1].requested_model).toBeUndefined();
  });

  it("assigns several aliases at once and stores canonical identifiers", () => {
    const { file, tracker } = workspace();

    const result = run(["assign", "1", "--models", "opus,sonnet", "--json"], { file });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).after).toEqual({
      requested_models: ["anthropic/claude-opus-5-5", "anthropic/claude-sonnet-5-5"],
    });
    expect(readFileSync(file, "utf8")).toContain(
      '    requested_models: ["anthropic/claude-opus-5-5", "anthropic/claude-sonnet-5-5"]',
    );
    expect(readFileSync(tracker, "utf8"))
      .toContain("reserved: anthropic/claude-opus-5-5 or anthropic/claude-sonnet-5-5");
    expect(parse(readFileSync(file, "utf8"))[1].requested_model).toBe("owner-choice");
  });

  it("reserves a single alias and leaves a legacy owner-choice row untouched", () => {
    const { file, tracker } = workspace();

    const result = run(["assign", "1", "--model", "OPUS", "--json"], { file });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).after)
      .toEqual({ requested_model: "anthropic/claude-opus-5-5" });
    expect(readFileSync(file, "utf8")).toContain('    requested_model: "owner-choice"');
    expect(readFileSync(tracker, "utf8")).toContain("| todo | reserved: owner-choice |");
  });

  it("lists every provider when a basename is ambiguous and writes nothing", () => {
    // The tracked registry lists one provider per basename, so the ambiguity
    // comes from a backlog group the test declares itself.
    const { file } = workspace({
      backlog: `${FIXTURE}\nmodel_groups:\n  economy: ["opencode-go/deepseek-v4.1-flash", "openai/deepseek-v4.1-flash"]\n`,
    });
    const before = readFileSync(file, "utf8");

    const ambiguous = run(["assign", "1", "--model", "deepseek-v4.1-flash"], { file });

    expect(ambiguous.status).toBe(1);
    expect(ambiguous.stdout).toContain("is ambiguous across providers:");
    expect(ambiguous.stdout).toContain("opencode-go/deepseek-v4.1-flash");
    expect(ambiguous.stdout).toContain("openai/deepseek-v4.1-flash");
    expect(readFileSync(file, "utf8")).toBe(before);

    const unknown = run(["assign", "1", "--model", "gpt-9-nova"], { file });
    expect(unknown.status).toBe(1);
    expect(unknown.stdout).toContain("has no declared alias");
    expect(readFileSync(file, "utf8")).toBe(before);
  });

  it("resolves aliases to canonical ids and rejects unqualified or unknown models", () => {
    const { file } = workspace();

    const alias = run(["assign", "1", "--model", "Sol", "--json"], { file });
    expect(alias.status).toBe(0);
    expect(JSON.parse(alias.stdout).after).toEqual({ requested_model: "openai/gpt-6.2-sol" });
    const afterAlias = readFileSync(file, "utf8");

    const unqualified = run(["assign", "2", "--model", "gpt-6.2-sol", "--json"], { file });
    expect(unqualified.status).toBe(1);
    expect(unqualified.stdout).toContain("not provider-qualified");

    const unknown = run(["assign", "2", "--model", "openai/not-a-model", "--json"], { file });
    expect(unknown.status).toBe(1);
    expect(unknown.stdout).toContain("unknown model identifier");
    expect(readFileSync(file, "utf8")).toBe(afterAlias);
  });

  it("mirrors the assignment label into the tracker and preserves unrelated cells", () => {
    const { file, tracker } = workspace();

    const result = run(["assign", "1", "--group", "design", "--json"], { file });

    expect(result.status).toBe(0);
    const rows = readFileSync(tracker, "utf8").split("\n");
    expect(rows[2]).toContain("| todo | reserved group: design |");
    expect(rows[2]).toContain("[First](sessions/001-first.md) | —");
    expect(rows[3]).toBe("| 2 | S | [Second](sessions/002-second.md) | 1 | todo | reserved: owner-choice |  |");
  });

  it("keeps the tracker unchanged on a dry run", () => {
    const { file, tracker } = workspace();

    const result = run(["assign", "1", "--model", "Sol", "--dry-run", "--json"], { file });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).tracker).toMatchObject({
      changed: true, before: "", after: "reserved: openai/gpt-6.2-sol",
    });
    expect(readFileSync(tracker, "utf8")).toBe(TRACKER);
  });

  it("clears the tracker label on unassign and restores the recorded runner", () => {
    const { file, tracker } = workspace();

    const result = run(["unassign", "2", "--json"], { file });

    expect(result.status).toBe(0);
    const tasks = parse(readFileSync(file, "utf8"));
    expect(tasks[1].requested_model).toBeUndefined();
    expect(tasks[1].model).toBe("openai/gpt-6.2-sol");
    expect(tasks[1].date).toBe("2026-12-10");
    expect(readFileSync(tracker, "utf8")).toContain(
      "| todo | openai/gpt-6.2-sol |  |",
    );
  });

  it("assigns any eligible model with --any and clears the tracker label", () => {
    const { file, tracker } = workspace();

    const result = run(["assign", "2", "--any", "--json"], { file });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).after).toEqual({});
    expect(parse(readFileSync(file, "utf8"))[1].requested_model).toBeUndefined();
    expect(readFileSync(tracker, "utf8")).toContain("| todo | openai/gpt-6.2-sol |  |");
  });

  it("refuses a missing tracker row before writing the backlog", () => {
    const missing = workspace({
      tracker: TRACKER.replace(/\n\| 1 .*/, ""),
    });
    const missingResult = run(["assign", "1", "--model", "Sol"], { file: missing.file });
    expect(missingResult.status).toBe(1);
    expect(missingResult.stdout).toContain("has no tracker row for session 1");
    expect(readFileSync(missing.file, "utf8")).toBe(FIXTURE);
  });

  it("upgrades session 100's legacy tracker table and leaves its other rows alone", () => {
    const backlog = `version: 1
tasks:
  - id: 100
    title: "Build your owner and chair operating rhythm"
    stage: "U"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/100-owner-leadership-and-governance.md"
    needs: []
  - id: 101
    title: "Other"
    stage: "U"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/101-other.md"
    needs: [100]
`;
    const legacyTracker = `### To-do (unstarted from earlier roadmap)

| # | Stage | Session | Needs |
|---|---|---|---|
| 100 | U | [Build your owner and chair operating rhythm](sessions/100-owner-leadership-and-governance.md) | — |
| 101 | U | [Other](sessions/101-other.md) | 100 |`;
    const { file, tracker } = workspace({ backlog, tracker: legacyTracker });

    const assigned = run(["assign", "100", "--model", "Sol", "--json"], { file });

    expect(assigned.status).toBe(0);
    const rows = readFileSync(tracker, "utf8").split("\n");
    expect(rows[4]).toBe(
      "| 100 | U | [Build your owner and chair operating rhythm]"
      + "(sessions/100-owner-leadership-and-governance.md) | — | todo | reserved: openai/gpt-6.2-sol |  |",
    );
    expect(rows[5]).toBe("| 101 | U | [Other](sessions/101-other.md) | 100 |");
    expect(parse(readFileSync(file, "utf8"))[0].requested_model).toBe("openai/gpt-6.2-sol");

    // A drifted Model cell is repaired by repeating the same assignment.
    writeFileSync(tracker, readFileSync(tracker, "utf8").replace("reserved: openai/gpt-6.2-sol", "reserved: stale"));
    const repaired = run(["assign", "100", "--model", "Sol"], { file });
    expect(repaired.status).toBe(0);
    expect(repaired.stdout).toContain("Repaired the tracker Model cell for 100");
    expect(readFileSync(tracker, "utf8")).toContain("| todo | reserved: openai/gpt-6.2-sol |  |");

    const unassigned = run(["unassign", "100", "--json"], { file });

    expect(unassigned.status).toBe(0);
    expect(readFileSync(tracker, "utf8")).toContain("| — | todo |  |  |");
    expect(parse(readFileSync(file, "utf8"))[0].requested_model).toBeUndefined();
  });

  it("reports a failed audit append loudly after the assignment is written", () => {
    const { directory, file } = workspace();

    const result = run(["assign", "1", "--model", "Sol"], { file, audit: directory });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain("AUDIT FAILED");
    expect(result.stdout).toContain("backlog has the new assignment");
    expect(readFileSync(file, "utf8")).toContain(
      '    requested_model: "openai/gpt-6.2-sol"',
    );
  });

  it("serializes concurrent writes so neither assignment overwrites the other", async () => {
    const { directory, file } = workspace();
    const audit = path.join(directory, "assignments.log");
    const env = { SALSA_PLAN_BACKLOG: file, SALSA_PLAN_AUDIT: audit };
    const runAsync = (args) => new Promise((resolve) => {
      const child = spawn("node", ["scripts/plan-assign.mjs", ...args], {
        cwd: path.resolve("."),
        env: { ...process.env, ...env },
        stdio: ["ignore", "pipe", "pipe"],
      });
      let output = "";
      child.stdout.on("data", (chunk) => { output += chunk; });
      child.stderr.on("data", (chunk) => { output += chunk; });
      child.on("close", (status) => resolve({ status, output }));
    });

    const [first, second] = await Promise.all([
      runAsync(["assign", "1", "--group", "design", "--json"]),
      runAsync(["assign", "2", "--model", "Sol", "--json"]),
    ]);

    expect(first.status).toBe(0);
    expect(second.status).toBe(0);
    const tasks = parse(readFileSync(file, "utf8"));
    expect(tasks[0].requested_model_groups).toEqual(["design"]);
    expect(tasks[1].requested_model).toBe("openai/gpt-6.2-sol");
    const trackerRows = readFileSync(
      path.join(directory, "phases.md"), "utf8",
    ).split("\n");
    expect(trackerRows[2]).toContain("reserved group: design");
    expect(trackerRows[3]).toContain("reserved: openai/gpt-6.2-sol");
    const history = readAudit({ file: audit });
    expect(history.map((entry) => entry.taskId).sort()).toEqual([1, 2]);
    expect(history.find((entry) => entry.taskId === 1).before).toEqual({});
    expect(history.find((entry) => entry.taskId === 2).before)
      .toEqual({ requested_model: "owner-choice" });
    expect(history.find((entry) => entry.taskId === 2).after)
      .toEqual({ requested_model: "openai/gpt-6.2-sol" });
  });

  it("waits briefly for a held lock and recovers an abandoned one", () => {
    const { file } = workspace();
    const lock = `${file}.lock`;
    writeFileSync(lock, "");

    expect(withBacklogLock(file, () => "ran", { timeoutMs: 50 })).toMatchObject({
      ok: false,
      reason: expect.stringContaining("another assignment write is in progress"),
    });

    const old = new Date(Date.now() - 60_000);
    utimesSync(lock, old, old);
    expect(withBacklogLock(file, () => "ran", { timeoutMs: 50 })).toBe("ran");
    expect(existsSync(lock)).toBe(false);
  });

  it("does not recover a stale-looking lock held by a live process", () => {
    const { file } = workspace();
    const lock = `${file}.lock`;
    writeFileSync(lock, JSON.stringify({
      token: "live-owner",
      pid: process.pid,
      hostname: os.hostname(),
      acquiredAt: new Date().toISOString(),
    }));
    const old = new Date(Date.now() - 60_000);
    utimesSync(lock, old, old);

    expect(withBacklogLock(file, () => "ran", { timeoutMs: 50 })).toMatchObject({
      ok: false,
      reason: expect.stringContaining("another assignment write is in progress"),
    });
    expect(existsSync(lock)).toBe(true);
    unlinkSync(lock);
  });

  it("rejects invalid policies and unknown tasks with exit 1", () => {
    const { file } = workspace();

    const mixed = run(["assign", "1", "--model", "Sol", "--manual"], { file });
    expect(mixed.status).toBe(1);
    expect(mixed.stdout).toContain("only one assignment policy may be given");

    const unknown = run(["assign", "99", "--model", "Sol"], { file });
    expect(unknown.status).toBe(1);
    expect(unknown.stdout).toContain("task 99 is not an open backlog record");
    expect(readFileSync(file, "utf8")).toBe(FIXTURE);
  });
});
