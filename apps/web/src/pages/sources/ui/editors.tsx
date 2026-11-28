import { useState } from "react";
import type { Feed, Source } from "@news/contracts";
import { Button, Empty, ErrorNotice, Field, Modal, Status } from "../../../shared/ui";
import type { SourcesViewModel } from "../model/use-sources-view-model";

function SourceEditor({ vm, source }: { vm: SourcesViewModel; source?: Source }) {
  return (
    <form
      className="editor"
      onSubmit={(event) => {
        event.preventDefault();
        void vm.actions.saveSource(new FormData(event.currentTarget), source);
      }}
    >
      <Field label="Nombre">
        <input required name="name" maxLength={200} defaultValue={source?.name} />
      </Field>
      <Field label="URL del sitio">
        <input
          name="websiteUrl"
          type="url"
          maxLength={2048}
          defaultValue={source?.websiteUrl ?? ""}
          placeholder="https://…"
        />
      </Field>
      <Field label="Idioma">
        <input
          name="language"
          maxLength={35}
          defaultValue={source?.language ?? ""}
          placeholder="es"
        />
      </Field>
      <Field label="Descripción">
        <textarea
          name="description"
          maxLength={2000}
          rows={3}
          defaultValue={source?.description ?? ""}
        />
      </Field>
      <div className="cluster">
        <Button variant="primary" type="submit" disabled={vm.busy}>
          Guardar fuente
        </Button>
        <Button onClick={() => vm.state.open(null)}>Cancelar</Button>
      </div>
    </form>
  );
}
function FeedEditor({ vm, feed }: { vm: SourcesViewModel; feed?: Feed }) {
  const [url, setUrl] = useState(feed?.feedUrl ?? "");
  const preview = vm.state.preview;
  return (
    <form
      className="editor"
      onSubmit={(event) => {
        event.preventDefault();
        void vm.actions.saveFeed(new FormData(event.currentTarget), feed);
      }}
    >
      {!feed && (
        <Field label="Fuente">
          <select required name="sourceId" defaultValue={vm.state.values.sourceId ?? ""}>
            <option value="" disabled>
              Selecciona una fuente
            </option>
            {vm.choices.map((source) => (
              <option key={source.id} value={source.id}>
                {source.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Nombre">
        <input name="name" required maxLength={200} defaultValue={feed?.name} />
      </Field>
      <Field label="URL del feed">
        <input
          name="feedUrl"
          type="url"
          required
          maxLength={2048}
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            vm.state.setPreview(null);
          }}
          placeholder="https://…/feed"
        />
      </Field>
      <div className="form-grid">
        <Field label="Categoría">
          <input name="category" maxLength={200} defaultValue={feed?.category ?? ""} />
        </Field>
        <Field label="Idioma">
          <input
            name="language"
            maxLength={35}
            defaultValue={feed?.language ?? ""}
            placeholder="es"
          />
        </Field>
      </div>
      <Field label="Intervalo en minutos">
        <input
          name="interval"
          required
          type="number"
          min={5}
          max={1440}
          defaultValue={feed?.fetchIntervalMinutes ?? 15}
        />
      </Field>
      <div className="cluster">
        <Button variant="primary" type="submit" disabled={vm.busy}>
          Guardar feed
        </Button>
        <Button disabled={!url || vm.busy} onClick={() => vm.actions.validate(url)}>
          Validar y previsualizar
        </Button>
      </div>
      {preview && (
        <div aria-live="polite" className="preview">
          <strong>{preview.title ?? "Feed válido"}</strong>
          <p className="muted small">
            {preview.format.toUpperCase()} · {preview.count} entradas · {preview.skipped} omitidas
          </p>
          <ul className="rows">
            {preview.items.map((item, index) => (
              <li key={item.url + index}>
                <div>
                  {item.title}
                  {item.description && <div className="muted small">{item.description}</div>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
export function SourcesDialog({ vm }: { vm: SourcesViewModel }) {
  const dialog = vm.state.dialog;
  if (!dialog) return null;
  const close = () => vm.state.open(null);
  if (dialog.kind === "source")
    return (
      <Modal
        title={dialog.source ? "Editar fuente" : "Nueva fuente"}
        description="Organiza los feeds de un mismo medio u origen editorial."
        onClose={close}
      >
        {!!vm.state.failure && <ErrorNotice error={vm.state.failure} />}
        <SourceEditor vm={vm} source={dialog.source} />
      </Modal>
    );
  if (dialog.kind === "feed")
    return (
      <Modal
        title={dialog.feed ? "Editar feed" : "Nuevo feed"}
        description="Autoriza el origen HTTPS antes de validar o guardar la URL."
        onClose={close}
      >
        {!!vm.state.failure && <ErrorNotice error={vm.state.failure} />}
        <FeedEditor vm={vm} feed={dialog.feed} />
      </Modal>
    );
  if (dialog.kind === "confirm") {
    const revoking = dialog.action === "revokeOrigin";
    return (
      <Modal
        title={revoking ? "Revocar origen" : "Archivar"}
        description={
          revoking
            ? "Se bloquearán las descargas a este dominio y a los subdominios que heredan su permiso."
            : "Se detendrán las sincronizaciones. Los artículos y el historial se conservan."
        }
        onClose={close}
      >
        <p className="break">
          <strong>{dialog.label}</strong>
        </p>
        {!!vm.state.failure && <ErrorNotice error={vm.state.failure} />}
        <div className="cluster">
          <Button variant="danger" disabled={vm.busy} onClick={vm.actions.confirm}>
            {revoking ? "Revocar" : "Archivar"}
          </Button>
          <Button onClick={close}>Cancelar</Button>
        </div>
      </Modal>
    );
  }
  return (
    <Modal
      title="Orígenes autorizados"
      description="Añade un dominio HTTPS para autorizar las descargas desde ese dominio y sus subdominios."
      onClose={close}
    >
      {!!vm.state.failure && <ErrorNotice error={vm.state.failure} />}
      {vm.state.feedback && (
        <div role="status" className="message">
          {vm.state.feedback}
        </div>
      )}
      <form
        className="editor"
        onSubmit={(event) => {
          event.preventDefault();
          void vm.actions.approveOrigin();
        }}
      >
        <Field label="Origen HTTPS">
          <input
            type="url"
            required
            value={vm.state.origin}
            placeholder="https://medio.es"
            onChange={(event) => vm.state.setOrigin(event.target.value)}
          />
        </Field>
        <div>
          <Button variant="primary" type="submit" disabled={vm.busy}>
            Autorizar origen
          </Button>
        </div>
      </form>
      {vm.origins.error && <ErrorNotice error={vm.origins.error} onRetry={vm.origins.refetch} />}
      {vm.origins.data?.length ? (
        <ul className="rows">
          {vm.origins.data.map((item) => (
            <li key={item.origin}>
              <div className="break">{item.origin}</div>
              {item.revokedAt ? (
                <Status label="Revocado" tone="orange" />
              ) : (
                <Button
                  variant="ghost"
                  onClick={() =>
                    vm.state.open({
                      kind: "confirm",
                      action: "revokeOrigin",
                      target: item.origin,
                      label: item.origin,
                    })
                  }
                >
                  Revocar
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="Aún no hay orígenes autorizados" />
      )}
    </Modal>
  );
}
