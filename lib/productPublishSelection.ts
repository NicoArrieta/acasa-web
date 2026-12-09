export type BulkPublishAction = "publish" | "unpublish";

/**
 * Alterna la selección de un producto individual.
 */
export function toggleIdSelection(selectedIds: Set<string>, id: string): Set<string> {
  const next = new Set(selectedIds);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}

/**
 * Verifica si todos los IDs de una lista (p. ej. página actual o filtrados) están seleccionados.
 */
export function areAllIdsSelected(selectedIds: Set<string>, targetIds: string[]): boolean {
  if (targetIds.length === 0) return false;
  return targetIds.every((id) => selectedIds.has(id));
}

/**
 * Selecciona o deselecciona todos los IDs de la página actual preservando selecciones de otras páginas.
 */
export function togglePageSelection(selectedIds: Set<string>, pageIds: string[]): Set<string> {
  const next = new Set(selectedIds);
  const allOnPageSelected = areAllIdsSelected(next, pageIds);
  if (allOnPageSelected) {
    for (const id of pageIds) {
      next.delete(id);
    }
  } else {
    for (const id of pageIds) {
      next.add(id);
    }
  }
  return next;
}

/**
 * Selecciona todos los IDs correspondientes al conjunto filtrado completo (incluyendo todas las páginas).
 */
export function selectAllFilteredIds(filteredIds: string[]): Set<string> {
  return new Set(filteredIds);
}

/**
 * Genera el título y mensaje del modal de confirmación antes de aplicar una acción masiva.
 */
export function formatBulkConfirmCopy(
  action: BulkPublishAction,
  count: number
): { title: string; description: string; confirmLabel: string } {
  const noun = count === 1 ? "1 producto" : `${count} productos`;
  if (action === "publish") {
    return {
      title: "Publicar productos seleccionados",
      description: `Se publicarán ${noun} en la tienda pública. Los datos, precios y stock no se modifican.`,
      confirmLabel: `Publicar ${noun}`,
    };
  }
  return {
    title: "Despublicar productos seleccionados",
    description: `Se despublicarán ${noun}. Dejarán de mostrarse en la tienda y su ficha no será accesible a visitantes.`,
    confirmLabel: `Despublicar ${noun}`,
  };
}

/**
 * Genera el mensaje de resultado luego de aplicar una acción masiva.
 */
export function formatBulkResultMessage(action: BulkPublishAction, count: number): string {
  const noun = count === 1 ? "1 producto" : `${count} productos`;
  return action === "publish"
    ? `Se ${count === 1 ? "publicó" : "publicaron"} ${noun} correctamente.`
    : `Se ${count === 1 ? "despublicó" : "despublicaron"} ${noun} correctamente.`;
}
