import { readFileSync } from "node:fs";
const map = JSON.parse(readFileSync(new URL("./context-map.json", import.meta.url), "utf8"));
const area = process.argv.slice(2).find((arg) => arg !== "--");
if (!area || !Object.hasOwn(map, area)) {
  console.error("Áreas: " + Object.keys(map).join(", "));
  process.exit(1);
}
console.log(["AGENTS.md", "docs/index.md", "docs/project/status.md", ...map[area]].join("\n"));
