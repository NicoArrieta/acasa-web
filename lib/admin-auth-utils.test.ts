import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeUsername,
  validateUsername,
  validatePassword,
  mapRpcAdminUser,
} from "./admin-auth-utils";

test("normalizeUsername recorta espacios y pasa a minúsculas", () => {
  assert.equal(normalizeUsername("  Nico.Arrieta "), "nico.arrieta");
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

test("mapRpcAdminUser mapea campos públicos sin exponer credenciales", () => {
  const user = mapRpcAdminUser({
    id: "adm_1",
    username: "nico",
    display_name: "Nicolás",
    created_at: "2026-12-04T00:00:00Z",
    updated_at: "2026-12-04T01:00:00Z",
  });
  assert.deepEqual(user, {
    id: "adm_1",
    username: "nico",
    displayName: "Nicolás",
    createdAt: "2026-12-04T00:00:00Z",
    updatedAt: "2026-12-04T01:00:00Z",
  });
});
