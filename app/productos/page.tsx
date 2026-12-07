"use client";

import React, { Suspense } from "react";
import ProductsCatalog from "@/components/ProductsCatalog";

export default function CatalogPage() {
  return (
    <Suspense
      fallback={
        <div className="w-[90%] mx-auto py-[4vh] grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 animate-pulse">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-gray-100 overflow-hidden">
              <div className="aspect-square bg-gray-100" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-gray-100 rounded w-3/4 mx-auto" />
                <div className="h-4 bg-gray-100 rounded w-1/2 mx-auto" />
              </div>
            </div>
          ))}
        </div>
      }
    >
      <ProductsCatalog />
    </Suspense>
  );
}
