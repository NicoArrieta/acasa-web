import { supabase } from "./supabase";
import type { AdminUser } from "./types";
import {
  isAdminAuthUser,
  mapSupabaseAuthUser,
  usernameToInternalEmail,
  validatePassword,
  validateUsername,
} from "./admin-auth-utils";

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

export async function loginAdminUser(input: {
  username: string;
  password: string;
}): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
  const trimmedUsername = input.username.trim();
  if (!trimmedUsername || !input.password) {
    return { success: false, error: "Ingresá tu usuario y clave." };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: usernameToInternalEmail(trimmedUsername),
    password: input.password,
  });

  if (error || !data?.user) {
    return { success: false, error: "Usuario o clave incorrectos." };
  }

  if (!isAdminAuthUser(data.user)) {
    await supabase.auth.signOut();
    return { success: false, error: "Tu usuario no tiene permisos de administrador." };
  }

  return { success: true, user: mapSupabaseAuthUser(data.user) };
}

export async function getCurrentAdminUser(): Promise<AdminUser | null> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const session = sessionData?.session;
    if (!session) return null;

    const { data: userData, error } = await supabase.auth.getUser();
    const user = !error && userData?.user ? userData.user : session.user;
    if (!user || !isAdminAuthUser(user)) {
      await supabase.auth.signOut();
      return null;
    }

    return mapSupabaseAuthUser(user);
  } catch {
    return null;
  }
}

export function onAdminAuthStateChange(callback: (user: AdminUser | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    const user = session?.user;
    if (user && isAdminAuthUser(user)) {
      callback(mapSupabaseAuthUser(user));
    } else {
      callback(null);
    }
  });
  return () => {
    data.subscription.unsubscribe();
  };
}

export async function logoutAdminUser(): Promise<void> {
  try {
    await supabase.auth.signOut();
  } catch {
    // Ignorar error al cerrar sesión
  }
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
