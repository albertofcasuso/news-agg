import { z } from "zod";
import {
  feedDto,
  feedFilters,
  feedInput,
  feedPreviewInput,
  hasId,
  originDto,
  originInput,
  pageOf,
  previewDto,
  sourceDto,
  sourceFilters,
  sourceInput,
  syncDto,
  updateFeed,
  updateSource,
} from "@news/contracts";
import { t, procedure } from "../procedure";

export const sourcesRouter = t.router({
  list: procedure
    .input(sourceFilters)
    .output(pageOf(sourceDto))
    .query(({ ctx, input }) => ctx.services.sources.listSources(input)),
  getById: procedure
    .input(hasId)
    .output(sourceDto)
    .query(({ ctx, input }) => ctx.services.sources.getSource(input.id)),
  create: procedure
    .input(sourceInput)
    .output(sourceDto)
    .mutation(({ ctx, input }) => ctx.services.sources.createSource(input)),
  update: procedure
    .input(updateSource)
    .output(sourceDto)
    .mutation(({ ctx, input: { id, ...data } }) => ctx.services.sources.updateSource(id, data)),
  archive: procedure
    .input(hasId)
    .output(sourceDto)
    .mutation(({ ctx, input }) => ctx.services.sources.archiveSource(input.id)),
});

export const feedsRouter = t.router({
  list: procedure
    .input(feedFilters)
    .output(pageOf(feedDto))
    .query(({ ctx, input }) => ctx.services.sources.listFeeds(input)),
  getById: procedure
    .input(hasId)
    .output(feedDto)
    .query(({ ctx, input }) => ctx.services.sources.getFeed(input.id)),
  create: procedure
    .input(feedInput)
    .output(feedDto)
    .mutation(({ ctx, input }) => ctx.services.sources.createFeed(input)),
  update: procedure
    .input(updateFeed)
    .output(feedDto)
    .mutation(({ ctx, input: { id, ...data } }) => ctx.services.sources.updateFeed(id, data)),
  archive: procedure
    .input(hasId)
    .output(feedDto)
    .mutation(({ ctx, input }) => ctx.services.sources.archiveFeed(input.id)),
  enable: procedure
    .input(hasId)
    .output(feedDto)
    .mutation(({ ctx, input }) => ctx.services.sources.toggleFeed(input.id, true)),
  disable: procedure
    .input(hasId)
    .output(feedDto)
    .mutation(({ ctx, input }) => ctx.services.sources.toggleFeed(input.id, false)),
  validate: procedure
    .input(feedPreviewInput)
    .output(previewDto)
    .mutation(({ ctx, input }) => ctx.services.ingestion.preview(input.feedUrl)),
  triggerIngestion: procedure
    .input(hasId)
    .output(syncDto)
    .mutation(({ ctx, input }) => ctx.services.ingestion.manual(input.id)),
});

export const feedOriginsRouter = t.router({
  list: procedure.output(z.array(originDto)).query(({ ctx }) => ctx.services.sources.listOrigins()),
  approve: procedure
    .input(originInput)
    .output(originDto)
    .mutation(({ ctx, input }) => ctx.services.sources.approveOrigin(input.origin, ctx.actor)),
  revoke: procedure
    .input(originInput)
    .output(originDto)
    .mutation(({ ctx, input }) => ctx.services.sources.revokeOrigin(input.origin, ctx.actor)),
});
