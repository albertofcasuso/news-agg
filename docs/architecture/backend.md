---
id: DOC-009
title: "Arquitectura backend"
type: architecture
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-27
---

# Arquitectura backend

Sources, Articles e Ingestion son módulos verticales. Domain define reglas, tipos y puertos. Application ejecuta casos de uso. Infrastructure implementa puertos con D1, Fetch y Queues. Los Workers componen las dependencias. La presentación HTTP vive junto a los [routers tRPC de la API](api.md).

Una sincronización manual entra por el router, delega en el caso de uso compartido con Cron y persiste una ejecución antes de publicarla. El consumidor reconstruye el contexto a partir de sus identificadores. Los contratos Zod definen la frontera pública y los esquemas Drizzle describen persistencia. Un módulo importa la API pública de otro.
