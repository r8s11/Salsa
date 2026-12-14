import { execFileSync } from "node:child_process";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_MODEL_GROUP_NAMES,
  KNOWN_CAPABILITIES,
  MODEL_GROUPS_FILE,
  BLOCKER_KINDS,
  buildSelectionReport,
  canonicalModelId,
  canonicalizePolicyAssignment,
  claimAssignmentBlocker,
  classifyBlocker,
  evaluateTask,
  filterViewTasks,
  findDependencyCycles,
  formatBlocked,
  formatReady,
  formatView,
  getPrerequisiteBlocker,
  hasHandoffEvidence,
  hasImplementationRecord,
  lifecycleCounts,
  lifecycleOf,
  loadModelGroups,
  matchesModelPolicy,
  matchesReservation,
  mergeModelGroups,
  missingCapabilitiesFor,
  assignmentLabelMatches,
  modelAssignmentTokens,
  modelIdentities,
  modelOwnershipLabel,
  modelResolutionError,
  modelPolicyFor,
  normalizeRunner,
  parseBacklog,
  parseModelGroupRegistry,
  parseModelGroups,
  parseTracker,
  parseViewFilters,
  readModelGroupRegistry,
  searchModels,
  selectNextTask,
  validateDependencies,
  validateTracker,
  validateModelMetadata,
  withArchivedCompletions,
  workModeOf,
} from "./check-plan.mjs";

const task = (id, overrides = {}) => ({
  id,
  status: "todo",
  needs: [],
  ...overrides,
});

it("keeps holds, model, capabilities and dependencies without routine approval gates", () => {
  const candidate = task(86, {
    requested_model: "Sol", capabilities: ["browser"], needs: [12], execution_approval: "pending",
  });
  const ready = { runner: "Sol", capabilities: new Set(["browser"]) };
  expect(evaluateTask(candidate, () => null, ready).eligible).toBe(true);
  const approved = { ...candidate, execution_approval: "approved" };
  expect(evaluateTask({ ...approved, execution_hold: "held" }, () => null, ready).reason).toMatch(/on hold/);
  expect(evaluateTask(approved, () => null, { ...ready, runner: "Astra" }).eligible).toBe(false);
  expect(evaluateTask(approved, () => null, { ...ready, capabilities: new Set() }).reason).toContain("browser");
  expect(evaluateTask(approved, () => "not done", ready).reason).toContain("prerequisite 12");
  expect(evaluateTask(approved, () => null, ready).eligible).toBe(true);
});
it("skips active or stale claims and respects constraints for verification", () => {
  const review = task(1, { status: "in review", needs: [10], capabilities: ["browser"], requested_model: "Sol" });
  const options = { runner: "Sol", capabilities: new Set(["browser"]) };
  expect(evaluateTask(review, () => null, options)).toMatchObject({ eligible: true, lifecycle: "awaiting verification" });
  expect(evaluateTask(review, () => "not done", options).eligible).toBe(false);
  expect(evaluateTask(review, () => null, { ...options, capabilities: new Set() }).eligible).toBe(false);
  expect(evaluateTask(review, () => null, { ...options, runner: "Other" }).eligible).toBe(false);
  expect(evaluateTask(task(3, { status: "in progress" }), () => null, { isImplemented: true }))
    .toMatchObject({ eligible: true, lifecycle: "awaiting verification" });
  expect(evaluateTask(task(3, { status: "in progress" }), () => null).eligible).toBe(false);
  expect(evaluateTask({ ...review, execution_hold: "held" }, () => null, options).eligible).toBe(false);
  const claims = [{ sessionId: 1, owner: "other", state: "active" }];
  expect(selectNextTask([review, task(2)], () => null, { ...options, claims }).task.id).toBe(2);
});

const installedModels = (() => {
  try {
    return execFileSync("opencode", ["models"], { encoding: "utf8" })
      .split(/\r?\n/).filter(Boolean);
  } catch {
    return null;
  }
})();

describe("plan task selector", () => {
  it("preserves backlog order and skips blocked, reserved, and unproven tasks", () => {
    const tasks = [
      task(8, { status: "blocked" }),
      task(4, { requested_model: "Sol" }),
      task(12, { needs: [91] }),
      task(3),
      task(2),
    ];
    const getBlocker = vi.fn((id) => id === 91 ? 'tracker status is "in review", not "done"' : null);

    const result = selectNextTask(tasks, getBlocker);

    expect(result.task.id).toBe(3);
    expect(result.skipped).toMatchObject([
      { id: 8, reason: 'status is "blocked"', lifecycle: "blocked" },
      { id: 4, reason: "reserved for Sol", lifecycle: "pending" },
      { id: 12, reason: 'prerequisite 91 tracker status is "in review", not "done"', lifecycle: "blocked" },
    ]);
    expect(getBlocker).toHaveBeenCalledWith(91);
  });

  it("returns no task when every todo task is reserved or lacks prerequisite evidence", () => {
    const result = selectNextTask([
      task(7, { requested_model: "Sol" }),
      task(6, { needs: [40, 41] }),
      task(5, { status: "blocked" }),
    ], (id) => `session ${id} lacks completion evidence`);

    expect(result.task).toBeNull();
    expect(result.skipped).toMatchObject([
      { id: 7, reason: "reserved for Sol", lifecycle: "pending" },
      { id: 6, reason: "prerequisite 40 session 40 lacks completion evidence; prerequisite 41 session 41 lacks completion evidence", lifecycle: "blocked" },
      { id: 5, reason: 'status is "blocked"', lifecycle: "blocked" },
    ]);
  });

  it("requires a positive Checks or Evidence result in completed prerequisite handoffs", () => {
    expect(hasHandoffEvidence("## Handoff\n- **Checks:** 3 tests passed.\n")).toBe(true);
    expect(hasHandoffEvidence("## Handoff\n- **Evidence:** screenshots captured.\n")).toBe(false);
    expect(hasHandoffEvidence("## Handoff\n- **Checks:** not run; database unavailable.\n")).toBe(false);
    expect(hasHandoffEvidence("## Handoff\n- **Checks:** one test failed.\n")).toBe(false);
  });

  it("requires both a done tracker row and positive linked handoff evidence", () => {
    const tracker = {
      rows: new Map([
        [40, { status: "done", playbook: "sessions/040-example.md" }],
        [41, { status: "in review", playbook: "sessions/041-example.md" }],
      ]),
    };
    const readPlaybook = vi.fn(() => "## Handoff\n- **Checks:** 2 tests passed.\n");

    expect(getPrerequisiteBlocker(40, tracker, readPlaybook)).toBeNull();
    expect(getPrerequisiteBlocker(41, tracker, readPlaybook))
      .toBe('tracker status is "in review", not "done"');
    expect(getPrerequisiteBlocker(42, tracker, readPlaybook))
      .toBe("has no tracker completion row");
    expect(readPlaybook).toHaveBeenCalledTimes(1);
  });
});

// Canonical `needs` lists from backlog.yaml for the regression sessions.
const REGRESSION_NEEDS = {
  79: [69, 72, 77, 78, 157, 162],
  80: [66, 74, 75, 76, 78],
  164: [57, 58, 59, 62, 66, 76, 80, 150],
};

const handoff = "## Handoff\n- **Checks:** 12 tests passed.\n";

const doneTracker = (ids) => ({
  rows: new Map(ids.map((id) => [id, { status: "done", playbook: `sessions/${id}-example.md` }])),
});

