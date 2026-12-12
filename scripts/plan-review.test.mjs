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
import { planOwnerAction, reviewEvidence, releaseReviewClaim } from "./plan-owner.mjs";
import { claimTask, listClaims } from "./plan-claim.mjs";
import { evaluateTask, parseBacklog, parseTracker } from "./check-plan.mjs";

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
  aliases: {
    Sol: "openai/gpt-6.2-sol",
    Sonnet: "anthropic/claude-sonnet-5-5",
  },
  groups: {
    design: ["openai/gpt-6.2-astra", "openai/gpt-6.2-sol"],
    economy: ["opencode/deepseek-v4.1-flash-free", "anthropic/claude-sonnet-5-5"],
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

function ownerFixture({ legacy = false, status = "in review" } = {}) {
  const { directory, planDirectory, file } = workspace();
  const claims = path.join(directory, "claims");
  const audit = path.join(directory, "audit");
  const findings = path.join(directory, "Findings.md");
  const tracker = path.join(planDirectory, "phases.md");
  const playbook = path.join(planDirectory, "sessions/012-second.md");
  const evidence = `# Session 12

- **Done when:** The integration and privacy tests both pass.
- **Mandatory checks:** integration, privacy

## Handoff

- Files: implementation.
- Date: 2026-12-10.
- Working tree verified.
- Checks: \`npm run check:plan\` passed.
- Check integration: passed — integration test green.
- Check privacy: passed — privacy test green.
- Limitations: none.
`;
  const trackerText = legacy
    ? "| 12 | S | [Second Alpha](sessions/012-second.md) | — |\n"
    : `| 12 | S | [Second Alpha](sessions/012-second.md) | — | ${status} | Sol |  |\n`;
  const text = FIXTURE.slice(0, FIXTURE.indexOf("  - id: 11"))
    + FIXTURE.slice(FIXTURE.indexOf("  - id: 12")).replace('status: "todo"', `status: "${status}"`);
  writeFileSync(file, text);
  writeFileSync(tracker, trackerText);
  writeFileSync(findings, "## 2026-12-10 — Session 12 closeout\n");
  writeFileSync(playbook, evidence);
  const options = { file, id: 12, tracker, directory: claims, audit, owner: "operator", findings };
  const snapshot = () => ({ backlog: readFileSync(file, "utf8"), tracker: readFileSync(tracker, "utf8") });
  const apply = (action, extra) => planOwnerAction({ ...options, action, expectedSnapshot: snapshot(), ...extra });
  return { options, snapshot, apply, evidence, playbook, audit, claims };
}

describe("owner actions", () => {
  it("keeps execution approval and holds independent", () => {
    const { options, snapshot, apply, audit } = ownerFixture({ status: "todo" });
    writeFileSync(options.file, `${snapshot().backlog}    execution_approval: "pending"\n`);
    const task = () => parseBacklog(snapshot().backlog, [])[0];
    expect(apply("hold").ok).toBe(true);
    expect(apply("unhold").ok).toBe(true);
    expect(task().execution_approval).toBe("pending");
    expect(evaluateTask(task(), () => null, { runner: "Sol" }).eligible).toBe(true);
    expect(apply("approve-execution").ok).toBe(true);
    expect(task()).toMatchObject({ execution_approval: "approved", status: "todo", requested_model: "Sol" });
    expect(readFileSync(audit, "utf8").trim().split("\n").map(JSON.parse).map(({ command }) => command))
      .toEqual(["hold", "unhold", "approve-execution"]);
  });

  it("reuses owner model restrictions without clearing a hold", () => {
    const { options, apply, snapshot } = ownerFixture({ status: "todo" });
    expect(apply("hold").ok).toBe(true);
    expect(performAssignmentChange({ ...options, groups: GROUPS, assignment: { policy: "manual" } }).ok).toBe(true);
    expect(parseBacklog(snapshot().backlog, [])[0]).toMatchObject({ requested_model: "owner-choice", execution_hold: "held" });
    expect(performAssignmentChange({ ...options, assignment: { policy: "none" } }).ok).toBe(true);
    expect(parseBacklog(snapshot().backlog, [])[0]).toMatchObject({ execution_hold: "held" });
    expect(parseTracker(snapshot().tracker).rows.get(12).cells.at(-2)).toBe("");
  });

  it("supports claims inspection and owned release", () => {
    const { options, claims, audit } = ownerFixture();
    const now = Date.now();
    claimTask({ directory: claims, id: 12, owner: "operator", now });
    claimTask({ directory: claims, id: 89, owner: "other", now: now - 7200001 });
    const listed = listClaims(claims, now);
    expect(listed.map(({ sessionId, state }) => [sessionId, state])).toEqual([[12, "active"], [89, "stale"]]);
    expect(releaseReviewClaim({ ...options, claim: listed[0] }).ok).toBe(true);
    expect(listClaims(claims).map(({ sessionId }) => sessionId)).toEqual([89]);
    expect(JSON.parse(readFileSync(audit, "utf8"))).toMatchObject({ command: "release-claim", owner: "operator", taskId: 12 });
  });

  it("rejects foreign or replaced claims", () => {
    const { options, claims, audit } = ownerFixture();
    const now = Date.now();
    for (const delta of [7200001, 0]) {
      claimTask({ directory: claims, id: 12, owner: "other", now: now - delta });
      expect(releaseReviewClaim({ ...options, claim: listClaims(claims)[0] }).ok).toBe(false);
    }
    claimTask({ directory: claims, id: 13, owner: "operator", now: now - 7200001 });
    const stale = listClaims(claims).find(({ sessionId }) => sessionId === 13);
    claimTask({ directory: claims, id: 13, owner: "operator", now });
    expect(releaseReviewClaim({ ...options, claim: stale }).ok).toBe(false);
    expect(listClaims(claims)).toHaveLength(2);
    expect(existsSync(audit)).toBe(false);
  });


  it("lets the claiming agent complete verified work and audits the action", () => {
    const { options, snapshot, claims, audit } = ownerFixture();
    const claim = claimTask({ directory: claims, id: 12, owner: "operator", runner: "Sol" }).claim;
    const task = parseBacklog(snapshot().backlog, [])[0];
    const expectedEvidence = reviewEvidence({ ...options, task }).snapshot;
    const result = planOwnerAction({ ...options, action: "agent-complete", runner: "Sol",
      groups: GROUPS, expectedClaim: claim, expectedEvidence, expectedSnapshot: snapshot() });
    expect(result.ok).toBe(true);
    expect(parseBacklog(snapshot().backlog, [])).toEqual([]);
    expect(parseTracker(snapshot().tracker).rows.get(12).status).toBe("done");
    expect(JSON.parse(readFileSync(audit, "utf8"))).toMatchObject({ command: "agent-complete", owner: "operator" });
  });

  it("completes a todo task only when implementation and mandatory evidence are recorded", () => {
    const { options, snapshot, claims, playbook, evidence } = ownerFixture({ status: "todo" });
    const claim = claimTask({ directory: claims, id: 12, owner: "operator", runner: "Sol" }).claim;
    const complete = () => {
      const task = parseBacklog(snapshot().backlog, [])[0];
      return planOwnerAction({ ...options, action: "agent-complete", runner: "Sol", groups: GROUPS,
        expectedClaim: claim, expectedEvidence: reviewEvidence({ ...options, task }).snapshot,
        expectedSnapshot: snapshot() });
    };
    writeFileSync(playbook, evidence.replace("- Files: implementation.\n", ""));
    expect(complete().ok).toBe(false);
    writeFileSync(playbook, evidence);
    expect(complete().ok).toBe(true);
    expect(parseTracker(snapshot().tracker).rows.get(12).status).toBe("done");
  });

  it("refuses agent completion for foreign, stale, replaced, or disallowed claims", () => {
    const { options, snapshot, claims } = ownerFixture();
    const initial = snapshot();
    const expectedEvidence = reviewEvidence({ ...options, task: parseBacklog(initial.backlog, [])[0] }).snapshot;
    const claim = claimTask({ directory: claims, id: 12, owner: "other", runner: "Sol" }).claim;
    const apply = (extra) => planOwnerAction({ ...options, action: "agent-complete", runner: "Sol",
      groups: GROUPS, expectedClaim: claim, expectedEvidence, expectedSnapshot: initial, ...extra });
    expect(apply({}).ok).toBe(false);
    expect(apply({ owner: "other", runner: "Sonnet" }).ok).toBe(false);
    expect(apply({ owner: "other", expectedClaim: { ...claim, heartbeatAt: "old" } }).ok).toBe(false);
    writeFileSync(path.join(claims, "12.json"), JSON.stringify({ ...claim, heartbeatAt: "2000-01-01T00:00:00Z" }));
    expect(apply({ owner: "other" }).ok).toBe(false);
    expect(snapshot()).toEqual(initial);
  });

  it("never completes agent work with missing mandatory evidence or a hold", () => {
    const { options, snapshot, claims, playbook, evidence } = ownerFixture();
    const claim = claimTask({ directory: claims, id: 12, owner: "operator", runner: "Sol" }).claim;
    writeFileSync(playbook, evidence.replace(/^- Check privacy:.*$/m, ""));
    const complete = () => planOwnerAction({ ...options, action: "agent-complete", runner: "Sol", groups: GROUPS,
      expectedClaim: claim, expectedEvidence: reviewEvidence({
        ...options, task: parseBacklog(snapshot().backlog, [])[0],
      }).snapshot, expectedSnapshot: snapshot() });
    expect(complete().ok).toBe(false);
    writeFileSync(playbook, evidence);
    writeFileSync(options.file, `${snapshot().backlog}    execution_hold: "held"\n`);
    expect(complete().ok).toBe(false);
  });

  it("allows unrestricted work without a runner", () => {
    const { options, snapshot, claims } = ownerFixture();
    writeFileSync(options.file, snapshot().backlog.replace('    requested_model: "Sol"\n', ""));
    const claim = claimTask({ directory: claims, id: 12, owner: "operator" }).claim;
    const task = parseBacklog(snapshot().backlog, [])[0];
    const expectedEvidence = reviewEvidence({ ...options, task }).snapshot;
    expect(planOwnerAction({ ...options, action: "agent-complete", groups: GROUPS, expectedClaim: claim,
      expectedEvidence, expectedSnapshot: snapshot() }).ok).toBe(true);
  });

  it("refuses changed evidence and unmet prerequisites for the claiming agent", () => {
    const { options, snapshot, claims, playbook, evidence } = ownerFixture();
    const claim = claimTask({ directory: claims, id: 12, owner: "operator", runner: "Sol" }).claim;
    const task = parseBacklog(snapshot().backlog, [])[0];
    const expectedEvidence = reviewEvidence({ ...options, task }).snapshot;
    writeFileSync(playbook, `${evidence}\nChanged after preview.\n`);
    const complete = (expected) => planOwnerAction({ ...options, action: "agent-complete",
      runner: "Sol", groups: GROUPS, expectedClaim: claim, expectedEvidence: expected,
      expectedSnapshot: snapshot() });
    expect(complete(expectedEvidence).ok).toBe(false);
    writeFileSync(options.file, snapshot().backlog.replace("needs: []", "needs: [9]"));
    const current = reviewEvidence({ ...options, task: parseBacklog(snapshot().backlog, [])[0] });
    expect(complete(current.snapshot).reason).toMatch(/prerequisite 9/);
  });

  it("offers a noninteractive completion command that refuses missing evidence", () => {
    const { options, claims, playbook, evidence } = ownerFixture();
    claimTask({ directory: claims, id: 12, owner: "operator", runner: "Sol" });
    writeFileSync(playbook, evidence.replace(/^- Check privacy:.*$/m, ""));
    const result = run(["--complete", "12", "--runner", "Sol", "--json"], {
      SALSA_PLAN_BACKLOG: options.file, SALSA_PLAN_TRACKER: options.tracker,
      SALSA_PLAN_CLAIMS_DIR: claims, SALSA_PLAN_AUDIT: options.audit, SALSA_AGENT_ID: "operator",
    });
    expect(result.status).toBe(1);
    expect(JSON.parse(result.output)).toMatchObject({ command: "complete", taskId: 12, ok: false });
    expect(readFileSync(options.file, "utf8")).toContain('status: "in review"');
  });
  it("records completion with mandatory evidence and retains the handoff", () => {
    const { options, apply, snapshot, evidence, playbook, audit } = ownerFixture();
    const task = parseBacklog(snapshot().backlog, [])[0];
    const presented = reviewEvidence({ ...options, task });
    expect(presented.blockers).toEqual([]);
    expect(apply("complete", { expectedEvidence: presented.snapshot }).ok).toBe(true);
    expect(parseBacklog(snapshot().backlog, [])).toEqual([]);
    expect(parseTracker(snapshot().tracker).rows.get(12).status).toBe("done");
    expect(readFileSync(playbook, "utf8")).toBe(evidence);
    expect(JSON.parse(readFileSync(audit, "utf8"))).toMatchObject({ command: "complete", taskId: 12 });
  });

  it("can request additional work without losing the handoff or assignment", () => {
    const { options, apply, snapshot, playbook, evidence, audit } = ownerFixture();
    expect(apply("request-work", { note: " " }).ok).toBe(false);
    expect(apply("request-work", { note: "Cover mixed accounts" }).ok).toBe(true);
    expect(parseBacklog(snapshot().backlog, [])[0]).toMatchObject({
      status: "in review", requested_model: "Sol", owner_work_request: "Cover mixed accounts",
    });
    expect(readFileSync(playbook, "utf8")).toBe(evidence);
    expect(JSON.parse(readFileSync(audit, "utf8"))).toMatchObject({ command: "request-work" });
    const refreshed = `${evidence}- Addresses owner request: Cover mixed accounts\n`;
    writeFileSync(playbook, refreshed);
    const presented = reviewEvidence({ ...options, task: parseBacklog(snapshot().backlog, [])[0] });
    expect(apply("complete", { expectedEvidence: presented.snapshot }).ok).toBe(true);
  });

  it("rejects incomplete mandatory evidence even if some checks passed", () => {
    const { options, apply, snapshot, playbook, evidence, audit } = ownerFixture();
    const initial = snapshot();
    const humanFixture = ownerFixture();
    const humanTask = parseBacklog(humanFixture.snapshot().backlog, [])[0];
    const humanReview = reviewEvidence({
      ...humanFixture.options,
      task: { ...humanTask, owner_work_request: "choose the retention period" },
    });
    expect(humanReview.record.remediation.kind).toBe("human-input");
    expect(humanReview.record.closureRequirements.some((line) =>
      line.includes("Obtain the required human decision"))).toBe(true);
    for (const candidate of [
      evidence.replace(/^- Check privacy:.*$/m, ""),
      evidence.replace("Check privacy: passed", "Check privacy: failed"),
      evidence.replace("Check privacy: passed", "Check privacy: skipped"),
      evidence.replace("Checks: `npm run check:plan` passed.", "Verification: `npm run check:plan` passed."),
      evidence.replace("Working tree verified.", "Tested commit `1234abc`."),
      evidence.replace("- **Mandatory checks:** integration, privacy\n", ""),
    ]) {
      writeFileSync(playbook, candidate);
      const presented = reviewEvidence({ ...options, task: parseBacklog(initial.backlog, [])[0] });
      expect(presented.blockers.length).toBeGreaterThan(0);
      expect(presented.record.remediation.kind).toBe("technical");
      expect(presented.record.remediation.requirements.length).toBeGreaterThan(0);
      expect(apply("complete", { expectedEvidence: presented.snapshot }).ok).toBe(false);
    }
    expect(snapshot()).toEqual(initial);
    expect(existsSync(audit)).toBe(false);
  });

  it("refuses a cancelled or stale owner mutation", () => {
    const { options, apply, snapshot, claims, audit } = ownerFixture();
    const initial = snapshot();
    expect(apply("hold", { expectedSnapshot: null }).ok).toBe(false);
    expect(apply("hold", { expectedSnapshot: { ...initial, tracker: "" } }).ok).toBe(false);
    claimTask({ directory: claims, id: 12, owner: "other" });
    expect(apply("hold").ok).toBe(false);
    expect(snapshot()).toEqual(initial);
    expect(existsSync(audit)).toBe(false);
    expect(readFileSync(options.file, "utf8")).toBe(initial.backlog);
  });

  it("keeps legacy tracker owner writes paired, including when staging fails", () => {
    const { options, apply, snapshot, audit } = ownerFixture({ legacy: true });
    const initial = snapshot();
    mkdirSync(`${options.tracker}.tmp-${process.pid}`);
    expect(apply("hold").ok).toBe(false);
    expect(snapshot()).toEqual(initial);
    expect(existsSync(audit)).toBe(false);
    rmSync(`${options.tracker}.tmp-${process.pid}`, { recursive: true, force: true });
    expect(apply("hold").ok).toBe(true);
    expect(parseTracker(snapshot().tracker).rows.get(12)).toMatchObject({ status: "in review", statusIndex: 4 });
  });
});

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
      .toContain("bulk assign");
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
