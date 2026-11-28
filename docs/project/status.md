---
id: DOC-013
title: "Estado del proyecto"
type: project
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-28
---

# Estado del proyecto

## Fase 1 · Implementada y verificada en local

- **RSS-001.** Administración de fuentes, aprobación y revocación de orígenes, configuración y previsualización de feeds.
- **RSS-002.** Cron y sincronización manual, publicación recuperable, consumidor, deduplicación, búsqueda FTS5, estadísticas e historial. El panel dispone de cuatro vistas.
- **DOCS-001.** Base de conocimiento y especificación con 38 documentos enlazados. El manifiesto, misión, principios y visión cooperativa quedan pendientes de revisión por el fundador.
- **HARNESS-001.** Instrucciones raíz y locales, once skills, descubrimiento de contexto, workflows y handoff. [Mapa de contexto](../agents/context-map.md).
- **OPS-001.** Configuración Wrangler compartida y publicación de ambos Workers desde un workflow de GitHub Actions. Pendiente de validar la publicación, CPU y coste con recursos reales de staging.

## Evidencia de verificación

- `pnpm db:migrate:local` aplicó las tres migraciones. `pnpm db:generate` comprobó que el esquema no deja cambios por generar.
- `pnpm verify` pasó con Node 24. Incluyó 38 pruebas unitarias y del panel, 13 de integración, lint, formato, tipos, build y checks de arquitectura, documentación y harness.
- La prueba de integración de tamaño acepta un RSS de 2 MiB exactos y rechaza el mismo cuerpo con un byte adicional. La previsualización local del RSS general de elDiario.es devolvió 107 entradas.
- La integración cubre feeds en subdominios, redirecciones y prevalencia de la regla más específica al revocar un dominio.
- `pnpm dev` arranca ambos Workers en loopback con la D1 local inicializada. El panel y las estadísticas de la base vacía respondieron con HTTP 200. La integración confirma que staging y producción sirven el panel y la API sin credenciales en su dominio configurado y bloquean mutaciones desde otros orígenes.
- `pnpm deploy:staging --dry-run` validó ambos bundles con valores de prueba en un único archivo de despliegue generado.

## Siguiente paso

Con autorización del fundador, preparar los recursos separados de staging y completar OPS-001 según la [guía de despliegue](../operations/deployment.md). Esta implementación no realizó operaciones sobre recursos remotos. Consulta las [limitaciones conocidas](known-issues.md) y el [backlog](backlog.md).