describe("plan dependency filtering", () => {
  it("keeps sessions 164, 79 and 80 in backlog order and selects the next eligible task", () => {
    const tasks = [
      task(164, { needs: REGRESSION_NEEDS[164] }),
      task(79, { status: "in review", needs: REGRESSION_NEEDS[79] }),
      task(80, { status: "in review", needs: REGRESSION_NEEDS[80] }),
      task(90),
    ];
    const getBlocker = vi.fn((id) =>
      id === 80 ? 'tracker status is "in review", not "done"' : null);

    const result = selectNextTask(tasks, getBlocker);

    expect(result.task.id).toBe(79);
    expect(result.skipped).toMatchObject([
      { id: 164, reason: 'prerequisite 80 tracker status is "in review", not "done"', lifecycle: "blocked" },
    ]);
  });

  it("keeps session 164 blocked while session 80 is in review, even with evidence", () => {
    const tracker = {
      rows: new Map([
        [80, { status: "in review", playbook: "sessions/080-managed-listings-quickstarts.md" }],
      ]),
    };
    const readPlaybook = vi.fn(() => handoff);

    expect(getPrerequisiteBlocker(80, tracker, readPlaybook))
      .toBe('tracker status is "in review", not "done"');

    const selection = selectNextTask(
      [task(164, { needs: REGRESSION_NEEDS[164] })],
      (id) => getPrerequisiteBlocker(id, tracker, readPlaybook),
    );

    expect(selection.task).toBeNull();
    expect(selection.skipped[0].reason).toContain('prerequisite 80');
  });

  it("selects session 164 only after every canonical prerequisite is done with evidence", () => {
    const tracker = doneTracker([...REGRESSION_NEEDS[164], 80]);
    const selection = selectNextTask(
      [task(164, { needs: REGRESSION_NEEDS[164] })],
      (id) => getPrerequisiteBlocker(id, tracker, () => handoff),
    );

    expect(selection.task.id).toBe(164);
    expect(selection.skipped).toMatchObject([]);
  });

  it("reports unknown prerequisite ids as invalid references", () => {
    const knownIds = new Set([164, ...REGRESSION_NEEDS[164]]);
    const errors = validateDependencies(
      [task(164, { line: 118, needs: [...REGRESSION_NEEDS[164], 900] })],
      knownIds,
    );

    expect(errors).toEqual([
      "backlog.yaml:118: session 164 needs unknown session 900",
    ]);
  });

  it("detects dependency cycles and keeps the self-dependency wording", () => {
    const tasks = [
      task(80, { line: 141, needs: [164] }),
      task(164, { line: 118, needs: [80] }),
      task(79, { line: 134, needs: [79] }),
    ];

    expect(findDependencyCycles(tasks)).toEqual([[80, 164, 80], [79, 79]]);
    expect(validateDependencies(tasks, new Set([79, 80, 164]))).toEqual([
      "backlog.yaml:141: dependency cycle 80 -> 164 -> 80",
      "backlog.yaml:134: session 79 depends on itself",
    ]);
  });
});

describe("plan runner reservations", () => {
  const ready = () => null;
  const reserved134 = () => task(134, { needs: [118], requested_model: "Sol" });

  it("skips session 134 without a runner and selects the next unassigned task", () => {
    const selection = selectNextTask([reserved134(), task(90)], ready);

    expect(selection.task.id).toBe(90);
    expect(selection.skipped).toMatchObject([
      { id: 134, reason: "reserved for Sol", lifecycle: "pending" },
    ]);
  });

  it("keeps session 134 for its reserved runner and never for an incompatible one", () => {
    const incompatible = selectNextTask([reserved134(), task(90)], ready, { runner: "OpenCode" });

    expect(incompatible.task.id).toBe(90);
    expect(incompatible.skipped).toMatchObject([
      { id: 134, reason: "reserved for Sol (runner OpenCode is not assigned)", lifecycle: "pending" },
    ]);

    const assigned = selectNextTask([reserved134(), task(90)], ready, { runner: "Sol" });

    expect(assigned.task.id).toBe(134);
    expect(assigned.skipped).toMatchObject([]);
  });

  it("still requires prerequisite evidence when the reserved runner is supplied", () => {
    const selection = selectNextTask(
      [reserved134()],
      (id) => `tracker status is "todo", not "done" for ${id}`,
      { runner: "Sol" },
    );

    expect(selection.task).toBeNull();
    expect(selection.skipped).toMatchObject([
      { id: 134, reason: 'prerequisite 118 tracker status is "todo", not "done" for 118', lifecycle: "blocked" },
    ]);
  });

  it("keeps priority order between unassigned and reserved tasks", () => {
    const unassignedFirst = selectNextTask([task(90), reserved134()], ready, { runner: "Sol" });
    expect(unassignedFirst.task.id).toBe(90);
    expect(unassignedFirst.skipped).toEqual([]);

    const reservedFirstUnequal = selectNextTask([reserved134(), task(90)], ready, { runner: "Opus" });
    expect(reservedFirstUnequal.task.id).toBe(90);
  });

  it("treats owner-choice as an administrative label, not a model restriction", () => {
    const tasks = [task(7, { requested_model: "owner-choice" })];
    expect(selectNextTask(tasks, ready).task.id).toBe(7);
    expect(selectNextTask(tasks, ready, { runner: "Sol" }).task.id).toBe(7);
  });

  it("matches reservation identifiers on case and whitespace only", () => {
    expect(normalizeRunner("  Sol  ")).toBe("sol");
    expect(matchesReservation("Sol", "  sol ")).toBe(true);
    expect(matchesReservation("OpenCode", "OpenCode")).toBe(true);
    expect(matchesReservation("Sol", "Sol/astra")).toBe(false);
    expect(matchesReservation("Sol", undefined)).toBe(false);
    expect(matchesReservation(undefined, "Sol")).toBe(false);
  });
});

