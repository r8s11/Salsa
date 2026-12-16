#!/usr/bin/env tsx
/* global process */
/**
 * extract-component.ts — deterministic JSX -> component extraction (ts-morph).
 *
 *   tsx scripts/extract-component.ts inspect <file.tsx> [--min-lines 15] [--max-props N] [--sort props] [-p tsconfig.json]
 *   tsx scripts/extract-component.ts extract <file.tsx> <startLine> <endLine> <Name> [flags]
 *   tsx scripts/extract-component.ts batch   <file.tsx> <plan.json> [flags]
 *
 *   plan.json = [{ "start": 22, "end": 41, "name": "FilterBar", "out": "optional/path.tsx" }, ...]
 *   flags:  --out <path>   -p <tsconfig>   --dry-run   --force   --no-check
 *           --allow-errors   --no-move   --format
 *
 * Safety model: every extraction is applied in memory, type-checked, and written to disk only
 * if it introduces no NEW compiler errors (unless --allow-errors). Batch mode resolves every
 * range up front, so line numbers never shift between extractions.
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { parseArgs } from "node:util";
import {
  Node,
  Project,
  SymbolFlags,
  SyntaxKind,
  ts,
  type Identifier,
  type JsxAttribute,
  type JsxElement,
  type JsxFragment,
  type JsxSelfClosingElement,
  type SourceFile,
} from "ts-morph";

type JsxNode = JsxElement | JsxSelfClosingElement | JsxFragment;

interface ImportNeed {
  /** Resolve the module specifier as seen from the file that will contain the import. */
  resolve: (toFile: string) => string;
  typeOnly: boolean;
  default?: string;
  namespace?: string;
  /** local name -> specifier text ("Foo", "Foo as Bar", "type Foo") */
  named: Map<string, string>;
}
type ImportNeeds = Map<string, ImportNeed>;

interface Analysis {
  props: Map<string, string>; // outer-scope identifier -> type text
  imports: ImportNeeds;
  moduleDecls: Map<string, Node>; // module-level values the subtree uses (candidates to move)
  warnings: string[];
}

interface Diag {
  file: string;
  line?: number;
  code: number;
  message: string;
}

interface Spec {
  start: number;
  end: number;
  name: string;
  out?: string;
}

interface Options {
  tsconfig?: string;
  dryRun: boolean;
  force: boolean;
  check: boolean;
  allowErrors: boolean;
  move: boolean;
  format: boolean;
}

const MAX_WIDTH = 100;
/** `key` and `ref` cannot be real React props, so they are passed as keyValue / refValue. */
const RESERVED_PROPS = new Set(["key", "ref"]);

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

function fail(message: string, extra: Record<string, unknown> = {}): never {
  console.error(JSON.stringify({ status: "error", message, ...extra }, null, 2));
  process.exit(1);
}

function getProject(tsconfigArg?: string) {
  const tsconfig = path.resolve(tsconfigArg ?? "tsconfig.json");
  if (fs.existsSync(tsconfig)) {
    return {
      hasTsconfig: true,
      project: new Project({ tsConfigFilePath: tsconfig, skipAddingFilesFromTsConfig: true }),
    };
  }
  return {
    hasTsconfig: false,
    project: new Project({
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        strict: true,
        skipLibCheck: true,
        esModuleInterop: true,
        target: ts.ScriptTarget.ESNext,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
      },
    }),
  };
}

function collectJsxNodes(root: Node): JsxNode[] {
  return [
    ...root.getDescendantsOfKind(SyntaxKind.JsxElement),
    ...root.getDescendantsOfKind(SyntaxKind.JsxSelfClosingElement),
    ...root.getDescendantsOfKind(SyntaxKind.JsxFragment),
  ];
}

const inRange = (n: Node, start: number, end: number) => n.getStart() >= start && n.getEnd() <= end;

function isJsxTagName(parent: Node, id: Node): boolean {
  return (
    (Node.isJsxOpeningElement(parent) ||
      Node.isJsxClosingElement(parent) ||
      Node.isJsxSelfClosingElement(parent)) &&
    parent.getTagNameNode() === id
  );
}

/** True when the declaration lives at module scope (not inside any function/block/class). */
function isModuleScoped(decl: Node): boolean {
  for (let cur = decl.getParent(); cur && !Node.isSourceFile(cur); cur = cur.getParent()) {
    if (
      Node.isFunctionLikeDeclaration(cur) ||
      Node.isBlock(cur) ||
      Node.isClassDeclaration(cur) ||
      Node.isClassExpression(cur)
    ) {
      return false;
    }
  }
  return true;
}

