/**
 * Word Roots Atlas REST API.
 * Serves the JSON data in /data through small, read-only REST endpoints and
 * also hosts the /web app, so "npm start" gives you the full experience.
 */
import express from "express";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import * as core from "../web/js/core.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

export function loadData(dir) {
  const base = dir || path.join(root, "data");
  return {
    words: JSON.parse(readFileSync(path.join(base, "words.json"), "utf8")),
    languages: JSON.parse(readFileSync(path.join(base, "languages.json"), "utf8"))
  };
}

function toInt(value, fallback, min, max) {
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function createApp(options) {
  const opts = options || {};
  const { words, languages } = opts.data || loadData();
  const app = express();
  app.disable("x-powered-by");

  app.use("/api", function (req, res, next) {
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Cache-Control", "no-store");
    next();
  });

  app.get("/api/health", function (req, res) {
    res.json({ ok: true, service: "word-roots-atlas", words: words.length });
  });

  app.get("/api/words", function (req, res) {
    const list = core.filterWords(words, { q: req.query.q, lang: req.query.lang, category: req.query.category });
    const limit = toInt(req.query.limit, 50, 1, 1000);
    const offset = toInt(req.query.offset, 0, 0, 100000);
    res.json({ total: list.length, limit: limit, offset: offset, items: list.slice(offset, offset + limit) });
  });

  app.get("/api/words/:slug", function (req, res) {
    const word = core.getWord(words, req.params.slug);
    if (!word) return res.status(404).json({ error: "not_found", message: "No word with slug " + req.params.slug });
    res.json(Object.assign({}, word, { related: core.relatedWords(words, word, 4).map(function (w) { return w.slug; }) }));
  });

  app.get("/api/languages", function (req, res) {
    const counts = core.originLanguages(words);
    res.json(languages.map(function (l) {
      const c = counts.find(function (x) { return x.name === l.name; });
      return Object.assign({}, l, { words: c ? c.count : 0 });
    }));
  });

  app.get("/api/languages/:id", function (req, res) {
    const lang = languages.find(function (l) { return l.id === core.slugify(req.params.id); });
    if (!lang) return res.status(404).json({ error: "not_found", message: "No language " + req.params.id });
    const list = core.filterWords(words, { lang: lang.id });
    res.json(Object.assign({}, lang, { words: list.length, items: list }));
  });

  app.get("/api/daily", function (req, res) {
    const date = typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : core.isoDay(new Date());
    res.json({ date: date, word: core.wordOfTheDay(words, date) });
  });

  app.get("/api/random", function (req, res) {
    res.json(words[Math.floor(Math.random() * words.length)]);
  });

  app.get("/api/quiz", function (req, res) {
    const count = toInt(req.query.count, 10, 1, 50);
    const seed = req.query.seed !== undefined ? String(req.query.seed) : String(Date.now());
    res.json({ seed: seed, questions: core.buildQuiz(words, { count: count, seed: seed }) });
  });

  app.get("/api/stats", function (req, res) {
    res.json(core.stats(words));
  });

  app.use("/api", function (req, res) {
    res.status(404).json({ error: "not_found", message: "Unknown endpoint" });
  });

  if (opts.static !== false) app.use(express.static(path.join(root, "web")));
  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT) || 8787;
  createApp().listen(port, function () {
    console.log("Word Roots Atlas running at http://localhost:" + port + "  (API at /api)");
  });
}