describe("plan selection reporting", () => {
  const reportTasks = () => [
    task(164, {
      needs: REGRESSION_NEEDS[164],
      title: "Walk from a new account to a shareable Artist or DJ page",
      playbook: "sessions/164-artist-dj-first-profile-walkthrough.md",
    }),
    task(79, {
      status: "in review",
      needs: REGRESSION_NEEDS[79],
      title: "Write a poster-to-listing quickstart",
      playbook: "sessions/079-organizer-poster-quickstart.md",
    }),
    task(80, {
      status: "in review",
      needs: REGRESSION_NEEDS[80],
      title: "Write first-job guides for artists and listing managers",
      playbook: "sessions/080-managed-listings-quickstarts.md",
    }),
    task(134, {
      needs: [118],
      requested_model: "Sol",
      title: "Map ten optional revenue streams without implementing payments",
      playbook: "sessions/134-future-revenue-architecture.md",
    }),
    task(90, {
      title: "Make it easy to invite a friend to a dance night",
      playbook: "sessions/090-seen-by-a-friend-sharing.md",
    }),
  ];
  const blocker = (id) => {
    if (id === 80) return 'tracker status is "in review", not "done"';
    if (id === 118) return "has no tracker completion row";
    return null;
  };

  it("reports the same decision the selector uses", () => {
    const tasks = reportTasks();
    expect(evaluateTask(tasks[4], blocker)).toMatchObject({
      eligible: true,
      lifecycle: "pending",
      reason: "unassigned; no prerequisites",
    });
    expect(evaluateTask(tasks[0], blocker).reason)
      .toBe('prerequisite 80 tracker status is "in review", not "done"');
    expect(evaluateTask(tasks[3], blocker).reason).toBe("reserved for Sol");
    expect(selectNextTask(tasks, blocker).task.id).toBe(79);
  });

  it("lists ready tasks with id, title, playbook and selection reason", () => {
    const report = buildSelectionReport(reportTasks(), blocker);

    expect(report.ready.map(({ id, lifecycle }) => [id, lifecycle])).toEqual([
      [79, "awaiting verification"], [80, "awaiting verification"], [90, "pending"],
    ]);
    expect(formatReady(report)).toContain("Ready tasks (3), in priority order:");
  });

  it("names a matching reserved task as ready for that runner", () => {
    const blockerExcept80 = (id) =>
      (id === 80 ? 'tracker status is "in review", not "done"' : null);
    const report = buildSelectionReport(reportTasks(), blockerExcept80, { runner: "sol" });

    expect(report.ready.find((task) => task.id === 134).reason)
      .toBe("reserved for Sol, matched by runner sol; prerequisites 118 done with evidence");
  });

  it("generates dependency chains for blocked tasks", () => {
    const report = buildSelectionReport(reportTasks(), blocker);
    const blocked164 = report.blocked.find((task) => task.id === 164);
    const ready79 = report.ready.find((task) => task.id === 79);

    expect(blocked164.reason).toBe('prerequisite 80 tracker status is "in review", not "done"');
    expect(blocked164.lifecycle).toBe("blocked");
    expect(blocked164.chain).toMatchObject([
      {
        id: 80,
        title: "Write first-job guides for artists and listing managers",
        playbook: "sessions/080-managed-listings-quickstarts.md",
        status: "in review",
        reason: 'tracker status is "in review", not "done"',
        blockedBy: [],
      },
    ]);
    expect(ready79.reason).toContain("verify");
    expect(ready79.lifecycle).toBe("awaiting verification");
  });

  it("walks one level deeper and prints the chain for blocked tasks", () => {
    const blockerWithGap = (id) => {
      if (id === 80) return 'tracker status is "in review", not "done"';
      if (id === 66) return "has no tracker completion row";
      return null;
    };
    const report = buildSelectionReport(reportTasks(), blockerWithGap);
    const blocked164 = report.blocked.find((task) => task.id === 164);

    expect(blocked164.chain.find((node) => node.id === 80).blockedBy).toMatchObject([
      {
        id: 66,
        title: null,
        playbook: null,
        status: null,
        reason: "has no tracker completion row",
        blockedBy: [],
      },
    ]);

    const lines = formatBlocked(report);
    expect(lines[0]).toBe("Blocked tasks (3):");
    expect(lines).toContain("- 164 — Walk from a new account to a shareable Artist or DJ page [blocked]");
    expect(lines).toContain("  Playbook: sessions/164-artist-dj-first-profile-walkthrough.md");
    expect(lines.some((line) => line.includes("  Chain: ") && line.includes("80 (Write first-job guides"))).toBe(true);
    expect(lines.some((line) => line.includes("-> 66 [verification blocker]: has no tracker completion row"))).toBe(true);
  });
});

describe("plan task lifecycle", () => {
  it("maps statuses and handoff records to the four lifecycle states", () => {
    expect(lifecycleOf(task(1))).toBe("pending");
    expect(lifecycleOf(task(2, { status: "in review" }))).toBe("awaiting verification");
    expect(lifecycleOf(task(3), { hasImplementation: true })).toBe("awaiting verification");
    expect(lifecycleOf(task(4, { status: "blocked" }), { blocked: true })).toBe("blocked");
    expect(lifecycleOf(task(5), { accepted: true })).toBe("accepted");
    // Implementation outranks an unmet dependency: verify it, do not rebuild it.
    expect(lifecycleOf(task(6, { status: "in review" }), { hasImplementation: true, blocked: true }))
      .toBe("awaiting verification");
    expect(lifecycleOf(task(7), { blocked: true })).toBe("blocked");
  });

  it("detects implementation records but not handoff instructions", () => {
    expect(hasImplementationRecord("## Handoff\n\n- **Files/symbols:** a.ts\n- **Checks:** 4 passed.\n"))
      .toBe(true);
    expect(hasImplementationRecord("## Handoff\n\n- Files: a.ts\n- Checks: 4 passed.\n")).toBe(true);
    expect(hasImplementationRecord("## Handoff\n\n### Closeout (2026-12-10)\n\n- Re-verified.\n"))
      .toBe(true);
    expect(hasImplementationRecord("## Handoff\n")).toBe(false);
    expect(hasImplementationRecord("## Handoff\n\nRecord statuses and RPC names.\n")).toBe(false);
    expect(hasImplementationRecord("## Handoff\n\nThree lines. (1) Path. (3) Checks run.\n"))
      .toBe(false);
  });

  it("schedules recorded implementation for verification, not rebuilding", () => {
    const candidate = task(90);
    const result = selectNextTask([candidate, task(94)], () => null, { isImplemented: () => true });
    expect(result.task.id).toBe(90);
    expect(evaluateTask(candidate, () => null, { isImplemented: true })).toMatchObject({
      eligible: true, lifecycle: "awaiting verification", reason: expect.stringContaining("verify"),
    });
  });

  it("makes implemented sessions 80 and 86 ready for verification", () => {
    const tracker = doneTracker(REGRESSION_NEEDS[80]);
    const readPlaybook = () => "## Handoff\n\n- **Checks:** 3 passed.\n";
    const report = buildSelectionReport(
      [
        task(80, {
          status: "in review",
          needs: REGRESSION_NEEDS[80],
          playbook: "sessions/080-managed-listings-quickstarts.md",
        }),
        task(86, {
          status: "in review",
          playbook: "sessions/086-venue-visit-access-notes.md",
        }),
      ],
      (id) => getPrerequisiteBlocker(id, tracker, readPlaybook),
      { isImplemented: () => true },
    );

    expect(report.blocked).toEqual([]);
    expect(report.ready.map((record) => [record.id, record.lifecycle])).toEqual([
      [80, "awaiting verification"], [86, "awaiting verification"],
    ]);
    expect(lifecycleCounts(report, 4)).toEqual({
      pending: 0,
      "awaiting verification": 2,
      blocked: 0,
      accepted: 4,
    });
  });

  it("never treats a committed implementation as accepted work", () => {
    const implemented = task(90, { playbook: "sessions/090-seen-by-a-friend-sharing.md" });

    expect(evaluateTask(implemented, () => null, { isImplemented: () => true })).toMatchObject({
      eligible: true, lifecycle: "awaiting verification", reason: expect.stringContaining("verify"),
    });
    expect(implemented.status).toBe("todo");

    const accepted = evaluateTask(implemented, () => null, { accepted: true });
    expect(accepted).toEqual({
      eligible: false,
      lifecycle: "accepted",
      reason: "already accepted: tracker done with handoff evidence",
    });
  });

  it("only calls a prerequisite accepted with a done row and positive evidence", () => {
    const tracker = doneTracker([66]);
    const readPlaybook = () => "## Handoff\n\n- **Checks:** 2 passed.\n";

    expect(getPrerequisiteBlocker(66, tracker, readPlaybook)).toBeNull();
    expect(lifecycleOf(task(66), { accepted: true })).toBe("accepted");
    expect(lifecycleOf(task(66), { hasImplementation: true })).toBe("awaiting verification");
  });

  it("accepts a completion row kept in phases-archive.md", () => {
    const archive = parseTracker([
      "| # | Stage | Session | Needs | Status | Model | Date |",
      "|---|---|---|---|---|---|---|",
      "| 43 | J | [Fewer type choices](sessions/043-example.md) | 39 | done | c-sonnet-5.5 | 2026-12-01 |",
    ].join("\n"));
    const tracker = { rows: new Map(), duplicates: [] };
    const readPlaybook = () => "## Handoff\n\n- **Checks:** 51 passed.\n";

    expect(getPrerequisiteBlocker(43, tracker, readPlaybook))
      .toBe("has no tracker completion row");
    expect(getPrerequisiteBlocker(43, withArchivedCompletions(tracker, archive), readPlaybook))
      .toBeNull();
  });

  it("lets the phases.md row win over an archived row for the same id", () => {
    const archive = parseTracker([
      "| 43 | J | [Fewer type choices](sessions/043-example.md) | 39 | done | c-sonnet-5.5 | 2026-12-01 |",
    ].join("\n"));
    const tracker = {
      rows: new Map([[43, { status: "in review", playbook: "sessions/043-example.md" }]]),
      duplicates: [],
    };
    const readPlaybook = () => "## Handoff\n\n- **Checks:** 51 passed.\n";

    expect(getPrerequisiteBlocker(43, withArchivedCompletions(tracker, archive), readPlaybook))
      .toBe('tracker status is "in review", not "done"');
  });
});