function propTypeText(id: Identifier): string {
  let type = id.getType();
  // `const x = 5` / `flag && <X/>` would otherwise leak `5` / `true` as the prop type.
  if (type.isLiteral() || type.isBooleanLiteral()) type = type.getBaseTypeOfLiteralType();
  return (
    type.getText(
      undefined,
      ts.TypeFormatFlags.NoTruncation |
        ts.TypeFormatFlags.UseFullyQualifiedType |
        ts.TypeFormatFlags.WriteTypeArgumentsOfSignature,
    ) || "unknown"
  );
}

/** Record exactly the specifier (not the whole declaration) that the subtree needs. */
function recordImport(decl: Node, localName: string, needs: ImportNeeds): boolean {
  const importDecl = decl.getFirstAncestorByKind(SyntaxKind.ImportDeclaration);
  if (!importDecl) return false;
  const spec = importDecl.getModuleSpecifierValue();
  const fromFile = importDecl.getSourceFile().getFilePath();
  const typeOnly = importDecl.isTypeOnly();
  const key = `${typeOnly ? "type" : "value"}|${spec}`;
  let need = needs.get(key);
  if (!need) {
    need = {
      typeOnly,
      named: new Map(),
      resolve: (toFile) => rewriteRelative(spec, fromFile, toFile),
    };
    needs.set(key, need);
  }
  if (Node.isImportSpecifier(decl)) need.named.set(localName, decl.getText());
  else if (Node.isNamespaceImport(decl)) need.namespace = localName;
  else need.default = localName;
  return true;
}

function mergeImports(into: ImportNeeds, from: ImportNeeds) {
  for (const [key, n] of from) {
    const existing = into.get(key);
    if (!existing) {
      into.set(key, n);
      continue;
    }
    existing.default ??= n.default;
    existing.namespace ??= n.namespace;
    for (const [local, text] of n.named) existing.named.set(local, text);
  }
}

function localNamesOf(needs: ImportNeeds): Set<string> {
  const names = new Set<string>();
  for (const n of needs.values()) {
    if (n.default) names.add(n.default);
    if (n.namespace) names.add(n.namespace);
    for (const k of n.named.keys()) names.add(k);
  }
  return names;
}

function rewriteRelative(spec: string, fromFile: string, toFile: string): string {
  if (!spec.startsWith(".")) return spec;
  const target = path.resolve(path.dirname(fromFile), spec);
  let rel = path.relative(path.dirname(toFile), target).replace(/\\/g, "/");
  if (!rel.startsWith(".")) rel = `./${rel}`;
  return rel;
}

/** Turn an absolute path printed by `import("/abs/path").Name` into a module specifier. */
function moduleSpecFor(absSpec: string, toFile: string): string {
  const spec = absSpec.replace(/\\/g, "/");
  const nm = spec.lastIndexOf("/node_modules/");
  if (nm !== -1) {
    const parts = spec.slice(nm + "/node_modules/".length).split("/");
    if (parts[0] === "@types") {
      const first = parts[1];
      return first.includes("__") ? `@${first.replace("__", "/")}` : first;
    }
    return parts[0].startsWith("@") ? `${parts[0]}/${parts[1]}` : parts[0];
  }
  let rel = path.relative(path.dirname(toFile), spec).replace(/\\/g, "/").replace(/(^|\/)index$/, "");
  if (rel === "") rel = ".";
  if (!rel.startsWith(".")) rel = `./${rel}`;
  return rel;
}

function hasLocalName(needs: ImportNeeds, name: string): boolean {
  for (const n of needs.values()) {
    if (n.default === name || n.namespace === name || n.named.has(name)) return true;
  }
  return false;
}

/**
 * Types are printed as `import("/abs/path").Name`. Hoist those into real
 * `import type` statements (and keep the inline form only on a name clash).
 */
function hoistTypeImports(text: string, outFile: string, needs: ImportNeeds, hoisted: Map<string, string>): string {
  return text.replace(/import\("([^"]+)"\)\.([A-Za-z_$][\w$]*)/g, (_m, abs: string, name: string) => {
    const spec = moduleSpecFor(abs, outFile);
    if (hoisted.get(name) === spec) return name;
    if (hoisted.has(name) || hasLocalName(needs, name)) return `import("${spec}").${name}`;
    hoisted.set(name, spec);
    const key = `type|${spec}`;
    let need = needs.get(key);
    if (!need) {
      need = { typeOnly: true, named: new Map(), resolve: () => spec };
      needs.set(key, need);
    }
    need.named.set(name, name);
    return name;
  });
}

