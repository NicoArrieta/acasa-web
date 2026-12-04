import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeUsername,
  usernameToInternalEmail,
  isAdminAuthUser,
  validateUsername,
  validatePassword,
  mapSupabaseAuthUser,
} from "./admin-auth-utils";

test("normalizeUsername y usernameToInternalEmail mapean determinísticamente", () => {
  assert.equal(normalizeUsername("  Nico.Arrieta "), "nico.arrieta");
  assert.equal(usernameToInternalEmail("  Nico.Arrieta "), "nico.arrieta@admin.acasa.internal");
});

test("isAdminAuthUser solo acepta app_metadata.role === admin", () => {
  assert.equal(isAdminAuthUser({ app_metadata: { role: "admin" } }), true);
  assert.equal(isAdminAuthUser({ app_metadata: { role: "customer" } }), false);
  assert.equal(isAdminAuthUser({ user_metadata: { role: "admin" } }), false);
  assert.equal(isAdminAuthUser(null), false);
});

test("validateUsername exige al menos 3 caracteres válidos sin espacios", () => {
  assert.equal(validateUsername("ab").valid, false);
  assert.equal(validateUsername("user name").valid, false);
  assert.equal(validateUsername("user@mail").valid, false);

  const ok = validateUsername("  nico_admin.1 ");
  assert.equal(ok.valid, true);
  assert.equal(ok.trimmed, "nico_admin.1");
});

test("validatePassword exige mínimo 6 caracteres y soporta modo opcional en edición", () => {
  assert.equal(validatePassword("12345").valid, false);
  assert.equal(validatePassword("123456").valid, true);
  assert.equal(validatePassword("", { optional: true }).valid, true);
  assert.equal(validatePassword("123", { optional: true }).valid, false);
});

test("mapSupabaseAuthUser mapea usuario de Auth o Edge Function sin credenciales", () => {
  const user = mapSupabaseAuthUser({
    id: "uuid-1",
    email: "nico@admin.acasa.internal",
    user_metadata: { username: "nico", display_name: "Nicolás" },
    created_at: "2026-12-04T00:00:00Z",
    updated_at: "2026-12-04T01:00:00Z",
  });
  assert.deepEqual(user, {
    id: "uuid-1",
    username: "nico",
    displayName: "Nicolás",
    createdAt: "2026-12-04T00:00:00Z",
    updatedAt: "2026-12-04T01:00:00Z",
  });
});
