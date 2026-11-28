import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { articles, articleFeeds, feeds, sources } from "@news/database";
import type { Article } from "@news/contracts";
import { AppError } from "../../../shared/domain/errors";
import type { Database } from "../../../shared/infrastructure/database";
import { cursor, iso, isoOptional, page } from "../../../shared/application/pagination";
import type { ArticleCriteria } from "../application/service";

type ArticleRow = typeof articles.$inferSelect;
const orderTime = articles.sortAt;
export function articleRepository(db: Database) {
  type Joined = { article: ArticleRow; sourceName: string };
  const query = () =>
    db
      .select({ article: articles, sourceName: sources.name })
      .from(articles)
      .innerJoin(sources, eq(sources.id, articles.sourceId));
  async function enrich(rows: Joined[]): Promise<Article[]> {
    if (!rows.length) return [];
    const links = new Map<string, Article["feeds"]>();
    const ids = rows.map((row) => row.article.id);
    for (let index = 0; index < ids.length; index += 90) {
      const batch = await db
        .select({
          articleId: articleFeeds.articleId,
          id: feeds.id,
          sourceId: feeds.sourceId,
          name: feeds.name,
          sourceName: sources.name,
        })
        .from(articleFeeds)
        .innerJoin(feeds, eq(feeds.id, articleFeeds.feedId))
        .innerJoin(sources, eq(sources.id, feeds.sourceId))
        .where(inArray(articleFeeds.articleId, ids.slice(index, index + 90)))
        .orderBy(sources.name, feeds.name, feeds.id);
      for (const { articleId, ...feed } of batch) {
        if (!links.has(articleId)) links.set(articleId, []);
        links.get(articleId)?.push(feed);
      }
    }
    return rows.map(({ article, sourceName }) => ({
      id: article.id,
      sourceId: article.sourceId,
      sourceName,
      url: article.originalUrl,
      normalizedUrl: article.normalizedUrl,
      title: article.title,
      description: article.description,
      author: article.author,
      imageUrl: article.imageUrl,
      language: article.language,
      categories: article.categories,
      publishedAt: isoOptional(article.publishedAt),
      discoveredAt: iso(article.discoveredAt),
      updatedAt: iso(article.updatedAt),
      feeds: links.get(article.id) ?? [],
    }));
  }
  return {
    async get(id: string) {
      const row = await query().where(eq(articles.id, id)).get();
      if (!row) throw new AppError("NOT_FOUND");
      const [result] = await enrich([row]);
      if (!result) throw new AppError("NOT_FOUND");
      return result;
    },
    async list(input: ArticleCriteria) {
      const key = cursor(input.cursor);
      const match = input.match;
      const provenance: SQL[] = [sql`af.article_id=${articles.id}`];
      if (input.sourceId) provenance.push(sql`f.source_id=${input.sourceId}`);
      if (input.feedId) provenance.push(sql`af.feed_id=${input.feedId}`);
      const ownCategory = sql`EXISTS (SELECT 1 FROM json_each(${articles.categories}) WHERE lower(value)=lower(${input.category ?? ""}))`;
      const linkCondition = and(
        ...provenance,
        input.category
          ? sql`(lower(f.category)=lower(${input.category}) OR ${ownCategory})`
          : undefined,
      );
      const needsFeed = input.sourceId || input.feedId || input.category;
      const rows = await query()
        .where(
          and(
            key ? sql`(${orderTime},${articles.id}) < (${key[0]},${key[1]})` : undefined,
            needsFeed
              ? sql`EXISTS(SELECT 1 FROM article_feeds af JOIN feeds f ON f.id=af.feed_id WHERE ${linkCondition})`
              : undefined,
            input.language ? sql`lower(${articles.language})=lower(${input.language})` : undefined,
            input.publishedFrom !== undefined
              ? sql`${articles.publishedAt}>=${input.publishedFrom}`
              : undefined,
            input.publishedBefore !== undefined
              ? sql`${articles.publishedAt}<${input.publishedBefore}`
              : undefined,
            match
              ? sql`${articles.id} IN (SELECT a.id FROM articles_fts JOIN articles a ON a.rowid=articles_fts.rowid WHERE articles_fts MATCH ${match})`
              : undefined,
          ),
        )
        .orderBy(desc(orderTime), desc(articles.id))
        .limit(input.limit + 1);
      const result = page(rows, input.limit, (row) => [
        row.article.publishedAt ?? row.article.discoveredAt,
        row.article.id,
      ]);
      return { ...result, items: await enrich(result.items) };
    },
  };
}
