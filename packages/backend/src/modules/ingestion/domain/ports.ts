export interface IngestionMessage {
  runId: string;
}
export interface Publisher {
  send(message: IngestionMessage): Promise<unknown>;
}
export interface Delivery {
  ack(): void;
  retry(options: { delaySeconds: number }): void;
}
export interface LogEvent {
  event: string;
  runId?: string;
  feedId?: string;
  sourceId?: string;
  correlationId?: string;
  durationMs?: number;
  status?: string;
  items?: number;
  code?: string;
}
export type Logger = (event: LogEvent) => void;

export interface ArticleCandidate {
  id: string;
  urlHash: string;
  originalUrl: string;
  normalizedUrl: string;
  title: string;
  description: string | null;
  author: string | null;
  imageUrl: string | null;
  language: string | null;
  categories: string[];
  publishedAt: number | null;
  externalId: string | null;
}
