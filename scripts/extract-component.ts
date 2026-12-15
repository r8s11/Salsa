#!/usr/bin/env tsx
/**
 * extract-component.ts — deterministic JSX -> component extraction (ts-morph).
 *
 *   tsx scripts/extract-component.ts inspect <file.tsx> [--min-lines 15] [-p tsconfig.json]
 *   tsx scripts/extract-component.ts extract <file.tsx> <startLine> <endLine> <Name>
 *        [--out <path>] [-p tsconfig.json] [--dry-run] [--force] [--no-check] [--allow-errors]
 *
 * Safety model: the extraction is applied in memory, type-checked, and only written to
 * disk if it introduces no NEW compiler errors (unless --allow-errors).
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { parseArgs } from "node:util";
import {
  JsxEmit,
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
  moduleScope: Set<string>; // props that are really module-level values/functions
  warnings: string[];
}

interface Diag {
  file: string;
  line?: number;
  code: number;
  message: string;
}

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
        jsx: JsxEmit.ReactJSX,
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

function lineIndentOf(node: Node): string {
  const full = node.getSourceFile().getFullText();
  const lineStart = full.lastIndexOf("\n", node.getStart() - 1) + 1;
  return /^[ \t]*/.exec(full.slice(lineStart))![0];
}

function detectQuote(sf: SourceFile): string {
  const first = sf.getImportDeclarations()[0];
  return first?.getModuleSpecifier().getText().startsWith("'") ? "'" : '"';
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
  let after = nodeText.slice(rel1).replace(/^\s+/, "");
  if (/^\/?>/.test(after)) before = before.replace(/\s+$/, "");
  return before + (after.startsWith("/") ? " " : "") + after;
}

// ---------------------------------------------------------------------------
// analysis: which identifiers cross the boundary of the JSX subtree?
// ---------------------------------------------------------------------------

function analyze(target: JsxNode, ignore?: Node): Analysis {
  const sf = target.getSourceFile();
  const start = target.getStart();
  const end = target.getEnd();
  const result: Analysis = { props: new Map(), imports: new Map(), moduleScope: new Set(), warnings: [] };

  for (const id of target.getDescendantsOfKind(SyntaxKind.Identifier)) {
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

    // declared inside the extracted JSX (map params, inline consts, ...)
    if (decls.some((d) => d.getSourceFile() === sf && inRange(d, start, end))) continue;

    // imports travel with the subtree — only the specifier that is actually used
    const importDecl = decls.find((d) => d.getFirstAncestorByKind(SyntaxKind.ImportDeclaration));
    if (importDecl) {
      recordImport(importDecl, name, result.imports);
      continue;
    }

    // globals (console, Math, window, JSX, ...) declared in lib/@types files: never props
    if (!decls.some((d) => d.getSourceFile() === sf)) continue;

    // local types referenced from the subtree: import them from the parent instead of making props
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

    if (isModuleScoped(decls[0])) result.moduleScope.add(name);
    if (!result.props.has(name)) result.props.set(name, propTypeText(id)); // first use = least narrowed
  }
  return result;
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
// commands
// ---------------------------------------------------------------------------

function runInspect(filePath: string, minLines: number, tsconfig?: string) {
  const { project, hasTsconfig } = getProject(tsconfig);
  const sourceFile = project.addSourceFileAtPath(path.resolve(filePath));

  const candidates = collectJsxNodes(sourceFile)
    .filter((n) => n.getEndLineNumber() - n.getStartLineNumber() + 1 >= minLines)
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
        ...(a.moduleScope.size ? { moduleScopeRefs: [...a.moduleScope] } : {}),
        ...(keyAttr ? { hasKey: true } : {}),
        carriedImports: [...new Set([...a.imports.values()].map((i) => i.resolve(sourceFile.getFilePath())))],
        ...(a.warnings.length ? { warnings: a.warnings } : {}),
      };
    });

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

