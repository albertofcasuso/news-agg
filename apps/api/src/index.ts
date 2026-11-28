import { Hono } from "hono";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { composeServices } from "@news/backend";
import type { IngestionMessage, Services } from "@news/backend";
import { appRouter } from "./trpc/router";

export interface ApiEnv {
  DB: D1Database;
  INGESTION_QUEUE: Queue<IngestionMessage>;
  ASSETS: Fetcher;
  APP_ENV?: string;
  PANEL_ORIGIN?: string;
  BLOCKED_FEED_HOSTS?: string;
}
export function createApi(services?: Services) {
  const app = new Hono<{ Bindings: ApiEnv; Variables: { correlationId: string } }>();
  app.use("*", async (c, next) => {
    const correlationId = crypto.randomUUID();
    c.set("correlationId", correlationId);
    await next();
    c.header("x-correlation-id", correlationId);
    c.header("x-content-type-options", "nosniff");
    c.header("referrer-policy", "no-referrer");
    c.header("cache-control", "private, no-store");
    c.header(
      "content-security-policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
    );
  });
  app.use("*", async (c, next) => {
    const url = new URL(c.req.url);
    const allowedOrigin =
      c.env.APP_ENV === "development"
        ? url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
        : ["staging", "production"].includes(c.env.APP_ENV ?? "") &&
          url.origin === c.env.PANEL_ORIGIN;
    if (!allowedOrigin) return c.json({ message: "Ruta no encontrada." }, 404);
    if (c.req.method !== "GET" && c.req.method !== "HEAD" && c.req.header("origin") !== url.origin)
      return c.json({ message: "Origen de la petición no autorizado." }, 403);
    await next();
  });
  app.all("/api/trpc/*", (c) =>
    fetchRequestHandler({
      endpoint: "/api/trpc",
      req: c.req.raw,
      router: appRouter,
      createContext: () => ({
        actor: "administrator",
        correlationId: c.get("correlationId"),
        services:
          services ??
          composeServices({
            db: c.env.DB,
            queue: c.env.INGESTION_QUEUE,
            blockedHosts: [
              new URL(c.req.url).hostname,
              ...(c.env.BLOCKED_FEED_HOSTS ?? "")
                .split(",")
                .map((host) => host.trim().toLowerCase())
                .filter(Boolean),
            ],
          }),
      }),
    }),
  );
  app.all("/api/*", (c) => c.json({ message: "Ruta no encontrada." }, 404));
  app.get("*", (c) => c.env.ASSETS.fetch(c.req.raw));
  return app;
}
export default createApi();
