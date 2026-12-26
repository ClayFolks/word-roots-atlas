// Etymology & Morphological Research Atlas: core logic (browser, Node tests).
// Pure functions; the corpus is web/data/morphemes.json.

export const FREE_ROOT_COUNT = 20;
export const SETS = [
  { id: "academic", label: "Academic" },
  { id: "gre", label: "GRE / advanced" },
  { id: "medical", label: "Medical" },
  { id: "legal", label: "Legal" },
];

export function normalizeWord(text) {
  return String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z ]/g, "").trim();
}

export function indexCorpus(corpus) {
  const rootsById = new Map(corpus.roots.map((r) => [r.id, r]));
  const derivByWord = new Map(corpus.derivatives.map((d) => [normalizeWord(d.word), d]));
  return { corpus, rootsById, derivByWord };
}

export function freeRootIds(corpus) {
  return new Set(corpus.roots.slice(0, FREE_ROOT_COUNT).map((r) => r.id));
}

export function rootLabel(root) {
  return root.root;
}

/** Search roots by form, meaning, PIE, cognate, derivative or shift. */
export function searchRoots(corpus, opts = {}) {
  const q = normalizeWord(opts.q || "");
  const lang = opts.language || "";
  const set = opts.set || "";
  const allowed = opts.allowedIds || null;
  return corpus.roots.filter((r) => {
    if (allowed && !allowed.has(r.id)) return false;
    if (lang && !r.language.toLowerCase().includes(lang.toLowerCase())) return false;
    if (set && !r.sets.includes(set)) return false;
    if (!q) return true;
    const hay = [r.root, r.meaning, r.pie || "", r.pieMeaning || "", r.shift || "", r.language]
      .concat(r.variants, r.derivatives, r.cognates.map((c) => c.language + " " + c.form + " " + c.gloss))
      .map(normalizeWord).join(" | ");
    return q.split(" ").every((t) => hay.includes(t));
  });
}

export function searchDerivatives(corpus, opts = {}) {
  const q = normalizeWord(opts.q || "");
  const set = opts.set || "";
  return corpus.derivatives.filter((d) => {
    if (set && !d.sets.includes(set)) return false;
    if (!q) return true;
    return normalizeWord(d.word + " " + d.definition + " " + d.literal).includes(q);
  });
}

function prefixList(corpus) {
  const out = [];
  for (const p of corpus.prefixes) for (const v of p.variants) out.push({ form: v, kind: "prefix", gloss: p.meaning, language: p.language, ref: p.form });
  return out.sort((a, b) => b.form.length - a.form.length);
}
function suffixList(corpus) {
  const out = [];
  for (const s of corpus.suffixes) for (const v of s.variants) out.push({ form: v, kind: "suffix", gloss: s.meaning, language: s.language, ref: s.form });
  return out.sort((a, b) => b.form.length - a.form.length);
}
function rootVariants(corpus) {
  const out = [];
  for (const r of corpus.roots) for (const v of r.variants) if (v.length >= 2) out.push({ form: v, root: r });
  return out.sort((a, b) => b.form.length - a.form.length);
}


const DERIV_SUFFIXES = [
  ["ations", [["ation", "act, process, or result of"], ["s", "plural ending"]]],
  ["ation", [["ation", "act, process, or result of"]]],
  ["ions", [["ion", "act, process, or result of"], ["s", "plural ending"]]],
  ["ion", [["ion", "act, process, or result of"]]],
  ["ness", [["ness", "state or quality"]]],
  ["ments", [["ment", "result or means of an action"], ["s", "plural ending"]]],
  ["ment", [["ment", "result or means of an action"]]],
  ["ities", [["ity", "state or quality"], ["s", "plural ending"]]],
  ["ity", [["ity", "state or quality"]]],
  ["ively", [["ive", "tending to"], ["ly", "adverb ending"]]],
  ["ive", [["ive", "tending to, having the nature of"]]],
  ["ists", [["ist", "one who practices"], ["s", "plural ending"]]],
  ["ist", [["ist", "one who practices"]]],
  ["ism", [["ism", "doctrine, practice, condition"]]],
  ["ory", [["ory", "relating to"]]],
  ["ary", [["ary", "relating to"]]],
  ["al", [["al", "relating to"]]],
  ["ly", [["ly", "adverb ending"]]],
  ["ed", [["ed", "past-tense ending"]]],
  ["ing", [["ing", "present-participle ending"]]],
  ["es", [["s", "plural ending"]]],
  ["s", [["s", "plural ending"]]],
];

