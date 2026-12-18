import * as core from "./core.js";
import * as data from "./data.js";

/* ---------- Free vs Pro ----------
 * Free: atlas browsing and search, word of the day, 22 of 85 word journeys (~26%), Languages overview.
 * Pro (license key): the other 63 journeys, live definitions, origin quiz, passport stamps and progress.
 */
const FREE_WORDS = [
  "coffee", "sugar", "orange", "chocolate", "tea", "tomato", "pajamas", "khaki", "checkmate",
  "algebra", "algorithm", "zero", "jungle", "shampoo", "emoji", "tycoon", "hurricane", "canoe",
  "robot", "yacht", "tattoo", "salary"
];
const gate = window.ClayFolksGate;
let pro = null;
let dailySlug = null;
function isPro() { return !!(pro && pro.isUnlocked()); }
function isFreeWord(slug) { return isPro() || FREE_WORDS.indexOf(slug) !== -1 || slug === dailySlug; }
function unlock(feature) { if (pro) pro.requirePro(feature); }

const view = document.getElementById("view");
const modeBadge = document.getElementById("mode");
const VISITED_KEY = "roots.visited";
const BEST_KEY = "roots.bestQuiz";

const state = { words: [], languages: [], colors: {}, filters: { q: "", lang: "", category: "" }, quiz: null };

function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function colorOf(language) {
  return state.colors[language] || "#64748b";
}

function readVisited() {
  try { return new Set(JSON.parse(localStorage.getItem(VISITED_KEY) || "[]")); } catch (e) { return new Set(); }
}

function markVisited(slug) {
  const v = readVisited();
  v.add(slug);
  try { localStorage.setItem(VISITED_KEY, JSON.stringify(Array.from(v))); } catch (e) { /* private mode */ }
}

function setNav(name) {
  document.querySelectorAll("[data-nav]").forEach(function (a) {
    a.classList.toggle("active", a.getAttribute("data-nav") === name);
  });
}

function card(w, visited) {
  const locked = !isFreeWord(w.slug);
  return '<a class="card' + (locked ? " cf-locked-item" : "") + '" href="#/word/' + esc(w.slug) + '"' +
    (locked ? ' data-cf-locked="1" data-cf-feature="This word journey"' : "") + ">" +
    (locked ? gate.pill : (isPro() && visited.has(w.slug) ? '<span class="stamp">visited</span>' : "")) +
    '<span class="origin"><i class="dot" style="background:' + esc(colorOf(w.origin)) + '"></i>' + esc(w.origin) + "</span>" +
    "<h3>" + esc(w.word) + "</h3>" +
    "<p><em>" + esc(w.root) + "</em> · “" + esc(w.rootMeaning) + "”</p></a>";
}

function parseQuery(hash) {
  const i = hash.indexOf("?");
  const out = {};
  if (i === -1) return out;
  new URLSearchParams(hash.slice(i + 1)).forEach(function (v, k) { out[k] = v; });
  return out;
}

