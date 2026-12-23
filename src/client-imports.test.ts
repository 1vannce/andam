import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { expect, test } from "vitest";

// Modules that would put Drizzle or every course pack in the browser. Client files take
// what they need from src/lib/choices.ts and src/lib/work-limits.ts.
const SERVER_HEAVY = ["db/schema.ts", "lib/template-sections.ts", "lib/work.ts"];

const src = dirname(fileURLToPath(import.meta.url));
const read = (file: string) =>
  ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest);
const directive = (file: ts.SourceFile) => {
  const first = file.statements[0];
  return first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression)
    ? first.expression.text
    : undefined;
};

// The files of this app that stay in the built code of `file`: type imports go.
function imports(file: ts.SourceFile) {
  const names: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      const named = clause?.namedBindings;
      const onlyTypes =
        clause?.phaseModifier === ts.SyntaxKind.TypeKeyword ||
        (!clause?.name &&
          named &&
          ts.isNamedImports(named) &&
          named.elements.every((element) => element.isTypeOnly));
      if (!onlyTypes) names.push((node.moduleSpecifier as ts.StringLiteral).text);
    } else if (ts.isExportDeclaration(node)) {
      if (!node.isTypeOnly && node.moduleSpecifier) {
        names.push((node.moduleSpecifier as ts.StringLiteral).text);
      }
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [first] = node.arguments;
      if (first && ts.isStringLiteral(first)) names.push(first.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return names.flatMap((name) => {
    if (!name.startsWith(".") && !name.startsWith("@/")) return [];
    const base = name.startsWith("@/")
      ? join(src, name.slice(2))
      : resolve(dirname(file.fileName), name);
    const found = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
      .map((ending) => base + ending)
      .find((path) => /\.tsx?$/.test(path) && existsSync(path));
    return found ? [found] : [];
  });
}

test("no client file brings Drizzle or the course packs to the browser", () => {
  const seen = new Set<string>();
  const found: string[] = [];
  const walk = (file: ts.SourceFile, chain: string[]) => {
    for (const path of imports(file)) {
      if (seen.has(path)) continue;
      seen.add(path);
      const next = read(path);
      // A server action stays on the server: the browser only gets a call to it.
      if (directive(next) === "use server") continue;
      const name = relative(src, path).replaceAll("\\", "/");
      if (SERVER_HEAVY.includes(name)) found.push([...chain, name].join(" > "));
      else walk(next, [...chain, name]);
    }
  };
  let clients = 0;
  for (const entry of readdirSync(src, { recursive: true, encoding: "utf8" })) {
    if (!/\.tsx?$/.test(entry) || entry.includes(".test.")) continue;
    const file = read(join(src, entry));
    if (directive(file) !== "use client") continue;
    clients++;
    walk(file, [entry.replaceAll("\\", "/")]);
  }
  expect(clients).toBeGreaterThan(20);
  expect(found).toEqual([]);
});