describe("plan model assignment policies", () => {
  const ready = () => null;
  const groups = new Map([
    ["anthropic", ["sol", "opus"]],
    ["local", ["opencode"]],
  ]);
  const select = (tasks, options = {}) => selectNextTask(tasks, ready, { modelGroups: groups, ...options });

  it("keeps an unassigned task open to any eligible model", () => {
    const taskRecord = task(9);

    expect(modelPolicyFor(taskRecord).mode).toBe("any");
    expect(matchesModelPolicy(taskRecord, "anything", groups)).toBe(true);
    expect(select([taskRecord], { runner: "Opus" }).task.id).toBe(9);
  });

  it("keeps one specific reservation byte-for-byte compatible", () => {
    const reserved = task(4, { requested_model: "Sol" });

    expect(modelPolicyFor(reserved).mode).toBe("specific");
    expect(select([reserved]).skipped[0].reason).toBe("reserved for Sol");
    expect(select([reserved], { runner: "OpenCode" }).skipped[0].reason)
      .toBe("reserved for Sol (runner OpenCode is not assigned)");
    expect(select([reserved], { runner: " sol " }).task.id).toBe(4);
  });

  it("allows any model in a requested_models list", () => {
    const allowed = task(10, { requested_models: ["Sol", "OpenCode"] });

    expect(modelPolicyFor(allowed).mode).toBe("allowed");
    expect(select([allowed], { runner: "opencode" }).task.id).toBe(10);
    expect(select([allowed], { runner: "Opus" }).skipped[0].reason)
      .toBe("reserved for one of Sol, OpenCode (runner Opus is not allowed)");
    expect(select([allowed]).skipped[0].reason).toBe("reserved for one of Sol, OpenCode");
    expect(select([allowed], { runner: "sol" }).task.id).toBe(10);
  });

  it("allows members of one or more requested model groups", () => {
    const oneGroup = task(11, { requested_model_groups: ["anthropic"] });
    const twoGroups = task(12, { requested_model_groups: ["anthropic", "local"] });

    expect(modelPolicyFor(oneGroup, groups).mode).toBe("groups");
    expect(select([oneGroup], { runner: "OPUS" }).task.id).toBe(11);
    expect(select([oneGroup], { runner: "OpenCode" }).skipped[0].reason)
      .toBe("reserved for group anthropic (runner OpenCode is not allowed)");
    expect(select([twoGroups], { runner: "OpenCode" }).task.id).toBe(12);
    expect(select([twoGroups]).skipped[0].reason)
      .toBe("reserved for groups anthropic, local");
  });

  it("takes the preferred model first and falls back to the listed models", () => {
    const preferred = task(13, {
      preferred_model: "Sol",
      fallback_models: ["OpenCode", "Opus"],
    });

    expect(modelPolicyFor(preferred).mode).toBe("preferred");
    expect(select([preferred], { runner: "sol" }).task.id).toBe(13);
    expect(select([preferred], { runner: "OpenCode" }).task.id).toBe(13);
    expect(select([preferred], { runner: "Other" }).skipped[0].reason)
      .toBe("preferred for Sol, fallback OpenCode, Opus (runner Other is not allowed)");
    expect(select([preferred]).skipped[0].reason)
      .toBe("preferred for Sol, fallback OpenCode, Opus");
  });

  it("allows owner-choice administrative labels without restricting a runner", () => {
    const manual = task(7, { requested_model: "owner-choice" });
    expect(modelPolicyFor(manual).mode).toBe("manual");
    expect(select([manual], { runner: "Sol" }).task.id).toBe(7);
  });

  it("reports the resolved ownership for a matching runner", () => {
    const preferred = task(13, { preferred_model: "Sol", fallback_models: ["OpenCode"] });
    const multiple = task(10, { requested_models: ["Sol", "OpenCode"] });

    expect(evaluateTask(preferred, ready, { runner: "OpenCode", modelGroups: groups }).reason)
      .toBe("fallback model OpenCode matched (preferred Sol); no prerequisites");
    expect(evaluateTask(preferred, ready, { runner: "Sol", modelGroups: groups }).reason)
      .toBe("preferred model Sol matched by runner Sol; no prerequisites");
    expect(evaluateTask(multiple, ready, { runner: "OpenCode", modelGroups: groups }).reason)
      .toBe("reserved for one of Sol, OpenCode, matched by runner OpenCode; no prerequisites");
  });

  it("validates identifiers and mutually exclusive assignment fields", () => {
    expect(validateModelMetadata({ requested_model: "owner-choice" })).toEqual([]);
    expect(validateModelMetadata({ preferred_model: "Sol", fallback_models: ["OpenCode"] }))
      .toEqual([]);
    expect(validateModelMetadata({ requested_model: "Sol", requested_models: ["A", "B"] }))
      .toContain("only one of requested_model, requested_models may be recorded");
    expect(validateModelMetadata({ requested_models: ["Sol"] }))
      .toContain("requested_models must list at least two models; use requested_model for one");
    expect(validateModelMetadata({ requested_models: ["Sol", "sol"] }))
      .toContain('requested_models repeats "sol"');
    expect(validateModelMetadata({ requested_models: ["Sol", "bad|model"] })[0])
      .toContain("is not a valid model identifier");
    expect(validateModelMetadata({ requested_model: "bad|model" })[0])
      .toContain("is not a valid model identifier");
    expect(validateModelMetadata({ requested_model_groups: ["missing"] }, groups)[0])
      .toBe('unknown model group "missing" (declared: anthropic, local)');
    expect(validateModelMetadata({ requested_model_groups: ["anthropic"] }, groups)).toEqual([]);
    expect(validateModelMetadata({ preferred_model: "Sol" })[0])
      .toBe("fallback_models must be a non-empty inline list");
    expect(validateModelMetadata({ preferred_model: "Sol", fallback_models: ["sol"] })[0])
      .toBe("preferred_model must not also be a fallback");
    expect(validateModelMetadata({ fallback_models: ["OpenCode"] })[0])
      .toBe("preferred_model must be a non-empty model identifier");
  });

  it("accepts the new assignment keys and a model_groups block in the backlog", () => {
    const errors = [];
    const tasks = parseBacklog(`version: 1
model_groups:
  anthropic: ["Sol", "Opus"]
tasks:
  - id: 1
    title: "Example"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/001-example.md"
    needs: []
    requested_model_groups: ["anthropic"]
  - id: 2
    title: "Preferred"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/002-example.md"
    needs: []
    preferred_model: "Sol"
    fallback_models: ["OpenCode"]
`, errors);

    expect(errors).toEqual([]);
    expect(tasks.map((entry) => entry.requested_model_groups ?? entry.fallback_models)).toEqual([
      ["anthropic"],
      ["OpenCode"],
    ]);
  });

  it("parses the optional model_groups registry and rejects bad entries", () => {
    const text = `version: 1
model_groups:
  anthropic: ["Sol", "Opus"]
  Local: ["OpenCode"]
tasks:
  - id: 1
`;
    const parsed = parseModelGroups(text);

    expect([...parsed.entries()]).toEqual([
      ["anthropic", ["sol", "opus"]],
      ["local", ["opencode"]],
    ]);
    const errors = [];
    parseModelGroups("model_groups:\n  anthropic: [\"Sol\"]\n  anthropic: [\"Opus\"]\n", errors);
    expect(errors.join("\n")).toContain('duplicate model group "anthropic"');
    const bad = [];
    parseModelGroups("model_groups:\n  - bad\n", bad);
    expect(bad.join("\n")).toContain("unsupported model_groups line");
  });

  it("formats the reservation for the tracker without changing the legacy label", () => {
    expect(modelOwnershipLabel(task(4, { requested_model: "Sol" }))).toBe("reserved: Sol");
    expect(modelOwnershipLabel(task(10, { requested_models: ["Sol", "OpenCode"] })))
      .toBe("reserved: Sol or OpenCode");
    expect(modelOwnershipLabel(task(11, { requested_model_groups: ["anthropic"] })))
      .toBe("reserved group: anthropic");
    expect(modelOwnershipLabel(task(13, { preferred_model: "Sol", fallback_models: ["OpenCode"] })))
      .toBe("preferred: Sol; fallback: OpenCode");
    expect(modelAssignmentTokens(task(10, { requested_models: ["Sol", "OpenCode"] })))
      .toEqual(["Sol", "OpenCode"]);
    expect(modelAssignmentTokens(task(13, { preferred_model: "Sol", fallback_models: ["OpenCode"] })))
      .toEqual(["Sol", "OpenCode"]);
  });
});

