import test from "node:test";
import assert from "node:assert/strict";
import {
  areAllIdsSelected,
  formatBulkConfirmCopy,
  formatBulkResultMessage,
  selectAllFilteredIds,
  toggleIdSelection,
  togglePageSelection,
} from "./productPublishSelection";

test("toggleIdSelection agrega y quita filas individuales", () => {
  const s1 = toggleIdSelection(new Set(), "p1");
  assert.deepEqual(Array.from(s1), ["p1"]);
  const s2 = toggleIdSelection(s1, "p2");
  assert.deepEqual(Array.from(s2), ["p1", "p2"]);
  const s3 = toggleIdSelection(s2, "p1");
  assert.deepEqual(Array.from(s3), ["p2"]);
});

test("togglePageSelection marca la página actual y respeta selecciones de otras páginas", () => {
  const page1 = ["p1", "p2"];
  const page2 = ["p3", "p4"];

  const afterPage1 = togglePageSelection(new Set(), page1);
  assert.equal(areAllIdsSelected(afterPage1, page1), true);

  const afterPage2 = togglePageSelection(afterPage1, page2);
  assert.deepEqual(Array.from(afterPage2).sort(), ["p1", "p2", "p3", "p4"]);

  const afterUncheckPage1 = togglePageSelection(afterPage2, page1);
  assert.deepEqual(Array.from(afterUncheckPage1).sort(), ["p3", "p4"]);
});

test("selectAllFilteredIds cubre resultados filtrados multipágina", () => {
  const filtered = Array.from({ length: 25 }, (_, i) => `p-${i + 1}`);
  const selected = selectAllFilteredIds(filtered);
  assert.equal(selected.size, 25);
  assert.equal(areAllIdsSelected(selected, filtered), true);

  const withoutOne = toggleIdSelection(selected, "p-13");
  assert.equal(withoutOne.size, 24);
  assert.equal(areAllIdsSelected(withoutOne, filtered), false);
});

test("formatBulkConfirmCopy y formatBulkResultMessage informan acción y cantidad", () => {
  const pubConfirm = formatBulkConfirmCopy("publish", 14);
  assert.match(pubConfirm.title, /Publicar/);
  assert.match(pubConfirm.description, /14 productos/);

  const unpubConfirm = formatBulkConfirmCopy("unpublish", 1);
  assert.match(unpubConfirm.title, /Despublicar/);
  assert.match(unpubConfirm.description, /1 producto/);

  assert.equal(formatBulkResultMessage("publish", 3), "Se publicaron 3 productos correctamente.");
  assert.equal(formatBulkResultMessage("unpublish", 1), "Se despublicó 1 producto correctamente.");
});
