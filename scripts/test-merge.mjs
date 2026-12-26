#!/usr/bin/env node
// Unit tests for the cloud merge (src/cloud.ts mergeProgress and what is built on it).
//
//   node scripts/test-merge.mjs
//
// No test framework and no bundler: src/cloud.ts is transpiled with the TypeScript compiler the
// repo already has (typescript.transpileModule, types stripped, nothing checked), its two imports
// (./backend, supabase-js in the commits before it, and ./srs) are pointed at stubs, and the browser globals its start-up touches are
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
// the tests below that write (the conditional push) put a session and a table in globalThis.__sb
const sb = () => globalThis.__sb || {};
export { createBackend as createClient };
export function createBackend(url, key, fetchWith) {
  if (typeof fetchWith === "function") globalThis.__sbFetch = fetchWith; // the BASELINE build passes options instead
  return {
    auth: {
      onAuthStateChange: (f) => { (globalThis.__sbEmit ??= []).push(f); return { data: { subscription: { unsubscribe() {} } } }; },
      getSession: async () => ({ data: { session: sb().session ?? null }, error: sb().sessionError ?? null }), signOut: ok, initialize: ok,
    },
    from: (t) => sb().from(t),
  };
}`);
writeFileSync(join(dir, "srs-stub.mjs"), "export async function resetAll() {}\n");
let n = 0;
async function load(source) {
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
    .replace(/from\s+["'](@supabase\/supabase-js|\.\/backend)["']/, `from "./supabase-stub.mjs"`)
    .replace(/from\s+["']\.\/srs["']/, `from "./srs-stub.mjs"`);
  const file = join(dir, `cloud-${n++}.mjs`);
  writeFileSync(file, js);
  return import(pathToFileURL(file).href);
}
const cloud = await load(readFileSync(join(ROOT, "src/cloud.ts"), "utf8"));
let base = null;
try { base = await load(execFileSync("git", ["show", `${BASELINE}:src/cloud.ts`], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })); } catch { /* no git history here */ }

const { mergeProgress, sameBlob, coversProgress, storable, FAV_OFF_KEY, FAV_OFF_MAX } = cloud;
const { EPOCH_KEY, applyMerged } = cloud;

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
await test("rows without the new keys merge exactly as the baseline build did", () => {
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

// a backup's device-only settings (SETTING_VALUES): only a value the app itself writes there lands on import
await test("storable() takes the rates 语速 writes, 0.6 and 1 (0.8 is no key at all), and nothing else", () => {
  for (const v of ["0.6", "1"]) assert.equal(storable("ketiklab-speech-rate", v), true, v);
  for (const v of ["0.8", "2", "", "fast"]) assert.equal(storable("ketiklab-speech-rate", v), false, JSON.stringify(v));
});

await test("storable() takes the five 键盘音效 profiles, 仅提示音's cues included, and nothing else", () => {
  for (const v of ["soft", "crisp", "typewriter", "cues", "off"]) assert.equal(storable("ketiklab-sound-profile", v), true, v);
  for (const v of ["loud", ""]) assert.equal(storable("ketiklab-sound-profile", v), false, JSON.stringify(v));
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

await test("renameFavOffs: a moved star's tombstone follows it, the old id kept for older builds", () => {
  const moves = new Map([["id:mie", "id:mi"], ["en:trio:although so", "en:trio:even so"]]);
  const v = JSON.stringify({ "id:mie": now - DAY, "en:trio:although so": now - 2 * DAY, "en:apple": now - DAY });
  const out = JSON.parse(cloud.renameFavOffs(v, moves, now));
  assert.deepEqual(out, { "en:apple": now - DAY, "en:trio:although so": now - 2 * DAY, "en:trio:even so": now - 2 * DAY, "id:mi": now - DAY, "id:mie": now - DAY });
  // the later time wins where both are, and a second pass changes nothing
  assert.equal(JSON.parse(cloud.renameFavOffs(JSON.stringify({ "id:mie": now - 2 * DAY, "id:mi": now - DAY }), moves, now))["id:mi"], now - DAY);
  const again = cloud.renameFavOffs(JSON.stringify(out), moves, now);
  assert.deepEqual(JSON.parse(again), out);
  assert.equal(cloud.renameFavOffs(undefined, moves, now), undefined);
  const none = JSON.stringify({ "en:apple": now - DAY });
  assert.equal(cloud.renameFavOffs(none, moves, now), none);
  // the point of it: another device's star, moved to the new key by the normaliser, is removed by
  // the merge; with the tombstone left under id:mie it came back
  const row = blob({ "ketiklab-fav": [star("id", "mi")] });
  assert.deepEqual(favs(mergeProgress(row, blob({ "ketiklab-fav": [], [FAV_OFF_KEY]: JSON.parse(v) }))), ["id:mi"]);
  assert.deepEqual(favs(mergeProgress(row, blob({ "ketiklab-fav": [], [FAV_OFF_KEY]: out }))), []);
  // and an older build still holding the star as id:mie loses it too
  assert.deepEqual(favs(mergeProgress(blob({ "ketiklab-fav": [star("id", "mie")] }), blob({ "ketiklab-fav": [], [FAV_OFF_KEY]: out }))), []);
});

await test("keepMovedStars: the spelling a learner kept outlives the un-star of the other one", () => {
  const moves = new Map([["en:colour", "en:color"]]);
  const copy = (kept, gone) => { // one device: `kept` starred two days ago, `gone` un-starred yesterday; the keys then become one
    const off = cloud.renameFavOffs(JSON.stringify({ [`en:${gone}`]: now - DAY }), moves, now);
    const stars = [star("en", kept === "colour" ? "color" : kept, { at: now - 2 * DAY }), star("en", "achieve", { at: now - 3 * DAY })];
    return { stars, off, kept: cloud.keepMovedStars(stars, off, moves.values(), now) };
  };
  for (const [kept, gone] of [["color", "colour"], ["colour", "color"]]) {
    const c = copy(kept, gone);
    const mine = blob({ "ketiklab-fav": c.kept, [FAV_OFF_KEY]: c.off }), row = blob({ "ketiklab-fav": [star("en", "achieve", { at: now - 3 * DAY })] });
    assert.deepEqual(favs(mergeProgress(row, mine)), ["en:achieve", "en:color"], `keeps ${kept}, un-starred ${gone}`);
    assert.deepEqual(favs(mergeProgress(mine, row)), ["en:achieve", "en:color"]);
    // without the new date it was lost
    assert.deepEqual(favs(mergeProgress(row, blob({ "ketiklab-fav": c.stars, [FAV_OFF_KEY]: c.off }))), ["en:achieve"]);
    // a second pass changes nothing
    assert.deepEqual(cloud.keepMovedStars(c.kept, c.off, moves.values(), now), c.kept);
  }
  // a star and a later tombstone under a key no move ends on stay as they are
  const s = [star("en", "apple", { at: now - 2 * DAY })];
  assert.deepEqual(cloud.keepMovedStars(s, JSON.stringify({ "en:apple": now - DAY }), moves.values(), now), s);
  assert.deepEqual(cloud.keepMovedStars(s, undefined, moves.values(), now), s);
});

// ---- 重置进度 while signed in: the reset epoch ----
const old = blob({ "ketiklab-state": state(120, 150, ["en:a", "en:b"]), "ketiklab-days": { "2026-12-01": 40, "2026-12-02": 30 }, "ketiklab-chapters": { "trio:all": 7 }, "ketiklab-fav": [star("en", "kept")], "ketiklab-loop": "3" });
const R = String(now - 60000);
const resetCopy = blob({ "ketiklab-state": state(0, 0), "ketiklab-days": {}, "ketiklab-fav": [star("en", "kept")], "ketiklab-loop": "3", [EPOCH_KEY]: R });

await test("the reset copy is written over the row: counters, 错词本, days and places cleared", () => {
  const m = mergeProgress(old, resetCopy); // the push: cloud under, device on top
  assert.deepEqual(JSON.parse(m["ketiklab-state"]), state(0, 0));
  assert.equal(m["ketiklab-days"], "{}");
  assert.equal(m["ketiklab-chapters"], "{}", "a key the reset copy lacks is written cleared, or the row's spread kept it");
  assert.equal(m[EPOCH_KEY], R);
  assert.deepEqual(favs(m), ["en:kept"], "favourites are not erased by a reset");
  assert.equal(m["ketiklab-loop"], "3");
  assert.equal(coversProgress(resetCopy, old), true, "no 云端有更多 on the device that reset");
  // the row as saveProgress writes it ({ ...row, ...merged }), read back and merged again: stays cleared
  const row = { ...old, ...m };
  assert.equal(sameBlob(mergeProgress(row, resetCopy), row), true);
  if (base) assert.equal(JSON.parse(base.mergeProgress(old, resetCopy)["ketiklab-state"]).correct, 120, "(the baseline merged the count back)");
});

await test("another device from before the reset gives way, either way round, and is told so", () => {
  const row = { ...old, ...mergeProgress(old, resetCopy) };
  const b = blob({ ...old, "ketiklab-state": JSON.stringify(state(125, 160, ["en:c", "en:a"])), "ketiklab-fav": JSON.stringify([star("en", "kept"), star("en", "new-on-b", { at: now })]) });
  for (const m of [mergeProgress(row, b), mergeProgress(b, row)]) {
    assert.deepEqual(JSON.parse(m["ketiklab-state"]), state(0, 0));
    assert.equal(m["ketiklab-days"], "{}");
    assert.equal(m[EPOCH_KEY], R);
    assert.deepEqual(favs(m), ["en:kept", "en:new-on-b"], "B's favourites still merge");
  }
  assert.equal(coversProgress(b, row), false, "合并到本机 offered on B");
});

await test("合并到本机 on that device clears it, its old 错词本 included (applyMerged)", () => {
  localStorage.clear();
  const row = { ...old, ...mergeProgress(old, resetCopy) };
  for (const [k, v] of Object.entries(old)) localStorage.setItem(k, v);
  const before = cloud.collectLocal();
  const merged = mergeProgress(row, before);
  applyMerged(merged, before, true);
  const after = cloud.collectLocal();
  assert.deepEqual(JSON.parse(after["ketiklab-state"]), state(0, 0));
  assert.equal(after["ketiklab-days"], "{}");
  assert.equal(after[EPOCH_KEY], R);
  assert.equal(coversProgress(after, row), true, "the banner is gone");
  localStorage.clear();
});

await test("copies with the same epoch merge as before (practice after the reset adds up)", () => {
  const x = blob({ "ketiklab-state": state(5, 6, ["en:x"]), "ketiklab-days": { "2026-12-17": 5 }, [EPOCH_KEY]: R });
  const y = blob({ "ketiklab-state": state(8, 9, ["en:y"]), "ketiklab-days": { "2026-12-16": 2 }, [EPOCH_KEY]: R });
  const m = mergeProgress(x, y);
  assert.equal(JSON.parse(m["ketiklab-state"]).correct, 8);
  assert.deepEqual(JSON.parse(m["ketiklab-days"]), { "2026-12-16": 2, "2026-12-17": 5 });
  assert.equal(m[EPOCH_KEY], R);
  // and a newer reset beats an older one
  const z = blob({ "ketiklab-state": state(1, 1), [EPOCH_KEY]: String(now) });
  assert.equal(JSON.parse(mergeProgress(z, x)["ketiklab-state"]).correct, 1);
  assert.equal(mergeProgress(z, x)[EPOCH_KEY], String(now));
});

await test("no epoch on either side (every older row): no key appears, nothing changes", () => {
  const m = mergeProgress(old, blob({ "ketiklab-state": state(3, 4) }));
  assert.equal(EPOCH_KEY in m, false);
  assert.equal(JSON.parse(m["ketiklab-state"]).correct, 120);
});

await test("storable() takes only a positive whole number of ms under the epoch key", () => {
  assert.equal(storable(EPOCH_KEY, "1734000000000"), true);
  for (const v of ["0", "-1", "1.5", "abc", "", "1e12", "99999999999999999999"]) assert.equal(storable(EPOCH_KEY, v), false, v);
});

await test("resetCloudProgress marks a reset later than any this device has seen", async () => {
  localStorage.clear();
  localStorage.setItem(EPOCH_KEY, String(now + 3600e3)); // a mark from a device whose clock ran ahead
  await cloud.resetCloudProgress("nobody").catch(() => {}); // the push is refused (no session): the mark stays
  assert.ok(Number(localStorage.getItem(EPOCH_KEY)) > now + 3600e3);
  localStorage.clear();
});

// ---- the conditional write: two devices' pushes of the one progress row ----
// A fake progress table answering the query builder as PostgREST does: a read returns the row and its
// updated_at, an update conditional on updated_at matches no row once another write renewed it, an insert
// over an existing row is a unique violation. `between` runs once per write, after the read it builds on.
function fakeTable(start) {
  const t = { row: start, writes: 0, refused: 0, between: null, v: 0 };
  const stamp = () => `2026-12-21T00:00:00.${String(++t.v).padStart(6, "0")}+00:00`;
  if (t.row) t.row.updated_at = stamp();
  t.land = (data) => { t.row = { user_id: "u1", data, updated_at: stamp() }; };
  t.from = () => {
    const q = { op: "select", eqs: {} };
    const run = async () => {
      if (q.op === "select") return t.row ? { data: { data: t.row.data, updated_at: t.row.updated_at }, count: 1, error: null, status: 200 } : { data: null, count: 0, error: null, status: 200 };
      if (t.between) { const f = t.between; t.between = null; f(); }
      if (q.op === "insert") { if (t.row) { t.refused++; return { data: null, error: { code: "23505", message: "duplicate key" }, status: 409 }; } t.land(q.v.data); }
      else if (q.op === "update") { if (!t.row || t.row.updated_at !== q.eqs.updated_at) { t.refused++; return { data: [], error: null, status: 200 }; } t.land(q.v.data); }
      else t.land(q.v.data);
      t.writes++;
      return { data: [{ user_id: "u1" }], error: null, status: 201 };
    };
    Object.assign(q, {
      select() { return q; }, maybeSingle() { return q; },
      eq(c, v) { q.eqs[c] = v; return q; },
      upsert(v) { q.op = "upsert"; q.v = v; return q; }, insert(v) { q.op = "insert"; q.v = v; return q; }, update(v) { q.op = "update"; q.v = v; return q; },
      then(res, rej) { return run().then(res, rej); },
    });
    return q;
  };
  return t;
}
const signedIn = (t) => {
  const session = { access_token: "x", refresh_token: "r", user: { id: "u1" } };
  globalThis.__sb = { session, from: t.from };
  for (const f of globalThis.__sbEmit ?? []) f("SIGNED_IN", session);
  localStorage.clear(); localStorage.setItem("ketiklab-sync-uid", "u1");
};
const rowDays = (t) => Object.keys(JSON.parse(t.row.data["ketiklab-days"] ?? "{}")).sort();
cloud.setProgressNormalizer(async b => b);

await test("a push whose read was overtaken by another device's write merges that write in, not over it", async () => {
  const t = fakeTable({ user_id: "u1", data: blob({ "ketiklab-days": { "2026-11-30": 1 } }) });
  signedIn(t);
  localStorage.setItem("ketiklab-days", JSON.stringify({ "2026-12-01": 5 }));
  // device B's push lands between this push's read and its write
  t.between = () => t.land({ ...t.row.data, "ketiklab-days": JSON.stringify({ "2026-11-30": 1, "2026-12-02": 7 }) });
  await cloud.pushProgress("u1");
  assert.equal(t.refused, 1, "the first write was conditional on the row it read, and refused");
  assert.deepEqual(rowDays(t), ["2026-11-30", "2026-12-01", "2026-12-02"]);
});

await test("a first insert that another device beat becomes a merge into its row", async () => {
  const t = fakeTable(null);
  signedIn(t);
  localStorage.setItem("ketiklab-days", JSON.stringify({ "2026-12-01": 5 }));
  t.between = () => t.land(blob({ "ketiklab-days": { "2026-12-02": 7 } }));
  await cloud.pushProgress("u1");
  assert.equal(t.refused, 1);
  assert.deepEqual(rowDays(t), ["2026-12-01", "2026-12-02"]);
});

await test("a row changing under every round falls back, on the last round, to the unconditional write it used to make", async () => {
  const t = fakeTable({ user_id: "u1", data: blob({ "ketiklab-days": { "2026-11-30": 1 } }) });
  signedIn(t);
  localStorage.setItem("ketiklab-days", JSON.stringify({ "2026-12-01": 5 }));
  let n = 0;
  const again = () => { n++; t.land({ ...t.row.data, "ketiklab-days": JSON.stringify({ "2026-11-30": 1, [`2026-10-${String(n).padStart(2, "0")}`]: 1 }) }); t.between = again; };
  t.between = again;
  await cloud.pushProgress("u1");
  t.between = null;
  assert.equal(t.refused, 3, "three conditional rounds were refused");
  assert.equal(t.writes, 1, "the fourth wrote as the upsert did");
  assert.ok(rowDays(t).includes("2026-12-01"), "this device's day is in the row");
  assert.equal(cloud.unsyncedProgress(), false);
});

await test("a push with nothing new writes nothing, and a single device's pushes land as before", async () => {
  const t = fakeTable(null);
  signedIn(t);
  localStorage.setItem("ketiklab-days", JSON.stringify({ "2026-12-05": 3 }));
  await cloud.pushProgress("u1");
  localStorage.setItem("ketiklab-days", JSON.stringify({ "2026-12-05": 3, "2026-12-06": 4 }));
  await cloud.pushProgress("u1");
  await cloud.pushProgress("u1");
  assert.equal(t.writes, 2); assert.equal(t.refused, 0);
  assert.deepEqual(rowDays(t), ["2026-12-05", "2026-12-06"]);
  globalThis.__sb = undefined; localStorage.clear();
});

await test("a linked device meeting a reset made on another device takes it, and its later practice reaches the account", async () => {
  const at = String(Date.now() - 86400e3);
  const t = fakeTable({ user_id: "u1", data: { [EPOCH_KEY]: at, "ketiklab-state": JSON.stringify({ correct: 0, attempts: 0, mistakes: [] }), "ketiklab-days": "{}", "ketiklab-chapters": "{}" } });
  signedIn(t); // linked to u1, no epoch: practice from before the reset
  localStorage.setItem("ketiklab-days", JSON.stringify({ "2026-11-01": 30 }));
  localStorage.setItem("ketiklab-state", JSON.stringify({ correct: 30, attempts: 30, mistakes: ["en:old"] }));
  const r = await cloud.pushProgress("u1");
  assert.deepEqual(rowDays(t), [], "the old practice did not come back into the row");
  assert.equal(localStorage.getItem(EPOCH_KEY), at, "the device took the account's epoch");
  assert.equal(localStorage.getItem("ketiklab-days"), "{}", "and cleared its own copy");
  assert.equal(r.cloudHasMore, false);
  localStorage.setItem("ketiklab-days", JSON.stringify({ "2026-12-20": 40 }));
  await cloud.pushProgress("u1");
  assert.deepEqual(rowDays(t), ["2026-12-20"], "practice after the reset reaches the account");
  assert.equal(cloud.unsyncedProgress(), false);
  globalThis.__sb = undefined; localStorage.clear();
});

await test("合并进这个账号 on a device linked to another account leaves that account's un-star tombstones behind", async () => {
  const now = Date.now(), DAY = 864e5;
  const st = (key, at) => ({ ...star("en", key), at });
  const t = fakeTable({ user_id: "u1", data: { "ketiklab-fav": JSON.stringify([st("apple", now - 30 * DAY), st("pear", now - 30 * DAY)]) } });
  signedIn(t);
  localStorage.setItem("ketiklab-sync-uid", "uX"); // linked to another account, which un-starred apple yesterday
  localStorage.setItem("ketiklab-fav", JSON.stringify([st("kiwi", now - 2 * DAY)]));
  localStorage.setItem(FAV_OFF_KEY, JSON.stringify({ "en:apple": now - DAY }));
  await cloud.linkThisDevice("u1", "merge", "Y");
  assert.deepEqual(JSON.parse(t.row.data["ketiklab-fav"]).map(f => f.key).sort(), ["apple", "kiwi", "pear"], "the account keeps its own star");
  assert.equal(t.row.data[FAV_OFF_KEY], undefined, "and gets no tombstone of the other account");
  assert.equal(localStorage.getItem(FAV_OFF_KEY), null, "the device took the account's tombstones (none)");
  globalThis.__sb = undefined; localStorage.clear();
});

await test("a second link racing a deferred first link (device already linked to this account) restores, not merges", async () => {
  const now = Date.now(), DAY = 864e5;
  const st = (key, at) => ({ ...star("en", key), at });
  const t = fakeTable({ user_id: "u1", data: { "ketiklab-fav": JSON.stringify([st("pear", now - 30 * DAY)]) } });
  signedIn(t);
  localStorage.setItem("ketiklab-sync-uid", "u1"); // the first link linked the device and deferred its restore
  localStorage.setItem("ketiklab-fav", JSON.stringify([st("kiwi", now - 2 * DAY)]));
  localStorage.setItem(FAV_OFF_KEY, JSON.stringify({ "en:pear": now - DAY }));
  sessionStorage.removeItem("ketiklab-sync-note");
  await cloud.linkThisDevice("u1", "merge", "Y");
  assert.equal(sessionStorage.getItem("ketiklab-sync-note"), "restored", "the device's first link: restored");
  assert.deepEqual(JSON.parse(t.row.data["ketiklab-fav"]).map(f => f.key).sort(), ["kiwi"], "the device's own un-star still counts");
  assert.ok(t.row.data[FAV_OFF_KEY], "and reaches the account");
  globalThis.__sb = undefined; localStorage.clear(); sessionStorage.clear();
});

await test("合并进这个账号 on a device set to another learning language keeps that language's word list too", async () => {
  const langs = (learn) => JSON.stringify({ v: 2, ui: "zh", learn, defByLearn: { [learn]: "zh" } });
  const link = async (own, source) => {
    const t = fakeTable({ user_id: "u1", data: { "ketiklab-langs": langs("en"), "ketiklab-source": "en-core", "ketiklab-category": "food" } });
    signedIn(t); localStorage.removeItem("ketiklab-sync-uid");
    localStorage.setItem("ketiklab-langs", langs(own)); localStorage.setItem("ketiklab-category", "travel"); if (source) localStorage.setItem("ketiklab-source", source);
    await cloud.linkThisDevice("u1", "merge", "Y");
    assert.equal(localStorage.getItem("ketiklab-category"), own === "en" ? "food" : "travel", "and the topic it was on");
    return [t.row.data["ketiklab-source"], JSON.parse(t.row.data["ketiklab-langs"]).learn];
  };
  assert.deepEqual(await link("id", "id-core"), ["id-core", "id"]);
  assert.deepEqual(await link("id", null), ["trio", "id"], "no list of its own: the topic words, not the account's English list");
  assert.deepEqual(await link("en", "trio"), ["en-core", "en"], "the same language: the account's list, as before");
  globalThis.__sb = undefined; localStorage.clear();
});

await test("a refresh that was throttled or stopped by a gateway reaches auth-js as a 503, GoTrue's own refusal as it came", async () => {
  const real = globalThis.fetch, url = cloud.SUPABASE_URL + "/auth/v1/token?grant_type=", now = Date.now;
  let sent = 0, later = 0; // each case a minute after the one before: a throttled refresh is not repeated at once
  const ask = async (status, body, type = "application/json", grant = "refresh_token", wait = 60000) => {
    later += wait; Date.now = () => now() + later;
    globalThis.fetch = async () => { sent++; return new Response(body, { status, headers: { "content-type": type } }); };
    try { const r = await globalThis.__sbFetch(url + grant, { method: "POST", body: JSON.stringify({ refresh_token: "r" }) }); return [r.status, await r.text()]; } finally { globalThis.fetch = real; }
  };
  assert.equal((await ask(429, JSON.stringify({ code: 429, error_code: "over_request_rate_limit" })))[0], 503);
  assert.equal((await ask(403, "<html>blocked</html>", "text/html"))[0], 503);
  assert.equal((await ask(401, JSON.stringify({ message: "Invalid API key" })))[0], 503);
  assert.equal((await ask(540, "{}"))[0], 503, "a paused project: auth-js does not count 540 among the ones to try again");
  assert.equal((await ask(400, JSON.stringify({ code: 400, error_code: "refresh_token_not_found" })))[0], 400, "revoked: the session is over");
  assert.equal((await ask(429, JSON.stringify({ code: 429, error_code: "over_request_rate_limit" }), "application/json", "password"))[0], 429, "a sign-in keeps its own answer");
  assert.deepEqual(await ask(200, JSON.stringify({ access_token: "new" })), [200, JSON.stringify({ access_token: "new" })]);
  await ask(429, "{}"); sent = 0;
  const again = await ask(200, "{}", "application/json", "refresh_token", 5000);
  assert.deepEqual([again[0], JSON.parse(again[1]).error_code, sent], [503, "429", 0], "throttled a moment ago: answered here, the server is not asked");
  assert.equal((await ask(200, "{}", "application/json", "password", 0))[0], 200, "a sign-in goes out all the same");
  assert.equal((await ask(200, "{}", "application/json", "refresh_token", 30000))[0], 200, "half a minute later it is asked again");
  Date.now = now; localStorage.clear();
});

await test("a row that cannot be asked for because the server is out of reach is not reported as an ended sign-in", async () => {
  const error = Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError", status: 0 });
  globalThis.__sb = { session: null, sessionError: error, from: () => { throw new Error("no request goes out"); } };
  assert.deepEqual(await cloud.loadProgress("u1"), { ok: false, error: "Failed to fetch", code: undefined });
  globalThis.__sb.sessionError = Object.assign(new Error("gateway error 429"), { name: "AuthRetryableFetchError", status: 503 });
  assert.deepEqual(await cloud.loadProgress("u1"), { ok: false, error: "gateway error", code: "429" });
  globalThis.__sb.sessionError = null;
  assert.deepEqual(await cloud.loadProgress("u1"), { ok: false, error: "session missing" });
  globalThis.__sb = undefined; localStorage.clear();
});

// ---- report ----
globalThis.setInterval = realSetInterval;
rmSync(dir, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped${base ? "" : " (no git baseline)"}`);
process.exit(failed ? 1 : 0);
