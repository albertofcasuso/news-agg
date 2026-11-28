# Instrucciones de apps/api

Compón dependencias y adapta Hono a tRPC. Sirve el panel y la API en el origen configurado y comprueba el mismo origen para las mutaciones. Usa DTOs del paquete de contratos y delega en casos de uso.

Registra los procedimientos en `src/trpc/router.ts` y sus módulos en `src/trpc/routers`. Exporta el tipo `AppRouter` mediante `@news/api/router` para el cliente web.

Consulta el [contexto por área](../../docs/agents/context-map.md) y ejecuta las verificaciones de la raíz.
