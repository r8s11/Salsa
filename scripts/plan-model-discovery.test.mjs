import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  CACHE_TTL_MS,
  DISCOVERY_HARNESSES,
  MAX_MODELS_PER_HARNESS,
  NO_LIST_INTERFACE,
  buildDiscoveryCatalog,
  createFileCache,
  discoverModels,
  formatDiscoveryReport,
  parseCursorModels,
  parseOpencodeModels,
  parsePiModels,
  resolveModelDiscovery,
  whichSync,
} from "./plan-model-discovery.mjs";

const NOW = new Date("2026-06-01T00:00:00.000Z");
const now = () => NOW;

const temporary = [];
afterEach(() => {
  while (temporary.length) rmSync(temporary.pop(), { recursive: true, force: true });
});

function tempDir(prefix) {
  const directory = mkdtempSync(path.join(os.tmpdir(), prefix));
  temporary.push(directory);
  return directory;
}

describe("listing parsers", () => {
  it("parses opencode ids and drops everything that is not provider/model", () => {
    const text = [
      "anthropic/claude-opus-5-5",
      "",
      "9router/mycombo",
      "openrouter/recursive/flint-v1.1:free",
      "anthropic/claude-opus-5-5", // duplicate
      "no-slash-here",
      "trailing/",
      "/leading",
      "has spaces/model",
      "junk line without slash",
    ].join("\n");
    expect(parseOpencodeModels(text)).toEqual([
      { provider: "anthropic", model: "claude-opus-5-5", id: "anthropic/claude-opus-5-5", name: "claude-opus-5-5" },
      { provider: "9router", model: "mycombo", id: "9router/mycombo", name: "mycombo" },
      { provider: "openrouter", model: "recursive/flint-v1.1:free", id: "openrouter/recursive/flint-v1.1:free", name: "recursive/flint-v1.1:free" },
    ]);
  });

  it("caps a listing at the per-harness bound", () => {
    const text = Array.from({ length: MAX_MODELS_PER_HARNESS + 20 }, (_, index) => `p/model-${index}`).join("\n");
    expect(parseOpencodeModels(text)).toHaveLength(MAX_MODELS_PER_HARNESS);
  });

  it("parses pi rows and skips the header and malformed rows", () => {
    const text = [
      "provider      model                       context  max-out  thinking  images",
      "anthropic     claude-opus-5-5             1M       128K     yes       yes",
      "opencode-go   deepseek-v4.1-flash         200K     64K      no        no",
      "only-one-field",
      "",
    ].join("\n");
    expect(parsePiModels(text)).toEqual([
      { provider: "anthropic", model: "claude-opus-5-5", id: "anthropic/claude-opus-5-5", name: "claude-opus-5-5" },
      { provider: "opencode-go", model: "deepseek-v4.1-flash", id: "opencode-go/deepseek-v4.1-flash", name: "deepseek-v4.1-flash" },
    ]);
  });

  it("parses cursor-agent ids with display names and no provider namespace", () => {
    const text = [
      "Available models",
      "",
      "auto - Auto (default)",
      "gpt-5.3-codex - Codex 5.3",
      "claude-opus-5-thinking-high - Claude Opus 5 1M Thinking",
      "line without a dash separator",
    ].join("\n");
    expect(parseCursorModels(text)).toEqual([
      { provider: null, model: "auto", id: "auto", name: "Auto (default)" },
      { provider: null, model: "gpt-5.3-codex", id: "gpt-5.3-codex", name: "Codex 5.3" },
      { provider: null, model: "claude-opus-5-thinking-high", id: "claude-opus-5-thinking-high", name: "Claude Opus 5 1M Thinking" },
    ]);
  });
});

describe("bounded harness table", () => {
  it("keeps the probe surface fixed and small", () => {
    expect(DISCOVERY_HARNESSES.map((harness) => harness.name)).toEqual(["opencode", "pi", "cursor-agent"]);
    expect(DISCOVERY_HARNESSES.map((harness) => harness.interface)).toEqual([
      "opencode models", "pi --list-models", "cursor-agent models",
    ]);
    expect(DISCOVERY_HARNESSES.map((harness) => harness.availability)).toEqual(["discovered", "discovered", "verified"]);
    expect(NO_LIST_INTERFACE).toEqual(["claude", "codex", "omp", "hermes"]);
  });

  it("finds executables on PATH without a subprocess", () => {
    const directory = tempDir("plan-which-");
    const bin = path.join(directory, "harness");
    writeFileSync(bin, "#!/bin/sh\n");
    chmodSync(bin, 0o755);
    expect(whichSync("harness", { pathEnv: `${path.delimiter}${directory}` })).toBe(bin);
    expect(whichSync("missing", { pathEnv: directory })).toBeNull();
    expect(whichSync("harness", { pathEnv: "" })).toBeNull();
    expect(whichSync("with/slash", { pathEnv: directory })).toBeNull();
  });
});

