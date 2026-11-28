import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "../../../shared/api";

export function useSourcesQuery(
  input: { archived?: boolean; cursor?: string; limit?: number } = {},
) {
  const rpc = useTRPC();
  return useQuery(rpc.sources.list.queryOptions(input));
}
export function useFeedsQuery(
  input: { sourceId?: string; archived?: boolean; cursor?: string; limit?: number } = {},
) {
  const rpc = useTRPC();
  return useQuery(rpc.feeds.list.queryOptions(input, { refetchInterval: 20_000 }));
}
export function useOriginsQuery() {
  const rpc = useTRPC();
  return useQuery(rpc.feedOrigins.list.queryOptions());
}
