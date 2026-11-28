import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { feeds, origins, sources, runs } from "@news/database";
import type {
  Feed,
  FeedFilters,
  FeedInput,
  Origin,
  Source,
  SourceFilters,
  SourceInput,
} from "@news/contracts";
import type { Database } from "../../../shared/infrastructure/database";
import { cursor, iso, isoOptional, page } from "../../../shared/application/pagination";
import { AppError } from "../../../shared/domain/errors";
import { approvedOrigin, feedOriginApproved } from "../../../shared/infrastructure/feed-origins";

type SourceRow = typeof sources.$inferSelect;
type FeedRow = typeof feeds.$inferSelect;
type OriginRow = typeof origins.$inferSelect;
const sourceDto = (row: SourceRow): Source => ({
  ...row,
  createdAt: iso(row.createdAt),
  updatedAt: iso(row.updatedAt),
  archivedAt: isoOptional(row.archivedAt),
});
const originDto = (row: OriginRow): Origin => ({
  ...row,
  approvedAt: iso(row.approvedAt),
  revokedAt: isoOptional(row.revokedAt),
});
function feedDto({
  row,
  source,
  originApproved,
}: {
  row: FeedRow;
  source: SourceRow;
  originApproved: boolean;
}): Feed {
  const {
    id,
    sourceId,
    name,
    feedUrl,
    category,
    language,
    enabled,
    fetchIntervalMinutes,
    nextFetchAt,
    lastSuccessfulFetchAt,
    lastAttemptAt,
    consecutiveFailures,
    lastError,
    createdAt,
    updatedAt,
    archivedAt,
  } = row;
  return {
    id,
    sourceId,
    name,
    feedUrl,
    category,
    language,
    enabled,
    fetchIntervalMinutes,
    consecutiveFailures,
    lastError,
    nextFetchAt: iso(nextFetchAt),
    lastAttemptAt: isoOptional(lastAttemptAt),
    lastSuccessfulFetchAt: isoOptional(lastSuccessfulFetchAt),
    sourceName: source.name,
    originApproved,
    createdAt: iso(createdAt),
    updatedAt: iso(updatedAt),
    archivedAt: isoOptional(archivedAt ?? source.archivedAt),
  };
}
function required<T>(value: T | null | undefined): T {
  if (value == null) throw new AppError("NOT_FOUND");
  return value;
}

