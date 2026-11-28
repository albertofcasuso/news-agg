import { SaxesParser } from "saxes";
import { parseFragment } from "parse5";
import { webUrl } from "./urls";

export const feedBounds = { bytes: 2 * 1024 * 1024, entries: 250, depth: 32 };

export interface NormalizedFeedItem {
  externalId?: string;
  url: string;
  title: string;
  description?: string;
  author?: string;
  imageUrl?: string;
  publishedAt?: Date;
  language?: string;
  categories: string[];
}
export interface NormalizedFeed {
  format: "rss" | "rdf" | "atom";
  title?: string;
  items: NormalizedFeedItem[];
  count: number;
  skipped: number;
}
export class FeedParseError extends Error {
  constructor(
    public readonly code:
      "INVALID_XML" | "UNSUPPORTED_FEED" | "FEED_LIMIT" | "UNSUPPORTED_ENCODING",
  ) {
    super(code);
  }
}

const ignored = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "template",
  "svg",
  "math",
  "noscript",
]);
const blocks = new Set([
  "p",
  "div",
  "br",
  "li",
  "section",
  "article",
  "blockquote",
  "h1",
  "h2",
  "h3",
]);

function plainText(value: string, limit: number): string {
  const fragment = parseFragment(value.slice(0, 16384));
  const pending = [...fragment.childNodes].reverse();
  const parts: string[] = [];
  while (pending.length) {
    const child = pending.pop();
    if (!child) break;
    if ("value" in child) parts.push(child.value);
    if ("tagName" in child && !ignored.has(child.tagName)) {
      if (blocks.has(child.tagName)) parts.push(" ");
      pending.push(...[...child.childNodes].reverse());
    }
  }
  return parts.join("").replace(/\s+/gu, " ").trim().slice(0, limit);
}

interface Field {
  name: string;
  text: string;
  base: string;
  language?: string;
}
interface Entry {
  depth: number;
  language?: string;
  fields: Map<string, Field>;
  categories: string[];
  link?: string;
  image?: string;
  guidPermalink?: boolean;
}
const namespace = {
  atom: "http://www.w3.org/2005/Atom",
  rdf: "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
  media: "http://search.yahoo.com/mrss/",
  dc: "http://purl.org/dc/elements/1.1/",
  xml: "http://www.w3.org/XML/1998/namespace",
};

function itemFrom(entry: Entry): NormalizedFeedItem | undefined {
  const field = (...keys: string[]) =>
    keys.map((key) => entry.fields.get(key)).find((value) => value?.text.trim());
  const link = field("link");
  const guid = field("guid");
  const url =
    (link && webUrl(link.text, link.base)?.href) ??
    entry.link ??
    (guid && entry.guidPermalink !== false && /^https?:\/\//i.test(guid.text.trim())
      ? webUrl(guid.text)?.href
      : undefined);
  const title = plainText(field("title")?.text ?? "", 500);
  if (!url || !title) return;
  const dateText = field("published", "pubdate", "dc:date", "date")?.text.trim();
  const timestamp =
    dateText && /(?:[zZ]|[+-]\d{2}:?\d{2}|GMT|UTC|[A-Z]{3}|\d{4}-\d{2}-\d{2})$/.test(dateText)
      ? Date.parse(dateText)
      : NaN;
  const item: NormalizedFeedItem = {
    title,
    url,
    categories: [
      ...new Set(entry.categories.map((value) => plainText(value, 100)).filter(Boolean)),
    ].slice(0, 20),
    description:
      plainText(field("description", "summary", "content", "encoded")?.text ?? "", 2000) ||
      undefined,
    author: plainText(field("author", "dc:creator", "creator")?.text ?? "", 200) || undefined,
    externalId: field("id", "guid")?.text.trim().slice(0, 512),
    imageUrl: entry.image,
    language: entry.language || field("dc:language", "language")?.text.trim().slice(0, 35),
    publishedAt: Number.isFinite(timestamp) ? new Date(timestamp) : undefined,
  };
  return item;
}