/* ---------- Atlas ---------- */
async function renderAtlas(query) {
  setNav("atlas");
  if (query.lang !== undefined) state.filters.lang = query.lang;
  if (query.q !== undefined) state.filters.q = query.q;
  const today = await data.daily();
  const visited = readVisited();
  const origins = core.originLanguages(state.words);
  const categories = Array.from(new Set(state.words.map(function (w) { return w.category; }))).sort();
  const pct = Math.round((visited.size / state.words.length) * 100);
  const t = today.word;

  view.innerHTML =
    '<section class="hero"><div>' +
      "<h1>Every word carries a passport.</h1>" +
      "<p>" + state.words.length + " everyday English words, traced back through the " + origins.length +
      " languages that first carried them. Coffee passed through Turkish and Italian, and checkmate started as Persian.</p>" +
      (isPro()
        ? '<div class="passport"><span>Passport stamps</span><div class="meter"><i style="width:' + pct + '%"></i></div><b>' +
          visited.size + "/" + state.words.length + "</b></div>"
        : '<div class="passport cf-passport-locked" data-cf-locked="1" data-cf-feature="Passport stamps and progress" role="button" tabindex="0" title="Passport stamps are a Pro feature"><span>Passport stamps</span>' +
          gate.pill + "</div>") +
    "</div>" +
    '<a class="today" href="#/word/' + esc(t.slug) + '"><small>Word of the day · ' + esc(today.date) + "</small>" +
      "<strong>" + esc(t.word) + "</strong><span>from " + esc(t.origin) + " <em>" + esc(t.root) + "</em>, “" + esc(t.rootMeaning) + "”</span>" +
      "<span>" + (t.path.length - 1) + " hops to English →</span></a></section>" +
    '<div class="controls">' +
      '<input id="q" type="search" placeholder="Search words, roots or languages…" aria-label="Search" value="' + esc(state.filters.q) + '">' +
      '<select id="cat" aria-label="Category"><option value="">All categories</option>' +
      categories.map(function (c) {
        return '<option value="' + esc(c) + '"' + (state.filters.category === c ? " selected" : "") + ">" + esc(c[0].toUpperCase() + c.slice(1)) + "</option>";
      }).join("") + "</select></div>" +
    '<div class="chips" role="group" aria-label="Origin language">' +
      '<button class="chip" data-lang="" aria-pressed="' + (!state.filters.lang) + '">All origins</button>' +
      origins.map(function (o) {
        return '<button class="chip" data-lang="' + esc(o.id) + '" aria-pressed="' + (state.filters.lang === o.id) + '">' +
          '<i class="dot" style="background:' + esc(colorOf(o.name)) + '"></i>' + esc(o.name) + " <span class=\"muted\">" + o.count + "</span></button>";
      }).join("") + "</div>" +
    '<p class="count" id="count"></p><div class="grid" id="grid"></div>';

  function paint() {
    const list = core.filterWords(state.words, state.filters);
    document.getElementById("count").textContent = list.length + (list.length === 1 ? " word" : " words");
    document.getElementById("grid").innerHTML = list.length
      ? list.map(function (w) { return card(w, visited); }).join("")
      : '<div class="empty">No words match that search yet. Try a language name like “Persian” or a meaning like “storm”.</div>';
  }
  paint();
  document.getElementById("q").addEventListener("input", function (e) { state.filters.q = e.target.value; paint(); });
  document.getElementById("cat").addEventListener("change", function (e) { state.filters.category = e.target.value; paint(); });
  view.querySelectorAll("[data-lang]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.filters.lang = btn.getAttribute("data-lang");
      view.querySelectorAll("[data-lang]").forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
      paint();
    });
  });
}

/* ---------- Word detail ---------- */
async function renderWord(slug) {
  setNav("atlas");
  const w = await data.word(slug);
  if (!w) {
    view.innerHTML = '<a class="back" href="#/">← Back to the atlas</a><div class="empty">That word is not in the atlas yet.</div>';
    return;
  }
  const locked = !isFreeWord(w.slug);
  if (!locked && isPro()) markVisited(w.slug);
  const related = core.relatedWords(state.words, w, 4);
  const visited = readVisited();
  const idx = state.words.findIndex(function (x) { return x.slug === w.slug; });
  const next = state.words[(idx + 1) % state.words.length];
  document.title = w.word + " · Word Roots Atlas";

  view.innerHTML =
    '<a class="back" href="#/">← Back to the atlas</a>' +
    '<header class="word-head"><h1>' + esc(w.word) + "</h1>" +
    '<p class="from">from <b>' + esc(w.origin) + "</b> <em>" + esc(w.root) + "</em>, “" + esc(w.rootMeaning) + "”</p></header>" +
    '<div class="badges"><span class="badge cat">' + esc(w.category) + '</span><span class="badge">First recorded in English: ' +
      esc(w.firstRecorded) + '</span><span class="badge">' + (w.path.length - 1) + " hops</span></div>" +
    (locked
      ? "<h2>The journey " + gate.pill + "</h2>" +
        gate.panel("This word journey is part of Pro", "Free includes " + FREE_WORDS.length + " of " + state.words.length +
          " word journeys plus the word of the day. Unlock Pro to follow all " + state.words.length + " journeys.")
      : "<h2>The journey</h2>" +
        '<ol class="journey">' + w.path.map(function (p) {
          return '<li><div class="step" style="--c:' + esc(colorOf(p.language)) + '"><small>' + esc(p.language) + "</small><span>" + esc(p.form) + "</span></div></li>";
        }).join("") + "</ol>") +
    '<div class="panels">' +
    (locked ? "" : '<section class="panel"><h2>Did you know?</h2><p>' + esc(w.fact) + "</p></section>") +
    (isPro()
      ? '<section class="panel" id="def"><h2>Meaning today</h2><p class="muted">Looking it up in the Free Dictionary API…</p></section>'
      : '<section class="panel" id="def" data-cf-locked="1" data-cf-feature="Live definitions"><h2>Meaning today ' + gate.pill +
        '</h2><p class="muted">Live definitions from the dictionary API are a Pro feature. <button type="button" class="btn ghost" data-cf-locked="1" data-cf-feature="Live definitions">Unlock Pro</button></p></section>') +
    "</div>" +
    (related.length ? "<h2>More from " + esc(w.origin) + '</h2><div class="grid">' + related.map(function (r) { return card(r, visited); }).join("") + "</div>" : "") +
    '<p style="margin-top:28px"><a class="btn" href="#/word/' + esc(next.slug) + '">Next word: ' + esc(next.word) + " →</a></p>";

  const box = document.getElementById("def");
  if (!isPro()) return;
  try {
    const d = await data.definition(w.word);
    if (!box.isConnected) return;
    box.innerHTML = "<h2>Meaning today</h2>" + (d
      ? "<p><b>" + esc(w.word) + "</b> " + (d.phonetic ? '<span class="muted">' + esc(d.phonetic) + "</span> " : "") +
        "<em>" + esc(d.partOfSpeech) + "</em></p><p>" + esc(d.definition) + "</p>"
      : '<p class="muted">No dictionary entry found.</p>');
  } catch (e) {
    if (box.isConnected) box.innerHTML = '<h2>Meaning today</h2><p class="muted">You are offline. The live definition will show up when you reconnect.</p>';
  }
}

