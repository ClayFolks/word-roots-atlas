// Word Roots Atlas — Etymology & Morphological Research Atlas (web application).
import * as M from "./morphology.js";

const VIEWS = ["network", "analyzer", "corpus", "study", "export", "journeys"];
const LS = {
  theme: "wra_theme",
  deck: "wra_srs_deck_v1",
  recent: "wra_recent_analyses_v1",
};
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const state = {
  corpus: null,
  words: [],
  view: "network",
  rootId: "dict",
  analysis: null,
  query: "contradiction",
  corpusQ: "",
  corpusLang: "",
  corpusSet: "",
  corpusMode: "roots",
  selected: null,
  studyRevealed: false,
  studyCurrent: null,
  exportSet: "",
  journeyQ: "",
  pro: null,
};

function isPro() { return !!(state.pro && state.pro.isUnlocked()); }
function freeIds() { return M.freeRootIds(state.corpus); }
function rootOpen(id) { return isPro() || freeIds().has(id); }
function today() { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
function load(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } }
function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove("show"), 2200); }
function requirePro(feature) { if (isPro()) return true; if (state.pro && state.pro.requirePro) state.pro.requirePro(feature); return false; }
function download(name, text, type) {
  const blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function langTag(lang) {
  const l = String(lang || "").toLowerCase();
  return l.includes("greek") && l.includes("latin") ? "Greek / Latin" : l.includes("greek") ? "Greek" : l.includes("latin") ? "Latin" : lang;
}
function setTags(sets) { return (sets || []).map((s) => '<span class="tag">' + esc((M.SETS.find((x) => x.id === s) || { label: s }).label) + "</span>").join(" "); }
function proTag() { return isPro() ? "" : ' <span class="tag pro">PRO</span>'; }

/* ---------------- Network ---------------- */

function subText(n) {
  return n.type === "cognate" ? n.sub.split(":")[0] : n.type === "pie" ? "Proto-Indo-European" : n.type === "root" ? n.sub : (n.sub.length > 34 ? n.sub.slice(0, 33) + "…" : n.sub);
}
function subLen(n) { return subText(n).length; }
function renderNetworkSvg(rootId) {
  const net = M.networkFor(state.corpus, rootId, { derivativeLimit: 9 });
  if (!net) return "";
  const W = 900, H = 520;
  const pos = M.layoutNetwork(net, W, H);
  const colors = { root: "var(--accent)", pie: "var(--gold)", cognate: "var(--ok)", derivative: "var(--muted)" };
  let svg = '<svg class="chart net" viewBox="0 0 ' + W + " " + pos.__height + '" role="img" aria-label="Etymology network for ' + esc(net.root.root) + '">';
  svg += '<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="var(--line-strong)"/></marker></defs>';
  const halfW = (n) => { const isRoot = n.type === "root"; return Math.max(isRoot ? 120 : 84, Math.min(230, Math.max(n.label.length * (isRoot ? 9 : 7.2), subLen(n) * 6.1) + 22)) / 2; };
  const byId = Object.fromEntries(net.nodes.map((n) => [n.id, n]));
  for (const l of net.links) {
    const a = pos[l.from], b = pos[l.to];
    if (!a || !b) continue;
    const dir = b.x >= a.x ? 1 : -1;
    const x1 = a.x + dir * halfW(byId[l.from]), x2 = b.x - dir * halfW(byId[l.to]);
    const mx = (x1 + x2) / 2;
    svg += '<path d="M ' + x1.toFixed(1) + " " + a.y.toFixed(1) + " C " + mx.toFixed(1) + " " + a.y.toFixed(1) + ", " + mx.toFixed(1) + " " + b.y.toFixed(1) + ", " + x2.toFixed(1) + " " + b.y.toFixed(1) + '" fill="none" stroke="var(--line-strong)" stroke-width="1.2"/>';
  }
  for (const n of net.nodes) {
    const p = pos[n.id];
    if (!p) continue;
    const isRoot = n.type === "root";
    const w = Math.max(isRoot ? 120 : 78, Math.min(230, Math.max(n.label.length * (isRoot ? 9 : 7.2), subLen(n) * 6.1) + 22));
    const h = isRoot ? 50 : 38;
    const clickable = n.type === "derivative";
    svg += '<g class="node node-' + n.type + '"' + (clickable ? ' data-word="' + esc(n.word) + '" tabindex="0" role="button"' : "") + ' transform="translate(' + (p.x - w / 2).toFixed(1) + "," + (p.y - h / 2).toFixed(1) + ')">';
    svg += '<rect width="' + w.toFixed(1) + '" height="' + h + '" rx="6" fill="var(--surface-2)" stroke="' + colors[n.type] + '" stroke-width="' + (isRoot ? 2 : 1.2) + '"/>';
    svg += '<text x="' + (w / 2).toFixed(1) + '" y="' + (isRoot ? 22 : 16) + '" text-anchor="middle" font-size="' + (isRoot ? 16 : 12.5) + '" font-weight="600" style="fill:var(--text)">' + esc(n.label) + "</text>";
    const sub = subText(n);
    svg += '<text x="' + (w / 2).toFixed(1) + '" y="' + (isRoot ? 39 : 30) + '" text-anchor="middle" font-size="10">' + esc(sub) + "</text>";
    svg += "<title>" + esc(n.label + " — " + n.sub) + "</title></g>";
  }
  svg += "</svg>";
  return svg;
}

function rootListHtml() {
  const list = M.searchRoots(state.corpus, { q: state.networkQ || "" });
  return list.map((r) => '<button type="button" class="root-item' + (r.id === state.rootId ? " sel" : "") + '" data-root="' + esc(r.id) + '"><span class="rf">' + esc(r.root) + '</span><span class="rm">' + esc(r.meaning) + "</span>" + (rootOpen(r.id) ? "" : '<span class="tag pro">PRO</span>') + "</button>").join("") || '<p class="empty">No roots match.</p>';
}

function rootDetailHtml(root) {
  const ds = state.corpus.derivatives.filter((d) => d.rootIds.includes(root.id));
  return '<dl class="kv">' +
    "<dt>Root</dt><dd><strong>" + esc(root.root) + "</strong> · " + esc(root.language) + "</dd>" +
    "<dt>Meaning</dt><dd>" + esc(root.meaning) + "</dd>" +
    "<dt>Variants</dt><dd class=\"mono\">" + esc(root.variants.join(", ")) + "</dd>" +
    "<dt>PIE ancestor</dt><dd>" + (root.pie ? esc(root.pie) + (root.pieMeaning ? " “" + esc(root.pieMeaning) + "”" : "") : '<span class="muted">No widely accepted PIE etymon</span>') + "</dd>" +
    "<dt>Cognates</dt><dd>" + (root.cognates.length ? root.cognates.map((c) => esc(c.language) + " <em>" + esc(c.form) + "</em> “" + esc(c.gloss) + "”").join("; ") : '<span class="muted">—</span>') + "</dd>" +
    "<dt>Semantic shift</dt><dd>" + (root.shift ? esc(root.shift) : '<span class="muted">—</span>') + "</dd>" +
    "<dt>Vocabulary sets</dt><dd>" + (setTags(root.sets) || "—") + "</dd>" +
    "<dt>Derivatives</dt><dd>" + ds.length + "</dd></dl>" +
    '<h3 style="margin:14px 0 6px">Derived vocabulary</h3>' +
    '<div class="table-wrap"><table class="grid"><thead><tr><th>Word</th><th>Breakdown</th><th>Definition</th><th></th></tr></thead><tbody>' +
    ds.map((d) => '<tr><td><button class="link" type="button" data-word="' + esc(d.word) + '">' + esc(d.word) + '</button></td><td class="mono small">' + esc(d.parts.map((p) => p.form).join(" + ")) + "</td><td>" + esc(d.definition) + '</td><td class="right"><button class="small" type="button" data-add="' + esc(d.word) + '">+ Deck</button></td></tr>').join("") +
    "</tbody></table></div>";
}

function viewNetwork() {
  const root = state.corpus.roots.find((r) => r.id === state.rootId) || state.corpus.roots[0];
  const open = rootOpen(root.id);
  const idx = state.corpus.roots.indexOf(root);
  return '<div class="view"><div class="cols net-cols">' +
    '<section class="panel root-panel"><header><h2>Roots</h2><span class="spacer"></span><span class="sub">' + state.corpus.roots.length + ' roots</span></header>' +
    '<div class="body" style="padding:8px"><input id="network-q" type="search" placeholder="Filter roots, meanings, cognates" value="' + esc(state.networkQ || "") + '" style="width:100%"></div>' +
    '<div class="root-list" id="root-list">' + rootListHtml() + "</div></section>" +
    '<div class="stack">' +
    '<section class="panel"><header><h2>Etymology network · ' + esc(root.root) + '</h2><span class="sub hide-mobile">PIE → root → cognates &amp; derivatives</span><span class="spacer"></span>' +
    '<button class="small" type="button" data-step="-1" aria-label="Previous root">‹ Prev</button><span class="sub">' + (idx + 1) + " / " + state.corpus.roots.length + '</span><button class="small" type="button" data-step="1" aria-label="Next root">Next ›</button></header>' +
    '<div class="body tight net-canvas">' + (open ? renderNetworkSvg(root.id) : lockedPanel("The etymology network for “" + root.root + "”", "The free tier includes networks for the first " + M.FREE_ROOT_COUNT + " roots. Pro opens networks, cognates and PIE lineage for all " + state.corpus.roots.length + " roots.")) + "</div>" +
    '<div class="legend"><span class="mobile-only muted">Swipe sideways to see the full network.</span><span><i style="background:var(--gold)"></i>Proto-Indo-European</span><span><i style="background:var(--accent)"></i>Root</span><span><i style="background:var(--ok)"></i>Cognate</span><span><i style="background:var(--muted)"></i>Derivative (select to analyze)</span></div></section>' +
    '<section class="panel"><header><h2>Root dossier</h2><span class="spacer"></span><button class="small" type="button" data-root-deck="' + esc(root.id) + '"' + (open ? "" : " disabled") + ">Add derivatives to deck</button></header>" +
    '<div class="body">' + (open ? rootDetailHtml(root) : '<p class="muted">Root dossier locked. ' + esc(root.meaning) + " · " + esc(root.language) + "</p>") + "</div></section>" +
    "</div></div></div>";
}

function lockedPanel(title, text) {
  return '<div class="lockbox" style="margin:12px"><strong>' + esc(title) + ' is part of Pro</strong><p>' + esc(text) + '</p><button class="primary" type="button" data-unlock="' + esc(title) + '">Unlock Pro</button></div>';
}

/* ---------------- Analyzer ---------------- */

function partsHtml(parts) {
  return '<div class="morphemes">' + parts.map((p) => '<div class="morph m-' + esc(p.kind) + '"><span class="mk">' + esc(p.kind === "combining" ? "combining form" : p.kind) + '</span><span class="mf">' + esc(p.form) + '</span><span class="mg">' + esc(p.gloss || "—") + "</span>" + (p.language ? '<span class="ml">' + esc(p.language) + "</span>" : "") + "</div>").join('<span class="plus">+</span>') + "</div>";
}

function lineageHtml(roots) {
  if (!roots.length) return '<p class="muted">No catalogued root identified. Try a related form or check the corpus.</p>';
  return roots.map((r) => '<div class="lineage"><div class="lin-step"><span class="lk">Proto-Indo-European</span><span class="lv">' + (r.pie ? esc(r.pie) + (r.pieMeaning ? ' <span class="muted">“' + esc(r.pieMeaning) + "”</span>" : "") : '<span class="muted">not securely reconstructed</span>') + "</span></div>" +
    '<div class="lin-arrow">↓</div><div class="lin-step"><span class="lk">' + esc(r.language) + '</span><span class="lv"><button class="link" type="button" data-root="' + esc(r.id) + '"><strong>' + esc(r.root) + "</strong></button> “" + esc(r.meaning) + "”</span></div>" +
    (r.cognates.length ? '<div class="lin-arrow">↘</div><div class="lin-step"><span class="lk">Cognates</span><span class="lv">' + r.cognates.map((c) => esc(c.language) + " <em>" + esc(c.form) + "</em>").join(", ") + "</span></div>" : "") +
    (r.shift ? '<p class="small muted" style="margin-top:6px">' + esc(r.shift) + "</p>" : "") + "</div>").join("");
}

function viewAnalyzer() {
  const a = state.analysis;
  const examples = ["contradiction", "jurisdiction", "photosynthesis", "circumlocution", "hypodermic", "benevolent", "manuscript", "indefatigable"];
  const recent = load(LS.recent, []);
  let result = '<div class="empty">Type a word or choose an example to see its prefix, root and suffix structure and its lineage.</div>';
  if (a) {
    const locked = a.roots.some((r) => !rootOpen(r.id));
    result = '<div class="toolbar" style="margin-bottom:10px"><h2 style="font-size:20px">' + esc(a.word) + "</h2>" +
      '<span class="tag ' + (a.method === "curated" ? "ok" : a.found ? "accent" : "warn") + '">' + (a.method === "curated" ? "Curated segmentation" : a.found ? "Rule-based segmentation" : "No root identified") + "</span>" +
      (a.inflectedFrom ? '<span class="tag">derived from ' + esc(a.inflectedFrom) + "</span>" : "") + setTags(a.sets) + '<span class="spacer" style="flex:1"></span>' +
      (a.entry ? '<button class="small" type="button" data-add="' + esc(a.entry.word) + '">+ Add to study deck</button>' : "") + "</div>" +
      partsHtml(a.parts) +
      '<dl class="kv" style="margin-top:12px"><dt>Literal reading</dt><dd>' + esc(a.literal || "—") + "</dd>" + (a.definition ? "<dt>Definition</dt><dd>" + esc(a.definition) + "</dd>" : "") + "</dl>" +
      '<h3 style="margin:16px 0 8px">Lineage</h3>' +
      (locked && a.method !== "curated" ? lineageHtml(a.roots) : locked ? lockedPanel("Lineage for “" + a.word + "”", "Pro shows PIE ancestry, cognates and semantic development for roots outside the free set.") : lineageHtml(a.roots));
  }
  return '<div class="view"><div class="cols c-side-r"><section class="panel"><header><h2>Morpheme breakdown analyzer</h2><span class="spacer"></span><span class="sub">prefix + root + suffix</span></header><div class="body">' +
    '<form id="analyze-form" class="toolbar"><input id="analyze-q" type="text" value="' + esc(state.query) + '" placeholder="Type any English word, e.g. introspection" autocomplete="off" spellcheck="false" style="flex:1;min-width:180px;height:32px"><button class="primary" type="submit">Analyze</button></form>' +
    '<div class="chips" style="margin:10px 0 14px">' + examples.map((e) => '<button class="chip" type="button" data-example="' + e + '">' + e + "</button>").join("") + "</div>" +
    result + "</div></section>" +
    '<div class="stack"><section class="panel"><header><h2>Recent analyses</h2><span class="spacer"></span>' + (recent.length ? '<button class="small" type="button" data-clear-recent>Clear</button>' : "") + '</header><div class="body">' +
    (recent.length ? '<div class="chips">' + recent.map((w) => '<button class="chip" type="button" data-example="' + esc(w) + '">' + esc(w) + "</button>").join("") + "</div>" : '<p class="muted small">Analyzed words appear here.</p>') + "</div></section>" +
    '<section class="panel"><header><h2>How segmentation works</h2></header><div class="body small muted"><p>Words in the curated corpus (' + state.corpus.derivatives.length + ' entries) use scholarly segmentations. Other words are segmented by stripping known suffixes and prefixes and matching the longest root variant. Rule-based results are suggestions; consult a dictionary for contested etymologies.</p></div></section>' +
    '<section class="panel"><header><h2>Morpheme inventory</h2></header><div class="body"><dl class="kv"><dt>Roots</dt><dd>' + state.corpus.roots.length + "</dd><dt>Prefixes</dt><dd>" + state.corpus.prefixes.length + "</dd><dt>Suffixes</dt><dd>" + state.corpus.suffixes.length + "</dd><dt>Derivatives</dt><dd>" + state.corpus.derivatives.length + "</dd></dl></div></section></div></div></div>";
}

/* ---------------- Corpus ---------------- */

function viewCorpus() {
  const allowed = isPro() ? null : freeIds();
  const roots = M.searchRoots(state.corpus, { q: state.corpusQ, language: state.corpusLang, set: state.corpusSet });
  const derivs = M.searchDerivatives(state.corpus, { q: state.corpusQ, set: state.corpusSet });
  const langOpts = ["", "Latin", "Greek"].map((l) => '<option value="' + l + '"' + (state.corpusLang === l ? " selected" : "") + ">" + (l || "All languages") + "</option>").join("");
  const setOpts = ['<option value="">All vocabulary sets</option>'].concat(M.SETS.map((s) => '<option value="' + s.id + '"' + (state.corpusSet === s.id ? " selected" : "") + ">" + s.label + "</option>")).join("");
  let table;
  if (state.corpusMode === "roots") {
    table = '<table class="grid"><thead><tr><th>Root</th><th>Language</th><th>Meaning</th><th>PIE</th><th class="num">Derivatives</th><th>Sets</th></tr></thead><tbody>' +
      roots.map((r) => '<tr class="clickable' + (state.selected === r.id ? " sel" : "") + '" data-root="' + esc(r.id) + '"><td><strong>' + esc(r.root) + "</strong>" + (allowed && !allowed.has(r.id) ? ' <span class="tag pro">PRO</span>' : "") + "</td><td>" + esc(r.language) + "</td><td>" + esc(r.meaning) + '</td><td class="mono small">' + esc(r.pie || "—") + '</td><td class="num">' + r.derivatives.length + "</td><td>" + setTags(r.sets) + "</td></tr>").join("") +
      "</tbody></table>";
  } else {
    table = '<table class="grid"><thead><tr><th>Word</th><th>Breakdown</th><th>Definition</th><th>Root</th><th>Sets</th></tr></thead><tbody>' +
      derivs.map((d) => { const r = state.corpus.roots.find((x) => x.id === d.rootId); return '<tr class="clickable" data-word="' + esc(d.word) + '"><td><strong>' + esc(d.word) + "</strong>" + (allowed && !d.rootIds.some((id) => allowed.has(id)) ? ' <span class="tag pro">PRO</span>' : "") + '</td><td class="mono small">' + esc(d.parts.map((p) => p.form).join(" + ")) + "</td><td>" + esc(d.definition) + "</td><td>" + esc(r ? r.root : "") + "</td><td>" + setTags(d.sets) + "</td></tr>"; }).join("") +
      "</tbody></table>";
  }
  const counts = M.SETS.map((s) => ({ s, n: state.corpus.derivatives.filter((d) => d.sets.includes(s.id)).length }));
  return '<div class="view"><div class="kpis">' +
    '<div class="kpi"><div class="k">Roots</div><div class="v">' + state.corpus.roots.length + '</div><div class="n">' + state.corpus.roots.filter((r) => r.pie).length + " with PIE etymon</div></div>" +
    '<div class="kpi"><div class="k">Derived words</div><div class="v">' + state.corpus.derivatives.length + '</div><div class="n">curated segmentations</div></div>' +
    counts.map((c) => '<div class="kpi"><div class="k">' + esc(c.s.label) + ' vocabulary</div><div class="v">' + c.n + '</div><div class="n">derived words</div></div>').join("") +
    "</div>" +
    '<section class="panel"><header><h2>Corpus</h2>' +
    '<div class="seg"><button class="small" type="button" data-mode="roots" aria-pressed="' + (state.corpusMode === "roots") + '">Roots</button><button class="small" type="button" data-mode="derivs" aria-pressed="' + (state.corpusMode === "derivs") + '">Derived words</button></div>' +
    '<input id="corpus-q" type="search" placeholder="Search roots, words, meanings, cognates" value="' + esc(state.corpusQ) + '" style="min-width:220px">' +
    '<select id="corpus-lang" aria-label="Language">' + langOpts + '</select><select id="corpus-set" aria-label="Vocabulary set">' + setOpts + "</select>" +
    '<span class="spacer"></span><span class="sub">' + (state.corpusMode === "roots" ? roots.length + " roots" : derivs.length + " words") + "</span></header>" +
    '<div class="table-wrap" style="max-height:none">' + table + "</div></section>" +
    '<section class="panel"><header><h2>Prefix &amp; suffix reference</h2><span class="spacer"></span><span class="sub">' + state.corpus.prefixes.length + " prefixes · " + state.corpus.suffixes.length + " suffixes</span></header>" +
    '<div class="body cols c-2"><div class="table-wrap"><table class="grid"><thead><tr><th>Prefix</th><th>Variants</th><th>Origin</th><th>Meaning</th></tr></thead><tbody>' + state.corpus.prefixes.map((p) => "<tr><td><strong>" + esc(p.form) + "-</strong></td><td class=\"mono small\">" + esc(p.variants.join(", ")) + "</td><td>" + esc(p.language) + "</td><td>" + esc(p.meaning) + "</td></tr>").join("") + "</tbody></table></div>" +
    '<div class="table-wrap"><table class="grid"><thead><tr><th>Suffix</th><th>Variants</th><th>Origin</th><th>Meaning</th></tr></thead><tbody>' + state.corpus.suffixes.map((p) => "<tr><td><strong>-" + esc(p.form) + "</strong></td><td class=\"mono small\">" + esc(p.variants.join(", ")) + "</td><td>" + esc(p.language) + "</td><td>" + esc(p.meaning) + "</td></tr>").join("") + "</tbody></table></div></div></section></div>";
}

/* ---------------- Study ---------------- */

function deckCards() { return load(LS.deck, {}); }
function deckDeriv(word) { return state.corpus.derivatives.find((d) => d.word === word); }
function allowedDeckWords() {
  const cards = deckCards();
  const words = Object.keys(cards).filter((w) => deckDeriv(w));
  if (isPro()) return words;
  return words.filter((w) => deckDeriv(w).rootIds.some((id) => freeIds().has(id)));
}

function addToDeck(words) {
  const cards = deckCards();
  let added = 0;
  for (const w of words) {
    const d = deckDeriv(w);
    if (!d || cards[w]) continue;
    if (!isPro() && !d.rootIds.some((id) => freeIds().has(id))) { if (!requirePro("Adding advanced vocabulary to the deck")) return; continue; }
    cards[w] = M.newCard(w, today());
    added++;
  }
  save(LS.deck, cards);
  toast(added ? added + (added === 1 ? " card" : " cards") + " added to the study deck" : "Already in the study deck");
  if (state.view === "study") render();
}

function viewStudy() {
  const cards = deckCards();
  const words = allowedDeckWords();
  const sub = {};
  words.forEach((w) => { sub[w] = cards[w]; });
  const st = M.deckStats(sub, today());
  const due = M.dueCards(sub, today());
  if (!state.studyCurrent || !sub[state.studyCurrent] || (sub[state.studyCurrent].due > today() && due.length)) state.studyCurrent = due.length ? due[0].id : null;
  const cur = state.studyCurrent ? deckDeriv(state.studyCurrent) : null;
  let card;
  if (!words.length) {
    card = '<div class="empty">Your deck is empty. Add words from the Network, Analyzer or Corpus views, or load a starter set.</div>';
  } else if (!cur) {
    const next = words.map((w) => cards[w].due).sort()[0];
    card = '<div class="empty">No cards due today. Next review: ' + esc(next || "—") + ".</div>";
  } else {
    const c = cards[cur.word];
    card = '<div class="flash"><div class="fw">' + esc(cur.word) + '</div><div class="small muted">Interval ' + c.interval + " d · ease " + c.ease.toFixed(2) + " · reviews " + c.reps + "</div>" +
      (state.studyRevealed ? '<div class="fb">' + partsHtml(cur.parts) + '<p style="margin-top:10px">' + esc(cur.definition) + "</p></div>" +
        '<div class="toolbar grades"><button type="button" data-grade="0" class="g-again">Again <kbd>A</kbd></button><button type="button" data-grade="3">Hard <kbd>H</kbd></button><button type="button" data-grade="4" class="primary">Good <kbd>G</kbd></button><button type="button" data-grade="5">Easy <kbd>E</kbd></button></div>'
        : '<button class="primary" type="button" data-reveal>Reveal breakdown <kbd>Space</kbd></button>') + "</div>";
  }
  const starter = '<div class="toolbar"><button class="small" type="button" data-starter="academic">Load academic starter set</button>' + M.SETS.filter((s) => s.id !== "academic").map((s) => '<button class="small" type="button" data-starter="' + s.id + '">Load ' + esc(s.label) + " set" + (isPro() ? "" : ' <span class="tag pro">PRO</span>') + "</button>").join("") + (words.length ? '<button class="small danger" type="button" data-reset-deck>Reset deck</button>' : "") + "</div>";
  const rows = words.map((w) => ({ w, c: cards[w], d: deckDeriv(w) })).sort((a, b) => String(a.c.due).localeCompare(String(b.c.due)));
  return '<div class="view"><div class="kpis"><div class="kpi"><div class="k">Cards in deck</div><div class="v">' + st.total + '</div><div class="n">saved in this browser</div></div>' +
    '<div class="kpi"><div class="k">Due today</div><div class="v accent">' + st.due + '</div><div class="n">' + esc(today()) + "</div></div>" +
    '<div class="kpi"><div class="k">Learned</div><div class="v ok">' + st.learned + '</div><div class="n">two or more successful reviews</div></div>' +
    '<div class="kpi"><div class="k">New</div><div class="v">' + st.fresh + '</div><div class="n">not yet reviewed</div></div></div>' +
    '<div class="cols c-side-r"><section class="panel"><header><h2>Review session</h2><span class="spacer"></span><span class="sub">SM-2 spaced repetition</span></header><div class="body">' + card + "</div></section>" +
    '<section class="panel"><header><h2>Deck sources</h2></header><div class="body stack">' + starter + '<p class="small muted">Grades schedule the next review: Again returns tomorrow, Good follows the ease factor, Easy extends the interval.</p>' + (isPro() ? "" : '<div class="notice pro">Free decks cover vocabulary from the first ' + M.FREE_ROOT_COUNT + " roots. Pro unlocks GRE, medical and legal sets and the full corpus.</div>") + "</div></section></div>" +
    '<section class="panel"><header><h2>Deck schedule</h2><span class="spacer"></span><span class="sub">' + rows.length + ' cards</span></header><div class="table-wrap"><table class="grid"><thead><tr><th>Word</th><th>Breakdown</th><th>Due</th><th class="num">Interval</th><th class="num">Ease</th><th class="num">Lapses</th><th></th></tr></thead><tbody>' +
    (rows.map(({ w, c, d }) => "<tr><td><strong>" + esc(w) + '</strong></td><td class="mono small">' + esc(d.parts.map((p) => p.form).join(" + ")) + "</td><td>" + esc(c.due) + (c.due <= today() ? ' <span class="tag accent">due</span>' : "") + '</td><td class="num">' + c.interval + '</td><td class="num">' + c.ease.toFixed(2) + '</td><td class="num">' + (c.lapses || 0) + '</td><td class="right"><button class="small" type="button" data-remove="' + esc(w) + '">Remove</button></td></tr>').join("") || '<tr><td colspan="7" class="empty">No cards yet.</td></tr>') +
    "</tbody></table></div></section></div>";
}

function grade(g) {
  if (!state.studyCurrent) return;
  const cards = deckCards();
  cards[state.studyCurrent] = M.reviewCard(cards[state.studyCurrent], g, today());
  save(LS.deck, cards);
  state.studyRevealed = false;
  state.studyCurrent = null;
  render();
}

/* ---------------- Export ---------------- */

function exportDerivs() {
  let ds = state.corpus.derivatives;
  if (state.exportSet) ds = ds.filter((d) => d.sets.includes(state.exportSet));
  if (state.exportScope === "deck") { const w = new Set(allowedDeckWords()); ds = ds.filter((d) => w.has(d.word)); }
  return ds;
}

function viewExport() {
  const ds = exportDerivs();
  const opts = ['<option value="">All vocabulary sets</option>'].concat(M.SETS.map((s) => '<option value="' + s.id + '"' + (state.exportSet === s.id ? " selected" : "") + ">" + s.label + "</option>")).join("");
  return '<div class="view"><div class="cols c-2"><section class="panel"><header><h2>Deck &amp; reference export</h2><span class="spacer"></span>' + proTag() + "</header><div class=\"body stack\">" +
    '<div class="toolbar"><label class="inline">Scope <select id="export-scope"><option value="all"' + (state.exportScope !== "deck" ? " selected" : "") + '>Corpus</option><option value="deck"' + (state.exportScope === "deck" ? " selected" : "") + ">Study deck only</option></select></label>" +
    '<label class="inline">Set <select id="export-set">' + opts + "</select></label><span class=\"sub muted\">" + ds.length + " entries</span></div>" +
    '<div class="export-grid">' +
    '<div class="export-item"><strong>Anki deck (.txt)</strong><p class="small muted">Tab-separated notes with Front, Back and Tags columns and Anki header directives. Import via Anki → File → Import.</p><button class="primary" type="button" data-export="anki">Export Anki</button></div>' +
    '<div class="export-item"><strong>CSV spreadsheet</strong><p class="small muted">Word, breakdown, literal reading, definition, root, language, PIE and sets.</p><button type="button" data-export="csv">Export CSV</button></div>' +
    '<div class="export-item"><strong>Markdown reference</strong><p class="small muted">Root dossiers with cognates, semantic development and derivative tables.</p><button type="button" data-export="md">Export Markdown</button></div>' +
    '<div class="export-item"><strong>Printable reference</strong><p class="small muted">Print or save the current selection as a PDF from the browser print dialog.</p><button type="button" data-export="print">Print</button></div>' +
    "</div>" + (isPro() ? "" : '<div class="notice pro">Exports are a Pro workflow. The free tier can preview the export below.</div>') + "</div></section>" +
    '<section class="panel"><header><h2>Preview</h2><span class="spacer"></span><span class="sub">Anki format, first 8 rows</span></header><div class="body"><pre class="preview">' + esc(M.exportAnki(state.corpus, ds.slice(0, 8)).split("\n").slice(0, 12).join("\n")) + "</pre></div></section></div>" +
    '<section class="panel print-ref"><header><h2>Reference sheet</h2></header><div class="table-wrap" style="max-height:420px"><table class="grid"><thead><tr><th>Word</th><th>Breakdown</th><th>Definition</th><th>Root</th></tr></thead><tbody>' +
    ds.slice(0, 200).map((d) => { const f = M.cardFields(state.corpus, d); return "<tr><td>" + esc(f.word) + '</td><td class="mono small">' + esc(f.breakdown) + "</td><td>" + esc(f.definition) + "</td><td>" + esc(f.root) + "</td></tr>"; }).join("") + "</tbody></table></div></section></div>";
}

/* ---------------- Loanword journeys (original atlas) ---------------- */

function viewJourneys() {
  const q = M.normalizeWord(state.journeyQ);
  const list = state.words.filter((w) => !q || M.normalizeWord(w.word + " " + w.origin + " " + w.root + " " + w.path.map((p) => p.form + " " + p.language).join(" ")).includes(q));
  return '<div class="view"><section class="panel"><header><h2>Loanword journeys</h2><span class="sub hide-mobile">How everyday English words travelled between languages</span><span class="spacer"></span>' +
    '<input id="journey-q" type="search" placeholder="Search words or languages" value="' + esc(state.journeyQ) + '"><span class="sub">' + list.length + " words</span></header>" +
    '<div class="table-wrap" style="max-height:none"><table class="grid"><thead><tr><th>Word</th><th>Origin</th><th>Source form</th><th>Route</th><th>First recorded</th></tr></thead><tbody>' +
    list.map((w) => "<tr><td><strong>" + esc(w.word) + "</strong></td><td>" + esc(w.origin) + '</td><td><em>' + esc(w.root) + "</em> <span class=\"muted small\">" + esc(w.rootMeaning || "") + "</span></td><td class=\"small\">" + w.path.map((p) => esc(p.language) + " <em>" + esc(p.form) + "</em>").join(' <span class="muted">→</span> ') + '</td><td class="nowrap">' + esc(w.firstRecorded || "") + "</td></tr>").join("") +
    "</tbody></table></div></section></div>";
}

/* ---------------- Shell ---------------- */

function render() {
  const main = $("#main");
  const html = { network: viewNetwork, analyzer: viewAnalyzer, corpus: viewCorpus, study: viewStudy, export: viewExport, journeys: viewJourneys }[state.view]();
  main.innerHTML = html;
  $$(".tab").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.view === state.view)));
  const c = state.corpus;
  $("#status-left").textContent = c.roots.length + " roots · " + c.derivatives.length + " derived words · " + c.prefixes.length + " prefixes · " + c.suffixes.length + " suffixes · " + (isPro() ? "Pro license active" : "Free tier: " + M.FREE_ROOT_COUNT + " roots fully open");
}

