"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useSearchParams, usePathname } from "next/navigation";
import {
  parseCatalogSearchParams,
  buildCatalogQueryString,
  computeCatalogScrollTop,
  resolveEffectiveCatalogSearch,
  type CatalogUrlState,
} from "@/lib/catalog-url";
import {
  formatCurrency,
  fetchCatalogPage,
  getCachedCatalogPage,
  fetchCatalogPriceBounds,
  getStoredCategories,
  fetchCategories,
  PILL_CATEGORY_MAP,
  COLCHONES_SUBCATS,
} from "@/lib/store";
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

const COLCHONES_SUBCATS_SET = new Set(COLCHONES_SUBCATS);

export default function ProductsCatalog({
  initialCategory,
  initialLinea,
  customHeader,
  containerClassName,
}: ProductsCatalogProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const catalogRootRef = useRef<HTMLDivElement | null>(null);
  const urlDefaults = useMemo(
    () => ({ initialCategory, initialLinea }),
    [initialCategory, initialLinea]
  );
  const initialUrlState = useMemo(
    () => parseCatalogSearchParams(searchParams, urlDefaults),
    // Solo para inicialización inicial del estado
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const searchParamsStr = searchParams.toString();

  const [categories, setCategories] = useState<Category[]>(CATEGORIES);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialUrlState.category);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(initialUrlState.subcategory);
  const [selectedLinea, setSelectedLinea] = useState<string>(initialUrlState.linea);
  const [only48hs, setOnly48hs] = useState<boolean>(initialUrlState.only48hs);
  const [searchTerm, setSearchTerm] = useState<string>(initialUrlState.search);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(initialUrlState.search);
  const [sortBy, setSortBy] = useState<string>(initialUrlState.sortBy);
  const [currentPage, setCurrentPage] = useState<number>(initialUrlState.page);
  const [minBound, setMinBound] = useState<number>(0);
  const [maxBound, setMaxBound] = useState<number>(5000000);
  const minBoundRef = useRef<number>(0);
  const maxBoundRef = useRef<number>(5000000);
  const [priceRange, setPriceRange] = useState<[number, number]>([
    initialUrlState.minPrice ?? 0,
    initialUrlState.maxPrice ?? 5000000,
  ]);
  const [isPriceFilterActive, setIsPriceFilterActive] = useState<boolean>(
    initialUrlState.minPrice !== undefined || initialUrlState.maxPrice !== undefined
  );

  const syncUrlState = useCallback(
    (patch: Partial<CatalogUrlState> & { isPriceFilterActive?: boolean }) => {
      if (typeof window === "undefined") return;
      const baseSearch = resolveEffectiveCatalogSearch(
        searchParamsStr,
        window.location.search
      );
      const nextQs = buildCatalogQueryString(baseSearch, patch, urlDefaults);
      if (nextQs === baseSearch) return;
      const currentPathname = window.location.pathname || pathname;
      const nextUrl = nextQs ? `${currentPathname}?${nextQs}` : currentPathname;
      window.history.replaceState(null, "", nextUrl);
    },
    [searchParamsStr, urlDefaults, pathname]
  );

  const scrollToCatalogStart = useCallback(() => {
    if (typeof window === "undefined") return;
    const targetEl = catalogRootRef.current;
    if (!targetEl) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const headerEl = document.querySelector("header");
    const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 0;
    const top = computeCatalogScrollTop({
      elementTopRelativeToViewport: targetEl.getBoundingClientRect().top,
      currentScrollY: window.scrollY,
      headerHeight,
      extraPadding: 12,
    });
    window.scrollTo({ top, behavior: "smooth" });
  }, []);

  // Debounce search term slightly to keep Supabase queries snappy while typing
  const prevSearchRef = useRef<string>(initialUrlState.search);
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      if (prevSearchRef.current !== searchTerm) {
        prevSearchRef.current = searchTerm;
        setCurrentPage(1);
        syncUrlState({ search: searchTerm, page: 1 });
      }
    }, 220);
    return () => clearTimeout(t);
  }, [searchTerm, syncUrlState]);

  const initialCachedPage = getCachedCatalogPage({
    page: initialUrlState.page,
    pageSize: PRODUCTS_PER_PAGE,
    category: initialUrlState.category,
    subcategory: initialUrlState.subcategory,
    linea: initialUrlState.linea,
    only48hs: initialUrlState.only48hs,
    search: initialUrlState.search,
    sortBy: initialUrlState.sortBy,
    minPrice: initialUrlState.minPrice,
    maxPrice: initialUrlState.maxPrice,
    isPriceFilterActive:
      initialUrlState.minPrice !== undefined || initialUrlState.maxPrice !== undefined,
  });

  const [pageItems, setPageItems] = useState<Product[]>(initialCachedPage?.items || []);
  const [totalCount, setTotalCount] = useState<number>(initialCachedPage?.totalCount || 0);
  const [isLoading, setIsLoading] = useState<boolean>(!initialCachedPage);

  // Load min/max price bounds cleanly (1-row min + 1-row max)
  useEffect(() => {
    fetchCatalogPriceBounds().then((b) => {
      minBoundRef.current = b.minBound;
      maxBoundRef.current = b.maxBound;
      setMinBound(b.minBound);
      setMaxBound(b.maxBound);
      if (
        initialUrlState.minPrice === undefined &&
        initialUrlState.maxPrice === undefined &&
        !isPriceFilterActive
      ) {
        setPriceRange([b.minBound, b.maxBound]);
      }
    });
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

  // Sync URL parameters (hidratación inicial en output: export + navegación atrás/adelante)
  const applyUrlParams = useCallback(
    (rawSearch: string) => {
      const parsed = parseCatalogSearchParams(new URLSearchParams(rawSearch), urlDefaults);
      setSelectedCategory(parsed.category);
      setSelectedSubcategory(parsed.subcategory);
      setSelectedLinea(parsed.linea);
      setCurrentPage(parsed.page);
      setSortBy(parsed.sortBy);
      setOnly48hs(parsed.only48hs);
      prevSearchRef.current = parsed.search;
      setSearchTerm(parsed.search);
      setDebouncedSearch(parsed.search);
      if (parsed.minPrice !== undefined || parsed.maxPrice !== undefined) {
        setPriceRange([
          parsed.minPrice ?? minBoundRef.current,
          parsed.maxPrice ?? maxBoundRef.current,
        ]);
        setIsPriceFilterActive(true);
      } else {
        setIsPriceFilterActive(false);
      }
    },
    [urlDefaults]
  );

  useEffect(() => {
    const effective = resolveEffectiveCatalogSearch(
      searchParamsStr,
      typeof window !== "undefined" ? window.location.search : undefined
    );
    applyUrlParams(effective);
  }, [searchParamsStr, applyUrlParams]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePopState = () => {
      applyUrlParams(window.location.search.replace(/^\?/, ""));
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [applyUrlParams]);

  const activeCategoryObj = useMemo(() => {
    const direct = categories.find((c) => c.slug === selectedCategory);
    if (selectedCategory === "colchones") {
      const dorm = categories.find((c) => c.slug === "dormitorio");
      return {
        id: "colchones",
        slug: "colchones",
        name: "COLCHONES",
        subcategories: (dorm?.subcategories || []).filter((s) =>
          COLCHONES_SUBCATS_SET.has(s.slug)
        ),
      } as Category;
    }
    if (selectedCategory === "dormitorio" && direct) {
      return {
        ...direct,
        subcategories: (direct.subcategories || []).filter(
          (s) => !COLCHONES_SUBCATS_SET.has(s.slug)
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

  const handlePriceRangeChange = (range: [number, number]) => {
    setPriceRange(range);
    setIsPriceFilterActive(true);
    setCurrentPage(1);
    syncUrlState({
      minPrice: range[0],
      maxPrice: range[1],
      isPriceFilterActive: true,
      page: 1,
    });
  };

  const handleResetPriceFilter = () => {
    setPriceRange([minBound, maxBound]);
    setIsPriceFilterActive(false);
    setCurrentPage(1);
    syncUrlState({
      isPriceFilterActive: false,
      page: 1,
    });
  };

  const handleSelectCategory = (nextCategory: string) => {
    setSelectedCategory(nextCategory);
    setSelectedSubcategory("");
    setCurrentPage(1);
    syncUrlState({
      category: nextCategory,
      subcategory: "",
      page: 1,
    });
  };

  const handleSelectSubcategory = (nextSub: string) => {
    setSelectedSubcategory(nextSub);
    setCurrentPage(1);
    syncUrlState({
      subcategory: nextSub,
      page: 1,
    });
  };

  const handlePageChange = (nextPage: number) => {
    setCurrentPage(nextPage);
    syncUrlState({ page: nextPage });
    scrollToCatalogStart();
  };

  // Fetch ONLY current page (16 items) from Supabase + prefetch next page cleanly
  useEffect(() => {
    let active = true;
    const query = {
      page: currentPage,
      pageSize: PRODUCTS_PER_PAGE,
      category: selectedCategory,
      subcategory: selectedSubcategory,
      linea: selectedLinea,
      only48hs,
      search: debouncedSearch,
      sortBy,
      minPrice: priceRange[0],
      maxPrice: priceRange[1],
      isPriceFilterActive,
    };

    const cached = getCachedCatalogPage(query);
    if (cached) {
      setPageItems(cached.items);
      setTotalCount(cached.totalCount);
      setIsLoading(false);
      const tp = Math.max(1, Math.ceil(cached.totalCount / PRODUCTS_PER_PAGE));
      if (currentPage < tp) {
        void fetchCatalogPage({ ...query, page: currentPage + 1 });
      }
      return;
    }

    setIsLoading(true);
    fetchCatalogPage(query).then((res) => {
      if (!active) return;
      setPageItems(res.items);
      setTotalCount(res.totalCount);
      setIsLoading(false);
      const tp = Math.max(1, Math.ceil(res.totalCount / PRODUCTS_PER_PAGE));
      if (currentPage < tp) {
        void fetchCatalogPage({ ...query, page: currentPage + 1 });
      }
    });

    return () => {
      active = false;
    };
  }, [
    currentPage,
    selectedCategory,
    selectedSubcategory,
    selectedLinea,
    only48hs,
    debouncedSearch,
    sortBy,
    isPriceFilterActive,
    priceRange,
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PRODUCTS_PER_PAGE));

  return (
    <div ref={catalogRootRef} className={containerClassName ?? "w-[90%] mx-auto py-[3vh] sm:py-[5vh]"}>
      {/* Clean Catalog Header */}
      {customHeader ? (
        <div className="mb-[2.5vh] sm:mb-[3vh]">
          {customHeader}
          <p className="text-[3.2vw] sm:text-[1.4vw] lg:text-[0.75vw] text-gray-500 mt-[1.2vh] uppercase tracking-widest">
            {isLoading && pageItems.length === 0 ? (
              <span className="inline-block h-3 w-36 bg-gray-200 rounded animate-pulse align-middle" />
            ) : totalCount > 0 ? (
              `Mostrando ${Math.min((currentPage - 1) * PRODUCTS_PER_PAGE + 1, totalCount)}–${Math.min(
                currentPage * PRODUCTS_PER_PAGE,
                totalCount
              )} de ${totalCount} ${
                totalCount === 1 ? "producto" : "productos"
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
            {isLoading && pageItems.length === 0 ? (
              <span className="inline-block h-3 w-36 bg-gray-200 rounded animate-pulse align-middle" />
            ) : totalCount > 0 ? (
              `Mostrando ${Math.min((currentPage - 1) * PRODUCTS_PER_PAGE + 1, totalCount)}–${Math.min(
                currentPage * PRODUCTS_PER_PAGE,
                totalCount
              )} de ${totalCount} ${
                totalCount === 1 ? "producto" : "productos"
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
            onClick={() => handleSelectCategory("todas")}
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
              onClick={() => handleSelectCategory(cat.slug)}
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
              onClick={() => {
                const next = !only48hs;
                setOnly48hs(next);
                setCurrentPage(1);
                syncUrlState({ only48hs: next, page: 1 });
              }}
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
              onChange={(e) => {
                const nextSort = e.target.value;
                setSortBy(nextSort);
                setCurrentPage(1);
                syncUrlState({ sortBy: nextSort, page: 1 });
              }}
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
            onClick={() => handleSelectSubcategory("")}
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
              onClick={() => handleSelectSubcategory(sub.slug)}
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
      {isLoading ? (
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
      ) : pageItems.length === 0 ? (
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
                prevSearchRef.current = "";
                setDebouncedSearch("");
                setPriceRange([minBound, maxBound]);
                setIsPriceFilterActive(false);
                setCurrentPage(1);
                syncUrlState({
                  category: "todas",
                  subcategory: "",
                  search: "",
                  isPriceFilterActive: false,
                  page: 1,
                });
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
            {pageItems.map((product) => (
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
                <strong className="font-semibold text-black">{totalPages}</strong> ({totalCount} productos en total)
              </p>

              {/* Numbered pagination buttons */}
              <div className="flex items-center space-x-[1.5vw] sm:space-x-[0.4vw]">
                {/* Previous button */}
                <button
                  type="button"
                  onClick={() => {
                    if (currentPage > 1) {
                      handlePageChange(currentPage - 1);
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
                      onClick={() => handlePageChange(pageNum)}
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
                      handlePageChange(currentPage + 1);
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
