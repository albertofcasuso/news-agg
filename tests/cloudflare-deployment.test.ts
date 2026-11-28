import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const config = ".deploy/staging/wrangler.json";
const ingestion = ["exec", "wrangler", "deploy", "-c", config, "--env", "ingestion"];
const api = ["exec", "wrangler", "deploy", "-c", config, "--env", "api"];
const databaseId = "00000000-0000-4000-8000-000000000001";

describe("the Cloudflare project deployment", () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "news-deploy-"));
    copyFileSync("wrangler.jsonc", join(directory, "wrangler.jsonc"));
    writeFileSync(
      join(directory, "pnpm"),
      `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
const args = process.argv.slice(2);
appendFileSync("calls", JSON.stringify(args) + "\\n");
if (args.includes("api") && args.includes("--dry-run") && process.env.FAIL_CHECK === "1") {
  process.exitCode = 42;
}
`,
      { mode: 0o755 },
    );
  });

  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  function deploy(failCheck = false) {
    const result = spawnSync(
      process.execPath,
      [resolve("scripts/cloudflare.mjs"), "deploy", "staging"],
      {
        cwd: directory,
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: [directory, process.env.PATH].join(delimiter),
          PANEL_ORIGIN: "https://panel.example.org",
          D1_DATABASE_ID: databaseId,
          D1_DATABASE_NAME: "test-db",
          INGESTION_QUEUE_NAME: "test-jobs",
          DLQ_NAME: "test-dlq",
          BLOCKED_FEED_HOSTS: "",
          HISTORY_RETENTION_DAYS: "",
          FAIL_CHECK: failCheck ? "1" : "0",
        },
      },
    );
    if (result.error) throw result.error;
    return result;
  }

  function calls(): string[][] {
    return readFileSync(join(directory, "calls"), "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
  }

  it("validates both bundles, then publishes both from the same configuration", () => {
    const result = deploy();
    expect(result.status, result.stderr).toBe(0);
    expect(calls()).toEqual([
      ["--filter", "@news/web", "build"],
      [...ingestion, "--dry-run", "--outdir", ".wrangler/build/staging/ingestion"],
      [...api, "--dry-run", "--outdir", ".wrangler/build/staging/api"],
      ingestion,
      api,
    ]);
    const settings: unknown = JSON.parse(readFileSync(join(directory, config), "utf8"));
    const database = [{ binding: "DB", database_name: "test-db", database_id: databaseId }];
    expect(settings).toMatchObject({
      env: {
        api: {
          name: "news-rss-api-staging",
          d1_databases: database,
          routes: [{ pattern: "panel.example.org", custom_domain: true }],
          queues: { producers: [{ queue: "test-jobs" }] },
        },
        ingestion: {
          name: "news-rss-ingestion-worker-staging",
          d1_databases: database,
          vars: { DLQ_NAME: "test-dlq", HISTORY_RETENTION_DAYS: "0" },
          queues: {
            producers: [{ queue: "test-jobs" }],
            consumers: [
              { queue: "test-jobs", dead_letter_queue: "test-dlq" },
              { queue: "test-dlq" },
            ],
          },
          triggers: { crons: ["*/5 * * * *"] },
        },
      },
    });
  });

  it("skips publishing both Workers if the API bundle fails validation", () => {
    expect(deploy(true).status).toBe(42);
    expect(calls()).toEqual([
      ["--filter", "@news/web", "build"],
      [...ingestion, "--dry-run", "--outdir", ".wrangler/build/staging/ingestion"],
      [...api, "--dry-run", "--outdir", ".wrangler/build/staging/api"],
    ]);
  });
});
