import * as core from "./core.js";
import * as data from "./data.js";

/* ---------- Free vs Pro ----------
 * Free: atlas browsing and search, word of the day, 22 of 85 word journeys (~26%), Languages overview, Flashcards (free words), Saved Wordbook.
 * Pro (license key): the other 63 journeys, live definitions, origin quiz, full flashcard deck, passport stamps and progress.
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
const SAVED_KEY = "roots.wordbook";
const MASTERED_KEY = "roots.mastered";
const THEME_KEY = "roots.theme";

const state = {
  words: [],
  languages: [],
  colors: {},
  filters: { q: "", lang: "", family: "", category: "", sort: "alpha" },
  quiz: null,
  fc: { deck: [], index: 0, flipped: false }
};

function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(function () { el.classList.remove("show"); }, 2400);
}

function colorOf(language) { return state.colors[language] || "#64748b"; }

function readSet(key) {
  try { return new Set(JSON.parse(localStorage.getItem(key) || "[]")); } catch (e) { return new Set(); }
}
function writeSet(key, set) {
  try { localStorage.setItem(key, JSON.stringify(Array.from(set))); } catch (e) { /* private mode */ }
}

function readVisited() { return readSet(VISITED_KEY); }
function markVisited(slug) { const v = readVisited(); v.add(slug); writeSet(VISITED_KEY, v); }

function readSaved() { return readSet(SAVED_KEY); }
function toggleSaved(slug) {
  const s = readSaved();
  let added = false;
  if (s.has(slug)) { s.delete(slug); } else { s.add(slug); added = true; }
  writeSet(SAVED_KEY, s);
  updateWordbookBadge();
  showToast(added ? "Saved to Wordbook" : "Removed from Wordbook");
  return added;
}

function updateWordbookBadge() {
  const pill = document.getElementById("wb-count");
  if (!pill) return;
  const n = readSaved().size;
  pill.textContent = String(n);
  pill.hidden = n === 0;
}

