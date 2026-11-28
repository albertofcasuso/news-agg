import { hasId, pageOf, runDto, runFilters, statsDto } from "@news/contracts";
import { t, procedure } from "../procedure";

export const ingestionRouter = t.router({
  listRuns: procedure
    .input(runFilters)
    .output(pageOf(runDto))
    .query(({ ctx, input }) => ctx.services.history.list(input)),
  getRun: procedure
    .input(hasId)
    .output(runDto)
    .query(({ ctx, input }) => ctx.services.history.get(input.id)),
  getStats: procedure.output(statsDto).query(({ ctx }) => ctx.services.history.stats()),
});
