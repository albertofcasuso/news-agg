import { feedInput, sourceInput } from "@news/contracts";
import type { Feed, Source } from "@news/contracts";
import type { useAdminMutations } from "../../../features/manage-sources";
import type { useSourcesState } from "./use-sources-state";

function value(data: FormData, key: string) {
  return String(data.get(key) ?? "").trim();
}
const optional = (data: FormData, key: string) => value(data, key) || null;

export function useSourcesActions(
  state: ReturnType<typeof useSourcesState>,
  mutations: ReturnType<typeof useAdminMutations>,
) {
  function updateSourceFilter(sourceId?: string) {
    state.setFeedCursor(undefined);
    return state.replace({ ...state.values, sourceId });
  }
  async function execute(action: () => Promise<string | undefined>, close = false) {
    state.setFailure(null);
    state.setFeedback(null);
    try {
      const message = await action();
      if (message) state.setFeedback(message);
      if (close) state.open(null);
    } catch (error) {
      state.setFailure(error);
    }
  }
  return {
    sourceFilter: updateSourceFilter,
    toggleArchived: () => {
      state.setFeedCursor(undefined);
      return state.replace({ archived: !state.values.archived });
    },
    pageSources: (cursor?: string) => state.replace({ ...state.values, cursor }),
    pageFeeds: state.setFeedCursor,
    saveSource: (data: FormData, source?: Source) =>
      execute(async () => {
        const body = sourceInput.safeParse({
          name: value(data, "name"),
          description: optional(data, "description"),
          websiteUrl: optional(data, "websiteUrl"),
          language: optional(data, "language"),
        });
        if (!body.success)
          throw new Error("Revisa el nombre, la web y el código de idioma de la fuente.");
        if (source) await mutations.updateSource.mutateAsync({ id: source.id, ...body.data });
        else await mutations.createSource.mutateAsync(body.data);
        return "Fuente guardada.";
      }, true),
    saveFeed: (data: FormData, feed?: Feed) =>
      execute(async () => {
        const valid = feedInput.safeParse({
          name: value(data, "name"),
          feedUrl: value(data, "feedUrl"),
          sourceId: feed?.sourceId ?? value(data, "sourceId"),
          category: optional(data, "category"),
          language: optional(data, "language"),
          fetchIntervalMinutes: Number(data.get("interval")),
        });
        if (!valid.success)
          throw new Error("Revisa la fuente, el nombre, la URL y el intervalo del feed.");
        const { sourceId, ...body } = valid.data;
        if (feed) await mutations.updateFeed.mutateAsync({ id: feed.id, ...body });
        else await mutations.createFeed.mutateAsync({ sourceId, ...body });
        return "Feed guardado.";
      }, true),
    validate: (url: string) =>
      execute(async () => {
        state.setPreview(null);
        state.setPreview(await mutations.preview.mutateAsync({ feedUrl: url }));
        return undefined;
      }),
    toggleFeed: (feed: Feed) =>
      execute(async () => {
        const action = feed.enabled ? mutations.disableFeed : mutations.enableFeed;
        await action.mutateAsync({ id: feed.id });
        return feed.enabled ? "Feed desactivado." : "Feed activado.";
      }),
    syncFeed: (id: string) =>
      execute(async () => {
        const result = await mutations.syncFeed.mutateAsync({ id });
        return result.existing
          ? "El feed ya tiene una sincronización pendiente o en curso."
          : "Sincronización solicitada.";
      }),
    approveOrigin: () =>
      execute(async () => {
        await mutations.approveOrigin.mutateAsync({ origin: state.origin.trim() });
        state.setOrigin("");
        return "Origen autorizado.";
      }),
    confirm: () =>
      execute(async () => {
        const dialog = state.dialog;
        if (dialog?.kind !== "confirm") return undefined;
        if (dialog.action === "archiveSource")
          await mutations.archiveSource.mutateAsync({ id: dialog.target });
        if (dialog.action === "archiveFeed")
          await mutations.archiveFeed.mutateAsync({ id: dialog.target });
        if (dialog.action === "revokeOrigin")
          await mutations.revokeOrigin.mutateAsync({ origin: dialog.target });
        return dialog.action === "revokeOrigin" ? "Origen revocado." : "Elemento archivado.";
      }, true),
  };
}
