// Copies the canonical JSON data and shared core logic into the web and mobile apps.
// Run after editing anything in /data or web/js/core.js:  npm run sync
import { copyFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const copies = [
  ["data/words.json", "web/data/words.json"],
  ["data/languages.json", "web/data/languages.json"],
  ["data/words.json", "mobile/data/words.json"],
  ["data/languages.json", "mobile/data/languages.json"],
  ["web/js/core.js", "mobile/src/core.js"]
];
for (const pair of copies) {
  const to = path.join(root, pair[1]);
  mkdirSync(path.dirname(to), { recursive: true });
  copyFileSync(path.join(root, pair[0]), to);
  console.log("synced " + pair[0] + " -> " + pair[1]);
}
