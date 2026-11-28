---
id: DOC-011
title: "Modelo de amenazas"
type: architecture
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-28
---

# Modelo de amenazas

El panel y la API funcionan sin login y asumen un único operador. En desarrollo, el acceso es directo por HTTP en loopback. Staging y producción se sirven en el origen configurado. Las mutaciones exigen el mismo origen en todos los entornos. Cualquier persona que pueda llegar al origen puede administrar el panel. Si el operador activa Cloudflare Access, la restricción se aplica externamente a todo el dominio. [Decisión de acceso](../decisions/ADR-0005-single-operator-access.md).

Las descargas exigen que el dominio HTTPS o uno de sus padres esté autorizado. Se aplica el registro más específico, con precedencia para una revocación concreta frente a permisos heredados. Cada salto de una redirección se comprueba contra la lista de dominios autorizados, la lista de hosts bloqueados y el DNS público. La prevalidación DNS no puede fijar la resolución posterior de Fetch. Autorizar un dominio implica confiar en sus subdominios y el rebinding sigue siendo un riesgo residual.

El XML y el HTML son datos no confiables. Las descripciones se almacenan como texto, las imágenes se cargan tras una acción explícita y no se registra el cuerpo del feed, credenciales o tokens.
