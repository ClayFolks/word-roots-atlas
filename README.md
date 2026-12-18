# Word Roots Atlas

**Every word carries a passport.** Word Roots Atlas traces 85 everyday English words, like *coffee*, *checkmate*, *hurricane*, *robot* and *emoji*, back through every language that carried them. It shows each word's journey as a step-by-step route, adds a word of the day, and includes a quiz where you guess where a word started.

**Live demo:** https://clayfolks.github.io/word-roots-atlas/

![Atlas home](docs/screenshots/atlas.png)

## Free vs. Pro

The web app is free for its core features (about 26% of the features). A one-time license key unlocks the rest.

**Free for everyone:**

- Browse and search the full atlas of 85 words, with origin and category filters
- Word of the day
- Full journeys for 22 of the 85 words, plus the word of the day
- Languages tab overview

**Pro unlocks:**

- The other 63 word journeys, with the full route and "did you know?" fact
- Live definitions from the dictionary API
- Origin quiz with streaks, ranks and personal best
- Passport stamps and progress

- [$4.99 App Pro License](https://payhip.com/b/bJuc2)
- [$19.99 ClayFolks All-Access Pass (All 12 Apps)](https://payhip.com/b/DQT94)

To activate, click **Unlock Pro** in the app and paste the license key from your Payhip download PDF.
The key is checked on your device, and Pro stays unlocked in that browser until you click **Clear / Lock**.

## Features

- **The atlas.** 85 words from 29 origin languages (Persian, Arabic, Sanskrit, Nahuatl, Taíno, Old Norse, Japanese, Quechua and more). You can search by word, root, meaning or any language along the way, and filter by origin or category.
- **Journeys.** Each word shows its full route, for example Sanskrit *śarkarā* → Persian *shakar* → Arabic *sukkar* → Medieval Latin *succarum* → Old French *sucre* → English *sugar*. It also shows the first recorded date and a "did you know?" fact.
- **Live definitions.** Each word page pulls today's meaning from the free [Free Dictionary API](https://dictionaryapi.dev/), which needs no key.
- **Word of the day.** It is chosen by date, so everyone sees the same word on the same day.
- **Origin quiz.** 10 multiple-choice rounds with streaks, ranks (from *Fresh Passport* to *Master Etymologist*) and a saved personal best.
- **Passport stamps.** Words you open get stamped "visited", and your progress is saved on your device.
- **Installable PWA.** It works offline after the first visit and supports dark mode.
- **REST API.** A small Express server exposes the dataset. The web app uses it when it's running and falls back to the static JSON on GitHub Pages.
- **React Native app.** An Expo app in [mobile/](mobile) uses the same data and core logic.

| Word journey | Quiz | Languages | Mobile |
| --- | --- | --- | --- |
| ![Word](docs/screenshots/word.png) | ![Quiz](docs/screenshots/quiz.png) | ![Languages](docs/screenshots/languages.png) | ![Mobile](docs/screenshots/mobile.png) |

## Project structure

~~~text
data/            Canonical JSON data: words.json, languages.json
web/             Static HTML/CSS/JS PWA (no build step), deployed to GitHub Pages
  js/core.js     Shared pure logic (search, quiz, word of the day, stats, validation)
  js/data.js     REST API client with static-JSON fallback
api/server.js    Express REST API, which also serves web/
mobile/          React Native (Expo) app
scripts/         sync-data.mjs copies data/ and core.js into web/ and mobile/
tests/           node:test suites for the core, data, API and PWA
~~~

## Run it

Requires Node.js 20 or newer.

### Web only (static, like GitHub Pages)

~~~bash
npx serve web          # or: python3 -m http.server -d web 8080
~~~

### Web + REST API

~~~bash
npm install
npm start              # http://localhost:8787 (the app shows "Live REST API")
~~~

### Mobile (Expo)

~~~bash
cd mobile
npm install
npx expo start         # scan the QR code with Expo Go
~~~

The mobile app uses its bundled JSON by default. To point it at the REST API, start the server and run
`EXPO_PUBLIC_API_URL=http://<your-computer-ip>:8787 npx expo start`.

### Tests

~~~bash
npm test
~~~

## REST API

All endpoints are read-only, return JSON and send `Access-Control-Allow-Origin: *`.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | Service status and word count |
| GET | `/api/words?q=&lang=&category=&limit=&offset=` | Search and filter words, with paging |
| GET | `/api/words/:slug` | One word with its full journey and related slugs (404 if unknown) |
| GET | `/api/languages` | All languages with family, region, colour and word count |
| GET | `/api/languages/:id` | One language and its words |
| GET | `/api/daily?date=YYYY-MM-DD` | Word of the day for a date (defaults to today) |
| GET | `/api/random` | A random word |
| GET | `/api/quiz?count=10&seed=abc` | A quiz; the same seed always gives the same quiz |
| GET | `/api/stats` | Dataset statistics (words, languages, average hops, longest journey) |

Example:

~~~bash
curl "http://localhost:8787/api/words?lang=persian&limit=3"
~~~

## Editing the data

Edit `data/words.json` or `data/languages.json`, then run `npm run sync` to copy them into `web/` and `mobile/`. `npm test` checks every entry: unique slugs, known languages, a journey that ends in English, and copies that match the originals.

Etymologies are short summaries based on standard etymological references, and dates are approximate. Pull requests with corrections or new words are welcome.

## License

[MIT](LICENSE)
