"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Category, InstallmentPlan, Product, StoreSettings } from "@/lib/types";
import {
  getStoredSettings,
  fetchStoreSettings,
  saveStoreSettingsToSupabase,
  calculateInstallment,
  calculateTransferPrice,
  sanitizeWhatsappPhone,
  formatCurrency,
  getStoredProducts,
  fetchProducts,
  getStoredCategories,
  fetchCategories,
} from "@/lib/store";
import { productMatchesAnyCategory } from "@/lib/suppliers-utils";
import { MultiSelectFilterDropdown } from "@/components/MultiSelectFilterDropdown";
import UsersSettingsTab from "@/components/UsersSettingsTab";
import {
  Settings,
  CreditCard,
  Plus,
  Trash2,
  Star,
  Check,
  Save,
  RefreshCw,
  AlertCircle,
  Globe,
  Sparkles,
  Power,
  Percent,
  MessageCircle,
  ExternalLink,
  FolderTree,
  X,
  Users,
} from "lucide-react";

type ApplyScope = "non_custom" | "all" | "by_category";

interface ScopeSelectorPanelProps {
  scope: ApplyScope;
  onScopeChange: (scope: ApplyScope) => void;
  selectedCategories: string[];
  onCategoriesChange: (slugs: string[]) => void;
  categoriesList: Category[];
  matchingCategoryProductsCount: number;
  customCount: number;
  nonCustomTitle: string;
  nonCustomDesc: React.ReactNode;
  allDesc: string;
  byCategoryDesc: string;
}

