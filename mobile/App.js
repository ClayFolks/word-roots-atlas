import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator, FlatList, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { core, loadAtlas, lookupDefinition } from "./src/api";

const light = { bg: "#f7f1e6", card: "#fffdf8", ink: "#1d2433", muted: "#5e6475", line: "#e2d6bf", accent: "#1f3a5f", hot: "#c2410c", good: "#15803d", bad: "#b91c1c" };
const dark = { bg: "#12161f", card: "#1c2230", ink: "#ece6da", muted: "#a3a9b8", line: "#2c3446", accent: "#8fb3e3", hot: "#f59e5b", good: "#4ade80", bad: "#f87171" };

export default function App() {
  const scheme = useColorScheme();
  const t = scheme === "dark" ? dark : light;
  const s = useMemo(function () { return makeStyles(t); }, [t]);
  const [atlas, setAtlas] = useState(null);
  const [tab, setTab] = useState("atlas");
  const [selected, setSelected] = useState(null);

  useEffect(function () { loadAtlas().then(setAtlas); }, []);

  if (!atlas) {
    return <View style={[s.fill, s.center]}><ActivityIndicator color={t.accent} /></View>;
  }
  const colors = {};
  atlas.languages.forEach(function (l) { colors[l.name] = l.color; });

  let body;
  if (selected) body = <WordScreen s={s} t={t} words={atlas.words} colors={colors} word={selected} onOpen={setSelected} onBack={function () { setSelected(null); }} />;
  else if (tab === "quiz") body = <QuizScreen s={s} t={t} words={atlas.words} />;
  else if (tab === "languages") body = <LanguagesScreen s={s} words={atlas.words} languages={atlas.languages} />;
  else body = <AtlasScreen s={s} t={t} words={atlas.words} colors={colors} onOpen={setSelected} />;

  return (
    <SafeAreaView style={s.fill}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <View style={s.header}>
        <Text style={s.brand}>Word Roots <Text style={{ color: t.hot, fontStyle: "italic" }}>Atlas</Text></Text>
        <Text style={s.source}>{atlas.source === "api" ? "Live API" : "Offline"}</Text>
      </View>
      <View style={s.fill}>{body}</View>
      <View style={s.tabs}>
        {[["atlas", "Atlas"], ["quiz", "Quiz"], ["languages", "Languages"]].map(function (pair) {
          const active = tab === pair[0] && !selected;
          return (
            <Pressable key={pair[0]} style={s.tab} onPress={function () { setSelected(null); setTab(pair[0]); }} accessibilityRole="tab" accessibilityState={{ selected: active }}>
              <Text style={[s.tabText, active && { color: t.accent }]}>{pair[1]}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

function AtlasScreen({ s, words, colors, onOpen }) {
  const [q, setQ] = useState("");
  const [lang, setLang] = useState("");
  const today = core.wordOfTheDay(words, new Date());
  const origins = core.originLanguages(words);
  const list = core.filterWords(words, { q: q, lang: lang });
  return (
    <FlatList
      data={list}
      keyExtractor={function (w) { return w.slug; }}
      contentContainerStyle={s.pad}
      ListHeaderComponent={
        <View>
          <Pressable style={s.today} onPress={function () { onOpen(today); }}>
            <Text style={s.todayLabel}>WORD OF THE DAY</Text>
            <Text style={s.todayWord}>{today.word}</Text>
            <Text style={s.todayText}>from {today.origin} {today.root}, "{today.rootMeaning}"</Text>
          </Pressable>
          <TextInput style={s.input} placeholder="Search words, roots or languages" value={q} onChangeText={setQ} placeholderTextColor="#8a8f9c" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <Chip s={s} label="All" active={!lang} onPress={function () { setLang(""); }} />
            {origins.map(function (o) {
              return <Chip key={o.id} s={s} label={o.name} color={colors[o.name]} active={lang === o.id} onPress={function () { setLang(o.id); }} />;
            })}
          </ScrollView>
          <Text style={s.muted}>{list.length} words</Text>
        </View>
      }
      renderItem={function ({ item }) {
        return (
          <Pressable style={s.card} onPress={function () { onOpen(item); }}>
            <Text style={[s.origin, { color: colors[item.origin] }]}>● {item.origin}</Text>
            <Text style={s.cardWord}>{item.word}</Text>
            <Text style={s.muted}>{item.root} · "{item.rootMeaning}"</Text>
          </Pressable>
        );
      }}
    />
  );
}

function Chip({ s, label, color, active, onPress }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && s.chipActive]}>
      <Text style={[s.chipText, active && s.chipTextActive]}>{color ? <Text style={{ color: color }}>● </Text> : null}{label}</Text>
    </Pressable>
  );
}

function WordScreen({ s, words, colors, word, onBack, onOpen }) {
  const [def, setDef] = useState("Looking up today's meaning…");
  useEffect(function () {
    let live = true;
    setDef("Looking up today's meaning…");
    lookupDefinition(word.word)
      .then(function (d) { if (live) setDef(d ? d.partOfSpeech + ": " + d.definition : "No dictionary entry found."); })
      .catch(function () { if (live) setDef("Offline: the live definition will appear when you reconnect."); });
    return function () { live = false; };
  }, [word.slug]);
  const related = core.relatedWords(words, word, 4);
  return (
    <ScrollView contentContainerStyle={s.pad}>
      <Pressable onPress={onBack}><Text style={s.link}>← Back</Text></Pressable>
      <Text style={s.bigWord}>{word.word}</Text>
      <Text style={s.from}>from {word.origin} <Text style={{ fontStyle: "italic" }}>{word.root}</Text>, "{word.rootMeaning}"</Text>
      <Text style={s.muted}>First recorded in English: {word.firstRecorded}</Text>
      <Text style={s.h2}>The journey</Text>
      {word.path.map(function (p, i) {
        return (
          <View key={i} style={[s.step, { borderLeftColor: colors[p.language] || "#64748b" }]}>
            <Text style={s.stepLang}>{p.language.toUpperCase()}</Text>
            <Text style={s.stepForm}>{p.form}</Text>
          </View>
        );
      })}
      <Text style={s.h2}>Did you know?</Text>
      <Text style={s.body}>{word.fact}</Text>
      <Text style={s.h2}>Meaning today</Text>
      <Text style={s.body}>{def}</Text>
      {related.length ? <Text style={s.h2}>More from {word.origin}</Text> : null}
      {related.map(function (r) {
        return <Pressable key={r.slug} style={s.card} onPress={function () { onOpen(r); }}><Text style={s.cardWord}>{r.word}</Text><Text style={s.muted}>"{r.rootMeaning}"</Text></Pressable>;
      })}
    </ScrollView>
  );
}

function QuizScreen({ s, t, words }) {
  const [quiz, setQuiz] = useState(function () { return core.buildQuiz(words, { count: 10, seed: Date.now() }); });
  const [answers, setAnswers] = useState([]);
  const [index, setIndex] = useState(0);
  const done = index >= quiz.length;

  function restart() {
    setQuiz(core.buildQuiz(words, { count: 10, seed: Date.now() }));
    setAnswers([]);
    setIndex(0);
  }

  if (done) {
    const score = core.scoreQuiz(quiz, answers);
    return (
      <View style={[s.pad, s.center, s.fill]}>
        <Text style={s.muted}>Your rank</Text>
        <Text style={s.h1}>{score.title}</Text>
        <Text style={s.bigWord}>{score.correct}/{score.total}</Text>
        <Text style={s.muted}>Best streak: {score.bestStreak}</Text>
        <Pressable style={s.btn} onPress={restart}><Text style={s.btnText}>Play again</Text></Pressable>
      </View>
    );
  }
  const q = quiz[index];
  const answered = answers.length > index;
  return (
    <ScrollView contentContainerStyle={s.pad}>
      <Text style={[s.muted, { textAlign: "center" }]}>Question {index + 1} of {quiz.length}</Text>
      <Text style={[s.bigWord, { textAlign: "center" }]}>{q.word}</Text>
      <Text style={[s.muted, { textAlign: "center", marginBottom: 16 }]}>Original meaning: "{q.hint}"</Text>
      {q.choices.map(function (c) {
        const right = answered && c === q.answer;
        const wrong = answered && c === answers[index] && c !== q.answer;
        return (
          <Pressable key={c} disabled={answered} onPress={function () { setAnswers(answers.concat([c])); }}
            style={[s.choice, right && { borderColor: t.good }, wrong && { borderColor: t.bad }]}>
            <Text style={s.choiceText}>{c}</Text>
          </Pressable>
        );
      })}
      {answered ? (
        <Pressable style={s.btn} onPress={function () { setIndex(index + 1); }}>
          <Text style={s.btnText}>{answers[index] === q.answer ? "Correct! " : "It was " + q.answer + ". "}Next →</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

function LanguagesScreen({ s, words, languages }) {
  const st = core.stats(words);
  const counts = core.originLanguages(words);
  const max = counts.length ? counts[0].count : 1;
  return (
    <ScrollView contentContainerStyle={s.pad}>
      <Text style={s.h1}>Where English borrowed from</Text>
      <Text style={s.muted}>{st.words} words · {st.originLanguages} origin languages · {st.averageHops} average hops</Text>
      {counts.map(function (c) {
        const lang = languages.find(function (l) { return l.name === c.name; }) || {};
        return (
          <View key={c.id} style={s.langRow}>
            <Text style={s.langName}>{c.name}</Text>
            <View style={s.barTrack}><View style={[s.barFill, { width: Math.max(6, (c.count / max) * 100) + "%", backgroundColor: lang.color }]} /></View>
            <Text style={s.langCount}>{c.count}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

function makeStyles(t) {
  return StyleSheet.create({
    fill: { flex: 1, backgroundColor: t.bg },
    center: { alignItems: "center", justifyContent: "center" },
    pad: { padding: 18, paddingBottom: 40 },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.line },
    brand: { fontSize: 20, fontWeight: "700", color: t.ink, fontFamily: "Georgia" },
    source: { fontSize: 12, color: t.muted },
    tabs: { flexDirection: "row", borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.card },
    tab: { flex: 1, paddingVertical: 14, alignItems: "center" },
    tabText: { color: t.muted, fontWeight: "700" },
    today: { backgroundColor: "#1f3a5f", borderRadius: 16, padding: 20, marginBottom: 14 },
    todayLabel: { color: "#ffffffcc", fontSize: 11, letterSpacing: 1.5 },
    todayWord: { color: "#fff", fontSize: 36, fontWeight: "700", fontFamily: "Georgia", marginVertical: 4 },
    todayText: { color: "#ffffffdd" },
    input: { backgroundColor: t.card, borderColor: t.line, borderWidth: 1, borderRadius: 12, padding: 12, color: t.ink, marginBottom: 12 },
    chip: { borderWidth: 1, borderColor: t.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8, backgroundColor: t.card },
    chipActive: { backgroundColor: t.ink, borderColor: t.ink },
    chipText: { color: t.ink, fontSize: 13 },
    chipTextActive: { color: t.bg },
    card: { backgroundColor: t.card, borderColor: t.line, borderWidth: 1, borderRadius: 16, padding: 16, marginTop: 12 },
    origin: { fontSize: 12, fontWeight: "700" },
    cardWord: { fontSize: 24, fontWeight: "700", color: t.ink, fontFamily: "Georgia", marginVertical: 2 },
    muted: { color: t.muted },
    link: { color: t.accent, fontWeight: "700", marginBottom: 10 },
    bigWord: { fontSize: 48, fontWeight: "700", color: t.ink, fontFamily: "Georgia" },
    from: { fontSize: 17, color: t.muted, marginBottom: 6 },
    h1: { fontSize: 26, fontWeight: "700", color: t.ink, fontFamily: "Georgia", marginBottom: 6 },
    h2: { fontSize: 18, fontWeight: "700", color: t.ink, marginTop: 22, marginBottom: 8 },
    body: { color: t.ink, fontSize: 16, lineHeight: 23 },
    step: { backgroundColor: t.card, borderColor: t.line, borderWidth: 1, borderLeftWidth: 5, borderRadius: 12, padding: 12, marginBottom: 8 },
    stepLang: { fontSize: 11, color: t.muted, letterSpacing: 1 },
    stepForm: { fontSize: 18, fontStyle: "italic", color: t.ink },
    choice: { borderWidth: 2, borderColor: t.line, backgroundColor: t.card, borderRadius: 14, padding: 16, marginBottom: 10 },
    choiceText: { color: t.ink, fontSize: 17, fontWeight: "700", textAlign: "center" },
    btn: { backgroundColor: t.accent, borderRadius: 12, padding: 14, marginTop: 12, alignItems: "center" },
    btnText: { color: t.bg, fontWeight: "700", fontSize: 16 },
    langRow: { flexDirection: "row", alignItems: "center", marginTop: 12 },
    langName: { width: 130, color: t.ink, fontWeight: "600" },
    barTrack: { flex: 1, height: 10, backgroundColor: t.line, borderRadius: 99, overflow: "hidden", marginHorizontal: 10 },
    barFill: { height: 10, borderRadius: 99 },
    langCount: { width: 26, textAlign: "right", color: t.muted }
  });
}
