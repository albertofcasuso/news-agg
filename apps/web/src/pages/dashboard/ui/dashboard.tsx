import { Link } from "@tanstack/react-router";
import { Activity, ArrowRight, CircleAlert, Newspaper, Radio, Rss, Timer } from "lucide-react";
import { RunStatusBadge } from "../../../entities/ingestion-run";
import {
  dateLabel,
  Empty,
  ErrorNotice,
  Loading,
  numberLabel,
  Panel,
  Status,
} from "../../../shared/ui";
import { useDashboardViewModel } from "../model/use-dashboard-view-model";

export function DashboardPage() {
  const vm = useDashboardViewModel();
  const stats = vm.stats;
  return (
    <>
      <header className="page-header">
        <div>
          <h1>Resumen</h1>
          <p>Estado de las fuentes, artículos y sincronizaciones.</p>
        </div>
        <Link className="button button-secondary" to="/historial">
          Ver historial
          <ArrowRight size={16} />
        </Link>
      </header>
      {vm.error && <ErrorNotice error={vm.error} onRetry={vm.retry} />}
      {vm.loading && <Loading />}
      {stats && (
        <>
          <div className="metrics">
            {(
              [
                ["Fuentes activas", stats.activeSources, Radio],
                ["Feeds activos", stats.activeFeeds, Rss],
                ["Feeds con fallos", stats.failingFeeds, CircleAlert],
                ["Importados hoy", stats.articlesToday, Timer],
                ["Total de artículos", stats.totalArticles, Newspaper],
              ] as const
            ).map(([label, count, Icon]) => (
              <Panel className="metric" key={label}>
                <div className="metric-title">
                  <Icon size={17} />
                  {label}
                </div>
                <strong>{numberLabel(count)}</strong>
              </Panel>
            ))}
          </div>
          <div className="dashboard-grid">
            <Panel>
              <div className="section-title">
                <Activity size={19} />
                <h2>Últimas ejecuciones</h2>
              </div>
              {!stats.recentRuns.length ? (
                <Empty
                  title="Todavía no hay ejecuciones"
                  text="Añade un feed para iniciar la primera sincronización."
                />
              ) : (
                <ul className="rows">
                  {stats.recentRuns.map((run) => (
                    <li key={run.id}>
                      <div>
                        <Link to="/historial" search={{ feedId: run.feedId }}>
                          {run.feedName}
                        </Link>
                        <div className="muted small">
                          {run.sourceName} · {dateLabel(run.createdAt)}
                        </div>
                      </div>
                      <RunStatusBadge status={run.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <div className="stack">
              <Panel>
                <div className="section-title">
                  <Rss size={18} />
                  <h2>Feeds con fallos</h2>
                </div>
                {stats.problemFeeds.length ? (
                  <ul className="rows">
                    {stats.problemFeeds.map((feed) => (
                      <li key={feed.id}>
                        <div>
                          <Link to="/fuentes" search={{ sourceId: feed.sourceId }}>
                            {feed.name}
                          </Link>
                          <div className="muted small">{feed.lastError}</div>
                        </div>
                        <Status tone="orange" label={String(feed.consecutiveFailures)} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty title="Sin fallos consecutivos" />
                )}
              </Panel>
              <Panel>
                <div className="section-title">
                  <CircleAlert size={18} />
                  <h2>Errores recientes</h2>
                </div>
                {stats.recentErrors.length ? (
                  <ul className="rows">
                    {stats.recentErrors.map((run) => (
                      <li key={run.id}>
                        <div>
                          <strong>{run.feedName}</strong>
                          <div className="muted small">{run.errorMessage ?? run.errorCode}</div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty title="Sin errores registrados" />
                )}
              </Panel>
            </div>
          </div>
        </>
      )}
    </>
  );
}
