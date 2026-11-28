import { AppError, errorMessage } from "../../../shared/domain/errors";
import type { ErrorCode } from "../../../shared/domain/errors";
import { attemptLeaseMs, failureDelay, maxAttempts, minute, runLeaseMs } from "../domain/rules";
import type { Attempt, ClaimResult, IngestionResult, JobStore, Scope } from "../application/ports";
import type { TriggerType } from "@news/contracts";
import { approvedOrigin, feedOriginApproved } from "../../../shared/infrastructure/feed-origins";

type BindValue = string | number | null;
const active = `f.enabled=1 AND f.archived_at IS NULL AND s.archived_at IS NULL AND ${feedOriginApproved("f.feed_url")}`;
const activeJoins = "JOIN sources s ON s.id=f.source_id";
const live = `EXISTS (SELECT 1 FROM ingestion_runs r JOIN feeds f ON f.id=r.feed_id ${activeJoins}
 WHERE r.id=? AND r.lock_token=? AND r.status='running' AND f.lease_id=r.id AND r.lock_expires_at>?
 AND f.lease_expires_at>? AND ${active})`;

export function jobRepository(db: D1Database, now: () => number, uuid: () => string): JobStore {
  const statement = (text: string, ...values: BindValue[]) => db.prepare(text).bind(...values);
  return {
    async recoverExpired() {
      const stamp = now();
      await db.batch([
        statement(
          `UPDATE ingestion_runs SET status='failed',finished_at=?,duration_ms=max(0,?-coalesce(started_at,created_at)),
          error_code=CASE WHEN attempt=0 AND next_dispatch_at IS NOT NULL THEN 'PUBLISH_TIMEOUT' ELSE 'DELIVERY_TIMEOUT' END,
          error_message=CASE WHEN attempt=0 AND next_dispatch_at IS NOT NULL THEN ? ELSE ? END,
          lock_token=NULL,next_dispatch_at=NULL WHERE status IN ('pending','running') AND id IN
          (SELECT lease_id FROM feeds WHERE lease_expires_at<=?)`,
          stamp,
          stamp,
          errorMessage("PUBLISH_TIMEOUT"),
          errorMessage("DELIVERY_TIMEOUT"),
          stamp,
        ),
        statement(
          `UPDATE feeds SET lease_id=NULL, lease_expires_at=NULL, last_error=coalesce((SELECT error_code FROM ingestion_runs WHERE id=feeds.lease_id),'DELIVERY_TIMEOUT'),
          consecutive_failures=consecutive_failures+1,next_fetch_at=max(next_fetch_at,?) WHERE lease_expires_at<=?`,
          stamp + 5 * minute,
          stamp,
        ),
      ]);
    },
    async due(limit: number) {
      const stamp = now();
      return (
        await statement(
          `SELECT f.id FROM feeds f ${activeJoins} WHERE ${active} AND f.next_fetch_at<=?
        AND coalesce(f.retry_not_before,0)<=? AND f.lease_id IS NULL ORDER BY f.next_fetch_at,f.id LIMIT ?`,
          stamp,
          stamp,
          limit,
        ).all<{ id: string }>()
      ).results;
    },
    async claim(feedId: string, trigger: TriggerType) {
      const stamp = now();
      const runId = uuid();
      const conditions = trigger === "manual" ? "" : " AND next_fetch_at <= ?";
      const [reclaim, claim] = await db.batch([
        statement(
          `UPDATE ingestion_runs SET status='failed',finished_at=?,duration_ms=max(0,?-coalesce(started_at,created_at)),
          error_code='DELIVERY_TIMEOUT',error_message=?,next_dispatch_at=NULL,lock_token=NULL
          WHERE status IN ('pending','running') AND id=(SELECT lease_id FROM feeds WHERE id=? AND lease_expires_at<=?)`,
          stamp,
          stamp,
          errorMessage("DELIVERY_TIMEOUT"),
          feedId,
          stamp,
        ),
        statement(
          `UPDATE feeds SET lease_id=?,lease_expires_at=? WHERE id=?
          AND (lease_id IS NULL OR lease_expires_at<=?) AND coalesce(retry_not_before,0)<=? AND enabled=1 AND archived_at IS NULL
          AND EXISTS (SELECT 1 FROM sources WHERE id=source_id AND archived_at IS NULL)
          AND ${feedOriginApproved("feeds.feed_url")}${conditions}`,
          runId,
          stamp + runLeaseMs,
          feedId,
          stamp,
          stamp,
          ...(trigger === "manual" ? [] : [stamp]),
        ),
        statement(
          `INSERT INTO ingestion_runs(id,feed_id,status,trigger_type,created_at,next_dispatch_at)
          SELECT ?,id,'pending',?,?,? FROM feeds WHERE id=? AND lease_id=?`,
          runId,
          trigger,
          stamp,
          stamp,
          feedId,
          runId,
        ),
      ]);
      if (claim?.meta.changes === 1) return { runId, existing: false };
      if (trigger === "scheduled") return null;
      const feed = await statement(
        `SELECT f.lease_id, f.lease_expires_at, f.retry_not_before, ${active} AS active
        FROM feeds f ${activeJoins} WHERE f.id=?`,
        feedId,
      ).first<{
        lease_id: string | null;
        lease_expires_at: number | null;
        retry_not_before: number | null;
        active: number;
      }>();
      if (!feed) throw new AppError("NOT_FOUND");
      if (!feed.active) throw new AppError("INACTIVE_FEED");
      if (feed.lease_id && (feed.lease_expires_at ?? 0) > stamp && reclaim?.meta.changes === 0)
        return { runId: feed.lease_id, existing: true };
      if ((feed.retry_not_before ?? 0) > stamp) throw new AppError("RETRY_NOT_BEFORE");
      throw new AppError("CONFLICT");
    },
    async dispatchable(limit: number) {
      return (
        await statement(
          `SELECT r.id FROM ingestion_runs r JOIN feeds f ON f.lease_id=r.id ${activeJoins}
        WHERE ${active} AND (r.status='pending' OR (r.status='running' AND r.lock_expires_at<=?))
        AND coalesce(r.next_attempt_at,0)<=? AND r.next_dispatch_at<=? AND f.lease_expires_at>?
        ORDER BY r.next_dispatch_at,r.id LIMIT ?`,
          now(),
          now(),
          now(),
          now(),
          limit,
        ).all<{ id: string }>()
      ).results;
    },
    async reserveDispatch(runId: string) {
      const stamp = now();
      const reservedUntil = stamp + 5 * minute;
      const result = await statement(
        `UPDATE ingestion_runs SET next_dispatch_at=? WHERE id=? AND next_dispatch_at<=?
        AND (status='pending' OR (status='running' AND lock_expires_at<=?))
        AND EXISTS (SELECT 1 FROM feeds f ${activeJoins} WHERE f.lease_id=ingestion_runs.id AND f.lease_expires_at>? AND ${active})`,
        reservedUntil,
        runId,
        stamp,
        stamp,
        stamp,
      ).run();
      return result.meta.changes === 1 ? reservedUntil : null;
    },
    async markPublished(runId: string, reservedUntil: number) {
      await statement(
        "UPDATE ingestion_runs SET next_dispatch_at=NULL WHERE id=? AND status='pending' AND next_dispatch_at=?",
        runId,
        reservedUntil,
      ).run();
    },
    async start(runId: string): Promise<ClaimResult> {
      const stamp = now();
      const token = uuid();
      const selectScope = `SELECT r.id,r.feed_id,r.attempt,r.started_at,f.source_id,f.feed_url,coalesce(f.language,s.language) AS language,
        f.fetch_interval_minutes,f.consecutive_failures,f.last_modified,f.etag,f.validator_url,f.lease_expires_at
        FROM ingestion_runs r JOIN feeds f ON f.id=r.feed_id ${activeJoins} WHERE r.id=? AND r.lock_token=? AND f.lease_id=r.id`;
      const [, , selected] = await db.batch<Scope>([
        statement(
          `UPDATE ingestion_runs SET status='running',lock_token=?,lock_expires_at=?,started_at=coalesce(started_at,?),
          attempt=attempt+1,next_dispatch_at=?,next_attempt_at=NULL
          WHERE id=? AND attempt<? AND coalesce(next_attempt_at,0)<=?
          AND (status='pending' OR (status='running' AND lock_expires_at<=?))
          AND EXISTS (SELECT 1 FROM feeds f ${activeJoins} WHERE f.lease_id=ingestion_runs.id AND f.lease_expires_at>? AND ${active})`,
          token,
          stamp + attemptLeaseMs,
          stamp,
          stamp + attemptLeaseMs,
          runId,
          maxAttempts,
          stamp,
          stamp,
          stamp,
        ),
        statement(
          "UPDATE feeds SET last_attempt_at=? WHERE lease_id=? AND EXISTS (SELECT 1 FROM ingestion_runs WHERE id=? AND lock_token=?)",
          stamp,
          runId,
          runId,
          token,
        ),
        statement(selectScope, runId, token),
      ]);
      if (selected?.results[0])
        return { type: "claimed", attempt: { ...selected.results[0], token } };
      const wait = await statement(
        `SELECT r.status,r.next_attempt_at,r.lock_expires_at,r.attempt FROM ingestion_runs r
        JOIN feeds f ON f.lease_id=r.id ${activeJoins} WHERE r.id=? AND f.lease_expires_at>? AND ${active}`,
        runId,
        stamp,
      ).first<{
        status: string;
        next_attempt_at: number | null;
        lock_expires_at: number | null;
        attempt: number;
      }>();
      if (wait?.status === "pending" && (wait.next_attempt_at ?? 0) > stamp)
        return { type: "wait", ms: (wait.next_attempt_at ?? stamp) - stamp };
      if (
        wait?.status === "running" &&
        (wait.lock_expires_at ?? 0) <= stamp &&
        wait.attempt >= maxAttempts
      ) {
        await db.batch([
          statement(
            "UPDATE ingestion_runs SET status='failed', finished_at=?,duration_ms=max(0,?-coalesce(started_at,created_at)),error_code='DELIVERY_EXHAUSTED',error_message=?,next_dispatch_at=NULL,lock_token=NULL WHERE id=? AND status='running' AND attempt>=? AND lock_expires_at<=?",
            stamp,
            stamp,
            errorMessage("DELIVERY_EXHAUSTED"),
            runId,
            maxAttempts,
            stamp,
          ),
          statement(
            "UPDATE feeds SET lease_id=NULL,lease_expires_at=NULL,last_error='DELIVERY_EXHAUSTED',consecutive_failures=consecutive_failures+1,next_fetch_at=? WHERE lease_id=? AND EXISTS (SELECT 1 FROM ingestion_runs WHERE id=? AND error_code='DELIVERY_EXHAUSTED')",
            stamp + 15 * minute,
            runId,
            runId,
          ),
        ]);
      }
      return { type: "gone" };
    },
    async retry(job: Attempt, error: AppError, retryAt: number) {
      const stamp = now();
      const result = await statement(
        `UPDATE ingestion_runs SET status='pending',lock_token=NULL,lock_expires_at=NULL,
          next_attempt_at=?,next_dispatch_at=?,http_status=?,error_code=?,error_message=? WHERE id=? AND ${live}`,
        retryAt,
        retryAt + 5 * minute,
        error.httpStatus,
        error.code,
        error.message,
        job.id,
        job.id,
        job.token,
        stamp,
        stamp,
      ).run();
      return result.meta.changes === 1;
    },
    async fail(job: Attempt, error: AppError) {
      const stamp = now();
      const next = Math.max(
        stamp + failureDelay(job.consecutive_failures, job.fetch_interval_minutes),
        error.retryAfter ?? 0,
      );
      const guard = [job.id, job.token, stamp, stamp] as const;
      const [feed] = await db.batch([
        statement(
          `UPDATE feeds SET consecutive_failures=consecutive_failures+1,last_error=?, next_fetch_at=?,retry_not_before=?
          WHERE id=? AND ${live}`,
          error.code,
          next,
          error.retryAfter,
          job.feed_id,
          ...guard,
        ),
        statement(
          `UPDATE ingestion_runs SET status='failed',finished_at=?,duration_ms=max(0,?-started_at),http_status=?,
          error_code=?,error_message=?,lock_token=NULL,lock_expires_at=NULL,next_dispatch_at=NULL,next_attempt_at=NULL WHERE id=? AND ${live}`,
          stamp,
          stamp,
          error.httpStatus,
          error.code,
          error.message,
          job.id,
          ...guard,
        ),
        statement(
          "UPDATE feeds SET lease_id=NULL,lease_expires_at=NULL WHERE id=? AND lease_id=? AND EXISTS (SELECT 1 FROM ingestion_runs WHERE id=? AND status='failed')",
          job.feed_id,
          job.id,
          job.id,
        ),
      ]);
      return feed?.meta.changes === 1;
    },
    async complete(job: Attempt, result: IngestionResult) {
      const stamp = now();
      const validatedOrigin = result.validators.validatorUrl
        ? new URL(result.validators.validatorUrl).origin
        : null;
      const commitAllowed = `${live} AND ${approvedOrigin("?")} IS NOT NULL`;
      const guard = [job.id, job.token, stamp, stamp, validatedOrigin] as const;
      const work: D1PreparedStatement[] = [];
      for (const item of result.candidates) {
        work.push(
          statement(
            `INSERT INTO articles(id,source_id,original_url,normalized_url,url_hash,title,description,author,image_url,language,categories,published_at,discovered_at,updated_at)
            SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE ${commitAllowed} ON CONFLICT(url_hash) DO NOTHING`,
            item.id,
            job.source_id,
            item.originalUrl,
            item.normalizedUrl,
            item.urlHash,
            item.title,
            item.description,
            item.author,
            item.imageUrl,
            item.language,
            JSON.stringify(item.categories),
            item.publishedAt,
            stamp,
            stamp,
            ...guard,
          ),
          statement(
            `UPDATE ingestion_runs SET items_inserted=items_inserted+changes() WHERE id=? AND ${commitAllowed}`,
            job.id,
            ...guard,
          ),
          statement(
            `UPDATE articles SET title=?,description=coalesce(?,description),author=coalesce(?,author),image_url=coalesce(?,image_url),
            language=coalesce(?,language),categories=CASE WHEN ?='[]' THEN categories ELSE ? END,published_at=coalesce(?,published_at),updated_at=?
            WHERE url_hash=? AND id<>? AND source_id=? AND ${commitAllowed} AND
            (title IS NOT ? OR coalesce(?,description) IS NOT description OR coalesce(?,author) IS NOT author OR
            coalesce(?,image_url) IS NOT image_url OR coalesce(?,language) IS NOT language OR
            (?<>'[]' AND categories IS NOT ?) OR coalesce(?,published_at) IS NOT published_at)`,
            item.title,
            item.description,
            item.author,
            item.imageUrl,
            item.language,
            JSON.stringify(item.categories),
            JSON.stringify(item.categories),
            item.publishedAt,
            stamp,
            item.urlHash,
            item.id,
            job.source_id,
            ...guard,
            item.title,
            item.description,
            item.author,
            item.imageUrl,
            item.language,
            JSON.stringify(item.categories),
            JSON.stringify(item.categories),
            item.publishedAt,
          ),
          statement(
            `UPDATE ingestion_runs SET items_updated=items_updated+changes() WHERE id=? AND ${commitAllowed}`,
            job.id,
            ...guard,
          ),
          statement(
            `INSERT INTO article_feeds(article_id,feed_id,external_id,discovered_at,last_seen_at)
            SELECT id,?,?,?,? FROM articles WHERE url_hash=? AND ${commitAllowed} ON CONFLICT(article_id,feed_id) DO UPDATE SET
            external_id=coalesce(excluded.external_id,article_feeds.external_id),last_seen_at=excluded.last_seen_at`,
            job.feed_id,
            item.externalId,
            stamp,
            stamp,
            item.urlHash,
            ...guard,
          ),
        );
      }
      const status = result.status === 304 ? "not_modified" : "success";
      const { etag, lastModified, validatorUrl } = result.validators;
      work.push(
        statement(
          `UPDATE feeds SET last_successful_fetch_at=?,next_fetch_at=?+fetch_interval_minutes*60000,
          consecutive_failures=0,last_error=NULL,retry_not_before=NULL,etag=?,last_modified=?,validator_url=? WHERE id=? AND ${commitAllowed}`,
          stamp,
          stamp,
          etag,
          lastModified,
          validatorUrl,
          job.feed_id,
          ...guard,
        ),
        statement(
          `UPDATE ingestion_runs SET status=?,finished_at=?,duration_ms=max(0,?-started_at),http_status=?,items_discovered=?,
          items_skipped=max(?,?-items_inserted-items_updated),error_code=NULL,error_message=NULL,lock_token=NULL,lock_expires_at=NULL,
          next_dispatch_at=NULL,next_attempt_at=NULL WHERE id=? AND ${commitAllowed}`,
          status,
          stamp,
          stamp,
          result.status,
          result.discovered,
          result.skipped,
          result.discovered,
          job.id,
          ...guard,
        ),
        statement(
          `UPDATE feeds SET lease_id=NULL,lease_expires_at=NULL WHERE id=? AND lease_id=? AND EXISTS
          (SELECT 1 FROM ingestion_runs WHERE id=? AND status=?)`,
          job.feed_id,
          job.id,
          job.id,
          status,
        ),
      );
      const writes = await db.batch(work);
      return writes.at(-2)?.meta.changes === 1;
    },
    async markDeliveryExhausted(runId: string) {
      const stamp = now();
      const code: ErrorCode = "DELIVERY_EXHAUSTED";
      await db.batch([
        statement(
          `UPDATE ingestion_runs SET status='failed',finished_at=?,duration_ms=max(0,?-coalesce(started_at,created_at)),
          error_code=?,error_message=?,next_dispatch_at=NULL,lock_token=NULL WHERE id=? AND status IN ('pending','running')
          AND coalesce(lock_expires_at,0)<=? AND EXISTS(SELECT 1 FROM feeds WHERE lease_id=?)`,
          stamp,
          stamp,
          code,
          errorMessage(code),
          runId,
          stamp,
          runId,
        ),
        statement(
          `UPDATE feeds SET lease_id=NULL,lease_expires_at=NULL,last_error=?,consecutive_failures=consecutive_failures+1,
          next_fetch_at=max(next_fetch_at,?) WHERE lease_id=? AND EXISTS (SELECT 1 FROM ingestion_runs WHERE id=? AND error_code=?)`,
          code,
          stamp + 15 * minute,
          runId,
          runId,
          code,
        ),
      ]);
    },
  };
}
