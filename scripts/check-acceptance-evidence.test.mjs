import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  artifactExistsAt,
  extractArtifacts,
  extractCommands,
  extractScripts,
  extractTestedState,
  formatRecord,
  inspectSessionEvidence,
} from "./check-acceptance-evidence.mjs";

const SESSION_86 = `# Session 86: Let visitors check venue access before going

- **Done when:** Authorized venue manager can save and clear the note; signed-out visitors see only the saved note.
- **Needs:** nothing.
- **Checks:** Follow the session rules.

## Handoff

- Added optional plain-text **Visit and access note**. \`node scripts/artist-rsvp-acceptance/verify.mjs --case K86\`: all migrations replayed; manager save, reload and clear passed. Headless WebKit at 390 and 1280 px. Typecheck, scoped ESLint and \`npm run check:docs\` passed. Five scoped Vitest files: 99 passed, 4 excluded. The separate legacy venue SQL test still fails its existing projection assertion.

### Closeout (2026-12-10)

- The feature is committed (\`ec1b681 feat(venues): add public visit and access notes\`).
- Re-verified in this checkout: \`npx vitest run\` on three files — 72 passed, 0 failed. \`npm run check:docs\` passed.
- **Not re-run (evidence is the handoff above):** K86 SQL replay. \`scripts/artist-rsvp-acceptance/verify.mjs\` is modified and uncommitted in the working tree. The 390/1280 screenshots named in the handoff are also not present in the checkout.
- Unrelated blocker: \`npx tsc --noEmit\` currently fails on AdminAnalyticsPage.test.tsx.
- Workflow audit (2026-12-10): \`086-shots\` is absent.
`;

const inspect86 = (overrides = {}) => inspectSessionEvidence({
  id: 86,
  playbook: "docs/plans/sessions/086-venue-visit-access-notes.md",
  text: SESSION_86,
  findings: "",
  headCommit: "6521109",
  artifactExists: (artifactPath) => artifactPath !== "docs/plans/sessions/086-shots",
  scriptStatus: (scriptPath) =>
    (scriptPath === "scripts/artist-rsvp-acceptance/verify.mjs" ? "modified" : "unchanged"),
  ...overrides,
});

describe("acceptance evidence extraction", () => {
  it("extracts commands, tested state, artifacts and verifier scripts verbatim", () => {
    const body = SESSION_86.slice(SESSION_86.indexOf("## Handoff"));

    expect(extractCommands(body)).toContain("node scripts/artist-rsvp-acceptance/verify.mjs --case K86");
    expect(extractCommands(body)).toContain("npm run check:docs");
    expect(extractCommands(body)).toContain("npx vitest run");
    expect(extractTestedState(body)).toEqual({ commit: "ec1b681", workingTree: true });
    expect(extractArtifacts(body)).toEqual(["docs/plans/sessions/086-shots"]);
    expect(extractScripts(body)).toEqual(["scripts/artist-rsvp-acceptance/verify.mjs"]);
  });
});

