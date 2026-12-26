import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as M from "../web/js/morphology.js";

const corpus = JSON.parse(readFileSync(new URL("../web/data/morphemes.json", import.meta.url), "utf8"));

test("corpus is substantial and internally consistent", () => {
  assert.ok(corpus.roots.length >= 80, "at least 80 roots");
  assert.ok(corpus.derivatives.length >= 350, "at least 350 derived words");
  assert.ok(corpus.prefixes.length >= 30);
  assert.ok(corpus.suffixes.length >= 15);
  const ids = new Set(corpus.roots.map((r) => r.id));
  for (const d of corpus.derivatives) {
    assert.ok(ids.has(d.rootId), d.word + " root exists");
    assert.ok(d.parts.some((p) => p.kind === "root"), d.word + " has a root part");
    for (const p of d.parts) assert.ok(p.gloss, d.word + " part " + p.form + " has a gloss");
  }
  for (const s of ["academic", "gre", "medical", "legal"]) {
    assert.ok(corpus.derivatives.filter((d) => d.sets.includes(s)).length >= 40, s + " set populated");
  }
  assert.ok(corpus.roots.filter((r) => r.pie).length >= 50, "PIE ancestry recorded");
});

test("analyzer returns curated segmentation with prefix, root and suffix", () => {
  const a = M.analyzeWord(corpus, "Jurisdiction");
  assert.equal(a.method, "curated");
  assert.deepEqual(a.parts.map((p) => p.form), ["juris", "dict", "ion"]);
  assert.equal(a.roots[0].id, "dict");
  assert.ok(a.roots[0].pie);
});

test("analyzer handles derived forms of curated entries", () => {
  const a = M.analyzeWord(corpus, "contradiction");
  assert.equal(a.method, "curated");
  assert.deepEqual(a.parts.map((p) => p.form), ["contra", "dict", "ion"]);
  const p = M.analyzeWord(corpus, "predictions");
  assert.deepEqual(p.parts.map((p) => p.form), ["pre", "dict", "ion", "s"]);
});

test("analyzer segments unknown words by rule", () => {
  const a = M.analyzeWord(corpus, "inspector");
  assert.equal(a.found, true);
  assert.ok(a.parts.some((p) => p.kind === "root" && p.ref === "spec"));
  assert.ok(a.parts.some((p) => p.kind === "prefix" && p.form === "in"));
  const none = M.analyzeWord(corpus, "");
  assert.equal(none.method, "empty");
});

test("search and filters", () => {
  assert.ok(M.searchRoots(corpus, { q: "dict" }).some((r) => r.id === "dict"));
  assert.ok(M.searchRoots(corpus, { q: "coffee-not-here" }).length === 0);
  const greek = M.searchRoots(corpus, { language: "Greek" });
  assert.ok(greek.length >= 20 && greek.every((r) => r.language.includes("Greek")));
  const legal = M.searchRoots(corpus, { set: "legal" });
  assert.ok(legal.length >= 10 && legal.every((r) => r.sets.includes("legal")));
  assert.ok(M.searchDerivatives(corpus, { q: "heart" }).length >= 1);
  const free = M.freeRootIds(corpus);
  assert.equal(free.size, M.FREE_ROOT_COUNT);
  assert.equal(M.searchRoots(corpus, { allowedIds: free }).length, M.FREE_ROOT_COUNT);
});

test("network has PIE, root, cognates and derivatives with finite layout", () => {
  const net = M.networkFor(corpus, "dict");
  assert.ok(net.nodes.some((n) => n.type === "pie"));
  assert.ok(net.nodes.filter((n) => n.type === "cognate").length >= 2);
  assert.ok(net.nodes.filter((n) => n.type === "derivative").length >= 5);
  const pos = M.layoutNetwork(net, 900, 520);
  for (const n of net.nodes) {
    assert.ok(Number.isFinite(pos[n.id].x) && Number.isFinite(pos[n.id].y), n.id);
  }
  assert.ok(pos.__height >= 400);
});

test("SM-2 scheduling", () => {
  const today = "2026-12-26";
  let c = M.newCard("dictate", today);
  c = M.reviewCard(c, 4, today);
  assert.equal(c.interval, 1);
  assert.equal(c.due, "2026-12-27");
  c = M.reviewCard(c, 4, c.due);
  assert.equal(c.interval, 6);
  const before = c.interval;
  c = M.reviewCard(c, 5, c.due);
  assert.ok(c.interval > before);
  const lapse = M.reviewCard(c, 0, c.due);
  assert.equal(lapse.interval, 1);
  assert.equal(lapse.reps, 0);
  assert.equal(lapse.lapses, 1);
  assert.ok(lapse.ease >= 1.3);
  const cards = { a: M.newCard("a", today), b: Object.assign(M.newCard("b", today), { due: "2027-01-10" }) };
  assert.deepEqual(M.dueCards(cards, today).map((x) => x.id), ["a"]);
  assert.equal(M.deckStats(cards, today).total, 2);
});

test("exports: Anki, CSV, Markdown", () => {
  const ds = corpus.derivatives.slice(0, 5);
  const anki = M.exportAnki(corpus, ds);
  assert.ok(anki.startsWith("#separator:tab\n"));
  const rows = anki.trim().split("\n").filter((l) => !l.startsWith("#") && l.split("\t").length === 3);
  assert.equal(rows.length, 5);
  assert.equal(rows[0].split("\t").length, 3);
  const csv = M.exportCsv(corpus, ds);
  assert.ok(csv.startsWith("word,breakdown,literal,definition"));
  assert.equal(csv.trim().split("\n").length, 6);
  const md = M.exportMarkdown(corpus, corpus.roots.slice(0, 3));
  assert.ok(md.includes("## dict"));
  assert.ok(md.includes("Copyright (c) 2026 ClayFolks"));
  assert.ok(!/Farbod|Yekta/.test(md + csv + anki));
});
