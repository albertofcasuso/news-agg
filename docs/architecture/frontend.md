---
id: DOC-008
title: "Arquitectura frontend"
type: architecture
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-26
---

# Arquitectura frontend

Dependencias descendentes `app → pages → widgets → features → entities → shared`. Cada slice publica su interfaz mediante `index.ts`. Usa las APIs públicas de otros slices.

Queries y mutaciones viven en `api` y controlan caché e invalidación. State representa filtros de URL y estado local. Actions orquesta interacción, mensajes y navegación a partir de operaciones inyectadas. ViewModel compone esos hooks y prepara props. View representa datos y desencadena acciones.

Por ejemplo, en Artículos la Query solicita el cursor y los filtros, State lee los parámetros de la URL, Actions cambia los filtros o la página y ViewModel expone el resultado y sus estados. Evita sincronizar una copia de filtros con efectos y traer tRPC directamente a la vista.

## Ejemplo de extensión

En Fuentes, el slice de gestión aporta las mutaciones de alta, edición y sincronización. Su capa API invalida consultas de fuentes, feeds, artículos y estadísticas. El estado de la página controla selección, diálogo y previsualización. Actions valida el formulario y utiliza la mutación inyectada, traduce el resultado en feedback y cierra el diálogo solo tras guardar. El ViewModel reúne estado y acciones y la vista utiliza sus props.

## Estado y navegación

Los parámetros de filtros que deben persistir se validan en el router. Un cambio de filtro elimina el cursor anterior. TanStack Query es la caché de datos remotos. Los formularios sencillos usan controles HTML con validación y mensajes accesibles. Los componentes compartidos se gestionan como código local de shadcn/ui.

## Antipatrones comprobables

Evita importar una página desde una feature, importar otro slice por una ruta interna, usar tRPC en un componente visual y duplicar datos remotos con estado local. Comprueba las dependencias con `pnpm architecture:check` y el comportamiento con pruebas React Testing Library.
