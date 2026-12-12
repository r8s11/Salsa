import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { modelIdentities, parseModelGroupRegistry } from "./check-plan.mjs";
import { buildDiscoveryCatalog } from "./plan-model-discovery.mjs";
import {
  compatibilityReport,
  compatibilitySummary,
  formatCompatibility,
  loadModelCapabilities,
  readCachedDiscovery,
} from "./plan-compat.mjs";
import { reviewPanel } from "./plan-review.mjs";

const REGISTRY = {
  version: 1,
  aliases: {
    Astra: "openai/gpt-6.2-astra",
    Opus: "anthropic/claude-opus-5-5",
    Sol: "openai/gpt-6.2-sol",
  },
  groups: {
    design: ["openai/gpt-6.2-astra", "anthropic/claude-opus-5-5"],
    frontier: ["openai/gpt-6.2-sol"],
    spare: ["opencode/deepseek-v4.1-flash-free"],
  },
  model_capabilities: {
    "openai/gpt-6.2-astra": ["edit", "images"],
    "anthropic/claude-opus-5-5": ["edit"],
    "openai/gpt-6.2-sol": ["terminal"],
  },
};

const GROUPS = parseModelGroupRegistry(REGISTRY);
const IDENTITIES = modelIdentities(GROUPS);

const HARNESSES = [
  {
    name: "cursor-agent",
    status: "verified",
    models: [{ id: "openai/gpt-6.2-astra", provider: "openai", model: "gpt-6.2-astra", name: "Astra" }],
  },
  {
    name: "opencode",
    status: "discovered",
    models: [
      { id: "openai/gpt-6.2-astra", provider: "openai", model: "gpt-6.2-astra", name: "Astra" },
      { id: "anthropic/claude-opus-5-5", provider: "anthropic", model: "claude-opus-5-5", name: "Opus" },
    ],
  },
];

const CATALOG = buildDiscoveryCatalog({ configured: IDENTITIES, harnesses: HARNESSES });
const FRESH = { status: "fresh", at: "2026-12-11T00:00:00.000Z", ageHours: 2 };

const task = (overrides) => ({
  id: 1,
  title: "Task",
  status: "todo",
  ...overrides,
});

const capabilities = () => {
  const errors = [];
  const directory = mkdtempSync(path.join(os.tmpdir(), "plan-compat-cap-"));
  temporary.push(directory);
  const file = path.join(directory, "registry.json");
  writeFileSync(file, JSON.stringify(REGISTRY));
  return { load: () => loadModelCapabilities({ file, modelGroups: GROUPS, errors }), errors };
};

let temporary = [];
afterEach(() => {
  for (const directory of temporary) rmSync(directory, { recursive: true, force: true });
  temporary = [];
});