function setNav(name) {
  document.querySelectorAll("[data-nav]").forEach(function (a) {
    a.classList.toggle("active", a.getAttribute("data-nav") === name);
  });
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

function card(w, visited, saved) {
  const locked = !isFreeWord(w.slug);
  const isSaved = saved && saved.has(w.slug);
  return '<div class="card' + (locked ? " cf-locked-item" : "") + '" style="--c:' + esc(colorOf(w.origin)) + '">' +
    (locked ? gate.pill : (visited.has(w.slug) ? '<span class="stamp">visited</span>' : "")) +
    '<a href="#/word/' + esc(w.slug) + '" style="text-decoration:none;color:inherit"' +
    (locked ? ' data-cf-locked="1" data-cf-feature="This word journey"' : "") + ">" +
    "<h3>" + esc(w.word) + "</h3>" +
    '<span class="origin"><i class="dot" style="background:' + esc(colorOf(w.origin)) + '"></i>' + esc(w.origin) + "</span>" +
    "<p>" + esc(w.root) + " · “" + esc(w.rootMeaning) + "”</p></a>" +
    '<div class="card-actions"><span class="muted" style="font-size:.76rem">' + (w.path.length - 1) + " hops · " + esc(w.firstRecorded) + "</span>" +
    '<button type="button" class="star-btn' + (isSaved ? " saved" : "") + '" data-save="' + esc(w.slug) + '">' + (isSaved ? "★ Saved" : "☆ Save") + "</button></div>" +
    "</div>";
}

function parseQuery(hash) {
  const i = hash.indexOf("?");
  if (i === -1) return {};
  const p = new URLSearchParams(hash.slice(i + 1));
  return { lang: p.get("lang") || "", family: p.get("family") || "" };
}

/* ---------- Atlas ---------- */
async function renderAtlas(query) {
  setNav("atlas");
  if (query.lang) {
    const match = state.languages.find(function (l) { return l.id === query.lang || l.name.toLowerCase() === query.lang.toLowerCase(); });
    state.filters.lang = match ? match.name : "";
  }
  if (query.family) state.filters.family = query.family;

  const daily = await data.daily();
  const visited = readVisited();
  const saved = readSaved();
  const origins = core.originLanguages(state.words);
  const families = core.languageFamilies(state.words, state.languages);
  const categories = Array.from(new Set(state.words.map(function (w) { return w.category; }))).sort();

  view.innerHTML =
    '<section class="hero">' +
      '<div><h1>Every word is a <em>traveler</em>.</h1>' +
      "<p>Trace " + state.words.length + " everyday English words back to the languages that first shaped them — with interactive SVG ancestry trees, flashcards, and a personal wordbook.</p>" +
      '<p class="kbd-hint">Shortcuts: <kbd>/</kbd> search · <kbd>r</kbd> random word · <kbd>Esc</kbd> clear filters</p></div>' +
      '<a class="today" href="#/word/' + esc(daily.word.slug) + '"><small>Word of the day · ' + esc(daily.date) + "</small>" +
      "<strong>" + esc(daily.word.word) + "</strong><span>From " + esc(daily.word.origin) + " <em>" + esc(daily.word.root) + "</em> — “" + esc(daily.word.rootMeaning) + "”</span></a>" +
    "</section>" +
    '<div class="controls">' +
      '<input id="q" type="search" placeholder="Search a word, root, language, or meaning…" value="' + esc(state.filters.q) + '" aria-label="Search words">' +
      '<select id="cat" aria-label="Filter by category"><option value="">All topics</option>' +
        categories.map(function (c) { return '<option value="' + esc(c) + '"' + (state.filters.category === c ? " selected" : "") + ">" + esc(c[0].toUpperCase() + c.slice(1)) + "</option>"; }).join("") +
      "</select>" +
      '<select id="sort" aria-label="Sort words">' +
        '<option value="alpha"' + (state.filters.sort === "alpha" ? " selected" : "") + '>Sort: A–Z</option>' +
        '<option value="hops"' + (state.filters.sort === "hops" ? " selected" : "") + '>Sort: Longest journey</option>' +
        '<option value="oldest"' + (state.filters.sort === "oldest" ? " selected" : "") + '>Sort: Earliest in English</option>' +
      "</select>" +
    "</div>" +
    '<div class="family-chips" role="group" aria-label="Filter by language family">' +
      '<button class="chip" data-fam="" aria-pressed="' + (!state.filters.family) + '">All families</button>' +
      families.slice(0, 9).map(function (f) {
        return '<button class="chip" data-fam="' + esc(f.family) + '" aria-pressed="' + (state.filters.family === f.family) + '">' +
          '<i class="dot" style="background:' + esc(f.color) + '"></i>' + esc(f.family) + " (" + f.words + ")</button>";
      }).join("") +
    "</div>" +
    '<div class="chips" role="group" aria-label="Filter by origin language">' +
      '<button class="chip" data-lang="" aria-pressed="' + (!state.filters.lang) + '">All origins</button>' +
      origins.slice(0, 12).map(function (o) {
        return '<button class="chip" data-lang="' + esc(o.language) + '" aria-pressed="' + (state.filters.lang === o.language) + '">' +
          '<i class="dot" style="background:' + esc(colorOf(o.language)) + '"></i>' + esc(o.language) + " (" + o.count + ")</button>";
      }).join("") +
    "</div>" +
    '<p class="count" id="count"></p>' +
    '<div class="grid" id="grid"></div>';

  function paint() {
    const list = core.filterWordsByFamily(state.words, state.languages, state.filters);
    const curSaved = readSaved();
    document.getElementById("count").textContent =
      "Showing " + list.length + " of " + state.words.length + " words" +
      (isPro() ? " · " + visited.size + " visited" : " · " + FREE_WORDS.length + " free journeys") +
      (curSaved.size ? " · " + curSaved.size + " in Wordbook" : "");
    document.getElementById("grid").innerHTML = list.length
      ? list.map(function (w) { return card(w, visited, curSaved); }).join("")
      : '<div class="empty">No words match those filters. <button class="btn ghost" id="clear-filters" type="button" style="margin-left:8px">Reset filters</button></div>';
    const resetBtn = document.getElementById("clear-filters");
    if (resetBtn) resetBtn.addEventListener("click", function () {
      state.filters = { q: "", lang: "", family: "", category: "", sort: "alpha" };
      renderAtlas({});
    });
  }
  paint();

  document.getElementById("q").addEventListener("input", function (e) { state.filters.q = e.target.value; paint(); });
  document.getElementById("cat").addEventListener("change", function (e) { state.filters.category = e.target.value; paint(); });
  document.getElementById("sort").addEventListener("change", function (e) { state.filters.sort = e.target.value; paint(); });
  view.querySelectorAll("[data-lang]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.filters.lang = btn.getAttribute("data-lang");
      view.querySelectorAll("[data-lang]").forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
      paint();
    });
  });
  view.querySelectorAll("[data-fam]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.filters.family = btn.getAttribute("data-fam");
      view.querySelectorAll("[data-fam]").forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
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
  const saved = readSaved();
  const isSaved = saved.has(w.slug);
  const idx = state.words.findIndex(function (x) { return x.slug === w.slug; });
  const next = state.words[(idx + 1) % state.words.length];
  document.title = w.word + " · Word Roots Atlas";

  const treeSvg = locked ? "" : core.buildEtymologyTreeSvg(w, related, state.colors);

  view.innerHTML =
    '<a class="back" href="#/">← Back to the atlas</a>' +
    '<div class="word-head-row"><header class="word-head"><h1>' + esc(w.word) + "</h1>" +
    '<p class="from">from <b>' + esc(w.origin) + "</b> <em>" + esc(w.root) + "</em>, “" + esc(w.rootMeaning) + "”</p></header>" +
    '<button type="button" class="star-btn' + (isSaved ? " saved" : "") + '" data-save="' + esc(w.slug) + '" style="padding:10px 14px;font-size:.9rem">' +
      (isSaved ? "★ Saved in Wordbook" : "☆ Save to Wordbook") + "</button></div>" +
    '<div class="badges"><span class="badge cat">' + esc(w.category) + '</span><span class="badge">First recorded in English: ' +
      esc(w.firstRecorded) + '</span><span class="badge">' + (w.path.length - 1) + " hops</span></div>" +
    (locked
      ? "<h2>The journey " + gate.pill + "</h2>" +
        gate.panel("This word journey is part of Pro", "Free includes " + FREE_WORDS.length + " of " + state.words.length +
          " word journeys plus the word of the day. Unlock Pro to follow all " + state.words.length + " journeys.")
      : '<h2>Etymology Family Tree</h2><div class="tree-wrap">' + treeSvg + "</div>" +
        '<h2>Step-by-step journey</h2><ol class="journey">' + w.path.map(function (p) {
          return '<li><div class="step" style="--c:' + esc(colorOf(p.language)) + '"><small>' + esc(p.language) + "</small><span>" + esc(p.form) + "</span></div></li>";
        }).join("") + "</ol>") +
    '<div class="panels">' +
    (locked ? "" : '<section class="panel"><h2>Did you know?</h2><p>' + esc(w.fact) + "</p></section>") +
    (isPro()
      ? '<section class="panel" id="def"><h2>Meaning today</h2><p class="muted">Looking it up in the Free Dictionary API…</p></section>'
      : '<section class="panel" id="def" data-cf-locked="1" data-cf-feature="Live definitions"><h2>Meaning today ' + gate.pill +
        '</h2><p class="muted">Live definitions from the dictionary API are a Pro feature. <button type="button" class="btn ghost" data-cf-locked="1" data-cf-feature="Live definitions">Unlock Pro</button></p></section>') +
    "</div>" +
    (related.length ? "<h2>More from " + esc(w.origin) + '</h2><div class="grid">' + related.map(function (r) { return card(r, visited, saved); }).join("") + "</div>" : "") +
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

/* ---------- Flashcards ---------- */
function renderFlashcards() {
  setNav("flashcards");
  const pool = state.words.filter(function (w) { return isFreeWord(w.slug); });
  if (!state.fc.deck.length || state.fc.deck.length !== pool.length) {
    state.fc.deck = pool.slice().sort(function () { return Math.random() - 0.5; });
    state.fc.index = 0;
    state.fc.flipped = false;
  }
  const mastered = readSet(MASTERED_KEY);
  const w = state.fc.deck[state.fc.index % state.fc.deck.length];

  view.innerHTML =
    '<section class="fc-wrap"><h1>Root Flashcards</h1>' +
    '<div class="fc-stats"><span>Card ' + ((state.fc.index % state.fc.deck.length) + 1) + " of " + state.fc.deck.length + "</span>" +
    "<span>Mastered: <b>" + mastered.size + "</b></span>" +
    (!isPro() ? '<span>Free deck (' + FREE_WORDS.length + ' words) · <a href="#/quiz">Unlock all ' + state.words.length + ' with Pro</a></span>' : "") +
    "</div>" +
    '<div class="fc-card" id="fc-card" tabindex="0" role="button" aria-label="Flip flashcard">' +
      (!state.fc.flipped
        ? '<small class="muted" style="text-transform:uppercase;letter-spacing:.12em">Tap or press Space to reveal origin</small>' +
          '<h2 class="fc-word">' + esc(w.word) + "</h2>" +
          '<p class="muted">Category: ' + esc(w.category) + " · First recorded " + esc(w.firstRecorded) + "</p>"
        : '<small class="muted" style="text-transform:uppercase;letter-spacing:.12em">Origin revealed</small>' +
          '<h2 class="fc-word" style="font-size:2.4rem">' + esc(w.origin) + "</h2>" +
          '<p style="font-size:1.15rem"><em>' + esc(w.root) + "</em> — “" + esc(w.rootMeaning) + "”</p>" +
          '<p class="muted">' + w.path.map(function (p) { return esc(p.language); }).join(" → ") + "</p>" +
          '<p style="max-width:48ch;margin:4px auto 0;font-size:.92rem">' + esc(w.fact) + "</p>") +
    "</div>" +
    '<div class="fc-actions">' +
      '<button type="button" class="btn ghost" id="fc-flip">' + (state.fc.flipped ? "Show word" : "Flip card") + "</button>" +
      '<button type="button" class="btn ghost" id="fc-review">Review again</button>' +
      '<button type="button" class="btn" id="fc-knew">✓ I knew this</button>' +
      '<button type="button" class="btn ghost" id="fc-shuffle">Shuffle</button>' +
    "</div></section>";

  const flip = function () { state.fc.flipped = !state.fc.flipped; renderFlashcards(); };
  document.getElementById("fc-card").addEventListener("click", flip);
  document.getElementById("fc-flip").addEventListener("click", flip);
  document.getElementById("fc-review").addEventListener("click", function () {
    mastered.delete(w.slug);
    writeSet(MASTERED_KEY, mastered);
    state.fc.index = (state.fc.index + 1) % state.fc.deck.length;
    state.fc.flipped = false;
    renderFlashcards();
  });
  document.getElementById("fc-knew").addEventListener("click", function () {
    mastered.add(w.slug);
    writeSet(MASTERED_KEY, mastered);
    state.fc.index = (state.fc.index + 1) % state.fc.deck.length;
    state.fc.flipped = false;
    showToast("Marked mastered!");
    renderFlashcards();
  });
  document.getElementById("fc-shuffle").addEventListener("click", function () {
    state.fc.deck = pool.slice().sort(function () { return Math.random() - 0.5; });
    state.fc.index = 0;
    state.fc.flipped = false;
    showToast("Deck shuffled");
    renderFlashcards();
  });
}

/* ---------- Wordbook ---------- */
function renderWordbook() {
  setNav("wordbook");
  const saved = readSaved();
  const visited = readVisited();
  const list = state.words.filter(function (w) { return saved.has(w.slug); });

  view.innerHTML =
    '<div class="wb-head"><div><h1>Saved Wordbook</h1><p class="muted">' + list.length + " saved word" + (list.length === 1 ? "" : "s") + " stored locally in your browser.</p></div>" +
    '<div class="wb-btns">' +
      '<button type="button" class="btn ghost" id="wb-csv"' + (!list.length ? " disabled" : "") + '>Export CSV</button>' +
      '<button type="button" class="btn" id="wb-json"' + (!list.length ? " disabled" : "") + '>Export JSON</button>' +
    "</div></div>" +
    (list.length
      ? '<div class="grid">' + list.map(function (w) { return card(w, visited, saved); }).join("") + "</div>"
      : '<div class="empty">Your Wordbook is empty. Tap <b>☆ Save</b> on any word in the <a href="#/">Atlas</a> to collect your favorite etymologies.</div>');

  const csvBtn = document.getElementById("wb-csv");
  if (csvBtn) csvBtn.addEventListener("click", function () {
    downloadFile("word-roots-wordbook.csv", core.formatWordbookCsv(list), "text/csv;charset=utf-8");
    showToast("Exported Wordbook CSV");
  });
  const jsonBtn = document.getElementById("wb-json");
  if (jsonBtn) jsonBtn.addEventListener("click", function () {
    downloadFile("word-roots-wordbook.json", JSON.stringify(list, null, 2), "application/json");
    showToast("Exported Wordbook JSON");
  });
}

/* ---------- Quiz ---------- */
async function renderQuiz() {
  setNav("quiz");
  if (!isPro()) {
    view.innerHTML = '<section class="quiz"><h1>Origin quiz ' + gate.pill + "</h1>" +
      gate.panel("The origin quiz is part of Pro", "10 rounds with streaks, ranks and a saved personal best. Unlock Pro to play.") +
      '<p style="text-align:center"><a class="btn ghost" href="#/flashcards">Try free Flashcards instead</a></p></section>';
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
    '<p style="margin-top:20px"><button class="btn" id="again">Play again</button> <a class="btn ghost" href="#/">Back to atlas</a></p>' +
    '<ul class="review">' + qz.questions.map(function (q, i) {
      const ok = qz.answers[i] === q.answer;
      return '<li><span><a href="#/word/' + esc(q.slug) + '">' + esc(q.word) + "</a></span><span>" + (ok ? "✓ " : "✗ ") + esc(q.answer) + "</span></li>";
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
    else if (path === "/flashcards") renderFlashcards();
    else if (path === "/wordbook") renderWordbook();
    else if (path === "/quiz") await renderQuiz();
    else if (path === "/languages") await renderLanguages();
    else await renderAtlas(parseQuery(hash));
  } catch (err) {
    console.error(err);
    view.innerHTML = '<div class="empty">Something went wrong loading the atlas. Please refresh the page.</div>';
  }
  window.scrollTo(0, 0);
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "light" || saved === "dark") document.documentElement.setAttribute("data-theme", saved);
  const btn = document.getElementById("theme-toggle");
  if (btn) btn.addEventListener("click", function () {
    const cur = document.documentElement.getAttribute("data-theme");
    const sysDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const next = cur === "dark" ? "light" : cur === "light" ? "dark" : (sysDark ? "light" : "dark");
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
    showToast("Theme: " + next);
  });
}

function decorateNav() {
  const q = document.querySelector('[data-nav="quiz"]');
  if (q && gate) gate.markTab(q, !isPro());
}

async function start() {
  initTheme();
  updateWordbookBadge();
  if (window.ClayFolksPro && window.ClayFolksProConfig) {
    const cfg = window.ClayFolksProConfig;
    pro = window.ClayFolksPro.init({
      app: cfg.slug, buyAppUrl: cfg.buyAppUrl, buyAllUrl: cfg.buyAllUrl,
      freeLabel: "Free · 22 of 85 journeys",
      onChange: function () { decorateNav(); route(); }
    });
  }
  document.addEventListener("click", function (e) {
    const saveBtn = e.target.closest && e.target.closest("[data-save]");
    if (saveBtn) {
      e.preventDefault();
      e.stopPropagation();
      const slug = saveBtn.getAttribute("data-save");
      const added = toggleSaved(slug);
      saveBtn.classList.toggle("saved", added);
      saveBtn.textContent = saveBtn.textContent.includes("Wordbook")
        ? (added ? "★ Saved in Wordbook" : "☆ Save to Wordbook")
        : (added ? "★ Saved" : "☆ Save");
      if ((location.hash || "").startsWith("#/wordbook")) renderWordbook();
      return;
    }
    const el = e.target.closest && e.target.closest("[data-cf-locked]");
    const nav = e.target.closest && e.target.closest('[data-nav="quiz"]');
    if (el && !isPro()) { e.preventDefault(); e.stopPropagation(); unlock(el.getAttribute("data-cf-feature") || "This"); return; }
    if (nav && !isPro()) { e.preventDefault(); unlock("The origin quiz"); }
  }, true);
  document.addEventListener("keydown", function (e) {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT")) {
      if (e.key === "Escape") { e.target.blur(); }
      return;
    }
    if (e.key === "/") {
      const q = document.getElementById("q");
      if (q) { e.preventDefault(); q.focus(); }
    } else if (e.key === "r" && state.words.length) {
      const freePool = state.words.filter(function (w) { return isFreeWord(w.slug); });
      const pick = freePool[Math.floor(Math.random() * freePool.length)];
      if (pick) location.hash = "#/word/" + encodeURIComponent(pick.slug);
    } else if (e.key === "Escape" && (state.filters.q || state.filters.lang || state.filters.family || state.filters.category)) {
      state.filters = { q: "", lang: "", family: "", category: "", sort: "alpha" };
      route();
    }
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