interface ExtractOptions {
  out?: string;
  tsconfig?: string;
  dryRun: boolean;
  force: boolean;
  check: boolean;
  allowErrors: boolean;
}

function runExtract(filePath: string, startLine: number, endLine: number, name: string, o: ExtractOptions) {
  if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) fail(`"${name}" is not a valid PascalCase component name`);
  if (!Number.isInteger(startLine) || !Number.isInteger(endLine) || startLine > endLine) {
    fail("startLine and endLine must be integers with startLine <= endLine");
  }

  const absSource = path.resolve(filePath);
  const outFile = path.resolve(o.out ?? path.join(path.dirname(absSource), `${name}.tsx`));
  if (outFile === absSource) fail("--out must differ from the source file");
  if (fs.existsSync(outFile) && !o.force) fail(`${path.relative(process.cwd(), outFile)} already exists (use --force to overwrite)`);

  const { project } = getProject(o.tsconfig);
  const sourceFile = project.addSourceFileAtPath(absSource);
  if (sourceFile.getLocal(name)) fail(`${path.basename(absSource)} already declares or imports "${name}"`);

  const baseline = o.check ? errorsOf(sourceFile) : [];

  // The range must match a JSX node exactly; silently picking "the first node inside" hides mistakes.
  const all = collectJsxNodes(sourceFile);
  const exact = all
    .filter((n) => n.getStartLineNumber() === startLine && n.getEndLineNumber() === endLine)
    .sort((a, b) => b.getWidth() - a.getWidth());
  const target = exact[0];
  if (!target) {
    const inside = all
      .filter((n) => n.getStartLineNumber() >= startLine && n.getEndLineNumber() <= endLine)
      .map((n) => `${n.getStartLineNumber()}-${n.getEndLineNumber()}`);
    fail(`No single JSX node spans exactly lines ${startLine}-${endLine}.`, {
      hint: "Run `inspect` and use a range it printed. Line numbers shift after each extraction; extract bottom-up or re-inspect.",
      nodesInsideRange: inside,
    });
  }

  // `key` belongs to the call site (the parent's .map), not to the new component's root.
  const keyAttr = findKeyAttribute(target);
  const keyInit = keyAttr?.getInitializer()?.getText();
  let jsxText = target.getText();
  if (keyAttr) jsxText = removeAttributeText(jsxText, target.getStart(), keyAttr);

  const analysis = analyze(target, keyAttr);
  const carriedLocals = new Set<string>();
  for (const n of analysis.imports.values()) {
    if (n.default) carriedLocals.add(n.default);
    if (n.namespace) carriedLocals.add(n.namespace);
    for (const k of n.named.keys()) carriedLocals.add(k);
  }

  // classic JSX runtime needs React in scope even though no identifier mentions it
  const classicRuntime = project.getCompilerOptions().jsx === ts.JsxEmit.React;
  if (classicRuntime) {
    const reactImport = sourceFile.getImportDeclarations().find(
      (d) => d.getDefaultImport()?.getText() === "React" || d.getNamespaceImport()?.getText() === "React",
    );
    const d = reactImport?.getDefaultImport() ?? reactImport?.getNamespaceImport();
    if (d) recordImport(d, "React", analysis.imports);
  }

  const q = detectQuote(sourceFile);
  const hoisted = new Map<string, string>();
  const props = [...analysis.props].map(([local, type]) => ({
    local,
    propName: RESERVED_PROPS.has(local) ? `${local}Value` : local,
    type: hoistTypeImports(type, outFile, analysis.imports, hoisted),
  }));

  const importBlock = renderImports(analysis.imports, outFile, q).join("\n");
  const iface = props.length
    ? `export interface ${name}Props {\n${props.map((p) => `  ${p.propName}: ${p.type};`).join("\n")}\n}\n\n`
    : "";
  const params = props.length
    ? `{ ${props.map((p) => (p.propName === p.local ? p.local : `${p.propName}: ${p.local}`)).join(", ")} }: ${name}Props`
    : "";
  const body = dedent(jsxText, lineIndentOf(target), "    ");
  const newFileText =
    (importBlock ? `${importBlock}\n\n` : "") +
    `${iface}export function ${name}(${params}) {\n  return (\n    ${body}\n  );\n}\n`;

  // ---- apply in memory -----------------------------------------------------
  const newFile = project.createSourceFile(outFile, newFileText, { overwrite: o.force });

  const attrs = [
    keyInit !== undefined ? `key=${keyInit}` : "",
    ...props.map((p) => `${p.propName}={${p.local}}`),
  ].filter(Boolean);
  target.replaceWithText(`<${name}${attrs.length ? ` ${attrs.join(" ")}` : ""} />`);

  let relImport = path.relative(path.dirname(absSource), outFile).replace(/\\/g, "/").replace(/\.tsx?$/, "");
  if (!relImport.startsWith(".")) relImport = `./${relImport}`;
  sourceFile.addImportDeclaration({ namedImports: [name], moduleSpecifier: relImport });
  pruneUnusedImports(sourceFile, carriedLocals, classicRuntime);

  // ---- verify before touching disk ----------------------------------------
  let introduced: Diag[] = [];
  if (o.check) introduced = [...newErrors(baseline, errorsOf(sourceFile)), ...errorsOf(newFile)];

  const summary = {
    component: name,
    createdFile: path.relative(process.cwd(), outFile),
    updatedParent: path.relative(process.cwd(), absSource),
    props: props.map((p) => p.propName),
    ...(analysis.moduleScope.size
      ? { moduleScopeProps: [...analysis.moduleScope], note: "module-level values are passed as props; consider exporting them from a shared module instead" }
      : {}),
    ...(analysis.warnings.length ? { warnings: [...new Set(analysis.warnings)] } : {}),
  };

  if (introduced.length && !o.allowErrors) {
    console.log(JSON.stringify({ status: "rejected", reason: "extraction would introduce type errors; nothing was written", ...summary, introducedErrors: introduced }, null, 2));
    process.exit(2);
  }
  if (o.dryRun) {
    console.log(JSON.stringify({ status: "dry-run", ...summary, introducedErrors: introduced, newFilePreview: newFileText }, null, 2));
    return;
  }

  newFile.saveSync();
  sourceFile.saveSync();
  console.log(
    JSON.stringify(
      { status: "extracted", ...summary, checked: o.check, ...(introduced.length ? { introducedErrors: introduced } : {}) },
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

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

const USAGE = `Usage:
  tsx scripts/extract-component.ts inspect <file.tsx> [--min-lines 15] [-p tsconfig.json]
  tsx scripts/extract-component.ts extract <file.tsx> <startLine> <endLine> <ComponentName>
      [--out <path>] [-p tsconfig.json] [--dry-run] [--force] [--no-check] [--allow-errors]`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", short: "o" },
    project: { type: "string", short: "p" },
    "min-lines": { type: "string" },
    "dry-run": { type: "boolean" },
    force: { type: "boolean" },
    "no-check": { type: "boolean" },
    "allow-errors": { type: "boolean" },
    help: { type: "boolean", short: "h" },
  },
});

const [cmd, file, a2, a3, a4] = positionals;
if (values.help) {
  console.log(USAGE);
} else if (cmd === "inspect" && file) {
  runInspect(file, Number(values["min-lines"] ?? 15), values.project);
} else if (cmd === "extract" && file && a2 && a3 && a4) {
  runExtract(file, Number(a2), Number(a3), a4, {
    out: values.out,
    tsconfig: values.project,
    dryRun: Boolean(values["dry-run"]),
    force: Boolean(values.force),
    check: !values["no-check"],
    allowErrors: Boolean(values["allow-errors"]),
  });
} else {
  console.error(USAGE);
  process.exit(1);
}
