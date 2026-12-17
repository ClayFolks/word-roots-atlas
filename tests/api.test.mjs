import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../api/server.js";

let server;
let base;

before(async function () {
  server = createApp().listen(0);
  await new Promise(function (resolve) { server.once("listening", resolve); });
  base = "http://127.0.0.1:" + server.address().port;
});

after(function () { server.close(); });

async function get(path) {
  const res = await fetch(base + path);
  return { status: res.status, headers: res.headers, body: await res.json() };
}

test("GET /api/health", async function () {
  const r = await get("/api/health");
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true);
  assert.equal(r.headers.get("access-control-allow-origin"), "*");
});

test("GET /api/words supports search, filters and paging", async function () {
  const all = await get("/api/words?limit=5");
  assert.equal(all.body.items.length, 5);
  assert.ok(all.body.total >= 80);
  const persian = await get("/api/words?lang=persian&limit=100");
  assert.ok(persian.body.items.every(function (w) { return w.origin === "Persian"; }));
  const q = await get("/api/words?q=storm");
  assert.ok(q.body.items.some(function (w) { return w.slug === "hurricane"; }));
});

test("GET /api/words/:slug and 404", async function () {
  const ok = await get("/api/words/algebra");
  assert.equal(ok.status, 200);
  assert.equal(ok.body.origin, "Arabic");
  assert.ok(Array.isArray(ok.body.related));
  const missing = await get("/api/words/not-a-word");
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error, "not_found");
});

test("GET /api/languages and /api/languages/:id", async function () {
  const list = await get("/api/languages");
  assert.ok(list.body.find(function (l) { return l.id === "japanese" && l.words >= 3; }));
  const one = await get("/api/languages/old-norse");
  assert.equal(one.body.name, "Old Norse");
  assert.equal(one.body.items.length, one.body.words);
});

test("GET /api/daily is deterministic per date", async function () {
  const a = await get("/api/daily?date=2026-12-17");
  const b = await get("/api/daily?date=2026-12-17");
  assert.equal(a.body.word.slug, b.body.word.slug);
  assert.equal(a.body.date, "2026-12-17");
});

test("GET /api/quiz, /api/random, /api/stats", async function () {
  const quiz = await get("/api/quiz?count=6&seed=42");
  assert.equal(quiz.body.questions.length, 6);
  const again = await get("/api/quiz?count=6&seed=42");
  assert.deepEqual(quiz.body, again.body);
  const random = await get("/api/random");
  assert.ok(random.body.slug);
  const stats = await get("/api/stats");
  assert.ok(stats.body.averageHops > 1);
});

test("unknown API routes return JSON 404", async function () {
  const r = await get("/api/nope");
  assert.equal(r.status, 404);
});
