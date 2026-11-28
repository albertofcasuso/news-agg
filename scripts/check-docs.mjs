import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { parse } from "yaml";

const docs = readdirSync("docs", { recursive: true })
  .filter((path) => path.endsWith(".md"))
  .map((path) => join("docs", path));
const index = readFileSync("docs/index.md", "utf8");
const ids = new Set();
const allowed = new Set(["draft", "proposed", "approved", "active", "superseded", "deprecated"]);
const errors = [];
for (const path of [...docs, "README.md", "CONTRIBUTING.md", "SECURITY.md", "AGENTS.md"]) {
  const body = readFileSync(path, "utf8");
  if (path.startsWith("docs/") && path !== "docs/index.md") {
    const meta = parse(body.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "");
    for (const key of ["id", "title", "type", "status", "authority", "created", "updated"]) {
      if (!meta?.[key]) errors.push(path + " missing " + key);
    }
    if (ids.has(meta?.id)) errors.push(path + " duplicate ID " + meta.id);
    ids.add(meta?.id);
    if (!allowed.has(meta?.status)) errors.push(path + " invalid status");
    if (!index.includes("(" + path.slice(5) + ")")) errors.push(path + " missing from index");
    for (const related of meta?.related ?? []) {
      if (!existsSync(join(dirname(path), related)))
        errors.push(path + " missing related file " + related);
    }
  }
  for (const [, href] of body.matchAll(/\]\(([^)]+)\)/g)) {
    const target = href.split("#")[0];
    if (target && !/^[a-z][a-z\d+.-]*:/i.test(target) && !existsSync(join(dirname(path), target))) {
      errors.push(path + " broken link " + href);
    }
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else console.log("Documentación válida (" + docs.length + " documentos)");
