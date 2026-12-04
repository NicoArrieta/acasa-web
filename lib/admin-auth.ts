import { supabase } from "./supabase";
import type { AdminUser } from "./types";
import {
  mapSupabaseAuthUser,
  validatePassword,
  validateUsername,
} from "./admin-auth-utils";
import {
  classifyAuthValidationError,
  loginAdminUserWithClient,
  safeSignOut,
  subscribeAdminAuthStateChange,
  verifyAdminSessionWithClient,
  type AdminAuthCheckResult,
  type AdminAuthClient,
  type AdminAuthStatus,
} from "./admin-auth-core";

export {
  classifyAuthValidationError,
  type AdminAuthCheckResult,
  type AdminAuthClient,
  type AdminAuthStatus,
};

async function extractFunctionError(error: any, fallback: string): Promise<string> {
  if (error?.context && typeof error.context.json === "function") {
    try {
      const body = await error.context.json();
      if (body?.error) return String(body.error);
    } catch {
      // Ignorar si no es JSON
    }
  }
  if (typeof error?.message === "string" && error.message.trim()) {
    return error.message.trim();
  }
  return fallback;
}

export async function loginAdminUser(
  input: {
    username: string;
    password: string;
  },
  authClient: Pick<AdminAuthClient, "signInWithPassword" | "signOut"> = supabase.auth
): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
  return loginAdminUserWithClient(input, authClient);
}

export async function verifyAdminSession(
  authClient: Pick<AdminAuthClient, "getSession" | "getUser" | "signOut"> = supabase.auth
): Promise<AdminAuthCheckResult> {
  return verifyAdminSessionWithClient(authClient);
}

export async function getCurrentAdminUser(): Promise<AdminUser | null> {
  const result = await verifyAdminSession();
  return result.status === "authenticated" ? result.user : null;
}

export function onAdminAuthStateChange(
  callback: (result: AdminAuthCheckResult) => void,
  authClient: Pick<
    AdminAuthClient,
    "onAuthStateChange" | "getSession" | "getUser" | "signOut"
  > = supabase.auth
): () => void {
  return subscribeAdminAuthStateChange(callback, authClient);
}

export async function logoutAdminUser(
  authClient: Pick<AdminAuthClient, "signOut"> = supabase.auth
): Promise<void> {
  await safeSignOut(authClient);
}

async function invokeAdminUsers<T = any>(
  body: Record<string, unknown>
): Promise<{ success: boolean; data?: T; error?: string }> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData?.session?.access_token;
  if (!token) {
    return { success: false, error: "Sesión no iniciada." };
  }

  const { data, error } = await supabase.functions.invoke("admin-users", {
    body,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (error) {
    return {
      success: false,
      error: await extractFunctionError(error, "Error al comunicarse con el servidor de usuarios."),
    };
  }

  if (data?.error) {
    return { success: false, error: String(data.error) };
  }

  return { success: true, data: data as T };
}

export async function listAdminUsers(): Promise<{
  success: boolean;
  users?: AdminUser[];
  error?: string;
}> {
  const res = await invokeAdminUsers<{ users?: any[] }>({ action: "list" });
  if (!res.success) {
    return { success: false, error: res.error };
  }
  const users = Array.isArray(res.data?.users) ? res.data.users.map(mapSupabaseAuthUser) : [];
  return { success: true, users };
}

export async function createAdminUser(input: {
  username: string;
  password: string;
  displayName?: string;
}): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
  const userCheck = validateUsername(input.username);
  if (!userCheck.valid) return { success: false, error: userCheck.error };

  const passCheck = validatePassword(input.password);
  if (!passCheck.valid) return { success: false, error: passCheck.error };

  const res = await invokeAdminUsers<{ user?: any }>({
    action: "create",
    username: userCheck.trimmed,
    password: input.password,
    displayName: input.displayName?.trim() || undefined,
  });

  if (!res.success || !res.data?.user) {
    return { success: false, error: res.error || "No se pudo crear el usuario." };
  }

  return { success: true, user: mapSupabaseAuthUser(res.data.user) };
}

export async function updateAdminUser(input: {
  userId: string;
  username: string;
  displayName?: string;
  newPassword?: string;
}): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
  const userCheck = validateUsername(input.username);
  if (!userCheck.valid) return { success: false, error: userCheck.error };

  const newPw = input.newPassword ?? "";
  const passCheck = validatePassword(newPw, { optional: true });
  if (!passCheck.valid) return { success: false, error: passCheck.error };

  const res = await invokeAdminUsers<{ user?: any }>({
    action: "update",
    userId: input.userId,
    username: userCheck.trimmed,
    displayName: input.displayName?.trim() || undefined,
    newPassword: newPw !== "" ? newPw : undefined,
  });

  if (!res.success || !res.data?.user) {
    return { success: false, error: res.error || "No se pudo actualizar el usuario." };
  }

  return { success: true, user: mapSupabaseAuthUser(res.data.user) };
}

export async function deleteAdminUser(userId: string): Promise<{ success: boolean; error?: string }> {
  const res = await invokeAdminUsers({
    action: "delete",
    userId,
  });
  if (!res.success) {
    return { success: false, error: res.error };
  }
  return { success: true };
}
