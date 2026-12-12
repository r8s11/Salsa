import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  MODEL_GROUPS_FILE,
  canonicalizePolicyAssignment,
  canonicalModelId,
  matchesReservation,
  modelResolutionError,
  parseBacklog,
  parseModelGroupRegistry,
} from "./check-plan.mjs";
import {
  addAlias,
  aliasEntries,
  readRegistryDocument,
  removeAlias,
  reservationsUsingAlias,
  validateRegistry,
  writeRegistryDocument,
} from "./plan-alias.mjs";

const FIXTURE = {
  version: 1,
  aliases: { sol: "openai/gpt-6.2-sol" },
  groups: {
    engineering: ["openai/gpt-6.2-sol", "opencode-go/gpt-6.2-sol"],
    design: ["anthropic/claude-opus-5-5"],
  },
};

let temporary = [];
afterEach(() => {
  for (const directory of temporary) rmSync(directory, { recursive: true, force: true });
  temporary = [];
});

function workspace() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "plan-alias-"));
  temporary.push(directory);
  return directory;
}

function groupsOf(document) {
  const { groups, errors } = validateRegistry(document);
  expect(errors).toEqual([]);
  return groups;
}

describe("shipped aliases", () => {
  const shipped = validateRegistry(readRegistryDocument(MODEL_GROUPS_FILE).document);

  it("lists the convenient aliases against their provider-qualified models", () => {
    expect(shipped.errors).toEqual([]);
    const aliases = Object.fromEntries(aliasEntries(shipped.groups).map(({ alias, model }) => [alias, model]));
    expect(aliases).toEqual({
      astra: "openai/gpt-6.2-astra",
      flash: "opencode-go/deepseek-v4.1-flash",
      flint: "openrouter/recursive/flint-v1.1:free",
      neon: "openrouter/google/gemini-4-neon",
      opus: "anthropic/claude-opus-5-5",
      sol: "openai/gpt-6.2-sol",
      sonnet: "anthropic/claude-sonnet-5-5",
    });
  });

  it("resolves each alias to exactly the declared model, never another provider", () => {
    for (const [alias, target] of shipped.aliases) {
      expect(canonicalModelId(alias, shipped.groups), alias).toBe(target);
      expect(canonicalModelId(target, shipped.groups), target).toBe(target);
      expect(modelResolutionError(alias, shipped.groups), alias).toBeNull();
    }
    // The same basename exists on another provider; the alias keeps its own.
    expect(canonicalModelId("opus", shipped.groups)).not.toBe("openrouter/anthropic/claude-opus-5.5");
    expect(aliasEntries(shipped.groups).find(({ alias }) => alias === "neon").groups).toEqual(["design"]);
  });

  it("uses the one resolver for assignment, reservation and claim-time checks", () => {
    expect(canonicalizePolicyAssignment({ policy: "one", model: "neon" }, shipped.groups))
      .toEqual({ assignment: { policy: "one", model: "openrouter/google/gemini-4-neon" } });
    expect(matchesReservation("Astra", "openai/gpt-6.2-astra", shipped.groups)).toBe(true);
    expect(matchesReservation("Astra", "opencode-go/gpt-6.2-astra", shipped.groups)).toBe(false);
  });
});

