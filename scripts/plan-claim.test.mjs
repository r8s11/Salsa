import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, unlinkSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  assignmentGuard,
  claimEligibilityGuard,
  claimState,
  claimTask,
  claimsDirectory,
  collectUncommitted,
  documentedBaselineFailures,
  heartbeatTask,
  listClaims,
  readClaim,
  releaseTask,
  runBaselineChecks,
} from "./plan-claim.mjs";
import {
  getPrerequisiteBlocker,
  loadModelGroups,
  parseBacklog,
  parseTracker,
  selectNextTask,
} from "./check-plan.mjs";

const T0 = Date.parse("2026-12-10T10:00:00Z");
const MINUTE = 60_000;

let temporary = [];
function claimsDir() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "plan-claims-"));
  temporary.push(directory);
  return directory;
}

afterEach(() => {
  for (const directory of temporary) rmSync(directory, { recursive: true, force: true });
  temporary = [];
});

const claim = (directory, overrides = {}) => claimTask({
  directory,
  id: 86,
  owner: "agent-a",
  worktree: "/repo",
  branch: "main",
  head: "6521109",
  now: T0,
  ...overrides,
});

function eligibilityWorkspace({ plan, tracker }) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "plan-eligibility-"));
  temporary.push(directory);
  const file = path.join(directory, "backlog.yaml");
  const trackerPath = path.join(directory, "phases.md");
  writeFileSync(file, plan);
  writeFileSync(trackerPath, tracker);
  return { directory, file, tracker: trackerPath };
}

function selectFrom(planText, trackerText, capabilities, runner = "openai/gpt-6.2-sol") {
  const errors = [];
  const tasks = parseBacklog(planText, errors);
  expect(errors).toEqual([]);
  const tracker = parseTracker(trackerText);
  const getBlocker = (id) => getPrerequisiteBlocker(id, tracker, () => null);
  return selectNextTask(tasks, getBlocker, {
    runner,
    capabilities,
    modelGroups: loadModelGroups({ backlogText: planText }),
    isImplemented: () => false,
  });
}

it("allows routine execution without approval while enforcing holds and capabilities", () => {
  const plan = `version: 1
tasks:
  - id: 86
    title: "Gated"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-gated.md"
    needs: []
    capabilities: ["terminal"]
`;
  const { directory, file, tracker } = eligibilityWorkspace({
    plan, tracker: "| 86 | S | [Gated](sessions/086-gated.md) | — | todo |  |  |\n",
  });
  const acquire = (capabilities) => claim(directory, {
    planFile: file,
    validate: claimEligibilityGuard(86, "Sol", { planFile: file, trackerFile: tracker, capabilities }),
  });
  writeFileSync(file, `${plan}    execution_approval: "pending"\n`);
  expect(acquire(new Set()).reason).toMatch(/missing capabilities: terminal/);
  writeFileSync(file, `${plan}    execution_approval: "approved"\n    execution_hold: "held"\n`);
  expect(acquire(new Set(["terminal"])).reason).toMatch(/on hold/);
  expect(readClaim(directory, 86)).toBeNull();
  writeFileSync(file, `${plan}    execution_approval: "pending"\n    requested_model: "owner-choice"\n`);
  expect(acquire(new Set(["terminal"])).ok).toBe(true);
});

it("claims in-review work for verification without bypassing concurrent ownership", () => {
  const plan = `version: 1
tasks:
  - id: 86
    title: "Verify"
    stage: "S"
    status: "in review"
    source: "phases.md"
    playbook: "sessions/086-gated.md"
    needs: []
    capabilities: ["terminal"]
`;
  const { directory, file, tracker } = eligibilityWorkspace({
    plan, tracker: "| 86 | S | [Verify](sessions/086-gated.md) | — | in review |  |  |\n",
  });
  const validate = claimEligibilityGuard(86, "Sol", {
    planFile: file, trackerFile: tracker, capabilities: new Set(["terminal"]),
  });
  expect(claim(directory, { planFile: file, validate }).ok).toBe(true);
  expect(claim(directory, { planFile: file, validate, owner: "agent-b" }).reason).toMatch(/actively claimed/);
});