function renderImports(needs: ImportNeeds, toFile: string, q: string): string[] {
  const out: { spec: string; line: string }[] = [];
  for (const need of needs.values()) {
    const spec = need.resolve(toFile);
    const kw = need.typeOnly ? "import type" : "import";
    const names = [...need.named.values()];
    const named = names.length ? `{ ${names.join(", ")} }` : "";
    const from = ` from ${q}${spec}${q};`;
    const push = (clause: string) => out.push({ spec, line: `${kw} ${clause}${from}` });

    if (need.namespace) {
      push(`${need.default ? `${need.default}, ` : ""}* as ${need.namespace}`);
      if (named) push(named);
    } else if (need.typeOnly && need.default && named) {
      push(need.default); // `import type D, { X }` is illegal
      push(named);
    } else {
      const clause = [need.default, named].filter(Boolean).join(", ");
      if (clause) push(clause);
    }
  }
  // packages first, then relative paths; stable within each group
  return out
    .map((o, i) => ({ ...o, i }))
    .sort((a, b) => Number(a.spec.startsWith(".")) - Number(b.spec.startsWith(".")) || a.i - b.i)
    .map((o) => o.line);
}

function dedent(text: string, baseIndent: string, newIndent: string): string {
  return text
    .split("\n")
    .map((line, i) => {
      if (i === 0) return line;
      const stripped = line.startsWith(baseIndent) ? line.slice(baseIndent.length) : line.replace(/^\s+/, "");
      return stripped.length ? newIndent + stripped : "";
    })
    .join("\n");
}

/** Indentation of the line a node starts on, and the column the node itself starts at. */
function lineInfo(node: Node): { indent: string; column: number } {
  const full = node.getSourceFile().getFullText();
  const lineStart = full.lastIndexOf("\n", node.getStart() - 1) + 1;
  return { indent: /^[ \t]*/.exec(full.slice(lineStart))![0], column: node.getStart() - lineStart };
}

function detectQuote(sf: SourceFile): string {
  const first = sf.getImportDeclarations()[0];
  return first?.getModuleSpecifier().getText().startsWith("'") ? "'" : '"';
}

/** Match the file's own indentation: tabs, 4 spaces, or (default) 2 spaces. */
function detectIndentUnit(sf: SourceFile): string {
  let tabs = 0;
  const widths: number[] = [];
  for (const line of sf.getFullText().split("\n")) {
    if (line.startsWith("\t")) tabs++;
    else {
      const m = /^( +)(?!\*)\S/.exec(line);
      if (m && m[1].length % 2 === 0) widths.push(m[1].length);
    }
  }
  if (tabs > widths.length) return "\t";
  return widths.length && Math.min(...widths) === 4 ? "    " : "  ";
}

function findKeyAttribute(node: JsxNode): JsxAttribute | undefined {
  if (Node.isJsxFragment(node)) return undefined;
  const opening = Node.isJsxElement(node) ? node.getOpeningElement() : node;
  const attr = opening.getAttribute("key");
  return attr && Node.isJsxAttribute(attr) ? attr : undefined;
}

function removeAttributeText(nodeText: string, nodeStart: number, attr: JsxAttribute): string {
  const rel0 = attr.getStart() - nodeStart;
  const rel1 = attr.getEnd() - nodeStart;
  let before = nodeText.slice(0, rel0);
  const after = nodeText.slice(rel1).replace(/^\s+/, "");
  if (/^\/?>/.test(after)) before = before.replace(/\s+$/, "");
  return before + (after.startsWith("/") ? " " : "") + after;
}

const oneLineTag = (name: string, attrs: string[]) =>
  `<${name}${attrs.length ? ` ${attrs.join(" ")}` : ""} />`;

/**
 * Wrap over-long replacement tags after the file is saved. (ts-morph's replaceWithText re-indents
 * continuation lines unpredictably, so the tag is inserted on one line and wrapped as plain text.)
 */
function wrapLongTags(file: string, tags: { name: string; attrs: string[] }[], unit: string) {
  let text = fs.readFileSync(file, "utf8");
  for (const { name, attrs } of tags) {
    const single = oneLineTag(name, attrs);
    const idx = text.indexOf(single);
    if (idx === -1 || attrs.length < 2) continue;
    const lineStart = text.lastIndexOf("\n", idx - 1) + 1;
    if (idx - lineStart + single.length <= MAX_WIDTH) continue;
    const indent = /^[ \t]*/.exec(text.slice(lineStart))![0];
    const wrapped = `<${name}\n${attrs.map((a) => `${indent}${unit}${a}`).join("\n")}\n${indent}/>`;
    text = text.slice(0, idx) + wrapped + text.slice(idx + single.length);
  }
  fs.writeFileSync(file, text, "utf8");
}