export function parseFeed(input: string | Uint8Array, base: string): NormalizedFeed {
  if (typeof input !== "string" && input.byteLength > feedBounds.bytes)
    throw new FeedParseError("FEED_LIMIT");
  let xml: string;
  try {
    xml =
      typeof input === "string" ? input : new TextDecoder("utf-8", { fatal: true }).decode(input);
  } catch {
    throw new FeedParseError("UNSUPPORTED_ENCODING");
  }
  if (
    xml.length > feedBounds.bytes ||
    (typeof input === "string" && new TextEncoder().encode(xml).byteLength > feedBounds.bytes)
  )
    throw new FeedParseError("FEED_LIMIT");
  const declared = xml.match(/^\s*<\?xml\b[^?]*\bencoding\s*=\s*["']([^"']+)/i)?.[1];
  if (declared && !/^(utf-8|us-ascii)$/i.test(declared))
    throw new FeedParseError("UNSUPPORTED_ENCODING");
  const stack: Field[] = [];
  const items: NormalizedFeedItem[] = [];
  let format: NormalizedFeed["format"] | undefined;
  let title: string | undefined;
  let language: string | undefined;
  let entry: Entry | undefined;
  let count = 0;
  const parser = new SaxesParser({ xmlns: true });
  parser.on("error", () => {
    throw new FeedParseError("INVALID_XML");
  });
  parser.on("doctype", () => {
    throw new FeedParseError("INVALID_XML");
  });
  parser.on("opentag", (tag) => {
    const local = tag.local.toLowerCase();
    const parent = stack.at(-1);
    const attr = (key: string) => tag.attributes[key]?.value;
    if (!parent) {
      if (local === "rss" && !tag.uri) format = "rss";
      if (local === "rdf" && tag.uri === namespace.rdf) format = "rdf";
      if (local === "feed" && tag.uri === namespace.atom) format = "atom";
      if (!format) throw new FeedParseError("UNSUPPORTED_FEED");
    }
    const context: Field = {
      name: tag.uri === namespace.dc ? "dc:" + local : local,
      text: "",
      base:
        (attr("xml:base") && webUrl(attr("xml:base") ?? "", parent?.base ?? base)?.href) ||
        parent?.base ||
        base,
      language: attr("xml:lang") ?? parent?.language,
    };
    stack.push(context);
    if (stack.length > feedBounds.depth) throw new FeedParseError("FEED_LIMIT");
    const isEntry =
      format === "atom"
        ? local === "entry" && tag.uri === namespace.atom && stack.length === 2
        : local === "item" &&
          (parent?.name === "channel" || (format === "rdf" && stack.length === 2));
    if (!entry && isEntry) {
      if (++count > feedBounds.entries) throw new FeedParseError("FEED_LIMIT");
      entry = {
        depth: stack.length,
        fields: new Map(),
        categories: [],
        language: context.language ?? language,
      };
      const about = Object.values(tag.attributes).find(
        (value) => value.uri === namespace.rdf && value.local === "about",
      )?.value;
      if (format === "rdf" && about) entry.link = webUrl(about, context.base)?.href;
      return;
    }
    if (!entry) return;
    if (local === "guid" && stack.length === entry.depth + 1)
      entry.guidPermalink = attr("isPermaLink")?.toLowerCase() !== "false";
    if (local === "category" && attr("term")) entry.categories.push(attr("term") ?? "");
    const href = attr("href");
    if (
      local === "link" &&
      format === "atom" &&
      tag.uri === namespace.atom &&
      stack.length === entry.depth + 1 &&
      (attr("rel") ?? "alternate") === "alternate" &&
      href &&
      !entry.link
    ) {
      entry.link = webUrl(href, context.base)?.href;
    }
    if (
      (tag.uri === namespace.media &&
        ["content", "thumbnail"].includes(local) &&
        (attr("medium") ?? "image") === "image") ||
      (local === "enclosure" && attr("type")?.startsWith("image/"))
    ) {
      const image = attr("url");
      if (image) entry.image ??= webUrl(image, context.base)?.href;
    }
  });
  const capture = (text: string) => {
    const current = stack.at(-1);
    if (current) current.text = (current.text + text).slice(0, 16384);
  };
  parser.on("text", capture);
  parser.on("cdata", capture);
  parser.on("closetag", () => {
    const depth = stack.length;
    const field = stack.pop();
    if (!field) return;
    if (entry && depth === entry.depth) {
      const item = itemFrom(entry);
      if (item) items.push(item);
      entry = undefined;
      return;
    }
    if (entry && depth === entry.depth + 1) {
      if (field.name === "category" && field.text.trim()) entry.categories.push(field.text);
      else if (!entry.fields.has(field.name)) entry.fields.set(field.name, field);
    } else if (entry) {
      if (format === "atom" && stack.at(-1)?.name === "author" && field.name !== "name") return;
      if (!ignored.has(field.name))
        capture(blocks.has(field.name) ? " " + field.text + " " : field.text);
    } else if (depth <= 3) {
      if (field.name === "title" && !title) title = plainText(field.text, 500) || undefined;
      if (field.name === "language") language = field.text.trim();
    }
  });
  parser.write(xml).close();
  if (!format) throw new FeedParseError("UNSUPPORTED_FEED");
  return { format, title, items, count, skipped: count - items.length };
}
