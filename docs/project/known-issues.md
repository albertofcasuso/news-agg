---
id: DOC-038
title: "Limitaciones y cuestiones abiertas"
type: project
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-27
---

# Limitaciones y cuestiones abiertas

- DNS sobre HTTPS comprueba direcciones anunciadas. Fetch realiza su propia resolución. Aprobar dominios bajo una relación de confianza reduce exposición al rebinding.
- Los feeds deberán usar UTF-8 o ASCII. El parser acepta entradas válidas en documentos estructuralmente bien formados. Documentos rotos o demasiado grandes registran un fallo recuperable mediante configuración del medio.
- Se requiere un entorno remoto autorizado para confirmar la entrega gestionada de colas, los límites efectivos, el consumo y cualquier política externa de acceso configurada.
- El fundador decide nombre, licencia, fuentes iniciales, condiciones de reutilización y las propuestas jurídicas y económicas.
