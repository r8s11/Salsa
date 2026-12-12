import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseBacklog, parseModelGroupRegistry, canonicalizePolicyAssignment } from "./check-plan.mjs";
import {
  assignmentFromMetadata,
  assignmentOf,
  parseAssignmentText,
  performAssignmentChange,
  previousAssignment,
} from "./plan-assign.mjs";
import {
  addFavorite,
  readPresets,
  readPreferences,
  removePreset,
  savePreset,
  writePreferences,
} from "./plan-preferences.mjs";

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
    status: "in review"
    source: "phases.md"
    playbook: "sessions/002-second.md"
    model: "openai/gpt-6.2-sol"
    date: "2026-12-10"
    needs: []
    requested_model: "owner-choice"
  - id: 3
    title: "Third"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/003-third.md"
    needs: [1]
    requested_model_groups: ["design"]
`;

const TRACKER = `| ID | Stage | Task | Needs | Status | Model | Date |
|----|-------|------|-------|--------|-------|------|
| 1 | S | [First](sessions/001-first.md) | — | todo |  |  |
| 2 | S | [Second](sessions/002-second.md) | — | in review | reserved: owner-choice |  |
| 3 | S | [Third](sessions/003-third.md) | 1 | todo | reserved group: design |  |
`;

const GROUPS = parseModelGroupRegistry({
  version: 1,
  aliases: { Sol: "openai/gpt-6.2-sol", Opus: "anthropic/claude-opus-5-5" },
  groups: {
    design: ["openai/gpt-6.2-astra", "anthropic/claude-opus-5-5"],
    frontier: ["openai/gpt-6.2-sol"],
  },
});

let temporary = [];
afterEach(() => {
  for (const directory of temporary) rmSync(directory, { recursive: true, force: true });
  temporary = [];
});

function workspace() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "plan-shortcuts-"));
  temporary.push(directory);
  const file = path.join(directory, "backlog.yaml");
  writeFileSync(file, FIXTURE);
  const tracker = path.join(directory, "phases.md");
  writeFileSync(tracker, TRACKER);
  return {
    directory,
    file,
    tracker,
    prefs: path.join(directory, "model-preferences.json"),
    audit: path.join(directory, "assignments.log"),
  };
}

const tasks = () => {
  const errors = [];
  const parsed = parseBacklog(FIXTURE, errors);
  expect(errors).toEqual([]);
  return parsed;
};

describe("repeat the previous assignment", () => {
  it("reads the newest recorded assignment, including every policy", () => {
    const entries = [
      { at: "t1", command: "assign", taskId: 1, after: { requested_model: "openai/gpt-6.2-sol" } },
      { at: "t2", command: "unassign", taskId: 2, after: {} },
      { at: "t3", command: "assign", taskId: 3, after: { requested_model_groups: ["design"] } },
    ];
    expect(previousAssignment(entries)).toEqual({
      assignment: { policy: "groups", groups: ["design"] },
      entry: entries[2],
    });
    expect(previousAssignment([entries[1]])).toBeNull();
    expect(previousAssignment([])).toBeNull();
  });

  it("round-trips recorded metadata without losing the policy", () => {
    expect(assignmentFromMetadata({ requested_model: "openai/gpt-6.2-sol" }))
      .toEqual({ policy: "one", model: "openai/gpt-6.2-sol" });
    expect(assignmentFromMetadata({ requested_models: ["a/x", "b/y"] }))
      .toEqual({ policy: "models", models: ["a/x", "b/y"] });
    expect(assignmentFromMetadata({ requested_model_groups: ["design"] }))
      .toEqual({ policy: "groups", groups: ["design"] });
    expect(assignmentFromMetadata({ preferred_model: "a/x", fallback_models: ["b/y"] }))
      .toEqual({ policy: "preferred", preferred: "a/x", fallback: ["b/y"] });
    expect(assignmentFromMetadata({ requested_model: "owner-choice" }))
      .toEqual({ policy: "manual" });
    expect(assignmentFromMetadata({})).toEqual({ policy: "none" });
  });
});

describe("copy another task's assignment", () => {
  it("copies only assignment fields and validates the copied identity", () => {
    const source = tasks().find((task) => task.id === 2);
    const copied = assignmentFromMetadata(assignmentOf(source));
    expect(copied).toEqual({ policy: "manual" });

    const workspacePlan = parseBacklog(FIXTURE, []);
    expect(workspacePlan.find((task) => task.id === 2)).toMatchObject({
      model: "openai/gpt-6.2-sol", date: "2026-12-10",
    });

    const { file, tracker, audit } = workspace();
    const result = performAssignmentChange({
      file,
      tracker,
      audit,
      id: 1,
      assignment: copied,
      groups: GROUPS,
      owner: "agent-a",
    });
    expect(result.ok).toBe(true);
    expect(result.after).toEqual({ requested_model: "owner-choice" });
    // Execution history and unrelated fields are not copied or overwritten.
    const after = parseBacklog(readFileSync(file, "utf8"), []).find((task) => task.id === 1);
    expect(after).not.toHaveProperty("model");
    expect(after).not.toHaveProperty("date");
    expect(after).toMatchObject({ stage: "S", status: "todo", needs: [] });
  });

  it("rejects a copied identity the current registry no longer knows", () => {
    const copied = assignmentFromMetadata({ requested_model: "openai/retired-model" });
    expect(canonicalizePolicyAssignment(copied, GROUPS).error)
      .toContain("unknown model identifier");
    const { file, tracker, audit } = workspace();
    const result = performAssignmentChange({
      file, tracker, audit, id: 1, assignment: copied, groups: GROUPS,
    });
    expect(result.ok).toBe(false);
    expect(readFileSync(file, "utf8")).toBe(FIXTURE);
  });

  it("keeps an actively claimed target untouched", () => {
    const { file, tracker, audit } = workspace();
    const result = performAssignmentChange({
      file,
      tracker,
      audit,
      id: 1,
      assignment: { policy: "one", model: "Sol" },
      groups: GROUPS,
      claims: [{ sessionId: 1, owner: "agent-b", state: "active", heartbeatAt: "2026-12-11T00:00:00.000Z" }],
    });
    expect(result.ok).toBe(false);
    expect(result.reason).toContain("actively claimed by agent-b");
    expect(readFileSync(file, "utf8")).toBe(FIXTURE);
  });
});

describe("saved assignment presets", () => {
  it("saves, lists and removes presets next to favorites", () => {
    const { prefs } = workspace();
    addFavorite("Sol", { file: prefs, modelGroups: GROUPS });
    const saved = savePreset("design-team", "group design", { file: prefs });
    expect(saved.ok).toBe(true);
    expect(saved.assignment).toEqual({ policy: "groups", groups: ["design"] });
    expect(readPreferences({ file: prefs }).favorites).toEqual(["openai/gpt-6.2-sol"]);
    expect(readPresets({ file: prefs }).presets).toEqual({
      "design-team": { policy: "groups", groups: ["design"] },
    });

    // Writing favorites again keeps the presets.
    writePreferences(readPreferences({ file: prefs }).favorites, { file: prefs });
    expect(readPresets({ file: prefs }).presets["design-team"]).toBeTruthy();

    expect(savePreset("solo", "model Sol", { file: prefs }).ok).toBe(true);
    expect(savePreset("duo", "models Sol,Opus", { file: prefs }).ok).toBe(true);
    expect(savePreset("manual", "manual", { file: prefs }).ok).toBe(true);
    expect(readPresets({ file: prefs }).presets.solo).toEqual({ policy: "one", model: "Sol" });

    expect(removePreset("duo", { file: prefs }).ok).toBe(true);
    expect(readPresets({ file: prefs }).presets.duo).toBeUndefined();
    expect(removePreset("duo", { file: prefs }).ok).toBe(false);
  });

  it("rejects invalid names and policy text, and skips corrupt entries", () => {
    const { prefs } = workspace();
    expect(savePreset("bad name", "model Sol", { file: prefs }).reason)
      .toContain("preset name");
    expect(savePreset("bad", "banana", { file: prefs }).reason).toContain("unknown policy");
    expect(savePreset("empty", "model", { file: prefs }).reason).toContain("exactly one");

    writeFileSync(prefs, JSON.stringify({
      version: 1,
      favorites: [],
      presets: {
        good: { policy: "one", model: "openai/gpt-6.2-sol" },
        broken: { policy: "models", models: [] },
        weird: "nope",
      },
    }));
    expect(Object.keys(readPresets({ file: prefs }).presets)).toEqual(["good"]);
  });

  it("applies a preset through the validated write path and revalidates its ids", () => {
    const { file, tracker, audit, prefs } = workspace();
    savePreset("second", "manual", { file: prefs });
    const preset = readPresets({ file: prefs }).presets.second;
    const canonical = canonicalizePolicyAssignment(preset, GROUPS);
    expect(canonical.error).toBeUndefined();
    const result = performAssignmentChange({
      file, tracker, audit, id: 1, assignment: canonical.assignment, groups: GROUPS,
    });
    expect(result.ok).toBe(true);
    expect(result.after).toEqual({ requested_model: "owner-choice" });

    // A preset whose model was delisted afterwards is refused, not guessed.
    savePreset("stale", "model openai/retired-model", { file: prefs });
    const stale = readPresets({ file: prefs }).presets.stale;
    expect(canonicalizePolicyAssignment(stale, GROUPS).error).toContain("unknown model");
  });

  it("round-trips through the preset CLI without touching the live plan", () => {
    const { prefs, directory } = workspace();
    const env = { ...process.env, SALSA_PLAN_PREFS: prefs };
    const cli = (args) => spawnSync(process.execPath, ["scripts/plan-preferences.mjs", "preset", ...args], {
      cwd: path.resolve("."), env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    });

    const saved = cli(["save", "design-team", "group", "design"]);
    expect(saved.status).toBe(0);
    expect(saved.stdout).toContain("Preset saved: design-team → groups");

    const listed = cli(["list", "--json"]);
    expect(listed.status).toBe(0);
    expect(JSON.parse(listed.stdout).presets["design-team"])
      .toEqual({ policy: "groups", groups: ["design"] });

    expect(cli(["remove", "design-team"]).status).toBe(0);
    expect(JSON.parse(cli(["list", "--json"]).stdout).presets).toEqual({});
    expect(existsSync(path.join(directory, "assignments.log"))).toBe(false);
  });
});

describe("assignment text", () => {
  it("parses the same policies the picker offers", () => {
    expect(parseAssignmentText("model Sol")).toEqual({ assignment: { policy: "one", model: "Sol" } });
    expect(parseAssignmentText("models Sol,Opus").assignment).toEqual({
      policy: "models", models: ["Sol", "Opus"],
    });
    expect(parseAssignmentText("group design").assignment).toEqual({
      policy: "groups", groups: ["design"],
    });
    expect(parseAssignmentText("prefer Sol fallback Opus").assignment).toEqual({
      policy: "preferred", preferred: "Sol", fallback: ["Opus"],
    });
    expect(parseAssignmentText("manual").assignment).toEqual({ policy: "manual" });
    expect(parseAssignmentText("any").assignment).toEqual({ policy: "none" });
    expect(parseAssignmentText("banana").error).toContain("unknown policy");
  });
});
