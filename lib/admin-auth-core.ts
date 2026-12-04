import type { AdminUser } from "./types";
import {
  isAdminAuthUser,
  mapSupabaseAuthUser,
  usernameToInternalEmail,
} from "./admin-auth-utils";

export type AdminAuthStatus =
  | "authenticated"
  | "unauthenticated"
  | "invalid_session"
  | "connection_error";

export interface AdminAuthCheckResult {
  status: AdminAuthStatus;
  user: AdminUser | null;
  error?: string;
}

export interface AdminAuthClient {
  getSession: () => Promise<{ data: { session: any }; error: any }>;
  getUser: () => Promise<{ data: { user: any }; error: any }>;
  signOut: () => Promise<{ error?: any }>;
  signInWithPassword: (credentials: {
    email: string;
    password: string;
  }) => Promise<{ data: { user: any; session?: any }; error: any }>;
  onAuthStateChange: (
    callback: (event: string, session: any) => void
  ) => { data: { subscription: { unsubscribe: () => void } } };
}

export const CONNECTION_ERROR_MESSAGE =
  "No se pudo validar tu sesión con el servidor de autenticación. Verificá tu conexión e intentá nuevamente.";
export const INVALID_SESSION_MESSAGE =
  "Tu sesión venció o dejó de ser válida. Volvé a iniciar sesión.";
export const NON_ADMIN_MESSAGE = "Tu usuario no tiene permisos de administrador.";

export function classifyAuthValidationError(
  error: unknown
): "connection_error" | "invalid_session" {
  if (!error || typeof error !== "object") {
    return "invalid_session";
  }

  const err = error as {
    name?: unknown;
    message?: unknown;
    status?: unknown;
  };
  const name = typeof err.name === "string" ? err.name : "";
  const message = typeof err.message === "string" ? err.message : "";
  const status = typeof err.status === "number" ? err.status : undefined;

  if (
    name === "AuthRetryableFetchError" ||
    name === "AbortError" ||
    name === "TypeError" ||
    status === 0 ||
    (status !== undefined && status >= 500)
  ) {
    return "connection_error";
  }

  if (
    /failed to fetch|networkerror|fetch failed|network request failed|econnrefused|enotfound|etimedout|timeout|timed out|err_network|load failed/i.test(
      message
    )
  ) {
    return "connection_error";
  }

  return "invalid_session";
}

export async function safeSignOut(
  authClient: Pick<AdminAuthClient, "signOut">
): Promise<void> {
  try {
    await authClient.signOut();
  } catch {
    // Ignorar error al limpiar sesión local
  }
}

export async function loginAdminUserWithClient(
  input: {
    username: string;
    password: string;
  },
  authClient: Pick<AdminAuthClient, "signInWithPassword" | "signOut">
): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
  const trimmedUsername = input.username.trim();
  if (!trimmedUsername || !input.password) {
    return { success: false, error: "Ingresá tu usuario y clave." };
  }

  try {
    const { data, error } = await authClient.signInWithPassword({
      email: usernameToInternalEmail(trimmedUsername),
      password: input.password,
    });

    if (error) {
      if (classifyAuthValidationError(error) === "connection_error") {
        return { success: false, error: CONNECTION_ERROR_MESSAGE };
      }
      return { success: false, error: "Usuario o clave incorrectos." };
    }

    if (!data?.user) {
      return { success: false, error: "Usuario o clave incorrectos." };
    }

    if (!isAdminAuthUser(data.user)) {
      await safeSignOut(authClient);
      return { success: false, error: NON_ADMIN_MESSAGE };
    }

    return { success: true, user: mapSupabaseAuthUser(data.user) };
  } catch (err) {
    if (classifyAuthValidationError(err) === "connection_error") {
      return { success: false, error: CONNECTION_ERROR_MESSAGE };
    }
    return { success: false, error: "No se pudo iniciar sesión." };
  }
}

/**
 * Valida la sesión actual contra el servidor de Supabase Auth (`getUser()`).
 * Modo fail-closed: jamás usa `session.user` como respaldo ante errores.
 */
export async function verifyAdminSessionWithClient(
  authClient: Pick<AdminAuthClient, "getSession" | "getUser" | "signOut">
): Promise<AdminAuthCheckResult> {
  try {
    const { data: sessionData, error: sessionError } = await authClient.getSession();
    if (sessionError) {
      if (classifyAuthValidationError(sessionError) === "connection_error") {
        return {
          status: "connection_error",
          user: null,
          error: CONNECTION_ERROR_MESSAGE,
        };
      }
      await safeSignOut(authClient);
      return {
        status: "invalid_session",
        user: null,
        error: INVALID_SESSION_MESSAGE,
      };
    }

    const session = sessionData?.session;
    if (!session) {
      return { status: "unauthenticated", user: null };
    }

    const { data: userData, error: userError } = await authClient.getUser();
    if (userError) {
      if (classifyAuthValidationError(userError) === "connection_error") {
        return {
          status: "connection_error",
          user: null,
          error: CONNECTION_ERROR_MESSAGE,
        };
      }
      await safeSignOut(authClient);
      return {
        status: "invalid_session",
        user: null,
        error: INVALID_SESSION_MESSAGE,
      };
    }

    const user = userData?.user;
    if (!user) {
      await safeSignOut(authClient);
      return {
        status: "invalid_session",
        user: null,
        error: INVALID_SESSION_MESSAGE,
      };
    }

    if (!isAdminAuthUser(user)) {
      await safeSignOut(authClient);
      return {
        status: "invalid_session",
        user: null,
        error: NON_ADMIN_MESSAGE,
      };
    }

    return {
      status: "authenticated",
      user: mapSupabaseAuthUser(user),
    };
  } catch (err) {
    if (classifyAuthValidationError(err) === "connection_error") {
      return {
        status: "connection_error",
        user: null,
        error: CONNECTION_ERROR_MESSAGE,
      };
    }
    await safeSignOut(authClient);
    return {
      status: "invalid_session",
      user: null,
      error: INVALID_SESSION_MESSAGE,
    };
  }
}

export function subscribeAdminAuthStateChange(
  callback: (result: AdminAuthCheckResult) => void,
  authClient: Pick<
    AdminAuthClient,
    "onAuthStateChange" | "getSession" | "getUser" | "signOut"
  >
): () => void {
  let latestEventId = 0;

  const { data } = authClient.onAuthStateChange((event, session) => {
    const eventId = ++latestEventId;

    if (event === "SIGNED_OUT" || !session) {
      callback({ status: "unauthenticated", user: null });
      return;
    }

    void verifyAdminSessionWithClient(authClient).then((result) => {
      if (eventId !== latestEventId) return;
      callback(result);
    });
  });

  return () => {
    latestEventId++;
    data.subscription.unsubscribe();
  };
}
