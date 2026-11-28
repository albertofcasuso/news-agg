import { articleDto, articleFilters, hasId, pageOf } from "@news/contracts";
import { t, procedure } from "../procedure";

export const articlesRouter = t.router({
  list: procedure
    .input(articleFilters)
    .output(pageOf(articleDto))
    .query(({ ctx, input }) => ctx.services.articles.list(input)),
  search: procedure
    .input(articleFilters)
    .output(pageOf(articleDto))
    .query(({ ctx, input }) => ctx.services.articles.list(input)),
  getById: procedure
    .input(hasId)
    .output(articleDto)
    .query(({ ctx, input }) => ctx.services.articles.get(input.id)),
});
