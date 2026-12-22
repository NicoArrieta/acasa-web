import {
  Product,
  Order,
  Category,
  DonWebFtpSettings,
  MediaItem,
  GlobalAttribute,
  InstallmentPlan,
  StoreSettings,
  Supplier,
} from "./types";
import { INITIAL_PRODUCTS, INITIAL_ORDERS, CATEGORIES, INITIAL_ATTRIBUTES } from "./data";
import { supabase } from "./supabase";
import { validateSupplierName, productMatchesAnyCategory, parseSupplierFilterIds } from "./suppliers-utils";

const STORAGE_KEYS = {
  PRODUCTS: "acasa_products_v3",
  ORDERS: "acasa_orders_v1",
  CATEGORIES: "acasa_categories_v1",
  SUPPLIERS: "acasa_suppliers_v1",
  ATTRIBUTES: "acasa_attributes_v1",
  DONWEB: "acasa_donweb_config_v1",
  MEDIA: "acasa_media_library_v1",
  SETTINGS: "acasa_settings_v1",
};

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  transferDiscountEnabled: true,
  transferDiscountPercent: 20,
  whatsappPractica: "5492616843330",
  whatsappPremium: "5492616843330",
  installments: [
    {
      id: "inst_3",
      count: 3,
      hasInterest: false,
      interestPercent: 0,
      isFixed: false,
      isActive: true,
      isFeaturedCatalog: false,
      label: "3 cuotas sin interés",
    },
    {
      id: "inst_6",
      count: 6,
      hasInterest: false,
      interestPercent: 0,
      isFixed: false,
      isActive: true,
      isFeaturedCatalog: true,
      label: "6 cuotas sin interés",
    },
    {
      id: "inst_12",
      count: 12,
      hasInterest: true,
      interestPercent: 25,
      isFixed: true,
      isActive: true,
      isFeaturedCatalog: false,
      label: "12 cuotas fijas con interés",
    },
  ],
};

export const DEFAULT_DONWEB_SETTINGS: DonWebFtpSettings = {
  host: "ftp.acasatienda.com.ar",
  user: "u123456789_media",
  port: 21,
  remoteDir: "/public_html/wp-content/uploads/2026/11",
  publicUrlPrefix: "https://acasatienda.com.ar/wp-content/uploads/2026/11",
};

const INITIAL_PRODUCT_SLUGS = new Set(INITIAL_PRODUCTS.map((p) => p.slug));

/**
 * Devuelve la ruta pública óptima para un producto.
 * Los productos incluidos en el build estático usan /producto/[slug],
 * mientras que los creados dinámicamente después del build usan /producto?slug=...
 * para evitar errores 404 en hosting estático.
 */
export function getProductHref(slug: string, linea?: string): string {
  if (!slug) return "/productos/";
  const effectiveLinea = linea === "practica" || linea === "premium" ? linea : undefined;
  if (INITIAL_PRODUCT_SLUGS.has(slug)) {
    return `/producto/${slug}/${effectiveLinea ? `?linea=${effectiveLinea}` : ""}`;
  }
  return `/producto/?slug=${encodeURIComponent(slug)}${effectiveLinea ? `&linea=${effectiveLinea}` : ""}`;
}

