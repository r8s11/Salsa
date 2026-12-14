#!/usr/bin/env node
/**
 * Deterministic primitive-extraction pass over a source tree.
 *
 * Enumerates repeats the same way every run: a fixed list of shapes, each
 * counted by literal pattern, each reported with file:line hits and the
 * existing primitive that should absorb it. No model, no ranking, no memory
 * between runs: the same tree gives the same report.
 *
 * Usage: node scripts/primitive-pass.mjs <dir> [--json] [--limit N]
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SKIP = new Set(["node_modules", ".git", "dist", "build", "coverage", ".trail", "graphify-out"]);
const EXTS = [".ts", ".tsx", ".css"];

/** Each shape: what repeats, how to find it, and what should own it. */
const SHAPES = [
  {
    id: "query-client-boilerplate",
    what: "MemoryRouter + QueryClientProvider test wrapper",
    pattern: /new QueryClient\(\{[\s\S]*?retry: false/,
    primitive: "renderRoutes / testQueryClient in src/test/renderRoutes.tsx",
    // The shared helper's own definition is not a repeat of it.
    ignore: (file) => file.endsWith("src/test/renderRoutes.tsx"),
  },
  {
    id: "inline-error-banner",
    what: "admin error banner markup written by hand",
    pattern: /className="admin-banner admin-banner--error"/,
    primitive: "AdminErrorBanner",
    ignore: (file) => file.endsWith("AdminErrorBanner.tsx"),
  },
  {
    id: "dead-admin-primitive",
    what: "admin primitive with no importer",
    pattern: null,
    primitive: "delete it",
  },
  {
    id: "duplicate-visually-hidden-css",
    what: "local redeclaration of the shared utility class",
    pattern: /^\.admin-visually-hidden\s*\{/m,
    primitive: ".admin-visually-hidden in src/styles/admin-base.css",
    // The scanned slice should declare it nowhere: the shared sheet owns it.
    expect: 0,
  },
  {
    id: "enum-text-replace",
    what: "underscore-to-space status text inlined",
    pattern: /\.replace\(\/_\/g, " "\)/,
    primitive: "statusText (entities) or the feature's own label map",
    // The definition of the shared helper is not a repeat of it.
    ignore: /export function statusText|return status\.replace/,
  },
  {
    id: "field-wrapper",
    what: "label + control + helper field wrapper",
    pattern: /<div className="admin-field">/,
    primitive: "AdminField in src/features/admin/components/common/AdminField.tsx",
    ignore: (file) => file.endsWith("AdminField.tsx"),
  },
  {
    id: "irregular-route-segment",
    what: "kind-to-route ternary repeated",
    // Only the route decision counts; label ternaries like Logo/Image do not.
    pattern: /kind === "series" \? "series" : kind === "organizer" \? "organizers"|function pluralPath\(kind/,
    primitive: "entityAdminPath",
  },
];

function walk(dir, out = []) {
  for (const entry of readdirSync(dir).sort()) {
    if (SKIP.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (EXTS.some((ext) => entry.endsWith(ext))) out.push(path);
  }
  return out;
}

function countPattern(files, pattern, ignore) {
  const hits = [];
  for (const file of files) {
    readFileSync(file, "utf8").split("\n").forEach((line, index) => {
      if (pattern.test(line) && !ignore?.test(line)) hits.push(`${file}:${index + 1}`);
    });
  }
  return hits;
}

function countDeadPrimitives(files) {
  const sources = files.map((file) => [file, readFileSync(file, "utf8")]);
  const dead = [];
  for (const [file, source] of sources) {
    // Pages are route entries; their "consumer" is the router, not an import here.
    if (file.includes("/pages/") || /\.test\.tsx$/.test(file) || !file.endsWith(".tsx")) continue;
    const match = source.match(/export default function (\w+)/);
    if (!match) continue;
    const name = match[1];
    // Search the whole repo, so a consumer outside the scanned slice still counts.
    const consumers = TEST_SOURCES.filter(([other, text]) => other !== file && text.includes(name)).length;
    if (consumers === 0) dead.push(`${file} (${name})`);
  }
  return dead;
}

const root = process.argv[2];
if (!root) {
  console.error("usage: node scripts/primitive-pass.mjs <dir> [--json] [--limit N]");
  process.exit(2);
}
const json = process.argv.includes("--json");
const limitIndex = process.argv.indexOf("--limit");
const limit = limitIndex > 0 ? Number(process.argv[limitIndex + 1]) : Infinity;
const files = walk(root);
// Every source file in the repo, so a primitive's consumers are found wherever they live.
const REPO_SOURCES = walk("src");
const TEST_SOURCES = REPO_SOURCES.filter((file) => /\.tsx?$/.test(file))
  .map((file) => [file, readFileSync(file, "utf8")]);
const findings = SHAPES.map((shape) => {
  const hits = shape.id === "dead-admin-primitive"
    ? countDeadPrimitives(files)
    : countPattern(files, shape.pattern, shape.ignore).slice(0, limit);
  const expected = shape.expect ?? 0;
  return { ...shape, pattern: undefined, count: hits.length, hits, settled: hits.length <= expected };
});

if (json) {
  console.log(JSON.stringify({ root: relative(process.cwd(), root), files: files.length, findings }, null, 2));
} else {
  console.log(`primitive-pass: ${files.length} files under ${root}`);
  for (const finding of findings) {
    console.log(`\n${finding.settled ? "✓" : "•"} ${finding.id}: ${finding.what} (${finding.count})`);
    console.log(`  should be: ${finding.primitive}`);
    for (const hit of finding.hits.slice(0, 8)) console.log(`  ${hit}`);
    if (finding.hits.length > 8) console.log(`  … ${finding.hits.length - 8} more`);
  }
}