describe("adding aliases", () => {
  it("adds a distinct alias for a registered model and persists it", () => {
    const result = addAlias(FIXTURE, "Opus", "anthropic/claude-opus-5-5");
    expect(result.ok).toBe(true);
    expect(result.document.aliases).toEqual({
      opus: "anthropic/claude-opus-5-5",
      sol: "openai/gpt-6.2-sol",
    });

    const file = path.join(workspace(), "registry.json");
    writeRegistryDocument(result.document, file);
    const reread = validateRegistry(JSON.parse(readFileSync(file, "utf8")));
    expect(reread.errors).toEqual([]);
    expect(canonicalModelId("opus", reread.groups)).toBe("anthropic/claude-opus-5-5");
  });

  it("never repoints an existing alias, so no model or provider is substituted", () => {
    expect(addAlias(FIXTURE, "sol", "opencode-go/gpt-6.2-sol")).toEqual({
      ok: false,
      reason: "alias \"sol\" already points to openai/gpt-6.2-sol; remove it before pointing it at another model",
    });
    expect(addAlias(FIXTURE, "SOL", "openai/gpt-6.2-sol")).toEqual({
      ok: false,
      reason: "alias \"sol\" already points to openai/gpt-6.2-sol",
    });
  });

  it("rejects a target no group registers and a target that is not provider-qualified", () => {
    expect(addAlias(FIXTURE, "ghost", "openai/gpt-9-ghost").reason)
      .toContain("which no model group registers");
    expect(addAlias(FIXTURE, "sol2", "gpt-6.2-sol").reason)
      .toContain("must point to a provider-qualified model");
  });

  it("rejects an alias name that reads as a basename two providers share", () => {
    const ambiguous = {
      version: 1,
      aliases: {},
      groups: {
        design: ["openai/gemini-4-neon"],
        economy: ["openrouter/google/gemini-4-neon"],
      },
    };
    const result = addAlias(ambiguous, "gemini-4-neon", "openai/gemini-4-neon");
    expect(result.ok).toBe(false);
    expect(result.reason).toContain("ambiguous");
    expect(result.reason).toContain("openai/gemini-4-neon, openrouter/google/gemini-4-neon");

    // The bare name stays ambiguous at resolution time as well; nothing guesses a provider.
    const groups = groupsOf(ambiguous);
    expect(modelResolutionError("gemini-4-neon", groups)).toContain("ambiguous across providers");
  });
});

describe("removing aliases", () => {
  it("removes a declared alias and drops it from resolution", () => {
    const result = removeAlias(FIXTURE, "Sol");
    expect(result.ok).toBe(true);
    expect(result.document.aliases).toEqual({});
    expect(canonicalModelId("sol", groupsOf(result.document))).toBeNull();
    expect(canonicalModelId("openai/gpt-6.2-sol", groupsOf(result.document))).toBe("openai/gpt-6.2-sol");
  });

  it("preserves legacy reservations by refusing to remove an alias they spell", () => {
    expect(removeAlias(FIXTURE, "sol", { reservedBy: [12, 34] })).toEqual({
      ok: false,
      reason: "alias \"sol\" is used by open reservation(s) 12, 34; complete or reassign them, or pass --force",
    });
    expect(removeAlias(FIXTURE, "sol", { reservedBy: [12], force: true }).ok).toBe(true);
  });

  it("reports an unknown alias instead of inventing one", () => {
    expect(removeAlias(FIXTURE, "ghost")).toEqual({ ok: false, reason: "no alias \"ghost\" is declared" });
  });

  it("finds reservations by the legacy alias spelling", () => {
    const errors = [];
    const tasks = parseBacklog(`version: 1
tasks:
  - id: 1
    requested_model: Sol
  - id: 2
    requested_models: [Sol, openai/gpt-6.2-sol]
  - id: 3
    requested_model: openai/gpt-6.2-sol
`, errors);
    expect(errors).toEqual([]);
    expect(reservationsUsingAlias(tasks, "sol")).toEqual([1, 2]);
    expect(reservationsUsingAlias(tasks, "astra")).toEqual([]);
  });
});

describe("registry parsing", () => {
  it("rejects an ambiguous alias in the registry itself", () => {
    const errors = [];
    parseModelGroupRegistry({
      version: 1,
      aliases: { "gemini-4-neon": "openai/gemini-4-neon" },
      groups: { design: ["openai/gemini-4-neon"], economy: ["openrouter/google/gemini-4-neon"] },
    }, errors);
    expect(errors[0]).toContain("ambiguous");
  });

  it("keeps the existing duplicate and outside-registry rejections", () => {
    const errors = [];
    const parsed = parseModelGroupRegistry({
      version: 1,
      aliases: { sol: "openai/gpt-6.2-sol", ghost: "openai/gpt-9-ghost" },
      groups: { engineering: ["openai/gpt-6.2-sol"] },
    }, errors);
    expect(errors).toEqual([
      "scripts/plan-model-groups.json: alias \"ghost\" points to \"openai/gpt-9-ghost\", "
      + "which no model group registers",
    ]);
    expect(canonicalModelId("ghost", parsed)).toBeNull();
  });
});
