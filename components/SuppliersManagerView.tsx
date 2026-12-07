"use client";

import React, { useState, useEffect } from "react";
import { Product, Supplier } from "@/lib/types";
import {
  getStoredSuppliers,
  fetchSuppliers,
  createSupplierInSupabase,
  updateSupplierInSupabase,
  deleteSupplierFromSupabase,
  getStoredProducts,
  fetchProducts,
} from "@/lib/store";
import { validateSupplierName } from "@/lib/suppliers-utils";
import {
  Truck,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Package,
  Search,
  AlertCircle,
} from "lucide-react";

export default function SuppliersManagerView() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");

  // Create / Edit Form State
  const [editingSupplier, setEditingSupplier] = useState<Partial<Supplier> | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    loadData();
    fetchSuppliers().then((list) => setSuppliers(list));
    fetchProducts().then((prods) => setProducts(prods));
    const handleUpdate = () => loadData();
    window.addEventListener("suppliers_updated", handleUpdate);
    window.addEventListener("products_updated", handleUpdate);
    return () => {
      window.removeEventListener("suppliers_updated", handleUpdate);
      window.removeEventListener("products_updated", handleUpdate);
    };
  }, []);

  const loadData = () => {
    setSuppliers(getStoredSuppliers());
    setProducts(getStoredProducts());
  };

  const getProductCountForSupplier = (supplierId: string) => {
    return products.filter((p) => p.supplierId === supplierId).length;
  };

  const handleStartCreate = () => {
    setIsCreating(true);
    setFormError(null);
    setEditingSupplier({
      name: "",
      contact: "",
      notes: "",
    });
  };

  const handleStartEdit = (sup: Supplier) => {
    setIsCreating(false);
    setFormError(null);
    setEditingSupplier({ ...sup });
  };

  const handleCloseForm = () => {
    setEditingSupplier(null);
    setIsCreating(false);
    setFormError(null);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSupplier) return;

    const validation = validateSupplierName(
      editingSupplier.name || "",
      suppliers,
      isCreating ? undefined : editingSupplier.id
    );
    if (!validation.valid) {
      setFormError(validation.error || "Nombre inválido.");
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      const res = isCreating
        ? await createSupplierInSupabase({
            name: editingSupplier.name || "",
            contact: editingSupplier.contact,
            notes: editingSupplier.notes,
          })
        : await updateSupplierInSupabase({
            ...(editingSupplier as Supplier),
            name: editingSupplier.name || "",
            contact: editingSupplier.contact,
            notes: editingSupplier.notes,
          });

      if (!res.success) {
        setFormError(res.error || "No se pudo guardar el proveedor.");
        return;
      }

      handleCloseForm();
      setStatusMessage(
        isCreating
          ? `Proveedor "${res.data?.name || validation.trimmedName}" creado.`
          : `Proveedor "${res.data?.name || validation.trimmedName}" actualizado.`
      );
      setTimeout(() => setStatusMessage(null), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSupplier = async (sup: Supplier) => {
    const count = getProductCountForSupplier(sup.id);
    const confirmMsg =
      count > 0
        ? `¿Eliminar el proveedor "${sup.name}"? Tiene ${count} producto(s) asociado(s) que pasarán a quedar "Sin proveedor".`
        : `¿Eliminar el proveedor "${sup.name}"?`;

    if (!confirm(confirmMsg)) return;

    const res = await deleteSupplierFromSupabase(sup.id);
    if (!res.success) {
      alert(res.error || "Error al eliminar proveedor.");
      return;
    }
    setStatusMessage(`Proveedor "${sup.name}" eliminado.`);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const filteredSuppliers = suppliers.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      (s.contact && s.contact.toLowerCase().includes(q)) ||
      (s.notes && s.notes.toLowerCase().includes(q))
    );
  });

  return (
    <div className="w-[96%] sm:w-[97%] mx-auto space-y-4 animate-fadeIn">
      {/* Header Bar */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3.5">
          <div className="w-11 h-11 rounded-2xl bg-orange-50 border border-orange-200/70 flex items-center justify-center text-[#FC7D00]">
            <Truck size={22} />
          </div>
          <div>
            <h3 className="font-heading text-base sm:text-lg font-bold text-gray-900 uppercase tracking-wide">
              Catálogo de Proveedores
            </h3>
            <p className="text-xs text-gray-500">
              Clasificación interna independiente de categorías. Máximo un proveedor por producto.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative sm:w-64">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar proveedor..."
              className="w-full text-xs pl-9 pr-8 py-2.5 border border-gray-300 rounded-xl outline-none focus:border-black bg-white"
            />
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                title="Limpiar búsqueda"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleStartCreate}
            className="bg-[#FC7D00] hover:bg-[#e66c00] text-white text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded-xl flex items-center justify-center space-x-2 transition-all shadow-sm cursor-pointer"
          >
            <Plus size={16} />
            <span>Nuevo Proveedor</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold px-4 py-3 rounded-xl flex items-center space-x-2">
          <Check size={15} className="text-emerald-600 flex-shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Create / Edit Modal */}
      {editingSupplier && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-[#faf9f8]">
              <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                {isCreating ? "Nuevo Proveedor" : `Editar: ${editingSupplier.name}`}
              </h4>
              <button
                type="button"
                onClick={handleCloseForm}
                className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start space-x-2">
                  <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
                  <span className="font-medium">{formError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                  Nombre del Proveedor *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={editingSupplier.name || ""}
                  onChange={(e) => {
                    setFormError(null);
                    setEditingSupplier({ ...editingSupplier, name: e.target.value });
                  }}
                  placeholder="Ej: Maderas del Sur"
                  className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black bg-gray-50/40 focus:bg-white font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                  Contacto (opcional)
                </label>
                <input
                  type="text"
                  value={editingSupplier.contact || ""}
                  onChange={(e) => setEditingSupplier({ ...editingSupplier, contact: e.target.value })}
                  placeholder="Teléfono, email o referente"
                  className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black bg-gray-50/40 focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                  Notas internas (opcional)
                </label>
                <textarea
                  rows={3}
                  value={editingSupplier.notes || ""}
                  onChange={(e) => setEditingSupplier({ ...editingSupplier, notes: e.target.value })}
                  placeholder="Plazos de entrega, condiciones, observaciones..."
                  className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black bg-gray-50/40 focus:bg-white resize-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-semibold hover:bg-gray-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl bg-[#FC7D00] hover:bg-[#e66c00] text-white font-bold uppercase tracking-wider shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Check size={14} />
                  <span>{isSaving ? "Guardando..." : isCreating ? "Crear Proveedor" : "Guardar Cambios"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Suppliers List */}
      {filteredSuppliers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200/80 p-12 text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center text-gray-400 mx-auto">
            <Truck size={22} />
          </div>
          <p className="text-sm font-bold text-gray-800">
            {search.trim()
              ? "No se encontraron proveedores para esa búsqueda"
              : "Todavía no hay proveedores cargados"}
          </p>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Creá tu catálogo de proveedores para asignarlos luego a cada mueble desde la edición de producto.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSuppliers.map((sup) => {
            const count = getProductCountForSupplier(sup.id);
            return (
              <div
                key={sup.id}
                className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm flex flex-col justify-between space-y-4 hover:border-gray-300 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-gray-900 truncate">{sup.name}</h4>
                      <span className="text-[10px] font-mono text-gray-400 block truncate">/{sup.slug}</span>
                    </div>
                    <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 text-[11px] font-bold flex-shrink-0">
                      <Package size={12} className="text-[#FC7D00]" />
                      <span>{count}</span>
                    </span>
                  </div>

                  {sup.contact && (
                    <p className="text-xs text-gray-600 truncate">
                      <span className="font-semibold text-gray-500">Contacto:</span> {sup.contact}
                    </p>
                  )}
                  {sup.notes && (
                    <p className="text-xs text-gray-500 line-clamp-2">{sup.notes}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                  <span className="text-[11px] text-gray-400">
                    {count === 1 ? "1 producto asociado" : `${count} productos asociados`}
                  </span>
                  <div className="flex items-center space-x-1">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(sup)}
                      className="p-2 text-gray-500 hover:text-black hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                      title="Editar proveedor"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSupplier(sup)}
                      className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      title="Eliminar proveedor"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
