import { feedBounds, FeedParseError, parseFeed } from "@news/rss";
import type { NormalizedFeed } from "@news/rss";
import type { Downloaded, Validators } from "../application/ports";
import { AppError } from "../../../shared/domain/errors";
import { feedDestination } from "../../sources";
import type { DestinationPolicy, Fetcher } from "../../sources";

export function retryAfter(value: string | null, now: number): number | null {
  if (!value) return null;
  const result = /^\d+$/.test(value.trim()) ? now + Number(value) * 1000 : Date.parse(value);
  return Number.isFinite(result) && result <= 8.64e15 ? Math.max(now, result) : null;
}

async function readBody(response: Response) {
  if (Number(response.headers.get("content-length")) > feedBounds.bytes) {
    await response.body?.cancel();
    throw new AppError("FEED_LIMIT");
  }
  const reader = response.body?.getReader();
  if (!reader) throw new AppError("UNSUPPORTED_FEED");
  const buffer = new Uint8Array(feedBounds.bytes);
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return buffer.subarray(0, offset);
      if (offset + value.length > buffer.length) {
        await reader.cancel();
        throw new AppError("FEED_LIMIT");
      }
      buffer.set(value, offset);
      offset += value.length;
    }
  } finally {
    reader.releaseLock();
  }
}

const redirects = new Set([301, 302, 303, 307, 308]);
const noValidators: Validators = { etag: null, lastModified: null, validatorUrl: null };
export function downloader({
  policy,
  checkOrigin,
  fetcher,
  now,
}: {
  policy: DestinationPolicy;
  checkOrigin: (origin: string) => Promise<void>;
  fetcher: Fetcher;
  now: () => number;
}) {
  return async function download(input: string, validators = noValidators): Promise<Downloaded> {
    const signal = AbortSignal.timeout(15000);
    let url = feedDestination(input);
    let status: number | null = null;
    try {
      for (let count = 0; count <= 3; count++) {
        await checkOrigin(url.origin);
        await policy.verifyOrigin(url.origin, signal);
        const headers = new Headers({
          "user-agent": "NewsAggregatorRSS/1.0",
          accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.1",
        });
        const matches = validators.validatorUrl === url.href;
        if (matches && validators.etag) headers.set("if-none-match", validators.etag);
        if (matches && validators.lastModified)
          headers.set("if-modified-since", validators.lastModified);
        const response = await fetcher(url, {
          headers,
          signal,
          redirect: "manual",
          cache: "no-store",
        });
        status = response.status;
        if (redirects.has(status)) {
          const location = response.headers.get("location");
          await response.body?.cancel();
          if (!location || count === 3) throw new AppError("UNSAFE_DESTINATION", false, status);
          try {
            url = feedDestination(new URL(location, url).href);
          } catch {
            throw new AppError("UNSAFE_DESTINATION", false, status);
          }
          continue;
        }
        if (status === 304) {
          if (!matches || (!validators.etag && !validators.lastModified))
            throw new AppError("INVALID_NOT_MODIFIED", false, status);
          return { status, validators };
        }
        if (status !== 200) {
          await response.body?.cancel();
          throw new AppError(
            "HTTP_ERROR",
            status === 408 || status === 425 || status === 429 || status >= 500,
            status,
            retryAfter(response.headers.get("retry-after"), now()),
          );
        }
        let feed: NormalizedFeed;
        try {
          feed = parseFeed(await readBody(response), url.href);
        } catch (error) {
          if (error instanceof FeedParseError) throw new AppError(error.code, false, status);
          throw error;
        }
        const etag = response.headers.get("etag");
        const lastModified = response.headers.get("last-modified");
        return {
          status,
          url: url.href,
          feed,
          validators: {
            etag: etag && etag.length <= 1024 ? etag : null,
            lastModified: lastModified && lastModified.length <= 128 ? lastModified : null,
            validatorUrl: url.href,
          },
        };
      }
      throw new AppError("UNSAFE_DESTINATION");
    } catch (error) {
      if (signal.aborted) throw new AppError("TIMEOUT", true, status);
      if (error instanceof AppError) throw error;
      throw new AppError("NETWORK_ERROR", true, status);
    }
  };
}