function buildSignature(name: string, propLocals: string[], hasProps: boolean, unit: string): string {
  if (!hasProps) return `export function ${name}() {`;
  const oneLine = `export function ${name}({ ${propLocals.join(", ")} }: ${name}Props) {`;
  if (oneLine.length <= MAX_WIDTH) return oneLine;
  return `export function ${name}({\n${propLocals.map((p) => `${unit}${p},`).join("\n")}\n}: ${name}Props) {`;
}

// ---------------------------------------------------------------------------
// analysis: which identifiers cross the boundary of a subtree?
// ---------------------------------------------------------------------------

function analyze(root: Node, ignore?: Node): Analysis {
  const sf = root.getSourceFile();
  const start = root.getStart();
  const end = root.getEnd();
  const result: Analysis = { props: new Map(), imports: new Map(), moduleDecls: new Map(), warnings: [] };

  for (const id of root.getDescendantsOfKind(SyntaxKind.Identifier)) {
    if (ignore && inRange(id, ignore.getStart(), ignore.getEnd())) continue; // moved to the call site (key)
    const name = id.getText();
    const parent = id.getParent();

    if (parent) {
      if (Node.isJsxAttribute(parent) && parent.getNameNode() === id) continue; // className=
      if (parent.getKind() === SyntaxKind.JsxNamespacedName) continue; // xlink:href
      if (isJsxTagName(parent, id) && /^[a-z]/.test(name)) continue; // ANY intrinsic tag (<strong>, <circle>, ...)
      if (Node.isPropertyAccessExpression(parent) && parent.getNameNode() === id) continue; // user.name
      if (Node.isPropertyAssignment(parent) && parent.getNameNode() === id) continue; // { key: v }
      if (Node.isBindingElement(parent) && parent.getPropertyNameNode() === id) continue; // { a: b } = x
    }

    // `{ color }` — the plain symbol is the property; we need the value it refers to.
    const symbol =
      parent && Node.isShorthandPropertyAssignment(parent) && parent.getNameNode() === id
        ? parent.getValueSymbol()
        : id.getSymbol();
    const decls = symbol?.getDeclarations() ?? [];
    if (!symbol || decls.length === 0) continue;

    // declared inside the subtree (map params, inline consts, ...)
    if (decls.some((d) => d.getSourceFile() === sf && inRange(d, start, end))) continue;

    // imports travel with the subtree — only the specifier that is actually used
    const importDecl = decls.find((d) => d.getFirstAncestorByKind(SyntaxKind.ImportDeclaration));
    if (importDecl) {
      recordImport(importDecl, name, result.imports);
      continue;
    }

    // globals (console, Math, window, JSX, ...) declared in lib/@types files: never props
    if (!decls.some((d) => d.getSourceFile() === sf)) continue;

    // local types: import them from the parent instead of making props
    const inTypePosition = id.getFirstAncestor((n) => Node.isTypeNode(n)) !== undefined;
    if (inTypePosition || (symbol.getFlags() & SymbolFlags.Value) === 0) {
      const parentPath = sf.getFilePath().replace(/\.[cm]?[jt]sx?$/, "");
      const key = `type|parent:${parentPath}`;
      const need =
        result.imports.get(key) ??
        { typeOnly: true, named: new Map(), resolve: (to: string) => moduleSpecFor(parentPath, to) };
      need.named.set(name, name);
      result.imports.set(key, need);
      result.warnings.push(`type "${name}" is imported from ${path.basename(sf.getFilePath())}; it must be exported there`);
      continue;
    }

    if (isModuleScoped(decls[0])) result.moduleDecls.set(name, decls[0]);
    if (!result.props.has(name)) result.props.set(name, propTypeText(id)); // first use = least narrowed
  }
  return result;
}

// ---------------------------------------------------------------------------
// moving module-level helpers that only the extracted block uses
// ---------------------------------------------------------------------------

interface MovedDecl {
  name: string;
  text: string;
  stmt: Node & { remove(): void };
  deps: Analysis;
}

/**
 * A module-level `const`/`function` referenced ONLY by the extracted block moves into the new
 * file instead of being threaded through as a prop. Anything shared, exported, or that depends
 * on other module-level values stays a prop (safe fallback).
 */