// =========================================================================
// Helpers de persistencia JSON en Supabase Storage (bucket "media/system/*")
// =========================================================================
async function readSystemJson<T>(fileName: string): Promise<T | null> {
  try {
    const { data: pub } = supabase.storage.from("media").getPublicUrl(`system/${fileName}`);
    if (pub?.publicUrl) {
      const res = await fetch(`${pub.publicUrl}?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        return (await res.json()) as T;
      }
    }
    const { data, error } = await supabase.storage.from("media").download(`system/${fileName}`);
    if (!error && data) {
      const text = await data.text();
      return JSON.parse(text) as T;
    }
  } catch {
    // El archivo aún no existe o no pudo leerse
  }
  return null;
}

async function writeSystemJson<T>(fileName: string, payload: T): Promise<boolean> {
  try {
    const jsonStr = JSON.stringify(payload);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const { error } = await supabase.storage
      .from("media")
      .upload(`system/${fileName}`, blob, {
        contentType: "application/json",
        upsert: true,
        cacheControl: "0",
      });
    if (error) {
      console.error(`Error syncing system/${fileName} to Supabase:`, error);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`Exception syncing system/${fileName} to Supabase:`, err);
    return false;
  }
}

// =========================================================================
// PRODUCTOS (Tabla `products` en Supabase)
// =========================================================================
export function mapSupabaseRowToProduct(row: any): Product {
  const categories =
    Array.isArray(row.categories) && row.categories.length > 0
      ? row.categories
      : row.category
      ? [row.category]
      : [];
  const subcategories =
    Array.isArray(row.subcategories) && row.subcategories.length > 0
      ? row.subcategories
      : row.subcategory
      ? [row.subcategory]
      : [];

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    sku: row.sku || undefined,
    shortDescription: row.short_description || "",
    description: row.description || "",
    regularPrice: Number(row.regular_price || 0),
    salePrice: row.sale_price !== null && row.sale_price !== undefined ? Number(row.sale_price) : undefined,
    category: categories[0] || row.category || "",
    categories: categories,
    subcategory: subcategories[0] || row.subcategory || "",
    subcategories: subcategories,
    linea: row.linea || "practica",
    supplierId: row.supplier_id ?? null,
    stock: row.stock !== null && row.stock !== undefined ? Number(row.stock) : 10,
    featured: Boolean(row.featured),
    isNewArrival: Boolean(row.is_new_arrival),
    entrega48hs: Boolean(row.entrega48hs),
    enabled: row.enabled !== false,
    descuentoLeyenda:
      (row.dimensions && (row.dimensions as any).descuentoLeyenda) ||
      (row as any).descuento_leyenda ||
      undefined,
    customInstallmentsEnabled: Boolean(row.dimensions && (row.dimensions as any).customInstallmentsEnabled),
    customInstallments:
      row.dimensions && Array.isArray((row.dimensions as any).customInstallments)
        ? ((row.dimensions as any).customInstallments as InstallmentPlan[])
        : undefined,
    customTransferDiscountEnabled: Boolean(
      row.dimensions && (row.dimensions as any).customTransferDiscountEnabled
    ),
    customTransferDiscountPercent:
      row.dimensions && (row.dimensions as any).customTransferDiscountPercent !== undefined
        ? Number((row.dimensions as any).customTransferDiscountPercent)
        : undefined,
    productType: row.product_type || "simple",
    images: Array.isArray(row.images) ? row.images : [],
    variations: Array.isArray(row.variations) ? row.variations : [],
    attributes: Array.isArray(row.attributes) ? row.attributes : [],
    productVariations: Array.isArray(row.product_variations) ? row.product_variations : [],
    dimensions: row.dimensions || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapProductToSupabaseRow(p: Product): any {
  const cats = p.categories && p.categories.length > 0 ? p.categories : p.category ? [p.category] : [];
  const subcats =
    p.subcategories && p.subcategories.length > 0 ? p.subcategories : p.subcategory ? [p.subcategory] : [];
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    sku: p.sku || null,
    short_description: p.shortDescription || "",
    description: p.description || "",
    regular_price: Number(p.regularPrice || 0),
    sale_price: p.salePrice !== undefined && p.salePrice !== null ? Number(p.salePrice) : null,
    category: cats[0] || p.category || "",
    categories: cats,
    subcategory: subcats[0] || p.subcategory || "",
    subcategories: subcats,
    linea: p.linea || "practica",
    supplier_id: p.supplierId ? p.supplierId : null,
    stock: Number(p.stock ?? 10),
    featured: Boolean(p.featured),
    is_new_arrival: Boolean(p.isNewArrival),
    entrega48hs: Boolean(p.entrega48hs),
    enabled: p.enabled !== false,
    product_type: p.productType || "simple",
    images: p.images || [],
    variations: p.variations || [],
    attributes: p.attributes || [],
    product_variations: p.productVariations || [],
    dimensions: {
      ...(p.dimensions || {}),
      descuentoLeyenda: p.descuentoLeyenda || undefined,
      customInstallmentsEnabled: Boolean(p.customInstallmentsEnabled),
      customInstallments: p.customInstallmentsEnabled ? p.customInstallments || [] : undefined,
      customTransferDiscountEnabled: Boolean(p.customTransferDiscountEnabled),
      customTransferDiscountPercent: p.customTransferDiscountEnabled
        ? Number(p.customTransferDiscountPercent ?? 0)
        : undefined,
    },
    updated_at: new Date().toISOString(),
  };
}

export const COLCHONES_SUBCATS = [
  "colchones",
  "conjuntos-de-colchon-y-sommier",
  "bases-de-sommier",
];

export const PILL_CATEGORY_MAP: Record<string, string[]> = {
  deco: ["deco", "decoracion", "iluminacion", "alfombras-y-textiles"],
  comedor: [
    "comedor",
    "sillas",
    "mesas-de-comedor",
    "juegos-de-comedor",
    "banquetas",
    "bases-y-tapas-de-mesa",
    "barras",
  ],
  living: [
    "living",
    "sillones-y-sofas",
    "mesas-de-living",
    "recibidores",
    "estanterias-y-bibliotecas",
    "muebles-de-guardado",
  ],
  "muebles-tv": ["muebles-tv", "muebles-de-tv"],
  exterior: ["exterior"],
};

const CATALOG_LITE_COLUMNS =
  "id,slug,title,sku,short_description,regular_price,sale_price,category,categories,subcategory,subcategories,linea,supplier_id,stock,featured,is_new_arrival,entrega48hs,enabled,product_type,images,dimensions,created_at,updated_at";
const CACHE_TTL_MS = 5 * 60 * 1000;

let memoryProductsCache: Product[] | null = null;
let memoryProductsFetchedAt = 0;
let memoryFullProductsCache: Product[] | null = null;
let memoryFullProductsFetchedAt = 0;
let inFlightLitePromise: Promise<Product[]> | null = null;
let inFlightFullPromise: Promise<Product[]> | null = null;

const productBySlugCache = new Map<string, Product>();
const inFlightSlugPromises = new Map<string, Promise<Product | null>>();

export interface CatalogPageParams {
  page: number;
  pageSize?: number;
  category?: string;
  subcategory?: string;
  linea?: string;
  only48hs?: boolean;
  search?: string;
  sortBy?: string;
  minPrice?: number;
  maxPrice?: number;
  isPriceFilterActive?: boolean;
}

export interface CatalogPageResult {
  items: Product[];
  totalCount: number;
}

const catalogPageCache = new Map<string, { data: CatalogPageResult; fetchedAt: number }>();
const inFlightPagePromises = new Map<string, Promise<CatalogPageResult>>();
let memoryPriceBounds: { minBound: number; maxBound: number } | null = null;
let inFlightBoundsPromise: Promise<{ minBound: number; maxBound: number }> | null = null;

function clearCatalogPageStorageCache(): void {
  catalogPageCache.clear();
  memoryPriceBounds = null;
  if (typeof window !== "undefined") {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith("acasa_pg_")) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => sessionStorage.removeItem(k));
    } catch {}
  }
}

function rememberProductsBySlug(list: Product[]): void {
  for (const p of list) {
    if (p.slug) productBySlugCache.set(p.slug, p);
  }
}

export function getCachedProductBySlug(slug: string): Product | null {
  if (!slug) return null;
  const direct = productBySlugCache.get(slug);
  if (direct) return direct;
  if (memoryFullProductsCache) {
    const f = memoryFullProductsCache.find((p) => p.slug === slug);
    if (f) return f;
  }
  if (memoryProductsCache) {
    const f = memoryProductsCache.find((p) => p.slug === slug);
    if (f) return f;
  }
  return INITIAL_PRODUCTS.find((p) => p.slug === slug) || null;
}

function buildCatalogPageKey(params: CatalogPageParams): string {
  return JSON.stringify({
    page: params.page,
    pageSize: params.pageSize || 16,
    category: params.category || "todas",
    subcategory: params.subcategory || "",
    linea: params.linea || "",
    only48hs: Boolean(params.only48hs),
    search: (params.search || "").trim().toLowerCase(),
    sortBy: params.sortBy || "featured",
    minPrice: params.isPriceFilterActive ? params.minPrice : null,
    maxPrice: params.isPriceFilterActive ? params.maxPrice : null,
  });
}

export function getCachedCatalogPage(params: CatalogPageParams): CatalogPageResult | null {
  const key = buildCatalogPageKey(params);
  const hit = catalogPageCache.get(key);
  if (hit && Date.now() - hit.fetchedAt < CACHE_TTL_MS) {
    return hit.data;
  }
  if (typeof window !== "undefined") {
    try {
      const raw = sessionStorage.getItem(`acasa_pg_${key}`);
      if (raw) {
        const parsed = JSON.parse(raw) as { data: CatalogPageResult; fetchedAt: number };
        if (parsed?.data?.items && Date.now() - parsed.fetchedAt < CACHE_TTL_MS) {
          catalogPageCache.set(key, parsed);
          rememberProductsBySlug(parsed.data.items);
          return parsed.data;
        }
      }
    } catch {}
  }
  return null;
}

export async function fetchCatalogPage(params: CatalogPageParams): Promise<CatalogPageResult> {
  const cached = getCachedCatalogPage(params);
  if (cached) return cached;

  const key = buildCatalogPageKey(params);
  const existing = inFlightPagePromises.get(key);
  if (existing) return existing;

  const pageSize = params.pageSize || 16;
  const page = Math.max(1, params.page || 1);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const promise = (async (): Promise<CatalogPageResult> => {
    try {
      let query = supabase
        .from("products")
        .select(CATALOG_LITE_COLUMNS, { count: "exact" })
        .eq("enabled", true)
        .neq("title", "Producto");

      // Linea filter
      if (params.linea && params.linea !== "todas") {
        if (params.linea === "practica") {
          query = query.in("linea", ["practica", "ambas"]);
        } else if (params.linea === "premium") {
          query = query.in("linea", ["premium", "ambas"]);
        } else {
          query = query.eq("linea", params.linea);
        }
      }

      // 48hs filter
      if (params.only48hs) {
        query = query.eq("entrega48hs", true);
      }

      // Category filter
      const cat = params.category || "todas";
      if (cat !== "todas") {
        if (cat === "colchones") {
          query = query.or(
            `category.eq.colchones,and(category.eq.dormitorio,subcategory.in.(${COLCHONES_SUBCATS.join(",")}))`
          );
        } else if (cat === "dormitorio") {
          query = query
            .eq("category", "dormitorio")
            .not("subcategory", "in", `(${COLCHONES_SUBCATS.join(",")})`);
        } else if (PILL_CATEGORY_MAP[cat]) {
          query = query.in("category", PILL_CATEGORY_MAP[cat]);
        } else {
          query = query.eq("category", cat);
        }
      }

      // Subcategory filter
      if (params.subcategory) {
        const sub = params.subcategory;
        if (PILL_CATEGORY_MAP[cat]?.includes(sub)) {
          query = query.eq("category", sub);
        } else {
          query = query.eq("subcategory", sub);
        }
      }

      // Search filter (supports accented and unaccented queries via slug fallback)
      const rawSearch = (params.search || "").trim();
      if (rawSearch) {
        const safe = rawSearch.replace(/[(),%]/g, " ").trim();
        const normalizedWords = safe
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter(Boolean);
        const slugPattern = normalizedWords.join("%");
        if (safe) {
          const orClauses = [
            `title.ilike.%${safe}%`,
            `sku.ilike.%${safe}%`,
            `short_description.ilike.%${safe}%`,
          ];
          if (slugPattern) {
            orClauses.push(`slug.ilike.%${slugPattern}%`);
          }
          query = query.or(orClauses.join(","));
        }
      }

      // Price filter
      if (params.isPriceFilterActive && params.minPrice !== undefined && params.maxPrice !== undefined) {
        query = query
          .gt("regular_price", 0)
          .gte("regular_price", params.minPrice)
          .lte("regular_price", params.maxPrice);
      } else if (params.sortBy === "price-asc") {
        query = query.gt("regular_price", 0);
      }

      // Sort
      if (params.sortBy === "price-asc") {
        query = query.order("regular_price", { ascending: true }).order("id", { ascending: true });
      } else if (params.sortBy === "price-desc") {
        query = query.order("regular_price", { ascending: false }).order("id", { ascending: true });
      } else if (params.sortBy === "newest") {
        query = query.order("created_at", { ascending: false }).order("id", { ascending: true });
      } else {
        query = query.order("featured", { ascending: false }).order("id", { ascending: true });
      }

      const { data, count, error } = await query.range(from, to);
      if (error) throw error;

      const items = (data || []).map(mapSupabaseRowToProduct);
      rememberProductsBySlug(items);
      const result: CatalogPageResult = {
        items,
        totalCount: count ?? items.length,
      };
      const entry = { data: result, fetchedAt: Date.now() };
      catalogPageCache.set(key, entry);
      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem(`acasa_pg_${key}`, JSON.stringify(entry));
        } catch {}
      }
      return result;
    } catch (err) {
      console.error("Failed to fetch paginated catalog:", err);
      return { items: [], totalCount: 0 };
    }
  })().finally(() => {
    inFlightPagePromises.delete(key);
  });

  inFlightPagePromises.set(key, promise);
  return promise;
}

export async function fetchCatalogPriceBounds(): Promise<{ minBound: number; maxBound: number }> {
  if (memoryPriceBounds) return memoryPriceBounds;
  if (inFlightBoundsPromise) return inFlightBoundsPromise;

  inFlightBoundsPromise = (async () => {
    try {
      const [minRes, maxRes] = await Promise.all([
        supabase
          .from("products")
          .select("regular_price")
          .eq("enabled", true)
          .gt("regular_price", 0)
          .order("regular_price", { ascending: true })
          .limit(1),
        supabase
          .from("products")
          .select("regular_price")
          .eq("enabled", true)
          .gt("regular_price", 0)
          .order("regular_price", { ascending: false })
          .limit(1),
      ]);
      const minVal = Number(minRes.data?.[0]?.regular_price ?? 0);
      const maxVal = Number(maxRes.data?.[0]?.regular_price ?? 5000000);
      const bounds = {
        minBound: Math.floor(minVal / 10000) * 10000,
        maxBound: Math.max(100000, Math.ceil(maxVal / 10000) * 10000),
      };
      memoryPriceBounds = bounds;
      return bounds;
    } catch {
      return { minBound: 0, maxBound: 5000000 };
    }
  })().finally(() => {
    inFlightBoundsPromise = null;
  });

  return inFlightBoundsPromise;
}

export async function fetchRelatedProducts(
  category: string,
  linea?: string,
  excludeId?: string,
  limit = 4
): Promise<Product[]> {
  try {
    let query = supabase
      .from("products")
      .select(CATALOG_LITE_COLUMNS)
      .eq("enabled", true)
      .neq("title", "Producto");

    if (category) {
      query = query.eq("category", category);
    }
    if (linea === "practica") {
      query = query.in("linea", ["practica", "ambas"]);
    } else if (linea === "premium") {
      query = query.in("linea", ["premium", "ambas"]);
    }
    if (excludeId) {
      query = query.neq("id", excludeId);
    }

    const { data, error } = await query
      .order("featured", { ascending: false })
      .order("id", { ascending: true })
      .limit(limit);

    if (!error && data && data.length > 0) {
      const mapped = data.map(mapSupabaseRowToProduct);
      rememberProductsBySlug(mapped);
      return mapped;
    }
  } catch (err) {
    console.error("Failed to fetch related products:", err);
  }
  return [];
}

export interface FetchProductsFilters {
  supplierIds?: string[];
  status?: "all" | "enabled" | "disabled";
}

function applyProductsDbFilters(query: any, filters?: FetchProductsFilters) {
  let q = query;
  const parsed = parseSupplierFilterIds(filters?.supplierIds);
  if (parsed.hasFilter) {
    if (parsed.includeNone && parsed.realIds.length > 0) {
      q = q.or(`supplier_id.is.null,supplier_id.in.(${parsed.realIds.join(",")})`);
    } else if (parsed.includeNone) {
      q = q.is("supplier_id", null);
    } else if (parsed.realIds.length > 0) {
      q = q.in("supplier_id", parsed.realIds);
    }
  }

  if (filters?.status === "enabled") {
    q = q.eq("enabled", true);
  } else if (filters?.status === "disabled") {
    q = q.eq("enabled", false);
  }

  return q;
}

async function fetchProductsFromSupabase(
  full: boolean,
  filters?: FetchProductsFilters
): Promise<Product[]> {
  const pageSize = 1000;
  const cols = full ? "*" : CATALOG_LITE_COLUMNS;

  const firstRes = await applyProductsDbFilters(
    supabase.from("products").select(cols, { count: "exact" }),
    filters
  )
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(0, pageSize - 1);

  if (firstRes.error) {
    throw firstRes.error;
  }

  const allRows: any[] = [...(firstRes.data || [])];
  const totalCount = firstRes.count;

  // Paginación segura: si hay más de 1.000 filas (por count o porque la página vino llena),
  // continúa trayendo páginas hasta completar todo el conjunto sin perder filas silenciosamente.
  if (
    (typeof totalCount === "number" && totalCount > allRows.length) ||
    (totalCount === null && allRows.length === pageSize)
  ) {
    if (typeof totalCount === "number" && totalCount > pageSize) {
      const totalPages = Math.ceil(totalCount / pageSize);
      const remainingPages = Array.from({ length: totalPages - 1 }, (_, i) => i + 1);
      const results = await Promise.all(
        remainingPages.map((p) => {
          const from = p * pageSize;
          const to = from + pageSize - 1;
          return applyProductsDbFilters(supabase.from("products").select(cols), filters)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .range(from, to);
        })
      );
      for (const r of results) {
        if (r.error) throw r.error;
        if (r.data) allRows.push(...r.data);
      }
    } else {
      let page = 1;
      while (true) {
        const from = page * pageSize;
        const to = from + pageSize - 1;
        const res = await applyProductsDbFilters(supabase.from("products").select(cols), filters)
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(from, to);
        if (res.error) throw res.error;
        const rows = res.data || [];
        allRows.push(...rows);
        if (rows.length < pageSize) break;
        page += 1;
      }
    }
  }

  return allRows.map(mapSupabaseRowToProduct);
}

export async function fetchProducts(options?: {
  force?: boolean;
  full?: boolean;
  supplierIds?: string[];
  status?: "all" | "enabled" | "disabled";
}): Promise<Product[]> {
  const wantFull = Boolean(options?.full);
  const force = Boolean(options?.force);
  const parsedSuppliers = parseSupplierFilterIds(options?.supplierIds);
  const hasDbFilters =
    parsedSuppliers.hasFilter || (options?.status !== undefined && options.status !== "all");

  if (hasDbFilters) {
    try {
      return await fetchProductsFromSupabase(wantFull, {
        supplierIds: options?.supplierIds,
        status: options?.status,
      });
    } catch (err) {
      console.error("Failed to fetch filtered products from Supabase:", err);
      return [];
    }
  }

  const now = Date.now();

  if (!force) {
    if (wantFull && memoryFullProductsCache && now - memoryFullProductsFetchedAt < CACHE_TTL_MS) {
      return memoryFullProductsCache;
    }
    if (!wantFull) {
      if (memoryFullProductsCache && now - memoryFullProductsFetchedAt < CACHE_TTL_MS) {
        return memoryFullProductsCache;
      }
      if (memoryProductsCache && now - memoryProductsFetchedAt < CACHE_TTL_MS) {
        return memoryProductsCache;
      }
    }
  }

  if (wantFull && inFlightFullPromise) return inFlightFullPromise;
  if (!wantFull && inFlightLitePromise) return inFlightLitePromise;
  if (!wantFull && inFlightFullPromise) return inFlightFullPromise;

  const promise = (async () => {
    try {
      const mapped = await fetchProductsFromSupabase(wantFull);
      const ts = Date.now();
      memoryProductsCache = mapped;
      memoryProductsFetchedAt = ts;
      if (wantFull) {
        memoryFullProductsCache = mapped;
        memoryFullProductsFetchedAt = ts;
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("products_updated"));
      }
      return mapped;
    } catch (err) {
      console.error("Failed to fetch products from Supabase:", err);
      return (wantFull ? memoryFullProductsCache : memoryProductsCache) || INITIAL_PRODUCTS;
    }
  })().finally(() => {
    if (wantFull) inFlightFullPromise = null;
    else inFlightLitePromise = null;
  });

  if (wantFull) inFlightFullPromise = promise;
  else inFlightLitePromise = promise;

  return promise;
}

export async function fetchProductById(id: string): Promise<Product | null> {
  if (!id) return null;
  try {
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!error && data) {
      return mapSupabaseRowToProduct(data);
    }
  } catch (err) {
    console.error("Failed to fetch product by id:", err);
  }
  return null;
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  if (!slug) return null;
  const cachedFull =
    memoryFullProductsCache?.find((p) => p.slug === slug) ||
    productBySlugCache.get(slug);
  if (cachedFull && (cachedFull.description || (cachedFull.productType !== "variable" && cachedFull.images?.length))) {
    // Only skip if full description is already loaded in full cache
    if (memoryFullProductsCache?.some((p) => p.slug === slug)) {
      return cachedFull;
    }
  }

  const existing = inFlightSlugPromises.get(slug);
  if (existing) return existing;

  const promise = (async (): Promise<Product | null> => {
    try {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();

      if (!error && data) {
        const mapped = mapSupabaseRowToProduct(data);
        productBySlugCache.set(slug, mapped);
        if (memoryProductsCache) {
          const idx = memoryProductsCache.findIndex((p) => p.slug === slug || p.id === mapped.id);
          if (idx > -1) memoryProductsCache[idx] = mapped;
          else memoryProductsCache.unshift(mapped);
        }
        return mapped;
      }
    } catch (err) {
      console.error("Error fetching single product by slug:", err);
    }

    return getCachedProductBySlug(slug);
  })().finally(() => {
    inFlightSlugPromises.delete(slug);
  });

  inFlightSlugPromises.set(slug, promise);
  return promise;
}

export async function saveProductToSupabase(
  product: Product
): Promise<{ success: boolean; data?: Product; error?: any }> {
  try {
    const row = mapProductToSupabaseRow(product);
    const { data, error } = await supabase
      .from("products")
      .upsert(row, { onConflict: "slug" })
      .select()
      .maybeSingle();

    if (error) {
      console.error("Supabase upsert product error:", error);
      return { success: false, error };
    }

    const saved = data ? mapSupabaseRowToProduct(data) : product;

    // Update memory & page caches
    productBySlugCache.set(saved.slug, saved);
    clearCatalogPageStorageCache();
    if (!memoryProductsCache) {
      memoryProductsCache = [...INITIAL_PRODUCTS];
    }
    const idx = memoryProductsCache.findIndex((p) => p.id === saved.id || p.slug === saved.slug);
    if (idx > -1) {
      memoryProductsCache[idx] = saved;
    } else {
      memoryProductsCache.unshift(saved);
    }
    if (memoryFullProductsCache) {
      const fIdx = memoryFullProductsCache.findIndex((p) => p.id === saved.id || p.slug === saved.slug);
      if (fIdx > -1) memoryFullProductsCache[fIdx] = saved;
      else memoryFullProductsCache.unshift(saved);
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("products_updated"));
    }

    return { success: true, data: saved };
  } catch (err) {
    console.error("saveProductToSupabase exception:", err);
    return { success: false, error: err };
  }
}

function applyProductsEnabledCachePatch(
  updatedIds: Set<string>,
  enabled: boolean,
  nowIso: string
) {
  const updatedDate = nowIso.split("T")[0];
  const applyPatch = (p: Product): Product =>
    updatedIds.has(p.id) ? { ...p, enabled, updatedAt: updatedDate } : p;

  productBySlugCache.forEach((existing, slug) => {
    if (updatedIds.has(existing.id)) {
      productBySlugCache.set(slug, { ...existing, enabled, updatedAt: updatedDate });
    }
  });
  if (memoryProductsCache) {
    memoryProductsCache = memoryProductsCache.map(applyPatch);
  }
  if (memoryFullProductsCache) {
    memoryFullProductsCache = memoryFullProductsCache.map(applyPatch);
  }
  clearCatalogPageStorageCache();

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("products_updated"));
  }
}

export async function updateProductEnabledInSupabase(
  id: string,
  enabled: boolean
): Promise<{ success: boolean; enabled: boolean; error?: any }> {
  try {
    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from("products")
      .update({ enabled, updated_at: nowIso })
      .eq("id", id)
      .select("id,slug,enabled,updated_at")
      .maybeSingle();

    if (error) {
      console.error("Supabase toggle product enabled error:", error);
      return { success: false, enabled: !enabled, error };
    }

    const updatedEnabled = data ? data.enabled !== false : enabled;
    applyProductsEnabledCachePatch(new Set([id]), updatedEnabled, nowIso);

    return { success: true, enabled: updatedEnabled };
  } catch (err) {
    console.error("updateProductEnabledInSupabase exception:", err);
    return { success: false, enabled: !enabled, error: err };
  }
}

export async function bulkUpdateProductsEnabledInSupabase(
  ids: string[],
  enabled: boolean
): Promise<{ success: boolean; updatedIds: string[]; error?: any }> {
  const uniqueIds = Array.from(new Set(ids)).filter(Boolean);
  if (uniqueIds.length === 0) {
    return { success: true, updatedIds: [] };
  }

  try {
    const nowIso = new Date().toISOString();
    const CHUNK_SIZE = 150;
    const confirmedIds: string[] = [];

    for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
      const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
      const { data, error } = await supabase
        .from("products")
        .update({ enabled, updated_at: nowIso })
        .in("id", chunk)
        .select("id");

      if (error) {
        console.error("Supabase bulk update product enabled error:", error);
        if (confirmedIds.length > 0) {
          applyProductsEnabledCachePatch(new Set(confirmedIds), enabled, nowIso);
        }
        return { success: false, updatedIds: confirmedIds, error };
      }

      if (Array.isArray(data) && data.length > 0) {
        for (const row of data) {
          if (row?.id) confirmedIds.push(String(row.id));
        }
      } else {
        confirmedIds.push(...chunk);
      }
    }

    applyProductsEnabledCachePatch(new Set(confirmedIds), enabled, nowIso);
    return { success: true, updatedIds: confirmedIds };
  } catch (err) {
    console.error("bulkUpdateProductsEnabledInSupabase exception:", err);
    return { success: false, updatedIds: [], error: err };
  }
}

export async function deleteProductFromSupabase(id: string): Promise<{ success: boolean; error?: any }> {
  try {
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) {
      console.error("Supabase delete product error:", error);
      return { success: false, error };
    }

    clearCatalogPageStorageCache();

    if (memoryFullProductsCache) {
      memoryFullProductsCache = memoryFullProductsCache.map((p) =>
        p.supplierId === id ? { ...p, supplierId: null } : p
      );
    }

    if (memoryProductsCache) {
      memoryProductsCache = memoryProductsCache.filter((p) => p.id !== id);
    }
    if (memoryFullProductsCache) {
      memoryFullProductsCache = memoryFullProductsCache.filter((p) => p.id !== id);
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("products_updated"));
    }
    return { success: true };
  } catch (err) {
    console.error("deleteProductFromSupabase exception:", err);
    return { success: false, error: err };
  }
}

export function getStoredProducts(): Product[] {
  if (memoryProductsCache) return memoryProductsCache;
  if (typeof window === "undefined") return INITIAL_PRODUCTS;

  void fetchProducts();

  return INITIAL_PRODUCTS;
}

export function saveStoredProducts(products: Product[]): void {
  memoryProductsCache = products;
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event("products_updated"));
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products.slice(0, 100)));
  } catch {
    // ignore quota errors gracefully
  }
}

// =========================================================================
// PEDIDOS (Supabase Storage `system/orders.json` + Cache)
// =========================================================================
let memoryOrdersCache: Order[] | null = null;
let isFetchingOrders = false;

export async function fetchOrders(): Promise<Order[]> {
  try {
    const remote = await readSystemJson<Order[]>("orders.json");
    if (Array.isArray(remote)) {
      memoryOrdersCache = remote;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(remote));
        } catch {}
        window.dispatchEvent(new Event("orders_updated"));
      }
      return remote;
    }
  } catch (err) {
    console.error("Failed to fetch orders from Supabase:", err);
  }

  if (memoryOrdersCache) return memoryOrdersCache;
  if (typeof window !== "undefined") {
    try {
      const item = localStorage.getItem(STORAGE_KEYS.ORDERS);
      if (item) return JSON.parse(item);
    } catch {}
  }
  return INITIAL_ORDERS;
}

export async function saveOrdersToSupabase(orders: Order[]): Promise<boolean> {
  memoryOrdersCache = orders;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
      window.dispatchEvent(new Event("orders_updated"));
    } catch (err) {
      console.error("Error saving orders locally:", err);
    }
  }
  return writeSystemJson("orders.json", orders);
}

export async function createOrderInSupabase(newOrder: Order): Promise<boolean> {
  const remote = await readSystemJson<Order[]>("orders.json");
  const current = Array.isArray(remote) ? remote : getStoredOrders();
  const updated = [newOrder, ...current.filter((o) => o.id !== newOrder.id)];
  return saveOrdersToSupabase(updated);
}

export function getStoredOrders(): Order[] {
  if (memoryOrdersCache) return memoryOrdersCache;
  if (typeof window === "undefined") return INITIAL_ORDERS;

  if (!isFetchingOrders) {
    isFetchingOrders = true;
    fetchOrders().finally(() => {
      isFetchingOrders = false;
    });
  }

  try {
    const item = localStorage.getItem(STORAGE_KEYS.ORDERS);
    return item ? JSON.parse(item) : INITIAL_ORDERS;
  } catch {
    return INITIAL_ORDERS;
  }
}

export function saveStoredOrders(orders: Order[]): void {
  void saveOrdersToSupabase(orders);
}

// =========================================================================
// CONFIGURACIÓN DONWEB FTP (Supabase Storage `system/donweb-config.json` + Cache)
// =========================================================================
let memoryDonWebCache: DonWebFtpSettings | null = null;
let isFetchingDonWeb = false;

export async function fetchDonWebConfig(): Promise<DonWebFtpSettings> {
  let localPassword: string | undefined;
  if (typeof window !== "undefined") {
    try {
      const localRaw = localStorage.getItem(STORAGE_KEYS.DONWEB);
      if (localRaw) {
        const parsed = JSON.parse(localRaw) as DonWebFtpSettings;
        localPassword = parsed.password;
      }
    } catch {}
  }

  try {
    const remote = await readSystemJson<Omit<DonWebFtpSettings, "password">>("donweb-config.json");
    if (remote && remote.host) {
      const merged: DonWebFtpSettings = {
        ...DEFAULT_DONWEB_SETTINGS,
        ...remote,
        ...(localPassword ? { password: localPassword } : {}),
      };
      memoryDonWebCache = merged;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(STORAGE_KEYS.DONWEB, JSON.stringify(merged));
        } catch {}
        window.dispatchEvent(new Event("donweb_updated"));
      }
      return merged;
    }
  } catch (err) {
    console.error("Failed to fetch DonWeb config from Supabase:", err);
  }

  return getStoredDonWebConfigSync();
}

function getStoredDonWebConfigSync(): DonWebFtpSettings {
  if (memoryDonWebCache) return memoryDonWebCache;
  if (typeof window === "undefined") return DEFAULT_DONWEB_SETTINGS;
  try {
    const item = localStorage.getItem(STORAGE_KEYS.DONWEB);
    return item ? JSON.parse(item) : DEFAULT_DONWEB_SETTINGS;
  } catch {
    return DEFAULT_DONWEB_SETTINGS;
  }
}

export function getStoredDonWebConfig(): DonWebFtpSettings {
  if (typeof window !== "undefined" && !isFetchingDonWeb) {
    isFetchingDonWeb = true;
    fetchDonWebConfig().finally(() => {
      isFetchingDonWeb = false;
    });
  }
  return getStoredDonWebConfigSync();
}

export async function saveDonWebConfigToSupabase(cfg: DonWebFtpSettings): Promise<boolean> {
  memoryDonWebCache = cfg;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEYS.DONWEB, JSON.stringify(cfg));
      window.dispatchEvent(new Event("donweb_updated"));
    } catch (err) {
      console.error("Error saving DonWeb config:", err);
    }
  }
  // Excluir contraseña del archivo público por seguridad
  const { password: _omit, ...publicConfig } = cfg;
  return writeSystemJson("donweb-config.json", publicConfig);
}

export function saveStoredDonWebConfig(cfg: DonWebFtpSettings): void {
  void saveDonWebConfigToSupabase(cfg);
}

// =========================================================================
// CATEGORÍAS Y SUBCATEGORÍAS (Supabase Storage `system/categories.json` + Cache)
// =========================================================================
let memoryCategoriesCache: Category[] | null = null;
let memoryCategoriesFetchedAt = 0;
let inFlightCategoriesPromise: Promise<Category[]> | null = null;
let isFetchingCategories = false;

export async function fetchCategories(force = false): Promise<Category[]> {
  if (!force && memoryCategoriesCache && Date.now() - memoryCategoriesFetchedAt < 60_000) {
    return memoryCategoriesCache;
  }
  if (!force && inFlightCategoriesPromise) {
    return inFlightCategoriesPromise;
  }

  inFlightCategoriesPromise = (async () => {
    try {
      const remote = await readSystemJson<Category[]>("categories.json");
      if (Array.isArray(remote)) {
        memoryCategoriesCache = remote;
        memoryCategoriesFetchedAt = Date.now();
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(remote));
          } catch {}
          window.dispatchEvent(new Event("categories_updated"));
        }
        return remote;
      }
    } catch (err) {
      console.error("Failed to fetch categories from Supabase:", err);
    }

    if (memoryCategoriesCache) return memoryCategoriesCache;
    if (typeof window !== "undefined") {
      try {
        const item = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
        if (item) return JSON.parse(item);
      } catch {}
    }
    return CATEGORIES;
  })().finally(() => {
    inFlightCategoriesPromise = null;
  });

  return inFlightCategoriesPromise;
}

export async function saveCategoriesToSupabase(categories: Category[]): Promise<boolean> {
  memoryCategoriesCache = categories;
  memoryCategoriesFetchedAt = Date.now();
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
      window.dispatchEvent(new Event("categories_updated"));
    } catch (err) {
      console.error("Error saving categories locally:", err);
    }
  }
  return writeSystemJson("categories.json", categories);
}

export function getStoredCategories(): Category[] {
  if (memoryCategoriesCache) return memoryCategoriesCache;
  if (typeof window === "undefined") return CATEGORIES;

  if (!isFetchingCategories) {
    isFetchingCategories = true;
    fetchCategories().finally(() => {
      isFetchingCategories = false;
    });
  }

  try {
    const item = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
    return item ? (JSON.parse(item) as Category[]) : CATEGORIES;
  } catch {
    return CATEGORIES;
  }
}

export function saveStoredCategories(categories: Category[]): void {
  void saveCategoriesToSupabase(categories);
}

// =========================================================================
// UTILIDADES Y BIBLIOTECA DE MEDIOS LOCAL
// =========================================================================
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getInitialMediaItems(): MediaItem[] {
  const map = new Map<string, MediaItem>();

  INITIAL_PRODUCTS.forEach((prod) => {
    prod.images.forEach((img, idx) => {
      if (img && !map.has(img)) {
        const fileName = img.split("/").pop() || `${prod.slug}-${idx + 1}.webp`;
        map.set(img, {
          id: `med_${Math.abs(img.split("").reduce((a, b) => (a << 5) - a + b.charCodeAt(0), 0))}`,
          name: fileName,
          alt: `${prod.title} - Vista ${idx + 1}`,
          url: img,
          sizeBytes: 125000,
          width: 1200,
          height: 1200,
          mimeType: "image/webp",
          createdAt: prod.createdAt || new Date().toISOString(),
          updatedAt: prod.updatedAt || new Date().toISOString(),
        });
      }
    });
  });

  return Array.from(map.values());
}

export function getStoredMedia(): MediaItem[] {
  if (typeof window === "undefined") return getInitialMediaItems();
  try {
    const item = localStorage.getItem(STORAGE_KEYS.MEDIA);
    if (!item) {
      const initial = getInitialMediaItems();
      saveStoredMedia(initial);
      return initial;
    }
    return JSON.parse(item) as MediaItem[];
  } catch {
    return getInitialMediaItems();
  }
}

export function saveStoredMedia(items: MediaItem[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEYS.MEDIA, JSON.stringify(items));
    window.dispatchEvent(new Event("media_updated"));
  } catch (err) {
    console.error("Error saving media:", err);
  }
}

// =========================================================================
// ATRIBUTOS GLOBALES (Supabase Storage `system/attributes.json` + Cache)
// =========================================================================
let memoryAttributesCache: GlobalAttribute[] | null = null;
let isFetchingAttributes = false;

export async function fetchAttributes(): Promise<GlobalAttribute[]> {
  try {
    const remote = await readSystemJson<GlobalAttribute[]>("attributes.json");
    if (Array.isArray(remote)) {
      memoryAttributesCache = remote;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(STORAGE_KEYS.ATTRIBUTES, JSON.stringify(remote));
        } catch {}
        window.dispatchEvent(new Event("attributes_updated"));
      }
      return remote;
    }
  } catch (err) {
    console.error("Failed to fetch attributes from Supabase:", err);
  }

  if (memoryAttributesCache) return memoryAttributesCache;
  if (typeof window !== "undefined") {
    try {
      const item = localStorage.getItem(STORAGE_KEYS.ATTRIBUTES);
      if (item) return JSON.parse(item);
    } catch {}
  }
  return INITIAL_ATTRIBUTES;
}

export async function saveAttributesToSupabase(attributes: GlobalAttribute[]): Promise<boolean> {
  memoryAttributesCache = attributes;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEYS.ATTRIBUTES, JSON.stringify(attributes));
      window.dispatchEvent(new Event("attributes_updated"));
    } catch (err) {
      console.error("Error saving attributes locally:", err);
    }
  }
  return writeSystemJson("attributes.json", attributes);
}

export function getStoredAttributes(): GlobalAttribute[] {
  if (memoryAttributesCache) return memoryAttributesCache;
  if (typeof window === "undefined") return INITIAL_ATTRIBUTES;

  if (!isFetchingAttributes) {
    isFetchingAttributes = true;
    fetchAttributes().finally(() => {
      isFetchingAttributes = false;
    });
  }

  try {
    const item = localStorage.getItem(STORAGE_KEYS.ATTRIBUTES);
    return item ? (JSON.parse(item) as GlobalAttribute[]) : INITIAL_ATTRIBUTES;
  } catch {
    return INITIAL_ATTRIBUTES;
  }
}

export function saveStoredAttributes(attributes: GlobalAttribute[]): void {
  void saveAttributesToSupabase(attributes);
}

// =========================================================================
// CONFIGURACIONES GENERALES Y CUOTAS (Supabase Storage `system/settings.json`)
// =========================================================================
let memorySettingsCache: StoreSettings | null = null;
let memorySettingsFetchedAt = 0;
let inFlightSettingsPromise: Promise<StoreSettings> | null = null;
let isFetchingSettings = false;

export async function fetchStoreSettings(force = false): Promise<StoreSettings> {
  if (!force && memorySettingsCache && Date.now() - memorySettingsFetchedAt < 60_000) {
    return memorySettingsCache;
  }
  if (!force && inFlightSettingsPromise) {
    return inFlightSettingsPromise;
  }

  inFlightSettingsPromise = (async () => {
    try {
      const remote = await readSystemJson<StoreSettings>("settings.json");
      if (remote && Array.isArray(remote.installments)) {
        const normalized: StoreSettings = {
          ...DEFAULT_STORE_SETTINGS,
          ...remote,
          transferDiscountEnabled:
            remote.transferDiscountEnabled !== undefined
              ? Boolean(remote.transferDiscountEnabled)
              : DEFAULT_STORE_SETTINGS.transferDiscountEnabled,
          transferDiscountPercent:
            remote.transferDiscountPercent !== undefined
              ? Number(remote.transferDiscountPercent)
              : DEFAULT_STORE_SETTINGS.transferDiscountPercent,
          whatsappPractica:
            remote.whatsappPractica || DEFAULT_STORE_SETTINGS.whatsappPractica,
          whatsappPremium:
            remote.whatsappPremium || DEFAULT_STORE_SETTINGS.whatsappPremium,
        };
        memorySettingsCache = normalized;
        memorySettingsFetchedAt = Date.now();
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(normalized));
          } catch {}
          window.dispatchEvent(new Event("settings_updated"));
        }
        return normalized;
      }
    } catch (err) {
      console.error("Failed to fetch store settings from Supabase:", err);
    }

    if (memorySettingsCache) return memorySettingsCache;
    if (typeof window !== "undefined") {
      try {
        const item = localStorage.getItem(STORAGE_KEYS.SETTINGS);
        if (item) {
          const parsed = JSON.parse(item) as StoreSettings;
          return { ...DEFAULT_STORE_SETTINGS, ...parsed };
        }
      } catch {}
    }
    return DEFAULT_STORE_SETTINGS;
  })().finally(() => {
    inFlightSettingsPromise = null;
  });

  return inFlightSettingsPromise;
}

export function getStoredSettings(): StoreSettings {
  if (memorySettingsCache) return memorySettingsCache;
  if (typeof window === "undefined") return DEFAULT_STORE_SETTINGS;

  if (!isFetchingSettings) {
    isFetchingSettings = true;
    fetchStoreSettings().finally(() => {
      isFetchingSettings = false;
    });
  }

  try {
    const item = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (item) {
      return { ...DEFAULT_STORE_SETTINGS, ...(JSON.parse(item) as StoreSettings) };
    }
    return DEFAULT_STORE_SETTINGS;
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

async function batchUpdateProductsCustomDimensions(
  productsToUpdate: Product[]
): Promise<number> {
  if (productsToUpdate.length === 0) return 0;

  const nowIso = new Date().toISOString();
  const updatedById = new Map<string, Product>();
  const CHUNK_SIZE = 20;

  for (let i = 0; i < productsToUpdate.length; i += CHUNK_SIZE) {
    const chunk = productsToUpdate.slice(i, i + CHUNK_SIZE);
    const results = await Promise.all(
      chunk.map(async (prod) => {
        const cleanDimensions = JSON.parse(
          JSON.stringify(mapProductToSupabaseRow(prod).dimensions)
        );
        const { error } = await supabase
          .from("products")
          .update({ dimensions: cleanDimensions, updated_at: nowIso })
          .eq("id", prod.id);
        return { prod, error };
      })
    );

    for (const { prod, error } of results) {
      if (!error) {
        updatedById.set(prod.id, { ...prod, updatedAt: nowIso.split("T")[0] });
      } else {
        console.error("Batch update product dimensions error:", prod.id, error);
      }
    }
  }

  if (updatedById.size > 0) {
    const patchList = (list: Product[] | null) =>
      list ? list.map((p) => updatedById.get(p.id) || p) : list;
    memoryProductsCache = patchList(memoryProductsCache);
    memoryFullProductsCache = patchList(memoryFullProductsCache);
    updatedById.forEach((updated) => {
      if (updated.slug) {
        productBySlugCache.set(updated.slug, updated);
      }
    });
    clearCatalogPageStorageCache();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("products_updated"));
    }
  }

  return updatedById.size;
}

export async function saveStoreSettingsToSupabase(
  settings: StoreSettings,
  applyScope: "non_custom" | "all" | "by_category" = "non_custom",
  scopeTarget: "installments" | "transfer" = "installments",
  categorySlugs: string[] = []
): Promise<{ success: boolean; clearedCustomCount: number; updatedCategoryCount: number }> {
  const payload: StoreSettings = {
    ...DEFAULT_STORE_SETTINGS,
    ...settings,
    updatedAt: new Date().toISOString(),
  };

  if (applyScope === "by_category") {
    if (!categorySlugs || categorySlugs.length === 0) {
      return { success: false, clearedCustomCount: 0, updatedCategoryCount: 0 };
    }
    try {
      const allProducts = await fetchProducts({ full: true });
      const matchingProducts = allProducts.filter((p) =>
        productMatchesAnyCategory(p, categorySlugs)
      );

      const transferPct =
        payload.transferDiscountEnabled !== false
          ? Math.max(0, Math.min(100, Number(payload.transferDiscountPercent ?? 20)))
          : 0;

      const patchedProducts: Product[] = matchingProducts.map((prod) =>
        scopeTarget === "transfer"
          ? {
              ...prod,
              customTransferDiscountEnabled: true,
              customTransferDiscountPercent: transferPct,
            }
          : {
              ...prod,
              customInstallmentsEnabled: true,
              customInstallments: payload.installments,
            }
      );

      const updatedCategoryCount = await batchUpdateProductsCustomDimensions(patchedProducts);
      return {
        success: patchedProducts.length === 0 || updatedCategoryCount > 0,
        clearedCustomCount: 0,
        updatedCategoryCount,
      };
    } catch (err) {
      console.error("Error applying settings by category:", err);
      return { success: false, clearedCustomCount: 0, updatedCategoryCount: 0 };
    }
  }

  memorySettingsCache = payload;
  memorySettingsFetchedAt = Date.now();
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(payload));
      window.dispatchEvent(new Event("settings_updated"));
    } catch (err) {
      console.error("Error saving settings locally:", err);
    }
  }

  const ok = await writeSystemJson("settings.json", payload);
  let clearedCustomCount = 0;

  // Si se elige aplicar globalmente a TODOS los productos, limpiar configuraciones individuales del módulo guardado
  if (applyScope === "all") {
    try {
      const allProducts = await fetchProducts({ full: true });
      const customProducts =
        scopeTarget === "transfer"
          ? allProducts.filter((p) => p.customTransferDiscountEnabled)
          : allProducts.filter((p) => p.customInstallmentsEnabled);

      const cleanedList: Product[] = customProducts.map((prod) =>
        scopeTarget === "transfer"
          ? {
              ...prod,
              customTransferDiscountEnabled: false,
              customTransferDiscountPercent: undefined,
            }
          : {
              ...prod,
              customInstallmentsEnabled: false,
              customInstallments: undefined,
            }
      );

      clearedCustomCount = await batchUpdateProductsCustomDimensions(cleanedList);
    } catch (err) {
      console.error("Error resetting custom product settings:", err);
    }
  }

  return { success: ok, clearedCustomCount, updatedCategoryCount: 0 };
}

/**
 * Obtiene las cuotas activas aplicables a un producto específico.
 */
export function getEffectiveInstallmentsForProduct(
  product: Product,
  globalSettings: StoreSettings
): InstallmentPlan[] {
  const sourcePlans =
    product.customInstallmentsEnabled && Array.isArray(product.customInstallments)
      ? product.customInstallments
      : globalSettings.installments || [];

  return sourcePlans.filter((plan) => plan.isActive && plan.count > 0);
}

/**
 * Obtiene la cuota destacada marcada para mostrarse en el catálogo y en el resumen de ficha.
 */
export function getFeaturedInstallmentForProduct(
  product: Product,
  globalSettings: StoreSettings
): InstallmentPlan | null {
  const activePlans = getEffectiveInstallmentsForProduct(product, globalSettings);
  if (activePlans.length === 0) return null;
  return activePlans.find((p) => p.isFeaturedCatalog) || activePlans[0];
}

/**
 * Calcula el monto por cuota, el total y el texto formateado de una opción de financiación.
 */
export function calculateInstallment(
  basePrice: number,
  plan: InstallmentPlan
): { perInstallment: number; totalAmount: number; formattedText: string } {
  const rate = plan.hasInterest && plan.interestPercent ? Number(plan.interestPercent) : 0;
  const totalAmount = Math.round(basePrice * (1 + rate / 100));
  const perInstallment = Math.round(totalAmount / Math.max(1, plan.count));
  const fixedText = plan.isFixed ? " fijas" : "";
  const interestText = plan.hasInterest ? "con interés" : "sin interés";
  const formattedText = `${plan.count} cuotas${fixedText} ${interestText} de ${formatCurrency(perInstallment)}`;
  return { perInstallment, totalAmount, formattedText };
}

/**
 * Resuelve el descuento contado / transferencia bancaria efectivo para un producto.
 */
export function getEffectiveTransferDiscount(
  product: Product,
  globalSettings: StoreSettings
): { enabled: boolean; percent: number } {
  if (product.customTransferDiscountEnabled) {
    const pct = Math.max(0, Math.min(100, Number(product.customTransferDiscountPercent ?? 0)));
    return { enabled: pct > 0, percent: pct };
  }
  const globalEnabled = globalSettings.transferDiscountEnabled !== false;
  const globalPct = Math.max(0, Math.min(100, Number(globalSettings.transferDiscountPercent ?? 20)));
  return { enabled: globalEnabled && globalPct > 0, percent: globalPct };
}

/**
 * Calcula el precio final abonando de contado / transferencia bancaria.
 */
export function calculateTransferPrice(basePrice: number, percent: number): number {
  return Math.round(basePrice * (1 - Math.max(0, Math.min(100, percent)) / 100));
}

/**
 * Limpia un número telefónico dejando solo dígitos para enlaces wa.me.
 */
export function sanitizeWhatsappPhone(phone?: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  return digits || "5492616843330";
}

/**
 * Devuelve el número de WhatsApp configurado para la línea comercial indicada.
 */
export function getWhatsappNumberForLine(
  linea: "practica" | "premium" | "general" | string | undefined,
  settings?: StoreSettings
): string {
  const cfg = settings || getStoredSettings();
  if (linea === "premium") {
    return sanitizeWhatsappPhone(cfg.whatsappPremium || cfg.whatsappPractica);
  }
  return sanitizeWhatsappPhone(cfg.whatsappPractica || cfg.whatsappPremium);
}

// =========================================================================
// PROVEEDORES (Tabla `suppliers` en Supabase + Cache + Evento `suppliers_updated`)
// =========================================================================
export function mapSupabaseRowToSupplier(row: any): Supplier {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    contact: row.contact || undefined,
    notes: row.notes || undefined,
    createdAt: row.created_at || undefined,
    updatedAt: row.updated_at || undefined,
  };
}

export function mapSupplierToSupabaseRow(s: Supplier): any {
  return {
    id: s.id,
    name: s.name.trim(),
    slug: s.slug.trim(),
    contact: s.contact?.trim() || null,
    notes: s.notes?.trim() || null,
    updated_at: new Date().toISOString(),
  };
}

let memorySuppliersCache: Supplier[] | null = null;
let inFlightSuppliersPromise: Promise<Supplier[]> | null = null;
let isFetchingSuppliers = false;

function persistSuppliersCache(suppliers: Supplier[], dispatch = true) {
  const sorted = [...suppliers].sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
  memorySuppliersCache = sorted;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(sorted));
    } catch {}
    if (dispatch) {
      window.dispatchEvent(new Event("suppliers_updated"));
    }
  }
  return sorted;
}

export async function fetchSuppliers(): Promise<Supplier[]> {
  if (inFlightSuppliersPromise) {
    return inFlightSuppliersPromise;
  }

  inFlightSuppliersPromise = (async () => {
    try {
      const { data, error } = await supabase
        .from("suppliers")
        .select("*")
        .order("name", { ascending: true });

      if (!error && Array.isArray(data)) {
        const mapped = data.map(mapSupabaseRowToSupplier);
        return persistSuppliersCache(mapped, true);
      }
      if (error) {
        console.error("Error fetching suppliers from Supabase:", error);
      }
    } catch (err) {
      console.error("Failed to fetch suppliers from Supabase:", err);
    }

    if (memorySuppliersCache) return memorySuppliersCache;
    if (typeof window !== "undefined") {
      try {
        const item = localStorage.getItem(STORAGE_KEYS.SUPPLIERS);
        if (item) return JSON.parse(item) as Supplier[];
      } catch {}
    }
    return [];
  })().finally(() => {
    inFlightSuppliersPromise = null;
  });

  return inFlightSuppliersPromise;
}

export function getStoredSuppliers(): Supplier[] {
  if (memorySuppliersCache) return memorySuppliersCache;
  if (typeof window === "undefined") return [];

  if (!isFetchingSuppliers) {
    isFetchingSuppliers = true;
    fetchSuppliers().finally(() => {
      isFetchingSuppliers = false;
    });
  }

  try {
    const item = localStorage.getItem(STORAGE_KEYS.SUPPLIERS);
    return item ? (JSON.parse(item) as Supplier[]) : [];
  } catch {
    return [];
  }
}

export async function createSupplierInSupabase(input: {
  name: string;
  contact?: string;
  notes?: string;
}): Promise<{ success: boolean; data?: Supplier; error?: string }> {
  const current = memorySuppliersCache ?? (await fetchSuppliers());
  const validation = validateSupplierName(input.name, current);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  const now = new Date().toISOString();
  const newSupplier: Supplier = {
    id: `sup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: validation.trimmedName,
    slug: validation.slug,
    contact: input.contact?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const { data, error } = await supabase
      .from("suppliers")
      .insert({
        ...mapSupplierToSupabaseRow(newSupplier),
        created_at: now,
      })
      .select()
      .maybeSingle();

    if (error) {
      const msg =
        error.code === "23505"
          ? "Ya existe un proveedor con ese nombre o identificador."
          : error.message || "Error al crear proveedor en Supabase.";
      return { success: false, error: msg };
    }

    const saved = data ? mapSupabaseRowToSupplier(data) : newSupplier;
    persistSuppliersCache([...current.filter((s) => s.id !== saved.id), saved], true);
    return { success: true, data: saved };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error inesperado al crear proveedor." };
  }
}

export async function updateSupplierInSupabase(
  supplier: Supplier
): Promise<{ success: boolean; data?: Supplier; error?: string }> {
  const current = memorySuppliersCache ?? (await fetchSuppliers());
  const validation = validateSupplierName(supplier.name, current, supplier.id);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  const normalizedSupplier: Supplier = {
    ...supplier,
    name: validation.trimmedName,
    slug: validation.slug,
    contact: supplier.contact?.trim() || undefined,
    notes: supplier.notes?.trim() || undefined,
  };

  try {
    const { data, error } = await supabase
      .from("suppliers")
      .update(mapSupplierToSupabaseRow(normalizedSupplier))
      .eq("id", supplier.id)
      .select()
      .maybeSingle();

    if (error) {
      const msg =
        error.code === "23505"
          ? "Ya existe un proveedor con ese nombre o identificador."
          : error.message || "Error al actualizar proveedor en Supabase.";
      return { success: false, error: msg };
    }

    const saved = data ? mapSupabaseRowToSupplier(data) : normalizedSupplier;
    persistSuppliersCache(
      current.map((s) => (s.id === saved.id ? saved : s)),
      true
    );
    return { success: true, data: saved };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error inesperado al actualizar proveedor." };
  }
}

export async function deleteSupplierFromSupabase(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.from("suppliers").delete().eq("id", id);
    if (error) {
      return { success: false, error: error.message || "Error al eliminar proveedor en Supabase." };
    }

    const current = memorySuppliersCache || getStoredSuppliers();
    persistSuppliersCache(
      current.filter((s) => s.id !== id),
      true
    );

    catalogPageCache.clear();

    if (memoryFullProductsCache) {
      memoryFullProductsCache = memoryFullProductsCache.map((p) =>
        p.supplierId === id ? { ...p, supplierId: null } : p
      );
    }

    if (memoryProductsCache) {
      let changed = false;
      memoryProductsCache = memoryProductsCache.map((p) => {
        if (p.supplierId === id) {
          changed = true;
          return { ...p, supplierId: null };
        }
        return p;
      });
      if (changed && typeof window !== "undefined") {
        window.dispatchEvent(new Event("products_updated"));
      }
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error inesperado al eliminar proveedor." };
  }
}
