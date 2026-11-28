import { useNavigate, useRouterState } from "@tanstack/react-router";
import { z } from "zod";
import { runStatus } from "@news/contracts";

const optionalText = (max: number) => z.string().trim().min(1).max(max).optional().catch(undefined);
export const searchSchema = z.object({
  cursor: optionalText(100),
  text: optionalText(120),
  sourceId: z.string().uuid().optional().catch(undefined),
  feedId: z.string().uuid().optional().catch(undefined),
  category: optionalText(200),
  language: optionalText(35),
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
  status: runStatus.optional().catch(undefined),
  archived: z.boolean().optional().catch(undefined),
});
export type SearchState = z.infer<typeof searchSchema>;
type Path = "/articulos" | "/historial" | "/fuentes";
export function useSearchState(path: Path) {
  const search = useRouterState({ select: (state) => state.location.search });
  const navigate = useNavigate();
  const values = searchSchema.parse(search);
  function replace(next: SearchState) {
    return navigate({ to: path, search: next });
  }
  return { values, replace };
}
