import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  resolveShippingSummary,
  calculateCheckoutTotal,
  buildCerebroOrderPayload,
} from "./checkout-helpers.ts";
import type { Order } from "./types.ts";

describe("checkout-helpers", () => {
  it("nunca suma un costo de envío inventado para envío a consultar", () => {
    const shipping = resolveShippingSummary("seller_shipping");
    assert.equal(shipping.cost, 0);
    assert.equal(shipping.label, "Consultar envío con el vendedor");
    assert.equal(shipping.displayCost, "A consultar con el vendedor");
    assert.equal(calculateCheckoutTotal({ subtotal: 250000, transferDiscount: 0 }), 250000);
  });

  it("aplica descuento de transferencia sin sumar envío", () => {
    assert.equal(calculateCheckoutTotal({ subtotal: 250000, transferDiscount: 50000 }), 200000);
  });

  it("construye el payload para Cerebro con variaciones y SKU", () => {
    const order: Order = {
      id: "ord-1234",
      orderNumber: "#4521",
      customerName: "Martina González",
      customerEmail: "martina@example.com",
      customerPhone: "2615551234",
      shippingAddress: {
        street: "San Martín 100",
        city: "Mendoza",
        province: "Mendoza",
        postalCode: "5500",
      },
      shippingMethod: "Consultar envío con el vendedor",
      shippingCost: 0,
      paymentMethod: "Mercado Pago",
      items: [
        {
          product: {
            id: "prod-1",
            sku: "SIL-001",
            title: "Sillón Nórdico",
            slug: "sillon-nordico",
            category: "Sillones",
            regularPrice: 300000,
            stock: 5,
            images: [],
            description: "",
            status: "publish",
            createdAt: "2026-12-30",
          },
          quantity: 2,
          selectedVariations: { Color: "Gris" },
          variationSku: "SIL-001-GRIS",
          variationPrice: 310000,
        },
      ],
      subtotal: 620000,
      total: 620000,
      status: "pending",
      createdAt: "30/12/2026",
    };

    const payload = buildCerebroOrderPayload(order, "pending");
    assert.equal(payload.webOrderNumber, "#4521");
    assert.equal(payload.items[0].sku, "SIL-001-GRIS");
    assert.equal(payload.items[0].variant, "Color: Gris");
    assert.equal(payload.items[0].unitPrice, 310000);
    assert.equal(payload.total, 620000);
  });
});
