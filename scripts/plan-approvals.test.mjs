import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  APPROVAL_GROUP_KEYS,
  buildApprovalInbox,
  classifyApproval,
  formatApprovalCounts,
  formatView,
  parseBacklog,
} from "./check-plan.mjs";
import {
  approvalIndex,
  approvalReportForPlan,
  evidenceForTask,
  formatApprovalInbox,
  summarizeEvidence,
} from "./plan-approvals.mjs";
import { filterReviewTasks, parseReviewFilters } from "./plan-review.mjs";

const task = (overrides = {}) => ({
  id: 7,
  title: "Sample approval",
  stage: "S",
  status: "todo",
  source: "phases.md",
  playbook: "sessions/007-sample.md",
  needs: [],
  ...overrides,
});

let temporary = [];
afterEach(() => {
  for (const directory of temporary) rmSync(directory, { recursive: true, force: true });
  temporary = [];
});

describe("approval classification", () => {
  it("does not require execution approval for routine pending work", () => {
    expect(classifyApproval(task({ execution_approval: "pending" }))).toBeNull();
    expect(classifyApproval(task({ execution_approval: "approved" }))).toBeNull();
    expect(classifyApproval(task())).toBeNull();
  });

  it("reports holds and blocked tasks as owner decisions", () => {
    expect(classifyApproval(task({ execution_approval: "pending", execution_hold: "held" })))
      .toMatchObject({ group: "decision", eligible: false, blockerKind: "human-input" });
    expect(classifyApproval(task({ status: "blocked" })))
      .toMatchObject({ group: "decision", reason: "the task status is blocked", blockerKind: "human-input" });
    expect(classifyApproval(task({ execution_hold: "held" })).blockerLabel).toBe("human-input blocker");
  });

  it("does not treat owner-choice as an approval requirement", () => {
    expect(classifyApproval(task({ requested_model: "owner-choice" }))).toBeNull();
    expect(classifyApproval(task({ requested_model: "Sol" }))).toBeNull();
  });

  it("never treats missing verification evidence as an owner approval", () => {
    expect(classifyApproval(task({ status: "in review" })))
      .toMatchObject({ group: "evidence" });
    const blocked = classifyApproval(task({ status: "in review" }), {
      evidence: {
        available: true,
        blockers: ["mandatory check unit needs one passing evidence entry"],
        summary: "mandatory checks unit · 0 passing commands · 1 blocker",
      },
    });
    expect(blocked.group).toBe("evidence");
    expect(blocked.blockerKind).toBe("technical");
    expect(blocked.blockerLabel).toBe("technical blocker");
    expect(blocked.action).toMatch(/owner approval cannot replace it/);
    expect(blocked.eligible).toBe(false);
  });

  it("does not put verified technical work in the owner inbox", () => {
    const evidence = { available: true, blockers: [], summary: "mandatory checks unit · 1 passing command" };
    expect(classifyApproval(task({ status: "in review" }), { evidence })).toBeNull();
    expect(classifyApproval(task({ status: "in review" }), {
      evidence, prerequisite: "3 has no tracker completion row",
    })).toBeNull();
  });
});

describe("approval inbox", () => {
  const tasks = [
    task({ id: 1, title: "Authorize", execution_approval: "pending" }),
    task({ id: 2, title: "Accept", status: "in review" }),
    task({ id: 3, title: "Assign", requested_model: "owner-choice" }),
    task({ id: 4, title: "Decide", status: "blocked" }),
    task({ id: 5, title: "Verify", status: "in review" }),
    task({ id: 6, title: "Ordinary" }),
  ];
  const report = buildApprovalInbox(tasks, {
    getBlocker: (id) => (id === 9 ? "is not done" : null),
    evidenceFor: (entry) => (entry.id === 2
      ? { available: true, blockers: [], summary: "mandatory checks unit · 1 passing command" }
      : entry.status === "in review"
        ? { available: true, blockers: ["mandatory check unit needs one passing evidence entry"], summary: "1 blocker" }
        : { available: false, blockers: [], summary: "—" }),
  });

  it("places every open task in at most one group with full detail", () => {
    expect(APPROVAL_GROUP_KEYS).toEqual([
      "authorization", "acceptance", "assignment", "decision", "evidence",
    ]);
    expect(report.counts).toMatchObject({
      authorization: 0, acceptance: 0, assignment: 0, decision: 1, evidence: 1, total: 2,
    });
    expect(report.groups.evidence.map(({ id }) => id)).toEqual([5]);
    expect(Object.values(report.groups).flat().some(({ id }) => id === 6)).toBe(false);
  });

  it("prints session, title, status, reason, action and evidence per group", () => {
    const lines = formatApprovalInbox(report).join("\n");
    for (const label of [
      "Awaiting owner authorization",
      "Awaiting acceptance approval",
      "Awaiting model assignment",
      "Awaiting an owner decision",
      "Blocked by missing verification evidence",
    ]) {
      expect(lines).toContain(label);
    }
    expect(lines).toContain("5 — Verify [in review]");
    expect(lines).toContain("Missing verification evidence is agent work");
    const onlyEvidence = formatApprovalInbox(report, { group: "evidence" }).join("\n");
    expect(onlyEvidence).toContain("5 — Verify");
    expect(onlyEvidence).not.toContain("2 — Accept");
  });

  it("indexes approvals by session id for the interactive review", () => {
    const index = approvalIndex(report);
    expect(index.get(4)).toMatchObject({ group: "decision" });
    expect(index.has(6)).toBe(false);
  });

  it("summarizes recorded evidence and fails closed without a review record", () => {
    expect(summarizeEvidence({
      required: ["unit"],
      record: { results: { successes: ["vitest passed"], failures: [] } },
      blockers: [],
    })).toBe("mandatory checks unit · 1 passing command");
    expect(evidenceForTask({ file: "/tmp/none/backlog.yaml", task: task() }))
      .toEqual({ available: false, blockers: [], summary: "—" });
  });
});

