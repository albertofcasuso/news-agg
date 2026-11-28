import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import ts from "typescript";

const typescriptFile = /\.[cm]?tsx?$/u;
const files = ["apps", "packages"].flatMap((root) =>
  readdirSync(root, { recursive: true })
    .filter(
      (path) =>
        typescriptFile.test(path) &&
        !path
          .split("/")
          .some((part) => ["node_modules", "dist", ".wrangler", ".deploy"].includes(part)),
    )
    .map((path) => join(root, path)),
);
const workspace = new Map();
for (const root of ["apps", "packages"]) {
  for (const dir of readdirSync(root)) {
    const manifest = join(root, dir, "package.json");
    if (!existsSync(manifest)) continue;
    const pkg = JSON.parse(readFileSync(manifest, "utf8"));
    const prefix = join(root, dir);
    const exports = typeof pkg.exports === "string" ? { ".": pkg.exports } : (pkg.exports ?? {});
    for (const [name, target] of Object.entries(exports)) {
      if (typeof target === "string" && typescriptFile.test(target))
        workspace.set(pkg.name + name.slice(1), join(prefix, target));
    }
  }
}
const layers = ["shared", "entities", "features", "widgets", "pages", "app"];
const frontend = /^apps\/web\/src\/([^/]+)\/([^/]+)/;
const backend = /^packages\/backend\/src\/modules\/([^/]+)\/([^/]+)/;
const errors = [];
const edges = new Map();
function resolve(source, imp) {
  if (!imp.startsWith(".")) return workspace.get(imp);
  const path = normalize(join(dirname(source), imp));
  return [path, path + ".ts", path + ".tsx", join(path, "index.ts"), join(path, "index.tsx")].find(
    (name) => typescriptFile.test(name) && existsSync(name),
  );
}
function validate(source, imp, target, typeOnly) {
  if (source.includes(".test.")) return;
  const from = frontend.exec(source),
    to = target && frontend.exec(target);
  if (from && to) {
    const [fromLayer, toLayer] = [layers.indexOf(from[1]), layers.indexOf(to[1])];
    if (
      toLayer > fromLayer ||
      (toLayer === fromLayer && from[2] !== to[2] && fromLayer > 0 && from[1] !== "app")
    )
      errors.push(source + " viola FSD al importar " + imp);
    if (
      (from[1] !== to[1] || from[2] !== to[2]) &&
      !target.endsWith("/index.ts") &&
      !target.endsWith("/index.tsx") &&
      to[1] !== "app"
    )
      errors.push(source + " evita la API pública al importar " + imp);
  }
  if (
    from &&
    (imp.startsWith("@news/backend") ||
      imp.startsWith("@news/database") ||
      (imp.startsWith("@news/api") && !typeOnly))
  )
    errors.push(source + " importa backend en tiempo de ejecución: " + imp);
  const owner = backend.exec(source),
    other = target && backend.exec(target);
  if (owner && other && owner[1] !== other[1] && other[2] !== "index.ts")
    errors.push(source + " evita la API del módulo al importar " + imp);
  if (
    owner?.[2] === "domain" &&
    (!target || /\/(application|infrastructure|presentation)\//.test(target))
  )
    errors.push(source + " acopla el dominio a " + imp);
  if (owner?.[2] === "application" && target && /\/(infrastructure|presentation)\//.test(target))
    errors.push(source + " acopla un caso de uso a " + imp);
  if (
    (source.includes("apps/api/src/") ||
      source.includes("apps/ingestion-worker/src/") ||
      source.includes("packages/backend/src/") ||
      source.includes("packages/rss/src/")) &&
    (imp.startsWith("node:") || imp === "fs" || imp === "net")
  )
    errors.push(source + " depende de Node en Workers: " + imp);
}
for (const source of files) {
  const parsed = ts.createSourceFile(
    source,
    readFileSync(source, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const dependencies = [];
  function inspect(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const imp = node.moduleSpecifier.text;
      const typeOnly = ts.isImportDeclaration(node)
        ? node.importClause?.isTypeOnly
        : node.isTypeOnly;
      const target = resolve(source, imp);
      validate(source, imp, target, typeOnly);
      if (target && !typeOnly) dependencies.push(target);
    }
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      const imp = node.arguments[0].text,
        target = resolve(source, imp);
      validate(source, imp, target, false);
      if (target) dependencies.push(target);
    }
    ts.forEachChild(node, inspect);
  }
  inspect(parsed);
  edges.set(source, dependencies);
}
const complete = new Set(),
  active = new Set();
function walk(source) {
  if (active.has(source)) {
    errors.push("Ciclo de dependencias: " + [...active, source].join(" → "));
    return;
  }
  if (complete.has(source)) return;
  active.add(source);
  for (const dependency of edges.get(source) ?? []) walk(dependency);
  active.delete(source);
  complete.add(source);
}
for (const file of files) walk(file);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else console.log("Dependencias verificadas (" + files.length + " archivos TypeScript)");