function matchDerivedForm(corpus, word, idx) {
  for (const [suf, pieces] of DERIV_SUFFIXES) {
    if (!word.endsWith(suf)) continue;
    const base = word.slice(0, -suf.length);
    const candidates = [base, base + "e", base.endsWith("i") ? base.slice(0, -1) + "y" : null, base.length > 2 && base[base.length - 1] === base[base.length - 2] ? base.slice(0, -1) : null].filter(Boolean);
    for (const cand of candidates) {
      const entry = idx.derivByWord.get(cand);
      if (!entry) continue;
      const parts = entry.parts.concat(pieces.map(([f, g]) => ({ kind: "suffix", form: f, gloss: g, language: "Latin", ref: f })));
      return { word, found: true, method: "curated", parts, literal: parts.map((p) => p.form + " (“" + p.gloss.split(";")[0].split(",")[0] + "”)").join(" + "),
        definition: "Derived from " + entry.word + ": " + entry.definition, roots: entry.rootIds.map((id) => idx.rootsById.get(id)).filter(Boolean), sets: entry.sets, entry, inflectedFrom: entry.word };
    }
  }
  return null;
}

/**
 * Morpheme breakdown analyzer.
 * 1. Exact match in the curated derivative list (scholarly segmentation).
 * 2. Otherwise a rule-based segmentation: strip known suffixes, peel known prefixes,
 *    and locate the longest root variant in what remains.
 */
export function analyzeWord(corpus, input) {
  const word = normalizeWord(input).replace(/ /g, "");
  if (!word) return { word: "", found: false, method: "empty", parts: [], roots: [] };
  const idx = indexCorpus(corpus);
  const exact = idx.derivByWord.get(word);
  if (exact) {
    return { word, found: true, method: "curated", parts: exact.parts, literal: exact.literal, definition: exact.definition,
      roots: exact.rootIds.map((id) => idx.rootsById.get(id)).filter(Boolean), sets: exact.sets, entry: exact };
  }
  // Derived forms of curated entries: contradiction -> contradict + ion, predictions -> predict + ion + s
  const derived = matchDerivedForm(corpus, word, idx);
  if (derived) return derived;
  // inflectional endings
  let stem = word;
  const inflections = [];
  for (const inf of ["ingly", "edly", "ing", "ed", "es", "s", "ly"]) {
    if (stem.length - inf.length >= 4 && stem.endsWith(inf)) { inflections.push(inf); stem = stem.slice(0, -inf.length); break; }
  }
  const again = idx.derivByWord.get(stem) || idx.derivByWord.get(stem + "e");
  if (again) {
    const parts = again.parts.concat(inflections.map((f) => ({ kind: "suffix", form: f, gloss: "inflectional ending", language: "English", ref: f })));
    return { word, found: true, method: "curated", parts, literal: again.literal, definition: again.definition,
      roots: again.rootIds.map((id) => idx.rootsById.get(id)).filter(Boolean), sets: again.sets, entry: again, inflectedFrom: again.word };
  }
  const suffixes = [];
  let core = stem;
  const sufs = suffixList(corpus);
  for (let n = 0; n < 2; n++) {
    const hit = sufs.find((s) => core.length - s.form.length >= 3 && core.endsWith(s.form));
    if (!hit) break;
    suffixes.unshift(hit);
    core = core.slice(0, -hit.form.length);
  }
  const prefixes = [];
  const pres = prefixList(corpus);
  for (let n = 0; n < 2; n++) {
    const hit = pres.find((p) => p.form.length >= 2 && core.startsWith(p.form) && core.length - p.form.length >= 2);
    if (!hit) break;
    prefixes.push(hit);
    core = core.slice(hit.form.length);
  }
  const variants = rootVariants(corpus);
  let rootHit = null;
  for (const v of variants) {
    if (core.includes(v.form)) { rootHit = v; break; }
  }
  if (!rootHit) {
    for (const v of variants) {
      if (stem.includes(v.form) && v.form.length >= 3) { rootHit = v; break; }
    }
  }
  const parts = prefixes.map((p) => ({ kind: "prefix", form: p.form, gloss: p.gloss, language: p.language, ref: p.ref }));
  if (rootHit) parts.push({ kind: "root", form: rootHit.form, gloss: rootHit.root.meaning, language: rootHit.root.language, ref: rootHit.root.id });
  else parts.push({ kind: "root", form: core || stem, gloss: "unidentified element", language: "", ref: "" });
  for (const s of suffixes) parts.push({ kind: "suffix", form: s.form, gloss: s.gloss, language: s.language, ref: s.ref });
  for (const f of inflections) parts.push({ kind: "suffix", form: f, gloss: "inflectional ending", language: "English", ref: f });
  const literal = parts.map((p) => p.form + " (“" + (p.gloss.split(";")[0].split(",")[0]) + "”)").join(" + ");
  return { word, found: !!rootHit, method: "segmented", parts, literal, definition: "", roots: rootHit ? [rootHit.root] : [], sets: rootHit ? rootHit.root.sets : [] };
}

