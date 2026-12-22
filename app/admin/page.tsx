"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Product,
  Category,
  GlobalAttribute,
  Order,
  DonWebFtpSettings,
  InstallmentPlan,
  StoreSettings,
  Supplier,
} from "@/lib/types";
import { CATEGORIES } from "@/lib/data";
import MediaLibraryView from "@/components/MediaLibraryView";
import CategoriesManagerView from "@/components/CategoriesManagerView";
import SuppliersManagerView from "@/components/SuppliersManagerView";
import SupplierSelectorField from "@/components/SupplierSelectorField";
import { MultiSelectFilterDropdown } from "@/components/MultiSelectFilterDropdown";
import AdminLoginScreen from "@/components/AdminLoginScreen";
import type { Session } from "@supabase/supabase-js";
import AttributesManagerView from "@/components/AttributesManagerView";
import OrdersManagerView from "@/components/OrdersManagerView";
import SettingsManagerView from "@/components/SettingsManagerView";
import ProductVariationsManager from "@/components/ProductVariationsManager";
import MediaPickerModal from "@/components/MediaPickerModal";
import ProductImportExportModal from "@/components/ProductImportExportModal";
import WordPressEditor from "@/components/WordPressEditor";
import { uploadMediaItem, getMediaLibrary } from "@/lib/media";
import {
  getStoredMedia,
  getStoredCategories,
  fetchCategories,
  getStoredSuppliers,
  fetchSuppliers,
  getStoredAttributes,
  fetchAttributes,
  getStoredProducts,
  saveStoredProducts,
  fetchProducts,
  fetchProductById,
  saveProductToSupabase,
  updateProductEnabledInSupabase,
  bulkUpdateProductsEnabledInSupabase,
  deleteProductFromSupabase,
  mapProductToSupabaseRow,
  getProductHref,
  getStoredOrders,
  fetchOrders,
  saveOrdersToSupabase,
  getStoredDonWebConfig,
  fetchDonWebConfig,
  saveDonWebConfigToSupabase,
  getStoredSettings,
  fetchStoreSettings,
  calculateInstallment,
  calculateTransferPrice,
  formatCurrency,
} from "@/lib/store";
import { filterAdminProducts } from "@/lib/suppliers-utils";
import {
  type BulkPublishAction,
  areAllIdsSelected,
  formatBulkConfirmCopy,
  formatBulkResultMessage,
  selectAllFilteredIds,
  toggleIdSelection,
  togglePageSelection,
} from "@/lib/productPublishSelection";
import {
  AnalyticsSummary,
  getAnalyticsSummary,
  supabase,
} from "@/lib/supabase";
import {
  LayoutDashboard,
  FolderTree,
  SlidersHorizontal,
  Package,
  Truck,
  ShoppingCart,
  UploadCloud,
  ExternalLink,
  Eye,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Search,
  Clock,
  Save,
  X,
  FilterX,
  Upload,
  Download,
  MessageCircle,
  Users,
  Globe,
  Zap,
  Sparkles,
  RefreshCw,
  TrendingUp,
  MousePointer,
  Activity,
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  Images,
  ArrowLeft,
  ChevronLeft,
  AlertTriangle,
  ChevronRight,
  Menu,
  MapPin,
  Check,
  Image as ImageIcon,
  Settings,
  CreditCard,
  Star,
  Power,
  Percent,
  LogOut,
} from "lucide-react";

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

export default function AdminDashboardPage() {
  const [authSession, setAuthSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setAuthSession(data?.session ?? null);
        setAuthLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setAuthSession(null);
        setAuthLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setAuthSession(session ?? null);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription?.subscription?.unsubscribe();
    };
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#f4f3f1] flex flex-col items-center justify-center gap-3 text-gray-600">
        <RefreshCw size={26} className="animate-spin text-[#FC7D00]" />
        <p className="text-xs font-bold uppercase tracking-wider">Verificando sesión...</p>
      </div>
    );
  }

  if (!authSession) {
    return <AdminLoginScreen />;
  }

  return (
    <AdminDashboardContent
      userId={authSession.user?.id}
      userEmail={authSession.user?.email}
      initialUsername={authSession.user?.user_metadata?.username}
      onSignOut={() => {
        void supabase.auth.signOut();
      }}
    />
  );
}

