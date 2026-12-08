"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

export interface MultiSelectFilterOption {
  value: string;
  label: string;
}

interface MultiSelectFilterDropdownProps {
  label: string;
  allLabel: string;
  searchPlaceholder: string;
  options: MultiSelectFilterOption[];
  selectedValues: string[];
  onChange: (values: string[]) => void;
  ariaLabel?: string;
  align?: "left" | "right";
}

/**
 * Searchable multi-select dropdown for admin toolbar filters.
 */
export function MultiSelectFilterDropdown({
  label,
  allLabel,
  searchPlaceholder,
  options,
  selectedValues,
  onChange,
  ariaLabel,
  align = "left",
}: MultiSelectFilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  useEffect(() => {
    if (!open) {
      setSearch("");
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, search]);

  const selectedLabels = useMemo(() => {
    if (selectedValues.length === 0) return [];
    const byValue = new Map(options.map((opt) => [opt.value, opt.label]));
    return selectedValues.map((v) => byValue.get(v) || v);
  }, [options, selectedValues]);

  const buttonText =
    selectedValues.length === 0
      ? allLabel
      : selectedValues.length === 1
      ? selectedLabels[0]
      : `${label} (${selectedValues.length})`;

  const toggleValue = (value: string) => {
    if (selectedValues.includes(value)) {
      onChange(selectedValues.filter((v) => v !== value));
    } else {
      onChange([...selectedValues, value]);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full sm:w-auto">
      <button
        type="button"
        aria-label={ariaLabel || label}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full sm:w-auto min-w-[180px] max-w-full sm:max-w-[240px] flex items-center justify-between gap-2 text-xs rounded-xl px-3 py-2.5 border transition-colors bg-white font-medium cursor-pointer ${
          selectedValues.length > 0
            ? "border-[#FC7D00]/60 bg-orange-50/40 text-gray-900"
            : "border-gray-300 text-gray-800 hover:border-gray-400"
        }`}
      >
        <span className="truncate flex items-center gap-1.5">
          <span className="truncate">{buttonText}</span>
          {selectedValues.length > 1 && (
            <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[#FC7D00] text-white shrink-0">
              {selectedValues.length}
            </span>
          )}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {selectedValues.length > 0 && (
            <span
              role="button"
              tabIndex={-1}
              aria-label={`Limpiar ${label.toLowerCase()}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange([]);
              }}
              className="p-0.5 rounded-full hover:bg-orange-100 text-gray-400 hover:text-[#FC7D00] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </span>
      </button>

      {open && (
        <div
          className={`absolute ${
            align === "right" ? "right-0" : "left-0"
          } mt-1.5 w-full sm:w-72 bg-white border border-gray-200 rounded-xl shadow-xl z-40 overflow-hidden`}
        >
          <div className="p-2 border-b border-gray-100">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full text-xs pl-8 pr-7 py-2 rounded-lg border border-gray-200 bg-gray-50/70 focus:bg-white focus:border-[#FC7D00] outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => onChange([])}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                selectedValues.length === 0
                  ? "bg-orange-50 text-[#FC7D00] font-semibold"
                  : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              <span>{allLabel}</span>
              {selectedValues.length === 0 && <Check className="w-3.5 h-3.5 text-[#FC7D00]" />}
            </button>

            {filteredOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-gray-400">
                Sin resultados para &quot;{search}&quot;
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = selectedValues.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleValue(opt.value)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-orange-50/80 text-gray-900 font-semibold"
                        : "text-gray-700 hover:bg-gray-50 font-medium"
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? "bg-[#FC7D00] border-[#FC7D00] text-white"
                          : "border-gray-300 bg-white"
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[2.5]" />}
                    </span>
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })
            )}
          </div>

          {selectedValues.length > 0 && (
            <div className="px-2.5 py-2 border-t border-gray-100 bg-gray-50/60 flex items-center justify-between text-[11px]">
              <span className="text-gray-500 font-medium">
                {selectedValues.length}{" "}
                {selectedValues.length === 1 ? "seleccionado" : "seleccionados"}
              </span>
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[#FC7D00] hover:underline font-semibold cursor-pointer"
              >
                Limpiar
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