/** Build nodes and links for the etymology network of one root. */
export function networkFor(corpus, rootId, opts = {}) {
  const idx = indexCorpus(corpus);
  const root = idx.rootsById.get(rootId);
  if (!root) return null;
  const nodes = [];
  const links = [];
  const add = (n) => { if (!nodes.some((x) => x.id === n.id)) nodes.push(n); };
  add({ id: "root", type: "root", label: root.root, sub: root.meaning, group: "root" });
  if (root.pie) {
    add({ id: "pie", type: "pie", label: root.pie, sub: root.pieMeaning || "Proto-Indo-European", group: "pie" });
    links.push({ from: "pie", to: "root", label: "inherited" });
  }
  root.cognates.forEach((c, i) => {
    add({ id: "cog" + i, type: "cognate", label: c.form, sub: c.language + ": " + c.gloss, group: "cognate" });
    links.push({ from: root.pie ? "pie" : "root", to: "cog" + i, label: "cognate" });
  });
  const limit = opts.derivativeLimit || 14;
  const derivs = corpus.derivatives.filter((d) => d.rootIds.includes(root.id)).slice(0, limit);
  derivs.forEach((d, i) => {
    const pre = d.parts.filter((p) => p.kind === "prefix" || (p.kind === "combining" && d.parts.indexOf(p) < d.parts.findIndex((x) => x.kind === "root" && x.ref === root.id)));
    add({ id: "der" + i, type: "derivative", label: d.word, sub: d.definition, group: "derivative", word: d.word });
    links.push({ from: "root", to: "der" + i, label: pre.length ? pre.map((p) => p.form + "-").join("") : "" });
  });
  return { root, nodes, links, derivativeCount: corpus.derivatives.filter((d) => d.rootIds.includes(root.id)).length };
}

/**
 * Layered layout. Columns: Proto-Indo-European | cognates | root | derivatives (1-2 columns).
 * Returns positions plus the viewBox height needed.
 */
export function layoutNetwork(net, width, height) {
  const pos = {};
  const cogs = net.nodes.filter((n) => n.type === "cognate");
  const ders = net.nodes.filter((n) => n.type === "derivative");
  const hasPie = net.nodes.some((n) => n.id === "pie");
  const dCols = 1;
  const dRows = Math.max(1, Math.ceil(ders.length / dCols));
  const rows = Math.max(dRows, cogs.length, 3);
  const rowH = 48;
  const H = Math.max(height, rows * rowH + 50);
  const left = 20, right = width - 20;
  const xPie = left + 80;
  const xCog = hasPie ? left + 270 : left + 120;
  const xRoot = hasPie || cogs.length ? (cogs.length ? xCog + 230 : xPie + 230) : left + 130;
  const dAreaL = xRoot + 120, dAreaR = right;
  const dColW = (dAreaR - dAreaL) / dCols;
  const centerY = H / 2;
  pos.root = { x: xRoot, y: centerY };
  if (hasPie) pos.pie = { x: xPie, y: centerY };
  cogs.forEach((n, i) => {
    const span = cogs.length * rowH;
    pos[n.id] = { x: xCog, y: centerY - span / 2 + rowH / 2 + i * rowH };
  });
  ders.forEach((n, i) => {
    const col = Math.floor(i / dRows), row = i % dRows;
    const span = dRows * rowH;
    pos[n.id] = { x: dAreaL + dColW * col + dColW / 2, y: centerY - span / 2 + rowH / 2 + row * rowH };
  });
  pos.__height = H;
  return pos;
}

/* ---------------- Spaced repetition (SM-2) ---------------- */

export function newCard(id, today) {
  return { id, ease: 2.5, interval: 0, reps: 0, lapses: 0, due: today, last: null };
}

