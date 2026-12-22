import type { Product, Supplier } from "./types";

/**
 * Separa los IDs de proveedor reales de la opción especial "none" (sin proveedor)
 * para armar consultas precisas en Supabase sin perder filas.
 */
export function parseSupplierFilterIds(supplierIds?: string[]): {
  includeNone: boolean;
  realIds: string[];
  hasFilter: boolean;
} {
  if (!Array.isArray(supplierIds) || supplierIds.length === 0) {
    return { includeNone: false, realIds: [], hasFilter: false };
  }
  const unique = Array.from(new Set(supplierIds.map((id) => id.trim()).filter(Boolean)));
  const includeNone = unique.includes("none");
  const realIds = unique.filter((id) => id !== "none");
  return {
    includeNone,
    realIds,
    hasFilter: includeNone || realIds.length > 0,
  };
}

/**
 * Normaliza texto para búsqueda insensible a mayúsculas y tildes.
 */
export function normalizeSearchText(value: string): string {
  return (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Normaliza un nombre de proveedor para comparaciones de unicidad (trim + minúsculas).
 */
export function normalizeSupplierName(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Genera un slug URL-safe a partir del nombre del proveedor.
 */
export function slugifySupplierName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Valida que el nombre de proveedor sea obligatorio y no duplique otro existente
 * (comparando por nombre normalizado y slug), excluyendo opcionalmente `excludeId`.
 */
export function validateSupplierName(
  name: string,
  existingSuppliers: Supplier[],
  excludeId?: string
): { valid: boolean; error?: string; trimmedName: string; slug: string } {
  const trimmedName = name.trim();
  if (!trimmedName) {
    return { valid: false, error: "El nombre del proveedor es obligatorio.", trimmedName: "", slug: "" };
  }

  const normalized = normalizeSupplierName(trimmedName);
  const slug = slugifySupplierName(trimmedName);
  if (!slug) {
    return {
      valid: false,
      error: "El nombre del proveedor debe incluir al menos una letra o número.",
      trimmedName,
      slug: "",
    };
  }

  const duplicate = existingSuppliers.find((s) => {
    if (excludeId && s.id === excludeId) return false;
    return normalizeSupplierName(s.name) === normalized || s.slug === slug;
  });

  if (duplicate) {
    return {
      valid: false,
      error: `Ya existe un proveedor llamado "${duplicate.name}".`,
      trimmedName,
      slug,
    };
  }

  return { valid: true, trimmedName, slug };
}

/**
 * Filtra el listado de productos del panel /admin por categoría, subcategoría, proveedor y búsqueda.
 */
export function filterAdminProducts(
  products: Product[],
  filters: {
    category?: string;
    categories?: string[];
    subcategory?: string;
    subcategories?: string[];
    supplierId?: string;
    supplierIds?: string[];
    status?: "all" | "enabled" | "disabled";
    search?: string;
  }
): Product[] {
  const cats =
    filters.categories && filters.categories.length > 0
      ? filters.categories
      : filters.category && filters.category !== "all"
      ? [filters.category]
      : [];
  const subcats =
    filters.subcategories && filters.subcategories.length > 0
      ? filters.subcategories
      : filters.subcategory && filters.subcategory !== "all"
      ? [filters.subcategory]
      : [];
  const sups =
    filters.supplierIds && filters.supplierIds.length > 0
      ? filters.supplierIds
      : filters.supplierId && filters.supplierId !== "all"
      ? [filters.supplierId]
      : [];
  const status = filters.status || "all";
  const qWords = normalizeSearchText(filters.search || "")
    .split(/\s+/)
    .filter(Boolean);

  return products.filter((p) => {
    if (status === "enabled" && p.enabled === false) return false;
    if (status === "disabled" && p.enabled !== false) return false;

    if (cats.length > 0) {
      const matchCat = cats.some(
        (cat) => p.category === cat || Boolean(p.categories && p.categories.includes(cat))
      );
      if (!matchCat) return false;
    }
    if (subcats.length > 0) {
      const matchSub = subcats.some(
        (subcat) =>
          p.subcategory === subcat || Boolean(p.subcategories && p.subcategories.includes(subcat))
      );
      if (!matchSub) return false;
    }
    if (sups.length > 0) {
      const wantsNone = sups.includes("none");
      const matchesNone = wantsNone && !p.supplierId;
      const matchesReal = Boolean(p.supplierId && sups.includes(p.supplierId));
      if (!matchesNone && !matchesReal) return false;
    }
    if (qWords.length > 0) {
      const haystack = normalizeSearchText(`${p.title} ${p.sku || ""} ${p.slug || ""}`);
      return qWords.every((word) => haystack.includes(word));
    }
    return true;
  });
}

/**
 * Devuelve true si un producto pertenece a alguna de las categorías indicadas.
 */
export function productMatchesAnyCategory(product: Product, categorySlugs: string[]): boolean {
  if (!categorySlugs || categorySlugs.length === 0) return false;
  const targetSet = new Set(categorySlugs.map((s) => s.trim().toLowerCase()).filter(Boolean));
  if (targetSet.size === 0) return false;
  if (product.category && targetSet.has(product.category.trim().toLowerCase())) {
    return true;
  }
  if (Array.isArray(product.categories)) {
    return product.categories.some((cat) => cat && targetSet.has(cat.trim().toLowerCase()));
  }
  return false;
}