describe("plan capability selection", () => {
  const ready = () => null;
  const session80 = () => task(80, {
    needs: REGRESSION_NEEDS[80],
    capabilities: ["browser", "accounts"],
    playbook: "sessions/080-managed-listings-quickstarts.md",
  });
  const session86 = () => task(86, {
    capabilities: ["database", "browser"],
    playbook: "sessions/086-venue-visit-access-notes.md",
  });

  it("excludes session 80 without browser automation and authenticated accounts", () => {
    const result = selectNextTask([session80(), task(94)], ready, {
      capabilities: new Set(["terminal", "edit"]),
    });

    expect(result.task.id).toBe(94);
    expect(result.skipped).toMatchObject([
      { id: 80, reason: "missing capabilities: browser, accounts", lifecycle: "blocked" },
    ]);
  });

  it("selects session 80 once browser and account capabilities are declared", () => {
    const result = selectNextTask([session80()], ready, {
      capabilities: new Set(["terminal", "edit", "browser", "accounts"]),
    });

    expect(result.task.id).toBe(80);
    expect(result.skipped).toMatchObject([]);
  });

  it("reports session 86's missing Parrot database capability", () => {
    const blocked = selectNextTask([session86(), task(94)], ready, {
      capabilities: new Set(["browser"]),
    });

    expect(blocked.task.id).toBe(94);
    expect(blocked.skipped[0]).toMatchObject({
      id: 86,
      reason: "missing capabilities: database",
      lifecycle: "blocked",
    });

    const allowed = selectNextTask([session86()], ready, {
      capabilities: new Set(["database", "browser"]),
    });
    expect(allowed.task.id).toBe(86);
  });

  it("does not filter capabilities when none are declared", () => {
    expect(selectNextTask([session86()], ready).task.id).toBe(86);
  });

  it("preserves model reservations ahead of capability checks", () => {
    const reserved = () => task(134, {
      needs: [118],
      requested_model: "Sol",
      capabilities: ["terminal"],
    });

    expect(selectNextTask([reserved()], ready, {
      runner: "OpenCode",
      capabilities: new Set(["terminal"]),
    }).skipped[0].reason).toBe("reserved for Sol (runner OpenCode is not assigned)");

    expect(selectNextTask([reserved()], ready, {
      runner: "Sol",
      capabilities: new Set(["edit"]),
    }).skipped[0]).toMatchObject({
      id: 134,
      reason: "missing capabilities: terminal",
      lifecycle: "blocked",
    });
  });

  it("lists declared capabilities and the missing ones in blocked records", () => {
    const report = buildSelectionReport([session86(), task(94)], ready, {
      capabilities: new Set(["browser"]),
    });
    const blocked86 = report.blocked.find((record) => record.id === 86);

    expect(blocked86.capabilities).toEqual(["database", "browser"]);
    expect(blocked86.missingCapabilities).toEqual(["database"]);
    expect(formatBlocked(report)).toContain(
      "  Capabilities: database, browser (missing: database)",
    );
  });

  it("reads capability requirements only from explicit task declarations", () => {
    expect(KNOWN_CAPABILITIES).toEqual([
      "terminal", "edit", "browser", "images", "accounts", "database",
    ]);
    expect(missingCapabilitiesFor({ capabilities: ["browser"] }, new Set(["browser"]))).toEqual([]);
    expect(missingCapabilitiesFor({ capabilities: ["browser"] }, new Set())).toEqual(["browser"]);
    expect(missingCapabilitiesFor({ capabilities: ["browser"] }, null)).toEqual([]);
    expect(missingCapabilitiesFor({}, new Set())).toEqual([]);
  });
});

