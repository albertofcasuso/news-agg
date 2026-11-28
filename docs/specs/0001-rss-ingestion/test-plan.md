---
id: DOC-036
title: "Plan de pruebas RSS"
type: specs
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-27
---

# Plan de pruebas RSS

Valida parsing y URL con fixtures RSS, RDF y Atom. Comprueba redes especiales, redirecciones sin autorización, XML inseguro, tamaño máximo y mutaciones desde otro origen. En D1 simula duplicación, invalidación de índice, recuperación de publicación, expiración, Retry-After y respuestas 304.

En navegador, verifica el acceso directo, la navegación, la edición y la búsqueda desde el panel. En staging autorizado confirma el acceso a rutas y assets, los eventos reales de cola, las métricas de CPU y el coste de la cadencia elegida. El [checklist](acceptance-criteria.md) es la referencia de cierre.
