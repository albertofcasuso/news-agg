---
id: DOC-012
title: "Especificación de agregación RSS"
type: specs
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-28
---

# Especificación de agregación RSS

El administrador crea una fuente, aprueba el dominio HTTPS y configura uno o varios feeds. La autorización incluye los subdominios y prevalece la regla del dominio más específico. Puede previsualizar, editar, activar, desactivar, archivar y solicitar una sincronización manual. Cron selecciona feeds activos y el consumidor normaliza RSS 2.0, RDF y Atom, deduplica y registra las procedencias.

La previsualización y la ingesta aceptan hasta 2 MiB por descarga, 250 entradas por feed y 32 niveles de anidación XML.

El panel muestra estado, artículos, estadísticas e historial. La búsqueda acepta texto, fuente, feed, categoría, idioma y fecha de publicación. Los resultados usan paginación estable. Archivar conserva historial y artículos. La fecha desconocida se almacena como nula.

Criterio principal: desde un feed de prueba hasta un artículo consultable, pasando por una ejecución registrada. Repetir con otro feed, con 304 y con una entrega duplicada. Verificar recuperación, rechazos de seguridad y comprobaciones del harness. [Flujo](../../architecture/ingestion-flow.md) · [Modelo](../../domain/glossary.md) · [Seguridad](../../architecture/security.md).
