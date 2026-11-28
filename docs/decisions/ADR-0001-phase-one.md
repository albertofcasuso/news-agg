---
id: ADR-0001
title: "ADR-0001 · Arquitectura y límites de fase 1"
type: decisions
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-28
---

# ADR-0001 · Arquitectura y límites de fase 1

La especificación solicita monorepo pnpm, Workers nativos, D1, Queues, Access, FSD/MVVM y módulos verticales. La implementación adopta composición en entrypoints, dominio independiente y contratos separados. Un servidor único con tareas locales simplificaría el desarrollo inicial, pero no cumpliría la plataforma pedida ni ejercitaría entrega repetida.

Se elige D1 batch para reclamación y persistencia y una ejecución pending recuperable, en lugar de depender de una publicación atómica con la base o de introducir otro servicio. Se deduplica por URL normalizada y se mantiene la procedencia. El administrador aprueba dominios HTTPS. La revisión del modelo de DNS sigue siendo necesaria ante cambios en el entorno. [Decisión de autorización de dominios](ADR-0003-access-and-feed-origins.md).
