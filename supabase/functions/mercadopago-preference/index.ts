import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface PreferenceItemInput {
  id?: string;
  title: string;
  quantity: number;
  unit_price: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const mpAccessToken = Deno.env.get("MP_ACCESS_TOKEN");
  if (!mpAccessToken) {
    return new Response(
      JSON.stringify({
        error: "MP_ACCESS_TOKEN no configurado en Supabase Edge Function Secrets.",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  try {
    const body = await req.json();
    const {
      orderId,
      orderNumber,
      items,
      payer,
      backUrlBase,
    }: {
      orderId: string;
      orderNumber: string;
      items: PreferenceItemInput[];
      payer?: { name?: string; email?: string; phone?: string };
      backUrlBase?: string;
    } = body;

    if (!orderId || !Array.isArray(items) || items.length === 0) {
      return new Response(
        JSON.stringify({ error: "Faltan orderId o items para crear la preferencia." }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const notificationUrl = supabaseUrl
      ? `${supabaseUrl.replace(/\/$/, "")}/functions/v1/mercadopago-webhook`
      : undefined;

    const cleanBase = (backUrlBase || "https://acasatienda.com.ar").replace(/\/$/, "");
    const encodedOrder = encodeURIComponent(orderNumber || orderId);

    const mpPayload: Record<string, unknown> = {
      items: items.map((item) => ({
        id: item.id || undefined,
        title: String(item.title || "Producto Acasa").slice(0, 250),
        quantity: Math.max(1, Number(item.quantity) || 1),
        currency_id: "ARS",
        unit_price: Math.max(0, Number(item.unit_price) || 0),
      })),
      payer: {
        name: payer?.name || undefined,
        email: payer?.email || undefined,
      },
      external_reference: orderNumber || orderId,
      metadata: {
        web_order_id: orderId,
        web_order_number: orderNumber,
      },
      back_urls: {
        success: `${cleanBase}/checkout/?mp_status=approved&order=${encodedOrder}`,
        pending: `${cleanBase}/checkout/?mp_status=pending&order=${encodedOrder}`,
        failure: `${cleanBase}/checkout/?mp_status=failure&order=${encodedOrder}`,
      },
      auto_return: "approved",
      statement_descriptor: "ACASA DISENO",
      ...(notificationUrl ? { notification_url: notificationUrl } : {}),
    };

    const mpRes = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(mpPayload),
    });

    const mpData = await mpRes.json();
    if (!mpRes.ok) {
      return new Response(
        JSON.stringify({
          error: mpData?.message || "Error al crear preferencia en Mercado Pago",
          details: mpData,
        }),
        {
          status: mpRes.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        preferenceId: mpData.id,
        initPoint: mpData.init_point,
        sandboxInitPoint: mpData.sandbox_init_point,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error inesperado";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