describe("compatibility categories", () => {
  it("splits allowed models by availability without leaving the assignment", () => {
    const report = compatibilityReport(
      task({ requested_model_groups: ["design"], capabilities: ["edit"] }),
      { modelGroups: GROUPS, catalog: CATALOG, discovery: FRESH, modelCapabilities: capabilities().load() },
    );
    expect(report.allowed.map((row) => row.id)).toEqual([
      "openai/gpt-6.2-astra", "anthropic/claude-opus-5-5",
    ]);
    expect(report.counts).toMatchObject({
      allowed: 2, discoverable: 2, verified: 1, unknownAvailability: 0, restricted: 2,
    });
    expect(report.allowed.find((row) => row.id === "openai/gpt-6.2-astra").verified).toBe(true);
    expect(report.allowed.find((row) => row.id === "anthropic/claude-opus-5-5").discovered).toBe(true);
    expect(report.restricted).toEqual(["openai/gpt-6.2-sol", "opencode/deepseek-v4.1-flash-free"]);
    // No model outside the restriction is ever offered.
    const allowedIds = new Set(report.allowed.map((row) => row.id));
    expect(report.restricted.every((id) => !allowedIds.has(id))).toBe(true);
  });

  it("separates missing capabilities from unknown capability evidence", () => {
    const report = compatibilityReport(
      task({ requested_model: "openai/gpt-6.2-astra", capabilities: ["terminal"] }),
      { modelGroups: GROUPS, catalog: CATALOG, discovery: FRESH, modelCapabilities: capabilities().load() },
    );
    expect(report.allowed).toHaveLength(1);
    expect(report.allowed[0].capabilityKnown).toBe(true);
    expect(report.allowed[0].missingCapabilities).toEqual(["terminal"]);
    expect(report.counts.lackingCapabilities).toBe(1);

    const undeclared = compatibilityReport(
      task({ requested_model: "opencode/deepseek-v4.1-flash-free", capabilities: ["terminal"] }),
      { modelGroups: GROUPS, catalog: CATALOG, discovery: FRESH, modelCapabilities: capabilities().load() },
    );
    expect(undeclared.allowed[0].capabilityKnown).toBe(false);
    expect(undeclared.allowed[0].missingCapabilities).toEqual([]);
    expect(undeclared.counts.lackingCapabilities).toBe(0);
    expect(undeclared.counts.capabilityUnknown).toBe(1);
    // A name that sounds capable is not evidence either.
    expect(formatCompatibility(undeclared).join("\n"))
      .toContain("have no declared capabilities; they are not assumed capable");
  });

  it("reports unknown availability when discovery has no evidence", () => {
    const report = compatibilityReport(
      task({ requested_model_groups: ["design"] }),
      {
        modelGroups: GROUPS,
        catalog: [],
        discovery: { status: "missing" },
        modelCapabilities: new Map(),
      },
    );
    expect(report.counts.discoverable).toBe(0);
    expect(report.counts.verified).toBe(0);
    expect(report.counts.unknownAvailability).toBe(2);
    expect(formatCompatibility(report).join("\n")).toContain("not cached (run npm run plan:models)");
    expect(compatibilitySummary(report)).toContain("discovery cache missing");
  });

  it("handles preferred, any and owner-choice assignments", () => {
    const preferred = compatibilityReport(
      task({ preferred_model: "openai/gpt-6.2-sol", fallback_models: ["opencode/deepseek-v4.1-flash-free"] }),
      { modelGroups: GROUPS, catalog: CATALOG, discovery: FRESH },
    );
    expect(preferred.allowed.map((row) => row.id)).toEqual([
      "openai/gpt-6.2-sol", "opencode/deepseek-v4.1-flash-free",
    ]);
    expect(preferred.counts.restricted).toBe(2);

    const any = compatibilityReport(task({}), { modelGroups: GROUPS, catalog: CATALOG, discovery: FRESH });
    expect(any.counts.allowed).toBe(IDENTITIES.length);
    expect(any.counts.restricted).toBe(0);

    const manual = compatibilityReport(task({ requested_model: "owner-choice" }), {
      modelGroups: GROUPS, catalog: CATALOG, discovery: FRESH,
    });
    expect(manual.counts.allowed).toBe(0);
    expect(manual.counts.restricted).toBe(0);
  });

  it("reports the three discovery states and stays read-only", () => {
    const sourceTask = task({ requested_model_groups: ["design"] });
    const snapshot = JSON.stringify(sourceTask);
    const report = compatibilityReport(sourceTask, {
      modelGroups: GROUPS, catalog: CATALOG, discovery: FRESH, modelCapabilities: capabilities().load(),
    });
    const text = formatCompatibility(report).join("\n");
    expect(text).toContain("Verified accessible:");
    expect(text).toContain("Currently discoverable only:");
    expect(text).toContain("Restricted by the task assignment (2)");
    expect(text).toContain("no model was selected, assigned or started");
    expect(JSON.stringify(sourceTask)).toBe(snapshot);
    expect(compatibilitySummary(report)).toContain("2 allowed");
    expect(compatibilitySummary(report)).toContain("1 verified");
  });
});

