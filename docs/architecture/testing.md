---
id: DOC-032
title: "Estrategia de pruebas"
type: architecture
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-27
---

# Estrategia de pruebas

`pnpm test:unit` prueba el parser, reglas sin red y flujos con React Testing Library. `pnpm test:integration` ejecuta Vitest en Workers local con D1 migrado y comprueba el acceso directo al panel y los límites de origen. Las descargas y publicaciones se simulan para poder reproducir errores.

Usa relojes inyectados, XML mínimo y URLs de fixture. Reproduce fallos de publicación, redelivery o revocación mediante los entrypoints. Comprueba filas, errores, estados y métricas de dominio. `pnpm verify` consolida la matriz de CI y hace bundles de Wrangler en dry-run.