describe("session 86 acceptance evidence", () => {
  it("records the acceptance criterion, commands, result, state, timestamp and limitations", () => {
    const record = inspect86();

    expect(record.acceptance).toBe(
      "Authorized venue manager can save and clear the note; signed-out visitors see only the saved note.",
    );
    expect(record.commands).toContain("npx vitest run");
    expect(record.testedState).toEqual({
      commit: "ec1b681",
      headCommit: "6521109",
      workingTree: true,
    });
    expect(record.timestamp).toBe("2026-12-10");
    expect(record.limitations.length).toBeGreaterThan(0);
    expect(record.findingsEntry).toBe(false);
  });

  it("distinguishes successful checks, failures and checks that were not run", () => {
    const record = inspect86();

    expect(record.results.successes).toEqual(expect.arrayContaining(["99 passed", "72 passed"]));
    expect(record.results.failures.join(" ")).toContain("fails");
    expect(record.results.failures.join(" ")).not.toContain("0 failed");
    expect(record.results.notRun.join(" ")).toContain("Not re-run");
    expect(record.fields.result).toBe(true);
  });

  it("classifies stale evidence as historical instead of successful", () => {
    const record = inspect86();

    expect(record.state).toBe("historical");
    expect(record.historicalReasons).toEqual(expect.arrayContaining([
      "tested commit ec1b681 is not HEAD 6521109",
      "artifact docs/plans/sessions/086-shots is absent",
      "verifier scripts/artist-rsvp-acceptance/verify.mjs is modified",
    ]));
  });

  it("detects the missing screenshot artifact and the modified verification script", () => {
    const record = inspect86();

    expect(record.artifacts).toEqual([
      { path: "docs/plans/sessions/086-shots", exists: false },
    ]);
    expect(record.scripts).toEqual([
      { path: "scripts/artist-rsvp-acceptance/verify.mjs", status: "modified" },
    ]);
    expect(record.missingFields).toEqual(["artifacts"]);
  });

  it("preserves the historical evidence instead of dropping it", () => {
    const record = inspect86();

    expect(record.commands.length).toBeGreaterThan(0);
    expect(record.results.successes.length).toBeGreaterThan(0);
    expect(record.timestamp).toBe("2026-12-10");
    expect(record.limitations.join(" ")).toContain("Not re-run");
  });

  it("marks a dated Findings.md entry as present when it exists", () => {
    const record = inspect86({
      findings: "## 2026-12-10 — Session 86 (venue access notes)\n\n- Reopened.\n",
    });

    expect(record.findingsEntry).toBe(true);
  });

  it("keeps an unchanged verifier at the tested commit successful", () => {
    const text = `# Session 200: Restore the admin token gate

- **Done when:** Unsigned requests are rejected.

## Handoff

- **Files:** \`src/app/gate.ts\` now rejects unsigned requests.
- \`npx vitest run src/app/gate.test.ts\` — 8 passed. \`npm run check:docs\` passed.
- Commit \`6521109\` on main. Timestamp 2026-12-10.
- Screenshots in \`docs/plans/sessions/200-shots\` at 390 and 1280.
- **Known limitations:** none.
`;
    const record = inspectSessionEvidence({
      id: 200,
      playbook: "docs/plans/sessions/200-admin-token-gate.md",
      text,
      findings: "## 2026-12-10 — Session 200 (token gate)\n\n- Done.\n",
      headCommit: "6521109",
      artifactExists: () => true,
      scriptStatus: () => "unchanged",
    });

    expect(record.state).toBe("successful");
    expect(record.missingFields).toEqual([]);
    expect(record.historicalReasons).toEqual([]);
    expect(record.findingsEntry).toBe(true);
    expect(record.acceptanceStatus.satisfied).toBe(true);
    expect(record.closureRequirements).toEqual([]);
  });

  it("reports a failed check as failed, not as missing evidence", () => {
    const text = `# Session 201: Audit

- **Done when:** Styles are owned.

## Handoff

- \`npx vitest run\` — 3 failed, 5 passed. Commit \`6521109\`.
- **Known limitations:** two suites fail.
`;
    const record = inspectSessionEvidence({
      id: 201,
      playbook: "docs/plans/sessions/201-admin-activity-detail-style-audit.md",
      text,
      headCommit: "6521109",
      artifactExists: () => true,
      scriptStatus: () => "unchanged",
    });

    expect(record.state).toBe("failed");
    expect(record.results.failures.join(" ")).toContain("3 failed");
    expect(record.results.notRun).toEqual([]);
    expect(record.fields.result).toBe(true);
  });

  it("reports a handoff with no recorded evidence as missing", () => {
    const record = inspectSessionEvidence({
      id: 202,
      playbook: "docs/plans/sessions/202-example.md",
      text: "# Session 202: Example\n\n- **Checks:** follow the rules.\n\n## Handoff\n",
      headCommit: "6521109",
    });

    expect(record.state).toBe("missing");
    expect(record.fields).toEqual({
      acceptance: false,
      verification: false,
      result: false,
      testedState: false,
      timestamp: false,
      artifacts: true,
      limitations: false,
    });
    expect(record.missingFields).toEqual([
      "acceptance",
      "verification",
      "result",
      "testedState",
      "timestamp",
      "limitations",
    ]);
  });

  it("resolves a truncated screenshot filename inside an existing shots directory", () => {
    const root = mkdtempSync(join(tmpdir(), "salsa-evidence-"));
    try {
      const shots = join(root, "docs/plans/sessions/083-shots");
      mkdirSync(shots, { recursive: true });
      writeFileSync(join(shots, "s83-390.png"), "");
      expect(artifactExistsAt(root, "docs/plans/sessions/083-shots/s83-")).toBe(true);
      expect(artifactExistsAt(root, "docs/plans/sessions/086-shots")).toBe(false);
      expect(artifactExistsAt(root, "docs/plans/sessions/086-")).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

const SESSION_94 = `# Session 94: Capture friction where it happens

- **Done when:** Capture a confusing poster upload step, a signed-out discovery issue and a repeated support question without leaving duplicate entries. Each note has a link or reproduction.

## Handoff

- **Files/symbols:** \`Findings.md\` quick capture template. No app code changed.
- **Checks:** \`npm run check:docs\` passed. \`npm run check:evidence -- --session 94\` run after this handoff.
- **Tested state:** commit \`6521109\`, HEAD \`6521109\`.
- **Timestamp:** 2026-12-10.
- **Known limitations:** acceptance still needs three real captures.
- **Not run:** the three acceptance captures. No Contact feedback is available here.
`;

const SESSION_94_TEMPLATE = `## 2026-12-10 — Session 94 template (quick capture)

- Task or session: 94
- Page, route or metro: <page>
`;

const inspect94 = (overrides = {}) => inspectSessionEvidence({
  id: 94,
  playbook: "docs/plans/sessions/094-capture-friction-while-working.md",
  text: SESSION_94,
  findings: SESSION_94_TEMPLATE,
  headCommit: "6521109",
  artifactExists: () => true,
  scriptStatus: () => "unchanged",
  ...overrides,
});

describe("session 94 acceptance evidence regression", () => {
  it("separates implementation evidence from acceptance evidence", () => {
    const record = inspect94();

    expect(record.state).toBe("incomplete");
    expect(record.implementation).toEqual({
      recorded: true,
      commit: "6521109",
      workingTree: false,
    });
    expect(record.acceptanceStatus.satisfied).toBe(false);
    expect(record.historicalReasons).toEqual([]);
    expect(record.results.notRun.join(" ")).toContain("three acceptance captures");
  });

  it("does not count a Findings.md template as acceptance evidence", () => {
    const record = inspect94();

    expect(record.findingsEntry).toBe(false);
    expect(record.acceptanceStatus.satisfied).toBe(false);
    expect(record.acceptanceStatus.unmet).toContain("no dated Findings.md closeout entry");
  });

  it("counts a dated session entry as acceptance evidence", () => {
    const record = inspect94({
      findings: "## 2026-12-10 — Session 94 (friction capture)\n\n- Template shipped; captures pending.\n",
    });

    expect(record.findingsEntry).toBe(true);
  });

  it("lists the unmet acceptance gaps and exact checks still to run", () => {
    const record = inspect94();

    expect(record.missingEvidence).toEqual(expect.arrayContaining([
      "1 check(s) not run",
      "no dated Findings.md closeout entry",
    ]));
    expect(record.closureRequirements[0]).toContain("Satisfy the playbook \"Done when\" criterion");
    expect(record.closureRequirements).toContain(
      "Run and record: the three acceptance captures. No Contact feedback is available here.",
    );
    expect(record.closureRequirements).toContain(
      "Append a dated Findings.md closeout entry for session 94 naming the result and evidence.",
    );
  });

  it("renders the six evidence categories and the closure checklist", () => {
    const output = formatRecord(inspect94()).join("\n");

    expect(output).toContain("State: incomplete");
    expect(output).toContain("Acceptance: not yet satisfied");
    expect(output).toContain("Implementation evidence: recorded");
    expect(output).toContain("Acceptance evidence: 1 passed, 0 failed, 1 not run");
    expect(output).toContain("Historical verification: none");
    expect(output).toContain("Missing evidence:");
    expect(output).toContain("Checks not run: Not run: the three acceptance captures");
    expect(output).toContain("To close this task:");
  });

  it("renders no closure checklist for satisfied acceptance", () => {
    const record = inspect94({
      text: SESSION_94.replace("- **Not run:** the three acceptance captures. No Contact feedback is available here.\n", ""),
      findings: "## 2026-12-10 — Session 94 (friction capture)\n\n- Done.\n",
    });

    expect(record.acceptanceStatus.satisfied).toBe(true);
    expect(formatRecord(record).join("\n")).toContain("To close this task: nothing");
  });
});

describe("automatic verification and closeout evidence", () => {
  it("reports incomplete acceptance as a technical remediation requirement", () => {
    const record = inspect94();

    expect(record.remediation.kind).toBe("technical");
    expect(record.blockedBy.kind).toBe("technical");
    expect(record.remediation.requirements).toEqual(expect.arrayContaining([
      expect.stringContaining("Run and record: the three acceptance captures"),
    ]));
    expect(formatRecord(record).join("\n")).toContain("Remediation required: technical blocker");
    expect(formatRecord(record).join("\n")).toContain("To close this task:");
  });

  it("gives a failed check a specific remediation instead of a generic approval message", () => {
    const record = inspect94({
      text: SESSION_94.replace(
        "- **Checks:** `npm run check:docs` passed. `npm run check:evidence -- --session 94` run after this handoff.",
        "- **Checks:** `npm run check:docs` failed (2 errors).",
      ),
    });

    expect(record.state).toBe("failed");
    expect(record.closureRequirements.some((line) =>
      line.includes("Resolve the failed check") && line.includes("rerun the command"))).toBe(true);
    expect(record.remediation.kind).toBe("technical");
  });

  it("classifies a human-input wait separately from missing checks", () => {
    const record = inspect94({ humanInput: ["choose the retention period"] });

    expect(record.blockedBy.kind).toBe("human-input");
    expect(record.remediation.kind).toBe("human-input");
    expect(record.closureRequirements.some((line) =>
      line.includes("Obtain the required human decision: choose the retention period"))).toBe(true);
  });

  it("does not treat a commit or deployment assertion as sufficient acceptance", () => {
    const record = inspect94({
      text: `# Session 94: Capture friction where it happens

- **Done when:** Capture three reproducible friction notes.
- **Checks:** Follow the session rules.

## Handoff

- The feature is committed as 6521109 and deployed to production.
- **Files:** Findings.md
`,
      findings: "",
    });

    expect(record.acceptanceStatus.satisfied).toBe(false);
    expect(record.results.successes).toEqual([]);
    expect(record.remediation.kind).toBe("technical");
    expect(record.closureRequirements.some((line) =>
      line.includes("Run the named checks and record their results"))).toBe(true);
  });

  it("reports no blocker when every mandatory criterion has positive evidence", () => {
    const record = inspect94({
      text: SESSION_94.replace("- **Not run:** the three acceptance captures. No Contact feedback is available here.\n", ""),
      findings: "## 2026-12-10 — Session 94 (friction capture)\n\n- Done.\n",
    });

    expect(record.state).toBe("successful");
    expect(record.blockedBy.kind).toBe("none");
    expect(record.remediation.kind).toBe("none");
  });
});
