import { useRunsQuery, useRunQuery } from "../../../entities/ingestion-run";
import { useSourceChoices, useFeedChoices } from "../../../entities/source";
import { useIngestionHistoryState } from "./use-ingestion-history-state";
import { useIngestionHistoryActions } from "./use-ingestion-history-actions";
export function useIngestionHistoryViewModel() {
  const state = useIngestionHistoryState(),
    actions = useIngestionHistoryActions(state);
  const { cursor, feedId, sourceId, status } = state.values;
  const query = useRunsQuery({ cursor, feedId, sourceId, status }),
    detail = useRunQuery(state.detail);
  const sources = useSourceChoices(true),
    feeds = useFeedChoices(sourceId);
  return {
    filters: state.values,
    actions,
    runs: query.data?.items ?? [],
    next: query.data?.nextCursor,
    error: query.error,
    retry: query.refetch,
    loading: query.isPending,
    detail: state.detail ? detail : null,
    sources: sources.data ?? [],
    feeds: feeds.data ?? [],
  };
}
