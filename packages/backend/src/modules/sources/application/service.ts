import type { FeedInput, Feed, Origin } from "@news/contracts";
import type { DestinationPolicy } from "../domain/ports";
import { feedDestination } from "../domain/destination";

interface SourceStore {
  createFeed(input: FeedInput, origin: string): Promise<Feed>;
  updateFeed(id: string, input: Omit<FeedInput, "sourceId">, origin: string): Promise<Feed>;
  approveOrigin(origin: string, actor: string): Promise<Origin>;
  revokeOrigin(origin: string, actor: string): Promise<Origin>;
}
export function sourceService<T extends SourceStore>(repo: T, policy: DestinationPolicy) {
  return {
    ...repo,
    createFeed(input: FeedInput) {
      const url = feedDestination(input.feedUrl);
      return repo.createFeed({ ...input, feedUrl: url.href }, url.origin);
    },
    updateFeed(id: string, input: Omit<FeedInput, "sourceId">) {
      const url = feedDestination(input.feedUrl);
      return repo.updateFeed(id, { ...input, feedUrl: url.href }, url.origin);
    },
    async approveOrigin(input: string, actor: string) {
      const origin = policy.parseOrigin(input);
      await policy.verifyOrigin(origin, AbortSignal.timeout(5000));
      return repo.approveOrigin(origin, actor);
    },
    revokeOrigin(input: string, actor: string) {
      return repo.revokeOrigin(policy.parseOrigin(input), actor);
    },
  };
}
