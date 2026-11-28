---
id: DOC-034
title: "Criterios de aceptación"
type: specs
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-27
---

# Criterios de aceptación

- Un operador autoriza un dominio, configura una fuente con dos feeds y previsualiza contenido normalizado.
- Cron y acción manual producen trabajos recuperables. El consumidor guarda métricas, deduplica entradas y deja la siguiente fecha.
- Dos feeds con un mismo artículo producen una pieza y dos procedencias. Una respuesta 304 conserva los datos. Un feed fallido no bloquea a otros.
- El panel muestra artículos con fecha de publicación real o desconocida, procedencias, filtros, búsqueda e historial detallado.
- El panel y la API se sirven en el origen configurado sin login. Los controles bloquean mutaciones desde otros orígenes y destinos de ingesta inseguros. Los contratos y entradas normales se verifican con fixtures deterministas.
- El repositorio explica su identidad, alcance, arquitectura, operaciones y autoridad. Un agente puede empezar y finalizar desde herramientas locales reproducibles.