export function sourceRepository(
  db: Database,
  binding: D1Database,
  now: () => number,
  uuid: () => string,
) {
  const feedApproval = sql.raw(feedOriginApproved("feeds.feed_url")).mapWith(Boolean);
  const joinedFeeds = () =>
    db
      .select({ row: feeds, source: sources, originApproved: feedApproval })
      .from(feeds)
      .innerJoin(sources, eq(sources.id, feeds.sourceId));
  const getSource = async (id: string) =>
    sourceDto(required(await db.select().from(sources).where(eq(sources.id, id)).get()));
  const getFeed = async (id: string) =>
    feedDto(required(await joinedFeeds().where(eq(feeds.id, id)).get()));
  const getOrigin = async (origin: string) =>
    db.select().from(origins).where(eq(origins.origin, origin)).get();
  async function requireOrigin(destination: string) {
    const origin = await binding
      .prepare(`SELECT ${approvedOrigin("?")} AS origin`)
      .bind(destination)
      .first<string>("origin");
    if (!origin) throw new AppError("ORIGIN_REQUIRED");
    return origin;
  }
  async function invalidateFeed(id: string, reason: string, change: D1PreparedStatement) {
    const stamp = now();
    await binding.batch([
      binding
        .prepare(
          "UPDATE ingestion_runs SET status='skipped', finished_at=?, duration_ms=max(0, ?-coalesce(started_at,created_at)), error_code=?, next_dispatch_at=NULL, lock_token=NULL WHERE feed_id=? AND status IN ('pending','running')",
        )
        .bind(stamp, stamp, reason, id),
      change,
    ]);
  }
  return {
    getSource,
    getFeed,
    async checkOrigin(destination: string) {
      await requireOrigin(destination);
    },
    async listSources(input: SourceFilters) {
      const key = cursor(input.cursor);
      const rows = await db
        .select()
        .from(sources)
        .where(
          and(
            input.archived ? isNotNull(sources.archivedAt) : isNull(sources.archivedAt),
            key ? sql`(${sources.createdAt}, ${sources.id}) < (${key[0]}, ${key[1]})` : undefined,
          ),
        )
        .orderBy(desc(sources.createdAt), desc(sources.id))
        .limit(input.limit + 1);
      const result = page(rows, input.limit, (row) => [row.createdAt, row.id]);
      return { ...result, items: result.items.map(sourceDto) };
    },
    async createSource(data: SourceInput) {
      const stamp = now();
      const [row] = await db
        .insert(sources)
        .values({ ...data, id: uuid(), createdAt: stamp, updatedAt: stamp })
        .returning();
      return sourceDto(required(row));
    },
    async updateSource(id: string, data: SourceInput) {
      const [row] = await db
        .update(sources)
        .set({ ...data, updatedAt: now() })
        .where(and(eq(sources.id, id), isNull(sources.archivedAt)))
        .returning();
      return sourceDto(required(row));
    },
    async archiveSource(id: string) {
      await getSource(id);
      const stamp = now();
      await binding.batch([
        binding
          .prepare(
            "UPDATE sources SET archived_at=coalesce(archived_at,?), updated_at=? WHERE id=?",
          )
          .bind(stamp, stamp, id),
        binding
          .prepare(
            "UPDATE ingestion_runs SET status='skipped',finished_at=?,duration_ms=max(0,?-coalesce(started_at,created_at)),error_code='INACTIVE_FEED',next_dispatch_at=NULL,lock_token=NULL WHERE status IN ('pending','running') AND feed_id IN (SELECT id FROM feeds WHERE source_id=?)",
          )
          .bind(stamp, stamp, id),
        binding
          .prepare(
            "UPDATE feeds SET enabled=0,lease_id=NULL,lease_expires_at=NULL WHERE source_id=?",
          )
          .bind(id),
      ]);
      return getSource(id);
    },
    async listFeeds(input: FeedFilters) {
      const key = cursor(input.cursor);
      const rows = await joinedFeeds()
        .where(
          and(
            input.archived
              ? sql`coalesce(${feeds.archivedAt},${sources.archivedAt}) IS NOT NULL`
              : and(isNull(feeds.archivedAt), isNull(sources.archivedAt)),
            input.sourceId ? eq(feeds.sourceId, input.sourceId) : undefined,
            key ? sql`(${feeds.createdAt}, ${feeds.id}) < (${key[0]}, ${key[1]})` : undefined,
          ),
        )
        .orderBy(desc(feeds.createdAt), desc(feeds.id))
        .limit(input.limit + 1);
      const result = page(rows, input.limit, (item) => [item.row.createdAt, item.row.id]);
      return { ...result, items: result.items.map(feedDto) };
    },
    async createFeed(data: FeedInput, destination: string) {
      const origin = await requireOrigin(destination);
      const source = await getSource(data.sourceId);
      if (source.archivedAt) throw new AppError("INACTIVE_FEED");
      const stamp = now();
      const id = uuid();
      try {
        const result = await binding
          .prepare(
            `INSERT INTO feeds(id, source_id, origin, name, feed_url, category, language, fetch_interval_minutes, next_fetch_at, created_at, updated_at)
            SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM sources WHERE id=? AND archived_at IS NULL) AND ${approvedOrigin("?")}=?`,
          )
          .bind(
            id,
            data.sourceId,
            origin,
            data.name,
            data.feedUrl,
            data.category,
            data.language,
            data.fetchIntervalMinutes,
            stamp,
            stamp,
            stamp,
            data.sourceId,
            destination,
            origin,
          )
          .run();
        if (result.meta.changes !== 1) throw new AppError("CONFLICT");
      } catch (error) {
        if (error instanceof Error && error.message.includes("UNIQUE constraint"))
          throw new AppError("CONFLICT");
        throw error;
      }
      return getFeed(id);
    },
    async updateFeed(id: string, data: Omit<FeedInput, "sourceId">, destination: string) {
      const current = await getFeed(id);
      if (current.archivedAt) throw new AppError("INACTIVE_FEED");
      const origin = await requireOrigin(destination);
      const stamp = now();
      const changedUrl = current.feedUrl !== data.feedUrl;
      const reset = `,next_fetch_at=?,retry_not_before=NULL,etag=NULL,last_modified=NULL,validator_url=NULL,last_error=NULL,
        consecutive_failures=0,last_successful_fetch_at=NULL,last_attempt_at=NULL,lease_id=NULL,lease_expires_at=NULL`;
      const change = binding
        .prepare(
          `UPDATE feeds SET name=?,feed_url=?,origin=?,category=?,language=?,fetch_interval_minutes=?,updated_at=?${changedUrl ? reset : ""}
          WHERE id=? AND feed_url=? AND archived_at IS NULL AND ${approvedOrigin("?")}=?
          AND EXISTS (SELECT 1 FROM sources WHERE id=feeds.source_id AND archived_at IS NULL)`,
        )
        .bind(
          data.name,
          data.feedUrl,
          origin,
          data.category,
          data.language,
          data.fetchIntervalMinutes,
          stamp,
          ...(changedUrl ? [stamp] : []),
          id,
          current.feedUrl,
          destination,
          origin,
        );
      try {
        const [result] = changedUrl
          ? await binding.batch([
              change,
              binding
                .prepare(
                  `UPDATE ingestion_runs SET status='skipped',finished_at=?,duration_ms=max(0,?-coalesce(started_at,created_at)),error_code='INACTIVE_FEED',next_dispatch_at=NULL,lock_token=NULL
                  WHERE changes()=1 AND feed_id=? AND status IN ('pending','running')`,
                )
                .bind(stamp, stamp, id),
            ])
          : [await change.run()];
        if (result?.meta.changes !== 1) throw new AppError("CONFLICT");
      } catch (error) {
        if (error instanceof Error && error.message.includes("UNIQUE constraint"))
          throw new AppError("CONFLICT");
        throw error;
      }
      return getFeed(id);
    },
    async toggleFeed(id: string, enabled: boolean) {
      const feed = await getFeed(id);
      if (feed.archivedAt) throw new AppError("INACTIVE_FEED");
      const stamp = now();
      if (enabled) {
        if (!feed.originApproved) throw new AppError("ORIGIN_REQUIRED");
        await db
          .update(feeds)
          .set({ enabled, updatedAt: stamp, nextFetchAt: stamp })
          .where(
            and(eq(feeds.id, id), isNull(feeds.archivedAt), eq(feeds.enabled, false), feedApproval),
          );
      } else {
        await invalidateFeed(
          id,
          "INACTIVE_FEED",
          binding
            .prepare(
              "UPDATE feeds SET enabled=0,updated_at=?,lease_id=NULL,lease_expires_at=NULL WHERE id=? AND archived_at IS NULL",
            )
            .bind(stamp, id),
        );
      }
      return getFeed(id);
    },
    async archiveFeed(id: string) {
      await getFeed(id);
      const stamp = now();
      await invalidateFeed(
        id,
        "INACTIVE_FEED",
        binding
          .prepare(
            "UPDATE feeds SET enabled=0,archived_at=coalesce(archived_at,?),updated_at=?,lease_id=NULL,lease_expires_at=NULL WHERE id=?",
          )
          .bind(stamp, stamp, id),
      );
      return getFeed(id);
    },
    async listOrigins() {
      return (await db.select().from(origins).orderBy(asc(origins.origin))).map(originDto);
    },
    async approveOrigin(origin: string, actor: string) {
      const stamp = now();
      await db
        .insert(origins)
        .values({ origin, approvedBy: actor, approvedAt: stamp })
        .onConflictDoUpdate({
          target: origins.origin,
          set: { approvedAt: stamp, approvedBy: actor, revokedAt: null, revokedBy: null },
          setWhere: isNotNull(origins.revokedAt),
        });
      return originDto(required(await getOrigin(origin)));
    },
    async revokeOrigin(origin: string, actor: string) {
      required(await getOrigin(origin));
      const stamp = now();
      const unauthorized = `NOT (${feedOriginApproved("feeds.feed_url")})`;
      await binding.batch([
        binding
          .prepare(
            "UPDATE feed_origins SET revoked_at=?,revoked_by=? WHERE origin=? AND revoked_at IS NULL",
          )
          .bind(stamp, actor, origin),
        binding
          .prepare(
            `UPDATE ingestion_runs SET status='skipped',finished_at=?,duration_ms=max(0,?-coalesce(started_at,created_at)),error_code='ORIGIN_REQUIRED',next_dispatch_at=NULL,lock_token=NULL
            WHERE status IN ('pending','running') AND feed_id IN (SELECT id FROM feeds WHERE lease_id IS NOT NULL AND ${unauthorized})`,
          )
          .bind(stamp, stamp),
        binding.prepare(
          `UPDATE feeds SET lease_id=NULL,lease_expires_at=NULL WHERE lease_id IS NOT NULL AND ${unauthorized}`,
        ),
      ]);
      return originDto(required(await getOrigin(origin)));
    },
    async problemFeeds() {
      return (
        await joinedFeeds()
          .where(
            and(
              eq(feeds.enabled, true),
              isNull(feeds.archivedAt),
              isNull(sources.archivedAt),
              feedApproval,
              sql`${feeds.consecutiveFailures} > 0`,
            ),
          )
          .orderBy(desc(feeds.consecutiveFailures), desc(feeds.lastAttemptAt))
          .limit(8)
      ).map(feedDto);
    },
    async pruneHistory(before: number) {
      await db
        .delete(runs)
        .where(
          sql`${runs.id} IN (SELECT id FROM ingestion_runs WHERE finished_at < ${before} ORDER BY finished_at LIMIT 500)`,
        );
    },
  };
}
export type SourceRepository = ReturnType<typeof sourceRepository>;