describe("reusable model groups", () => {
  const ready = () => null;
  const registry = parseModelGroupRegistry({
    version: 1,
    groups: {
      "complex-engineering": ["openai/gpt-6.2-sol", "anthropic/claude-opus-5-5"],
      "general-development": ["openai/gpt-6.2-sol", "anthropic/claude-sonnet-5-5"],
      economy: ["opencode/deepseek-v4.1-flash-free"],
      design: ["openai/gpt-6.2-astra"],
      verification: ["anthropic/claude-sonnet-5-5"],
    },
  });
  const shared = () => task(20, {
    requested_model_groups: ["complex-engineering", "general-development"],
  });
  const onlyDesign = () => task(21, { requested_model_groups: ["design"] });

  it("parses configured groups and lets one model belong to several", () => {
    expect([...registry.keys()].sort()).toEqual([...DEFAULT_MODEL_GROUP_NAMES].sort());
    expect(registry.get("complex-engineering")).toContain("openai/gpt-6.2-sol");
    expect(registry.get("general-development")).toContain("openai/gpt-6.2-sol");
    expect(modelPolicyFor(shared(), registry).mode).toBe("groups");
    expect(modelPolicyFor(shared(), registry).allowed).toEqual([
      "openai/gpt-6.2-sol",
      "anthropic/claude-opus-5-5",
      "anthropic/claude-sonnet-5-5",
    ]);
  });

  it("ships the five canonical groups in the tracked registry", () => {
    const errors = [];
    const shipped = readModelGroupRegistry(MODEL_GROUPS_FILE, errors);

    expect(errors).toEqual([]);
    expect([...shipped.keys()].sort()).toEqual([...DEFAULT_MODEL_GROUP_NAMES].sort());
    for (const name of DEFAULT_MODEL_GROUP_NAMES) {
      expect(shipped.get(name).length).toBeGreaterThan(0);
      for (const model of shipped.get(name)) expect(model).toBe(normalizeRunner(model));
    }
  });

  it("lets a backlog model_groups entry replace a default group", () => {
    const backlogText = 'model_groups:\n  design: ["anthropic/claude-sonnet-5-5"]\n';
    const merged = loadModelGroups({ backlogText, registry });

    expect(merged.get("design")).toEqual(["anthropic/claude-sonnet-5-5"]);
    expect(merged.get("economy")).toEqual(registry.get("economy"));
    expect(modelPolicyFor(onlyDesign(), merged).allowed).toEqual(["anthropic/claude-sonnet-5-5"]);
    expect(mergeModelGroups(registry, new Map()).get("complex-engineering"))
      .toEqual(registry.get("complex-engineering"));
  });

  it("applies group eligibility to next, ready and blocked selection", () => {
    const next = selectNextTask([shared()], ready, {
      runner: "openai/gpt-6.2-sol",
      modelGroups: registry,
    });
    expect(next.task.id).toBe(20);
    expect(next.skipped).toEqual([]);

    const report = buildSelectionReport([shared(), onlyDesign()], ready, {
      runner: "openai/gpt-6.2-sol",
      modelGroups: registry,
    });
    expect(report.ready.map((entry) => entry.id)).toEqual([20]);
    expect(report.blocked[0].reason)
      .toBe("reserved for group design (runner openai/gpt-6.2-sol is not allowed)");
    expect(formatReady(report, "openai/gpt-6.2-sol").join("\n")).toContain("1. 20 — ");
    expect(formatBlocked(report, "openai/gpt-6.2-sol").join("\n"))
      .toContain("reserved for group design");

    const withoutRunner = selectNextTask([shared()], ready, { modelGroups: registry });
    expect(withoutRunner.task).toBeNull();
    expect(withoutRunner.skipped[0].reason).toBe("reserved for groups complex-engineering, general-development");
  });

  it("keeps dependency and capability gates in front of an eligible group member", () => {
    const gated = () => task(22, {
      needs: [91],
      capabilities: ["browser"],
      requested_model_groups: ["economy"],
    });

    expect(evaluateTask(gated(), () => 'tracker status is "in review", not "done"', {
      runner: "opencode/deepseek-v4.1-flash-free",
      modelGroups: registry,
    }).reason).toBe('prerequisite 91 tracker status is "in review", not "done"');
    expect(evaluateTask(gated(), ready, {
      runner: "opencode/deepseek-v4.1-flash-free",
      capabilities: new Set(["edit"]),
      modelGroups: registry,
    }).reason).toBe("missing capabilities: browser");
    expect(evaluateTask(gated(), ready, {
      runner: "openai/gpt-6.2-sol",
      modelGroups: registry,
    }).reason).toBe("reserved for group economy (runner openai/gpt-6.2-sol is not allowed)");
    expect(evaluateTask(gated(), ready, {
      runner: "opencode/deepseek-v4.1-flash-free",
      capabilities: new Set(["browser"]),
      modelGroups: registry,
    }).eligible).toBe(true);
  });
});

describe("claim assignment validation", () => {
  const groups = new Map([
    ["complex-engineering", ["openai/gpt-6.2-sol", "anthropic/claude-opus-5-5"]],
  ]);

  it("leaves an unassigned task claimable by any runner", () => {
    expect(claimAssignmentBlocker(task(9), "anything")).toBeNull();
    expect(claimAssignmentBlocker(task(9), undefined)).toBeNull();
  });

  it("refuses a restricted task without a runner instead of falling back", () => {
    expect(claimAssignmentBlocker(task(4, { requested_model: "Sol" }), undefined))
      .toBe("reserved for Sol; pass --runner <model> so the claim matches the assignment");
    expect(claimAssignmentBlocker(task(11, { requested_model_groups: ["complex-engineering"] }), " ", groups))
      .toBe("reserved for group complex-engineering; pass --runner <model> so the claim matches the assignment");
  });

  it("refuses a runner outside the approved set and lists it", () => {
    expect(claimAssignmentBlocker(task(4, { requested_model: "Sol" }), "OpenCode"))
      .toBe("reserved for Sol; runner OpenCode is not allowed (allowed: sol)");
    expect(claimAssignmentBlocker(task(11, { requested_model_groups: ["complex-engineering"] }), "Opus", groups))
      .toBe("reserved for group complex-engineering; runner Opus is not allowed "
        + "(allowed: openai/gpt-6.2-sol, anthropic/claude-opus-5-5)");
  });

  it("allows a listed model, a group member and a preferred fallback", () => {
    expect(claimAssignmentBlocker(task(4, { requested_model: "Sol" }), " sol ")).toBeNull();
    expect(claimAssignmentBlocker(task(11, { requested_model_groups: ["complex-engineering"] }),
      "anthropic/claude-opus-5-5", groups)).toBeNull();
    const preferred = task(13, { preferred_model: "Sol", fallback_models: ["OpenCode"] });
    expect(claimAssignmentBlocker(preferred, "OpenCode")).toBeNull();
    expect(claimAssignmentBlocker(preferred, "Opus"))
      .toBe("preferred for Sol, fallback OpenCode; runner Opus is not allowed (allowed: Sol, OpenCode)");
  });

  it("does not block claims on owner-choice administrative labels", () => {
    const manual = task(7, { requested_model: "owner-choice" });
    expect(claimAssignmentBlocker(manual, "Sol")).toBeNull();
    expect(claimAssignmentBlocker(manual, undefined)).toBeNull();
  });
});

