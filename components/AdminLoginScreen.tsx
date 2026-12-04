"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { AdminUser } from "@/lib/types";
import { loginAdminUser } from "@/lib/admin-auth";
import PasswordInput from "@/components/PasswordInput";
import { Lock, LogIn, AlertCircle, ArrowLeft } from "lucide-react";

interface AdminLoginScreenProps {
  initialError?: string | null;
  onAuthenticated: (user: AdminUser) => void;
}

export default function AdminLoginScreen({
  initialError,
  onAuthenticated,
}: AdminLoginScreenProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(initialError || null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setError(initialError || null);
  }, [initialError]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await loginAdminUser({ username, password });
      if (!res.success || !res.user) {
        setError(res.error || "No se pudo iniciar sesión.");
        return;
      }
      onAuthenticated(res.user);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f8] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200/80 shadow-xl overflow-hidden">
        <div className="bg-[#FC7D00] px-6 py-5 text-white flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <Lock size={20} />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/85 block">
              ADMIN SUITE · ACASA
            </span>
            <h1 className="font-heading text-base font-bold uppercase tracking-wider">
              Acceso al Panel
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <p className="text-gray-600 leading-relaxed">
            Ingresá con tu nombre de usuario y clave para administrar Acasa Tienda.
          </p>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start space-x-2">
              <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          <div>
            <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
              Nombre de usuario *
            </label>
            <input
              type="text"
              required
              autoFocus
              autoComplete="username"
              value={username}
              onChange={(e) => {
                setError(null);
                setUsername(e.target.value);
              }}
              placeholder="Ej: nico.admin"
              className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black bg-gray-50/40 focus:bg-white font-medium"
            />
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
              Clave *
            </label>
            <PasswordInput
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setError(null);
                setPassword(e.target.value);
              }}
              placeholder="Ingresá tu clave"
              className="p-3 border border-gray-200 rounded-xl outline-none focus:border-black bg-gray-50/40 focus:bg-white font-medium"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 rounded-xl bg-[#FC7D00] hover:bg-[#e66c00] text-white font-bold uppercase tracking-wider shadow-md flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:opacity-60"
          >
            <LogIn size={16} />
            <span>{isSubmitting ? "Verificando..." : "Iniciar Sesión"}</span>
          </button>

          <div className="pt-2 border-t border-gray-100 text-center">
            <Link
              href="/"
              className="inline-flex items-center space-x-1.5 text-gray-500 hover:text-black font-medium transition-colors"
            >
              <ArrowLeft size={13} />
              <span>Volver a la tienda pública</span>
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