function go(view) {
  if (!VIEWS.includes(view)) view = "network";
  state.view = view;
  if (location.hash.slice(1) !== view) history.replaceState(null, "", "#" + view);
  render();
  $("#main").scrollTop = 0;
}

function openRoot(id) {
  state.rootId = id;
  go("network");
}
function analyze(word) {
  state.query = word;
  state.analysis = M.analyzeWord(state.corpus, word);
  const recent = load(LS.recent, []).filter((w) => w !== state.analysis.word);
  if (state.analysis.word) recent.unshift(state.analysis.word);
  save(LS.recent, recent.slice(0, 12));
  go("analyzer");
}

function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  $("#theme-toggle").textContent = theme === "dark" ? "Light" : "Dark";
  try { localStorage.setItem(LS.theme, theme); } catch {}
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("button, g[data-word], tr[data-word], tr[data-root]");
  if (!t) return;
  if (t.classList.contains("tab")) return go(t.dataset.view);
  if (t.id === "theme-toggle") return setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
  if (t.id === "help-btn") return $("#help").showModal();
  if (t.hasAttribute("data-close")) return $("#help").close();
  if (t.dataset.unlock) return requirePro(t.dataset.unlock);
  if (t.dataset.root && !t.dataset.word) return openRoot(t.dataset.root);
  if (t.dataset.step) {
    const i = state.corpus.roots.findIndex((r) => r.id === state.rootId);
    const n = state.corpus.roots.length;
    state.rootId = state.corpus.roots[(i + Number(t.dataset.step) + n) % n].id;
    return render();
  }
  if (t.dataset.word) return analyze(t.dataset.word);
  if (t.dataset.example) return analyze(t.dataset.example);
  if (t.dataset.add) return addToDeck([t.dataset.add]);
  if (t.dataset.rootDeck) {
    const r = state.corpus.roots.find((x) => x.id === t.dataset.rootDeck);
    return addToDeck(state.corpus.derivatives.filter((d) => d.rootIds.includes(r.id)).map((d) => d.word));
  }
  if (t.hasAttribute("data-clear-recent")) { save(LS.recent, []); return render(); }
  if (t.dataset.mode) { state.corpusMode = t.dataset.mode; return render(); }
  if (t.hasAttribute("data-reveal")) { state.studyRevealed = true; return render(); }
  if (t.dataset.grade) return grade(Number(t.dataset.grade));
  if (t.dataset.remove) { const cards = deckCards(); delete cards[t.dataset.remove]; save(LS.deck, cards); return render(); }
  if (t.hasAttribute("data-reset-deck")) { save(LS.deck, {}); state.studyCurrent = null; return render(); }
  if (t.dataset.starter) {
    const set = t.dataset.starter;
    if (set !== "academic" && !requirePro("The " + set.toUpperCase() + " vocabulary set")) return;
    let ds = state.corpus.derivatives.filter((d) => d.sets.includes(set));
    if (!isPro()) ds = ds.filter((d) => d.rootIds.some((id) => freeIds().has(id)));
    return addToDeck(ds.slice(0, 40).map((d) => d.word));
  }
  if (t.dataset.export) {
    const kind = t.dataset.export;
    if (!requirePro("Deck export")) return;
    const ds = exportDerivs();
    if (kind === "anki") download("word-roots-atlas-anki.txt", M.exportAnki(state.corpus, ds), "text/plain");
    if (kind === "csv") download("word-roots-atlas.csv", M.exportCsv(state.corpus, ds), "text/csv");
    if (kind === "md") {
      const ids = new Set(ds.flatMap((d) => d.rootIds));
      download("word-roots-atlas-reference.md", M.exportMarkdown(state.corpus, state.corpus.roots.filter((r) => ids.has(r.id))), "text/markdown");
    }
    if (kind === "print") window.print();
    if (kind !== "print") toast("Export downloaded");
  }
});

