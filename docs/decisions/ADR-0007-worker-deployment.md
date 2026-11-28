---
id: ADR-0007
title: "ADR-0007 · Configuración y publicación de los Workers"
type: decisions
status: active
authority: project
visibility: internal
created: 2026-11-27
updated: 2026-11-27
related:
  - ./ADR-0001-phase-one.md
  - ../operations/deployment.md
---

# ADR-0007 · Configuración y publicación de los Workers

El panel y la API se sirven desde un Worker. El cron y el consumo de colas se ejecutan en otro. Ambos se definen en el `wrangler.jsonc` de la raíz mediante los entornos nombrados `api` e `ingestion` de Wrangler. Staging y producción aportan sus valores de infraestructura a esa configuración al publicar.

GitHub Actions publica el proyecto en un único workflow. El comando comprueba ambos bundles antes de publicar ingesta y luego API. Cloudflare registra cada Worker por separado y los dos cambios pueden activarse en momentos distintos. [Entornos de Wrangler](https://developers.cloudflare.com/workers/wrangler/environments/).