function planModuleMoves(a: Analysis, target: Node, keyAttr?: JsxAttribute): MovedDecl[] {
  const sf = target.getSourceFile();
  const [tStart, tEnd] = [target.getStart(), target.getEnd()];
  const moved: MovedDecl[] = [];

  for (const [name, decl] of a.moduleDecls) {
    let stmt: (Node & { remove(): void }) | undefined;
    let nameNode: Node | undefined;

    if (Node.isVariableDeclaration(decl)) {
      const vs = decl.getVariableStatement();
      if (!vs || vs.getDeclarations().length !== 1 || vs.isExported()) continue;
      stmt = vs;
      nameNode = decl.getNameNode();
    } else if (Node.isFunctionDeclaration(decl)) {
      if (decl.isExported() || decl.isDefaultExport() || decl.getOverloads().length) continue;
      stmt = decl;
      nameNode = decl.getNameNode();
    }
    if (!stmt || !nameNode || !Node.isIdentifier(nameNode)) continue;

    const [sStart, sEnd] = [stmt.getStart(), stmt.getEnd()];
    const onlyUsedByTarget = nameNode.findReferencesAsNodes().every(
      (r) =>
        r.getSourceFile() === sf &&
        (inRange(r, sStart, sEnd) ||
          (inRange(r, tStart, tEnd) && !(keyAttr && inRange(r, keyAttr.getStart(), keyAttr.getEnd())))),
    );
    if (!onlyUsedByTarget) continue;

    const deps = analyze(stmt);
    if (deps.props.size > 0) continue; // depends on other module-level values: keep as a prop
    moved.push({ name, text: stmt.getText(true), stmt, deps });
  }
  return moved.sort((x, y) => x.stmt.getStart() - y.stmt.getStart());
}

// ---------------------------------------------------------------------------
// diagnostics
// ---------------------------------------------------------------------------

function errorsOf(sf: SourceFile): Diag[] {
  return sf
    .getPreEmitDiagnostics()
    .filter((d) => d.getCategory() === ts.DiagnosticCategory.Error)
    .map((d) => ({
      file: path.relative(process.cwd(), sf.getFilePath()),
      line: d.getLineNumber(),
      code: d.getCode(),
      message: ts.flattenDiagnosticMessageText(d.compilerObject.messageText, "\n").split("\n")[0],
    }));
}