document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.id === "network-q") { state.networkQ = t.value; $("#root-list").innerHTML = rootListHtml(); }
  if (t.id === "corpus-q") { state.corpusQ = t.value; const pos = t.selectionStart; render(); const n = $("#corpus-q"); n.focus(); n.setSelectionRange(pos, pos); }
  if (t.id === "journey-q") { state.journeyQ = t.value; const pos = t.selectionStart; render(); const n = $("#journey-q"); n.focus(); n.setSelectionRange(pos, pos); }
  if (t.id === "analyze-q") state.query = t.value;
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "corpus-lang") { state.corpusLang = t.value; render(); }
  if (t.id === "corpus-set") { state.corpusSet = t.value; render(); }
  if (t.id === "export-set") { state.exportSet = t.value; render(); }
  if (t.id === "export-scope") { state.exportScope = t.value; render(); }
});
document.addEventListener("submit", (e) => {
  if (e.target.id === "analyze-form") { e.preventDefault(); analyze($("#analyze-q").value); }
});

document.addEventListener("keydown", (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (e.key === "Escape" && typing) { document.activeElement.blur(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[1-6]$/.test(e.key)) return go(VIEWS[Number(e.key) - 1]);
  if (e.key === "/") { e.preventDefault(); const f = $("#corpus-q") || $("#network-q") || $("#analyze-q") || $("#journey-q"); if (f) f.focus(); else { go("corpus"); setTimeout(() => $("#corpus-q") && $("#corpus-q").focus(), 0); } return; }
  if (e.key === "?") return $("#help").showModal();
  if (e.key === "d" || e.key === "D") return setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
  if (state.view === "network" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
    const i = state.corpus.roots.findIndex((r) => r.id === state.rootId);
    const n = state.corpus.roots.length;
    state.rootId = state.corpus.roots[(i + (e.key === "ArrowRight" ? 1 : -1) + n) % n].id;
    render();
  }
  if (state.view === "study") {
    if (e.key === " " && !state.studyRevealed) { e.preventDefault(); state.studyRevealed = true; render(); }
    else if (state.studyRevealed) {
      const map = { a: 0, h: 3, g: 4, e: 5 };
      const k = e.key.toLowerCase();
      if (k in map && k !== "d") grade(map[k]);
    }
  }
});

async function start() {
  let theme = "dark";
  try { theme = localStorage.getItem(LS.theme) || "dark"; } catch {}
  setTheme(theme);
  const [corpus, words] = await Promise.all([
    fetch("data/morphemes.json").then((r) => r.json()),
    fetch("data/words.json").then((r) => r.json()).catch(() => []),
  ]);
  state.corpus = corpus;
  state.words = words;
  state.analysis = M.analyzeWord(corpus, state.query);
  if (window.ClayFolksPro && window.ClayFolksProConfig) {
    const cfg = window.ClayFolksProConfig;
    state.pro = window.ClayFolksPro.init({
      app: cfg.slug, buyAppUrl: cfg.buyAppUrl, buyAllUrl: cfg.buyAllUrl, mount: "#pro-slot",
      freeLabel: "Free tier · " + M.FREE_ROOT_COUNT + " of " + corpus.roots.length + " roots",
      onChange: function () { render(); },
    });
  }
  go(location.hash.slice(1) || "network");
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
}
start().catch((err) => { $("#main").innerHTML = '<div class="view"><p>Could not load the corpus: ' + esc(err.message) + "</p></div>"; });
