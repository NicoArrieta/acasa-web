"use client";

import React, { useState, useRef, useEffect } from "react";
import { Supplier } from "@/lib/types";
import { createSupplierInSupabase } from "@/lib/store";
import { validateSupplierName } from "@/lib/suppliers-utils";
import { Truck, Search, ChevronDown, Plus, Check, X, AlertCircle } from "lucide-react";

interface SupplierSelectorFieldProps {
  suppliers: Supplier[];
  value?: string | null;
  onChange: (supplierId: string | null) => void;
  onSupplierCreated?: (supplier: Supplier) => void;
}

export default function SupplierSelectorField({
  suppliers,
  value,
  onChange,
  onSupplierCreated,
}: SupplierSelectorFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Quick create modal state (stays inside product edit without losing unsaved changes)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newContact, setNewContact] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const selectedSupplier = suppliers.find((s) => s.id === value) || null;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredSuppliers = suppliers.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return s.name.toLowerCase().includes(q) || (s.contact && s.contact.toLowerCase().includes(q));
  });

  const handleOpenCreateModal = () => {
    setNewName("");
    setNewContact("");
    setCreateError(null);
    setIsOpen(false);
    setIsCreateModalOpen(true);
  };

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const validation = validateSupplierName(newName, suppliers);
    if (!validation.valid) {
      setCreateError(validation.error || "Nombre inválido.");
      return;
    }

    setIsCreating(true);
    setCreateError(null);
    try {
      const res = await createSupplierInSupabase({
        name: newName,
        contact: newContact,
      });
      if (!res.success || !res.data) {
        setCreateError(res.error || "No se pudo crear el proveedor.");
        return;
      }

      onSupplierCreated?.(res.data);
      onChange(res.data.id);
      setIsCreateModalOpen(false);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-2 pt-1" ref={containerRef}>
      <div className="flex items-center justify-between gap-2">
        <label className="block font-semibold text-gray-700 uppercase tracking-wider text-[11px]">
          Proveedor del Producto (Opcional · Máximo 1)
        </label>
        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="inline-flex items-center space-x-1 text-[11px] font-bold text-[#FC7D00] hover:text-[#e66c00] cursor-pointer"
        >
          <Plus size={13} />
          <span>Crear proveedor</span>
        </button>
      </div>

      <div className="relative">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className="w-full p-3 border border-gray-200 rounded-xl bg-gray-50/30 hover:bg-white focus:border-black text-left flex items-center justify-between text-xs transition-all cursor-pointer"
          >
            <span className="flex items-center space-x-2 min-w-0">
              <Truck size={15} className={selectedSupplier ? "text-[#FC7D00] flex-shrink-0" : "text-gray-400 flex-shrink-0"} />
              <span className={`truncate ${selectedSupplier ? "font-bold text-gray-900" : "text-gray-500"}`}>
                {selectedSupplier ? selectedSupplier.name : "Sin proveedor"}
              </span>
            </span>
            <ChevronDown size={15} className={`text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
          </button>

          {selectedSupplier && (
            <button
              type="button"
              onClick={() => onChange(null)}
              title="Quitar proveedor"
              className="p-3 border border-gray-200 rounded-xl text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer flex-shrink-0"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {isOpen && (
          <div className="absolute z-30 mt-1.5 w-full bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
            <div className="p-2.5 border-b border-gray-100 bg-gray-50/70">
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar proveedor..."
                  className="w-full pl-8 pr-3 py-2 text-xs border border-gray-200 rounded-lg outline-none focus:border-black bg-white"
                />
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto divide-y divide-gray-50">
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  setIsOpen(false);
                }}
                className={`w-full px-3.5 py-2.5 text-left text-xs flex items-center justify-between hover:bg-gray-50 cursor-pointer ${
                  !selectedSupplier ? "bg-orange-50/50 font-bold text-gray-900" : "text-gray-600"
                }`}
              >
                <span>Sin proveedor</span>
                {!selectedSupplier && <Check size={14} className="text-[#FC7D00]" />}
              </button>

              {filteredSuppliers.length === 0 ? (
                <div className="px-3.5 py-4 text-center text-xs text-gray-400">
                  No se encontraron proveedores para &ldquo;{searchQuery}&rdquo;
                </div>
              ) : (
                filteredSuppliers.map((sup) => {
                  const isSelected = value === sup.id;
                  return (
                    <button
                      key={sup.id}
                      type="button"
                      onClick={() => {
                        onChange(sup.id);
                        setIsOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left text-xs flex items-center justify-between hover:bg-gray-50 cursor-pointer ${
                        isSelected ? "bg-orange-50/70 font-bold text-gray-900" : "text-gray-700"
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <span className="block truncate">{sup.name}</span>
                        {sup.contact && (
                          <span className="block text-[10px] text-gray-400 truncate">{sup.contact}</span>
                        )}
                      </div>
                      {isSelected && <Check size={14} className="text-[#FC7D00] flex-shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal inline de creación rápida */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-[#faf9f8]">
              <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                Crear Proveedor
              </h4>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {createError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start space-x-2">
                  <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
                  <span className="font-medium">{createError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                  Nombre del Proveedor *
                </label>
                <input
                  type="text"
                  autoFocus
                  value={newName}
                  onChange={(e) => {
                    setCreateError(null);
                    setNewName(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleQuickCreate(e);
                    }
                  }}
                  placeholder="Ej: Carpintería Andes"
                  className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black bg-gray-50/40 focus:bg-white font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                  Contacto (opcional)
                </label>
                <input
                  type="text"
                  value={newContact}
                  onChange={(e) => setNewContact(e.target.value)}
                  placeholder="Teléfono, email o referente"
                  className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black bg-gray-50/40 focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end space-x-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-semibold hover:bg-gray-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isCreating}
                  onClick={handleQuickCreate}
                  className="px-5 py-2.5 rounded-xl bg-[#FC7D00] hover:bg-[#e66c00] text-white font-bold uppercase tracking-wider shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Check size={14} />
                  <span>{isCreating ? "Creando..." : "Crear y Asignar"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
