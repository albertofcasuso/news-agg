import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPanelRouter } from "./router";
import type { Article } from "@news/contracts";

const mocks = vi.hoisted(() => ({
  createSource: vi.fn().mockResolvedValue({}),
  articles: vi.fn(),
  articleRows: [] as Article[],
}));
vi.mock("../features/manage-sources", () => ({
  useAdminMutations: () => ({
    createSource: { mutateAsync: mocks.createSource, isPending: false },
  }),
}));
vi.mock("../entities/source", () => {
  const empty = () => ({ data: { items: [], nextCursor: null }, isPending: false, error: null });
  return {
    useSourcesQuery: empty,
    useFeedsQuery: empty,
    useSourceChoices: () => ({ data: [] }),
    useFeedChoices: () => ({ data: [] }),
    useOriginsQuery: () => ({ data: [], isPending: false, error: null }),
  };
});
vi.mock("../entities/article", () => ({
  useArticlesQuery: (filters: unknown) => {
    mocks.articles(filters);
    return { data: { items: mocks.articleRows, nextCursor: null }, isPending: false, error: null };
  },
}));
beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  mocks.articleRows.length = 0;
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("panel", () => {
  it("submits a source through the action and restores keyboard focus when closing", async () => {
    const user = userEvent.setup();
    const router = createPanelRouter(createMemoryHistory({ initialEntries: ["/fuentes"] }));
    render(<RouterProvider router={router} />);
    const opener = await screen.findByRole("button", { name: "Nueva fuente" });
    await user.click(opener);
    const name = screen.getByRole("textbox", { name: "Nombre" });
    await user.type(name, "Medio de prueba");
    await user.click(screen.getByRole("button", { name: "Guardar fuente" }));
    await waitFor(() =>
      expect(mocks.createSource).toHaveBeenCalledWith({
        name: "Medio de prueba",
        description: null,
        websiteUrl: null,
        language: null,
      }),
    );
    expect(await screen.findByRole("status")).toHaveProperty("textContent", "Fuente guardada.");
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
  it("links article search to the URL and resets pagination when applying filters", async () => {
    const user = userEvent.setup();
    const router = createPanelRouter(
      createMemoryHistory({ initialEntries: ["/articulos?cursor=12:test"] }),
    );
    render(<RouterProvider router={router} />);
    await user.type(await screen.findByRole("textbox", { name: "Buscar artículos" }), "política");
    await user.click(screen.getByRole("button", { name: "Aplicar filtros" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ text: "política" }));
    expect(mocks.articles).toHaveBeenLastCalledWith(
      expect.objectContaining({ text: "política", cursor: undefined }),
    );
    expect(screen.getByText("No hay artículos para estos filtros")).toBeDefined();
  });
  it("shows provenance and keeps an external image unloaded until requested", async () => {
    const user = userEvent.setup();
    mocks.articleRows.push({
      id: "a",
      sourceId: "s",
      sourceName: "La Gaceta",
      url: "https://paper.org/noticias/7",
      normalizedUrl: "https://paper.org/noticias/7",
      title: "Elecciones y política",
      description: "Un balance local.",
      author: null,
      imageUrl: "https://paper.org/7.jpg",
      language: "es",
      categories: ["Política"],
      publishedAt: null,
      discoveredAt: "2026-11-26T15:00:00.000Z",
      updatedAt: "2026-11-26T15:00:00.000Z",
      feeds: [{ id: "f", sourceId: "s", sourceName: "La Gaceta", name: "Portada" }],
    });
    const router = createPanelRouter(createMemoryHistory({ initialEntries: ["/articulos"] }));
    const { container } = render(<RouterProvider router={router} />);
    const title = await screen.findByRole("link", { name: /Elecciones y política/ });
    expect(title.getAttribute("href")).toBe("https://paper.org/noticias/7");
    expect(screen.getByText("Publicado sin fecha")).toBeDefined();
    expect(screen.getByText("Portada")).toBeDefined();
    expect(container.querySelector("img")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Cargar imagen externa" }));
    expect(container.querySelector("img")?.getAttribute("referrerpolicy")).toBe("no-referrer");
  });
});