export function addDaysIso(day, n) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** grade: 0 again, 3 hard, 4 good, 5 easy */
export function reviewCard(card, grade, today) {
  const c = Object.assign({}, card);
  if (grade < 3) {
    c.reps = 0;
    c.lapses = (c.lapses || 0) + 1;
    c.interval = 1;
    c.ease = Math.max(1.3, c.ease - 0.2);
  } else {
    if (c.reps === 0) c.interval = grade === 5 ? 2 : 1;
    else if (c.reps === 1) c.interval = grade === 3 ? 3 : 6;
    else c.interval = Math.max(1, Math.round(c.interval * (grade === 3 ? 1.2 : c.ease) * (grade === 5 ? 1.3 : 1)));
    c.reps += 1;
    c.ease = Math.max(1.3, c.ease + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)));
  }
  c.ease = Math.round(c.ease * 100) / 100;
  c.due = addDaysIso(today, c.interval);
  c.last = today;
  return c;
}

export function dueCards(cards, today) {
  return Object.values(cards || {}).filter((c) => !c.due || c.due <= today).sort((a, b) => String(a.due).localeCompare(String(b.due)));
}

export function deckStats(cards, today) {
  const all = Object.values(cards || {});
  return {
    total: all.length,
    due: all.filter((c) => !c.due || c.due <= today).length,
    learned: all.filter((c) => c.reps >= 2).length,
    fresh: all.filter((c) => !c.reps && !c.lapses).length,
  };
}

/* ---------------- Exports ---------------- */

function csvCell(v) {
  const s = String(v == null ? "" : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function cardFields(corpus, d) {
  const root = corpus.roots.find((r) => r.id === d.rootId);
  return {
    word: d.word,
    breakdown: d.parts.map((p) => p.form).join(" + "),
    literal: d.parts.map((p) => p.form + " (" + p.gloss + ")").join(" + "),
    definition: d.definition,
    root: root ? root.root : "",
    rootMeaning: root ? root.meaning : "",
    language: root ? root.language : "",
    pie: root && root.pie ? root.pie : "",
    sets: d.sets.join("; "),
  };
}

/** Anki-compatible tab-separated text with header directives. */
export function exportAnki(corpus, derivs, deckName) {
  const lines = ["#separator:tab", "#html:false", "#deck:" + (deckName || "Word Roots Atlas"), "#columns:Front\tBack\tTags"];
  for (const d of derivs) {
    const f = cardFields(corpus, d);
    const back = [f.breakdown, f.literal, f.definition, "Root: " + f.root + " (" + f.language + ", “" + f.rootMeaning + "”)" + (f.pie ? " · PIE " + f.pie : "")].join(" | ").replace(/\t/g, " ");
    lines.push([f.word, back, d.sets.map((s) => "wra::" + s).join(" ")].join("\t"));
  }
  return lines.join("\n") + "\n";
}

export function exportCsv(corpus, derivs) {
  const cols = ["word", "breakdown", "literal", "definition", "root", "rootMeaning", "language", "pie", "sets"];
  const rows = [cols.join(",")];
  for (const d of derivs) {
    const f = cardFields(corpus, d);
    rows.push(cols.map((c) => csvCell(f[c])).join(","));
  }
  return rows.join("\n") + "\n";
}

export function exportMarkdown(corpus, roots) {
  const lines = ["# Etymology & Morphological Research Atlas", "", "Corpus extract: " + roots.length + " roots.", ""];
  for (const r of roots) {
    lines.push("## " + r.root + " (" + r.language + ")", "");
    lines.push("- **Meaning:** " + r.meaning);
    if (r.pie) lines.push("- **Proto-Indo-European:** " + r.pie + (r.pieMeaning ? " “" + r.pieMeaning + "”" : ""));
    if (r.cognates.length) lines.push("- **Cognates:** " + r.cognates.map((c) => c.language + " *" + c.form + "* “" + c.gloss + "”").join("; "));
    if (r.shift) lines.push("- **Semantic development:** " + r.shift);
    lines.push("- **Sets:** " + (r.sets.join(", ") || "—"), "");
    const ds = corpus.derivatives.filter((d) => d.rootIds.includes(r.id));
    if (ds.length) {
      lines.push("| Word | Breakdown | Definition |", "| --- | --- | --- |");
      for (const d of ds) lines.push("| " + d.word + " | " + d.parts.map((p) => p.form).join(" + ") + " | " + d.definition.replace(/\|/g, "/") + " |");
      lines.push("");
    }
  }
  lines.push("---", "", "Copyright (c) 2026 ClayFolks", "");
  return lines.join("\n");
}