/** Errors in `after` that were not already present in `before` (line numbers shift, so compare code+message). */
function newErrors(before: Diag[], after: Diag[]): Diag[] {
  const pool = new Map<string, number>();
  const keyOf = (d: Diag) => `${d.code}:${d.message}`;
  for (const d of before) pool.set(keyOf(d), (pool.get(keyOf(d)) ?? 0) + 1);
  return after.filter((d) => {
    const left = pool.get(keyOf(d)) ?? 0;
    if (left > 0) {
      pool.set(keyOf(d), left - 1);
      return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------------------
// inspect
// ---------------------------------------------------------------------------

function runInspect(
  filePath: string,
  o: { minLines: number; maxProps: number; sortBy: string; tsconfig?: string },
) {
  const { project, hasTsconfig } = getProject(o.tsconfig);
  const sourceFile = project.addSourceFileAtPath(path.resolve(filePath));

  let candidates = collectJsxNodes(sourceFile)
    .filter((n) => n.getEndLineNumber() - n.getStartLineNumber() + 1 >= o.minLines)
    .sort((a, b) => a.getStart() - b.getStart() || b.getEnd() - a.getEnd())
    .map((node) => {
      const keyAttr = findKeyAttribute(node);
      const a = analyze(node, keyAttr);
      const tag = Node.isJsxElement(node)
        ? node.getOpeningElement().getTagNameNode().getText()
        : Node.isJsxSelfClosingElement(node)
          ? node.getTagNameNode().getText()
          : "Fragment";
      return {
        tag,
        lines: `${node.getStartLineNumber()}-${node.getEndLineNumber()}`,
        lineCount: node.getEndLineNumber() - node.getStartLineNumber() + 1,
        propCount: a.props.size,
        inferredProps: Object.fromEntries(
          [...a.props].map(([k, v]) => [k, v.replace(/import\("[^"]+"\)\./g, "")]),
        ),
        ...(a.moduleDecls.size ? { moduleScopeRefs: [...a.moduleDecls.keys()] } : {}),
        ...(keyAttr ? { hasKey: true } : {}),
        carriedImports: [...new Set([...a.imports.values()].map((i) => i.resolve(sourceFile.getFilePath())))],
        ...(a.warnings.length ? { warnings: [...new Set(a.warnings)] } : {}),
      };
    })
    .filter((c) => c.propCount <= o.maxProps);

  if (o.sortBy === "props") candidates = candidates.sort((a, b) => a.propCount - b.propCount || b.lineCount - a.lineCount);

  console.log(
    JSON.stringify(
      {
        file: filePath,
        totalLines: sourceFile.getEndLineNumber(),
        ...(hasTsconfig ? {} : { note: "no tsconfig.json found; using default compiler options" }),
        extractionCandidates: candidates,
      },
      null,
      2,
    ),
  );
}

// ---------------------------------------------------------------------------
// extract / batch
// ---------------------------------------------------------------------------

interface Planned extends Spec {
  outFile: string;
  target: JsxNode;
}

interface Built {
  plan: Planned;
  tag: { name: string; attrs: string[] };
  newFile: SourceFile;
  newFileText: string;
  summary: Record<string, unknown>;
}

function runExtract(filePath: string, specs: Spec[], o: Options) {
  if (specs.length === 0) fail("plan is empty");
  const absSource = path.resolve(filePath);

  // ---- validate specs ------------------------------------------------------
  const names = new Set<string>();
  const outs = new Set<string>();
  for (const s of specs) {
    if (!/^[A-Z][A-Za-z0-9]*$/.test(s.name)) fail(`"${s.name}" is not a valid PascalCase component name`);
    if (!Number.isInteger(s.start) || !Number.isInteger(s.end) || s.start > s.end) {
      fail(`bad range for ${s.name}: start and end must be integers with start <= end`);
    }
    const outFile = path.resolve(s.out ?? path.join(path.dirname(absSource), `${s.name}.tsx`));
    if (names.has(s.name)) fail(`duplicate component name "${s.name}" in plan`);
    if (outs.has(outFile)) fail(`two components would be written to ${path.relative(process.cwd(), outFile)}`);
    if (outFile === absSource) fail("an output file must differ from the source file");
    if (fs.existsSync(outFile) && !o.force) fail(`${path.relative(process.cwd(), outFile)} already exists (use --force to overwrite)`);
    names.add(s.name);
    outs.add(outFile);
  }
  const byStart = [...specs].sort((a, b) => a.start - b.start);
  for (let i = 1; i < byStart.length; i++) {
    if (byStart[i].start <= byStart[i - 1].end) {
      fail(`ranges for ${byStart[i - 1].name} and ${byStart[i].name} overlap or nest`, {
        hint: "Batch ranges must be disjoint. Extract the inner block in a separate run afterwards.",
      });
    }
  }

  const { project } = getProject(o.tsconfig);
  const sourceFile = project.addSourceFileAtPath(absSource);
  for (const s of specs) {
    if (sourceFile.getLocal(s.name)) fail(`${path.basename(absSource)} already declares or imports "${s.name}"`);
  }
  const baseline = o.check ? errorsOf(sourceFile) : [];

  // ---- resolve every range up front (exact match only) ---------------------
  const all = collectJsxNodes(sourceFile);
  const planned: Planned[] = specs.map((s) => {
    const target = all
      .filter((n) => n.getStartLineNumber() === s.start && n.getEndLineNumber() === s.end)
      .sort((a, b) => b.getWidth() - a.getWidth())[0];
    if (!target) {
      const inside = all
        .filter((n) => n.getStartLineNumber() >= s.start && n.getEndLineNumber() <= s.end)
        .map((n) => `${n.getStartLineNumber()}-${n.getEndLineNumber()}`);
      fail(`No single JSX node spans exactly lines ${s.start}-${s.end} (${s.name}).`, {
        hint: "Run `inspect` and use a range it printed.",
        nodesInsideRange: inside,
      });
    }
    return { ...s, target, outFile: path.resolve(s.out ?? path.join(path.dirname(absSource), `${s.name}.tsx`)) };
  });

  const q = detectQuote(sourceFile);
  const unit = detectIndentUnit(sourceFile);
  const classicRuntime = project.getCompilerOptions().jsx === ts.JsxEmit.React;
  const reactBinding = classicRuntime
    ? sourceFile
        .getImportDeclarations()
        .map((d) => d.getDefaultImport() ?? d.getNamespaceImport())
        .find((n) => n?.getText() === "React")
    : undefined;

  // ---- build + apply in memory, bottom-up ----------------------------------
  const built: Built[] = [];
  const carried = new Set<string>();

  for (const plan of [...planned].sort((a, b) => b.start - a.start)) {
    const { target, outFile, name } = plan;
    const keyAttr = findKeyAttribute(target);
    const keyInit = keyAttr?.getInitializer()?.getText();
    const { indent: baseIndent } = lineInfo(target);
    let jsxText = target.getText();
    if (keyAttr) jsxText = removeAttributeText(jsxText, target.getStart(), keyAttr);

    const analysis = analyze(target, keyAttr);
    const moved = o.move ? planModuleMoves(analysis, target, keyAttr) : [];
    for (const m of moved) {
      mergeImports(analysis.imports, m.deps.imports);
      analysis.warnings.push(...m.deps.warnings);
      analysis.props.delete(m.name);
      analysis.moduleDecls.delete(m.name);
    }
    if (reactBinding) recordImport(reactBinding, "React", analysis.imports);
    for (const n of localNamesOf(analysis.imports)) carried.add(n);

    const hoisted = new Map<string, string>();
    const props = [...analysis.props].map(([local, type]) => ({
      local,
      propName: RESERVED_PROPS.has(local) ? `${local}Value` : local,
      type: hoistTypeImports(type, outFile, analysis.imports, hoisted),
    }));

    const importBlock = renderImports(analysis.imports, outFile, q).join("\n");
    const movedBlock = moved.map((m) => m.text).join("\n\n");
    const iface = props.length
      ? `export interface ${name}Props {\n${props.map((p) => `${unit}${p.propName}: ${p.type};`).join("\n")}\n}`
      : "";
    const destructured = props.map((p) => (p.propName === p.local ? p.local : `${p.propName}: ${p.local}`));
    const signature = buildSignature(name, destructured, props.length > 0, unit);
    const body = dedent(jsxText, baseIndent, unit.repeat(2));
    const fn = `${signature}\n${unit}return (\n${unit.repeat(2)}${body}\n${unit});\n}\n`;
    const newFileText = [importBlock, movedBlock, iface, fn].filter(Boolean).join("\n\n");

    const newFile = project.createSourceFile(outFile, newFileText, { overwrite: o.force });

    const attrs = [
      keyInit !== undefined ? `key=${keyInit}` : "",
      ...props.map((p) => `${p.propName}={${p.local}}`),
    ].filter(Boolean);
    target.replaceWithText(oneLineTag(name, attrs));
    for (const m of moved) m.stmt.remove();

    built.push({
      plan,
      tag: { name, attrs },
      newFile,
      newFileText,
      summary: {
        component: name,
        createdFile: path.relative(process.cwd(), outFile),
        props: props.map((p) => p.propName),
        ...(moved.length ? { movedIntoComponent: moved.map((m) => m.name) } : {}),
        ...(analysis.moduleDecls.size
          ? { moduleScopeProps: [...analysis.moduleDecls.keys()], note: "module-level values shared with other code are passed as props; consider a shared module" }
          : {}),
        ...(analysis.warnings.length ? { warnings: [...new Set(analysis.warnings)] } : {}),
      },
    });
  }

  // component imports are added last so earlier line numbers never shift mid-batch
  built.sort((a, b) => a.plan.start - b.plan.start);
  for (const b of built) {
    let rel = path.relative(path.dirname(absSource), b.plan.outFile).replace(/\\/g, "/").replace(/\.tsx?$/, "");
    if (!rel.startsWith(".")) rel = `./${rel}`;
    sourceFile.addImportDeclaration({ namedImports: [b.plan.name], moduleSpecifier: rel });
  }
  pruneUnusedImports(sourceFile, carried, classicRuntime);

  // ---- verify before touching disk -----------------------------------------
  let introduced: Diag[] = [];
  if (o.check) {
    introduced = [...newErrors(baseline, errorsOf(sourceFile)), ...built.flatMap((b) => errorsOf(b.newFile))];
  }
  const extractions = built.map((b) => b.summary);
  const common = { updatedParent: path.relative(process.cwd(), absSource), extractions };

  if (introduced.length && !o.allowErrors) {
    console.log(JSON.stringify({ status: "rejected", reason: "extraction would introduce type errors; nothing was written", ...common, introducedErrors: introduced }, null, 2));
    process.exit(2);
  }
  if (o.dryRun) {
    const previews = Object.fromEntries(built.map((b) => [b.plan.name, b.newFileText]));
    console.log(JSON.stringify({ status: "dry-run", ...common, introducedErrors: introduced, newFilePreviews: previews }, null, 2));
    return;
  }

  for (const b of built) b.newFile.saveSync();
  sourceFile.saveSync();
  wrapLongTags(absSource, built.map((b) => b.tag), unit);

  const written = [absSource, ...built.map((b) => b.plan.outFile)];
  const formatter = o.format ? runFormatter(written) : undefined;
  console.log(
    JSON.stringify(
      {
        status: "extracted",
        ...common,
        checked: o.check,
        ...(o.format ? { formatter: formatter ?? "none detected" } : {}),
        ...(introduced.length ? { introducedErrors: introduced } : {}),
      },
      null,
      2,
    ),
  );
}

/** Remove only the carried imports that the parent no longer references. */
function pruneUnusedImports(sf: SourceFile, candidates: Set<string>, keepReact: boolean) {
  const used = new Set(
    sf
      .getDescendantsOfKind(SyntaxKind.Identifier)
      .filter((id) => !id.getFirstAncestorByKind(SyntaxKind.ImportDeclaration))
      .map((id) => id.getText()),
  );
  const unused = (n: string) => candidates.has(n) && !used.has(n) && !(keepReact && n === "React");

  for (const decl of sf.getImportDeclarations()) {
    const hadBindings = Boolean(decl.getDefaultImport() || decl.getNamespaceImport() || decl.getNamedImports().length);
    if (!hadBindings) continue; // side-effect import
    const def = decl.getDefaultImport();
    if (def && unused(def.getText())) decl.removeDefaultImport();
    const ns = decl.getNamespaceImport();
    if (ns && unused(ns.getText())) decl.removeNamespaceImport();
    for (const spec of [...decl.getNamedImports()]) {
      if (unused(spec.getAliasNode()?.getText() ?? spec.getName())) spec.remove();
    }
    if (!decl.wasForgotten() && !decl.getDefaultImport() && !decl.getNamespaceImport() && decl.getNamedImports().length === 0) {
      decl.remove();
    }
  }
}

/** Opt-in: format only the files we wrote, with whatever the repo already uses. */
function runFormatter(files: string[]): string | undefined {
  const cwd = process.cwd();
  const bin = (b: string) => path.join(cwd, "node_modules", ".bin", b);
  const has = (...names: string[]) => names.some((n) => fs.existsSync(path.join(cwd, n)));
  let pkgHasPrettier = false;
  try {
    pkgHasPrettier = "prettier" in JSON.parse(fs.readFileSync(path.join(cwd, "package.json"), "utf8"));
  } catch {
    /* no package.json */
  }

  let label: string | undefined;
  let args: string[] = [];
  let exe = "";
  if (fs.existsSync(bin("biome")) && has("biome.json", "biome.jsonc")) {
    [label, exe, args] = ["biome", bin("biome"), ["format", "--write", ...files]];
  } else if (
    fs.existsSync(bin("prettier")) &&
    (pkgHasPrettier || has(".prettierrc", ".prettierrc.json", ".prettierrc.yaml", ".prettierrc.yml", ".prettierrc.js", ".prettierrc.cjs", ".prettierrc.mjs", "prettier.config.js", "prettier.config.cjs", "prettier.config.mjs"))
  ) {
    [label, exe, args] = ["prettier", bin("prettier"), ["--write", ...files]];
  }
  if (!label) return undefined;
  const r = spawnSync(exe, args, { stdio: "ignore", shell: process.platform === "win32" });
  return r.status === 0 ? label : `${label} (failed)`;
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

const USAGE = `Usage:
  tsx scripts/extract-component.ts inspect <file.tsx> [--min-lines 15] [--max-props N] [--sort props] [-p tsconfig.json]
  tsx scripts/extract-component.ts extract <file.tsx> <startLine> <endLine> <ComponentName> [flags]
  tsx scripts/extract-component.ts batch   <file.tsx> <plan.json> [flags]

  plan.json: [{ "start": 22, "end": 41, "name": "FilterBar", "out": "optional/path.tsx" }, ...]
  flags:     --out <path>  -p <tsconfig>  --dry-run  --force  --no-check  --allow-errors  --no-move  --format`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", short: "o" },
    project: { type: "string", short: "p" },
    "min-lines": { type: "string" },
    "max-props": { type: "string" },
    sort: { type: "string" },
    "dry-run": { type: "boolean" },
    force: { type: "boolean" },
    "no-check": { type: "boolean" },
    "allow-errors": { type: "boolean" },
    "no-move": { type: "boolean" },
    format: { type: "boolean" },
    help: { type: "boolean", short: "h" },
  },
});

const options: Options = {
  tsconfig: values.project,
  dryRun: Boolean(values["dry-run"]),
  force: Boolean(values.force),
  check: !values["no-check"],
  allowErrors: Boolean(values["allow-errors"]),
  move: !values["no-move"],
  format: Boolean(values.format),
};

const [cmd, file, a2, a3, a4] = positionals;
if (values.help) {
  console.log(USAGE);
} else if (cmd === "inspect" && file) {
  runInspect(file, {
    minLines: Number(values["min-lines"] ?? 15),
    maxProps: Number(values["max-props"] ?? Infinity),
    sortBy: values.sort ?? "line",
    tsconfig: values.project,
  });
} else if (cmd === "extract" && file && a2 && a3 && a4) {
  runExtract(file, [{ start: Number(a2), end: Number(a3), name: a4, out: values.out }], options);
} else if (cmd === "batch" && file && a2) {
  let plan: Spec[];
  try {
    plan = JSON.parse(fs.readFileSync(path.resolve(a2), "utf8"));
  } catch (e) {
    fail(`could not read plan ${a2}: ${(e as Error).message}`);
  }
  runExtract(file, plan, options);
} else {
  console.error(USAGE);
  process.exit(1);
}
