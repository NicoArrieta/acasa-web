"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  getCachedProductBySlug,
  formatCurrency,
  fetchProductBySlug,
  fetchRelatedProducts,
  getStoredSettings,
  fetchStoreSettings,
  getEffectiveInstallmentsForProduct,
  getFeaturedInstallmentForProduct,
  calculateInstallment,
  getEffectiveTransferDiscount,
  calculateTransferPrice,
  getWhatsappNumberForLine,
  fetchSuppliers,
} from "@/lib/store";
import { INITIAL_PRODUCTS } from "@/lib/data";
import { useCart } from "@/context/CartContext";
import { Product, StoreSettings } from "@/lib/types";
import ProductCard from "./ProductCard";
import { supabase, trackAnalyticsEvent } from "@/lib/supabase";
import {
  ChevronRight,
  ChevronLeft,
  Plus,
  Minus,
  ShoppingBag,
  Check,
  Zap,
  CreditCard,
  X,
  Lock,
} from "lucide-react";

function buildInitialVariations(prod: Product | null): Record<string, string> {
  const initialVars: Record<string, string> = {};
  if (!prod) return initialVars;
  if (
    prod.productVariations &&
    prod.productVariations.length > 0 &&
    prod.attributes &&
    prod.attributes.length > 0
  ) {
    const firstValid =
      prod.productVariations.find((v) => v.enabled) || prod.productVariations[0];
    if (firstValid?.attributes) {
      prod.attributes.forEach((a) => {
        const val = firstValid.attributes[a.name];
        if (val) {
          initialVars[a.name] = val;
        } else if (a.terms.length > 0) {
          initialVars[a.name] = a.terms[0];
        }
      });
      return initialVars;
    }
  }
  if (prod.attributes && prod.attributes.length > 0) {
    prod.attributes.forEach((a) => {
      if (a.terms.length > 0) initialVars[a.name] = a.terms[0];
    });
  } else {
    prod.variations?.forEach((v) => {
      if (v.options.length > 0) {
        initialVars[v.name] = v.options[0].name;
      }
    });
  }
  return initialVars;
}

