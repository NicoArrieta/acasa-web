"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { getStoredProducts, formatCurrency, fetchProducts, getStoredCategories, fetchCategories } from "@/lib/store";
import { CATEGORIES } from "@/lib/data";
import { Product, Category } from "@/lib/types";
import ProductCard from "@/components/ProductCard";
import PriceRangeFilter from "@/components/PriceRangeFilter";
import { Search, RotateCcw, Zap, ChevronLeft, ChevronRight } from "lucide-react";

const PRODUCTS_PER_PAGE = 16;

function generatePageNumbers(currentPage: number, totalPages: number): (number | string)[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, "...", totalPages];
  }
  if (currentPage >= totalPages - 3) {
    return [1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
}

export interface ProductsCatalogProps {
  initialCategory?: string;
  initialLinea?: string;
  customHeader?: React.ReactNode;
  containerClassName?: string;
}

const CATALOG_PILL_CATEGORIES: { slug: string; name: string }[] = [
  { slug: "deco", name: "DECO" },
  { slug: "comedor", name: "COMEDOR" },
  { slug: "dormitorio", name: "DORMITORIO" },
  { slug: "living", name: "LIVING" },
  { slug: "muebles-tv", name: "MUEBLES TV" },
  { slug: "colchones", name: "COLCHONES" },
  { slug: "exterior", name: "EXTERIOR" },
];

const COLCHONES_SUBCATS = new Set([
  "colchones",
  "conjuntos-de-colchon-y-sommier",
  "bases-de-sommier",
]);

const PILL_CATEGORY_MAP: Record<string, string[]> = {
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

export default function ProductsCatalog({
  initialCategory,
  initialLinea,
  customHeader,
  containerClassName,
}: ProductsCatalogProps) {
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get("categoria") || initialCategory || "todas";
  const subcategoryParam = searchParams.get("sub") || "";
  const queryParam = searchParams.get("buscar") || "";
  const lineaParam = searchParams.get("linea") || initialLinea || "";
  const minParam = searchParams.get("min");
  const maxParam = searchParams.get("max");

  const [products, setProducts] = useState<Product[]>(() => getStoredProducts());
  const [isLoading, setIsLoading] = useState<boolean>(() => getStoredProducts().length === 0);
  const [categories, setCategories] = useState<Category[]>(CATEGORIES);
  const [selectedCategory, setSelectedCategory] = useState<string>(categoryParam);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(subcategoryParam);
  const [selectedLinea, setSelectedLinea] = useState<string>(lineaParam);
  const [only48hs, setOnly48hs] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>(queryParam);
  const [sortBy, setSortBy] = useState<string>("featured");
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Load products from store / Supabase
  useEffect(() => {
    const cached = getStoredProducts();
    if (cached && cached.length > 0) {
      setProducts(cached);
      setIsLoading(false);
    }
    fetchProducts()
      .then((live) => {
        if (live && live.length > 0) {
          setProducts(live);
        }
      })
      .finally(() => {
        setIsLoading(false);
      });

    const handleUpdate = () => {
      const updated = getStoredProducts();
      if (updated && updated.length > 0) {
        setProducts(updated);
        setIsLoading(false);
      }
    };
    window.addEventListener("products_updated", handleUpdate);
    return () => window.removeEventListener("products_updated", handleUpdate);
  }, []);

  // Load categories from store / Supabase
  useEffect(() => {
    setCategories(getStoredCategories());
    fetchCategories().then((live) => {
      if (live && live.length > 0) {
        setCategories(live);
      }
    });
    const handleCatUpdate = () => {
      setCategories(getStoredCategories());
    };
    window.addEventListener("categories_updated", handleCatUpdate);
    return () => window.removeEventListener("categories_updated", handleCatUpdate);
  }, []);

  // Sync URL parameters
  useEffect(() => {
    if (categoryParam) setSelectedCategory(categoryParam);
    if (subcategoryParam) setSelectedSubcategory(subcategoryParam);
    if (queryParam) setSearchTerm(queryParam);
    if (lineaParam) setSelectedLinea(lineaParam);
  }, [categoryParam, subcategoryParam, queryParam, lineaParam]);

  const activeCategoryObj = useMemo(() => {
    const direct = categories.find((c) => c.slug === selectedCategory);
    if (selectedCategory === "colchones") {
      const dorm = categories.find((c) => c.slug === "dormitorio");
      return {
        id: "colchones",
        slug: "colchones",
        name: "COLCHONES",
        subcategories: (dorm?.subcategories || []).filter((s) =>
          COLCHONES_SUBCATS.has(s.slug)
        ),
      } as Category;
    }
    if (selectedCategory === "dormitorio" && direct) {
      return {
        ...direct,
        subcategories: (direct.subcategories || []).filter(
          (s) => !COLCHONES_SUBCATS.has(s.slug)
        ),
      };
    }
    if (selectedCategory === "muebles-tv") {
      return categories.find((c) => c.slug === "muebles-de-tv") || direct;
    }
    if (PILL_CATEGORY_MAP[selectedCategory]) {
      const mappedSlugs = PILL_CATEGORY_MAP[selectedCategory].filter(
        (s) => s !== selectedCategory
      );
      const subItems = mappedSlugs
        .map((s) => categories.find((c) => c.slug === s))
        .filter((c): c is Category => Boolean(c))
        .map((c) => ({ slug: c.slug, name: c.name }));
      if (subItems.length > 0) {
        return {
          id: selectedCategory,
          slug: selectedCategory,
          name:
            CATALOG_PILL_CATEGORIES.find((p) => p.slug === selectedCategory)
              ?.name || selectedCategory,
          subcategories: subItems,
        } as Category;
      }
    }
    return direct;
  }, [categories, selectedCategory]);

  // Compute overall min and max price bounds across catalog products
  const { minBound, maxBound } = useMemo(() => {
    if (!products || products.length === 0) {
      return { minBound: 0, maxBound: 1500000 };
    }
    let min = Infinity;
    let max = -Infinity;
    products.forEach((p) => {
      const price = p.salePrice ?? p.regularPrice;
      if (price > 0 && price < min) min = price;
      if (price > max) max = price;
    });
    if (!Number.isFinite(min)) min = 0;
    if (!Number.isFinite(max) || max <= 0) max = 1500000;
    return {
      minBound: Math.floor(min / 10000) * 10000,
      maxBound: Math.ceil(max / 10000) * 10000,
    };
  }, [products]);

  // Price range state
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 1500000]);
  const [isPriceFilterActive, setIsPriceFilterActive] = useState<boolean>(false);

  // Initialize or update priceRange once minBound and maxBound are ready
  useEffect(() => {
    if (minParam || maxParam) {
      const initialMin = minParam ? Number(minParam) : minBound;
      const initialMax = maxParam ? Number(maxParam) : maxBound;
      setPriceRange([initialMin, initialMax]);
      setIsPriceFilterActive(true);
    } else if (!isPriceFilterActive && minBound !== undefined && maxBound !== undefined) {
      setPriceRange([minBound, maxBound]);
    }
  }, [minBound, maxBound, minParam, maxParam]);

  const handlePriceRangeChange = (range: [number, number]) => {
    setPriceRange(range);
    setIsPriceFilterActive(true);
  };

  const handleResetPriceFilter = () => {
    setPriceRange([minBound, maxBound]);
    setIsPriceFilterActive(false);
  };

  // Filtered and sorted products
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        // Exclude dummy placeholder products
        if (p.title.toLowerCase().trim() === "producto") {
          return false;
        }

        // Category filter
        if (selectedCategory !== "todas") {
          if (selectedCategory === "colchones") {
            const isColchon =
              p.category === "colchones" ||
              p.categories?.includes("colchones") ||
              COLCHONES_SUBCATS.has(p.subcategory || "") ||
              Boolean(p.subcategories?.some((s) => COLCHONES_SUBCATS.has(s)));
            if (!isColchon) return false;
          } else if (selectedCategory === "dormitorio") {
            const isDorm =
              p.category === "dormitorio" || p.categories?.includes("dormitorio");
            const isColchonOnly =
              COLCHONES_SUBCATS.has(p.subcategory || "") &&
              !p.subcategories?.some((s) => !COLCHONES_SUBCATS.has(s));
            if (!isDorm || isColchonOnly) return false;
          } else if (PILL_CATEGORY_MAP[selectedCategory]) {
            const allowed = PILL_CATEGORY_MAP[selectedCategory];
            const matchesMapped =
              allowed.includes(p.category) ||
              Boolean(p.categories?.some((c) => allowed.includes(c)));
            if (!matchesMapped) return false;
          } else if (
            p.category !== selectedCategory &&
            !(p.categories && p.categories.includes(selectedCategory))
          ) {
            return false;
          }
        }
        // Subcategory filter (supports both product subcategory slugs and mapped Excel category slugs)
        if (
          selectedSubcategory &&
          p.subcategory !== selectedSubcategory &&
          !(p.subcategories && p.subcategories.includes(selectedSubcategory)) &&
          p.category !== selectedSubcategory &&
          !(p.categories && p.categories.includes(selectedSubcategory))
        ) {
          return false;
        }
        // Linea filter (practica vs premium vs ambas)
        if (selectedLinea && selectedLinea !== "todas") {
          if (p.linea !== selectedLinea && p.linea !== "ambas") {
            return false;
          }
        }
        // Only 48hs delivery filter
        if (only48hs && !p.entrega48hs) {
          return false;
        }
        // Search query filter
        if (searchTerm.trim()) {
          const term = searchTerm.toLowerCase();
          const matchesTitle = p.title.toLowerCase().includes(term);
          const matchesDesc = p.description.toLowerCase().includes(term);
          const matchesSku = p.sku?.toLowerCase().includes(term);
          if (!matchesTitle && !matchesDesc && !matchesSku) return false;
        }
        // Price Range filter
        if (isPriceFilterActive) {
          const price = p.salePrice ?? p.regularPrice;
          if (price <= 0 || price < priceRange[0] || price > priceRange[1]) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        const priceA = a.salePrice ?? a.regularPrice;
        const priceB = b.salePrice ?? b.regularPrice;
        if (sortBy === "price-asc") {
          const effA = priceA > 0 ? priceA : Number.MAX_SAFE_INTEGER;
          const effB = priceB > 0 ? priceB : Number.MAX_SAFE_INTEGER;
          return effA - effB;
        }
        if (sortBy === "price-desc") return priceB - priceA;
        if (sortBy === "newest")
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
      });
  }, [
    products,
    selectedCategory,
    selectedSubcategory,
    selectedLinea,
    only48hs,
    searchTerm,
    sortBy,
    isPriceFilterActive,
    priceRange,
  ]);

  // Reset page when any filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [
    selectedCategory,
    selectedSubcategory,
    selectedLinea,
    only48hs,
    searchTerm,
    sortBy,
    isPriceFilterActive,
    priceRange,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE));

  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * PRODUCTS_PER_PAGE;
    return filteredProducts.slice(start, start + PRODUCTS_PER_PAGE);
  }, [filteredProducts, currentPage]);

  return (
    <div className={containerClassName ?? "w-[90%] mx-auto py-[3vh] sm:py-[5vh]"}>
      {/* Clean Catalog Header */}
      {customHeader ? (
        <div className="mb-[2.5vh] sm:mb-[3vh]">
          {customHeader}
          <p className="text-[3.2vw] sm:text-[1.4vw] lg:text-[0.75vw] text-gray-500 mt-[1.2vh] uppercase tracking-widest">
            {isLoading && filteredProducts.length === 0 ? (
              <span className="inline-block h-3 w-36 bg-gray-200 rounded animate-pulse align-middle" />
            ) : filteredProducts.length > 0 ? (
              `Mostrando ${Math.min((currentPage - 1) * PRODUCTS_PER_PAGE + 1, filteredProducts.length)}–${Math.min(
                currentPage * PRODUCTS_PER_PAGE,
                filteredProducts.length
              )} de ${filteredProducts.length} ${
                filteredProducts.length === 1 ? "producto" : "productos"
              }`
            ) : (
              "0 productos"
            )}
          </p>
        </div>
      ) : (
        <div className="mb-[2.5vh] sm:mb-[3vh]">
          <div className="flex items-center space-x-[2vw] sm:space-x-[0.8vw]">
            <h1 className="font-heading text-[6.5vw] sm:text-[3.8vw] lg:text-[2.5vw] font-bold uppercase tracking-wider text-black">
              {selectedCategory === "todas"
                ? selectedLinea === "practica"
                  ? "LÍNEA PRÁCTICA"
                  : selectedLinea === "premium"
                  ? "LÍNEA PREMIUM"
                  : "PRODUCTOS"
                : activeCategoryObj?.name || selectedCategory.toUpperCase()}
            </h1>
            {selectedCategory !== "todas" && (
              <span className="text-[2.8vw] sm:text-[1.3vw] lg:text-[0.75vw] bg-black text-white uppercase tracking-widest px-[2.5vw] sm:px-[1.2vw] lg:px-[0.7vw] py-[0.4vh] sm:py-[0.25vh] rounded-full font-semibold">
                Categoría
              </span>
            )}
          </div>
          <p className="text-[3.2vw] sm:text-[1.4vw] lg:text-[0.75vw] text-gray-500 mt-[0.5vh] uppercase tracking-widest">
            {isLoading && filteredProducts.length === 0 ? (
              <span className="inline-block h-3 w-36 bg-gray-200 rounded animate-pulse align-middle" />
            ) : filteredProducts.length > 0 ? (
              `Mostrando ${Math.min((currentPage - 1) * PRODUCTS_PER_PAGE + 1, filteredProducts.length)}–${Math.min(
                currentPage * PRODUCTS_PER_PAGE,
                filteredProducts.length
              )} de ${filteredProducts.length} ${
                filteredProducts.length === 1 ? "producto" : "productos"
              }`
            ) : (
              "0 productos"
            )}
          </p>
        </div>
      )}

      {/* Filter and Sort Toolbar */}
      <div className="flex flex-col gap-[2vh] pb-[2vh] border-b border-gray-200">
        {/* Categories Pills - Smooth horizontal swipe on mobile, clean wrap on desktop */}
        <div className="flex items-center space-x-[2.2vw] sm:space-x-0 sm:flex-wrap sm:gap-x-[0.65vw] sm:gap-y-[0.9vh] overflow-x-auto sm:overflow-visible pb-[1.2vh] scrollbar-none -mx-[5vw] px-[5vw] sm:mx-0 sm:px-0">
          <button
            onClick={() => {
              setSelectedCategory("todas");
              setSelectedSubcategory("");
            }}
            className={`text-[3.6vw] sm:text-[1.6vw] lg:text-[0.95vw] font-semibold uppercase tracking-wider px-[4.6vw] sm:px-[2.4vw] lg:px-[1.5vw] py-[1.2vh] sm:py-[1vh] rounded-full whitespace-nowrap transition-all cursor-pointer ${
              selectedCategory === "todas"
                ? "bg-black text-white font-bold shadow-xs"
                : "bg-gray-100 text-gray-800 hover:bg-gray-200"
            }`}
          >
            Todos
          </button>
          {CATALOG_PILL_CATEGORIES.map((cat) => (
            <button
              key={cat.slug}
              onClick={() => {
                setSelectedCategory(cat.slug);
                setSelectedSubcategory("");
              }}
              className={`text-[3.6vw] sm:text-[1.6vw] lg:text-[0.95vw] font-semibold uppercase tracking-wider px-[4.6vw] sm:px-[2.4vw] lg:px-[1.5vw] py-[1.2vh] sm:py-[1vh] rounded-full whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === cat.slug
                  ? "bg-black text-white font-bold shadow-xs"
                  : "bg-gray-100 text-gray-800 hover:bg-gray-200"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Toolbar Controls: Search, Sort & Subtle Price Filter Popover */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-[1.5vh] sm:gap-[1vw]">
          {/* Search box - Full width on mobile */}
          <div className="relative w-full sm:w-[22vw] lg:w-[15vw]">
            <input
              type="text"
              placeholder="Buscar productos..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-[3.4vw] sm:text-[1.4vw] lg:text-[0.8vw] pl-[8vw] sm:pl-[3vw] lg:pl-[2vw] pr-[7vw] sm:pr-[2vw] py-[1vh] sm:py-[0.8vh] border border-gray-300 rounded-md outline-none focus:border-black bg-white"
            />
            <Search className="w-[3.8vw] sm:w-[1.6vw] lg:w-[0.85vw] h-[3.8vw] sm:h-[1.6vw] lg:h-[0.85vw] absolute left-[2.5vw] sm:left-[1vw] lg:left-[0.6vw] top-1/2 -translate-y-1/2 text-gray-400" />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-[2.5vw] sm:right-[1vw] lg:right-[0.6vw] top-1/2 -translate-y-1/2 text-gray-400 hover:text-black text-[3.4vw] sm:text-[1.4vw] lg:text-[0.8vw]"
              >
                ✕
              </button>
            )}
          </div>

          {/* Sort & Price Filter Controls */}
          <div className="flex flex-wrap items-center gap-[2vw] sm:gap-[0.8vw]">
            {/* 48hs Fast Delivery Toggle */}
            <button
              type="button"
              onClick={() => setOnly48hs(!only48hs)}
              className={`inline-flex items-center space-x-[1.2vw] sm:space-x-[0.4vw] text-[3.2vw] sm:text-[1.3vw] lg:text-[0.78vw] uppercase tracking-wider px-[3.5vw] sm:px-[1.6vw] lg:px-[0.9vw] py-[1vh] sm:py-[0.8vh] rounded-md transition-all border whitespace-nowrap cursor-pointer ${
                only48hs
                  ? "bg-[#c25e1a] border-[#c25e1a] text-white font-bold shadow-xs"
                  : "bg-white border-gray-300 text-gray-700 hover:border-gray-400"
              }`}
            >
              <Zap className={`w-[3.4vw] sm:w-[1.4vw] lg:w-[0.8vw] h-[3.4vw] sm:h-[1.4vw] lg:h-[0.8vw] ${only48hs ? "fill-white text-white" : "fill-[#c25e1a] text-[#c25e1a]"}`} />
              <span>Entrega 48hs</span>
            </button>

            {/* Sort Dropdown */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="flex-1 sm:flex-none text-[3.4vw] sm:text-[1.4vw] lg:text-[0.8vw] border border-gray-300 rounded-md px-[3vw] sm:px-[1.8vw] lg:px-[1vw] py-[1vh] sm:py-[0.8vh] outline-none bg-white text-gray-700 focus:border-black cursor-pointer"
            >
              <option value="featured">Destacados</option>
              <option value="price-asc">Menor Precio</option>
              <option value="price-desc">Mayor Precio</option>
              <option value="newest">Más Nuevos</option>
            </select>

            {/* Subtle Price Range Filter (Dropdown Popover) */}
            <PriceRangeFilter
              minBound={minBound}
              maxBound={maxBound}
              priceRange={priceRange}
              onChange={handlePriceRangeChange}
              onReset={handleResetPriceFilter}
              isActive={isPriceFilterActive}
            />
          </div>
        </div>
      </div>

      {/* Subcategories pills (if active category has subcategories) */}
      {activeCategoryObj?.subcategories && activeCategoryObj.subcategories.length > 0 && (
        <div className="flex items-center space-x-[1.8vw] sm:space-x-0 sm:flex-wrap sm:gap-x-[0.5vw] sm:gap-y-[0.7vh] sm:overflow-visible py-[1.2vh] overflow-x-auto border-b border-gray-100 -mx-[5vw] px-[5vw] sm:mx-0 sm:px-0 scrollbar-none">
          <span className="text-[2.8vw] sm:text-[1.2vw] lg:text-[0.68vw] uppercase tracking-wider text-gray-400 font-semibold whitespace-nowrap">
            Subcategoría:
          </span>
          <button
            onClick={() => setSelectedSubcategory("")}
            className={`text-[2.8vw] sm:text-[1.2vw] lg:text-[0.68vw] px-[3vw] sm:px-[1.4vw] lg:px-[0.8vw] py-[0.5vh] sm:py-[0.35vh] rounded-[1vw] sm:rounded-[0.3vw] lg:rounded-[0.2vw] uppercase tracking-wider whitespace-nowrap ${
              selectedSubcategory === ""
                ? "bg-gray-800 text-white font-bold"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            Todas
          </button>
          {activeCategoryObj.subcategories.map((sub) => (
            <button
              key={sub.slug}
              onClick={() => setSelectedSubcategory(sub.slug)}
              className={`text-[2.8vw] sm:text-[1.2vw] lg:text-[0.68vw] px-[3vw] sm:px-[1.4vw] lg:px-[0.8vw] py-[0.5vh] sm:py-[0.35vh] rounded-[1vw] sm:rounded-[0.3vw] lg:rounded-[0.2vw] uppercase tracking-wider whitespace-nowrap ${
                selectedSubcategory === sub.slug
                  ? "bg-gray-800 text-white font-bold"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {sub.name}
            </button>
          ))}
        </div>
      )}

      {/* Active Filter Chips: Price */}
      {isPriceFilterActive && (
        <div className="flex flex-wrap items-center gap-[1.5vw] sm:gap-[0.8vw] pt-[1.2vh]">
          <span className="text-[2.8vw] sm:text-[1.2vw] lg:text-[0.68vw] text-gray-400 uppercase tracking-wider">
            Filtros activos:
          </span>

          <button
            onClick={handleResetPriceFilter}
            className="inline-flex items-center space-x-[1vw] sm:space-x-[0.4vw] bg-gray-100 hover:bg-gray-200 text-black text-[3vw] sm:text-[1.2vw] lg:text-[0.7vw] font-medium px-[2.8vw] sm:px-[1.4vw] lg:px-[0.8vw] py-[0.4vh] sm:py-[0.3vh] rounded-full transition-colors"
          >
            <span>
              Precio: {formatCurrency(priceRange[0])} — {formatCurrency(priceRange[1])}
            </span>
            <span className="text-gray-400 hover:text-black font-bold ml-[0.2vw]">✕</span>
          </button>
        </div>
      )}

      {/* Products Grid: 2 columns on mobile, 3 on tablet, 4 on desktop */}
      {isLoading && filteredProducts.length === 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-[2.5vw] sm:gap-x-[2vw] lg:gap-x-[1.5vw] gap-y-[3vh] sm:gap-y-[4vh] mt-[3vh]">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={`skel-${idx}`}
              className="flex flex-col bg-white overflow-hidden rounded-[2vw] sm:rounded-[1.2vw] lg:rounded-[0.8vw] border border-gray-100 shadow-[0_2px_10px_rgba(0,0,0,0.03)] animate-pulse w-full"
            >
              <div className="aspect-square w-full bg-gray-100" />
              <div className="p-[3.5vw] sm:p-[2vw] lg:p-[1.2vw] flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="h-3.5 bg-gray-100 rounded w-4/5 mx-auto" />
                  <div className="h-3.5 bg-gray-100 rounded w-3/5 mx-auto" />
                </div>
                <div className="space-y-2 pt-2">
                  <div className="h-4 bg-gray-100 rounded w-1/2 mx-auto" />
                  <div className="h-3 bg-gray-100 rounded w-2/3 mx-auto" />
                  <div className="h-4 bg-orange-50 rounded w-2/5 mx-auto" />
                </div>
                <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                  <div className="h-3 bg-gray-100 rounded w-14 hidden sm:block" />
                  <div className="h-8 bg-gray-100 rounded w-full sm:w-28" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="text-center py-[8vh] sm:py-[10vh] bg-gray-50 rounded-[2vw] sm:rounded-[0.3vw] my-[3vh] px-[4vw]">
          <h3 className="font-heading font-bold text-[4.5vw] sm:text-[2vw] lg:text-[1.2vw] uppercase tracking-wider text-black mb-[1vh]">
            No se encontraron productos
          </h3>
          <p className="text-gray-500 text-[3.4vw] sm:text-[1.5vw] lg:text-[0.85vw] mb-[2.5vh] max-w-[80vw] sm:max-w-[40vw] lg:max-w-[30vw] mx-auto">
            {isPriceFilterActive
              ? `No hay productos en el rango de ${formatCurrency(
                  priceRange[0]
                )} a ${formatCurrency(priceRange[1])}${
                  selectedCategory !== "todas"
                    ? ` para ${activeCategoryObj?.name || selectedCategory}`
                    : ""
                }.`
              : "No hay productos que coincidan con los filtros seleccionados."}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-[1.5vh] sm:gap-[1vw]">
            {isPriceFilterActive && (
              <button
                onClick={handleResetPriceFilter}
                className="w-full sm:w-auto inline-flex items-center justify-center space-x-[1vw] sm:space-x-[0.3vw] bg-black text-white text-[3.4vw] sm:text-[1.4vw] lg:text-[0.75vw] uppercase tracking-widest font-bold px-[5vw] sm:px-[2.5vw] lg:px-[1.5vw] py-[1.2vh] sm:py-[0.9vh] rounded-[1vw] sm:rounded-[0.3vw] lg:rounded-[0.2vw] hover:bg-gray-800 transition-colors"
              >
                <RotateCcw className="w-[3.5vw] sm:w-[1.4vw] lg:w-[0.7vw] h-[3.5vw] sm:h-[1.4vw] lg:h-[0.7vw]" />
                <span>Restablecer Precio</span>
              </button>
            )}
            <button
              onClick={() => {
                setSelectedCategory("todas");
                setSelectedSubcategory("");
                setSearchTerm("");
                handleResetPriceFilter();
              }}
              className="w-full sm:w-auto border border-black text-black text-[3.4vw] sm:text-[1.4vw] lg:text-[0.75vw] uppercase tracking-widest font-bold px-[5vw] sm:px-[2.5vw] lg:px-[1.5vw] py-[1.2vh] sm:py-[0.9vh] rounded-[1vw] sm:rounded-[0.3vw] lg:rounded-[0.2vw] hover:bg-black hover:text-white transition-colors"
            >
              Ver Todo el Catálogo
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-[2.5vw] sm:gap-x-[2vw] lg:gap-x-[1.5vw] gap-y-[3vh] sm:gap-y-[4vh] mt-[3vh]">
            {paginatedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                contextLinea={
                  selectedLinea === "practica" || selectedLinea === "premium"
                    ? selectedLinea
                    : undefined
                }
              />
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="mt-[5vh] sm:mt-[6vh] pt-[3vh] border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-[2vh]">
              {/* Range Counter */}
              <p className="text-[3vw] sm:text-[1.3vw] lg:text-[0.8vw] text-gray-500 font-light">
                Página <strong className="font-semibold text-black">{currentPage}</strong> de{" "}
                <strong className="font-semibold text-black">{totalPages}</strong> ({filteredProducts.length} productos en total)
              </p>

              {/* Numbered pagination buttons */}
              <div className="flex items-center space-x-[1.5vw] sm:space-x-[0.4vw]">
                {/* Previous button */}
                <button
                  type="button"
                  onClick={() => {
                    if (currentPage > 1) {
                      setCurrentPage(currentPage - 1);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }
                  }}
                  disabled={currentPage === 1}
                  className={`inline-flex items-center justify-center p-[2vw] sm:p-[0.6vw] rounded-[1vw] sm:rounded-[0.3vw] border text-[3vw] sm:text-[1.2vw] lg:text-[0.8vw] font-medium transition-all ${
                    currentPage === 1
                      ? "border-gray-200 text-gray-300 cursor-not-allowed"
                      : "border-gray-300 text-black hover:bg-black hover:text-white hover:border-black"
                  }`}
                  aria-label="Página anterior"
                >
                  <ChevronLeft className="w-[4vw] sm:w-[1.4vw] lg:w-[1vw] h-[4vw] sm:h-[1.4vw] lg:h-[1vw]" />
                </button>

                {/* Page numbers */}
                {generatePageNumbers(currentPage, totalPages).map((item, idx) => {
                  if (item === "...") {
                    return (
                      <span
                        key={`dots-${idx}`}
                        className="px-[2vw] sm:px-[0.6vw] py-[1vw] sm:py-[0.4vw] text-gray-400 text-[3.2vw] sm:text-[1.3vw] lg:text-[0.85vw]"
                      >
                        ...
                      </span>
                    );
                  }
                  const pageNum = Number(item);
                  const isCurrent = pageNum === currentPage;
                  return (
                    <button
                      key={`page-${pageNum}`}
                      type="button"
                      onClick={() => {
                        setCurrentPage(pageNum);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className={`min-w-[7.5vw] sm:min-w-[2.4vw] h-[7.5vw] sm:h-[2.4vw] rounded-[1vw] sm:rounded-[0.3vw] text-[3.2vw] sm:text-[1.3vw] lg:text-[0.85vw] font-semibold flex items-center justify-center transition-all ${
                        isCurrent
                          ? "bg-black text-white shadow-sm"
                          : "bg-white text-gray-700 border border-gray-200 hover:border-black hover:text-black"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}

                {/* Next button */}
                <button
                  type="button"
                  onClick={() => {
                    if (currentPage < totalPages) {
                      setCurrentPage(currentPage + 1);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }
                  }}
                  disabled={currentPage === totalPages}
                  className={`inline-flex items-center justify-center p-[2vw] sm:p-[0.6vw] rounded-[1vw] sm:rounded-[0.3vw] border text-[3vw] sm:text-[1.2vw] lg:text-[0.8vw] font-medium transition-all ${
                    currentPage === totalPages
                      ? "border-gray-200 text-gray-300 cursor-not-allowed"
                      : "border-gray-300 text-black hover:bg-black hover:text-white hover:border-black"
                  }`}
                  aria-label="Página siguiente"
                >
                  <ChevronRight className="w-[4vw] sm:w-[1.4vw] lg:w-[1vw] h-[4vw] sm:h-[1.4vw] lg:h-[1vw]" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
