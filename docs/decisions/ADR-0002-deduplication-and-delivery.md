---
id: ADR-0002
title: "ADR-0002 · Identidad de artículos y entrega repetida"
type: decisions
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-26
related:
  - ./ADR-0001-phase-one.md
---

# ADR-0002 · Identidad de artículos y entrega repetida

El mismo enlace puede aparecer en varias portadas y un mensaje puede entregarse varias veces. La clave de un GUID depende del feed. Un consumidor puede detenerse entre reclamar un trabajo y publicarlo.

Se usa la URL normalizada como identidad global y se conserva la original. Los GUID y Atom IDs se registran en la relación de procedencia. Se descartó la deduplicación por titular o GUID global por el riesgo de mezclar artículos. Se usa un registro pending recuperable en D1 y un token por intento. Se prefirió reutilizar la tabla de ejecuciones frente a mantener una cola durable adicional.

La transacción D1 asegura coherencia de campos, procedencias y terminales. Las apariciones con URLs realmente distintas quedan separadas. Los tiempos de cron y concesión introducen latencia máxima de recuperación. Revisar si crece el volumen, si el retrabajo consume el presupuesto o si una fase posterior necesita agrupación editorial.
