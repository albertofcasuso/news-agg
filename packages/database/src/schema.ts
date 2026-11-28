import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const sources = sqliteTable("sources", {
  id: text().primaryKey(),
  name: text().notNull(),
  description: text(),
  websiteUrl: text("website_url"),
  language: text(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  archivedAt: integer("archived_at"),
});

export const origins = sqliteTable("feed_origins", {
  origin: text().primaryKey(),
  approvedAt: integer("approved_at").notNull(),
  approvedBy: text("approved_by").notNull(),
  revokedAt: integer("revoked_at"),
  revokedBy: text("revoked_by"),
});

export const feeds = sqliteTable(
  "feeds",
  {
    id: text().primaryKey(),
    sourceId: text("source_id")
      .notNull()
      .references(() => sources.id),
    origin: text()
      .notNull()
      .references(() => origins.origin),
    name: text().notNull(),
    feedUrl: text("feed_url").notNull(),
    category: text(),
    language: text(),
    enabled: integer({ mode: "boolean" }).notNull().default(true),
    fetchIntervalMinutes: integer("fetch_interval_minutes").notNull().default(15),
    lastAttemptAt: integer("last_attempt_at"),
    lastSuccessfulFetchAt: integer("last_successful_fetch_at"),
    nextFetchAt: integer("next_fetch_at").notNull(),
    retryNotBefore: integer("retry_not_before"),
    consecutiveFailures: integer("consecutive_failures").notNull().default(0),
    lastError: text("last_error"),
    etag: text(),
    lastModified: text("last_modified"),
    validatorUrl: text("validator_url"),
    leaseId: text("lease_id"),
    leaseExpiresAt: integer("lease_expires_at"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
    archivedAt: integer("archived_at"),
  },
  (t) => [
    index("feeds_source").on(t.sourceId),
    index("feeds_due").on(t.enabled, t.archivedAt, t.nextFetchAt),
    index("feeds_origin").on(t.origin),
    uniqueIndex("feeds_active_url")
      .on(t.sourceId, t.feedUrl)
      .where(sql`${t.archivedAt} IS NULL`),
    check("feed_interval", sql`${t.fetchIntervalMinutes} BETWEEN 5 AND 1440`),
  ],
);

export const articles = sqliteTable(
  "articles",
  {
    id: text().primaryKey(),
    sourceId: text("source_id")
      .notNull()
      .references(() => sources.id),
    originalUrl: text("original_url").notNull(),
    normalizedUrl: text("normalized_url").notNull(),
    urlHash: text("url_hash").notNull(),
    title: text().notNull(),
    description: text(),
    author: text(),
    imageUrl: text("image_url"),
    language: text(),
    categories: text({ mode: "json" }).$type<string[]>().notNull(),
    publishedAt: integer("published_at"),
    discoveredAt: integer("discovered_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
    sortAt: integer("sort_at").generatedAlwaysAs(sql`coalesce(published_at, discovered_at)`, {
      mode: "virtual",
    }),
  },
  (t) => [
    uniqueIndex("articles_url_hash").on(t.urlHash),
    index("articles_order").on(t.sortAt, t.id),
    index("articles_discovered").on(t.discoveredAt),
  ],
);
export const articleFeeds = sqliteTable(
  "article_feeds",
  {
    articleId: text("article_id")
      .notNull()
      .references(() => articles.id),
    feedId: text("feed_id")
      .notNull()
      .references(() => feeds.id),
    externalId: text("external_id"),
    discoveredAt: integer("discovered_at").notNull(),
    lastSeenAt: integer("last_seen_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.articleId, t.feedId] }),
    index("article_feeds_lookup").on(t.feedId, t.articleId),
    index("article_feeds_external").on(t.feedId, t.externalId),
  ],
);

export const runs = sqliteTable(
  "ingestion_runs",
  {
    id: text().primaryKey(),
    feedId: text("feed_id")
      .notNull()
      .references(() => feeds.id),
    status: text({
      enum: ["pending", "running", "success", "not_modified", "failed", "skipped"],
    }).notNull(),
    triggerType: text("trigger_type", { enum: ["scheduled", "manual"] }).notNull(),
    createdAt: integer("created_at").notNull(),
    startedAt: integer("started_at"),
    finishedAt: integer("finished_at"),
    durationMs: integer("duration_ms"),
    httpStatus: integer("http_status"),
    itemsDiscovered: integer("items_discovered").notNull().default(0),
    itemsInserted: integer("items_inserted").notNull().default(0),
    itemsUpdated: integer("items_updated").notNull().default(0),
    itemsSkipped: integer("items_skipped").notNull().default(0),
    errorCode: text("error_code"),
    errorMessage: text("error_message"),
    attempt: integer().notNull().default(0),
    nextDispatchAt: integer("next_dispatch_at"),
    nextAttemptAt: integer("next_attempt_at"),
    lockToken: text("lock_token"),
    lockExpiresAt: integer("lock_expires_at"),
  },
  (t) => [
    index("runs_list").on(t.createdAt, t.id),
    index("runs_finished").on(t.finishedAt),
    index("runs_feed").on(t.feedId, t.createdAt, t.id),
    index("runs_dispatch").on(t.status, t.nextDispatchAt),
    check(
      "run_status",
      sql`${t.status} IN ('pending','running','success','not_modified','failed','skipped')`,
    ),
    check("run_trigger", sql`${t.triggerType} IN ('scheduled','manual')`),
  ],
);
