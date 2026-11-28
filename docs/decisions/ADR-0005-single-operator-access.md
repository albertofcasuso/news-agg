---
id: ADR-0005
title: "ADR-0005 · Panel de un solo operador"
type: decisions
status: active
authority: project
visibility: internal
created: 2026-11-27
updated: 2026-11-27
related:
  - ./ADR-0003-access-and-feed-origins.md
  - ../architecture/security.md
---

# ADR-0005 · Panel de un solo operador

El fundador quiere operar el panel directamente y aplazar la gestión de usuarios y login. La app admite un operador único y registra los cambios de orígenes con una etiqueta fija. Staging y producción aceptan solicitudes en `PANEL_ORIGIN` y el desarrollo se limita a loopback.

Se retiró la verificación de tokens de Access prevista en [ADR-0003](ADR-0003-access-and-feed-origins.md). Si el fundador restringe el dominio con Access, configura esa política en Cloudflare. Cualquier persona con acceso al dominio puede administrar el panel. Revisar esta decisión cuando se necesiten operadores distintos o atribución individual.
