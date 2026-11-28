import { useState } from "react";
import type { Feed, Preview, Source } from "@news/contracts";
import { useSearchState } from "../../../shared/model";

export type DialogState =
  | { kind: "source"; source?: Source }
  | { kind: "feed"; feed?: Feed }
  | { kind: "origins" }
  | {
      kind: "confirm";
      action: "archiveSource" | "archiveFeed" | "revokeOrigin";
      target: string;
      label: string;
    };

export function useSourcesState() {
  const search = useSearchState("/fuentes");
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [feedCursor, setFeedCursor] = useState<string | undefined>();
  const [origin, setOrigin] = useState("");
  function open(next: DialogState | null) {
    setDialog(next);
    setFailure(null);
    setPreview(null);
    setOrigin("");
  }
  return {
    ...search,
    dialog,
    open,
    feedback,
    setFeedback,
    failure,
    setFailure,
    preview,
    setPreview,
    feedCursor,
    setFeedCursor,
    origin,
    setOrigin,
  };
}
