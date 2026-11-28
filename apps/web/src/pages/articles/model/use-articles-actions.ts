import type { SearchState } from "../../../shared/model";

export function useArticlesActions(
  values: SearchState,
  replace: (next: SearchState) => Promise<void>,
) {
  return {
    filter: (filters: SearchState) => replace({ ...filters, cursor: undefined }),
    reset: () => replace({}),
    page: (cursor?: string) => replace({ ...values, cursor }),
  };
}
