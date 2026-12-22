import test from "node:test";
import assert from "node:assert/strict";
import { parseSupplierFilterIds, filterAdminProducts } from "./suppliers-utils";
import type { Product } from "./types";

test("parseSupplierFilterIds separa IDs reales, opcion none y vacio", () => {
  assert.deepEqual(parseSupplierFilterIds([]), {
    includeNone: false,
    realIds: [],
    hasFilter: false,
  });

  assert.deepEqual(parseSupplierFilterIds(["none"]), {
    includeNone: true,
    realIds: [],
    hasFilter: true,
  });

  assert.deepEqual(parseSupplierFilterIds(["sup-1", "sup-2", "sup-1"]), {
    includeNone: false,
    realIds: ["sup-1", "sup-2"],
    hasFilter: true,
  });

  assert.deepEqual(parseSupplierFilterIds(["none", "sup-3"]), {
    includeNone: true,
    realIds: ["sup-3"],
    hasFilter: true,
  });
});

test("filterAdminProducts filtra correctamente por proveedor sobre mas de 1000 productos", () => {
  const products: Product[] = Array.from({ length: 1250 }, (_, idx) => ({
    id: `p-${idx}`,
    slug: `prod-${idx}`,
    title: `Producto ${idx}`,
    sku: `SKU-${idx}`,
    shortDescription: "",
    description: "",
    regularPrice: 1000,
    category: "comedor",
    linea: "practica",
    supplierId: idx % 5 === 0 ? "sup-target" : idx % 5 === 1 ? null : "sup-other",
    stock: 5,
    images: [],
    enabled: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  }));

  const filteredTarget = filterAdminProducts(products, {
    supplierIds: ["sup-target"],
  });
  assert.equal(filteredTarget.length, 250);
  assert.ok(filteredTarget.every((p) => p.supplierId === "sup-target"));

  const filteredNone = filterAdminProducts(products, {
    supplierIds: ["none"],
  });
  assert.equal(filteredNone.length, 250);
  assert.ok(filteredNone.every((p) => !p.supplierId));
});