export default function SingleProductClient({ slug: propSlug }: { slug?: string }) {
  const params = useParams();
  const slug = propSlug || (params?.slug as string);

  const initialProd = getCachedProductBySlug(slug);
  const { addToCart } = useCart();
  const [product, setProduct] = useState<Product | null>(initialProd);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [supplierName, setSupplierName] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string>(initialProd?.images[0] || "");
  const [selectedVariations, setSelectedVariations] = useState<Record<string, string>>(() =>
    buildInitialVariations(initialProd)
  );
  const [quantity, setQuantity] = useState(1);
  const [isAddedToast, setIsAddedToast] = useState(false);
  const [isLoadingProduct, setIsLoadingProduct] = useState(!initialProd);
  const [isLoggedInUser, setIsLoggedInUser] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() => getStoredSettings());
  const [isInstallmentsModalOpen, setIsInstallmentsModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const verifyAdminAccess = async (userId?: string | null) => {
      if (!userId) {
        if (!active) return;
        setIsLoggedInUser(false);
        setAuthChecked(true);
        return;
      }
      try {
        const { data } = await supabase
          .from("admin_profiles")
          .select("user_id")
          .eq("user_id", userId)
          .maybeSingle();
        if (!active) return;
        setIsLoggedInUser(Boolean(data?.user_id));
        setAuthChecked(true);
      } catch {
        if (!active) return;
        setIsLoggedInUser(false);
        setAuthChecked(true);
      }
    };

    supabase.auth
      .getSession()
      .then(({ data }) => {
        void verifyAdminAccess(data?.session?.user?.id);
      })
      .catch(() => {
        if (!active) return;
        setIsLoggedInUser(false);
        setAuthChecked(true);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setAuthChecked(false);
      void verifyAdminAccess(session?.user?.id);
    });

    return () => {
      active = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    setStoreSettings(getStoredSettings());
    fetchStoreSettings().then((s) => setStoreSettings(s));
    const handleSettingsUpdate = () => setStoreSettings(getStoredSettings());
    window.addEventListener("settings_updated", handleSettingsUpdate);
    return () => window.removeEventListener("settings_updated", handleSettingsUpdate);
  }, []);

  useEffect(() => {
    try {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    } catch (_) {}
  }, [slug]);

  useEffect(() => {
    const applyFoundProduct = (found: Product) => {
      setProduct(found);
      setSelectedImage((prev) => {
        if (!prev || prev === initialProd?.images[0] || !found.images.includes(prev)) {
          return found.images[0] || "";
        }
        return prev;
      });

      // Sincronizar automáticamente la línea comercial del producto con la barra de navegación (solo si es exclusiva de una línea)
      if (found.linea === "practica" || found.linea === "premium") {
        try {
          localStorage.setItem("acasa_line", found.linea);
          window.dispatchEvent(new CustomEvent("acasa_line_changed", { detail: found.linea }));
        } catch (_) {}
      }

      const initialVars = buildInitialVariations(found);
      setSelectedVariations((prev) => (Object.keys(prev).length ? prev : initialVars));
    };

    if (!slug) {
      setIsLoadingProduct(true);
      return;
    }

    const initialFound = getCachedProductBySlug(slug);
    if (initialFound) {
      applyFoundProduct(initialFound);
      setIsLoadingProduct(false);
    } else {
      setIsLoadingProduct(true);
    }

    // Always fetch live product from Supabase to guarantee full details & fresh 48hs status
    fetchProductBySlug(slug)
      .then((live) => {
        if (live) {
          applyFoundProduct(live);
          void fetchRelatedProducts(live.category, live.linea, live.id, 4).then(setAllProducts);
        }
      })
      .finally(() => {
        setIsLoadingProduct(false);
      });
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    if (!product?.supplierId) {
      setSupplierName(null);
      return;
    }
    fetchSuppliers()
      .then((list) => {
        if (cancelled) return;
        const found = list.find((s) => s.id === product.supplierId);
        setSupplierName(found?.name || null);
      })
      .catch(() => {
        if (!cancelled) setSupplierName(null);
      });
    return () => {
      cancelled = true;
    };
  }, [product?.supplierId]);

  useEffect(() => {
    if (product?.linea === "practica" || product?.linea === "premium") {
      try {
        localStorage.setItem("acasa_line", product.linea);
        window.dispatchEvent(new CustomEvent("acasa_line_changed", { detail: product.linea }));
      } catch (_) {}
    }
  }, [product?.linea]);

  const isWaitingDisabledAuth = Boolean(product && product.enabled === false && !authChecked);
  const isBlockedDisabledProduct = Boolean(
    product && product.enabled === false && authChecked && !isLoggedInUser
  );

  if (!product || isWaitingDisabledAuth || isBlockedDisabledProduct) {
    if ((!product && isLoadingProduct) || isWaitingDisabledAuth) {
      return (
        <div className="w-[90%] max-w-[1280px] mx-auto py-[4vh] sm:py-[6vh] animate-pulse">
          <div className="mb-[3vh]">
            <div className="h-8 sm:h-10 bg-gray-100 rounded w-3/5 sm:w-2/5" />
            <div className="w-full h-[1px] bg-gray-200 mt-[1.5vh]" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-[4vh] lg:gap-[3.5vw] items-start">
            <div className="lg:col-span-7 space-y-[2vh]">
              <div className="w-full aspect-square bg-gray-100 rounded-[1vw] sm:rounded-[0.5vw]" />
              <div className="grid grid-cols-4 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="aspect-square bg-gray-100 rounded-md" />
                ))}
              </div>
            </div>
            <div className="lg:col-span-5 space-y-[2.5vh]">
              <div className="space-y-3 pb-[1.5vh] border-b border-gray-100">
                <div className="h-9 bg-orange-50 rounded w-1/2" />
                <div className="h-6 bg-gray-100 rounded w-2/5" />
                <div className="h-4 bg-gray-100 rounded w-3/5" />
              </div>
              <div className="space-y-2">
                <div className="h-4 bg-gray-100 rounded w-1/3" />
                <div className="flex gap-2">
                  <div className="h-9 bg-gray-100 rounded w-20" />
                  <div className="h-9 bg-gray-100 rounded w-20" />
                  <div className="h-9 bg-gray-100 rounded w-20" />
                </div>
              </div>
              <div className="space-y-2 pt-2 border-t border-gray-100">
                <div className="h-4 bg-gray-100 rounded w-1/4 mb-2" />
                <div className="h-3.5 bg-gray-100 rounded w-full" />
                <div className="h-3.5 bg-gray-100 rounded w-5/6" />
                <div className="h-3.5 bg-gray-100 rounded w-2/3" />
              </div>
              <div className="space-y-3 pt-2">
                <div className="h-12 bg-gray-100 rounded w-full" />
                <div className="h-12 bg-gray-100 rounded w-full" />
              </div>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="w-[90%] mx-auto py-[10vh] text-center">
        <h2 className="font-heading text-[5vw] sm:text-[2vw] font-bold uppercase text-gray-900">
          {isBlockedDisabledProduct ? "Producto no disponible" : "Producto no encontrado"}
        </h2>
        <p className="text-gray-500 text-[3.4vw] sm:text-[0.9vw] mt-[1vh]">
          {isBlockedDisabledProduct
            ? "Este producto no se encuentra publicado actualmente en el catálogo."
            : "El producto solicitado no existe o fue removido."}
        </p>
        <Link
          href="/productos"
          className="inline-block mt-[2vh] bg-black text-white text-[3.4vw] sm:text-[0.8vw] uppercase tracking-widest font-bold px-[6vw] sm:px-[2vw] py-[1.5vh] rounded-[1vw] sm:rounded-[0.2vw]"
        >
          Volver a la tienda
        </Link>
      </div>
    );
  }

  // WooCommerce Variable Product Matching
  const hasWooVariations = !!(product.productVariations && product.productVariations.length > 0);
  const matchedVariation = hasWooVariations
    ? product.productVariations!.find(
        (v) =>
          v.enabled &&
          Object.entries(selectedVariations).every(([k, val]) => v.attributes[k] === val)
      ) || product.productVariations![0]
    : null;

  let variationAdjustment = 0;
  if (!hasWooVariations && product.variations) {
    product.variations.forEach((vGroup) => {
      const selectedName = selectedVariations[vGroup.name];
      const opt = vGroup.options.find((o) => o.name === selectedName);
      if (opt?.priceAdjustment) {
        variationAdjustment += opt.priceAdjustment;
      }
    });
  }

  const basePrice = product.salePrice ?? product.regularPrice;
  const finalUnitPrice = matchedVariation
    ? (matchedVariation.salePrice ?? matchedVariation.regularPrice)
    : basePrice + variationAdjustment;

  const strikePrice = matchedVariation
    ? (matchedVariation.salePrice ? matchedVariation.regularPrice : undefined)
    : (product.salePrice ? product.regularPrice + variationAdjustment : undefined);

  const discountPercent =
    strikePrice && strikePrice > finalUnitPrice
      ? Math.round(((strikePrice - finalUnitPrice) / strikePrice) * 100)
      : null;

  const transferInfo = getEffectiveTransferDiscount(product, storeSettings);
  const transferPrice = calculateTransferPrice(finalUnitPrice, transferInfo.percent);
  const activeSku = matchedVariation?.sku || product.sku;
  const isOutOfStock = matchedVariation
    ? (!matchedVariation.inStock || (matchedVariation.stock ?? 0) <= 0)
    : product.stock <= 0;

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(product, quantity, selectedVariations, {
      id: matchedVariation?.id,
      price: finalUnitPrice,
      image: matchedVariation?.image || selectedImage,
      sku: activeSku,
    });
    setIsAddedToast(true);
    setTimeout(() => setIsAddedToast(false), 2500);
  };

  const resolvedWaLine =
    product?.linea === "practica" || product?.linea === "premium"
      ? product.linea
      : typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("linea") ||
        localStorage.getItem("acasa_line") ||
        "practica"
      : "practica";
  const waPhone = getWhatsappNumberForLine(resolvedWaLine, storeSettings);
  const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(
    `¡Hola! Vi este producto en la web: ${product?.title || ""} (${
      typeof window !== "undefined" ? window.location.href : ""
    })`
  )}`;


  const currentImgIndex = product.images.findIndex((img) => img === (selectedImage || product.images[0]));
  const activeImgIndex = currentImgIndex >= 0 ? currentImgIndex : 0;

  const handlePrevImg = () => {
    if (!product.images.length) return;
    const nextIdx = (activeImgIndex - 1 + product.images.length) % product.images.length;
    setSelectedImage(product.images[nextIdx]);
  };

  const handleNextImg = () => {
    if (!product.images.length) return;
    const nextIdx = (activeImgIndex + 1) % product.images.length;
    setSelectedImage(product.images[nextIdx]);
  };

  // Related products for "COMBINA CON"
  const crossSellProducts = allProducts
    .filter((p) => p.id !== product.id)
    .slice(0, 4);

  return (
    <div className="w-[90%] max-w-[1280px] mx-auto py-[4vh] sm:py-[6vh] text-gray-900">
      {product.enabled === false && isLoggedInUser && (
        <div className="mb-[2.5vh] rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-amber-950">
          <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm">
            <Lock size={16} className="text-[#c25e1a] shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong className="uppercase tracking-wide">Producto no publicado</strong>
              <span className="hidden sm:inline"> · </span>
              <span className="block sm:inline text-amber-800">
                Oculto para visitantes. Visible porque estás logueado.
              </span>
            </span>
          </div>
          <Link
            href="/admin"
            className="text-xs font-bold uppercase tracking-wider text-[#c25e1a] hover:underline shrink-0"
          >
            Ir al Admin →
          </Link>
        </div>
      )}

      {/* 1. Header del Producto: Título principal en mayúscula y divisor horizontal */}
      <div className="mb-[3vh]">
        <h1 className="font-heading font-extrabold text-[7vw] sm:text-[4vw] lg:text-[2.6vw] uppercase tracking-wider text-gray-900 leading-tight">
          {product.title}
        </h1>
        <div className="w-full h-[1px] bg-gray-200 mt-[1.5vh]" />
      </div>

      {/* 2. Grid Principal: Galería a la izquierda, detalles a la derecha */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[4vh] lg:gap-[3.5vw] items-start">
        {/* Columna Izquierda: Galería con imagen principal y miniaturas inferiores (estilo Acasa) */}
        <div className="lg:col-span-7 space-y-[2vh]">
          {/* Imagen Principal con Carrusel interactivo */}
          <div className="w-full aspect-square bg-[#fbfbfb] rounded-[1vw] sm:rounded-[0.5vw] overflow-hidden border border-gray-200 flex items-center justify-center p-[2vw] relative group select-none">
            <img
              src={selectedImage || product.images[0] || "/placeholder.jpg"}
              alt={product.title}
              className="w-full h-full object-contain object-center transition-transform duration-500 group-hover:scale-105"
            />

            {/* Badges */}
            {product.salePrice && product.salePrice < product.regularPrice && (
              <span className="absolute top-[3vw] sm:top-[1.2vw] left-[3vw] sm:left-[1.2vw] bg-[#c53030] text-white text-[2.6vw] sm:text-[1vw] lg:text-[0.72vw] font-bold uppercase tracking-wider px-[3vw] sm:px-[1.2vw] py-[0.5vh] rounded-full shadow-md z-10">
                {product.descuentoLeyenda?.trim() || "Oferta"}
              </span>
            )}

            {/* Carrusel: Botones Prev / Next (visibles en hover o móvil) */}
            {product.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevImg}
                  aria-label="Imagen anterior"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-gray-800 shadow-lg flex items-center justify-center transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 hover:scale-110 z-20 cursor-pointer"
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  onClick={handleNextImg}
                  aria-label="Imagen siguiente"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-gray-800 shadow-lg flex items-center justify-center transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 hover:scale-110 z-20 cursor-pointer"
                >
                  <ChevronRight size={22} />
                </button>

                {/* Contador de imagen */}
                <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-xs text-white text-[11px] font-mono px-2.5 py-0.5 rounded-full z-10">
                  {activeImgIndex + 1} / {product.images.length}
                </div>

                {/* Indicadores de puntos (Dots) */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center space-x-1.5 z-10 bg-black/40 backdrop-blur-xs px-3 py-1.5 rounded-full">
                  {product.images.map((_, dotIdx) => (
                    <button
                      key={dotIdx}
                      type="button"
                      onClick={() => setSelectedImage(product.images[dotIdx])}
                      className={`h-2 rounded-full transition-all ${
                        dotIdx === activeImgIndex ? "w-6 bg-white" : "w-2 bg-white/50 hover:bg-white/80"
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Carrusel de Miniaturas en la parte inferior */}
          {product.images.length > 1 && (
            <div className="flex items-center gap-[2vw] sm:gap-[1vw] overflow-x-auto pb-[1vh] scrollbar-none">
              {product.images.map((img, i) => {
                const isActive = (selectedImage || product.images[0]) === img;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedImage(img)}
                    className={`w-[20vw] sm:w-[10vw] lg:w-[6.5vw] aspect-square rounded-[0.8vw] sm:rounded-[0.4vw] overflow-hidden border-2 p-[0.4vw] bg-white transition-all flex-shrink-0 ${
                      isActive
                        ? "border-[#c25e1a] shadow-sm opacity-100"
                        : "border-gray-200 opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${product.title} miniatura ${i + 1}`}
                      className="w-full h-full object-contain"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Columna Derecha: Precios, Variaciones, Descripción, Cantidad y Botones de Compra */}
        <div className="lg:col-span-5 space-y-[2.5vh]">
          {/* Bloque de Precios y Beneficios */}
          <div className="space-y-[1.2vh] pb-[1.5vh] border-b border-gray-100">
            {finalUnitPrice <= 0 ? (
              <div className="space-y-[0.5vh]">
                <span className="text-[7vw] sm:text-[3.5vw] lg:text-[2vw] font-extrabold text-[#c25e1a] tracking-tight leading-none block">
                  Precio a confirmar
                </span>
                <p className="text-[3.2vw] sm:text-[1.3vw] lg:text-[0.88vw] text-gray-600">
                  Consultanos por WhatsApp para cotizar esta configuración y plazo de entrega.
                </p>
              </div>
            ) : (
              <>
                {/* 1. Precio de Contado / Transferencia (sin fondo, llamativo, encima del precio de lista) */}
                {transferInfo.enabled && (
                  <div className="flex flex-wrap items-baseline gap-x-[2vw] sm:gap-x-[0.8vw] gap-y-[0.3vh]">
                    <span className="text-[8.5vw] sm:text-[4.2vw] lg:text-[2.5vw] font-extrabold text-[#c25e1a] tracking-tight leading-none">
                      {formatCurrency(transferPrice)}
                    </span>
                    <span className="text-[3.4vw] sm:text-[1.4vw] lg:text-[0.92vw] font-bold uppercase tracking-wider text-[#c25e1a]">
                      {transferInfo.percent}% OFF de contado / transferencia
                    </span>
                  </div>
                )}

                {/* 2. Precio de Lista + Cuotas en la misma línea */}
                {(() => {
                  const activeInstallments = getEffectiveInstallmentsForProduct(product, storeSettings);
                  const featuredInstallment = getFeaturedInstallmentForProduct(product, storeSettings);
                  const featuredCalc =
                    activeInstallments.length > 0 && featuredInstallment
                      ? calculateInstallment(finalUnitPrice, featuredInstallment)
                      : null;

                  return (
                    <div className="flex flex-wrap items-center gap-x-[2vw] sm:gap-x-[0.8vw] gap-y-[0.5vh] max-w-full min-w-0">
                      <div className="flex flex-nowrap sm:flex-wrap items-center gap-x-[1.5vw] sm:gap-x-[0.8vw] min-w-0 max-w-full">
                        <div className="inline-flex items-baseline gap-x-[1vw] sm:gap-x-[0.5vw] shrink-0">
                          {transferInfo.enabled && (
                            <span className="text-[2.6vw] sm:text-[1.3vw] lg:text-[0.85vw] text-gray-500 font-medium whitespace-nowrap">
                              Precio de lista:
                            </span>
                          )}
                          <span
                            className={`${
                              transferInfo.enabled
                                ? "text-[3.8vw] sm:text-[2.3vw] lg:text-[1.35vw]"
                                : "text-[6vw] sm:text-[3.8vw] lg:text-[2.2vw]"
                            } font-bold text-gray-900 tracking-tight leading-none whitespace-nowrap`}
                          >
                            {formatCurrency(finalUnitPrice)}
                          </span>
                        </div>

                        {featuredCalc && (
                          <div className="inline-flex items-center gap-x-[1vw] sm:gap-x-[0.4vw] text-gray-800 text-[2.6vw] sm:text-[1.35vw] lg:text-[0.88vw] min-w-0">
                            <span className="text-gray-300 hidden sm:inline shrink-0">·</span>
                            <CreditCard className="w-[3vw] sm:w-[1.5vw] lg:w-[0.95vw] h-[3vw] sm:h-[1.5vw] lg:h-[0.95vw] text-[#c25e1a] shrink-0" />
                            <span className="font-medium truncate sm:whitespace-normal">
                              {featuredCalc.formattedText}
                            </span>
                          </div>
                        )}
                      </div>

                      {strikePrice && strikePrice > finalUnitPrice && (
                        <>
                          <span className="text-[3.5vw] sm:text-[1.7vw] lg:text-[1vw] text-gray-400 line-through font-normal leading-none">
                            {formatCurrency(strikePrice)}
                          </span>
                          <span className="inline-flex items-center px-[2vw] sm:px-[0.75vw] py-[0.45vh] sm:py-[0.25vh] rounded-[0.8vw] sm:rounded-[0.35vw] md:rounded-[4px] bg-[#c53030] text-white text-[2.6vw] sm:text-[1vw] lg:text-[0.75vw] font-bold tracking-tight shadow-xs leading-none">
                            {product.descuentoLeyenda?.trim() ? `${product.descuentoLeyenda.trim()} · ` : ""}
                            {discountPercent}% off
                          </span>
                        </>
                      )}

                      {featuredCalc && (
                        <button
                          type="button"
                          onClick={() => setIsInstallmentsModalOpen(true)}
                          className="text-[2.9vw] sm:text-[1.15vw] lg:text-[0.78vw] font-bold text-[#c25e1a] hover:text-[#9e460e] underline underline-offset-4 cursor-pointer transition-colors shrink-0"
                        >
                          Ver más cuotas
                        </button>
                      )}
                    </div>
                  );
                })()}

                {/* Cantidad y Botón "Añadir al carrito" inmediatamente debajo de las cuotas */}
                <div className="pt-[1vh] space-y-[1vh]">
                  <div className="flex items-stretch gap-[2vw] sm:gap-[1vw]">
                    <div className="flex items-center border border-gray-300 rounded-[1vw] sm:rounded-[0.3vw] bg-white">
                      <button
                        type="button"
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        className="px-[3.5vw] sm:px-[1.4vw] lg:px-[0.9vw] py-[1.4vh] text-gray-600 hover:text-black hover:bg-gray-100 transition-colors"
                        aria-label="Disminuir cantidad"
                      >
                        <Minus className="w-[3.5vw] sm:w-[1.4vw] lg:w-[0.9vw] h-[3.5vw] sm:h-[1.4vw] lg:h-[0.9vw]" />
                      </button>
                      <span className="px-[3vw] sm:px-[1.2vw] lg:px-[0.8vw] text-[3.8vw] sm:text-[1.5vw] lg:text-[0.95vw] font-bold text-center min-w-[7vw] sm:min-w-[2.5vw]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity(quantity + 1)}
                        className="px-[3.5vw] sm:px-[1.4vw] lg:px-[0.9vw] py-[1.4vh] text-gray-600 hover:text-black hover:bg-gray-100 transition-colors"
                        aria-label="Aumentar cantidad"
                      >
                        <Plus className="w-[3.5vw] sm:w-[1.4vw] lg:w-[0.9vw] h-[3.5vw] sm:h-[1.4vw] lg:h-[0.9vw]" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddToCart}
                      className="flex-1 bg-black text-white text-[3.4vw] sm:text-[1.4vw] lg:text-[0.85vw] uppercase font-bold tracking-widest py-[1.6vh] px-[4vw] sm:px-[2vw] rounded-[1vw] sm:rounded-[0.3vw] hover:bg-gray-800 transition-all shadow-md hover:shadow-lg flex items-center justify-center space-x-[2vw] sm:space-x-[0.6vw]"
                    >
                      <ShoppingBag className="w-[4.5vw] sm:w-[1.8vw] lg:w-[1.1vw] h-[4.5vw] sm:h-[1.8vw] lg:h-[1.1vw]" />
                      <span>Añadir al carrito</span>
                    </button>
                  </div>

                  {isAddedToast && (
                    <div className="bg-green-50 border border-green-200 text-green-800 text-[3.2vw] sm:text-[1.3vw] lg:text-[0.78vw] px-[3vw] sm:px-[1.2vw] py-[1vh] rounded-[1vw] sm:rounded-[0.3vw] flex items-center space-x-[1.5vw] sm:space-x-[0.5vw]">
                      <Check className="w-[4vw] sm:w-[1.6vw] lg:w-[0.9vw] h-[4vw] sm:h-[1.6vw] lg:h-[0.9vw] text-green-600" />
                      <span>¡Producto añadido al carrito correctamente!</span>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Banner de Entrega en 48 hs */}
            {product.entrega48hs && (
              <div className="flex items-center space-x-[2.5vw] sm:space-x-[1vw] bg-amber-50/90 border border-amber-300/80 rounded-[1.2vw] sm:rounded-[0.6vw] p-[3vw] sm:p-[1.2vw] text-amber-950 shadow-xs mt-[1vh]">
                <div className="w-[8vw] sm:w-[3.2vw] lg:w-[2.2vw] h-[8vw] sm:h-[3.2vw] lg:h-[2.2vw] rounded-full bg-[#c25e1a] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                  <Zap className="w-[4.2vw] sm:w-[1.6vw] lg:w-[1.1vw] h-[4.2vw] sm:h-[1.6vw] lg:h-[1.1vw] fill-white" />
                </div>
                <div>
                  <p className="font-heading font-bold text-[3.2vw] sm:text-[1.3vw] lg:text-[0.88vw] uppercase tracking-wider text-[#9e460e]">
                    ⚡ Entrega en 48 hs
                  </p>
                  <p className="text-[2.7vw] sm:text-[1.1vw] lg:text-[0.78vw] text-gray-700 leading-snug">
                    Producto disponible con entrega rápida o retiro inmediato en 48 horas hábiles.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Variaciones WooCommerce (Attributes & Variations) */}
          {hasWooVariations && product.attributes && product.attributes.length > 0 ? (
            <div className="space-y-[2vh] pt-[1vh]">
              {product.attributes.map((attr) => (
                <div key={attr.name} className="space-y-[0.8vh]">
                  <div className="flex justify-between items-center text-[3vw] sm:text-[1.2vw] lg:text-[0.78vw]">
                    <span className="font-semibold uppercase tracking-wider text-gray-700">
                      {attr.name}:{" "}
                      <span className="text-black font-bold">
                        {selectedVariations[attr.name] || attr.terms[0]}
                      </span>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-[2vw] sm:gap-[0.6vw]">
                    {attr.terms.map((term) => {
                      const currentVal = selectedVariations[attr.name] || attr.terms[0];
                      const isSelected = currentVal === term;
                      const isCompatible =
                        product.attributes!.length <= 1 ||
                        !product.productVariations ||
                        product.productVariations.length === 0 ||
                        product.productVariations.some(
                          (v) =>
                            v.enabled &&
                            Object.entries({ ...selectedVariations, [attr.name]: term }).every(
                              ([k, val]) => v.attributes[k] === val
                            )
                        );
                      return (
                        <button
                          key={term}
                          type="button"
                          onClick={() => {
                            let nextVars: Record<string, string> = {
                              ...selectedVariations,
                              [attr.name]: term,
                            };
                            if (product.productVariations && product.productVariations.length > 0) {
                              const exactMatch = product.productVariations.find(
                                (v) =>
                                  v.enabled &&
                                  Object.entries(nextVars).every(([k, val]) => v.attributes[k] === val)
                              );
                              if (!exactMatch) {
                                const fallbackMatch = product.productVariations.find(
                                  (v) => v.enabled && v.attributes[attr.name] === term
                                );
                                if (fallbackMatch) {
                                  nextVars = { ...fallbackMatch.attributes };
                                }
                              }
                            }
                            setSelectedVariations(nextVars);
                            // Auto switch main photo if matching variation has image
                            const match = product.productVariations?.find(
                              (v) =>
                                v.enabled &&
                                Object.entries(nextVars).every(([k, val]) => v.attributes[k] === val)
                            );
                            if (match?.image) {
                              setSelectedImage(match.image);
                            }
                          }}
                          className={`text-[3.2vw] sm:text-[1.3vw] lg:text-[0.78vw] px-[3.5vw] sm:px-[1.5vw] lg:px-[1vw] py-[1vh] sm:py-[0.8vh] rounded-[0.8vw] sm:rounded-[0.3vw] border uppercase tracking-wider transition-all cursor-pointer ${
                            isSelected
                              ? "bg-black text-white border-black font-bold shadow-sm"
                              : isCompatible
                              ? "bg-white text-gray-700 border-gray-300 hover:border-gray-500"
                              : "bg-gray-50 text-gray-400 border-gray-200 border-dashed hover:border-gray-400"
                          }`}
                        >
                          {term}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Stock status indicator for matched variation */}
              {matchedVariation && (
                <div className="pt-1 text-[2.8vw] sm:text-[1.1vw] lg:text-[0.75vw]">
                  {matchedVariation.inStock && (matchedVariation.stock ?? 0) > 0 ? (
                    <span className="text-emerald-700 font-bold flex items-center space-x-1">
                      <span>✓ En stock</span>
                      <span className="font-mono text-gray-500 font-normal">({matchedVariation.stock} unidades disponibles)</span>
                    </span>
                  ) : (
                    <span className="text-red-600 font-bold">✗ Sin existencias (Agotado)</span>
                  )}
                </div>
              )}
            </div>
          ) : product.variations && product.variations.length > 0 ? (
            <div className="space-y-[2vh] pt-[1vh]">
              {product.variations.map((vGroup) => (
                <div key={vGroup.name} className="space-y-[0.8vh]">
                  <div className="flex justify-between items-center text-[3vw] sm:text-[1.2vw] lg:text-[0.78vw]">
                    <span className="font-semibold uppercase tracking-wider text-gray-700">
                      {vGroup.name}:{" "}
                      <span className="text-black font-bold">
                        {selectedVariations[vGroup.name]}
                      </span>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-[2vw] sm:gap-[0.6vw]">
                    {vGroup.options.map((opt) => {
                      const isSelected = selectedVariations[vGroup.name] === opt.name;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setSelectedVariations({
                              ...selectedVariations,
                              [vGroup.name]: opt.name,
                            })
                          }
                          className={`text-[3.2vw] sm:text-[1.3vw] lg:text-[0.78vw] px-[3.5vw] sm:px-[1.5vw] lg:px-[1vw] py-[1vh] sm:py-[0.8vh] rounded-[0.8vw] sm:rounded-[0.3vw] border uppercase tracking-wider transition-all ${
                            isSelected
                              ? "bg-black text-white border-black font-bold shadow-sm"
                              : "bg-white text-gray-700 border-gray-300 hover:border-gray-500"
                          }`}
                        >
                          {opt.name}
                          {opt.priceAdjustment
                            ? ` (+${formatCurrency(opt.priceAdjustment)})`
                            : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {/* Sección de Descripción (con título 'Descripción' y viñetas como en la web original) */}
          <div className="space-y-[1.2vh] pt-[1.5vh] border-t border-gray-100">
            <h2 className="font-heading font-bold text-[4.5vw] sm:text-[2.2vw] lg:text-[1.2vw] uppercase tracking-wider text-gray-900">
              Descripción
            </h2>
            <div className="text-[3.4vw] sm:text-[1.4vw] lg:text-[0.88vw] text-gray-700 leading-relaxed space-y-[1vh]">
              {((product.dimensions &&
                (product.dimensions.widthCm ||
                  product.dimensions.heightCm ||
                  product.dimensions.depthCm)) ||
                product.shortDescription) && (
                <ul className="list-disc list-inside space-y-[0.6vh]">
                  {product.dimensions &&
                    (product.dimensions.widthCm ||
                      product.dimensions.heightCm ||
                      product.dimensions.depthCm) && (
                      <li>
                        <strong className="text-black">Medidas:</strong> {product.dimensions.widthCm}X{product.dimensions.depthCm} cm (Alto: {product.dimensions.heightCm} cm)
                      </li>
                    )}
                  {product.shortDescription && (
                    <li>{product.shortDescription.replace(/\\r\\n|\\n|\\r/g, " ").trim()}</li>
                  )}
                </ul>
              )}

              {matchedVariation?.description && (
                <div
                  className="mb-2 text-[3.2vw] sm:text-[1.3vw] lg:text-[0.84vw] text-gray-800 bg-gray-50 border border-gray-200 rounded-md px-3 py-2"
                  dangerouslySetInnerHTML={{ __html: matchedVariation.description }}
                />
              )}

              {product.description && product.description !== product.shortDescription && (
                /<[a-z][\s\S]*>/i.test(product.description) ? (
                  <div
                    className="product-description-content text-gray-700 leading-relaxed [&_ul]:list-disc [&_ul]:list-inside [&_ul]:space-y-[0.6vh] [&_ol]:list-decimal [&_ol]:list-inside [&_ol]:space-y-[0.6vh] [&_li]:text-gray-700 [&_strong]:text-black [&_p]:mb-2 [&_h2]:text-[1.1em] [&_h2]:font-bold [&_h2]:text-black [&_h3]:text-[1em] [&_h3]:font-bold [&_h3]:text-black [&_h4]:text-[0.95em] [&_h4]:font-semibold [&_h4]:text-black [&_a]:text-blue-600 [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-gray-300 [&_blockquote]:pl-3 [&_blockquote]:italic"
                    dangerouslySetInnerHTML={{
                      __html: product.description
                        .replace(/\\r\\n/g, "\n")
                        .replace(/\\n/g, "\n")
                        .replace(/\\r/g, "\n")
                        .replace(/\\t/g, " ")
                        .trim(),
                    }}
                  />
                ) : (
                  <div className="whitespace-pre-line text-gray-700 leading-relaxed">
                    {product.description
                      .replace(/\\r\\n/g, "\n")
                      .replace(/\\n/g, "\n")
                      .replace(/\\r/g, "\n")
                      .replace(/\\t/g, " ")
                      .trim()}
                  </div>
                )
              )}
            </div>
          </div>

          {/* Botón "Comprar por WhatsApp" (Estilo botón verde oficial de Acasa) */}
          <div className="pt-[1vh]">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-[#25D366] hover:bg-[#20ba5a] text-white text-[3.4vw] sm:text-[1.4vw] lg:text-[0.88vw] font-bold uppercase tracking-wider py-[1.6vh] px-[4vw] rounded-[1vw] sm:rounded-[0.3vw] transition-all shadow-md flex items-center justify-center space-x-[2.5vw] sm:space-x-[0.8vw]"
            >
              <svg
                aria-hidden="true"
                className="w-[4.8vw] sm:w-[1.8vw] lg:w-[1.2vw] h-[4.8vw] sm:h-[1.8vw] lg:h-[1.2vw] fill-current"
                viewBox="0 0 448 512"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z" />
              </svg>
              <span>Comprar por WhatsApp</span>
            </a>
          </div>

          {/* Metadatos del Producto (product_meta: SKU y Categorías) */}
          <div className="pt-[2vh] border-t border-gray-100 text-[3.2vw] sm:text-[1.3vw] lg:text-[0.78vw] text-gray-500 space-y-[0.8vh]">
            {activeSku && (
              <p>
                <strong className="text-gray-800">SKU:</strong> {activeSku}
              </p>
            )}
            <p>
              <strong className="text-gray-800">Categoría:</strong>{" "}
              <span className="text-gray-600 capitalize">
                {product.category.replace(/-/g, " ")}
                {product.subcategory ? ` / ${product.subcategory.replace(/-/g, " ")}` : ""}
              </span>
            </p>
            <p>
              <strong className="text-gray-800">Proveedor:</strong>{" "}
              {supplierName ? (
                <Link
                  href={`/productos?q=${encodeURIComponent(supplierName)}`}
                  className="text-[#c25e1a] hover:underline font-medium"
                >
                  {supplierName}
                </Link>
              ) : (
                <span className="text-gray-500">Sin proveedor asignado</span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* 3. Sección "COMBINA CON" (Cross-sells exactos a la web) */}
      <div className="mt-[8vh] pt-[4vh] border-t border-gray-200">
        <div className="mb-[3vh]">
          <h2 className="font-heading font-extrabold text-[5.5vw] sm:text-[3vw] lg:text-[1.8vw] uppercase tracking-wider text-gray-900 leading-tight">
            COMBINA CON
          </h2>
          <div className="w-full h-[1px] bg-gray-200 mt-[1.2vh]" />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-[2.5vw] sm:gap-x-[2vw] lg:gap-x-[1.5vw] gap-y-[3vh] sm:gap-y-[4vh]">
          {crossSellProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </div>

      {/* Modal: Ver todas las cuotas de este producto */}
      {isInstallmentsModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsInstallmentsModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-gray-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/70">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-orange-50 border border-orange-200 text-[#c25e1a] flex items-center justify-center">
                  <CreditCard size={17} />
                </div>
                <div>
                  <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                    Opciones de Cuotas
                  </h3>
                  <p className="text-[11px] text-gray-500 truncate max-w-[260px] sm:max-w-[340px]">
                    {product.title} · Precio base {formatCurrency(finalUnitPrice)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsInstallmentsModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-2.5 max-h-[65vh] overflow-y-auto">
              {getEffectiveInstallmentsForProduct(product, storeSettings).map((plan) => {
                const calc = calculateInstallment(finalUnitPrice, plan);
                const isFeatured =
                  plan.id === getFeaturedInstallmentForProduct(product, storeSettings)?.id;

                return (
                  <div
                    key={plan.id}
                    className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                      isFeatured
                        ? "border-[#c25e1a] bg-orange-50/50"
                        : "border-gray-200 bg-white"
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-sm text-gray-900">
                          {plan.count} cuotas{plan.isFixed ? " fijas" : ""} de {formatCurrency(calc.perInstallment)}
                        </span>
                        {!plan.hasInterest ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                            Sin interés
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                            Con interés{plan.interestPercent ? ` (+${plan.interestPercent}%)` : ""}
                          </span>
                        )}
                      </div>
                      {plan.label && (
                        <p className="text-[11px] text-gray-500">{plan.label}</p>
                      )}
                    </div>

                    <div className="text-right flex-shrink-0">
                      <p className="text-[11px] text-gray-400 uppercase font-semibold">Total</p>
                      <p className="font-mono font-bold text-xs text-gray-800">
                        {formatCurrency(calc.totalAmount)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-xs">
              {transferInfo.enabled ? (
                <span className="text-gray-500 text-[11px]">
                  Contado / transferencia ({transferInfo.percent}% OFF):{" "}
                  <strong className="text-emerald-700">{formatCurrency(transferPrice)}</strong>
                </span>
              ) : (
                <span className="text-gray-500 text-[11px]">
                  Precio contado: <strong className="text-gray-900">{formatCurrency(finalUnitPrice)}</strong>
                </span>
              )}
              <button
                type="button"
                onClick={() => setIsInstallmentsModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-black text-white font-bold text-xs uppercase tracking-wider hover:bg-zinc-800 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
