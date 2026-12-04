import { supabase } from "./supabase";
import type { AdminUser } from "./types";
import { mapRpcAdminUser, validatePassword, validateUsername } from "./admin-auth-utils";

export const ADMIN_SESSION_TOKEN_KEY = "acasa_admin_session_token_v1";

export function getStoredAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(ADMIN_SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAdminToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ADMIN_SESSION_TOKEN_KEY, token);
  } catch {
    // Ignorar errores de almacenamiento privado
  }
}

export function clearStoredAdminToken(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(ADMIN_SESSION_TOKEN_KEY);
  } catch {
    // Ignorar errores de almacenamiento privado
  }
}

function extractRpcError(error: any, fallback: string): string {
  if (!error) return fallback;
  if (typeof error.message === "string" && error.message.trim()) {
    return error.message.trim();
  }
  return fallback;
}

export async function getAdminAuthStatus(): Promise<{ needsSetup: boolean; error?: string }> {
  try {
    const { data, error } = await supabase.rpc("admin_auth_status");
    if (error) {
      return { needsSetup: false, error: extractRpcError(error, "No se pudo verificar el estado de autenticación.") };
    }
    return { needsSetup: Boolean(data?.needs_setup) };
  } catch (err: any) {
    return { needsSetup: false, error: err?.message || "Error de conexión al verificar autenticación." };
  }
}

export async function bootstrapFirstAdminUser(input: {
  username: string;
  password: string;
  displayName?: string;
}): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
  const userCheck = validateUsername(input.username);
  if (!userCheck.valid) return { success: false, error: userCheck.error };

  const passCheck = validatePassword(input.password);
  if (!passCheck.valid) return { success: false, error: passCheck.error };

  const { data, error } = await supabase.rpc("admin_bootstrap_first_user", {
    p_username: userCheck.trimmed,
    p_password: input.password,
    p_display_name: input.displayName?.trim() || null,
  });

  if (error || !data?.token || !data?.user) {
    return { success: false, error: extractRpcError(error, "No se pudo crear el administrador inicial.") };
  }

  setStoredAdminToken(String(data.token));
  return { success: true, user: mapRpcAdminUser(data.user) };
}

export async function loginAdminUser(input: {
  username: string;
  password: string;
}): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
  const trimmedUsername = input.username.trim();
  if (!trimmedUsername || !input.password) {
    return { success: false, error: "Ingresá tu usuario y clave." };
  }

  const { data, error } = await supabase.rpc("admin_login", {
    p_username: trimmedUsername,
    p_password: input.password,
  });

  if (error || !data?.token || !data?.user) {
    return { success: false, error: extractRpcError(error, "Usuario o clave incorrectos.") };
  }

  setStoredAdminToken(String(data.token));
  return { success: true, user: mapRpcAdminUser(data.user) };
}

export async function validateAdminSession(token?: string | null): Promise<AdminUser | null> {
  const activeToken = token ?? getStoredAdminToken();
  if (!activeToken) return null;

  try {
    const { data, error } = await supabase.rpc("admin_validate_session", {
      p_token: activeToken,
    });
    if (error || !data || !data.id) {
      clearStoredAdminToken();
      return null;
    }
    return mapRpcAdminUser(data);
  } catch {
    return null;
  }
}

export async function logoutAdminUser(): Promise<void> {
  const token = getStoredAdminToken();
  clearStoredAdminToken();
  if (!token) return;
  try {
    await supabase.rpc("admin_logout", { p_token: token });
  } catch {
    // Sesión ya limpiada localmente
  }
}

export async function listAdminUsers(token?: string | null): Promise<{
  success: boolean;
  users?: AdminUser[];
  error?: string;
}> {
  const activeToken = token ?? getStoredAdminToken();
  if (!activeToken) return { success: false, error: "Sesión no iniciada." };

  const { data, error } = await supabase.rpc("admin_list_users", {
    p_token: activeToken,
  });

  if (error) {
    return { success: false, error: extractRpcError(error, "No se pudieron cargar los usuarios.") };
  }

  const list = Array.isArray(data) ? data.map(mapRpcAdminUser) : [];
  return { success: true, users: list };
}

export async function createAdminUser(input: {
  username: string;
  password: string;
  displayName?: string;
}): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
  const activeToken = getStoredAdminToken();
  if (!activeToken) return { success: false, error: "Sesión no iniciada." };

  const userCheck = validateUsername(input.username);
  if (!userCheck.valid) return { success: false, error: userCheck.error };

  const passCheck = validatePassword(input.password);
  if (!passCheck.valid) return { success: false, error: passCheck.error };

  const { data, error } = await supabase.rpc("admin_create_user", {
    p_token: activeToken,
    p_username: userCheck.trimmed,
    p_password: input.password,
    p_display_name: input.displayName?.trim() || null,
  });

  if (error || !data?.id) {
    return { success: false, error: extractRpcError(error, "No se pudo crear el usuario.") };
  }

  return { success: true, user: mapRpcAdminUser(data) };
}

export async function updateAdminUser(input: {
  userId: string;
  username: string;
  displayName?: string;
  newPassword?: string;
}): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
  const activeToken = getStoredAdminToken();
  if (!activeToken) return { success: false, error: "Sesión no iniciada." };

  const userCheck = validateUsername(input.username);
  if (!userCheck.valid) return { success: false, error: userCheck.error };

  const newPw = input.newPassword ?? "";
  const passCheck = validatePassword(newPw, { optional: true });
  if (!passCheck.valid) return { success: false, error: passCheck.error };

  const { data, error } = await supabase.rpc("admin_update_user", {
    p_token: activeToken,
    p_user_id: input.userId,
    p_username: userCheck.trimmed,
    p_display_name: input.displayName?.trim() || null,
    p_new_password: newPw !== "" ? newPw : null,
  });

  if (error || !data?.id) {
    return { success: false, error: extractRpcError(error, "No se pudo actualizar el usuario.") };
  }

  return { success: true, user: mapRpcAdminUser(data) };
}

export async function deleteAdminUser(userId: string): Promise<{ success: boolean; error?: string }> {
  const activeToken = getStoredAdminToken();
  if (!activeToken) return { success: false, error: "Sesión no iniciada." };

  const { error } = await supabase.rpc("admin_delete_user", {
    p_token: activeToken,
    p_user_id: userId,
  });

  if (error) {
    return { success: false, error: extractRpcError(error, "No se pudo eliminar el usuario.") };
  }

  return { success: true };
}