function raceWorkspace() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "plan-lock-race-"));
  temporary.push(directory);
  const file = path.join(directory, "backlog.yaml");
  const tracker = path.join(directory, "phases.md");
  const claims = path.join(directory, "claims");
  const audit = path.join(directory, "assignments.log");
  mkdirSync(claims, { recursive: true });
  writeFileSync(file, `version: 1
tasks:
  - id: 86
    title: "Race"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-race.md"
    needs: []
`);
  writeFileSync(tracker, `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 86 | S | [Race](sessions/086-race.md) | — | todo |  |  |
`);
  return { directory, file, tracker, claims, audit };
}

function writeRaceHelpers(directory) {
  const claimModule = path.resolve("scripts/plan-claim.mjs");
  const assignModule = path.resolve("scripts/plan-assign.mjs");
  const checkModule = path.resolve("scripts/check-plan.mjs");
  const claimHelper = path.join(directory, "claim-helper.mjs");
  const assignHelper = path.join(directory, "assign-helper.mjs");
  writeFileSync(claimHelper, `import { claimTask, assignmentGuard } from ${JSON.stringify(claimModule)};
const [directory, id, owner, runner, plan, hold] = process.argv.slice(2);
const result = claimTask({
  directory, id: Number(id), owner, runner,
  worktree: "/repo", branch: "main", head: "test",
  planFile: plan, holdMs: Number(hold),
  validate: () => assignmentGuard(Number(id), runner, { planFile: plan })?.() ?? null,
});
process.stdout.write(JSON.stringify(result));
`);
  writeFileSync(assignHelper, `import { readFileSync } from "node:fs";
import { performAssignmentChange } from ${JSON.stringify(assignModule)};
import { loadModelGroups } from ${JSON.stringify(checkModule)};
const [file, id, group, tracker, audit, hold] = process.argv.slice(2);
const groups = loadModelGroups({ backlogText: readFileSync(file, "utf8") });
const result = performAssignmentChange({
  file, id: Number(id), assignment: { policy: "groups", groups: [group] },
  groups, claims: [], reloadClaims: true, tracker, audit, holdMs: Number(hold),
});
process.stdout.write(JSON.stringify(result));
`);
  return { claimHelper, assignHelper };
}