describe("plan view assignment review", () => {
  const groups = new Map([
    ["design", ["openai/gpt-6.2-astra", "anthropic/claude-opus-5-5"]],
  ]);
  const claims = [
    { sessionId: 2, owner: "agent-a", state: "active", heartbeatAt: "2026-12-10T10:00:00.000Z" },
    { sessionId: 3, owner: "agent-b", state: "stale", heartbeatAt: "2026-12-09T10:00:00.000Z" },
  ];
  const viewTasks = () => [
    task(1, { title: "Unassigned", stage: "S" }),
    task(2, { title: "Reserved", stage: "S", requested_model: "Sol" }),
    task(3, { title: "Grouped", stage: "S", requested_model_groups: ["design"] }),
    task(4, { title: "Preferred", stage: "S", preferred_model: "Sol", fallback_models: ["OpenCode"] }),
    task(5, { title: "Manual", stage: "S", requested_model: "owner-choice" }),
  ];

  it("shows policy, models, groups, restriction and active claim per task", () => {
    const view = formatView(viewTasks(), { claims, modelGroups: groups });

    expect(view).toContain("| Priority | ID | Task | Status | Stage | Needs | Policy | Models "
      + "| Groups | Restriction | Claim | Playbook |");
    expect(view).toContain("| 1 | Unassigned | todo | S | — | any | — | — | none (any runner) | — |");
    expect(view).toContain("| 2 | Reserved | todo | S | — | single | requested: Sol | — "
      + "| runner must be Sol | agent-a (active) |");
    expect(view).toContain("| 3 | Grouped | todo | S | — | groups "
      + "| openai/gpt-6.2-astra, anthropic/claude-opus-5-5 | design "
      + "| runner must be in group design | agent-b (stale) |");
    expect(view).toContain("preferred: Sol; fallback: OpenCode");
    expect(view).toContain("runner must be Sol, then OpenCode");
    expect(view).toContain("| manual | owner-choice | — | administrative label; any runner |");
    expect(view).toContain("agent-b (stale)");
  });

  it("renders compact blocks when the table is too wide", () => {
    const view = formatView(viewTasks(), { claims, modelGroups: groups, compact: true });

    expect(view).toContain("1. 1 — Unassigned [todo]");
    expect(view).toContain("   Assignment: any · Models: — · Groups: —");
    expect(view).toContain("   Restriction: none (any runner)");
    expect(view).toContain("   Claim: agent-a (active) heartbeat 2026-12-10T10:00:00.000Z");
    expect(view).toContain("   Claim: agent-b (stale) heartbeat 2026-12-09T10:00:00.000Z");
    expect(view).toContain("Filters: none · 5 of 5 open tasks.");
  });

  it("filters unassigned, reserved, groups and individual models in backlog order", () => {
    expect(filterViewTasks(viewTasks(), { only: "unassigned" }, groups).map((entry) => entry.id))
      .toEqual([1]);
    expect(filterViewTasks(viewTasks(), { only: "reserved" }, groups).map((entry) => entry.id))
      .toEqual([2, 3, 4, 5]);
    expect(filterViewTasks(viewTasks(), { group: "design" }, groups).map((entry) => entry.id))
      .toEqual([3]);
    expect(filterViewTasks(viewTasks(), { model: "openai/gpt-6.2-astra" }, groups)
      .map((entry) => entry.id)).toEqual([3]);
    expect(filterViewTasks(viewTasks(), { model: "OpenCode" }, groups).map((entry) => entry.id))
      .toEqual([4]);
    expect(filterViewTasks(viewTasks(), { model: "other" }, groups)).toEqual([]);
    expect(filterViewTasks(viewTasks(), { group: "design", model: "other" }, groups))
      .toEqual([]);
  });

  it("reports the active filter and visible count", () => {
    const view = formatView(viewTasks(), { filters: { only: "reserved" }, modelGroups: groups });

    expect(view).toContain("Filters: reserved · 4 of 5 open tasks.");
    expect(formatView([viewTasks()[0]], { filters: { only: "reserved" }, modelGroups: groups }))
      .toContain("Filters: reserved · 0 of 1 open tasks.");
    expect(view.indexOf("| 2 | Reserved")).toBeLessThan(view.indexOf("| 3 | Grouped"));
  });

  it("validates filter names before listing anything", () => {
    expect(parseViewFilters(["--group", "missing"], groups).error)
      .toBe('unknown model group "missing" (declared: design)');
    expect(parseViewFilters(["--model", "bad|model"], groups).error)
      .toContain("is not a valid model identifier");
    expect(parseViewFilters(["--unassigned", "--reserved"], groups).error)
      .toBe("--unassigned and --reserved cannot be combined");
    const manual = task(33, { title: "Manual", requested_model: "owner-choice" });
    expect(parseViewFilters(["--owner-choice"], groups).filters.manual).toBe(true);
    expect(parseViewFilters(["--manual"], groups).filters.manual).toBe(true);
    expect(filterViewTasks([manual], { manual: true }, groups).map((entry) => entry.id))
      .toEqual([33]);
    expect(parseViewFilters(["--group"], groups).error).toBe("--group needs a value");
    expect(parseViewFilters(["--reserved", "--model=openai/gpt-6.2-astra"], groups).filters)
      .toEqual({ only: "reserved", group: null, model: "openai/gpt-6.2-astra", manual: false });
  });
});

describe("tracker assignment mirror", () => {
  const taskWith = () => task(1, {
    title: "Reserved",
    playbook: "sessions/1.md",
    requested_model: "Sol",
  });
  const row = (model) => ({
    line: 7,
    status: "todo",
    title: "Reserved",
    playbook: "sessions/1.md",
    cells: ["1", "[Reserved](sessions/1.md)", "—", "todo", model, ""],
    statusIndex: 3,
  });

  it("requires the tracker model cell to match the assignment label", () => {
    const errors = [];
    validateTracker([taskWith()], { duplicates: [], rows: new Map([[1, row("reserved: Wrong")]]) }, errors);

    expect(errors).toEqual([
      'phases.md:7: model "reserved: Wrong" does not match the backlog assignment '
      + '"reserved: Sol" for session 1',
    ]);
  });

  it("accepts the exact label and the legacy single-model spelling", () => {
    for (const label of ["reserved: Sol", "Sol (reserved)"]) {
      const errors = [];
      validateTracker([taskWith()], { duplicates: [], rows: new Map([[1, row(label)]]) }, errors);
      expect(errors).toEqual([]);
    }
    expect(assignmentLabelMatches("Sol (reserved)", "reserved: Sol")).toBe(true);
    expect(assignmentLabelMatches("OpenCode (reserved)", "reserved: Sol")).toBe(false);
    expect(assignmentLabelMatches("reserved group: design", "reserved group: design")).toBe(true);
  });
});

