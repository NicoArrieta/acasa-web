"use client";

import React, { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Lock, Mail, Eye, EyeOff, ArrowRight, ArrowLeft, AlertCircle } from "lucide-react";

/**
 * Branded login screen for the Acasa Admin Suite backed by Supabase Auth.
 */
export default function AdminLoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg("Ingresá tu email y contraseña.");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("invalid login credentials")) {
          setErrorMsg("Email o contraseña incorrectos.");
        } else if (msg.includes("email not confirmed")) {
          setErrorMsg("El usuario todavía no confirmó su email.");
        } else {
          setErrorMsg(error.message);
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo iniciar sesión. Intentá nuevamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f3f1] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-gray-200/90 shadow-xl overflow-hidden">
        <div className="bg-[#FC7D00] px-7 py-6 text-white">
          <div className="flex items-center justify-between">
            <div className="bg-white px-3 py-1.5 rounded-xl shadow-sm inline-flex items-center justify-center">
              <img
                src="/logo-tight.png"
                alt="Acasa"
                className="h-7 w-auto object-contain"
              />
            </div>
            <span className="text-[10px] uppercase px-2.5 py-1 rounded-full bg-[#b85000] text-white font-bold tracking-wider">
              Admin Suite
            </span>
          </div>
          <h1 className="font-heading text-xl font-bold uppercase tracking-wider mt-4">
            Iniciar Sesión
          </h1>
          <p className="text-xs text-white/85 mt-1">
            Accedé al panel de gestión y visualizá fichas de productos deshabilitados.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-7 space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="admin-login-email"
              className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1.5"
            >
              Correo electrónico
            </label>
            <div className="relative">
              <Mail
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              />
              <input
                id="admin-login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@acasatienda.com.ar"
                className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-300 rounded-xl outline-none focus:border-[#FC7D00] focus:ring-2 focus:ring-[#FC7D00]/15 transition-all"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-login-password"
              className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1.5"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              />
              <input
                id="admin-login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-10 py-2.5 text-sm border border-gray-300 rounded-xl outline-none focus:border-[#FC7D00] focus:ring-2 focus:ring-[#FC7D00]/15 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                aria-label={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#FC7D00] hover:bg-[#e66c00] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
          >
            <span>{loading ? "Ingresando..." : "Ingresar al Panel"}</span>
            {!loading && <ArrowRight size={15} />}
          </button>

          <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
            <Link
              href="/"
              className="inline-flex items-center gap-1 hover:text-[#FC7D00] font-semibold transition-colors"
            >
              <ArrowLeft size={13} />
              <span>Volver a la tienda</span>
            </Link>
            <span>Acceso con Supabase Auth</span>
          </div>
        </form>
      </div>
    </div>
  );
}
