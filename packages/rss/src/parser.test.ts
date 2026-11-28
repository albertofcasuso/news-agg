import { describe, expect, it } from "vitest";
import { parseFeed, feedBounds } from "./parser";
import { normalizeArticleUrl, sha256 } from "./urls";
import rss from "./fixtures/rss.xml?raw";
import atom from "./fixtures/atom.xml?raw";
import rdf from "./fixtures/rdf.xml?raw";

describe("feed parser", () => {
  it("normalizes RSS including namespaces, safe text, relative URLs and item-level errors", () => {
    expect(parseFeed(rss, "https://paper.org/rss")).toEqual({
      format: "rss",
      title: "La Gaceta",
      count: 2,
      skipped: 1,
      items: [
        {
          url: "https://paper.org/noticias/elecciones?id=7&utm_source=rss#portada",
          externalId: "gaceta-7",
          title: "Elecciones y política",
          description: "Un balance & contexto local.",
          author: "Ada",
          publishedAt: new Date("2026-11-26T13:00:00Z"),
          categories: ["Política"],
          imageUrl: "https://paper.org/media/elecciones.jpg",
          language: "es",
        },
      ],
    });
  });
  it("resolves Atom xml:base and does not confuse updated with published", () => {
    expect(parseFeed(atom, "https://paper.org/rss").items[0]).toMatchObject({
      title: "Nuevo pleno",
      url: "https://paper.org/noticias/pleno",
      language: "es",
      description: "Votación abierta",
      author: "Bea",
      categories: ["Local"],
      publishedAt: undefined,
    });
  });
  it("imports RDF items and dates", () => {
    expect(parseFeed(rdf, "https://paper.org/rss")).toMatchObject({
      format: "rdf",
      title: "Cultura",
      items: [{ title: "Teatro", publishedAt: new Date("2026-11-25") }],
    });
  });
  it.each([
    ["<!DOCTYPE rss [<!ENTITY outside SYSTEM 'urn:fixture'>]><rss/>", "INVALID_XML"],
    ["<rss><channel></rss>", "INVALID_XML"],
    ["<html/>", "UNSUPPORTED_FEED"],
    ['<?xml version="1.0" encoding="ISO-8859-1"?><rss/>', "UNSUPPORTED_ENCODING"],
    [
      "<rss>" + "<a>".repeat(feedBounds.depth) + "</a>".repeat(feedBounds.depth) + "</rss>",
      "FEED_LIMIT",
    ],
  ])("rejects invalid or unsafe XML %#", (xml, code) => {
    expect(() => parseFeed(xml, "https://paper.org/rss")).toThrow(code);
  });
});
it("normalizes identity conservatively while retaining raw nontracking query values", async () => {
  const url = "https://EXAMPLE.COM:443/a?id=7&slug=%20x&UTM_SOURCE=r#section";
  expect(normalizeArticleUrl(url)).toBe("https://example.com/a?id=7&slug=%20x");
  expect(normalizeArticleUrl("https://a.com/a?id=8")).not.toBe(
    normalizeArticleUrl("https://a.com/a?id=7"),
  );
  expect(normalizeArticleUrl("https://username:pass@a.com/")).toBeUndefined();
  expect(await sha256("abc")).toBe(
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});
