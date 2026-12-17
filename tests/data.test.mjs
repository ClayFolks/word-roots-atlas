import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateDataset } from "../web/js/core.js";

const read = function (p) { return readFileSync(new URL("../" + p, import.meta.url), "utf8"); };
const words = JSON.parse(read("data/words.json"));
const languages = JSON.parse(read("data/languages.json"));

test("dataset passes validation", function () {
  assert.deepEqual(validateDataset(words, languages), []);
  assert.ok(words.length >= 80);
});

test("languages have unique ids and colours", function () {
  assert.equal(new Set(languages.map(function (l) { return l.id; })).size, languages.length);
  languages.forEach(function (l) { assert.match(l.color, /^#[0-9a-f]{6}$/i); });
});

test("web and mobile copies are in sync with the canonical files", function () {
  assert.equal(read("web/data/words.json"), read("data/words.json"));
  assert.equal(read("web/data/languages.json"), read("data/languages.json"));
  assert.equal(read("mobile/data/words.json"), read("data/words.json"));
  assert.equal(read("mobile/data/languages.json"), read("data/languages.json"));
  assert.equal(read("mobile/src/core.js"), read("web/js/core.js"), "run npm run sync");
});
