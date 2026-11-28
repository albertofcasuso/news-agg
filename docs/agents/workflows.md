---
id: DOC-014
title: "Workflows de agentes"
type: agents
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-26
---

# Workflows de agentes

## Planificación e implementación

Lee estado y contexto del área. Inspecciona contratos, tests y cambios existentes. Un cambio significativo está listo cuando tiene alcance, criterios, dependencias y decisiones estratégicas resueltas. Divide el trabajo en cambios verificables. Implementa en las capas propietarias y actualiza la documentación en el mismo cambio.

## Revisión y diagnóstico

Verifica el diff, permisos, invariantes y cobertura. Para un feed fallido correlaciona run, feed y código de error. Reduce la respuesta a un fixture sin secretos y añade una regresión. Para una migración prueba instalación limpia y revisa recuperación y pérdida de datos.

## Cierre

Una tarea termina cuando satisface aceptación, pasa los checks aplicables y refleja el estado real. Registra comandos, resultado, limitaciones y ADR. Si queda trabajo, crea un [handoff](handoff.md).
