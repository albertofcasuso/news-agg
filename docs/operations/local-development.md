---
id: DOC-017
title: "Desarrollo local"
type: operations
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-27
---

# Desarrollo local

Instala Node 24 y la versión de pnpm indicada en el manifiesto. Desde la raíz:

```sh
pnpm install --frozen-lockfile
pnpm db:migrate:local
pnpm dev
```

Abre `http://127.0.0.1:8787`. El acceso local es directo y se limita a loopback. `pnpm dev` genera las entradas para ambos Workers a partir de [`wrangler.jsonc`](../../wrangler.jsonc). Wrangler los arranca con la misma cola y la misma D1, cuyo estado local se guarda en `.wrangler/state` en la raíz. Vuelve a ejecutar `pnpm dev` al cambiar los assets web.

El panel se inicia vacío. En Fuentes, autoriza primero el origen HTTPS, crea una fuente y un feed, previsualiza y solicita una sincronización para comprobar el historial. Las pruebas de CI usan fixtures y transporte simulado.

`pnpm verify` reproduce CI. `pnpm db:generate` genera SQL para revisión y `pnpm db:migrate:local` lo prueba contra D1 local.
