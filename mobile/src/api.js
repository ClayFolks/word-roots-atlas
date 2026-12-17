/**
 * Mobile data source. Set EXPO_PUBLIC_API_URL (for example http://192.168.1.20:8787)
 * to use the REST API from /api; otherwise the bundled JSON data is used.
 */
import * as core from "./core";
import bundledWords from "../data/words.json";
import bundledLanguages from "../data/languages.json";

const API = (process.env.EXPO_PUBLIC_API_URL || "").replace(/\/$/, "");

async function getJson(path) {
  const ctrl = new AbortController();
  const timer = setTimeout(function () { ctrl.abort(); }, 3000);
  try {
    const res = await fetch(API + "/api/" + path, { signal: ctrl.signal });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function loadAtlas() {
  if (API) {
    try {
      const results = await Promise.all([getJson("words?limit=1000"), getJson("languages")]);
      return { words: results[0].items, languages: results[1], source: "api" };
    } catch (err) {
      // fall through to bundled data
    }
  }
  return { words: bundledWords, languages: bundledLanguages, source: "bundled" };
}

export async function lookupDefinition(term) {
  const res = await fetch("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(term));
  if (!res.ok) return null;
  const data = await res.json();
  const entry = Array.isArray(data) ? data[0] : null;
  if (!entry || !entry.meanings || !entry.meanings.length) return null;
  const m = entry.meanings[0];
  return { partOfSpeech: m.partOfSpeech, definition: m.definitions && m.definitions[0] ? m.definitions[0].definition : "" };
}

export { core };
