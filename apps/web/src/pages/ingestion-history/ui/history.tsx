import { runLabels, RunStatusBadge } from "../../../entities/ingestion-run";
import { runStatus } from "@news/contracts";
import {
  Button,
  dateLabel,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  Pager,
  Panel,
} from "../../../shared/ui";
import { useIngestionHistoryViewModel } from "../model/use-ingestion-history-view-model";

const duration = (value: number | null) =>
  value === null
    ? "—"
    : value < 1000
      ? value + " ms"
      : (value / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " s";
export function IngestionHistoryPage() {
  const vm = useIngestionHistoryViewModel(),
    f = vm.filters;
  return (
    <>
      <header className="page-header">
        <div>
          <h1>Historial de ingesta</h1>
          <p>Sigue las ejecuciones automáticas y manuales de tus feeds.</p>
        </div>
      </header>
      <Panel>
        <form
          className="filters history-filters"
          key={JSON.stringify(f)}
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const status = runStatus.safeParse(data.get("status"));
            void vm.actions.filter({
              sourceId: String(data.get("sourceId") || "") || undefined,
              feedId: String(data.get("feedId") || "") || undefined,
              status: status.data,
            });
          }}
        >
          <Field label="Fuente">
            <select name="sourceId" defaultValue={f.sourceId ?? ""}>
              <option value="">Todas</option>
              {vm.sources.map((source) => (
                <option value={source.id} key={source.id}>
                  {source.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Feed">
            <select name="feedId" defaultValue={f.feedId ?? ""}>
              <option value="">Todos</option>
              {vm.feeds.map((feed) => (
                <option value={feed.id} key={feed.id}>
                  {feed.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Estado">
            <select name="status" defaultValue={f.status ?? ""}>
              <option value="">Todos</option>
              {Object.entries(runLabels).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <div className="cluster align-end">
            <Button variant="primary" type="submit">
              Aplicar filtros
            </Button>
            <Button variant="ghost" onClick={() => vm.actions.filter({})}>
              Limpiar
            </Button>
          </div>
        </form>
      </Panel>
      {vm.error && <ErrorNotice error={vm.error} onRetry={vm.retry} />}
      {vm.loading && <Loading />}
      {!vm.loading && !vm.error && (
        <Panel>
          <div className="section-title">
            <h2>Ejecuciones</h2>
          </div>
          {vm.runs.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Fuente y feed</th>
                    <th>Estado</th>
                    <th>Fecha</th>
                    <th>Duración</th>
                    <th>Encontrados</th>
                    <th>Insertados</th>
                    <th>Actualizados</th>
                    <th>Omitidos</th>
                  </tr>
                </thead>
                <tbody>
                  {vm.runs.map((run) => (
                    <tr key={run.id}>
                      <td>
                        <button className="text-button" onClick={() => vm.actions.open(run.id)}>
                          {run.feedName}
                        </button>
                        <span className="muted small block">{run.sourceName}</span>
                      </td>
                      <td>
                        <RunStatusBadge status={run.status} />
                      </td>
                      <td>{dateLabel(run.createdAt)}</td>
                      <td>{duration(run.durationMs)}</td>
                      <td>{run.itemsDiscovered}</td>
                      <td>{run.itemsInserted}</td>
                      <td>{run.itemsUpdated}</td>
                      <td>{run.itemsSkipped}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No hay ejecuciones para estos filtros" />
          )}
          <Pager cursor={f.cursor} next={vm.next} onPage={vm.actions.page} />
        </Panel>
      )}
      {vm.detail && (
        <Modal
          title="Detalle de ejecución"
          description="Estado, tiempos y resultado del procesamiento."
          onClose={vm.actions.close}
        >
          {vm.detail.isPending && <Loading />}
          {vm.detail.error && <ErrorNotice error={vm.detail.error} />}
          {vm.detail.data && (
            <dl className="details">
              <dt>Feed</dt>
              <dd>
                {vm.detail.data.sourceName} · {vm.detail.data.feedName}
              </dd>
              <dt>Estado</dt>
              <dd>
                <RunStatusBadge status={vm.detail.data.status} />
              </dd>
              <dt>Tipo</dt>
              <dd>{vm.detail.data.triggerType === "manual" ? "Manual" : "Programada"}</dd>
              <dt>ID</dt>
              <dd className="break">{vm.detail.data.id}</dd>
              <dt>Inicio</dt>
              <dd>{dateLabel(vm.detail.data.startedAt)}</dd>
              <dt>Fin</dt>
              <dd>{dateLabel(vm.detail.data.finishedAt)}</dd>
              <dt>Duración</dt>
              <dd>{duration(vm.detail.data.durationMs)}</dd>
              <dt>Intentos</dt>
              <dd>{vm.detail.data.attempt}</dd>
              <dt>HTTP</dt>
              <dd>{vm.detail.data.httpStatus ?? "—"}</dd>
              <dt>Error</dt>
              <dd>{vm.detail.data.errorMessage ?? vm.detail.data.errorCode ?? "—"}</dd>
            </dl>
          )}
        </Modal>
      )}
    </>
  );
}
