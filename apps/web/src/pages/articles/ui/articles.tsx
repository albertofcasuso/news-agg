import { useState } from "react";
import { ExternalLink, Image, Search } from "lucide-react";
import type { Article } from "@news/contracts";
import {
  Button,
  dateLabel,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Pager,
  Panel,
} from "../../../shared/ui";
import { useArticlesViewModel } from "../model/use-articles-view-model";

function ArticleRow({ article }: { article: Article }) {
  const [showImage, setImage] = useState(false);
  return (
    <article className="article-row">
      <div className="article-main">
        <div className="article-source">
          {article.sourceName}
          {article.language && <span> · {article.language}</span>}
        </div>
        <h2>
          <a href={article.url} target="_blank" rel="noopener noreferrer">
            {article.title}
            <ExternalLink size={16} aria-label="Abrir original" />
          </a>
        </h2>
        {article.description && <p>{article.description}</p>}
        <div className="article-dates">
          <span>
            Publicado {article.publishedAt ? dateLabel(article.publishedAt) : "sin fecha"}
          </span>
          <span>Importado {dateLabel(article.discoveredAt)}</span>
        </div>
        <ul className="chips" aria-label="Feeds y categorías">
          {article.feeds.map((feed) => (
            <li key={feed.id}>
              {feed.sourceName === article.sourceName
                ? feed.name
                : feed.sourceName + " · " + feed.name}
            </li>
          ))}
          {article.categories.map((category) => (
            <li key={category}>{category}</li>
          ))}
        </ul>
        {article.imageUrl && !showImage && (
          <Button variant="ghost" onClick={() => setImage(true)}>
            <Image size={16} />
            Cargar imagen externa
          </Button>
        )}
      </div>
      {article.imageUrl && showImage && (
        <img className="article-image" src={article.imageUrl} alt="" referrerPolicy="no-referrer" />
      )}
    </article>
  );
}
export function ArticlesPage() {
  const vm = useArticlesViewModel(),
    f = vm.filters;
  return (
    <>
      <header className="page-header">
        <div>
          <h1>Artículos</h1>
          <p>Busca en los titulares y descripciones de tus fuentes.</p>
        </div>
      </header>
      <Panel>
        <form
          className="filters"
          key={JSON.stringify(f)}
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const value = (key: string) => String(data.get(key) ?? "").trim() || undefined;
            void vm.actions.filter({
              text: value("text"),
              sourceId: value("sourceId"),
              feedId: value("feedId"),
              category: value("category"),
              language: value("language"),
              from: value("from"),
              to: value("to"),
            });
          }}
        >
          <Field label="Buscar artículos">
            <div className="input-icon">
              <Search size={17} />
              <input
                name="text"
                defaultValue={f.text}
                placeholder="Titular o descripción"
                maxLength={120}
              />
            </div>
          </Field>
          <Field label="Fuente">
            <select name="sourceId" defaultValue={f.sourceId ?? ""}>
              <option value="">Todas</option>
              {vm.sources.map((source) => (
                <option value={source.id} key={source.id}>
                  {source.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Feed">
            <select name="feedId" defaultValue={f.feedId ?? ""}>
              <option value="">Todos</option>
              {vm.feeds.map((feed) => (
                <option value={feed.id} key={feed.id}>
                  {feed.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Categoría">
            <input name="category" maxLength={200} defaultValue={f.category} />
          </Field>
          <Field label="Idioma">
            <input name="language" maxLength={35} defaultValue={f.language} placeholder="es" />
          </Field>
          <Field label="Publicado desde">
            <input name="from" type="date" defaultValue={f.from} />
          </Field>
          <Field label="Publicado hasta">
            <input name="to" type="date" defaultValue={f.to} min={f.from} />
          </Field>
          <div className="cluster align-end">
            <Button type="submit" variant="primary">
              Aplicar filtros
            </Button>
            <Button variant="ghost" onClick={vm.actions.reset}>
              Limpiar
            </Button>
          </div>
        </form>
      </Panel>
      {vm.error && <ErrorNotice error={vm.error} onRetry={vm.retry} />}
      {vm.loading && <Loading />}
      {!vm.loading && !vm.error && (
        <Panel className="article-list">
          {vm.articles.length ? (
            vm.articles.map((article) => <ArticleRow article={article} key={article.id} />)
          ) : (
            <Empty
              title="No hay artículos para estos filtros"
              text="Ajusta la búsqueda o sincroniza uno de tus feeds."
            />
          )}
          <Pager cursor={f.cursor} next={vm.next} onPage={vm.actions.page} />
        </Panel>
      )}
    </>
  );
}
