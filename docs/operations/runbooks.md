---
id: DOC-019
title: "Runbooks"
type: operations
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-26
---

# Runbooks

- **Feed fallido:** revisa estado, run y código. Comprueba autorización del origen y redirecciones. Previsualiza después de verificar el destino. Un 429 exige esperar al límite del proveedor.
- **Trabajo bloqueado:** compara estado, última publicación y expiración de concesiones. Verifica cron y cola. El reconciliador vuelve a publicar trabajos recuperables.
- **DLQ:** correlaciona run y feed con logs. Corrige el origen del fallo y solicita otra ejecución si el feed sigue activo. La manipulación remota de mensajes requiere autorización.
- **Duplicados:** compara la URL original, la normalizada y sus procedencias. Reproduce en un fixture antes de modificar la normalización.
- **Migración fallida:** comprueba la tabla de migraciones y el error. Reproduce en una base local. Identifica la ventana de restauración de D1 y pide autorización antes de operar sobre datos remotos.
