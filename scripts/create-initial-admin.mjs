#!/usr/bin/env node
/**
 * Script CLI privado (ejecución manual en entorno seguro del equipo) para crear
 * el primer usuario administrador en Supabase Auth.
 *
 * Requiere variables de entorno del lado servidor (NUNCA NEXT_PUBLIC_*):
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * Uso:
 *   SUPABASE_URL="https://..." SUPABASE_SERVICE_ROLE_KEY="..." \
 *     node scripts/create-initial-admin.mjs --username nico --password "..." --display-name "Nicolás"
 */

import { createClient } from "@supabase/supabase-js";

const USERNAME_REGEX = /^[a-zA-Z0-9._-]+$/;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--") && i + 1 < argv.length) {
      out[arg.slice(2)] = argv[i + 1];
      i++;
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const username = (args.username || process.env.ADMIN_USERNAME || "").trim();
const password = args.password || process.env.ADMIN_PASSWORD || "";
const displayName = (args["display-name"] || process.env.ADMIN_DISPLAY_NAME || "").trim();

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.");
  process.exit(1);
}

if (username.length < 3 || !USERNAME_REGEX.test(username)) {
  console.error("El usuario debe tener al menos 3 caracteres (letras, números, ., -, _).");
  process.exit(1);
}

if (password.length < 6) {
  console.error("La clave debe tener al menos 6 caracteres.");
  process.exit(1);
}

const normalized = username.toLowerCase();
const email = `${normalized}@admin.acasa.internal`;

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: existingList, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
  page: 1,
  perPage: 1000,
});
if (listErr) {
  console.error("Error consultando usuarios existentes:", listErr.message);
  process.exit(1);
}

const duplicate = (existingList?.users || []).find((u) => {
  const existingUsername = (u.user_metadata?.username || u.email?.split("@")[0] || "").trim().toLowerCase();
  return existingUsername === normalized || u.email?.toLowerCase() === email;
});

if (duplicate) {
  console.error(`Ya existe un usuario con el nombre "${username}".`);
  process.exit(1);
}

const { data, error } = await supabaseAdmin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  app_metadata: { role: "admin" },
  user_metadata: {
    username,
    ...(displayName ? { display_name: displayName } : {}),
  },
});

if (error || !data?.user) {
  console.error("Error creando administrador inicial:", error?.message || "Error desconocido");
  process.exit(1);
}

console.log(`Administrador inicial creado con éxito: @${username} (id: ${data.user.id})`);
