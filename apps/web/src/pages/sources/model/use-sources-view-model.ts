import {
  useSourcesQuery,
  useFeedsQuery,
  useOriginsQuery,
  useSourceChoices,
} from "../../../entities/source";
import { useAdminMutations } from "../../../features/manage-sources";
import { useSourcesState } from "./use-sources-state";
import { useSourcesActions } from "./use-sources-actions";

export function useSourcesViewModel() {
  const state = useSourcesState();
  const { cursor, sourceId, archived } = state.values;
  const sources = useSourcesQuery({ cursor, archived });
  const choices = useSourceChoices();
  const feeds = useFeedsQuery({ sourceId, archived, cursor: state.feedCursor });
  const origins = useOriginsQuery();
  const mutations = useAdminMutations();
  const actions = useSourcesActions(state, mutations);
  return {
    state,
    actions,
    sources,
    feeds,
    origins,
    choices: choices.data ?? [],
    busy: Object.values(mutations).some((item) => item.isPending),
  };
}
export type SourcesViewModel = ReturnType<typeof useSourcesViewModel>;
