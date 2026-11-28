import { existsSync, readFileSync } from "node:fs";
import { parse } from "yaml";
const map = JSON.parse(readFileSync("scripts/context-map.json", "utf8"));
const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const skills = [
  "project-onboarding",
  "feature-planning",
  "frontend-feature",
  "backend-feature",
  "database-migration",
  "rss-feed-debugging",
  "architecture-review",
  "security-review",
  "documentation-update",
  "verification",
  "task-handoff",
];
const required = [
  "AGENTS.md",
  "docs/index.md",
  "docs/project/status.md",
  "docs/agents/handoff.md",
  "docs/agents/workflows.md",
  ...[
    "apps/web",
    "apps/api",
    "apps/ingestion-worker",
    "packages/backend",
    "packages/database",
    "packages/rss",
    "packages/contracts",
  ].map((p) => p + "/AGENTS.md"),
  ...Object.values(map).flat(),
];
const errors = required.filter((p) => !existsSync(p)).map((p) => "Falta " + p);
for (const skill of skills) {
  const path = ".agents/skills/" + skill + "/SKILL.md";
  if (!existsSync(path)) {
    errors.push("Falta " + path);
    continue;
  }
  const source = readFileSync(path, "utf8");
  const meta = parse(source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "");
  if (meta?.name !== skill || !meta.description) errors.push("Metadatos incorrectos en " + path);
}
for (const name of [
  "context",
  "verify",
  "docs:check",
  "harness:check",
  "architecture:check",
  "test",
  "db:migrate:local",
]) {
  if (!manifest.scripts[name]) errors.push("Falta comando " + name);
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else console.log("Harness válido (" + skills.length + " skills)");
