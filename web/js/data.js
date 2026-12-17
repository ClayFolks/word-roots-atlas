/**
 * Data layer. Uses the REST API in /api when it is running next to the page
 * (npm start), and falls back to the static JSON files in ./data otherwise,
 * so the same code works locally and on GitHub Pages.
 */
import * as core from "./core.js";

let mode = null;
const cache = {};

async function getJson(url, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 3000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const type = res.headers.get("content-type") || "";
    if (type.indexOf("json") === -1) throw new Error("Not JSON");
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** "api" when the REST server answers, otherwise "static". */
export async function detectMode() {
  if (mode) return mode;
  try {
    const health = await getJson("api/health", 1200);
    mode = health && health.ok ? "api" : "static";
  } catch (err) {
    mode = "static";
  }
  return mode;
}

async function staticWords() {
  if (!cache.words) cache.words = await getJson("data/words.json", 10000);
  return cache.words;
}

async function staticLanguages() {
  if (!cache.languages) cache.languages = await getJson("data/languages.json", 10000);
  return cache.languages;
}

async function viaApi(path, fallback) {
  if ((await detectMode()) === "api") {
    try {
      return await getJson("api/" + path, 4000);
    } catch (err) {
      mode = "static";
    }
  }
  return fallback();
}

export function allWords() {
  return viaApi("words?limit=1000", async function () {
    const words = await staticWords();
    return { total: words.length, items: words };
  }).then(function (r) { return r.items; });
}

export function word(slug) {
  return viaApi("words/" + encodeURIComponent(slug), async function () {
    return core.getWord(await staticWords(), slug);
  });
}

export function languages() {
  return viaApi("languages", async function () {
    const counts = core.originLanguages(await staticWords());
    return (await staticLanguages()).map(function (l) {
      const c = counts.find(function (x) { return x.name === l.name; });
      return Object.assign({}, l, { words: c ? c.count : 0 });
    });
  });
}

export function daily() {
  const day = core.isoDay(new Date());
  return viaApi("daily?date=" + day, async function () {
    return { date: day, word: core.wordOfTheDay(await staticWords(), day) };
  });
}

export function quiz(count) {
  const seed = Date.now();
  return viaApi("quiz?count=" + count + "&seed=" + seed, async function () {
    return { seed: seed, questions: core.buildQuiz(await staticWords(), { count: count, seed: seed }) };
  });
}

export function stats() {
  return viaApi("stats", async function () {
    return core.stats(await staticWords());
  });
}

/** Live definition from the free, keyless Free Dictionary API (dictionaryapi.dev). */
export async function definition(term) {
  const data = await getJson("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(term), 6000);
  const entry = Array.isArray(data) ? data[0] : null;
  if (!entry || !entry.meanings || !entry.meanings.length) return null;
  const meaning = entry.meanings[0];
  const phonetic = entry.phonetic || (entry.phonetics || []).map(function (p) { return p.text; }).filter(Boolean)[0] || "";
  return {
    phonetic: phonetic,
    partOfSpeech: meaning.partOfSpeech,
    definition: meaning.definitions && meaning.definitions[0] ? meaning.definitions[0].definition : ""
  };
}
