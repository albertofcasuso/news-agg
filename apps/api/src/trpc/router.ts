import { t } from "./procedure";
import { sourcesRouter, feedsRouter, feedOriginsRouter } from "./routers/sources";
import { articlesRouter } from "./routers/articles";
import { ingestionRouter } from "./routers/ingestion";

export const appRouter = t.router({
  sources: sourcesRouter,
  feeds: feedsRouter,
  feedOrigins: feedOriginsRouter,
  articles: articlesRouter,
  ingestion: ingestionRouter,
});
export type AppRouter = typeof appRouter;
