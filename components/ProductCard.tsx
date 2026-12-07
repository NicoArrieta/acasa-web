"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Product, StoreSettings } from "@/lib/types";
import {
  formatCurrency,
  getProductHref,
  getStoredSettings,
  fetchStoreSettings,
  getFeaturedInstallmentForProduct,
  calculateInstallment,
  getEffectiveTransferDiscount,
  calculateTransferPrice,
} from "@/lib/store";
import { useCart } from "@/context/CartContext";
import { Check, Zap } from "lucide-react";

interface ProductCardProps {
  product: Product;
  contextLinea?: "practica" | "premium";
}

export default function ProductCard({ product, contextLinea }: ProductCardProps) {
  const { addToCart } = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [hasHovered, setHasHovered] = useState(false);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() => getStoredSettings());

  const imagesList =
    product.images && product.images.length > 0 ? product.images : ["/placeholder.jpg"];

  useEffect(() => {
    if (!isHovered || imagesList.length <= 1) {
      setActiveImgIndex(0);
      return;
    }

    setActiveImgIndex(1);
    const interval = setInterval(() => {
      setActiveImgIndex((prev) => (prev + 1) % imagesList.length);
    }, 1250);

    return () => clearInterval(interval);
  }, [isHovered, imagesList.length]);

  const hrefLinea =
    contextLinea ||
    (product.linea === "practica" || product.linea === "premium" ? product.linea : undefined);
  const productHref = getProductHref(product.slug, hrefLinea);

  useEffect(() => {
    setStoreSettings(getStoredSettings());
    fetchStoreSettings().then((s) => setStoreSettings(s));
    const handleSettingsUpdate = () => setStoreSettings(getStoredSettings());
    window.addEventListener("settings_updated", handleSettingsUpdate);
    return () => window.removeEventListener("settings_updated", handleSettingsUpdate);
  }, []);

  // Pricing calculations
  const hasPrice = Boolean(product.regularPrice && product.regularPrice > 0);
  const hasDiscount = Boolean(hasPrice && product.salePrice && product.salePrice < product.regularPrice);
  const currentPrice = hasDiscount ? product.salePrice! : product.regularPrice;
  const oldPrice = hasDiscount ? product.regularPrice : null;
  const discountPercent = hasDiscount
    ? Math.round(((product.regularPrice - product.salePrice!) / product.regularPrice) * 100)
    : null;

  const featuredInstallment = hasPrice ? getFeaturedInstallmentForProduct(product, storeSettings) : null;
  const installmentCalc = featuredInstallment
    ? calculateInstallment(currentPrice, featuredInstallment)
    : null;

  // Discount for bank transfer / cash (global or individual product override)
  const transferInfo = getEffectiveTransferDiscount(product, storeSettings);
  const transferDiscountPercent = transferInfo.percent;
  const transferPrice = calculateTransferPrice(currentPrice, transferDiscountPercent);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const defaultVariations: Record<string, string> = {};
    if (product.variations) {
      product.variations.forEach((v) => {
        if (v.options.length > 0) {
          defaultVariations[v.name] = v.options[0].name;
        }
      });
    }

    addToCart(product, 1, defaultVariations);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 2000);
  };

  return (
    <div className="group relative flex flex-col bg-white overflow-hidden rounded-[2vw] sm:rounded-[1.2vw] lg:rounded-[0.8vw] border border-gray-100 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_30px_rgba(0,0,0,0.08)] hover:-translate-y-[0.4vh] transition-all duration-300 w-full">
      {/* 1. Image container - Flush to the top and side borders */}
      <Link
        href={productHref}
        onMouseEnter={() => {
          setIsHovered(true);
          setHasHovered(true);
        }}
        onMouseLeave={() => setIsHovered(false)}
        className="block relative aspect-square w-full overflow-hidden bg-gray-50 cursor-pointer"
      >
        {(hasHovered ? imagesList : [imagesList[0]]).map((imgUrl, idx) => (
          <img
            key={`${product.id}-img-${idx}`}
            src={imgUrl}
            alt={product.title}
            className={`absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-all duration-500 ease-out ${
              idx === activeImgIndex ? "opacity-100 z-[1]" : "opacity-0 z-0 pointer-events-none"
            }`}
          />
        ))}

        {/* Carousel dots on hover when product has multiple images */}
        {imagesList.length > 1 && (
          <div className="absolute bottom-[1.8vw] sm:bottom-[0.8vw] left-1/2 -translate-x-1/2 flex items-center gap-[1vw] sm:gap-[0.35vw] bg-black/45 backdrop-blur-xs px-[2vw] sm:px-[0.65vw] py-[0.35vh] rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10 pointer-events-none">
            {imagesList.slice(0, 6).map((_, dotIdx) => (
              <span
                key={dotIdx}
                className={`rounded-full transition-all duration-300 ${
                  dotIdx === activeImgIndex % Math.min(imagesList.length, 6)
                    ? "w-[1.6vw] sm:w-[0.45vw] h-[1.6vw] sm:h-[0.45vw] bg-white"
                    : "w-[1.1vw] sm:w-[0.32vw] h-[1.1vw] sm:h-[0.32vw] bg-white/50"
                }`}
              />
            ))}
          </div>
        )}

        {/* Badge if on sale */}
        {hasDiscount && (
          <span className="absolute top-[2vw] sm:top-[1vw] lg:top-[0.8vw] left-[2vw] sm:left-[1vw] lg:left-[0.8vw] bg-[#c53030] text-white text-[2.4vw] sm:text-[1.1vw] lg:text-[0.62vw] font-bold uppercase tracking-wider px-[2.4vw] sm:px-[1.2vw] lg:px-[0.7vw] py-[0.4vh] sm:py-[0.3vh] rounded-full shadow-md z-10">
            {product.descuentoLeyenda?.trim() || "Oferta"}
          </span>
        )}

        {/* Badge if new */}
        {product.isNewArrival && !hasDiscount && (
          <span className="absolute top-[2vw] sm:top-[1vw] lg:top-[0.8vw] left-[2vw] sm:left-[1vw] lg:left-[0.8vw] bg-black text-white text-[2.6vw] sm:text-[1.2vw] lg:text-[0.65vw] font-bold uppercase tracking-wider px-[2vw] sm:px-[1.2vw] lg:px-[0.7vw] py-[0.4vh] sm:py-[0.3vh] rounded-full shadow-md z-10">
            Nuevo
          </span>
        )}

        {/* Badge if entrega en 48 hs */}
        {product.entrega48hs && (
          <span className="absolute top-[2vw] sm:top-[1vw] lg:top-[0.8vw] right-[2vw] sm:right-[1vw] lg:right-[0.8vw] bg-[#c25e1a] text-white text-[2.4vw] sm:text-[1.1vw] lg:text-[0.62vw] font-bold uppercase tracking-wider px-[2.4vw] sm:px-[1.2vw] lg:px-[0.7vw] py-[0.4vh] sm:py-[0.3vh] rounded-full shadow-md flex items-center space-x-[0.8vw] sm:space-x-[0.3vw] z-10">
            <Zap className="w-[3vw] sm:w-[1.2vw] lg:w-[0.68vw] h-[3vw] sm:h-[1.2vw] lg:h-[0.68vw] fill-white" />
            <span>Entrega en 48 hs</span>
          </span>
        )}
      </Link>

      {/* 2. Card Content (Padding applies to text & actions only) */}
      <div className="p-[3.5vw] sm:p-[2vw] lg:p-[1.2vw] flex-1 flex flex-col justify-between">
        {/* Product Title (Centered, uppercase, bold) */}
        <div className="min-h-[4vh] sm:min-h-[4.5vh] flex items-center justify-center text-center px-[0.5vw]">
          <Link href={productHref}>
            <h3 className="font-heading font-bold text-[3.4vw] sm:text-[1.8vw] lg:text-[1.15vw] uppercase tracking-wider text-black group-hover:text-[#c25e1a] transition-colors leading-snug line-clamp-2">
              {product.title}
            </h3>
          </Link>
        </div>

        {/* Pricing Breakdown */}
        <div className="mt-[1.2vh] sm:mt-[1.5vh] space-y-[0.3vh] sm:space-y-[0.4vh] text-center flex-1 flex flex-col justify-center">
          {/* Main Price Row */}
          {!hasPrice ? (
            <p className="text-[3.4vw] sm:text-[1.6vw] lg:text-[1vw] font-bold uppercase tracking-wider text-[#c25e1a]">
              Consultar precio
            </p>
          ) : hasDiscount ? (
            <div className="flex items-center justify-center flex-wrap gap-x-[1.6vw] sm:gap-x-[0.5vw] gap-y-[0.3vh]">
              <span className="text-[3.6vw] sm:text-[1.9vw] lg:text-[1.15vw] font-bold text-black tracking-tight leading-none">
                {formatCurrency(currentPrice)}
              </span>
              <span className="text-[2.8vw] sm:text-[1.3vw] lg:text-[0.85vw] text-gray-400 line-through font-normal leading-none">
                {formatCurrency(oldPrice!)}
              </span>
              <span className="inline-flex items-center px-[1.8vw] sm:px-[0.6vw] py-[0.25vh] rounded-[0.6vw] sm:rounded-[0.25vw] md:rounded-[3px] bg-[#c53030] text-white text-[2.2vw] sm:text-[0.95vw] lg:text-[0.65vw] font-bold tracking-tight shadow-xs leading-none">
                {product.descuentoLeyenda?.trim() ? `${product.descuentoLeyenda.trim()} · ` : ""}
                {discountPercent}% off
              </span>
            </div>
          ) : (
            <p className="text-[3.4vw] sm:text-[1.8vw] lg:text-[1.1vw] font-bold text-black tracking-tight">
              {formatCurrency(currentPrice)}
            </p>
          )}

          {/* Installment breakdown */}
          {hasPrice && installmentCalc && (
            <p className="text-[2.8vw] sm:text-[1.3vw] lg:text-[0.85vw] font-light text-gray-700 tracking-tight">
              {installmentCalc.formattedText}
            </p>
          )}

          {/* Transfer Price in warm terracotta/copper */}
          {hasPrice && transferInfo.enabled && (
            <div className="pt-[0.4vh] sm:pt-[0.6vh]">
              <p className="text-[3.6vw] sm:text-[1.8vw] lg:text-[1.15vw] font-bold text-[#c25e1a] tracking-tight">
                {formatCurrency(transferPrice)}
              </p>
              <p className="text-[2.6vw] sm:text-[1.2vw] lg:text-[0.78vw] font-medium text-[#c25e1a] leading-tight mt-[0.2vh]">
                {transferDiscountPercent}% con transferencia bancaria
              </p>
            </div>
          )}
        </div>

        {/* 3. Bottom Actions: "Más info" link and terracotta outline button */}
        <div className="mt-[2vh] sm:mt-[2.5vh] pt-[1.5vh] sm:pt-[1.8vh] border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-[1vh] sm:gap-[0.5vw]">
          {/* "Más info" Underlined link */}
          <Link
            href={productHref}
            className="text-[2.9vw] sm:text-[1.3vw] lg:text-[0.85vw] font-medium text-black underline underline-offset-4 hover:text-[#c25e1a] transition-colors text-center sm:text-left"
          >
            Más info
          </Link>

          {/* Terracotta outline button: "Agregar al carrito" o "Consultar" */}
          {hasPrice ? (
            <button
              type="button"
              onClick={handleQuickAdd}
              className={`w-full sm:w-auto text-[2.8vw] sm:text-[1.2vw] lg:text-[0.82vw] font-medium px-[3vw] sm:px-[1.6vw] lg:px-[1.2vw] py-[0.9vh] sm:py-[0.7vh] rounded-[1vw] sm:rounded-[0.5vw] lg:rounded-[0.3vw] border transition-all duration-300 flex items-center justify-center space-x-[0.3vw] ${
                justAdded
                  ? "bg-[#c25e1a] text-white border-[#c25e1a]"
                  : "border-[#c25e1a] text-[#c25e1a] hover:bg-[#c25e1a] hover:text-white"
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-[3.2vw] sm:w-[1.4vw] lg:w-[0.9vw] h-[3.2vw] sm:h-[1.4vw] lg:h-[0.9vw] mr-[0.2vw]" />
                  <span>Agregado</span>
                </>
              ) : (
                <span>Agregar al carrito</span>
              )}
            </button>
          ) : (
            <Link
              href={productHref}
              className="w-full sm:w-auto text-[2.8vw] sm:text-[1.2vw] lg:text-[0.82vw] font-medium px-[3vw] sm:px-[1.6vw] lg:px-[1.2vw] py-[0.9vh] sm:py-[0.7vh] rounded-[1vw] sm:rounded-[0.5vw] lg:rounded-[0.3vw] border border-[#c25e1a] text-[#c25e1a] hover:bg-[#c25e1a] hover:text-white transition-all duration-300 flex items-center justify-center"
            >
              <span>Ver detalles</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