describe("approval filters", () => {
  const entries = [
    { task: task({ id: 1 }), id: 1, title: "Authorize", status: "todo", blockers: [], policy: "any", approval: { group: "authorization" } },
    { task: task({ id: 2 }), id: 2, title: "Accept", status: "in review", blockers: [], policy: "any", approval: { group: "acceptance" } },
    { task: task({ id: 3 }), id: 3, title: "Ordinary", status: "todo", blockers: [], policy: "any", approval: null },
  ];
  const groups = new Map();

  it("parses the approval filter and rejects unknown groups", () => {
    expect(parseReviewFilters("--approvals evidence", groups)).toMatchObject({ approval: "evidence" });
    expect(parseReviewFilters("--approval any", groups)).toMatchObject({ approval: "any" });
    expect(parseReviewFilters("--approvals later", groups).error).toMatch(/must be any or one of/);
    expect(parseReviewFilters("--approvals", groups).error).toMatch(/needs a group/);
  });

  it("narrows review entries by approval group", () => {
    const filters = (text) => parseReviewFilters(text, groups);
    expect(filterReviewTasks(entries, filters("--approvals acceptance"), groups).map(({ id }) => id))
      .toEqual([2]);
    expect(filterReviewTasks(entries, filters("--approvals any"), groups).map(({ id }) => id))
      .toEqual([1, 2]);
  });

  it("shows approval counts in the plan view", () => {
    const counts = { authorization: 1, acceptance: 2, assignment: 0, decision: 1, evidence: 3, total: 7 };
    expect(formatApprovalCounts(counts)).toBe(
      "Approvals: authorization 1 · acceptance 2 · assignment 0 · decision 1 · evidence 3 · total 7",
    );
    expect(formatView([task()], { approvalCounts: counts })).toContain("Approvals: authorization 1");
    expect(formatView([task()], { compact: true, approvalCounts: counts }))
      .toContain("acceptance 2");
  });
});

describe("plan:approvals command", () => {
  const BACKLOG = `version: 1
tasks:
  - id: 21
    title: "Verified review task"
    stage: "S"
    status: "in review"
    source: "phases.md"
    playbook: "sessions/021-review.md"
    needs: []
  - id: 22
    title: "Pending execution task"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/022-pending.md"
    execution_approval: "pending"
    needs: []
`;

  function workspace() {
    const directory = mkdtempSync(path.join(os.tmpdir(), "plan-approvals-"));
    temporary.push(directory);
    const planDirectory = path.join(directory, "plans");
    mkdirSync(path.join(planDirectory, "sessions"), { recursive: true });
    writeFileSync(path.join(planDirectory, "backlog.yaml"), BACKLOG);
    writeFileSync(path.join(planDirectory, "phases.md"),
      "| 21 | S | [Verified review task](sessions/021-review.md) | — | in review |  |  |\n"
      + "| 22 | S | [Pending execution task](sessions/022-pending.md) | — | todo |  |  |\n");
    writeFileSync(path.join(planDirectory, "sessions/021-review.md"),
      "# Session 21: Verified review task\n\n- **Mandatory checks:** unit\n\n## Handoff\n\n"
      + "- Files: scripts/plan-approvals.mjs\n"
      + "- Checks: `npx vitest run scripts/plan-approvals.test.mjs` passed.\n");
    writeFileSync(path.join(planDirectory, "sessions/022-pending.md"),
      "# Session 22: Pending execution task\n");
    return { file: path.join(planDirectory, "backlog.yaml"), planDirectory };
  }

  const run = (args, file) => execFileSync("node", ["scripts/plan-approvals.mjs", ...args], {
    cwd: path.resolve("."),
    encoding: "utf8",
    env: { ...process.env, SALSA_PLAN_BACKLOG: file },
  });

  it("reports the inbox from the canonical records", () => {
    const { file } = workspace();
    const output = run([], file);
    expect(output).toContain("Owner approval inbox");
    expect(output).toContain("21 — Verified review task [in review]");
    expect(output).not.toContain("22 — Pending execution task [todo]");
    expect(output).toMatch(/Blocked by missing verification evidence \(1\)/);
    expect(output).toMatch(/Awaiting owner authorization \(0\)/);
    expect(output).toMatch(/Action: .*verification/);
  });

  it("returns the same groups as JSON and supports one group", () => {
    const { file } = workspace();
    const payload = JSON.parse(run(["--json"], file));
    expect(payload).toMatchObject({ ok: true, command: "approvals" });
    expect(payload.counts).toMatchObject({ authorization: 0, evidence: 1 });
    const groups = Object.fromEntries(payload.groups.map(({ key, items }) => [key, items.map(({ id }) => id)]));
    expect(groups.authorization).toEqual([]);
    expect(groups.evidence).toEqual([21]);
    expect(groups.acceptance).toEqual([]);
    const narrowed = JSON.parse(run(["--json", "--group", "evidence"], file));
    expect(narrowed.groups.filter(({ items }) => items.length).map(({ key }) => key))
      .toEqual(["evidence"]);
  });

  it("classifies the same records through the shared report", () => {
    const { file } = workspace();
    const tasks = parseBacklog(readFileSync(file, "utf8"), []);
    const report = approvalReportForPlan({ file, tasks, getBlocker: () => null });
    expect(report.counts).toMatchObject({ authorization: 0, evidence: 1, acceptance: 0 });
    expect(report.groups.evidence[0].reason).toMatch(/mandatory check unit/);
  });
});
