import { Link } from "@tanstack/react-router";
import { Archive, Globe2, History, Pencil, Plus, RefreshCw, Rss } from "lucide-react";
import type { Feed } from "@news/contracts";
import {
  Button,
  dateLabel,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Pager,
  Panel,
  Status,
} from "../../../shared/ui";
import { useSourcesViewModel } from "../model/use-sources-view-model";
import { SourcesDialog } from "./editors";

function FeedStatus({ feed }: { feed: Feed }) {
  if (feed.archivedAt) return <Status label="Archivado" />;
  if (!feed.enabled) return <Status label="Desactivado" />;
  if (!feed.originApproved) return <Status tone="orange" label="Origen revocado" />;
  if (feed.consecutiveFailures) return <Status tone="red" label="Con fallos" />;
  return <Status tone="green" label="Activo" />;
}
export function SourcesPage() {
  const vm = useSourcesViewModel(),
    { state, actions, sources, feeds } = vm;
  return (
    <>
      <header className="page-header">
        <div>
          <h1>Fuentes y feeds</h1>
          <p>Configura los medios que quieres seguir y supervisa sus canales.</p>
        </div>
        <div className="cluster">
          <Button onClick={() => state.open({ kind: "origins" })}>
            <Globe2 size={16} />
            Orígenes
          </Button>
          <Button variant="primary" onClick={() => state.open({ kind: "source" })}>
            <Plus size={17} />
            Nueva fuente
          </Button>
        </div>
      </header>
      {state.feedback && !state.dialog && (
        <div role="status" className="message">
          {state.feedback}
        </div>
      )}
      {!!state.failure && !state.dialog && <ErrorNotice error={state.failure} />}
      <Panel className="sources-panel">
        <div className="section-title between">
          <h2>Fuentes</h2>
          <Button variant="ghost" onClick={actions.toggleArchived}>
            <Archive size={16} />
            {state.values.archived ? "Ver activas" : "Ver archivadas"}
          </Button>
        </div>
        {sources.isPending && <Loading />}
        {sources.error && <ErrorNotice error={sources.error} onRetry={sources.refetch} />}
        {sources.data &&
          (sources.data.items.length ? (
            <ul className="rows">
              {sources.data.items.map((source) => (
                <li key={source.id}>
                  <div className="min-width">
                    <strong>{source.name}</strong>
                    {source.description && <div className="muted small">{source.description}</div>}
                    {source.websiteUrl && (
                      <a
                        className="muted small break"
                        href={source.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {source.websiteUrl}
                      </a>
                    )}
                  </div>
                  <div className="cluster">
                    <Button variant="ghost" onClick={() => actions.sourceFilter(source.id)}>
                      <Rss size={16} />
                      Ver feeds
                    </Button>
                    {!source.archivedAt && (
                      <>
                        <Button
                          variant="ghost"
                          aria-label={"Editar " + source.name}
                          onClick={() => state.open({ kind: "source", source })}
                        >
                          <Pencil size={16} />
                        </Button>
                        <Button
                          variant="ghost"
                          aria-label={"Archivar " + source.name}
                          onClick={() =>
                            state.open({
                              kind: "confirm",
                              action: "archiveSource",
                              target: source.id,
                              label: source.name,
                            })
                          }
                        >
                          <Archive size={16} />
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty
              title={state.values.archived ? "Sin fuentes archivadas" : "Todavía no hay fuentes"}
              text={
                state.values.archived
                  ? undefined
                  : "Crea tu primera fuente para empezar a agregar feeds."
              }
            />
          ))}
        <Pager
          cursor={state.values.cursor}
          next={sources.data?.nextCursor}
          onPage={actions.pageSources}
        />
      </Panel>
      <Panel>
        <div className="section-title between">
          <div className="cluster">
            <Rss size={18} />
            <h2>Feeds</h2>
          </div>
          <Button
            variant="primary"
            disabled={!!state.values.archived || !vm.choices.length}
            onClick={() => state.open({ kind: "feed" })}
          >
            <Plus size={17} />
            Nuevo feed
          </Button>
        </div>
        <div className="section-filter">
          <Field label="Filtrar por fuente">
            <select
              value={state.values.sourceId ?? ""}
              onChange={(e) => actions.sourceFilter(e.target.value || undefined)}
            >
              <option value="">Todas</option>
              {state.values.sourceId &&
                !vm.choices.some((source) => source.id === state.values.sourceId) && (
                  <option value={state.values.sourceId}>Fuente seleccionada</option>
                )}
              {vm.choices.map((source) => (
                <option value={source.id} key={source.id}>
                  {source.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {feeds.isPending && <Loading />}
        {feeds.error && <ErrorNotice error={feeds.error} onRetry={feeds.refetch} />}
        {feeds.data &&
          (feeds.data.items.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Feed</th>
                    <th>Estado</th>
                    <th>Última sincronización</th>
                    <th>Próxima sincronización</th>
                    <th>Fallos</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {feeds.data.items.map((feed) => (
                    <tr key={feed.id}>
                      <td>
                        <strong>{feed.name}</strong>
                        <span className="muted small block">
                          {feed.sourceName}
                          {feed.category ? " · " + feed.category : ""}
                        </span>
                        <span className="muted small block break feed-url">{feed.feedUrl}</span>
                      </td>
                      <td>
                        <FeedStatus feed={feed} />
                      </td>
                      <td>{dateLabel(feed.lastSuccessfulFetchAt)}</td>
                      <td>
                        {feed.enabled && feed.originApproved && !feed.archivedAt
                          ? dateLabel(feed.nextFetchAt)
                          : "—"}
                      </td>
                      <td>
                        {feed.consecutiveFailures}
                        {feed.lastError && (
                          <span className="muted small block">{feed.lastError}</span>
                        )}
                      </td>
                      <td>
                        <div className="cluster feed-actions">
                          {!feed.archivedAt && (
                            <>
                              <Button
                                variant="ghost"
                                title="Editar"
                                aria-label={"Editar " + feed.name}
                                onClick={() => state.open({ kind: "feed", feed })}
                              >
                                <Pencil size={16} />
                              </Button>
                              <Button
                                variant="ghost"
                                title="Sincronizar"
                                aria-label={"Sincronizar " + feed.name}
                                disabled={vm.busy || !feed.enabled || !feed.originApproved}
                                onClick={() => actions.syncFeed(feed.id)}
                              >
                                <RefreshCw size={16} />
                              </Button>
                              <Button
                                variant="ghost"
                                title="Archivar"
                                aria-label={"Archivar " + feed.name}
                                onClick={() =>
                                  state.open({
                                    kind: "confirm",
                                    action: "archiveFeed",
                                    target: feed.id,
                                    label: feed.name,
                                  })
                                }
                              >
                                <Archive size={16} />
                              </Button>
                              <Button
                                variant="ghost"
                                disabled={vm.busy || (!feed.enabled && !feed.originApproved)}
                                onClick={() => actions.toggleFeed(feed)}
                              >
                                {feed.enabled ? "Desactivar" : "Activar"}
                              </Button>
                            </>
                          )}
                          <Link
                            to="/historial"
                            search={{ feedId: feed.id }}
                            className="button button-ghost"
                            aria-label={"Historial de " + feed.name}
                            title="Historial"
                          >
                            <History size={16} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No hay feeds para esta selección" />
          ))}
        <Pager cursor={state.feedCursor} next={feeds.data?.nextCursor} onPage={actions.pageFeeds} />
      </Panel>
      <SourcesDialog vm={vm} />
    </>
  );
}
