import { useQuery } from "@tanstack/react-query";
import type { ArticleFilters } from "@news/contracts";
import { useTRPC } from "../../../shared/api";

export function useArticlesQuery(input: Omit<ArticleFilters, "limit">) {
  const rpc = useTRPC();
  const procedure = input.text ? rpc.articles.search : rpc.articles.list;
  return useQuery(procedure.queryOptions(input));
}
