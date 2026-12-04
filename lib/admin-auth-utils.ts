import type { AdminUser } from "./types";

const USERNAME_REGEX = /^[a-zA-Z0-9._-]+$/;

/**
 * Normaliza un nombre de usuario para comparaciones case-insensitive.
 */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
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
 * Mapea el objeto JSON devuelto por los RPCs de Supabase a `AdminUser`.
 */
export function mapRpcAdminUser(row: any): AdminUser {
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: row.display_name ? String(row.display_name) : undefined,
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}
