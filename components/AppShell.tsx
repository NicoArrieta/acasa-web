"use client";

import React, { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";
import Navbar from "./Navbar";
import Footer from "./Footer";
import CartDrawer from "./CartDrawer";
import WhatsAppButton from "./WhatsAppButton";
import AnalyticsTracker from "./AnalyticsTracker";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");
  const isGateway = pathname === "/";

  useEffect(() => {
    try {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    } catch (_) {}
  }, [pathname]);

  if (isAdmin) {
    return <main className="min-h-screen bg-gray-50">{children}</main>;
  }

  if (isGateway) {
    return (
      <div className="flex flex-col h-[100dvh] max-h-[100dvh] overflow-hidden bg-black">
        <Suspense fallback={null}>
          <AnalyticsTracker />
        </Suspense>
        <main className="h-full w-full">{children}</main>
        <CartDrawer />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen">
      <Suspense fallback={null}>
        <AnalyticsTracker />
      </Suspense>
      <Suspense fallback={<div className="h-[10vh] bg-black" />}>
        <Navbar />
      </Suspense>
      <CartDrawer />
      <main className="flex-grow">{children}</main>
      <Footer />
      <WhatsAppButton />
    </div>
  );
}
