---
id: DOC-031
title: "API del panel y contratos"
type: architecture
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-27
---

# API del panel y contratos

El Worker de API monta tRPC bajo `/api/trpc`. Hono comprueba el origen de entrada, fija las cabeceras y sirve la SPA como fallback de rutas de navegación. La API funciona sin login y registra los cambios de orígenes bajo un operador único. El Worker de cron y colas carece de handler HTTP de aplicación.

El [router principal](../../apps/api/src/trpc/router.ts) registra los grupos de procedimientos. Los routers de cada área están en `apps/api/src/trpc/routers` y delegan en los servicios de `packages/backend`. El cliente web importa el tipo `AppRouter` a través de `@news/api/router`.

| Router        | Interfaz                                                                                              |
| ------------- | ----------------------------------------------------------------------------------------------------- |
| `sources`     | `list`, `getById`, `create`, `update`, `archive`                                                      |
| `feeds`       | `list`, `getById`, `create`, `update`, `archive`, `enable`, `disable`, `validate`, `triggerIngestion` |
| `feedOrigins` | `list`, `approve`, `revoke`                                                                           |
| `articles`    | `list`, `getById`, `search`                                                                           |
| `ingestion`   | `listRuns`, `getRun`, `getStats`                                                                      |

Los esquemas Zod validan entradas y salidas. Las colecciones devuelven `items` y `nextCursor` y mantienen un desempate estable por identificador. El disparo manual devuelve `runId` y `existing`. Los errores esperados devuelven código y correlación. Los errores internos tienen un mensaje público estable. Las mutaciones exigen el mismo origen.
