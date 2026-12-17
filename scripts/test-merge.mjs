#!/usr/bin/env node
// Unit tests for the cloud merge (src/cloud.ts mergeProgress and what is built on it).
//
//   node scripts/test-merge.mjs
//
// No test framework and no bundler: src/cloud.ts is transpiled with the TypeScript compiler the
// repo already has (typescript.transpileModule, types stripped, nothing checked), its two imports
// (supabase-js and ./srs) are pointed at stubs, and the browser globals its start-up touches are
// faked in memory, so nothing here reaches the network. When git is at hand, rows without the
// newer keys are also merged by the cloud.ts of the commit before them (BASELINE) and must come
// out exactly as they did there.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// the last commit whose merge knew neither tombstones nor reset epochs
const BASELINE = "efbb7b5";

// ---- browser globals, in memory ----
class MemStorage {
  #m = new Map();
  get length() { return this.#m.size; }
  key(i) { return [...this.#m.keys()][i] ?? null; }
  getItem(k) { return this.#m.has(k) ? this.#m.get(k) : null; }
  setItem(k, v) { this.#m.set(k, String(v)); }
  removeItem(k) { this.#m.delete(k); }
  clear() { this.#m.clear(); }
}
const noop = () => {};
globalThis.localStorage = new MemStorage();
globalThis.sessionStorage = new MemStorage();
globalThis.location = { hash: "", href: "http://test/", pathname: "/", search: "", reload: noop };
globalThis.history = { replaceState: noop, back: noop };
globalThis.window = globalThis;
globalThis.addEventListener = noop;
globalThis.document = { addEventListener: noop, visibilityState: "visible" };
const realSetInterval = globalThis.setInterval;
globalThis.setInterval = () => 0; // autoPush's minute tick would keep node alive

const dir = mkdtempSync(join(tmpdir(), "ketiklab-merge-"));
writeFileSync(join(dir, "supabase-stub.mjs"), `
const ok = async () => ({ data: { session: null }, error: null });
export function createClient() {
  return { auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), getSession: ok, signOut: ok, initialize: ok } };
}`);
writeFileSync(join(dir, "srs-stub.mjs"), "export async function resetAll() {}\n");
let n = 0;
async function load(source) {
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
    .replace(/from\s+["']@supabase\/supabase-js["']/, `from "./supabase-stub.mjs"`)
    .replace(/from\s+["']\.\/srs["']/, `from "./srs-stub.mjs"`);
  const file = join(dir, `cloud-${n++}.mjs`);
  writeFileSync(file, js);
  return import(pathToFileURL(file).href);
}
const cloud = await load(readFileSync(join(ROOT, "src/cloud.ts"), "utf8"));
let base = null;
try { base = await load(execFileSync("git", ["show", `${BASELINE}:src/cloud.ts`], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })); } catch { /* no git history here */ }

const { mergeProgress, sameBlob, coversProgress, storable, FAV_OFF_KEY, FAV_OFF_MAX } = cloud;
const RESET_KEY = cloud.RESET_KEY; // the second fix; undefined before it

// ---- a tiny runner ----
let passed = 0, failed = 0, skipped = 0;
async function test(name, f) {
  try { const r = await f(); if (r === "skip") { skipped++; console.log(`skip  ${name}`); } else { passed++; console.log(`ok    ${name}`); } }
  catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e && e.stack || e).split("\n").slice(0, 6).join("\n      ")}`); }
}

// ---- fixtures ----
const DAY = 864e5, now = Date.now();
const star = (lang, key, extra = {}) => ({ key, text: key, sub: "", meaning: "m-" + key, voice: { zh: "zh-CN", id: "id-ID", en: "en-US" }[lang], lang, ...extra });
const favs = (b) => JSON.parse(b["ketiklab-fav"] ?? "[]").map(f => `${f.lang}:${f.key}`).sort();
const offs = (b) => JSON.parse(b[FAV_OFF_KEY] ?? "{}");
const blob = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
const state = (correct, attempts, mistakes = []) => ({ correct, attempts, mistakes });

// ---- favourites: tombstones ----
await test("rows without tombstones merge exactly as the baseline build did", () => {
  if (!base) return "skip";
  const rows = [
    {},
    blob({ "ketiklab-fav": [star("en", "apple"), star("zh", "trio:water")] }),
    blob({ "ketiklab-fav": [star("en", "pear"), star("en", "apple", { meaning: "other gloss" })], "ketiklab-state": state(3, 9, ["en:pear"]), "ketiklab-loop": "2" }),
    blob({ "ketiklab-fav": [star("id", "air"), { junk: true }, star("en", "x".repeat(300))], "ketiklab-days": { "2026-12-01": 4 }, "ketiklab-chapters": { "trio:all": 3 } }),
    blob({ "ketiklab-state": state(10, 12, ["en:a", "en:b"]), "ketiklab-days": { "2026-12-02": 7, "bad": 1 }, "ketiklab-name": "Ana" }),
  ];
  for (const a of rows) for (const b of rows) assert.deepEqual(mergeProgress(a, b), base.mergeProgress(a, b));
});

await test("unfavourite on A: the push drops the star from the row and 云端有更多 stays clear", () => {
  const cloudRow = blob({ "ketiklab-fav": [star("en", "apple", { at: now - 5 * DAY }), star("en", "pear")] });
  const a = blob({ "ketiklab-fav": [star("en", "pear")], [FAV_OFF_KEY]: { "en:apple": now - DAY } });
  const merged = mergeProgress(cloudRow, a); // pushProgress: cloud under, device on top
  assert.deepEqual(favs(merged), ["en:pear"]);
  assert.deepEqual(Object.keys(offs(merged)), ["en:apple"]);
  assert.equal(coversProgress(a, cloudRow), true, "the cloud holds nothing this device lacks");
  assert.equal(sameBlob(merged, cloudRow), false, "the row is rewritten");
  // and the old union, for the record: the baseline brought the star back
  if (base) assert.deepEqual(favs(base.mergeProgress(cloudRow, a)), ["en:apple", "en:pear"]);
});

await test("B, still holding the star (no add time), loses it on its merge; the banner shows until it does", () => {
  const cloudRow = blob({ "ketiklab-fav": [star("en", "pear")], [FAV_OFF_KEY]: { "en:apple": now - DAY } });
  const b = blob({ "ketiklab-fav": [star("en", "apple"), star("en", "pear")] });
  assert.deepEqual(favs(mergeProgress(cloudRow, b)), ["en:pear"]);
  assert.deepEqual(favs(mergeProgress(b, cloudRow)), ["en:pear"]);
  assert.equal(coversProgress(b, cloudRow), false, "合并到本机 offered: the merge changes this device");
  const after = mergeProgress(b, mergeProgress(cloudRow, b)); // applyMerged
  assert.equal(coversProgress(after, cloudRow), true);
  assert.equal(sameBlob(mergeProgress(cloudRow, after), cloudRow), true, "nothing left to write");
});

await test("a re-favourite later than the tombstone wins, and the tombstone goes", () => {
  const cloudRow = blob({ "ketiklab-fav": [], [FAV_OFF_KEY]: { "en:apple": now - 2 * DAY } });
  const b = blob({ "ketiklab-fav": [star("en", "apple", { at: now - DAY })] });
  for (const m of [mergeProgress(cloudRow, b), mergeProgress(b, cloudRow)]) {
    assert.deepEqual(favs(m), ["en:apple"]);
    assert.deepEqual(offs(m), {});
  }
  // A, which made the tombstone, gets the star back from the row
  const a = blob({ "ketiklab-fav": [], [FAV_OFF_KEY]: { "en:apple": now - 2 * DAY } });
  const row2 = mergeProgress(cloudRow, b);
  assert.equal(coversProgress(a, row2), false);
  assert.deepEqual(favs(mergeProgress(a, row2)), ["en:apple"]);
});

await test("a re-favourite older than the tombstone loses", () => {
  const cloudRow = blob({ "ketiklab-fav": [], [FAV_OFF_KEY]: { "en:apple": now - DAY } });
  const b = blob({ "ketiklab-fav": [star("en", "apple", { at: now - 2 * DAY })] });
  assert.deepEqual(favs(mergeProgress(cloudRow, b)), []);
  assert.deepEqual(Object.keys(offs(mergeProgress(cloudRow, b))), ["en:apple"]);
});

await test("the newest add time of either copy is the star's, kept on the body that stays", () => {
  const x = blob({ "ketiklab-fav": [star("en", "apple", { at: now - 3 * DAY })], [FAV_OFF_KEY]: {} });
  const y = blob({ "ketiklab-fav": [star("en", "apple", { at: now - DAY, meaning: "newer gloss" })] });
  const m = mergeProgress(y, x); // x on top keeps its body
  const f = JSON.parse(m["ketiklab-fav"])[0];
  assert.equal(f.at, now - DAY);
  assert.equal(f.meaning, "m-apple");
  const tomb = blob({ "ketiklab-fav": [], [FAV_OFF_KEY]: { "en:apple": now - 2 * DAY } });
  assert.deepEqual(favs(mergeProgress(tomb, m)), ["en:apple"], "a tombstone between the two add times does not win");
});

await test("an old build's row (no tombstone key, union written back) still merges", () => {
  // device A (new) unstarred apple; device C (old build) pushed afterwards: its union put apple back
  // and its upsert kept the tombstone key it does not know ({ ...r.data, ...merged })
  const rowByOld = blob({ "ketiklab-fav": [star("en", "apple"), star("en", "pear")], [FAV_OFF_KEY]: { "en:apple": now - DAY } });
  const a = blob({ "ketiklab-fav": [star("en", "pear")], [FAV_OFF_KEY]: { "en:apple": now - DAY } });
  assert.deepEqual(favs(mergeProgress(rowByOld, a)), ["en:pear"]);
  // and a row written entirely by an old build, without the key, under a device holding tombstones
  const oldRow = blob({ "ketiklab-fav": [star("en", "apple"), star("en", "kiwi")], "ketiklab-state": state(5, 6) });
  const m = mergeProgress(oldRow, a);
  assert.deepEqual(favs(m), ["en:kiwi", "en:pear"]);
  assert.equal(JSON.parse(m["ketiklab-state"]).correct, 5);
  // a device without tombstones merging an old row: as before, and no tombstone key appears
  const plain = blob({ "ketiklab-fav": [star("en", "pear")] });
  assert.equal(FAV_OFF_KEY in mergeProgress(oldRow, plain), false);
  assert.deepEqual(favs(mergeProgress(oldRow, plain)), ["en:apple", "en:kiwi", "en:pear"]);
});

await test("tombstones only (no favourites key on either side) are kept without inventing a list", () => {
  const m = mergeProgress(blob({ [FAV_OFF_KEY]: { "en:a": now - DAY } }), blob({ [FAV_OFF_KEY]: { "en:b": now - 2 * DAY, "en:a": now - 3 * DAY } }));
  assert.equal("ketiklab-fav" in m, false);
  assert.deepEqual(offs(m), { "en:a": now - DAY, "en:b": now - 2 * DAY });
});

await test("tombstones are bounded: FAV_OFF_MAX newest, none older than 90 days, none far ahead, ids checked", () => {
  const many = {};
  for (let i = 0; i < 2000; i++) many[`en:w${i}`] = now - i * 60000;
  many["en:old"] = now - 91 * DAY;
  many["en:future"] = now + 30 * DAY;
  many["xx:badlang"] = now;
  many["en:" + "k".repeat(400)] = now;
  many["en:nan"] = "soon";
  const m = mergeProgress(blob({ [FAV_OFF_KEY]: many }), {});
  const o = offs(m);
  assert.equal(Object.keys(o).length, FAV_OFF_MAX);
  assert.ok(!("en:old" in o) && !("en:future" in o) && !("xx:badlang" in o) && !("en:nan" in o));
  assert.ok("en:w0" in o && !(`en:w${FAV_OFF_MAX}` in o), "the newest are the ones kept");
  // the worst case stays small next to FAV_BYTES and the row's 8 000 000-char bound
  const worst = {};
  for (let i = 0; i < FAV_OFF_MAX; i++) worst[`en:${String(i).padStart(200, "k")}`] = now - i;
  const w = mergeProgress(blob({ [FAV_OFF_KEY]: worst }), {})[FAV_OFF_KEY];
  assert.equal(Object.keys(JSON.parse(w)).length, FAV_OFF_MAX);
  assert.ok(w.length < 120_000, `worst-case tombstones ${w.length} chars`);
  console.log(`      (worst-case tombstone value: ${w.length} chars)`);
});

await test("merge is idempotent and the favourite set is the same either way round", () => {
  const x = blob({ "ketiklab-fav": [star("en", "a", { at: now - 4 * DAY }), star("en", "b")], [FAV_OFF_KEY]: { "en:c": now - DAY, "en:d": now - 6 * DAY } });
  const y = blob({ "ketiklab-fav": [star("en", "c", { at: now - 2 * DAY }), star("en", "d", { at: now - 5 * DAY }), star("en", "e")], [FAV_OFF_KEY]: { "en:b": now - DAY } });
  const m1 = mergeProgress(x, y), m2 = mergeProgress(y, x);
  assert.deepEqual(favs(m1), ["en:a", "en:d", "en:e"]);
  assert.deepEqual(Object.keys(offs(m1)).sort(), ["en:b", "en:c"]);
  assert.deepEqual(favs(m1), favs(m2));
  assert.deepEqual(offs(m1), offs(m2));
  assert.deepEqual(mergeProgress(m1, m1), m1);
  assert.equal(sameBlob(m1, m2), true);
});

await test("storable() takes a tombstone object and nothing else under that key", () => {
  assert.equal(storable(FAV_OFF_KEY, JSON.stringify({ "en:a": 1 })), true);
  assert.equal(storable(FAV_OFF_KEY, "{}"), true);
  assert.equal(storable(FAV_OFF_KEY, "[]"), false);
  assert.equal(storable(FAV_OFF_KEY, "null"), false);
  assert.equal(storable(FAV_OFF_KEY, JSON.stringify({ "en:a": "x" })), false);
  assert.equal(storable(FAV_OFF_KEY, "{"), false);
});

await test("noteUnstarred / noteStarred write and clear this device's tombstone", () => {
  localStorage.clear();
  cloud.noteUnstarred([{ lang: "en", key: "apple", at: now + 1000 }]);
  const t = offs({ [FAV_OFF_KEY]: localStorage.getItem(FAV_OFF_KEY) })["en:apple"];
  assert.ok(t > now + 1000, "a removal is later than the star's own add time");
  const at = cloud.noteStarred("en:apple");
  assert.ok(at > t, "a re-add is later than the removal it undoes");
  assert.deepEqual(offs({ [FAV_OFF_KEY]: localStorage.getItem(FAV_OFF_KEY) }), {});
  localStorage.clear();
});

// ---- report ----
globalThis.setInterval = realSetInterval;
rmSync(dir, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped${base ? "" : " (no git baseline)"}`);
process.exit(failed ? 1 : 0);
