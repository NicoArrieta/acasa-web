import test from "node:test";
import assert from "node:assert/strict";

async function loadCatalogUrl() {
  return (await import(
    /* webpackIgnore: true */ `./catalog-url${".ts"}`
  )) as typeof import("./catalog-url");
}

test("parseCatalogSearchParams restaura categoría, página y filtros desde URL", async () => {
  const { parseCatalogSearchParams } = await loadCatalogUrl();
  const params = new URLSearchParams("categoria=comedor&pagina=3&orden=price-asc&entrega48hs=1");
  const parsed = parseCatalogSearchParams(params, { initialLinea: "practica" });

  assert.equal(parsed.category, "comedor");
  assert.equal(parsed.page, 3);
  assert.equal(parsed.linea, "practica");
  assert.equal(parsed.sortBy, "price-asc");
  assert.equal(parsed.only48hs, true);
});

test("parsePositivePage normaliza valores inválidos a 1", async () => {
  const { parsePositivePage } = await loadCatalogUrl();
  assert.equal(parsePositivePage(null), 1);
  assert.equal(parsePositivePage("0"), 1);
  assert.equal(parsePositivePage("-4"), 1);
  assert.equal(parsePositivePage("abc"), 1);
  assert.equal(parsePositivePage("5"), 5);
});

test("buildCatalogQueryString persiste categoría y página > 1 y limpia defaults al volver a TODOS/página 1", async () => {
  const { buildCatalogQueryString } = await loadCatalogUrl();
  const withCatAndPage = buildCatalogQueryString("", {
    category: "living",
    subcategory: "",
    page: 3,
  });
  assert.equal(withCatAndPage, "categoria=living&pagina=3");

  const resetToAll = buildCatalogQueryString(withCatAndPage, {
    category: "todas",
    subcategory: "",
    page: 1,
  });
  assert.equal(resetToAll, "");
});

test("buildCatalogQueryString conserva parámetros no relacionados", async () => {
  const { buildCatalogQueryString } = await loadCatalogUrl();
  const qs = buildCatalogQueryString("utm_source=ig", {
    category: "dormitorio",
    page: 2,
  });
  assert.equal(qs, "utm_source=ig&categoria=dormitorio&pagina=2");
});

test("hidratación inicial en output: export usa window.location.search cuando useSearchParams está vacío", async () => {
  const { resolveEffectiveCatalogSearch, parseCatalogSearchParams } = await loadCatalogUrl();
  const effectiveSearch = resolveEffectiveCatalogSearch("", "?categoria=comedor&pagina=3");
  const parsed = parseCatalogSearchParams(new URLSearchParams(effectiveSearch), {
    initialLinea: "practica",
  });

  assert.equal(parsed.category, "comedor");
  assert.equal(parsed.page, 3);
  assert.equal(parsed.linea, "practica");
});

test("computeCatalogScrollTop posiciona el inicio de la sección debajo del header fijo", async () => {
  const { computeCatalogScrollTop } = await loadCatalogUrl();
  const top = computeCatalogScrollTop({
    elementTopRelativeToViewport: 520,
    currentScrollY: 1400,
    headerHeight: 80,
    extraPadding: 12,
  });
  assert.equal(top, 1828);

  const clamped = computeCatalogScrollTop({
    elementTopRelativeToViewport: 20,
    currentScrollY: 0,
    headerHeight: 80,
  });
  assert.equal(clamped, 0);
});
