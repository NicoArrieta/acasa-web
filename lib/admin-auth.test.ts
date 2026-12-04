import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyAuthValidationError,
  subscribeAdminAuthStateChange as onAdminAuthStateChange,
  verifyAdminSessionWithClient as verifyAdminSession,
  type AdminAuthClient,
} from "./admin-auth-core";

const ADMIN_USER = {
  id: "admin-1",
  email: "nico@admin.acasa.internal",
  app_metadata: { role: "admin" },
  user_metadata: { username: "nico", display_name: "Nicolás" },
  created_at: "2026-12-04T00:00:00Z",
};

const NON_ADMIN_USER = {
  id: "user-2",
  email: "cliente@example.com",
  app_metadata: { role: "customer" },
  user_metadata: { username: "cliente" },
  created_at: "2026-12-04T00:00:00Z",
};

function createMockAuthClient(overrides: Partial<AdminAuthClient>): AdminAuthClient {
  return {
    getSession: async () => ({ data: { session: null }, error: null }),
    getUser: async () => ({ data: { user: null }, error: null }),
    signOut: async () => ({ error: null }),
    signInWithPassword: async () => ({ data: { user: null }, error: null }),
    onAuthStateChange: () => ({
      data: { subscription: { unsubscribe: () => {} } },
    }),
    ...overrides,
  };
}

test("classifyAuthValidationError distingue errores de red/5xx de errores de sesión", () => {
  assert.equal(
    classifyAuthValidationError({ name: "AuthRetryableFetchError", message: "fetch failed", status: 0 }),
    "connection_error"
  );
  assert.equal(
    classifyAuthValidationError({ name: "AuthApiError", message: "Internal Server Error", status: 503 }),
    "connection_error"
  );
  assert.equal(classifyAuthValidationError(new TypeError("Failed to fetch")), "connection_error");
  assert.equal(
    classifyAuthValidationError({ name: "AuthApiError", message: "Invalid JWT", status: 401 }),
    "invalid_session"
  );
  assert.equal(
    classifyAuthValidationError({ name: "AuthSessionMissingError", message: "Auth session missing!" }),
    "invalid_session"
  );
});

test("verifyAdminSession: sin sesión devuelve unauthenticated sin signOut", async () => {
  let signOutCalls = 0;
  const client = createMockAuthClient({
    getSession: async () => ({ data: { session: null }, error: null }),
    signOut: async () => {
      signOutCalls++;
      return { error: null };
    },
  });

  const res = await verifyAdminSession(client);
  assert.equal(res.status, "unauthenticated");
  assert.equal(res.user, null);
  assert.equal(signOutCalls, 0);
});

test("verifyAdminSession: getUser OK con rol admin devuelve authenticated", async () => {
  const client = createMockAuthClient({
    getSession: async () => ({ data: { session: { access_token: "tok", user: ADMIN_USER } }, error: null }),
    getUser: async () => ({ data: { user: ADMIN_USER }, error: null }),
  });

  const res = await verifyAdminSession(client);
  assert.equal(res.status, "authenticated");
  assert.equal(res.user?.id, "admin-1");
  assert.equal(res.user?.username, "nico");
});

test("verifyAdminSession fail-closed: 401 o sesión inválida llama signOut y nunca devuelve session.user", async () => {
  let signOutCalls = 0;
  const client = createMockAuthClient({
    getSession: async () => ({
      data: { session: { access_token: "stale-tok", user: ADMIN_USER } },
      error: null,
    }),
    getUser: async () => ({
      data: { user: null },
      error: { name: "AuthApiError", message: "Invalid JWT", status: 401 },
    }),
    signOut: async () => {
      signOutCalls++;
      return { error: null };
    },
  });

  const res = await verifyAdminSession(client);
  assert.equal(res.status, "invalid_session");
  assert.equal(res.user, null);
  assert.ok(res.error);
  assert.equal(signOutCalls, 1);
});

