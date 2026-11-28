import type { RunStatus } from "@news/contracts";
import { Status } from "../../../shared/ui";

export const runLabels: Record<RunStatus, string> = {
  pending: "Pendiente",
  running: "En curso",
  success: "Correcta",
  not_modified: "Sin cambios",
  failed: "Fallida",
  skipped: "Omitida",
};
const tones = {
  pending: "blue",
  running: "blue",
  success: "green",
  not_modified: "neutral",
  failed: "red",
  skipped: "orange",
} as const;
export function RunStatusBadge({ status }: { status: RunStatus }) {
  return <Status label={runLabels[status]} tone={tones[status]} />;
}
