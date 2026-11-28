import { useQuery } from "@tanstack/react-query";
import { useTRPC, useTRPCClient } from "../../../shared/api";

async function readChoices<T extends { name: string }>(
  includeArchived: boolean,
  read: (archived: boolean, cursor?: string) => Promise<{ items: T[]; nextCursor: string | null }>,
) {
  const items: T[] = [];
  for (const archived of includeArchived ? [false, true] : [false]) {
    let cursor: string | undefined;
    do {
      const result = await read(archived, cursor);
      items.push(...result.items);
      cursor = result.nextCursor ?? undefined;
    } while (cursor);
  }
  return items.sort((first, second) => first.name.localeCompare(second.name, "es"));
}
export function useSourceChoices(includeArchived = false) {
  const rpc = useTRPC(),
    client = useTRPCClient();
  return useQuery({
    queryKey: [...rpc.sources.pathKey(), "choices", includeArchived],
    queryFn: ({ signal }) =>
      readChoices(includeArchived, (archived, cursor) =>
        client.sources.list.query({ limit: 100, archived, cursor }, { signal }),
      ),
  });
}
export function useFeedChoices(sourceId?: string) {
  const rpc = useTRPC(),
    client = useTRPCClient();
  return useQuery({
    queryKey: [...rpc.feeds.pathKey(), "choices", sourceId],
    queryFn: ({ signal }) =>
      readChoices(true, (archived, cursor) =>
        client.feeds.list.query({ limit: 100, archived, cursor, sourceId }, { signal }),
      ),
  });
}
