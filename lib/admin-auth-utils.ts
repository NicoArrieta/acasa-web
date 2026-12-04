import type { AdminUser } from "./types";

const USERNAME_REGEX = /^[a-zA-Z0-9._-]+$/;
export const INTERNAL_ADMIN_EMAIL_DOMAIN = "admin.acasa.internal";

/**
 * Normaliza un nombre de usuario para comparaciones case-insensitive.
 */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

/**
 * Mapea determinísticamente el nombre de usuario al email interno de Supabase Auth.
 */
export function usernameToInternalEmail(username: string): string {
  return `${normalizeUsername(username)}@${INTERNAL_ADMIN_EMAIL_DOMAIN}`;
}

/**
 * Verifica que el usuario de Supabase Auth tenga rol administrador en app_metadata.
 */
export function isAdminAuthUser(user: any): boolean {
  return Boolean(user && user.app_metadata && user.app_metadata.role === "admin");
}

/**
 * Valida el nombre de usuario (mínimo 3 caracteres, sin espacios, alfanumérico/._-).
 */
export function validateUsername(username: string): {
  valid: boolean;
  error?: string;
  trimmed: string;
} {
  const trimmed = username.trim();
  if (trimmed.length < 3) {
    return {
      valid: false,
      error: "El nombre de usuario debe tener al menos 3 caracteres.",
      trimmed,
    };
  }
  if (!USERNAME_REGEX.test(trimmed)) {
    return {
      valid: false,
      error: "El usuario solo puede contener letras, números, punto (.), guion (-) o guion bajo (_).",
      trimmed,
    };
  }
  return { valid: true, trimmed };
}

/**
 * Valida la clave de acceso (mínimo 6 caracteres, o vacía si `optional` es true).
 */
export function validatePassword(
  password: string,
  options?: { optional?: boolean }
): { valid: boolean; error?: string } {
  if (options?.optional && password.length === 0) {
    return { valid: true };
  }
  if (password.length < 6) {
    return {
      valid: false,
      error: "La clave debe tener al menos 6 caracteres.",
    };
  }
  return { valid: true };
}

/**
 * Mapea un objeto User de Supabase Auth (o respuesta de la Edge Function) a `AdminUser`.
 */
export function mapSupabaseAuthUser(user: any): AdminUser {
  const fallbackFromEmail = user?.email ? String(user.email).split("@")[0] : "";
  const username = user?.username || user?.user_metadata?.username || fallbackFromEmail;
  const displayName = user?.displayName ?? user?.user_metadata?.display_name ?? undefined;
  return {
    id: String(user.id),
    username: String(username),
    displayName: displayName ? String(displayName) : undefined,
    createdAt: String(user.createdAt || user.created_at || new Date().toISOString()),
    updatedAt: user.updatedAt || user.updated_at ? String(user.updatedAt || user.updated_at) : undefined,
  };
}
