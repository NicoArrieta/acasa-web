export interface MediaItem {
  id: string;
  name: string;
  alt: string;
  url: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  mimeType: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ProductVariation {
  id: string;
  name: string; // e.g. "Paraíso", "Petiribí", "Lino Gris"
  type: "madera" | "tapizado" | "color" | "medida" | "otro";
  priceAdjustment?: number; // difference in price
  inStock: boolean;
}

export interface AttributeTerm {
  id: string;
  name: string;
  slug: string;
  colorHex?: string;
}

export interface GlobalAttribute {
  id: string;
  name: string;
  slug: string;
  terms: AttributeTerm[];
}

export interface ProductAttributeSelection {
  name: string;
  terms: string[];
  usedForVariations: boolean;
}

export interface ProductVariationItem {
  id: string;
  sku?: string;
  attributes: Record<string, string>;
  regularPrice: number;
  salePrice?: number;
  stock?: number;
  inStock: boolean;
  image?: string;
  description?: string;
  enabled: boolean;
}

export interface InstallmentPlan {
  id: string;
  count: number; // Cantidad de cuotas (ej: 3, 6, 9, 12)
  hasInterest: boolean; // false = sin interés, true = con interés
  interestPercent?: number; // % de interés total aplicado al precio base si hasInterest === true
  isFixed: boolean; // true = cuotas fijas
  isActive: boolean; // true = habilitada, false = desactivada
  isFeaturedCatalog: boolean; // true = se muestra destacada en la tarjeta de catálogo y ficha de producto
  label?: string; // Nombre o nota opcional (ej: "Visa / Mastercard", "Plan Ahora 12")
}

export interface StoreSettings {
  installments: InstallmentPlan[];
  transferDiscountEnabled?: boolean; // Si aplica descuento por transferencia / contado globalmente
  transferDiscountPercent?: number; // % de descuento por transferencia / contado global (ej: 20)
  whatsappPractica?: string; // Número de WhatsApp para Línea Estándar y Práctica
  whatsappPremium?: string; // Número de WhatsApp para Línea Personalizada y Diseño
  updatedAt?: string;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  sku?: string;
  shortDescription?: string;
  description: string;
  regularPrice: number;
  salePrice?: number;
  descuentoLeyenda?: string;
  customInstallmentsEnabled?: boolean;
  customInstallments?: InstallmentPlan[];
  customTransferDiscountEnabled?: boolean;
  customTransferDiscountPercent?: number;
  featured?: boolean;
  isNewArrival?: boolean;
  entrega48hs?: boolean;
  linea?: "practica" | "premium" | "ambas";
  supplierId?: string | null;
  productType?: "simple" | "variable";
  attributes?: ProductAttributeSelection[];
  productVariations?: ProductVariationItem[];
  category: string;
  categories?: string[];
  subcategory?: string;
  subcategories?: string[];
  images: string[];
  stock: number;
  variations?: {
    name: string;
    options: ProductVariation[];
  }[];
  dimensions?: {
    weightKg: number;
    widthCm: number;
    heightCm: number;
    depthCm: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  image?: string;
  subcategories?: { slug: string; name: string }[];
}

export interface Supplier {
  id: string;
  name: string;
  slug: string;
  contact?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedVariations?: Record<string, string>;
  variationId?: string;
  variationPrice?: number;
  variationImage?: string;
  variationSku?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    street: string;
    city: string;
    province: string;
    postalCode: string;
  };
  shippingMethod: string;
  shippingCost: number;
  paymentMethod: string;
  items: CartItem[];
  subtotal: number;
  total: number;
  status: "pending" | "processing" | "shipped" | "completed" | "cancelled";
  createdAt: string;
}

export interface DonWebFtpSettings {
  host: string;
  user: string;
  password?: string;
  port: number;
  remoteDir: string;
  publicUrlPrefix: string; // e.g. "https://media.acasatienda.com.ar/uploads"
}

export interface AdminUser {
  id: string;
  username: string;
  displayName?: string;
  createdAt: string;
  updatedAt?: string;
}
