import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { AddressInfo } from "node:net";

process.env.NODE_ENV = "development";
process.env.DATABASE_URL = "mysql://test:test@127.0.0.1:3306/test";
process.env.ADMIN_API_KEY = "test-only-admin-key-0123456789-abcdef";
process.env.CORS_ORIGINS = "";

const { createApp } = await import("./app.js");
const server = createApp().listen(0);
const baseUrl = await new Promise<string>((resolve, reject) => {
  server.once("error", reject);
  server.once("listening", () => {
    const address = server.address() as AddressInfo;
    resolve(`http://127.0.0.1:${address.port}`);
  });
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test("liveness endpoint responds without requiring a database connection", async () => {
  const response = await fetch(`${baseUrl}/api/health/live`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("short liveness alias responds without requiring a database connection", async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("API responses include security headers and unknown routes return JSON 404", async () => {
  const response = await fetch(`${baseUrl}/api/not-a-route`);
  assert.equal(response.status, 404);
  assert.match(response.headers.get("content-security-policy") ?? "", /default-src 'self'/);
  assert.equal(response.headers.get("x-powered-by"), null);
  assert.deepEqual(await response.json(), { message: "That API route could not be found." });
});

test("checkout rejects invalid payloads before attempting database access", async () => {
  const response = await fetch(`${baseUrl}/api/orders`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:5173"
    },
    body: JSON.stringify({ customerName: "A", items: [] })
  });
  assert.equal(response.status, 400);
  assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:5173");
  assert.deepEqual(await response.json(), { message: "Please check your contact details and cart." });
});

test("admin routes reject unauthorized requests before accessing database records", async () => {
  const response = await fetch(`${baseUrl}/api/admin/orders`);
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { message: "Admin access required." });
});

test("admin login, session, and logout use an HttpOnly signed cookie", async () => {
  const login = await fetch(`${baseUrl}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key: process.env.ADMIN_API_KEY })
  });
  assert.equal(login.status, 200);
  const setCookie = login.headers.get("set-cookie") ?? "";
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  const cookie = setCookie.split(";")[0];

  const session = await fetch(`${baseUrl}/api/admin/session`, { headers: { cookie } });
  assert.equal(session.status, 200);
  assert.deepEqual(await session.json(), { authenticated: true });

  const logout = await fetch(`${baseUrl}/api/admin/logout`, { method: "POST", headers: { cookie } });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get("set-cookie") ?? "", /Max-Age=0/i);
});

test("admin cookie rejects forged or missing sessions", async () => {
  const response = await fetch(`${baseUrl}/api/admin/orders`, {
    headers: { cookie: "dew_admin_session=forged.token" }
  });
  assert.equal(response.status, 401);
});

test("admin routes reject invalid order states without querying the database", async () => {
  const login = await fetch(`${baseUrl}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key: process.env.ADMIN_API_KEY })
  });
  const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0];
  const response = await fetch(`${baseUrl}/api/admin/orders/not-an-id/status`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
      cookie
    },
    body: JSON.stringify({ status: "NOT_A_STATUS" })
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { message: "Choose a valid order status." });
});

test("API rejects origins not explicitly allowed", async () => {
  const response = await fetch(`${baseUrl}/api/health/live`, {
    headers: { origin: "https://untrusted.example" }
  });
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { message: "This origin is not allowed." });
});
