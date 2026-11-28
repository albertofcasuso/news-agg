/// <reference types="@cloudflare/vitest-plugin/types" />
import {
  applyD1Migrations,
  createScheduledController,
  createMessageBatch,
  reset,
} from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { composeServices } from "../packages/backend/src";
import type { IngestionMessage } from "../packages/backend/src";
import { createIngestionWorker } from "../apps/ingestion-worker/src";
import { createApi } from "../apps/api/src";
import type { ApiEnv } from "../apps/api/src";
import rss from "../packages/rss/src/fixtures/rss.xml?raw";

const testEnv = env as typeof env & {
  DB: D1Database;
  TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1];
};
const localhost = "http://localhost";

beforeEach(async () => {
  await reset();
  await applyD1Migrations(testEnv.DB, testEnv.TEST_MIGRATIONS);
});

const delivery = () => ({ ack: vi.fn(), retry: vi.fn() });
function setup() {
  let now = Date.parse("2026-11-26T15:00:00Z"),
    failPublish = false;
  const sent: IngestionMessage[] = [];
  const captured: Headers[] = [];
  const requests: string[] = [];
  let status = 200;
  let redirect: string | null = null;
  let body = rss;
  let nextFetch: { started: () => void; wait: Promise<void> } | null = null;
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    requests.push(String(url));
    if (url.hostname === "cloudflare-dns.com") {
      const ipv4 = url.searchParams.get("type") === "1";
      return Response.json({ Status: 0, Answer: ipv4 ? [{ type: 1, data: "1.1.1.1" }] : [] });
    }
    if (
      !["paper.org", "otherpaper.org", "www.paper.org", "feeds.news.paper.org"].includes(
        url.hostname,
      )
    )
      throw new Error("Unexpected network request");
    captured.push(new Headers(init?.headers));
    if (redirect && url.pathname === "/redirect")
      return new Response(null, { status: 302, headers: { location: redirect } });
    if (status === 200) {
      const currentBody = body;
      const manualPause = nextFetch;
      nextFetch = null;
      if (manualPause) {
        manualPause.started();
        await manualPause.wait;
      }
      return new Response(currentBody, {
        headers: { etag: '"fixture-v1"', "last-modified": "Thu, 26 Nov 2026 13:00:00 GMT" },
      });
    }
    if (status === 304) return new Response(null, { status });
    return new Response(null, { status, headers: status === 429 ? { "retry-after": "90" } : {} });
  };
  const services = composeServices({
    db: testEnv.DB,
    queue: {
      send: async (message) => {
        if (failPublish) throw new Error("queue unavailable");
        sent.push(message);
      },
    },
    blockedHosts: ["panel.paper.org"],
    fetcher,
    now: () => now,
    jitter: () => 0,
    logger: () => {},
  });
  const api = createApi(services);
  const assets = vi.fn(async (request: Request) =>
    new URL(request.url).pathname === "/asset-redirect"
      ? Response.redirect(localhost + "/assets/test.js")
      : new Response("private asset"),
  );
  const bindings: ApiEnv = {
    DB: testEnv.DB,
    INGESTION_QUEUE: {} as Queue<IngestionMessage>,
    ASSETS: { fetch: assets } as unknown as Fetcher,
    APP_ENV: "development",
  };
  async function rpc<T>(method: string, data: unknown, mutation = false) {
    const response = await api.request(
      localhost +
        "/api/trpc/" +
        method +
        (mutation || data === undefined
          ? ""
          : "?input=" + encodeURIComponent(JSON.stringify(data))),
      {
        method: mutation ? "POST" : "GET",
        headers: {
          origin: localhost,
          ...(mutation ? { "content-type": "application/json" } : {}),
        },
        body: mutation ? JSON.stringify(data) : undefined,
      },
      bindings,
    );
    const result = await response.json<{ result?: { data: T }; error?: { message: string } }>();
    if (!response.ok || !result.result)
      throw new Error(result.error?.message ?? "Unexpected response: " + response.status);
    return result.result.data;
  }
  async function seed(feedUrl = "https://paper.org/rss") {
    await rpc("feedOrigins.approve", { origin: "https://paper.org" }, true);
    const source = await rpc<{ id: string }>(
      "sources.create",
      { name: "La Gaceta", language: "es" },
      true,
    );
    const feed = await rpc<{ id: string }>(
      "feeds.create",
      { sourceId: source.id, name: "Portada", feedUrl, category: "Política" },
      true,
    );
    return { source, feed };
  }
  return {
    services,
    api,
    assets,
    bindings,
    rpc,
    seed,
    sent,
    captured,
    requests,
    pauseNextFetch: () => {
      const started = Promise.withResolvers<void>(),
        wait = Promise.withResolvers<void>();
      nextFetch = { started: started.resolve, wait: wait.promise };
      return { started: started.promise, release: wait.resolve };
    },
    advance: (ms: number) => {
      now += ms;
    },
    outage: (value: boolean) => {
      failPublish = value;
    },
    respond: (code: number) => {
      status = code;
    },
    redirect: (value: string) => {
      redirect = value;
    },
    body: (value: string) => {
      body = value;
    },
  };
}
describe("RSS workflow over HTTP, D1, cron and consumer", () => {
  it("approves, previews, stores, searches and deduplicates across feeds with stable provenance", async () => {
    const flow = setup();
    const { source, feed } = await flow.seed();
    expect(await flow.rpc("feedOrigins.list", undefined)).toMatchObject([
      { origin: "https://paper.org", approvedBy: "administrator" },
    ]);
    const preview = await flow.rpc<{ count: number; skipped: number }>(
      "feeds.validate",
      { feedUrl: "https://paper.org/rss" },
      true,
    );
    expect(preview).toMatchObject({ count: 2, skipped: 1 });
    const sibling = await flow.rpc<{ id: string }>(
      "feeds.create",
      { sourceId: source.id, name: "Política", feedUrl: "https://paper.org/topics" },
      true,
    );
    const first = await flow.rpc<{ runId: string; existing: boolean }>(
      "feeds.triggerIngestion",
      { id: feed.id },
      true,
    );
    const duplicate = await flow.rpc("feeds.triggerIngestion", { id: feed.id }, true);
    expect(duplicate).toEqual({ runId: first.runId, existing: true });
    const delivered = delivery();
    await Promise.all([
      flow.services.ingestion.consume(first.runId, delivered),
      flow.services.ingestion.consume(first.runId, delivery()),
    ]);
    expect(delivered.ack).toHaveBeenCalled();
    const original = await flow.rpc("ingestion.getRun", { id: first.runId });
    expect(original).toMatchObject({
      status: "success",
      itemsInserted: 1,
      itemsUpdated: 0,
      itemsSkipped: 1,
    });
    await flow.services.ingestion.schedule();
    const second = flow.sent.at(-1);
    expect(second?.runId).not.toBe(first.runId);
    if (!second) throw new Error("Missing cron job");
    await flow.services.ingestion.consume(second.runId, delivery());
    const result = await flow.rpc<{ items: { id: string; feeds: { id: string }[] }[] }>(
      "articles.search",
      { text: "politica", sourceId: source.id, category: "Política", language: "es" },
    );
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.feeds.map((item) => item.id)).toEqual(
      expect.arrayContaining([feed.id, sibling.id]),
    );
    expect(await flow.rpc("ingestion.getStats", undefined)).toMatchObject({
      activeSources: 1,
      activeFeeds: 2,
      totalArticles: 1,
      articlesToday: 1,
    });
    await flow.rpc("sources.archive", { id: source.id }, true);
    expect(await flow.rpc("articles.list", {})).toMatchObject({
      items: [{ id: result.items[0]?.id }],
    });
    expect(await flow.rpc("ingestion.getRun", { id: first.runId })).toMatchObject({
      status: "success",
    });
  });
  it("runs the scheduled and queue Worker entrypoints", async () => {
    const flow = setup();
    const { feed } = await flow.seed();
    const worker = createIngestionWorker(() => flow.services);
    const workerEnv = {
      DB: testEnv.DB,
      INGESTION_QUEUE: flow.bindings.INGESTION_QUEUE,
      DLQ_NAME: "test-dlq",
    };
    await worker.scheduled(createScheduledController({ cron: "*/5 * * * *" }), workerEnv);
    const [message] = flow.sent;
    if (!message) throw new Error("Cron failed to publish");
    await worker.queue(
      createMessageBatch("test-jobs", [
        { id: "message", timestamp: 0, attempts: 1, body: message },
      ]),
      workerEnv,
    );
    expect(
      (await flow.services.history.list({ feedId: feed.id, limit: 25 })).items[0],
    ).toMatchObject({ status: "success", triggerType: "scheduled" });
  });
  it("reconciles a failed publication and uses conditional requests only after committing a good feed", async () => {
    const flow = setup();
    const { feed } = await flow.seed();
    flow.outage(true);
    const first = await flow.services.ingestion.manual(feed.id);
    expect(flow.sent).toHaveLength(0);
    flow.advance(5 * 60_000);
    flow.outage(false);
    await flow.services.ingestion.schedule();
    expect(flow.sent).toEqual([{ runId: first.runId }]);
    await flow.services.ingestion.consume(first.runId, delivery());
    expect(flow.captured[0]?.get("if-none-match")).toBeNull();
    flow.respond(304);
    const second = await flow.services.ingestion.manual(feed.id);
    await flow.services.ingestion.consume(second.runId, delivery());
    expect(flow.captured[1]?.get("if-none-match")).toBe('"fixture-v1"');
    expect(flow.captured[1]?.get("if-modified-since")).toBe("Thu, 26 Nov 2026 13:00:00 GMT");
    expect(await flow.services.history.get(second.runId)).toMatchObject({
      status: "not_modified",
      itemsInserted: 0,
    });
  });
  it("honors Retry-After, changes metadata on retry and enforces expired leases", async () => {
    const flow = setup();
    const { feed } = await flow.seed();
    const run = await flow.services.ingestion.manual(feed.id);
    flow.respond(429);
    const first = delivery();
    await flow.services.ingestion.consume(run.runId, first);
    expect(first.retry).toHaveBeenCalledWith({ delaySeconds: 90 });
    expect((await flow.services.history.get(run.runId)).status).toBe("pending");
    flow.respond(200);
    flow.advance(90_000);
    await flow.services.ingestion.consume(run.runId, delivery());
    expect(await flow.services.history.get(run.runId)).toMatchObject({
      status: "success",
      attempt: 2,
    });
    const expired = await flow.services.ingestion.manual(feed.id);
    flow.advance(35 * 60_000);
    await flow.services.ingestion.schedule();
    const before = flow.captured.length;
    await flow.services.ingestion.consume(expired.runId, delivery());
    expect(flow.captured).toHaveLength(before);
    expect(await flow.services.history.get(expired.runId)).toMatchObject({
      status: "failed",
      errorCode: "DELIVERY_TIMEOUT",
    });
  });
  it("prevents late writes by a reclaimed delivery", async () => {
    const flow = setup();
    const { feed } = await flow.seed();
    const run = await flow.services.ingestion.manual(feed.id);
    const pause = flow.pauseNextFetch();
    const late = flow.services.ingestion.consume(run.runId, delivery());
    try {
      await pause.started;
      flow.advance(2 * 60_000 + 1);
      flow.body(rss.replace("Elecciones y política", "Publicación vigente"));
      await flow.services.ingestion.schedule();
      await flow.services.ingestion.consume(run.runId, delivery());
    } finally {
      pause.release();
      await late;
    }
    expect(await flow.services.history.get(run.runId)).toMatchObject({
      status: "success",
      attempt: 2,
      itemsInserted: 1,
    });
    expect(await flow.rpc("articles.list", {})).toMatchObject({
      items: [{ title: "Publicación vigente" }],
    });
  });
  it("records actual metadata changes and keeps the search index synchronized", async () => {
    const flow = setup();
    const { feed } = await flow.seed();
    const run = await flow.services.ingestion.manual(feed.id);
    await flow.services.ingestion.consume(run.runId, delivery());
    flow.body(rss.replace("Elecciones y política", "Votación revisada"));
    const update = await flow.services.ingestion.manual(feed.id);
    await flow.services.ingestion.consume(update.runId, delivery());
    expect(await flow.services.history.get(update.runId)).toMatchObject({
      status: "success",
      itemsInserted: 0,
      itemsUpdated: 1,
    });
    expect(await flow.rpc("articles.search", { text: "elecciones" })).toMatchObject({ items: [] });
    expect(await flow.rpc("articles.search", { text: "votacion" })).toMatchObject({
      items: [{ title: "Votación revisada" }],
    });
  });
  it("blocks unapproved redirects and isolates a bad feed from a healthy one", async () => {
    const flow = setup();
    const { feed, source } = await flow.seed("https://paper.org/redirect");
    flow.redirect("https://otherpaper.org/rss");
    await expect(
      flow.services.ingestion.preview("https://paper.org/redirect"),
    ).rejects.toMatchObject({ code: "ORIGIN_REQUIRED" });
    expect(flow.requests).not.toContain("https://otherpaper.org/rss");
    await expect(flow.services.ingestion.preview("https://127.0.0.1/rss")).rejects.toMatchObject({
      code: "UNSAFE_DESTINATION",
    });
    const healthy = await flow.services.sources.createFeed({
      sourceId: source.id,
      name: "Sana",
      feedUrl: "https://paper.org/healthy",
      category: null,
      language: null,
      fetchIntervalMinutes: 15,
    });
    await flow.services.ingestion.schedule();
    for (const message of flow.sent)
      await flow.services.ingestion.consume(message.runId, delivery());
    expect(
      (await flow.services.history.list({ limit: 20, feedId: feed.id })).items[0],
    ).toMatchObject({ status: "failed", errorCode: "ORIGIN_REQUIRED" });
    expect(
      (await flow.services.history.list({ limit: 20, feedId: healthy.id })).items[0],
    ).toMatchObject({ status: "success" });
  });
  it("uses a domain's approval for saved feeds and redirects to its subdomains", async () => {
    const flow = setup();
    const { feed } = await flow.seed("https://feeds.news.paper.org/rss");
    expect(await flow.rpc("feeds.getById", { id: feed.id })).toMatchObject({
      originApproved: true,
    });
    await expect(
      flow.services.ingestion.preview("https://feeds.news.paper.org/rss"),
    ).resolves.toMatchObject({
      count: 2,
    });

    const previous = await flow.services.ingestion.manual(feed.id);
    const edited = await flow.rpc<{ originApproved: boolean }>(
      "feeds.update",
      { id: feed.id, name: "Portada", feedUrl: "https://paper.org/redirect" },
      true,
    );
    expect(edited.originApproved).toBe(true);
    expect(await flow.services.history.get(previous.runId)).toMatchObject({ status: "skipped" });
    flow.redirect("https://www.paper.org/rss");
    await flow.services.ingestion.schedule();
    expect(flow.sent).toHaveLength(2);
    const runId = flow.sent[1]!.runId;
    await flow.services.ingestion.consume(runId, delivery());
    expect(await flow.services.history.get(runId)).toMatchObject({
      status: "success",
      itemsInserted: 1,
    });
    expect(await flow.services.history.stats()).toMatchObject({ activeFeeds: 1 });

    for (const url of ["https://otherpaper.org/rss", "https://paper.org.otherpaper.org/rss"]) {
      flow.redirect(url);
      await expect(
        flow.services.ingestion.preview("https://paper.org/redirect"),
      ).rejects.toMatchObject({
        code: "ORIGIN_REQUIRED",
      });
      expect(flow.requests).not.toContain(url);
    }
    await expect(
      flow.services.ingestion.preview("https://panel.paper.org/rss"),
    ).rejects.toMatchObject({
      code: "UNSAFE_DESTINATION",
    });
  });

  it("uses the most specific rule and cancels jobs when inherited approval is revoked", async () => {
    const flow = setup();
    const { feed: inherited, source } = await flow.seed("https://feeds.news.paper.org/rss");
    const explicitOrigin = { origin: "https://www.paper.org" };
    await flow.rpc("feedOrigins.approve", explicitOrigin, true);
    const explicit = await flow.rpc<{ id: string }>(
      "feeds.create",
      { sourceId: source.id, name: "Noticias", feedUrl: "https://www.paper.org/rss" },
      true,
    );

    await flow.rpc("feedOrigins.revoke", explicitOrigin, true);
    await expect(
      flow.services.ingestion.preview("https://www.paper.org/rss"),
    ).rejects.toMatchObject({
      code: "ORIGIN_REQUIRED",
    });
    await flow.rpc("feedOrigins.approve", explicitOrigin, true);
    const inheritedJob = await flow.services.ingestion.manual(inherited.id);
    const explicitJob = await flow.services.ingestion.manual(explicit.id);

    await flow.rpc("feedOrigins.revoke", { origin: "https://paper.org" }, true);
    expect(await flow.rpc("feeds.getById", { id: inherited.id })).toMatchObject({
      originApproved: false,
    });
    expect(await flow.rpc("feeds.getById", { id: explicit.id })).toMatchObject({
      originApproved: true,
    });
    await flow.services.ingestion.consume(inheritedJob.runId, delivery());
    await flow.services.ingestion.consume(explicitJob.runId, delivery());
    expect(flow.requests).not.toContain("https://feeds.news.paper.org/rss");
    expect(await flow.services.history.get(inheritedJob.runId)).toMatchObject({
      status: "skipped",
      errorCode: "ORIGIN_REQUIRED",
    });
    expect(await flow.services.history.get(explicitJob.runId)).toMatchObject({ status: "success" });
  });

  it("accepts feeds up to 2 MiB, rejects larger bodies and cancels downloads after revocation", async () => {
    const flow = setup();
    const { feed } = await flow.seed();
    const limit = 2 * 1024 * 1024;
    const atLimit = rss + " ".repeat(limit - new TextEncoder().encode(rss).byteLength);
    flow.body(atLimit);
    await expect(flow.services.ingestion.preview("https://paper.org/rss")).resolves.toMatchObject({
      count: 2,
    });
    flow.body(atLimit + " ");
    await expect(flow.services.ingestion.preview("https://paper.org/rss")).rejects.toMatchObject({
      code: "FEED_LIMIT",
    });
    const job = await flow.services.ingestion.manual(feed.id);
    await flow.rpc("feedOrigins.revoke", { origin: "https://paper.org" }, true);
    const before = flow.captured.length;
    await flow.services.ingestion.consume(job.runId, delivery());
    expect(flow.captured).toHaveLength(before);
    expect(await flow.services.history.get(job.runId)).toMatchObject({ status: "skipped" });
  });
  it("serves local assets without credentials and limits development to loopback", async () => {
    const { api, bindings, assets } = setup();
    expect((await api.request("http://panel.paper.org/", {}, bindings)).status).toBe(404);
    expect(assets).not.toHaveBeenCalled();
    const asset = await api.request(localhost + "/", {}, bindings);
    expect(asset.status).toBe(200);
    expect(asset.headers.has("www-authenticate")).toBe(false);
    expect(asset.headers.get("cache-control")).toBe("private, no-store");
    expect(await asset.text()).toBe("private asset");
    expect(asset.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    const immutable = await api.request(localhost + "/asset-redirect", {}, bindings);
    expect(immutable.status).toBe(302);
    expect(immutable.headers.get("cache-control")).toBe("private, no-store");
  });
  it.each(["staging", "production"])(
    "serves the configured %s domain without a login",
    async (environment) => {
      const { api, bindings, assets } = setup();
      const panel = "https://panel.paper.org";
      const deployed = { ...bindings, APP_ENV: environment, PANEL_ORIGIN: panel };

      expect((await api.request(localhost + "/", {}, deployed)).status).toBe(404);
      expect(assets).not.toHaveBeenCalled();
      expect((await api.request(panel + "/", {}, deployed)).status).toBe(200);
      expect((await api.request(panel + "/api/trpc/ingestion.getStats", {}, deployed)).status).toBe(
        200,
      );
      expect(
        (
          await api.request(
            panel + "/api/trpc/sources.create",
            { method: "POST", headers: { origin: "https://thirdparty.org" } },
            deployed,
          )
        ).status,
      ).toBe(403);
      const response = await api.request(
        panel + "/api/trpc/sources.create",
        {
          method: "POST",
          headers: { origin: panel, "content-type": "application/json" },
          body: JSON.stringify({ name: "La Gaceta" }),
        },
        deployed,
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ result: { data: { name: "La Gaceta" } } });
    },
  );
});
