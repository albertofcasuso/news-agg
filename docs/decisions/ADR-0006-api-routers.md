---
id: ADR-0006
title: "ADR-0006 · Routers en el Worker de API"
type: decisions
status: active
authority: project
visibility: internal
created: 2026-11-27
updated: 2026-11-27
related:
  - ./ADR-0001-phase-one.md
  - ../architecture/api.md
---

# ADR-0006 · Routers en el Worker de API

La API es el único consumidor de los routers tRPC. Ubicarlos junto al servidor Hono permite encontrar el punto de entrada y sus procedimientos en la misma aplicación. La web conserva la exportación de tipos de la API.

Se eligió centralizar la presentación HTTP en `apps/api`. Los casos de uso, los errores de dominio y el acceso a D1 siguen en `packages/backend` para que ambos Workers puedan utilizarlos. El contrato HTTP y los nombres de los procedimientos conservan su forma.
