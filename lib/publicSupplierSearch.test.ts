import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCatalogSearchOrClauses,
  findMatchingSupplierIds,
  resolveLineaFilterValues,
} from "./suppliers-utils";
import type { Product, Supplier } from "./types";

const SAMPLE_SUPPLIERS: Pick<Supplier, "id" | "name">[] = [
  { id: "sup-badeco", name: "Badeco" },
  { id: "sup-tribeca", name: "Tribeca Hogar" },
  { id: "sup-delos", name: "Delós Muebles" },
  { id: "sup-valenziana", name: "La Valenziana" },
];

test("findMatchingSupplierIds encuentra proveedores con tildes, mayúsculas y espacios extra", () => {
  assert.deepEqual(findMatchingSupplierIds(SAMPLE_SUPPLIERS, "badeco"), ["sup-badeco"]);
  assert.deepEqual(findMatchingSupplierIds(SAMPLE_SUPPLIERS, "  TRIBECA  "), ["sup-tribeca"]);
  assert.deepEqual(findMatchingSupplierIds(SAMPLE_SUPPLIERS, "delos"), ["sup-delos"]);
  assert.deepEqual(findMatchingSupplierIds(SAMPLE_SUPPLIERS, "  Delós  "), ["sup-delos"]);
  assert.deepEqual(findMatchingSupplierIds(SAMPLE_SUPPLIERS, "la   valenziána"), ["sup-valenziana"]);
  assert.deepEqual(findMatchingSupplierIds(SAMPLE_SUPPLIERS, "   "), []);
  assert.deepEqual(findMatchingSupplierIds(SAMPLE_SUPPLIERS, "inexistente"), []);
});

test("buildCatalogSearchOrClauses incluye supplier_id.in dentro del OR cuando hay proveedores coincidentes", () => {
  const withSuppliers = buildCatalogSearchOrClauses("Badeco", ["sup-badeco", "sup-badeco"]);
  assert.ok(withSuppliers.includes("title.ilike.%Badeco%"));
  assert.ok(withSuppliers.includes("sku.ilike.%Badeco%"));
  assert.ok(withSuppliers.includes("short_description.ilike.%Badeco%"));
  assert.ok(withSuppliers.includes("slug.ilike.%badeco%"));
  assert.ok(withSuppliers.includes("supplier_id.in.(sup-badeco)"));

  const withoutSuppliers = buildCatalogSearchOrClauses("Sillón (20%)", []);
  assert.ok(!withoutSuppliers.some((c) => c.startsWith("supplier_id.in.")));
  assert.ok(withoutSuppliers.includes("slug.ilike.%sillon%20%"));
});

test("resolveLineaFilterValues respeta estrictamente practica vs premium y excluye la otra línea", () => {
  assert.deepEqual(resolveLineaFilterValues("practica"), {
    mode: "in",
    values: ["practica", "ambas"],
  });
  assert.deepEqual(resolveLineaFilterValues("premium"), {
    mode: "in",
    values: ["premium", "ambas"],
  });
  assert.deepEqual(resolveLineaFilterValues("todas"), {
    mode: "none",
    values: [],
  });
  assert.deepEqual(resolveLineaFilterValues(undefined), {
    mode: "none",
    values: [],
  });

  // Simulación de búsqueda por proveedor ("Badeco") combinada por AND con el filtro de línea
  const products: Pick<Product, "id" | "title" | "supplierId" | "linea" | "enabled">[] = [
    { id: "1", title: "Mesa Nórdica", supplierId: "sup-badeco", linea: "practica", enabled: true },
    { id: "2", title: "Mesa Mármol", supplierId: "sup-badeco", linea: "premium", enabled: true },
    { id: "3", title: "Rack Universal", supplierId: "sup-badeco", linea: "ambas", enabled: true },
    { id: "4", title: "Silla Otra", supplierId: "sup-tribeca", linea: "practica", enabled: true },
  ];

  const matchingIds = findMatchingSupplierIds(SAMPLE_SUPPLIERS, "badeco");
  const practicaAllowed = new Set(resolveLineaFilterValues("practica").values);
  const premiumAllowed = new Set(resolveLineaFilterValues("premium").values);

  const practicaResults = products.filter(
    (p) => p.enabled && practicaAllowed.has(p.linea) && p.supplierId && matchingIds.includes(p.supplierId)
  );
  assert.deepEqual(
    practicaResults.map((p) => p.id),
    ["1", "3"]
  );

  const premiumResults = products.filter(
    (p) => p.enabled && premiumAllowed.has(p.linea) && p.supplierId && matchingIds.includes(p.supplierId)
  );
  assert.deepEqual(
    premiumResults.map((p) => p.id),
    ["2", "3"]
  );
});
