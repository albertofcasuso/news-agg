---
id: DOC-006
title: "Glosario y modelo"
type: domain
status: active
authority: project
visibility: internal
created: 2026-11-26
updated: 2026-11-26
---

# Glosario y modelo

- **Source** identifica un origen editorial. **Feed** identifica un canal RSS o Atom de una fuente.
- **Article** identifica una pieza externa por su URL normalizada. **ArticleFeed** registra la procedencia de esa pieza en un feed, con identidad externa opcional.
- **IngestionRun** registra una ejecución programada o manual. **FeedOrigin** autoriza un origen HTTPS para descargas.
- **Event** representaría un acontecimiento cubierto por artículos. **Post** sería una publicación comunitaria. **Comment**, **User** y **Member** quedan como vocabulario de fases futuras.

```mermaid
erDiagram
  SOURCE ||--o{ FEED : distributes
  SOURCE ||--o{ ARTICLE : identifies
  FEED_ORIGIN ||--o{ FEED : allows
  FEED ||--o{ INGESTION_RUN : records
  FEED ||--o{ ARTICLE_FEED : contains
  ARTICLE ||--o{ ARTICLE_FEED : appears
```