function ScopeSelectorPanel({
  scope,
  onScopeChange,
  selectedCategories,
  onCategoriesChange,
  categoriesList,
  matchingCategoryProductsCount,
  nonCustomTitle,
  nonCustomDesc,
  allDesc,
  byCategoryDesc,
}: ScopeSelectorPanelProps) {
  const categoryOptions = categoriesList.map((c) => ({ value: c.slug, label: c.name }));
  const categoryNameBySlug = new Map(categoriesList.map((c) => [c.slug, c.name]));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onScopeChange("non_custom")}
          className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
            scope === "non_custom"
              ? "border-black bg-gray-50 shadow-xs"
              : "border-gray-200 hover:border-gray-300 bg-white"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-xs text-gray-900 uppercase tracking-wider">
              {nonCustomTitle}
            </span>
            {scope === "non_custom" && (
              <span className="w-5 h-5 rounded-full bg-black text-white flex items-center justify-center shrink-0">
                <Check size={12} />
              </span>
            )}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">{nonCustomDesc}</p>
        </button>

        <button
          type="button"
          onClick={() => onScopeChange("all")}
          className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
            scope === "all"
              ? "border-[#FC7D00] bg-orange-50/50 shadow-xs"
              : "border-gray-200 hover:border-gray-300 bg-white"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-xs text-[#c25e1a] uppercase tracking-wider">
              Aplicar para TODOS los productos
            </span>
            {scope === "all" && (
              <span className="w-5 h-5 rounded-full bg-[#FC7D00] text-white flex items-center justify-center shrink-0">
                <Check size={12} />
              </span>
            )}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">{allDesc}</p>
        </button>

        <button
          type="button"
          onClick={() => onScopeChange("by_category")}
          className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
            scope === "by_category"
              ? "border-[#FC7D00] bg-orange-50/50 shadow-xs"
              : "border-gray-200 hover:border-gray-300 bg-white"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-xs text-[#c25e1a] uppercase tracking-wider flex items-center gap-1.5">
              <FolderTree size={13} />
              <span>Aplicar por Categoría</span>
            </span>
            {scope === "by_category" && (
              <span className="w-5 h-5 rounded-full bg-[#FC7D00] text-white flex items-center justify-center shrink-0">
                <Check size={12} />
              </span>
            )}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">{byCategoryDesc}</p>
        </button>
      </div>

      {scope === "by_category" && (
        <div className="p-4 rounded-2xl border border-orange-200 bg-orange-50/40 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                Elegí una o más categorías
              </p>
              <p className="text-[11px] text-gray-600 mt-0.5">
                {selectedCategories.length === 0
                  ? "Marcá las categorías que querés actualizar. El resto de la tienda mantiene su configuración global."
                  : `Se aplicará a ${matchingCategoryProductsCount} producto(s) de ${selectedCategories.length} categoría(s).`}
              </p>
            </div>
            <MultiSelectFilterDropdown
              label="Categorías"
              allLabel="Seleccionar categorías..."
              searchPlaceholder="Buscar categoría..."
              ariaLabel="Seleccionar categorías para aplicar"
              options={categoryOptions}
              selectedValues={selectedCategories}
              onChange={onCategoriesChange}
              align="right"
            />
          </div>

          {selectedCategories.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedCategories.map((slug) => (
                <span
                  key={slug}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-orange-200 text-xs font-semibold text-gray-800"
                >
                  <span>{categoryNameBySlug.get(slug) || slug}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onCategoriesChange(selectedCategories.filter((item) => item !== slug))
                    }
                    className="text-gray-400 hover:text-[#FC7D00] cursor-pointer"
                    aria-label={`Quitar ${categoryNameBySlug.get(slug) || slug}`}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function SettingsManagerView() {
  const [settingsTab, setSettingsTab] = useState<"installments" | "transfer" | "whatsapp" | "users">("installments");
  const [settings, setSettings] = useState<StoreSettings>(() => getStoredSettings());
  const [products, setProducts] = useState<Product[]>([]);
  const [categoriesList, setCategoriesList] = useState<Category[]>(() => getStoredCategories());
  const [applyScope, setApplyScope] = useState<ApplyScope>("non_custom");
  const [selectedInstallmentCategories, setSelectedInstallmentCategories] = useState<string[]>([]);
  const [transferApplyScope, setTransferApplyScope] = useState<ApplyScope>("non_custom");
  const [selectedTransferCategories, setSelectedTransferCategories] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [previewPrice, setPreviewPrice] = useState<number>(300000);

  useEffect(() => {
    setSettings(getStoredSettings());
    fetchStoreSettings().then((live) => {
      if (live) setSettings(live);
    });

    setProducts(getStoredProducts());
    fetchProducts().then((liveProds) => setProducts(liveProds));

    setCategoriesList(getStoredCategories());
    fetchCategories().then((cats) => setCategoriesList(cats));

    const handleSettingsUpdate = () => setSettings(getStoredSettings());
    const handleProdsUpdate = () => setProducts(getStoredProducts());
    const handleCatsUpdate = () => setCategoriesList(getStoredCategories());

    window.addEventListener("settings_updated", handleSettingsUpdate);
    window.addEventListener("products_updated", handleProdsUpdate);
    window.addEventListener("categories_updated", handleCatsUpdate);
    return () => {
      window.removeEventListener("settings_updated", handleSettingsUpdate);
      window.removeEventListener("products_updated", handleProdsUpdate);
      window.removeEventListener("categories_updated", handleCatsUpdate);
    };
  }, []);

  const customInstallmentsCount = products.filter((p) => p.customInstallmentsEnabled).length;
  const customTransferCount = products.filter((p) => p.customTransferDiscountEnabled).length;

  const installmentCategoryProductsCount = useMemo(() => {
    if (selectedInstallmentCategories.length === 0) return 0;
    return products.filter((p) =>
      productMatchesAnyCategory(p, selectedInstallmentCategories)
    ).length;
  }, [products, selectedInstallmentCategories]);

  const transferCategoryProductsCount = useMemo(() => {
    if (selectedTransferCategories.length === 0) return 0;
    return products.filter((p) =>
      productMatchesAnyCategory(p, selectedTransferCategories)
    ).length;
  }, [products, selectedTransferCategories]);

  const handleAddPlan = () => {
    const newPlan: InstallmentPlan = {
      id: `inst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      count: 3,
      hasInterest: false,
      interestPercent: 0,
      isFixed: true,
      isActive: true,
      isFeaturedCatalog: settings.installments.length === 0,
      label: "",
    };
    setSettings((prev) => ({
      ...prev,
      installments: [...prev.installments, newPlan],
    }));
  };

  const handleUpdatePlan = (id: string, patch: Partial<InstallmentPlan>) => {
    setSettings((prev) => ({
      ...prev,
      installments: prev.installments.map((plan) => {
        if (plan.id === id) {
          return { ...plan, ...patch };
        }
        if (patch.isFeaturedCatalog) {
          return { ...plan, isFeaturedCatalog: false };
        }
        return plan;
      }),
    }));
  };

  const handleDeletePlan = (id: string) => {
    if (!confirm("¿Querés eliminar esta opción de cuota de la configuración global?")) return;
    setSettings((prev) => {
      const remaining = prev.installments.filter((p) => p.id !== id);
      if (remaining.length > 0 && !remaining.some((p) => p.isFeaturedCatalog && p.isActive)) {
        const firstActiveIdx = remaining.findIndex((p) => p.isActive);
        if (firstActiveIdx >= 0) {
          remaining[firstActiveIdx] = { ...remaining[firstActiveIdx], isFeaturedCatalog: true };
        }
      }
      return { ...prev, installments: remaining };
    });
  };

  const handleSaveGlobalInstallments = async () => {
    if (applyScope === "by_category") {
      if (selectedInstallmentCategories.length === 0) {
        alert("Seleccioná al menos una categoría para aplicar las cuotas.");
        return;
      }
      if (
        installmentCategoryProductsCount > 0 &&
        !confirm(
          `¿Confirmás aplicar estas cuotas a los ${installmentCategoryProductsCount} producto(s) de ${selectedInstallmentCategories.length} categoría(s)? El resto de la tienda conservará la configuración global.`
        )
      ) {
        return;
      }
    }

    if (
      applyScope === "all" &&
      customInstallmentsCount > 0 &&
      !confirm(
        `Hay ${customInstallmentsCount} producto(s) con cuotas personalizadas. ¿Confirmás sobrescribirlos para que todos usen la configuración global?`
      )
    ) {
      return;
    }

    setIsSaving(true);
    setSaveMessage(null);
    try {
      const res = await saveStoreSettingsToSupabase(
        settings,
        applyScope,
        "installments",
        selectedInstallmentCategories
      );
      if (res.success) {
        if (applyScope === "by_category") {
          setSaveMessage(
            `¡Cuotas aplicadas a ${res.updatedCategoryCount} producto(s) de las categorías elegidas! El resto de la tienda mantiene la configuración global.`
          );
        } else if (applyScope === "all" && res.clearedCustomCount > 0) {
          setSaveMessage(
            `¡Cuotas globales guardadas! Aplicadas a toda la tienda (incluyendo ${res.clearedCustomCount} producto(s) personalizados).`
          );
        } else {
          setSaveMessage(
            "¡Cuotas globales guardadas en Supabase! Aplicadas a todos los productos sin cuotas personalizadas."
          );
        }
      } else {
        setSaveMessage("⚠️ Se guardó localmente pero hubo un error sincronizando con Supabase.");
      }
      setTimeout(() => setSaveMessage(null), 5000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveGlobalTransfer = async () => {
    if (transferApplyScope === "by_category") {
      if (selectedTransferCategories.length === 0) {
        alert("Seleccioná al menos una categoría para aplicar el descuento.");
        return;
      }
      if (
        transferCategoryProductsCount > 0 &&
        !confirm(
          `¿Confirmás aplicar este descuento a los ${transferCategoryProductsCount} producto(s) de ${selectedTransferCategories.length} categoría(s)? El resto de la tienda conservará la configuración global.`
        )
      ) {
        return;
      }
    }

    if (
      transferApplyScope === "all" &&
      customTransferCount > 0 &&
      !confirm(
        `Hay ${customTransferCount} producto(s) con porcentaje de descuento personalizado. ¿Confirmás sobrescribirlos para que todos usen el porcentaje global?`
      )
    ) {
      return;
    }

    setIsSaving(true);
    setSaveMessage(null);
    try {
      const res = await saveStoreSettingsToSupabase(
        settings,
        transferApplyScope,
        "transfer",
        selectedTransferCategories
      );
      if (res.success) {
        if (transferApplyScope === "by_category") {
          setSaveMessage(
            `¡Descuento de transferencia aplicado a ${res.updatedCategoryCount} producto(s) de las categorías elegidas! El resto de la tienda mantiene la configuración global.`
          );
        } else if (transferApplyScope === "all" && res.clearedCustomCount > 0) {
          setSaveMessage(
            `¡Descuento de contado/transferencia guardado! Aplicado a toda la tienda (incluyendo ${res.clearedCustomCount} producto(s) personalizados).`
          );
        } else {
          setSaveMessage(
            "¡Descuento global guardado en Supabase! Aplicado a todos los productos sin porcentaje personalizado."
          );
        }
      } else {
        setSaveMessage("⚠️ Se guardó localmente pero hubo un error sincronizando con Supabase.");
      }
      setTimeout(() => setSaveMessage(null), 5000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveGlobalWhatsapp = async () => {
    setIsSaving(true);
    setSaveMessage(null);
    try {
      const cleanedSettings: StoreSettings = {
        ...settings,
        whatsappPractica: sanitizeWhatsappPhone(settings.whatsappPractica),
        whatsappPremium: sanitizeWhatsappPhone(settings.whatsappPremium),
      };
      setSettings(cleanedSettings);
      const res = await saveStoreSettingsToSupabase(cleanedSettings, "non_custom", "installments");
      if (res.success) {
        setSaveMessage("¡Números de WhatsApp por línea guardados en Supabase con éxito!");
      } else {
        setSaveMessage("⚠️ Se guardó localmente pero hubo un error sincronizando con Supabase.");
      }
      setTimeout(() => setSaveMessage(null), 5000);
    } finally {
      setIsSaving(false);
    }
  };

  const featuredPlan =
    settings.installments.find((p) => p.isActive && p.isFeaturedCatalog) ||
    settings.installments.find((p) => p.isActive) ||
    null;

  const transferEnabled = settings.transferDiscountEnabled !== false;
  const transferPercent = Number(settings.transferDiscountPercent ?? 20);
  const simulatedTransferPrice = calculateTransferPrice(previewPrice || 300000, transferPercent);

  return (
    <div className="w-[96%] sm:w-[97%] mx-auto space-y-4 animate-fadeIn">
      {/* Header + Tabs Switcher */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-2xl bg-orange-50 border border-orange-200/70 text-[#FC7D00] flex items-center justify-center flex-shrink-0">
              <Settings size={22} />
            </div>
            <div>
              <h2 className="font-heading text-base sm:text-lg font-bold text-gray-900 uppercase tracking-wider">
                Configuraciones Generales
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Administrá las opciones globales de financiación, cuotas, descuentos, WhatsApp y usuarios del panel.
              </p>
            </div>
          </div>

          {settingsTab === "installments" && (
            <button
              type="button"
              onClick={handleAddPlan}
              className="inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-black hover:bg-zinc-800 text-white text-xs font-bold uppercase tracking-wider transition-all shadow-xs cursor-pointer"
            >
              <Plus size={15} />
              <span>Nueva Cuota</span>
            </button>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
          <button
            type="button"
            onClick={() => {
              setSettingsTab("installments");
              setSaveMessage(null);
            }}
            className={`inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border ${
              settingsTab === "installments"
                ? "bg-[#FC7D00] text-white border-[#FC7D00] shadow-xs"
                : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
            }`}
          >
            <CreditCard size={15} />
            <span>Cuotas y Financiación</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSettingsTab("transfer");
              setSaveMessage(null);
            }}
            className={`inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border ${
              settingsTab === "transfer"
                ? "bg-[#FC7D00] text-white border-[#FC7D00] shadow-xs"
                : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
            }`}
          >
            <Percent size={15} />
            <span>Descuento Contado / Transferencia</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSettingsTab("whatsapp");
              setSaveMessage(null);
            }}
            className={`inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border ${
              settingsTab === "whatsapp"
                ? "bg-[#FC7D00] text-white border-[#FC7D00] shadow-xs"
                : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
            }`}
          >
            <MessageCircle size={15} />
            <span>WhatsApp por Línea</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSettingsTab("users");
              setSaveMessage(null);
            }}
            className={`inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border ${
              settingsTab === "users"
                ? "bg-[#FC7D00] text-white border-[#FC7D00] shadow-xs"
                : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
            }`}
          >
            <Users size={15} />
            <span>Usuarios</span>
          </button>
        </div>
      </div>

      {/* TAB 1: CUOTAS Y FINANCIACIÓN */}
      {settingsTab === "installments" && (
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs">
          <div className="p-5 sm:p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/50 rounded-t-2xl">
            <div className="flex items-center space-x-2.5">
              <CreditCard size={18} className="text-[#c25e1a]" />
              <div>
                <h3 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                  Planes de Cuotas Globales
                </h3>
                <p className="text-[11px] text-gray-500">
                  Configurá cantidad, interés, cuotas fijas, activación y cuál se muestra destacada en el catálogo y ficha de producto.
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 text-xs bg-white px-3 py-1.5 rounded-xl border border-gray-200">
              <span className="text-gray-500 text-[11px]">Simular con precio $:</span>
              <input
                type="number"
                value={previewPrice}
                onChange={(e) => setPreviewPrice(Math.max(0, Number(e.target.value)))}
                className="w-24 font-mono font-bold text-gray-900 outline-none text-xs text-right"
              />
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {settings.installments.length === 0 ? (
              <div className="text-center py-10 bg-gray-50 rounded-xl border border-dashed border-gray-300 space-y-2">
                <CreditCard size={28} className="mx-auto text-gray-400" />
                <p className="text-sm font-semibold text-gray-700">No hay cuotas configuradas</p>
                <p className="text-xs text-gray-500">
                  Hacé clic en &quot;Nueva Cuota&quot; para agregar la primera opción.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {settings.installments.map((plan) => {
                  const calc = calculateInstallment(previewPrice || 300000, plan);
                  return (
                    <div
                      key={plan.id}
                      className={`p-4 rounded-2xl border-2 transition-all ${
                        !plan.isActive
                          ? "border-gray-200 bg-gray-50/70 opacity-70"
                          : plan.isFeaturedCatalog
                          ? "border-[#c25e1a] bg-orange-50/30 shadow-xs"
                          : "border-gray-200 bg-white"
                      }`}
                    >
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                        <div className="lg:col-span-2">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                            Cuotas
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={48}
                            value={plan.count}
                            onChange={(e) =>
                              handleUpdatePlan(plan.id, { count: Math.max(1, Number(e.target.value)) })
                            }
                            className="w-full p-2.5 border border-gray-200 rounded-xl font-mono text-sm font-bold text-gray-900 bg-white outline-none focus:border-black"
                          />
                        </div>

                        <div className="lg:col-span-3 space-y-1.5">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500">
                            Interés
                          </label>
                          <div className="flex items-center gap-2">
                            <select
                              value={plan.hasInterest ? "con" : "sin"}
                              onChange={(e) => {
                                const hasInt = e.target.value === "con";
                                handleUpdatePlan(plan.id, {
                                  hasInterest: hasInt,
                                  interestPercent: hasInt ? plan.interestPercent || 20 : 0,
                                });
                              }}
                              className="flex-1 p-2.5 border border-gray-200 rounded-xl text-xs font-semibold bg-white outline-none focus:border-black"
                            >
                              <option value="sin">Sin interés</option>
                              <option value="con">Con interés</option>
                            </select>

                            {plan.hasInterest && (
                              <div className="relative w-20">
                                <input
                                  type="number"
                                  min={0}
                                  max={500}
                                  step="0.5"
                                  value={plan.interestPercent ?? 0}
                                  onChange={(e) =>
                                    handleUpdatePlan(plan.id, { interestPercent: Number(e.target.value) })
                                  }
                                  className="w-full p-2.5 pr-6 border border-gray-200 rounded-xl font-mono text-xs font-bold bg-white outline-none focus:border-black"
                                />
                                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-gray-400">
                                  %
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="lg:col-span-3 space-y-1.5">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500">
                            Modalidad y Nota
                          </label>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleUpdatePlan(plan.id, { isFixed: !plan.isFixed })}
                              className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-all flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                                plan.isFixed
                                  ? "bg-gray-900 text-white border-gray-900"
                                  : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                              }`}
                            >
                              {plan.isFixed && <Check size={12} />}
                              <span>Fijas</span>
                            </button>

                            <input
                              type="text"
                              value={plan.label || ""}
                              onChange={(e) => handleUpdatePlan(plan.id, { label: e.target.value })}
                              placeholder="Nota (ej: Todas las tarjetas)"
                              className="flex-1 min-w-0 p-2.5 border border-gray-200 rounded-xl text-xs bg-white outline-none focus:border-black"
                            />
                          </div>
                        </div>

                        <div className="lg:col-span-4 flex flex-wrap items-center justify-end gap-2 pt-2 lg:pt-4">
                          <button
                            type="button"
                            disabled={!plan.isActive}
                            onClick={() => handleUpdatePlan(plan.id, { isFeaturedCatalog: true })}
                            className={`px-3 py-2 rounded-xl text-[11px] font-bold border transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-40 ${
                              plan.isFeaturedCatalog && plan.isActive
                                ? "bg-[#c25e1a] text-white border-[#c25e1a] shadow-xs"
                                : "bg-white text-gray-600 border-gray-200 hover:border-[#c25e1a] hover:text-[#c25e1a]"
                            }`}
                          >
                            <Star
                              size={13}
                              className={plan.isFeaturedCatalog && plan.isActive ? "fill-white" : ""}
                            />
                            <span>
                              {plan.isFeaturedCatalog && plan.isActive ? "Visible en catálogo" : "Marcar catálogo"}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleUpdatePlan(plan.id, {
                                isActive: !plan.isActive,
                                ...(plan.isActive && plan.isFeaturedCatalog ? { isFeaturedCatalog: false } : {}),
                              })
                            }
                            className={`px-3 py-2 rounded-xl text-[11px] font-bold border transition-all flex items-center space-x-1.5 cursor-pointer ${
                              plan.isActive
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                : "bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200"
                            }`}
                          >
                            <Power size={13} />
                            <span>{plan.isActive ? "Activa" : "Inactiva"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeletePlan(plan.id)}
                            className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                            title="Eliminar cuota"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-gray-500 text-[11px]">
                          Vista previa ({formatCurrency(previewPrice || 300000)}):{" "}
                          <strong className="text-gray-900 font-semibold">{calc.formattedText}</strong>
                          {plan.hasInterest && plan.interestPercent ? (
                            <span className="text-gray-400 ml-1.5">
                              (Total: {formatCurrency(calc.totalAmount)} · +{plan.interestPercent}%)
                            </span>
                          ) : null}
                        </span>

                        {plan.isFeaturedCatalog && plan.isActive && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#c25e1a] bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200">
                            ★ Se muestra en tarjeta de catálogo y ficha
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Alcance al Guardar Global (Cuotas) */}
            <div className="mt-6 pt-6 border-t border-gray-200 space-y-4">
              <div className="flex items-center space-x-2">
                <Globe size={16} className="text-gray-700" />
                <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-gray-900">
                  Guardar como Configuración Global
                </h4>
              </div>

              <ScopeSelectorPanel
                scope={applyScope}
                onScopeChange={setApplyScope}
                selectedCategories={selectedInstallmentCategories}
                onCategoriesChange={setSelectedInstallmentCategories}
                categoriesList={categoriesList}
                matchingCategoryProductsCount={installmentCategoryProductsCount}
                customCount={customInstallmentsCount}
                nonCustomTitle="Solo productos sin cuotas personalizadas"
                nonCustomDesc={
                  <>
                    Actualiza las cuotas globales respetando los{" "}
                    <strong>{customInstallmentsCount} producto(s)</strong> que tienen cuotas configuradas individualmente.
                  </>
                }
                allDesc="Aplica estas cuotas a toda la tienda y reemplaza las cuotas personalizadas de todos los productos."
                byCategoryDesc="Aplica estas cuotas solo a los productos de las categorías que elijas, sin cambiar el resto de la tienda."
              />

              {featuredPlan && (
                <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center space-x-2 text-gray-700">
                    <Sparkles size={15} className="text-[#c25e1a]" />
                    <span>
                      Cuota principal en catálogo:{" "}
                      <strong>{calculateInstallment(previewPrice || 300000, featuredPlan).formattedText}</strong>
                    </span>
                  </div>
                  <span className="text-[11px] text-gray-500">
                    {settings.installments.filter((p) => p.isActive).length} plan(es) activo(s) disponibles en &quot;Ver más cuotas&quot;
                  </span>
                </div>
              )}

              {saveMessage && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center space-x-2">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <span>{saveMessage}</span>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={
                    isSaving ||
                    (applyScope === "by_category" && selectedInstallmentCategories.length === 0)
                  }
                  onClick={handleSaveGlobalInstallments}
                  className="inline-flex items-center justify-center space-x-2 px-6 py-3 rounded-xl bg-[#FC7D00] hover:bg-[#e06e00] text-white text-xs font-bold uppercase tracking-wider shadow-md transition-all cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Guardando en Supabase...</span>
                    </>
                  ) : (
                    <>
                      <Save size={15} />
                      <span>
                        {applyScope === "by_category"
                          ? `Aplicar a Categorías (${installmentCategoryProductsCount} prod.)`
                          : "Guardar como Global"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DESCUENTO CONTADO / TRANSFERENCIA */}
      {settingsTab === "transfer" && (
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs">
          <div className="p-5 sm:p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/50 rounded-t-2xl">
            <div className="flex items-center space-x-2.5">
              <Percent size={18} className="text-[#c25e1a]" />
              <div>
                <h3 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                  Porcentaje de Descuento Contado / Transferencia
                </h3>
                <p className="text-[11px] text-gray-500">
                  Configurá el porcentaje global de descuento por pago de contado o transferencia bancaria aplicado en toda la tienda.
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 text-xs bg-white px-3 py-1.5 rounded-xl border border-gray-200">
              <span className="text-gray-500 text-[11px]">Simular con precio $:</span>
              <input
                type="number"
                value={previewPrice}
                onChange={(e) => setPreviewPrice(Math.max(0, Number(e.target.value)))}
                className="w-24 font-mono font-bold text-gray-900 outline-none text-xs text-right"
              />
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <div className="p-4 sm:p-5 rounded-2xl border-2 border-gray-200 bg-white space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                {/* Toggle Activación Global */}
                <div className="md:col-span-5">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    Estado en la Tienda
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        transferDiscountEnabled: !transferEnabled,
                      }))
                    }
                    className={`w-full p-3 rounded-xl border-2 text-left flex items-center justify-between transition-all cursor-pointer ${
                      transferEnabled
                        ? "border-emerald-500 bg-emerald-50/50 text-emerald-900"
                        : "border-gray-200 bg-gray-50 text-gray-500"
                    }`}
                  >
                    <div className="flex items-center space-x-2.5">
                      <Power size={16} className={transferEnabled ? "text-emerald-600" : "text-gray-400"} />
                      <span className="text-xs font-bold uppercase tracking-wider">
                        {transferEnabled ? "Descuento Activo" : "Descuento Desactivado"}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold ${
                        transferEnabled ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-600"
                      }`}
                    >
                      {transferEnabled ? "Visible" : "Oculto"}
                    </span>
                  </button>
                </div>

                {/* Porcentaje de Descuento */}
                <div className="md:col-span-3">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    Porcentaje (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="1"
                      disabled={!transferEnabled}
                      value={transferPercent}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          transferDiscountPercent: Math.max(0, Math.min(100, Number(e.target.value))),
                        }))
                      }
                      className="w-full p-3 pr-8 border border-gray-200 rounded-xl font-mono text-base font-extrabold text-gray-900 bg-white outline-none focus:border-black disabled:opacity-50"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">
                      %
                    </span>
                  </div>
                </div>

                {/* Previsualización */}
                <div className="md:col-span-4">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                    Vista Previa ({formatCurrency(previewPrice || 300000)})
                  </label>
                  <div className="p-3 rounded-xl bg-orange-50/50 border border-orange-200/80">
                    {transferEnabled && transferPercent > 0 ? (
                      <div>
                        <p className="text-base font-extrabold text-[#c25e1a] leading-tight">
                          {formatCurrency(simulatedTransferPrice)}
                        </p>
                        <p className="text-[11px] font-bold text-[#c25e1a] mt-0.5">
                          {transferPercent}% OFF de contado / transferencia
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-gray-500 italic">
                        Sin descuento de contado/transferencia visible
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Alcance al Guardar Global (Descuento Contado/Transferencia) */}
            <div className="pt-4 border-t border-gray-200 space-y-4">
              <div className="flex items-center space-x-2">
                <Globe size={16} className="text-gray-700" />
                <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-gray-900">
                  Guardar como Configuración Global
                </h4>
              </div>

              <ScopeSelectorPanel
                scope={transferApplyScope}
                onScopeChange={setTransferApplyScope}
                selectedCategories={selectedTransferCategories}
                onCategoriesChange={setSelectedTransferCategories}
                categoriesList={categoriesList}
                matchingCategoryProductsCount={transferCategoryProductsCount}
                customCount={customTransferCount}
                nonCustomTitle="Solo productos sin porcentaje personalizado"
                nonCustomDesc={
                  <>
                    Actualiza el porcentaje global respetando los{" "}
                    <strong>{customTransferCount} producto(s)</strong> con descuento individual configurado.
                  </>
                }
                allDesc="Aplica este porcentaje a toda la tienda y reemplaza el porcentaje personalizado de todos los productos."
                byCategoryDesc="Aplica este descuento solo a los productos de las categorías que elijas, sin cambiar el resto de la tienda."
              />

              {saveMessage && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center space-x-2">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <span>{saveMessage}</span>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={
                    isSaving ||
                    (transferApplyScope === "by_category" && selectedTransferCategories.length === 0)
                  }
                  onClick={handleSaveGlobalTransfer}
                  className="inline-flex items-center justify-center space-x-2 px-6 py-3 rounded-xl bg-[#FC7D00] hover:bg-[#e06e00] text-white text-xs font-bold uppercase tracking-wider shadow-md transition-all cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Guardando en Supabase...</span>
                    </>
                  ) : (
                    <>
                      <Save size={15} />
                      <span>
                        {transferApplyScope === "by_category"
                          ? `Aplicar a Categorías (${transferCategoryProductsCount} prod.)`
                          : "Guardar como Global"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: WHATSAPP POR LÍNEA */}
      {settingsTab === "whatsapp" && (
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/50">
            <div className="flex items-center space-x-2.5">
              <MessageCircle size={18} className="text-[#25D366]" />
              <div>
                <h3 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                  Números de WhatsApp por Línea Comercial
                </h3>
                <p className="text-[11px] text-gray-500">
                  Configurá el número de destino al que derivan los botones de WhatsApp en cada línea de la tienda y sucursales.
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Línea Estándar y Práctica */}
              <div className="p-5 rounded-2xl border-2 border-orange-200/80 bg-orange-50/20 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#c25e1a]">
                    ⚡ Línea Estándar y Práctica
                  </span>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-orange-100 text-[#c25e1a] font-bold">
                    Sucursal Ciudad · Mitre
                  </span>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                    Número WhatsApp (formato internacional sin +)
                  </label>
                  <input
                    type="text"
                    value={settings.whatsappPractica || ""}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, whatsappPractica: e.target.value }))
                    }
                    placeholder="5492616843330"
                    className="w-full p-3 border border-gray-200 rounded-xl font-mono text-sm font-bold text-gray-900 bg-white outline-none focus:border-[#c25e1a]"
                  />
                  <p className="text-[11px] text-gray-500 mt-1.5">
                    Aplica al botón flotante dentro de Línea Estándar y Práctica, sus productos, slider y Sucursal Ciudad.
                  </p>
                </div>

                <div className="pt-1">
                  <a
                    href={`https://wa.me/${sanitizeWhatsappPhone(settings.whatsappPractica)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center space-x-1.5 text-[11px] font-bold text-[#25D366] hover:underline"
                  >
                    <span>Probar enlace: wa.me/{sanitizeWhatsappPhone(settings.whatsappPractica)}</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>

              {/* Línea Personalizada y Diseño */}
              <div className="p-5 rounded-2xl border-2 border-emerald-200/80 bg-emerald-50/20 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#2d4332]">
                    ✨ Línea Personalizada y Diseño
                  </span>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#2d4332] font-bold">
                    Sucursal Luján · Alma Gardenia
                  </span>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                    Número WhatsApp (formato internacional sin +)
                  </label>
                  <input
                    type="text"
                    value={settings.whatsappPremium || ""}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, whatsappPremium: e.target.value }))
                    }
                    placeholder="5492616843330"
                    className="w-full p-3 border border-gray-200 rounded-xl font-mono text-sm font-bold text-gray-900 bg-white outline-none focus:border-[#2d4332]"
                  />
                  <p className="text-[11px] text-gray-500 mt-1.5">
                    Aplica al botón flotante dentro de Línea Personalizada y Diseño, sus productos, asesoramiento y Sucursal Luján.
                  </p>
                </div>

                <div className="pt-1">
                  <a
                    href={`https://wa.me/${sanitizeWhatsappPhone(settings.whatsappPremium)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center space-x-1.5 text-[11px] font-bold text-[#25D366] hover:underline"
                  >
                    <span>Probar enlace: wa.me/{sanitizeWhatsappPhone(settings.whatsappPremium)}</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            </div>

            {saveMessage && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center space-x-2">
                <AlertCircle size={16} className="flex-shrink-0" />
                <span>{saveMessage}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveGlobalWhatsapp}
                className="inline-flex items-center justify-center space-x-2 px-6 py-3 rounded-xl bg-[#FC7D00] hover:bg-[#e06e00] text-white text-xs font-bold uppercase tracking-wider shadow-md transition-all cursor-pointer disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <RefreshCw size={15} className="animate-spin" />
                    <span>Guardando en Supabase...</span>
                  </>
                ) : (
                  <>
                    <Save size={15} />
                    <span>Guardar Números de WhatsApp</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: USUARIOS Y ACCESO */}
      {settingsTab === "users" && <UsersSettingsTab />}
    </div>
  );
}
