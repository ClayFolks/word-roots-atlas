/**
 * Word Roots Atlas — shared core logic.
 * Pure functions with no DOM or Node APIs, so the same file runs in the
 * browser (web/), in Node (api/ and tests/) and in React Native (mobile/).
 */

const DIACRITICS = /[\u0300-\u036f]/g;

/** Lowercase, strip accents and trim so "Taíno" matches "taino". */
export function normalize(text) {
  return String(text == null ? "" : text)
    .normalize("NFD")
    .replace(DIACRITICS, "")
    .toLowerCase()
    .trim();
}

/** URL-safe id: "Old Norse" -> "old-norse". */
export function slugify(text) {
  return normalize(text).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Filter words by free text, origin language id and category. */
export function filterWords(words, options) {
  const opts = options || {};
  const q = normalize(opts.q);
  const lang = opts.lang ? slugify(opts.lang) : "";
  const category = opts.category ? normalize(opts.category) : "";
  return words.filter(function (w) {
    if (lang && slugify(w.origin) !== lang) return false;
    if (category && normalize(w.category) !== category) return false;
    if (!q) return true;
    const haystack = normalize(
      [w.word, w.root, w.rootMeaning, w.origin, w.fact]
        .concat(w.path.map(function (p) { return p.language + " " + p.form; }))
        .join(" ")
    );
    return q.split(/\s+/).every(function (part) { return haystack.indexOf(part) !== -1; });
  });
}

/** Find one word by slug (case/accents ignored). */
export function getWord(words, slug) {
  const s = slugify(slug);
  return words.find(function (w) { return w.slug === s; }) || null;
}

/** Words that share an origin language with the given word. */
export function relatedWords(words, word, limit) {
  const max = limit == null ? 4 : limit;
  return words
    .filter(function (w) { return w.origin === word.origin && w.slug !== word.slug; })
    .slice(0, max);
}

/** Small deterministic 32-bit hash of a string (FNV-1a). */
export function hashString(text) {
  let h = 0x811c9dc5;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Seeded pseudo-random generator (mulberry32) so quizzes are reproducible. */
export function createRng(seed) {
  let a = typeof seed === "number" ? seed >>> 0 : hashString(seed);
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates shuffle that never mutates the input. */
export function shuffle(list, rng) {
  const out = list.slice();
  const rand = rng || Math.random;
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** "2026-12-17" for a Date (local calendar day). */
export function isoDay(date) {
  const d = date instanceof Date ? date : new Date(date);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + m + "-" + day;
}

/** Word of the day: the same word for everyone on the same calendar day. */
export function wordOfTheDay(words, day) {
  if (!words.length) return null;
  const key = typeof day === "string" ? day : isoDay(day || new Date());
  return words[hashString("roots:" + key) % words.length];
}

/** Distinct origin languages, most common first. */
export function originLanguages(words) {
  const counts = new Map();
  words.forEach(function (w) { counts.set(w.origin, (counts.get(w.origin) || 0) + 1); });
  return Array.from(counts.entries())
    .map(function (e) { return { name: e[0], id: slugify(e[0]), count: e[1] }; })
    .sort(function (a, b) { return b.count - a.count || a.name.localeCompare(b.name); });
}

/**
 * Build a multiple-choice "guess the origin" quiz.
 * Each question has a fixed number of unique language choices, one of them correct.
 */
export function buildQuiz(words, options) {
  const opts = options || {};
  const count = Math.max(1, Math.min(opts.count || 10, words.length));
  const choiceCount = opts.choices || 4;
  const rng = createRng(opts.seed == null ? Date.now() : opts.seed);
  const pool = originLanguages(words).map(function (l) { return l.name; });
  return shuffle(words, rng).slice(0, count).map(function (w) {
    const wrong = shuffle(pool.filter(function (n) { return n !== w.origin; }), rng)
      .slice(0, choiceCount - 1);
    return {
      slug: w.slug,
      word: w.word,
      hint: w.rootMeaning,
      choices: shuffle(wrong.concat([w.origin]), rng),
      answer: w.origin
    };
  });
}

/** Score a finished quiz: answers is an array of chosen language names. */
export function scoreQuiz(questions, answers) {
  let correct = 0;
  let streak = 0;
  let bestStreak = 0;
  questions.forEach(function (q, i) {
    if (answers[i] === q.answer) {
      correct++;
      streak++;
      if (streak > bestStreak) bestStreak = streak;
    } else {
      streak = 0;
    }
  });
  const total = questions.length;
  return {
    correct: correct,
    total: total,
    percent: total ? Math.round((correct / total) * 100) : 0,
    bestStreak: bestStreak,
    title: rankTitle(total ? correct / total : 0)
  };
}

/** A friendly rank for a score ratio between 0 and 1. */
export function rankTitle(ratio) {
  if (ratio >= 0.9) return "Master Etymologist";
  if (ratio >= 0.7) return "Word Detective";
  if (ratio >= 0.5) return "Curious Traveller";
  if (ratio >= 0.3) return "Apprentice Explorer";
  return "Fresh Passport";
}

/** Dataset statistics used by the API and the Languages screen. */
export function stats(words) {
  const categories = {};
  let hops = 0;
  let longest = null;
  words.forEach(function (w) {
    categories[w.category] = (categories[w.category] || 0) + 1;
    hops += w.path.length - 1;
    if (!longest || w.path.length > longest.path.length) longest = w;
  });
  return {
    words: words.length,
    originLanguages: originLanguages(words).length,
    categories: categories,
    averageHops: words.length ? Math.round((hops / words.length) * 10) / 10 : 0,
    longestJourney: longest ? { slug: longest.slug, word: longest.word, hops: longest.path.length - 1 } : null
  };
}

/** Validate dataset shape. Returns a list of human-readable problems (empty = OK). */
export function validateDataset(words, languages) {
  const problems = [];
  const known = new Set(languages.map(function (l) { return l.name; }));
  const seen = new Set();
  words.forEach(function (w, i) {
    const where = "words[" + i + "] (" + (w.word || "?") + ")";
    ["slug", "word", "origin", "root", "rootMeaning", "category", "firstRecorded", "fact"].forEach(function (k) {
      if (!w[k] || typeof w[k] !== "string") problems.push(where + ": missing " + k);
    });
    if (seen.has(w.slug)) problems.push(where + ": duplicate slug " + w.slug);
    seen.add(w.slug);
    if (w.slug !== slugify(w.word)) problems.push(where + ": slug does not match word");
    if (!Array.isArray(w.path) || w.path.length < 2) {
      problems.push(where + ": path needs at least two steps");
      return;
    }
    if (w.path[0].language !== w.origin) problems.push(where + ": origin must equal first path step");
    if (w.path[w.path.length - 1].language !== "English") problems.push(where + ": path must end in English");
    w.path.forEach(function (p) {
      if (!known.has(p.language)) problems.push(where + ": unknown language " + p.language);
      if (!p.form) problems.push(where + ": empty form");
    });
  });
  return problems;
}
