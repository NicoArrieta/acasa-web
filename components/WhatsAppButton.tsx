"use client";

import React, { useState, useEffect } from "react";
import WhatsAppIcon from "./WhatsAppIcon";
import { trackAnalyticsEvent } from "@/lib/supabase";
import { usePathname } from "next/navigation";
import { StoreSettings } from "@/lib/types";
import { getStoredSettings, fetchStoreSettings, getWhatsappNumberForLine } from "@/lib/store";

export default function WhatsAppButton() {
  const pathname = usePathname();
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() => getStoredSettings());
  const [activeLinea, setActiveLinea] = useState<"practica" | "premium" | "general">("general");

  useEffect(() => {
    const resolveLinea = () => {
      if (pathname?.startsWith("/compra-facil") || pathname?.startsWith("/practica")) {
        setActiveLinea("practica");
      } else if (pathname?.startsWith("/interiorismo") || pathname?.startsWith("/premium")) {
        setActiveLinea("premium");
      } else if (typeof window !== "undefined") {
        const urlParams = new URLSearchParams(window.location.search);
        const q = urlParams.get("linea");
        if (q === "practica" || q === "premium") {
          setActiveLinea(q);
          return;
        }
        const stored = localStorage.getItem("acasa_line");
        if (stored === "practica" || stored === "premium") {
          setActiveLinea(stored);
        } else {
          setActiveLinea("general");
        }
      }
    };

    resolveLinea();
    setStoreSettings(getStoredSettings());
    fetchStoreSettings().then((s) => setStoreSettings(s));

    const handleSettingsUpdate = () => setStoreSettings(getStoredSettings());
    const handleLineChange = (e: any) => {
      if (e?.detail === "practica" || e?.detail === "premium") {
        setActiveLinea(e.detail);
      }
    };

    window.addEventListener("settings_updated", handleSettingsUpdate);
    window.addEventListener("acasa_line_changed", handleLineChange);
    return () => {
      window.removeEventListener("settings_updated", handleSettingsUpdate);
      window.removeEventListener("acasa_line_changed", handleLineChange);
    };
  }, [pathname]);

  const phoneNumber = getWhatsappNumberForLine(activeLinea, storeSettings);
  const message = "Hola! Quisiera consultar sobre un producto de Acasa Tienda.";
  const url = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;

  const handleClick = () => {
    trackAnalyticsEvent({
      event_type: "whatsapp_click",
      linea: activeLinea,
      path: pathname || "/",
      metadata: {
        source: "floating_button",
        phone: phoneNumber,
      },
    });
  };

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      onClick={handleClick}
      aria-label="Contactar por WhatsApp"
      className="fixed bottom-[2.5vh] right-[4vw] sm:right-[2vw] z-40 bg-[#25D366] text-white p-[3vw] sm:p-[0.8vw] min-p-[14px] rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200 flex items-center justify-center group"
    >
      <WhatsAppIcon className="w-[6.5vw] sm:w-[2.2vw] lg:w-[1.8vw] h-[6.5vw] sm:h-[2.2vw] lg:h-[1.8vw] min-w-[26px] min-h-[26px] text-white" />
      <span className="hidden sm:inline max-w-0 overflow-hidden whitespace-nowrap group-hover:max-w-xs transition-all duration-300 ease-in-out px-0 group-hover:px-[0.6vw] text-[0.75vw] font-semibold">
        ¿Hablamos por WhatsApp?
      </span>
    </a>
  );
}
