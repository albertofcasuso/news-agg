import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Link,
  Outlet,
} from "@tanstack/react-router";
import { Activity, LayoutDashboard, Newspaper, Rss } from "lucide-react";
import { DashboardPage } from "../pages/dashboard";
import { searchSchema } from "../shared/model";

const nav = [
  { to: "/", title: "Resumen", icon: LayoutDashboard },
  { to: "/fuentes", title: "Fuentes", icon: Rss },
  { to: "/articulos", title: "Artículos", icon: Newspaper },
  { to: "/historial", title: "Historial", icon: Activity },
] as const;
function Shell() {
  return (
    <div className="shell">
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <aside className="sidebar">
        <Link to="/" className="brand">
          <div className="brand-icon">
            <Rss size={20} />
          </div>
          <div>Agregador RSS</div>
        </Link>
        <nav aria-label="Navegación principal">
          {nav.map(({ to, title, icon: Icon }) => (
            <Link
              to={to}
              key={to}
              className="nav-link"
              activeOptions={{ exact: true, includeSearch: false }}
              activeProps={{ className: "nav-link active" }}
            >
              <Icon size={18} />
              <span>{title}</span>
            </Link>
          ))}
        </nav>
      </aside>
      <main id="contenido" tabIndex={-1} className="main">
        <Outlet />
      </main>
    </div>
  );
}
const root = createRootRoute({
  component: Shell,
  notFoundComponent: () => (
    <div>
      <h1>Página no encontrada</h1>
      <Link to="/">Volver al resumen</Link>
    </div>
  ),
});
const validateSearch = (input: Record<string, unknown>) => searchSchema.parse(input);
const routeTree = root.addChildren([
  createRoute({ getParentRoute: () => root, path: "/", component: DashboardPage }),
  createRoute({
    getParentRoute: () => root,
    path: "/fuentes",
    validateSearch,
    component: lazyRouteComponent(() => import("../pages/sources"), "SourcesPage"),
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/articulos",
    validateSearch,
    component: lazyRouteComponent(() => import("../pages/articles"), "ArticlesPage"),
  }),
  createRoute({
    getParentRoute: () => root,
    path: "/historial",
    validateSearch,
    component: lazyRouteComponent(
      () => import("../pages/ingestion-history"),
      "IngestionHistoryPage",
    ),
  }),
]);
export function createPanelRouter(history?: ReturnType<typeof createMemoryHistory>) {
  return createRouter({ routeTree, history });
}
export const router = createPanelRouter();
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
