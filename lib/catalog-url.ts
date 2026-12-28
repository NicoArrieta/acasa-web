export interface CatalogUrlState {
  category: string;
  subcategory: string;
  page: number;
  search: string;
  linea: string;
  sortBy: string;
  only48hs: boolean;
  minPrice?: number;
  maxPrice?: number;
}

export interface CatalogUrlDefaults {
  initialCategory?: string;
  initialLinea?: string;
}

export function parsePositivePage(raw: string | null | undefined): number {
  if (!raw) return 1;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return parsed;
}

export function resolveEffectiveCatalogSearch(
  searchParamsString: string,
  windowSearch?: string
): string {
  if (windowSearch !== undefined) {
    return windowSearch.replace(/^\?/, "");
  }
  if (searchParamsString && searchParamsString.trim() !== "") {
    return searchParamsString.replace(/^\?/, "");
  }
  return "";
}

export function parseCatalogSearchParams(
  searchParams: { get: (key: string) => string | null },
  defaults: CatalogUrlDefaults = {}
): CatalogUrlState {
  const defaultCategory = defaults.initialCategory || "todas";
  const defaultLinea = defaults.initialLinea || "";
  const minRaw = searchParams.get("min");
  const maxRaw = searchParams.get("max");

  return {
    category: searchParams.get("categoria") || defaultCategory,
    subcategory: searchParams.get("sub") || "",
    page: parsePositivePage(searchParams.get("pagina")),
    search: searchParams.get("buscar") || "",
    linea: searchParams.get("linea") || defaultLinea,
    sortBy: searchParams.get("orden") || "featured",
    only48hs: searchParams.get("entrega48hs") === "1",
    minPrice: minRaw !== null && minRaw !== "" ? Number(minRaw) : undefined,
    maxPrice: maxRaw !== null && maxRaw !== "" ? Number(maxRaw) : undefined,
  };
}

export function buildCatalogQueryString(
  currentQueryString: string,
  nextState: Partial<CatalogUrlState> & { isPriceFilterActive?: boolean },
  defaults: CatalogUrlDefaults = {}
): string {
  const params = new URLSearchParams(currentQueryString);
  const defaultCategory = defaults.initialCategory || "todas";
  const defaultLinea = defaults.initialLinea || "";

  if (nextState.category !== undefined) {
    if (!nextState.category || nextState.category === defaultCategory) {
      params.delete("categoria");
    } else {
      params.set("categoria", nextState.category);
    }
  }

  if (nextState.subcategory !== undefined) {
    if (!nextState.subcategory) {
      params.delete("sub");
    } else {
      params.set("sub", nextState.subcategory);
    }
  }

  if (nextState.page !== undefined) {
    if (nextState.page <= 1) {
      params.delete("pagina");
    } else {
      params.set("pagina", String(nextState.page));
    }
  }

  if (nextState.search !== undefined) {
    if (!nextState.search.trim()) {
      params.delete("buscar");
    } else {
      params.set("buscar", nextState.search.trim());
    }
  }

  if (nextState.linea !== undefined) {
    if (!nextState.linea || nextState.linea === defaultLinea) {
      params.delete("linea");
    } else {
      params.set("linea", nextState.linea);
    }
  }

  if (nextState.sortBy !== undefined) {
    if (!nextState.sortBy || nextState.sortBy === "featured") {
      params.delete("orden");
    } else {
      params.set("orden", nextState.sortBy);
    }
  }

  if (nextState.only48hs !== undefined) {
    if (!nextState.only48hs) {
      params.delete("entrega48hs");
    } else {
      params.set("entrega48hs", "1");
    }
  }

  if (nextState.isPriceFilterActive === false) {
    params.delete("min");
    params.delete("max");
  } else if (nextState.isPriceFilterActive === true) {
    if (nextState.minPrice !== undefined) {
      params.set("min", String(nextState.minPrice));
    }
    if (nextState.maxPrice !== undefined) {
      params.set("max", String(nextState.maxPrice));
    }
  }

  return params.toString();
}

export function computeCatalogScrollTop(params: {
  elementTopRelativeToViewport: number;
  currentScrollY: number;
  headerHeight: number;
  extraPadding?: number;
}): number {
  const {
    elementTopRelativeToViewport,
    currentScrollY,
    headerHeight,
    extraPadding = 12,
  } = params;
  return Math.max(
    0,
    Math.round(elementTopRelativeToViewport + currentScrollY - headerHeight - extraPadding)
  );
}