function AdminDashboardContent({
  userId,
  userEmail,
  initialUsername,
  onSignOut,
}: {
  userId?: string;
  userEmail?: string;
  initialUsername?: string;
  onSignOut: () => void;
}) {
  const [adminUsername, setAdminUsername] = useState<string>(initialUsername || "");

  useEffect(() => {
    if (initialUsername) {
      setAdminUsername(initialUsername);
    } else if (userId) {
      supabase
        .from("admin_profiles")
        .select("username")
        .eq("user_id", userId)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.username) setAdminUsername(data.username);
        });
    }
    const handleProfileUpdate = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.username) {
        setAdminUsername(detail.username);
      }
    };
    window.addEventListener("admin_profile_updated", handleProfileUpdate);
    return () => window.removeEventListener("admin_profile_updated", handleProfileUpdate);
  }, [userId, initialUsername]);
  const [activeTab, setActiveTab] = useState<"dashboard" | "products" | "categories" | "suppliers" | "attributes" | "media" | "orders" | "donweb" | "settings">("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [attributesList, setAttributesList] = useState<GlobalAttribute[]>([]);
  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [suppliersList, setSuppliersList] = useState<Supplier[]>([]);
  const [selectedSubcatFilter, setSelectedSubcatFilter] = useState<string>("all");
  const [carouselPreviewIdx, setCarouselPreviewIdx] = useState(0);
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);
  const [isImportExportModalOpen, setIsImportExportModalOpen] = useState(false);
  const [importExportModalTab, setImportExportModalTab] = useState<"export" | "import">("export");
  const [manualImageUrl, setManualImageUrl] = useState("");
  const [mediaLibraryCount, setMediaLibraryCount] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => !prev);
  };

  // State
  const [products, setProducts] = useState<Product[]>(() => getStoredProducts());
  const [isLoadingProducts, setIsLoadingProducts] = useState<boolean>(() => getStoredProducts().length === 0);
  const [orders, setOrders] = useState<Order[]>([]);
  const [donwebConfig, setDonwebConfig] = useState<DonWebFtpSettings>(getStoredDonWebConfig());
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(getStoredSettings());

  // Analytics from Supabase
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<"today" | "7d" | "30d" | "all">("7d");
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  // Search & filter
  const [productSearch, setProductSearch] = useState("");
  const [selectedCatFilters, setSelectedCatFilters] = useState<string[]>([]);
  const [selectedSupplierFilters, setSelectedSupplierFilters] = useState<string[]>([]);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<"all" | "enabled" | "disabled">("all");
  const [togglingProductIds, setTogglingProductIds] = useState<Record<string, boolean>>({});
  const [productsPage, setProductsPage] = useState(1);
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(() => new Set());
  const [bulkConfirmAction, setBulkConfirmAction] = useState<BulkPublishAction | null>(null);
  const [isApplyingBulkPublish, setIsApplyingBulkPublish] = useState(false);
  const [bulkResultFeedback, setBulkResultFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Product Form state (Inline Section, NOT Modal)
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  // Unsaved changes & navigation guard state
  const [isUnsavedModalOpen, setIsUnsavedModalOpen] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<(() => void) | null>(null);
  const initialProductSnapshotRef = useRef<string>("");
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [isSavingProduct, setIsSavingProduct] = useState(false);

  // DonWeb upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);

  const fetchAnalytics = async () => {
    setAnalyticsLoading(true);
    try {
      const data = await getAnalyticsSummary(timeRange);
      setAnalytics(data);
      setLastRefreshed(new Date());
    } catch (err) {
      console.error("Error loading analytics:", err);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    const cached = getStoredProducts();
    if (cached && cached.length > 0) {
      setProducts(cached);
    }
    fetchProducts({ full: false })
      .then((prods) => setProducts(prods))
      .finally(() => setIsLoadingProducts(false));
    const handleProdsUpdate = () => {
      if (selectedSupplierFilters.length > 0 || selectedStatusFilter !== "all") return;
      const updated = getStoredProducts();
      setProducts(updated);
      if (updated.length > 0) setIsLoadingProducts(false);
    };
    window.addEventListener("products_updated", handleProdsUpdate);

    setOrders(getStoredOrders());
    fetchOrders().then((ords) => setOrders(ords));
    const handleOrdersUpdate = () => setOrders(getStoredOrders());
    window.addEventListener("orders_updated", handleOrdersUpdate);

    setDonwebConfig(getStoredDonWebConfig());
    fetchDonWebConfig().then((cfg) => setDonwebConfig(cfg));
    const handleDonwebUpdate = () => setDonwebConfig(getStoredDonWebConfig());
    window.addEventListener("donweb_updated", handleDonwebUpdate);

    setStoreSettings(getStoredSettings());
    fetchStoreSettings().then((cfg) => setStoreSettings(cfg));
    const handleSettingsUpdate = () => setStoreSettings(getStoredSettings());
    window.addEventListener("settings_updated", handleSettingsUpdate);

    return () => {
      window.removeEventListener("products_updated", handleProdsUpdate);
      window.removeEventListener("orders_updated", handleOrdersUpdate);
      window.removeEventListener("donweb_updated", handleDonwebUpdate);
      window.removeEventListener("settings_updated", handleSettingsUpdate);
    };
  }, []);

  useEffect(() => {
    if (activeTab === "dashboard") {
      fetchAnalytics();
    }
  }, [timeRange, activeTab]);

  useEffect(() => {
    setAttributesList(getStoredAttributes());
    fetchAttributes().then((attrs) => setAttributesList(attrs));
    const handleAttrUpdate = () => {
      setAttributesList(getStoredAttributes());
    };
    window.addEventListener("attributes_updated", handleAttrUpdate);
    return () => window.removeEventListener("attributes_updated", handleAttrUpdate);
  }, []);

  useEffect(() => {
    setCategoriesList(getStoredCategories());
    fetchCategories().then((cats) => setCategoriesList(cats));
    const handleCatUpdate = () => {
      setCategoriesList(getStoredCategories());
    };
    window.addEventListener("categories_updated", handleCatUpdate);
    return () => window.removeEventListener("categories_updated", handleCatUpdate);
  }, []);

  useEffect(() => {
    setSuppliersList(getStoredSuppliers());
    fetchSuppliers().then((list) => setSuppliersList(list));
    const handleSupUpdate = () => {
      setSuppliersList(getStoredSuppliers());
    };
    window.addEventListener("suppliers_updated", handleSupUpdate);
    return () => window.removeEventListener("suppliers_updated", handleSupUpdate);
  }, []);

  useEffect(() => {
    const m = getStoredMedia();
    setMediaLibraryCount(m.length);
    getMediaLibrary().then((list) => setMediaLibraryCount(list.length));
    const handleUpdate = () => {
      const list = getStoredMedia();
      setMediaLibraryCount(list.length);
    };
    window.addEventListener("media_updated", handleUpdate);
    return () => window.removeEventListener("media_updated", handleUpdate);
  }, []);

  const hasMountedFiltersRef = useRef(false);

  useEffect(() => {
    if (!hasMountedFiltersRef.current) {
      hasMountedFiltersRef.current = true;
      return;
    }
    let cancelled = false;
    setIsLoadingProducts(true);
    const hasDbFilter = selectedSupplierFilters.length > 0 || selectedStatusFilter !== "all";
    fetchProducts({
      full: false,
      force: hasDbFilter,
      supplierIds: selectedSupplierFilters,
      status: selectedStatusFilter,
    })
      .then((prods) => {
        if (!cancelled) setProducts(prods);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingProducts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSupplierFilters, selectedStatusFilter]);

  const handleUploadToProduct = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !editingProduct) return;
    const newUrls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      try {
        const item = await uploadMediaItem(files[i]);
        newUrls.push(item.url);
      } catch (err) {
        console.error(err);
      }
    }
    const currentImages = editingProduct.images || [];
    setEditingProduct({
      ...editingProduct,
      images: [...currentImages, ...newUrls],
    });
  };

  const handleAddManualUrl = () => {
    if (!manualImageUrl.trim() || !editingProduct) return;
    const currentImages = editingProduct.images || [];
    setEditingProduct({
      ...editingProduct,
      images: [...currentImages, manualImageUrl.trim()],
    });
    setManualImageUrl("");
  };

  const handleMoveProductImage = (idx: number, direction: -1 | 1) => {
    if (!editingProduct || !editingProduct.images) return;
    const newIdx = idx + direction;
    if (newIdx < 0 || newIdx >= editingProduct.images.length) return;
    const list = [...editingProduct.images];
    const temp = list[idx];
    list[idx] = list[newIdx];
    list[newIdx] = temp;
    setEditingProduct({ ...editingProduct, images: list });
    setCarouselPreviewIdx(newIdx);
  };

  const handleRemoveProductImage = (idx: number) => {
    if (!editingProduct || !editingProduct.images) return;
    const list = editingProduct.images.filter((_, i) => i !== idx);
    setEditingProduct({ ...editingProduct, images: list });
    if (carouselPreviewIdx >= list.length) {
      setCarouselPreviewIdx(Math.max(0, list.length - 1));
    }
  };

  // Helper to start editing a product and record initial snapshot
  const startEditingProduct = (prod: Partial<Product>) => {
    const normalized: Partial<Product> = {
      ...prod,
      supplierId: prod.supplierId ?? null,
    };
    const initialSnapshot = JSON.stringify(normalized);
    setEditingProduct(normalized);
    initialProductSnapshotRef.current = initialSnapshot;

    // Si viene del listado liviano (CATALOG_LITE_COLUMNS), hidratar el registro completo desde Supabase
    if (prod.id) {
      fetchProductById(prod.id).then((fullProd) => {
        if (!fullProd) return;
        const fullNormalized: Partial<Product> = {
          ...fullProd,
          supplierId: fullProd.supplierId ?? null,
        };
        setEditingProduct((prev) => {
          if (!prev || prev.id !== prod.id) return prev;
          // Solo reemplazar si el usuario todavía no modificó nada sobre la versión liviana
          if (JSON.stringify(prev) !== initialSnapshot) return prev;
          initialProductSnapshotRef.current = JSON.stringify(fullNormalized);
          return fullNormalized;
        });
      });
    }
  };

  // Helper to check if current editing product has unsaved changes
  const hasUnsavedChanges = () => {
    if (!editingProduct) return false;
    return JSON.stringify(editingProduct) !== initialProductSnapshotRef.current;
  };

  // Navigation guard helper
  const safelyNavigate = (action: () => void) => {
    if (hasUnsavedChanges()) {
      setPendingNavigation(() => action);
      setIsUnsavedModalOpen(true);
    } else {
      action();
    }
  };

  // Browser reload / close tab warning
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (editingProduct && JSON.stringify(editingProduct) !== initialProductSnapshotRef.current) {
        e.preventDefault();
        e.returnValue = "";
        return "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [editingProduct]);

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectivePrice =
      editingProduct?.regularPrice ||
      (editingProduct?.productVariations && editingProduct.productVariations.length > 0
        ? editingProduct.productVariations[0].regularPrice
        : 0);

    if (!editingProduct?.title || !effectivePrice) {
      alert("Por favor completá el nombre y precio del producto (o definí precios en las variaciones).");
      return;
    }

    setIsSavingProduct(true);
    setSaveSuccessMessage(null);

    try {
      const currentList = [...products];
      let slug =
        editingProduct.slug ||
        editingProduct.title
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");

      if (!editingProduct.id && currentList.some((p) => p.slug === slug)) {
        slug = `${slug}-${Date.now().toString().slice(-4)}`;
      }

      let targetProduct: Product;

      const finalCats =
        editingProduct.categories && editingProduct.categories.length > 0
          ? editingProduct.categories
          : [editingProduct.category || "comedor"];

      const finalSubcats =
        editingProduct.subcategories && editingProduct.subcategories.length > 0
          ? editingProduct.subcategories
          : editingProduct.subcategory
          ? [editingProduct.subcategory]
          : [];

      let existingIdx = -1;
      if (editingProduct.id) {
        // Update
        existingIdx = currentList.findIndex((p) => p.id === editingProduct.id);
        targetProduct = {
          ...(existingIdx > -1 ? (currentList[existingIdx] as Product) : ({} as Product)),
          ...(editingProduct as Product),
          entrega48hs: Boolean(editingProduct.entrega48hs),
          enabled: editingProduct.enabled !== false,
          descuentoLeyenda: editingProduct.descuentoLeyenda?.trim() || undefined,
          customInstallmentsEnabled: Boolean(editingProduct.customInstallmentsEnabled),
          customInstallments: editingProduct.customInstallmentsEnabled
            ? editingProduct.customInstallments || []
            : undefined,
          customTransferDiscountEnabled: Boolean(editingProduct.customTransferDiscountEnabled),
          customTransferDiscountPercent: editingProduct.customTransferDiscountEnabled
            ? Number(editingProduct.customTransferDiscountPercent ?? 0)
            : undefined,
          productType: editingProduct.productType || "simple",
          attributes: editingProduct.attributes || [],
          productVariations: editingProduct.productVariations || [],
          category: finalCats[0],
          categories: finalCats,
          subcategory: finalSubcats[0] || "",
          subcategories: finalSubcats,
          supplierId: editingProduct.supplierId ?? null,
          updatedAt: new Date().toISOString().split("T")[0],
        };
        if (existingIdx > -1) {
          currentList[existingIdx] = targetProduct;
        }
      } else {
        // Create new
        targetProduct = {
          id: `prod-${Date.now()}`,
          slug,
          title: editingProduct.title,
          sku: editingProduct.sku || `SKU-${Math.floor(100 + Math.random() * 900)}`,
          shortDescription: editingProduct.shortDescription || "",
          description: editingProduct.description || "",
          regularPrice: Number(editingProduct.regularPrice || effectivePrice),
          salePrice: editingProduct.salePrice ? Number(editingProduct.salePrice) : editingProduct.productVariations?.[0]?.salePrice,
          descuentoLeyenda: editingProduct.descuentoLeyenda?.trim() || undefined,
          customInstallmentsEnabled: Boolean(editingProduct.customInstallmentsEnabled),
          customInstallments: editingProduct.customInstallmentsEnabled
            ? editingProduct.customInstallments || []
            : undefined,
          customTransferDiscountEnabled: Boolean(editingProduct.customTransferDiscountEnabled),
          customTransferDiscountPercent: editingProduct.customTransferDiscountEnabled
            ? Number(editingProduct.customTransferDiscountPercent ?? 0)
            : undefined,
          category: finalCats[0],
          categories: finalCats,
          subcategory: finalSubcats[0] || "",
          subcategories: finalSubcats,
          linea: editingProduct.linea || "practica",
          supplierId: editingProduct.supplierId ?? null,
          entrega48hs: Boolean(editingProduct.entrega48hs),
          enabled: editingProduct.enabled !== false,
          productType: editingProduct.productType || "simple",
          attributes: editingProduct.attributes || [],
          productVariations: editingProduct.productVariations || [],
          stock: editingProduct.stock ? Number(editingProduct.stock) : 10,
          images:
            editingProduct.images && editingProduct.images.length > 0
              ? editingProduct.images
              : ["https://acasatienda.com.ar/wp-content/uploads/2026/10/Living.webp"],
          variations: editingProduct.variations || [],
          dimensions: editingProduct.dimensions || { weightKg: 5, widthCm: 50, heightCm: 80, depthCm: 50 },
          createdAt: new Date().toISOString().split("T")[0],
          updatedAt: new Date().toISOString().split("T")[0],
        };
        currentList.unshift(targetProduct);
      }

      // Save directly to Supabase and memory cache
      const saveRes = await saveProductToSupabase(targetProduct);
      if (!saveRes.success) {
        throw new Error(saveRes.error?.message || "Error al sincronizar con Supabase");
      }
      if (saveRes.data) {
        targetProduct = saveRes.data;
        if (existingIdx > -1) {
          currentList[existingIdx] = targetProduct;
        } else {
          currentList[0] = targetProduct;
        }
      }

      setProducts([...currentList]);

      // Keep user on the product edit screen and update clean snapshot
      setEditingProduct(targetProduct);
      initialProductSnapshotRef.current = JSON.stringify(targetProduct);

      setSaveSuccessMessage(`¡"${targetProduct.title}" guardado en Supabase con éxito!`);
      setTimeout(() => {
        setSaveSuccessMessage(null);
      }, 4000);
    } catch (err: any) {
      alert("Error al guardar: " + err.message);
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (confirm("¿Estás seguro de que querés eliminar este producto?")) {
      const updated = products.filter((p) => p.id !== id);
      setProducts(updated);
      await deleteProductFromSupabase(id);
    }
  };

  const handleToggleProductEnabled = async (prod: Product) => {
    if (togglingProductIds[prod.id]) return;
    const currentlyEnabled = prod.enabled !== false;
    const nextEnabled = !currentlyEnabled;

    setTogglingProductIds((prev) => ({ ...prev, [prod.id]: true }));
    setProducts((prev) =>
      prev.map((item) => (item.id === prod.id ? { ...item, enabled: nextEnabled } : item))
    );
    if (editingProduct?.id === prod.id) {
      setEditingProduct((prev) => (prev ? { ...prev, enabled: nextEnabled } : prev));
    }

    const res = await updateProductEnabledInSupabase(prod.id, nextEnabled);
    setTogglingProductIds((prev) => {
      const next = { ...prev };
      delete next[prod.id];
      return next;
    });

    if (!res.success) {
      setProducts((prev) =>
        prev.map((item) => (item.id === prod.id ? { ...item, enabled: currentlyEnabled } : item))
      );
      if (editingProduct?.id === prod.id) {
        setEditingProduct((prev) => (prev ? { ...prev, enabled: currentlyEnabled } : prev));
      }
      alert("Error al cambiar el estado del producto: " + (res.error?.message || "Error desconocido"));
    }
  };

  useEffect(() => {
    setSelectedProductIds(new Set());
  }, [
    productSearch,
    selectedCatFilters,
    selectedSubcatFilter,
    selectedSupplierFilters,
    selectedStatusFilter,
  ]);

  const handleConfirmBulkPublish = async () => {
    if (!bulkConfirmAction || isApplyingBulkPublish) return;
    const idsToUpdate = Array.from(selectedProductIds);
    if (idsToUpdate.length === 0) {
      setBulkConfirmAction(null);
      return;
    }

    const nextEnabled = bulkConfirmAction === "publish";
    setIsApplyingBulkPublish(true);
    setBulkResultFeedback(null);

    const res = await bulkUpdateProductsEnabledInSupabase(idsToUpdate, nextEnabled);
    setIsApplyingBulkPublish(false);

    if (res.success) {
      const updatedSet = new Set(res.updatedIds);
      setProducts((prev) =>
        prev.map((item) => (updatedSet.has(item.id) ? { ...item, enabled: nextEnabled } : item))
      );
      if (editingProduct?.id && updatedSet.has(editingProduct.id)) {
        setEditingProduct((prev) => (prev ? { ...prev, enabled: nextEnabled } : prev));
      }
      setSelectedProductIds(new Set());
      setBulkConfirmAction(null);
      setBulkResultFeedback({
        type: "success",
        message: formatBulkResultMessage(bulkConfirmAction, updatedSet.size),
      });
    } else {
      if (res.updatedIds.length > 0) {
        const partialSet = new Set(res.updatedIds);
        setProducts((prev) =>
          prev.map((item) => (partialSet.has(item.id) ? { ...item, enabled: nextEnabled } : item))
        );
      }
      setBulkConfirmAction(null);
      setBulkResultFeedback({
        type: "error",
        message:
          "Error al actualizar el estado de la selección: " +
          (res.error?.message || "Error desconocido"),
      });
    }
  };

  const handleDuplicateProduct = async (prod: Product) => {
    const suffix = Date.now().toString().slice(-4);
    const duplicated: Product = {
      ...prod,
      id: `prod-${Date.now()}`,
      slug: `${prod.slug}-copia-${suffix}`,
      title: `${prod.title} (Copia)`,
      sku: `${prod.sku || "PROD"}-COP-${suffix}`,
      createdAt: new Date().toISOString().split("T")[0],
      updatedAt: new Date().toISOString().split("T")[0],
    };
    const res = await saveProductToSupabase(duplicated);
    if (!res.success) {
      alert("Error al duplicar en Supabase: " + (res.error?.message || "Error desconocido"));
      return;
    }
    setProducts([res.data || duplicated, ...products]);
  };

  const handleImportProducts = async (importedList: Product[], overwrite: boolean) => {
    const current = [...products];
    const currentMap = new Map<string, number>();
    current.forEach((p, idx) => {
      if (p.id) currentMap.set(p.id.toLowerCase(), idx);
      if (p.sku) currentMap.set(p.sku.toLowerCase(), idx);
      if (p.slug) currentMap.set(p.slug.toLowerCase(), idx);
    });

    const toAdd: Product[] = [];
    const toUpsertSupabase: Product[] = [];

    for (const item of importedList) {
      const matchedIdx =
        (item.id && currentMap.has(item.id.toLowerCase()) ? currentMap.get(item.id.toLowerCase()) : undefined) ??
        (item.sku && currentMap.has(item.sku.toLowerCase()) ? currentMap.get(item.sku.toLowerCase()) : undefined) ??
        (item.slug && currentMap.has(item.slug.toLowerCase()) ? currentMap.get(item.slug.toLowerCase()) : undefined);

      if (matchedIdx !== undefined) {
        if (overwrite) {
          const updatedProd: Product = {
            ...current[matchedIdx],
            ...item,
            updatedAt: new Date().toISOString().split("T")[0],
          };
          current[matchedIdx] = updatedProd;
          toUpsertSupabase.push(updatedProd);
        }
      } else {
        toAdd.push(item);
        toUpsertSupabase.push(item);
      }
    }

    const finalProducts = [...toAdd, ...current];
    setProducts(finalProducts);
    saveStoredProducts(finalProducts);

    // Sync full row to Supabase
    try {
      for (const prod of toUpsertSupabase) {
        await supabase.from("products").upsert(mapProductToSupabaseRow(prod), { onConflict: "slug" });
      }
    } catch (err) {
      console.debug("Supabase batch import sync error:", err);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: Order["status"]) => {
    const updated = orders.map((o) => (o.id === orderId ? { ...o, status } : o));
    setOrders(updated);
    await saveOrdersToSupabase(updated);
  };

  // DonWeb upload handler
  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadMessage("Subiendo archivo a DonWeb...");

    const fd = new FormData();
    fd.append("file", file);
    fd.append("ftpHost", donwebConfig.host);
    fd.append("ftpUser", donwebConfig.user);
    if (donwebConfig.password) fd.append("ftpPassword", donwebConfig.password);
    fd.append("ftpRemoteDir", donwebConfig.remoteDir);
    fd.append("publicUrlPrefix", donwebConfig.publicUrlPrefix);

    try {
      const res = await fetch("/api/admin/upload-donweb", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (data.success) {
        setUploadedUrls((prev) => [data.url, ...prev]);
        setUploadMessage("¡Imagen subida con éxito! URL lista para usar.");
      } else {
        setUploadMessage(`Error: ${data.error}`);
      }
    } catch (err: any) {
      setUploadMessage(`Error al subir: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveDonwebConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveDonWebConfigToSupabase(donwebConfig);
    alert(
      ok
        ? "Configuración de DonWeb guardada y sincronizada en Supabase exitosamente."
        : "Configuración guardada localmente (no se pudo sincronizar con la nube)."
    );
  };

  const totalSales = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((acc, o) => acc + o.total, 0);
  const activeOrdersCount = orders.filter((o) => o.status === "processing" || o.status === "pending").length;

  const filteredProducts = filterAdminProducts(products, {
    categories: selectedCatFilters,
    subcategory: selectedSubcatFilter,
    supplierIds: selectedSupplierFilters,
    status: selectedStatusFilter,
    search: productSearch,
  });

  const availableFilterSubcategories = (() => {
    if (selectedCatFilters.length === 0) return [];
    const seen = new Set<string>();
    const result: { name: string; slug: string }[] = [];
    for (const slug of selectedCatFilters) {
      const cat = categoriesList.find((c) => c.slug === slug);
      for (const sub of cat?.subcategories || []) {
        if (!seen.has(sub.slug)) {
          seen.add(sub.slug);
          result.push(sub);
        }
      }
    }
    return result;
  })();

  const hasActiveFilters =
    selectedCatFilters.length > 0 ||
    selectedSubcatFilter !== "all" ||
    selectedSupplierFilters.length > 0 ||
    selectedStatusFilter !== "all" ||
    productSearch.trim() !== "";

  const handleClearFilters = () => {
    setSelectedCatFilters([]);
    setSelectedSubcatFilter("all");
    setSelectedSupplierFilters([]);
    setSelectedStatusFilter("all");
    setProductSearch("");
    setProductsPage(1);
  };

  // Products Pagination (12 items per page)
  const PRODUCTS_PER_PAGE = 12;
  const productsTotalPages = Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE) || 1;
  const currentProductsPage = Math.min(Math.max(productsPage, 1), productsTotalPages);
  const paginatedProducts = filteredProducts.slice(
    (currentProductsPage - 1) * PRODUCTS_PER_PAGE,
    currentProductsPage * PRODUCTS_PER_PAGE
  );

  // Analytics totals & ratios
  const totalLineInteractions =
    (analytics?.practicaTotalViews ?? 0) +
    (analytics?.practicaEntries ?? 0) +
    (analytics?.premiumTotalViews ?? 0) +
    (analytics?.premiumEntries ?? 0);

  const practicaTotalScore =
    (analytics?.practicaTotalViews ?? 0) + (analytics?.practicaEntries ?? 0);
  const premiumTotalScore =
    (analytics?.premiumTotalViews ?? 0) + (analytics?.premiumEntries ?? 0);

  const practicaPct =
    totalLineInteractions > 0
      ? Math.round((practicaTotalScore / totalLineInteractions) * 100)
      : 50;
  const premiumPct = totalLineInteractions > 0 ? 100 - practicaPct : 50;

  const totalWa = analytics?.whatsappTotalClicks || 0;
  const waPracticaPct = totalWa > 0 ? Math.round(((analytics?.whatsappPracticaClicks || 0) / totalWa) * 100) : 0;
  const waPremiumPct = totalWa > 0 ? Math.round(((analytics?.whatsappPremiumClicks || 0) / totalWa) * 100) : 0;
  const waGeneralPct = totalWa > 0 ? Math.round(((analytics?.whatsappGeneralClicks || 0) / totalWa) * 100) : 0;

  const conversionRate =
    (analytics?.uniqueVisitors ?? 0) > 0
      ? (((analytics?.whatsappTotalClicks ?? 0) / (analytics?.uniqueVisitors ?? 1)) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="flex h-screen w-full max-w-full overflow-hidden bg-[#fcfbfa] font-sans antialiased text-[#1a1a1a]">
      {/* 1. ACASA LUXURY ORANGE SIDEBAR */}
      <aside
        className={`hidden md:flex bg-[#FC7D00] text-white flex-col flex-shrink-0 select-none shadow-xl transition-all duration-300 ease-in-out relative h-full max-h-screen overflow-x-hidden overflow-y-hidden ${
          sidebarCollapsed ? "w-20" : "w-72"
        }`}
      >
        {/* Brand identity header */}
        <div className={`border-b border-[#c45600] transition-all duration-300 flex-shrink-0 ${sidebarCollapsed ? "p-3 py-3.5" : "p-4 sm:p-5 pb-3.5"}`}>
          {sidebarCollapsed ? (
            <div className="flex flex-col items-center space-y-3">
              <Link href="/" target="_blank" className="group" title="Acasa Calidad y Diseño">
                <div className="bg-white p-2 rounded-xl shadow-sm inline-flex items-center justify-center">
                  <img
                    src="/logo-tight.png"
                    alt="Acasa"
                    className="h-6 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              </Link>
              <button
                onClick={toggleSidebar}
                className="p-1.5 rounded-lg bg-black/15 hover:bg-black/25 text-white transition-colors"
                title="Expandir menú lateral"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-start justify-between">
                <Link href="/" target="_blank" className="inline-block group">
                  <div className="bg-white px-5 py-3 rounded-2xl shadow-sm inline-flex items-center">
                    <img
                      src="/logoAcasaTienda.webp"
                      alt="Acasa Calidad y Diseño"
                      className="h-10 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                </Link>
                <button
                  onClick={toggleSidebar}
                  className="p-1.5 rounded-lg bg-black/15 hover:bg-black/25 text-white transition-colors ml-2 mt-1"
                  title="Colapsar menú lateral"
                >
                  <ChevronLeft size={18} />
                </button>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-[11px] uppercase font-bold tracking-wider text-white">
                  ADMIN SUITE · ACASA
                </span>
                <span className="text-[10px] uppercase px-2.5 py-0.5 rounded-full bg-[#b85000] text-white font-bold tracking-wider">
                  V2.0
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Navigation items */}
        <nav className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden py-2.5 space-y-1 text-xs scrollbar-none ${sidebarCollapsed ? "px-2" : "px-3"}`}>
          {/* Dashboard */}
          <button
            onClick={() => {
              safelyNavigate(() => {
                setActiveTab("dashboard");
                setEditingProduct(null);
              });
            }}
            title={sidebarCollapsed ? "Escritorio & Tablero" : undefined}
            className={`w-full flex items-center transition-all duration-200 text-left font-bold relative group ${
              sidebarCollapsed
                ? `justify-center py-2.5 rounded-xl ${
                    activeTab === "dashboard"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
                : `space-x-3 px-3.5 py-2.5 rounded-xl ${
                    activeTab === "dashboard"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
            }`}
          >
            <LayoutDashboard size={20} className={activeTab === "dashboard" ? "text-[#FC7D00]" : "text-white"} />
            {!sidebarCollapsed && <span className="tracking-wide text-[13px]">Escritorio & Tablero</span>}
          </button>

          {/* Products */}
          <button
            onClick={() => {
              safelyNavigate(() => {
                setActiveTab("products");
                setEditingProduct(null);
              });
            }}
            title={sidebarCollapsed ? "Catálogo de Productos" : undefined}
            className={`w-full flex items-center transition-all duration-200 text-left font-bold relative group ${
              sidebarCollapsed
                ? `justify-center py-2.5 rounded-xl ${
                    activeTab === "products"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
                : `space-x-3 px-3.5 py-2.5 rounded-xl ${
                    activeTab === "products"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
            }`}
          >
            <Package size={20} className={activeTab === "products" ? "text-[#FC7D00]" : "text-white"} />
            {!sidebarCollapsed && (
              <div className="flex-1 flex justify-between items-center">
                <span className="tracking-wide text-[13px]">Catálogo de Productos</span>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
                    activeTab === "products" ? "bg-[#FC7D00] text-white" : "bg-[#b85000] text-white"
                  }`}
                >
                  {products.length}
                </span>
              </div>
            )}
            {sidebarCollapsed && (
              <span className="absolute top-2 right-2 text-[9px] px-1.5 py-0.2 rounded-full font-bold bg-[#b85000] text-white">
                {products.length}
              </span>
            )}
          </button>

          {/* Categories */}
          <button
            onClick={() => {
              safelyNavigate(() => {
                setActiveTab("categories");
                setEditingProduct(null);
              });
            }}
            title={sidebarCollapsed ? "Gestión de Categorías" : undefined}
            className={`w-full flex items-center transition-all duration-200 text-left font-bold relative group ${
              sidebarCollapsed
                ? `justify-center py-2.5 rounded-xl ${
                    activeTab === "categories"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
                : `space-x-3 px-3.5 py-2.5 rounded-xl ${
                    activeTab === "categories"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
            }`}
          >
            <FolderTree size={20} className={activeTab === "categories" ? "text-[#FC7D00]" : "text-white"} />
            {!sidebarCollapsed && (
              <div className="flex-1 flex justify-between items-center">
                <span className="tracking-wide text-[13px]">Categorías</span>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
                    activeTab === "categories" ? "bg-[#FC7D00] text-white" : "bg-[#b85000] text-white"
                  }`}
                >
                  {categoriesList.length}
                </span>
              </div>
            )}
            {sidebarCollapsed && (
              <span className="absolute top-2 right-2 text-[9px] px-1.5 py-0.2 rounded-full font-bold bg-[#b85000] text-white">
                {categoriesList.length}
              </span>
            )}
          </button>

          {/* Suppliers */}
          <button
            onClick={() => {
              safelyNavigate(() => {
                setActiveTab("suppliers");
                setEditingProduct(null);
              });
            }}
            title={sidebarCollapsed ? "Gestión de Proveedores" : undefined}
            className={`w-full flex items-center transition-all duration-200 text-left font-bold relative group ${
              sidebarCollapsed
                ? `justify-center py-2.5 rounded-xl ${
                    activeTab === "suppliers"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
                : `space-x-3 px-3.5 py-2.5 rounded-xl ${
                    activeTab === "suppliers"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
            }`}
          >
            <Truck size={20} className={activeTab === "suppliers" ? "text-[#FC7D00]" : "text-white"} />
            {!sidebarCollapsed && (
              <div className="flex-1 flex justify-between items-center">
                <span className="tracking-wide text-[13px]">Proveedores</span>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
                    activeTab === "suppliers" ? "bg-[#FC7D00] text-white" : "bg-[#b85000] text-white"
                  }`}
                >
                  {suppliersList.length}
                </span>
              </div>
            )}
            {sidebarCollapsed && (
              <span className="absolute top-2 right-2 text-[9px] px-1.5 py-0.2 rounded-full font-bold bg-[#b85000] text-white">
                {suppliersList.length}
              </span>
            )}
          </button>

          {/* Attributes & Variations */}
          <button
            onClick={() => {
              safelyNavigate(() => {
                setActiveTab("attributes");
                setEditingProduct(null);
              });
            }}
            title={sidebarCollapsed ? "Atributos & Variaciones" : undefined}
            className={`w-full flex items-center transition-all duration-200 text-left font-bold relative group ${
              sidebarCollapsed
                ? `justify-center py-2.5 rounded-xl ${
                    activeTab === "attributes"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
                : `space-x-3 px-3.5 py-2.5 rounded-xl ${
                    activeTab === "attributes"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
            }`}
          >
            <SlidersHorizontal size={20} className={activeTab === "attributes" ? "text-[#FC7D00]" : "text-white"} />
            {!sidebarCollapsed && (
              <div className="flex-1 flex justify-between items-center">
                <span className="tracking-wide text-[13px]">Atributos</span>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
                    activeTab === "attributes" ? "bg-[#FC7D00] text-white" : "bg-[#b85000] text-white"
                  }`}
                >
                  {attributesList.length}
                </span>
              </div>
            )}
            {sidebarCollapsed && (
              <span className="absolute top-2 right-2 text-[9px] px-1.5 py-0.2 rounded-full font-bold bg-[#b85000] text-white">
                {attributesList.length}
              </span>
            )}
          </button>

          {/* Media Library */}
          <button
            onClick={() => {
              safelyNavigate(() => {
                setActiveTab("media");
                setEditingProduct(null);
              });
            }}
            title={sidebarCollapsed ? "Biblioteca Multimedia" : undefined}
            className={`w-full flex items-center transition-all duration-200 text-left font-bold relative group ${
              sidebarCollapsed
                ? `justify-center py-2.5 rounded-xl ${
                    activeTab === "media"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
                : `space-x-3 px-3.5 py-2.5 rounded-xl ${
                    activeTab === "media"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
            }`}
          >
            <Images size={20} className={activeTab === "media" ? "text-[#FC7D00]" : "text-white"} />
            {!sidebarCollapsed && (
              <div className="flex-1 flex justify-between items-center">
                <span className="tracking-wide text-[13px]">Biblioteca Multimedia</span>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
                    activeTab === "media" ? "bg-[#FC7D00] text-white" : "bg-[#b85000] text-white"
                  }`}
                >
                  {mediaLibraryCount}
                </span>
              </div>
            )}
            {sidebarCollapsed && (
              <span className="absolute top-2 right-2 text-[9px] px-1.5 py-0.2 rounded-full font-bold bg-[#b85000] text-white">
                {mediaLibraryCount}
              </span>
            )}
          </button>

          {/* Orders */}
          <button
            onClick={() => {
              safelyNavigate(() => {
                setActiveTab("orders");
                setEditingProduct(null);
              });
            }}
            title={sidebarCollapsed ? "Gestión de Pedidos" : undefined}
            className={`w-full flex items-center transition-all duration-200 text-left font-bold relative group ${
              sidebarCollapsed
                ? `justify-center py-2.5 rounded-xl ${
                    activeTab === "orders"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
                : `space-x-3 px-3.5 py-2.5 rounded-xl ${
                    activeTab === "orders"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
            }`}
          >
            <ShoppingCart size={20} className={activeTab === "orders" ? "text-[#FC7D00]" : "text-white"} />
            {!sidebarCollapsed && (
              <div className="flex-1 flex justify-between items-center">
                <span className="tracking-wide text-[13px]">Gestión de Pedidos</span>
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    activeTab === "orders" ? "bg-[#FC7D00] text-white" : "bg-white text-[#FC7D00]"
                  }`}
                >
                  {activeOrdersCount > 0 ? activeOrdersCount : ""}
                </span>
              </div>
            )}
            {sidebarCollapsed && (
              <>
                {activeOrdersCount > 0 && (
                  <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-white ring-2 ring-[#FC7D00]" />
                )}
              </>
            )}
          </button>

          {/* DonWeb */}
          <button
            onClick={() => {
              safelyNavigate(() => {
                setActiveTab("donweb");
                setEditingProduct(null);
              });
            }}
            title={sidebarCollapsed ? "Multimedia DonWeb" : undefined}
            className={`w-full flex items-center transition-all duration-200 text-left font-bold relative group ${
              sidebarCollapsed
                ? `justify-center py-2.5 rounded-xl ${
                    activeTab === "donweb"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
                : `space-x-3 px-3.5 py-2.5 rounded-xl ${
                    activeTab === "donweb"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
            }`}
          >
            <UploadCloud size={20} className={activeTab === "donweb" ? "text-[#FC7D00]" : "text-white"} />
            {!sidebarCollapsed && <span className="tracking-wide text-[13px]">Multimedia DonWeb</span>}
          </button>

          {/* Configuraciones */}
          <button
            onClick={() => {
              safelyNavigate(() => {
                setActiveTab("settings");
                setEditingProduct(null);
              });
            }}
            title={sidebarCollapsed ? "Configuraciones" : undefined}
            className={`w-full flex items-center transition-all duration-200 text-left font-bold relative group ${
              sidebarCollapsed
                ? `justify-center py-2.5 rounded-xl ${
                    activeTab === "settings"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
                : `space-x-3 px-3.5 py-2.5 rounded-xl ${
                    activeTab === "settings"
                      ? "bg-white text-[#FC7D00] shadow-md"
                      : "text-white hover:bg-black/10"
                  }`
            }`}
          >
            <Settings size={20} className={activeTab === "settings" ? "text-[#FC7D00]" : "text-white"} />
            {!sidebarCollapsed && <span className="tracking-wide text-[13px]">Configuraciones</span>}
          </button>
        </nav>

        {/* Sidebar Footer: Info Box & Store Link */}
        <div className={`flex-shrink-0 border-t border-[#c45600]/60 pt-2.5 pb-3 ${sidebarCollapsed ? "px-2" : "px-3"} space-y-2`}>
          {/* Quick Branch & Store Info Box */}
          {sidebarCollapsed ? (
            <div
              className="p-2 rounded-xl bg-[#c45600] text-white flex justify-center py-2.5 relative group cursor-pointer"
              title="Sucursales Activas: Ciudad: Av. Mitre 1398 | Luján: Alma Gardenia"
            >
              <MapPin size={16} className="text-white" />
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-[#c45600] text-white space-y-1.5 shadow-xs">
              <div className="flex items-center space-x-1.5 text-[10px] uppercase font-bold tracking-widest text-white">
                <MapPin size={12} className="text-white" />
                <span>SUCURSALES ACTIVAS</span>
              </div>
              <div className="text-[11px] space-y-1">
                <p className="flex justify-between items-center">
                  <span className="text-white/80">Ciudad:</span>
                  <span className="font-bold text-white">Av. Mitre 1398</span>
                </p>
                <p className="flex justify-between items-center">
                  <span className="text-white/80">Luján:</span>
                  <span className="font-bold text-white">Alma Gardenia</span>
                </p>
              </div>
            </div>
          )}

          {/* Store Link at bottom */}
          <div>
            <Link
              href="/"
              target="_blank"
              title="Abrir Tienda Pública"
              className={`flex items-center justify-between text-xs text-white bg-[#b85000] hover:bg-[#a64800] rounded-xl transition-all duration-200 group font-bold shadow-xs ${
                sidebarCollapsed ? "p-2.5 justify-center" : "py-2.5 px-3.5"
              }`}
            >
              {!sidebarCollapsed && <span className="text-[12px]">Abrir Tienda Pública</span>}
              <ArrowUpRight size={15} className="text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#FC7D00] text-white h-full flex flex-col shadow-2xl z-10">
            {/* Header */}
            <div className="p-4 border-b border-[#c45600] flex items-center justify-between">
              <div className="bg-white px-3 py-2 rounded-xl shadow-xs inline-flex items-center">
                <img src="/logoAcasaTienda.webp" alt="Acasa" className="h-7 w-auto object-contain" />
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-xl bg-black/15 hover:bg-black/25 text-white transition-colors cursor-pointer"
                title="Cerrar menú"
              >
                <X size={20} />
              </button>
            </div>

            {/* Mobile Nav Links */}
            <nav className="flex-1 overflow-y-auto p-3 space-y-1.5 text-xs">
              <button
                onClick={() => {
                  safelyNavigate(() => {
                    setActiveTab("dashboard");
                    setEditingProduct(null);
                    setMobileMenuOpen(false);
                  });
                }}
                className={`w-full flex items-center space-x-3 px-3.5 py-3 rounded-xl font-bold transition-all text-left cursor-pointer ${
                  activeTab === "dashboard" ? "bg-white text-[#FC7D00] shadow-md" : "text-white hover:bg-black/10"
                }`}
              >
                <LayoutDashboard size={20} />
                <span className="tracking-wide text-[13px]">Escritorio & Tablero</span>
              </button>

              <button
                onClick={() => {
                  safelyNavigate(() => {
                    setActiveTab("products");
                    setEditingProduct(null);
                    setMobileMenuOpen(false);
                  });
                }}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl font-bold transition-all text-left cursor-pointer ${
                  activeTab === "products" ? "bg-white text-[#FC7D00] shadow-md" : "text-white hover:bg-black/10"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Package size={20} />
                  <span className="tracking-wide text-[13px]">Catálogo de Productos</span>
                </div>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
                    activeTab === "products" ? "bg-[#FC7D00] text-white" : "bg-[#b85000] text-white"
                  }`}
                >
                  {products.length}
                </span>
              </button>

              <button
                onClick={() => {
                  safelyNavigate(() => {
                    setActiveTab("categories");
                    setEditingProduct(null);
                    setMobileMenuOpen(false);
                  });
                }}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl font-bold transition-all text-left cursor-pointer ${
                  activeTab === "categories" ? "bg-white text-[#FC7D00] shadow-md" : "text-white hover:bg-black/10"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <FolderTree size={20} />
                  <span className="tracking-wide text-[13px]">Categorías</span>
                </div>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
                    activeTab === "categories" ? "bg-[#FC7D00] text-white" : "bg-[#b85000] text-white"
                  }`}
                >
                  {categoriesList.length}
                </span>
              </button>

              <button
                onClick={() => {
                  safelyNavigate(() => {
                    setActiveTab("suppliers");
                    setEditingProduct(null);
                    setMobileMenuOpen(false);
                  });
                }}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl font-bold transition-all text-left cursor-pointer ${
                  activeTab === "suppliers" ? "bg-white text-[#FC7D00] shadow-md" : "text-white hover:bg-black/10"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Truck size={20} />
                  <span className="tracking-wide text-[13px]">Proveedores</span>
                </div>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
                    activeTab === "suppliers" ? "bg-[#FC7D00] text-white" : "bg-[#b85000] text-white"
                  }`}
                >
                  {suppliersList.length}
                </span>
              </button>

              <button
                onClick={() => {
                  safelyNavigate(() => {
                    setActiveTab("attributes");
                    setEditingProduct(null);
                    setMobileMenuOpen(false);
                  });
                }}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl font-bold transition-all text-left cursor-pointer ${
                  activeTab === "attributes" ? "bg-white text-[#FC7D00] shadow-md" : "text-white hover:bg-black/10"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <SlidersHorizontal size={20} />
                  <span className="tracking-wide text-[13px]">Atributos & Variaciones</span>
                </div>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
                    activeTab === "attributes" ? "bg-[#FC7D00] text-white" : "bg-[#b85000] text-white"
                  }`}
                >
                  {attributesList.length}
                </span>
              </button>

              <button
                onClick={() => {
                  safelyNavigate(() => {
                    setActiveTab("media");
                    setEditingProduct(null);
                    setMobileMenuOpen(false);
                  });
                }}
                className={`w-full flex items-center space-x-3 px-3.5 py-3 rounded-xl font-bold transition-all text-left cursor-pointer ${
                  activeTab === "media" ? "bg-white text-[#FC7D00] shadow-md" : "text-white hover:bg-black/10"
                }`}
              >
                <Images size={20} />
                <span className="tracking-wide text-[13px]">Biblioteca Multimedia</span>
              </button>

              <button
                onClick={() => {
                  safelyNavigate(() => {
                    setActiveTab("orders");
                    setEditingProduct(null);
                    setMobileMenuOpen(false);
                  });
                }}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl font-bold transition-all text-left cursor-pointer ${
                  activeTab === "orders" ? "bg-white text-[#FC7D00] shadow-md" : "text-white hover:bg-black/10"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <ShoppingCart size={20} />
                  <span className="tracking-wide text-[13px]">Pedidos</span>
                </div>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
                    activeTab === "orders" ? "bg-[#FC7D00] text-white" : "bg-[#b85000] text-white"
                  }`}
                >
                  {orders.length}
                </span>
              </button>

              <button
                onClick={() => {
                  safelyNavigate(() => {
                    setActiveTab("donweb");
                    setEditingProduct(null);
                    setMobileMenuOpen(false);
                  });
                }}
                className={`w-full flex items-center space-x-3 px-3.5 py-3 rounded-xl font-bold transition-all text-left cursor-pointer ${
                  activeTab === "donweb" ? "bg-white text-[#FC7D00] shadow-md" : "text-white hover:bg-black/10"
                }`}
              >
                <UploadCloud size={20} />
                <span className="tracking-wide text-[13px]">FTP DonWeb</span>
              </button>

              <button
                onClick={() => {
                  safelyNavigate(() => {
                    setActiveTab("settings");
                    setEditingProduct(null);
                    setMobileMenuOpen(false);
                  });
                }}
                className={`w-full flex items-center space-x-3 px-3.5 py-3 rounded-xl font-bold transition-all text-left cursor-pointer ${
                  activeTab === "settings" ? "bg-white text-[#FC7D00] shadow-md" : "text-white hover:bg-black/10"
                }`}
              >
                <Settings size={20} />
                <span className="tracking-wide text-[13px]">Configuraciones</span>
              </button>
            </nav>

            {/* Mobile Footer */}
            <div className="p-4 border-t border-[#c45600]">
              <Link
                href="/"
                target="_blank"
                className="flex items-center justify-between text-xs text-white bg-[#b85000] hover:bg-[#a64800] rounded-xl py-3 px-4 font-bold transition-all shadow-xs"
              >
                <span>Abrir Tienda Pública</span>
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* 2. MAIN WORKSPACE */}
      <main className="flex-1 min-w-0 flex flex-col overflow-x-hidden overflow-y-hidden bg-[#faf9f8]">
        {/* Top bar con naranja oficial del logo #FC7D00 */}
        <header className="h-16 bg-[#FC7D00] text-white px-3 sm:px-8 flex items-center justify-between shadow-md flex-shrink-0">
          <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-1 rounded-xl bg-black/15 hover:bg-black/25 text-white transition-colors flex items-center justify-center flex-shrink-0 cursor-pointer"
              aria-label="Abrir menú"
            >
              <Menu size={20} />
            </button>
            <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-[0.25em] text-white/90 whitespace-nowrap">
              ACASA TIENDA
            </span>
            <span className="hidden sm:inline text-white/40 font-light">/</span>
            <h2 className="font-heading text-sm sm:text-base font-bold text-white uppercase tracking-wider truncate">
              {activeTab === "dashboard" && "Tablero de Tráfico & Conversión en Tiempo Real"}
              {activeTab === "products" && (editingProduct ? "Configuración y Detalle del Mueble" : "Gestión y Catálogo de Muebles")}
              {activeTab === "categories" && "Gestión de Categorías & Subcategorías"}
              {activeTab === "suppliers" && "Gestión de Proveedores"}
              {activeTab === "attributes" && "Atributos & Variaciones (WooCommerce)"}
              {activeTab === "media" && "Biblioteca Multimedia"}
              {activeTab === "orders" && "Gestión de Pedidos & Checkout"}
              {activeTab === "donweb" && "Almacenamiento Multimedia DonWeb"}
              {activeTab === "settings" && "Configuraciones, Cuotas & Usuarios"}
            </h2>
          </div>

          <div className="flex items-center space-x-3 flex-shrink-0">
            {/* Admin Avatar */}
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-full bg-white text-[#FC7D00] text-xs font-black font-heading flex items-center justify-center shadow-md uppercase">
                {((adminUsername || userEmail)?.[0] || "A").toUpperCase()}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-bold text-white leading-none">
                  {adminUsername ? `@${adminUsername}` : "Administrador"}
                </p>
                <p className="text-[10px] text-white/80 font-mono mt-0.5 truncate max-w-[180px]">
                  {userEmail || "Acasa Management"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Cerrar sesión"
              className="px-2.5 py-1.5 rounded-lg bg-black/15 hover:bg-black/25 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut size={14} />
              <span className="hidden md:inline">Salir</span>
            </button>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden py-4 sm:py-8">
          {/* TAB 1: DASHBOARD & LIVE ANALYTICS */}
          {activeTab === "dashboard" && (
            <div className="w-[96%] sm:w-[97%] mx-auto space-y-5 sm:space-y-7">
              {/* Control Bar: Period Filter & Refresh */}
              <div className="bg-white p-3 sm:p-4 rounded-2xl border border-gray-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-2 text-xs font-semibold text-gray-500">
                  <Activity size={16} className="text-[#FC7D00]" />
                  <span className="uppercase tracking-wider text-[11px]">Filtrar métricas por rango</span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:space-x-3 w-full sm:w-auto">
                  {/* Period Filter Selector */}
                  <div className="grid grid-cols-4 sm:inline-flex rounded-xl bg-gray-100 p-1 text-xs border border-gray-200 text-center w-full sm:w-auto">
                    <button
                      onClick={() => setTimeRange("today")}
                      className={`py-1.5 px-2 sm:px-3.5 rounded-lg font-medium transition-all duration-200 text-center ${
                        timeRange === "today"
                          ? "bg-black text-white font-bold shadow-sm"
                          : "text-gray-600 hover:text-black"
                      }`}
                    >
                      Hoy
                    </button>
                    <button
                      onClick={() => setTimeRange("7d")}
                      className={`py-1.5 px-2 sm:px-3.5 rounded-lg font-medium transition-all duration-200 text-center ${
                        timeRange === "7d"
                          ? "bg-black text-white font-bold shadow-sm"
                          : "text-gray-600 hover:text-black"
                      }`}
                    >
                      7 días
                    </button>
                    <button
                      onClick={() => setTimeRange("30d")}
                      className={`py-1.5 px-2 sm:px-3.5 rounded-lg font-medium transition-all duration-200 text-center ${
                        timeRange === "30d"
                          ? "bg-black text-white font-bold shadow-sm"
                          : "text-gray-600 hover:text-black"
                      }`}
                    >
                      30 días
                    </button>
                    <button
                      onClick={() => setTimeRange("all")}
                      className={`py-1.5 px-2 sm:px-3.5 rounded-lg font-medium transition-all duration-200 text-center ${
                        timeRange === "all"
                          ? "bg-black text-white font-bold shadow-sm"
                          : "text-gray-600 hover:text-black"
                      }`}
                    >
                      Histórico
                    </button>
                  </div>

                  {/* Refresh Button */}
                  <button
                    onClick={fetchAnalytics}
                    disabled={analyticsLoading}
                    className="flex items-center justify-center space-x-2 px-4 py-2 bg-black hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl shadow-sm transition-all duration-200 disabled:opacity-50 w-full sm:w-auto cursor-pointer"
                  >
                    <RefreshCw size={13} className={analyticsLoading ? "animate-spin text-[#FC7D00]" : "text-[#FC7D00]"} />
                    <span className="tracking-wider uppercase text-[11px]">Actualizar</span>
                  </button>
                </div>
              </div>

              {/* 4 Primary Hero KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {/* 1. Tráfico Total */}
                <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] relative overflow-hidden flex flex-col justify-between group hover:border-black/30 transition-all duration-300">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-gray-500">
                        TRÁFICO TOTAL
                      </span>
                      <div className="w-9 h-9 rounded-xl bg-gray-100 text-black flex items-center justify-center">
                        <Users size={17} />
                      </div>
                    </div>
                    <div className="mt-4">
                      <p className="font-heading text-4xl font-bold text-gray-900">
                        {analyticsLoading ? "..." : analytics?.totalPageviews || 0}
                      </p>
                      <p className="text-xs text-gray-500 mt-1 font-medium">
                        Páginas vistas registradas
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                    <span className="text-gray-400">Visitantes únicos:</span>
                    <span className="font-bold text-gray-900 font-mono">
                      {analytics?.uniqueVisitors || 0} sesiones
                    </span>
                  </div>
                </div>

                {/* 2. Línea Práctica (Compra fácil) */}
                <div className="bg-white p-6 rounded-2xl border-2 border-[#c25e1a]/30 shadow-[0_4px_20px_rgba(194,94,26,0.06)] relative overflow-hidden flex flex-col justify-between group hover:border-[#c25e1a] transition-all duration-300">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#c25e1a]" />
                        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#c25e1a]">
                          COMPRA FÁCIL
                        </span>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-[#c25e1a]/10 text-[#c25e1a] flex items-center justify-center">
                        <Zap size={17} />
                      </div>
                    </div>
                    <div className="mt-4">
                      <div className="flex items-baseline space-x-2">
                        <p className="font-heading text-4xl font-bold text-gray-900">
                          {analyticsLoading ? "..." : practicaTotalScore}
                        </p>
                        <span className="text-sm font-bold text-[#c25e1a]">
                          {practicaPct}%
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1 font-medium">
                        Interés en Línea Práctica
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                    <span>Entradas: <strong className="text-gray-900 font-mono">{analytics?.practicaEntries || 0}</strong></span>
                    <span>Vistas: <strong className="text-gray-900 font-mono">{analytics?.practicaTotalViews || 0}</strong></span>
                  </div>
                </div>

                {/* 3. Línea Premium (Personalizada y diseño) */}
                <div className="bg-white p-6 rounded-2xl border-2 border-[#2d4332]/30 shadow-[0_4px_20px_rgba(45,67,50,0.06)] relative overflow-hidden flex flex-col justify-between group hover:border-[#2d4332] transition-all duration-300">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#2d4332]" />
                        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#2d4332]">
                          LÍNEA PREMIUM
                        </span>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-[#2d4332]/10 text-[#2d4332] flex items-center justify-center">
                        <Sparkles size={17} />
                      </div>
                    </div>
                    <div className="mt-4">
                      <div className="flex items-baseline space-x-2">
                        <p className="font-heading text-4xl font-bold text-gray-900">
                          {analyticsLoading ? "..." : premiumTotalScore}
                        </p>
                        <span className="text-sm font-bold text-[#2d4332]">
                          {premiumPct}%
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1 font-medium">
                        Interés en Diseño e Interiorismo
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                    <span>Entradas: <strong className="text-gray-900 font-mono">{analytics?.premiumEntries || 0}</strong></span>
                    <span>Vistas: <strong className="text-gray-900 font-mono">{analytics?.premiumTotalViews || 0}</strong></span>
                  </div>
                </div>

                {/* 4. Consultas por WhatsApp */}
                <div className="bg-white p-6 rounded-2xl border-2 border-[#25D366]/30 shadow-[0_4px_20px_rgba(37,211,102,0.08)] relative overflow-hidden flex flex-col justify-between group hover:border-[#25D366] transition-all duration-300">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#25D366]" />
                        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-700">
                          WHATSAPP LEADS
                        </span>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-[#25D366]/15 text-[#25D366] flex items-center justify-center">
                        <MessageCircle size={17} />
                      </div>
                    </div>
                    <div className="mt-4">
                      <div className="flex items-baseline space-x-2">
                        <p className="font-heading text-4xl font-bold text-gray-900">
                          {analyticsLoading ? "..." : totalWa}
                        </p>
                        <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          {conversionRate}% conv.
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1 font-medium">
                        Consultas iniciadas por clientes
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                    <span>Práctica: <strong className="text-[#c25e1a] font-mono">{analytics?.whatsappPracticaClicks || 0}</strong></span>
                    <span>Premium: <strong className="text-[#2d4332] font-mono">{analytics?.whatsappPremiumClicks || 0}</strong></span>
                  </div>
                </div>
              </div>

              {/* Comparative Dual Analysis Section */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-7">
                {/* Visual Preference: Práctica vs Premium */}
                <div className="bg-white p-4 sm:p-7 rounded-2xl border border-gray-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2.5">
                        <div className="p-2 rounded-lg bg-black text-[#FC7D00]">
                          <TrendingUp size={16} />
                        </div>
                        <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                          Distribución de Tráfico por Línea
                        </h4>
                      </div>
                      <span className="text-xs font-mono font-bold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full">
                        {totalLineInteractions} eventos
                      </span>
                    </div>

                    <p className="text-xs text-gray-500 mt-2 mb-5 font-light leading-relaxed">
                      Comparativa directa entre la preferencia por soluciones rápidas y estándar (Mitre 1398) versus proyectos de diseño y personalización (Alma Gardenia).
                    </p>

                    {/* Dual Architectural Meter */}
                    <div className="w-full h-7 bg-gray-100 rounded-xl overflow-hidden flex p-1 shadow-inner mb-5">
                      <div
                        style={{ width: `${practicaPct}%` }}
                        className="bg-[#c25e1a] h-full rounded-lg flex items-center justify-center text-xs font-bold text-white transition-all duration-700 shadow-sm"
                      >
                        {practicaPct > 15 ? `Línea Práctica ${practicaPct}%` : `${practicaPct}%`}
                      </div>
                      <div
                        style={{ width: `${premiumPct}%` }}
                        className="bg-[#2d4332] h-full rounded-lg flex items-center justify-center text-xs font-bold text-white transition-all duration-700 shadow-sm ml-1"
                      >
                        {premiumPct > 15 ? `Línea Premium ${premiumPct}%` : `${premiumPct}%`}
                      </div>
                    </div>

                    {/* Side-by-Side Breakdown Cards */}
                    <div className="grid grid-cols-2 gap-4">
                      {/* Práctica Card */}
                      <div className="p-4 rounded-xl bg-gradient-to-b from-orange-50/70 to-white border border-[#c25e1a]/20">
                        <div className="flex items-center space-x-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#c25e1a]" />
                          <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                            Compra Fácil
                          </span>
                        </div>
                        <p className="font-heading text-2xl font-bold text-gray-900 mt-2">
                          {practicaTotalScore} <span className="text-xs font-normal text-gray-500">visitas</span>
                        </p>
                        <div className="text-[11px] text-gray-500 mt-2 pt-2 border-t border-[#c25e1a]/10 space-y-0.5">
                          <p>Entradas Gateway: <strong className="text-gray-900 font-mono">{analytics?.practicaEntries || 0}</strong></p>
                          <p>Catálogo: <strong className="text-gray-900 font-mono">{analytics?.practicaTotalViews || 0}</strong></p>
                        </div>
                      </div>

                      {/* Premium Card */}
                      <div className="p-4 rounded-xl bg-gradient-to-b from-emerald-50/70 to-white border border-[#2d4332]/20">
                        <div className="flex items-center space-x-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#2d4332]" />
                          <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                            Personalizada
                          </span>
                        </div>
                        <p className="font-heading text-2xl font-bold text-gray-900 mt-2">
                          {premiumTotalScore} <span className="text-xs font-normal text-gray-500">visitas</span>
                        </p>
                        <div className="text-[11px] text-gray-500 mt-2 pt-2 border-t border-[#2d4332]/10 space-y-0.5">
                          <p>Entradas Gateway: <strong className="text-gray-900 font-mono">{analytics?.premiumEntries || 0}</strong></p>
                          <p>Catálogo: <strong className="text-gray-900 font-mono">{analytics?.premiumTotalViews || 0}</strong></p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* WhatsApp Inquiries Breakdown by Line */}
                <div className="bg-white p-4 sm:p-7 rounded-2xl border border-gray-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2.5">
                        <div className="p-2 rounded-lg bg-emerald-500 text-white shadow-sm">
                          <MessageCircle size={16} />
                        </div>
                        <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                          Consultas WhatsApp Desglosadas
                        </h4>
                      </div>
                      <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
                        {totalWa} contactos
                      </span>
                    </div>

                    <p className="text-xs text-gray-500 mt-2 mb-6 font-light leading-relaxed">
                      Conocé exactamente desde qué sección o producto los clientes deciden escribirle al equipo comercial de Acasa.
                    </p>

                    <div className="space-y-4">
                      {/* Práctica */}
                      <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50 space-y-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-semibold text-gray-800 flex items-center space-x-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#c25e1a]" />
                            <span>Línea Práctica (Línea estándar y práctica)</span>
                          </span>
                          <span className="font-mono font-bold text-gray-900">
                            {analytics?.whatsappPracticaClicks || 0} ({waPracticaPct}%)
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${waPracticaPct}%` }}
                            className="bg-[#c25e1a] h-full rounded-full transition-all duration-500"
                          />
                        </div>
                      </div>

                      {/* Premium */}
                      <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50 space-y-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-semibold text-gray-800 flex items-center space-x-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#2d4332]" />
                            <span>Línea Premium (Diseño & Personalizada)</span>
                          </span>
                          <span className="font-mono font-bold text-gray-900">
                            {analytics?.whatsappPremiumClicks || 0} ({waPremiumPct}%)
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${waPremiumPct}%` }}
                            className="bg-[#2d4332] h-full rounded-full transition-all duration-500"
                          />
                        </div>
                      </div>

                      {/* General / Floating Button */}
                      <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50 space-y-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-semibold text-gray-800 flex items-center space-x-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-gray-400" />
                            <span>Botón Flotante General / Sucursales</span>
                          </span>
                          <span className="font-mono font-bold text-gray-900">
                            {analytics?.whatsappGeneralClicks || 0} ({waGeneralPct}%)
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${waGeneralPct}%` }}
                            className="bg-gray-400 h-full rounded-full transition-all duration-500"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-400">
                    <span>Línea telefónica comercial:</span>
                    <span className="font-mono font-semibold text-gray-800">+54 9 261 684-3330</span>
                  </div>
                </div>
              </div>

              {/* Bottom Row: Top Consulted Products & Real-time Live Feed */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
                {/* Top Products Table */}
                <div className="bg-white rounded-2xl border border-gray-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                      <div className="flex items-center space-x-2.5">
                        <div className="p-2 rounded-lg bg-black text-[#FC7D00]">
                          <MousePointer size={15} />
                        </div>
                        <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                          Muebles Más Consultados en WhatsApp
                        </h4>
                      </div>
                      <span className="text-xs text-gray-400 font-mono">
                        {analytics?.topConsultedProducts.length || 0} productos
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#faf9f8] border-b text-gray-500 uppercase font-semibold text-[10px] tracking-wider">
                          <tr>
                            <th className="p-4">Producto</th>
                            <th className="p-4">Línea</th>
                            <th className="p-4">SKU</th>
                            <th className="p-4 text-right">Consultas</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {analytics?.topConsultedProducts && analytics.topConsultedProducts.length > 0 ? (
                            analytics.topConsultedProducts.map((prod, idx) => (
                              <tr key={idx} className="hover:bg-gray-50 transition-colors">
                                <td className="p-4 font-bold text-gray-900">{prod.title}</td>
                                <td className="p-4">
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                      prod.linea === "premium"
                                        ? "bg-emerald-100 text-emerald-800"
                                        : prod.linea === "ambas"
                                        ? "bg-indigo-100 text-indigo-800"
                                        : "bg-orange-100 text-[#c25e1a]"
                                    }`}
                                  >
                                    {prod.linea === "premium"
                                      ? "Premium"
                                      : prod.linea === "ambas"
                                      ? "Ambas"
                                      : "Práctica"}
                                  </span>
                                </td>
                                <td className="p-4 font-mono text-gray-400">{prod.sku || "-"}</td>
                                <td className="p-4 text-right font-extrabold text-[#25D366] text-sm font-mono">
                                  {prod.clicks}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={4} className="p-8 text-center text-gray-400 italic">
                                No se registraron consultas de productos en este período.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Real-time Activity Feed */}
                <div className="bg-white rounded-2xl border border-gray-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.03)] overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                      <div className="flex items-center space-x-2.5">
                        <div className="p-2 rounded-lg bg-black text-[#FC7D00]">
                          <Clock size={15} />
                        </div>
                        <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                          Registro de Actividad en Tiempo Real
                        </h4>
                      </div>
                      <span className="text-[11px] text-gray-400 font-mono">
                        Sincronizado {lastRefreshed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>

                    <div className="divide-y divide-gray-100 max-h-[320px] overflow-y-auto">
                      {analytics?.recentEvents && analytics.recentEvents.length > 0 ? (
                        analytics.recentEvents.map((ev) => {
                          const date = new Date(ev.created_at);
                          const isWhatsApp = ev.event_type === "whatsapp_click";
                          const isEntry = ev.event_type === "line_entry";

                          return (
                            <div key={ev.id} className="p-4 hover:bg-gray-50/80 transition-colors flex items-center justify-between text-xs">
                              <div className="flex items-center space-x-3">
                                <span
                                  className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 shadow-xs ${
                                    isWhatsApp
                                      ? "bg-[#25D366]/15 text-[#25D366]"
                                      : isEntry
                                      ? "bg-purple-100 text-purple-700"
                                      : "bg-gray-100 text-gray-700"
                                  }`}
                                >
                                  {isWhatsApp ? <MessageCircle size={15} /> : <Globe size={15} />}
                                </span>
                                <div>
                                  <p className="font-semibold text-gray-900">
                                    {isWhatsApp
                                      ? "Consulta por WhatsApp"
                                      : isEntry
                                      ? "Ingreso a Línea desde Portada"
                                      : "Visita de Página"}
                                  </p>
                                  <p className="text-[11px] text-gray-400 font-mono">
                                    {ev.path}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-col items-end space-y-1">
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                    ev.linea === "practica"
                                      ? "bg-orange-100 text-[#c25e1a]"
                                      : ev.linea === "premium"
                                      ? "bg-emerald-100 text-[#2d4332]"
                                      : "bg-gray-100 text-gray-600"
                                  }`}
                                >
                                  {ev.linea || "General"}
                                </span>
                                <span className="text-[10px] text-gray-400 font-mono">
                                  {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-8 text-center text-gray-400 italic text-xs">
                          No hay eventos recientes en este período.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PRODUCTS (CATALOGUE & INLINE FORM SECTION) */}
          {activeTab === "products" && (
            <div className="w-[97%] mx-auto space-y-6">
              {/* SUBVIEW 1: INLINE PRODUCT FORM SECTION (NO MODAL) */}
              {editingProduct ? (
                <div className="space-y-6">
                  {/* Form Header with Back Button */}
                  <div className="bg-white p-4 sm:p-6 rounded-2xl border border-gray-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center space-x-3.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => safelyNavigate(() => setEditingProduct(null))}
                        className="p-2.5 rounded-xl border border-gray-200 text-gray-600 hover:text-black hover:bg-gray-100 transition-colors flex items-center justify-center cursor-pointer flex-shrink-0"
                        title="Volver al Catálogo"
                      >
                        <ArrowLeft size={18} />
                      </button>
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#FC7D00] block">
                          {editingProduct.id ? "EDICIÓN DE MUEBLE" : "NUEVA ALTA DE CATÁLOGO"}
                        </span>
                        <h3 className="font-heading text-base sm:text-lg font-bold text-gray-900 uppercase tracking-wide truncate">
                          {editingProduct.id
                            ? `Editar: ${editingProduct.title || "Producto"}`
                            : "Añadir Nuevo Mueble al Catálogo"}
                        </h3>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:flex items-center gap-2.5 sm:space-x-3 w-full sm:w-auto">
                      {/* Botón Ver Producto */}
                      {Boolean(editingProduct.slug || editingProduct.title) && (
                        <a
                          href={getProductHref(
                            editingProduct.slug ||
                              (editingProduct.title
                                ? editingProduct.title
                                    .toLowerCase()
                                    .normalize("NFD")
                                    .replace(/[\u0300-\u036f]/g, "")
                                    .replace(/[^a-z0-9]+/g, "-")
                                    .replace(/(^-|-$)/g, "")
                                : ""),
                            editingProduct.linea
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="col-span-1 justify-center px-3.5 py-2.5 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center space-x-1.5 cursor-pointer group text-center"
                          title="Ver este producto en la tienda pública"
                        >
                          <Eye size={15} className="text-[#FC7D00] flex-shrink-0" />
                          <span className="truncate">Ver Producto</span>
                          <ArrowUpRight
                            size={13}
                            className="text-gray-400 group-hover:text-black group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform hidden sm:inline flex-shrink-0"
                          />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => safelyNavigate(() => setEditingProduct(null))}
                        className="col-span-1 justify-center px-4 py-2.5 border border-gray-200 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer text-center"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveProduct}
                        disabled={isSavingProduct}
                        className={`col-span-2 sm:col-span-1 justify-center text-white text-xs font-bold uppercase tracking-wider px-6 py-2.5 rounded-xl shadow-md transition-all flex items-center space-x-2 cursor-pointer disabled:opacity-75 ${
                          saveSuccessMessage
                            ? "bg-[#065f46] hover:bg-[#065f46]"
                            : "bg-[#FC7D00] hover:bg-[#e66c00]"
                        }`}
                      >
                        {isSavingProduct ? (
                          <>
                            <RefreshCw size={15} className="animate-spin" />
                            <span>Guardando...</span>
                          </>
                        ) : saveSuccessMessage ? (
                          <>
                            <Check size={16} />
                            <span>¡Guardado!</span>
                          </>
                        ) : (
                          <>
                            <Save size={15} />
                            <span>Guardar Producto</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Form Main Body: 2 Columns */}
                  <form onSubmit={handleSaveProduct} className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
                    {/* Left 2 Columns: Main Info */}
                    <div className="lg:col-span-2 space-y-6">
                      {/* Card 1: Essential Information */}
                      <div className="bg-white p-4 sm:p-7 rounded-2xl border border-gray-200/80 shadow-sm space-y-5">
                        <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider pb-3 border-b border-gray-100">
                          1. Información Principal del Mueble
                        </h4>

                        <div>
                          <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                            Nombre / Título del Producto *
                          </label>
                          <input
                            type="text"
                            required
                            value={editingProduct.title || ""}
                            onChange={(e) => setEditingProduct({ ...editingProduct, title: e.target.value })}
                            placeholder="Ej: Rack TV Escandinavo Melamina"
                            className="w-full p-3.5 border border-gray-200 rounded-xl outline-none focus:border-black text-xs font-medium bg-gray-50/30 focus:bg-white transition-all"
                          />
                        </div>

                        {/* Visual Selector for Linea */}
                        <div>
                          <label className="block font-semibold text-gray-700 mb-2 uppercase tracking-wider text-[11px]">
                            Línea de Venta Comercial *
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <button
                              type="button"
                              onClick={() => setEditingProduct({ ...editingProduct, linea: "practica" })}
                              className={`p-4 rounded-xl border-2 text-left transition-all ${
                                editingProduct.linea === "practica"
                                  ? "border-[#c25e1a] bg-orange-50/40 shadow-xs"
                                  : "border-gray-200 hover:border-gray-300 bg-white"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-xs uppercase tracking-wider text-[#c25e1a]">
                                  Línea Práctica
                                </span>
                                {editingProduct.linea === "practica" && (
                                  <span className="w-5 h-5 rounded-full bg-[#c25e1a] text-white flex items-center justify-center">
                                    <Check size={12} />
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-gray-600 font-medium mt-1">
                                Línea estándar y práctica
                              </p>
                              <p className="text-[10px] text-gray-400 mt-0.5">
                                Melamina, modelos definidos, entrega rápida · Sucursal Mitre
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditingProduct({ ...editingProduct, linea: "premium" })}
                              className={`p-4 rounded-xl border-2 text-left transition-all ${
                                editingProduct.linea === "premium"
                                  ? "border-[#2d4332] bg-emerald-50/40 shadow-xs"
                                  : "border-gray-200 hover:border-gray-300 bg-white"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-xs uppercase tracking-wider text-[#2d4332]">
                                  Línea Premium
                                </span>
                                {editingProduct.linea === "premium" && (
                                  <span className="w-5 h-5 rounded-full bg-[#2d4332] text-white flex items-center justify-center">
                                    <Check size={12} />
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-gray-600 font-medium mt-1">
                                Línea personalizada y diseño
                              </p>
                              <p className="text-[10px] text-gray-400 mt-0.5">
                                Maderas nobles, tapizados, lustre · Sucursal Luján
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditingProduct({ ...editingProduct, linea: "ambas" })}
                              className={`p-4 rounded-xl border-2 text-left transition-all ${
                                editingProduct.linea === "ambas"
                                  ? "border-indigo-600 bg-indigo-50/40 shadow-xs"
                                  : "border-gray-200 hover:border-gray-300 bg-white"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-xs uppercase tracking-wider text-indigo-700">
                                  Ambas Líneas
                                </span>
                                {editingProduct.linea === "ambas" && (
                                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                                    <Check size={12} />
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-gray-600 font-medium mt-1">
                                Práctica & Premium
                              </p>
                              <p className="text-[10px] text-gray-400 mt-0.5">
                                Visible en ambas líneas · Sucursal Luján y Mitre
                              </p>
                            </button>
                          </div>
                        </div>

                        {/* Estado en Tienda Pública */}
                        <div>
                          <label className="block font-semibold text-gray-700 mb-2 uppercase tracking-wider text-[11px]">
                            Visibilidad del Producto en Tienda
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProduct({
                                ...editingProduct,
                                enabled: editingProduct.enabled === false,
                              })
                            }
                            className={`w-full p-4 rounded-xl border-2 text-left transition-all flex items-center justify-between cursor-pointer ${
                              editingProduct.enabled !== false
                                ? "border-emerald-500 bg-emerald-50/50 shadow-xs"
                                : "border-gray-300 bg-gray-50"
                            }`}
                          >
                            <div className="flex items-center space-x-3.5">
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shadow-xs transition-colors ${
                                  editingProduct.enabled !== false
                                    ? "bg-emerald-600 text-white"
                                    : "bg-gray-300 text-gray-600"
                                }`}
                              >
                                <Power size={19} />
                              </div>
                              <div>
                                <div className="flex items-center space-x-2">
                                  <span
                                    className={`font-bold text-xs uppercase tracking-wider ${
                                      editingProduct.enabled !== false
                                        ? "text-emerald-800"
                                        : "text-gray-700"
                                    }`}
                                  >
                                    {editingProduct.enabled !== false
                                      ? "Producto Publicado"
                                      : "Producto No publicado"}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                      editingProduct.enabled !== false
                                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                        : "bg-gray-200 text-gray-600"
                                    }`}
                                  >
                                    {editingProduct.enabled !== false ? "Público" : "Solo logeados"}
                                  </span>
                                </div>
                                <p className="text-[11px] text-gray-500 mt-0.5">
                                  {editingProduct.enabled !== false
                                    ? "Visible en el catálogo público, categorías y búsquedas."
                                    : "No publicado para visitantes. Los usuarios logueados autorizados igual pueden ver su ficha."}
                                </p>
                              </div>
                            </div>
                            <div
                              className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                                editingProduct.enabled !== false
                                  ? "bg-emerald-600 border-emerald-600 text-white"
                                  : "border-gray-300 bg-white"
                              }`}
                            >
                              {editingProduct.enabled !== false && <Check size={14} strokeWidth={3} />}
                            </div>
                          </button>
                        </div>

                        {/* Visual Selector for Entrega en 48hs */}
                        <div>
                          <label className="block font-semibold text-gray-700 mb-2 uppercase tracking-wider text-[11px]">
                            Disponibilidad y Plazo de Entrega
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProduct({
                                ...editingProduct,
                                entrega48hs: !editingProduct.entrega48hs,
                              })
                            }
                            className={`w-full p-4 rounded-xl border-2 text-left transition-all flex items-center justify-between ${
                              editingProduct.entrega48hs
                                ? "border-[#c25e1a] bg-orange-50/60 shadow-xs"
                                : "border-gray-200 hover:border-gray-300 bg-white"
                            }`}
                          >
                            <div className="flex items-center space-x-3.5">
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shadow-xs transition-colors ${
                                  editingProduct.entrega48hs
                                    ? "bg-[#c25e1a] text-white"
                                    : "bg-gray-100 text-gray-400"
                                }`}
                              >
                                <Zap size={20} className={editingProduct.entrega48hs ? "fill-white" : ""} />
                              </div>
                              <div>
                                <div className="flex items-center space-x-2">
                                  <span
                                    className={`font-bold text-xs uppercase tracking-wider ${
                                      editingProduct.entrega48hs
                                        ? "text-[#c25e1a]"
                                        : "text-gray-800"
                                    }`}
                                  >
                                    ⚡ Entrega en 48 hs
                                  </span>
                                  {editingProduct.entrega48hs ? (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-orange-100 text-[#c25e1a] border border-orange-200">
                                      Habilitado
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-medium uppercase tracking-wider bg-gray-100 text-gray-500">
                                      Estándar / A pedido
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-gray-500 mt-0.5">
                                  Al activar esta opción, el producto mostrará el distintivo de entrega rápida en 48 horas en toda la tienda.
                                </p>
                              </div>
                            </div>
                            <div
                              className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                                editingProduct.entrega48hs
                                  ? "bg-[#c25e1a] border-[#c25e1a] text-white"
                                  : "border-gray-300 bg-white"
                              }`}
                            >
                              {editingProduct.entrega48hs && <Check size={14} strokeWidth={3} />}
                            </div>
                          </button>
                        </div>

                        {/* Categorías y Subcategorías Múltiples */}
                        <div className="space-y-4 pt-1">
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <label className="block font-semibold text-gray-700 uppercase tracking-wider text-[11px]">
                                Categorías del Producto (Podés elegir más de una) *
                              </label>
                              <span className="text-[10px] text-gray-400 font-mono">
                                {(editingProduct.categories?.length || (editingProduct.category ? 1 : 0))} seleccionada(s)
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              {categoriesList.map((cat) => {
                                const isChecked =
                                  editingProduct.categories?.includes(cat.slug) ||
                                  (!editingProduct.categories && editingProduct.category === cat.slug);

                                return (
                                  <button
                                    key={cat.slug}
                                    type="button"
                                    onClick={() => {
                                      const current = editingProduct.categories || (editingProduct.category ? [editingProduct.category] : []);
                                      let updated: string[];
                                      if (current.includes(cat.slug)) {
                                        updated = current.filter((c) => c !== cat.slug);
                                      } else {
                                        updated = [...current, cat.slug];
                                      }
                                      setEditingProduct({
                                        ...editingProduct,
                                        category: updated[0] || cat.slug,
                                        categories: updated,
                                      });
                                    }}
                                    className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center space-x-1.5 border ${
                                      isChecked
                                        ? "bg-black text-white border-black shadow-xs"
                                        : "bg-gray-50 hover:bg-gray-100 text-gray-600 border-gray-200"
                                    }`}
                                  >
                                    <span>{cat.name}</span>
                                    {isChecked && <Check size={13} className="text-[#FC7D00]" />}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Subcategorías disponibles según categorías marcadas */}
                          {(() => {
                            const selectedCatSlugs = editingProduct.categories || (editingProduct.category ? [editingProduct.category] : []);
                            const relevantSubs: { catName: string; name: string; slug: string }[] = [];
                            categoriesList
                              .filter((c) => selectedCatSlugs.includes(c.slug))
                              .forEach((c) => {
                                c.subcategories?.forEach((s) => {
                                  if (!relevantSubs.some((r) => r.slug === s.slug)) {
                                    relevantSubs.push({ catName: c.name, name: s.name, slug: s.slug });
                                  }
                                });
                              });

                            if (relevantSubs.length === 0) return null;

                            return (
                              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/80 space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">
                                    Subcategorías (Podés elegir más de una):
                                  </span>
                                  <span className="text-[10px] text-gray-400 font-mono">
                                    {(editingProduct.subcategories?.length || (editingProduct.subcategory ? 1 : 0))} seleccionada(s)
                                  </span>
                                </div>

                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {relevantSubs.map((sub) => {
                                    const isSubChecked =
                                      editingProduct.subcategories?.includes(sub.slug) ||
                                      (!editingProduct.subcategories && editingProduct.subcategory === sub.slug);

                                    return (
                                      <button
                                        key={sub.slug}
                                        type="button"
                                        onClick={() => {
                                          const current = editingProduct.subcategories || (editingProduct.subcategory ? [editingProduct.subcategory] : []);
                                          let updated: string[];
                                          if (current.includes(sub.slug)) {
                                            updated = current.filter((s) => s !== sub.slug);
                                          } else {
                                            updated = [...current, sub.slug];
                                          }
                                          setEditingProduct({
                                            ...editingProduct,
                                            subcategory: updated[0] || "",
                                            subcategories: updated,
                                          });
                                        }}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center space-x-1.5 border ${
                                          isSubChecked
                                            ? "bg-[#FC7D00] text-white border-[#FC7D00] font-bold shadow-xs"
                                            : "bg-white hover:bg-gray-100 text-gray-700 border-gray-200"
                                        }`}
                                      >
                                        <span>{sub.name}</span>
                                        {isSubChecked && <Check size={12} className="text-white" />}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        {/* Proveedor del Producto (independiente de Categorías, máx 1) */}
                        <SupplierSelectorField
                          suppliers={suppliersList}
                          value={editingProduct.supplierId ?? null}
                          onChange={(supplierId) =>
                            setEditingProduct((prev) => (prev ? { ...prev, supplierId } : prev))
                          }
                          onSupplierCreated={(created) => {
                            setSuppliersList((prev) =>
                              prev.some((s) => s.id === created.id)
                                ? prev
                                : [...prev, created].sort((a, b) =>
                                    a.name.localeCompare(b.name, "es", { sensitivity: "base" })
                                  )
                            );
                          }}
                        />

                        {/* Descriptions */}
                        <div>
                          <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                            Descripción Breve (Para tarjetas y listados)
                          </label>
                          <input
                            type="text"
                            value={editingProduct.shortDescription || ""}
                            onChange={(e) => setEditingProduct({ ...editingProduct, shortDescription: e.target.value })}
                            placeholder="Ej: Fabricado en melamina 18mm con base metálica laqueada."
                            className="w-full p-3.5 border border-gray-200 rounded-xl outline-none text-xs bg-gray-50/30 focus:bg-white"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                            Descripción Completa & Materiales
                          </label>
                          <WordPressEditor
                            value={editingProduct.description || ""}
                            onChange={(val) => setEditingProduct({ ...editingProduct, description: val })}
                            placeholder="Detalles sobre terminaciones, resistencia, tipos de lustre, medidas exactas y recomendaciones de limpieza..."
                            minHeight="220px"
                          />
                        </div>
                      </div>

                      {/* Card 2: WooCommerce Product Variations & Attributes */}
                      <ProductVariationsManager
                        productType={editingProduct.productType || (editingProduct.productVariations && editingProduct.productVariations.length > 0 ? "variable" : "simple")}
                        onChangeProductType={(type) => setEditingProduct({ ...editingProduct, productType: type })}
                        attributes={editingProduct.attributes || []}
                        onChangeAttributes={(attrs) => setEditingProduct({ ...editingProduct, attributes: attrs })}
                        variations={editingProduct.productVariations || []}
                        onChangeVariations={(vars) => setEditingProduct({ ...editingProduct, productVariations: vars })}
                        availableGlobalAttributes={attributesList}
                        baseProductPrice={editingProduct.regularPrice}
                        baseProductSku={editingProduct.sku}
                        defaultImages={editingProduct.images || []}
                      />

                      {/* Card 2B: Cuotas y Financiación Individual del Mueble */}
                      <div className="bg-white p-4 sm:p-7 rounded-2xl border border-gray-200/80 shadow-sm space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                          <div className="flex items-center space-x-2.5">
                            <CreditCard size={18} className="text-[#c25e1a]" />
                            <div>
                              <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                                Cuotas y Financiación del Producto
                              </h4>
                              <p className="text-[11px] text-gray-500">
                                Elegí si usa las cuotas globales o definí planes personalizados solo para este mueble.
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingProduct({
                                  ...editingProduct,
                                  customInstallmentsEnabled: false,
                                })
                              }
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                                !editingProduct.customInstallmentsEnabled
                                  ? "bg-black text-white border-black"
                                  : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                              }`}
                            >
                              Usar Global
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const seeded =
                                  editingProduct.customInstallments && editingProduct.customInstallments.length > 0
                                    ? editingProduct.customInstallments
                                    : storeSettings.installments.map((p) => ({ ...p }));
                                setEditingProduct({
                                  ...editingProduct,
                                  customInstallmentsEnabled: true,
                                  customInstallments: seeded,
                                });
                              }}
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                                editingProduct.customInstallmentsEnabled
                                  ? "bg-[#FC7D00] text-white border-[#FC7D00]"
                                  : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                              }`}
                            >
                              Personalizar este producto
                            </button>
                          </div>
                        </div>

                        {!editingProduct.customInstallmentsEnabled ? (
                          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/80 space-y-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-gray-800 uppercase tracking-wider text-[11px]">
                                Usando Configuración Global de la Tienda
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                                Sincronizado
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {storeSettings.installments
                                .filter((p) => p.isActive)
                                .map((plan) => {
                                  const refPrice =
                                    editingProduct.salePrice && editingProduct.salePrice < (editingProduct.regularPrice || 0)
                                      ? editingProduct.salePrice
                                      : editingProduct.regularPrice || 0;
                                  const calc = calculateInstallment(refPrice, plan);
                                  return (
                                    <div
                                      key={plan.id}
                                      className={`px-3 py-1.5 rounded-xl border text-[11px] flex items-center space-x-1.5 ${
                                        plan.isFeaturedCatalog
                                          ? "bg-orange-50 border-[#c25e1a]/40 text-[#9e460e] font-bold"
                                          : "bg-white border-gray-200 text-gray-700"
                                      }`}
                                    >
                                      {plan.isFeaturedCatalog && <Star size={11} className="fill-[#c25e1a] text-[#c25e1a]" />}
                                      <span>{refPrice > 0 ? calc.formattedText : `${plan.count} cuotas${plan.isFixed ? " fijas" : ""} ${plan.hasInterest ? "con interés" : "sin interés"}`}</span>
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-gray-600">
                                Configurá qué cuotas aplican, editalas o agregá nuevas opciones para este producto:
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProduct({
                                      ...editingProduct,
                                      customInstallments: storeSettings.installments.map((p) => ({ ...p })),
                                    });
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-[11px] font-semibold text-gray-700 cursor-pointer"
                                >
                                  Copiar desde Global
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const current = editingProduct.customInstallments || [];
                                    const newPlan: InstallmentPlan = {
                                      id: `inst_prod_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                                      count: 3,
                                      hasInterest: false,
                                      interestPercent: 0,
                                      isFixed: true,
                                      isActive: true,
                                      isFeaturedCatalog: current.length === 0 || !current.some((c) => c.isActive && c.isFeaturedCatalog),
                                      label: "",
                                    };
                                    setEditingProduct({
                                      ...editingProduct,
                                      customInstallments: [...current, newPlan],
                                    });
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-black hover:bg-zinc-800 text-white text-[11px] font-bold flex items-center space-x-1 cursor-pointer"
                                >
                                  <Plus size={12} />
                                  <span>Agregar otra cuota</span>
                                </button>
                              </div>
                            </div>

                            {(editingProduct.customInstallments || []).map((plan) => {
                              const refPrice =
                                editingProduct.salePrice && editingProduct.salePrice < (editingProduct.regularPrice || 0)
                                  ? editingProduct.salePrice
                                  : editingProduct.regularPrice || 0;
                              const calc = calculateInstallment(refPrice, plan);

                              const updateItem = (patch: Partial<InstallmentPlan>) => {
                                const updated = (editingProduct.customInstallments || []).map((item) => {
                                  if (item.id === plan.id) return { ...item, ...patch };
                                  if (patch.isFeaturedCatalog) return { ...item, isFeaturedCatalog: false };
                                  return item;
                                });
                                setEditingProduct({
                                  ...editingProduct,
                                  customInstallments: updated,
                                });
                              };

                              return (
                                <div
                                  key={plan.id}
                                  className={`p-3.5 rounded-xl border transition-all space-y-2.5 ${
                                    !plan.isActive
                                      ? "bg-gray-50 border-gray-200 opacity-65"
                                      : plan.isFeaturedCatalog
                                      ? "bg-orange-50/40 border-[#c25e1a] shadow-xs"
                                      : "bg-white border-gray-200"
                                  }`}
                                >
                                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                                    <div className="sm:col-span-2">
                                      <label className="block text-[9px] font-bold uppercase text-gray-500 mb-0.5">
                                        Cuotas
                                      </label>
                                      <input
                                        type="number"
                                        min={1}
                                        max={48}
                                        value={plan.count}
                                        onChange={(e) => updateItem({ count: Math.max(1, Number(e.target.value)) })}
                                        className="w-full p-2 border border-gray-200 rounded-lg font-mono text-xs font-bold bg-white outline-none"
                                      />
                                    </div>

                                    <div className="sm:col-span-4 flex items-end gap-1.5">
                                      <div className="flex-1">
                                        <label className="block text-[9px] font-bold uppercase text-gray-500 mb-0.5">
                                          Interés
                                        </label>
                                        <select
                                          value={plan.hasInterest ? "con" : "sin"}
                                          onChange={(e) => {
                                            const hasInt = e.target.value === "con";
                                            updateItem({
                                              hasInterest: hasInt,
                                              interestPercent: hasInt ? plan.interestPercent || 20 : 0,
                                            });
                                          }}
                                          className="w-full p-2 border border-gray-200 rounded-lg text-xs font-semibold bg-white outline-none"
                                        >
                                          <option value="sin">Sin interés</option>
                                          <option value="con">Con interés</option>
                                        </select>
                                      </div>
                                      {plan.hasInterest && (
                                        <div className="w-16">
                                          <label className="block text-[9px] font-bold uppercase text-gray-500 mb-0.5">
                                            %
                                          </label>
                                          <input
                                            type="number"
                                            min={0}
                                            step="0.5"
                                            value={plan.interestPercent ?? 0}
                                            onChange={(e) => updateItem({ interestPercent: Number(e.target.value) })}
                                            className="w-full p-2 border border-gray-200 rounded-lg font-mono text-xs font-bold bg-white outline-none"
                                          />
                                        </div>
                                      )}
                                    </div>

                                    <div className="sm:col-span-6 flex flex-wrap items-center justify-end gap-1.5 sm:pt-3">
                                      <button
                                        type="button"
                                        onClick={() => updateItem({ isFixed: !plan.isFixed })}
                                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                          plan.isFixed
                                            ? "bg-gray-900 text-white border-gray-900"
                                            : "bg-white text-gray-600 border-gray-200"
                                        }`}
                                      >
                                        {plan.isFixed ? "✓ Fijas" : "Fijas"}
                                      </button>

                                      <button
                                        type="button"
                                        disabled={!plan.isActive}
                                        onClick={() => updateItem({ isFeaturedCatalog: true })}
                                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold border flex items-center space-x-1 cursor-pointer disabled:opacity-40 ${
                                          plan.isFeaturedCatalog && plan.isActive
                                            ? "bg-[#c25e1a] text-white border-[#c25e1a]"
                                            : "bg-white text-gray-600 border-gray-200"
                                        }`}
                                      >
                                        <Star size={11} className={plan.isFeaturedCatalog && plan.isActive ? "fill-white" : ""} />
                                        <span>{plan.isFeaturedCatalog && plan.isActive ? "Catálogo" : "Destacar"}</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateItem({
                                            isActive: !plan.isActive,
                                            ...(plan.isActive && plan.isFeaturedCatalog ? { isFeaturedCatalog: false } : {}),
                                          })
                                        }
                                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold border flex items-center space-x-1 cursor-pointer ${
                                          plan.isActive
                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                            : "bg-gray-100 text-gray-500 border-gray-200"
                                        }`}
                                      >
                                        <Power size={11} />
                                        <span>{plan.isActive ? "Aplica" : "Inactiva"}</span>
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          const filtered = (editingProduct.customInstallments || []).filter((i) => i.id !== plan.id);
                                          setEditingProduct({
                                            ...editingProduct,
                                            customInstallments: filtered,
                                          });
                                        }}
                                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                        title="Quitar cuota"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  </div>

                                  {refPrice > 0 && (
                                    <p className="text-[10px] text-gray-500 pt-1 border-t border-gray-100">
                                      Vista previa: <strong className="text-gray-900">{calc.formattedText}</strong>
                                      {plan.hasInterest && plan.interestPercent ? ` (Total: ${formatCurrency(calc.totalAmount)})` : ""}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Card 2C: Descuento Contado / Transferencia Individual del Mueble */}
                      <div className="bg-white p-4 sm:p-7 rounded-2xl border border-gray-200/80 shadow-sm space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                          <div className="flex items-center space-x-2.5">
                            <Percent size={18} className="text-[#c25e1a]" />
                            <div>
                              <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                                Descuento Contado / Transferencia del Producto
                              </h4>
                              <p className="text-[11px] text-gray-500">
                                Elegí si usa el porcentaje global de la tienda o un porcentaje individual para este mueble.
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingProduct({
                                  ...editingProduct,
                                  customTransferDiscountEnabled: false,
                                })
                              }
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                                !editingProduct.customTransferDiscountEnabled
                                  ? "bg-black text-white border-black"
                                  : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                              }`}
                            >
                              Usar Global
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingProduct({
                                  ...editingProduct,
                                  customTransferDiscountEnabled: true,
                                  customTransferDiscountPercent:
                                    editingProduct.customTransferDiscountPercent !== undefined
                                      ? editingProduct.customTransferDiscountPercent
                                      : Number(storeSettings.transferDiscountPercent ?? 20),
                                })
                              }
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                                editingProduct.customTransferDiscountEnabled
                                  ? "bg-[#FC7D00] text-white border-[#FC7D00]"
                                  : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                              }`}
                            >
                              Personalizar este producto
                            </button>
                          </div>
                        </div>

                        {(() => {
                          const refPrice =
                            editingProduct.salePrice && editingProduct.salePrice < (editingProduct.regularPrice || 0)
                              ? editingProduct.salePrice
                              : editingProduct.regularPrice || 0;
                          const globalEnabled = storeSettings.transferDiscountEnabled !== false;
                          const globalPct = Number(storeSettings.transferDiscountPercent ?? 20);

                          if (!editingProduct.customTransferDiscountEnabled) {
                            return (
                              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div>
                                  <span className="font-bold text-gray-800 uppercase tracking-wider text-[11px] block">
                                    Usando Configuración Global
                                  </span>
                                  <span className="text-gray-600 text-[11px]">
                                    {globalEnabled && globalPct > 0
                                      ? `${globalPct}% OFF de contado / transferencia${
                                          refPrice > 0
                                            ? ` → Precio contado: ${formatCurrency(
                                                calculateTransferPrice(refPrice, globalPct)
                                              )}`
                                            : ""
                                        }`
                                      : "Descuento contado/transferencia desactivado globalmente"}
                                  </span>
                                </div>
                                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                                  Sincronizado
                                </span>
                              </div>
                            );
                          }

                          const individualPct = Number(editingProduct.customTransferDiscountPercent ?? 0);
                          return (
                            <div className="p-4 rounded-xl bg-orange-50/30 border border-[#c25e1a]/40 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                              <div className="sm:col-span-5">
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-700 mb-1">
                                  Porcentaje para este producto (%)
                                </label>
                                <div className="relative">
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step="1"
                                    value={individualPct}
                                    onChange={(e) =>
                                      setEditingProduct({
                                        ...editingProduct,
                                        customTransferDiscountPercent: Math.max(0, Math.min(100, Number(e.target.value))),
                                      })
                                    }
                                    className="w-full p-2.5 pr-8 border border-gray-200 rounded-xl font-mono text-sm font-bold bg-white outline-none focus:border-black"
                                  />
                                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">
                                    %
                                  </span>
                                </div>
                                <p className="text-[10px] text-gray-500 mt-1">
                                  Poné <strong>0%</strong> para ocultar el descuento de contado en este mueble.
                                </p>
                              </div>

                              <div className="sm:col-span-7 p-3 rounded-xl bg-white border border-gray-200">
                                <span className="text-[10px] font-bold uppercase text-gray-400 block">
                                  Vista Previa en Producto
                                </span>
                                {individualPct > 0 ? (
                                  <p className="text-sm font-extrabold text-[#c25e1a] mt-0.5">
                                    {refPrice > 0
                                      ? `${formatCurrency(
                                          calculateTransferPrice(refPrice, individualPct)
                                        )} (${individualPct}% OFF contado / transferencia)`
                                      : `${individualPct}% OFF contado / transferencia`}
                                  </p>
                                ) : (
                                  <p className="text-xs text-gray-500 italic mt-0.5">
                                    Sin descuento de contado/transferencia para este producto
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Right 1 Column: Price, Stock & Image Preview */}
                    <div className="space-y-6">
                      {/* Price & Stock Card */}
                      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-4">
                        <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider pb-3 border-b border-gray-100">
                          3. Precio & Stock
                        </h4>

                        {editingProduct.productType === "variable" && (
                          <div className="p-3.5 rounded-xl bg-orange-50/80 border border-[#FC7D00]/25 text-xs text-gray-700 space-y-1">
                            <p className="font-bold text-[#FC7D00] uppercase tracking-wider text-[10px]">
                              ⚡ Modo Producto Variable (WooCommerce)
                            </p>
                            <p className="text-[11px] text-gray-500 leading-relaxed">
                              Cada variación tiene sus propios precios, ofertas y stock en el panel de Variaciones. Los valores de abajo funcionan como precio y stock base referenciales.
                            </p>
                          </div>
                        )}

                        <div>
                          <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                            Precio Regular ($ ARS) *
                          </label>
                          <input
                            type="number"
                            required
                            value={editingProduct.regularPrice || ""}
                            onChange={(e) => setEditingProduct({ ...editingProduct, regularPrice: Number(e.target.value) })}
                            placeholder="280000"
                            className="w-full p-3.5 border border-gray-200 rounded-xl outline-none font-mono text-sm font-bold text-gray-900 bg-gray-50/50 focus:bg-white"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="block font-semibold text-gray-700 uppercase tracking-wider text-[11px]">
                              Precio de Oferta ($ ARS)
                            </label>
                            {editingProduct.regularPrice && editingProduct.salePrice && editingProduct.salePrice < editingProduct.regularPrice ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#c53030] text-white text-[10px] font-bold shadow-xs">
                                -{Math.round(((editingProduct.regularPrice - editingProduct.salePrice) / editingProduct.regularPrice) * 100)}% OFF
                              </span>
                            ) : null}
                          </div>
                          <input
                            type="number"
                            value={editingProduct.salePrice || ""}
                            onChange={(e) => setEditingProduct({ ...editingProduct, salePrice: e.target.value ? Number(e.target.value) : undefined })}
                            placeholder="245000"
                            className="w-full p-3.5 border border-gray-200 rounded-xl outline-none font-mono text-sm font-bold text-emerald-700 bg-gray-50/50 focus:bg-white"
                          />
                          {editingProduct.regularPrice && editingProduct.salePrice && editingProduct.salePrice < editingProduct.regularPrice ? (
                            <div className="mt-1.5 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200/80 text-[11px] text-emerald-800 space-y-0.5">
                              <div className="flex items-center justify-between font-bold">
                                <span>✓ Descuento calculado automáticamente:</span>
                                <span className="text-[#c53030] font-black text-xs">
                                  {Math.round(((editingProduct.regularPrice - editingProduct.salePrice) / editingProduct.regularPrice) * 100)}% OFF
                                </span>
                              </div>
                              <p className="text-gray-600 text-[10px]">
                                El cliente ahorra {formatCurrency(editingProduct.regularPrice - editingProduct.salePrice)} respecto al precio regular ({formatCurrency(editingProduct.regularPrice)}).
                              </p>
                            </div>
                          ) : editingProduct.salePrice && editingProduct.regularPrice && editingProduct.salePrice >= editingProduct.regularPrice ? (
                            <p className="text-[11px] text-amber-700 mt-1 font-medium">
                              ⚠️ El precio de oferta debe ser menor al precio regular ({formatCurrency(editingProduct.regularPrice)}) para considerarse descuento.
                            </p>
                          ) : null}
                        </div>

                        {/* Leyenda de Descuento / Oferta */}
                        <div>
                          <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                            Leyenda del Descuento / Campaña (Opcional)
                          </label>
                          <input
                            type="text"
                            value={editingProduct.descuentoLeyenda || ""}
                            onChange={(e) => setEditingProduct({ ...editingProduct, descuentoLeyenda: e.target.value })}
                            placeholder="Ej: Black Friday, Hot Sale, Cyber Monday, Oferta Especial"
                            className="w-full p-3.5 border border-gray-200 rounded-xl outline-none text-xs text-gray-800 bg-gray-50/50 focus:bg-white placeholder:text-gray-400 font-medium"
                          />
                          <div className="mt-2 flex items-center justify-between flex-wrap gap-2 text-[10px] text-gray-500">
                            <span>Previsualización en tarjeta y ficha:</span>
                            {editingProduct.regularPrice && editingProduct.salePrice && editingProduct.salePrice < editingProduct.regularPrice ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-[4px] bg-[#c53030] text-white font-bold tracking-tight shadow-xs text-[10px]">
                                {editingProduct.descuentoLeyenda?.trim() ? `${editingProduct.descuentoLeyenda.trim()} · ` : ""}
                                {Math.round(((editingProduct.regularPrice - editingProduct.salePrice) / editingProduct.regularPrice) * 100)}% off
                              </span>
                            ) : (
                              <span className="italic text-gray-400">
                                (Ingresá un precio de oferta menor para ver la pastilla)
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div>
                            <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[10px]">
                              Stock Unidades
                            </label>
                            <input
                              type="number"
                              value={editingProduct.stock ?? 10}
                              onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })}
                              className="w-full p-3 border border-gray-200 rounded-xl outline-none font-mono text-xs"
                            />
                          </div>

                          <div>
                            <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[10px]">
                              SKU / Código
                            </label>
                            <input
                              type="text"
                              value={editingProduct.sku || ""}
                              onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                              placeholder="SKU-201"
                              className="w-full p-3 border border-gray-200 rounded-xl outline-none font-mono text-xs uppercase"
                            />
                          </div>
                        </div>
                      </div>

                      {/* 4. Carrusel de Fotografías del Producto */}
                      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                          <div>
                            <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                              4. Carrusel de Fotos
                            </h4>
                            <p className="text-[11px] text-gray-400 font-light">
                              {editingProduct.images?.length || 0} foto{editingProduct.images?.length === 1 ? "" : "s"} en el carrusel
                            </p>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold font-mono">
                            Auto WebP
                          </span>
                        </div>

                        {/* Interactive Live Carousel Preview */}
                        <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-gray-200 bg-gray-50 flex items-center justify-center relative group select-none">
                          {editingProduct.images && editingProduct.images.length > 0 ? (
                            <>
                              <img
                                src={editingProduct.images[carouselPreviewIdx] || editingProduct.images[0]}
                                alt="Vista previa del carrusel"
                                className="w-full h-full object-contain p-2"
                              />

                              {editingProduct.images.length > 1 && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setCarouselPreviewIdx((prev) => (prev - 1 + editingProduct.images!.length) % editingProduct.images!.length)}
                                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 shadow text-gray-700 flex items-center justify-center hover:bg-white transition-transform hover:scale-110"
                                  >
                                    <ChevronLeft size={16} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setCarouselPreviewIdx((prev) => (prev + 1) % editingProduct.images!.length)}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 shadow text-gray-700 flex items-center justify-center hover:bg-white transition-transform hover:scale-110"
                                  >
                                    <ChevronRight size={16} />
                                  </button>
                                  <div className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-xs text-white text-[10px] px-2 py-0.5 rounded-full font-mono">
                                    {carouselPreviewIdx + 1} / {editingProduct.images.length}
                                  </div>
                                </>
                              )}

                              <span className="absolute top-2 left-2 bg-[#FC7D00] text-white text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shadow-xs">
                                {carouselPreviewIdx === 0 ? "★ Portada Principal" : `Foto ${carouselPreviewIdx + 1}`}
                              </span>
                            </>
                          ) : (
                            <div className="text-center p-4 text-gray-400 space-y-1">
                              <ImageIcon className="w-8 h-8 mx-auto opacity-50" />
                              <span className="text-xs font-medium block">Sin fotos en el carrusel</span>
                              <span className="text-[10px] text-gray-400">Seleccioná de la biblioteca o subí una imagen</span>
                            </div>
                          )}
                        </div>

                        {/* Action buttons: Pick from Media Library or Upload new with WebP */}
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setIsMediaPickerOpen(true)}
                            className="p-3 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 transition-colors flex items-center justify-center space-x-1.5 shadow-xs"
                          >
                            <Images size={15} className="text-[#FC7D00]" />
                            <span>Desde Biblioteca</span>
                          </button>

                          <label className="p-3 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center space-x-1.5 cursor-pointer shadow-xs">
                            <UploadCloud size={15} />
                            <span>Subir (Auto WebP)</span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              onChange={handleUploadToProduct}
                              className="hidden"
                            />
                          </label>
                        </div>

                        {/* URL manual input */}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={manualImageUrl}
                            onChange={(e) => setManualImageUrl(e.target.value)}
                            placeholder="O pegar URL directa..."
                            className="flex-1 p-2.5 border border-gray-200 rounded-xl outline-none font-mono text-[11px] bg-gray-50/50 focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={handleAddManualUrl}
                            className="px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors"
                          >
                            Agregar
                          </button>
                        </div>

                        {/* List of images in carousel with reordering and removal */}
                        {editingProduct.images && editingProduct.images.length > 0 && (
                          <div className="space-y-2 pt-2 border-t border-gray-100">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                              Fotos en orden del carrusel:
                            </p>
                            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                              {editingProduct.images.map((img, idx) => (
                                <div
                                  key={idx}
                                  onClick={() => setCarouselPreviewIdx(idx)}
                                  className={`flex items-center justify-between p-2 rounded-xl border text-xs transition-all cursor-pointer ${
                                    idx === carouselPreviewIdx
                                      ? "border-[#FC7D00] bg-[#FC7D00]/5 shadow-xs"
                                      : "border-gray-200 hover:border-gray-300 bg-white"
                                  }`}
                                >
                                  <div className="flex items-center space-x-2.5 min-w-0">
                                    <div className="w-9 h-9 rounded-lg bg-gray-100 overflow-hidden flex-shrink-0 border border-gray-200">
                                      <img src={img} alt="" className="w-full h-full object-cover" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-semibold text-gray-800 text-[11px] truncate">
                                        {idx === 0 ? "★ Portada Principal" : `Foto ${idx + 1}`}
                                      </p>
                                      <p className="text-[9px] text-gray-400 truncate max-w-[120px] font-mono">
                                        {img.split("/").pop()}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
                                    {/* Move Up */}
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => handleMoveProductImage(idx, -1)}
                                      className="p-1 rounded hover:bg-gray-100 text-gray-500 disabled:opacity-30"
                                      title="Mover foto arriba en el carrusel"
                                    >
                                      <ArrowUp size={13} />
                                    </button>
                                    {/* Move Down */}
                                    <button
                                      type="button"
                                      disabled={idx === editingProduct.images!.length - 1}
                                      onClick={() => handleMoveProductImage(idx, 1)}
                                      className="p-1 rounded hover:bg-gray-100 text-gray-500 disabled:opacity-30"
                                      title="Mover foto abajo en el carrusel"
                                    >
                                      <ArrowDown size={13} />
                                    </button>
                                    {/* Remove */}
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveProductImage(idx)}
                                      className="p-1 rounded hover:bg-red-50 text-red-500"
                                      title="Quitar foto del carrusel"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="pt-2">
                          <button
                            type="submit"
                            disabled={isSavingProduct}
                            className={`w-full text-white text-xs font-bold uppercase tracking-wider py-3.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-75 ${
                              saveSuccessMessage
                                ? "bg-[#065f46] hover:bg-[#065f46]"
                                : "bg-[#FC7D00] hover:bg-[#e66c00]"
                            }`}
                          >
                            {isSavingProduct ? (
                              <>
                                <RefreshCw size={16} className="animate-spin" />
                                <span>Guardando Cambios en Catálogo...</span>
                              </>
                            ) : saveSuccessMessage ? (
                              <>
                                <Check size={16} />
                                <span>¡Mueble Guardado con Éxito!</span>
                              </>
                            ) : (
                              <>
                                <Save size={16} />
                                <span>Guardar Mueble en Catálogo</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Floating Action Bar on Mobile */}
                    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 p-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => safelyNavigate(() => setEditingProduct(null))}
                        className="flex-1 py-3 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-100 transition-colors text-center cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveProduct}
                        disabled={isSavingProduct}
                        className={`flex-[2] py-3 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-md transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-75 ${
                          saveSuccessMessage ? "bg-[#065f46]" : "bg-[#FC7D00] hover:bg-[#e66c00]"
                        }`}
                      >
                        {isSavingProduct ? (
                          <>
                            <RefreshCw size={15} className="animate-spin" />
                            <span>Guardando...</span>
                          </>
                        ) : saveSuccessMessage ? (
                          <>
                            <Check size={16} />
                            <span>¡Guardado!</span>
                          </>
                        ) : (
                          <>
                            <Save size={15} />
                            <span>Guardar Mueble</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                /* SUBVIEW 2: CATALOGUE TABLE LIST */
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-gray-200/80 shadow-sm">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        onClick={() => {
                          startEditingProduct({
                            title: "",
                            regularPrice: 0,
                            stock: 10,
                            category: "comedor",
                            categories: ["comedor"],
                            linea: "practica",
                            entrega48hs: false,
                            enabled: true,
                            productType: "simple",
                            attributes: [],
                            productVariations: [],
                            images: [],
                          });
                        }}
                        className="bg-[#FC7D00] hover:bg-[#e66c00] text-white text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded-xl flex items-center justify-center space-x-2 transition-all shadow-sm w-full sm:w-auto cursor-pointer"
                      >
                        <Plus size={16} />
                        <span>Añadir Producto</span>
                      </button>

                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button
                          onClick={() => {
                            setImportExportModalTab("export");
                            setIsImportExportModalOpen(true);
                          }}
                          className="flex-1 sm:flex-none bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold uppercase tracking-wider px-3.5 py-2.5 rounded-xl border border-gray-200 flex items-center justify-center space-x-1.5 transition-all shadow-sm cursor-pointer"
                          title="Exportar catálogo a CSV o JSON"
                        >
                          <Download size={14} className="text-[#FC7D00]" />
                          <span>Exportar</span>
                        </button>

                        <button
                          onClick={() => {
                            setImportExportModalTab("import");
                            setIsImportExportModalOpen(true);
                          }}
                          className="flex-1 sm:flex-none bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold uppercase tracking-wider px-3.5 py-2.5 rounded-xl border border-gray-200 flex items-center justify-center space-x-1.5 transition-all shadow-sm cursor-pointer"
                          title="Importar productos desde CSV o JSON"
                        >
                          <Upload size={14} className="text-[#FC7D00]" />
                          <span>Importar</span>
                        </button>
                      </div>

                      {/* Category Filter */}
                      <MultiSelectFilterDropdown
                        label="Categorías"
                        allLabel="Todas las categorías"
                        searchPlaceholder="Buscar categoría..."
                        ariaLabel="Filtrar por categorías"
                        options={categoriesList.map((c) => ({
                          value: c.slug,
                          label: c.name,
                        }))}
                        selectedValues={selectedCatFilters}
                        onChange={(vals) => {
                          setSelectedCatFilters(vals);
                          setSelectedSubcatFilter("all");
                          setProductsPage(1);
                        }}
                      />

                      {/* Subcategory Filter */}
                      {availableFilterSubcategories.length > 0 && (
                        <select
                          value={selectedSubcatFilter}
                          onChange={(e) => {
                            setSelectedSubcatFilter(e.target.value);
                            setProductsPage(1);
                          }}
                          className="w-full sm:w-auto text-xs border border-gray-300 rounded-xl px-3 py-2.5 outline-none bg-white font-medium"
                        >
                          <option value="all">Todas las subcategorías</option>
                          {availableFilterSubcategories.map((s) => (
                            <option key={s.slug} value={s.slug}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      )}

                      {/* Supplier Filter */}
                      <MultiSelectFilterDropdown
                        label="Proveedores"
                        allLabel="Todos los proveedores"
                        searchPlaceholder="Buscar proveedor..."
                        ariaLabel="Filtrar por proveedor"
                        options={suppliersList.map((sup) => ({
                          value: sup.id,
                          label: sup.name,
                        }))}
                        selectedValues={selectedSupplierFilters}
                        onChange={(vals) => {
                          setSelectedSupplierFilters(vals);
                          setProductsPage(1);
                        }}
                      />

                      {/* Status Filter */}
                      <select
                        aria-label="Filtrar por estado"
                        value={selectedStatusFilter}
                        onChange={(e) => {
                          setSelectedStatusFilter(e.target.value as "all" | "enabled" | "disabled");
                          setProductsPage(1);
                        }}
                        className="w-full sm:w-auto text-xs border border-gray-300 rounded-xl px-3 py-2.5 outline-none bg-white font-medium cursor-pointer"
                      >
                        <option value="all">Todos los estados</option>
                        <option value="enabled">Solo publicados</option>
                        <option value="disabled">Solo no publicados</option>
                      </select>

                      {/* Clear Filters Button */}
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={handleClearFilters}
                          className="w-full sm:w-auto justify-center bg-amber-50 hover:bg-amber-100 text-[#FC7D00] text-xs font-bold px-3 py-2.5 rounded-xl border border-amber-200/80 flex items-center space-x-1.5 transition-all shadow-sm cursor-pointer"
                          title="Limpiar todos los filtros"
                        >
                          <FilterX size={14} />
                          <span>Limpiar filtros</span>
                        </button>
                      )}
                    </div>

                    <div className="relative w-full sm:w-72">
                      <input
                        type="text"
                        placeholder="Buscar por título o SKU..."
                        value={productSearch}
                        onChange={(e) => {
                          setProductSearch(e.target.value);
                          setProductsPage(1);
                        }}
                        className="w-full text-xs pl-9 pr-8 py-2.5 border border-gray-300 rounded-xl outline-none focus:border-black bg-white"
                      />
                      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      {productSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            setProductSearch("");
                            setProductsPage(1);
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 p-0.5 rounded-full"
                          title="Limpiar búsqueda"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Bulk Selection & Feedback Bar */}
                  {bulkResultFeedback && (
                    <div
                      role="status"
                      className={`mb-3 px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
                        bulkResultFeedback.type === "success"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-red-50 border-red-200 text-red-700"
                      }`}
                    >
                      <span>{bulkResultFeedback.message}</span>
                      <button
                        type="button"
                        onClick={() => setBulkResultFeedback(null)}
                        className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                        aria-label="Cerrar aviso"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}

                  {filteredProducts.length > 0 && (
                    <div className="mb-3 px-4 py-2.5 rounded-xl border border-gray-200 bg-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-bold text-gray-800">
                          {selectedProductIds.size === 0
                            ? `${filteredProducts.length} ${
                                filteredProducts.length === 1 ? "producto encontrado" : "productos encontrados"
                              }`
                            : selectedProductIds.size === 1
                            ? "1 producto seleccionado"
                            : `${selectedProductIds.size} productos seleccionados`}
                        </span>
                        {!areAllIdsSelected(
                          selectedProductIds,
                          filteredProducts.map((p) => p.id)
                        ) && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedProductIds(
                                selectAllFilteredIds(filteredProducts.map((p) => p.id))
                              )
                            }
                            className="text-[#FC7D00] hover:underline font-bold cursor-pointer"
                          >
                            Seleccionar todos los {filteredProducts.length} resultados
                          </button>
                        )}
                        {selectedProductIds.size > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedProductIds(new Set())}
                            className="text-gray-500 hover:text-gray-800 font-medium underline cursor-pointer"
                          >
                            Quitar selección
                          </button>
                        )}
                      </div>

                      {selectedProductIds.size > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setBulkConfirmAction("publish")}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors cursor-pointer"
                          >
                            Publicar selección
                          </button>
                          <button
                            type="button"
                            onClick={() => setBulkConfirmAction("unpublish")}
                            className="px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-black text-white font-bold text-xs transition-colors cursor-pointer"
                          >
                            Despublicar selección
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Table & Mobile Cards */}
                  <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#faf9f8] border-b text-gray-500 uppercase font-bold text-[10px] tracking-wider">
                          <tr>
                            <th className="p-4 w-10">
                              <input
                                type="checkbox"
                                aria-label="Seleccionar página actual"
                                checked={areAllIdsSelected(
                                  selectedProductIds,
                                  paginatedProducts.map((p) => p.id)
                                )}
                                onChange={() =>
                                  setSelectedProductIds((prev) =>
                                    togglePageSelection(
                                      prev,
                                      paginatedProducts.map((p) => p.id)
                                    )
                                  )
                                }
                                className="w-4 h-4 rounded border-gray-300 text-[#FC7D00] focus:ring-[#FC7D00] cursor-pointer"
                              />
                            </th>
                            <th className="p-4">Nombre</th>
                            <th className="p-4">Línea</th>
                            <th className="p-4">SKU</th>
                            <th className="p-4">Stock</th>
                            <th className="p-4">Precio</th>
                            <th className="p-4">Categoría</th>
                            <th className="p-4">Estado</th>
                            <th className="p-4 text-right">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {isLoadingProducts && filteredProducts.length === 0 ? (
                            Array.from({ length: 6 }).map((_, idx) => (
                              <tr key={`admin-skel-${idx}`} className="animate-pulse">
                                <td className="p-4"><div className="w-4 h-4 rounded bg-gray-100" /></td>
                                <td className="p-4">
                                  <div className="flex items-center space-x-3">
                                    <div className="w-11 h-11 rounded-xl bg-gray-100 flex-shrink-0" />
                                    <div className="space-y-2 flex-1">
                                      <div className="h-3.5 bg-gray-100 rounded w-40" />
                                      <div className="h-2.5 bg-gray-100 rounded w-24" />
                                    </div>
                                  </div>
                                </td>
                                <td className="p-4"><div className="h-5 bg-gray-100 rounded-full w-16" /></td>
                                <td className="p-4"><div className="h-3 bg-gray-100 rounded w-20" /></td>
                                <td className="p-4"><div className="h-5 bg-gray-100 rounded-full w-16" /></td>
                                <td className="p-4"><div className="h-4 bg-gray-100 rounded w-20" /></td>
                                <td className="p-4"><div className="h-3 bg-gray-100 rounded w-24" /></td>
                                <td className="p-4"><div className="h-6 bg-gray-100 rounded-full w-24" /></td>
                                <td className="p-4"><div className="h-7 bg-gray-100 rounded-lg w-20 ml-auto" /></td>
                              </tr>
                            ))
                          ) : filteredProducts.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="p-12 text-center text-gray-500">
                                <div className="flex flex-col items-center justify-center space-y-3">
                                  <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center text-gray-400">
                                    <FilterX size={22} />
                                  </div>
                                  <p className="font-bold text-sm text-gray-800">
                                    No se encontraron muebles con los filtros seleccionados
                                  </p>
                                  <p className="text-xs text-gray-400 max-w-sm">
                                    Probá cambiando el término de búsqueda o la categoría seleccionada.
                                  </p>
                                  {hasActiveFilters && (
                                    <button
                                      type="button"
                                      onClick={handleClearFilters}
                                      className="mt-2 bg-[#FC7D00] hover:bg-[#e66c00] text-white text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded-xl transition-all shadow-sm cursor-pointer"
                                    >
                                      Limpiar todos los filtros
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ) : (
                            paginatedProducts.map((p) => (
                            <tr
                              key={p.id}
                              className={`hover:bg-gray-50/80 transition-colors ${
                                selectedProductIds.has(p.id)
                                  ? "bg-orange-50/50"
                                  : p.enabled === false
                                  ? "bg-gray-50/75"
                                  : ""
                              }`}
                            >
                              <td className="p-4">
                                <input
                                  type="checkbox"
                                  aria-label={`Seleccionar ${p.title}`}
                                  checked={selectedProductIds.has(p.id)}
                                  onChange={() =>
                                    setSelectedProductIds((prev) => toggleIdSelection(prev, p.id))
                                  }
                                  className="w-4 h-4 rounded border-gray-300 text-[#FC7D00] focus:ring-[#FC7D00] cursor-pointer"
                                />
                              </td>
                              <td className="p-4 font-semibold text-gray-900">
                                <div className="flex flex-col">
                                  <span
                                    className={`font-bold ${
                                      p.enabled === false ? "text-gray-500" : "text-gray-900"
                                    }`}
                                  >
                                    {p.title}
                                  </span>
                                  <span className="text-[11px] text-gray-400 font-mono">/{p.slug}</span>
                                </div>
                              </td>
                              <td className="p-4">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                      p.linea === "premium"
                                        ? "bg-emerald-100 text-emerald-800"
                                        : p.linea === "ambas"
                                        ? "bg-indigo-100 text-indigo-800"
                                        : "bg-orange-100 text-[#c25e1a]"
                                    }`}
                                  >
                                    {p.linea === "premium"
                                      ? "Premium"
                                      : p.linea === "ambas"
                                      ? "Ambas"
                                      : "Práctica"}
                                  </span>
                                  {p.entrega48hs && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-orange-100 text-[#c25e1a] border border-orange-200 inline-flex items-center gap-1">
                                      <Zap size={10} className="fill-[#c25e1a]" />
                                      <span>48hs</span>
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="p-4 text-gray-400 font-mono">{p.sku || "-"}</td>
                              <td className="p-4">
                                <span
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                    p.stock > 0 ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                                  }`}
                                >
                                  {p.stock > 0 ? `Stock (${p.stock})` : "Agotado"}
                                </span>
                              </td>
                              <td className="p-4">
                                <div className="flex flex-col">
                                  <span className="font-bold text-gray-900 font-mono">
                                    {(p.salePrice ?? p.regularPrice) > 0
                                      ? formatCurrency(p.salePrice ?? p.regularPrice)
                                      : "A confirmar"}
                                  </span>
                                  {p.salePrice && p.salePrice < p.regularPrice && (
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                      <span className="text-[10px] text-gray-400 line-through font-mono">
                                        {formatCurrency(p.regularPrice)}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded-[3px] bg-[#c53030] text-white text-[9px] font-bold">
                                        {p.descuentoLeyenda ? `${p.descuentoLeyenda} · ` : ""}
                                        {Math.round(((p.regularPrice - p.salePrice) / p.regularPrice) * 100)}% off
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="p-4 uppercase font-bold text-gray-600 text-[11px]">
                                <div>{p.category}</div>
                                {p.supplierId && (
                                  <div className="text-[10px] font-medium normal-case text-gray-400 mt-0.5 flex items-center gap-1">
                                    <Truck size={10} className="text-[#FC7D00]" />
                                    <span>{suppliersList.find((s) => s.id === p.supplierId)?.name || "Proveedor"}</span>
                                  </div>
                                )}
                              </td>
                              <td className="p-4">
                                <button
                                  type="button"
                                  disabled={Boolean(togglingProductIds[p.id])}
                                  onClick={() => handleToggleProductEnabled(p)}
                                  aria-pressed={p.enabled !== false}
                                  title={
                                    p.enabled !== false
                                      ? "Despublicar producto (ocultar en tienda pública)"
                                      : "Publicar producto (mostrar en tienda pública)"
                                  }
                                  className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full border text-[11px] font-bold transition-all cursor-pointer disabled:opacity-60 ${
                                    p.enabled !== false
                                      ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                                      : "bg-gray-100 border-gray-300 text-gray-600 hover:bg-gray-200"
                                  }`}
                                >
                                  <span
                                    className={`relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full transition-colors ${
                                      p.enabled !== false ? "bg-emerald-500" : "bg-gray-400"
                                    }`}
                                  >
                                    <span
                                      className={`inline-block h-2.5 w-2.5 transform rounded-full bg-white transition-transform ${
                                        p.enabled !== false ? "translate-x-3" : "translate-x-0.5"
                                      }`}
                                    />
                                  </span>
                                  <span>{p.enabled !== false ? "Publicado" : "No publicado"}</span>
                                </button>
                              </td>
                              <td className="p-4 text-right">
                                <div className="flex items-center justify-end space-x-1.5">
                                  <a
                                    href={getProductHref(p.slug, p.linea)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-2 text-gray-500 hover:text-[#FC7D00] hover:bg-orange-50 rounded-lg transition-colors inline-flex items-center justify-center cursor-pointer"
                                    title="Ver Producto en la tienda pública"
                                  >
                                    <Eye size={15} />
                                  </a>
                                  <button
                                    onClick={() => {
                                      startEditingProduct(p);
                                    }}
                                    className="p-2 text-gray-500 hover:text-[#FC7D00] hover:bg-orange-50 rounded-lg transition-colors"
                                    title="Editar Mueble"
                                  >
                                    <Pencil size={15} />
                                  </button>
                                  <button
                                    onClick={() => handleDuplicateProduct(p)}
                                    className="p-2 text-gray-500 hover:text-emerald-700 hover:bg-gray-100 rounded-lg transition-colors"
                                    title="Duplicar"
                                  >
                                    <Copy size={15} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteProduct(p.id)}
                                    className="p-2 text-gray-500 hover:text-red-600 hover:bg-gray-100 rounded-lg transition-colors"
                                    title="Eliminar"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Product Cards List */}
                    <div className="md:hidden divide-y divide-gray-100">
                      {isLoadingProducts && filteredProducts.length === 0 ? (
                        Array.from({ length: 4 }).map((_, idx) => (
                          <div key={`mob-skel-${idx}`} className="p-3.5 space-y-3 animate-pulse">
                            <div className="flex items-start gap-3">
                              <div className="w-14 h-14 rounded-xl bg-gray-100 flex-shrink-0" />
                              <div className="flex-1 space-y-2">
                                <div className="h-3.5 bg-gray-100 rounded w-3/4" />
                                <div className="h-3 bg-gray-100 rounded w-1/2" />
                              </div>
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <div className="h-5 bg-gray-100 rounded-full w-24" />
                              <div className="h-4 bg-gray-100 rounded w-20" />
                            </div>
                          </div>
                        ))
                      ) : filteredProducts.length === 0 ? (
                        <div className="p-8 text-center text-gray-500">
                          <div className="flex flex-col items-center justify-center space-y-3">
                            <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center text-gray-400">
                              <FilterX size={22} />
                            </div>
                            <p className="font-bold text-sm text-gray-800">
                              No se encontraron muebles con los filtros seleccionados
                            </p>
                            {hasActiveFilters && (
                              <button
                                type="button"
                                onClick={handleClearFilters}
                                className="mt-2 bg-[#FC7D00] hover:bg-[#e66c00] text-white text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded-xl transition-all shadow-sm cursor-pointer"
                              >
                                Limpiar todos los filtros
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        paginatedProducts.map((p) => (
                          <div
                            key={`mob-${p.id}`}
                            className={`p-3.5 space-y-3 hover:bg-gray-50/60 transition-colors ${
                              selectedProductIds.has(p.id) ? "bg-orange-50/50" : ""
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <input
                                type="checkbox"
                                aria-label={`Seleccionar ${p.title}`}
                                checked={selectedProductIds.has(p.id)}
                                onChange={() =>
                                  setSelectedProductIds((prev) => toggleIdSelection(prev, p.id))
                                }
                                className="mt-1 w-4 h-4 rounded border-gray-300 text-[#FC7D00] focus:ring-[#FC7D00] cursor-pointer shrink-0"
                              />
                              {/* Product Thumbnail */}
                              <div className="w-14 h-14 rounded-xl bg-gray-100 border border-gray-200/80 flex-shrink-0 overflow-hidden flex items-center justify-center">
                                {p.images && p.images.length > 0 ? (
                                  <img src={p.images[0]} alt={p.title} className="w-full h-full object-cover" />
                                ) : (
                                  <ImageIcon size={20} className="text-gray-400" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-gray-900 text-xs sm:text-sm leading-snug line-clamp-2">
                                  {p.title}
                                </h4>
                                <div className="flex items-center gap-1.5 mt-1 text-[11px] text-gray-500 font-mono">
                                  <span>SKU: {p.sku || "-"}</span>
                                  <span>·</span>
                                  <span className="uppercase text-gray-600 font-semibold">{p.category}</span>
                                  {p.supplierId && (
                                    <>
                                      <span>·</span>
                                      <span className="text-gray-600 font-sans">
                                        {suppliersList.find((s) => s.id === p.supplierId)?.name || "Proveedor"}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Badges & Price */}
                            <div className="flex items-center justify-between pt-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                    p.linea === "premium"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : p.linea === "ambas"
                                      ? "bg-indigo-100 text-indigo-800"
                                      : "bg-orange-100 text-[#c25e1a]"
                                  }`}
                                >
                                  {p.linea === "premium"
                                    ? "Premium"
                                    : p.linea === "ambas"
                                    ? "Ambas"
                                    : "Práctica"}
                                </span>
                                {p.entrega48hs && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-orange-100 text-[#c25e1a] border border-orange-200 inline-flex items-center gap-1">
                                    <Zap size={10} className="fill-[#c25e1a]" />
                                    <span>48hs</span>
                                  </span>
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    p.stock > 0 ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                                  }`}
                                >
                                  {p.stock > 0 ? `Stock ${p.stock}` : "Agotado"}
                                </span>
                                <button
                                  type="button"
                                  disabled={Boolean(togglingProductIds[p.id])}
                                  onClick={() => handleToggleProductEnabled(p)}
                                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-bold transition-all cursor-pointer disabled:opacity-60 ${
                                    p.enabled !== false
                                      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                      : "bg-gray-100 border-gray-300 text-gray-600"
                                  }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      p.enabled !== false ? "bg-emerald-500" : "bg-gray-400"
                                    }`}
                                  />
                                  <span>{p.enabled !== false ? "Publicado" : "No publicado"}</span>
                                </button>
                              </div>

                              <div className="text-right">
                                <span className="font-bold text-gray-900 font-mono text-sm">
                                  {(p.salePrice ?? p.regularPrice) > 0
                                    ? formatCurrency(p.salePrice ?? p.regularPrice)
                                    : "A confirmar"}
                                </span>
                                {p.salePrice && p.salePrice < p.regularPrice && (
                                  <div className="flex items-center justify-end gap-1 mt-0.5">
                                    <span className="text-[10px] text-gray-400 line-through font-mono">
                                      {formatCurrency(p.regularPrice)}
                                    </span>
                                    <span className="px-1.5 py-0.2 rounded-[3px] bg-[#c53030] text-white text-[8px] font-bold">
                                      {p.descuentoLeyenda ? `${p.descuentoLeyenda} · ` : ""}
                                      {Math.round(((p.regularPrice - p.salePrice) / p.regularPrice) * 100)}% off
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Mobile Action Buttons */}
                            <div className="grid grid-cols-4 gap-2 pt-2 border-t border-gray-100">
                              <button
                                onClick={() => startEditingProduct(p)}
                                className="col-span-2 py-2.5 px-3 rounded-xl bg-orange-50 text-[#FC7D00] hover:bg-[#FC7D00] hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <Pencil size={13} />
                                <span>Editar</span>
                              </button>
                              <a
                                href={getProductHref(p.slug, p.linea)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="py-2.5 px-2 rounded-xl bg-gray-50 text-gray-600 hover:bg-gray-100 font-medium text-xs flex items-center justify-center gap-1 transition-colors"
                                title="Ver en tienda"
                              >
                                <Eye size={13} />
                                <span className="text-[11px]">Ver</span>
                              </a>
                              <div className="flex gap-1 justify-end">
                                <button
                                  onClick={() => handleDuplicateProduct(p)}
                                  className="p-2 rounded-xl text-gray-500 hover:text-emerald-700 hover:bg-gray-100 transition-colors flex-1 flex items-center justify-center cursor-pointer"
                                  title="Duplicar"
                                >
                                  <Copy size={13} />
                                </button>
                                <button
                                  onClick={() => handleDeleteProduct(p.id)}
                                  className="p-2 rounded-xl text-gray-500 hover:text-red-600 hover:bg-gray-100 transition-colors flex-1 flex items-center justify-center cursor-pointer"
                                  title="Eliminar"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Pagination Controls */}
                    {filteredProducts.length > 0 && (
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-t border-gray-100 bg-[#faf9f8]/60 text-xs text-gray-500">
                        <div className="font-medium">
                          Mostrando{" "}
                          <span className="font-bold text-gray-900">
                            {(currentProductsPage - 1) * PRODUCTS_PER_PAGE + 1}
                          </span>{" "}
                          -{" "}
                          <span className="font-bold text-gray-900">
                            {Math.min(currentProductsPage * PRODUCTS_PER_PAGE, filteredProducts.length)}
                          </span>{" "}
                          de{" "}
                          <span className="font-bold text-gray-900">
                            {filteredProducts.length}
                          </span>{" "}
                          productos
                        </div>

                        {productsTotalPages > 1 && (
                          <div className="flex items-center space-x-1">
                            {/* Previous button */}
                            <button
                              type="button"
                              onClick={() => setProductsPage((p) => Math.max(1, p - 1))}
                              disabled={currentProductsPage === 1}
                              className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white font-medium hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1 transition-colors cursor-pointer"
                            >
                              <ChevronLeft size={14} />
                              <span className="hidden sm:inline">Anterior</span>
                            </button>

                            {/* Page buttons */}
                            {generatePageNumbers(currentProductsPage, productsTotalPages).map((item, idx) => {
                              if (item === "...") {
                                return (
                                  <span key={`dots-${idx}`} className="px-1.5 py-1 text-gray-400">
                                    ...
                                  </span>
                                );
                              }
                              const pageNum = Number(item);
                              const isCurrent = pageNum === currentProductsPage;
                              return (
                                <button
                                  key={`page-${pageNum}`}
                                  type="button"
                                  onClick={() => setProductsPage(pageNum)}
                                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg font-bold text-xs flex items-center justify-center transition-all cursor-pointer ${
                                    isCurrent
                                      ? "bg-[#FC7D00] text-white shadow-sm"
                                      : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-100"
                                  }`}
                                >
                                  {pageNum}
                                </button>
                              );
                            })}

                            {/* Next button */}
                            <button
                              type="button"
                              onClick={() => setProductsPage((p) => Math.min(productsTotalPages, p + 1))}
                              disabled={currentProductsPage === productsTotalPages}
                              className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white font-medium hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1 transition-colors cursor-pointer"
                            >
                              <span className="hidden sm:inline">Siguiente</span>
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

                              {/* TAB: CATEGORIES */}
          {activeTab === "categories" && <CategoriesManagerView />}

          {/* TAB: SUPPLIERS */}
          {activeTab === "suppliers" && <SuppliersManagerView />}

          {/* TAB: ATTRIBUTES & VARIATIONS */}
          {activeTab === "attributes" && <AttributesManagerView />}

          {/* TAB: MEDIA LIBRARY */}
          {activeTab === "media" && <MediaLibraryView />}

          {/* TAB: CONFIGURACIONES */}
          {activeTab === "settings" && <SettingsManagerView />}

          {/* TAB 3: ORDERS */}
          {activeTab === "orders" && (
            <OrdersManagerView
              orders={orders}
              onUpdateOrderStatus={handleUpdateOrderStatus}
            />
          )}

          {/* TAB 4: DONWEB */}
          {activeTab === "donweb" && (
            <div className="w-[97%] mx-auto space-y-4">
              <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-200/80 shadow-xs space-y-5">
                <form onSubmit={handleSaveDonwebConfig} className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                      Servidor FTP (Host)
                    </label>
                    <input
                      type="text"
                      value={donwebConfig.host}
                      onChange={(e) => setDonwebConfig({ ...donwebConfig, host: e.target.value })}
                      placeholder="ftp.tudominio.com"
                      className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black font-mono text-xs bg-gray-50/50 focus:bg-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                      Usuario FTP
                    </label>
                    <input
                      type="text"
                      value={donwebConfig.user}
                      onChange={(e) => setDonwebConfig({ ...donwebConfig, user: e.target.value })}
                      placeholder="usuario_ftp"
                      className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black font-mono text-xs bg-gray-50/50 focus:bg-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                      Contraseña FTP
                    </label>
                    <input
                      type="password"
                      value={donwebConfig.password || ""}
                      onChange={(e) => setDonwebConfig({ ...donwebConfig, password: e.target.value })}
                      placeholder="••••••••••••"
                      className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black font-mono text-xs bg-gray-50/50 focus:bg-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                      Puerto FTP
                    </label>
                    <input
                      type="number"
                      value={donwebConfig.port}
                      onChange={(e) => setDonwebConfig({ ...donwebConfig, port: Number(e.target.value) })}
                      className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black font-mono text-xs bg-gray-50/50 focus:bg-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                      Carpeta Remota (Destino)
                    </label>
                    <input
                      type="text"
                      value={donwebConfig.remoteDir}
                      onChange={(e) => setDonwebConfig({ ...donwebConfig, remoteDir: e.target.value })}
                      placeholder="/public_html/uploads"
                      className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black font-mono text-xs bg-gray-50/50 focus:bg-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                      Prefijo URL Pública
                    </label>
                    <input
                      type="text"
                      value={donwebConfig.publicUrlPrefix}
                      onChange={(e) =>
                        setDonwebConfig({ ...donwebConfig, publicUrlPrefix: e.target.value })
                      }
                      placeholder="https://tudominio.com/uploads"
                      className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black font-mono text-xs bg-gray-50/50 focus:bg-white transition-all"
                    />
                  </div>

                  <div className="sm:col-span-2 pt-2">
                    <button
                      type="submit"
                      className="bg-[#FC7D00] hover:bg-[#e66c00] text-white text-xs font-bold uppercase tracking-wider px-6 py-3 rounded-xl flex items-center space-x-2 transition-all shadow-sm"
                    >
                      <Save size={15} />
                      <span>Guardar Credenciales FTP</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Upload section */}
              <div className="bg-white p-7 rounded-2xl border border-gray-200/80 shadow-sm space-y-4">
                <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wide">
                  Subida Rápida de Fotos a DonWeb
                </h4>
                <div className="border-2 border-dashed border-gray-200 rounded-2xl p-8 text-center hover:border-black transition-colors bg-gray-50/30">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadFile}
                    className="hidden"
                    id="donweb-upload"
                    disabled={isUploading}
                  />
                  <label htmlFor="donweb-upload" className="cursor-pointer flex flex-col items-center">
                    <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center text-gray-500 mb-3">
                      <Upload className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-black">
                      {isUploading ? "Subiendo archivo..." : "Hacé clic para seleccionar una imagen"}
                    </span>
                    <span className="text-[11px] text-gray-400 mt-1">Formato PNG, JPG o WebP optimizado</span>
                  </label>
                </div>

                {uploadMessage && (
                  <p className="text-xs font-semibold text-blue-900 bg-blue-50 border border-blue-200 p-3.5 rounded-xl">
                    {uploadMessage}
                  </p>
                )}

                {uploadedUrls.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h5 className="text-[11px] font-bold text-gray-700 uppercase tracking-wider">
                      Imágenes subidas recientemente:
                    </h5>
                    <div className="space-y-1.5">
                      {uploadedUrls.map((url, i) => (
                        <div key={i} className="flex items-center justify-between bg-gray-50 p-3 rounded-xl text-xs border border-gray-200">
                          <span className="truncate max-w-md font-mono text-[11px] text-gray-700">{url}</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(url);
                              alert("¡URL copiada al portapapeles!");
                            }}
                            className="text-black hover:text-[#FC7D00] font-bold ml-3 text-[11px] uppercase tracking-wider transition-colors"
                          >
                            Copiar URL
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
      {/* Media Picker Modal */}
      <MediaPickerModal
        isOpen={isMediaPickerOpen}
        onClose={() => setIsMediaPickerOpen(false)}
        selectedUrls={editingProduct?.images || []}
        onSelectImages={(newUrls) => {
          if (!editingProduct) return;
          const current = editingProduct.images || [];
          const combined = [...current, ...newUrls.filter((u) => !current.includes(u))];
          setEditingProduct({
            ...editingProduct,
            images: combined,
          });
        }}
      />

      {/* Toast de éxito al guardar sin salir */}
      {saveSuccessMessage && (
        <div className="fixed bottom-6 right-6 z-[95] bg-gray-900/95 text-white pl-4 pr-3 py-3.5 rounded-2xl shadow-2xl flex items-center space-x-3.5 border border-emerald-500/40 backdrop-blur-md animate-slideUp">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center flex-shrink-0 border border-emerald-500/30">
            <Check size={18} />
          </div>
          <div className="pr-2">
            <p className="text-xs font-bold text-white leading-tight">Mueble guardado con éxito</p>
            <p className="text-[11px] text-gray-300 mt-0.5 leading-tight">{saveSuccessMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setSaveSuccessMessage(null)}
            className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Cerrar notificación"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Modal de Advertencia de Cambios sin Guardar */}
      {isUnsavedModalOpen && (
        <div className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-7 shadow-2xl border border-gray-100 space-y-5 animate-scaleUp">
            <div className="flex items-center space-x-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle size={26} />
              </div>
              <div>
                <h3 className="font-heading text-base font-bold text-gray-900 uppercase tracking-wide">
                  ¿Descartar cambios sin guardar?
                </h3>
                <p className="text-xs text-gray-400 font-light mt-0.5">
                  Hay modificaciones pendientes en este mueble
                </p>
              </div>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed bg-gray-50 p-4 rounded-2xl border border-gray-100">
              Tenés cambios sin guardar en <strong className="text-gray-900">{editingProduct?.title || "este mueble"}</strong>. Si salís ahora, se perderán todas las modificaciones realizadas.
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsUnsavedModalOpen(false);
                  setPendingNavigation(null);
                }}
                className="flex-1 py-3 px-4 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-100 transition-colors text-center cursor-pointer"
              >
                Continuar editando
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsUnsavedModalOpen(false);
                  initialProductSnapshotRef.current = "";
                  const nav = pendingNavigation;
                  setPendingNavigation(null);
                  nav?.();
                }}
                className="flex-1 py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all shadow-md text-center cursor-pointer"
              >
                Descartar y salir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Publish / Unpublish Confirmation Modal */}
      {bulkConfirmAction && (() => {
        const copy = formatBulkConfirmCopy(bulkConfirmAction, selectedProductIds.size);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="bulk-publish-modal-title"
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="bulk-publish-modal-title"
                  className="font-heading text-base font-bold uppercase text-gray-900"
                >
                  {copy.title}
                </h3>
                <button
                  type="button"
                  disabled={isApplyingBulkPublish}
                  onClick={() => setBulkConfirmAction(null)}
                  className="p-1 text-gray-400 hover:text-gray-700 rounded-lg cursor-pointer"
                  aria-label="Cerrar"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{copy.description}</p>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isApplyingBulkPublish}
                  onClick={() => setBulkConfirmAction(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isApplyingBulkPublish}
                  onClick={handleConfirmBulkPublish}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-white text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50 ${
                    bulkConfirmAction === "publish"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-gray-900 hover:bg-black"
                  }`}
                >
                  {isApplyingBulkPublish ? "Aplicando..." : copy.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Product Import / Export Modal */}
      <ProductImportExportModal
        isOpen={isImportExportModalOpen}
        onClose={() => setIsImportExportModalOpen(false)}
        products={products}
        filteredProducts={filteredProducts}
        initialTab={importExportModalTab}
        onImportComplete={handleImportProducts}
      />
    </div>
  );
}
