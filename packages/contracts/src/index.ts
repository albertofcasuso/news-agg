import { z } from "zod";

export const id = z.string().uuid();
export const instant = z.string().datetime();
export const statuses = [
  "pending",
  "running",
  "success",
  "not_modified",
  "failed",
  "skipped",
] as const;
export const runStatus = z.enum(statuses);
export const triggerType = z.enum(["scheduled", "manual"]);
export const limits = { preview: 10, minInterval: 5, maxInterval: 1440, defaultInterval: 15 };
const name = z.string().trim().min(1).max(200);
const language = z
  .string()
  .trim()
  .regex(/^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{1,8})*$/)
  .max(35)
  .nullable()
  .default(null);
const url = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((value) => /^https?:/i.test(value), "Se requiere HTTP o HTTPS");
export const hasId = z.object({ id });
export const originInput = z.object({ origin: url });
export const sourceInput = z.object({
  name,
  description: z.string().trim().max(2000).nullable().default(null),
  websiteUrl: url.nullable().default(null),
  language,
});
export const feedInput = z.object({
  sourceId: id,
  name,
  feedUrl: url,
  category: name.nullable().default(null),
  language,
  fetchIntervalMinutes: z
    .number()
    .int()
    .min(limits.minInterval)
    .max(limits.maxInterval)
    .default(limits.defaultInterval),
});
export const updateSource = hasId.extend(sourceInput.shape);
export const updateFeed = hasId.extend(feedInput.omit({ sourceId: true }).shape);
export const pageInput = z.object({
  cursor: z.string().max(100).optional(),
  limit: z.number().int().min(1).max(100).default(25),
});
export const sourceFilters = pageInput.extend({ archived: z.boolean().default(false) });
export const feedFilters = sourceFilters.extend({ sourceId: id.optional() });
const day = z.iso.date();
export const articleFilters = pageInput
  .extend({
    sourceId: id.optional(),
    feedId: id.optional(),
    category: z.string().trim().min(1).max(200).optional(),
    language: z.string().trim().min(1).max(35).optional(),
    from: day.optional(),
    to: day.optional(),
    text: z.string().trim().min(1).max(120).optional(),
  })
  .refine(
    (input) => !input.from || !input.to || input.from <= input.to,
    "Rango de fechas inválido",
  );
export const runFilters = pageInput.extend({
  sourceId: id.optional(),
  feedId: id.optional(),
  status: runStatus.optional(),
});
export const feedPreviewInput = z.object({ feedUrl: url });
const times = { createdAt: instant, updatedAt: instant, archivedAt: instant.nullable() };
export const sourceDto = sourceInput.extend({ id, ...times });
export const feedDto = feedInput.extend({
  id,
  ...times,
  sourceName: name,
  enabled: z.boolean(),
  originApproved: z.boolean(),
  lastAttemptAt: instant.nullable(),
  lastSuccessfulFetchAt: instant.nullable(),
  nextFetchAt: instant,
  consecutiveFailures: z.number().int().nonnegative(),
  lastError: z.string().nullable(),
});
export const originDto = z.object({
  origin: url,
  approvedAt: instant,
  approvedBy: z.string(),
  revokedAt: instant.nullable(),
  revokedBy: z.string().nullable(),
});
export const previewItem = z.object({
  url,
  title: name.or(z.string().min(1).max(500)),
  description: z.string().nullable(),
  publishedAt: instant.nullable(),
});
export const previewDto = z.object({
  format: z.enum(["rss", "rdf", "atom"]),
  url,
  title: z.string().nullable(),
  count: z.number().int(),
  skipped: z.number().int(),
  items: z.array(previewItem),
});
export const articleDto = previewItem.extend({
  id,
  sourceId: id,
  sourceName: name,
  normalizedUrl: url,
  author: z.string().nullable(),
  imageUrl: url.nullable(),
  language: z.string().nullable(),
  categories: z.array(z.string()),
  discoveredAt: instant,
  updatedAt: instant,
  feeds: z.array(z.object({ id, sourceId: id, name, sourceName: name })),
});
export const runDto = z.object({
  id,
  feedId: id,
  sourceId: id,
  feedName: name,
  sourceName: name,
  status: runStatus,
  triggerType,
  createdAt: instant,
  startedAt: instant.nullable(),
  finishedAt: instant.nullable(),
  durationMs: z.number().int().nonnegative().nullable(),
  httpStatus: z.number().int().nullable(),
  itemsDiscovered: z.number().int(),
  itemsInserted: z.number().int(),
  itemsUpdated: z.number().int(),
  itemsSkipped: z.number().int(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  attempt: z.number().int(),
});
export const syncDto = z.object({ runId: id, existing: z.boolean() });
export const statsDto = z.object({
  activeSources: z.number(),
  activeFeeds: z.number(),
  failingFeeds: z.number(),
  articlesToday: z.number(),
  totalArticles: z.number(),
  recentRuns: z.array(runDto),
  recentErrors: z.array(runDto),
  problemFeeds: z.array(feedDto),
});
export function pageOf<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), nextCursor: z.string().nullable() });
}

export type Id = z.infer<typeof id>;
export type RunStatus = z.infer<typeof runStatus>;
export type TriggerType = z.infer<typeof triggerType>;
export type SourceInput = z.infer<typeof sourceInput>;
export type FeedInput = z.infer<typeof feedInput>;
export type Source = z.infer<typeof sourceDto>;
export type Feed = z.infer<typeof feedDto>;
export type Article = z.infer<typeof articleDto>;
export type Run = z.infer<typeof runDto>;
export type Origin = z.infer<typeof originDto>;
export type Preview = z.infer<typeof previewDto>;
export type Stats = z.infer<typeof statsDto>;
export type ArticleFilters = z.infer<typeof articleFilters>;
export type RunFilters = z.infer<typeof runFilters>;
export type SourceFilters = z.infer<typeof sourceFilters>;
export type FeedFilters = z.infer<typeof feedFilters>;
