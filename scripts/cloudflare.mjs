import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, posix } from "node:path";
import { parseEnv } from "node:util";
import ts from "typescript";

const source = "wrangler.jsonc";
const deployOrder = ["ingestion", "api"];
const localState = join(process.cwd(), ".wrangler", "state");
const [command, environment, ...options] = process.argv.slice(2);
const dryRun = command === "deploy" && options.length === 1 && options[0] === "--dry-run";
if (
  (options.length > 0 && !dryRun) ||
  (environment && !["deploy", "migrate-remote"].includes(command))
) {
  throw new Error("Argumentos no reconocidos por este comando.");
}
mkdirSync(".wrangler", { recursive: true });
const variables = {
  ...process.env,
  WRANGLER_SEND_METRICS: "false",
  WRANGLER_LOG_PATH: join(process.cwd(), ".wrangler", "cli.log"),
};
function run(args) {
  const result = spawnSync("pnpm", args, { stdio: "inherit", env: variables });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const wrangler = (...args) => run(["exec", "wrangler", ...args]);
const web = () => run(["--filter", "@news/web", "build"]);

const { config, error } = ts.parseConfigFileTextToJson(source, readFileSync(source, "utf8"));
if (error) throw new Error(ts.flattenDiagnosticMessageText(error.messageText, "\n"));
const { env: workers, $schema, ...shared } = config;

function workerConfig(worker, target) {
  const cfg = structuredClone(workers[worker]);
  const relative = (path) => posix.relative(posix.dirname(target), path);
  cfg.main = relative(cfg.main);
  if (cfg.assets) cfg.assets.directory = relative(cfg.assets.directory);
  for (const database of cfg.d1_databases) {
    database.migrations_dir = relative(database.migrations_dir);
  }
  return cfg;
}

function writeConfig(target, cfg) {
  const folder = posix.dirname(target);
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    target,
    JSON.stringify({ $schema: posix.relative(folder, $schema), ...cfg }, null, 2) + "\n",
  );
  return target;
}

function deployment(env) {
  if (!["staging", "production"].includes(env)) throw new Error("Indica staging o production.");
  const file = ".env." + env;
  const vars = existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
  const required = [
    "PANEL_ORIGIN",
    "D1_DATABASE_ID",
    "D1_DATABASE_NAME",
    "INGESTION_QUEUE_NAME",
    "DLQ_NAME",
  ];
  for (const name of [...required, "BLOCKED_FEED_HOSTS", "HISTORY_RETENTION_DAYS"]) {
    vars[name] = process.env[name] ?? vars[name];
  }
  const missing = required.find((name) => !vars[name]);
  if (missing) throw new Error(`Falta ${missing} en las variables del proceso o en ${file}.`);
  const otherFile = ".env." + (env === "staging" ? "production" : "staging");
  if (existsSync(otherFile)) {
    const other = parseEnv(readFileSync(otherFile, "utf8"));
    const duplicated = ["PANEL_ORIGIN", "D1_DATABASE_ID"].find((key) => vars[key] === other[key]);
    const sharedQueue = [vars.INGESTION_QUEUE_NAME, vars.DLQ_NAME].find(
      (queue) => queue === other.INGESTION_QUEUE_NAME || queue === other.DLQ_NAME,
    );
    if (duplicated || sharedQueue)
      throw new Error("Staging y producción deben usar dominios, bases y colas separados.");
  }
  const panel = new URL(vars.PANEL_ORIGIN);
  if (
    panel.origin !== vars.PANEL_ORIGIN ||
    panel.protocol !== "https:" ||
    panel.port ||
    panel.hostname.endsWith(".workers.dev") ||
    vars.INGESTION_QUEUE_NAME === vars.DLQ_NAME ||
    !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(vars.D1_DATABASE_ID)
  )
    throw new Error("Configuración del entorno inválida.");
  const blocked = [panel.hostname, ...(vars.BLOCKED_FEED_HOSTS ?? "").split(",")]
    .filter(Boolean)
    .join(",");
  const target = `.deploy/${env}/wrangler.json`;
  const api = workerConfig("api", target);
  const ingestion = workerConfig("ingestion", target);
  for (const cfg of [api, ingestion]) {
    cfg.d1_databases[0].database_name = vars.D1_DATABASE_NAME;
    cfg.d1_databases[0].database_id = vars.D1_DATABASE_ID;
    cfg.queues.producers[0].queue = vars.INGESTION_QUEUE_NAME;
    cfg.vars.BLOCKED_FEED_HOSTS = blocked;
    cfg.limits = { cpu_ms: 1000 };
  }
  api.name = `news-rss-api-${env}`;
  api.vars.APP_ENV = env;
  api.vars.PANEL_ORIGIN = panel.origin;
  api.routes = [{ pattern: panel.hostname, custom_domain: true }];

  ingestion.name = `news-rss-ingestion-worker-${env}`;
  ingestion.vars.DLQ_NAME = vars.DLQ_NAME;
  ingestion.vars.HISTORY_RETENTION_DAYS = vars.HISTORY_RETENTION_DAYS || "0";
  ingestion.queues.consumers[0].queue = vars.INGESTION_QUEUE_NAME;
  ingestion.queues.consumers[0].dead_letter_queue = vars.DLQ_NAME;
  ingestion.queues.consumers[1].queue = vars.DLQ_NAME;

  return writeConfig(target, { ...shared, env: { api, ingestion } });
}

function checkBundles(config, folder) {
  for (const worker of deployOrder) {
    wrangler(
      "deploy",
      "-c",
      config,
      "--env",
      worker,
      "--dry-run",
      "--outdir",
      `${folder}/${worker}`,
    );
  }
}

switch (command) {
  case "migrate-local":
    wrangler(
      "d1",
      "migrations",
      "apply",
      "DB",
      "--local",
      "-c",
      source,
      "--env",
      "api",
      "--persist-to",
      localState,
    );
    break;
  case "dev": {
    web();
    // Multi-worker dev uses separate config inputs. Keep the API first for HTTP traffic.
    const configs = ["api", "ingestion"].flatMap((worker) => {
      const target = `.wrangler/local/${worker}.json`;
      return ["-c", writeConfig(target, { ...shared, ...workerConfig(worker, target) })];
    });
    wrangler(
      "dev",
      ...configs,
      "--ip",
      "127.0.0.1",
      "--test-scheduled",
      "--persist-to",
      localState,
    );
    break;
  }
  case "build":
    web();
    checkBundles(source, ".wrangler/build");
    break;
  case "migrate-remote": {
    const config = deployment(environment);
    wrangler("d1", "migrations", "apply", "DB", "--remote", "-c", config, "--env", "api");
    break;
  }
  case "deploy": {
    const config = deployment(environment);
    web();
    checkBundles(config, `.wrangler/build/${environment}`);
    if (!dryRun) {
      for (const worker of deployOrder) wrangler("deploy", "-c", config, "--env", worker);
    }
    break;
  }
  default:
    throw new Error("Comando Cloudflare desconocido.");
}