/* ---------- Quiz ---------- */
async function renderQuiz() {
  setNav("quiz");
  if (!isPro()) {
    view.innerHTML = '<section class="quiz"><h1>Origin quiz ' + gate.pill + "</h1>" +
      gate.panel("The origin quiz is part of Pro", "10 rounds with streaks, ranks and a saved personal best. Unlock Pro to play.") +
      '<p style="text-align:center"><a class="btn ghost" href="#/">Explore the free atlas</a></p></section>';
    return;
  }
  if (!state.quiz || state.quiz.done) {
    const q = await data.quiz(10);
    state.quiz = { questions: q.questions, answers: [], index: 0, done: false };
  }
  paintQuestion();
}

function paintQuestion() {
  const qz = state.quiz;
  const q = qz.questions[qz.index];
  const answered = qz.answers.length > qz.index;
  const chosen = qz.answers[qz.index];
  const w = core.getWord(state.words, q.slug);
  view.innerHTML =
    '<section class="quiz"><div class="progress"><i style="width:' + ((qz.index + (answered ? 1 : 0)) / qz.questions.length * 100) + '%"></i></div>' +
    '<p class="muted" style="text-align:center">Question ' + (qz.index + 1) + " of " + qz.questions.length + " · Which language did this word start in?</p>" +
    '<h1 class="q-word">' + esc(q.word) + "</h1>" +
    '<p class="q-hint">Original meaning: “' + esc(q.hint) + "”</p>" +
    '<div class="choices">' + q.choices.map(function (c) {
      let cls = "choice";
      if (answered && c === q.answer) cls += " right";
      else if (answered && c === chosen) cls += " wrong";
      return '<button class="' + cls + '" data-choice="' + esc(c) + '"' + (answered ? " disabled" : "") + ">" + esc(c) + "</button>";
    }).join("") + "</div>" +
    (answered
      ? '<div class="reveal panel"><p><b>' + (chosen === q.answer ? "Correct!" : "Not quite.") + "</b> " + esc(w ? w.fact : "") + "</p>" +
        '<p class="muted">' + (w ? w.path.map(function (p) { return esc(p.language) + " <em>" + esc(p.form) + "</em>"; }).join(" → ") : "") + "</p>" +
        '<button class="btn" id="next">' + (qz.index + 1 < qz.questions.length ? "Next word →" : "See my score") + "</button></div>"
      : "") + "</section>";

  view.querySelectorAll("[data-choice]").forEach(function (b) {
    b.addEventListener("click", function () {
      qz.answers[qz.index] = b.getAttribute("data-choice");
      paintQuestion();
    });
  });
  const nextBtn = document.getElementById("next");
  if (nextBtn) {
    nextBtn.focus();
    nextBtn.addEventListener("click", function () {
      if (qz.index + 1 < qz.questions.length) { qz.index++; paintQuestion(); } else { paintScore(); }
    });
  }
}

function paintScore() {
  const qz = state.quiz;
  qz.done = true;
  const s = core.scoreQuiz(qz.questions, qz.answers);
  let best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY) || 0); } catch (e) { best = 0; }
  const isBest = s.correct > best;
  if (isBest) { try { localStorage.setItem(BEST_KEY, String(s.correct)); } catch (e) { /* ignore */ } }
  view.innerHTML =
    '<section class="quiz"><div class="score"><p class="muted">Your rank</p><h1>' + esc(s.title) + "</h1>" +
    '<p class="big">' + s.correct + "/" + s.total + "</p>" +
    "<p>Best streak: " + s.bestStreak + " · " + (isBest ? "New personal best!" : "Personal best: " + best + "/" + s.total) + "</p>" +
    '<p><button class="btn" id="again">Play again</button> <a class="btn ghost" href="#/">Explore the atlas</a></p>' +
    '<ul class="review">' + qz.questions.map(function (q, i) {
      const ok = qz.answers[i] === q.answer;
      return '<li><a href="#/word/' + esc(q.slug) + '">' + esc(q.word) + "</a><span>" + (ok ? "✓ " : "✗ ") + esc(q.answer) + "</span></li>";
    }).join("") + "</ul></div></section>";
  document.getElementById("again").addEventListener("click", function () { state.quiz = null; renderQuiz(); });
}

