import { and, desc, eq, sql } from "drizzle-orm";
import { feeds, runs, sources } from "@news/database";
import type { Run, RunFilters } from "@news/contracts";
import type { Database } from "../../../shared/infrastructure/database";
import { cursor, iso, isoOptional, page } from "../../../shared/application/pagination";
import { todayStart } from "../../../shared/application/dates";
import { AppError } from "../../../shared/domain/errors";
import { feedOriginApproved } from "../../../shared/infrastructure/feed-origins";

const activeFeeds = `FROM feeds f JOIN sources s ON s.id=f.source_id
  WHERE f.enabled=1 AND f.archived_at IS NULL AND s.archived_at IS NULL AND ${feedOriginApproved("f.feed_url")}`;
type Joined = {
  run: typeof runs.$inferSelect;
  feedName: string;
  sourceName: string;
  sourceId: string;
};
function dto({ run: row, feedName, sourceName, sourceId }: Joined): Run {
  const {
    id,
    feedId,
    status,
    triggerType,
    createdAt,
    startedAt,
    finishedAt,
    durationMs,
    httpStatus,
    itemsDiscovered,
    itemsInserted,
    itemsUpdated,
    itemsSkipped,
    errorCode,
    errorMessage,
    attempt,
  } = row;
  return {
    id,
    feedId,
    sourceId,
    feedName,
    sourceName,
    status,
    triggerType,
    createdAt: iso(createdAt),
    startedAt: isoOptional(startedAt),
    finishedAt: isoOptional(finishedAt),
    durationMs,
    httpStatus,
    itemsDiscovered,
    itemsInserted,
    itemsUpdated,
    itemsSkipped,
    errorCode,
    errorMessage,
    attempt,
  };
}
export function historyRepository(db: Database, binding: D1Database, now: () => number) {
  const query = () =>
    db
      .select({ run: runs, feedName: feeds.name, sourceName: sources.name, sourceId: sources.id })
      .from(runs)
      .innerJoin(feeds, eq(feeds.id, runs.feedId))
      .innerJoin(sources, eq(sources.id, feeds.sourceId));
  async function list(input: RunFilters) {
    const key = cursor(input.cursor);
    const rows = await query()
      .where(
        and(
          key ? sql`(${runs.createdAt},${runs.id})<(${key[0]},${key[1]})` : undefined,
          input.feedId ? eq(runs.feedId, input.feedId) : undefined,
          input.sourceId ? eq(sources.id, input.sourceId) : undefined,
          input.status ? eq(runs.status, input.status) : undefined,
        ),
      )
      .orderBy(desc(runs.createdAt), desc(runs.id))
      .limit(input.limit + 1);
    const result = page(rows, input.limit, (row) => [row.run.createdAt, row.run.id]);
    return { ...result, items: result.items.map(dto) };
  }
  return {
    list,
    async get(id: string) {
      const row = await query().where(eq(runs.id, id)).get();
      if (!row) throw new AppError("NOT_FOUND");
      return dto(row);
    },
    async stats() {
      const [counts, recentRuns, recentErrors] = await Promise.all([
        binding
          .prepare(
            `SELECT (SELECT count(*) FROM sources WHERE archived_at IS NULL) AS activeSources,
         (SELECT count(*) ${activeFeeds}) AS activeFeeds,
         (SELECT count(*) ${activeFeeds} AND f.consecutive_failures>0) AS failingFeeds,
         (SELECT count(*) FROM articles WHERE discovered_at>=?) AS articlesToday,
         (SELECT count(*) FROM articles) AS totalArticles`,
          )
          .bind(todayStart(now()))
          .first<{
            activeSources: number;
            activeFeeds: number;
            failingFeeds: number;
            articlesToday: number;
            totalArticles: number;
          }>(),
        list({ limit: 8 }),
        list({ limit: 8, status: "failed" }),
      ]);
      if (!counts) throw new Error("Statistics query returned no result");
      return { ...counts, recentRuns: recentRuns.items, recentErrors: recentErrors.items };
    },
  };
}
