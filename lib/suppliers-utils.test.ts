import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeSupplierName,
  slugifySupplierName,
  validateSupplierName,
  filterAdminProducts,
  productMatchesAnyCategory,
} from "./suppliers-utils";
import { mapProductToSupabaseRow, mapSupabaseRowToProduct } from "./store";
import type { Product, Supplier } from "./types";

const sampleSuppliers: Supplier[] = [
  { id: "sup-1", name: "Maderas del Sur", slug: "maderas-del-sur" },
  { id: "sup-2", name: "Tapicería Andina", slug: "tapiceria-andina" },
];

const sampleProducts: Product[] = [
  {
    id: "p1",
    slug: "mesa-roble",
    title: "Mesa Roble",
    sku: "MR-01",
    description: "",
    regularPrice: 100000,
    category: "comedor",
    categories: ["comedor"],
    images: [],
    stock: 5,
    supplierId: "sup-1",
    createdAt: "2026-12-01",
    updatedAt: "2026-12-01",
  },
  {
    id: "p2",
    slug: "sillon-lino",
    title: "Sillón Lino",
    sku: "SL-02",
    description: "",
    regularPrice: 200000,
    category: "living",
    categories: ["living"],
    images: [],
    stock: 3,
    supplierId: "sup-2",
    createdAt: "2026-12-01",
    updatedAt: "2026-12-01",
  },
  {
    id: "p3",
    slug: "banco-pino",
    title: "Banco Pino",
    sku: "BP-03",
    description: "",
    regularPrice: 50000,
    category: "comedor",
    categories: ["comedor"],
    images: [],
    stock: 8,
    supplierId: null,
    createdAt: "2026-12-01",
    updatedAt: "2026-12-01",
  },
];

test("normalizeSupplierName y slugifySupplierName normalizan correctamente", () => {
  assert.equal(normalizeSupplierName("  Maderas del Sur "), "maderas del sur");
  assert.equal(slugifySupplierName("Tapicería Andina S.A."), "tapiceria-andina-s-a");
});

test("validateSupplierName rechaza vacíos y duplicados ambiguos, y permite editar el mismo registro", () => {
  assert.equal(validateSupplierName("   ", sampleSuppliers).valid, false);
  assert.equal(validateSupplierName("---", sampleSuppliers).valid, false);

  const dup = validateSupplierName("  maderas DEL sur ", sampleSuppliers);
  assert.equal(dup.valid, false);

  const editSelf = validateSupplierName("Maderas del Sur", sampleSuppliers, "sup-1");
  assert.equal(editSelf.valid, true);

  const validNew = validateSupplierName("Herrería Cuyo", sampleSuppliers);
  assert.equal(validNew.valid, true);
  assert.equal(validNew.slug, "herreria-cuyo");
});

test("filterAdminProducts filtra por proveedor y al limpiar vuelve a incluir productos sin proveedor", () => {
  const onlySup1 = filterAdminProducts(sampleProducts, { supplierId: "sup-1" });
  assert.deepEqual(
    onlySup1.map((p) => p.id),
    ["p1"]
  );

  const allProducts = filterAdminProducts(sampleProducts, { supplierId: "all" });
  assert.deepEqual(
    allProducts.map((p) => p.id),
    ["p1", "p2", "p3"]
  );

  const combined = filterAdminProducts(sampleProducts, {
    category: "comedor",
    supplierId: "sup-1",
  });
  assert.deepEqual(
    combined.map((p) => p.id),
    ["p1"]
  );

  const multiSuppliers = filterAdminProducts(sampleProducts, {
    supplierIds: ["sup-1", "sup-2"],
  });
  assert.deepEqual(
    multiSuppliers.map((p) => p.id),
    ["p1", "p2"]
  );

  const multiCatsAndSuppliers = filterAdminProducts(sampleProducts, {
    categories: ["comedor", "living"],
    supplierIds: ["sup-2"],
  });
  assert.deepEqual(
    multiCatsAndSuppliers.map((p) => p.id),
    ["p2"]
  );

  const productsWithDisabled: Product[] = [
    { ...sampleProducts[0], enabled: true },
    { ...sampleProducts[1], enabled: false },
    { ...sampleProducts[2] },
  ];
  assert.deepEqual(
    filterAdminProducts(productsWithDisabled, { status: "enabled" }).map((p) => p.id),
    ["p1", "p3"]
  );
  assert.deepEqual(
    filterAdminProducts(productsWithDisabled, { status: "disabled" }).map((p) => p.id),
    ["p2"]
  );
});

test("productMatchesAnyCategory detecta categoría principal o múltiple", () => {
  assert.equal(productMatchesAnyCategory(sampleProducts[0], ["comedor"]), true);
  assert.equal(productMatchesAnyCategory(sampleProducts[0], ["living"]), false);
  const multiCatProd: Product = {
    ...sampleProducts[0],
    category: "living",
    categories: ["living", "dormitorio"],
  };
  assert.equal(productMatchesAnyCategory(multiCatProd, ["dormitorio"]), true);
  assert.equal(productMatchesAnyCategory(multiCatProd, []), false);
});

test("filterAdminProducts busca ignorando tildes y en orden multi-palabra", () => {
  const accentList: Product[] = [
    { ...sampleProducts[0], title: "Sofá 1005", slug: "sofa-1005", sku: "1005" },
    { ...sampleProducts[1], title: "Mesa Cónica Varillada", slug: "mesa-conica-varillada", sku: "ip100" },
    { ...sampleProducts[2], title: "Jarron Terracota", slug: "jarron-terracota", sku: "220169" },
  ];
  assert.deepEqual(
    filterAdminProducts(accentList, { search: "sofa 1005" }).map((p) => p.slug),
    ["sofa-1005"]
  );
  assert.deepEqual(
    filterAdminProducts(accentList, { search: "mesa varillada" }).map((p) => p.slug),
    ["mesa-conica-varillada"]
  );
  assert.deepEqual(
    filterAdminProducts(accentList, { search: "jarrón" }).map((p) => p.slug),
    ["jarron-terracota"]
  );
});

test("mapSupabaseRowToProduct y mapProductToSupabaseRow mapean supplier_id <-> supplierId", () => {
  const mappedWithSupplier = mapSupabaseRowToProduct({
    id: "p1",
    slug: "mesa-roble",
    title: "Mesa Roble",
    regular_price: 100000,
    category: "comedor",
    supplier_id: "sup-1",
    created_at: "2026-12-01",
    updated_at: "2026-12-01",
  });
  assert.equal(mappedWithSupplier.supplierId, "sup-1");

  const mappedWithoutSupplier = mapSupabaseRowToProduct({
    id: "p3",
    slug: "banco-pino",
    title: "Banco Pino",
    regular_price: 50000,
    category: "comedor",
    created_at: "2026-12-01",
    updated_at: "2026-12-01",
  });
  assert.equal(mappedWithoutSupplier.supplierId, null);

  const rowWith = mapProductToSupabaseRow(sampleProducts[0]);
  assert.equal(rowWith.supplier_id, "sup-1");

  const rowWithout = mapProductToSupabaseRow(sampleProducts[2]);
  assert.equal(rowWithout.supplier_id, null);
});
