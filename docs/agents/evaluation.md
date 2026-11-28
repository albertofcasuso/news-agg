---
id: DOC-033
title: "Evaluación del harness"
type: agents
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-26
---

# Evaluación del harness

| Escenario            | Resultado esperado                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------ |
| Incorporación        | Desde AGENTS.md, un agente identifica propósito, fase, autoridad y comandos sin consultar chats. |
| Cambio frontend      | El contexto frontend guía a Queries, State, Actions, ViewModel, vista y test.                    |
| Cambio backend       | El contexto backend lleva al caso de uso, puerto, adaptador y contrato de ruta.                  |
| Feed fallido         | El runbook guía desde identificadores al fixture y al test de regresión.                         |
| Retomar trabajo      | El handoff permite reproducir el último resultado y ejecutar la próxima acción.                  |
| Petición estratégica | La matriz de autoridad dirige cambios de identidad, coste o uso remoto al fundador.              |
| Cierre               | Se ejecutan los checks apropiados y se registran resultados y limitaciones verificables.         |

Ejecuta `pnpm harness:check` y `pnpm context -- ingestion`. Cambia de área según el escenario. Los escenarios de comportamiento permiten probar el harness con distintos colaboradores sin depender de un modelo concreto.
