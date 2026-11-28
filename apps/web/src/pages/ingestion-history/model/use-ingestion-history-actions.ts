import type { SearchState } from "../../../shared/model";
export function useIngestionHistoryActions(state: {
  values: SearchState;
  replace: (next: SearchState) => Promise<void>;
  setDetail: (id: string | null) => void;
}) {
  return {
    filter: (filters: SearchState) => state.replace({ ...filters, cursor: undefined }),
    page: (cursor?: string) => state.replace({ ...state.values, cursor }),
    open: (id: string) => state.setDetail(id),
    close: () => state.setDetail(null),
  };
}
