import { useQuery } from "@tanstack/react-query";
import type { RunFilters } from "@news/contracts";
import { useTRPC } from "../../../shared/api";

export function useRunsQuery(input: Omit<RunFilters, "limit">) {
  const rpc = useTRPC();
  return useQuery(rpc.ingestion.listRuns.queryOptions(input, { refetchInterval: 15_000 }));
}
export function useRunQuery(id: string | null) {
  const rpc = useTRPC();
  return useQuery(
    rpc.ingestion.getRun.queryOptions({ id: id ?? "" }, { enabled: !!id, refetchInterval: 15_000 }),
  );
}
export function useStatsQuery() {
  const rpc = useTRPC();
  return useQuery(rpc.ingestion.getStats.queryOptions(undefined, { refetchInterval: 20_000 }));
}
