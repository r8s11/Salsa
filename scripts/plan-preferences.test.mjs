import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";
import {
  canonicalModelId,
  matchesModelPolicy,
  parseModelGroupRegistry,
} from "./check-plan.mjs";
import {
  addFavorite,
  orderChoices,
  readPreferences,
  recentModels,
  removeFavorite,
} from "./plan-preferences.mjs";

const SCRIPT = path.join(process.cwd(), "scripts", "plan-preferences.mjs");

const GROUPS = parseModelGroupRegistry({
  version: 1,
  aliases: { sol: "openai/gpt-6.2-sol", opus: "anthropic/claude-opus-5-5" },
  groups: {
    engineering: ["openai/gpt-6.2-sol", "opencode-go/gpt-6.2-sol"],
    design: ["anthropic/claude-opus-5-5"],
  },
});

let temporary = [];
afterEach(() => {
  for (const directory of temporary) rmSync(directory, { recursive: true, force: true });
  temporary = [];
});

function workspace() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "plan-preferences-"));
  temporary.push(directory);
  return { directory, file: path.join(directory, "model-preferences.json") };
}

describe("favorites", () => {
  it("marks a model through the shared resolver and stores only its identifier", () => {
    const { file } = workspace();
    expect(readPreferences({ file })).toEqual({ favorites: [], error: null });

    const result = addFavorite("OPUS", { file, modelGroups: GROUPS });
    expect(result).toEqual({
      ok: true,
      changed: true,
      model: "anthropic/claude-opus-5-5",
      favorites: ["anthropic/claude-opus-5-5"],
    });

    const stored = JSON.parse(readFileSync(file, "utf8"));
    expect(stored).toEqual({ version: 1, favorites: ["anthropic/claude-opus-5-5"] });
    expect(Object.keys(stored)).toEqual(["version", "favorites"]);
    expect(JSON.stringify(stored)).not.toMatch(/key|token|secret|password/i);
    expect(readPreferences({ file }).favorites).toEqual(["anthropic/claude-opus-5-5"]);
  });

  it("keeps the favorites list stable and idempotent", () => {
    const { file } = workspace();
    addFavorite("sol", { file, modelGroups: GROUPS });
    expect(addFavorite("openai/gpt-6.2-sol", { file, modelGroups: GROUPS })).toEqual({
      ok: true,
      changed: false,
      model: "openai/gpt-6.2-sol",
      favorites: ["openai/gpt-6.2-sol"],
    });
    expect(addFavorite("opus", { file, modelGroups: GROUPS }).favorites).toEqual([
      "openai/gpt-6.2-sol",
      "anthropic/claude-opus-5-5",
    ]);
  });

  it("rejects unknown, unqualified and ambiguous identifiers instead of guessing", () => {
    const { file } = workspace();
    expect(addFavorite("ghost", { file, modelGroups: GROUPS }).reason)
      .toContain("has no declared alias");
    expect(addFavorite("gpt-6.2-sol", { file, modelGroups: GROUPS }).reason)
      .toContain("ambiguous across providers");
    expect(addFavorite("", { file, modelGroups: GROUPS }).reason)
      .toBe("a model identifier is required");
    expect(readPreferences({ file }).favorites).toEqual([]);
  });

  it("removes a favorite, including one the registry no longer lists", () => {
    const { file } = workspace();
    addFavorite("sol", { file, modelGroups: GROUPS });
    expect(removeFavorite("ghost", { file, modelGroups: GROUPS }).reason)
      .toBe("ghost is not a favorite");
    expect(removeFavorite("sol", { file, modelGroups: GROUPS }).favorites).toEqual([]);

    writeFileSync(file, JSON.stringify({ version: 1, favorites: ["openai/delisted-model"] }));
    expect(removeFavorite("openai/delisted-model", { file, modelGroups: GROUPS })).toMatchObject({
      ok: true,
      favorites: [],
    });
  });
});