describe("capability evidence and cache", () => {
  it("reads only declared capabilities through the registry", () => {
    const { load, errors } = capabilities();
    const declared = load();
    expect(errors).toEqual([]);
    expect([...declared.get("openai/gpt-6.2-astra")]).toEqual(["edit", "images"]);
    expect(declared.has("opencode/deepseek-v4.1-flash-free")).toBe(false);

    const directory = mkdtempSync(path.join(os.tmpdir(), "plan-compat-bad-"));
    temporary.push(directory);
    const file = path.join(directory, "registry.json");
    writeFileSync(file, JSON.stringify({
      version: 1,
      groups: REGISTRY.groups,
      model_capabilities: {
        "openai/gpt-6.2-sol": ["terminal", "telepathy"],
        "openai/nope": ["edit"],
      },
    }));
    const badErrors = [];
    loadModelCapabilities({ file, modelGroups: GROUPS, errors: badErrors });
    expect(badErrors.join("\n")).toContain('unknown capability "telepathy"');
    expect(badErrors.join("\n")).toContain('"openai/nope" is not a registered model');
  });

  it("reads the bounded discovery cache and marks stale data", () => {
    const directory = mkdtempSync(path.join(os.tmpdir(), "plan-compat-cache-"));
    temporary.push(directory);
    const cachePath = path.join(directory, "discovery.json");
    const configured = IDENTITIES;
    expect(readCachedDiscovery({ cachePath, configured }).status).toBe("missing");

    const entries = {
      opencode: {
        at: "2026-12-11T00:00:00.000Z",
        availability: "discovered",
        models: [{ id: "anthropic/claude-opus-5-5", provider: "anthropic", model: "claude-opus-5-5", name: "Opus" }],
      },
    };
    writeFileSync(cachePath, JSON.stringify({ version: 1, entries }));
    const fresh = readCachedDiscovery({
      cachePath, configured, now: new Date("2026-12-11T02:00:00.000Z"),
    });
    expect(fresh.status).toBe("fresh");
    expect(fresh.catalog.find((row) => row.id === "anthropic/claude-opus-5-5").status)
      .toContain("discovered");

    const stale = readCachedDiscovery({
      cachePath, configured, now: new Date("2026-12-13T00:00:00.000Z"),
    });
    expect(stale.status).toBe("stale");
    expect(stale.ageHours).toBeGreaterThan(24);
    expect(stale.catalog).toHaveLength(fresh.catalog.length);

    writeFileSync(cachePath, "{not json");
    expect(readCachedDiscovery({ cachePath, configured }).status).toBe("error");
  });

  it("integrates one concise line into the review panel", () => {
    const report = compatibilityReport(
      task({ requested_model_groups: ["design"] }),
      { modelGroups: GROUPS, catalog: CATALOG, discovery: FRESH },
    );
    const lines = reviewPanel({ id: 1, title: "Task", status: "todo", needs: [] }, {
      compatibility: compatibilitySummary(report),
    });
    expect(lines).toContain(`Compatibility: ${compatibilitySummary(report)}`);
  });
});

describe("compat CLI", () => {
  it("reports a task from fixtures without touching the live plan", () => {
    const directory = mkdtempSync(path.join(os.tmpdir(), "plan-compat-cli-"));
    temporary.push(directory);
    const backlog = path.join(directory, "backlog.yaml");
    writeFileSync(backlog, `version: 1
tasks:
  - id: 1
    title: "Design"
    stage: "S"
    status: "todo"
    source: "phases.md"
    playbook: "sessions/001.md"
    needs: []
    capabilities: ["edit"]
    requested_model_groups: ["design"]
`);
    const registry = path.join(directory, "registry.json");
    writeFileSync(registry, JSON.stringify(REGISTRY));
    const cache = path.join(directory, "cache.json");
    writeFileSync(cache, JSON.stringify({
      version: 1,
      entries: {
        "cursor-agent": {
          at: new Date().toISOString(),
          availability: "verified",
          models: [{ id: "openai/gpt-6.2-astra", provider: "openai", model: "gpt-6.2-astra", name: "Astra" }],
        },
      },
    }));
    const env = {
      ...process.env,
      SALSA_PLAN_BACKLOG: backlog,
      SALSA_PLAN_MODEL_GROUPS: registry,
      SALSA_PLAN_MODEL_CACHE: cache,
    };
    const result = spawnSync(process.execPath, ["scripts/plan-compat.mjs", "1", "--json"], {
      cwd: path.resolve("."), env, encoding: "utf8",
    });
    expect(result.status).toBe(0);
    const payload = JSON.parse(result.stdout);
    expect(payload.report.counts).toMatchObject({
      allowed: 2, discoverable: 1, verified: 1, unknownAvailability: 1, restricted: 2,
    });

    const cachedOff = spawnSync(
      process.execPath,
      ["scripts/plan-compat.mjs", "1", "--no-discovery", "--json"],
      { cwd: path.resolve("."), env, encoding: "utf8" },
    );
    const offPayload = JSON.parse(cachedOff.stdout);
    expect(offPayload.report.discovery.status).toBe("disabled");
    expect(offPayload.report.counts.unknownAvailability).toBe(2);
  });
});
