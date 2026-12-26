# Word Roots Atlas

**Etymology & Morphological Research Atlas.** Word Roots Atlas is a research and study workspace for the classical roots behind English vocabulary. It maps each root from its Proto-Indo-European ancestor through Latin or Greek to its cognates and English derivatives, breaks any word into prefix, root and suffix, and turns vocabulary sets into a spaced-repetition deck.

**Live app:** https://clayfolks.github.io/word-roots-atlas/

## Features

- **Etymology network graph.** An interactive SVG graph for each root: Proto-Indo-European etymon, the Latin/Greek root, cognates in Greek, Sanskrit, Old English and other languages, and English derivatives. Select any derivative to analyze it.
- **Morpheme breakdown analyzer.** Type or pick a word to see its prefix + root + suffix structure, the literal reading, and the lineage from PIE to Latin/Greek with cognates and semantic development. Curated segmentations cover 441 derived words; other words are segmented by rule, including derived forms such as *contradiction* from *contradict*.
- **Searchable corpus.** 104 roots, 39 prefixes and 21 suffixes with language filters (Latin, Greek) and vocabulary sets for academic, GRE/advanced, medical and legal usage. Search covers roots, meanings, PIE forms, cognates and derivatives.
- **Root dossiers.** Meaning, variants, PIE ancestor, cognates, semantic shift, vocabulary sets and a table of derived vocabulary.
- **Spaced-repetition study deck.** SM-2 scheduling (Again / Hard / Good / Easy) with due dates, intervals, ease and lapses, saved in this browser's localStorage. Starter sets load academic, GRE, medical or legal vocabulary.
- **Exports.** Anki-compatible tab-separated deck, CSV spreadsheet, Markdown reference and a printable reference sheet.
- **Loanword journeys.** The original atlas of 85 everyday English words and the languages that carried them.
- Professional dark and light themes, responsive desktop and mobile layout, keyboard shortcuts, installable offline PWA.

## Free vs. Pro

The app always opens on a free tier. A one-time license key unlocks Pro.

**Free:** networks, dossiers and analyzer lineage for the first 20 roots; search across the whole corpus; the morpheme analyzer for any word; a study deck built from the free roots; loanword journeys.

**Pro:** networks, cognates and PIE lineage for all 104 roots; GRE, medical and legal starter decks and advanced vocabulary in the study deck; Anki, CSV, Markdown and printable exports.

- [$4.99 App Pro License](https://payhip.com/b/bJuc2)
- [$29.99 ClayFolks All-Access Pass](https://payhip.com/b/DQT94)

To activate, click **Unlock Pro** in the app and paste the license key from your Payhip download. Existing Word Roots Atlas and All-Access keys keep working.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| 1 – 6 | Switch views |
| / | Focus search |
| ← → | Previous / next root in the network |
| Space | Reveal the study card |
| A H G E | Grade a card: Again, Hard, Good, Easy |
| D | Toggle light / dark mode |
| ? | Show shortcuts |

## Languages and tech stack

- **Languages:** HTML5, CSS3, JavaScript (ES modules), JSON data, Node.js (REST API and tests)
- **Frontend:** semantic HTML, CSS custom properties for theming, inline SVG network graphs, localStorage for decks and preferences, service worker + web manifest (installable PWA)
- **Data:** web/data/morphemes.json (roots, PIE etymons, cognates, prefixes, suffixes, curated segmentations), data/words.json and data/languages.json (loanword journeys)
- **Backend:** Node.js + Express REST API (api/server.js) for the loanword data
- **Mobile:** React Native (Expo) companion app in mobile/
- **Tests:** Node.js built-in test runner (node --test)
- **Hosting:** GitHub Pages via GitHub Actions

## Run it

~~~bash
npm install
npm start        # web app and REST API on http://localhost:3000
npm test
~~~

## Data notes

Reconstructed Proto-Indo-European forms follow standard reference conventions and are marked with an asterisk. Where no widely accepted etymon exists, the dossier says so. Rule-based segmentations are suggestions; consult a scholarly dictionary for contested etymologies.

Copyright (c) 2026 ClayFolks
