---
id: DOC-018
title: "Despliegue"
type: operations
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-27
---

# Despliegue

Prepara un dominio, D1, una cola y una DLQ por entorno. El panel y la API se sirven sin login en el dominio indicado por `PANEL_ORIGIN`. Desde ese dominio, cualquier persona que pueda llegar al panel puede administrarlo. Si habilitas Cloudflare Access, configura en Cloudflare una política que cubra el dominio completo.

Para estimar coste mensual, parte del número de feeds por día según intervalo y añade reintentos, lecturas de informes, escritura de artículos e historial. Consulta los [precios de Workers](https://developers.cloudflare.com/workers/platform/pricing/) y [los de D1](https://developers.cloudflare.com/d1/platform/pricing/). El objetivo de dimensionamiento es Workers Paid.

## Configuración inicial

1. Con autorización, crea D1, la cola principal y la DLQ para cada entorno. Usa dominios, bases y colas separados para staging y producción.
2. Prepara `.env.staging` o `.env.production` a partir de `.env.example`. Ejecuta `pnpm db:migrate:remote staging` o `pnpm db:migrate:remote production` para crear el esquema de la base correspondiente. Ejecuta el mismo comando cuando haya cambios de esquema.
3. Crea los entornos `staging` y `production` en **Settings → Environments** del repositorio de GitHub. En cada uno, añade los secretos `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`, y las variables `PANEL_ORIGIN`, `D1_DATABASE_ID`, `D1_DATABASE_NAME`, `INGESTION_QUEUE_NAME` y `DLQ_NAME`. Otorga al token los permisos sobre Workers, rutas y los recursos habilitados que indica Cloudflare. [Guía de Cloudflare para GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/).

`BLOCKED_FEED_HOSTS` y `HISTORY_RETENTION_DAYS` son opcionales. Usa el primero para excluir otros hosts propios de las descargas. El segundo tiene valor predeterminado `0` y conserva el historial. Para activar la purga de ejecuciones terminadas, indica una ventana autorizada.

## Publicar el proyecto

El workflow **Verify and deploy** verifica cada push y pull request. Un push a `main` publica en producción cuando pasa la verificación. Para publicar en staging, ejecuta ese mismo workflow desde **Actions → Run workflow** y selecciona la rama que quieres validar.

Ambos Workers se definen en [`wrangler.jsonc`](../../wrangler.jsonc). El comando de publicación genera un único `.deploy/<entorno>/wrangler.json` con los valores de GitHub o del archivo `.env.<entorno>`. Compila y valida los dos bundles, publica ingesta y luego publica API y panel. Wrangler selecciona `ingestion` y `api` mediante `--env`. Si la segunda publicación falla, la primera puede haber quedado activa. El workflow se completa con éxito cuando se publican ambas. [Entornos de Wrangler](https://developers.cloudflare.com/workers/wrangler/environments/).

Desde terminal, ejecuta `pnpm deploy:staging --dry-run` para comprobar los bundles con la configuración de staging. Con autorización, `pnpm deploy:staging` o `pnpm deploy:production` publica ambos Workers con el mismo flujo que CI.

Abre el panel y solicita una ejecución con un feed autorizado. Si configuraste una política externa de acceso, comprueba que cubra el panel, sus recursos estáticos y la API. Sigue la ejecución en historial, Workers Logs y Queues. Revisa errores, CPU y filas leídas y escritas.

Ante un problema, suspende el despliegue, conserva los datos y consulta el [runbook](runbooks.md). Para recuperar D1, verifica la ventana de Time Travel y solicita autorización. Evita reescribir migraciones aplicadas.
