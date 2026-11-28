import { useStatsQuery } from "../../../entities/ingestion-run";
export function useDashboardViewModel() {
  const query = useStatsQuery();
  return { stats: query.data, error: query.error, loading: query.isPending, retry: query.refetch };
}
