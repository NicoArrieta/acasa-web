#!/usr/bin/env node
/**
 * Suite de integración y E2E (Playwright) contra Supabase local en CI.
 * Verifica:
 *  - Registro público deshabilitado (auth.signUp rechazado)
 *  - Permisos RLS de anon y authenticated no-admin (cliente_qa) vs admin (admin_qa)
 *  - Edge Function admin-users (rechaza anon/no-admin, CRUD completo como admin)
 *  - Flujo navegador real sobre out/ (tienda pública, rechazo no-admin, login admin, usuarios, media y proveedores si aplica)
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const SUPABASE_URL = process.env.SUPABASE_URL;
const ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

assert.ok(SUPABASE_URL && ANON_KEY && SERVICE_ROLE_KEY, "Faltan variables de Supabase local.");

const hasSuppliers = fs.existsSync(path.resolve("components/SuppliersManagerView.tsx"));

const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function createAnonClient() {
  return createClient(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function startStaticServer(outDir, port = 3000) {
  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
    let filePath = path.join(outDir, reqPath);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    } else if (!fs.existsSync(filePath)) {
      const htmlCandidate = path.join(outDir, reqPath, "index.html");
      if (fs.existsSync(htmlCandidate)) {
        filePath = htmlCandidate;
      } else {
        filePath = path.join(outDir, "404.html");
      }
    }
    if (!fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

async function runSeedAndSignupChecks() {
  console.log("1. Verificando bloqueo de registro público (auth.signUp)...");
  const anon = createAnonClient();
  const { data: signupData, error: signupErr } = await anon.auth.signUp({
    email: "publico_bloqueado@example.com",
    password: "Password123!",
  });
  assert.ok(signupErr, "El registro público debe fallar cuando enable_signup = false");
  assert.ok(!signupData?.user, "No debe crearse ningún usuario por signUp público");

  console.log("2. Sembrando datos sintéticos y usuario no-admin (cliente_qa)...");
  const { error: clientUserErr } = await adminClient.auth.admin.createUser({
    email: "cliente_qa@admin.acasa.internal",
    password: "ClienteQA123!",
    email_confirm: true,
    app_metadata: {},
    user_metadata: { username: "cliente_qa", display_name: "Cliente QA" },
  });
  assert.ifError(clientUserErr);

  const { error: prodSeedErr } = await adminClient.from("products").upsert({
    id: "prod-ci-1",
    slug: "silla-qa-nordica",
    title: "Silla QA Nórdica",
    sku: "SKU-QA-01",
    short_description: "Producto sintético para CI",
    description: "Descripción de prueba en CI",
    regular_price: 150000,
    category: "Comedor",
    linea: "practica",
    stock: 8,
    featured: true,
    images: [],
  });
  assert.ifError(prodSeedErr);

  const { error: mediaSeedErr } = await adminClient.from("media_library").insert({
    name: "foto-ci.webp",
    alt: "Foto CI",
    url: `${SUPABASE_URL}/storage/v1/object/public/media/ci-seed.txt`,
    mime_type: "text/plain",
  });
  assert.ifError(mediaSeedErr);

  const { error: storageSeedErr } = await adminClient.storage
    .from("media")
    .upload("ci-seed.txt", Buffer.from("ci-seed"), { contentType: "text/plain", upsert: true });
  assert.ifError(storageSeedErr);

  const { error: analyticsSeedErr } = await adminClient.from("analytics_events").insert({
    event_type: "page_view",
    path: "/",
    session_id: "ci-seed-session",
  });
  assert.ifError(analyticsSeedErr);
}

async function runAnonChecks() {
  console.log("3. Verificando permisos de visitante anónimo (anon)...");
  const anon = createAnonClient();
  const { data: anonProds, error: anonProdsErr } = await anon.from("products").select("id,title");
  assert.ifError(anonProdsErr);
  assert.ok(anonProds.some((p) => p.id === "prod-ci-1"), "anon debe leer productos públicos");

  const { error: anonAnalyticsInsErr } = await anon.from("analytics_events").insert({
    event_type: "page_view",
    path: "/productos/",
    session_id: "ci-anon-session",
  });
  assert.ifError(anonAnalyticsInsErr);

  const { data: anonAnalyticsRead, error: anonAnalyticsReadErr } = await anon
    .from("analytics_events")
    .select("id");
  assert.ok(
    anonAnalyticsReadErr || !anonAnalyticsRead || anonAnalyticsRead.length === 0,
    "anon no debe poder leer analytics_events"
  );

  const { error: anonProdWriteErr } = await anon.from("products").insert({
    id: "prod-hack",
    slug: "prod-hack",
    title: "Hack",
    regular_price: 1,
    category: "Comedor",
  });
  assert.ok(anonProdWriteErr, "anon no debe poder insertar en products");

  const { error: anonMediaWriteErr } = await anon.from("media_library").insert({
    name: "hack.webp",
    url: "https://example.com/hack.webp",
  });
  assert.ok(anonMediaWriteErr, "anon no debe poder insertar en media_library");

  const { error: anonStorageErr } = await anon.storage
    .from("media")
    .upload("hack.txt", Buffer.from("hack"), { contentType: "text/plain" });
  assert.ok(anonStorageErr, "anon no debe poder subir archivos al bucket media");

  const anonFnRes = await fetch(`${SUPABASE_URL}/functions/v1/admin-users`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON_KEY },
    body: JSON.stringify({ action: "list" }),
  });
  assert.equal(anonFnRes.status, 401, "anon debe recibir 401 en admin-users");

  if (hasSuppliers) {
    const { data: anonSupData, error: anonSupErr } = await anon.from("suppliers").select("id");
    assert.ok(anonSupErr || !anonSupData || anonSupData.length === 0, "anon no debe leer suppliers");
    const { error: anonSupInsErr } = await anon
      .from("suppliers")
      .insert({ id: "sup-hack", name: "Hack", slug: "hack" });
    assert.ok(anonSupInsErr, "anon no debe escribir suppliers");
  }
}

async function signInNonAdmin() {
  const nonAdmin = createAnonClient();
  const { data: nonAdminAuth, error: nonAdminLoginErr } = await nonAdmin.auth.signInWithPassword({
    email: "cliente_qa@admin.acasa.internal",
    password: "ClienteQA123!",
  });
  assert.ifError(nonAdminLoginErr);
  assert.ok(nonAdminAuth.session?.access_token, "cliente_qa debe obtener sesión para probar rechazo");
  return { nonAdmin, jwt: nonAdminAuth.session.access_token };
}

async function runNonAdminLoginCheck() {
  console.log("4a-1. Verificando signInWithPassword para cliente_qa...");
  await signInNonAdmin();
}

async function runNonAdminAnalyticsCheck() {
  console.log("4a-2. Verificando analytics_events RLS para cliente_qa...");
  const { nonAdmin } = await signInNonAdmin();
  const { data: nonAdminAnalytics } = await nonAdmin.from("analytics_events").select("id");
  assert.equal(nonAdminAnalytics?.length ?? 0, 0, "cliente_qa no debe leer analytics_events");
}

async function runNonAdminProductsCheck() {
  console.log("4a-3. Verificando products/suppliers RLS para cliente_qa...");
  const { nonAdmin } = await signInNonAdmin();
  await nonAdmin.from("products").update({ title: "Hackeado" }).eq("id", "prod-ci-1");
  const { data: checkProdTitle } = await adminClient
    .from("products")
    .select("title")
    .eq("id", "prod-ci-1")
    .single();
  assert.equal(checkProdTitle.title, "Silla QA Nórdica", "cliente_qa no debe poder modificar products");

  if (hasSuppliers) {
    const { error: nonAdminSupInsErr } = await nonAdmin
      .from("suppliers")
      .insert({ id: "sup-hack-2", name: "Hack 2", slug: "hack-2" });
    assert.ok(nonAdminSupInsErr, "cliente_qa no debe poder escribir suppliers");
  }
}

async function runNonAdminMediaChecks() {
  console.log("4b. Verificando media_library para cliente_qa...");
  const { nonAdmin } = await signInNonAdmin();
  const { error: nonAdminMediaWriteErr } = await nonAdmin.from("media_library").insert({
    name: "hack2.webp",
    url: "https://example.com/hack2.webp",
  });
  assert.ok(nonAdminMediaWriteErr, "cliente_qa no debe poder insertar en media_library");
}

async function runNonAdminStorageChecks() {
  console.log("4c. Verificando storage bucket media para cliente_qa...");
  const { nonAdmin } = await signInNonAdmin();
  const { error: nonAdminStorageErr } = await nonAdmin.storage
    .from("media")
    .upload("hack-client.txt", Buffer.from("hack"), { contentType: "text/plain" });
  assert.ok(nonAdminStorageErr, "cliente_qa no debe poder subir al bucket media");
}

async function runNonAdminFnChecks() {
  console.log("4b. Verificando rechazo en Edge Function admin-users para cliente_qa...");
  const nonAdmin = createAnonClient();
  const { data: nonAdminAuth, error: nonAdminLoginErr } = await nonAdmin.auth.signInWithPassword({
    email: "cliente_qa@admin.acasa.internal",
    password: "ClienteQA123!",
  });
  assert.ifError(nonAdminLoginErr);
  const nonAdminJwt = nonAdminAuth.session?.access_token;
  assert.ok(nonAdminJwt);

  const nonAdminFnRes = await fetch(`${SUPABASE_URL}/functions/v1/admin-users`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: ANON_KEY,
      Authorization: `Bearer ${nonAdminJwt}`,
    },
    body: JSON.stringify({ action: "list" }),
  });
  const nonAdminFnBody = await nonAdminFnRes.text();
  assert.equal(
    nonAdminFnRes.status,
    403,
    `cliente_qa debe recibir 403 en admin-users (recibido ${nonAdminFnRes.status}: ${nonAdminFnBody})`
  );
}

async function withBrowserAndServer(fn) {
  const server = await startStaticServer(path.resolve("out"), 3000);
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await fn(page);
  } finally {
    await browser.close();
    server.close();
  }
}

async function loginAsAdmin(page) {
  await page.goto("http://127.0.0.1:3000/admin/", { waitUntil: "networkidle" });
  await page.getByPlaceholder("Ej: nico.admin").fill("admin_qa");
  const passInput = page.getByPlaceholder("Ingresá tu clave");
  await passInput.fill("AdminQA123!");
  await page.getByRole("button", { name: "Mostrar clave" }).click();
  assert.equal(await passInput.getAttribute("type"), "text");
  await page.getByRole("button", { name: "Ocultar clave" }).click();
  assert.equal(await passInput.getAttribute("type"), "password");
  await page.getByRole("button", { name: /Iniciar sesión/i }).click();
  await page.getByText("@admin_qa").waitFor({ timeout: 15000 });
}

async function runE2eStoreAndNonAdmin() {
  console.log("5a. Playwright: tienda pública y rechazo no-admin en /admin/...");
  await withBrowserAndServer(async (page) => {
    await page.goto("http://127.0.0.1:3000/productos/", { waitUntil: "networkidle" });
    await page.getByText("Silla QA Nórdica").waitFor({ timeout: 15000 });
    const storeText = await page.locator("body").innerText();
    assert.ok(!storeText.includes("Proveedor CI"), "La tienda pública no debe mostrar proveedores");

    await page.goto("http://127.0.0.1:3000/admin/", { waitUntil: "networkidle" });
    await page.getByPlaceholder("Ej: nico.admin").fill("cliente_qa");
    await page.getByPlaceholder("Ingresá tu clave").fill("ClienteQA123!");
    await page.getByRole("button", { name: /Iniciar sesión/i }).click();
    await page.getByText("Tu usuario no tiene permisos de administrador.").waitFor({ timeout: 15000 });
  });
}

async function runE2eAdminUsers() {
  console.log("5b. Playwright: login admin_qa y CRUD de usuarios...");
  await withBrowserAndServer(async (page) => {
    await loginAsAdmin(page);

    await page.getByRole("button", { name: /Usuarios/i }).first().click();
    await page.getByText("Gestión de Usuarios Administradores").waitFor({ timeout: 10000 });

    await page.getByRole("button", { name: /Registrar Usuario/i }).click();
    await page.getByPlaceholder("Ej: maria.ventas").fill("qa_editor");
    await page.getByPlaceholder("Ej: María Gómez").fill("QA Editor");
    await page.getByPlaceholder("Mínimo 6 caracteres").fill("Editor123!");
    await page.getByRole("button", { name: /Crear Usuario/i }).click();
    await page.getByText("@qa_editor").waitFor({ timeout: 10000 });

    const qaRow = page.locator("div.divide-y > div", { hasText: "@qa_editor" });
    await qaRow.getByRole("button", { name: /Editar/i }).click();
    await page.getByPlaceholder("Ej: María Gómez").fill("QA Editor Actualizado");
    await page.getByPlaceholder("Sin cambios si queda vacío").fill("Editor456!");
    await page.getByRole("button", { name: /Guardar Cambios/i }).click();
    await page.getByText("QA Editor Actualizado").waitFor({ timeout: 10000 });

    page.once("dialog", (dialog) => dialog.accept());
    const qaRowUpdated = page.locator("div.divide-y > div", { hasText: "@qa_editor" });
    await qaRowUpdated.getByRole("button", { name: /Eliminar/i }).click();
    await page.getByText("@qa_editor").waitFor({ state: "detached", timeout: 10000 });
  });
}

async function runE2eAdminContent() {
  console.log("5c. Playwright: Media Library y Proveedores/Productos...");
  await withBrowserAndServer(async (page) => {
    await loginAsAdmin(page);

    await page.getByRole("button", { name: /Biblioteca Multimedia/i }).first().click();
    await page.getByText("foto-ci.webp").waitFor({ timeout: 10000 });

    if (hasSuppliers) {
      await page.getByRole("button", { name: /Proveedores/i }).first().click();
      await page.getByText("Catálogo de Proveedores").waitFor({ timeout: 10000 });

      await page.getByRole("button", { name: /Nuevo Proveedor/i }).click();
      await page.getByPlaceholder("Ej: Maderas del Sur").fill("Proveedor CI");
      await page.getByPlaceholder("Teléfono, email o referente").fill("ci@proveedor.test");
      await page.getByRole("button", { name: /Crear Proveedor/i }).click();
      await page.getByText("Proveedor CI").waitFor({ timeout: 10000 });

      await page.getByRole("button", { name: /Productos/i }).first().click();
      await page.getByText("Silla QA Nórdica").waitFor({ timeout: 10000 });
      const prodRow = page.locator("tr", { hasText: "Silla QA Nórdica" });
      await prodRow.getByRole("button", { name: /Editar/i }).click();

      await page.getByRole("button", { name: /Sin proveedor/i }).click();
      await page.getByRole("button", { name: /Proveedor CI/i }).click();
      await page.getByRole("button", { name: /Guardar Producto/i }).click();
      await page.waitForTimeout(1000);

      const { data: updatedProd, error: checkSupErr } = await adminClient
        .from("products")
        .select("supplier_id")
        .eq("id", "prod-ci-1")
        .single();
      assert.ifError(checkSupErr);
      assert.ok(updatedProd?.supplier_id, "supplier_id debe persistir en Postgres");
    }

    const { data: finalProd } = await adminClient
      .from("products")
      .select("id,title")
      .eq("id", "prod-ci-1")
      .single();
    assert.equal(finalProd?.title, "Silla QA Nórdica");
  });
}

async function runPlaywrightChecks() {
  await runE2eStoreAndNonAdmin();
  await runE2eAdminUsers();
  await runE2eAdminContent();
}

const mode = process.argv[2] || "all";
if (mode === "all" || mode === "--seed") {
  await runSeedAndSignupChecks();
}
if (mode === "all" || mode === "--anon") {
  await runAnonChecks();
}
if (mode === "all" || mode === "--non-admin-login") {
  await runNonAdminLoginCheck();
}
if (mode === "all" || mode === "--non-admin-analytics") {
  await runNonAdminAnalyticsCheck();
}
if (mode === "all" || mode === "--non-admin-products") {
  await runNonAdminProductsCheck();
}
if (mode === "all" || mode === "--non-admin-media") {
  await runNonAdminMediaChecks();
}
if (mode === "all" || mode === "--non-admin-storage") {
  await runNonAdminStorageChecks();
}
if (mode === "all" || mode === "--non-admin-fn") {
  await runNonAdminFnChecks();
}
if (mode === "all" || mode === "--e2e-store") {
  await runE2eStoreAndNonAdmin();
}
if (mode === "all" || mode === "--e2e-admin-users") {
  await runE2eAdminUsers();
}
if (mode === "all" || mode === "--e2e-admin-content") {
  await runE2eAdminContent();
}
