import { Dialog } from "radix-ui";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useId, useRef } from "react";
import type { ReactNode } from "react";

import { Button } from "./button";
export { Button } from "./button";
export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}>{children}</section>;
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Modal({
  title,
  description,
  children,
  onClose,
}: {
  title: string;
  description: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const descriptionId = useId();
  const previouslyFocused = useRef(
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          className="modal"
          aria-describedby={descriptionId}
          onCloseAutoFocus={(event) => {
            if (previouslyFocused.current?.isConnected) {
              event.preventDefault();
              previouslyFocused.current.focus();
            }
          }}
        >
          <div className="modal-heading">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" aria-label="Cerrar">
                <X size={18} />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description id={descriptionId} className="muted">
            {description}
          </Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {text && <p className="muted">{text}</p>}
    </div>
  );
}
export function Loading() {
  return (
    <div role="status" className="loading">
      <span />
      <span />
      <span />
      <span className="sr-only">Cargando…</span>
    </div>
  );
}
export function ErrorNotice({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : "La operación no se pudo completar.";
  return (
    <div role="alert" className="message error">
      <span>{message}</span>
      {onRetry && <Button onClick={onRetry}>Reintentar</Button>}
    </div>
  );
}
export function Status({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "green" | "orange" | "red" | "blue";
}) {
  return (
    <span className={`status status-${tone}`}>
      <span aria-hidden="true" />
      {label}
    </span>
  );
}
export function Pager({
  cursor,
  next,
  onPage,
}: {
  cursor?: string;
  next?: string | null;
  onPage: (cursor?: string) => void;
}) {
  if (!cursor && !next) return null;
  return (
    <nav className="pager" aria-label="Paginación">
      <Button disabled={!cursor} onClick={() => onPage()}>
        <ChevronLeft size={15} />
        Primera página
      </Button>
      <Button disabled={!next} onClick={() => onPage(next ?? undefined)}>
        Siguiente
        <ChevronRight size={15} />
      </Button>
    </nav>
  );
}
const formatDate = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Madrid",
});
export const dateLabel = (date: string | null | undefined) =>
  date ? formatDate.format(new Date(date)) : "—";
export const numberLabel = (value: number) => value.toLocaleString("es-ES");
