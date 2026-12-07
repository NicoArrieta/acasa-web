"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import SingleProductClient from "@/components/SingleProductClient";

function DynamicProductContent() {
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug") || "";
  return <SingleProductClient slug={slug} />;
}

export default function DynamicProductPage() {
  return (
    <Suspense
      fallback={
        <div className="w-[90%] max-w-[1280px] mx-auto py-[4vh] sm:py-[6vh] animate-pulse">
          <div className="h-9 bg-gray-100 rounded w-2/5 mb-6" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 aspect-square bg-gray-100 rounded-lg" />
            <div className="lg:col-span-5 space-y-4">
              <div className="h-8 bg-orange-50 rounded w-1/2" />
              <div className="h-6 bg-gray-100 rounded w-1/3" />
              <div className="h-24 bg-gray-100 rounded w-full" />
              <div className="h-12 bg-gray-100 rounded w-full" />
            </div>
          </div>
        </div>
      }
    >
      <DynamicProductContent />
    </Suspense>
  );
}
