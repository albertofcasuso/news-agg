import { useSearchState } from "../../../shared/model";
export function useArticlesState() {
  return useSearchState("/articulos");
}
