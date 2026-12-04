import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const USERNAME_REGEX = /^[a-zA-Z0-9._-]+$/;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

function usernameToInternalEmail(username: string): string {
  return `${normalizeUsername(username)}@admin.acasa.internal`;
}

function mapAdminUser(user: any) {
  const fallbackUsername = user.email ? String(user.email).split("@")[0] : "";
  return {
    id: user.id,
    username: user.user_metadata?.username || fallbackUsername,
    displayName: user.user_metadata?.display_name || undefined,
    createdAt: user.created_at,
    updatedAt: user.updated_at || undefined,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Método no permitido." }, 405);
  }

  const rawSupabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const supabaseUrl = rawSupabaseUrl.replace(/^https?:\/\/(127\.0\.0\.1|localhost):\d+/, "http://kong:8000");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Configuración de servidor incompleta." }, 500);
  }

  const authHeader = req.headers.get("Authorization") || "";
  const jwt = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!jwt) {
    return jsonResponse({ error: "No autorizado." }, 401);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let authRes: Response;
  try {
    authRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${jwt}`,
        apikey: serviceRoleKey,
      },
    });
  } catch (err) {
    return jsonResponse({ error: `Error validando sesión: ${String(err)}` }, 502);
  }
  if (!authRes.ok) {
    return jsonResponse({ error: "Sesión inválida o expirada." }, 401);
  }
  const caller = await authRes.json();
  if (!caller?.id) {
    return jsonResponse({ error: "Sesión inválida o expirada." }, 401);
  }
  if (caller.app_metadata?.role !== "admin") {
    return jsonResponse({ error: "Acceso denegado: se requiere rol administrador." }, 403);
  }

  let payload: any = {};
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: "Cuerpo JSON inválido." }, 400);
  }

  const action = String(payload?.action || "");

  if (action === "list") {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (error) {
      return jsonResponse({ error: error.message || "Error listando usuarios." }, 500);
    }
    const admins = (data?.users || [])
      .filter((u: any) => u.app_metadata?.role === "admin")
      .map(mapAdminUser)
      .sort((a: any, b: any) => a.createdAt.localeCompare(b.createdAt));

    return jsonResponse({ users: admins }, 200);
  }

  if (action === "create") {
    const username = String(payload?.username || "").trim();
    const password = String(payload?.password || "");
    const displayName = String(payload?.displayName || "").trim();

    if (username.length < 3 || !USERNAME_REGEX.test(username)) {
      return jsonResponse(
        { error: "El usuario debe tener al menos 3 caracteres (letras, números, ., -, _)." },
        400
      );
    }
    if (password.length < 6) {
      return jsonResponse({ error: "La clave debe tener al menos 6 caracteres." }, 400);
    }

    const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (listErr) {
      return jsonResponse({ error: listErr.message }, 500);
    }

    const normalized = normalizeUsername(username);
    const email = usernameToInternalEmail(username);
    const dup = (listData?.users || []).find((u: any) => {
      const existing = normalizeUsername(u.user_metadata?.username || u.email?.split("@")[0] || "");
      return existing === normalized || u.email?.toLowerCase() === email;
    });
    if (dup) {
      return jsonResponse({ error: "Ya existe un usuario con ese nombre." }, 409);
    }

    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { role: "admin" },
      user_metadata: {
        username,
        ...(displayName ? { display_name: displayName } : {}),
      },
    });

    if (createErr || !created?.user) {
      return jsonResponse({ error: createErr?.message || "No se pudo crear el usuario." }, 400);
    }

    return jsonResponse({ user: mapAdminUser(created.user) }, 200);
  }

  if (action === "update") {
    const userId = String(payload?.userId || "").trim();
    const username = String(payload?.username || "").trim();
    const displayName = String(payload?.displayName || "").trim();
    const newPassword = payload?.newPassword ? String(payload.newPassword) : "";

    if (!userId) {
      return jsonResponse({ error: "Falta userId." }, 400);
    }
    if (username.length < 3 || !USERNAME_REGEX.test(username)) {
      return jsonResponse(
        { error: "El usuario debe tener al menos 3 caracteres (letras, números, ., -, _)." },
        400
      );
    }
    if (newPassword !== "" && newPassword.length < 6) {
      return jsonResponse({ error: "La nueva clave debe tener al menos 6 caracteres." }, 400);
    }

    const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (listErr) {
      return jsonResponse({ error: listErr.message }, 500);
    }

    const normalized = normalizeUsername(username);
    const email = usernameToInternalEmail(username);
    const dup = (listData?.users || []).find((u: any) => {
      if (u.id === userId) return false;
      const existing = normalizeUsername(u.user_metadata?.username || u.email?.split("@")[0] || "");
      return existing === normalized || u.email?.toLowerCase() === email;
    });
    if (dup) {
      return jsonResponse({ error: "Ya existe otro usuario con ese nombre." }, 409);
    }

    const { data: updated, error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      email,
      user_metadata: {
        username,
        display_name: displayName || null,
      },
      ...(newPassword !== "" ? { password: newPassword } : {}),
    });

    if (updateErr || !updated?.user) {
      return jsonResponse({ error: updateErr?.message || "No se pudo actualizar el usuario." }, 400);
    }

    return jsonResponse({ user: mapAdminUser(updated.user) }, 200);
  }

  if (action === "delete") {
    const userId = String(payload?.userId || "").trim();
    if (!userId) {
      return jsonResponse({ error: "Falta userId." }, 400);
    }
    if (userId === caller.id) {
      return jsonResponse({ error: "No podés eliminar tu propio usuario en sesión." }, 400);
    }

    const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (listErr) {
      return jsonResponse({ error: listErr.message }, 500);
    }

    const admins = (listData?.users || []).filter((u: any) => u.app_metadata?.role === "admin");
    if (admins.length <= 1) {
      return jsonResponse({ error: "Debe quedar al menos un usuario administrador." }, 400);
    }

    const { error: delErr } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (delErr) {
      return jsonResponse({ error: delErr.message || "No se pudo eliminar el usuario." }, 400);
    }

    return jsonResponse({ success: true }, 200);
  }

  return jsonResponse({ error: "Acción no soportada." }, 400);
});