describe("recently assigned models", () => {
  const audit = [
    { after: { requested_model: "openai/gpt-6.2-sol" } },
    { after: { requested_models: ["openai/gpt-6.2-sol", "anthropic/claude-opus-5-5"] } },
    { after: { requested_model: "owner-choice" } },
    { after: { preferred_model: "anthropic/claude-opus-5-5", fallback_models: ["openai/gpt-6.2-sol"] } },
    { after: { requested_model: "openai/not-registered" } },
    { after: {} },
  ];

  it("reads newest first, deduplicates and ignores unknown or manual assignments", () => {
    expect(recentModels(audit, GROUPS)).toEqual([
      "anthropic/claude-opus-5-5",
      "openai/gpt-6.2-sol",
    ]);
    expect(recentModels(audit, GROUPS, { limit: 1 })).toEqual(["anthropic/claude-opus-5-5"]);
    expect(recentModels([], GROUPS)).toEqual([]);
    expect(recentModels(null, GROUPS)).toEqual([]);
  });

  it("resolves aliases in the audit history to their canonical identity", () => {
    expect(recentModels([{ after: { requested_model: "Sol" } }], GROUPS)).toEqual([
      "openai/gpt-6.2-sol",
    ]);
  });
});

describe("picker order and eligibility", () => {
  const choices = [
    { id: "anthropic/claude-opus-5-5" },
    { id: "openai/gpt-6.2-sol" },
    { id: "opencode-go/gpt-6.2-sol" },
  ];

  it("lists favorites before other models without dropping any", () => {
    expect(orderChoices(choices, ["opencode-go/gpt-6.2-sol"]).map(({ id }) => id)).toEqual([
      "opencode-go/gpt-6.2-sol",
      "anthropic/claude-opus-5-5",
      "openai/gpt-6.2-sol",
    ]);
    expect(orderChoices(choices, [])).toEqual(choices);
    expect(orderChoices(choices, ["openai/not-a-model"])).toEqual(choices);
  });

  it("never changes a reservation or eligibility", () => {
    const task = { id: 1, requested_model: "openai/gpt-6.2-sol" };
    // A favorite is not a reservation, and it does not widen the allowed set.
    expect(matchesModelPolicy(task, "openai/gpt-6.2-sol", GROUPS)).toBe(true);
    expect(matchesModelPolicy(task, "anthropic/claude-opus-5-5", GROUPS)).toBe(false);
    expect(matchesModelPolicy(task, "opencode-go/gpt-6.2-sol", GROUPS)).toBe(false);
    // Selecting a favorite maps to the same canonical identity as before.
    expect(canonicalModelId("opus", GROUPS)).toBe("anthropic/claude-opus-5-5");
  });
});

describe("plan:favorites command", () => {
  it("adds, lists and removes through the CLI, and reports recent assignments", () => {
    const { directory, file } = workspace();
    const auditFile = path.join(directory, "assignments.log");
    writeFileSync(auditFile, `${JSON.stringify({ at: "2026-12-11T00:00:00.000Z", after: { requested_model: "openai/gpt-6.2-sol" } })}\n`);
    const env = { ...process.env, SALSA_PLAN_PREFS: file, SALSA_PLAN_AUDIT: auditFile };
    const run = (...args) => execFileSync(process.execPath, [SCRIPT, ...args, "--json"], { env, encoding: "utf8" });

    expect(JSON.parse(run("add", "opus"))).toMatchObject({
      ok: true,
      model: "anthropic/claude-opus-5-5",
      favorites: ["anthropic/claude-opus-5-5"],
    });
    const listed = JSON.parse(run("list"));
    expect(listed.favorites).toEqual(["anthropic/claude-opus-5-5"]);
    expect(listed.recent).toEqual(["openai/gpt-6.2-sol"]);
    expect(JSON.parse(run("recent")).recent).toEqual(["openai/gpt-6.2-sol"]);
    expect(JSON.parse(run("remove", "opus")).favorites).toEqual([]);
  });

  it("prints a usage hint for an unknown identifier", () => {
    const { file } = workspace();
    const env = { ...process.env, SALSA_PLAN_PREFS: file };
    expect(() => execFileSync(process.execPath, [SCRIPT, "add", "ghost"], { env, encoding: "utf8", stdio: "pipe" }))
      .toThrow();
    expect(readPreferences({ file }).favorites).toEqual([]);
  });
});