describe("model identity resolution", () => {
  const registry = parseModelGroupRegistry({
    version: 1,
    aliases: { Sol: "openai/gpt-6.2-sol" },
    groups: {
      "complex-engineering": ["openai/gpt-6.2-sol", "opencode-go/gpt-6.2-sol"],
      design: ["openai/gpt-6.2-astra"],
    },
  });
  const shipped = readModelGroupRegistry(MODEL_GROUPS_FILE);

  it("resolves the legacy alias and the canonical provider id to one identity", () => {
    expect(canonicalModelId("Sol", registry)).toBe("openai/gpt-6.2-sol");
    expect(canonicalModelId("openai/gpt-6.2-sol", registry)).toBe("openai/gpt-6.2-sol");
    expect(canonicalModelId("sol", shipped)).toBe("openai/gpt-6.2-sol");
    expect(matchesReservation("Sol", "openai/gpt-6.2-sol", registry)).toBe(true);
    expect(matchesReservation("Sol", "OpenCode", registry)).toBe(false);
  });

  it("keeps provider distinctions instead of conflating similar names", () => {
    expect(matchesReservation("openai/gpt-6.2-sol", "opencode-go/gpt-6.2-sol", registry))
      .toBe(false);
    expect(modelResolutionError("gpt-6.2-sol", registry))
      .toBe('"gpt-6.2-sol" is ambiguous across providers: '
        + "openai/gpt-6.2-sol, opencode-go/gpt-6.2-sol; use one provider-qualified id");
    expect(modelResolutionError("gpt-6.2-sol", shipped))
      .toContain("did you mean openai/gpt-6.2-sol?");
  });

  it("ships short aliases for the common planning models", () => {
    expect(Object.fromEntries([...shipped.aliases].sort())).toEqual({
      astra: "openai/gpt-6.2-astra",
      flash: "opencode-go/deepseek-v4.1-flash",
      luna: "openai/gpt-6-luna",
      opus: "anthropic/claude-opus-5-5",
      sol: "openai/gpt-6.2-sol",
      sonnet: "anthropic/claude-sonnet-5-5",
    });
    for (const alias of ["sol", "astra", "opus", "sonnet", "flash", "luna"]) {
      expect(canonicalModelId(alias, shipped)).toBe(shipped.aliases.get(alias));
    }
    expect(canonicalModelId("OPUS", shipped)).toBe("anthropic/claude-opus-5-5");
  });

  it("rejects an alias that points outside the registered models", () => {
    const errors = [];
    const partial = parseModelGroupRegistry({
      version: 1,
      aliases: { ghost: "openai/gpt-9-ghost", Sol: "openai/gpt-6.2-sol" },
      groups: { engineering: ["openai/gpt-6.2-sol"] },
    }, errors);

    expect(errors).toEqual([
      'scripts/plan-model-groups.json: alias "ghost" points to "openai/gpt-9-ghost", '
      + 'which no model group registers',
    ]);
    expect(canonicalModelId("ghost", partial)).toBeNull();
    expect(canonicalModelId("Sol", partial)).toBe("openai/gpt-6.2-sol");
  });

  it("searches ids, aliases, basenames and groups without choosing a provider", () => {
    expect(searchModels("opus", shipped).map((model) => model.id)).toEqual([
      "anthropic/claude-opus-5-5",
    ]);
    expect(searchModels("SOL", shipped)[0]).toMatchObject({
      id: "openai/gpt-6.2-sol", aliases: ["sol"],
    });
    expect(searchModels("gpt-6.2-sol", shipped).map((model) => model.id))
      .toEqual(["openai/gpt-6.2-sol"]);
    expect(searchModels("design", shipped).every((model) => model.groups.includes("design")))
      .toBe(true);
    expect(searchModels("no-such-model", shipped)).toEqual([]);
    expect(modelIdentities(shipped).find((model) => model.id === "anthropic/claude-opus-5-5"))
      .toEqual({
        id: "anthropic/claude-opus-5-5",
        groups: ["complex-engineering", "design"],
        aliases: ["opus"],
      });
  });

  it("rejects unknown identifiers and never guesses a provider", () => {
    expect(modelResolutionError("opencode/not-a-model", registry))
      .toBe('unknown model identifier "opencode/not-a-model"; add it to scripts/plan-model-groups.json');
    expect(modelResolutionError("gpt-6.2-sol", shipped)).toContain("not provider-qualified");
    expect(modelResolutionError("Sol", shipped)).toBeNull();
    expect(modelResolutionError("bad|model", shipped)).toContain("not a valid model identifier");
  });

  it("drives selection, group membership, claims and view filters", () => {
    const reserved = task(30, { title: "Reserved", stage: "S", requested_model: "Sol" });
    const grouped = task(31, { requested_model_groups: ["complex-engineering"] });

    expect(selectNextTask([reserved], () => null, {
      runner: "openai/gpt-6.2-sol", modelGroups: registry,
    }).task.id).toBe(30);
    expect(selectNextTask([reserved], () => null, {
      runner: "opencode-go/gpt-6.2-sol", modelGroups: registry,
    }).skipped[0].reason)
      .toBe("reserved for Sol (runner opencode-go/gpt-6.2-sol is not assigned)");
    expect(selectNextTask([grouped], () => null, {
      runner: "Sol", modelGroups: registry,
    }).task.id).toBe(31);
    expect(claimAssignmentBlocker(reserved, "openai/gpt-6.2-sol", registry)).toBeNull();
    expect(claimAssignmentBlocker(grouped, "Sol", registry)).toBeNull();
    expect(claimAssignmentBlocker(grouped, "opencode-go/gpt-6.2-sol", registry)).toBeNull();

    const other = task(32, { title: "Other", stage: "S", requested_model: "openai/gpt-6.2-astra" });
    expect(filterViewTasks([reserved, other], { model: "Sol" }, registry).map((entry) => entry.id))
      .toEqual([30]);
    const parsed = parseViewFilters(["--model", "Sol"], registry);
    expect(parsed.filters.model).toBe("openai/gpt-6.2-sol");
    expect(formatView([reserved, other], { modelGroups: registry, filters: parsed.filters }))
      .toContain("Filters: model openai/gpt-6.2-sol · 1 of 2 open tasks.");
  });

  it("canonicalizes new assignments while legacy reservation text stays", () => {
    expect(canonicalizePolicyAssignment({ policy: "one", model: "Sol" }, registry).assignment)
      .toEqual({ policy: "one", model: "openai/gpt-6.2-sol" });
    expect(canonicalizePolicyAssignment({ policy: "one", model: "gpt-6.2-sol" }, registry).error)
      .toContain("ambiguous across providers");
    expect(canonicalizePolicyAssignment({ policy: "one", model: "opencode/not-a-model" }, registry).error)
      .toContain("unknown model identifier");

    expect(validateModelMetadata({ requested_model: "Sol" }, registry)).toEqual([]);
    expect(validateModelMetadata({ requested_model: "gpt-6.2-sol" }, registry)[0])
      .toContain("ambiguous across providers");
    expect(validateModelMetadata(
      { requested_models: ["Sol", "openai/gpt-6.2-sol"] }, registry,
    )).toContain('requested_models repeats "openai/gpt-6.2-sol"');
  });

  it.skipIf(!installedModels)("agrees with the installed OpenCode registry", () => {
    expect(installedModels).toContain("openai/gpt-6.2-sol");
    expect(installedModels).not.toContain("gpt-6.2-sol");
    for (const target of new Set(shipped.aliases.values())) {
      expect(installedModels).toContain(target);
    }
  });
});

describe("autonomous lifecycle blockers", () => {
  it("labels missing capabilities as a technical blocker with remediation", () => {
    const result = evaluateTask(task(86, { capabilities: ["database"] }), () => null, {
      capabilities: new Set(),
    });

    expect(result).toMatchObject({
      eligible: false,
      blockerKind: "technical",
      blockerLabel: BLOCKER_KINDS.technical,
      humanInput: false,
    });
    expect(result.remediation).toContain("--capabilities");
    expect(result.remediation).toContain("database");
  });

  it("labels an execution hold and a blocked task as human-input blockers", () => {
    const held = evaluateTask(task(1, { execution_hold: "held" }), () => null);
    const blocked = evaluateTask(task(2, { status: "blocked" }), () => null);

    expect(held).toMatchObject({
      eligible: false,
      blockerKind: "hold",
      humanInput: true,
    });
    expect(held.remediation).toContain("plan:review");
    expect(blocked).toMatchObject({
      eligible: false,
      blockerKind: "human-input",
      blockerLabel: BLOCKER_KINDS["human-input"],
      humanInput: true,
    });
    expect(blocked.remediation).toContain("plan:review");
  });

  it("classifies claims and model restrictions separately from human decisions", () => {
    const claim = evaluateTask(task(3), () => null, {
      claims: [{ sessionId: 3, state: "active", owner: "sol" }],
    });
    const model = evaluateTask(task(4, { requested_model: "Sol" }), () => null, { runner: "Astra" });

    expect(claim.blockerKind).toBe("claim");
    expect(claim.humanInput).toBe(false);
    expect(model.blockerKind).toBe("model");
    expect(model.humanInput).toBe(false);
  });

  it("labels a blocked upstream in the dependency chain as human input", () => {
    const tasks = [task(10, { needs: [9] }), task(9, { status: "blocked" })];
    const report = buildSelectionReport(tasks, (id) => id === 9 ? 'tracker status is "blocked", not "done"' : null);

    expect(report.blocked[0].chain[0]).toMatchObject({
      id: 9,
      blockerKind: "human-input",
      humanInput: true,
    });
    expect(formatBlocked(report).join("\n")).toContain("human-input blocker");
  });

  it("reports verification as work mode for implemented tasks and implementation for pending tasks", () => {
    expect(workModeOf(task(5))).toBe("implementation");
    expect(workModeOf(task(6, { status: "in review" }))).toBe("verification");
    expect(evaluateTask(task(7), () => null, { isImplemented: true }).mode).toBe("verification");
    expect(selectNextTask([task(8)], () => null).task.id).toBe(8);
  });

  it("keeps an independent task eligible while unrelated work is human-blocked", () => {
    const tasks = [
      task(1, { status: "blocked" }),
      task(2, { needs: [99] }),
      task(3),
    ];
    const selection = selectNextTask(tasks, (id) => id === 99 ? "has no tracker completion row" : null);

    expect(selection.task.id).toBe(3);
    expect(selection.skipped.find((entry) => entry.id === 2).blockerKind).toBe("verification");
    expect(selection.skipped.find((entry) => entry.id === 1).humanInput).toBe(true);
  });

  it("preserves a genuine human prerequisite while clearing a stale approval-style dependency", () => {
    expect(classifyBlocker(task(1), 'prerequisite 169 tracker status is "parked", not "done"').humanInput).toBe(false);
    expect(classifyBlocker(task(1, { execution_hold: "held" }), "on hold by owner").humanInput).toBe(true);
  });
});
