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
        <div className="w-[90%] mx-auto py-[12vh] text-center text-gray-500 text-sm">
          Cargando producto...
        </div>
      }
    >
      <DynamicProductContent />
    </Suspense>
  );
}
