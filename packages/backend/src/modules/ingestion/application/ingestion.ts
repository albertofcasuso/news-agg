import { normalizeArticleUrl, sha256 } from "@news/rss";
import { AppError } from "../../../shared/domain/errors";
import type { Preview } from "@news/contracts";
import type { ArticleCandidate, Delivery, Logger, Publisher } from "../domain/ports";
import { maxAttempts, minute, retryDelay, schedulerLimit } from "../domain/rules";
import type { Download, JobStore } from "./ports";
import type { NormalizedFeedItem } from "@news/rss";

export function ingestionService({
  jobs,
  download,
  publish,
  checkOrigin,
  logger,
  now,
  uuid,
  jitter,
  prune,
}: {
  jobs: JobStore;
  download: Download;
  publish: Publisher;
  checkOrigin: (origin: string) => Promise<void>;
  logger: Logger;
  now: () => number;
  uuid: () => string;
  jitter: () => number;
  prune?: () => Promise<void>;
}) {
  async function dispatch(runId: string) {
    const reservation = await jobs.reserveDispatch(runId);
    if (reservation === null) return;
    try {
      await publish.send({ runId });
      await jobs.markPublished(runId, reservation);
    } catch {
      logger({ event: "publish_failed", runId, correlationId: runId, code: "NETWORK_ERROR" });
      return;
    }
  }
  async function candidates(items: NormalizedFeedItem[], language: string | null) {
    const seen = new Set<string>();
    const result: ArticleCandidate[] = [];
    const normalized = items.flatMap((item) => {
      const url = normalizeArticleUrl(item.url);
      if (!url || seen.has(url)) return [];
      seen.add(url);
      return [{ item, url }];
    });
    for (const { item, url } of normalized) {
      result.push({
        id: uuid(),
        urlHash: await sha256(url),
        normalizedUrl: url,
        originalUrl: item.url,
        title: item.title,
        description: item.description ?? null,
        author: item.author ?? null,
        imageUrl: item.imageUrl ?? null,
        language: item.language ?? language,
        categories: item.categories,
        publishedAt: item.publishedAt?.getTime() ?? null,
        externalId: item.externalId ?? null,
      });
    }
    return result;
  }
  return {
    async preview(feedUrl: string): Promise<Preview> {
      const reply = await download(feedUrl);
      if (reply.status !== 200) throw new AppError("INVALID_NOT_MODIFIED");
      return {
        format: reply.feed.format,
        url: reply.url,
        title: reply.feed.title ?? null,
        count: reply.feed.count,
        skipped: reply.feed.skipped,
        items: reply.feed.items.slice(0, 10).map((item) => ({
          url: item.url,
          title: item.title,
          description: item.description ?? null,
          publishedAt: item.publishedAt?.toISOString() ?? null,
        })),
      };
    },
    async manual(feedId: string) {
      const result = await jobs.claim(feedId, "manual");
      if (!result) throw new AppError("CONFLICT");
      await dispatch(result.runId);
      return result;
    },
    async schedule() {
      await jobs.recoverExpired();
      const pending = await jobs.dispatchable(schedulerLimit);
      for (const run of pending) await dispatch(run.id);
      const due = await jobs.due(schedulerLimit - pending.length);
      for (const feed of due) {
        const result = await jobs.claim(feed.id, "scheduled");
        if (result) await dispatch(result.runId);
      }
      await prune?.();
    },
    async consume(runId: string, delivery: Delivery) {
      const claim = await jobs.start(runId);
      if (claim.type === "wait") {
        delivery.retry({ delaySeconds: Math.ceil(claim.ms / 1000) });
        return;
      }
      if (claim.type === "gone") {
        delivery.ack();
        return;
      }
      const job = claim.attempt;
      const log = { runId, feedId: job.feed_id, sourceId: job.source_id, correlationId: runId };
      let output;
      let found: ArticleCandidate[];
      try {
        output = await download(job.feed_url, {
          etag: job.etag,
          lastModified: job.last_modified,
          validatorUrl: job.validator_url,
        });
        found = output.status === 200 ? await candidates(output.feed.items, job.language) : [];
        if (output.validators.validatorUrl)
          await checkOrigin(new URL(output.validators.validatorUrl).origin);
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        const stamp = now();
        const retryAt = Math.max(stamp + retryDelay(job.attempt, jitter()), error.retryAfter ?? 0);
        if (
          error.transient &&
          job.attempt < maxAttempts &&
          retryAt < job.lease_expires_at - 5 * minute
        ) {
          const retry = await jobs.retry(job, error, retryAt);
          logger({
            ...log,
            event: "ingestion_retry",
            status: "pending",
            code: error.code,
            durationMs: stamp - job.started_at,
          });
          if (retry) delivery.retry({ delaySeconds: Math.ceil((retryAt - stamp) / 1000) });
          else delivery.ack();
          return;
        }
        const failed = await jobs.fail(job, error);
        if (failed)
          logger({
            ...log,
            event: "ingestion_completed",
            status: "failed",
            code: error.code,
            durationMs: stamp - job.started_at,
          });
        delivery.ack();
        return;
      }
      const saved = await jobs.complete(job, {
        status: output.status,
        validators: output.validators,
        candidates: found,
        discovered: output.status === 200 ? output.feed.count : 0,
        skipped: output.status === 200 ? output.feed.count - found.length : 0,
      });
      if (saved)
        logger({
          ...log,
          event: "ingestion_completed",
          status: output.status === 304 ? "not_modified" : "success",
          items: found.length,
          durationMs: now() - job.started_at,
        });
      delivery.ack();
    },
    async exhausted(runId: string) {
      await jobs.markDeliveryExhausted(runId);
      logger({ event: "ingestion_dlq", runId, correlationId: runId, code: "DELIVERY_EXHAUSTED" });
    },
  };
}
