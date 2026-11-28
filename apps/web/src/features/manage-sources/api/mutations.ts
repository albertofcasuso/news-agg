import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "../../../shared/api";

export function useAdminMutations() {
  const rpc = useTRPC(),
    client = useQueryClient();
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: rpc.sources.pathKey() }),
      client.invalidateQueries({ queryKey: rpc.feeds.pathKey() }),
      client.invalidateQueries({ queryKey: rpc.feedOrigins.pathKey() }),
      client.invalidateQueries({ queryKey: rpc.ingestion.pathKey() }),
      client.invalidateQueries({ queryKey: rpc.articles.pathKey() }),
    ]);
  };
  return {
    createSource: useMutation(rpc.sources.create.mutationOptions({ onSuccess: refresh })),
    updateSource: useMutation(rpc.sources.update.mutationOptions({ onSuccess: refresh })),
    archiveSource: useMutation(rpc.sources.archive.mutationOptions({ onSuccess: refresh })),
    createFeed: useMutation(rpc.feeds.create.mutationOptions({ onSuccess: refresh })),
    updateFeed: useMutation(rpc.feeds.update.mutationOptions({ onSuccess: refresh })),
    archiveFeed: useMutation(rpc.feeds.archive.mutationOptions({ onSuccess: refresh })),
    enableFeed: useMutation(rpc.feeds.enable.mutationOptions({ onSuccess: refresh })),
    disableFeed: useMutation(rpc.feeds.disable.mutationOptions({ onSuccess: refresh })),
    syncFeed: useMutation(rpc.feeds.triggerIngestion.mutationOptions({ onSuccess: refresh })),
    preview: useMutation(rpc.feeds.validate.mutationOptions()),
    approveOrigin: useMutation(rpc.feedOrigins.approve.mutationOptions({ onSuccess: refresh })),
    revokeOrigin: useMutation(rpc.feedOrigins.revoke.mutationOptions({ onSuccess: refresh })),
  };
}
