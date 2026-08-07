// tests/api.test.js
// Run with: npm test
// Uses Node's built-in test runner (Node >=18) — no extra test framework
// dependency required.

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret";
process.env.DB_FILE = new URL("./tmp-test-db.json", import.meta.url).pathname;

const { createApp } = await import("../src/app.js");

let server;
let baseUrl;

before(async () => {
  if (fs.existsSync(process.env.DB_FILE)) fs.unlinkSync(process.env.DB_FILE);
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  baseUrl = `http://localhost:${port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  if (fs.existsSync(process.env.DB_FILE)) fs.unlinkSync(process.env.DB_FILE);
});

async function request(path, opts = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  const body = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
  return { status: res.status, body };
}

test("GET /api/health returns ok", async () => {
  const { status, body } = await request("/api/health");
  assert.equal(status, 200);
  assert.equal(body.status, "ok");
});

test("GET /api/currencies returns seeded demo currencies", async () => {
  const { status, body } = await request("/api/currencies");
  assert.equal(status, 200);
  assert.ok(Array.isArray(body.data));
  assert.ok(body.data.length >= 1);
});

test("GET /api/currencies/BTC/signal returns a BUY/SELL/HOLD signal", async () => {
  const { status, body } = await request("/api/currencies/BTC/signal");
  assert.equal(status, 200);
  assert.ok(["BUY", "SELL", "HOLD"].includes(body.data.signal));
});

test("full auth flow: register -> login -> me", async () => {
  const email = `test${Date.now()}@example.com`;
  const reg = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name: "Test User", email, password: "Password123", role: "beginner" }),
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.body.token);

  const login = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password: "Password123" }),
  });
  assert.equal(login.status, 200);
  const { token } = login.body;

  const me = await request("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, email);
});

test("unauthenticated write to /api/courses is rejected", async () => {
  const { status } = await request("/api/courses", {
    method: "POST",
    body: JSON.stringify({ name: "x", content: "y", level: "beginner" }),
  });
  assert.equal(status, 401);
});

test("admin can create a course; investor role cannot", async () => {
  const adminLogin = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "admin@digitalsite.test", password: "Admin@12345" }),
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.body.token;

  const created = await request("/api/courses", {
    method: "POST",
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ name: "Test Course", content: "Content", level: "beginner" }),
  });
  assert.equal(created.status, 201);

  const investorEmail = `investor${Date.now()}@example.com`;
  await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Investor",
      email: investorEmail,
      password: "Password123",
      role: "investor",
    }),
  });
  const investorLogin = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: investorEmail, password: "Password123" }),
  });
  const investorToken = investorLogin.body.token;

  const rejected = await request("/api/courses", {
    method: "POST",
    headers: { Authorization: `Bearer ${investorToken}` },
    body: JSON.stringify({ name: "x", content: "y", level: "beginner" }),
  });
  assert.equal(rejected.status, 403);
});

test("authenticated user can record and list their own deposit", async () => {
  const email = `depositor${Date.now()}@example.com`;
  await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name: "Depositor", email, password: "Password123", role: "investor" }),
  });
  const login = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password: "Password123" }),
  });
  const token = login.body.token;

  const deposit = await request("/api/deposits", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ currency: "BTC", amount: 0.05 }),
  });
  assert.equal(deposit.status, 201);

  const list = await request("/api/deposits", { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(list.status, 200);
  assert.equal(list.body.data.length, 1);
  assert.equal(list.body.data[0].currency, "BTC");
});