function spawnHelper(script, args, env) {
  const child = spawn("node", [script, ...args], {
    cwd: path.resolve("."),
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  const done = new Promise((resolve) => {
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
  return { child, done };
}

async function waitForLock(lock, pid) {
  const deadline = Date.now() + 3_000;
  while (Date.now() < deadline) {
    try {
      if (JSON.parse(readFileSync(lock, "utf8")).pid === pid) return;
    } catch {
      // The lock is being created or replaced.
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error(`lock ${lock} was not acquired by ${pid}`);
}

describe("plan claims", () => {
  it("prevents a second owner from claiming the same task", () => {
    const directory = claimsDir();

    expect(claim(directory).ok).toBe(true);
    const second = claim(directory, { owner: "agent-b", now: T0 + MINUTE });

    expect(second.ok).toBe(false);
    expect(second.reason).toContain("actively claimed by agent-a");
    expect(readClaim(directory, 86).owner).toBe("agent-a");
  });

  it("lets the same owner refresh its claim and keeps the original creation time", () => {
    const directory = claimsDir();
    const first = claim(directory).claim;

    const refreshed = claim(directory, { now: T0 + 30 * MINUTE }).claim;

    expect(refreshed.createdAt).toBe(first.createdAt);
    expect(refreshed.heartbeatAt).toBe(new Date(T0 + 30 * MINUTE).toISOString());
    expect(listClaims(directory, T0 + 30 * MINUTE)[0].state).toBe("active");
  });

  it("detects stale claims and requires an explicit takeover", () => {
    const directory = claimsDir();
    const first = claim(directory).claim;
    const later = T0 + 121 * MINUTE;

    expect(claimState(first, later)).toBe("stale");

    const refused = claim(directory, { owner: "agent-b", now: later });
    expect(refused.ok).toBe(false);
    expect(refused.reason).toContain("stale claim by agent-a");
    expect(refused.reason).toContain("--takeover");

    const taken = claim(directory, { owner: "agent-b", now: later, takeover: true });
    expect(taken.ok).toBe(true);
    expect(taken.claim.owner).toBe("agent-b");
    expect(taken.claim.createdAt).not.toBe(first.createdAt);
  });

  it("refreshes only the owner's own claim", () => {
    const directory = claimsDir();
    claim(directory);

    expect(heartbeatTask({ directory, id: 86, owner: "agent-b", now: T0 + MINUTE }).ok).toBe(false);
    const refreshed = heartbeatTask({ directory, id: 86, owner: "agent-a", now: T0 + 10 * MINUTE });
    expect(refreshed.ok).toBe(true);
    expect(refreshed.claim.heartbeatAt).toBe(new Date(T0 + 10 * MINUTE).toISOString());
  });

  it("releases only the owner's own claim", () => {
    const directory = claimsDir();
    claim(directory);

    const refused = releaseTask({ directory, id: 86, owner: "agent-b" });
    expect(refused.ok).toBe(false);
    expect(refused.reason).toContain("only that owner can release it");
    expect(readClaim(directory, 86)).not.toBeNull();

    expect(releaseTask({ directory, id: 86, owner: "agent-a" }).ok).toBe(true);
    expect(readClaim(directory, 86)).toBeNull();
    expect(releaseTask({ directory, id: 86, owner: "agent-a" }).reason).toBe("task 86 has no claim");
  });

  it("blocks a claim while another claim operation holds the lock, then clears a stale lock", () => {
    const directory = claimsDir();
    mkdirSync(directory, { recursive: true });
    const lock = path.join(directory, "86.lock");
    writeFileSync(lock, "");

    const blocked = claim(directory);
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toContain("in progress");

    const old = new Date(Date.now() - 60_000);
    utimesSync(lock, old, old);
    expect(claim(directory).ok).toBe(true);
  });

  it("does not recover a claim lock held by a live process", () => {
    const directory = claimsDir();
    mkdirSync(directory, { recursive: true });
    const lock = path.join(directory, "86.lock");
    writeFileSync(lock, JSON.stringify({
      token: "live-owner",
      pid: process.pid,
      hostname: os.hostname(),
      acquiredAt: new Date().toISOString(),
    }));
    const old = new Date(Date.now() - 60_000);
    utimesSync(lock, old, old);

    const blocked = claim(directory);
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toContain("in progress");
    expect(existsSync(lock)).toBe(true);
    unlinkSync(lock);
  });

  it("records documented and command baseline failures", () => {
    expect(documentedBaselineFailures(
      "  - Known pre-existing failures: “Los Angeles day and time” in EntityPages.test.tsx.",
    )).toEqual(["“Los Angeles day and time” in EntityPages.test.tsx."]);
    expect(documentedBaselineFailures("no baseline recorded")).toEqual([]);

    const checks = runBaselineChecks(["npm run check:docs", "npx vitest run broken.test.ts"], {
      exec: (command) => ({
        exitCode: command.includes("broken") ? 3 : 0,
        output: command.includes("broken") ? "3 failed, 1 passed" : "Documentation checks passed.",
      }),
    });
    expect(checks).toEqual([
      { command: "npm run check:docs", exitCode: 0, outputTail: "Documentation checks passed." },
      { command: "npx vitest run broken.test.ts", exitCode: 3, outputTail: "3 failed, 1 passed" },
    ]);

    const directory = claimsDir();
    const claimed = claim(directory, {
      baseline: { documented: ["known ICU date failure"], checks },
    });
    expect(claimed.claim.baseline.documented).toEqual(["known ICU date failure"]);
    expect(claimed.claim.baseline.checks[1].exitCode).toBe(3);
  });

  it("records uncommitted changes without touching them", () => {
    expect(collectUncommitted(" M src/a.ts\n?? notes.md\nR  old.ts -> new.ts\n")).toEqual([
      { status: "M", path: "src/a.ts" },
      { status: "??", path: "notes.md" },
      { status: "R", path: "old.ts -> new.ts" },
    ]);

    const worktree = mkdtempSync(path.join(os.tmpdir(), "plan-worktree-"));
    temporary.push(worktree);
    const otherSession = path.join(worktree, "other-session.ts");
    writeFileSync(otherSession, "export const work = 'in progress';\n");

    const directory = claimsDir();
    const claimed = claim(directory, {
      worktree,
      uncommitted: collectUncommitted(" M other-session.ts\n"),
    });

    expect(claimed.claim.uncommitted).toEqual([{ status: "M", path: "other-session.ts" }]);
    expect(readFileSync(otherSession, "utf8")).toBe("export const work = 'in progress';\n");
    releaseTask({ directory, id: 86, owner: "agent-a" });
    expect(existsSync(otherSession)).toBe(true);
    expect(readFileSync(otherSession, "utf8")).toBe("export const work = 'in progress';\n");
  });

  it("refuses a claim whose runner does not match the recorded reservation", () => {
    const directory = claimsDir();
    const planFile = path.join(claimsDir(), "backlog.yaml");
    writeFileSync(planFile, `version: 1
tasks:
  - id: 86
    title: "Reserved"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-reserved.md"
    needs: []
    requested_model: "Sol"
`);

    const refused = claim(directory, {
      runner: "OpenCode",
      validate: assignmentGuard(86, "OpenCode", { planFile }),
    });
    expect(refused.ok).toBe(false);
    expect(refused.reason)
      .toBe("reserved for Sol; runner OpenCode is not allowed (allowed: openai/gpt-6.2-sol)");
    expect(readClaim(directory, 86)).toBeNull();

    const allowed = claim(directory, {
      runner: "Sol",
      validate: assignmentGuard(86, "Sol", { planFile }),
    });
    expect(allowed.ok).toBe(true);
    expect(readClaim(directory, 86).runner).toBe("Sol");
  });

  it("resolves group membership at claim time and never falls back", () => {
    const directory = claimsDir();
    const planFile = path.join(claimsDir(), "backlog.yaml");
    writeFileSync(planFile, `version: 1
tasks:
  - id: 86
    title: "Grouped"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-grouped.md"
    needs: []
    requested_model_groups: ["complex-engineering"]
`);
    const groups = new Map([["complex-engineering", ["anthropic/claude-opus-5-5"]]]);

    const refused = claim(directory, {
      runner: "openai/gpt-6.2-sol",
      validate: assignmentGuard(86, "openai/gpt-6.2-sol", { planFile, groups }),
    });
    expect(refused.ok).toBe(false);
    expect(refused.reason).toContain("runner openai/gpt-6.2-sol is not allowed");
    expect(refused.reason).toContain("allowed: anthropic/claude-opus-5-5");
    expect(readClaim(directory, 86)).toBeNull();

    expect(claim(directory, {
      runner: "anthropic/claude-opus-5-5",
      validate: assignmentGuard(86, "anthropic/claude-opus-5-5", { planFile, groups }),
    }).ok).toBe(true);
  });

  it("rejects unknown runners before claiming and accepts the Sol alias", () => {
    const directory = claimsDir();
    const planFile = path.join(claimsDir(), "backlog.yaml");
    writeFileSync(planFile, `version: 1
tasks:
  - id: 86
    title: "Reserved"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-reserved.md"
    needs: []
    requested_model: "Sol"
`);
    const claims = path.join(directory, "claims");
    const env = { ...process.env, SALSA_PLAN_BACKLOG: planFile, SALSA_PLAN_CLAIMS_DIR: claims };
    const exec = (args) => {
      try {
        return {
          status: 0,
          output: execFileSync("node", ["scripts/plan-claim.mjs", ...args], {
            cwd: path.resolve("."), env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
          }),
        };
      } catch (error) {
        return { status: error.status, output: `${error.stdout ?? ""}${error.stderr ?? ""}` };
      }
    };

    const unknown = exec(["claim", "86", "--owner", "agent-a", "--runner", "gpt-6.2-sol"]);
    expect(unknown.status).toBe(1);
    expect(unknown.output).toContain("not provider-qualified");
    expect(listClaims(claims)).toHaveLength(0);

    const alias = exec(["claim", "86", "--owner", "agent-a", "--runner", "Sol"]);
    expect(alias.status).toBe(0);
    expect(listClaims(claims).filter((claim) => claim.state === "active")).toHaveLength(1);
  });

  it("rejects a runner selected before the assignment changed", () => {
    const directory = claimsDir();
    const planFile = path.join(claimsDir(), "backlog.yaml");
    const plan = (model) => `version: 1
tasks:
  - id: 86
    title: "Reserved"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-reserved.md"
    needs: []
    requested_model: "${model}"
`;
    writeFileSync(planFile, plan("Sol"));

    // A selection made while 86 allowed Sol goes stale when the reservation moves.
    const staleRunner = "Sol";
    writeFileSync(planFile, plan("anthropic/claude-opus-5-5"));

    const refused = claim(directory, {
      runner: staleRunner,
      validate: assignmentGuard(86, staleRunner, { planFile }),
    });
    expect(refused.ok).toBe(false);
    expect(refused.reason).toContain("runner Sol is not allowed");
    expect(refused.reason).toContain("anthropic/claude-opus-5-5");
    expect(readClaim(directory, 86)).toBeNull();

    const missing = claim(directory, {
      runner: null,
      validate: assignmentGuard(86, null, { planFile }),
    });
    expect(missing.ok).toBe(false);
    expect(missing.reason).toContain("pass --runner <model>");
    expect(readClaim(directory, 86)).toBeNull();
  });

  it("runs an approved group from assignment through claim", () => {
    const directory = claimsDir();
    const planFile = path.join(directory, "backlog.yaml");
    const claims = path.join(directory, "claims");
    const audit = path.join(directory, "assignments.log");
    writeFileSync(planFile, `version: 1
tasks:
  - id: 86
    title: "Grouped"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-grouped.md"
    needs: []
`);
    const env = {
      ...process.env,
      SALSA_PLAN_BACKLOG: planFile,
      SALSA_PLAN_CLAIMS_DIR: claims,
      SALSA_PLAN_AUDIT: audit,
    };
    const exec = (script, args) => {
      try {
        return {
          status: 0,
          output: execFileSync("node", [script, ...args], {
            cwd: path.resolve("."), env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
          }),
        };
      } catch (error) {
        return { status: error.status, output: `${error.stdout ?? ""}${error.stderr ?? ""}` };
      }
    };

    const assigned = exec("scripts/plan-assign.mjs", ["assign", "86", "--group", "design", "--json"]);
    expect(assigned.status).toBe(0);
    expect(JSON.parse(assigned.output).after).toEqual({ requested_model_groups: ["design"] });

    const allowed = exec("scripts/plan-claim.mjs", [
      "claim", "86", "--owner", "agent-a", "--runner", "openai/gpt-6.2-astra",
    ]);
    expect(allowed.status).toBe(0);
    expect(listClaims(claims)[0].runner).toBe("openai/gpt-6.2-astra");

    exec("scripts/plan-claim.mjs", ["release", "86", "--owner", "agent-a"]);
    const refused = exec("scripts/plan-claim.mjs", [
      "claim", "86", "--owner", "agent-a", "--runner", "openai/gpt-6.2-sol",
    ]);
    expect(refused.status).toBe(1);
    expect(refused.output).toContain("runner openai/gpt-6.2-sol is not allowed");
    expect(readClaim(claims, 86)).toBeNull();
  });

  it("allows owner-choice claims and keeps a missing plan unrestricted", () => {
    expect(assignmentGuard(86, "Sol", { planFile: "/nonexistent/backlog.yaml" })).toBeNull();

    const planFile = path.join(claimsDir(), "backlog.yaml");
    writeFileSync(planFile, `version: 1
tasks:
  - id: 86
    title: "Manual"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-manual.md"
    needs: []
    requested_model: "owner-choice"
`);
    const refused = claim(claimsDir(), {
      runner: "Sol",
      validate: assignmentGuard(86, "Sol", { planFile }),
    });
    expect(refused.ok).toBe(true);
  });

  it("stores claims in the Git common directory unless an override is set", () => {
    expect(claimsDirectory({ cwd: "/repo", env: {}, gitCommonDir: "/repo/.git" }))
      .toBe(path.resolve("/repo/.git/salsa-plan/claims"));
    expect(claimsDirectory({ cwd: "/repo", env: { SALSA_PLAN_CLAIMS_DIR: "/tmp/claims" } }))
      .toBe(path.resolve("/tmp/claims"));
  });

  it("revalidates status after selection", () => {
    const plan = `version: 1
tasks:
  - id: 86
    title: "Status"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-status.md"
    needs: []
`;
    const tracker = `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 86 | S | [Status](sessions/086-status.md) | — | todo |  |  |
`;
    const workspace = eligibilityWorkspace({ plan, tracker });
    expect(selectFrom(plan, tracker, new Set(["terminal"])).task.id).toBe(86);

    const changedPlan = plan.replace('status: "todo"', 'status: "blocked"');
    const changedTracker = tracker.replace("| todo |", "| blocked |");
    writeFileSync(workspace.file, changedPlan);
    writeFileSync(workspace.tracker, changedTracker);

    const guard = claimEligibilityGuard(86, "openai/gpt-6.2-sol", {
      planFile: workspace.file,
      capabilities: new Set(["terminal"]),
    });
    expect(guard()).toBe('status is "blocked"');
  });

  it("revalidates dependencies after selection", () => {
    const plan = `version: 1
tasks:
  - id: 86
    title: "Dependency"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-dependency.md"
    needs: []
  - id: 90
    title: "Prerequisite"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/090-prerequisite.md"
    needs: []
`;
    const tracker = `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 86 | S | [Dependency](sessions/086-dependency.md) | — | todo |  |  |
| 90 | S | [Prerequisite](sessions/090-prerequisite.md) | — | todo |  |  |
`;
    const workspace = eligibilityWorkspace({ plan, tracker });
    expect(selectFrom(plan, tracker, new Set(["terminal"])).task.id).toBe(86);

    writeFileSync(workspace.file, plan.replace('    needs: []\n  - id: 90', '    needs: [90]\n  - id: 90'));

    const guard = claimEligibilityGuard(86, "openai/gpt-6.2-sol", {
      planFile: workspace.file,
      capabilities: new Set(["terminal"]),
    });
    expect(guard()).toContain('prerequisite 90 tracker status is "todo", not "done"');
  });

  it("revalidates required capabilities after selection", () => {
    const plan = `version: 1
tasks:
  - id: 86
    title: "Capabilities"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-capabilities.md"
    needs: []
`;
    const tracker = `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 86 | S | [Capabilities](sessions/086-capabilities.md) | — | todo |  |  |
`;
    const workspace = eligibilityWorkspace({ plan, tracker });
    expect(selectFrom(plan, tracker, new Set(["terminal"])).task.id).toBe(86);

    writeFileSync(workspace.file, plan.replace('    needs: []', '    needs: []\n    capabilities: [database]'));

    const guard = claimEligibilityGuard(86, "openai/gpt-6.2-sol", {
      planFile: workspace.file,
      capabilities: new Set(["terminal"]),
    });
    expect(guard()).toBe("missing capabilities: database");
    expect(claimEligibilityGuard(86, "openai/gpt-6.2-sol", {
      planFile: workspace.file,
    })()).toBe("missing capabilities: database");
  });

  it("revalidates assignment after selection", () => {
    const plan = `version: 1
tasks:
  - id: 86
    title: "Assignment"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-assignment.md"
    needs: []
`;
    const tracker = `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 86 | S | [Assignment](sessions/086-assignment.md) | — | todo |  |  |
`;
    const workspace = eligibilityWorkspace({ plan, tracker });
    expect(selectFrom(plan, tracker, new Set(["terminal"])).task.id).toBe(86);

    writeFileSync(workspace.file, plan.replace(
      '    needs: []',
      '    needs: []\n    requested_model: "anthropic/claude-opus-5-5"',
    ));

    const guard = claimEligibilityGuard(86, "openai/gpt-6.2-sol", {
      planFile: workspace.file,
      capabilities: new Set(["terminal"]),
    });
    expect(guard()).toContain("runner openai/gpt-6.2-sol is not assigned");
  });

  it("revalidates execution mode after selection", () => {
    const plan = `version: 1
tasks:
  - id: 86
    title: "Execution"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-execution.md"
    needs: []
`;
    const tracker = `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 86 | S | [Execution](sessions/086-execution.md) | — | todo |  |  |
`;
    const workspace = eligibilityWorkspace({ plan, tracker });
    expect(selectFrom(plan, tracker, new Set(["terminal"])).task.id).toBe(86);

    const playbook = path.join(workspace.directory, "sessions", "086-execution.md");
    mkdirSync(path.dirname(playbook), { recursive: true });
    writeFileSync(playbook, "# Session 86: Execution\n\n## Handoff\n- Files: src/example.ts\n");

    const guard = claimEligibilityGuard(86, "openai/gpt-6.2-sol", {
      planFile: workspace.file,
      capabilities: new Set(["terminal"]),
    });
    expect(guard()).toBeNull();
  });

  it("enforces capabilities through the claim CLI", () => {
    const plan = `version: 1
tasks:
  - id: 86
    title: "Capability CLI"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-capability-cli.md"
    needs: []
    capabilities: [database]
`;
    const tracker = `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 86 | S | [Capability CLI](sessions/086-capability-cli.md) | — | todo |  |  |
`;
    const workspace = eligibilityWorkspace({ plan, tracker });
    const claims = path.join(workspace.directory, "claims");
    const env = {
      ...process.env,
      SALSA_PLAN_BACKLOG: workspace.file,
      SALSA_PLAN_CLAIMS_DIR: claims,
    };
    const exec = (args) => {
      try {
        return {
          status: 0,
          output: execFileSync("node", ["scripts/plan-claim.mjs", ...args], {
            cwd: path.resolve("."), env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
          }),
        };
      } catch (error) {
        return { status: error.status, output: `${error.stdout ?? ""}${error.stderr ?? ""}` };
      }
    };

    const undeclared = exec([
      "claim", "86", "--owner", "agent-a", "--runner", "openai/gpt-6.2-sol",
    ]);
    expect(undeclared.status).toBe(1);
    expect(undeclared.output).toContain("missing capabilities: database");

    const refused = exec([
      "claim", "86", "--owner", "agent-a", "--runner", "openai/gpt-6.2-sol",
      "--capabilities", "terminal",
    ]);
    expect(refused.status).toBe(1);
    expect(refused.output).toContain("missing capabilities: database");

    const allowed = exec([
      "claim", "86", "--owner", "agent-a", "--runner", "openai/gpt-6.2-sol",
      "--capabilities", "database",
    ]);
    expect(allowed.status).toBe(0);
    expect(readClaim(claims, 86).runner).toBe("openai/gpt-6.2-sol");
  });

  it("refuses a parked tracker row at claim time", () => {
    const plan = `version: 1
tasks:
  - id: 86
    title: "Parked"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/086-parked.md"
    needs: []
`;
    const tracker = `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 86 | S | [Parked](sessions/086-parked.md) | — | parked |  |  |
`;
    const workspace = eligibilityWorkspace({ plan, tracker });

    const guard = claimEligibilityGuard(86, "openai/gpt-6.2-sol", {
      planFile: workspace.file,
      capabilities: new Set(["terminal"]),
    });
    expect(guard()).toBe('tracker status is "parked"');
  });

  it("serializes a claim before an assignment update", async () => {
    const workspace = raceWorkspace();
    const helpers = writeRaceHelpers(workspace.directory);
    const env = {
      SALSA_PLAN_CLAIMS_DIR: workspace.claims,
      SALSA_PLAN_AUDIT: workspace.audit,
    };

    const claimRun = spawnHelper(helpers.claimHelper, [
      workspace.claims, "86", "agent-a", "openai/gpt-6.2-sol", workspace.file, "500",
    ], env);
    await waitForLock(`${workspace.file}.lock`, claimRun.child.pid);
    const assignRun = spawnHelper(helpers.assignHelper, [
      workspace.file, "86", "complex-engineering", workspace.tracker, workspace.audit, "0",
    ], env);

    const [claimResult, assignResult] = await Promise.all([claimRun.done, assignRun.done]);
    expect(claimResult.status).toBe(0);
    expect(JSON.parse(claimResult.stdout)).toMatchObject({
      ok: true,
      claim: { runner: "openai/gpt-6.2-sol" },
    });
    expect(assignResult.status).toBe(0);
    const assignment = JSON.parse(assignResult.stdout);
    expect(assignment.ok).toBe(false);
    expect(assignment.reason).toContain("actively claimed by agent-a");
    expect(readClaim(workspace.claims, 86).owner).toBe("agent-a");
  });

  it("serializes an assignment update before a claim", async () => {
    const workspace = raceWorkspace();
    const helpers = writeRaceHelpers(workspace.directory);
    const env = {
      SALSA_PLAN_CLAIMS_DIR: workspace.claims,
      SALSA_PLAN_AUDIT: workspace.audit,
    };

    const assignRun = spawnHelper(helpers.assignHelper, [
      workspace.file, "86", "complex-engineering", workspace.tracker, workspace.audit, "500",
    ], env);
    await waitForLock(`${workspace.file}.lock`, assignRun.child.pid);
    const claimRun = spawnHelper(helpers.claimHelper, [
      workspace.claims, "86", "agent-a", "anthropic/claude-sonnet-5-5", workspace.file, "0",
    ], env);

    const [assignResult, claimResult] = await Promise.all([assignRun.done, claimRun.done]);
    expect(assignResult.status).toBe(0);
    expect(JSON.parse(assignResult.stdout)).toMatchObject({
      ok: true,
      after: { requested_model_groups: ["complex-engineering"] },
    });
    expect(claimResult.status).toBe(0);
    const claimResultBody = JSON.parse(claimResult.stdout);
    expect(claimResultBody.ok).toBe(false);
    expect(claimResultBody.reason).toContain("runner anthropic/claude-sonnet-5-5 is not allowed");
    expect(readClaim(workspace.claims, 86)).toBeNull();
  });
});
