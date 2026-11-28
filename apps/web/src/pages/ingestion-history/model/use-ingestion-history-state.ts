import { useState } from "react";
import { useSearchState } from "../../../shared/model";
export function useIngestionHistoryState() {
  const search = useSearchState("/historial");
  const [detail, setDetail] = useState<string | null>(null);
  return { ...search, detail, setDetail };
}
