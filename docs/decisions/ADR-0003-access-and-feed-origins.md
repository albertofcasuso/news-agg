---
id: ADR-0003
title: "ADR-0003 · Acceso y origen de descargas"
type: decisions
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-28
related:
  - ./ADR-0001-phase-one.md
  - ./ADR-0005-single-operator-access.md
---

# ADR-0003 · Acceso y origen de descargas

La decisión vigente para el acceso al panel está en [ADR-0005](ADR-0005-single-operator-access.md).

El panel de una persona necesita acceso privado y alta de medios sin redespliegue. La API y los assets comparten un dominio de Access y el Worker valida la identidad y audiencia. Se eligió Access frente a sesiones propias para evitar almacenar cuentas y contraseñas de producción.

El administrador aprueba o revoca dominios HTTPS en el panel. El permiso incluye sus subdominios y prevalece el registro más específico, incluida una revocación explícita. El guardado de feeds, la previsualización, las redirecciones y la ingesta consultan la misma regla. Cada destino de descarga pasa su propia comprobación de DNS público.

El parser y los límites son comunes a previsualización y consumo. Se conserva el riesgo residual de resolución separada entre DoH y Fetch. Revisar el control de salida antes de abrir la administración a terceros o aceptar destinos añadidos por usuarios.
