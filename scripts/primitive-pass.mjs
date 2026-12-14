#!/usr/bin/env node
/**
 * Deterministic primitive-extraction pass over a source tree.
 *
 * Enumerates repeats the same way every run: a fixed list of shapes, each
 * counted by literal/multiline pattern, each reported with file:line hits and
 * the existing primitive that should absorb it, plus an inventory of existing
 * primitives in ancestor/shared directories.
 *
 * Usage: node scripts/primitive-pass.mjs <dir> [--json] [--limit N] [--check]
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

const SKIP = new Set(["node_modules", ".git", "dist", "build", "coverage", ".trail", "graphify-out"]);
const EXTS = [".ts", ".tsx", ".css"];
const SHARED_DIR_NAMES = new Set(["components", "hooks", "utils", "lib", "styles", "test", "shared"]);

/** Each shape: what repeats, how to find it, and what should own it. */
const SHAPES = [
  {
    id: "query-client-boilerplate",
    what: "MemoryRouter + QueryClientProvider test wrapper",
    pattern: /new QueryClient\(\{[\s\S]*?retry:\s*false/,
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
    expect: 0,
  },
  {
    id: "enum-text-replace",
    what: "underscore-to-space status text inlined",
    pattern: /\.replace\(\/_\/g,\s*["'] ["']\)/,
    primitive: "statusText (entities) or the feature's own label map",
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
    pattern: /kind === "series" \? "series" : kind === "organizer" \? "organizers"|function pluralPath\(kind/,
    primitive: "entityAdminPath",
  },
];

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir).sort()) {
    if (SKIP.has(entry)) continue;
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) walk(fullPath, out);
    else if (EXTS.some((ext) => entry.endsWith(ext))) out.push(fullPath);
  }
  return out;
}

function findSrcRoot(targetDir) {
  let current = resolve(targetDir);
  while (true) {
    if (basename(current) === "src") return current;
    const candidate = join(current, "src");
    if (existsSync(candidate) && statSync(candidate).isDirectory()) return candidate;
    const parent = dirname(current);
    if (parent === current) return resolve(targetDir);
    current = parent;
  }
}

function collectAncestorPrimitives(targetDir, srcRoot) {
  const visitedDirs = new Set();
  const primitives = [];
  let current = dirname(resolve(targetDir));

  while (current.startsWith(srcRoot)) {
    for (const entry of readdirSync(current).sort()) {
      const fullPath = join(current, entry);
      if (!SHARED_DIR_NAMES.has(entry) || !statSync(fullPath).isDirectory()) continue;
      if (visitedDirs.has(fullPath)) continue;
      visitedDirs.add(fullPath);

      for (const file of walk(fullPath)) {
        if (/\.test\.tsx?$/.test(file)) continue;
        const text = readFileSync(file, "utf8");
        const symbols = [
          ...text.matchAll(/export\s+(?:default\s+)?(?:function|const)\s+([A-Za-z0-9_]+)/g),
        ].map((m) => m[1]);
        const cssClasses = file.endsWith(".css")
          ? [...text.matchAll(/^\.([a-z][a-z0-9_-]+)\s*\{/gm)].map((m) => `.${m[1]}`)
          : [];

        if (symbols.length > 0 || cssClasses.length > 0) {
          primitives.push({
            file: relative(process.cwd(), file),
            exports: [...new Set([...symbols, ...cssClasses])],
          });
        }
      }
    }
    if (current === srcRoot) break;
    current = dirname(current);
  }
  return primitives;
}

function countPattern(sourceEntries, pattern, ignore) {
  const hits = [];
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const globalPattern = new RegExp(pattern.source, flags);

  for (const [file, text] of sourceEntries) {
    if (typeof ignore === "function" && ignore(file)) continue;
    const lines = text.split("\n");
    for (const match of text.matchAll(globalPattern)) {
      const lineNumber = text.slice(0, match.index).split("\n").length;
      const lineText = lines[lineNumber - 1] ?? "";
      if (ignore?.test?.(lineText) || ignore?.test?.(match[0])) continue;
      hits.push(`${relative(process.cwd(), file)}:${lineNumber}`);
    }
  }
  return hits;
}

function countDeadPrimitives(sourceEntries, repoTsSources) {
  const dead = [];
  for (const [file, source] of sourceEntries) {
    if (file.includes("/pages/") || /\.test\.tsx$/.test(file) || !file.endsWith(".tsx")) continue;
    const exports = [
      ...source.matchAll(/export\s+(?:default\s+)?(?:function|const)\s+([A-Z][A-Za-z0-9_]*)/g),
    ].map((m) => m[1]);

    for (const name of new Set(exports)) {
      const wordRegex = new RegExp(`\\b${name}\\b`);
      const consumers = repoTsSources.filter(
        ([other, text]) => other !== file && wordRegex.test(text)
      ).length;
      if (consumers === 0) dead.push(`${relative(process.cwd(), file)} (${name})`);
    }
  }
  return dead;
}

const root = process.argv[2];
if (!root) {
  console.error("usage: node scripts/primitive-pass.mjs <dir> [--json] [--limit N] [--check]");
  process.exit(2);
}

const json = process.argv.includes("--json");
const check = process.argv.includes("--check");
const limitIndex = process.argv.indexOf("--limit");
const limit = limitIndex > 0 ? Number(process.argv[limitIndex + 1]) : Infinity;

const absRoot = resolve(root);
const srcRoot = findSrcRoot(absRoot);
const files = walk(absRoot);
const sourceEntries = files.map((file) => [file, readFileSync(file, "utf8")]);
const repoTsSources = walk(srcRoot)
  .filter((file) => /\.tsx?$/.test(file))
  .map((file) => [file, readFileSync(file, "utf8")]);

const findings = SHAPES.map((shape) => {
  const allHits =
    shape.id === "dead-admin-primitive"
      ? countDeadPrimitives(sourceEntries, repoTsSources)
      : countPattern(sourceEntries, shape.pattern, shape.ignore);
  const expected = shape.expect ?? 0;
  return {
    ...shape,
    pattern: undefined,
    ignore: undefined,
    count: allHits.length,
    hits: allHits.slice(0, limit),
    settled: allHits.length <= expected,
  };
});

const existingPrimitives = collectAncestorPrimitives(absRoot, srcRoot);
const allSettled = findings.every((f) => f.settled);

if (json) {
  console.log(
    JSON.stringify(
      {
        root: relative(process.cwd(), absRoot),
        files: files.length,
        allSettled,
        existingPrimitives,
        findings,
      },
      null,
      2
    )
  );
} else {
  console.log(`primitive-pass: ${files.length} files under ${root}`);
  if (existingPrimitives.length > 0) {
    console.log(`\nAncestor/shared primitives (${existingPrimitives.length} files):`);
    for (const item of existingPrimitives) {
      console.log(`  ${item.file}: ${item.exports.join(", ")}`);
    }
  }
  for (const finding of findings) {
    console.log(`\n${finding.settled ? "✓" : "•"} ${finding.id}: ${finding.what} (${finding.count})`);
    console.log(`  should be: ${finding.primitive}`);
    for (const hit of finding.hits.slice(0, 8)) console.log(`  ${hit}`);
    if (finding.hits.length > 8) console.log(`  … ${finding.hits.length - 8} more`);
  }
}

if (check && !allSettled) process.exit(1);