const HARNESSES = [
  { name: "alpha", command: "alpha", args: ["models"], interface: "alpha models", availability: "discovered", parse: parseOpencodeModels },
  { name: "beta", command: "beta", args: ["--list"], interface: "beta --list", availability: "verified", parse: parseCursorModels },
];

function memoryCache(entries = {}) {
  const state = { data: { version: 1, entries }, writes: 0 };
  return {
    state,
    read: () => state.data,
    write: (data) => {
      state.writes += 1;
      state.data = data;
    },
  };
}

describe("discoverModels", () => {
  it("probes each listing harness once and classifies by interface guarantee", async () => {
    const cache = memoryCache();
    const runCalls = [];
    const run = async ({ command }) => {
      runCalls.push(command);
      return command === "alpha" ? "a/one\na/two\n" : "cursor-x - Cursor X\n";
    };
    const which = (command) => `/bin/${command}`;
    const result = await discoverModels({ harnesses: HARNESSES, which, run, cache, now });

    expect(runCalls).toEqual(["alpha", "beta"]);
    expect(result.harnesses.map((harness) => [harness.name, harness.status, harness.count, harness.source])).toEqual([
      ["alpha", "discovered", 2, "probe"],
      ["beta", "verified", 1, "probe"],
    ]);
    expect(result.cacheWritten).toBe(true);
  });

  it("reports missing binaries and unsupported interfaces without running anything", async () => {
    const runCalls = [];
    const result = await discoverModels({
      harnesses: HARNESSES,
      which: (command) => (command === "alpha" ? null : `/bin/${command}`),
      run: async (options) => {
        runCalls.push(options.command);
        return "cursor-x - Cursor X\n";
      },
      now,
    });
    expect(runCalls).toEqual(["beta"]);
    expect(result.harnesses[0]).toMatchObject({ name: "alpha", status: "not-installed" });
  });

  it("reuses a fresh cache entry instead of probing", async () => {
    const cache = memoryCache({
      alpha: { at: NOW.toISOString(), availability: "discovered", models: [{ provider: "a", model: "one", id: "a/one", name: "one" }] },
      beta: { at: NOW.toISOString(), availability: "verified", models: [{ provider: null, model: "cursor-x", id: "cursor-x", name: "Cursor X" }] },
    });
    const result = await discoverModels({
      harnesses: HARNESSES,
      which: () => "/bin/x",
      run: async () => { throw new Error("must not probe"); },
      cache,
      now,
    });
    expect(result.harnesses.map((harness) => harness.source)).toEqual(["cache", "cache"]);
    expect(result.cacheWritten).toBe(false);
    expect(result.harnesses[0].count).toBe(1);
  });

  it("re-probes stale entries, honours --refresh, and never caches failures", async () => {
    const staleAt = new Date(NOW.getTime() - CACHE_TTL_MS - 1000).toISOString();
    const cache = memoryCache({ alpha: { at: staleAt, availability: "discovered", models: [{ id: "a/old", provider: "a", model: "old", name: "old" }] } });
    let calls = 0;
    const run = async ({ command }) => {
      calls += 1;
      if (command === "alpha") throw new Error("interface exploded\nsecond line");
      return "cursor-x - Cursor X\n";
    };
    const first = await discoverModels({ harnesses: HARNESSES, which: () => "/bin/x", run, cache, now });
    expect(calls).toBe(2);
    expect(first.harnesses[0]).toMatchObject({ status: "error", detail: "interface exploded" });
    expect(first.harnesses[1].status).toBe("verified");
    expect(Object.keys(cache.state.data.entries)).toEqual(["beta"]);

    const refreshed = await discoverModels({
      harnesses: HARNESSES, which: () => "/bin/x", run: async () => { calls += 1; return "a/one\n"; }, cache, refresh: true, now,
    });
    expect(calls).toBe(4); // refresh re-probes both harnesses even though beta was fresh
    expect(refreshed.harnesses.every((harness) => harness.source === "probe")).toBe(true);
  });

  it("treats an empty listing as unverified and skips discovery when disabled", async () => {
    const cache = memoryCache();
    const empty = await discoverModels({
      harnesses: [HARNESSES[0]], which: () => "/bin/x", run: async () => "\n   \n", cache, now,
    });
    expect(empty.harnesses[0].status).toBe("empty");
    expect(Object.keys(cache.state.data.entries)).toEqual([]);

    const disabled = await resolveModelDiscovery({ enabled: false });
    expect(disabled).toMatchObject({ enabled: false, harnesses: [], cachePath: null });
  });
});

