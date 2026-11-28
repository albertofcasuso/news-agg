---
id: DOC-030
title: "D1 y migraciones"
type: architecture
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-26
---

# D1 y migraciones

Drizzle es la fuente del esquema. Wrangler aplica SQL versionado, incluidos índices, claves foráneas y el índice FTS5. Las fechas persistidas son milisegundos UTC. El campo generado `sort_at` permite ordenar por fecha de publicación o, si falta, descubrimiento. El DTO conserva por separado las fechas originales.

El índice único sobre `url_hash` contiene la huella de una URL normalizada. La normalización conserva parámetros de identificación y su representación, elimina fragmentos y quita parámetros de seguimiento conocidos. Las relaciones con feeds conservan el identificador externo contextualizado y la última observación. Un identificador externo reutilizado con una URL diferente no fusiona artículos. El primer origen conserva la atribución principal y las otras apariciones se registran como procedencias.

La reclamación de trabajo y la finalización de una descarga usan lotes preparados y atómicos. La previsualización solo lee. Los triggers de FTS5 mantienen el índice al insertar, actualizar o eliminar un artículo. El archivo lógico de una fuente preserva artículos, feeds e historial.
