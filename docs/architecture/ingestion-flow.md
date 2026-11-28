---
id: DOC-010
title: "Flujo de ingesta"
type: architecture
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-26
---

# Flujo de ingesta

```mermaid
flowchart LR
  A[Cron o acción manual] --> B[Reclamar feed y registrar ejecución D1]
  B --> C[Publicar run ID en Queue]
  C --> D[Reclamar intento]
  D --> E[Descarga, validación y parsing]
  E --> F[Batch D1 y siguiente sincronización]
```

La ejecución persistida permite volver a publicar el mismo trabajo. Los intentos usan un token propio. El lote de persistencia comprueba que ese token siga activo y que la fuente y el feed sigan disponibles. Errores transitorios aplican reintentos y pausa. Los errores definitivos se registran con un código y se programa una comprobación posterior.