describe("resolveModelDiscovery", () => {
  it("persists successful listings to the file cache and serves them next run", async () => {
    const cachePath = path.join(tempDir("plan-cache-"), "discovery.json");
    const first = await resolveModelDiscovery({
      cachePath, which: () => "/bin/x", run: async () => "a/one\na/two\n", now,
    });
    expect(first.cacheWritten).toBe(true);
    expect(existsSync(cachePath)).toBe(true);

    const second = await resolveModelDiscovery({
      cachePath, which: () => "/bin/x", run: async () => { throw new Error("must not probe"); }, now,
    });
    expect(second.harnesses.find((harness) => harness.name === "opencode")).toMatchObject({
      status: "discovered", source: "cache", count: 2,
    });
    expect(readFileSync(cachePath, "utf8")).toContain('"version": 1');
  });

  it("reports known harnesses without a listing interface, installed or not", async () => {
    const discovery = await resolveModelDiscovery({
      cachePath: path.join(tempDir("plan-cache-"), "discovery.json"),
      which: (command) => (command === "claude" ? "/bin/claude" : null),
      run: async () => "a/one\n",
      now,
    });
    const skipped = discovery.harnesses.filter((harness) => NO_LIST_INTERFACE.includes(harness.name));
    expect(skipped.map((harness) => [harness.name, harness.status])).toEqual([
      ["claude", "no-interface"], ["codex", "not-installed"],
      ["omp", "not-installed"], ["hermes", "not-installed"],
    ]);
    expect(discovery.harnesses).toHaveLength(DISCOVERY_HARNESSES.length + NO_LIST_INTERFACE.length);
  });

  it("reads and writes a real cache file with a bounded shape", () => {
    const cachePath = path.join(tempDir("plan-cache-"), "nested", "discovery.json");
    const cache = createFileCache(cachePath);
    cache.write({ version: 1, entries: { alpha: { at: NOW.toISOString(), availability: "discovered", models: [] } } });
    expect(cache.read()).toEqual({ version: 1, entries: { alpha: { at: NOW.toISOString(), availability: "discovered", models: [] } } });
    cache.write({ version: 1, entries: {} });
    expect(createFileCache(cachePath).read()).toEqual({ version: 1, entries: {} });
  });
});

