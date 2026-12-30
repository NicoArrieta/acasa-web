import type { CartItem, Order } from "./types";

export type ShippingOption = "seller_shipping" | "showroom";
export type PaymentOption = "mercadopago" | "transfer";

export const SHIPPING_REFERENCE_TEXT =
  "Referencia Gran Mendoza: $50.000 muebles · $60.000 colchones y sillones. Fuera del Gran Mendoza: a consultar.";

export function resolveShippingSummary(method: ShippingOption): {
  label: string;
  cost: number;
  displayCost: string;
} {
  if (method === "showroom") {
    return {
      label: "Retiro Gratis en Showroom",
      cost: 0,
      displayCost: "Gratis",
    };
  }
  return {
    label: "Consultar envío con el vendedor",
    cost: 0,
    displayCost: "A consultar con el vendedor",
  };
}

export function resolveItemUnitPrice(item: CartItem): number {
  if (item.variationPrice !== undefined && item.variationPrice !== null) {
    return Number(item.variationPrice);
  }
  return Number(item.product.salePrice ?? item.product.regularPrice ?? 0);
}

export function calculateCheckoutTotal(params: {
  subtotal: number;
  transferDiscount: number;
}): number {
  // El envío se coordina con el vendedor y nunca suma un costo inventado al total automático.
  return Math.max(0, Math.round(params.subtotal - Math.max(0, params.transferDiscount)));
}

export interface CerebroOrderPayload {
  webOrderId: string;
  webOrderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: Order["shippingAddress"];
  shippingMethod: string;
  paymentMethod: string;
  paymentStatus: "pending" | "approved";
  subtotal: number;
  total: number;
  notes: string;
  items: Array<{
    sku: string | null;
    description: string;
    variant: string | null;
    quantity: number;
    unitPrice: number;
    supplierName: string | null;
  }>;
}

export function buildCerebroOrderPayload(
  order: Order,
  paymentStatus: "pending" | "approved" = "pending"
): CerebroOrderPayload {
  return {
    webOrderId: order.id,
    webOrderNumber: order.orderNumber,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    shippingAddress: order.shippingAddress,
    shippingMethod: order.shippingMethod,
    paymentMethod: order.paymentMethod,
    paymentStatus,
    subtotal: order.subtotal,
    total: order.total,
    notes: `Pedido web ${order.orderNumber} · Envío: ${order.shippingMethod} · Pago: ${order.paymentMethod}`,
    items: order.items.map((item) => {
      const variantText =
        item.selectedVariations && Object.keys(item.selectedVariations).length > 0
          ? Object.entries(item.selectedVariations)
              .map(([k, v]) => `${k}: ${v}`)
              .join(" | ")
          : null;
      return {
        sku: item.variationSku || item.product.sku || null,
        description: item.product.title,
        variant: variantText,
        quantity: item.quantity,
        unitPrice: resolveItemUnitPrice(item),
        supplierName: null,
      };
    }),
  };
}
