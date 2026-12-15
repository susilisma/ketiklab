// Ebbinghaus-style spaced repetition, persisted in IndexedDB via Dexie.
// A word climbs an expanding interval ladder on each correct answer and drops
// back to the start (a "lapse") on a wrong answer, so difficult words resurface
// sooner and mastered words return less often — the forgetting-curve idea.
import Dexie, { type Table } from "dexie";

export type ReviewRecord = {
  en: string; // primary key — "<lang>:<word key>", so the Indonesian "air" and the English "air" keep separate rows
  step: number; // index into INTERVALS; -1 = new or lapsed, not on the ladder yet
  dueAt: number; // epoch ms when the word should be reviewed next
  reps: number; // total times answered
  lapses: number; // total wrong answers
  lastResult: "correct" | "wrong";
  updatedAt: number;
};

// Expanding intervals in DAYS. A wrong answer schedules a same-session retry.
export const INTERVALS = [1, 2, 4, 7, 15, 30, 60, 120];
const RELAPSE_DELAY = 10 * 60 * 1000; // 10 minutes

// The learner's day runs from 04:00 to 04:00 local time, so practice after midnight still
// belongs to the evening before. A word scheduled N days on comes due at the start of that day
// (04:00), not N×24 h after the answer: a word answered at 21:00 used to come due at 21:00 the
// next evening, and the finish card's 明天 guessed from a 12–36 h window. setDate/setHours work
// in local time, so a daylight-saving change keeps 04:00.
export const DAY_START_HOUR = 4;
export function dayBoundary(now = Date.now(), days = 0): number {
  const d = new Date(now);
  if (d.getHours() < DAY_START_HOUR) d.setDate(d.getDate() - 1);
  d.setHours(DAY_START_HOUR, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.getTime();
}
// the end of the learner's today (the next 04:00)
export const endOfToday = (now = Date.now()) => dayBoundary(now, 1);

// Rows written before keys carried a language ("apple" rather than "en:apple").
// A hanzi key can only be Chinese and is renamed on upgrade; a Latin key may be
// the trio word in any language or an English or Indonesian dictionary
// headword, so it stays as it is, invisible to the counts, until the same word
// is answered under its new key and inherits it (see recordReview).
// a row whose key is no string at all (a hand-edited backup) threw inside getStats and
// getDueKeys, and the callers swallowed it: one such row hid every real row from the badge
const keyed = (en: unknown): en is string => typeof en === "string" && en.includes(":");
const HANZI = /^[㐀-鿿]+$/;
// a count read back from a row: a number, or a string that spells one, else 0. Rows upgraded
// before merged() guarded its sums carry NaN (or a hand-edited backup a string) and every
// later answer carried it on (NaN + 1, "3" + 1 = "31"); restoreRecords reads the same way
const count = (v: unknown) => ((typeof v === "number" || (typeof v === "string" && v.trim() !== "")) && Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : 0);

class KetikDB extends Dexie {
  reviews!: Table<ReviewRecord, string>;
  constructor() {
    super("ketiklab");
    this.version(1).stores({ reviews: "en, dueAt, step" });
    this.version(2).stores({ reviews: "en, dueAt, step" }).upgrade(async (tx) => {
      const table = tx.table<ReviewRecord, string>("reviews");
      const bare = (await table.toArray()).filter((r) => !keyed(r.en) && HANZI.test(r.en));
      for (const r of bare) {
        const en = "zh:" + r.en;
        // a "zh:" twin is merged, as renameRecords merges: the newer of the two used to be
        // kept whole and the other deleted, with its answers (reps 17, lapses 2) lost
        const other = await table.get(en);
        await table.delete(r.en);
        await table.put(merged(r, other, en));
      }
    });
  }
}

const db = new KetikDB();

// one row for a word that had two: the further-on rung leads, except that the more recent of
// two answers wins when it was wrong (a lapse recorded yesterday is not undone by a rung
// climbed last week), and both histories are kept so neither answer is lost
function merged(old: ReviewRecord, target: ReviewRecord | undefined, to: string): ReviewRecord {
  const recent = !target || old.updatedAt >= target.updatedAt ? old : target;
  const lead = recent.lastResult === "wrong" ? recent
    : target && (target.step > old.step || (target.step === old.step && target.updatedAt >= old.updatedAt)) ? target : old;
  return {
    en: to,
    step: lead.step,
    dueAt: lead.dueAt,
    // a row that never carried counts (written by hand, or by the version-1 schema before the
    // app kept them) used to turn them into NaN here, which every later answer carried on
    reps: count(old.reps) + count(target?.reps),
    lapses: count(old.lapses) + count(target?.lapses),
    lastResult: lead.lastResult,
    updatedAt: Math.max(count(old.updatedAt), count(target?.updatedAt)),
  };
}

// returns the row it wrote, so the caller can say what it actually scheduled instead of
// assuming: a word answered before it was due keeps the date it had, and 认读 never calls this
// `kept` marks the early-answer branch below (the row's date was left as it was): the finish
// card counts a word as coming back tomorrow only when this answer scheduled it
export async function recordReview(en: string, correct: boolean, now = Date.now(), inherit?: string): Promise<(ReviewRecord & { kept?: boolean }) | null> {
  let written: ReviewRecord | null = null;
  let kept = false;
  await db.transaction("rw", db.reviews, async () => {
    let existing = await db.reviews.get(en);
    // a key an older build wrote for this very word, which another list may own too:
    // English topic words shared "en:achieve" with the English dictionaries before topic
    // words moved to "en:trio:achieve". The ladder is adopted, the row is left alone.
    // Looked up before the bare key below: a word that also had a bare row ("achieve",
    // from before keys carried a language) took that oldest ladder alone and restarted a
    // word mastered under "en:achieve" (step 5) from the bare row's rung
    if (!existing && inherit && inherit !== en) {
      const prev = await db.reviews.get(inherit);
      if (prev) existing = { ...prev, en };
    }
    // the same word under its old bare key: inherit its ladder position when this
    // key has none yet, else merge it in as renameRecords would (deleted outright, the bare
    // row's answers were lost), and drop the old row either way so it cannot stay due forever
    // ...not for a Chinese topic word: its bare key was the hanzi typed (prefixed "zh:" by the v2
    // upgrade above and moved by renameRecords), while the English and Indonesian lists keyed the
    // same word by its English headword — so for "zh:trio:allusion" the Latin row "allusion" can
    // only be another language's practice, and it used to be absorbed into the Chinese word and
    // deleted, its ladder adopted and the Chinese learner's first answer marked `kept` (not
    // scheduled, not counted on the finish card)
    const i = en.indexOf(":");
    if (i >= 0) {
      const rest = en.slice(i + 1);
      const bare = rest.startsWith("trio:") ? (en.slice(0, i) === "zh" ? "" : rest.slice(5)) : rest;
      const old = bare ? await db.reviews.get(bare) : undefined;
      if (old) { await db.reviews.delete(old.en); existing = existing ? merged(old, existing, en) : { ...old, en }; }
    }
    // clamped on read as well as on restore: a row imported before restoreRecords clamped
    // (step -3) answered correctly took INTERVALS[-2] and got a NaN dueAt, never due again
    const rawStep = Number(existing?.step);
    const prevStep = Number.isFinite(rawStep) ? Math.max(-1, Math.min(INTERVALS.length - 1, Math.trunc(rawStep))) : -1;
    let step: number;
    let dueAt: number;
    if (!correct) { step = -1; dueAt = now + RELAPSE_DELAY; }
    // a correct answer before the word is due (a retried chapter, a repeated word) is
    // not a recall from memory, so it keeps the rung and the date it already has
    // ...read as a number: a row hand-written into the store with a string date compared as one
    // here and in getStats but never in getDueKeys (the index sorts strings after numbers), so the
    // badge counted a word the session never found; the string was also written back untouched
    // ..."before it is due" means due on a later day: a word due today is counted by 今日待复习 and
    // served by 开始复习, so answering it is a recall whatever the hour (kept, it stayed due all day)
    // ...and a word missed last time is never kept: its 10-minute retry answered right climbs to the
    // first rung (the owner's review rule); kept at -1 and due in minutes, it had to be answered a third time
    else if (existing && existing.lastResult !== "wrong" && Number.isFinite(Number(existing.dueAt)) && Number(existing.dueAt) >= endOfToday(now)) { step = prevStep; dueAt = Number(existing.dueAt); kept = true; }
    else { step = Math.min(prevStep + 1, INTERVALS.length - 1); dueAt = dayBoundary(now, INTERVALS[step]); }
    written = {
      en,
      step,
      dueAt,
      reps: count(existing?.reps) + 1,
      lapses: count(existing?.lapses) + (correct ? 0 : 1),
      lastResult: correct ? "correct" as const : "wrong" as const,
      updatedAt: now,
    };
    await db.reviews.put(written);
  });
  return written && kept ? { ...(written as ReviewRecord), kept } : written;
}

export type SrsStats = { due: number; learning: number; mastered: number; total: number };

export async function getStats(now = Date.now()): Promise<SrsStats> {
  const all = (await db.reviews.toArray()).filter((r) => keyed(r.en));
  // a string dueAt never comes back from the index getDueKeys reads (5b4246c rewrites it on the
  // next answer): counted here it was a badge of 1 with nothing to review
  // due by the end of the learner's today (04:00 next), the cutoff getDueKeys uses too: a word due
  // at 18:00 was not counted at 10:00, and the badge and 开始复习 said nothing was due
  const cutoff = endOfToday(now);
  const due = all.filter((r) => typeof r.dueAt === "number" && r.dueAt < cutoff).length;
  const mastered = all.filter((r) => r.step >= 4).length;
  const learning = all.length - mastered;
  return { due, learning, mastered, total: all.length };
}

// "<lang>:<key>" ids of words due for review now, soonest first.
// a session takes this many due words at most; the badge and the button say so
export const REVIEW_CAP = 60;
export async function getDueKeys(now = Date.now(), limit = REVIEW_CAP): Promise<string[]> {
  // the same cutoff as getStats, or the badge counted words the session could not find
  const all = (await db.reviews.where("dueAt").below(endOfToday(now)).toArray()).filter((r) => keyed(r.en));
  all.sort((a, b) => a.dueAt - b.dueAt);
  return all.slice(0, limit).map((r) => r.en);
}

// rows for words that no longer exist in any list (renamed or removed by a content
// update) would otherwise count as due forever
export async function deleteRecords(keys: string[]): Promise<void> {
  if (keys.length) await db.reviews.bulkDelete(keys);
}

// A word's key can move: topic words were keyed "<lang>:<en>" until 2026-10, the same
// shape a dictionary entry uses, so the Indonesian word air (water) and the topic word
// air → udara shared one row. The caller offers one pair per word per language, so the
// table is read once for the pre-filter; every decision is then made inside the
// transaction, which sees its own writes, and no row is ever deleted without being
// written somewhere — two rows for one word are merged.
export async function renameRecords(pairs: [string, string][]): Promise<number> {
  const all = await db.reviews.toArray();
  if (!all.length) return 0;
  const have = new Set(all.map((r) => r.en));
  const todo = pairs.filter(([from, to]) => from !== to && have.has(from));
  if (!todo.length) return 0;
  let moved = 0;
  await db.transaction("rw", db.reviews, async () => {
    for (const [from, to] of todo) {
      const old = await db.reviews.get(from);
      if (!old) continue;
      const target = await db.reviews.get(to);
      await db.reviews.put(merged(old, target, to));
      await db.reviews.delete(from);
      moved++;
    }
  });
  return moved;
}

export async function getAllRecords(): Promise<ReviewRecord[]> {
  return db.reviews.toArray();
}

export async function restoreRecords(records: ReviewRecord[]): Promise<void> {
  // finite numbers only: a NaN dueAt is never due and never counted, and a string
  // reps would be concatenated on the next answer ("31" after "3" + 1)
  // a number, or a string that spells one: Number() would also turn " ", true and [] into 0 or 1
  const num = (v: unknown, fallback: number) => ((typeof v === "number" || (typeof v === "string" && v.trim() !== "")) && Number.isFinite(Number(v)) ? Number(v) : fallback);
  // a keyed row must name a language the app has: "fr:achieve" from a hand-edited backup
  // used to come back due and crash the review that tried to render it — and a word: "zh:" or
  // "en:trio:" (a key cut short by hand) used to be kept, come due and be retired by the review
  // as a key no list resolves
  // a topic key must carry a word after trio: — the optional group used to backtrack, so "zh:trio: "
  // (a blank word) passed on the "t" of trio, came back due and was retired by the review
  // and the word runs to the end of the key without another colon: "en:trio:a:b" (a key spliced
  // by hand) used to be kept, come due and be retired by the review; a headword may hold spaces
  // ("en:trio:insect repellent"), so only the colon is excluded after the first character
  const knownLang = (en: string) => !keyed(en) || /^(zh|id|en):(?:trio:(?=[^\s:])|(?!trio:))[^\s:][^:]*$/.test(en);
  // dueAt and step are read through the same coercion as the other numbers: a backup whose
  // rows carry them as numeric strings (a spreadsheet round-trip) used to be dropped in silence
  const clean = records.filter((r) => r && typeof r.en === "string" && knownLang(r.en))
    .map((r) => ({ ...r, dueAt: num(r.dueAt, NaN), step: num(r.step, NaN) }))
    .filter((r) => Number.isFinite(r.dueAt) && Number.isFinite(r.step))
    .map((r) => ({ ...r, step: Math.max(-1, Math.min(INTERVALS.length - 1, Math.trunc(r.step))), reps: num(r.reps, 0), lapses: num(r.lapses, 0), updatedAt: num(r.updatedAt, r.dueAt), lastResult: r.lastResult === "wrong" ? "wrong" as const : "correct" as const }))
    // a backup from before keys carried a language: hanzi keys are Chinese for sure
    .map((r) => (!keyed(r.en) && HANZI.test(r.en) ? { ...r, en: "zh:" + r.en } : r));
  // two rows that land on one key (a backup holding both 影射 and zh:影射) are merged the way the
  // version-2 upgrade and renameRecords merge them; bulkPut used to keep whichever came later
  const byKey = new Map<string, ReviewRecord>();
  for (const r of clean) {
    const twin = byKey.get(r.en);
    byKey.set(r.en, twin ? merged(r, twin, r.en) : r);
  }
  if (!byKey.size) return;
  // a backup row replaces the stored one only when it is newer (the owner's review rule): bulkPut
  // wrote every backup row over the store, so importing last month's file took a word at step 5,
  // reps 12 back to step 0, reps 1 and a due date two months past
  await db.transaction("rw", db.reviews, async () => {
    const rows = [...byKey.values()];
    const stored = await db.reviews.bulkGet(rows.map((r) => r.en));
    const newer = rows.filter((r, i) => !stored[i] || count(stored[i]!.updatedAt) <= count(r.updatedAt));
    if (newer.length) await db.reviews.bulkPut(newer);
  });
}

export async function resetAll(): Promise<void> {
  await db.reviews.clear();
}
