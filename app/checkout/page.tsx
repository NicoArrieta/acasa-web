"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import {
  formatCurrency,
  createOrderInSupabase,
  getStoredSettings,
  fetchStoreSettings,
  getEffectiveTransferDiscount,
} from "@/lib/store";
import { supabase } from "@/lib/supabase";
import {
  SHIPPING_REFERENCE_TEXT,
  resolveShippingSummary,
  resolveItemUnitPrice,
  calculateCheckoutTotal,
  buildCerebroOrderPayload,
  type ShippingOption,
  type PaymentOption,
} from "@/lib/checkout-helpers";
import { Order, StoreSettings } from "@/lib/types";
import {
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  Truck,
  CreditCard,
  AlertCircle,
  Loader2,
} from "lucide-react";

const MP_PUBLIC_KEY = process.env.NEXT_PUBLIC_MP_PUBLIC_KEY || "";

export default function CheckoutPage() {
  const { cart, subtotal, clearCart } = useCart();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    street: "",
    city: "",
    province: "Mendoza",
    postalCode: "",
  });

  const [shippingMethod, setShippingMethod] = useState<ShippingOption>("seller_shipping");
  const [paymentMethod, setPaymentMethod] = useState<PaymentOption>("mercadopago");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [mpReturnStatus, setMpReturnStatus] = useState<{
    status: "approved" | "pending" | "failure";
    orderNumber: string;
  } | null>(null);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() => getStoredSettings());

  useEffect(() => {
    setStoreSettings(getStoredSettings());
    fetchStoreSettings().then((s) => setStoreSettings(s));
    const handleSettingsUpdate = () => setStoreSettings(getStoredSettings());
    window.addEventListener("settings_updated", handleSettingsUpdate);

    // Leer retorno de Mercado Pago sin usar useSearchParams para mantener compatibilidad con output: export
    const params = new URLSearchParams(window.location.search);
    const mpStatus = params.get("mp_status");
    const orderParam = params.get("order") || "";
    if (mpStatus === "approved" || mpStatus === "pending" || mpStatus === "failure") {
      setMpReturnStatus({ status: mpStatus, orderNumber: orderParam });
      if (mpStatus === "approved" || mpStatus === "pending") {
        clearCart();
      }
    }

    return () => window.removeEventListener("settings_updated", handleSettingsUpdate);
  }, []);

  const shippingSummary = resolveShippingSummary(shippingMethod);

  const computedTransferSavings = cart.reduce((acc, item) => {
    const tInfo = getEffectiveTransferDiscount(item.product, storeSettings);
    if (!tInfo.enabled || tInfo.percent <= 0) return acc;
    const itemUnit = resolveItemUnitPrice(item);
    return acc + Math.round(itemUnit * item.quantity * (tInfo.percent / 100));
  }, 0);

  const transferBadgePercent = Number(storeSettings.transferDiscountPercent ?? 20);
  const transferDiscount = paymentMethod === "transfer" ? computedTransferSavings : 0;
  const finalTotal = calculateCheckoutTotal({ subtotal, transferDiscount });

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!formData.name || !formData.email || !formData.phone) {
      setSubmitError("Por favor completá tus datos de contacto.");
      return;
    }

    setIsSubmitting(true);
    try {
      const newOrder: Order = {
        id: `ord-${Date.now().toString().slice(-6)}`,
        orderNumber: `#${Math.floor(1000 + Math.random() * 9000)}`,
        customerName: formData.name,
        customerEmail: formData.email,
        customerPhone: formData.phone,
        shippingAddress: {
          street: formData.street || (shippingMethod === "showroom" ? "Showroom" : "A coordinar"),
          city: formData.city || "Mendoza",
          province: formData.province,
          postalCode: formData.postalCode || "5500",
        },
        shippingMethod: shippingSummary.label,
        shippingCost: shippingSummary.cost,
        paymentMethod:
          paymentMethod === "mercadopago"
            ? "Mercado Pago"
            : `Transferencia (-${transferBadgePercent}% OFF)`,
        items: [...cart],
        subtotal,
        total: finalTotal,
        status: "pending",
        createdAt: new Date().toLocaleString("es-AR"),
      };

      // 1. Persistir pedido en Supabase Web
      await createOrderInSupabase(newOrder);

      // 2. Sincronizar pedido hacia Cerebro (server-to-server vía Edge Function)
      try {
        await supabase.functions.invoke("cerebro-sync-order", {
          body: buildCerebroOrderPayload(newOrder, "pending"),
        });
      } catch (syncErr) {
        console.warn("[Checkout] No se pudo sincronizar con Cerebro:", syncErr);
      }

      // 3. Si eligió Mercado Pago, crear preferencia y redirigir a Checkout Pro
      if (paymentMethod === "mercadopago") {
        const { data: mpData, error: mpError } = await supabase.functions.invoke(
          "mercadopago-preference",
          {
            body: {
              orderId: newOrder.id,
              orderNumber: newOrder.orderNumber,
              backUrlBase: window.location.origin,
              payer: {
                name: formData.name,
                email: formData.email,
                phone: formData.phone,
              },
              items: cart.map((item) => ({
                id: item.variationSku || item.product.sku || item.product.id,
                title: item.product.title,
                quantity: item.quantity,
                unit_price: resolveItemUnitPrice(item),
              })),
            },
          }
        );

        const checkoutUrl = mpData?.initPoint || mpData?.sandboxInitPoint;
        if (mpError || !checkoutUrl) {
          setSubmitError(
            mpData?.error ||
              "Tu pedido quedó registrado, pero Mercado Pago aún no está habilitado en este entorno. Podés coordinar el pago con un vendedor."
          );
          setPlacedOrder(newOrder);
          setIsSuccess(true);
          clearCart();
          return;
        }

        window.location.href = checkoutUrl;
        return;
      }

      setPlacedOrder(newOrder);
      setIsSuccess(true);
      clearCart();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al procesar el pedido.";
      setSubmitError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (mpReturnStatus) {
    const isApproved = mpReturnStatus.status === "approved";
    const isPending = mpReturnStatus.status === "pending";
    return (
      <div className="w-[92%] max-w-[640px] mx-auto py-14 text-center space-y-5">
        <div
          className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto ${
            isApproved
              ? "bg-green-100 text-green-600"
              : isPending
              ? "bg-amber-100 text-amber-600"
              : "bg-red-100 text-red-600"
          }`}
        >
          {isApproved || isPending ? (
            <CheckCircle2 className="w-8 h-8" />
          ) : (
            <AlertCircle className="w-8 h-8" />
          )}
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold uppercase text-black">
          {isApproved
            ? "¡Pago aprobado con Mercado Pago!"
            : isPending
            ? "Pago pendiente de confirmación"
            : "No se pudo completar el pago"}
        </h1>
        <p className="text-sm text-gray-600">
          {mpReturnStatus.orderNumber ? (
            <>
              Orden <strong>{mpReturnStatus.orderNumber}</strong>.{" "}
            </>
          ) : null}
          {isApproved
            ? "Recibimos tu pago y nuestro equipo ya está procesando tu pedido."
            : isPending
            ? "Tu pago está en revisión por Mercado Pago. Te avisaremos apenas se acredite."
            : "Podés reintentar el pago o elegir transferencia bancaria."}
        </p>
        <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/"
            className="bg-black text-white text-xs uppercase tracking-widest font-bold px-6 py-3 rounded hover:bg-gray-800"
          >
            Volver a la tienda
          </Link>
          {mpReturnStatus.status === "failure" && (
            <Link
              href="/checkout"
              onClick={() => setMpReturnStatus(null)}
              className="bg-gray-100 text-black text-xs uppercase tracking-widest font-bold px-6 py-3 rounded hover:bg-gray-200"
            >
              Reintentar pago
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (isSuccess && placedOrder) {
    return (
      <div className="w-[92%] max-w-[680px] mx-auto py-14 text-center space-y-5">
        <div className="w-14 h-14 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <span className="inline-block text-xs uppercase tracking-widest text-green-700 font-bold bg-green-50 px-3 py-1 rounded-full">
          ¡Pedido Recibido con Éxito!
        </span>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold uppercase text-black">
          Gracias por tu compra, {placedOrder.customerName}
        </h1>
        <p className="text-sm text-gray-600">
          Tu orden es la <strong className="text-black">{placedOrder.orderNumber}</strong>. Hemos
          registrado los detalles para <strong>{placedOrder.customerEmail}</strong>.
        </p>

        {submitError && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs p-3 rounded text-left">
            {submitError}
          </div>
        )}

        <div className="bg-gray-50 border border-gray-200 rounded p-5 text-left text-sm space-y-2.5">
          <div className="flex justify-between border-b pb-2">
            <span className="text-gray-500">Método de Pago:</span>
            <span className="font-semibold">{placedOrder.paymentMethod}</span>
          </div>
          <div className="flex justify-between border-b pb-2">
            <span className="text-gray-500">Entrega / Envío:</span>
            <span className="font-semibold">{placedOrder.shippingMethod}</span>
          </div>
          <div className="flex justify-between border-b pb-2">
            <span className="text-gray-500">Dirección:</span>
            <span className="font-semibold">
              {placedOrder.shippingAddress.street}, {placedOrder.shippingAddress.city} (CP:{" "}
              {placedOrder.shippingAddress.postalCode})
            </span>
          </div>
          <div className="flex justify-between pt-1 text-base font-bold">
            <span>Total productos:</span>
            <span>{formatCurrency(placedOrder.total)}</span>
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/"
            className="bg-black text-white text-xs uppercase tracking-widest font-bold px-6 py-3 rounded hover:bg-gray-800"
          >
            Volver a la tienda
          </Link>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="w-[92%] max-w-[640px] mx-auto py-16 text-center space-y-4">
        <h2 className="font-heading text-2xl font-bold uppercase">
          No hay productos en tu carrito
        </h2>
        <p className="text-sm text-gray-500">
          Agregá productos desde el catálogo para iniciar la compra.
        </p>
        <Link
          href="/productos"
          className="inline-block bg-black text-white text-xs uppercase tracking-widest font-bold px-6 py-3 rounded hover:bg-gray-800"
        >
          Explorar Productos
        </Link>
      </div>
    );
  }

  return (
    <div className="w-[92%] max-w-[1280px] mx-auto py-8">
      <Link
        href="/productos"
        className="inline-flex items-center text-xs text-gray-500 hover:text-black mb-6 uppercase tracking-wider"
      >
        <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
        Continuar comprando
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Form */}
        <form onSubmit={handleSubmitOrder} className="lg:col-span-7 space-y-6">
          {/* 1. Contact Info */}
          <div className="bg-white p-5 sm:p-6 rounded border border-gray-200 space-y-4">
            <h3 className="font-heading text-base font-bold uppercase tracking-wider text-black flex items-center">
              <span className="w-6 h-6 rounded-full bg-black text-white text-xs flex items-center justify-center mr-2.5">
                1
              </span>
              Datos de Contacto
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ej: Martina González"
                  className="w-full text-sm p-2.5 border border-gray-300 rounded outline-none focus:border-black"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="tu@email.com"
                  className="w-full text-sm p-2.5 border border-gray-300 rounded outline-none focus:border-black"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">
                  Teléfono / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+54 261 123-4567"
                  className="w-full text-sm p-2.5 border border-gray-300 rounded outline-none focus:border-black"
                />
              </div>
            </div>
          </div>

          {/* 2. Shipping */}
          <div className="bg-white p-5 sm:p-6 rounded border border-gray-200 space-y-4">
            <h3 className="font-heading text-base font-bold uppercase tracking-wider text-black flex items-center">
              <span className="w-6 h-6 rounded-full bg-black text-white text-xs flex items-center justify-center mr-2.5">
                2
              </span>
              Entrega / Envío
            </h3>

            <div className="space-y-3">
              <label
                className={`flex items-start justify-between gap-3 p-4 border rounded cursor-pointer transition-all ${
                  shippingMethod === "seller_shipping"
                    ? "border-black bg-gray-50 ring-1 ring-black"
                    : "border-gray-200"
                }`}
              >
                <div className="flex items-start space-x-3">
                  <input
                    type="radio"
                    name="shipping"
                    checked={shippingMethod === "seller_shipping"}
                    onChange={() => setShippingMethod("seller_shipping")}
                    className="accent-black mt-1"
                  />
                  <div>
                    <p className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-[#c25e1a] shrink-0" />
                      <span>Consultar envío con el vendedor</span>
                    </p>
                    <p className="text-xs text-gray-600 mt-1">{SHIPPING_REFERENCE_TEXT}</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#c25e1a] whitespace-nowrap">
                  A consultar
                </span>
              </label>

              <label
                className={`flex items-center justify-between gap-3 p-4 border rounded cursor-pointer transition-all ${
                  shippingMethod === "showroom"
                    ? "border-black bg-gray-50 ring-1 ring-black"
                    : "border-gray-200"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <input
                    type="radio"
                    name="shipping"
                    checked={shippingMethod === "showroom"}
                    onChange={() => setShippingMethod("showroom")}
                    className="accent-black"
                  />
                  <div>
                    <p className="text-sm font-bold text-gray-900">Retiro Gratis en Showroom</p>
                    <p className="text-xs text-gray-500">Coordiná el retiro por nuestras sucursales.</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-green-700 whitespace-nowrap">GRATIS</span>
              </label>
            </div>

            {shippingMethod === "seller_shipping" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                    Calle y Altura *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.street}
                    onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                    placeholder="Av. San Martín 1234"
                    className="w-full text-sm p-2.5 border border-gray-300 rounded outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                    Código Postal *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.postalCode}
                    onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                    placeholder="5500"
                    className="w-full text-sm p-2.5 border border-gray-300 rounded outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                    Ciudad / Localidad *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="Godoy Cruz"
                    className="w-full text-sm p-2.5 border border-gray-300 rounded outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                    Provincia *
                  </label>
                  <select
                    value={formData.province}
                    onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                    className="w-full text-sm p-2.5 border border-gray-300 rounded outline-none bg-white"
                  >
                    <option value="Mendoza">Mendoza</option>
                    <option value="San Juan">San Juan</option>
                    <option value="San Luis">San Luis</option>
                    <option value="Córdoba">Córdoba</option>
                    <option value="Buenos Aires">Buenos Aires</option>
                    <option value="CABA">Ciudad Autónoma de Buenos Aires</option>
                    <option value="Otra">Otra provincia</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* 3. Payment Method */}
          <div className="bg-white p-5 sm:p-6 rounded border border-gray-200 space-y-4">
            <h3 className="font-heading text-base font-bold uppercase tracking-wider text-black flex items-center">
              <span className="w-6 h-6 rounded-full bg-black text-white text-xs flex items-center justify-center mr-2.5">
                3
              </span>
              Medio de Pago
            </h3>

            <div className="space-y-3">
              <label
                className={`flex items-start justify-between p-4 border rounded cursor-pointer transition-all ${
                  paymentMethod === "mercadopago"
                    ? "border-black bg-gray-50 ring-1 ring-black"
                    : "border-gray-200"
                }`}
              >
                <div className="flex items-start space-x-3">
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "mercadopago"}
                    onChange={() => setPaymentMethod("mercadopago")}
                    className="accent-black mt-1"
                  />
                  <div>
                    <p className="text-sm font-bold text-gray-900 flex flex-wrap items-center gap-2">
                      <CreditCard className="w-4 h-4 text-[#009ee3] shrink-0" />
                      <span>Mercado Pago</span>
                      <span className="bg-[#009ee3] text-white text-[11px] px-2 py-0.5 rounded font-bold">
                        6 cuotas sin interés · 18 fijas
                      </span>
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Tarjetas de crédito, débito o dinero en cuenta de Mercado Pago.
                      {MP_PUBLIC_KEY ? "" : " (Checkout Pro)"}
                    </p>
                  </div>
                </div>
              </label>

              <label
                className={`flex items-start justify-between p-4 border rounded cursor-pointer transition-all ${
                  paymentMethod === "transfer"
                    ? "border-black bg-gray-50 ring-1 ring-black"
                    : "border-gray-200"
                }`}
              >
                <div className="flex items-start space-x-3">
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "transfer"}
                    onChange={() => setPaymentMethod("transfer")}
                    className="accent-black mt-1"
                  />
                  <div>
                    <p className="text-sm font-bold text-gray-900 flex flex-wrap items-center gap-2">
                      <span>Transferencia Bancaria</span>
                      {computedTransferSavings > 0 && (
                        <span className="bg-green-600 text-white text-[11px] px-2 py-0.5 rounded font-bold">
                          Hasta {transferBadgePercent}% OFF
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Recibís los datos bancarios para transferir tras confirmar el pedido.
                    </p>
                  </div>
                </div>
              </label>
            </div>
          </div>

          {submitError && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded">
              {submitError}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-black text-white text-sm uppercase tracking-widest font-bold py-4 rounded hover:bg-gray-800 transition-all shadow-lg hover:shadow-xl disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Procesando pedido...</span>
              </>
            ) : paymentMethod === "mercadopago" ? (
              <span>PAGAR CON MERCADO PAGO ({formatCurrency(finalTotal)})</span>
            ) : (
              <span>CONFIRMAR PEDIDO ({formatCurrency(finalTotal)})</span>
            )}
          </button>
        </form>

        {/* Right: Summary */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-gray-50 p-5 sm:p-6 rounded border border-gray-200 space-y-4 lg:sticky lg:top-24">
            <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-black border-b pb-3">
              Resumen de Compra ({cart.length} {cart.length === 1 ? "item" : "items"})
            </h3>

            <div className="space-y-3 max-h-[35vh] overflow-y-auto pr-1">
              {cart.map((item, idx) => {
                const itemPrice = resolveItemUnitPrice(item);
                return (
                  <div key={idx} className="flex space-x-3 text-xs">
                    <img
                      src={item.product.images[0] || "/placeholder.jpg"}
                      alt={item.product.title}
                      className="w-12 h-12 object-cover rounded border shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 truncate">{item.product.title}</p>
                      {item.selectedVariations && (
                        <p className="text-[11px] text-gray-500">
                          {Object.values(item.selectedVariations).join(", ")}
                        </p>
                      )}
                      <p className="text-gray-500">Cant: {item.quantity}</p>
                    </div>
                    <span className="font-bold text-black whitespace-nowrap">
                      {formatCurrency(itemPrice * item.quantity)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="border-t pt-3 space-y-2 text-xs">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-gray-600 gap-2">
                <span>Envío</span>
                <span className="text-right font-medium text-[#c25e1a]">
                  {shippingSummary.displayCost}
                </span>
              </div>
              {transferDiscount > 0 && (
                <div className="flex justify-between text-green-700 font-semibold">
                  <span>Descuento Transferencia / Contado</span>
                  <span>-{formatCurrency(transferDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-black border-t pt-3">
                <span>Total Productos</span>
                <span>{formatCurrency(finalTotal)}</span>
              </div>
            </div>

            <div className="bg-white p-3 rounded border text-xs text-gray-500 space-y-1">
              <p className="flex items-center">
                <ShieldCheck className="w-4 h-4 text-black mr-1.5 shrink-0" />
                Compra 100% protegida y encriptada
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
