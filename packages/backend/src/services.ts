import { database } from "./shared/infrastructure/database";
import { articleRepository, articleService } from "./modules/articles";
import { makeDestinationPolicy, sourceRepository, sourceService } from "./modules/sources";
import {
  downloader,
  ingestionService,
  jobRepository,
  historyRepository,
} from "./modules/ingestion";
import type { IngestionMessage, Logger } from "./modules/ingestion";

export interface ServicesOptions {
  db: D1Database;
  queue: { send(message: IngestionMessage): Promise<unknown> };
  blockedHosts: readonly string[];
  fetcher?: typeof fetch;
  now?: () => number;
  uuid?: () => string;
  jitter?: () => number;
  logger?: Logger;
  retentionDays?: number;
}
export function composeServices({
  db: binding,
  queue,
  blockedHosts,
  fetcher = fetch,
  now = Date.now,
  uuid = () => crypto.randomUUID(),
  jitter = Math.random,
  logger = (log) => console.log(JSON.stringify(log)),
  retentionDays,
}: ServicesOptions) {
  const db = database(binding);
  const repo = sourceRepository(db, binding, now, uuid);
  const policy = makeDestinationPolicy(fetcher, blockedHosts);
  const download = downloader({ policy, checkOrigin: repo.checkOrigin, fetcher, now });
  const history = historyRepository(db, binding, now);
  return {
    sources: sourceService(repo, policy),
    articles: articleService(articleRepository(db)),
    ingestion: ingestionService({
      jobs: jobRepository(binding, now, uuid),
      download,
      publish: queue,
      checkOrigin: repo.checkOrigin,
      logger,
      now,
      uuid,
      jitter,
      prune: retentionDays
        ? () => repo.pruneHistory(now() - retentionDays * 86_400_000)
        : undefined,
    }),
    history: {
      ...history,
      async stats() {
        const [stats, problemFeeds] = await Promise.all([history.stats(), repo.problemFeeds()]);
        return { ...stats, problemFeeds };
      },
    },
  };
}
export type Services = ReturnType<typeof composeServices>;