/* ---------- Languages ---------- */
async function renderLanguages() {
  setNav("languages");
  const s = await data.stats();
  const langs = (await data.languages()).filter(function (l) { return l.words > 0; })
    .sort(function (a, b) { return b.words - a.words || a.name.localeCompare(b.name); });
  const max = langs.length ? langs[0].words : 1;
  view.innerHTML =
    "<h1>Where English borrowed from</h1>" +
    '<p class="muted">Each word is counted once, under the oldest language we can trace it to. Tap a language to filter the atlas.</p>' +
    '<div class="tiles">' +
      '<div class="tile"><b>' + s.words + "</b><span>words traced</span></div>" +
      '<div class="tile"><b>' + s.originLanguages + "</b><span>origin languages</span></div>" +
      '<div class="tile"><b>' + s.averageHops + "</b><span>average hops to English</span></div>" +
      '<div class="tile"><b>' + esc(s.longestJourney ? s.longestJourney.word : "–") + "</b><span>longest journey (" +
        (s.longestJourney ? s.longestJourney.hops : 0) + " hops)</span></div></div>" +
    '<div class="langs">' + langs.map(function (l) {
      return '<a class="lang" href="#/?lang=' + esc(l.id) + '"><span><b>' + esc(l.name) + "</b><small>" + esc(l.family) + " · " + esc(l.region) + "</small></span>" +
        '<span class="bar"><i style="width:' + Math.max(6, (l.words / max) * 100) + "%;background:" + esc(l.color) + '"></i></span><b>' + l.words + "</b></a>";
    }).join("") + "</div>";
}

/* ---------- Router ---------- */
async function route() {
  const hash = location.hash || "#/";
  const path = hash.slice(1).split("?")[0];
  document.title = "Word Roots Atlas";
  try {
    if (path.indexOf("/word/") === 0) await renderWord(decodeURIComponent(path.slice(6)));
    else if (path === "/quiz") await renderQuiz();
    else if (path === "/languages") await renderLanguages();
    else await renderAtlas(parseQuery(hash));
  } catch (err) {
    console.error(err);
    view.innerHTML = '<div class="empty">Something went wrong loading the atlas. Please refresh the page.</div>';
  }
  window.scrollTo(0, 0);
}

function decorateNav() {
  const q = document.querySelector('[data-nav="quiz"]');
  if (q && gate) gate.markTab(q, !isPro());
}

async function start() {
  if (window.ClayFolksPro && window.ClayFolksProConfig) {
    const cfg = window.ClayFolksProConfig;
    pro = window.ClayFolksPro.init({
      app: cfg.slug, buyAppUrl: cfg.buyAppUrl, buyAllUrl: cfg.buyAllUrl,
      freeLabel: "Free · 22 of 85 journeys",
      onChange: function () { decorateNav(); route(); }
    });
  }
  document.addEventListener("click", function (e) {
    const el = e.target.closest && e.target.closest("[data-cf-locked]");
    const nav = e.target.closest && e.target.closest('[data-nav="quiz"]');
    if (el && !isPro()) { e.preventDefault(); e.stopPropagation(); unlock(el.getAttribute("data-cf-feature") || "This"); return; }
    if (nav && !isPro()) { e.preventDefault(); unlock("The origin quiz"); }
  }, true);
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.closest && e.target.closest('[data-cf-locked][role="button"]');
    if (el && !isPro()) { e.preventDefault(); unlock(el.getAttribute("data-cf-feature") || "This"); }
  });
  const mode = await data.detectMode();
  modeBadge.textContent = mode === "api" ? "● Live REST API" : "● Offline JSON";
  modeBadge.className = "mode " + mode;
  const results = await Promise.all([data.allWords(), data.languages()]);
  state.words = results[0];
  state.languages = results[1];
  state.languages.forEach(function (l) { state.colors[l.name] = l.color; });
  try { const d = await data.daily(); dailySlug = d && d.word ? d.word.slug : null; } catch (e) { dailySlug = null; }
  decorateNav();
  window.addEventListener("hashchange", route);
  await route();
}

start();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function () { /* optional */ });
  });
}