test("verifyAdminSession fail-closed: usuario autenticado sin rol admin llama signOut e invalida sesión", async () => {
  let signOutCalls = 0;
  const client = createMockAuthClient({
    getSession: async () => ({
      data: { session: { access_token: "tok", user: NON_ADMIN_USER } },
      error: null,
    }),
    getUser: async () => ({ data: { user: NON_ADMIN_USER }, error: null }),
    signOut: async () => {
      signOutCalls++;
      return { error: null };
    },
  });

  const res = await verifyAdminSession(client);
  assert.equal(res.status, "invalid_session");
  assert.equal(res.user, null);
  assert.match(res.error || "", /administrador/i);
  assert.equal(signOutCalls, 1);
});

test("verifyAdminSession fail-closed: error de red o 5xx bloquea el panel con connection_error y no usa session.user", async () => {
  let signOutCalls = 0;
  const client = createMockAuthClient({
    getSession: async () => ({
      data: { session: { access_token: "tok", user: ADMIN_USER } },
      error: null,
    }),
    getUser: async () => {
      throw new TypeError("Failed to fetch");
    },
    signOut: async () => {
      signOutCalls++;
      return { error: null };
    },
  });

  const res = await verifyAdminSession(client);
  assert.equal(res.status, "connection_error");
  assert.equal(res.user, null);
  assert.ok(res.error);
  assert.equal(signOutCalls, 0);

  const client503 = createMockAuthClient({
    getSession: async () => ({
      data: { session: { access_token: "tok", user: ADMIN_USER } },
      error: null,
    }),
    getUser: async () => ({
      data: { user: null },
      error: { name: "AuthApiError", message: "Service Unavailable", status: 503 },
    }),
  });
  const res503 = await verifyAdminSession(client503);
  assert.equal(res503.status, "connection_error");
  assert.equal(res503.user, null);
});

test("onAdminAuthStateChange revalida con getUser() y no confía en session.user", async () => {
  let listener: ((event: string, session: any) => void) | null = null;
  let mode: "ok" | "invalid" | "offline" = "ok";
  let signOutCalls = 0;

  const client = createMockAuthClient({
    getSession: async () => ({
      data: { session: { access_token: "tok", user: ADMIN_USER } },
      error: null,
    }),
    getUser: async () => {
      if (mode === "ok") return { data: { user: ADMIN_USER }, error: null };
      if (mode === "invalid") {
        return { data: { user: null }, error: { name: "AuthApiError", message: "JWT expired", status: 401 } };
      }
      return {
        data: { user: null },
        error: { name: "AuthRetryableFetchError", message: "Failed to fetch", status: 0 },
      };
    },
    signOut: async () => {
      signOutCalls++;
      return { error: null };
    },
    onAuthStateChange: (cb) => {
      listener = cb;
      return { data: { subscription: { unsubscribe: () => {} } } };
    },
  });

  const results: Array<{ status: string; userId: string | null }> = [];
  const unsubscribe = onAdminAuthStateChange((res) => {
    results.push({ status: res.status, userId: res.user?.id ?? null });
  }, client);

  const emit = listener as ((event: string, session: any) => void) | null;
  if (!emit) throw new Error("listener not registered");

  // 1) TOKEN_REFRESHED con servidor OK -> authenticated
  emit("TOKEN_REFRESHED", { access_token: "tok", user: ADMIN_USER });
  await new Promise((r) => setTimeout(r, 10));

  // 2) USER_UPDATED con servidor offline -> connection_error (jamás authenticated con session.user)
  mode = "offline";
  emit("USER_UPDATED", { access_token: "tok", user: ADMIN_USER });
  await new Promise((r) => setTimeout(r, 10));

  // 3) INITIAL_SESSION con sesión inválida -> invalid_session + signOut
  mode = "invalid";
  emit("INITIAL_SESSION", { access_token: "tok", user: ADMIN_USER });
  await new Promise((r) => setTimeout(r, 10));

  // 4) SIGNED_OUT -> unauthenticated
  emit("SIGNED_OUT", null);

  unsubscribe();

  assert.deepEqual(results, [
    { status: "authenticated", userId: "admin-1" },
    { status: "connection_error", userId: null },
    { status: "invalid_session", userId: null },
    { status: "unauthenticated", userId: null },
  ]);
  assert.equal(signOutCalls, 1);
});
