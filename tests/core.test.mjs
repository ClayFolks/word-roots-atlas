import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as core from "../web/js/core.js";

const words = JSON.parse(readFileSync(new URL("../data/words.json", import.meta.url), "utf8"));

test("normalize and slugify strip accents", function () {
  assert.equal(core.normalize("  Taíno "), "taino");
  assert.equal(core.slugify("Old Norse"), "old-norse");
  assert.equal(core.slugify("Hokkien Chinese"), "hokkien-chinese");
});

test("filterWords searches word, roots and path forms", function () {
  assert.ok(core.filterWords(words, { q: "coffee" }).some(function (w) { return w.slug === "coffee"; }));
  assert.ok(core.filterWords(words, { q: "kahve" }).some(function (w) { return w.slug === "coffee"; }));
  assert.ok(core.filterWords(words, { q: "TAINO" }).length >= 3);
  assert.equal(core.filterWords(words, { q: "zzzz-not-a-word" }).length, 0);
});

test("filterWords by language and category", function () {
  const persian = core.filterWords(words, { lang: "persian" });
  assert.ok(persian.length >= 10);
  assert.ok(persian.every(function (w) { return w.origin === "Persian"; }));
  const food = core.filterWords(words, { category: "food", lang: "nahuatl" });
  assert.ok(food.every(function (w) { return w.category === "food" && w.origin === "Nahuatl"; }));
});

test("getWord and relatedWords", function () {
  assert.equal(core.getWord(words, "Checkmate").word, "checkmate");
  assert.equal(core.getWord(words, "nope"), null);
  const related = core.relatedWords(words, core.getWord(words, "bazaar"), 3);
  assert.equal(related.length, 3);
  assert.ok(related.every(function (w) { return w.origin === "Persian" && w.slug !== "bazaar"; }));
});

test("wordOfTheDay is stable for a date and changes across dates", function () {
  const a = core.wordOfTheDay(words, "2026-12-17");
  assert.equal(core.wordOfTheDay(words, "2026-12-17").slug, a.slug);
  const week = new Set();
  for (let d = 1; d <= 14; d++) week.add(core.wordOfTheDay(words, "2027-01-" + String(d).padStart(2, "0")).slug);
  assert.ok(week.size > 5, "two weeks should show variety");
});

test("buildQuiz is reproducible with a seed and well-formed", function () {
  const q1 = core.buildQuiz(words, { count: 10, seed: "abc" });
  const q2 = core.buildQuiz(words, { count: 10, seed: "abc" });
  assert.deepEqual(q1, q2);
  assert.equal(q1.length, 10);
  assert.equal(new Set(q1.map(function (q) { return q.slug; })).size, 10);
  q1.forEach(function (q) {
    assert.equal(q.choices.length, 4);
    assert.equal(new Set(q.choices).size, 4);
    assert.ok(q.choices.includes(q.answer));
  });
});

test("scoreQuiz counts correct answers and streaks", function () {
  const qs = core.buildQuiz(words, { count: 5, seed: 7 });
  const answers = qs.map(function (q, i) { return i === 2 ? "wrong" : q.answer; });
  const s = core.scoreQuiz(qs, answers);
  assert.equal(s.correct, 4);
  assert.equal(s.bestStreak, 2);
  assert.equal(s.percent, 80);
  assert.equal(core.rankTitle(1), "Master Etymologist");
  assert.equal(core.rankTitle(0), "Fresh Passport");
});

test("stats summarises the dataset", function () {
  const s = core.stats(words);
  assert.equal(s.words, words.length);
  assert.ok(s.originLanguages >= 20);
  assert.ok(s.longestJourney.hops >= 5);
});
