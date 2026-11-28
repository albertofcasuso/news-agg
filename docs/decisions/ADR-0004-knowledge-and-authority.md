---
id: ADR-0004
title: "ADR-0004 · Conocimiento versionado y autoridad"
type: decisions
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-26
related:
  - ./ADR-0001-phase-one.md
---

# ADR-0004 · Conocimiento versionado y autoridad

Una sola persona mantiene el proyecto y puede trabajar con agentes distintos. Se eligen documentos Markdown versionados, instrucciones locales y contexto progresivo con manifiesto explícito. Se descartó una wiki externa exclusiva y cargar toda la documentación en cada sesión por el coste de sincronización y descubrimiento.

La autoridad estratégica del fundador está en la matriz de permisos. Los RFC y borradores fundacionales quedan pendientes de ratificación. El conocimiento técnico delegado se actualiza junto al código y se enlaza desde el índice. Los checks reducen enlaces rotos y estados indeterminados, y se complementan con revisión humana. Revisar esta estrategia al incorporar colaboradores habituales o publicar documentación.
