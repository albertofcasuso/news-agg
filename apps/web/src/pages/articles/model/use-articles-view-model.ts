import { useArticlesQuery } from "../../../entities/article";
import { useFeedChoices, useSourceChoices } from "../../../entities/source";
import { useArticlesActions } from "./use-articles-actions";
import { useArticlesState } from "./use-articles-state";

export function useArticlesViewModel() {
  const state = useArticlesState(),
    actions = useArticlesActions(state.values, state.replace);
  const { sourceId, feedId, text, category, language, from, to, cursor } = state.values;
  const query = useArticlesQuery({ sourceId, feedId, text, category, language, from, to, cursor });
  const sources = useSourceChoices(true),
    feeds = useFeedChoices(sourceId);
  return {
    sources: sources.data ?? [],
    feeds: feeds.data ?? [],
    filters: state.values,
    actions,
    articles: query.data?.items ?? [],
    next: query.data?.nextCursor,
    error: query.error,
    loading: query.isPending,
    retry: query.refetch,
  };
}
