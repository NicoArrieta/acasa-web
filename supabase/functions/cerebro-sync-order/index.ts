import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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

  const cerebroUrl = Deno.env.get("CEREBRO_API_URL");
  if (!cerebroUrl) {
    return new Response(
      JSON.stringify({
        synced: false,
        reason: "CEREBRO_API_URL no configurado en Supabase Edge Function Secrets.",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  try {
    const payload = await req.json();
    const cerebroSecret = Deno.env.get("CEREBRO_SYNC_SECRET");

    const res = await fetch(`${cerebroUrl.replace(/\/$/, "")}/api/ecommerce/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cerebroSecret ? { "x-acasa-web-secret": cerebroSecret } : {}),
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    return new Response(
      JSON.stringify({ synced: res.ok, status: res.status, data }),
      {
        status: res.ok ? 200 : 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error inesperado";
    return new Response(JSON.stringify({ synced: false, error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
