#!/usr/bin/env node
/**
 * Safe content-append tool for the hourly auto-update job (JSON data model).
 *
 * Usage:
 *   node scripts/append-batch.mjs [--dry-run] <batch.json>
 *
 * batch.json shape:
 * {
 *   "words":   [ ["en","id","zh","daily|business|indonesia|study","A1|A2|B1|B2?"], ...   // tuple form, no examples
 *              | {"en","id","zh","category","level","examples":{"en","id","zh"},"pinyin?","phonetic?","idSyllables?"} ],
 *   "readings":[ {"id","lang":"en|id|zh","title","author","era","genre","lines":[...],
 *                 "trans":{"<each other lang>":[one line per source line]},"note"}, ... ]
 * }
 *
 * Operates on public/data/words.json and public/data/readings.json.
 * Guarantees: schema validation, de-duplication (words by en/id/zh; readings by
 * id and title+author), idempotency, and never mutating existing entries.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const WORDS_JSON = join(ROOT, "public", "data", "words.json");
const READINGS_JSON = join(ROOT, "public", "data", "readings.json");

const CATEGORIES = new Set(["daily", "business", "indonesia", "study"]);
const LEVELS = new Set(["A1", "A2", "B1", "B2"]);
const LANGS = new Set(["en", "id", "zh"]);
const DEFAULT_SOURCE = "KetikLab";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const batchPath = args.find((a) => !a.startsWith("--"));
if (!batchPath) {
  console.error("usage: node scripts/append-batch.mjs [--dry-run] <batch.json>");
  process.exit(2);
}

const batch = JSON.parse(readFileSync(batchPath, "utf8"));
const newWords = Array.isArray(batch.words) ? batch.words : [];
const newReadings = Array.isArray(batch.readings) ? batch.readings : [];

const words = JSON.parse(readFileSync(WORDS_JSON, "utf8"));
const readings = JSON.parse(readFileSync(READINGS_JSON, "utf8"));

// existing keys — compared without a trailing "(note)": the App types the text before the note
// ("full (after eating)" asks for "full"), so a row whose id or en differs from a live one only by
// its note gives two cards the same word to type
// and with runs of whitespace collapsed: "uang  muka" differs from the live "uang muka" only by a
// doubled space, so it passed the key check and would have made a card asking for two spaces
const noteless = (s) => s.replace(/\s*\([^)]*\)\s*$/, "");
const typedKey = (s) => noteless(String(s)).replace(/\s+/g, " ").toLowerCase();
const enSet = new Set(words.map((w) => typedKey(w.en)));
const idSet = new Set(words.map((w) => typedKey(w.id)));
// every Chinese sense, not the whole field: the practice word is the first sense, and
// "污染；弄脏" next to a live "污染" gives two cards the same word to type
const zhSenses = (w) => String(w.zh).split("；").map((x) => x.trim()).filter(Boolean);
const zhSet = new Set(words.flatMap(zhSenses));
// the first sense is the practice word: "；测词" made a card with nothing to type, and a
// sense written twice ("测词；测词") printed twice on the meaning line
// and every sense is Chinese characters only (the range App.tsx's TYPEABLE.zh types): "测验;考核"
// with an ASCII semicolon, "测验 词" or "test" became a card the 打拼音 rung could not grade, since
// zh-pinyin.json never holds such a key and topic rows are not filtered by TYPEABLE
const HAN_SENSE = /^[\u3400-\u9fff]+$/;
const badZh = (zh) => { const s = String(zh).split("；").map((x) => x.trim()); return !s[0] || s.some((x, i) => !x || s.indexOf(x) !== i); };
const badZhChars = (zh) => String(zh).split("；").some((x) => !HAN_SENSE.test(x.trim()));
// what the practice input accepts for en / id (App.tsx TYPEABLE): "cost/benefit" or a stray "ÿ" made a card
// that could only be skipped as a miss. A row's trailing note ("full (after eating)") is not typed
// (App.tsx trioItem strips it), so it is stripped here too before the test
const TYPEABLE_LATIN = /^[a-zA-Z0-9 '\-\.&]+$/;
const badLatin = (en, id) => !TYPEABLE_LATIN.test(noteless(en)) || !TYPEABLE_LATIN.test(noteless(id));
// a model's lookup-failure sentence is no gloss: indonesian.json once printed 「无法找到该词的定义」
// in bold as the meaning of ikn and egianus (2026-09-23). Written without punctuation such a
// sentence is Chinese characters only and passed every test above, so it is refused by its words
const LOOKUP_FAILED_ZH = /无法找到|未找到|没有找到|找不到|查不到|无法查|无此词|无释义|无定义|无翻译|无法翻译/;
const LOOKUP_FAILED_LATIN = /\b(not found|no (translation|definition|meaning)|tidak (dapat |bisa )?ditemukan|tidak ada (terjemahan|definisi|arti))\b/i;
const lookupFailed = (en, id, zh) => LOOKUP_FAILED_ZH.test(zh) || LOOKUP_FAILED_LATIN.test(en) || LOOKUP_FAILED_LATIN.test(id);
const readIdSet = new Set(readings.map((r) => r.id));
const readTA = new Set(readings.map((r) => (r.title + "|" + r.author).toLowerCase()));

function materializeWord(w) {
  // tuple form -> full object
  // a hand-edited row may carry stray whitespace (" achieve"); untrimmed it slipped past the
  // duplicate check and was stored as typed, so every string field is trimmed first, and inner
  // runs of whitespace collapse to one space ("uang  muka" is the live "uang muka", not a new word)
  const t = (x) => (typeof x === "string" ? x.trim().replace(/\s+/g, " ") : x);
  if (Array.isArray(w)) {
    const [en, id, zh, category, level = "A1"] = w.map(t);
    if (![en, id, zh, category].every((x) => typeof x === "string" && x)) return { err: "empty-field" };
    if (!CATEGORIES.has(category)) return { err: "bad-category" };
    if (!LEVELS.has(level)) return { err: "bad-level" };
    if (badZh(zh)) return { err: "bad-zh-senses" };
    if (badZhChars(zh)) return { err: "bad-zh-charset" };
    if (badLatin(en, id)) return { err: "untypeable-en-or-id" };
    if (lookupFailed(en, id, zh)) return { err: "lookup-failure-gloss" };
    // the tuple form carries no example text; inventing one filled the library with one sentence
    return { obj: { en, id, zh, category, level, source: DEFAULT_SOURCE, examples: {} } };
  }
  // object form
  if (!w || typeof w !== "object") return { err: "not-object" };
  const { examples } = w;
  const [en, id, zh, category, level = "A1", phonetic, idSyllables, pinyin, source] =
    [w.en, w.id, w.zh, w.category, w.level, w.phonetic, w.idSyllables, w.pinyin, w.source].map(t);
  if (![en, id, zh, category].every((x) => typeof x === "string" && x)) return { err: "empty-field" };
  // the card prints these and the ladder splits pinyin on spaces: an array or an object
  // stored as typed would print "cè,shì" or crash the 打拼音 rung
  if (![phonetic, idSyllables, pinyin, source].every((x) => x === undefined || x === null || x === "" || typeof x === "string")) return { err: "bad-type" };
  if (!CATEGORIES.has(category)) return { err: "bad-category" };
  if (!LEVELS.has(level)) return { err: "bad-level" };
  if (badZh(zh)) return { err: "bad-zh-senses" };
  if (badZhChars(zh)) return { err: "bad-zh-charset" };
  if (badLatin(en, id)) return { err: "untypeable-en-or-id" };
  if (lookupFailed(en, id, zh)) return { err: "lookup-failure-gloss" };
  // keep whichever languages the batch supplied; the card skips a missing row
  const ex = {};
  if (examples) for (const k of ["en", "id", "zh"]) {
    if (typeof examples[k] === "string" && examples[k].trim()) ex[k] = examples[k].trim();
  }
  const obj = { en, id, zh, category, level, source: source || DEFAULT_SOURCE, examples: ex };
  if (phonetic) obj.phonetic = phonetic;
  if (idSyllables) obj.idSyllables = idSyllables;
  if (pinyin) obj.pinyin = pinyin;
  return { obj };
}

const kept = { words: [], readings: [] };
const skip = { words: [], readings: [] };
const bEn = new Set(), bId = new Set(), bZh = new Set();

for (const raw of newWords) {
  const { obj, err } = materializeWord(raw);
  if (err) { skip.words.push(err); continue; }
  const kEn = typedKey(obj.en), kId = typedKey(obj.id);
  const kZh = zhSenses(obj);
  // the reason names the row: promote.mjs prints a duplicate as a warning, since a drained
  // row is gone from the queue and "promoted: 0" in the log was all that said so
  if (enSet.has(kEn) || idSet.has(kId) || kZh.some((z) => zhSet.has(z))) { skip.words.push(`dup-existing: ${obj.en} / ${obj.id} / ${obj.zh}`); continue; }
  if (bEn.has(kEn) || bId.has(kId) || kZh.some((z) => bZh.has(z))) { skip.words.push(`dup-in-batch: ${obj.en} / ${obj.id} / ${obj.zh}`); continue; }
  bEn.add(kEn); bId.add(kId); kZh.forEach((z) => bZh.add(z));
  kept.words.push(obj);
}

// ids and title|author keys of the readings this batch already keeps: two readings of one batch
// with the same title and author (differing only in case) were both appended, since the
// existing-readings check knew nothing of the batch and the in-batch check only held ids
const bRid = new Set(), bRTA = new Set();
for (const raw of newReadings) {
  if (!raw || typeof raw !== "object") { skip.readings.push("not-object"); continue; }
  // trimmed like the word fields: " Sonnet 18 " slipped past the duplicate check and was stored as typed
  const t = (x) => (typeof x === "string" ? x.trim() : x);
  const [id, lang, title, author, era, genre, note] = [raw.id, raw.lang, raw.title, raw.author, raw.era, raw.genre, raw.note].map(t);
  const lines = Array.isArray(raw.lines) ? raw.lines.map(t) : raw.lines;
  if (![id, lang, title, author, era, genre, note].every((x) => typeof x === "string" && x)) { skip.readings.push("empty-field"); continue; }
  if (!LANGS.has(lang)) { skip.readings.push("bad-lang"); continue; }
  if (!Array.isArray(lines) || lines.length < 2 || !lines.every((l) => typeof l === "string" && l)) { skip.readings.push("bad-lines"); continue; }
  // every piece carries its translation into the two languages it is not written in, one line per
  // source line (the reading view prints it under the line being typed): the append used to keep
  // only the fields above, so a promoted piece reached the site with no translation at all
  const others = [...LANGS].filter((l) => l !== lang);
  const tr = raw.trans && typeof raw.trans === "object" && !Array.isArray(raw.trans) ? raw.trans : null;
  const trans = tr ? Object.fromEntries(others.map((l) => [l, Array.isArray(tr[l]) ? tr[l].map(t) : tr[l]])) : null;
  if (!trans || !others.every((l) => Array.isArray(trans[l]) && trans[l].length === lines.length && trans[l].every((x) => typeof x === "string" && x))) { skip.readings.push(`bad-trans: ${id}`); continue; }
  const ta = (title + "|" + author).toLowerCase();
  if (readIdSet.has(id) || readTA.has(ta)) { skip.readings.push(`dup-existing: ${id}`); continue; }
  if (bRid.has(id) || bRTA.has(ta)) { skip.readings.push(`dup-in-batch: ${id}`); continue; }
  bRid.add(id); bRTA.add(ta);
  kept.readings.push({ id, lang, title, author, era, genre, lines, trans, note });
}

if (!dryRun) {
  if (kept.words.length) writeFileSync(WORDS_JSON, JSON.stringify([...words, ...kept.words]));
  if (kept.readings.length) writeFileSync(READINGS_JSON, JSON.stringify([...readings, ...kept.readings]));
}

console.log(JSON.stringify({
  dryRun,
  words: { submitted: newWords.length, added: kept.words.length, skipped: skip.words.length, total: words.length + (dryRun ? 0 : kept.words.length) },
  readings: { submitted: newReadings.length, added: kept.readings.length, skipped: skip.readings.length, total: readings.length + (dryRun ? 0 : kept.readings.length) },
  skipReasons: { words: skip.words, readings: skip.readings },
}, null, 2));