describe("buildDiscoveryCatalog", () => {
  const configured = [
    { id: "anthropic/claude-opus-5-5", groups: ["design"], aliases: ["opus"] },
    { id: "openrouter/recursive/flint-v1.1:free", groups: ["economy"], aliases: ["flint"] },
  ];
  const harnesses = [
    {
      name: "opencode", status: "discovered",
      models: [
        { provider: "anthropic", model: "claude-opus-5-5", id: "anthropic/claude-opus-5-5", name: "claude-opus-5-5" },
        { provider: "opencode", model: "free-model", id: "opencode/free-model", name: "free-model" },
      ],
    },
    { name: "cursor-agent", status: "verified", models: [{ provider: null, model: "claude-opus-5-5", id: "claude-opus-5-5", name: "Claude Opus 5" }] },
    { name: "pi", status: "discovered" }, // no models array: a failed probe contributes nothing
  ];

  it("separates configured, discovered and verified with exact-id sightings only", () => {
    const catalog = buildDiscoveryCatalog({ configured, harnesses });
    const byId = Object.fromEntries(catalog.map((row) => [row.id, row]));

    expect(byId["anthropic/claude-opus-5-5"]).toMatchObject({
      provider: "anthropic", model: "claude-opus-5-5", configured: true,
      groups: ["design"], aliases: ["opus"], harnesses: ["opencode"], status: "configured · discovered",
    });
    // A bare cursor id never promotes the provider-qualified registry row.
    expect(byId["anthropic/claude-opus-5-5"].harnesses).not.toContain("cursor-agent");
    expect(byId["claude-opus-5-5"]).toMatchObject({
      provider: null, configured: false, status: "verified available", harnesses: ["cursor-agent"],
    });
    expect(byId["openrouter/recursive/flint-v1.1:free"]).toMatchObject({
      status: "configured", harnesses: [],
    });
    expect(byId["opencode/free-model"]).toMatchObject({ status: "discovered", configured: false });
  });

  it("sorts configured rows first, then by canonical id", () => {
    const catalog = buildDiscoveryCatalog({ configured, harnesses });
    expect(catalog.slice(0, 2).every((row) => row.configured)).toBe(true);
    expect(catalog.slice(2).every((row) => !row.configured)).toBe(true);
    const ids = catalog.slice(2).map((row) => row.id);
    expect(ids).toEqual([...ids].sort((a, b) => a.localeCompare(b)));
  });

  it("renders a report that names the read-only contract, harnesses and statuses", () => {
    const catalog = buildDiscoveryCatalog({ configured, harnesses });
    const lines = formatDiscoveryReport({
      cachePath: "/tmp/cache.json", ttlHours: 24, probeTimeoutMs: 10_000,
      harnesses: [
        { name: "opencode", interface: "opencode models", status: "discovered", count: 2, source: "cache", at: NOW.toISOString() },
        { name: "cursor-agent", interface: "cursor-agent models", status: "verified", count: 1, source: "probe" },
        { name: "claude", interface: null, status: "no-interface", source: "table" },
      ],
    }, catalog);
    const text = lines.join("\n");
    expect(text).toContain("read-only: no assignments, credentials or installs change");
    expect(text).toContain("Bounded to 3 listing probes × 10s, 24h cache at /tmp/cache.json");
    expect(text).toContain("opencode models · 2 models · discovered · cache");
    expect(text).toContain("cursor-agent models · 1 models · verified available · fresh");
    expect(text).toContain("no supported listing interface");
    expect(text).toContain("Catalog (4 models: 2 configured · 2 discovered · 1 verified available — status tags overlap):");
    expect(text).toContain("canonical id");
  });
});

describe("plan:models CLI", () => {
  function workspace() {
    const directory = tempDir("plan-models-");
    const file = path.join(directory, "backlog.yaml");
    writeFileSync(file, `version: 1
model_groups:
  design: ["openai/gpt-6.2-astra"]
tasks: []
`);
    return { directory, file };
  }

  const run = (args, file) => {
    try {
      return {
        status: 0,
        stdout: execFileSync("node", ["scripts/plan-assign.mjs", ...args], {
          cwd: path.resolve("."),
          env: { ...process.env, SALSA_PLAN_BACKLOG: file, SALSA_PLAN_MODEL_CACHE: path.join(path.dirname(file), "cache.json") },
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        }),
      };
    } catch (error) {
      return { status: error.status, stdout: `${error.stdout ?? ""}${error.stderr ?? ""}` };
    }
  };

  it("keeps the registry report and adds a discovery section", () => {
    const { file } = workspace();
    const before = readFileSync(file, "utf8");
    const human = run(["models", "--no-discovery"], file);
    expect(human.status).toBe(0);
    expect(human.stdout).toContain("Registered models (");
    // The backlog replaces only the groups it names; the rest stay registry defaults.
    expect(human.stdout).toContain("- openai/gpt-6.2-astra · groups: complex-engineering, design");
    expect(human.stdout).toContain("Model discovery disabled (--no-discovery); registry only.");
    expect(human.stdout).not.toContain("Model discovery — read-only");
    // Read-only command: no assignment write, no audit entry, no cache file.
    expect(readFileSync(file, "utf8")).toBe(before);
    expect(existsSync(path.join(path.dirname(file), "assignments.log"))).toBe(false);
    expect(existsSync(path.join(path.dirname(file), "cache.json"))).toBe(false);
  });

  it("emits a machine-readable discovery payload without probing when disabled", () => {
    const { file } = workspace();
    const parsed = JSON.parse(run(["models", "--json", "--no-discovery"], file).stdout);
    expect(parsed.ok).toBe(true);
    expect(parsed.command).toBe("models");
    expect(Object.keys(parsed.models)).toContain("openai/gpt-6.2-astra");
    expect(parsed.models["openai/gpt-6.2-astra"].groups).toEqual(["complex-engineering", "design"]);
    expect(parsed.discovery).toEqual({ enabled: false });
    expect(parsed.catalog).toBeUndefined();
  });

  it("rejects unknown options with usage", () => {
    const { file } = workspace();
    const result = run(["models", "--assign-stuff"], file);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("unknown option --assign-stuff");
    expect(result.stdout).toContain("plan-assign.mjs models [--json] [--refresh] [--no-discovery]");
  });
});
