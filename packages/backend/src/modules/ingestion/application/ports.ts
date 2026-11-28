import type { TriggerType } from "@news/contracts";
import type { NormalizedFeed } from "@news/rss";
import type { AppError } from "../../../shared/domain/errors";
import type { ArticleCandidate } from "../domain/ports";

export interface Scope {
  id: string;
  feed_id: string;
  source_id: string;
  feed_url: string;
  language: string | null;
  fetch_interval_minutes: number;
  consecutive_failures: number;
  last_modified: string | null;
  etag: string | null;
  validator_url: string | null;
  attempt: number;
  started_at: number;
  lease_expires_at: number;
}
export type Attempt = Scope & { token: string };
export type ClaimResult =
  { type: "gone" } | { type: "wait"; ms: number } | { type: "claimed"; attempt: Attempt };

export interface Validators {
  etag: string | null;
  lastModified: string | null;
  validatorUrl: string | null;
}
export type Downloaded =
  | { status: 200; url: string; feed: NormalizedFeed; validators: Validators }
  | { status: 304; validators: Validators };

export type Download = (url: string, validators?: Validators) => Promise<Downloaded>;
export interface IngestionResult {
  status: 200 | 304;
  validators: Validators;
  candidates: ArticleCandidate[];
  discovered: number;
  skipped: number;
}
export interface JobStore {
  recoverExpired(): Promise<void>;
  due(limit: number): Promise<{ id: string }[]>;
  claim(feedId: string, trigger: TriggerType): Promise<{ runId: string; existing: boolean } | null>;
  dispatchable(limit: number): Promise<{ id: string }[]>;
  reserveDispatch(runId: string): Promise<number | null>;
  markPublished(runId: string, reservedUntil: number): Promise<void>;
  start(runId: string): Promise<ClaimResult>;
  retry(job: Attempt, error: AppError, retryAt: number): Promise<boolean>;
  fail(job: Attempt, error: AppError): Promise<boolean>;
  complete(job: Attempt, result: IngestionResult): Promise<boolean>;
  markDeliveryExhausted(runId: string): Promise<void>;
}
