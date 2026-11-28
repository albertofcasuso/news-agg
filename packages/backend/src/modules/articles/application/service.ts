import type { Article, ArticleFilters } from "@news/contracts";
import { dayStart } from "../../../shared/application/dates";

export type ArticleCriteria = Omit<ArticleFilters, "from" | "to" | "text"> & {
  publishedFrom?: number;
  publishedBefore?: number;
  match?: string;
};
interface ArticleReader {
  get(id: string): Promise<Article>;
  list(criteria: ArticleCriteria): Promise<{ items: Article[]; nextCursor: string | null }>;
}
export function articleService(repo: ArticleReader) {
  return {
    get: repo.get,
    list(input: ArticleFilters) {
      const { text, from, to, ...filters } = input;
      const terms = text?.match(/[\p{L}\p{N}]+/gu)?.slice(0, 16);
      if (text && !terms?.length) return Promise.resolve({ items: [], nextCursor: null });
      return repo.list({
        ...filters,
        publishedFrom: from ? dayStart(from) : undefined,
        publishedBefore: to ? dayStart(to, true) : undefined,
        match: terms?.map((term) => '"' + term + '"').join(" AND "),
      });
    },
  };
}
