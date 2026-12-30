import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-signature, x-request-id",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

async function verifyWebhookSignature(
  req: Request,
  dataId: string,
  secret: string
): Promise<boolean> {
  const xSignature = req.headers.get("x-signature");
  const xRequestId = req.headers.get("x-request-id");
  if (!xSignature || !xRequestId) return false;

  const parts = Object.fromEntries(
    xSignature.split(",").map((part) => {
      const [k, v] = part.trim().split("=");
      return [k, v];
    })
  );

  const ts = parts["ts"];
  const v1 = parts["v1"];
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signatureBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(manifest));
  const computedHex = Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return computedHex === v1;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const mpAccessToken = Deno.env.get("MP_ACCESS_TOKEN");
  if (!mpAccessToken) {
    return new Response(JSON.stringify({ error: "MP_ACCESS_TOKEN not configured" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const url = new URL(req.url);
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const topic = body?.type || body?.topic || url.searchParams.get("topic") || url.searchParams.get("type");
    const dataId = String(
      body?.data?.id || url.searchParams.get("data.id") || url.searchParams.get("id") || ""
    );

    if (!dataId) {
      return new Response(JSON.stringify({ ok: true, ignored: "no data id" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const webhookSecret = Deno.env.get("MP_WEBHOOK_SECRET");
    if (webhookSecret) {
      const valid = await verifyWebhookSignature(req, dataId, webhookSecret);
      if (!valid) {
        return new Response(JSON.stringify({ error: "Invalid signature" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    if (topic && topic !== "payment") {
      return new Response(JSON.stringify({ ok: true, ignoredTopic: topic }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const paymentRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, {
      headers: { Authorization: `Bearer ${mpAccessToken}` },
    });
    if (!paymentRes.ok) {
      const errText = await paymentRes.text();
      return new Response(JSON.stringify({ error: "Failed to fetch payment", details: errText }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payment = await paymentRes.json();
    const mpStatus = String(payment.status || "");
    const externalRef = String(payment.external_reference || "");
    const webOrderStatus =
      mpStatus === "approved"
        ? "processing"
        : mpStatus === "rejected" || mpStatus === "cancelled"
        ? "cancelled"
        : "pending";

    // 1. Actualizar system/orders.json en Supabase Storage si tenemos service role key
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (supabaseUrl && serviceRoleKey && externalRef) {
      const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
      const { data: blob } = await supabaseAdmin.storage.from("media").download("system/orders.json");
      if (blob) {
        const ordersText = await blob.text();
        const orders = JSON.parse(ordersText);
        if (Array.isArray(orders)) {
          const updatedOrders = orders.map((ord: Record<string, unknown>) =>
            ord.orderNumber === externalRef || ord.id === externalRef
              ? { ...ord, status: webOrderStatus, mpPaymentId: String(payment.id), mpStatus }
              : ord
          );
          await supabaseAdmin.storage
            .from("media")
            .upload("system/orders.json", JSON.stringify(updatedOrders), {
              contentType: "application/json",
              upsert: true,
            });
        }
      }
    }

    // 2. Notificar a Cerebro si está configurado CEREBRO_API_URL
    const cerebroUrl = Deno.env.get("CEREBRO_API_URL");
    const cerebroSecret = Deno.env.get("CEREBRO_SYNC_SECRET");
    if (cerebroUrl && externalRef) {
      await fetch(`${cerebroUrl.replace(/\/$/, "")}/api/ecommerce/orders`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(cerebroSecret ? { "x-acasa-web-secret": cerebroSecret } : {}),
        },
        body: JSON.stringify({
          webOrderNumber: externalRef,
          mpPaymentId: String(payment.id),
          mpStatus,
          amount: Number(payment.transaction_amount || 0),
        }),
      }).catch(() => null);
    }

    return new Response(
      JSON.stringify({ ok: true, externalRef, mpStatus, webOrderStatus }),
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
