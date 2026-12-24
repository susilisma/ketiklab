import { Fragment, Suspense, cloneElement, isValidElement, lazy, useCallback, useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import type { Lang, MeaningLang, Word, WordCategory, ReadingPiece, DictEntry, DictInfo, PracticeItem } from "./types";
import { recordReview, getStats, getDueKeys, deleteRecords, renameRecords, resetAll, getAllRecords, restoreRecords, REVIEW_CAP, dayBoundary, endOfToday, type SrsStats, type ReviewRecord } from "./srs";
import { keyClick, errorBeep, successChime, setSoundProfile, initSoundPref, type SoundProfile } from "./sounds";
// The account panel is its own chunk (about 12 kB gzipped): only a learner who opens 账号 needs it, so the first
// card no longer waits on it. The worker precaches it with the rest of the build (vite.config.ts lists every file
// of dist/assets). A tab still running an earlier build after a deploy asks for a chunk name the site no longer
// has: that failure renders a sentence and a reload button instead of unmounting the app.
const Account = lazy(() => import("./Account").then((m) => ({ default: m.Account }), () => ({
  default: ({ uiLang }: { uiLang: Lang }) => <div className="acct"><div className="acct-card account-load-failed" role="alert"><p className="acct-err">{TX("账号页面没有载入：可能是网站刚更新，或者网络断了。", "Halaman akun tidak termuat: situs mungkin baru diperbarui, atau koneksi terputus.", "The account page did not load: the site may have just been updated, or the connection dropped.", uiLang)}</p><button className="acct-btn primary" onClick={() => location.reload()}>{TX("重新载入", "Muat ulang", "Reload", uiLang)}</button></div></div>,
})));
import { EPOCH_KEY, FAV_OFF_KEY, favOffs, keepMovedStars, renameFavOffs, mergeProgress, noteStarred, noteUnstarred, onAccountWanted, resetCloudProgress, RESET_FOLLOWED, syncedAccount, sessionEnded, onSessionEnded, resetVisit, setProgressNormalizer, storable, withinBytes, starBytes, storedStar, SYNCED_KEYS, KEY_CHARS, DAYS_MAX, DAY_KEY, FAV_BYTES, type ProgressBlob } from "./cloud";
import { COARSE, ZhSteps, ZH_STEPS, dropPinyinCarry, keepOffline, keptPinyinLetters, keyIsForCard, leftForControl, pinyinCarry, pinyinNext, resumeFocus, uncontrolled, useZhMap, zhToned, zhPlain, zhLevel, zhMaxLevel, type ZhStep } from "./ZhSteps";
// first Chinese senses that were re-glossed since topic words were keyed by the hanzi typed
// (old sense → English headword): a hanzi-era row like zh:直走 names no current word, and
// without this map it was retired as an orphan by 开始复习. Grows with each re-gloss.
import zhRenamesJson from "./zh-renames.json";
const ZH_RENAMES: Record<string, string> = zhRenamesJson;
// English headwords of topic words corrected since (old → current): a topic word is keyed by its
// English headword in every learning language ("id:trio:although so"), so a corrected headword
// left the ladder, the star and the 错词本 entry of all three under a key that names no word, and
// 开始复习 retired them as orphans. The key migration moves them to the corrected headword.
import enRenamesJson from "./en-renames.json";
const EN_RENAMES: Record<string, string> = enRenamesJson;
const EN_RENAME = new Map(Object.entries(EN_RENAMES));
// dictionary headwords corrected since (old → current): the Indonesian ones, and the British
// spellings of the English lists (American English only, the owner's rule of 2026-12-21: "colour" went
// where "color" stood, "cancelled" became "canceled"). "en:<old>" moves to "en:<current>" when a list
// holds the current one. No list and no topic word holds an old one again (CI:
// scripts/check-us-spelling.py), so a file that does is a copy from before the rename (currentRows)
import idRenamesJson from "./id-renames.json";
import enDictRenamesJson from "./en-dict-renames.json";
const DICT_RENAMES: Partial<Record<Lang, Map<string, string>>> = { id: new Map(Object.entries(idRenamesJson)), en: new Map(Object.entries(enDictRenamesJson)) };
const dictRename = (lang: Lang, name: string) => DICT_RENAMES[lang]?.get(name);
// Indonesian list words withdrawn since topic words got keys of their own (2026-10) and spelled like a topic word's
// English: id:metro was metro, a city, and its row, star or 错词本 entry is not that of kereta bawah tanah (subway).
// One more is added here whenever such a word leaves the list, unless its bare key is likelier the topic word's own,
// from before that month: happy (senang) is in the second topic chapter and was in chapter 144 of the list. So happy,
// chat, full and live are not on it, nor the seven that left before (cup, like, make, see, story, time, world)
const ID_WITHDRAWN = new Set(["metro"]);
const isWithdrawn = (lang: string, name: string) => lang === "id" && ID_WITHDRAWN.has(name);
// the one-time key migration is flagged per device; the flag carries the size of each renames
// list, so a rename added later sends a flagged device through the pass once more
// (renameRecords merges, so a second pass over moved keys changes nothing)
const KEYS_FLAG = ["v4", ...[zhRenamesJson, enRenamesJson, idRenamesJson, enDictRenamesJson].map(t => Object.keys(t).length)].join(".");

// the learner is in another tab or window: no clock counts then. 认读, 选汉字 and the reader have no box whose blur
// would pause them. On a touch screen another app hides the page, and hasFocus() is not asked: a browser that
// answers no there would stop every clock for good
const away = () => document.hidden || (!COARSE && !document.hasFocus());

type View = "learn" | "library" | "mistakes" | "articles" | "plan" | "stats" | "account" | "settings";
type ReadingLang = "all" | "en" | "id" | "zh";
type WordFilter = "all" | WordCategory;
// a due word resolved to where it lives: the trio collection (in the language it
// was practised in) or one dictionary
type ReviewRef = { key: string; w: Word; lang: Lang } | { key: string; d: DictInfo; e: DictEntry };
type MeaningPrefs = Partial<Record<Lang, MeaningLang>>;
// a line the extra-meanings setting stacks under the main meaning
type ExtraMeaning = { text: string; label: string; kind: "gloss" | "def" | "example"; lang: Lang };
type ExtraMeanings = "none" | "def" | "all";

const DATA = import.meta.env.BASE_URL + "data/";

// Dictionary files ship flat under data/; data/dicts/ is the older layout kept as a
// fallback. Probing dicts/ first cost a 404 on every single load — one for the
// manifest on every page view, eleven more the first time the library opens.
// A first visit through a library link (/?lib=en-core) loads that list before the worker is in
// charge of the page, so the worker never saw the request and an offline reload had the shell but
// "Core English failed to load". Once the worker controls the page the file that loaded is
// requested again through it, which stores it — the same handling as zh-pinyin.json in ZhSteps.
function loadDictFile<T>(name: string): Promise<T> {
  const wasUncontrolled = uncontrolled();
  const get = (url: string) => fetch(url).then((r: Response) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json().then((d: T) => { keepOffline(url, wasUncontrolled); return d; });
  });
  return get(DATA + name).catch(() => get(DATA + "dicts/" + name));
}
// What the practice input accepts per language. A headword that fails it (a hanzi
// row inside the Indonesian list) could never be completed, only skipped as a miss.
const TYPEABLE: Record<Lang, RegExp> = { zh: /^[㐀-鿿]+$/, id: /^[a-zA-Z0-9 '\-\.&]+$/, en: /^[a-zA-Z0-9 '\-\.&]+$/ };
/** Rows under their current headwords. The worker answers the first load after a deploy with the files
 *  of the build before (stale-while-revalidate), and an offline device for longer: such a list taught
 *  "colour" for one more visit, and the key migration, finding the old headword in a list, left that
 *  word's progress where the next load, on the new list, had no word for it. A row whose current
 *  headword the same file holds too is dropped, as the rename dropped it. */
function currentRows<T>(rows: T[], nameOf: (r: T) => string, renamed: (name: string) => string | undefined, rename: (r: T, name: string) => T): T[] {
  if (!rows.some(r => renamed(nameOf(r)))) return rows;
  const have = new Set(rows.map(nameOf));
  return rows.flatMap(r => { const name = renamed(nameOf(r)); if (!name) return [r]; if (have.has(name)) return []; have.add(name); return [rename(r, name)]; });
}
// (a renamed row loses the old word's sound: "store" stood beside /ʃɑp/ until the new file was in)
const dictRows = (d: DictInfo, data: DictEntry[]) => currentRows(data.filter(e => TYPEABLE[d.lang].test(e.name)), e => e.name, name => dictRename(d.lang, name), (e, name) => ({ ...e, name, was: e.name, usphone: undefined }));
const wordRows = (data: Word[]) => currentRows(data, x => x.en, en => EN_RENAME.get(en), (x, en) => ({ ...x, en, phonetic: undefined }));
const loadDict = (d: DictInfo) => loadDictFile<DictEntry[]>(d.file).then(data => dictRows(d, data));
/** A data file as the server has it now: a query passes the worker by (sw.js), whose copy may be from before a
 *  release, and so may the list a tab has held since yesterday. Asked before anything of the learner's is given up
 *  because a list does not hold it; no answer in time is no answer. */
function freshJson<T>(name: string, wait = 10000): Promise<T> {
  const stop = new AbortController(), timer = window.setTimeout(() => stop.abort(), wait);
  return fetch(`${DATA}${name}?t=${Date.now()}`, { cache: "no-store", signal: stop.signal })
    .then((r: Response) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<T>; })
    .finally(() => window.clearTimeout(timer));
}
/** A list's row for a stored headword, which may still be the one from before a rename. */
const rowOf = (data: DictEntry[] | undefined, lang: Lang, name: string) => {
  const now = dictRename(lang, name);
  return data?.find(e => e.name === name) ?? (now ? data?.find(e => e.name === now) : undefined);
};

const UI = {
  zh: { learn: "开始学习", library: "词库", mistakes: "间隔复习", articles: "阅读", plan: "学习计划", stats: "数据统计", settings: "设置", language: "语言", start: "开始", pause: "暂停", daily: "今日目标", streak: "连续学习", words: "答对次数", accuracy: "正确率", day: "天", finish: "今日完成度", keyboard: "按任意键开始", choose: "选择词库", all: "全部分类", search: "搜索词语…", readingTagline: "读经典，照着输入，让文字经过眼睛，也经过手指。", allReadings: "全部", classics: "朗读篇目", pieces: "篇", readAll: "朗读全文", read: "朗读", lineLabel: "第几句", nextLine: "下一句", typingHelp: "红色字符需要修改；标点和大小写也要与原文一致。", completed: "已完成", completedNote: "这一篇的全部文字，你都输入完了。", characters: "字符", timeUsed: "用时", practiceAgain: "再练一次", loading: "正在加载词库…", due: "今日待复习", mastered: "已掌握", learning: "学习中", startReview: "开始复习", reviewing: "复习模式", exitReview: "退出复习", noDueTitle: "暂无到期复习", noDueNote: "继续在“开始学习”里练习。答对的词会按遗忘曲线拉长间隔，答错的词很快再次出现。", reviewHint: "按遗忘曲线：答对间隔变长，答错很快再见" },
  id: { learn: "Mulai Belajar", library: "Daftar Kata", mistakes: "Pengulangan Berjarak", articles: "Bacaan", plan: "Rencana Belajar", stats: "Statistik", settings: "Pengaturan", language: "Bahasa", start: "Mulai", pause: "Jeda", daily: "Target hari ini", streak: "Hari beruntun", words: "Jawaban benar", accuracy: "Akurasi", day: "hari", finish: "Progres hari ini", keyboard: "Tekan tombol apa saja untuk mulai", choose: "Pilih daftar kata", all: "Semua kategori", search: "Cari kata…", readingTagline: "Baca karya klasik sambil mengetik, agar kata-katanya melewati mata dan jemari.", allReadings: "Semua", classics: "Daftar bacaan", pieces: "bacaan", readAll: "Bacakan seluruh teks", read: "Bacakan", lineLabel: "Baris", nextLine: "Baris berikutnya", typingHelp: "Perbaiki karakter merah; tanda baca dan huruf besar harus sama dengan teks asli.", completed: "Selesai", completedNote: "Kamu sudah mengetik seluruh teks ini.", characters: "Karakter", timeUsed: "Waktu", practiceAgain: "Latihan lagi", loading: "Memuat kosakata…", due: "Perlu diulang hari ini", mastered: "Dikuasai", learning: "Sedang dipelajari", startReview: "Mulai mengulang", reviewing: "Mode pengulangan", exitReview: "Akhiri pengulangan", noDueTitle: "Belum ada yang perlu diulang", noDueNote: "Terus berlatih di “Mulai Belajar”. Kata yang benar dijadwalkan makin jarang; yang salah muncul lagi segera.", reviewHint: "Kurva lupa: benar makin jarang, salah segera kembali" },
  en: { learn: "Start Learning", library: "Word Lists", mistakes: "Spaced Review", articles: "Reading", plan: "Study Plan", stats: "Statistics", settings: "Settings", language: "Language", start: "Start", pause: "Pause", daily: "Daily goal", streak: "Study streak", words: "Correct answers", accuracy: "Accuracy", day: "days", finish: "Today's progress", keyboard: "Press any key to start", choose: "Choose word list", all: "All categories", search: "Search words…", readingTagline: "Read the classics as you type, letting every line pass through your eyes and fingers.", allReadings: "All", classics: "Reading list", pieces: "readings", readAll: "Read full text aloud", read: "Read aloud", lineLabel: "Line", nextLine: "Next line", typingHelp: "Correct the red characters; punctuation and capitalization must match the original.", completed: "Completed", completedNote: "You have typed this text to the end.", characters: "Characters", timeUsed: "Time", practiceAgain: "Practice again", loading: "Loading vocabulary…", due: "Due today", mastered: "Mastered", learning: "Learning", startReview: "Start review", reviewing: "Review mode", exitReview: "Exit review", noDueTitle: "Nothing due yet", noDueNote: "Keep practicing in “Start Learning”. Correct words are scheduled further out; missed words return soon.", reviewHint: "Forgetting curve: right answers come back later, wrong ones soon" },
};

// prompt above the typing box: what to type (learn lang), written in the interface lang
const PROMPTS: Record<Lang, Record<Lang, string>> = {
  zh: { zh: "输入上方中文词语", id: "输入上方印尼语单词", en: "输入上方英语单词" },
  id: { zh: "Ketik kata bahasa Mandarin di atas", id: "Ketik kata bahasa Indonesia di atas", en: "Ketik kata bahasa Inggris di atas" },
  en: { zh: "Type the Chinese word above", id: "Type the Indonesian word above", en: "Type the English word above" },
};

const MODAL_T: Record<Lang, { title: string; subtitle: string; ui: string; uiDesc: string; learn: string; learnDesc: string; def: string; defDesc: string; defRequired: string; defSame: string; none: string; noneDesc: string; selected: string; cancel: string; save: string }> = {
  zh: { title: "语言设置", subtitle: "配置界面语言、学习语言和释义语言", ui: "界面语言", uiDesc: "选择应用界面的显示语言", learn: "学习语言", learnDesc: "选择你要练习打字的语言", def: "释义用哪种语言", defDesc: "选你最熟悉的语言", defRequired: "请选一项再保存", defSame: "正在学的语言", none: "不显示释义", noneDesc: "只练打字", selected: "已选择", cancel: "取消", save: "保存设置" },
  id: { title: "Pengaturan Bahasa", subtitle: "Atur bahasa antarmuka, bahasa belajar, dan bahasa arti", ui: "Bahasa Antarmuka", uiDesc: "Pilih bahasa tampilan aplikasi", learn: "Bahasa Belajar", learnDesc: "Pilih bahasa yang ingin kamu latih dengan mengetik", def: "Arti ditampilkan dalam", defDesc: "Pilih bahasa yang paling kamu pahami", defRequired: "Pilih salah satu sebelum menyimpan", defSame: "Bahasa yang sedang dipelajari", none: "Tanpa arti", noneDesc: "Hanya latihan mengetik", selected: "Dipilih", cancel: "Batal", save: "Simpan" },
  en: { title: "Language Settings", subtitle: "Choose interface, learning, and meaning languages", ui: "Interface Language", uiDesc: "Language used for menus and labels", learn: "Learning Language", learnDesc: "The language you practice typing", def: "Show meanings in", defDesc: "Pick the language you read best", defRequired: "Pick one to save", defSame: "The language you are learning", none: "No meaning", noneDesc: "Typing only", selected: "Selected", cancel: "Cancel", save: "Save" },
};

const EYEBROW: Record<string, Record<Lang, string>> = {
  // a tagline, as the other views have: 词汇库 / Koleksi Kosakata / WORD COLLECTIONS was a second name
  // for the word lists, and their one name (词库 / Daftar Kata / Word Lists) is already the h1
  library: { zh: "挑一份来练", id: "Pilih yang Mau Dilatih", en: "PICK WHAT TO PRACTICE" },
  // not the h1 again (间隔复习 / Pengulangan Berjarak): English already pairs SPACED REPETITION with Spaced Review
  mistakes: { zh: "按遗忘曲线复习", id: "Ulang Sesuai Kurva Lupa", en: "SPACED REPETITION" },
  articles: { zh: "照着经典打字", id: "Ketik Karya Klasik", en: "TYPE THE CLASSICS" },
  plan: { zh: "适合你的节奏", id: "Ritme yang Pas", en: "A RHYTHM THAT WORKS" },
  stats: { zh: "你的学习信号", id: "Sinyal Belajarmu", en: "YOUR LEARNING SIGNALS" },
  settings: { zh: "按你的习惯来", id: "Sesuai Seleramu", en: "MAKE IT YOURS" },
};
const TX = (zh: string, id: string, en: string, lg: Lang) => lg === "zh" ? zh : lg === "id" ? id : en;

// learnDesc is read by someone who does not know that language yet, so it is written in the
// dialog's interface language (zh, id, en arms); name, uiDesc and defDesc stay in their own language
// and are rendered with that language's lang attribute
const LANG_CARDS: { code: Lang; name: string; uiDesc: string; learnDesc: Record<Lang, string>; defDesc: string }[] = [
  { code: "zh", name: "中文", uiDesc: "中文界面", learnDesc: { zh: "练习中文打字与词汇", id: "Latihan mengetik dan kosakata Mandarin", en: "Practice Chinese typing and vocabulary" }, defDesc: "用中文显示释义" },
  { code: "id", name: "Bahasa Indonesia", uiDesc: "Antarmuka bahasa Indonesia", learnDesc: { zh: "练习印尼语打字与词汇", id: "Latihan mengetik dan kosakata bahasa Indonesia", en: "Practice Indonesian typing and vocabulary" }, defDesc: "Arti dalam bahasa Indonesia" },
  { code: "en", name: "English", uiDesc: "English interface", learnDesc: { zh: "练习英语打字与词汇", id: "Latihan mengetik dan kosakata bahasa Inggris", en: "Practice English typing and vocabulary" }, defDesc: "Meanings in English" },
];
const LANGS: Lang[] = ["zh", "id", "en"];

const LANGUAGE_META: Record<Lang, { label: string; voice: string }> = {
  zh: { label: "中文", voice: "zh-CN" },
  id: { label: "Bahasa Indonesia", voice: "id-ID" },
  en: { label: "English", voice: "en-US" },
};
// [written in][language of the example]: the label above an example sentence, in the
// interface language like the other labels on the card (it used to be in the example's own)
const EXAMPLE_LABEL: Record<Lang, Record<Lang, string>> = {
  zh: { zh: "中文例句", id: "印尼语例句", en: "英文例句" },
  id: { zh: "Contoh Mandarin", id: "Contoh Indonesia", en: "Contoh Inggris" },
  en: { zh: "Chinese example", id: "Indonesian example", en: "English example" },
};

const CATEGORY_META: Record<WordCategory, Record<Lang, string>> = {
  daily: { zh: "日常高频", id: "Kosakata Harian", en: "Daily Essentials" },
  business: { zh: "商务工作", id: "Bisnis & Kerja", en: "Business & Work" },
  indonesia: { zh: "印尼生活", id: "Hidup di Indonesia", en: "Life in Indonesia" },
  study: { zh: "学习与政策", id: "Belajar & Kebijakan", en: "Study & Policy" },
};

// shown in place of the meaning when the chosen language has none for this word, rather than
// falling back to a different one. Written in the interface language like the rest of the card
// (an English reader with Indonesian meanings read "Belum ada arti Indonesia · tap for the
// Chinese meaning"), so it names the meaning language it is about. [written in][meaning language]
const MEANING_MISSING: Record<Lang, Record<Lang, string>> = {
  zh: { zh: "这个词暂无中文释义", id: "这个词暂无印尼语释义", en: "这个词暂无英文释义" },
  id: { zh: "Belum ada arti bahasa Mandarin", id: "Belum ada arti bahasa Indonesia", en: "Belum ada arti bahasa Inggris" },
  en: { zh: "No Chinese meaning yet", id: "No Indonesian meaning yet", en: "No English meaning yet" },
};
// [written in][language]
const LANG_NAME: Record<Lang, Record<Lang, string>> = { zh: { zh: "中文", id: "印尼语", en: "英语" }, id: { zh: "Mandarin", id: "Indonesia", en: "Inggris" }, en: { zh: "Chinese", id: "Indonesian", en: "English" } };
// [written in][meaning language], for the notes that say what a list carries
const MEANING_NAME: Record<Lang, Record<Lang, string>> = {
  zh: { zh: "中文释义", id: "印尼语释义", en: "英文释义" },
  id: { zh: "Arti Mandarin", id: "Arti Indonesia", en: "Arti Inggris" },
  en: { zh: "Chinese meanings", id: "Indonesian meanings", en: "English meanings" },
};

function browserTag(): string {
  // "in" is the legacy code some Android WebViews still report for Indonesian; a browser set to
  // Malay or to another language of Indonesia (jv-ID, su-ID, ms-MY) belongs to a reader of
  // Indonesian, not of Chinese, which is where every language outside our three used to land.
  // en-ID and zh-ID keep their own language: the region never outranks one of ours
  try {
    const raw = (navigator.language || "").toLowerCase(), tag = raw.slice(0, 2);
    if (tag === "in" || tag === "ms" || tag === "jv" || tag === "su") return "id";
    if (!isLang(tag) && /^[a-z]+-id(?![a-z])/.test(raw)) return "id";
    return tag;
  } catch { return ""; }
}
const isLang = (x: unknown): x is Lang => x === "zh" || x === "id" || x === "en";
// stands in while readings.json is still on its way, or after it failed: every field the
// reader renders is present, and the view shows its own waiting line instead of this text
const NO_READING: ReadingPiece = { id: "", lang: "en", title: "", author: "", era: "", genre: "", lines: [""], note: "" };
// a reading's genre and era as the interface language names them: readings.json writes them in
// each piece's own language, so an English interface listed 七言绝句 · 唐 and a Chinese one
// POETRY · 1609. Every value the file holds is here except bare years; one that is not (a new
// genre, a year) prints as written. Latin-script genres keep the file's capitals. [value][written in]
const READING_GENRE: Partial<Record<string, Record<Lang, string>>> = {
  "POETRY": { zh: "诗歌", id: "PUISI", en: "POETRY" },
  "SONNET": { zh: "十四行诗", id: "SONETA", en: "SONNET" },
  "ODE": { zh: "颂歌", id: "ODE", en: "ODE" },
  "PUISI": { zh: "诗歌", id: "PUISI", en: "POETRY" },
  "PANTUN": { zh: "班顿诗", id: "PANTUN", en: "PANTUN" },
  "GURINDAM": { zh: "格言诗", id: "GURINDAM", en: "GURINDAM" },
  "PROSA LIRIS": { zh: "抒情散文", id: "PROSA LIRIS", en: "LYRICAL PROSE" },
  "PROSA MODERN": { zh: "现代散文", id: "PROSA MODERN", en: "MODERN PROSE" },
  "五言绝句": { zh: "五言绝句", id: "KUATRIN LIMA AKSARA", en: "FIVE-CHARACTER QUATRAIN" },
  "七言绝句": { zh: "七言绝句", id: "KUATRIN TUJUH AKSARA", en: "SEVEN-CHARACTER QUATRAIN" },
  "五言律诗": { zh: "五言律诗", id: "SAJAK BERATURAN LIMA AKSARA", en: "FIVE-CHARACTER REGULATED VERSE" },
  "七言律诗": { zh: "七言律诗", id: "SAJAK BERATURAN TUJUH AKSARA", en: "SEVEN-CHARACTER REGULATED VERSE" },
  "五言古诗": { zh: "五言古诗", id: "SAJAK GAYA KUNO LIMA AKSARA", en: "FIVE-CHARACTER OLD-STYLE VERSE" },
  "乐府": { zh: "乐府", id: "PUISI YUEFU", en: "YUEFU POEM" },
  "乐府民歌": { zh: "乐府民歌", id: "LAGU RAKYAT YUEFU", en: "YUEFU FOLK SONG" },
  "词": { zh: "词", id: "CI (LIRIK LAGU)", en: "CI (SONG LYRIC)" },
};
const READING_ERA: Partial<Record<string, Record<Lang, string>>> = {
  "唐": { zh: "唐", id: "Tang", en: "Tang" },
  "宋": { zh: "宋", id: "Song", en: "Song" },
  "北宋": { zh: "北宋", id: "Song Utara", en: "Northern Song" },
  "1082年·北宋": { zh: "1082年·北宋", id: "Song Utara, 1082", en: "Northern Song, 1082" },
  "1084年·北宋": { zh: "1084年·北宋", id: "Song Utara, 1084", en: "Northern Song, 1084" },
  "约1100": { zh: "约1100", id: "sekitar 1100", en: "c. 1100" },
  "南北朝": { zh: "南北朝", id: "Dinasti Utara dan Selatan", en: "Northern and Southern Dynasties" },
  "清": { zh: "清", id: "Qing", en: "Qing" },
  "Tradisional": { zh: "传统", id: "Tradisional", en: "Traditional" },
  "1930-an": { zh: "1930年代", id: "1930-an", en: "1930s" },
};
// the lang attribute for text in one of our languages: a screen reader otherwise reads the
// Chinese word, the Indonesian meaning and the English reading in the interface language's voice
const htmlLang = (l: Lang) => l === "zh" ? "zh-CN" : l;
// a number as the interface language writes it: 19,518 words, 19.518 kata; 0.8×, 0,8×
const numText = (n: number, l: Lang) => n.toLocaleString(htmlLang(l));
/** A pronunciation line: since dropLangName took "普通话 · " off it, a Chinese one is pinyin only, and
 *  lang="zh-CN" had a Chinese voice read Latin letters as Mandarin; BCP 47 names pinyin itself. */
const pronLang = (l: Lang) => l === "zh" ? "zh-Latn-pinyin" : htmlLang(l);
// a reading note with a Chinese version: 88 of the 160 notes are written only in the piece's own
// language (English or Indonesian), and the Chinese interface used to print them as they are
const HAS_CJK = /[\u3400-\u9fff]/;
// A practice key is "<lang>:<headword>" for a dictionary entry and "<lang>:trio:<en>" for
// a topic word, so the Indonesian word air (water) and the topic word air → udara cannot
// share one ladder, one star and one 错词本 entry. The English headword is the stable half
// of a topic row — its glosses are corrected almost daily — so it stays the key.
const TRIO = "trio:";
const trioEn = (key: string) => key.startsWith(TRIO) ? key.slice(TRIO.length) : null;
// only one device at a time may move old keys, and only once per page
let migratingKeys = false;
// a 错词本 key is "<key>" or "<lang>:<key>": one with another prefix (a hand-edited backup)
// opened the word as wordValue(w, "fr"), blanked the page and saved learn "fr"
const validMistakeKey = (k: unknown): k is string => typeof k === "string" && k !== "" && k.length <= KEY_CHARS && (k.indexOf(":") < 0 || isLang(k.slice(0, k.indexOf(":"))));
// a stored "<lang>:<key>" under its word's current headword, as the rows of a list are shown (currentRows)
const currentKey = (k: string) => {
  const i = k.indexOf(":"); if (i < 0 || !isLang(k.slice(0, i))) return k;
  const lg = k.slice(0, i) as Lang, name = k.slice(i + 1), en = trioEn(name);
  return `${lg}:${en !== null ? TRIO + (EN_RENAME.get(en) ?? en) : dictRename(lg, name) ?? name}`;
};
// 错词本 keys 开始复习 retired because no dictionary resolves them: device-local, read by cloud.ts
// so a push drops them from the cloud copy too instead of bringing them back; a new miss lifts one
const RETIRED_KEY = "ketiklab-retired";
const readRetired = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(RETIRED_KEY) || "[]"); return Array.isArray(v) ? v.filter((k): k is string => typeof k === "string") : []; } catch { return []; } };
const writeRetired = (keys: string[]) => { try { if (keys.length) localStorage.setItem(RETIRED_KEY, JSON.stringify(keys.slice(0, 200))); else localStorage.removeItem(RETIRED_KEY); } catch { /* ignore */ } };
const retire = (keys: string[]) => writeRetired(Array.from(new Set([...keys, ...readRetired()])));
const unretire = (key: string) => { const r = readRetired(); if (r.includes(key)) writeRetired(r.filter(k => k !== key)); };
// Every view the sidebar or its account button opens, by the name ?view= gives it. member is not
// one: membership stays hidden, so /?view=member opens the learn view as any unknown name does
const VIEWS: readonly View[] = ["learn", "library", "mistakes", "articles", "plan", "stats", "settings", "account"];
const isView = (v: string | null): v is View => v !== null && (VIEWS as readonly string[]).includes(v);
// the view an address names: its ?view=, else the learn view (the bare address)
const viewOf = (search: string): View => { try { const v = new URLSearchParams(search).get("view"); return isView(v) ? v : "learn"; } catch { return "learn"; } };
// the address of a view: this one with only ?view= changed (dropped for learn). The path (a
// landing page's /id/), a campaign ?from= and the hash stay: a sign-in link's hash is cloud.ts's
// to tidy, and a dead link's is kept there on purpose, so that a reload retries the link
const viewHref = (v: View): string => {
  const p = new URLSearchParams(location.search);
  if (v === "learn") p.delete("view"); else p.set("view", v);
  const q = p.toString();
  return location.pathname + (q ? "?" + q : "") + location.hash;
};
// The generated landing pages link into the app with ?ui=<lang>, ?lib=<id> and
// ?view=articles. ?ui=, ?learn=, ?lib= and ?step= are read once here and dropped from the
// address bar, so a bookmark or a reload does not replay them; the values apply on the first
// render. ?view= is a view's own address (viewHref) and stays when it names one, so a reload
// or a bookmark reopens that view; /?view=library|mistakes|settings… used to land on the learn view.
const ENTRY: { ui: Lang | null; learn: Lang | null; chosen: boolean; lib: string | null; libLang: Lang | null; step: ZhStep | null; view: View } = (() => {
  try {
    const p = new URLSearchParams(location.search);
    const ui = p.get("ui"), learn = p.get("learn"), lib = p.get("lib"), view = p.get("view"), step = p.get("step");
    // only the keys read here leave the address bar; a campaign tag (?from=) and anything
    // else a link carries stays for whatever reads the URL, instead of the whole query going
    const consumed = ["ui", "learn", "lib", "step"].filter(k => p.has(k));
    // ...and a ?view= that opens no view of its own: an unknown name, or learn (the bare address)
    if (p.has("view") && (!isView(view) || view === "learn")) consumed.push("view");
    // replaced, never pushed: the entry the page loaded with is the landing view's, so the
    // first Back from it leaves the site
    if (consumed.length) {
      for (const k of consumed) p.delete(k);
      const rest = p.toString();
      history.replaceState(null, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    }
    // the landing pages /zh/ /id/ /en/ embed the app: opening one is opening the app in that
    // language, whatever the browser's locale says (a saved choice still wins, see the restore effect)
    const path = location.pathname.match(/^\/(zh|id|en)\/(index\.html)?$/)?.[1];
    const entryUi = isLang(ui) ? ui : isLang(path) ? path : null;
    // remembered on this device: the address no longer carries it, so a reload, the forward
    // button or the installed app's start page kept the link's language only once the dialog
    // was saved — closed instead, they came back in the browser's language
    // ...and only until the dialog is saved: once ketiklab-langs holds the learner's own
    // choice the saved interface language wins outright (initialUi reads it before ENTRY.ui,
    // and the restore effect sets it again), so a return visit through /?ui=en neither shows
    // English for a frame nor overwrites what the device remembers
    const chosen = (() => { try { return !!localStorage.getItem("ketiklab-langs"); } catch { return false; } })();
    if (entryUi && !chosen) try { localStorage.setItem("ketiklab-ui", entryUi); } catch { /* ignore */ }
    // the learning language a link named is remembered the same way: closed instead of
    // saved, the dialog left /?ui=zh&learn=id learning Chinese again on the next load
    if (isLang(learn) && !chosen) try { localStorage.setItem("ketiklab-learn", learn); } catch { /* ignore */ }
    // ?learn= and ?step= let one link open the language and the rung a post is about: a post
    // about typing pinyin landed its readers on the rung that has nothing to type, and every
    // visitor arrived set to learn Chinese whichever landing page they came from
    // the list a ?lib= link names tells its language before the manifest does: a cold /?lib=en-core
    // (the site's own links carry learn= since d198fd1, older shared or indexed ones do not) started
    // learning Chinese for the frames until the manifest answered, and that first render latched the
    // 78 kB pinyin map, which an English list never needs. Only the first render reads this; the
    // manifest handler still names the list's language and remembers it on the device as before
    const libLang: Lang | null = lib ? (/^zh-/.test(lib) ? "zh" : /^en-/.test(lib) ? "en" : lib === "indonesian" ? "id" : null) : null;
    return {
      ui: entryUi,
      learn: isLang(learn) ? learn : null,
      // a choice was saved before this page opened: it outranks what the link names
      chosen,
      lib,
      libLang,
      step: ZH_STEPS.some(st => st.id === step) ? step as ZhStep : null,
      view: isView(view) ? view : "learn",
    };
  } catch { return { ui: null, learn: null, chosen: false, lib: null, libLang: null, step: null, view: "learn" }; }
})();
// the browser's own bar (meta theme-color): the brand purple of index.html and the manifest in the light theme,
// the page's background (--bg) in the dark one, where a purple band used to sit over the near-black page
const THEME_COLOR = { light: "#7165eb", dark: "#111218" } as const;
// a phone has no "any key"; the veil and the status line say what the gesture really is
// Already installed? Then never ask. Chrome reports it through the display mode, iOS through
// its own flag, and an installed window opens with neither a tab nor an address bar.
const STANDALONE = (() => {
  try { return matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: minimal-ui)").matches || (navigator as { standalone?: boolean }).standalone === true; } catch { return false; }
})();
// iOS has no install prompt: Safari puts it behind Share → Add to Home Screen, which has to be
// described rather than offered. Chrome and Edge on iOS cannot install at all, so they are left out.
const IOS_SAFARI = (() => {
  try {
    const ua = navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  } catch { return false; }
})();
// the interface language before any choice: the link's, else the one a link opened earlier, else the browser's when it is one of ours
const rememberedUi = (): Lang | null => { try { const u = localStorage.getItem("ketiklab-ui"); return isLang(u) ? u : null; } catch { return null; } };
// the choice saved in the dialog comes first, as the restore effect will decide a frame later: read only
// there, the loading screen, <html lang> and the title spent the first frame in the link's or the browser's language
const savedUi = (): Lang | null => { try { const s = localStorage.getItem("ketiklab-langs"); return s ? readLangs(s).ui : null; } catch { return null; } };
const initialUi = (): Lang => savedUi() ?? ENTRY.ui ?? rememberedUi() ?? (isLang(browserTag()) ? browserTag() as Lang : "zh");
// the learning language before any choice: the link's, else the one a link opened earlier (a saved ketiklab-langs still wins in the restore effect)
const rememberedLearn = (): Lang | null => { try { const u = localStorage.getItem("ketiklab-learn"); return isLang(u) ? u : null; } catch { return null; } };
// the learning language a saved choice names, read before the first render: starting on zh and
// correcting in an effect showed a Chinese card to an Indonesian learner for a frame — and
// fetched the 78 kB Chinese pinyin map they never needed
const savedLearn = (): Lang | null => { try { const sv = localStorage.getItem("ketiklab-langs"); return sv ? readLangs(sv).learn : null; } catch { return null; } };
// the document's own title and language as served (index.html is Chinese; /en/ and /id/ carry
// their SEO titles), read before any effect rewrites them
const PAGE_TITLE = document.title;
const PAGE_LANG: Lang = (() => { const l = document.documentElement.lang.slice(0, 2); return isLang(l) ? l as Lang : "zh"; })();
// The meaning language nobody chose: the interface language when it differs from the
// learning language, else a different zh/id/en browser locale, else none — a Chinese
// interface for learning Chinese says nothing about which other language the learner reads.
function defaultDef(ui: Lang, learn: Lang, browserLang: string): Lang | null {
  if (ui !== learn) return ui;
  return (browserLang === "zh" || browserLang === "id" || browserLang === "en") && browserLang !== learn ? browserLang : null;
}
// defByLearn holds explicit choices only; def mirrors the one for learn for older tabs
function writeLangs(ui: Lang, learn: Lang, defByLearn: MeaningPrefs) {
  try { localStorage.setItem("ketiklab-langs", JSON.stringify({ ui, learn, def: defByLearn[learn], defByLearn, v: 2 })); } catch { /* ignore */ }
}
// what a stored ketiklab-langs value says (throws on a value that is not JSON, or is JSON but not an
// object: "null" or "[]" used to be read as zh/zh in silence); v2 marks the current shape
function readLangs(saved: string): { ui: Lang; learn: Lang; byLearn: MeaningPrefs; v2: boolean } {
  const v = JSON.parse(saved);
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("ketiklab-langs is not an object");
  const ui: Lang = isLang(v?.ui) ? v.ui : "zh";
  const learn: Lang = isLang(v?.learn) ? v.learn : "zh";
  const byLearn: MeaningPrefs = {};
  if (v?.v === 2) {
    const raw: unknown = v.defByLearn;
    if (raw && typeof raw === "object") for (const l of LANGS) { const m: unknown = (raw as Record<string, unknown>)[l]; if (m === "none") byLearn[l] = "none"; else if (isLang(m) && m !== l) byLearn[l] = m; }
  } else if (isLang(v?.def) && v.def !== learn && v.def !== (learn === "en" ? "zh" : "en")) {
    // before v2 an untouched def was saved as learn en → zh, otherwise en (the dialog started
    // on English); only a def other than that was the learner's choice, the rest now follows defaultDef
    byLearn[learn] = v.def;
  }
  return { ui, learn, byLearn, v2: v?.v === 2 };
}
function cleanGlosses(g: Partial<Record<Lang, string>>, learn: Lang): Partial<Record<Lang, string>> {
  const out: Partial<Record<Lang, string>> = {};
  for (const l of LANGS) { const s = g[l]?.trim(); if (l !== learn && s) out[l] = s; }
  return out;
}
/** A list's rows by headword, indexed once per file. */
const rowIndex = new WeakMap<DictEntry[], Map<string, DictEntry>>();
function rowsByName(data: DictEntry[]): Map<string, DictEntry> {
  let m = rowIndex.get(data);
  if (!m) { m = new Map(data.map(e => [e.name, e])); rowIndex.set(data, m); }
  return m;
}
/** The pronunciation line a dictionary row carries, on its card and in a star of it. */
const dictSub = (d: DictInfo, e: DictEntry) => d.lang === "zh"
  ? (e.usphone ? `普通话 · ${e.usphone}` : "普通话")
  : e.usphone ? `American English · /${e.usphone}/` : (d.lang === "id" ? "Bahasa Indonesia" : "American English");
// trans is English in a zh dictionary and Chinese in the others; the Indonesian one has its English in entrans
function dictGlosses(d: DictInfo, e: DictEntry): Partial<Record<Lang, string>> {
  const tr = e.trans.join(d.lang === "zh" ? "; " : "；"), idt = (e.idtrans || []).join("; "), en = (e.entrans || []).join("; ");
  return cleanGlosses(d.lang === "zh" ? { en: tr, id: idt } : { zh: tr, id: idt, en }, d.lang);
}

function wordValue(word: Word, language: Lang) {
  return language === "zh" ? word.zh.split("；")[0] : word[language];
}
// "full (after eating)": the gloss in brackets after an English or Indonesian topic word tells the library
// entries apart, but it is not part of what is typed or read aloud (trioItem moves it next to the pronunciation)
const TRAILING_GLOSS = /\s*\(([^)]*)\)\s*$/;
const trioGlosses = (w: Word, lg: Lang) => cleanGlosses({ zh: w.zh, id: w.id, en: w.en }, lg);

// The language name that opens every stored pronunciation line ("普通话 · nǐ hǎo",
// "Bahasa Indonesia · li·a·bi·li·tas") is dropped when the line is shown: a learner who
// chose the language knows which one it is. The stored form keeps it — favourites carry it
// and the pinyin readers parse it (pinyinOf).
// a voice's language code as BCP 47 writes it: some systems join it with "_", list Indonesian as "in" (its code
// before 1989), Mandarin as "cmn", or a language by its three letters
const VOICE_CODES: Record<string, Lang> = { in: "id", ind: "id", cmn: "zh", zho: "zh", chi: "zh", eng: "en" };
const voiceCode = (code: string) => { const [first, ...rest] = code.toLowerCase().replace(/_/g, "-").split("-"); return [VOICE_CODES[first] || first, ...rest].join("-"); };
// the voices that can read a locale: the exact one first (the first voice of the bare language could be zh-TW or
// en-GB on a device that ships both, and Mandarin then came out in a Taiwanese voice and the American headword in a
// British one), then the language's others. A Hong Kong voice reads Cantonese, so it is none for Mandarin.
// []: this device cannot read the language. undefined: its list is empty (still loading, or a browser that never fills it)
const voicesFor = (locale: string): SpeechSynthesisVoice[] | undefined => {
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return [];
  const all = window.speechSynthesis.getVoices();
  if (!all.length) return undefined;
  const wanted = voiceCode(locale), bare = wanted.split("-")[0];
  const own = all.filter(v => { const code = voiceCode(v.lang); return code.split("-")[0] === bare && !(bare === "zh" && /-(hk|mo|yue)\b/.test(code)); });
  return [...own.filter(v => voiceCode(v.lang) === wanted), ...own.filter(v => voiceCode(v.lang) !== wanted)];
};
// what a voice answers when it cannot read: an online voice whose server is out of reach, one removed since
const VOICE_FAILED = new Set(["language-unavailable", "voice-unavailable", "synthesis-unavailable", "synthesis-failed", "network"]);
const failedVoices = new Set<string>();

// a value made again only when something it is made of changes: useMemo for the code after the loading screens'
// return, where no hook may stand
function remade<T>(ref: { current: { deps: unknown[]; value: T } | null }, deps: unknown[], make: () => T): T {
  const was = ref.current;
  if (was && was.deps.length === deps.length && deps.every((d, i) => d === was.deps[i])) return was.value;
  const value = make();
  ref.current = { deps, value };
  return value;
}

const LANG_NAME_PREFIX = /^(普通话|Bahasa Indonesia|American English)(?: · |$)/;
const dropLangName = (s: string) => s.replace(LANG_NAME_PREFIX, "");

// the label names the language being learned, in its own language; the call to action
// when no transcription exists is written in the interface language
function pronunciation(word: Word, language: Lang, ui: Lang) {
  const hear = TX("点击播放标准发音", "ketuk untuk mendengar", "tap to hear pronunciation", ui);
  if (language === "zh") return word.pinyin ? `普通话 · ${word.pinyin}` : `普通话 · ${hear}`;
  if (language === "id") return word.idSyllables ? `Bahasa Indonesia · ${word.idSyllables}` : `Bahasa Indonesia · ${hear}`;
  return word.phonetic ? `American English · ${word.phonetic}` : `American English · ${hear}`;
}

// the icons, and the ◎ of the review banner, are drawn as lang="en" whatever the interface language: under
// zh-CN the browser takes a symbol from a Chinese font first, and on Windows that ◎ (Microsoft YaHei) is
// about half the size of the icons beside it. The other two interfaces never had it
const NAV: { id: Exclude<View, "account">; icon: string }[] = [
  { id: "learn", icon: "⌨\uFE0E" }, { id: "library", icon: "▤" }, { id: "mistakes", icon: "◎" },
  { id: "articles", icon: "¶" }, { id: "plan", icon: "✓" }, { id: "stats", icon: "↗" }, { id: "settings", icon: "⚙" },
];

const EMPTY_STATS: SrsStats = { due: 0, learning: 0, mastered: 0, total: 0 };
// the weekday initials under the 7-day bars and the plan, Sunday first, in the interface language
const DAY_LETTERS: Record<Lang, string> = { zh: "日一二三四五六", id: "MSSRKJS", en: "SMTWTFS" };
// 每日目标 on the plan's goal card: words a day, 20 unless the learner picks another (dailyGoal)
type DailyGoal = 10 | 20 | 40;
// 字号 on the settings page: the factor each stored size draws the practice card's text at
type FontSize = "s" | "m" | "l";
const FONT_SCALE: Record<FontSize, number> = { s: 0.85, m: 1, l: 1.2 };
// 语速 on the settings page: the rate speak() reads every word and reading at (0.8, the rate all had before, is the default)
type SpeechRate = 0.6 | 0.8 | 1;
// the smallest a word too long for the card is drawn, against its base size (see fitScale)
const MIN_FIT_SCALE = 0.6;
const CATEGORIES: WordFilter[] = ["all", "daily", "business", "indonesia", "study"];
// the library grids draw this many cards at first, and 显示更多 adds as many again (see libShown)
const LIB_CHUNK = 120;
// What a backup file may carry: the synced progress plus this device's own
// preferences. Never the Supabase session, the referrer code or the sync uid —
// a hand-made "backup" would otherwise sign the importer into someone else's account.
// Nor the account's reset mark (EPOCH_KEY): an old file's mark put back on the device made what it
// imported "from before the reset", and the next sync dropped it.
const BACKUP_KEYS = new Set([...SYNCED_KEYS.filter(k => k !== EPOCH_KEY), "ketiklab-category", "ketiklab-zh-step", "ketiklab-dark", "ketiklab-sound", "ketiklab-sound-profile", "ketiklab-font-scale", "ketiklab-autospeak", "ketiklab-goal", "ketiklab-speech-rate"]);
// the backup's progress keys, merged into this device's on import rather than written over it
const IMPORT_MERGED = ["ketiklab-state", "ketiklab-days", "ketiklab-fav", FAV_OFF_KEY];

// The single definition of what the learn view practises. The zh steps are a
// difficulty ladder: 认读 admits level 1, 打拼音 2, 选汉字 3, 输入法 everything.
// Navigation helpers resolve indexes against this same list, so a word opened
// from the library lands on itself rather than on whatever sits at that offset.
// Two English headwords can share the best word in the language being practised —
// pollution and contamination are both 污染, course and curriculum both 课程. The data keeps
// the right word on both rows (a gloss is not made worse to keep it unique); the list a
// learner types through holds that word once, so the same card never comes round twice.
// A row with no value in this language is dropped too: it was kept, and at 输入法 (the one rung
// that does not go through the pinyin map) showed a blank card that only ENTER could leave,
// writing a lapse and a 错词本 entry for a word that does not exist.
function practisedOnce(list: Word[], lang: Lang) {
  const seen = new Set<string>();
  return list.filter(w => { const v = wordValue(w, lang); if (!v || seen.has(v)) return false; seen.add(v); return true; });
}

function buildLadder(all: Word[], zhMap: Record<string, string>, lang: Lang, step: ZhStep, cat: WordFilter) {
  const inCat0 = practisedOnce(cat === "all" ? all : all.filter(item => item.category === cat), lang);
  // a category with nothing practisable (hand-edited rows without a value) widens to the whole list
  const inCatAll = inCat0.length ? inCat0 : practisedOnce(all, lang);
  if (lang !== "zh" || step === "hanzi") return { list: inCatAll, broad: !inCat0.length };
  const cap = zhMaxLevel(step);
  const byLevel = (a: Word, b: Word) => zhLevel(zhMap, a.zh.split("；")[0]) - zhLevel(zhMap, b.zh.split("；")[0]);
  const inCat = inCatAll.filter(w => zhLevel(zhMap, w.zh.split("；")[0]) <= cap);
  if (inCat.length >= 20) return { list: inCat.slice().sort(byLevel), broad: false };
  const wide = practisedOnce(all, lang).filter(w => zhLevel(zhMap, w.zh.split("；")[0]) <= cap);
  if (wide.length < 20) return { list: inCatAll, broad: false };
  return { list: wide.slice().sort(byLevel), broad: true };
}

// A chapter position belongs to a rung: 商务工作 holds 53 words at 认读 and 590 at
// 输入法, so "第 3 章" is not the same 20 words in both.
// the reader's texts and a keyboard: ’ ‘ ʼ → ', “ ” → ", – — → -
const foldTypography = (s: string) => s.replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, "-");
// an input method in its full-width mode types ｓａｉｄ for said and U+3000 for a space: on an English or
// Indonesian word that is the learner's own typing, folded to ASCII (FF01–FF5E less 0xFEE0) before it is graded
const foldWidth = (s: string) => s.replace(/[\uFF01-\uFF5E]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\u3000/g, " ");
// what is left after that fold that only an input method writes: CJK punctuation, kana, hanzi, hangul
const IME_TEXT = /[\u3001-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/;
const IME_TEXT_ALL = new RegExp(IME_TEXT.source, "g");
// the reader's lines also carry a poet's accent (sunnèd, wreathèd) that no US or Indonesian
// keyboard types: the grave is folded away on both sides, one precomposed letter to one plain
// letter, so the letter colouring stays aligned. Headwords have no accents and keep foldTypography.
const foldReading = (s: string) => foldTypography(s).normalize("NFD").replace(/[\u0300-\u036F]/g, "");
// stored values are shape-checked: a hand-edited backup that put "{}" here would otherwise
// throw at favorites.some(...) on every load until site data is cleared. Every field the card
// renders as text must be text: an object in sub/meaning/example/def (a hand-edited backup, a
// cloud blob) reached JSX and white-screened every load, since ketiklab-source="fav" is
// persisted and main.tsx has no error boundary — and dict/dictId, which the library grid prints
// on a dictionary favourite, left the library dead until site data was cleared. One row per key:
// the same favourite twice in a row (a hand-edited backup) does not remount the 打拼音 rung, whose
// box then stayed full and dead to every key but ENTER
function cleanFavorites(f: unknown): PracticeItem[] {
  // and no body field longer than a card can hold, no key longer than KEY_CHARS, glosses keyed by our
  // languages alone, and the list as a whole within FAV_BYTES (cloud.ts merges with the same bounds,
  // measured on the rows as stored, before the defaults below are filled in)
  const str = (v: unknown) => v === undefined || typeof v === "string" && v.length <= 2000;
  // one row per lang:key through a Set, not findIndex over the whole list: 50 000 rows (a hand-made backup or
  // a cloud row) took 40 s on every load; and never more rows than stars can make (toggleFav caps at 500)
  const seen = new Set<string>();
  return Array.isArray(f) ? withinBytes(f.filter((x: unknown) => { const p = x as PracticeItem; return !!x && typeof x === "object" && typeof p.key === "string" && p.key.length <= KEY_CHARS && typeof p.text === "string" && p.text.trim() !== "" && p.text.length <= 200 && isLang(p.lang) && str(p.sub) && str(p.meaning) && str(p.example) && str(p.def) && str(p.voice) && str(p.dict) && str(p.dictId) && (p.glosses === undefined || (!!p.glosses && typeof p.glosses === "object" && Object.entries(p.glosses).every(([l, v]) => isLang(l) && typeof v === "string" && v.length <= 2000))); }), FAV_BYTES, starBytes).map(p => storedStar(p as PracticeItem)).filter(p => { const id = `${p.lang}:${p.key}`; if (seen.has(id)) return false; seen.add(id); return true; }).slice(0, 500) : [];
}
// a count read from storage: 1e999 in a hand-edited backup parses to Infinity, which the statistics
// page printed and the persisting effect wrote back as null, so the next load read 0
// and a negative one (a hand-edited backup or a cloud row written before count() clamped it)
// was printed as "-3" and "-150% Accuracy", then persisted and pushed: read exactly as
// cloud.ts count() reads it — above zero as it is, else 0 — so that the device's copy and the
// cloud's canonical form agree (a day kept at 0 here and dropped there would show 云端有更多 for good)
const finiteCount = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
function cleanDayCounts(dc: unknown): Record<string, number> {
  const clean: Record<string, number> = {};
  // a day is a YYYY-MM-DD key (todayStr), the newest DAYS_MAX of them — the bound the cloud merge applies
  if (dc && typeof dc === "object" && !Array.isArray(dc)) for (const k of Object.keys(dc).filter(k => DAY_KEY.test(k)).sort().slice(-DAYS_MAX)) { const n = dc[k as keyof typeof dc]; if (typeof n === "number" && Number.isFinite(n)) clean[k] = n > 0 ? n : 0; }
  return clean;
}
const trioChapterKey = (cat: WordFilter, lang: Lang, step: ZhStep) =>
  `trio:${cat}${lang === "zh" && step !== "hanzi" ? ":" + step : ""}`;

export default function Home() {
  const [words, setWords] = useState<Word[]>([]);
  const [readings, setReadings] = useState<ReadingPiece[]>([]);
  const [dataError, setDataError] = useState(false);
  // words this chapter put on tomorrow's list, counted from the rows the SRS actually wrote:
  // 认读 schedules nothing, a word answered before it was due keeps the date it had, and a
  // word further up the ladder comes back in days, not tomorrow
  const [chTomorrow, setChTomorrow] = useState(0);
  // readings.json has its own fate now: the practice card does not wait for it, and its
  // failure costs the reading view, not the app
  const [readingsError, setReadingsError] = useState(false);
  // The home screen is the only way back for a visitor who arrived by typing the address —
  // Xiaohongshu carries no links, so there is no tab to reopen and nothing in history to find.
  // Chrome hands us the prompt; it is kept until the learner has finished something, and the
  // offer is made once on the card that says they did.
  const installEvent = useRef<{ prompt: () => void } | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [installDone, setInstallDone] = useState(false);
  const [dicts, setDicts] = useState<DictInfo[]>([]);
  const [dictsError, setDictsError] = useState(false);
  const [source, setSource] = useState<string>("trio");
  const [dictWords, setDictWords] = useState<DictEntry[] | null>(null);
  const [soundProfile, setSoundProfileState] = useState<SoundProfile>("soft");
  const [wrongFlash, setWrongFlash] = useState(false);
  const [loopTimes, setLoopTimes] = useState(1);
  const [loopIx, setLoopIx] = useState(0);
  // read at mount, not after it: the persist effect's first run used to write "[]" over the
  // saved list for the ~20 ms before the restore, and another tab took that for an emptied list
  const [favorites, setFavorites] = useState<PracticeItem[]>(() => {
    try { return cleanFavorites(JSON.parse(localStorage.getItem("ketiklab-fav") || "[]")); } catch { return []; }
  });
  const [globalSearch, setGlobalSearch] = useState(false);
  const [allDicts, setAllDicts] = useState<Record<string, DictEntry[]>>({});
  const [globalLoading, setGlobalLoading] = useState(false);
  // ids whose file did not arrive on the last 🌐 load; they stay out of allDicts
  // so the next load tries them again instead of searching an empty list
  const [globalFailed, setGlobalFailed] = useState<string[]>([]);
  // a library card whose file could not be fetched (offline, 5xx): named in a banner with a retry
  const [dictLoadError, setDictLoadError] = useState<DictInfo | null>(null);
  // a ?lib= id the manifest does not list (a retired list, a mistyped link): named instead of ignored
  // the list that could not be opened: `saved` when it is the one remembered from the last
  // visit (gone from the manifest), else the one a ?lib= link named
  const [linkedMissing, setLinkedMissing] = useState<{ id: string; saved: boolean } | null>(null);
  const [chapter, setChapter] = useState(0);
  const [chapterFinished, setChapterFinished] = useState(false);
  // the chapter the finish card is for: read from chapterSafe, the card of a favourites chapter
  // that lost its last word (unstarred in the done window or in another tab) said "Chapter 1"
  const [finishedChapter, setFinishedChapter] = useState(0);
  const [chDone, setChDone] = useState(0);
  // the chapter's words left with ENTER (or 跳过这个词): missed, in chWrongKeys, but not done — a
  // skip is no answer, and today's count (bumpToday) leaves it out too. Counted in chDone, the card
  // claimed "20 个词" over a day that had 19 of them
  const [chSkipped, setChSkipped] = useState(0);
  const [chWrongKeys, setChWrongKeys] = useState<string[]>([]);
  const [chElapsed, setChElapsed] = useState(0);
  const [wrongCountWord, setWrongCountWord] = useState(0);
  const [dictation, setDictation] = useState<"off" | "all" | "vowel" | "random">("off");
  // the chapter 默写本章 put under dictation (its list key, chapter and learning language): that dictation is
  // the chapter's own and goes back to 关 when the learner leaves those words. null when there is none, or
  // when the learner picked the dictation in the mode row, which makes it theirs for the session
  const dictationScope = useRef<{ key: string; chapter: number; lang: Lang } | null>(null);
  // `key`: the list being opened. The same list picked again keeps it (its chapter starts over, as 重练本章
  // starts it). Refs and a state setter only, so the storage listener, mounted once, can call it too
  const endChapterDictation = (key?: string) => { if (!dictationScope.current || key === dictationScope.current.key) return; dictationScope.current = null; setDictation("off"); };
  // "strict": a wrong key rolls the word back. "soft": wrong letters stay on screen
  // and BACKSPACE fixes them, which beginners need far more than the discipline.
  // read at mount, as the favourites and the counts are (018091c): restored by the mount effect,
  // the persist effect's first run wrote "strict" over a saved "soft" for the ~15 ms before, and
  // the key is synced, so a push in that moment carried the default
  const [inputMode, setInputMode] = useState<"strict" | "soft">(() => { try { return localStorage.getItem("ketiklab-input") === "soft" ? "soft" : "strict"; } catch { return "strict"; } });
  // No accounts yet, so the sidebar profile is whatever name this browser saved.
  // read before the first paint, as the counts are: restored in an effect, every load wrote "" over the stored name first,
  // another open tab took that "" for a rename and wrote it back, and the next push carried the blank to the account
  const [profileName, setProfileName] = useState(() => { try { return localStorage.getItem("ketiklab-name") || ""; } catch { return ""; } });
  const [reveal, setReveal] = useState(false);
  // a tap on the hidden-meaning placeholder shows the meaning for the rest of this word
  const [meaningPeek, setMeaningPeek] = useState(false);
  // read at mount, as the favourites are: the persist effects' first run wrote {} and
  // {correct:0, attempts:0, mistakes:[]} over the saved values for the ~10 ms before the
  // restore effects put them back, and another tab showed the zeros for that moment
  const [dayCounts, setDayCounts] = useState<Record<string, number>>(() => {
    try { return cleanDayCounts(JSON.parse(localStorage.getItem("ketiklab-days") || "{}")); } catch { return {}; }
  });

  // the view on screen: opened with setView below, restored from the address by Back and Forward
  const [view, setViewState] = useState<View>(ENTRY.view);
  // Each view is a history entry: opening one pushes its address (/?view=library; the learn view is
  // the bare address), so Back returns to the view before it instead of leaving the site, and the
  // installed app's back gesture no longer closes the app from a sub-page. Only a view moves the
  // history: a dialog, a list picked or a practice run never does, and opening the view already
  // on screen adds nothing. replace: a view the landing itself asks for (the account panel a
  // sign-in link opens) takes over the entry the page loaded with, as ENTRY's own address does,
  // so the first Back from it still leaves the site
  const setView = useCallback((next: View, replace = false) => {
    try {
      if (viewOf(location.search) !== next) {
        if (replace) history.replaceState(null, "", viewHref(next));
        else history.pushState(null, "", viewHref(next));
      }
    } catch { /* ignore */ }
    setViewState(next);
  }, []);
  // Back and Forward: the entry's address names its view. Read from the query, not from the
  // entry's state object, which cloud.ts's replaceState of a sign-in hash drops
  useEffect(() => {
    const onPop = () => setViewState(viewOf(location.search));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const [lang, setLang] = useState<Lang>(savedLearn() ?? ENTRY.learn ?? ENTRY.libLang ?? rememberedLearn() ?? "zh");
  // for the storage listener, which is registered once
  const langRef = useRef(lang); langRef.current = lang;
  const sourceRef = useRef(source); sourceRef.current = source;
  const dictsRef = useRef(dicts); dictsRef.current = dicts;
  const dictLoadErrorRef = useRef(dictLoadError); dictLoadErrorRef.current = dictLoadError;
  // a learning language picked in this session (here, in the dialog or in another tab): the
  // saved dictionary still on its way must not open under a language it is not for
  const langPicked = useRef(false);
  // the topic words change list with the learning language under one chapter key, so their
  // run starts over; a dictionary is the same list in every language and keeps its chapter,
  // and so are the favourites (favItems holds every starred word whatever the language is):
  // they used to be reset with the topic words, and changing the language mid-chapter put the
  // card back on word 1 and wrote that place
  const sharesChapterKey = (src: string) => src === "trio";
  // the dialog was saved with its learning row untouched while a ?lib= link's list had not yet
  // named the language the row should have shown: the manifest handler lets the link name it
  const linkedLearnPending = useRef(false);
  const viewRef = useRef(view); viewRef.current = view;
  const reviewRef = useRef<string[] | null>(null); // the listener keeps a review session in place, as changeLanguage does
  const [uiLang, setUiLang] = useState<Lang>(initialUi);
  // the tab, the history entries and the installed app's window carry the title too. A
  // landing page (/en/, /id/) ships its own title in its language: kept while the interface
  // stays in that language, or the tab, history and a rendering crawler lost it on mount
  useEffect(() => {
    document.documentElement.lang = uiLang === "zh" ? "zh-CN" : uiLang;
    document.title = uiLang === PAGE_LANG ? PAGE_TITLE : TX("KetikLab — 打字背单词：学中文、印尼语或英语", "KetikLab — Latihan mengetik: Mandarin, Inggris, atau Indonesia", "KetikLab — Typing practice: Chinese, Indonesian or English", uiLang);
  }, [uiLang]);
  // the meaning language the learner chose per learning language; a missing entry follows defaultDef
  const [defByLearn, setDefByLearn] = useState<MeaningPrefs>({});
  const [extraMeanings, setExtraMeanings] = useState<ExtraMeanings>(() => {
    try { const v = localStorage.getItem("ketiklab-extra-meanings"); return v === "def" || v === "all" ? v : "none"; } catch { return "none"; }
  });
  const [meaningVisibility, setMeaningVisibility] = useState<"shown" | "hidden">(() => {
    try { return localStorage.getItem("ketiklab-meaning-visibility") === "hidden" ? "hidden" : "shown"; } catch { return "shown"; }
  });
  const [hidePron, setHidePron] = useState(() => { try { return localStorage.getItem("ketiklab-hide-pron") === "1"; } catch { return false; } });
  // 字号: the word, the pronunciation and the meaning on the practice card (the Chinese ladder's hanzi,
  // pinyin and meaning, and the reader's target line with its translation) drawn smaller or larger by
  // one factor, --font-scale on .app, so the card keeps its 5.3 : 2.2 : 1.7 scale and the chrome its
  // size. This device's choice, kept in a backup but not synced: "s" or "l", standard is no key at all
  const [fontSize, setFontSize] = useState<FontSize>(() => { try { const v = localStorage.getItem("ketiklab-font-scale"); return v === "s" || v === "l" ? v : "m"; } catch { return "m"; } });
  const fontScale = FONT_SCALE[fontSize];
  // 自动朗读: each word is read aloud as it comes up (the next one after a pass, the first letter of
  // one not yet read, a pass on the Chinese ladder). Off, only the learner's own ▶, CTRL+J (or Ctrl/Cmd+Space),
  // a tap on the pinyin, the held-speech TAB or eye, 测试发音 and the reader's ▶ speak. "0" when off, no key when on
  const [autoSpeak, setAutoSpeak] = useState(() => { try { return localStorage.getItem("ketiklab-autospeak") !== "0"; } catch { return true; } });
  // 语速: every read-aloud goes through speak(), which reads the rate from the ref (a speak() held by a listener
  // from an earlier render, or the sample pickSpeechRate plays before the next render, still gets the choice in
  // force). 0.8 is no key at all, "0.6" or "1" otherwise, and anything else reads as 0.8; this device's choice
  // (speech engines differ per device), kept in a backup but not synced, and left as it is by 重置进度, as the other device settings are
  const [speechRate, setSpeechRate] = useState<SpeechRate>(() => { try { const v = localStorage.getItem("ketiklab-speech-rate"); return v === "0.6" ? 0.6 : v === "1" ? 1 : 0.8; } catch { return 0.8; } });
  const speechRateRef = useRef(speechRate);
  // 每日目标: the words a day the sidebar bar, the plan's ring and week and the finish card count
  // towards. The streak is not this: it stays a run of days with at least one word. Stored as "10" or
  // "40", the 20 everyone had before as no key at all; a backup carries it, sync does not
  const [dailyGoal, setDailyGoal] = useState<DailyGoal>(() => { try { const v = localStorage.getItem("ketiklab-goal"); return v === "10" ? 10 : v === "40" ? 40 : 20; } catch { return 20; } });
  const [showLangSetup, setShowLangSetup] = useState(false);
  // 本章词表: the chapter's words with their reading and meaning, to look over before typing them —
  // read-only, in a drawer beside the card (a sheet above the tab bar on a phone). Its ☰ sits in the
  // chapter row; the ☰ and the list's ✕ are held for the focus, the rows to show the current word
  const [chapterListOpen, setChapterListOpen] = useState(false);
  const chapterListOpener = useRef<HTMLButtonElement>(null);
  const chapterListClose = useRef<HTMLButtonElement>(null);
  const chapterListRows = useRef<HTMLOListElement>(null);
  // read before the first render, so a saved theme never paints the other one first. With none saved
  // (a first visit) the theme is the system's, and follows it, until the learner picks one with ☾ / ☀
  const [savedDark, setSavedDark] = useState<boolean | null>(() => { try { const v = localStorage.getItem("ketiklab-dark"); return v === "1" ? true : v === "0" ? false : null; } catch { return null; } });
  const [systemDark, setSystemDark] = useState(() => typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const dark = savedDark ?? systemDark;
  const [running, setRunning] = useState(false);
  const [typingFocus, setTypingFocus] = useState(false);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [savedState] = useState(() => {
    try { const v: unknown = JSON.parse(localStorage.getItem("ketiklab-state") || "null"); return v && typeof v === "object" ? v as { correct?: unknown; attempts?: unknown; mistakes?: unknown } : null; } catch { return null; }
  });
  const [correct, setCorrect] = useState(() => finiteCount(savedState?.correct));
  const [attempts, setAttempts] = useState(() => finiteCount(savedState?.attempts));
  const [seconds, setSeconds] = useState(0);
  const [search, setSearch] = useState("");
  // how many library cards are drawn, and for which grid: the key names the list, category,
  // learning language and search the count was grown on, and any other starts at LIB_CHUNK again
  const [libShown, setLibShown] = useState<{ key: string; n: number }>({ key: "", n: LIB_CHUNK });
  const [category, setCategory] = useState<WordFilter>(() => {
    // 日常生活 is where a first visit should start — 你好, 谢谢, 请 — not 商务工作, which opens on
    // 实现 and 自信. It is also the roomiest list on every rung of the Chinese ladder.
    try { const c = localStorage.getItem("ketiklab-category") || ""; return (CATEGORIES as string[]).includes(c) ? c as WordFilter : "daily"; } catch { return "daily"; }
  });
  const [mistakes, setMistakes] = useState<string[]>(() => Array.isArray(savedState?.mistakes) ? savedState.mistakes.filter(validMistakeKey).slice(0, 30) : []);
  const [readingLang, setReadingLang] = useState<ReadingLang>("all");
  const [openReadingGroup, setOpenReadingGroup] = useState<string | null>(null);
  const [readingId, setReadingId] = useState("");
  const [readingLine, setReadingLine] = useState(0);
  const [readingTyped, setReadingTyped] = useState("");
  // an IME's pre-edit text (the pinyin before a character is chosen) is part of the textarea's value
  // and used to be graded as typed letters, so the whole line went red while the learner was still
  // choosing characters: while a composition is open only the text committed before it is graded.
  // The value itself is still stored as typed, since a controlled textarea reset mid-composition
  // cancels the IME; the ref is what the event handlers read, the state is what the render reads
  const [readingComposing, setReadingComposing] = useState(false);
  const readingComposingRef = useRef(false);
  const readingCompBase = useRef(0);
  const [readingSeconds, setReadingSeconds] = useState(0);
  const [readingActive, setReadingActive] = useState(false);
  const [readingDone, setReadingDone] = useState(false);
  const [speakingWord, setSpeakingWord] = useState<string | null>(null);
  const [srs, setSrs] = useState<SrsStats>(EMPTY_STATS);
  const [reviewKeys, setReviewKeys] = useState<string[] | null>(null);
  reviewRef.current = reviewKeys;
  // 320–330 px: the English "Chapter 1 / 31" cannot share the session row with the timer
  // and two 40 px buttons, so the option says "Ch." there (the select shrinks instead of the timer)
  // the category bar scrolls sideways on a phone: when the library opens or the category changes
  // the current tab is brought into view with 24px to spare (学习与政策 sat 280 px past the right
  // edge on every visit; centring it instead scrolled 全部分类 out of sight under a bar that gave
  // no sign of being scrollable), and the bar fades the edge that hides more tabs
  const categoryTabs = useRef<HTMLDivElement>(null);
  const fadeCategoryTabs = useCallback(() => {
    const bar = categoryTabs.current;
    if (!bar) return;
    bar.classList.toggle("fade-l", bar.scrollLeft > 1);
    bar.classList.toggle("fade-r", bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 1);
  }, []);
  useEffect(() => {
    if (view !== "library") return;
    const bar = categoryTabs.current, cur = bar?.querySelector<HTMLElement>("button.active");
    if (!bar) return;
    if (cur && bar.scrollWidth > bar.clientWidth) {
      const left = cur.offsetLeft - bar.offsetLeft, right = left + cur.offsetWidth, margin = 24;
      if (left - margin < bar.scrollLeft) bar.scrollLeft = Math.max(0, left - margin);
      else if (right + margin > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = right + margin - bar.clientWidth;
    }
    fadeCategoryTabs();
    window.addEventListener("resize", fadeCategoryTabs);
    return () => window.removeEventListener("resize", fadeCategoryTabs);
  // words.length > 0: a ?view=library landing runs this behind the loading screen, with no tab bar yet
  }, [view, category, source, fadeCategoryTabs, words.length > 0]);
  // the phone row: the chapter option reads "1/31", the header option "Indonesia", the touch hint
  // 点击开始. The same 640px the stylesheet caps the chapter select at (96px): at 430px, with the
  // cap reaching 640, a 431–640px window (a phone held sideways, a split screen) printed
  // "Chapter 1 / 18" / "Bab 1 / 18" / "第 1 / 18 章" into a box that showed "Chapte"
  const [narrowRow, setNarrowRow] = useState(() => typeof window.matchMedia === "function" && window.matchMedia("(max-width: 640px)").matches);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 640px)"); const on = () => setNarrowRow(mq.matches);
    mq.addEventListener("change", on); return () => mq.removeEventListener("change", on);
  }, []);
  // how many were due when the session started: the session takes REVIEW_CAP of them
  const [reviewDueTotal, setReviewDueTotal] = useState(0);
  // 开始复习 found no word to serve because a dictionary holding due words could not be fetched
  const [reviewLoadFailed, setReviewLoadFailed] = useState(false);
  // 开始复习 pressed, and the lists it needs still on their way
  const [reviewOpening, setReviewOpening] = useState(false);
  const [reviewRefs, setReviewRefs] = useState<ReviewRef[]>([]);
  const input = useRef<HTMLInputElement>(null);
  // the window key handler is bound once per view; it reaches the current skipWord through this
  const skipRef = useRef<() => void>(() => {});
  // ...and CTRL+J's replay of the current word (nothing on the finish card) the same way
  const replayRef = useRef<() => void>(() => {});
  // the window key handler is bound once per view, so it reads these through refs
  const runningRef = useRef(false);
  // the box a control press left behind, focused again once the press is done (20 ms, after the click
  // lands): a rung pill, the header's theme button and the review banner's 退出复习 are exempt from the
  // blur-is-a-pause rule (leftForControl), so with the clock running they otherwise leave a veiled card
  // inside focus mode, the header still saying 暂停 and nothing focused — the state 5e1b1ad removed
  const refocusBox = () => { if (runningRef.current) setTimeout(() => (input.current ?? document.querySelector<HTMLInputElement>(".zh-typebox"))?.focus(), 20); };
  const veiledRef = useRef(false);
  // the seconds the clock ran on 认读, which answers nothing (recognizeOnly): kept out of the WPM
  // denominator, which counted them while the words recognised were (rightly) no longer counted
  const readSecs = useRef(0);
  const recognizeRef = useRef(false);
  const targetRef = useRef("");
  const readingInput = useRef<HTMLTextAreaElement>(null);
  // the piece on screen was picked by the app (openReadings' default, a filter's jump), not
  // clicked in the list by the learner
  const readingDefaulted = useRef(false);
  const autoSpokenWord = useRef<string | null>(null);
  const speechRequest = useRef(0);
  const autoAdvance = useRef(0);
  // the pause between a finished line of the reader and the next one
  const readingNext = useRef(0);
  const readingSubmit = useRef(() => {});
  const hadWrong = useRef(false);
  // TAB showed the hidden answer on this word (dictation, or the 打拼音 rung's peek): the owner's rule is
  // that a peek never scores, so the word that follows is neither a right answer nor a wrong one
  const peeked = useRef(""); // the word a TAB peek showed (wordId): kept through resetWordRun, so a rung pill or a list round trip on the same word does not launder the peek
  const dictCache = useRef(new Map<string, DictEntry[]>());
  // the 🌐 load in flight, so toggling the button off and on mid-load joins it
  // instead of fetching the same ten files a second time
  const globalLoad = useRef<Promise<void> | null>(null);
  const mounted = useRef(true);
  // where the session clock stood when the chapter began: its difference is the time
  // shown on the finish card, so pauses and time in other views do not count
  const chapterStart = useRef(0);
  // the run a "comes back tomorrow" count belongs to: recordReview's row lands after the
  // IndexedDB commit, and a learner who pressed 下一章 (or 练习错词, or left the review) in that
  // gap got the previous run's +1 on the new card. Every reset of the count moves the run on,
  // and a row from an earlier run is not counted.
  const tomorrowRun = useRef(0);
  // ...and the learner's day (srs.ts dayBoundary) the count was made on: past 04:00 the words typed
  // before it come back today, so the count starts again there
  const tomorrowDay = useRef(0);
  const resetTomorrow = (n = 0) => { tomorrowRun.current++; tomorrowDay.current = dayBoundary(); setChTomorrow(n); };
  const secondsRef = useRef(0);
  const pendingIndex = useRef<number | null>(null);
  // the chapter that goes with pendingIndex: gotoDictWord / gotoTrioWord / practiceWord write it to
  // ketiklab-chapters for the restore effect to read back, but a browser whose storage throws
  // (quota, private mode) kept the write and landed the offset inside chapter 1 of the list
  const pendingChapter = useRef<number | null>(null);
  // bumped by every choice of list; a dictionary fetch that was started for an
  // older choice sees the mismatch and drops its result instead of applying it
  const sourceReq = useRef(0);
  const isComposing = useRef(false);
  // Latin letters reaching the 输入法 box outside a composition (no Chinese input method on):
  // they were dropped in silence and the learner typed on into nothing — a short notice instead ("zh").
  // "latin" is the other way round: an input method left on over an English or Indonesian word held the
  // letters (nothing reached the card) and its hanzi were dropped in silence, or, committed with letters
  // (了ai), graded as a miss. Its text never counts now, and the notice stays until a letter is graded
  // there or the word changes (no timer: switching the keyboard takes a moment)
  const [imeHint, setImeHint] = useState<false | "zh" | "latin">(false);
  const imeHintTimer = useRef(0);
  // ...and the same notice for an input method's text carried out of the done window onto the next word: set by
  // the carry effect for the commit it runs in, read by the [index] effect that runs after it in that commit
  const imeCarried = useRef(false);
  // what the box holds, for the window-level key handler that has no render to read it from
  const typedRef = useRef("");
  // The IME box is uncontrolled and is only synced to `typed` between compositions.
  // When a word finishes (or rolls back) while the next composition is already open,
  // the box cannot be cleared, so its committed text stays in front of the next
  // commit: compStartLen is what the box held when that composition opened, and
  // staleLen is how much of the box to ignore when the commit is graded.
  const compStartLen = useRef(0);
  const staleLen = useRef(0);
  // ...and those letters themselves: a keyboard that rewrote them (it split familykeep in two) left something else
  // behind that length than the next word's letters
  const staleText = useRef("");
  // a phone keyboard that composes a Latin word letter by letter (handleType): what the word held before the letters
  // lit from the open composition (null: none are), the length of the box when they completed the word, and whether
  // the composition now open began on the word before this one
  const lit = useRef<string | null>(null);
  const passedAt = useRef(0);
  const crossed = useRef(false);
  // set the moment a word is graded, cleared when its advance timer fires: keys
  // that land in that window must not grade the same word again or skip it
  const finishing = useRef(false);
  // when the finish card came up (finishKey)
  const finishedAt = useRef(0);
  // when the last skip happened: a second ENTER inside the same 320 ms window is the same gesture.
  // Not 0: that is a real moment on the page's clock, and an ENTER in the first 320 ms after
  // navigation (a cached load renders in ~200 ms) was swallowed as a double tap of a skip never made
  const skippedAt = useRef(-Infinity);
  // when the favourites list last slid under the card (the word un-starred, the next favourite in
  // its slot with ★ lit): a second click inside the same 320 ms window is the same gesture, as the
  // ENTER guard above — a double click on ★ un-starred the word that slid in unseen (3 → 1)
  const unstarredAt = useRef(-Infinity);
  // letters typed inside the 320 ms "done" window after a word: they belong to the next word
  // and used to be wiped with the box, so the key after them was graded against the new word's
  // first letter — every word typed without a pause at the boundary came out as a miss
  // one buffer with the ladder's, so letters typed on cross a Latin ⇄ pinyin word boundary too
  const carry = pinyinCarry;
  // a slip on any repetition of a looped word is its one lapse
  const lapseRecorded = useRef(false);
  // the word a slip was noted on: a rung or language change resets hadWrong and lapseRecorded
  // (resetWordRun), and the word must still not finish as a clean pass or lapse a second time
  const slipOn = useRef("");
  // the Pause button was pressed: the word-advance and rollback timers must not hand
  // the focus back to the input, whose onFocus would start the clock again
  const pausedByButton = useRef(false);
  // Escape or Shift+TAB left the input on purpose: a timer that fires within its window
  // (the 320 ms advance, the loop repeat, the 350 ms rollback) must not pull the focus back
  const leftByKey = useRef(false);
  // a saved dictionary whose file arrived while a topic word was being typed: applied when the
  // card moves on (advanceOrFinishChapter), dropped once another list has been chosen
  const lateDict = useRef<(() => boolean) | null>(null);
  // the finish card a review was started over (练习错词, or 开始复习 with the chapter's card up):
  // exitReview puts it back — it used to open the chapter at its first word, the card and 下一章
  // gone, so the learner who had just practised the chapter's missed words had to find the next
  // chapter through the chapter select. Cleared by every fresh run of a chapter
  // (the learning language is kept beside the key: trioChapterKey names the language only on a
  // zh rung, so the English list shares "trio:business" with the Indonesian one and a language
  // change inside the review used to bring the Indonesian card back over the English list)
  const finishedBeforeReview = useRef<{ key: string; lang: Lang; chapter: number; done: number; wrong: string[]; elapsed: number; tomorrow: number; skipped: number } | null>(null);
  // the word the review was started over, for exitReview: the favourites list may have moved under the
  // review (★ on a review word puts it at the front, an unstar in another tab), and restored by index
  // alone the card landed on a word already answered, or skipped one
  const wordBeforeReview = useRef<{ key: string; id: string } | null>(null);
  // letters on the card (the App box, the 打拼音 box), the done window still open, or a slip
  // already noted: after a strict-mode first slip the box is rolled back to empty, and the list
  // was swapped under the learner retyping the word their lapse was just filed for
  const cardTouched = () => typedRef.current !== "" || finishing.current || hadWrong.current || !!document.querySelector<HTMLInputElement>(".zh-typebox")?.value;
  // the storage listener (mounted once) reaches this render's favListChanged through it
  const favListChangedRef = useRef<(remaining: PracticeItem[]) => void>(() => {}); favListChangedRef.current = favListChanged;
  const flashToken = useRef(0);
  const [sessionWords, setSessionWords] = useState(0);
  // the strict-mode flash in progress: the wrong text the box shows and what it rolls back to
  const flashRoll = useRef<{ text: string; base: string } | null>(null);
  const cancelFlash = () => { flashToken.current++; flashRoll.current = null; setWrongFlash(false); };
  // every path that leaves the current word behind: drop the pending advance and
  // strict-mode flash timers so neither can act on the word that replaced it, and
  // start its repetitions, reveal and slip count from zero — the [index] effect
  // does the same but only fires when the index actually changes
  // ...and an input-method notice is about the word it came up on: left up, the 输入法 one told the English
  // word an ENTER skip brought in to switch to a Chinese input method
  // ...and what a phone's keyboard was still composing on the word left (跳过这个词) is not the next word's, right letters
  // or wrong ones; on the finish card the box is gone, and its composition with it
  const resetWordRun = () => { const box = input.current; crossed.current = false; if (!box) isComposing.current = false; else if (COARSE && isComposing.current && box.classList.contains("ghost-input")) { staleLen.current = box.value.length; staleText.current = box.value; crossed.current = true; } lit.current = null; passedAt.current = 0; autoAdvance.current++; finishing.current = false; carry.current = ""; dropPinyinCarry(); hadWrong.current = false; lapseRecorded.current = false; cancelFlash(); setLoopIx(0); setReveal(false); setMeaningPeek(false); setWrongCountWord(0); window.clearTimeout(imeHintTimer.current); setImeHint(false); if (nextPos.current !== null) { nextPos.current = null; setJudged(n => n + 1); } };
  // every path that starts a list from its first word: the chapter's tally, its finish
  // card and its clock start over too — choosing the list that is already open used to
  // reset the index alone, so the old finish card stayed up or the tally ran to 25 / 20
  const resetChapterRun = () => { finishedBeforeReview.current = null; setChapterFinished(false); setChDone(0); setChSkipped(0); resetTomorrow(); setChWrongKeys([]); setWrongCountWord(0); chapterStart.current = secondsRef.current; };
  // choosing a list anew is a fresh run: a slip remembered on its first word (whose lapse is
  // already written) must not grade the new run's perfect answer as missed. Not for a
  // language change, which also resets the chapter but keeps the slip by design.
  const freshListRun = () => { resetChapterRun(); slipOn.current = ""; peeked.current = ""; };
  const [speechBlocked, setSpeechBlocked] = useState(false);
  // the word could not be read aloud: the device has no voice of its language, or the voice failed. One line says so
  // under the word until the next one: after every ▶ or CTRL+J, and once a visit when words are read by themselves
  const [noVoice, setNoVoice] = useState<{ lang: Lang; failed: boolean } | null>(null);
  const toldNoVoice = useRef(new Set<Lang>());
  const [, voicesChanged] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    // Chrome fills its list only after somebody asked for it: asked for at the first word, that word was still
    // read by the device's default voice
    synth.getVoices();
    const changed = () => { setNoVoice(n => n && !n.failed && voicesFor(LANGUAGE_META[n.lang].voice)?.length === 0 ? n : null); voicesChanged(); };
    synth.addEventListener?.("voiceschanged", changed);
    return () => synth.removeEventListener?.("voiceschanged", changed);
  }, []);
  // 朗读 in Reading: the same button stops it, and so does leaving the piece or the view — the voice went on under
  // the next piece, or over the word lists, for as long as the piece takes (two minutes for the longest)
  const aloudRequest = useRef(0);
  const stopReading = () => {
    if (!aloudRequest.current || aloudRequest.current !== speechRequest.current) return;
    aloudRequest.current = 0; speechRequest.current++; window.speechSynthesis?.cancel(); setSpeakingWord(null);
  };
  useEffect(() => () => { stopReading(); setNoVoice(null); }, [view]);
  // the pieces arrive some seconds after the page, and the first one is chosen then: not a move of the learner's
  useEffect(() => () => { stopReading(); if (viewRef.current === "articles") setNoVoice(null); }, [readingId]);
  const speechPrimed = useRef(false);
  useEffect(() => {
    // Chrome gates speechSynthesis behind a user activation. IME composition
    // keydowns arrive as key "Process" / keyCode 229 and do NOT grant it, so a
    // learner who only ever types Chinese through an IME never unlocks audio.
    // Prime the engine on the first gesture that does count.
    const prime = () => {
      if (speechPrimed.current || !("speechSynthesis" in window)) return;
      speechPrimed.current = true;
      try {
        const u = new SpeechSynthesisUtterance(" ");
        u.volume = 0;
        window.speechSynthesis.speak(u);
        window.speechSynthesis.resume();
        // NB: do not clear speechBlocked here. This runs on pointerdown, and
        // unmounting the recovery button before its click lands would swallow it.
        // onstart clears the flag once audio genuinely plays.
      } catch { /* ignore */ }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.key === "Process" || (e as any).keyCode === 229) return;
      prime();
    };
    window.addEventListener("pointerdown", prime);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", prime);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  const [zhStep, setZhStep] = useState<ZhStep>(() => {
    try {
      const s = localStorage.getItem("ketiklab-zh-step");
      const saved = ZH_STEPS.some(st => st.id === s) ? s as ZhStep : null;
      // a returning learner keeps the rung they were on; a link only names it on a first visit
      return (localStorage.getItem("ketiklab-langs") ? saved : ENTRY.step ?? saved) ?? "read";
    } catch { return ENTRY.step ?? "read"; }
  });
  // the Chinese pinyin map is 78 kB and only Chinese practice reads it; the latch turns on
  // for the learning language here and for a Chinese row inside a mixed list further down
  const [zhNeeded, setZhNeeded] = useState(() => lang === "zh");
  // every path that can put a Chinese word on the card, named above the loading gate: this
  // must stay a hook that runs on every render (a latch below the gate changes the hook count
  // the moment the words arrive, which React answers with a blank page)
  useEffect(() => {
    if (lang === "zh" || favorites.some(f => f.lang === "zh") || (reviewKeys ?? []).some(k => k.startsWith("zh:"))) setZhNeeded(true);
  }, [lang, favorites, reviewKeys]);
  const { map: zhMap, settled: zhMapSettled, failed: zhMapFailed } = useZhMap(DATA, zhNeeded);
  useEffect(() => { try { localStorage.setItem("ketiklab-zh-step", zhStep); } catch { /* ignore */ } }, [zhStep]);
  // how the focused control got its focus (as ZhSteps' pointerFocus does): a button the learner tabbed
  // to keeps its SPACE, one that was merely clicked still lets SPACE mean "any key". A ref, not a variable
  // of the effect: the effect re-subscribes when 本章词表 opens or closes, and a flag inside it forgot
  // that the ☰ the focus came back to had been clicked, so SPACE there reopened the list instead of
  // starting the card while ZhSteps, remembering the click, passed a 认读 word on the same key
  const keyByPointer = useRef(false);
  useEffect(() => {
    const down = () => { keyByPointer.current = true; };
    const onAnyKey = (e: KeyboardEvent) => {
      if (e.key === "Tab") { keyByPointer.current = false; return; }
      // with the language dialog or 本章词表 open its buttons hold focus; a key must not reach the word
      // behind it (start, continue or skip it)
      if (view !== "learn" || showLangSetup || chapterListOpen) return;
      // ESC is the pause (键盘快捷键): the typing boxes take it themselves, 认读 and 选汉字 have none
      if (e.key === "Escape" && !e.defaultPrevented && runningRef.current && !input.current && !document.querySelector(".zh-typebox") && document.querySelector(".zh-step")) { leftByKey.current = true; setRunning(false); return; }
      const el = document.activeElement as HTMLElement | null;
      // the header's language select keeps the focus a pick left on it, and since the pick no longer
      // refocuses an idle card (it starts no clock), a letter went to the select's type-ahead and
      // switched the language again ("e" → English) where the veil promised "press any key to start".
      // A printable key there goes on to the card as on the page body; arrows still pick a language
      // (the box 跳到某一章 too, and only after a pick — one just reached with TAB opens on SPACE). ENTER as well: it is
      // the card's start and the finish card's main button, and opened the list again
      const langPick = keyIsForCard(e, el) && (e.key.length === 1 || e.key === "Enter") && !e.ctrlKey && !e.metaKey && !e.altKey;
      // CTRL+J (⌃J; ⌘J too) replays the word, beside Ctrl/Cmd+Space, which the input method takes on our learners'
      // machines (the Chinese IME's on/off key on Windows, ⌃Space and ⌘Space on a Mac) and the page then never
      // sees. Chrome, Edge and Firefox open Downloads on Ctrl+J, so in the learn view it is always taken: the App box
      // and the 打拼音 box take it themselves (it arrives here prevented: one reading per press), and everywhere
      // else it is taken here — a focused select too, on 认读 and 选汉字, on a card paused behind its veil (without
      // starting the clock). A held key's repeats read nothing, and the finish card reads nothing (replayRef)
      if (e.code === "KeyJ" && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && !e.isComposing) {
        if (e.defaultPrevented || (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable))) return;
        e.preventDefault();
        if (!e.repeat) replayRef.current();
        return;
      }
      if (el && !langPick && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      // SPACE on a keyboard-focused button is that button's activation (下一章, 暂停, ★, a
      // ladder pill): swallowed here it did nothing, and ENTER was the only way to press it. The finish card's
      // buttons keep it after a click too: its main button has the focus from the card, not from the pointer
      if (e.key === " " && el && el !== document.body && el.closest("button, a, [role=button]") && (!keyByPointer.current || el.closest(".chapter-complete"))) return;
      // ENTER skips, as the card says, also after Escape or a control click took the focus
      // out of the box; a focused button or link keeps its own ENTER, and the zh rungs
      // without the App box handle theirs
      if (e.key === "Enter") {
        // the 打拼音 box too: its hint names ENTER as the skip, but after Escape or a tap on the
        // hanzi the box is blurred and its own handler does not see the key
        const box = input.current ?? document.querySelector<HTMLInputElement>(".zh-typebox");
        // ...and on the finish card, where no box is left, ENTER is the card's main button (its printed keycap and
        // 键盘快捷键 say so): a click on the card's blank space took the focus to <body> and ENTER then did nothing
        if (!box) { const go = !el || langPick || el === document.body ? document.querySelector<HTMLButtonElement>(".chapter-complete .chapter-actions .go") : null; if (go) { e.preventDefault(); if (!e.repeat && Date.now() - finishedAt.current >= 400) go.click(); } return; }
        if (el && el !== document.body && el.closest("button, a, [role=button], summary")) return;
        e.preventDefault();
        // on an untouched card the veil says "press any key to start / continue": ENTER is that
        // key, not a skip that files a word the learner never tried as a miss and an SRS lapse —
        // also with the clock running, after 开始 and a click on the page took the focus away.
        // A paused card says "continue" too, whatever is in the box: with letters typed, Escape
        // and then ENTER skipped the half-typed word, filed it in the mistakes and wrote a lapse.
        // The App box is reached here only when it is blurred, and a blurred App card is always
        // behind its veil, which says "continue" whatever the clock does: a click away from the
        // card (the metrics strip, the empty page) left the clock running, and ENTER on a card
        // promising "press any key to continue" skipped the half-typed word with a lapse too
        if (input.current || !runningRef.current || !box.value) { resumeFocus.at = Date.now(); box.focus(); return; }
        if (!e.repeat) skipRef.current(); return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || (e.key.length !== 1 && e.key !== "Process")) return;
      isComposing.current = false;
      // the learner's pause on a stopped clock (as ZhSteps reads it), read before the focus below,
      // whose onFocus resumes the card
      const paused = !runningRef.current && (pausedByButton.current || leftByKey.current);
      // 打拼音 has its own box in place of the App input: after Escape or a tap on the
      // hanzi it is what the next key must land in, or typing does nothing at all
      const box = input.current ?? document.querySelector<HTMLInputElement>(".zh-typebox");
      // (认读 and 选汉字 have no box and no use for a letter: left on the list just picked from, it switched the language again)
      if (box) box.focus(); else if (langPick) e.preventDefault();
      // the veil says "press any key": a SPACE is the gesture, not a letter — left alone it
      // lands in the freshly focused box and is graded as a wrong key, at the start or half-way
      // through a word. Only where the word's next letter is itself a space (a phrase whose box
      // lost its focus to ▶ or Escape) is the SPACE typed, or it would have to be pressed twice
      if (e.key === " " && targetRef.current[typedRef.current.length] !== " ") e.preventDefault();
      // ...and so is any other key that is not the word's next letter: it starts the run and is not
      // graded — a wrong one filed the word in the 错词本 and wrote an SRS lapse for the key the veil
      // had asked for. The next letter itself is typed, as before. The Latin box only: the 输入法 box
      // hands its keys to the input method and never grades one alone, and a word already typed out
      // (the done window) carries the key over to the next word
      else if (input.current?.classList.contains("ghost-input") && e.key.length === 1 && typedRef.current.length < targetRef.current.length && foldTypography(e.key).toLowerCase() !== foldTypography(targetRef.current[typedRef.current.length]).toLowerCase()) e.preventDefault();
      // ...and a paused 打拼音 card takes no answer at all, as the other rungs take none (ZhSteps paused):
      // the key only continues the run, as ENTER does. Its letter was graded, a wrong one filing a lapse
      // and a 错词本 entry on a card the learner had stopped
      // — except the word's next pinyin letter, which is typed into the box the focus above just resumed
      else if (paused && box && !input.current && !pinyinNext.takes(e.key)) e.preventDefault();
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", onAnyKey);
    return () => { window.removeEventListener("pointerdown", down, true); window.removeEventListener("keydown", onAnyKey); };
  }, [view, showLangSetup, chapterListOpen]);

  // layout effects, these two: as passive effects they ran after the browser could already
  // deliver the next key, which was then graded against the new word with the old word still
  // in the box ("pleaser" against sorry: a miss and a lapse on a word typed right)
  useLayoutEffect(() => {
    const el = input.current;
    if (!el || isComposing.current) return;
    // between compositions the box is made to match `typed`, so nothing stale is left in it
    if (el.value !== typed) el.value = typed;
    staleLen.current = 0;
  });
  // the letters carried over from the previous word's done window are typed into the new word
  // as soon as it is up: the render that cleared the box is the one that put the new word in place
  useLayoutEffect(() => {
    imeCarried.current = false;
    const c = carry.current;
    if (!c || finishing.current) return;
    carry.current = "";
    // not dropped while a composition is open: the next word's candidate window opened before
    // this word was up (a fast typist, a phone's suggestions), and the carried word went
    // ungraded while the commit that followed was graded against it and filed as its lapse
    if (typed !== "" || wrongFlash || view !== "learn" || chapterFinished || !input.current) return;
    // Escape or the pause button inside the done window: the learner stopped, and the letters
    // typed before that are dropped — typed in, they were graded on a paused card and, when they
    // completed the word ("no" after yes), finishWord put the page back in focus mode behind the veil
    if (pausedByButton.current || leftByKey.current) return;
    // only the letters the new word starts with: the rest was typed before the word was on
    // screen, and dropping it, as before, grades nothing — a carried key never writes a lapse
    // a space typed between two words is the boundary, not the next word's first letter:
    // left in, it stopped the comparison at once and the whole carry was dropped, so the
    // letters that followed the window were graded as the start of the word and filed a lapse
    // (full-width letters folded as handleType folds them on an English or Indonesian word)
    const folded = (practiceLang === "zh" ? foldTypography(c) : foldWidth(foldTypography(c))).replace(/^ +/, ""), want = targetWord.toLowerCase();
    // hanzi an input method committed inside the done window (了 after said) are never graded on this English or
    // Indonesian word, only the letters the carry starts with. They came from the learner's input method all the
    // same, so the notice says so, as it does for a commit on the word itself, and stays up over those letters;
    // imeCarried keeps the [index] effect, which runs after this one, from clearing it as the word before's
    const imeCarry = practiceLang !== "zh" && IME_TEXT.test(folded);
    if (imeCarry) { imeCarried.current = true; window.clearTimeout(imeHintTimer.current); setImeHint("latin"); }
    // ...and the letters after them are matched as the word itself grades them (handleType keeps only the Latin
    // letters of a commit, so 了he on the word grades "he"): matched with the hanzi in front, 他th inside the
    // window stopped at 他, the "th" of thank was dropped and the "ank" typed next was a slip
    const letters = imeCarry ? folded.replace(IME_TEXT_ALL, "").replace(/^ +/, "") : folded;
    let n = 0;
    while (n < letters.length && n < want.length && letters[n].toLowerCase() === want[n]) n++;
    if (!n) return;
    // an IME commit longer than the word (自信的了 for 自信的) is a different word, as handleType grades
    // it outside the window: dropped here too (no lapse), unless the rest starts the next word
    if (practiceLang === "zh" && n === want.length && letters.length > n && !(nextItem && nextItem.lang === "zh" && nextItem.text.startsWith(letters.slice(n)))) return;
    // the box is left alone while a composition is open: its stale prefix is cut by staleLen
    // when that composition ends, and the carried letters are graded here from their own text
    if (!isComposing.current) input.current.value = letters.slice(0, n);
    handleType(letters.slice(0, n), true);
    if (imeCarry) setImeHint("latin");
    // the carried letters completed this word outright (yes, no): what follows them was typed
    // for the word after, and dropping it graded that word's first letters as missing
    if (n === want.length && letters.length > n) carry.current = letters.slice(n);
  });
  // a word left behind while a composition is open: remember what the box still holds
  // (no more than the box holds: a Backspace after the word took one of its letters, not the next word's first)
  const markStale = () => { if (isComposing.current) { const box = input.current?.value ?? ""; staleLen.current = Math.min(passedAt.current || compStartLen.current, box.length); staleText.current = box.slice(0, staleLen.current); crossed.current = passedAt.current > 0; } lit.current = null; passedAt.current = 0; };
  // letters a phone keyboard composed on past the word it had just finished are the start of this one
  useLayoutEffect(() => { const el = input.current; if (COARSE && el && staleLen.current > 0 && isComposing.current && !finishing.current && !typed && practiceLang !== "zh" && el.value.length > staleLen.current) handleType(el.value); });
  const t = UI[uiLang];

  // a dictionary is what this learner practises or was sent to: the list in hand, a ?lib= link, or the
  // one saved on the device (kept while the manifest is missing, so a failed load still names it)
  function dictWanted() {
    if (source !== "trio" && source !== "fav") return true;
    if (ENTRY.lib && ENTRY.lib !== "trio" && !sourceReq.current) return true;
    try { const s = localStorage.getItem("ketiklab-source"); return !!s && s !== "trio" && s !== "fav"; } catch { return false; }
  }
  // The exam libraries live behind manifest.json. Run at mount and again from the
  // retry button, so it cannot rely on the mount effect's own cleanup flag.
  function loadManifest() {
    setDictsError(false);
    loadDictFile<DictInfo[]>("manifest.json").then((m: DictInfo[]) => {
      if (!mounted.current) return;
      // valid JSON of the wrong shape (an error object) reached dicts.filter and blanked the page
      if (!Array.isArray(m)) throw new Error("manifest is not a list");
      setDicts(m);
      // restore the previously selected dictionary — unless the learner has
      // already picked a list (sourceReq counts every such choice). A library
      // page's "practise this list" link names the list instead.
      try {
        const linked = ENTRY.lib && m.find(x => x.id === ENTRY.lib);
        // "trio" is the topic collection's own id (the /xx/lib/trio/ pages and the sitemap use it):
        // not a manifest row, so it was reported as a list that does not exist
        const linkedTrio = ENTRY.lib === "trio" && !sourceReq.current;
        if (linkedTrio) { persistSource("trio"); setSource("trio"); }
        if (ENTRY.lib && !linked && !linkedTrio && !sourceReq.current) setLinkedMissing({ id: ENTRY.lib.slice(0, 40), saved: false });
        const savedSource = linkedTrio ? "trio" : localStorage.getItem("ketiklab-source");
        const d = linked || (savedSource && m.find(x => x.id === savedSource));
        // a saved list the manifest no longer carries is named too, in its own words (it was called
        // "the linked list", which this visit never followed), instead of opening the topic words
        // in silence with the stale id kept for the next visit
        if (!d && savedSource && savedSource !== "trio" && savedSource !== "fav" && !sourceReq.current) { if (!ENTRY.lib) setLinkedMissing({ id: savedSource.slice(0, 40), saved: true }); persistSource("trio"); }
        // the learner changed the learning language while the manifest was on its way: the list saved
        // for the old language is not restored under the new one (changeLanguage sees it off itself
        // once the manifest is here); the saved list is forgotten as that change forgets it
        // ...and so is the list an earlier visit left behind when a ?learn= link names another language and
        // nothing has been chosen on this device yet: a visitor who had closed the dialog on a Chinese list
        // and then followed /?learn=en got that list again, 没有 on the card under a select and a dialog on
        // English, and the next visit was back in Chinese although a link's language is remembered. A list of
        // the language named still opens, and so does a returning learner's (a saved choice outranks the link).
        // `chosen` is read at load: the dialog saved before the manifest is here does not bring the list back.
        // Only a list nothing was typed in goes that way: /xhs/ and /ig/ name a language on every visit, and a
        // visitor who had opened 托福必考词 there by hand and was at word 4 lost it each time they came back
        // (saving the dialog on this page is a choice, and that one drops the list whatever its place)
        const begun = (id: string) => { const v = positionOf(id) as { ch?: unknown; pos?: unknown; done?: unknown } | number | undefined; return v && typeof v === "object" ? !!(Number(v.ch) || Number(v.pos) || Number(v.done)) : !!Number(v); };
        const langNamed = langPicked.current || (!linked && !!ENTRY.learn && !ENTRY.chosen && !!d && (!!localStorage.getItem("ketiklab-langs") || !begun(d.id)));
        if (d && !sourceReq.current && langNamed && d.lang !== langRef.current) persistSource("trio");
        else if (d && !sourceReq.current) {
          // a first visit from that page is a visit to learn that list's language — and so is the
          // return visit of a learner who closed the dialog on it: the English list came back with
          // the select and the dialog on 中文 (a ?learn= link still names its own language)
          // ...and that language is remembered on the device as a ?learn= link's is (ketiklab-learn): the
          // next visit starts in the browser's language until the manifest names the list's again, and the
          // dialog this learner had closed came back on every visit, since at mount no meaning language
          // could be worked out for a zh interface learning zh (the landing pages link ?ui=zh&lib=en-core)
          if ((linked || !ENTRY.learn) && !localStorage.getItem("ketiklab-langs")) { setLang(d.lang); try { localStorage.setItem("ketiklab-learn", d.lang); } catch { /* ignore */ } }
          // ...or the dialog was saved while the list was still on its way, with the learning row
          // left as pre-filled: that row only said 中文 because the link had not named its language
          // yet, so the save kept 中文 and the English list then opened under it (select, settings
          // and the saved choice all 中文). The link names the language here, as it would have
          // before the save, and the saved choice is rewritten with it
          else if (linked && linkedLearnPending.current) {
            linkedLearnPending.current = false;
            // ...and the rewritten choice is held to the same rule as a saved one: when the renamed
            // learning language has no meaning language (en interface learning en), the dialog comes
            // back for that choice now, as the storage listener does, instead of on the next load
            try {
              const cur = readLangs(localStorage.getItem("ketiklab-langs") || "");
              if (cur.learn !== d.lang) {
                setLang(d.lang); writeLangs(cur.ui, d.lang, cur.byLearn);
                if (!cur.byLearn[d.lang] && !defaultDef(cur.ui, d.lang, browserTag())) setShowLangSetup(true);
              }
            } catch { /* ignore */ }
          }
          loadDict(d).then((data: DictEntry[]) => {
            if (!mounted.current) return;
            dictCache.current.set(d.id, data);
            // the learner may have picked another list while this loaded (a chapter button, a library
            // card, a topic word: every choice bumps sourceReq): the list in hand is what the next visit
            // reopens, not the saved one that was dropped here without a word; or changed the learning
            // language (the dialog, or changeLanguage before the manifest named this list's language)
            // remembered once it has loaded: a ?lib= that could not be fetched used to be
            // saved as the source, and every later visit fell back to the topic words in silence
            // ...with its own chapter and word in the same update: the [posKey] effect places the learner after the
            // paint, and until then the list stood at the topic words' index — another word (07 / 20, found) between
            // the topic word and the learner's own (04 / 20, start), 70–100 ms of it on a slow phone, on every visit.
            // The effect still runs, finds the card where it would put it, and brings the tally and the slip
            const apply = () => { if (linked) persistSource(d.id); setDictWords(data); setSource(d.id); const ch = savedChapter(d.id); setChapter(ch); setIndex(savedPosition(d.id, ch)); };
            const held = () => { if (langPicked.current && d.lang !== langRef.current) { if (!linked) persistSource("trio"); return false; } apply(); return true; };
            // a review session is not a choice of list: started before this file arrived (a slow network),
            // it bumped sourceReq too, and the saved dictionary was dropped with "trio" written over the
            // saved source — 退出复习 landed on the topic words and so did every later visit. It waits for
            // exitReview instead, which opens it as the next word boundary opens a held dictionary below
            // ...unless a list was really chosen since this visit saved it (the library grid, ★, a topic
            // category: each persists its own source at once, a review start never does — before the
            // review or while the file waited): the hold then stands down, and the choice stays,
            // instead of opening over it at 退出复习
            if (sourceReq.current) {
              if (reviewRef.current) lateDict.current = () => readSource() === savedSource ? held() : false;
              else persistSource(sourceRef.current);
              return;
            }
            if (langPicked.current && d.lang !== langRef.current) { if (!linked) persistSource("trio"); return; }
            // the file came after words.json and the learner is already typing a topic word: the
            // list used to be swapped under the card there and then, the half-typed word replaced
            // and its letters wiped. The dictionary takes over at the next word boundary instead
            // ...and at that boundary the same rule as here: a language picked in the meantime leaves a
            // list of another language unopened (a saved one is forgotten, as above) — a mismatch that
            // was not picked (a zh learner's ?lib=en-core, saved by an earlier visit) opens, as it does
            // when nothing was typed. It says whether it opened: the boundary used to return either way,
            // so the word just passed was neither counted nor left behind until it was typed a second time
            if (cardTouched()) { lateDict.current = held; return; }
            apply();
          // the file of this one list could not be fetched: the banner names it and its retry
          // fetches it again (selectDict); it used to be reported as the whole set of exam
          // libraries failing, with a retry that re-read the manifest, and the topic words were
          // practised in silence under a dictionary title
          }).catch(() => { if (!mounted.current) return; if (sourceReq.current) persistSource(sourceRef.current); else setDictLoadError(d); });
        }
      } catch { /* ignore */ }
    }).catch(() => { if (mounted.current) setDictsError(true); });
  }

  // Load content (words + readings) as JSON at runtime so the app bundle stays
  // small and the content can grow hourly without a code change.
  useEffect(() => {
    let alive = true;
    mounted.current = true;
    // the practice card only needs words.json: readings.json has its own effect (askReadings) and its
    // own error, or it alone, failing, took the whole app down
    fetch(DATA + "words.json").then(r => r.json()).then((w: Word[]) => {
      if (!alive) return;
      // an error object or an empty list where the content should be: reported like a failed
      // fetch, instead of a blank page (words.filter) or a spinner that never ends
      if (!Array.isArray(w) || !w.length) { setDataError(true); return; }
      setWords(wordRows(w));
    }).catch(() => { if (alive) setDataError(true); });
    loadManifest();
    { const sp = initSoundPref(); setSoundProfileState(sp.profile); }
    // whole numbers only: a 3.5 from a hand-edited backup drew three dots and asked for four passes
    try { const lp = Number(localStorage.getItem("ketiklab-loop")); if (Number.isInteger(lp) && lp >= 1 && lp <= 5) setLoopTimes(lp); } catch { /* ignore */ }
    // stored values are shape-checked: a hand-edited backup that put "{}" here would
    // otherwise throw at favorites.some(...) on every load until site data is cleared
    try {
      const favs = cleanFavorites(JSON.parse(localStorage.getItem("ketiklab-fav") || "[]"));
      setFavorites(favs);
      // "fav" is not a manifest id, so the dictionary restore above never matches it
      if (favs.length && localStorage.getItem("ketiklab-source") === "fav") setSource("fav");
    } catch { /* ignore */ }
    return () => { alive = false; mounted.current = false; };
  }, []);
  // Another tab (or the installed app beside a browser tab) wrote its progress: this tab takes
  // it over, or its next write of the in-memory copy dropped what the other tab typed — two
  // words in tab B were gone after one word in tab A. An identical write fires no event.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.newValue === null) return;
      try {
        if (e.key === "ketiklab-days") setDayCounts(cleanDayCounts(JSON.parse(e.newValue)));
        else if (e.key === "ketiklab-fav") {
          const favs = cleanFavorites(JSON.parse(e.newValue));
          setFavorites(favs);
          // the other tab changed the list under the word being typed: the same handling as an
          // unstar here (the word keeps its place or the next one slides in clean, a chapter whose
          // last slot emptied finishes, an emptied list stops being labelled 我的收藏)
          favListChangedRef.current(favs);
        }
        // the display name too: renamed on the account page of another tab, this tab's sidebar and
        // account card kept the old name until a reload (the push read storage, so nothing was lost)
        else if (e.key === "ketiklab-name") setProfileName(e.newValue);
        else if (e.key === "ketiklab-state") { const v = JSON.parse(e.newValue); setCorrect(finiteCount(v?.correct)); setAttempts(finiteCount(v?.attempts)); setMistakes(Array.isArray(v?.mistakes) ? v.mistakes.filter(validMistakeKey).slice(0, 30) : []); }
        // the languages too: this tab's next writeLangs (a meaning pick, a learning-language change)
        // carried its own copy of all three fields, and wrote the other tab's fresh choice back
        else if (e.key === "ketiklab-langs") {
          const { ui, learn, byLearn } = readLangs(e.newValue);
          setUiLang(ui); setDefByLearn(byLearn);
          setShowLangSetup(open => open && !byLearn[learn] && !defaultDef(ui, learn, browserTag()));
          if (learn !== langRef.current) {
            langPicked.current = true;
            setLang(learn);
            // another language's words: a 默写本章 dictation stays with the chapter it was for
            endChapterDictation();
            // the other tab left its dictionary of the old language for the topic words (changeLanguage):
            // this tab kept its English words on the card under a select that said 中文
            // (the topic words' place is kept per language: the [posKey] effect restores the new one's)
            leaveForeignDict(learn);
            setTyped(""); resetWordRun(); autoSpokenWord.current = null; setSpeakingWord(null);
          }
        }
      } catch { /* a value this tab cannot read is left to the next write */ }
    };
    window.addEventListener("storage", onStorage);
    // 重置进度 on another device, met by this one's push (cloud.ts followReset): storage is cleared already, and
    // the counts held here would otherwise be written straight back by the persisting effects
    // the review schedule goes too, as on the device that reset: the confirmation says the other devices are emptied, and
    // this one kept its 12 due words and its mastered count beside 0 words typed. Not the words practised here since
    // that reset: a row carries its time (the account's epoch is in storage by now)
    const onResetFollowed = () => {
      setCorrect(0); setAttempts(0); setMistakes([]); setDayCounts({}); setSessionWords(0);
      let at = 0; try { at = Number(localStorage.getItem(EPOCH_KEY)) || 0; } catch { /* ignore */ }
      getAllRecords().then(rs => deleteRecords(rs.filter(r => !(at && r.updatedAt >= at)).map(r => r.en))).then(refreshSrs).catch(() => {});
    };
    window.addEventListener(RESET_FOLLOWED, onResetFollowed);
    return () => { window.removeEventListener("storage", onStorage); window.removeEventListener(RESET_FOLLOWED, onResetFollowed); };
  }, []);

  const refreshSrs = () => { getStats().then(setSrs).catch(() => {}); };
  // the first load and the retry button open the readings the same way: the piece and the line
  // this device was on (ketiklab-reading), else the first piece in the language being learned
  const openReadings = (r: ReadingPiece[]) => {
    setReadings(r);
    const saved = readSavedReading();
    const kept = saved && r.find(pc => pc.id === saved.id);
    // ...with its group open, as a filter click keeps it: the restored piece was marked current
    // inside a folded group, and the list showed nothing of where the learner had been
    // ...and a stored piece the learner only looked at (written with auto, no line typed) is
    // still the default: it kept following the learning language within one load, and the
    // restore made it the learner's choice on the next, so a header change moved it no more
    if (kept) { readingDefaulted.current = saved.auto && saved.line === 0; setReadingId(kept.id); setReadingLine(Math.min(saved.line, kept.lines.length - 1)); setOpenReadingGroup(`lang:${kept.lang}`); }
    // the default piece too: it was marked current inside a folded group on the first open
    else if (r.length) { const first = r.find(pc => pc.lang === langRef.current) ?? r[0]; readingDefaulted.current = true; setReadingId(first.id); setOpenReadingGroup(`lang:${first.lang}`); }
  };
  // readings.json (207 kB) is for the Reading view alone: fetched side by side with the words it took a
  // share of a slow line while the first card waited for them. It is asked for when that view opens, or
  // else two seconds after the words are in, so that the view opens at once; the retry button asks the same way
  const askReadings = () => {
    setReadingsError(false);
    fetch(DATA + "readings.json").then(r => r.json()).then((r: ReadingPiece[]) => {
      if (!mounted.current) return;
      if (!Array.isArray(r) || !r.length) { setReadingsError(true); return; }
      // open on a reading in the language being learned: r[0] is the English Sonnet 18, which every
      // learner of Chinese or Indonesian got from the sidebar and from /zh/readings and /id/readings.
      // The piece and the line the learner was on come first (ketiklab-reading, this device only):
      // a reload used to put 鹿柴 2/4 back to the first piece of the language at its first line
      openReadings(r);
    }).catch(() => { if (mounted.current) setReadingsError(true); });
  };
  const readingsAsked = useRef(false);
  useEffect(() => {
    if (readingsAsked.current || (view !== "articles" && !words.length)) return;
    const ask = () => { readingsAsked.current = true; askReadings(); };
    if (view === "articles") { ask(); return; }
    const later = setTimeout(ask, 2000);
    return () => clearTimeout(later);
  }, [view, words.length]);
  // a reading not yet begun follows the learning language, as it does on load — on every path
  // that changes it, not only the dialog's save: the readings arrive before the manifest, so a
  // first visit from the landing page's ?ui=zh&lib=en-core link had defaulted to 登鹳雀楼 by the
  // time the manifest named English, and the header select left Sonnet 18 under 中文. Only a
  // default the learner never touched moves; a piece chosen from the list stays, as it always did
  // (the reading state is read through a ref: the effect runs on a change of language, not on
  // a filter's jump to a piece of another language, which it would have undone at once)
  const readingNow = useRef({ id: readingId, typed: readingTyped, line: readingLine, filter: readingLang });
  readingNow.current = { id: readingId, typed: readingTyped, line: readingLine, filter: readingLang };
  useEffect(() => {
    const { id, typed, line, filter } = readingNow.current;
    if (!readingDefaulted.current || typed || line) return;
    const cur = readings.find(pc => pc.id === id);
    if (!cur || cur.lang === lang) return;
    const first = readings.find(pc => pc.lang === lang);
    if (!first) return;
    // ...with its group open, as the filter buttons leave it; a filter on another language
    // cannot show the piece at all, so it steps back to all the readings first
    const wide = filter === "all" || filter !== lang;
    if (wide && filter !== "all") setReadingLang("all");
    setReadingId(first.id); setOpenReadingGroup(wide ? `lang:${first.lang}` : `genre:${first.genre}`);
  }, [lang, readings]);
  // only a row this answer scheduled: a word answered before it was due keeps the date it had
  // (srs.ts), and a chapter retried straight after a clean run counted all 20 a second time
  const noteScheduled = (r: { dueAt: number; kept?: boolean } | null, run: number) => {
    if (!r || r.kept || run !== tomorrowRun.current) return;
    // tomorrow is the learner's next day, 04:00 to 04:00 (srs.ts dayBoundary), the boundary the
    // schedule itself uses: a 12–36 h window counted a word answered at 01:00 and due at 04:00 the
    // same morning as "tomorrow" by one boundary and not by the other
    const now = Date.now(), day = dayBoundary(now);
    if (r.dueAt < endOfToday(now) || r.dueAt >= dayBoundary(now, 2)) return;
    const sameDay = tomorrowDay.current === day; tomorrowDay.current = day;
    setChTomorrow(n => (sameDay ? n : 0) + 1);
  };
  // Rows come due while the app stays open (a lapse 10 minutes on, a PWA left open overnight)
  // and the counts used to move only after the next answer: the badge, the 到期 tile and
  // 开始复习 said 0 until a reload. Recounted when a view opens, when the tab comes back and once a minute.
  useEffect(() => { refreshSrs(); }, [view]);
  // the box is unmounted with the learn view and no blur fires for that: the flag that
  // says it holds the focus stayed true, so the view came back without its veil
  // ...and leaving the view is a pause, as Escape is: the clock already sat out the other view, but
  // `running` stayed true, so the learn view came back in focus mode (sidebar hidden, chapter
  // select and mode row gone, the header saying 专注模式 / 暂停) over a veiled card whose clock stood still
  useEffect(() => { if (view !== "learn" || chapterFinished) setTypingFocus(false); if (view !== "learn") setRunning(false); }, [view, chapterFinished]);
  // the input is keyed by the practice language, so a learning-language change on the topic words
  // remounts it without a blur event: typingFocus stayed true and the card showed neither focus nor
  // the veil (another tab's change; this tab's own change refocuses 30 ms later and onFocus sets the
  // flag again). Checked after the commit, so a review or dictionary list, whose input is not
  // remounted, keeps its focused box and the flag. Declared here, above the loading return: a hook
  // below it changed the hook order between renders and blanked the page
  useEffect(() => { if (document.activeElement !== input.current) setTypingFocus(false); }, [lang]);
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") refreshSrs(); };
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(refreshSrs, 60000);
    return () => { document.removeEventListener("visibilitychange", onVisible); clearInterval(timer); };
  }, []);
  // The 错词本 can only list a word whose list is at hand: a dictionary missed word from a
  // list not opened this session was silently left out, so the list disagreed with the
  // button above it. Fetch those dictionaries (as 开始复习 does) and render again.
  const [, setDictTick] = useState(0);
  // the last press of 开始复习 (startReview), void once the learner has left that page
  const reviewRun = useRef(0);
  useEffect(() => { if (view !== "mistakes") { reviewRun.current++; setReviewOpening(false); } }, [view]);
  // the server has a newer build than this tab runs (keysOnServer): 重试 then loads it
  const oldBuild = useRef(false);
  // a starred row as its list has it now (favItems), one object for as long as neither changes
  const favView = useRef(new WeakMap<PracticeItem, { e?: DictEntry; dict: string; it: PracticeItem }>());
  useEffect(() => {
    if (source !== "fav") return;
    const need = dicts.filter(d => !dictCache.current.has(d.id) && favorites.some(f => f.dictId === d.id));
    if (!need.length) return;
    let alive = true;
    Promise.all(need.map(d => loadDict(d).then(data => { if (!dictCache.current.has(d.id)) dictCache.current.set(d.id, data); }).catch(() => {}))).then(() => { if (alive) setDictTick(n => n + 1); });
    return () => { alive = false; };
  }, [source, dicts, favorites]);
  // the languages whose dictionaries this fetch has been tried for: until then lookupKey leaves a
  // legacy key unnamed rather than naming it by the topic word for the frames before the fetch
  // lands (id:air was listed as udara · 空气, then as air · 水 — on a slow network for seconds)
  const dictTried = useRef(new Set<Lang>());
  useEffect(() => {
    if (!ready || view !== "mistakes" || !mistakes.length || !dicts.length) return;
    // a legacy key named by the topic word only because its dictionaries are not loaded yet
    // would be served as the dictionary word by 开始复习, so those are fetched too
    const missing = mistakes.filter(k => { const info = lookupKey(k); return !info || (info.legacy && dicts.some(d => d.lang === splitId(k)[0] && !dictCache.current.has(d.id))); });
    if (!missing.length) return;
    let alive = true;
    const tried = () => { for (const k of missing) dictTried.current.add(splitId(k)[0]); if (alive) setDictTick(n => n + 1); };
    resolveReviewRefs(missing).then(tried, tried);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  // words.length > 0: a ?view=mistakes landing renders this view before words.json arrives, while
  // the effect still returns on !ready; `ready` itself is declared further down (TDZ in a deps array)
  }, [view, mistakes, dicts, words.length > 0]);

  // a word missed before an update has moved to another list, or is in none, when the chapter's card comes up on a
  // later visit: it is looked up where 练习错词 will look, and one that no list holds leaves the card, which printed
  // its bare key and counted it on the button
  useEffect(() => {
    if (!ready || zhWaiting || !chapterFinished || reviewKeys || !dicts.length) return;
    const lost = chWrongKeys.filter(k => !lookupKey(k) && !itemInfo(k));
    if (!lost.length) return;
    let alive = true;
    const report = { unresolved: [] as string[], complete: true };
    resolveReviewRefs(lost, report).then(() => {
      if (!alive) return;
      if (report.complete && report.unresolved.length) { const gone = new Set(report.unresolved); setChWrongKeys(ks => ks.filter(k => !gone.has(k))); }
      setDictTick(n => n + 1);
    }).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapterFinished, chWrongKeys, dicts, words.length > 0]);

  // language preferences: restore on first load; show the setup modal on first visit and
  // whenever the learning language has no meaning language, chosen or defaulted
  // A load that comes for a password reset (a reset mail's link, a recovery under way) holds the dialog back
  // while the account panel is up: on a new device it opened over the reset card and the new-password form,
  // in the browser's language, and the learner had to answer a question about practice before the one thing
  // they came for. Nothing is written for it — not ketiklab-langs (written only on save), not
  // ketiklab-langs-asked (nothing was asked) — and the dialog opens as usual once the learner leaves the panel
  const langDeferred = useRef(false);
  const langDeferredSawAccount = useRef(false);
  useEffect(() => {
    const ask = () => { if (resetVisit()) langDeferred.current = true; else setShowLangSetup(true); };
    try {
      const saved = localStorage.getItem("ketiklab-langs");
      if (!saved) {
        // asked once and dismissed, and a meaning language can still be worked out: let them practise
        let asked = false;
        try { asked = localStorage.getItem("ketiklab-langs-asked") === "1"; } catch { /* ignore */ }
        if (!asked || !defaultDef(uiLang, lang, browserTag())) ask();
        return;
      }
      const { ui, learn, byLearn, v2 } = readLangs(saved);
      if (!v2) writeLangs(ui, learn, byLearn);
      setUiLang(ui); setLang(learn); setDefByLearn(byLearn);
      if (!byLearn[learn] && !defaultDef(ui, learn, browserTag())) ask();
    } catch { ask(); }
  }, []);
  // the held-back dialog, once the learner has been on the account panel and left it (a mail of the old kind
  // lands on the learn view and is steered to the panel a moment later, so the first learn view does not count).
  // Asked again from what is stored now: a choice saved in 设置 meanwhile answers it
  useEffect(() => {
    if (!langDeferred.current) return;
    if (view === "account") { langDeferredSawAccount.current = true; return; }
    if (!langDeferredSawAccount.current) return;
    langDeferred.current = false;
    try {
      const saved = localStorage.getItem("ketiklab-langs");
      if (!saved) {
        let asked = false;
        try { asked = localStorage.getItem("ketiklab-langs-asked") === "1"; } catch { /* ignore */ }
        if (!asked || !defaultDef(uiLang, lang, browserTag())) setShowLangSetup(true);
        return;
      }
      const { ui, learn, byLearn } = readLangs(saved);
      if (!byLearn[learn] && !defaultDef(ui, learn, browserTag())) setShowLangSetup(true);
    } catch { setShowLangSetup(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => { try { localStorage.setItem("ketiklab-state", JSON.stringify({ correct, attempts, mistakes })); } catch { /* ignore */ } }, [correct, attempts, mistakes]);
  // the clock belongs to the practice card: it pauses while another view is open
  // and while the veil covers the card (Escape, a blur, a view switch): the learner is not typing,
  // and counting those seconds made the time and the WPM of the completion card wrong
  useEffect(() => { if (!running || view !== "learn") return; const timer = setInterval(() => { if (away()) return; if (!veiledRef.current && recognizeRef.current) readSecs.current++; setSeconds(s => veiledRef.current ? s : s + 1); }, 1000); return () => clearInterval(timer); }, [running, view]);
  useEffect(() => { secondsRef.current = seconds; }, [seconds]);
  useEffect(() => { typedRef.current = typed; }, [typed]);
  // the reading state outlives the reading panel, so the clock must stop when the learner leaves it
  useEffect(() => { if (!readingActive || readingDone || view !== "articles") return; const timer = setInterval(() => { if (!away()) setReadingSeconds(s => s + 1); }, 1000); return () => clearInterval(timer); }, [readingActive, readingDone, view]);

  // the rows of the category with each practised value once, like the ladder built from them:
  // the library grid listed contamination's 污染 beside pollution's, and the pager compared the
  // deduped ladder with this list and printed 1231 / 1233 as if a rung had narrowed it
  const activeWords = useMemo(() => practisedOnce(category === "all" ? words : words.filter(item => item.category === category), lang), [category, words, lang]);
  // the library's counts say the same: the header, the category tabs and 🌐 printed the row
  // count (3879) beside a pager that ends at 3851 for a Chinese learner
  const catCount = useMemo(() => Object.fromEntries(CATEGORIES.map(c => [c, practisedOnce(c === "all" ? words : words.filter(item => item.category === c), lang).length])) as Record<WordFilter, number>, [words, lang]);
  const ladder = useMemo(() => buildLadder(words, zhMap, lang, zhStep, category), [words, zhMap, lang, zhStep, category]);
  const ladderWords = ladder.list;
  // the rung admits fewer words than the category holds, and the library still
  // lists all of them — say so instead of printing the narrowed number alone
  const ladderNarrowed = source === "trio" && !ladder.broad && ladderWords.length < activeWords.length;
  // a phone's suggestion puts a space behind the word: "makan " lost half of makan's matches
  const query = search.trim().toLowerCase();
  const filtered = useMemo(() => activeWords.filter(w => `${w.en} ${w.id} ${w.zh}`.toLowerCase().includes(query)), [activeWords, query]);
  const wordByEn = useMemo(() => new Map(words.map(w => [w.en, w])), [words]);
  // a topic word's reading when zh-pinyin.json has no entry for it (one added since its last rebuild): the card's
  // own reading line falls back to the row's pinyin, and the 选汉字 homophone exclusion must read
  // the same way — 蜜蜂 (no entry) sat beside 密封 under one "mì fēng", a coin toss that buzzed
  const zhRowPinyin = useMemo(() => { const m = new Map<string, string>(); for (const w of words) { const z = wordValue(w, "zh"); if (z && w.pinyin && !m.has(z)) m.set(z, w.pinyin); } return m; }, [words]);
  // the topic word a key names, or nothing when the key belongs to a dictionary
  // a key under an English headword corrected since resolves to the corrected word until the key
  // migration has moved it (a dictionary that could not be fetched holds the pass back), so the
  // review and the 错词本 never take it for a removed word in the meantime
  const trioOf = (key: string) => { const en = trioEn(key); return en ? wordByEn.get(en) || (EN_RENAMES[en] ? wordByEn.get(EN_RENAMES[en]) : undefined) : undefined; };


  const sourceKey = source === "trio" ? trioChapterKey(category, lang, zhStep) : source;
  // the word within a topic chapter is kept per learning language: trioChapterKey names the language
  // only on a zh rung, so English, Indonesian and 汉字 shared "trio:daily" in ketiklab-position and a
  // language change reset the place to word 1 under that shared key — the English learner at 08/20
  // who looked at the Indonesian list came back to 01/20. The chapter itself stays shared (it is
  // synced and restored from backups under its own key); a dictionary is one list in one language
  const posKey = source === "trio" ? `${sourceKey}@${lang}` : sourceKey;

  // the chapter saved for a list; exitReview reads it too, since the restore effect below
  // sits out a review, and the list current at its end may not be the one it started from
  // ketiklab-chapters as an object: a backup or a cloud row may hold a string or an array
  // there, and writing a key into that never stuck, so every reload went back to chapter 1
  const readChapters = (): Record<string, unknown> => {
    try { const p: unknown = JSON.parse(localStorage.getItem("ketiklab-chapters") || "{}"); return p && typeof p === "object" && !Array.isArray(p) ? p as Record<string, unknown> : {}; } catch { return {}; }
  };
  // a synced or hand-edited 1e999 came through Math.floor(Infinity) || 0 as Infinity
  // and a boolean (Number(true) = 1) opened chapter 2: only a number or a string that spells one
  const savedChapter = (key: string) => { const raw = readChapters()[key]; const n = typeof raw === "number" || typeof raw === "string" ? Math.floor(Number(raw)) : 0; return Number.isFinite(n) && n > 0 ? n : 0; };
  // the word within the chapter, kept per list in its own key (ketiklab-position, this device
  // only): the chapter came back after a reload but the learner was put on its first word
  // again, 04/20 → 01/20, and the words already passed came round once more
  // ...with the chapter it was reached in: the chapter is synced, restored from a backup and
  // cleared by 重置进度, the position is none of these, so a position kept from chapter 3
  // opened chapter 1 (after the reset) or chapter 6 (after a restore) at its word 16, and the
  // 15 words before it were never shown. A position saved for another chapter is word 1.
  // (a bare number is the shape written before the chapter was kept: taken as it is)
  const readPositions = (): Record<string, unknown> => {
    try { const p: unknown = JSON.parse(localStorage.getItem("ketiklab-position") || "{}"); return p && typeof p === "object" && !Array.isArray(p) ? p as Record<string, unknown> : {}; } catch { return {}; }
  };
  // a topic list's place saved before it was kept per language (under the bare chapter key) is read
  // by the language that comes to it first, and goes once that language writes its own (writePosition).
  // Only a topic key has one: a dictionary's or the favourites' key is the list's id, whatever it spells
  const legacyPosKey = (key: string) => { const at = key.lastIndexOf("@"); return key.startsWith("trio:") && at > 0 ? key.slice(0, at) : null; };
  // ...and the language that comes to it first claims it at once, under its own key: read but left
  // where it was, it was read again by the next language the learner looked at, whose first word
  // typed then dropped it — and the language that had it came back to word 1. (The restore effect
  // calls this; a review sits that effect out, and exitReview reads through positionOf instead)
  const claimLegacyPosition = (key: string) => {
    const old = legacyPosKey(key); if (!old) return;
    try { const m = readPositions(); if (key in m || !(old in m)) return; writePosition(m, key, m[old]); } catch { /* ignore */ }
  };
  const positionOf = (key: string): unknown => { const m = readPositions(), old = legacyPosKey(key); return key in m || !old ? m[key] : m[old]; };
  const writePosition = (m: Record<string, unknown>, key: string, v: unknown) => {
    m[key] = v;
    const old = legacyPosKey(key); if (old) delete m[old];
    localStorage.setItem("ketiklab-position", JSON.stringify(m));
  };
  const clampPos = (v: unknown) => Math.min(19, Math.max(0, Math.floor(Number(v)) || 0));
  const savedPosition = (key: string, ch: number) => {
    const v = positionOf(key);
    if (v && typeof v === "object") { const p = v as { ch?: unknown; pos?: unknown }; return Number(p.ch) === ch ? clampPos(p.pos) : 0; }
    return clampPos(v);
  };
  // ...and the chapter's tally beside it: a reload (or the installed app closed and reopened)
  // half-way through a chapter brought the word back but not the words done, missed and the
  // seconds spent before it, so the finish card reported the words after the reload alone
  // ("10 词 · 0 错" after 1 missed and 1 skipped before it) with no 练习错词 button. The words that
  // come back tomorrow are part of it: left out, the card of a chapter reloaded after 5 words
  // counted all 20 as done and promised 15 of them
  const savedSlip = (key: string, ch: number, pos: number) => {
    const v = positionOf(key);
    if (!v || typeof v !== "object") return "";
    const p = v as { ch?: unknown; pos?: unknown; slip?: unknown };
    return Number(p.ch) === ch && Number(p.pos) === pos && validMistakeKey(p.slip) ? currentKey(p.slip) : "";
  };
  const savedTally = (key: string, ch: number) => {
    const v = positionOf(key);
    if (!v || typeof v !== "object") return null;
    const p = v as { ch?: unknown; done?: unknown; wrong?: unknown; el?: unknown; skip?: unknown; tm?: unknown };
    if (Number(p.ch) !== ch) return null;
    const done = Math.min(20, Math.max(0, Math.floor(Number(p.done)) || 0));
    const skipped = Math.min(20 - done, Math.max(0, Math.floor(Number(p.skip)) || 0));
    const el = Math.max(0, Math.floor(Number(p.el)) || 0);
    // a chapter gone through on 认读 comes back with its time alone (the position write keeps it)
    if (!done && !skipped && !el) return null;
    // (under the current headwords: a word missed before a rename was graded as clean after it, and the finish card
    // printed the old key)
    const wrong = (done || skipped) && Array.isArray(p.wrong) ? Array.from(new Set(p.wrong.filter(validMistakeKey).map(currentKey))).slice(0, 20) : [];
    // only a count made today: of a chapter left half-way last night, the words typed then come back today
    const t = (p.tm && typeof p.tm === "object" ? p.tm : {}) as { day?: unknown; n?: unknown };
    const tomorrow = t.day === dayBoundary() ? Math.min(done, Math.max(0, Math.floor(Number(t.n)) || 0)) : 0;
    return { done, wrong, el, skipped, tomorrow };
  };
  const readSavedReading = (): { id: string; line: number; auto: boolean } | null => {
    try {
      const p: unknown = JSON.parse(localStorage.getItem("ketiklab-reading") || "null");
      if (!p || typeof p !== "object" || Array.isArray(p)) return null;
      const { id, line, auto } = p as { id?: unknown; line?: unknown; auto?: unknown };
      return typeof id === "string" && id ? { id, line: Math.max(0, Math.floor(Number(line)) || 0), auto: auto === true } : null;
    } catch { return null; }
  };
  // the word a place was saved on (its `w`), found again in a list whose rows changed under its number: words
  // withdrawn before it moved the learner on, past up to 97 words never shown. Null when there is nothing to
  // follow: the word stands at its number, the list holds it no more, or the place has no word with it yet
  // (without zh-pinyin.json a Chinese step shows the whole category instead of its own words: no place is read off that)
  const noLevels = () => source === "trio" && lang === "zh" && zhStep !== "hanzi" && !Object.keys(zhMap).length;
  const placeByWord = (key: string, ch: number, pos: number): { ch: number; pos: number } | null => {
    if (noLevels()) return null;
    const v = positionOf(key) as { ch?: unknown; w?: unknown } | undefined, list = activeItemsRef.current;
    if (!v || typeof v !== "object" || Number(v.ch) !== ch || !validMistakeKey(v.w)) return null;
    const id = currentKey(v.w), is = (it?: PracticeItem) => !!it && `${it.lang}:${it.key}` === id;
    if (is(list[ch * 20 + pos])) return null;
    const at = list.findIndex(is);
    // withdrawals moved a place by up to 380 rows since October; a word further off was moved itself (liat went to the
    // back of the list, harbour into harbor's row), and following it skipped 185 chapters
    return at < 0 || Math.abs(at - (ch * 20 + pos)) > 450 ? null : { ch: Math.floor(at / 20), pos: at % 20 };
  };
  // ...and a place saved without one gets the word it shows: on the first load after an update the worker still
  // answers with the lists its number was counted in
  const nameSavedPlace = (key: string, ch: number, pos: number) => {
    const it = activeItemsRef.current[ch * 20 + pos], v = positionOf(key) as { ch?: unknown; pos?: unknown; w?: unknown; done?: unknown; skip?: unknown; slip?: unknown } | undefined;
    // (a chapter not begun yet goes by its number: by its first word it became the end of the chapter just finished)
    if (noLevels() || !pos && !v?.done && !v?.skip && !v?.slip) return;
    if (!it || !v || typeof v !== "object" || Number(v.ch) !== ch || clampPos(v.pos) !== pos || validMistakeKey(v.w)) return;
    try { writePosition(readPositions(), key, { ...v, w: `${it.lang}:${it.key}` }); } catch { /* ignore */ }
  };
  // the chapter's tally goes with a place that moved: into another chapter it is another twenty words' and starts
  // afresh, within the chapter it loses the words that left it before the place (a missed one is in the 错词本)
  const followPlace = (from: { ch: number; pos: number }, to: { ch: number; pos: number }) => {
    if (to.ch === from.ch) {
      const left = Math.max(0, from.pos - to.pos), here = new Set(activeItemsRef.current.slice(to.ch * 20, to.ch * 20 + 20).map(it => `${it.lang}:${it.key}`));
      if (left) setChDone(n => Math.max(0, n - left));
      setChWrongKeys(ks => ks.every(k => here.has(k)) ? ks : ks.filter(k => here.has(k)));
      return;
    }
    setChapter(to.ch); writeChapter(sourceKey, to.ch);
    setChDone(0); setChSkipped(0); setChWrongKeys([]); resetTomorrow(); chapterStart.current = secondsRef.current;
  };
  // the restore below sets the index from storage; the write effect after it must not first
  // store the index of the render that preceded the restore (0 on load, 0 after a list change)
  const skipPositionWrite = useRef(false);
  // the word the advance timer will move to once the 320 ms done window closes, from the moment
  // the word is judged: the pass is counted then, but the position moved only when the timer
  // fired, so a reload inside the window brought the counted word back and counted it again.
  // Cleared by the timer (the index then says the same) and by every path that leaves the word
  // inside the window (resetWordRun), which writes the position the card actually shows
  const nextPos = useRef<number | null>(null);
  const [judged, setJudged] = useState(0);
  // a slip on the word in hand is kept with the place too (ketiklab-position's slip): noteSlip writes
  // the lapse and the 错词本 entry at once, but the slip itself lived in a ref, so a reload before the
  // word was finished brought the word back clean — retyped right, the finish card said 0 missed and
  // 100%, and the clean answer promoted the word that had just lapsed and took it out of the 错词本.
  // slipMark re-runs the position write when a slip is noted; restoredSlip carries a restored slip
  // past the [index] reset that the restore's own setIndex triggers
  const [slipMark, setSlipMark] = useState(0);
  const restoredSlip = useRef("");
  // the list as rendered, for the effect above: activeItems itself is derived further down
  const activeItemsRef = useRef<PracticeItem[]>([]);
  // what the list and the pool of 选汉字 were last made of (remade)
  const itemsMade = useRef<{ deps: unknown[]; value: PracticeItem[] } | null>(null);
  const poolMade = useRef<{ deps: unknown[]; value: string[] } | null>(null);
  // the chapter and position the [sourceKey] effect restored before the list was here, for the
  // clamp effect below: it used to read `chapter` and `index` from its own render, and when the
  // list arrived in the same commit (a saved dictionary resolving with setSource) it saw the old
  // list's chapter 0, found 20 words there and gave up — the stale chapter 999 then stood, the
  // view clamped to the last chapter but the position written under 999 and words 1–5 never shown
  const clampAt = useRef<{ ch: number; pos: number; shown?: boolean } | null>(null);
  // restore chapter per source, and reset the chapter run when switching source/category
  useEffect(() => {
    // a review session is its own list: picking another rung or learning language
    // changes the key but not the words, so the session keeps its place and its tally
    if (reviewKeys) return;
    claimLegacyPosition(posKey);
    const ch = pendingChapter.current ?? savedChapter(sourceKey);
    pendingChapter.current = null;
    setChapter(ch);
    finishedBeforeReview.current = null;
    // the tally saved with the position comes back with it (a position handed over directly
    // is a fresh run of the chapter, as choosing the list anew is)
    const kept = pendingIndex.current == null ? savedTally(posKey, ch) : null;
    setChapterFinished(false); setChDone(kept?.done ?? 0); setChSkipped(kept?.skipped ?? 0); resetTomorrow(kept?.tomorrow ?? 0); setChWrongKeys(kept?.wrong ?? []); setWrongCountWord(0);
    chapterStart.current = secondsRef.current - (kept?.el ?? 0);
    skipPositionWrite.current = true;
    // a position handed over directly is final: a clamp left behind by a list that never
    // arrived must not fire when this one does
    if (pendingIndex.current != null) { setIndex(pendingIndex.current); pendingIndex.current = null; pendingChapter.current = null; clampAt.current = null; }
    else {
      // a list that lost words since the position was saved: its last word, not a wrap-round;
      // a list still on its way (words.json, a dictionary file) is clamped when it arrives
      // ...and the word the place was saved on goes before its number (placeByWord)
      const inChapter = activeItemsRef.current.slice(ch * 20, ch * 20 + 20).length, pos = savedPosition(posKey, ch);
      const moved = placeByWord(posKey, ch, pos);
      clampAt.current = moved || inChapter ? null : { ch, pos };
      const at = moved ? moved.pos : inChapter ? Math.min(pos, inChapter - 1) : pos;
      if (moved) followPlace({ ch, pos }, moved); else nameSavedPlace(posKey, ch, pos);
      // the slip saved on that word comes back with it (graded against the word's own id, so a list
      // that changed under the place grades nothing with it); none saved leaves a slip in hand alone,
      // as a rung change keeps it
      const slip = moved || at === pos ? savedSlip(posKey, ch, pos) : "";
      if (slip) { slipOn.current = slip; restoredSlip.current = at !== index ? slip : ""; }
      setIndex(at);
    }
    setTyped("");
    resetWordRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posKey]);
  // remember the word the learner is on; a finished chapter starts over on the next visit,
  // as it did before, instead of landing on its last word with the summary card gone
  useEffect(() => {
    if (skipPositionWrite.current) { skipPositionWrite.current = false; return; }
    if (reviewKeys) return;
    try {
      const m = readPositions();
      const pos = chapterFinished ? 0 : nextPos.current ?? index % 20;
      // a finished chapter starts over, so its tally is not kept either
      // ...and inside the 320 ms done window the word is judged but its count still waits in the
      // advance timer: the position had moved on (nextPos) while done stayed behind, so a reload
      // in the window brought the next word back with the chapter one word short (and a slip on
      // the judged word missing from its 错词). The judged word counts here as the timer will —
      // that is, not when it was only recognised on 认读 or answered after a TAB peek (advanceOrFinishChapter's answered).
      // Its last word ends the chapter: the card writes a fresh start then, as the finish card does
      const pending = !chapterFinished && nextPos.current !== null;
      const endsChapter = pending && nextPos.current === 0;
      const done = chapterFinished || endsChapter ? 0 : chDone + (pending && (hadWrong.current || slipOn.current === wordId || (!recognizeOnly && peeked.current !== wordId)) ? 1 : 0);
      const wrong = chapterFinished || endsChapter ? [] : pending && (hadWrong.current || slipOn.current === wordId) ? Array.from(new Set([...chWrongKeys, wordId])) : chWrongKeys;
      const skipped = chapterFinished || endsChapter ? 0 : chSkipped;
      // a slip on the word still being typed (a judged word's slip is in wrong above)
      const slip = !chapterFinished && !pending && slipOn.current && slipOn.current === wordId ? wordId : "";
      // the words of the chapter that come back tomorrow, with the day that is counted from (savedTally).
      // A row lands after the word was judged and written here, so the count re-runs this effect
      const tm = chapterFinished || endsChapter || !chTomorrow ? undefined : { day: tomorrowDay.current, n: chTomorrow };
      const cur = m[posKey] as { ch?: unknown; pos?: unknown; w?: unknown; done?: unknown; wrong?: unknown; skip?: unknown; slip?: unknown; tm?: unknown } | undefined;
      // the word at that number goes with it (placeByWord). A place whose list has not arrived, or has and was not
      // looked at yet (clampAt, settled further down), keeps the word it was saved with
      const on = activeItemsRef.current[chapter * 20 + pos], stays = !!cur && typeof cur === "object" && cur.ch === chapter && cur.pos === pos;
      const w = chapterFinished || endsChapter || !pos && !done && !skipped && !slip ? ""
        : on && !noLevels() && !(stays && clampAt.current) ? `${on.lang}:${on.key}` : stays && typeof cur.w === "string" ? cur.w : "";
      if (cur && typeof cur === "object" && cur.ch === chapter && cur.pos === pos && (cur.w ?? "") === w && (cur.done ?? 0) === done && (cur.skip ?? 0) === skipped && JSON.stringify(cur.wrong ?? []) === JSON.stringify(wrong) && (cur.slip ?? "") === slip && JSON.stringify(cur.tm) === JSON.stringify(tm)) return;
      // another tab (or the installed app beside a browser tab) moved this list to another chapter:
      // neither key is in the storage listener, and this tab's write, under its own chapter, left
      // the stored chapter and position disagreeing — the next visit opened the other tab's chapter
      // at word 1, both places lost. The chapter saved last wins its word too; this tab's word stays
      // on its card until it writes a chapter of its own (every in-tab chapter change writes first)
      if (savedChapter(sourceKey) !== chapter) return;
      // a chapter gone through on 认读 has its clock and no tally (recognition is no answer): its time
      // is kept with the place too, or a reload half-way lost the time spent before it from the card
      // (the skips beside the words done, only when there are any: the record keeps its shape otherwise)
      writePosition(m, posKey, done || skipped || pos || slip ? { ch: chapter, pos, ...(w ? { w } : {}), done, wrong, el: Math.max(0, secondsRef.current - chapterStart.current), ...(skipped ? { skip: skipped } : {}), ...(slip ? { slip } : {}), ...(tm ? { tm } : {}) } : { ch: chapter, pos, ...(w ? { w } : {}) });
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, posKey, chapterFinished, chapter, judged, chDone, chSkipped, chWrongKeys.length, slipMark, chTomorrow]);
  // the favourites moved under a review started over them (★ on a review word puts it at the front, an
  // unstar in another tab): the saved place follows the word the review was started on. The position
  // write sits reviews out and wordBeforeReview is a ref, so exitReview alone could follow the word; a
  // reload inside the review reopened the list by its stale index, on a word already answered
  useEffect(() => {
    const was = wordBeforeReview.current;
    if (!reviewKeys || source !== "fav" || !was || was.key !== sourceKey) return;
    // a finish card the review was started over comes back as it was (exitReview), not a word
    if (finishedBeforeReview.current?.key === sourceKey) return;
    const at = activeItemsRef.current.findIndex(it => `${it.lang}:${it.key}` === was.id);
    if (at < 0) return;
    const ch = Math.floor(at / 20), pos = at % 20;
    // (the place is read and written under posKey, as every other reader and writer of
    // ketiklab-position does: for the favourites it is their id, the same in every language)
    try {
      const m = readPositions();
      const cur = positionOf(posKey) as { ch?: unknown; pos?: unknown } | undefined;
      const curCh = cur && typeof cur === "object" ? Number(cur.ch) : savedChapter(sourceKey);
      const curPos = cur && typeof cur === "object" ? cur.pos : cur;
      if (curCh === ch && curPos === pos && savedChapter(sourceKey) === ch) return;
      // the tally saved with the place stays with its chapter; a word carried into another one starts it afresh
      writePosition(m, posKey, cur && typeof cur === "object" && curCh === ch ? { ...cur, ch, pos, w: was.id } : { ch, pos, w: was.id });
      writeChapter(sourceKey, ch);
    } catch { /* ignore */ }
    // (on a change of the favourites only: the review's start leaves the place as the list saved it)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favorites]);
  // the reading and the line in hand; a finished piece starts over on the next visit, as a
  // finished chapter does. Nothing is written before the readings have arrived and the saved
  // piece has been restored, or the empty first render would wipe it
  // ...and nothing before the reading view has been opened: the default piece was written for
  // every learner the moment the readings arrived, reading or not
  const readingSeen = useRef(ENTRY.view === "articles");
  useEffect(() => {
    if (!readingId) return;
    if (view === "articles") readingSeen.current = true;
    if (!readingSeen.current) return;
    // auto marks a piece the app picked (the default, a filter's jump) and the learner has not
    // chosen or typed in: the restore keeps it following the learning language
    const auto = readingDefaulted.current && !readingLine && !readingDone;
    try { localStorage.setItem("ketiklab-reading", JSON.stringify(auto ? { id: readingId, line: 0, auto } : { id: readingId, line: readingDone ? 0 : readingLine })); } catch { /* ignore */ }
  }, [readingId, readingLine, readingDone, view]);
  // a list read from the server joins the one in hand: a word this tab could find before stays findable until it reloads
  const keepRows = (d: DictInfo, rows: DictEntry[]) => {
    const names = new Set(rows.map(e => e.name));
    dictCache.current.set(d.id, [...rows, ...(dictCache.current.get(d.id) ?? []).filter(e => !names.has(e.name))]);
  };
  // the restored position meets its list only now (words.json, a dictionary file or the
  // favourites arrived after the [sourceKey] effect): past the chapter's end, its last word
  // ...but the list may be the copy from before a release that made it longer (the worker's, or a tab's since
  // yesterday): chapter 140 was stored back as 132. So it is read from the server once before the place gives
  // way, and an answer that does not come leaves the saved place alone, whatever the card shows meanwhile: the last
  // chapter, with nothing stored (the write effect stands down while the saved chapter is another). The learner may
  // be typing there, or have chosen a chapter, when the answer comes: then the card stays as it is
  const freshened = useRef(new Map<string, "asked" | "read" | "failed">());
  const [freshTick, setFreshTick] = useState(0);
  const cardNow = useRef({ index, chapterFinished }); cardNow.current = { index, chapterFinished };
  const cardInUse = () => cardNow.current.index !== 0 || cardNow.current.chapterFinished || cardTouched();
  useEffect(() => {
    const at = clampAt.current;
    if (!at || reviewKeys) return;
    const moved = placeByWord(posKey, at.ch, at.pos);
    // the saved chapter after all, with its tally and the slip on its word
    const back = (pos: number) => {
      const t = savedTally(posKey, at.ch), slip = savedSlip(posKey, at.ch, at.pos);
      setChapter(at.ch); setChDone(t?.done ?? 0); setChSkipped(t?.skipped ?? 0); setChWrongKeys(t?.wrong ?? []); resetTomorrow(t?.tomorrow ?? 0);
      chapterStart.current = secondsRef.current - (t?.el ?? 0);
      if (pos !== index) restoredSlip.current = slip; else slipOn.current = slip;
      setIndex(pos);
    };
    if (moved && at.shown) { clampAt.current = null; back(moved.pos); followPlace(at, moved); return; }
    if (moved) {
      clampAt.current = null;
      // (the slip restored on that word stays with it past the [index] reset)
      if (moved.pos !== index) restoredSlip.current = slipOn.current;
      setIndex(moved.pos); followPlace(at, moved);
      return;
    }
    const n = activeItemsRef.current.slice(at.ch * 20, at.ch * 20 + 20).length;
    // the list is here but the saved chapter lies past its end (the favourites shrank elsewhere, the
    // chapter key synced and the position key not): the card shows the last chapter, and a position
    // saved for another chapter is word 1 — it used to be applied there, word 4 of 5 with 1–3 unseen.
    // The chapter itself is set and written to the last one: it stayed at the stale number (the
    // slice already clamped the view), so the position was written under it and every reload
    // landed on word 1 again until a chapter button was pressed
    if (!n) {
      const len = activeItemsRef.current.length;
      // ...and the tally restored for the stale chapter goes with it: carried over, the words done
      // and missed in the chapter that no longer exists were written under the clamped one, and a
      // list of 3 favourites typed cleanly ended with "5 个词 · 1 个错词" and a 练习错词 button
      if (!len) return;
      // (the favourites are this device's own: nothing to ask)
      const file = source === "fav" ? "" : dictInfo ? dictInfo.file : "words.json", asked = freshened.current.get(file);
      if (file && !asked) {
        const d = dictInfo, settle = (how: "read" | "failed") => { freshened.current.set(file, how); if (mounted.current) setFreshTick(k => k + 1); };
        freshened.current.set(file, "asked");
        // (a list that changed is not put under a word being typed, nor under a chapter chosen meanwhile: the place it
        // holds stays saved for the next visit)
        const take = (longer: boolean, put: () => void) => {
          if (!mounted.current || clampAt.current !== at) return;
          if (!cardInUse()) put(); else if (longer) clampAt.current = null;
        };
        (d ? freshJson<DictEntry[]>(file).then(data => { const rows = dictRows(d, data); if (!rows.length) throw new Error("empty list"); keepRows(d, rows); if (sourceRef.current === d.id) take(rows.length > at.ch * 20, () => setDictWords(rows)); })
          : freshJson<Word[]>(file).then(data => { const rows = wordRows(data); if (!rows.length) throw new Error("empty list"); take(rows.length > words.length, () => setWords(rows)); })).then(() => settle("read"), () => settle("failed"));
      }
      const last = Math.ceil(len / 20) - 1, empty = () => { setChDone(0); setChSkipped(0); setChWrongKeys([]); resetTomorrow(); chapterStart.current = secondsRef.current; };
      if (file && freshened.current.get(file) === "asked") {
        if (!at.shown) { at.shown = true; setIndex(0); setChapter(last); empty(); }
        return;
      }
      clampAt.current = null;
      if (at.shown && cardInUse()) { setChapter(last); if (asked !== "failed") writeChapter(sourceKey, last); return; }
      setIndex(0); setChapter(last); if (asked !== "failed") writeChapter(sourceKey, last); empty();
      return;
    }
    clampAt.current = null;
    if (at.shown) { back(Math.min(at.pos, n - 1)); return; }
    nameSavedPlace(posKey, at.ch, at.pos);
    if (at.pos >= n) setIndex(n - 1);
    // sourceKey too: a list switched to inside the session (a rung pill, 我的收藏, a category tab)
    // whose saved chapter lies past its end and equals the chapter already current changed none
    // of the other deps, so the clamp the [sourceKey] effect left never fired — the run opened
    // at the stale position with the first words never served, and wrote the stale chapter back
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, dictWords, favorites, zhMap, chapter, sourceKey, freshTick]);

  // before paint, not after: a wrong key that lands between the new word's render and a
  // passive effect was reset away, and the next wrong key on that word wrote a second lapse
  // ...unless the index moved under the same word: a favourite starred or unstarred in another tab
  // shifts the word's slot (favListChanged follows it, letters typed included), and the reset here
  // forgot the slip already noted on it — the word then finished as a clean pass, the finish card
  // said 0 错 and the accuracy rose while the 错词本 and the SRS held its lapse
  const sameWordMoved = useRef(false);
  useLayoutEffect(() => { if (sameWordMoved.current) { sameWordMoved.current = false; return; } setWrongCountWord(0); setReveal(false); setMeaningPeek(false); setLoopIx(0); hadWrong.current = false; peeked.current = ""; lapseRecorded.current = false; slipOn.current = restoredSlip.current; restoredSlip.current = ""; window.clearTimeout(imeHintTimer.current); setImeHint(imeCarried.current ? "latin" : false); setNoVoice(null); }, [index]);
  useEffect(() => { try { localStorage.setItem("ketiklab-days", JSON.stringify(dayCounts)); } catch { /* ignore */ } }, [dayCounts]);
  // the class on <html> gives the body the dark background too (the rubber-band area
  // above and below the app on phones), and index.html sets it before the app mounts; the browser's bar follows
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? THEME_COLOR.dark : THEME_COLOR.light);
  }, [dark]);
  // stored only once the learner picks a theme: one that follows the system is no choice to keep,
  // and written on mount, as it used to be, it pinned every visitor to the theme of the first visit
  useEffect(() => { if (savedDark === null) return; try { localStorage.setItem("ketiklab-dark", savedDark ? "1" : "0"); } catch { /* ignore */ } }, [savedDark]);
  // ...and until then a system that switches (dark mode at sunset) takes the page along
  useEffect(() => {
    if (savedDark !== null || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)"); const on = () => setSystemDark(mq.matches);
    on(); mq.addEventListener("change", on); return () => mq.removeEventListener("change", on);
  }, [savedDark]);
  useEffect(() => { try { localStorage.setItem("ketiklab-fav", JSON.stringify(favorites)); } catch { /* ignore */ } }, [favorites]);
  useEffect(() => { try { localStorage.setItem("ketiklab-input", inputMode); } catch { /* ignore */ } }, [inputMode]);
  useEffect(() => { try { localStorage.setItem("ketiklab-extra-meanings", extraMeanings); } catch { /* ignore */ } }, [extraMeanings]);
  useEffect(() => { try { localStorage.setItem("ketiklab-meaning-visibility", meaningVisibility); } catch { /* ignore */ } }, [meaningVisibility]);
  useEffect(() => { try { localStorage.setItem("ketiklab-hide-pron", hidePron ? "1" : "0"); } catch { /* ignore */ } }, [hidePron]);
  useEffect(() => { try { localStorage.setItem("ketiklab-name", profileName); } catch { /* ignore */ } }, [profileName]);
  useEffect(() => { try { localStorage.setItem("ketiklab-category", category); } catch { /* ignore */ } }, [category]);
  // a password-reset link, a sign-up confirmation link and the reload that follows a
  // cloud restore all land on the home view; cloud.ts asks for the account panel. It is the
  // landing view then, so it replaces the entry rather than adding one behind the learn view
  useEffect(() => onAccountWanted(() => setView("account", true)), [setView]);
  // the server signed this device out (a password changed elsewhere, cloud.ts sessionEnded): the learn view says
  // so until a sign-in or the account panel's 知道了, since the sync stopped without a word
  const [signedOutByServer, setSignedOutByServer] = useState(sessionEnded);
  useEffect(() => { setSignedOutByServer(sessionEnded()); return onSessionEnded(setSignedOutByServer); }, []);
  useEffect(() => {
    if (STANDALONE) return;
    try { if (localStorage.getItem("ketiklab-install") === "done") { setInstallDone(true); return; } } catch { /* ignore */ }
    const onPrompt = (e: Event) => { e.preventDefault(); installEvent.current = e as unknown as { prompt: () => void }; setCanInstall(true); };
    const onInstalled = () => { setInstallDone(true); try { localStorage.setItem("ketiklab-install", "done"); } catch { /* ignore */ } };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    // iOS never fires the event; its own two-step path is described instead
    if (IOS_SAFARI && COARSE) setCanInstall(true);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  // every view starts at its top: the scroll a long library or 错词本 list left behind stayed on
  // the learn view, where on a 320×568 phone it put the 选汉字 prompt behind the sticky header
  useEffect(() => { try { window.scrollTo(0, 0); } catch { /* ignore */ } }, [view]);
  // A favourite saved before glosses existed holds one meaning as text. Once its trio word
  // or dictionary is at hand it gets the glosses and follows the meaning choice like the
  // rest; the stored dict name was localized, so it is matched in all three languages.
  // Dictionaries are fetched for this only while the favourites are being practised.
  useEffect(() => {
    // not before the render passes the `if (!ready)` gate below: trioItem is declared after
    // it, so a render that returned early (words here, the Chinese level map still on its
    // way) left it uninitialised, and this effect, scheduled by that render, threw a
    // ReferenceError and blanked the page for a Chinese learner with a glossless favourite
    if (!words.length || (lang === "zh" && !zhMapSettled)) return;
    const byEn = new Map(words.map(w => [w.en, w]));
    // a topic favourite whose text is no longer the word its key names (a re-glossed first
    // sense): every favourite starred since glosses exist carries them, so the glossless test
    // alone let the re-gloss branch below go unreached for the realistic shape
    const staleText = (f: PracticeItem) => { if (f.dict) return false; const w = byEn.get(trioEn(f.key) ?? f.key); return !!w && trioItem(w, f.lang).text !== f.text; };
    if (!favorites.some(f => !f.glosses || staleText(f))) return;
    let alive = true;
    const dictOf = (f: PracticeItem) => f.dict ? dicts.find(d => d.lang === f.lang && (d.id === f.dictId || [d.name, d.name_id, d.name_en].includes(f.dict))) : undefined;
    (async () => {
      if (source === "fav") for (const d of dicts) {
        if (dictCache.current.has(d.id) || !favorites.some(f => !f.glosses && dictOf(f) === d)) continue;
        try { dictCache.current.set(d.id, await loadDict(d)); } catch { /* the snapshot stays */ }
        if (!alive) return;
      }
      if (!alive || !mounted.current) return;
      const upgrade = (f: PracticeItem): PracticeItem => {
        // a favourite starred under a first sense that has since been re-glossed kept typing
        // the retired word (位置 for site): its text follows the word its key names, as the
        // review and the 错词本 do; the star then matches the card again (isFav goes by text)
        if (!f.dict) {
          const w = byEn.get(trioEn(f.key) ?? f.key);
          if (w) { const cur = trioItem(w, f.lang); if (cur.text !== f.text) return { ...f, text: cur.text, sub: cur.sub, example: cur.example, glosses: trioGlosses(w, f.lang) }; }
        }
        if (f.glosses) return f;
        if (!f.dict) { const w = byEn.get(trioEn(f.key) ?? f.key); return w ? { ...f, glosses: trioGlosses(w, f.lang) } : f; }
        const d = dictOf(f), e = d && dictCache.current.get(d.id)?.find(x => x.name === f.key);
        // the old snapshot kept the English definition in example
        return d && e ? { ...f, dictId: d.id, glosses: dictGlosses(d, e), def: e.def || undefined, example: undefined } : f;
      };
      setFavorites(list => { const next = list.map(upgrade); return next.some((f, i) => f !== list[i]) ? next : list; });
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favorites, words, dicts, source, lang, zhMapSettled]);

  // Until 2026-10 a topic word was keyed "<lang>:<en>", the shape a dictionary entry uses,
  // so practising the Indonesian "udara" wrote its ladder, its star and its 错词本 entry
  // under "id:air" — where the dictionary word air (water) kept its own, and the two shared
  // one progress. Rows written under the old shape move into the topic namespace once per
  // device. Three keys are deliberately left alone: an "en:" row (the English word typed is
  // the headword itself, so it may be the English dictionary's — the practice loop adopts it
  // instead) and an "id:" row whose key an Indonesian list also holds as a headword (it
  // cannot be told from that dictionary word's own row, and moving it would take progress
  // belonging to another word). The flag is only written once the move has happened, so an
  // import or a cloud merge that brings old keys back is migrated on the next load.
  // The moves a set of held "<lang>:<key>" strings get under the topic-word namespace.
  // `moves` is every topic key among them; `keyed` leaves out those a dictionary of that
  // language also holds as a headword (an SRS row or a 错词本 entry is a bare key, and such
  // a key may be that dictionary word's: taking it would take another word's progress).
  // A favourite says which list it came from, so a topic one always moves (`moves`).
  // `unsafe` names a language whose dictionary could not be fetched: its keys stay put.
  const planKeyMoves = async (held: Set<string>) => {
    const moves = new Map<string, string>();
    for (const w of words) for (const lg of LANGS) {
      const from = `${lg}:${w.en}`;
      if (held.has(from)) moves.set(from, `${lg}:${TRIO}${w.en}`);
    }
    // a corrected English headword (EN_RENAMES): the topic key of every learning language, and the
    // older "<lang>:<old>" shape, go to the corrected word — not while a row still carries the old one
    for (const [old, en] of Object.entries(EN_RENAMES)) {
      const w = wordByEn.get(en); if (!w || wordByEn.has(old)) continue;
      for (const lg of LANGS) for (const from of [`${lg}:${TRIO}${old}`, `${lg}:${old}`]) if (held.has(from) && !moves.has(from)) moves.set(from, `${lg}:${TRIO}${w.en}`);
    }
    // a corrected dictionary headword (DICT_RENAMES), checked against the dictionaries below. `homes`
    // is the rows that hold the current one, for the star that moves there
    const dictMoves = new Set<string>();
    // a word corrected as a topic word and in a dictionary (accommodation): a bare key is the
    // dictionary's, while a topic star (renameFavs reads `moves` for it) goes to the topic word
    const both = new Map<string, string>();
    const homes = new Map<string, { d: DictInfo; e: DictEntry }[]>();
    for (const lg of LANGS) for (const [old, cur] of DICT_RENAMES[lg] ?? []) {
      const from = `${lg}:${old}`, to = `${lg}:${cur}`;
      if (old !== cur && held.has(from)) { (moves.has(from) ? both : moves).set(from, to); dictMoves.add(from); homes.set(to, []); }
    }
    // older still: a Chinese topic word was keyed by the hanzi typed ("实现", made "zh:实现"
    // by the database upgrade), the shape a zh-* dictionary entry uses — so such a row is
    // exempt in the same way an "id:" one is when a Chinese dictionary holds that headword,
    // and the three Chinese dictionaries are fetched for the check only when one exists
    let hanzi = false;
    // the hanzi of a first sense re-glossed since (zh:直走 for 笔直的, straight) goes to the
    // word it was practised as, before the current first senses are matched: 疲惫 was tired's
    // first sense when such keys were written and is exhaustion's now, and the pin names tired
    for (const [old, en] of Object.entries(ZH_RENAMES)) {
      const w = wordByEn.get(en); if (!w) continue;
      for (const from of [`zh:${old}`, old]) if (held.has(from) && !moves.has(from)) { moves.set(from, `zh:${TRIO}${w.en}`); hanzi = true; }
    }
    for (const w of words) {
      const hz = wordValue(w, "zh");
      const from = `zh:${hz}`;
      if (held.has(from) && !moves.has(from)) { moves.set(from, `zh:${TRIO}${w.en}`); hanzi = true; }
      // older still: the 错词本 of that time kept the hanzi with no language at all ("实现"),
      // which no lookup resolved — the entry was never listed and 开始复习 dropped it in silence
      if (held.has(hz) && !moves.has(hz)) { moves.set(hz, `zh:${TRIO}${w.en}`); hanzi = true; }
    }
    // the same era's bare key that is no topic word's first sense (一些: a dictionary
    // headword, or a sense re-glossed and not renamed) stayed bare, so 开始复习 wrote the
    // word again as zh:一些 and the 错词本 listed it twice: it gains its language here, and
    // the dictionary check below keeps that name when a Chinese dictionary holds it
    for (const k of held) if (k.indexOf(":") < 0 && /^[\u3400-\u9fff]+$/.test(k) && !moves.has(k)) { moves.set(k, `zh:${k}`); hanzi = true; }
    // a key with no language prefix is hanzi from that era: Chinese
    const langOf = (k: string) => { const i = k.indexOf(":"); return i < 0 ? "zh" : k.slice(0, i); };
    // a topic key ("<lang>:trio:<en>") is no dictionary's headword: it needs no dictionary check
    const isTrio = (k: string) => k.slice(k.indexOf(":") + 1).startsWith(TRIO);
    const langs = new Set(Array.from(moves.keys()).filter(k => !isTrio(k)).map(langOf));
    const taken = new Set<string>(Array.from(ID_WITHDRAWN, n => `id:${n}`));
    const unsafe = new Set<string>();
    for (const d of dicts) {
      // a Chinese headword is hanzi and can never be an English topic headword
      if (!langs.has(d.lang) || (d.lang === "zh" && !hanzi)) continue;
      let data = dictCache.current.get(d.id) || allDicts[d.id];
      if (!data) { try { data = await loadDict(d); dictCache.current.set(d.id, data); } catch { unsafe.add(d.lang); continue; } }
      for (const e of data) { const k = `${d.lang}:${e.name}`; taken.add(k); homes.get(k)?.push({ d, e }); }
    }
    const keyed = new Map(Array.from(moves).flatMap(([from, topic]): [string, string][] => {
      const to = both.get(from) ?? topic;
      if (isTrio(from)) return [[from, to]];
      if (unsafe.has(langOf(from))) return [];
      const full = from.includes(":") ? from : `zh:${from}`;
      // a dictionary rename moves only off a headword no dictionary holds, onto one a dictionary does
      if (dictMoves.has(from)) return !taken.has(from) && taken.has(to) ? [[from, to]] : [];
      // a Chinese dictionary holds the headword too: the row keeps its name (exempt, as an id:
      // row is), and a bare one at least gains its language, so it meets its "zh:" twin
      if (taken.has(full)) return full === from ? [] : [[from, full]];
      return [[from, to]];
    }));
    return { moves, keyed, unsafe, homes };
  };
  const mistakesOf = (state: { mistakes?: unknown }) => Array.isArray(state.mistakes) ? state.mistakes.filter(validMistakeKey) : [];
  // a dictionary favourite moves only by a dictionary rename that passed its check (`keyed`), and
  // its text with it: a dictionary star types its headword (key and text are both e.name), so a
  // star moved to id:mi that kept the text "mie" still taught the old spelling from 我的收藏, and
  // the card for mi showed ☆ (isFav goes by text). The word may live in another list than the old
  // spelling did (flavour was in en-upper, flavor is in en-plus): the star takes that row, with its
  // list, transcription and meanings, or 我的收藏 went on showing the withdrawn row's
  const starMoves = (f: PracticeItem) => !f.dict || dictRename(f.lang, f.key) !== undefined;
  const renameFavs = (favs: PracticeItem[], { moves, keyed, homes }: { moves: Map<string, string>; keyed: Map<string, string>; homes: Map<string, { d: DictInfo; e: DictEntry }[]> }) => {
    const seen = new Set<string>();
    return favs
      .map(f => {
        const to = !starMoves(f) ? undefined : (f.dict ? keyed : moves).get(`${f.lang}:${f.key}`);
        if (!to) return f;
        const key = to.slice(to.indexOf(":") + 1);
        if (!f.dict) return { ...f, key };
        // a row read from a file older than the rename (`was`) may stand in a list that holds the word no more
        const all = homes.get(to) ?? [], now = all.filter(r => !r.e.was), rows = now.length ? now : all, row = rows.find(r => r.d.id === f.dictId) ?? rows[0];
        return { ...f, key, ...(f.text === f.key ? { text: key } : {}), ...(row ? { dict: row.d.name, dictId: row.d.id, sub: dictSub(row.d, row.e), glosses: dictGlosses(row.d, row.e), def: row.e.def || undefined, example: undefined } : {}) };
      })
      .filter(f => { const id = `${f.dict ? f.dictId || f.dict : TRIO}${f.lang}:${f.key}`; if (seen.has(id)) return false; seen.add(id); return true; });
  };
  // The cloud copy is compared and merged by key, so a copy pushed before the namespace
  // (or by a device that has not migrated yet) goes through the same decision first:
  // otherwise its "id:achieve" and this device's "id:trio:achieve" never meet (cloud.ts)
  useEffect(() => {
    if (!words.length || !dicts.length) return;
    setProgressNormalizer(async (blob: ProgressBlob) => {
      const parse = (v: unknown) => { if (typeof v !== "string") return null; try { return JSON.parse(v) as unknown; } catch { return null; } };
      const st = parse(blob["ketiklab-state"]);
      const state = st && typeof st === "object" && !Array.isArray(st) ? st as Record<string, unknown> : null;
      const stored = state ? mistakesOf(state) : [];
      const favs = cleanFavorites(parse(blob["ketiklab-fav"]) ?? []);
      // ...and the tombstones (cloud.ts FAV_OFF_KEY): a star that moved with its tombstone left behind came back
      const held = new Set<string>([...stored, ...favs.filter(starMoves).map(f => `${f.lang}:${f.key}`), ...favOffs(blob[FAV_OFF_KEY]).keys()]);
      const plan = await planKeyMoves(held), { moves, keyed } = plan;
      if (!moves.size) return blob;
      const out = { ...blob };
      if (state) out["ketiklab-state"] = JSON.stringify({ ...state, mistakes: Array.from(new Set(stored.map(k => keyed.get(k) || k))) });
      const offs = renameFavOffs(blob[FAV_OFF_KEY], keyed);
      if (typeof blob["ketiklab-fav"] === "string") out["ketiklab-fav"] = JSON.stringify(keepMovedStars(renameFavs(favs, plan), offs, [...moves.values(), ...keyed.values()]));
      if (offs !== undefined) out[FAV_OFF_KEY] = offs;
      return out;
    });
    return () => setProgressNormalizer(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, dicts]);
  useEffect(() => {
    if (!words.length || !dicts.length || migratingKeys) return;
    // v3: the migration learnt to move bare hanzi keys and re-glossed first senses, so a
    // device that finished the v2 pass goes through it once more; v4.<n>: and the bare hanzi
    // keys that are no topic word, with n the renames list's size (see KEYS_FLAG)
    try { if (localStorage.getItem("ketiklab-keys") === KEYS_FLAG) return; } catch { return; }
    migratingKeys = true;
    let alive = true;
    const read = <T,>(key: string, fallback: T): T => { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : fallback; } catch { return fallback; } };
    (async () => {
      try {
        // the stored values, not the state: this runs beside a session that may be writing
        const stored = mistakesOf(read("ketiklab-state", {}));
        const favs = cleanFavorites(read<unknown[]>("ketiklab-fav", []));
        // a refused database read must not pass for "nothing to move": the SRS rows then wait
        // (the flag stays unset), but the favourites and the 错词本 live in localStorage and
        // still move — with IndexedDB blocked they used to keep their old keys on every load,
        // so the card showed ☆ for a starred word and ★ added it a second time
        const records = await getAllRecords().catch((): null => null);
        if (!alive) return;
        const held = new Set<string>([...(records || []).map(r => r.en), ...stored, ...favs.filter(starMoves).map(f => `${f.lang}:${f.key}`), ...favOffs(JSON.stringify(read(FAV_OFF_KEY, {}))).keys()]);
        const plan = await planKeyMoves(held), { moves, keyed, unsafe } = plan;
        // nothing of the old shape here: leave the flag unset so a later import still migrates
        if (!moves.size) return;
        if (!alive || !mounted.current) return;
        if (records && keyed.size) await renameRecords(Array.from(keyed));
        if (!alive || !mounted.current) return;
        // read again at the moment of the write: the session may have added a mistake or a
        // star while the dictionaries were being fetched, and a snapshot would drop it
        const state = read<Record<string, unknown>>("ketiklab-state", {});
        const nextMistakes = Array.from(new Set(mistakesOf(state).map(k => keyed.get(k) || k)));
        // the un-favourite tombstones follow their stars, by the moves a bare key gets (a tombstone does not
        // say which list its star came from, so "id:air" stays when a dictionary holds air, as a 错词本 key does)
        const nextOffs = renameFavOffs(localStorage.getItem(FAV_OFF_KEY), keyed);
        const nextFavs = keepMovedStars(renameFavs(cleanFavorites(read<unknown[]>("ketiklab-fav", [])), plan), nextOffs, [...moves.values(), ...keyed.values()]);
        // written here rather than left to the state effects: the flag below must not
        // outlive the lists it describes, so both land before it and a refusal throws
        localStorage.setItem("ketiklab-state", JSON.stringify({ ...state, mistakes: nextMistakes }));
        localStorage.setItem("ketiklab-fav", JSON.stringify(nextFavs));
        if (nextOffs !== undefined) localStorage.setItem(FAV_OFF_KEY, nextOffs);
        if (!unsafe.size && records) localStorage.setItem("ketiklab-keys", KEYS_FLAG);
        setMistakes(nextMistakes);
        setFavorites(nextFavs);
        favListChangedRef.current(nextFavs);
        refreshSrs();
      } catch {
        // a failed attempt leaves the flag unset and is retried on the next load
      } finally { migratingKeys = false; }
    })();
    return () => { alive = false; };
  }, [words, dicts]);

  // only the words gate the app: the reading view renders its own waiting state, so a
  // slow or failed readings.json no longer holds the first practice word
  const ready = words.length > 0;
  // ...and the Chinese level map no longer gates it either. Without the map every word is level 4
  // and the 认读 rung would offer the whole library, so the learn view waits for it — but only the
  // learn view: with the map in `ready`, an id / en learner who switched to Chinese (header select,
  // settings page, a ?lib=zh-core link) saw the whole app, settings page included, replaced by the
  // loading screen for a round trip. A failed fetch settles too (useZhMap), so this cannot hang.
  // The lists below are built from the unsettled map meanwhile: they are not shown, and not handed
  // to the restore / clamp effects (activeItemsRef) until the map lands — exactly what the early
  // return used to do, since the ref assignment sits after it
  // ...and the frame before the zhNeeded latch flips counts as waiting too: `settled` is true
  // while the map is not needed, so the first render after a switch to Chinese built the ladder
  // from an empty map (every word level 4, 82 chapters) and handed that list to the effects
  // ...and a review holding a Chinese row for a learner of another language: the map is fetched only
  // once 开始复习 sets reviewKeys, and the frames before it landed drew the 打拼音 word as an IME box
  // (no pinyin known yet) that stripped the letters typed into it
  // ...and the favourites list of such a learner when a Chinese word is starred: the same frames,
  // the same IME box, the same lost letters — the latch above already names this third path
  const zhWaiting = (lang === "zh" || (reviewKeys ?? []).some(k => k.startsWith("zh:")) || (source === "fav" && favorites.some(f => f.lang === "zh"))) && (!zhNeeded || !zhMapSettled);

  // the first-visit dialog is drawn in both branches below: a ?lib=zh-core link opened by a visitor
  // whose remembered learning language was not Chinese had the dialog open when the manifest flipped
  // the language, the gate below replaced the whole tree with the loading screen until the level map
  // landed, and the dialog came back fresh — every pick gone. Keyed, so that the two branches' different
  // sibling lists reconcile to the one dialog instance (by index it still remounted). No hook here
  // (saveLangSetup is a hoisted declaration), so the gate's hook count is unchanged
  const langDialog = showLangSetup && <LangSetup key="lang-setup" initialUi={uiLang} initialLearn={lang} defByLearn={defByLearn} onSave={saveLangSetup} onClose={(settled) => {
    // ketiklab-langs is written only on save, so a visitor who closed this dialog and then
    // practised was shown it again over their own progress on every later visit. Closing it
    // keeps whatever the dialog had already determined; the two ways to change it later stay
    // where they are (设置 and the 选择释义语言 button under the word).
    // Dismissing is not choosing: ketiklab-langs stays unwritten (the ?lib= flow and the
    // restore both read it as a decision). This only records that the question was asked,
    // so the dialog stops reappearing over the learner's own progress on every later visit
    // — and only while the app can still show meanings without an answer.
    try { if (settled) localStorage.setItem("ketiklab-langs-asked", "1"); } catch { /* ignore */ }
    setShowLangSetup(false);
  }} />;

  // the typing box unmounts with the chapter's last word and nothing took the focus: a keyboard user
  // had to Tab from the top of the document to reach 下一章. The card's primary button takes it when
  // the card appears and the focus is loose on <body> (a pointer's focus moves with its next click)
  useEffect(() => {
    if (!chapterFinished || view !== "learn") return;
    finishedAt.current = Date.now();
    const el = document.querySelector<HTMLButtonElement>(".chapter-actions .go");
    if (el && (!document.activeElement || document.activeElement === document.body)) { el.focus(); el.scrollIntoView({ block: "nearest" }); }
    // (reviewKeys: the chapter's card that 退出复习 puts back has only just come up too)
  }, [chapterFinished, view, reviewKeys]);
  // the box of 输入法 in a low window (a phone held sideways, split screen, 200% zoom): the focus scrolled the
  // idle page to it, focus mode then folded the lines above away, and the word to type ended under the header.
  // Scrolled once more when that is laid out, it brings the word along (scroll-margin-top in globals.css);
  // where word and box are both in sight already nothing moves
  useEffect(() => {
    const el = input.current;
    if (!running || !typingFocus || view !== "learn" || !el || !el.classList.contains("ime-input")) return;
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => el.scrollIntoView({ block: "nearest" })); });
    return () => cancelAnimationFrame(frame);
  }, [running, typingFocus, view]);
  // 本章词表 takes the focus to its ✕, as a dialog does, and opens on the current word's row; Escape
  // closes it wherever the focus is. Closing gives the focus back to the ☰ that opened it, not to the
  // typing box: a focused box starts the clock, and nothing resumes until the learner does
  useEffect(() => {
    if (!chapterListOpen) return;
    const opener = chapterListOpener.current;
    chapterListClose.current?.focus({ preventScroll: true });
    const rows = chapterListRows.current, cur = rows?.querySelector<HTMLElement>("[aria-current]");
    if (rows && cur) rows.scrollTop = Math.max(0, cur.offsetTop - (rows.clientHeight - cur.offsetHeight) / 2);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); setChapterListOpen(false); } };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); if (opener?.isConnected) opener.focus(); };
  }, [chapterListOpen]);

  if (!ready) {
    return <div className={dark ? "app dark" : "app"}>
      <div className="loading-screen">
        <span className="loading-mark">KL</span>
        <p>{dataError ? TX("内容加载失败，请刷新页面重试。", "Gagal memuat konten. Muat ulang halaman untuk mencoba lagi.", "Couldn't load content. Please reload the page to try again.", uiLang) : t.loading}</p>
      </div>
      {langDialog}
    </div>;
  }

  const dictInfo = source !== "trio" && source !== "fav" && dictWords ? dicts.find(d => d.id === source) || null : null;
  // the language the settings page's meaning row is about: the open dictionary's, which the card
  // is showing, else the stored learning language. Not the current word's (practiceLang), which
  // moves from word to word in the favourites and in a review.
  // The two learning-language selects (header, settings) show it as well: a saved English learner who opened
  // 中文核心词 from the library had "English" beside the list's name, on every later visit too, and since a
  // select only answers a change, picking English there did nothing: the control that is the way back to
  // the English words was the one that could not be used. Shown only — opening a list still writes no choice,
  // and picking the learner's own language is a change now (changeLanguage leaves the list for the topic words)
  const settingsLang: Lang = dictInfo?.lang ?? lang;
  // manifest rows carry a Chinese name and description plus optional Indonesian
  // and English ones; a row the generators wrote without them shows the Chinese
  const dictName = (d: DictInfo) => (uiLang === "id" ? d.name_id : uiLang === "en" ? d.name_en : undefined) || d.name;
  const dictDesc = (d: DictInfo) => (uiLang === "id" ? d.description_id : uiLang === "en" ? d.description_en : undefined) || d.description;
  // Every surface asks these for a word's meaning, keyed on the word's own language, so a
  // review list mixing zh and en words shows each in the language chosen for it.
  // meaningFor: null means nothing chosen and no default — the learner still has to pick.
  const meaningFor = (learn: Lang): MeaningLang | null => defByLearn[learn] ?? defaultDef(uiLang, learn, browserTag());
  // An English word with no gloss in the chosen language (an idtrans gap) falls back to its English
  // definition, labelled as one in the reader's language; def: true marks that line.
  const resolveMeaning = (it: Pick<PracticeItem, "lang" | "glosses" | "def">): { text: string; lang: Lang; label: string; def: boolean } | null => {
    const ml = meaningFor(it.lang);
    if (!ml || ml === "none") return null;
    const text = it.glosses?.[ml];
    if (text) return { text, lang: ml, label: LANGUAGE_META[ml].label, def: false };
    return it.glosses && it.lang === "en" && it.def ? { text: it.def, lang: ml, label: TX("英文释义", "Definisi Inggris", "English definition", ml), def: true } : null;
  };
  const extrasFor = (it: Pick<PracticeItem, "lang" | "glosses" | "def" | "example">): ExtraMeaning[] => {
    if (extraMeanings === "none") return [];
    const def: ExtraMeaning[] = it.def ? [{ text: it.def, label: TX("英文释义", "Definisi Inggris", "English definition", uiLang), kind: "def", lang: "en" }] : [];
    // a definition already on the main line is not repeated under it
    const r = resolveMeaning(it), main = r?.lang;
    if (extraMeanings === "def") return it.lang === "en" && !r?.def ? def : [];
    const glosses = LANGS.flatMap((l): ExtraMeaning[] => { const s = it.glosses?.[l]; return l !== main && s ? [{ text: s, label: LANGUAGE_META[l].label, kind: "gloss", lang: l }] : []; });
    // a zh library's def often repeats its English trans word for word
    const same = (s?: string) => (s || "").trim().toLowerCase() === (it.def || "").trim().toLowerCase();
    // a favourite saved before glosses existed kept the dictionary def in example
    const example: ExtraMeaning[] = it.glosses && it.example ? [{ text: it.example, label: EXAMPLE_LABEL[uiLang][it.lang], kind: "example", lang: it.lang }] : [];
    return [...glosses, ...(r?.def || LANGS.some(l => same(it.glosses?.[l])) ? [] : def), ...example];
  };
  // A list with nothing at all in the chosen language says which languages it has instead
  // of "no meaning yet" on every card, in the interface language. On a word, ml (the meaning
  // language chosen for it) is named too: the note used to be written in that language, and
  // that was all that said which one was missing. The list's own card names only what it has.
  const onlyNote = (d: DictInfo, ml?: Lang) => {
    const w = uiLang, cov = d.coverage, has = cov ? LANGS.filter(l => l !== d.lang && cov[l] > 0).map(l => MEANING_NAME[w][l]).join(" / ") : "";
    if (!has) return TX("这个词库没有释义", "Daftar ini tidak punya arti", "This list has no meanings", w);
    const hasId = has.replace(/Arti/g, "arti");
    return ml
      ? TX(`这个词库没有${MEANING_NAME.zh[ml]}，只有${has}`, `Daftar ini tidak punya ${MEANING_NAME.id[ml].replace(/Arti/g, "arti")}, hanya ${hasId}`, `This list has no ${MEANING_NAME.en[ml]}, only ${has}`, w)
      : TX(`这个词库只有${has}`, `Daftar ini hanya punya ${hasId}`, `This list has ${has} only`, w);
  };
  const missingNote = (it: Pick<PracticeItem, "dictId">, ml: Lang) => {
    const d = it.dictId ? dicts.find(x => x.id === it.dictId) : undefined;
    return d && d.coverage && !d.coverage[ml] ? onlyNote(d, ml) : MEANING_MISSING[uiLang][ml];
  };
  // the one line a reference list prints: the meaning, a legacy favourite's snapshot, a muted
  // note when the chosen language has none, or nothing for "none" and for no choice yet
  // A line that is really the English definition (an idtrans gap) carries its label, as the
  // practice card does: unlabelled, it read as one more Indonesian or Chinese gloss.
  // lang: the language the line is written in (the English definition is English whatever
  // language it is labelled in); a legacy favourite's snapshot has none to name, and a note
  // is in the interface language, which the page already declares
  type MeaningLine = { text: string; note: boolean; label?: string; lang?: Lang };
  const listMeaning = (it: Pick<PracticeItem, "lang" | "glosses" | "def" | "meaning" | "dictId">): MeaningLine => {
    const r = resolveMeaning(it);
    if (r) return { text: r.text, note: false, label: r.def ? r.label : undefined, lang: r.def ? "en" : r.lang };
    if (!it.glosses) return { text: it.meaning, note: false };
    const ml = meaningFor(it.lang);
    if (ml === "none") return { text: "", note: false };
    // nothing chosen for this language and no default (an English-interface learner of Chinese
    // opening an English list): the card offers the picker, and the grid and the 错词本 used to
    // print an empty cell beside it — the cell now says what the card says
    if (!ml) return { text: TX("选择释义语言", "Pilih bahasa arti", "Choose a meaning language", uiLang), note: true };
    return { text: missingNote(it, ml), note: true };
  };
  const defTag = (label?: string) => label ? <i className="meaning-def">{label} · </i> : null;
  const langAttr = (l?: Lang) => l ? htmlLang(l) : undefined;
  const meaningCell = (m: MeaningLine) => m.note ? <small className="meaning-missing" lang={langAttr(m.lang)}>{m.text}</small> : <b>{defTag(m.label)}<span lang={langAttr(m.lang)}>{m.text}</span></b>;
  // 本章词表's meaning line, as the card shows the learner's choice: the line the other lists print
  // (listMeaning), none under 不显示释义 — where listMeaning still gives a legacy favourite's saved
  // text — and the card's missing note where such a favourite saved none
  const rowMeaning = (it: PracticeItem): MeaningLine | null => {
    const ml = meaningFor(it.lang);
    if (ml === "none") return null;
    const m = listMeaning(it);
    return m.text ? m : ml ? { text: missingNote(it, ml), note: true } : null;
  };
  // what this learner gets from a list, from the manifest counts; a row without them keeps the old note
  const coverageNote = (d: DictInfo) => {
    const cov = d.coverage, ml = meaningFor(d.lang);
    if (!cov) return d.lang === "zh" ? TX("英文 / 印尼语释义", "arti Inggris / Indonesia", "EN / ID glosses", uiLang) : d.lang === "en" && uiLang === "id" ? "arti Mandarin / Indonesia" : TX("中文释义", "arti Mandarin", "Chinese glosses", uiLang);
    if (ml === "none") return TX("不显示释义", "Tanpa arti", "No meanings shown", uiLang);
    if (!ml) return LANGS.filter(l => l !== d.lang && cov[l] > 0).map(l => MEANING_NAME[uiLang][l]).join(" / ");
    if (!cov[ml]) return onlyNote(d);
    if (cov[ml] >= d.length) return MEANING_NAME[uiLang][ml];
    // the rest of a partly covered list: the English definition where the list has one, else the
    // other language the card offers behind a tap — "none" used to be said of 697 TOEFL words
    // whose Chinese gloss is one tap away
    const other = LANGS.filter(l => l !== d.lang && l !== ml && cov[l] > 0).map(l => LANG_NAME[uiLang][l]);
    const rest = d.lang === "en" && cov.def >= d.length ? TX("其余为英文释义", "sisanya definisi Inggris", "the rest show the English definition", uiLang)
      : other.length ? TX(`其余只有${other.join(" / ")}释义`, `sisanya hanya arti ${other.join(" / ")}`, `the rest have ${other.join(" / ")} only`, uiLang)
      : TX("其余暂无释义", "sisanya tanpa arti", "the rest have none", uiLang);
    return `${MEANING_NAME[uiLang][ml]} · ${Math.floor(cov[ml] / d.length * 100)}% · ${rest}`;
  };
  // lists with nothing in this learner's meaning language go to the end of the grid
  const lacksMeaning = (d: DictInfo) => { const ml = meaningFor(d.lang); return !!d.coverage && ml !== null && ml !== "none" && !d.coverage[ml]; };
  const dictOrder = dicts.filter(d => !lacksMeaning(d)).concat(dicts.filter(lacksMeaning));
  const dictItem = (d: DictInfo, e: DictEntry): PracticeItem => {
    const it: PracticeItem = {
      key: e.name,
      text: e.name,
      sub: dictSub(d, e),
      meaning: "",
      voice: d.lang === "id" ? "id-ID" : d.lang === "zh" ? "zh-CN" : "en-US",
      lang: d.lang,
      dict: dictName(d),
      dictId: d.id,
      glosses: dictGlosses(d, e),
      def: e.def || undefined,
    };
    it.meaning = resolveMeaning(it)?.text ?? "";
    return it;
  };
  const trioItem = (w: Word, lg: Lang = lang): PracticeItem => {
    const raw = wordValue(w, lg);
    // "full (after eating)": the gloss tells the library entries apart, but it is
    // not part of what gets typed — it moves next to the pronunciation instead
    const gloss = lg === "zh" ? undefined : raw.match(TRAILING_GLOSS)?.[1];
    const it: PracticeItem = {
      // its own namespace: a dictionary entry of the same spelling is a different word
      key: TRIO + w.en,
      text: gloss ? raw.replace(TRAILING_GLOSS, "") : raw,
      sub: (lg === "zh" && zhToned(zhMap, wordValue(w, "zh"))
        ? `普通话 · ${zhToned(zhMap, wordValue(w, "zh"))}`
        : pronunciation(w, lg, uiLang)) + (gloss ? ` · (${gloss})` : ""),
      meaning: "",
      example: w.examples?.[lg] as string | undefined,
      voice: LANGUAGE_META[lg].voice,
      lang: lg,
      glosses: trioGlosses(w, lg),
    };
    it.meaning = resolveMeaning(it)?.text ?? "";
    return it;
  };
  // the library grid and the 🌐 results: a tap on one of these cards opens the word, it plays
  // nothing, so the "tap to hear" call to action a row without a transcription carries on the
  // practice card (where ▶ is beside it) is not true here — the language label stands alone
  const stripHear = (s: string) => { const hear = " · " + TX("点击播放标准发音", "ketuk untuk mendengar", "tap to hear pronunciation", uiLang); const i = s.indexOf(hear); return i < 0 ? s : s.slice(0, i) + s.slice(i + hear.length); };
  const gridSub = (w: Word, lg: Lang) => dropLangName(stripHear(trioItem(w, lg).sub));
  // the pronunciation line the card prints under a word, and 本章词表 beside each word of the chapter:
  // null when the stored line was the language's name alone. A line in the word's language
  // ("普通话 · nǐ hǎo") carries its lang; one that ends in the interface-language call to action
  // ("American English · ketuk untuk mendengar") is mixed and keeps the page language, but the gloss
  // before and after the call is in the word's language: a Chinese voice read it as Chinese
  const pronOf = (it: PracticeItem): { lang?: string; body: React.ReactNode } | null => {
    const sub = dropLangName(it.sub);
    if (!sub) return null;
    if (stripHear(it.sub) === it.sub) return { lang: pronLang(it.lang), body: sub };
    const hear = TX("点击播放标准发音", "ketuk untuk mendengar", "tap to hear pronunciation", uiLang);
    const i = sub.indexOf(hear); const before = sub.slice(0, i).replace(/ · $/, ""), after = sub.slice(i + hear.length);
    return { body: <>{before && <span lang={htmlLang(it.lang)}>{before} · </span>}{hear}{after && <span lang={htmlLang(it.lang)}>{after}</span>}</> };
  };
  // No branch may yield an empty list: `item` is dereferenced unguarded below.
  // ladderWords cannot be empty here — `ready` means words.json loaded.
  // a topic favourite froze "点击播放标准发音" in the interface language of the day it was
  // starred; the line is rebuilt for the current one (a dictionary favourite's has no such text)
  // the current row's pronunciation line, but only while the row still names the saved word:
  // 17 rows were re-glossed since 09-21, and 教学大纲 was printed with the pinyin of 课程体系
  // a favourite saved before topic keys had their own namespace holds the bare headword
  const favWord = (f: PracticeItem) => f.dict ? undefined : trioOf(f.key) || wordByEn.get(f.key);
  // a dictionary favourite's source tag is the dictionary's name in the interface language it was
  // starred in (托福必考词 stayed on the English favourites grid): renamed for the current one
  // and, like every list typed through, a word once: two starred rows sharing 污染 were two cards
  const onceByWord = (list: PracticeItem[]) => { const seen = new Set<string>(); return list.filter(f => { const v = `${f.lang}:${f.text}`; if (seen.has(v)) return false; seen.add(v); return true; }); };
  // ...and the rest of the card is the word's own row, as its list has it now: a star is a copy from the day it
  // was starred, so a meaning or a transcription corrected since never reached the starred word. The copy stands in
  // while the list is not at hand (the effect below fetches it), or when it holds the word no more
  const favItems = () => onceByWord(favorites.map(f => {
    const d = f.dictId ? dicts.find(x => x.id === f.dictId) : undefined;
    if (d) {
      const data = dictCache.current.get(d.id), e = data && rowsByName(data).get(f.key), dict = dictName(d), was = favView.current.get(f);
      if (was && was.e === e && was.dict === dict) return was.it;
      const it = e ? { ...f, dict, sub: dictSub(d, e), glosses: dictGlosses(d, e), def: e.def || undefined, example: undefined } : f.dict === dict ? f : { ...f, dict };
      favView.current.set(f, { e, dict, it });
      return it;
    }
    const w = favWord(f); const cur = w ? trioItem(w, f.lang) : undefined; return cur && cur.text === f.text ? { ...f, sub: cur.sub, glosses: cur.glosses, example: cur.example } : f;
  }));
  // Every key, every second of the clock and every flash draws the card again, and each time all rows of the list
  // were made into items anew (3,756 of them in the Indonesian one, 4,909 today): letters lagged on a slow phone
  const activeItems: PracticeItem[] = source === "fav" && favorites.length
    ? favItems()
    : (dictInfo && dictWords && dictWords.length)
    ? remade(itemsMade, [dictInfo, dictWords, uiLang, defByLearn], () => dictWords.map(e => dictItem(dictInfo, e)))
    : remade(itemsMade, [ladderWords, lang, uiLang, defByLearn, zhMap], () => ladderWords.map(w => trioItem(w)));
  // Due keys span every category, rung and dictionary. Intersecting them with the
  // current list practised 4 of 47 due words — or, when none overlapped, fell back to
  // an ordinary chapter while still calling it review. Practise the due words themselves.
  const reviewItems = reviewKeys ? reviewRefs.map(r => "w" in r ? trioItem(r.w, r.lang) : dictItem(r.d, r.e)) : null;
  // the library grids draw LIB_CHUNK cards and 显示更多 adds as many again. Drawn whole up to a cap
  // of 300, a category made a phone's one-column grid 56,000 px tall, and a word past the 300th
  // showed only when searched for. While not every match is drawn the counter says how many are
  // (120 / 614), as it said when the cap cut the list. A new list, category, learning language,
  // search or 🌐 toggle starts again at one chunk (libShown); leaving the view and coming back
  // to it keeps them, as it keeps the list
  const libKey = JSON.stringify([globalSearch, source, category, lang, search]);
  const libLimit = libShown.key === libKey ? libShown.n : LIB_CHUNK;
  // a key that is not the grown one starts over, also when the learner comes back to a key grown
  // before (it kept its count while another key showed one chunk); guarded, so it settles in one pass
  if (libShown.key !== libKey && libShown.n !== LIB_CHUNK) setLibShown({ key: libKey, n: LIB_CHUNK });
  // under a grid that holds more than it draws. The focus moves to the first card added: the
  // button itself goes away with the last chunk, and the keyboard's place on the page with it
  const libMore = (total: number) => total > libLimit && <button className="lib-more" onClick={() => {
    const first = libLimit;
    setLibShown({ key: libKey, n: libLimit + LIB_CHUNK });
    setTimeout(() => document.querySelectorAll<HTMLElement>(".word-grid > .vocab-card")[first]?.focus({ preventScroll: true }), 0);
  }}>{TX("显示更多", "Tampilkan lagi", "Show more", uiLang)}</button>;
  // the favourites are a list of their own in the library too: with ★ 我的收藏 lit, the grid and
  // its counter used to show the topic category's words (300 / 614) under the favourites' header
  const favList = source === "fav" && favorites.length > 0;
  // (only the library shows it)
  const libMatches = view !== "library" ? 0 : dictInfo || favList
    ? activeItems.filter(it => `${it.text} ${it.meaning}`.toLowerCase().includes(query)).length
    : filtered.length;
  // ...and not the previous language's list either: an id learner who picked 中文 in the header
  // kept 1626 words / 82 chapters in the ref while the level map was on its way, so the restore
  // effect found 20 words in a stale chapter 40 and accepted it, and the clamp that a cold Chinese
  // start applies (chapter 12, last word) never ran — the card opened on 04 / 5 of the last
  // chapter with words 1–3 never served. An empty list leaves the clamp pending, as on a cold start
  activeItemsRef.current = zhWaiting ? [] : activeItems;
  const chapterCount = Math.max(1, Math.ceil(activeItems.length / 20));
  const chapterSafe = Math.min(chapter, chapterCount - 1);
  const chapterItems = activeItems.slice(chapterSafe * 20, chapterSafe * 20 + 20);
  const learnItems = (reviewItems && reviewItems.length) ? reviewItems : (chapterItems.length ? chapterItems : activeItems);
  const item = learnItems[index % Math.max(learnItems.length, 1)] || learnItems[0];
  // nothing to practise at all (a hand-edited words.json whose rows have no value in this
  // language, now that practisedOnce leaves such rows out): the same screen as a file that
  // failed to load, instead of item.text throwing below. Every hook ran above the ready gate.
  if (!item) {
    return <div className={dark ? "app dark" : "app"}>
      <div className="loading-screen">
        <span className="loading-mark">KL</span>
        <p>{TX("内容加载失败，请刷新页面重试。", "Gagal memuat konten. Muat ulang halaman untuk mencoba lagi.", "Couldn't load content. Please reload the page to try again.", uiLang)}</p>
      </div>
    </div>;
  }
  // 认读 only shows the word and schedules nothing, so a review held on that rung would never
  // clear a single due word: inside a review it is practised one rung up, as 打拼音, while the
  // rung the learner chose stays theirs (开始复习 used to write 打拼音 to ketiklab-zh-step, even
  // for a review without a single Chinese word, and 退出复习 left it there)
  const rung: ZhStep = reviewKeys && zhStep === "read" ? "pinyin" : zhStep;
  // the status line's promise on a stopped clock, by what actually starts or continues the card: a key
  // in the box (or a tap on the card, which focuses it) on the App box and the 打拼音 rung; on 认读 only
  // SPACE / ENTER or the button, on 选汉字 only a pick — "按任意键开始" and "点击卡片开始" were false there,
  // letters, arrows and a tap on the word did nothing. A paused run continues; only a fresh card starts —
  // and a card whose first move was a miss is no longer fresh even at 00:00 (the clock ticks a second
  // after the miss, and a pause inside that second found an empty box and said 开始 over a filed lapse)
  const startHint = (resume: boolean): string => {
    if (zhLadder && rung === "read") return COARSE
      ? (resume ? TX("点击按钮继续", "Ketuk tombol untuk lanjut", "Tap the button to continue", uiLang) : TX("点击按钮开始", "Ketuk tombol untuk mulai", "Tap the button to start", uiLang))
      : (resume ? TX("按空格继续", "Tekan SPASI untuk lanjut", "Press SPACE to continue", uiLang) : TX("按空格开始", "Tekan SPASI untuk mulai", "Press SPACE to start", uiLang));
    if (zhLadder && rung === "choose") return resume ? TX("选汉字继续", "Pilih hanzi untuk lanjut", "Pick the hanzi to continue", uiLang) : TX("选汉字开始", "Pilih hanzi untuk mulai", "Pick the hanzi to start", uiLang);
    // a paused run keeps its clock (globals.css), so on the phone row the label is 41–101px wide (41 at 320 on a touch
    // phone, 53 in a fine-pointer window): the full hints lost their last words there — "TEKAN TOMBOL / APA / SAJA…" at 320
    // and "…UNTUK…" at 390, "KETUK / UNTU…", "TAP TO / CONTI…". The card's veil keeps the full sentence; these fit three
    // uppercase lines at 320 (CONTINUE alone is 60px)
    if (resume) return COARSE ? (narrowRow ? TX("点击继续", "Ketuk lagi", "Tap to go on", uiLang) : TX("点击卡片继续", "Ketuk kartu untuk lanjut", "Tap the card to continue", uiLang)) : narrowRow ? TX("按任意键继续", "Ketik untuk lanjut", "Type to resume", uiLang) : TX("按任意键继续", "Tekan tombol apa saja untuk lanjut", "Press any key to continue", uiLang);
    return COARSE ? (narrowRow ? TX("点击开始", "Ketuk untuk mulai", "Tap to start", uiLang) : TX("点击卡片开始", "Ketuk kartu untuk mulai", "Tap the card to start", uiLang)) : t.keyboard;
  };
  const practiceLang: Lang = (item && item.lang) || lang;
  // one identity for favourites, the 错词本 and the SRS row: the Indonesian "air"
  // and the English "air" are different words and must not share progress
  const wordId = item ? `${item.lang}:${item.key}` : "";
  // the key this word had before topic words got their own namespace. The migration moves
  // such a row unless a dictionary of that language holds the same headword, in which case
  // the row may be that dictionary word's: the ladder is then adopted, never taken away
  // (see recordReview's inherit).
  // ...and only when the word typed is that headword itself: "id:air" may be the Indonesian
  // dictionary word air (water), which has nothing to do with the topic word air → udara
  // A Chinese topic word is typed as its first sense, which was its key before the English
  // headword was: "zh:实现" may likewise be the zh-core word 实现's own row.
  const legacyId = item && !item.dict && (trioEn(item.key) === item.text || (item.lang === "zh" && trioOf(item.key))) ? `${item.lang}:${item.text}` : undefined;
  // by the word typed, as the favourites list is held: with pollution and contamination both
  // starred, ★ on the one 污染 card used to remove one row and stay lit over the other
  const isFav = favorites.some(f => f.lang === item.lang && f.text === item.text);
  const prevItem = learnItems[(index - 1 + learnItems.length) % Math.max(learnItems.length, 1)];
  const nextItem = learnItems[(index + 1) % Math.max(learnItems.length, 1)];
  const targetWord = item.text;
  // a single unhyphenated token longer than 13 letters (heteroskedastisitas) does
  // not fit the card at the base size and broke mid-word; the word is scaled to fit.
  // Chinese has no tokens: the two nine-glyph headwords (合作社与中小企业局) wrap on a
  // phone where eight fit (375 px: 8 × 37 = 298 of 311), so nine and more scale by the
  // same rule — the stylesheet applies it to the hanzi sizes on phones only, the one
  // place they did not fit
  const longestToken = practiceLang === "zh" ? Array.from(targetWord).length : Math.max(0, ...targetWord.split(/[ -]/).map(tk => tk.length));
  const fitLetters = practiceLang === "zh" ? 8 : 13;
  // ...down to a floor: the shrink had none, so a 35-letter favourite or import was drawn at 13/35 of the size,
  // 11.9 px on a phone under a 17 px meaning line, the word the smallest thing on its own card. Below 0.6 it
  // stops shrinking and wraps instead (.target-word breaks anywhere, one span per letter), so it stays inside
  // the card at a size still above the meaning's. The longest library words, heteroskedastisitas (19 letters,
  // 0.68) and 合作社与中小企业局 (nine hanzi, 0.89), scale above the floor and are drawn exactly as before
  const fitScale = longestToken > fitLetters ? Math.max(MIN_FIT_SCALE, fitLetters / longestToken) : 1;
  // ...and 字号 draws it smaller or larger: 小 by its whole factor, 大 only within the room a word may take
  // at 标准 on a 320 px phone, thirteen letters or seven hanzi (eight at 30 px take 269 px of the card's
  // 260), so a word as long as that room or longer is drawn as at 标准 and a shorter one grows up to it.
  // `drawn` is the size against the base; --word-scale carries it divided by --font-scale, which the
  // stylesheet multiplies back in
  const zoomRoom = practiceLang === "zh" ? 7 : fitLetters;
  const drawn = fontScale <= 1 ? fontScale * fitScale : Math.max(fitScale, Math.min(fontScale, zoomRoom / longestToken));
  const wordScale = drawn / fontScale;
  const itemMeaningLang = meaningFor(item.lang);
  const itemMeaning = resolveMeaning(item);
  const itemPron = pronOf(item);
  // 选汉字 hides the hanzi and asks for it: the Chinese example sentence contains that very
  // word, so on that rung it is not shown (the other extra lines carry no hanzi to give away)
  const itemExtras = extrasFor(item).filter(x => !(practiceLang === "zh" && rung === "choose" && x.kind === "example"));
  // a few trio first senses may have no zh-pinyin entry (a topic word added since the map was built); the ladder filters them out but
  // favourites do not, so fall back to the word's own (toned) pinyin
  // A favourite keeps the sense it was saved with; the row may have been re-glossed since, so its
  // pinyin is trusted only while it still names this word, else the saved line is read. A favourite
  // saved before its row had pinyin carries the "tap to hear" prompt there; only Latin syllables
  // (a pinyin syllable is at most six letters) are a reading
  const pinyinOf = (it: PracticeItem, lookup: typeof zhPlain) => {
    const w = favWord(it);
    const row = w && (it.lang !== "zh" || wordValue(w, "zh") === it.text) ? w : undefined;
    const raw = /普通话 · (.+)$/.exec(it.sub || "")?.[1] || "";
    const saved = /^[A-Za-zÀ-ɏḀ-ỿ ]+$/.test(raw) && raw.split(" ").every(sy => sy.length <= 6) ? raw : "";
    return lookup(zhMap, it.text) || row?.pinyin || saved;
  };
  // the plain pinyin any item is graded against at 打拼音 (empty when it has none): the next
  // word's needs it too, to know whether that word's rung holds its speech
  const plainPyOf = (it: PracticeItem) => pinyinOf(it, zhPlain);
  // the toned pinyin 认读 and 选汉字 print: on the card, and for each word in 本章词表
  const zhToneOf = (it: PracticeItem) => pinyinOf(it, zhToned);
  // whether a word is practised on a ladder rung, per word as a mixed list (favourites) moves between
  // languages: a word with no pinyin at all cannot be passed at 打拼音, so that rung types it through the IME
  const onLadder = (it: PracticeItem) => it.lang === "zh" && rung !== "hanzi" && (rung !== "pinyin" || !!plainPyOf(it));
  const trioW = favWord(item);
  const zhToneText = zhToneOf(item);
  const plainPy = plainPyOf(item);
  const zhLadder = onLadder(item);
  // where the row under the card prints the neighbouring words, 本章词表 opens too (its ☰ is greyed out
  // elsewhere): not on 选汉字, whose distractors are those words, nor under dictation, where the next
  // word printed in full was the answer one word early
  const neighboursShown = !(practiceLang === "zh" && rung === "choose") && !(dictation !== "off" && !zhLadder);
  // ...and an open list closes when that stops being so, or when another view, a review or the language
  // dialog takes over: the page behind it is inert, so only a change from elsewhere gets here
  if (chapterListOpen && (view !== "learn" || !!reviewKeys || zhWaiting || !neighboursShown || showLangSetup)) setChapterListOpen(false);
  const chapterListName = TX("本章词表", "Kata di bab ini", "Words in this chapter", uiLang);
  veiledRef.current = !typingFocus && !zhLadder;
  // 认读 only shows the word: its SPACE (or 认识了) moves the card on and answers nothing, so it
  // schedules no review and counts toward no tally (finishWord, the chapter's tally and finish card)
  const recognizeOnly = practiceLang === "zh" && rung === "read";
  recognizeRef.current = recognizeOnly;
  // Hide meaning: dictation keeps the meaning as the cue for the form, and 认读 promises it on
  // screen. The peek is TAB held in the App input, or a tap — 打拼音 owns TAB for its pinyin.
  // Dictation is inert on the ladder rungs (letterVisible below, and the mode row is not even
  // shown there): a 全隐藏 chosen at 输入法 used to show the meaning in the clear on 打拼音 and 选汉字
  const meaningHidden = meaningVisibility === "hidden" && (dictation === "off" || zhLadder) && !(zhLadder && rung === "read") && !reveal && !meaningPeek;
  // extra lines are a second cue: in dictation they wait for TAB like the letters — but the
  // ladder rungs have no dictation (letterVisible ignores it there) and no TAB to reveal
  const extrasShown = (dictation === "off" || reveal || zhLadder) && !meaningHidden;
  // a word this list has no meaning for in the chosen language: another gloss it does have waits
  // behind a tap, unless "All languages" already lists it; not for a list that lacks the language outright
  const missNote = itemMeaningLang && itemMeaningLang !== "none" && !itemMeaning ? missingNote(item, itemMeaningLang) : "";
  const missOther = missNote && itemMeaningLang && itemMeaningLang !== "none" && missNote === MEANING_MISSING[uiLang][itemMeaningLang] && !(extraMeanings === "all" && extrasShown)
    ? LANGS.find(l => l !== itemMeaningLang && !!item.glosses?.[l]) : undefined;
  // mousedown keeps focus where it is: the pinyin box or the App input
  const peekButton = (label: React.ReactNode) => <button type="button" className="meaning-peek" onMouseDown={e => e.preventDefault()} onClick={e => { e.stopPropagation(); setMeaningPeek(true); }}>{label}</button>;
  // (a touch screen has no TAB to hold: the tap alone is named there)
  const peekLabel = zhLadder || COARSE ? TX("点一下查看释义", "Ketuk untuk melihat arti", "Tap to see the meaning", uiLang) : TX("按住 TAB 或点一下查看释义", "Tahan TAB atau ketuk untuk melihat arti", "Hold TAB or tap to see the meaning", uiLang);
  // the name of the eye on the card under dictation (peekAnswer)
  const peekAnswerName = TX("显示答案", "Lihat jawaban", "Show the answer", uiLang);
  // Hide pronunciation in dictation: only under "hide all" on the steps that print a pronunciation
  // line, and the word is not read aloud on its own either until CTRL+J (or Ctrl/Cmd+Space), TAB or the eye
  // a word on a zh rung is not under dictation, so its speech is never held; the rule is per
  // item because a mixed list (favourites) moves between languages from one word to the next
  const holdsSpeech = (it: PracticeItem) => hidePron && dictation === "all" && !onLadder(it);
  const holdSpeech = holdsSpeech(item);
  // the Indonesian line "Bahasa Indonesia · men·ca·pai" is the spelling with dots: under any
  // dictation it is masked with the letters, or every id dictation mode showed the answer
  const subSpellsWord = practiceLang === "id" && !item.dict && !!trioW?.idSyllables;
  const pronHidden = (holdSpeech || (dictation !== "off" && !zhLadder && subSpellsWord)) && !reveal;
  // 选汉字 distractors: hanzi only, and enough of them — a favourites list holds a
  // few zh words next to English and Indonesian ones
  // and of every length the list holds, at least four words (the answer and three of its own
  // length): 票 alone among 19 two-character words was the one short option on its card, and
  // its length gave it away (43 of the 2342 cards over the five category filters). A length
  // with fewer than four words is filled from the rung's list first, then from the topic words
  // within the rung's level, then from all topic words, and never a word read exactly like the answer: 权利 sat beside 权力 (both quán lì, chapter 3 of
  // 学习) on a sixth of that card's mounts, and with no meaning language chosen the card showed
  // only "quán lì" and both — a pick between them was a coin toss that buzzed and wrote a lapse
  // made for a Chinese word only, and once per card, not at every key
  const zhPool = item.lang !== "zh" ? [] : remade(poolMade, [targetWord, zhToneText, zhMap, words, ladderWords, zhRowPinyin, zhStep, activeItems, chapterSafe, reviewRefs], () => {
    const zhOwn = Array.from(new Set(learnItems.filter(i => i.lang === "zh").map(i => i.text)));
    const toneOf = (z: string) => zhToned(zhMap, z) || zhRowPinyin.get(z) || "";
    const tone = toneOf(targetWord) || zhToneText;
    const homophone = (z: string) => !!tone && z !== targetWord && toneOf(z) === tone;
    const pool = zhOwn.filter(z => !homophone(z)), have = new Set(zhOwn), count = new Map<number, number>();
    const lenOf = (z: string) => Array.from(z).length;
    for (const z of pool) count.set(lenOf(z), (count.get(lenOf(z)) || 0) + 1);
    const short = new Set(Array.from(count).filter(([, n]) => n < 4).map(([len]) => len));
    // the walk starts at a slot of the answer's own, not at the rung's first word: filled to
    // exactly four from the front, every short card past chapter 1 carried the same three
    // chapter-1 words (对不起 on 40 cards, 请 on 28) on every mount and device, and a learner
    // soon knew they were never the answer. A short length is filled to eight so the card's
    // per-mount pick has something to choose from.
    const from = short.size && ladderWords.length ? Array.from(targetWord).reduce((h, c) => (h * 31 + (c.codePointAt(0) || 0)) >>> 0, 7) % ladderWords.length : 0;
    // past the rung's own list the fill prefers topic words the rung admits (zhLevel at or under its
    // cap), so a level-1 card does not carry a level-4 or unlevelled distractor while a same-level
    // one exists; words beyond the cap are the last resort, as the ZhSteps comment says
    const cap = zhMaxLevel(zhStep);
    const within = short.size ? words.filter(w => zhLevel(zhMap, w.zh.split("；")[0]) <= cap) : [];
    for (const w of short.size ? ladderWords.slice(from).concat(ladderWords.slice(0, from), within, words) : []) {
      if (!short.size) break;
      const z = wordValue(w, "zh"), n = lenOf(z);
      if (!z || have.has(z) || !short.has(n) || homophone(z)) continue;
      pool.push(z); have.add(z); count.set(n, (count.get(n) || 0) + 1);
      if ((count.get(n) || 0) >= 8) short.delete(n);
    }
    // a list of one or two words whose length no topic word shares still gets its four options
    return pool.length >= 4 ? pool : pool.concat(ladderWords.concat(words).map(w => wordValue(w, "zh")).filter(z => z && !have.has(z) && !homophone(z)).slice(0, 40));
  });
  // a favourite from before rows carried a voice (an old cloud blob, a hand-edited backup) has none:
  // speak() read voiceLang.toLowerCase() on it, and 打拼音 speaks before it passes, so the last
  // letter threw and the word could never be finished — the language's voice stands in
  const targetVoice = item.voice || LANGUAGE_META[item.lang].voice;
  const targetKey = `${source}:${item.key}`;
  // never above 100: a row with more correct answers than attempts printed 250 %
  const accuracy = attempts ? Math.min(100, Math.round(correct / attempts * 100)) : 100;
  // English is the one interface language that inflects: "1 days" / "1 words" read as errors
  const enOne = (n: number, one: string, many: string) => uiLang === "en" && n === 1 ? one : many;
  function seededVisible(i: number): boolean {
    const hash = (n: number) => { let h = (n + 7) * 2654435761 >>> 0; for (let k = 0; k < targetWord.length; k++) h = ((h * 31) + targetWord.charCodeAt(k)) >>> 0; return h; };
    if (hash(i) % 10 <= 3) return false;
    // a letter stays with a chance of six in ten, so a short word often drew no hidden letter at all (dari, very, 231 of
    // 2,559 words of Core English, a third of 核心词): one of its letters is hidden then, the same one each time
    const letters = targetWord.split("").flatMap((c, k) => /\p{L}/u.test(c) ? [k] : []);
    return letters.some(k => hash(k) % 10 <= 3) || i !== letters[hash(0) % letters.length];
  }
  function letterVisible(i: number): boolean {
    // the ladder steps have no letter-by-letter input and no TAB to reveal: 认读 exists to
    // show the word, 打拼音 and 选汉字 need it on screen, so dictation applies from 输入法 on
    if (dictation === "off" || reveal || zhLadder) return true;
    // a separator (space, hyphen, apostrophe) is not a letter to recall: masked, "cash flow"
    // was nine identical underlines with no word boundary, and "cashf" was graded wrong
    if (!/\p{L}/u.test(targetWord[i])) return true;
    if (typed[i] && (practiceLang === "zh" ? typed[i] === targetWord[i] : typed[i].toLowerCase() === targetWord[i].toLowerCase())) return true;
    if (dictation === "all") return false;
    // The middle mode is meant to leave a skeleton: qwerty-learner, whose dictation modes
    // these mirror, keeps the consonants, which carry most of a Latin word's identity. A
    // hanzi has no vowels, and falling through to seededVisible made 隐元音 and 随机 the
    // same function — four buttons, three behaviours, for a Chinese learner. The Chinese
    // skeleton is the first character: it anchors the word that is being asked for and
    // leaves the rest to recall. 随机 shows both characters of a two-character word about
    // a third of the time and neither about a tenth; this always shows the first and only
    // the first. A one-character word has nothing to leave out, so it is hidden as under
    // 全隐藏 rather than printed whole while the rest of dictation stays on.
    if (dictation === "vowel") return practiceLang === "zh" ? i === 0 && targetWord.length > 1 : !"aeiouAEIOU".includes(targetWord[i]);
    return seededVisible(i);
  }
  // what a screen reader is told of a word whose letters are (partly) hidden: they are only transparent on the
  // screen, and the heading read the answer out
  const wordMasked = targetWord.split("").some((_, i) => !letterVisible(i));
  const hiddenLetters = (targetWord.match(/\p{L}/gu) || []).length;
  const hiddenWordName = practiceLang === "zh"
    ? TX(`隐藏的词，${hiddenLetters} 个字`, `Kata tersembunyi, ${hiddenLetters} karakter`, hiddenLetters === 1 ? "Hidden word, 1 character" : `Hidden word, ${hiddenLetters} characters`, uiLang)
    : TX(`隐藏的词，${hiddenLetters} 个字母`, `Kata tersembunyi, ${hiddenLetters} huruf`, hiddenLetters === 1 ? "Hidden word, 1 letter" : `Hidden word, ${hiddenLetters} letters`, uiLang);
  // ...and under 隐元音 and 随机 the heading says the letters that stand, as the screen shows them: "s, c, h, blank, blank, l"
  const hiddenWordLetters = dictation === "all" ? hiddenWordName
    : `${hiddenWordName}: ${targetWord.split("").map((ch, i) => ch === " " ? TX("空格", "spasi", "space", uiLang) : letterVisible(i) ? ch : TX("空", "kosong", "blank", uiLang)).join(", ")}`;
  // the learner's day runs 04:00 to 04:00, the day the SRS keeps (srs.ts dayBoundary): counted
  // from midnight, a word typed at 00:30 met a new day's goal while 今日待复习 still showed
  // yesterday's words due and the streak's day had already turned
  function todayStr(offset = 0): string {
    const d = new Date(dayBoundary(Date.now(), -offset));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  let streakDays = 0;
  {
    let off = (dayCounts[todayStr(0)] || 0) > 0 ? 0 : 1;
    while ((dayCounts[todayStr(off)] || 0) > 0) { streakDays++; off++; }
  }
  const last7 = Array.from({ length: 7 }, (_, k) => {
    const off = 6 - k; const d = new Date(dayBoundary(Date.now(), -off));
    return { label: DAY_LETTERS[uiLang][d.getDay()], count: dayCounts[todayStr(off)] || 0 };
  });
  const last7max = Math.max(1, ...last7.map(x => x.count));
  const todayCount = dayCounts[todayStr(0)] || 0;
  const goalPct = Math.min(Math.round(todayCount / dailyGoal * 100), 100);
  // last 91 days heatmap (13 weeks x 7), oldest -> newest, plus totals
  const heat = Array.from({ length: 91 }, (_, k) => { const off = 90 - k; return { day: todayStr(off), count: dayCounts[todayStr(off)] || 0 }; });
  const heatMax = Math.max(1, ...heat.map(h => h.count));
  const totalTyped = Object.values(dayCounts).reduce((a, b) => a + b, 0);
  const activeDays = Object.values(dayCounts).filter(v => v > 0).length;
  const heatDays = heat.filter(c => c.count > 0).length, heatWords = heat.reduce((a, c) => a + c.count, 0);
  function heatLevel(c: number): number { if (!c) return 0; const r = c / heatMax; return r > 0.75 ? 4 : r > 0.5 ? 3 : r > 0.25 ? 2 : 1; }
  const reading = readings.find(piece => piece.id === readingId) || readings[0] || NO_READING;
  const filteredReadings = readings.filter(pc => readingLang === "all" || pc.lang === readingLang);
  // a genre or era in the interface language, marked as such inside the piece's lang; a value the
  // table does not have, or names the same way, stays as written, in the piece's language
  const readingLabel = (raw: string, table: Partial<Record<string, Record<Lang, string>>>) => {
    const named = table[raw]?.[uiLang];
    return named === undefined || named === raw ? raw : <span lang={htmlLang(uiLang)}>{named}</span>;
  };
  const readingLangName: Record<"zh"|"id"|"en", string> = {
    // the groups hold prose too (three Indonesian pieces are PROSA), so the heading names no genre
    zh: uiLang === "zh" ? "中文篇目" : uiLang === "id" ? "Bacaan Mandarin" : "Chinese readings",
    id: uiLang === "zh" ? "印尼语篇目" : uiLang === "id" ? "Bacaan Indonesia" : "Indonesian readings",
    en: uiLang === "zh" ? "英文篇目" : uiLang === "id" ? "Bacaan Inggris" : "English readings",
  };
  // the open group is remembered by a stable id, not its label: the label is translated,
  // so switching the interface language used to fold every group
  const readingGroups: { id: string; label: string; items: ReadingPiece[] }[] = readingLang === "all"
    ? (["zh", "id", "en"] as const).map(lg => ({ id: `lang:${lg}`, label: readingLangName[lg], items: filteredReadings.filter(pc => pc.lang === lg) })).filter(g => g.items.length)
    : (() => { const m = new Map<string, ReadingPiece[]>(); filteredReadings.forEach(pc => { if (!m.has(pc.genre)) m.set(pc.genre, []); m.get(pc.genre)!.push(pc); }); return [...m.entries()].map(([label, items]) => ({ id: `genre:${label}`, label, items })); })();
  const readingTarget = reading.lines[readingLine] || "";
  // where the line in hand ends in what was typed: the length of it, or -1 while it is not finished
  const readingEnd = (v: string) => { const want = foldReading(readingTarget); if (!want || !foldReading(v).startsWith(want)) return -1; let k = 1; while (foldReading(v.slice(0, k)).length < want.length) k++; return k; };
  // the texts keep their typographic marks (summer’s day, Dickinson's dashes); a keyboard
  // types ' " -, so the line is graded with both sides folded — 24 of the 47 English pieces
  // could not be finished by typing, and one had no key for — at all
  const readingGraded = readingComposing ? readingTyped.slice(0, readingCompBase.current) : readingTyped;
  const readingTargetF = foldReading(readingTarget), readingTypedF = foldReading(readingGraded);
  const readingLineDone = !readingComposing && readingEnd(readingTyped) >= 0;
  const readingAccuracy = readingGraded.length
    ? Math.round(readingTypedF.split("").filter((character, i) => character === readingTargetF[i]).length / readingGraded.length * 100)
    : 100;
  // the help line is about red characters, so it waits for one (or for a line typed to its full
  // length that still differs: a missed punctuation mark or capital); it used to show from the first key
  const readingHasWrong = readingTypedF.split("").some((character, i) => character !== readingTargetF[i]);
  const readingProgress = Math.round(((readingLine + Math.min(readingGraded.length / Math.max(readingTarget.length, 1), 1)) / reading.lines.length) * 100);
  // the translation under the target line: the meaning language the cards use for the piece's
  // language (the learner's choice, else the same default meaningFor gives the cards); none when that
  // is the piece's own language or "none". `?? uiLang` left a zh-UI learner of Chinese with no choice
  // yet and no translation while the cards showed English meanings
  const readingTransLang = (() => { const pick = meaningFor(reading.lang); return !pick || pick === "none" || pick === reading.lang ? null : pick; })();
  const readingTrans = readingTransLang ? reading.trans?.[readingTransLang]?.[readingLine] : undefined;
  // "<lang>:<key>" → the trio word in that language, else a loaded dictionary of that language
  // a bare key in hanzi is a Chinese one whatever is being learned now: the first Chinese build
  // stored a zh dictionary mistake as the bare headword (现在), and read as the learning language
  // it was named by nothing for a learner of English or Indonesian and retired by 开始复习
  const splitId = (id: string): [Lang, string] => { const i = id.indexOf(":"); return i < 0 ? [/^[\u3400-\u9fff]+$/.test(id) ? "zh" : lang, id] : [id.slice(0, i) as Lang, id.slice(i + 1)]; };
  // id is the word's own key, "<lang>:trio:<en>" or "<lang>:<headword>": two 错词本 keys that name one word list it once
  type KeyInfo = { id: string; text: string; lang: Lang; meaning: string; meaningLang?: Lang; note: boolean; label?: string; legacy?: boolean };
  function lookupKey(id: string): KeyInfo | undefined {
    const [lg, key] = splitId(id);
    const trioInfo = (w: Word): KeyInfo => { const m = listMeaning({ lang: lg, glosses: trioGlosses(w, lg), meaning: "" }); return { id: `${lg}:${TRIO}${w.en}`, text: wordValue(w, lg), lang: lg, meaning: m.text, meaningLang: m.lang, note: m.note, label: m.label }; };
    const w = trioOf(key);
    if (w) return trioInfo(w);
    for (const d of dicts) {
      if (d.lang !== lg) continue;
      const e = rowOf(dictCache.current.get(d.id), lg, key);
      if (e) { const m = listMeaning({ lang: lg, glosses: dictGlosses(d, e), def: e.def, meaning: "", dictId: d.id }); return { id: `${lg}:${e.name}`, text: e.name, lang: lg, meaning: m.text, meaningLang: m.lang, note: m.note, label: m.label }; }
    }
    // written before topic words had their own namespace: the bare English headword, which
    // a dictionary of this language may hold too — that is why the dictionaries went first
    const legacy = isWithdrawn(lg, key) ? undefined : wordByEn.get(key) || (lg === "zh" && ZH_RENAMES[key] ? wordByEn.get(ZH_RENAMES[key]) : undefined);
    // not before the 错词本 effect above has tried this language's dictionaries, one of which may
    // own the key: the finish card falls back to the item in hand (itemInfo) meanwhile
    if (legacy && !dictTried.current.has(lg) && dicts.some(d => d.lang === lg && !dictCache.current.has(d.id))) return undefined;
    return legacy ? { ...trioInfo(legacy), legacy: true } : undefined;
  }
  // the list in hand names a word no loaded dictionary does: a favourite from a dictionary not
  // fetched this session (its glosses are in the snapshot) was printed on the finish card as its raw
  // key, "en:said" with no meaning — or, when a topic word shares the headword, as that topic word:
  // the dictionary favourite air (water) missed was printed as udara · 空气, lookupKey's legacy
  // fallback. Not consulted by the 错词本 list, which fetches that dictionary
  const itemInfo = (id: string): KeyInfo | undefined => {
    const it = learnItems.find(i => `${i.lang}:${i.key}` === id);
    if (!it) return undefined;
    const m = listMeaning(it);
    return { id, text: it.text, lang: it.lang, meaning: m.text, meaningLang: m.lang, note: m.note, label: m.label };
  };
  // a 错词本 key still waiting for its language's dictionaries (the effect above is fetching them):
  // the list says it is loading rather than that there is nothing to list
  const dictsPending = view === "mistakes" && mistakes.some(k => { const lg = splitId(k)[0], info = lookupKey(k); return (!info || info.legacy) && !dictTried.current.has(lg) && dicts.some(d => d.lang === lg && !dictCache.current.has(d.id)); });
  // every list in a missed word's language was fetched (none failed, the manifest is in): a word
  // none of them names is in no list at all, and 开始复习 retires it (resolveReviewRefs reports
  // the check complete). The empty 错词本 says so rather than send the learner to open a list
  // that does not exist; while a list is missing (the manifest on its way, a fetch that failed)
  // it says the list has not loaded
  const mistakesListless = view === "mistakes" && dicts.length > 0 && mistakes.every(k => { const lg = splitId(k)[0]; return dicts.every(d => d.lang !== lg || dictCache.current.has(d.id)); });
  // a bare key from before keys carried a language ("achieve", kept as it is) beside the word's own
  // key (id:trio:achieve) listed mencapai twice, and 开始复习 then served it once (resolveReviewRefs
  // folds them): the list folds them the same way, keeping the entry under the word's own key
  // ...and so are two topic rows that type the same word, as the review folds them: pollution and
  // contamination are both 污染, the practice list holds 污染 once, and the 错词本 listed it twice
  // (two meanings, one card behind both 练习 buttons). A dictionary word keeps its own row beside a
  // topic word of the same spelling: that is another card
  const dueEntries: { key: string; info: KeyInfo }[] = (() => {
    if (view !== "mistakes") return [];
    const all = mistakes.map(k => ({ key: k, info: lookupKey(k) })).filter((x): x is { key: string; info: KeyInfo } => !!x.info);
    const own = new Set(all.filter(x => !x.info.legacy).map(x => x.info.id)), seen = new Set<string>();
    const word = (i: KeyInfo) => i.id.startsWith(`${i.lang}:${TRIO}`) ? `${i.lang}:${TRIO}${i.text}` : i.id;
    return all.filter(x => !(x.info.legacy && own.has(x.info.id)) && !seen.has(word(x.info)) && !!seen.add(word(x.info)));
  })();
  const gq = query;
  const rankMatch = (text: string, meaning: string, q: string): number => {
    const tt = text.toLowerCase();
    if (tt === q) return 0;                                   // exact
    if (tt.startsWith(q)) return 1;                            // prefix
    if (new RegExp(`(^|[^a-z])${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`, "i").test(text)) return 2; // whole word
    if (tt.includes(q)) return 3;                             // substring in headword
    if (meaning.toLowerCase().includes(q)) return 4;          // in meaning only
    return 5;
  };
  const globalResults: { src: string; key: string; text: string; sub: string; meaning: string; meaningLang?: Lang; note: boolean; label?: string; lang: Lang; dictName?: string; rank: number }[] = [];
  let globalTotal = 0;
  if (globalSearch && gq) {
    // a hit matches on the headword or on any of its meanings (idtrans and entrans too, so a reader
    // can search in Indonesian or English) and shows the one meaning line this learner reads
    for (const w of practisedOnce(words, lang)) {
      const text = wordValue(w, lang), hay = `${w.en} ${w.id} ${w.zh}`;
      if (!hay.toLowerCase().includes(gq)) continue;
      const m = listMeaning({ lang, glosses: trioGlosses(w, lang), meaning: "" });
      globalResults.push({ src: "trio", key: TRIO + w.en, text, sub: gridSub(w, lang), meaning: m.text, meaningLang: m.lang, note: m.note, lang, rank: rankMatch(text + " " + w.en, hay, gq) });
    }
    for (const d of dicts) {
      const data = allDicts[d.id]; if (!data) continue;
      for (const e of data) {
        const hay = `${e.name} ${e.trans.join(" ")} ${(e.idtrans || []).join(" ")} ${(e.entrans || []).join(" ")}`;
        if (!hay.toLowerCase().includes(gq)) continue;
        const m = listMeaning({ lang: d.lang, glosses: dictGlosses(d, e), def: e.def, meaning: "", dictId: d.id });
        // the pronunciation line as the practice card prints it: usphone is pinyin in a zh list,
        // and an Indonesian list has none, so "/xiàn zài/" and an empty line were both wrong
        globalResults.push({ src: d.id, key: e.name, text: e.name, sub: dictItem(d, e).sub, meaning: m.text, meaningLang: m.lang, note: m.note, label: m.label, lang: d.lang, dictName: dictName(d), rank: rankMatch(e.name, hay, gq) });
      }
    }
    globalResults.sort((a, b) => a.rank - b.rank || a.text.length - b.text.length);
    globalTotal = globalResults.length;
    globalResults.length = Math.min(globalResults.length, 240);
  }
  // what 🌐 can actually search: the trio list plus the dictionaries whose file
  // arrived, not the manifest total that used to be shown even after a failed load
  const searchable = dicts.filter(d => allDicts[d.id]);
  const globalCount = catCount.all + searchable.reduce((a, d) => a + d.length, 0);

  // auto: the word is read by itself, not because the learner asked for it
  function speak(text = targetWord, voiceLang = targetVoice, auto = false) {
    const requestId = ++speechRequest.current;
    const current = () => speechRequest.current === requestId;
    const own = voicesFor(voiceLang);
    const cannot = (failed: boolean) => {
      const spoken = voiceLang.slice(0, 2) as Lang;
      setSpeakingWord(null);
      if (auto && toldNoVoice.current.has(spoken)) return;
      toldNoVoice.current.add(spoken); setNoVoice({ lang: spoken, failed });
    };
    // left to itself the browser reads an Indonesian word with the device's default voice, often a Chinese one,
    // and nothing said that this was not Indonesian
    if (own && !own.length) { cannot(false); return; }
    setNoVoice(null);
    setSpeakingWord(text);
    const synth = window.speechSynthesis;
    let started = false, over = false;
    window.setTimeout(() => {
      // a piece in Reading is still being read after 1.8 s: its end clears the mark
      if (current() && !(started && synth.speaking)) setSpeakingWord(null);
    }, 1800);
    const createUtterance = () => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = voiceLang;
      utterance.rate = speechRateRef.current;
      const voice = own?.find(v => !failedVoices.has(v.voiceURI)) || own?.[0];
      if (voice) utterance.voice = voice;
      utterance.onstart = () => { started = true; setSpeechBlocked(false); if (current()) setSpeakingWord(text); };
      utterance.onend = () => { over = true; if (current()) setSpeakingWord(null); };
      utterance.onerror = (ev) => {
        const error = (ev as SpeechSynthesisErrorEvent).error;
        if (error === "not-allowed") setSpeechBlocked(true);
        if (!current() || over) return;
        if (VOICE_FAILED.has(error)) {
          if (voice) failedVoices.add(voice.voiceURI);
          if (own?.some(v => !failedVoices.has(v.voiceURI))) { play(); return; }
          // none is left: the next ▶ tries them again
          own?.forEach(v => failedVoices.delete(v.voiceURI));
          over = true; cannot(!!own || !/^(language|voice)-/.test(error)); return;
        }
        setSpeakingWord(null);
      };
      return utterance;
    };
    const play = () => {
      if (!current()) return;
      synth.resume();
      synth.speak(createUtterance());
    };
    if (synth.speaking || synth.pending) {
      synth.cancel();
      window.setTimeout(play, 80);
    } else {
      play();
    }
    window.setTimeout(() => {
      if (!started && !over && !synth.speaking && !synth.pending) {
        play();
      }
    }, 450);
  }
  const noVoiceText = (spoken: Lang, failed: boolean) => failed
    ? TX(`${LANG_NAME.zh[spoken]}语音没有播出来，请检查网络`, `Suara bahasa ${LANG_NAME.id[spoken]} gagal diputar. Periksa koneksi internet`, `The ${LANG_NAME.en[spoken]} voice did not play. Check your connection`, uiLang)
    : TX(`这台设备没有${LANG_NAME.zh[spoken]}语音，读不出来`, `Perangkat ini tidak punya suara bahasa ${LANG_NAME.id[spoken]}`, `This device has no ${LANG_NAME.en[spoken]} voice`, uiLang);
  const readingText = reading.lines.join(" ");
  const readingVoice = LANGUAGE_META[reading.lang].voice;
  const readingAloud = view === "articles" && !!readingText && speakingWord === readingText;
  // qwerty-learner style engine: per-keystroke judgement, wrong letter resets the word
  function bumpToday() {
    setDayCounts(m => ({ ...m, [todayStr(0)]: (m[todayStr(0)] || 0) + 1 }));
  }
  // answered: false for a word only recognised on 认读, which the chapter's tally does not count — the
  // finish card said "20 个词 · 0 个错词 · 100%" for a chapter of SPACE presses, and a chapter mixing
  // rungs had its accuracy raised by every word merely looked at
  // skipped: left with ENTER — missed, but neither done nor answered (counted apart, in chSkipped)
  function advanceOrFinishChapter(wasWrong: boolean, answered = true, skipped = false) {
    // the saved dictionary held back while this word was typed opens now, at the boundary,
    // unless a list was chosen in the meantime (the [sourceKey] effect places its word)
    // dropped because another list was chosen meanwhile (a chapter button, a word from the
    // library, a review): the list in hand is what the next visit reopens, as when the file
    // arrives after such a choice (loadManifest) — the held-back dictionary used to stay saved
    // and came back on the next load, under a learner who had gone on with the topic words
    // ...but not at the chapter's last word: opened there it returned before the tally and the
    // finish card, so the chapter the learner had just typed through ended without a card and
    // its position stayed at word 20. The card wins and the dictionary stays held: the card's
    // buttons (下一章, 重练本章, 练习错词) are each a choice of list (sourceReq), so the first
    // boundary after one of them drops it and persists the topic words, as any choice does; a
    // reload from the card still opens it, the saved source being untouched until then
    const atEnd = (index % Math.max(learnItems.length, 1)) === learnItems.length - 1;
    // not inside a review: its words are not the list's, and the review's own bump of sourceReq
    // would write the topic words over the saved dictionary here (exitReview opens it instead)
    if (lateDict.current && !atEnd && !reviewKeys) {
      const open = lateDict.current; lateDict.current = null;
      if (!sourceReq.current) {
        if (open()) {
          // the topic word just left behind: its list's position moves to the next word here, the
          // list being swapped under the card in this same render (the write effect sits out the
          // first render of the new list). A pass had written it when judged (nextPos); a skip had
          // not, so the skipped word came back as the first on the next visit to the topic words
          // ...with the chapter's tally, as the write effect keeps it: written as {ch, pos} alone, the
          // record dropped the words done and missed before the hand-over and never counted this one,
          // and the chapter's finish card on the next visit to the topic words came up short
          try {
            const m = readPositions();
            const done = chDone + (answered ? 1 : 0), wrong = wasWrong ? Array.from(new Set([...chWrongKeys, wordId])) : chWrongKeys;
            const skip = chSkipped + (skipped ? 1 : 0);
            // (the count for tomorrow as that effect left it: chTomorrow here is from before this word's row landed)
            const back = savedTally(posKey, chapter)?.tomorrow;
            const next = activeItemsRef.current[chapter * 20 + index % 20 + 1];
            writePosition(m, posKey, { ch: chapter, pos: index % 20 + 1, ...(next ? { w: `${next.lang}:${next.key}` } : {}), done, wrong, el: Math.max(0, secondsRef.current - chapterStart.current), ...(skip ? { skip } : {}), ...(back ? { tm: { day: dayBoundary(), n: back } } : {}) });
          } catch { /* ignore */ }
          return;
        }
      } else persistSource(sourceRef.current);
    }
    // a review session keeps its own tally: exitReview clears it, so the summary
    // after 退出复习 never counts words from other lists
    if (answered) setChDone(n => n + 1); if (skipped) setChSkipped(n => n + 1); if (wasWrong) setChWrongKeys(k => Array.from(new Set([...k, wordId])));
    // a review that answered its last word used to wrap round to the first one
    // and go on for ever; it ends on the same card a chapter does
    if (atEnd) {
      setChElapsed(Math.max(0, secondsRef.current - chapterStart.current));
      setFinishedChapter(chapterSafe); setChapterFinished(true);
      setRunning(false);
    } else {
      const ni = (index + 1) % Math.max(learnItems.length, 1);
      const nx = learnItems[ni];
      setIndex(ni);
      if (nx && autoSpeak && !holdsSpeech(nx)) {
        autoSpokenWord.current = `${source}:${nx.key}`;
        // a sidebar click in the moment after the last letter moves to another view: the
        // next word is still served there, but it is not read aloud over the library page
        window.setTimeout(() => { if (viewRef.current === "learn") speak(nx.text, nx.voice || LANGUAGE_META[nx.lang].voice, true); }, 160);
      }
      setTimeout(() => { if (!pausedByButton.current && !leftByKey.current) input.current?.focus(); }, 20);
    }
  }
  // the first slip on a word is its lapse, written the moment it happens: it used to wait for
  // finishWord, so changing the rung or the language, or leaving the word, after a wrong answer
  // reset hadWrong and the word was then recorded as a clean pass (or not at all)
  function noteSlip() {
    hadWrong.current = true;
    unretire(wordId);
    setMistakes(m => Array.from(new Set([wordId, ...m])).slice(0, 30));
    if (!lapseRecorded.current && slipOn.current !== wordId) { lapseRecorded.current = true; recordReview(wordId, false, undefined, legacyId).then(refreshSrs).catch(() => {}); }
    if (slipOn.current !== wordId) { slipOn.current = wordId; setSlipMark(n => n + 1); }
  }
  function finishWord() {
    if (finishing.current) return;
    finishing.current = true;
    successChime();
    // the pass runs the clock (a 认读 SPACE is what starts it), but not behind a pause: a paused card
    // takes no answer (ZhSteps paused, the window handler), and a word that finishes there all the
    // same keeps it paused — the clock used to come back on in silence, the header in focus mode over
    // a card the learner had stopped
    if (!pausedByButton.current && !leftByKey.current) setRunning(true);
    // a slip noted earlier on this word counts even after a rung or language change reset
    // hadWrong: the word used to finish as a clean pass then, counted correct while it sat in the 错词本
    const slipped = slipOn.current === wordId;
    const cleanRun = !hadWrong.current && !slipped;
    const lastRep = loopIx + 1 >= loopTimes;
    // a peeked answer is no recall (the owner's rule: a TAB peek never scores): it promoted the word in
    // the SRS, took it out of the 错词本 and counted as right. A slip on the word still counts as one
    const peek = peeked.current === wordId;
    // one review per word, not per repetition: a slip on any repetition is the
    // lapse, logged by noteSlip the moment it happens (this is the fallback); a clean
    // answer counts once the loop is done. 认读 only shows the word, so it is not a
    // recall and schedules none.
    if (!cleanRun && !lapseRecorded.current && !slipped) { lapseRecorded.current = true; recordReview(wordId, false, undefined, legacyId).then(refreshSrs).catch(() => {}); }
    else if (lastRep && cleanRun && !recognizeOnly && !peek) { const run = tomorrowRun.current; recordReview(wordId, true, undefined, legacyId).then(r => { noteScheduled(r, run); refreshSrs(); }).catch(() => {}); }
    // a clean answer takes the word out of the 错词本 (the owner's review rule): entries were only ever
    // added, so a word answered right stayed listed and kept 开始复习 offering it. 认读 is no answer
    if (lastRep && cleanRun && !recognizeOnly && !peek) setMistakes(m => m.includes(wordId) ? m.filter(k => k !== wordId) : m);
    // ...nor is it an answer, so it counts toward nothing: not the answers right, the attempts (and so
    // the accuracy), the WPM, today's goal or the streak — twenty presses of SPACE met the daily goal.
    // A word missed on another rung and then only recognised keeps its miss as an attempt, as a skip
    // does: left out, a switch to 认读 would have wiped the miss from the accuracy
    if (lastRep && !recognizeOnly) { if (!(peek && cleanRun)) setAttempts(n => n + 1); if (cleanRun && !peek) setCorrect(n => n + 1); setSessionWords(n => n + 1); bumpToday(); }
    else if (lastRep && !cleanRun) setAttempts(n => n + 1);
    // the position moves on now, as the timer will (the chapter's last word ends it: word 1, as
    // the finish card's write says); a review keeps no position, its write effect sits it out
    if (lastRep) { nextPos.current = (index % Math.max(learnItems.length, 1)) === learnItems.length - 1 ? 0 : index % 20 + 1; setJudged(n => n + 1); }
    const token = ++autoAdvance.current;
    // repeat the same word loopTimes before moving on (reference "loop word" mode)
    if (!lastRep) {
      window.setTimeout(() => {
        if (autoAdvance.current !== token) return;
        finishing.current = false;
        markStale();
        setTyped(""); setLoopIx(n => n + 1); setWrongCountWord(0);
        // a pause pressed meanwhile stays a pause: the refocus would run onFocus and restart
        setTimeout(() => { if (!pausedByButton.current && !leftByKey.current) input.current?.focus(); }, 20);
      }, 320);
      return;
    }
    window.setTimeout(() => {
      if (autoAdvance.current !== token) return;
      finishing.current = false;
      nextPos.current = null;
      markStale();
      setTyped(""); setLoopIx(0);
      const wasWrong = hadWrong.current || slipOn.current === wordId;
      hadWrong.current = false; lapseRecorded.current = false; slipOn.current = ""; peeked.current = "";
      advanceOrFinishChapter(wasWrong, wasWrong || (!recognizeOnly && !peek));
    }, 320);
  }
  function toggleFav() {
    if (!item) return;
    if (!isFav) { const at = noteStarred(`${item.lang}:${item.key}`); setFavorites(list => [{ at, key: item.key, text: item.text, sub: item.sub, meaning: item.meaning, example: item.example, voice: item.voice, lang: item.lang, dict: item.dict, dictId: item.dictId, glosses: item.glosses, def: item.def }, ...list].slice(0, 500)); return; }
    if (performance.now() - unstarredAt.current < 320) return;
    const remaining = favorites.filter(f => !(f.lang === item.lang && f.text === item.text));
    // a tombstone for each star that goes: the favourites merge as a union, and without it the
    // cloud row put the star back on the next sync (cloud.ts FAV_OFF_KEY)
    noteUnstarred(favorites.filter(f => f.lang === item.lang && f.text === item.text));
    setFavorites(remaining);
    favListChanged(remaining);
  }
  // the favourites list changed under the word on the card: unstarred here, or starred / unstarred
  // in another tab (the storage listener calls this through a ref, so it sees this render's word)
  function favListChanged(changed: PracticeItem[]) {
    if (source !== "fav") return;
    // the list the card shows holds a word once (favItems): counted raw, a duplicate ahead of the
    // word put the slot one past it and a chapter's length one too long
    const remaining = onceByWord(changed);
    // under the finish card there is no word to follow or to slide in: the card keeps its chapter.
    // A favourite starred in another tab while the card was up used to carry the chapter's last
    // word over the boundary, and the card then said the next chapter was the one just finished
    // (下一章 wrapped back to the words just answered)
    if (!reviewKeys && !chapterFinished) {
      // the word is still listed, moved by the words another tab added or removed before it: the
      // card follows it, letters typed so far included — the index used to stay put, so the word
      // that slid into the slot was shown half-typed, or an index past the chapter's end wrapped
      // to word 1 and the words already answered were counted a second time
      const at = remaining.findIndex(f => `${f.lang}:${f.key}` === wordId);
      if (at >= 0) {
        // the words removed before it took the word across a chapter boundary (chapter 2's first
        // favourite, an earlier one unstarred in another tab): the card follows it into that chapter
        // too — it used to be treated as gone, and the next favourite slid in over the letters typed
        const ch = Math.floor(at / 20);
        if (ch !== chapterSafe) {
          setChapter(ch);
          try { const m = readChapters(); m[sourceKey] = ch; localStorage.setItem("ketiklab-chapters", JSON.stringify(m)); } catch { /* ignore */ }
          // ...and the dictation 默写本章 put on the chapter goes with it, the run being the same: left on the old
          // number, the finish card's 下一章 into that number kept 全隐藏 and its 重练本章 turned it off (setChapterTo)
          const scope = dictationScope.current;
          if (scope && scope.key === sourceKey && scope.chapter === chapterSafe && scope.lang === lang) dictationScope.current = { ...scope, chapter: ch };
        }
        const slot = at - ch * 20;
        // inside the done window the word is finished and its advance timer still holds the old
        // index: the move is taken over here, or the timer stepped from the stale slot and the
        // card wrapped back to a word already answered
        if (finishing.current && loopIx + 1 >= loopTimes) {
          const wasWrong = hadWrong.current || slipOn.current === wordId;
          // (a word only recognised on 认读 is no answer, and the tally leaves it out, as advanceOrFinishChapter does)
          if (wasWrong || !recognizeOnly) setChDone(n => n + 1); if (wasWrong) setChWrongKeys(k => Array.from(new Set([...k, wordId])));
          setTyped(""); resetWordRun(); autoSpokenWord.current = null;
          const left = Math.min(20, remaining.length - ch * 20);
          if (slot + 1 >= left) { setChElapsed(Math.max(0, secondsRef.current - chapterStart.current)); setFinishedChapter(ch); setChapterFinished(true); setRunning(false); }
          else setIndex(slot + 1);
          return;
        }
        // (the [index] reset stands aside for this move: the word is the same, its slip stays noted)
        if (slot !== index % Math.max(learnItems.length, 1)) sameWordMoved.current = true;
        if (ch !== chapterSafe || slot !== index % Math.max(learnItems.length, 1)) setIndex(slot); return;
      }
      // unstarred inside the done window: the pass is counted, but its chapter tally waits in the
      // advance timer, which resetWordRun cancels (the finish card ran one short); and the timer's
      // move would have stepped over the word that slides into this slot
      // (only on the last repetition in loop mode, as finishWord counts: on an earlier one the
      // word is not done yet and the timer was going to repeat it, not to move on)
      // (read before resetWordRun clears the flag: the guard below used to read it after, so a
      // chapter whose only answered word was this one, its last, ended without a card)
      const justDone = finishing.current && loopIx + 1 >= loopTimes;
      if (justDone) { const wasWrong = hadWrong.current || slipOn.current === wordId; if (wasWrong || !recognizeOnly) setChDone(n => n + 1); if (wasWrong) setChWrongKeys(k => Array.from(new Set([...k, wordId]))); }
      // the next favourite slides into this slot: nothing typed so far belongs to it
      setTyped(""); resetWordRun(); autoSpokenWord.current = null;
      unstarredAt.current = performance.now();
      // the slot was the chapter's last: nothing slides in, and wrapping to word 1 ran the
      // whole list a second time (4 words counted for 2 favourites)
      const slot = index % Math.max(learnItems.length, 1), left = Math.min(20, remaining.length - chapterSafe * 20);
      // (only when something of this chapter was answered: an untouched chapter emptied this way has no
      // card to show, and the wrap to word 1 counts nothing twice)
      // a chapter gone through on 认读 ends with chDone 0 (recognition answers nothing): time spent in it
      // counts as having been there, or unstarring its last word sent the card back a word
      if (remaining.length && slot >= left && (chDone > 0 || chSkipped > 0 || justDone || secondsRef.current > chapterStart.current)) { setChElapsed(Math.max(0, secondsRef.current - chapterStart.current)); setFinishedChapter(chapterSafe); setChapterFinished(true); setRunning(false); }
      // nothing answered yet: the card shows the chapter's new last word, so the index says so too — left
      // one past the list it rendered that word by wrap-round while the stored position stayed one too far
      else if (remaining.length && slot >= left && left > 0) setIndex(left - 1);
    }
    // an empty favourites list would fall back to the ladder while still labelled 我的收藏
    // (the topic words are another list: a 默写本章 dictation on the favourites ends, or they came up all hidden.
    // A review over the chapter's misses keeps it on its own words, and 退出复习 onto the topic words ends it)
    if (!remaining.length) { if (!reviewKeys) endChapterDictation(); sourceReq.current++; setSource("trio"); persistSource("trio"); }
  }
  function changeLoop(n: number) {
    setLoopTimes(n); setLoopIx(0);
    try { localStorage.setItem("ketiklab-loop", String(n)); } catch { /* ignore */ }
    setTimeout(() => input.current?.focus(), 20);
  }
  function pickFontSize(fs: FontSize) {
    setFontSize(fs);
    try { if (fs === "m") localStorage.removeItem("ketiklab-font-scale"); else localStorage.setItem("ketiklab-font-scale", fs); } catch { /* ignore */ }
  }
  // the ref first, so the sample read straight after is read at the new rate
  function pickSpeechRate(r: SpeechRate) {
    speechRateRef.current = r;
    setSpeechRate(r);
    try { if (r === 0.8) localStorage.removeItem("ketiklab-speech-rate"); else localStorage.setItem("ketiklab-speech-rate", String(r)); } catch { /* ignore */ }
    speak(targetWord, targetVoice, true);
  }
  function pickAutoSpeak(on: boolean) {
    setAutoSpeak(on);
    try { if (on) localStorage.removeItem("ketiklab-autospeak"); else localStorage.setItem("ketiklab-autospeak", "0"); } catch { /* ignore */ }
  }
  function pickGoal(g: DailyGoal) {
    setDailyGoal(g);
    try { if (g === 20) localStorage.removeItem("ketiklab-goal"); else localStorage.setItem("ketiklab-goal", String(g)); } catch { /* ignore */ }
  }
  // the choice's sample: a click, or for 仅提示音 (no click) the finished-word chime it keeps
  function pickSound(pf: SoundProfile) {
    setSoundProfileState(pf); setSoundProfile(pf);
    if (pf === "cues") successChime(); else if (pf !== "off") keyClick();
  }
  async function exportProgress() {
    // a refused database read (storage revoked, a corrupted store) used to go into the file as
    // reviews: [] without a word, and a device restored from it had no ladder left
    let reviews: ReviewRecord[];
    try { reviews = await getAllRecords(); } catch {
      alert(TX("没有导出：浏览器拒绝读取复习记录，请重试一次。", "Tidak diekspor: browser menolak membaca jadwal pengulangan. Coba sekali lagi.", "Nothing was exported: the browser refused to read the review schedule. Try once more.", uiLang));
      return;
    }
    const payload = {
      app: "ketiklab", version: 1, exportedAt: new Date().toISOString().slice(0, 19),
      local: Object.fromEntries(Object.keys(localStorage).filter(k => BACKUP_KEYS.has(k)).map(k => [k, localStorage.getItem(k)])),
      reviews,
    };
    const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `ketiklab-backup-${todayStr(0)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function importProgress(file: File) {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (data.app !== "ketiklab") throw new Error("bad file");
        // each value in its own try: one the browser refuses (a 12 MB string over the quota) used to end the loop
        // half-way with 文件格式不对 and no reload, and the in-memory state then wrote over the keys that had landed.
        // The rest still lands, the refusal is named, and the page reloads as on every other import
        let storageLost = false;
        // the progress keys keep the newer of the two copies per entry, as the review rows already do
        // (restoreRecords): a file exported last month used to write its counts, its days and its
        // favourites over this device's, so restoring an old backup lowered 累计 and the streak, dropped
        // every star added since and brought back the stars removed since. They merge as two devices'
        // copies merge (cloud mergeProgress, this device on top): counts take the larger value, each day
        // its larger count, the 错词本 and the favourites are unioned with each removal (its tombstone)
        // weighed against the star's add time. The settings and the chapters are restored from the file
        const incoming: ProgressBlob = {}, own: ProgressBlob = {};
        if (data.local && typeof data.local === "object") for (const [k, v] of Object.entries(data.local)) if (BACKUP_KEYS.has(k) && typeof v === "string" && storable(k, v)) {
          if (IMPORT_MERGED.includes(k)) { incoming[k] = v; continue; }
          try { localStorage.setItem(k, v); } catch { storageLost = true; }
        }
        if (Object.keys(incoming).length) {
          for (const k of IMPORT_MERGED) { const v = localStorage.getItem(k); if (v !== null) own[k] = v; }
          // (neither copy carries the account's reset mark, so neither is set aside as from before a reset)
          const merged = mergeProgress(incoming, own);
          for (const k of IMPORT_MERGED) if ((k in incoming || k === FAV_OFF_KEY) && typeof merged[k] === "string") try { localStorage.setItem(k, merged[k] as string); } catch { storageLost = true; }
        }
        // the review ladder lives in IndexedDB; a refused write there used to be swallowed and
        // the page reloaded with an empty ladder and no word about it
        let reviewsLost = false;
        if (Array.isArray(data.reviews)) await restoreRecords(data.reviews).catch(() => { reviewsLost = true; });
        // the imported data may be in the old key shape, whatever this device had already done
        try { localStorage.removeItem("ketiklab-keys"); } catch { /* ignore */ }
        if (reviewsLost) alert(TX("设置和进度已导入，但复习记录没有恢复：浏览器拒绝了数据库写入，请重试一次。", "Pengaturan dan progres sudah diimpor, tetapi jadwal pengulangan tidak dipulihkan: browser menolak penulisan basis data. Coba sekali lagi.", "Settings and progress were imported, but the review schedule was not restored: the browser refused the database write. Try once more.", uiLang));
        if (storageLost) alert(TX("有些值没有导入：浏览器拒绝了存储写入（文件里某个值太大），其余已导入。", "Sebagian nilai tidak diimpor: browser menolak penulisan penyimpanan (ada nilai yang terlalu besar di file). Sisanya sudah diimpor.", "Some values were not imported: the browser refused the storage write (a value in the file is too large). The rest was imported.", uiLang));
        window.location.reload();
      } catch { alert(TX("导入失败：文件格式不对", "Impor gagal: format file tidak valid", "Import failed: invalid file", uiLang)); }
    };
    reader.readAsText(file);
  }
  skipRef.current = skipWord;
  replayRef.current = () => { if (!chapterFinished) speak(targetWord, targetVoice); };
  runningRef.current = running;
  targetRef.current = targetWord;
  // the 320 ms done-window timer has cleared `finishing` but the next word is not rendered yet:
  // this render's handlers still hold the finished word, which must not be graded or skipped
  // again (it was counted twice, the key after it lost, and the next word filed as a miss).
  // Not during the red flash of a wrong 输入法 commit, which ENTER still skips as before
  function wordDone() { return !wrongFlash && typed.length > 0 && (practiceLang === "zh" ? typed === targetWord : typed.toLowerCase() === foldTypography(targetWord).toLowerCase()); }
  // returns whether the word was skipped: the 打拼音 box asked, and a bounced ENTER it ignored
  // had marked the new word's instance as over, so the letters typed next were no longer kept
  // across a view switch (ZhSteps end)
  function skipWord(): boolean {
    if (finishing.current || wordDone()) return false;
    // a skip gets the same 320 ms window as a pass: a second ENTER 40–300 ms on (a double tap,
    // a bounce) skipped the next word unseen and filed its lapse and 错词本 entry
    if (performance.now() - skippedAt.current < 320) return false;
    skippedAt.current = performance.now();
    if (!lapseRecorded.current && slipOn.current !== wordId) recordReview(wordId, false, undefined, legacyId).then(refreshSrs).catch(() => {});
    resetWordRun();
    // the skip is the word's verdict and its lapse is written: a later run of the same word
    // that leaves index at 0 (a one-word list retried, 练习错词 after a one-word review) never
    // passes the [index] effect, and the stale slip graded a perfect answer as missed
    slipOn.current = ""; peeked.current = "";
    setAttempts(n => n + 1);
    unretire(wordId);
    setMistakes(m => Array.from(new Set([wordId, ...m])).slice(0, 30));
    setTyped("");
    // a skip is a miss (the 错词 list, 练习错词) but no word done: the card's count agrees with today's
    advanceOrFinishChapter(true, false, true);
    return true;
  }
  // byList: chosen in the list box, by mouse or with the arrows. Its focus stays there, so that the next arrow goes on
  // to the next chapter; it went to the typing box, with the clock running, after the first. Only a running card
  // gets its box back, as after a pick of a language
  function setChapterTo(n: number, byList = false) {
    const target = Math.max(0, Math.min(n, chapterCount - 1));
    // another chapter is other words, and the dictation 默写本章 put on this one ends; the same chapter again
    // (重练本章, the select re-picked, a 下一章 that wraps round a one-chapter list) is the same words and keeps it
    const scope = dictationScope.current;
    if (scope && (scope.chapter !== target || scope.key !== sourceKey || scope.lang !== lang)) endChapterDictation();
    sourceReq.current++;
    clampAt.current = null;
    setChapter(target);
    try {
      const m = readChapters();
      m[sourceKey] = target;
      localStorage.setItem("ketiklab-chapters", JSON.stringify(m));
    } catch { /* ignore */ }
    finishedBeforeReview.current = null;
    setChapterFinished(false); setChDone(0); setChSkipped(0); resetTomorrow(); setChWrongKeys([]); setWrongCountWord(0);
    chapterStart.current = secondsRef.current;
    // a new run of the chapter, like choosing the list anew: a slip remembered on its first
    // word (lapse already written) must not grade the run's perfect answer as missed — when
    // the index is already 0 the [index] reset that clears it does not fire
    setIndex(0); setTyped(""); resetWordRun(); slipOn.current = ""; peeked.current = ""; autoSpokenWord.current = null;
    if (byList) refocusBox(); else setTimeout(() => input.current?.focus(), 30);
  }
  function retryChapter() { setChapterTo(chapterSafe); }
  // 默写本章: the chapter just typed with its words in view, typed again from memory — every word hidden
  // (默写 全隐藏) and the run started over from its first word as 重练本章 starts it. The dictation is this
  // chapter's (dictationScope): it stays through 重练本章, 练习错词 and 退出复习 back to the card, and goes back
  // to 关 when the learner leaves these words — another chapter, list or learning language, a rung, 开始复习, a
  // word opened from the library or the 错词本. It used to stay on like one picked in the mode row (ef8cf53):
  // carried into 下一章 it turned twenty words never seen into a blind test, whose slips wrote SRS lapses and
  // pushed real misses out of the 30-entry 错词本. A dictation button pressed in the mode row stays as before
  function dictateChapter() { dictationScope.current = { key: sourceKey, chapter: chapterSafe, lang }; setDictation("all"); retryChapter(); }
  // the finish card's main button has the focus as the card comes up, and the keys still under way belong to the last
  // word: the SPACE typed behind it, the second or the held ENTER of a skip. They pressed the button, and the card
  // with the accuracy and the missed words was gone before it could be read
  function finishKey(e: React.KeyboardEvent) {
    const since = Date.now() - finishedAt.current;
    if (e.key === "Enter" ? e.repeat || since < 400 : e.key === " " && (e.repeat || since < 1500)) e.preventDefault();
  }
  function nextChapter() { setChapterTo(chapterSafe + 1 >= chapterCount ? 0 : chapterSafe + 1); }
  // the chapter's finish card, when a review is started over it, for exitReview to put back
  // ...and a review started over a review (练习错词 on the review's own card) keeps what the first
  // one kept: it used to null it, and 退出复习 landed on word 1 of the chapter with no card
  function keepFinishCard() {
    if (reviewKeys) return;
    finishedBeforeReview.current = chapterFinished ? { key: sourceKey, lang, chapter: chapterSafe, done: chDone, wrong: chWrongKeys, elapsed: chElapsed, tomorrow: chTomorrow, skipped: chSkipped } : null;
    wordBeforeReview.current = { key: sourceKey, id: wordId };
  }
  function practiceChapterWrong() {
    if (!chWrongKeys.length) return;
    keepFinishCard();
    const keys = chWrongKeys.slice();
    // the review list is built from refs, so resolve the missed words the same way a due list is
    const req = ++sourceReq.current;
    resolveReviewRefs(keys).then(refs => {
      if (!refs.length || req !== sourceReq.current) return;
      // this session holds the chapter's missed words, not the due list: the earlier review's
      // total would otherwise be printed under it as "复习模式 · 2 / 5"
      setReviewRefs(refs); setReviewKeys(refs.map(r => r.key)); setReviewDueTotal(0);
      setChapterFinished(false); setChDone(0); setChSkipped(0); resetTomorrow(); setChWrongKeys([]); chapterStart.current = secondsRef.current;
      setIndex(0); setTyped(""); resetWordRun(); autoSpokenWord.current = null;
      setRunning(true);
      setTimeout(() => input.current?.focus(), 30);
    }).catch(() => {});
  }
  // carried: the text comes from the done window of the word before, not from the box, so it is
  // graded even while a composition is open and leaves staleLen for that composition's commit
  function handleType(raw: string, carried = false) {
    // a full-width letter on an English or Indonesian word is the learner's own letter (foldWidth)
    const fold = (s: string) => practiceLang === "zh" ? foldTypography(s) : foldWidth(foldTypography(s));
    if (finishing.current || wordDone()) {
      // the box still shows the finished word; what follows it is the start of the next one.
      // An IME commit too: the next word committed inside the window used to be dropped and had
      // to be typed again (a composition still open here is left alone: it is graded, through
      // staleLen, when it ends)
      const n = targetWord.length;
      // a carried word passed under an open composition: the box still shows the word before it,
      // so the commit that ends the composition is read behind that stale prefix here too
      // ...and the box and passedAt go with it: with the word before left in the box, the next composition was measured
      // from a wrong place, and at 60 words a minute on a phone a word typed right was dropped and the next one missed
      if (!isComposing.current) {
        passedAt.current = 0; crossed.current = false;
        if (staleLen.current > 0) { raw = (lit.current ?? typed) + raw.slice(staleLen.current); staleLen.current = 0; if (input.current) input.current.value = raw; }
      }
      if (!isComposing.current && raw.length > n && fold(raw.slice(0, n)).toLowerCase() === fold(targetWord).toLowerCase()) {
        carry.current += raw.slice(n);
        if (input.current) input.current.value = raw.slice(0, n);
      }
      return;
    }
    // ignore mid-IME-composition (Chinese pinyin etc.) — but some phone keyboards compose a Latin word too, letter by
    // letter until a space or a suggestion commits it: no letter lit up, and a word typed right to its end stood there.
    // While what they compose is a right beginning the letters light up, and the finished word passes. Anything else
    // waits for the commit, as before, and nothing is written into the box, which would end the composition
    if (isComposing.current && !carried) {
      if (!COARSE || practiceLang === "zh" || flashRoll.current) return;
      staleLen.current = Math.min(staleLen.current, raw.length);
      if (staleLen.current > 0 && !raw.startsWith(staleText.current.slice(0, staleLen.current))) return;
      const base = lit.current ?? typed;
      let text = fold(staleLen.current > 0 ? base + raw.slice(staleLen.current) : raw);
      const whole = fold(targetWord).toLowerCase();
      // two short words run together inside the window of the one before (no, no, no): the first passes, the rest is the next one's
      const past = staleLen.current > 0 && text.length > whole.length && text.toLowerCase().startsWith(whole) ? text.length - whole.length : 0;
      if (past) text = text.slice(0, whole.length);
      if (!whole.startsWith(text.toLowerCase())) return;
      lit.current = base;
      if (text.length > typed.length) keyClick();
      if (autoSpeak && text && autoSpokenWord.current !== targetKey && !holdSpeech) { autoSpokenWord.current = targetKey; speak(targetWord, targetVoice, true); }
      setTyped(text);
      if (text.length === targetWord.length) { passedAt.current = raw.length - past; finishWord(); }
      return;
    }
    // what the word holds before this input: the graded text, or during a strict-mode red flash the
    // text the flash rolls back to. Keys typed (or an IME re-commit) during the 350 ms flash used to
    // be dropped outright, so `said` typed straight after a slip left the box empty and the word
    // unpassed. The rollback is taken now and the new keys graded on top of it; the slip that
    // started the flash is already noted and counted, so it is not counted again here
    let prev = lit.current ?? typed;
    if (!carried) lit.current = null;
    const roll = flashRoll.current;
    if (roll) {
      if (raw === roll.text) return;
      raw = raw.startsWith(roll.text) ? roll.base + raw.slice(roll.text.length) : raw;
      // ...but a short word's first slip rolls back to nothing, and a fast typist's next keys are
      // still the rest of the word (h x l l o for hello): graded from an empty box each one was a
      // new slip, three of them brought the skip button after one typo. Keys that do not restart
      // the word are left to the flash, as before 3859db3; a restart (z then said) is graded
      if (roll.base === "" && !fold(targetWord).toLowerCase().startsWith(fold(raw).toLowerCase())) return;
      cancelFlash(); prev = roll.base;
    }
    // the box still shows the previous word (or the rolled-back text) in front of
    // this commit: grade only what was committed since, after the kept prefix.
    // Consumed here, not left to the layout effect below: the box is rewritten to the graded
    // text, so the stale prefix is gone — a composition cancelled over it graded nothing and
    // rendered nothing, and the word committed next, within the second before the clock tick
    // re-rendered, was cut by that length and filed as a lapse (自信的 graded as 的)
    if (staleLen.current > 0 && !carried) { raw = raw.startsWith(staleText.current.slice(0, staleLen.current)) ? prev + raw.slice(staleLen.current) : prev; staleLen.current = 0; }
    // iOS and macOS smart punctuation type ’ for the apostrophe in driver's license and
    // – for the hyphen in cost-benefit analysis: folded the way the reader folds its texts
    raw = foldTypography(raw);
    // ...and a full-width ｓａｉｄ on an English or Indonesian word is said: typed right it passes, a wrong
    // full-width letter is an ordinary slip
    if (practiceLang !== "zh") raw = foldWidth(raw);
    // Never let the buffer grow past the target: extra keystrokes are simply
    // ignored, the way every other typing trainer behaves.
    let kept = practiceLang === "zh" ? raw.replace(/[^㐀-鿿]/g, "") : raw.replace(/[^a-zA-Z0-9 '\-\.&]/g, "");
    // CJK left in a Latin word's commit after that fold came from an input method (a Chinese one left on):
    // its hanzi were dropped in silence, and a commit of hanzi and letters (了ai) was graded as typed, a red
    // letter, a lapse and a 错词本 entry for a word the learner never got to type. It never counts as a miss
    // now (below), and the notice says why — read here, before the clear that the letters kept would do
    const imeText = practiceLang !== "zh" && IME_TEXT.test(raw);
    if (practiceLang === "zh" && !isComposing.current && /[a-zA-Z]/.test(raw)) {
      setImeHint("zh"); window.clearTimeout(imeHintTimer.current);
      imeHintTimer.current = window.setTimeout(() => setImeHint(h => h === "zh" ? false : h), 2500);
    } else if (imeText) { window.clearTimeout(imeHintTimer.current); setImeHint("latin"); }
    // the Latin-word notice goes once a letter is graded on the word (a key typed on a Latin keyboard),
    // not on a cancelled composition or a SPACE between words, which grade nothing
    else if (practiceLang === "zh" ? kept.length : kept.length > prev.length && kept.trim()) { setImeHint(false); }
    // after a second slip the box keeps the right prefix (实 of 实现), and an IME then commits the
    // whole word again behind it (实实现): graded as an over-long commit, it flashed red on every
    // try until the learner deleted the prefix or committed only the rest — a whole-word commit
    // behind the kept prefix is the word itself
    if (practiceLang === "zh" && prev.length > 0 && kept.length > targetWord.length && kept.startsWith(prev) && kept.slice(prev.length) === targetWord) kept = targetWord;
    // an IME commits a whole candidate at once: 实现了 picked for 实现 is a different word, not
    // extra keystrokes, and cutting it to the target's length graded it correct
    // and a Latin paste or autocorrect that puts in a longer word at once ("achievement" for achieve):
    // a single key past the end is still ignored, as soft mode types past a red letter
    const overlong = (practiceLang === "zh" ? kept.length : kept.replace(/ +$/, "").length) > targetWord.length && (practiceLang === "zh" || kept.length - prev.length > 1);
    const clean = kept.slice(0, targetWord.length);
    const norm = (x: string) => practiceLang === "zh" ? x : x.toLowerCase();
    const expected = norm(targetWord);
    const current = norm(clean);
    // the commit of a composition that began on the word before (crossed): the keyboard may have put a word of its own
    // over both, so it counts only where it is right and never as a miss
    if (crossed.current && !carried) {
      crossed.current = false;
      if (overlong || !expected.startsWith(current)) { if (input.current) input.current.value = prev; setTyped(prev); return; }
    }
    // an input method's commit is never a slip (no buzz, red letter, wrong-key count, lapse, 错词本 entry or
    // chapter miss): the letters in it stay only where they go on with the word (了sa on said), and anything
    // else puts the box back to the letters already graded. The clock runs on, the notice is up
    if (imeText && (overlong || !expected.startsWith(current))) {
      if (input.current && !isComposing.current) input.current.value = prev;
      setTyped(prev);
      return;
    }
    if (autoSpeak && prev.length === 0 && clean.length > 0 && autoSpokenWord.current !== targetKey && !holdSpeech) {
      autoSpokenWord.current = targetKey;
      speak(targetWord, targetVoice, true);
    }
    // the box is uncontrolled (a controlled value is written back during an IME composition,
    // which cancels it without a compositionend): it is made to hold exactly the graded text here,
    // since a state update to the same value renders nothing and the effect above would not run
    if (input.current && !isComposing.current && input.current.value !== clean) input.current.value = clean;
    // a SPACE as the first key of a word is the between-words gesture (the veil treats it
    // so, and the pinyin box never sees one): graded as a letter it was a wrong first key,
    // and the flash that followed swallowed the right letters typed after it
    if (prev.length === 0 && clean === " " && expected[0] !== " ") { if (input.current) input.current.value = ""; return; }
    if (!overlong && expected.startsWith(current)) {
      if (clean.length > prev.length) keyClick();
      setTyped(clean);
      if (current.length === expected.length && current.length > 0) finishWord();
    } else if (inputMode === "soft" && !overlong) {
      // Soft mode: keep what was typed, mark the bad letters red, let BACKSPACE
      // undo them. The word is one mistake for the stats and the 错词本 however many
      // keys go wrong, but every wrong key counts towards the skip button, and a
      // BACKSPACE that leaves a red letter standing is not a new slip and makes no sound.
      // a key is a slip when it is itself wrong: the right letters typed after a red one used
      // to beep and count towards the skip button because the buffer had grown
      if (clean.length > prev.length && current.slice(prev.length) !== expected.slice(prev.length, current.length)) { errorBeep(); setWrongCountWord(n => n + 1); }
      // ...and a key typed into a box already full with a red letter standing (xlease for please) is one
      // more try at a word that cannot pass as it stands: the box takes no more letters, so it used to
      // count nothing, and the skip button the other mode shows after three slips never came
      else if (kept.length > prev.length && prev.length === targetWord.length && clean.length === prev.length) { errorBeep(); setWrongCountWord(n => n + 1); }
      if (!hadWrong.current) noteSlip();
      setTyped(clean);
    } else {
      errorBeep();
      noteSlip();
      setTyped(clean);
      setWrongFlash(true);
      const firstError = wrongCountWord === 0;
      setWrongCountWord(n => n + 1);
      // graded forgiveness: full restart only on a short word's first slip;
      // otherwise keep the correct prefix so long words / phrases / repeat errors
      // don't force retyping everything from scratch.
      let k = 0;
      while (k < expected.length && k < current.length && expected[k] === current[k]) k++;
      // an over-long commit matched the whole word: keep it one character short, so it is not left finished but unpassed
      if (overlong) k = Math.min(k, expected.length - 1);
      const fullReset = firstError && targetWord.length <= 8;
      // the timer belongs to this word: a skip or a jump in the meantime
      // invalidates it, or the old prefix would be written over the new word
      const tok = ++flashToken.current;
      flashRoll.current = { text: clean, base: fullReset ? "" : targetWord.slice(0, k) };
      window.setTimeout(() => {
        if (flashToken.current !== tok) return;
        flashRoll.current = null;
        markStale();
        setTyped(fullReset ? "" : targetWord.slice(0, k));
        setWrongFlash(false); if (!pausedByButton.current && !leftByKey.current) input.current?.focus();
      }, 350);
    }
  }
  // the peek: TAB held in the App box, or the eye on the card, for a touch screen that has no TAB (a phone
  // stuck in dictation could only miss three times and skip, never seeing the word until the finish card).
  // The hidden letters, a hidden pronunciation line and the extra meaning lines show; under dictation the
  // word is peeked, and a peek never scores (finishWord: no promotion, the 错词本 entry stays)
  function peekAnswer() {
    setReveal(true);
    if (dictation !== "off" && !zhLadder) peeked.current = wordId;
    // held speech: the TAB that shows the pronunciation line also plays it, once per word
    if (holdSpeech && autoSpokenWord.current !== targetKey) { autoSpokenWord.current = targetKey; speak(targetWord, targetVoice, true); }
  }
  // a click or a tap into the box, or the TAB that comes back to it (it selects the text), left the caret before or inside
  // the letters already typed: the next letter was graded there, and 网络 typed right as 网, a tap, 络 was filed as a miss.
  // The caret goes back to the end unless something was selected on purpose, as in the 打拼音 box
  function caretEnd(el: HTMLInputElement, always: boolean) { const n = el.value.length; if (always || (el.selectionStart === el.selectionEnd && el.selectionStart !== n)) el.setSelectionRange(n, n); }
  function handleGhostKeys(event: React.KeyboardEvent<HTMLInputElement>) {
    if (isComposing.current || (event.nativeEvent as any).isComposing || event.key === "Process" || (event as any).keyCode === 229) return;
    // Shift+TAB and Escape leave the input, so the page stays reachable by keyboard
    // leaving the box is a pause: with running left true the page stayed in focus mode (the
    // sidebar hidden and unfocusable, the header still saying 暂停) and, on a word not yet
    // tried, ENTER skipped it as a miss because the fresh-card guard read running
    if (event.key === "Escape") { leftByKey.current = true; setRunning(false); input.current?.blur(); return; }
    if (event.key === "Tab" && event.shiftKey) { leftByKey.current = true; setRunning(false); return; }
    if (event.key === "Tab") { event.preventDefault(); peekAnswer(); return; }
    // a held key auto-repeats ~30/s and each repeat was a skip with a recorded lapse; and the
    // second of two quick ENTERs after a pause landed here, in the box the first had just
    // refocused, and skipped the half-typed word the first was meant to continue
    // on a phone the screen does not say that Enter skips, and pressed out of habit after a finished word it skipped the
    // next one unseen, with a lapse and a 错词本 entry: there it skips only a word that was begun
    if (event.key === "Enter") { event.preventDefault(); if (!event.repeat && Date.now() - resumeFocus.at >= 320 && !(COARSE && !typed)) skipWord(); return; }
    // the last letter held a little too long repeats into the next word, which was not up when the key went down: a miss
    // with a lapse on a word nobody had tried. No word needs a held key
    if (event.repeat && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); return; }
    // the caret of the Latin box, which nobody sees, stays behind the last letter (caretEnd below)
    if ((event.key === "Home" || event.key === "ArrowLeft" || event.key === "ArrowUp") && practiceLang !== "zh" && (!event.altKey || navigator.platform.startsWith("Mac"))) { event.preventDefault(); return; }
    if (event.key === " " && (event.ctrlKey || event.metaKey)) {
      event.preventDefault(); speak(targetWord, targetVoice); return;
    }
    // ...and so does CTRL+J (⌃J, ⌘J), which no input method binds (onAnyKey says why): taken here, so the window
    // handler, which sees it prevented, does not read the word a second time. A held key's repeats read nothing
    if (event.code === "KeyJ" && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && !event.nativeEvent.defaultPrevented) {
      event.preventDefault(); if (!event.repeat) speak(targetWord, targetVoice); return;
    }
  }
  // the meaning language lives in defByLearn per learning language, so switching back
  // brings back the one chosen for it instead of overwriting it
  // a dictionary of another language cannot be practised in the language just chosen (here or in
  // another tab): the card kept showing its English words under the new language, and so did every
  // later visit, since the saved source outlives the choice. Back to the topic words, as the library
  // page does. The dictionary may be the open one, the one whose file could not be fetched (its
  // banner and retry opened the English list under 中文), or the saved one still on its way (it
  // arrived a moment later and opened under the new language, and the reload kept it). A review
  // session is its own list (reviewItems) and keeps its place: the source underneath it moves to
  // the topic words all the same, so 退出复习 lands there and not on the foreign dictionary — the
  // [sourceKey] effect and the position write sit a review out, and a saved file held for the
  // exit opens only while the saved source is unchanged (831). True when the list was left.
  function leaveForeignDict(next: Lang): boolean {
    const dicts = dictsRef.current, src = sourceRef.current;
    const saved = (() => { try { return localStorage.getItem("ketiklab-source"); } catch { return null; } })();
    const d = dicts.find(x => x.id === src) ?? dictLoadErrorRef.current ?? (sharesChapterKey(src) ? dicts.find(x => x.id === saved) : undefined);
    if (!d || d.lang === next) return false;
    sourceReq.current++; pendingIndex.current = null; pendingChapter.current = null;
    setLinkedMissing(null); setDictLoadError(null); setGlobalSearch(false);
    setSource("trio"); persistSource("trio");
    return true;
  }
  function changeLanguage(nextLanguage: Lang) {
    langPicked.current = true;
    setLang(nextLanguage);
    endChapterDictation();
    // the topic words keep their place per language (posKey), so the [posKey] effect restores the new
    // language's word and tally in the chapter — and takes down the old language's finish card. It used
    // to start the chapter over at word 1 here, under the key the languages shared, which wiped the
    // place of the language just left
    // (a dictionary of the new language is one list whatever the language, so its chapter is kept;
    // a dictionary of another language is left for the topic words, whose chapter the effect restores)
    leaveForeignDict(nextLanguage);
    setTyped(""); resetWordRun();
    autoSpokenWord.current = null;
    setSpeakingWord(null);
    writeLangs(uiLang, nextLanguage, defByLearn);
    // no meaning language for it, chosen or defaulted (中文 under a 中文 interface): the dialog asks now, as it
    // does on a load and when a ?lib= link names such a language. The pick left it to the card's own
    // 选择释义语言, and the whole dialog then met the learner on the next visit, over the card they had come
    // back to, and on every visit after that until it was answered. The card rests meanwhile: the select is
    // exempt from the blur pause (leftForControl), so a running clock would count on under the dialog
    if (!defByLearn[nextLanguage] && !defaultDef(uiLang, nextLanguage, browserTag())) { setRunning(false); setShowLangSetup(true); return; }
    // the box's onFocus starts the clock, so an unconditional focus here turned a pick on an idle
    // card into a session (focus mode, 暂停, the timer running) nobody had begun: only a running
    // card gets its box back (the header select is a leftForControl, so the clock kept going)
    refocusBox();
  }
  // def is null when the meaning row was left on its pre-selection: nothing is stored for
  // it, so the meaning keeps following the interface language instead of freezing today's
  function saveLangSetup(ui: Lang, learn: Lang, def: MeaningLang | null, learnTouched = true) {
    // the list a ?lib= link names has not arrived (no manifest yet, no list in hand) and the
    // learner left the learning row as it was pre-filled: the link still gets to name the language
    linkedLearnPending.current = !learnTouched && !!ENTRY.lib && !dictsRef.current.length;
    const byLearn: MeaningPrefs = { ...defByLearn };
    if (def) byLearn[learn] = def;
    setUiLang(ui);
    setDefByLearn(byLearn);
    if (learn !== lang) {
      langPicked.current = true;
      setLang(learn);
      endChapterDictation();
      // the list opened by a ?lib= link or saved earlier stays only when it is of the language chosen
      // (the [posKey] effect restores the topic chapter's place for this language, as changeLanguage says)
      leaveForeignDict(learn);
      setTyped(""); resetWordRun();
      autoSpokenWord.current = null;
      setSpeakingWord(null);
      // a reading not yet begun follows the language just chosen: the [lang, readings] effect
      // above openReadings moves the untouched default, here as on the header select
    }
    writeLangs(ui, learn, byLearn);
    setShowLangSetup(false);
  }
  // the meaning language for one learning language: the Settings select passes the current one,
  // the practice card the word's own
  function changeMeaning(next: MeaningLang, learn: Lang = lang) {
    const byLearn: MeaningPrefs = { ...defByLearn };
    byLearn[learn] = next;
    setDefByLearn(byLearn);
    writeLangs(uiLang, lang, byLearn);
  }
  function changeCategory(nextCategory: WordFilter) {
    sourceReq.current++; pendingIndex.current = null; pendingChapter.current = null;
    // a list chosen here is the answer to the "linked list does not exist" banner: it used to
    // stay above the practice card through every later choice until its own button or a reload
    // (and to the "this dictionary failed to load" one, now that the practice card shows it)
    setLinkedMissing(null); setDictLoadError(null);
    // choosing a list is leaving the 🌐 search: with it on, the tab lit up but the grid kept the search's empty state
    setGlobalSearch(false);
    // out of a review whose rung or language changed: the [sourceKey] effect sat the review
    // out, and when the key is the one already current it will not fire now either
    if (reviewKeys) setChapter(savedChapter(trioChapterKey(nextCategory, lang, zhStep)));
    setReviewKeys(null);
    setCategory(nextCategory);
    setIndex(0); freshListRun();
    setTyped("");
    setSearch("");
    resetWordRun();
    autoSpokenWord.current = null;
  }
  function readSource() { try { return localStorage.getItem("ketiklab-source"); } catch { return null; } }
  function persistSource(id: string) {
    try { localStorage.setItem("ketiklab-source", id); } catch { /* ignore */ }
  }
  function selectTrio(nextCategory: WordFilter) {
    endChapterDictation(trioChapterKey(nextCategory, lang, zhStep));
    setSource("trio");
    persistSource("trio");
    changeCategory(nextCategory);
  }
  async function selectDict(d: DictInfo) {
    setSearch(""); setDictLoadError(null);
    const req = ++sourceReq.current;
    let data = dictCache.current.get(d.id);
    if (!data) {
      try {
        data = await loadDict(d);
        dictCache.current.set(d.id, data);
      } catch { if (req === sourceReq.current) setDictLoadError(d); return; }
      if (req !== sourceReq.current) return;
    }
    pendingIndex.current = null; pendingChapter.current = null;
    setLinkedMissing(null);
    endChapterDictation(d.id);
    setDictWords(data);
    setSource(d.id);
    persistSource(d.id);
    setGlobalSearch(false);
    setReviewKeys(null); setIndex(0); freshListRun(); setTyped(""); resetWordRun();
    autoSpokenWord.current = null;
    setView("learn");
    setTimeout(() => input.current?.focus(), 40);
  }
  function selectFav() {
    sourceReq.current++; pendingIndex.current = null; pendingChapter.current = null;
    endChapterDictation("fav");
    setLinkedMissing(null); setDictLoadError(null);
    setSource("fav"); persistSource("fav");
    setGlobalSearch(false);
    setReviewKeys(null); setIndex(0); freshListRun(); setTyped(""); resetWordRun();
    autoSpokenWord.current = null;
    setView("learn"); setTimeout(() => input.current?.focus(), 40);
  }
  // A file that fails is left out of allDicts (never stored as []), so the next
  // call fetches it again and gotoDictWord / resolveReviewRefs still fetch on demand.
  function ensureAllDicts(): Promise<void> {
    if (globalLoad.current) return globalLoad.current;
    const need = dicts.filter(d => !allDicts[d.id]);
    if (!need.length) return Promise.resolve();
    setGlobalLoading(true); setGlobalFailed([]);
    const run = (async () => {
      const loaded: Record<string, DictEntry[]> = {};
      const failed: string[] = [];
      for (const d of need) {
        let data = dictCache.current.get(d.id);
        if (!data) { try { data = await loadDict(d); dictCache.current.set(d.id, data); } catch { failed.push(d.id); continue; } }
        loaded[d.id] = data;
      }
      if (!mounted.current) return;
      // the closure's allDicts is as old as the click that started this load
      setAllDicts(prev => ({ ...prev, ...loaded }));
      setGlobalFailed(failed);
      setGlobalLoading(false);
    })().finally(() => { globalLoad.current = null; });
    globalLoad.current = run;
    return run;
  }
  function toggleGlobal() {
    const next = !globalSearch;
    setGlobalSearch(next);
    if (next) ensureAllDicts();
  }
  function writeChapter(key: string, ch: number) {
    try { const m = readChapters(); m[key] = ch; localStorage.setItem("ketiklab-chapters", JSON.stringify(m)); } catch { /* ignore */ }
  }
  // Land on position gi of the list that is already open. The learn view shows one
  // 20-word chapter, so a whole-list index has to become chapter + offset; and since
  // sourceKey does not change, the restore effect will not re-fire to do it.
  function moveWithinList(gi: number) {
    const ch = Math.floor(gi / 20);
    clampAt.current = null;
    writeChapter(sourceKey, ch); setChapter(ch);
    finishedBeforeReview.current = null;
    setChapterFinished(false); setChDone(0); setChSkipped(0); resetTomorrow(); setChWrongKeys([]); setWrongCountWord(0);
    chapterStart.current = secondsRef.current;
    pendingIndex.current = null; pendingChapter.current = null;
    // the word asked for may be the one just slipped on (错词本 练习 →, the library card): a
    // fresh run of it, so the slip is forgotten here too, since setIndex to the same index
    // does not run the [index] reset
    slipOn.current = ""; peeked.current = "";
    setIndex(gi % 20);
  }
  // Opening a word harder than the current rung is an explicit request for that
  // word, so climb to the step that holds it instead of landing somewhere else.
  // the rung is returned, not written: the caller persists it once the word is found, so a
  // row that opens nothing does not climb the rung on its way out
  function stepForWord(w: Word, lg: Lang = lang): ZhStep {
    // an empty map (zh-pinyin.json still on its way) rates every word level 4: climbing on
    // that would persist 输入法 for a level-1 word opened from the library a second early
    if (lg !== "zh" || zhStep === "hanzi" || !Object.keys(zhMap).length) return zhStep;
    const level = zhLevel(zhMap, w.zh.split("；")[0]);
    if (level <= zhMaxLevel(zhStep)) return zhStep;
    const next = ZH_STEPS.find(st => zhMaxLevel(st.id) >= level);
    return next ? next.id : "hanzi";
  }
  // the list holds a practised value once (practisedOnce), so a row that shares its word with an
  // earlier row is not in it under its own headword: it is found by the word the card types,
  // and opens the card that practises it. Matched by en, contamination's 污染 opened nothing.
  const indexOfWord = (list: Word[], w: Word, lg: Lang) => { const v = wordValue(w, lg); return list.findIndex(x => wordValue(x, lg) === v); };
  function gotoTrioWord(w: Word) {
    const step = stepForWord(w);
    const gi = indexOfWord(buildLadder(words, zhMap, lang, step, "all").list, w, lang);
    if (gi < 0) return;
    // a word opened from elsewhere (here, gotoDictWord, jumpToItem, practiceWord, reviewOne) leaves the words a
    // 默写本章 dictation was for, even when it lands in the same chapter: a run that starts from that word
    endChapterDictation();
    if (step !== zhStep) setZhStep(step);
    sourceReq.current++;
    setLinkedMissing(null);
    const key = trioChapterKey("all", lang, step);
    if (source === "trio" && key === sourceKey) moveWithinList(gi);
    else { pendingIndex.current = gi % 20; pendingChapter.current = Math.floor(gi / 20); slipOn.current = ""; peeked.current = ""; writeChapter(key, pendingChapter.current); }
    setGlobalSearch(false);
    setReviewKeys(null); setCategory("all"); setSource("trio"); persistSource("trio");
    setTyped(""); resetWordRun(); autoSpokenWord.current = null;
    setView("learn"); setTimeout(() => input.current?.focus(), 60);
  }
  async function gotoDictWord(dictId: string, key: string) {
    const d = dicts.find(x => x.id === dictId); if (!d) return;
    const req = ++sourceReq.current;
    let data = dictCache.current.get(d.id) || allDicts[d.id];
    if (!data) { try { data = await loadDict(d); dictCache.current.set(d.id, data); } catch { return; } }
    if (req !== sourceReq.current) return;
    const gi = data.findIndex(e => e.name === key); if (gi < 0) return;
    setLinkedMissing(null);
    endChapterDictation();
    if (source === d.id) moveWithinList(gi);
    else { pendingIndex.current = gi % 20; pendingChapter.current = Math.floor(gi / 20); slipOn.current = ""; peeked.current = ""; writeChapter(d.id, pendingChapter.current); }
    setGlobalSearch(false);
    setDictWords(data); setReviewKeys(null); setSource(d.id); persistSource(d.id);
    setTyped(""); resetWordRun(); autoSpokenWord.current = null;
    setView("learn"); setTimeout(() => input.current?.focus(), 60);
  }
  function jumpToItem(ix: number) {
    sourceReq.current++;
    setLinkedMissing(null);
    endChapterDictation();
    moveWithinList(Math.max(0, ix));
    setReviewKeys(null); setTyped(""); resetWordRun();
    autoSpokenWord.current = null; setView("learn");
    setTimeout(() => input.current?.focus(), 40);
  }
  function jumpToKey(id: string) {
    const ix = activeItems.findIndex(i => `${i.lang}:${i.key}` === id);
    if (ix >= 0) { jumpToItem(ix); return; }
    const [lg, key] = splitId(id);
    // a 错词本 word of another learning language is practised as a one-word review session, the
    // way 开始复习 serves it: it used to go through changeLanguage, which wrote the other language
    // into ketiklab-langs, so the learner came back to the wrong language on the next visit
    if (lg !== lang) { reviewOne(id); return; }
    const w = trioOf(key);
    if (w) { practiceWord(w, lg); return; }
    for (const d of dicts) { const e = d.lang === lg ? rowOf(dictCache.current.get(d.id), lg, key) : undefined; if (e) { gotoDictWord(d.id, e.name); return; } }
    // a hanzi key of a first sense re-glossed since (zh:直走 for straight) is listed through
    // ZH_RENAMES by lookupKey and served by 开始复习, so 练习 → resolves it the same way
    const legacy = isWithdrawn(lg, key) ? undefined : wordByEn.get(key) || (lg === "zh" && ZH_RENAMES[key] ? wordByEn.get(ZH_RENAMES[key]) : undefined);
    if (legacy) practiceWord(legacy, lg);
  }
  function reviewOne(id: string) {
    const req = ++sourceReq.current;
    resolveReviewRefs([id]).then(refs => {
      if (!refs.length || req !== sourceReq.current) return;
      endChapterDictation();
      keepFinishCard();
      setReviewRefs(refs); setReviewKeys(refs.map(r => r.key)); setReviewDueTotal(0);
      setChapterFinished(false); setChDone(0); setChSkipped(0); resetTomorrow(); setChWrongKeys([]); chapterStart.current = secondsRef.current;
      setIndex(0); setTyped(""); resetWordRun(); slipOn.current = ""; peeked.current = ""; autoSpokenWord.current = null;
      setView("learn"); setRunning(true);
      setTimeout(() => input.current?.focus(), 40);
    }).catch(() => {});
  }
  // the click moved focus to the button; refocusing the input would run its onFocus,
  // which sets running again, so only a start gives the focus back
  function start() {
    // the button sits in the header of every view: pressed on the settings page it set `running`
    // with no card on screen (the clock sits out other views, but the learn view then opened in
    // focus mode behind its veil); from another view it opens the practice card instead
    if (view !== "learn") { setView("learn"); return; }
    // the boxes are blurred as well: Safari and Firefox on macOS do not move focus to a
    // clicked button, so the box kept grading the letters typed while "paused" and the
    // next finished word quietly resumed the clock
    if (running) { pausedByButton.current = true; setRunning(false); input.current?.blur(); document.querySelector<HTMLElement>(".zh-typebox")?.blur(); return; }
    // the finish card has no word to type: 开始 would only start the clock on nothing (the
    // button is disabled there, so a click that lands anyway changes nothing)
    if (chapterFinished) return;
    // the 打拼音 box too: after 暂停 the 开始 button left it unfocused (no caret, and on a phone no
    // keyboard) until the next key, which the window handler above sends in — a phone has no such key
    // ...and an ENTER that pressed this button is the same gesture the window handler guards: a
    // second ENTER within 320 ms used to land in the box just refocused and skip the half-typed word
    resumeFocus.at = Date.now();
    setRunning(true); setTimeout(() => (input.current ?? document.querySelector<HTMLInputElement>(".zh-typebox"))?.focus(), 20);
  }
  // Keys are "<lang>:<word key>". Within a language an English key can still exist
  // both in the trio collection and in an English dictionary: prefer the dictionary
  // being practised, then the trio collection, then the other dictionaries in
  // manifest order.
  // `report` receives the keys no list holds; complete is false when a dictionary
  // could not be fetched, so a missing key may still exist there
  async function resolveReviewRefs(keys: string[], report?: { unresolved: string[]; complete: boolean }): Promise<ReviewRef[]> {
    const found = new Map<string, ReviewRef>();
    // no manifest yet (still loading, or failed) means no dictionary was checked: a
    // key it holds must not be taken for a removed word and retired
    let complete = dicts.length > 0;
    const scan = (d: DictInfo, data: DictEntry[]) => {
      const byName = new Map(data.map(e => [e.name, e]));
      for (const k of keys) {
        const [lg, name] = splitId(k);
        if (lg !== d.lang || found.has(k)) continue;
        // ...or under its current headword: a review started before the key migration had moved
        // en:colour found no word for it, and retired the row
        const e = byName.get(name) ?? byName.get(dictRename(d.lang, name) ?? ""); if (e) found.set(k, { key: k, d, e });
      }
    };
    if (dictInfo && dictWords) scan(dictInfo, dictWords);
    // a key from a hand-edited backup may carry a prefix that is no language ("fr:achieve"):
    // rendered, wordValue(w, "fr") is undefined and the review white-screened; left unresolved
    // it is retired like a removed word
    for (const k of keys) { const [lg, key] = splitId(k); const w = trioOf(key); if (w && isLang(lg) && !found.has(k)) found.set(k, { key: k, w, lang: lg }); }
    for (const d of dicts) {
      if (found.size === keys.length) break;
      if (!keys.some(k => !found.has(k) && splitId(k)[0] === d.lang)) continue;
      let data = dictCache.current.get(d.id) || allDicts[d.id];
      if (!data) { try { data = await loadDict(d); dictCache.current.set(d.id, data); } catch { complete = false; continue; } }
      scan(d, data);
    }
    // keys from before topic words had their own namespace, once no dictionary claimed them —
    // the English headword, or the hanzi of a first sense re-glossed since
    for (const k of keys) {
      const [lg, key] = splitId(k);
      const w = isWithdrawn(lg, key) ? undefined : wordByEn.get(key) || (lg === "zh" && ZH_RENAMES[key] ? wordByEn.get(ZH_RENAMES[key]) : undefined);
      if (w && isLang(lg) && !found.has(k)) found.set(k, { key: k, w, lang: lg });
    }
    if (report) { report.unresolved = keys.filter(k => !found.has(k)); report.complete = complete; }
    // a word found under its headword from before a rename (the key migration is not over, or a page of the
    // build before has written the old key again) moves now, row and 错词本 entry: the answer goes to the
    // current key, and a row left under the old one was due again however often the word was answered
    const late = new Map<string, string>();
    for (const [k, r] of found) {
      const name = splitId(k)[1];
      if ("e" in r) { if (dictRename(r.d.lang, name) === r.e.name) late.set(k, `${r.d.lang}:${r.e.name}`); }
      else if (EN_RENAME.get(trioEn(name) ?? "") === r.w.en) late.set(k, `${r.lang}:${TRIO}${r.w.en}`);
    }
    if (late.size) {
      await renameRecords(Array.from(late)).catch(() => 0);
      setMistakes(m => m.some(k => late.has(k)) ? Array.from(new Set(m.map(k => late.get(k) ?? k))) : m);
      for (const [k, key] of late) found.set(k, { ...found.get(k)!, key });
    }
    // two keys for one word (a bare legacy "achieve" beside id:trio:achieve, "世界" beside zh:世界)
    // are one review item: listed twice, the second pass found the rung already mounted for
    // that word with its box full and dead to every key, and the session could only end in ENTER
    // — and so are two keys for two rows that type the same word (pollution and contamination,
    // both 污染): the second is served in a later session, once the first is no longer due
    // ...but a topic word and a dictionary word of the same spelling (en:trio:achieve, en-core's
    // en:achieve) are two cards with two rows, each with its own meaning and schedule: folded, the
    // dictionary row was answered and the topic row left due behind it ("1 / 2", 复习完成 with a word
    // still due). The topic words fold among themselves, the dictionary words by their own key
    const seen = new Set<string>();
    return keys.map(k => found.get(k)).filter((r): r is ReviewRef => !!r)
      .filter(r => { const id = "w" in r ? `${r.lang}:${TRIO}${wordValue(r.w, r.lang)}` : `${r.d.lang}:${r.e.name}`; if (seen.has(id)) return false; seen.add(id); return true; });
  }
  // the words the server's lists hold now in the languages of these keys, and the topic words: undefined when one of
  // the files could not be read. What is read here serves the reviews from now on; the list on the card stays as
  // it is under the learner's hands
  // ...and to a tab older than the lists it is no reason to delete (old): its rename tables do not know a word renamed
  // since, which then looks like one withdrawn, and its row was gone before the new build could move it
  async function keysOnServer(keys: string[], wait: number): Promise<{ have: Set<string>; old: boolean } | undefined> {
    const lgs = new Set(keys.map(k => splitId(k)[0]));
    try {
      const [listed, topic, build] = await Promise.all([freshJson<DictInfo[]>("manifest.json", wait), freshJson<Word[]>("words.json", wait), freshJson<{ entry: string }>("build.json", wait)]);
      const old = oldBuild.current = !new URL(import.meta.url).pathname.endsWith("/" + build.entry);
      const read = await Promise.all(listed.filter(d => lgs.has(d.lang)).map(d => freshJson<DictEntry[]>(d.file, wait).then((data): [DictInfo, DictEntry[]] => [d, dictRows(d, data)])));
      // (an empty list is no answer: every due word of its language was given up on it)
      if (!listed.length || !topic.length || read.some(([, rows]) => !rows.length)) return undefined;
      const have = new Set<string>();
      for (const w of wordRows(topic)) for (const lg of LANGS) for (const name of [TRIO + w.en, w.en, ...(lg === "zh" ? [wordValue(w, lg)] : [])]) if (!isWithdrawn(lg, name)) have.add(`${lg}:${name}`);
      for (const [d, rows] of read) { keepRows(d, rows); for (const e of rows) have.add(`${d.lang}:${e.name}`); }
      return { have, old };
    } catch { return undefined; }
  }
  // the newest press opens the session, and only while the learner waits for it here: two presses while the lists were
  // being read opened it twice, back at its first word, and a late answer opened it over a word being typed elsewhere.
  // (A guard that held the second press back left the button dead for as long as a stalled download hung)
  async function startReview() {
    const run = ++reviewRun.current;
    // (the lists are at hand as a rule: only a start that takes its time says so)
    const slow = window.setTimeout(() => setReviewOpening(true), 400);
    try { await openReview(() => reviewRun.current === run && mounted.current); }
    finally { window.clearTimeout(slow); if (reviewRun.current === run && mounted.current) setReviewOpening(false); }
  }
  async function openReview(wanted: () => boolean) {
    // no IndexedDB (a browser that blocks storage): the 错词本 review needs none of it
    const due = await getDueKeys().catch(() => [] as string[]);
    let keys = due.length ? due : mistakes.slice();
    if (!keys.length) return;
    const report = { unresolved: [] as string[], complete: true };
    let refs = await resolveReviewRefs(keys, report);
    if (!wanted()) return;
    // a word renamed or removed by a content update has no list to be practised in:
    // its row would count as due forever, so it is retired (only once every
    // dictionary could be checked), and the 错词本 drops it too
    // ...and only once the server's own lists were: the ones in hand may be from before a release, and the words
    // learned since, in another tab or on another device, were deleted here, from the 错词本 and the account's copy
    const gone = new Set<string>();
    const giveUp = (have: Set<string>) => {
      for (const k of report.unresolved) { const full = splitId(k).join(":"); if (!have.has(full) && !have.has(currentKey(full))) gone.add(k); }
      if (!gone.size) return;
      if (due.length) deleteRecords(Array.from(gone)).then(refreshSrs).catch(() => {});
      setMistakes(m => m.filter(k => !gone.has(k)));
      retire(Array.from(gone));
    };
    if (report.complete && report.unresolved.length) {
      // the words at hand do not wait long for a slow line: the session opens with them, and the answer is acted on
      // when it comes
      const asked = keysOnServer(report.unresolved, refs.length ? 60000 : 10000);
      const have = refs.length ? await Promise.race([asked, new Promise<undefined>(r => window.setTimeout(r, 2500))]) : await asked;
      if (have) { refs = await resolveReviewRefs(keys, report); if (!have.old) giveUp(have.have); }
      else if (refs.length) asked.then(late => { if (!late || late.old || !mounted.current) return; giveUp(late.have); setReviewDueTotal(n => Math.max(0, n - gone.size)); });
    }
    if (gone.size) {
      // the retired keys leave the session too, or the banner counted them (2 / 3)
      keys = keys.filter(k => !gone.has(k));
      // the session took its REVIEW_CAP keys before the retirement, so a retired key's slot stayed
      // empty (59 of 61 due in a session of 60): the words waiting behind the cap fill it. The
      // retired rows may still be in the store (deleteRecords above is not awaited), so they are
      // skipped by name
      if (due.length >= REVIEW_CAP) {
        const more = (await getDueKeys(Date.now(), REVIEW_CAP + gone.size).catch(() => [] as string[])).filter(k => !gone.has(k)).slice(0, REVIEW_CAP);
        if (more.length > keys.length) { keys = more; refs = await resolveReviewRefs(keys); }
      }
      if (!refs.length && due.length && mistakes.length) { keys = mistakes.filter(k => !gone.has(k)); refs = await resolveReviewRefs(keys); }
    }
    if (!wanted()) return;
    // the total is set after the retirement, or the banner kept printing "4 / 5" for a
    // session of four with the fifth key already retired
    setReviewDueTotal(due.length ? Math.max(0, srs.due - gone.size) : 0);
    // the due words live in a dictionary that could not be fetched: the button used to do
    // nothing at all, and the empty state kept pointing back at it
    setReviewLoadFailed(!refs.length && (!report.complete || report.unresolved.length > gone.size));
    if (!refs.length) return;
    sourceReq.current++;
    // the due words are not the chapter's: a 默写本章 dictation ends here (练习错词 keeps it, being that chapter's misses)
    endChapterDictation();
    keepFinishCard();
    setReviewRefs(refs);
    // the keys the resolved items keep: two keys for one word were counted as "1 / 2" otherwise
    setReviewKeys(refs.map(r => r.key));
    setChapterFinished(false); setChDone(0); setChSkipped(0); resetTomorrow(); setChWrongKeys([]); chapterStart.current = secondsRef.current;
    // the slip remembered for the word at index 0 belongs to the list it happened in: kept, a
    // review that opens on the same word graded its perfect answer as a miss (setIndex(0)
    // while index is 0 does not run the [index] reset)
    setIndex(0); setTyped(""); resetWordRun(); slipOn.current = ""; peeked.current = ""; autoSpokenWord.current = null;
    setView("learn"); setRunning(true);
    setTimeout(() => input.current?.focus(), 40);
  }
  // the chapter's tally and clock restart. The rung or learning language may have changed
  // during the review (a rung button clicked there): the list now current opens at
  // its own saved chapter and word, not at the one the review started from — which 下一章
  // then wrote over the real position
  function exitReview() {
    // the saved dictionary whose file arrived during the review opens now (the [sourceKey] effect then
    // places its own chapter and word); a language picked meanwhile leaves it, as at a word boundary.
    // Opened, it is another list, and a 默写本章 dictation ends as it does for a list picked in the library
    if (lateDict.current) { const open = lateDict.current; lateDict.current = null; if (open()) endChapterDictation(); }
    setReviewKeys(null); setReviewDueTotal(0);
    let ch = savedChapter(sourceKey);
    // the finish card the review was started over comes back, with its tally, when the list, the
    // learning language and the chapter are still the ones it was for (a rung or language change
    // inside the review moves the list, and the chapter then opens at its own saved word, as below)
    const kept = finishedBeforeReview.current; finishedBeforeReview.current = null;
    const restore = !!kept && kept.key === sourceKey && kept.lang === lang && kept.chapter === ch;
    let pos = savedPosition(posKey, ch), favMoved = false;
    const saved = { ch, pos };
    // the favourites moved under the review: the card follows the word it was on, as favListChanged
    // does outside a review — restored by index it landed on a word already answered (★ on a review
    // word had put it at the front). Not under a finish card, which keeps its chapter (154d29c)
    const was = wordBeforeReview.current; wordBeforeReview.current = null;
    if (!restore && source === "fav" && was && was.key === sourceKey) {
      const at = activeItems.findIndex(it => `${it.lang}:${it.key}` === was.id);
      if (at >= 0 && at !== ch * 20 + pos) { ch = Math.floor(at / 20); pos = at % 20; writeChapter(sourceKey, ch); favMoved = true; }
    }
    // (the list now current may be one opened inside the review, whose place goes by its word as after a reload)
    const moved = restore || favMoved ? null : placeByWord(posKey, ch, pos);
    if (moved) ({ ch, pos } = moved);
    // ...or shrank (the word itself unstarred in the review): the chapter's last word, not a wrap-round
    const n = activeItems.slice(ch * 20, ch * 20 + 20).length;
    if (n && pos >= n) pos = n - 1;
    // a 默写本章 dictation comes back with its chapter (练习错词 over the chapter's card), as setChapterTo keeps it.
    // The chapter is read from storage, which another tab may have moved on meanwhile: other words, 关
    const scope = dictationScope.current;
    if (scope && (scope.chapter !== ch || scope.key !== sourceKey || scope.lang !== lang)) endChapterDictation();
    setChapter(ch);
    // a review started half-way through the chapter (开始复习 from the 错词本): the chapter's tally,
    // saved with its position, comes back with the word, as after a reload
    const mid = restore ? null : savedTally(posKey, moved ? saved.ch : ch);
    setChapterFinished(restore); setChDone(restore ? kept.done : mid?.done ?? 0); setChSkipped(restore ? kept.skipped : mid?.skipped ?? 0); setChWrongKeys(restore ? kept.wrong : mid?.wrong ?? []); resetTomorrow(restore ? kept.tomorrow : mid?.tomorrow ?? 0);
    // the card has no word to type, so the clock stops as it does when a chapter ends
    if (restore) { setFinishedChapter(kept.chapter); setChElapsed(kept.elapsed); setRunning(false); }
    chapterStart.current = secondsRef.current - (mid?.el ?? 0);
    if (moved) followPlace(saved, moved);
    // same as startReview: the slip noted inside the review must not grade the list's word
    setIndex(pos); setTyped(""); resetWordRun(); slipOn.current = ""; peeked.current = ""; autoSpokenWord.current = null;
    // the banner's button took the focus without pausing (leftForControl): the list's card gets it back,
    // as a rung pill gives it back — the clock ran on behind a veiled card in focus mode
    if (!restore) refocusBox();
  }
  function practiceWord(w: Word, lg: Lang = lang) {
    setReviewKeys(null);
    const cat: WordFilter = category === "all" || w.category === category ? category : w.category;
    const step = stepForWord(w, lg);
    // index into the list the learn view consumes, not the unfiltered category:
    // it slices 20 at a time, so an index taken from a 590-long list landed on
    // whatever sat at that offset inside the current chapter
    const gi = indexOfWord(buildLadder(words, zhMap, lg, step, cat).list, w, lg);
    if (gi < 0) return;
    endChapterDictation();
    if (step !== zhStep) setZhStep(step);
    sourceReq.current++;
    setLinkedMissing(null);
    const key = trioChapterKey(cat, lg, step);
    if (source === "trio" && key === sourceKey) moveWithinList(gi);
    else {
      pendingIndex.current = gi % 20;
      pendingChapter.current = Math.floor(gi / 20);
      slipOn.current = ""; peeked.current = "";
      writeChapter(key, pendingChapter.current);
      if (cat !== category) setCategory(cat);
      if (source !== "trio") { setSource("trio"); persistSource("trio"); }
    }
    setTyped(""); resetWordRun(); autoSpokenWord.current = null; setView("learn");
    // a dictionary word opened from the library lands in the box; a topic word did not
    setTimeout(() => input.current?.focus(), 60);
  }
  function resetProgress() {
    // signed in on a device that syncs, the account's copy is erased too (resetCloudProgress): cleared
    // here alone, the next sync merged the account's counts and lists straight back, and said so
    const uid = syncedAccount();
    if (!window.confirm(uid
      ? TX("确定清除全部学习进度？这台设备和账号（云端）里的进度都会清除，其他设备同步后也会清空。此操作无法撤销（可先在数据统计页导出备份）", "Hapus semua progres? Progres di perangkat ini dan di akun (cloud) akan dihapus, dan perangkat lain ikut kosong setelah sinkron. Tidak bisa dibatalkan (ekspor cadangan dulu di halaman statistik)", "Erase all progress? It is erased on this device and in your account (cloud), and your other devices follow when they sync. This cannot be undone (export a backup from Statistics first)", uiLang)
      : TX("确定清除全部学习进度？此操作无法撤销（可先在数据统计页导出备份）", "Hapus semua progres? Tidak bisa dibatalkan (ekspor cadangan dulu di halaman statistik)", "Erase all progress? This cannot be undone (export a backup from Statistics first)", uiLang))) return;
    setCorrect(0); setAttempts(0); setMistakes([]); setDayCounts({}); setSessionWords(0);
    // the word within each chapter too: kept, a chapter-1 position survived the reset (the other
    // chapters' did not, their chapter now being 0), and the list reopened at word 8 of a fresh run
    try { localStorage.removeItem("ketiklab-chapters"); localStorage.removeItem("ketiklab-position"); } catch { /* ignore */ }
    if (reviewKeys) exitReview();
    setChapterTo(0);
    resetAll().then(refreshSrs).catch(() => {});
    if (!uid) return;
    // written now, not left to the persisting effects: the push below reads storage, and the old counts
    // still there would go up as the newest copy of the account's progress
    try { localStorage.setItem("ketiklab-state", JSON.stringify({ correct: 0, attempts: 0, mistakes: [] })); localStorage.setItem("ketiklab-days", "{}"); } catch { /* ignore */ }
    void resetCloudProgress(uid).catch(() => { /* the mark stays on this device; autoPush carries it */ });
  }
  function changeReadingFilter(code: ReadingLang) {
    setReadingLang(code);
    // the piece in hand stays, with its group open, while the filter still holds it: every
    // filter click used to jump to the first piece and drop the lines already typed
    if (code === "all" || reading.lang === code) { setOpenReadingGroup(code === "all" ? `lang:${reading.lang}` : `genre:${reading.genre}`); return; }
    // ...and the first piece of the new language opens with its genre group, as the restore and
    // the same-language filter do: it was marked current inside a folded group
    const first = readings.find(pc => pc.lang === code);
    setOpenReadingGroup(first ? `genre:${first.genre}` : null);
    // the filter picked this piece, not the learner: a change of learning language still moves it
    if (first && first.id !== readingId) { chooseReading(first.id); readingDefaulted.current = true; }
  }
  function chooseReading(id: string) {
    readingDefaulted.current = false;
    // a line finished within the last 220 ms belongs to the piece just left: the new one opened on its second line
    window.clearTimeout(readingNext.current);
    setReadingId(id); setReadingLine(0); setReadingTyped(""); setReadingSeconds(0); setReadingActive(false); setReadingDone(false);
    setTimeout(() => readingInput.current?.focus(), 30);
  }
  // every change of the reading textarea; the line is graded, and finished, only from committed text
  function readingTypedNow(raw: string, composing: boolean) {
    let v = raw.replace(/\n/g, "").replace(/--/g, "\u2014");
    // (a composition begun behind a finished line stops the line's 220 ms: the next line came up under it and emptied the
    // box. It is graded, both lines of it, when it is committed)
    window.clearTimeout(readingNext.current);
    if (composing) { setReadingTyped(v); return; }
    // a space between two lines belongs to neither: kept at the head of the next one, it set every letter one place off
    v = v.replace(/^\s+/, "");
    const end = readingEnd(v), rest = end < 0 ? "" : v.slice(end).trimStart();
    // letters typed on past the end of the line open the next one at once: those of the 220 ms before it came up were
    // thrown away, and the line was red from its first letter. A space behind the last word (a phone's suggestion puts
    // one in) finishes the line all the same
    setReadingTyped(end < 0 ? v : v.slice(0, end));
    if (rest) nextReadingLine(rest);
    else if (end >= 0) readingNext.current = window.setTimeout(() => nextReadingLine(""), 220);
  }
  function nextReadingLine(typedAhead: string) {
    window.clearTimeout(readingNext.current);
    if (readingLine === reading.lines.length - 1) { setReadingDone(true); setReadingActive(false); return; }
    setReadingLine(readingLine + 1); setReadingTyped(typedAhead);
    // the letters typed on may be the whole next line (a commit of two lines): nothing more is typed there, so it
    // moves on by itself as well
    if (foldReading(typedAhead).startsWith(foldReading(reading.lines[readingLine + 1]))) readingNext.current = window.setTimeout(() => readingSubmit.current(), 220);
    setTimeout(() => readingInput.current?.focus(), 30);
  }
  function submitReading() {
    const end = readingEnd(readingTyped);
    if (end >= 0) nextReadingLine(readingTyped.slice(end).trimStart());
  }
  readingSubmit.current = submitReading;
  function restartReading() {
    window.clearTimeout(readingNext.current);
    setReadingLine(0); setReadingTyped(""); setReadingSeconds(0); setReadingDone(false); setReadingActive(false);
    setTimeout(() => readingInput.current?.focus(), 30);
  }

  // 学到第 n / m 章 on a word list's card in the library: the chapter ketiklab-chapters holds for the
  // list (its id is the key setChapterTo and the other writers use), read as savedChapter reads it; a list
  // typed in but never moved on from its first chapter is in ketiklab-position only, under the same id,
  // and showed nothing while a list whose 下一章 was pressed once showed 第 2 章. A list never opened shows
  // nothing. m counts its 20-word chapters as chapterCount does, from the
  // loaded list when there is one, and n is clamped to it should the list have shrunk since
  const listChapters: Record<string, unknown> = view === "library" ? readChapters() : {};
  const listPositions: Record<string, unknown> = view === "library" ? readPositions() : {};
  // (a dictionary's place is kept under its id in every learning language — posKey is the id for
  // anything but the topic words, which have no card here — so d.id is the key the practice card writes)
  const listAt = (d: DictInfo) => {
    const p = listPositions[d.id];
    const raw = d.id in listChapters ? listChapters[d.id] : p && typeof p === "object" ? (p as { ch?: unknown }).ch : undefined;
    const ch = typeof raw === "number" || (typeof raw === "string" && raw.trim() !== "") ? Math.floor(Number(raw)) : NaN;
    if (!Number.isFinite(ch)) return null;
    const m = Math.max(1, Math.ceil((dictCache.current.get(d.id)?.length ?? d.length) / 20));
    return { n: Math.min(Math.max(ch, 0) + 1, m), m };
  };
  // 键盘快捷键 on the settings page: what each key does on the practice card, as onAnyKey and
  // handleGhostKeys above and ZhSteps take it — no key is listed that they do not handle. The
  // ladder's own keys are listed once Chinese has come into the session (the zhNeeded latch); a
  // touch screen has no keyboard to list keys for, and the stylesheet hides the entry there
  const shortcutRows: [React.ReactNode, string][] = [
    [<kbd>{TX("任意键", "Tombol apa saja", "Any key", uiLang)}</kbd>, TX("开始或继续打字", "Mulai atau lanjut mengetik", "Start or continue typing", uiLang)],
    [<kbd>ESC</kbd>, TX("暂停，离开打字框", "Jeda dan keluar dari kotak ketik", "Pause and leave the typing box", uiLang)],
    [<kbd>ENTER</kbd>, TX("跳过正在打的词：记为答错，计入“今日待复习”", "Lewati kata yang sedang diketik: dihitung salah, masuk “Perlu diulang hari ini”", "Skip the word you are typing: counted as missed, added to “Due today”", uiLang)],
    [<kbd>TAB</kbd>, TX("按住：显示隐藏的答案、发音或释义", "Tahan: tampilkan jawaban, lafal, atau arti yang disembunyikan", "Hold: show a hidden answer, pronunciation or meaning", uiLang)],
    [<><kbd>CTRL+J</kbd> / <kbd>CTRL+SPACE</kbd></>, TX("重听发音", "Dengar lafal lagi", "Hear the pronunciation again", uiLang)],
    ...(zhNeeded ? [
      [<><kbd>{TX("SPACE", "SPASI", "SPACE", uiLang)}</kbd> <kbd>ENTER</kbd></>, TX("认读：认识了，下一个", "Kenali: sudah paham, lanjut", "Recognize: got it, next", uiLang)],
      [<><kbd>1</kbd>–<kbd>4</kbd></>, TX("选汉字：选对应位置的选项", "Pilih hanzi: pilih opsi di urutan itu", "Pick hanzi: choose the option in that position", uiLang)],
    ] as [React.ReactNode, string][] : []),
    [<kbd>ENTER</kbd>, TX("一章练完后：下一章（复习结束时为退出复习）", "Setelah bab selesai: Bab berikutnya (setelah pengulangan: Akhiri pengulangan)", "After a chapter: Next chapter (after a review: Exit review)", uiLang)],
  ];

  return <div className={`app${dark ? " dark" : ""}${zhLadder ? " no-modes" : ""}${running && view === "learn" ? " focused" : ""}`} style={fontScale !== 1 ? { "--font-scale": fontScale } as React.CSSProperties : undefined}>
    {/* while the language dialog or 本章词表 is open everything behind it is inert: Tab cannot walk out of it and ENTER cannot press a button behind it */}
    <aside className="sidebar" inert={showLangSetup || chapterListOpen}>
      <button className="brand" onClick={() => setView("learn")} aria-label={TX("KetikLab 首页", "Beranda KetikLab", "KetikLab home", uiLang)}><span>KL</span><b>KetikLab</b></button>
      <nav>{NAV.map(item => <button key={item.id} className={view === item.id ? "nav active" : "nav"} aria-current={view === item.id ? "page" : undefined} title={t[item.id]} aria-label={item.id === "mistakes" && srs.due > 0 ? `${t[item.id]} · ${t.due} ${srs.due}` : t[item.id]} onClick={() => setView(item.id)}><i lang="en">{item.icon}</i><span>{t[item.id]}</span>{item.id === "mistakes" && srs.due > 0 && <em className="nav-badge" aria-hidden="true">{srs.due}</em>}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="mini-progress"><span>{t.daily}<b>{Math.min(todayCount, dailyGoal)}/{dailyGoal}</b></span><div><i style={{width:`${Math.min(todayCount / dailyGoal * 100, 100)}%`}} /></div></div>
        {/* named for the reader: under 640 px the name and 账号与同步 are display:none and the button's
            content is the avatar initial alone, so a screen reader announced "?" or one letter */}
        <button className="profile" onClick={() => setView("account")} title={TX("账号", "Akun", "Account", uiLang)} aria-label={`${profileName.trim() || TX("学习者", "Pelajar", "Learner", uiLang)} · ${TX("账号与同步", "Akun & sinkronisasi", "Account & sync", uiLang)}`}>
          <span>{(Array.from(profileName.trim())[0] || "?").toUpperCase()}</span>
          <div><b>{profileName.trim() || TX("学习者", "Pelajar", "Learner", uiLang)}</b><small>{TX("账号与同步", "Akun & sinkronisasi", "Account & sync", uiLang)}</small></div>
          <i>›</i>
        </button>
      </div>
    </aside>

    <main className="main" inert={showLangSetup || chapterListOpen}>
      <header>
        {/* a review session is its own list: the button names it, not the category or the rung's narrowed total it would otherwise print ("Business & Work · 2 / 614") */}
        <button className="chapter" onClick={() => setView("library")}><small>{t.choose}</small><b><span>{reviewKeys ? t.reviewing : dictInfo ? dictName(dictInfo) : source === "fav" ? TX("我的收藏", "Favorit saya", "My favorites", uiLang) : ladder.broad ? TX("入门阶梯", "Tangga dasar", "Starter ladder", uiLang) : (category === "all" ? t.all : CATEGORY_META[category][uiLang])}</span>{/* no-break spaces inside the count: on a phone the span wraps as a whole, so a line never ends "53 /" or clips the last digit (the space before the dot is the one break the line is allowed) */}<span>{zhWaiting ? " ·\u00a0…" : ` ·\u00a0${numText(reviewKeys ? learnItems.length : activeItems.length, uiLang)}${ladderNarrowed && !reviewKeys ? `\u00a0/\u00a0${numText(activeWords.length, uiLang)}` : ""}`}</span></b></button>
        <div className="header-actions">
          <button className="round" onClick={() => { setSavedDark(!dark); refocusBox(); }} aria-label={dark ? TX("浅色模式", "Mode terang", "Light mode", uiLang) : TX("深色模式", "Mode gelap", "Dark mode", uiLang)}>{dark ? "☀" : "☾"}</button>
          <label className="language"><span aria-hidden="true">文</span><select key={narrowRow ? "narrow" : "wide"} value={settingsLang} onChange={e => changeLanguage(e.target.value as Lang)} aria-label={t.language}><option value="zh" lang="zh-CN">中文</option><option value="id" lang="id">{/* a select is as wide as its longest option: on a phone the long name took 154px and squeezed the word-list button to 16–27px; the key remounts the select when the row narrows, since Chromium keeps the width it measured from the long option when only the option text changes (landscape → portrait) */}{narrowRow ? "Indonesia" : "Bahasa Indonesia"}</option><option value="en" lang="en">English</option></select></label>
          <button className={running ? "primary running" : "primary"} onMouseDown={e => e.preventDefault()} onClick={start} disabled={view === "learn" && chapterFinished && !running}>{running ? t.pause : t.start}<span>→</span></button>
        </div>
      </header>

      {view === "learn" && <section className="learn-view">
        {zhWaiting ? <div className="empty"><b aria-hidden="true">⏳</b><h2>{t.loading}</h2></div> : <>
        {/* the ⚠ banners here, in the library and in 错词本 are role=status (polite): one that appears while the
            learner is typing or reading the list is announced without taking the focus off the word */}
        {signedOutByServer && <div className="review-banner" role="status"><span><span aria-hidden="true">⚠ </span>{TX("这台设备已被退出登录（账号的密码可能在别处改过），练习只保存在本机，没有同步", "Perangkat ini sudah dikeluarkan dari akun (kata sandi mungkin diganti di tempat lain); latihan hanya tersimpan di sini dan tidak disinkronkan", "This device was signed out (the password was probably changed elsewhere); practice is saved here only and not synced", uiLang)}</span><button onClick={() => setView("account")}>{TX("重新登录", "Masuk lagi", "Sign in again", uiLang)}</button></div>}
        {/* on the practice page only for a learner who asked for one of those lists (a saved one, a ?lib= link):
            one who practises the topic words lost nothing, and the banner told them otherwise; the library keeps it */}
        {dictsError && dictWanted() && <div className="review-banner" role="status"><span><span aria-hidden="true">⚠ </span>{TX("考试与高频词库加载失败", "Daftar kata ujian & frekuensi gagal dimuat", "Exam & frequency word lists failed to load", uiLang)}</span><button onClick={loadManifest}>{TX("重试", "Coba lagi", "Retry", uiLang)}</button></div>}
        {dictLoadError && <div className="review-banner" role="status"><span><span aria-hidden="true">⚠ </span>{TX(`${dictName(dictLoadError)} 加载失败`, `${dictName(dictLoadError)} gagal dimuat`, `${dictName(dictLoadError)} failed to load`, uiLang)}</span><button onClick={() => selectDict(dictLoadError)}>{TX("重试", "Coba lagi", "Retry", uiLang)}</button></div>}
        {/* the level map that sorts the Chinese ladder failed to load (useZhMap): the rung offers every word of
            the category meanwhile, which used to happen in silence. Only the topic ladder is sorted by level:
            a dictionary, the favourites and a review session list the same words either way, and 输入法 never filters */}
        {practiceLang === "zh" && zhMapFailed && rung !== "hanzi" && source === "trio" && !reviewKeys && <div className="review-banner" role="status"><span><span aria-hidden="true">⚠ </span>{TX("拼音等级表加载失败：阶梯暂未按难度筛选，显示全部词", "Peta tingkat pinyin gagal dimuat: tangga belum disaring menurut tingkat, semua kata ditampilkan", "The pinyin level map failed to load: the ladder is not filtered by level, every word is shown", uiLang)}</span><button onClick={() => location.reload()}>{TX("重试", "Coba lagi", "Retry", uiLang)}</button></div>}
        {linkedMissing && <div className="review-banner" role="status"><span><span aria-hidden="true">⚠ </span>{linkedMissing.saved
          ? TX(`上次练习的词库已下架：${linkedMissing.id}`, `Daftar kata yang terakhir dilatih sudah tidak tersedia: ${linkedMissing.id}`, `The word list you last practiced is no longer available: ${linkedMissing.id}`, uiLang)
          : TX(`链接的词库不存在：${linkedMissing.id}`, `Daftar kata di tautan tidak ada: ${linkedMissing.id}`, `The linked word list does not exist: ${linkedMissing.id}`, uiLang)}</span><button onClick={() => { setLinkedMissing(null); setView("library"); }}>{t.library}</button></div>}
        {reviewKeys && <div className="review-banner"><span><span aria-hidden="true" lang="en">◎ </span>{reviewItems && reviewItems.length ? `${t.reviewing} · ${reviewItems.length}${Math.max(reviewKeys.length, reviewDueTotal) > reviewItems.length ? ` / ${Math.max(reviewKeys.length, reviewDueTotal)}` : ""}` : TX("本列表没有到期的复习词", "Tidak ada kata yang perlu diulang di daftar ini", "Nothing due in this list", uiLang)}</span><button onClick={exitReview}>{t.exitReview}</button></div>}
        <div className="session-meta"><span><i className="live" />{chapterFinished ? (reviewKeys ? TX("复习完成", "Pengulangan selesai", "Review complete", uiLang) : TX("本章完成", "Bab selesai", "Chapter complete", uiLang)) : running ? TX("专注模式", "MODE FOKUS", "FOCUS MODE", uiLang) : startHint(seconds > 0 || typed.length > 0 || keptPinyinLetters().length > 0 || wrongCountWord > 0)}</span>{!reviewKeys && <span className="chapter-nav"><button onClick={() => setChapterTo(chapterSafe - 1)} disabled={chapterSafe === 0} aria-label={TX("上一章", "Bab sebelumnya", "Previous chapter", uiLang)}>‹</button><select className="chapter-select" value={chapterSafe} onChange={e => setChapterTo(Number(e.target.value), true)} aria-label={TX("跳到某一章", "Lompat ke bab", "Jump to chapter", uiLang)}>{Array.from({ length: chapterCount }, (_, ci) => <option key={ci} value={ci}>{narrowRow ? `${ci + 1}/${chapterCount}` : uiLang === "zh" ? `第 ${ci + 1} / ${chapterCount} 章` : uiLang === "id" ? `Bab ${ci + 1} / ${chapterCount}` : `Chapter ${ci + 1} / ${chapterCount}`}</option>)}</select><button onClick={() => setChapterTo(chapterSafe + 1)} disabled={chapterSafe >= chapterCount - 1} aria-label={TX("下一章", "Bab berikutnya", "Next chapter", uiLang)}>›</button><button type="button" ref={chapterListOpener} className="chapter-list-open" aria-haspopup="dialog" aria-disabled={!neighboursShown || undefined} title={neighboursShown ? chapterListName : practiceLang === "zh" && rung === "choose" ? TX("选汉字时不显示词表", "Daftar kata disembunyikan saat memilih hanzi", "Hidden while picking hanzi", uiLang) : TX("默写时不显示词表", "Daftar kata disembunyikan saat dikte", "Hidden while dictating", uiLang)} aria-label={chapterListName} onClick={() => { if (neighboursShown) setChapterListOpen(true); }}><span aria-hidden="true">☰</span><b>{chapterListName}</b></button></span>}<b className={seconds === 0 || chapterFinished ? "clock-idle" : undefined}>{String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</b></div>
        {/* neither group applies on a ladder rung: 认读 and 选汉字 type nothing, and 打拼音 rolls a wrong letter
            back whatever the correction setting — the toggle was shown there and did nothing. A dictation pill
            pressed here is the learner's own choice: it ends the chapter scope 默写本章 set (dictationScope) */}
        {!zhLadder && <div className="mode-row"><span className="mode-group"><span>{uiLang === "zh" ? "默写" : uiLang === "id" ? "Dikte" : "Dictation"}</span>{([["off", uiLang === "zh" ? "关" : uiLang === "id" ? "Mati" : "Off"], ["all", uiLang === "zh" ? "全隐藏" : uiLang === "id" ? "Semua" : "Hide all"], ["vowel", practiceLang === "zh" ? TX("留首字", "Sisakan hanzi pertama", "First hanzi", uiLang) : uiLang === "zh" ? "隐元音" : uiLang === "id" ? "Vokal" : "Vowels"], ["random", uiLang === "zh" ? "随机" : uiLang === "id" ? "Acak" : "Random"]] as ["off" | "all" | "vowel" | "random", string][]).map(([mode, label]) => <button key={mode} className={(dictation === mode ? "active" : "") + (mode === "vowel" && practiceLang === "zh" ? " two-line" : "")} aria-pressed={dictation === mode} onClick={() => { dictationScope.current = null; setDictation(mode); setTimeout(() => input.current?.focus(), 20); }}>{mode === "vowel" && practiceLang === "zh" ? label.split(/ (?=\S+$)/).map((part, i) => <Fragment key={i}>{i ? " " : ""}<span>{part}</span></Fragment>) : label}</button>)}{/* no note at 640px or less, touch or mouse: the group is one row that scrolls sideways (--strip-h counts on two rows), and the note ran past its end, read as "Tap the ey", "TAB lihat ja" or not at all (TAB to peek in a 320 or 390 window with a mouse); the eye on the card carries its own name */}{dictation !== "off" && !narrowRow && <em>{COARSE ? TX("点眼睛图标看答案", "Ketuk ikon mata untuk melihat jawaban", "Tap the eye to see the answer", uiLang) : uiLang === "zh" ? "TAB 显示答案" : uiLang === "id" ? "TAB lihat jawaban" : "TAB to peek"}</em>}</span><span className="mode-sep" /><span className="mode-group"><span>{uiLang === "zh" ? "纠错" : uiLang === "id" ? "Koreksi" : "Correction"}</span>{([["strict", TX("自动回退", "Mundur otomatis", "Auto rollback", uiLang)], ["soft", uiLang === "zh" ? "退格改错" : uiLang === "id" ? "Backspace" : "Backspace"]] as ["strict" | "soft", string][]).map(([mode, label]) => <button key={mode} className={inputMode === mode ? "active" : ""} aria-pressed={inputMode === mode} onClick={() => { setInputMode(mode); setTyped(""); cancelFlash(); setTimeout(() => input.current?.focus(), 20); }}>{label}</button>)}{inputMode === "soft" && <em>{uiLang === "zh" ? "打错不清空，按退格改" : uiLang === "id" ? "Salah? tekan Backspace" : "Backspace to fix"}</em>}</span></div>}
        {!chapterFinished && <>
        {/* the 打拼音 rung has its own box and no veil: on a touch screen the status line promised 点击继续 /
            点击卡片继续 while a tap anywhere on the card focused input.current, null on the ladder, and nothing
            resumed — only the box itself did. The same fallback start() and the ENTER handler use */}
        <div className={practiceLang === "zh" ? "word-card zh-compact" : "word-card"} onClick={() => (input.current ?? document.querySelector<HTMLInputElement>(".zh-typebox"))?.focus()}>
          {!typingFocus && !zhLadder && <div className="type-veil" onClick={() => input.current?.focus()}><b>{(() => {
            // a paused run (clock stopped, letters or seconds on the board, or a miss already filed) continues;
            // only a fresh card starts. The miss counts because a wrong first move empties the box again
            // (打拼音 rolls back, 输入法 resets after 350 ms) and the clock has not ticked yet: the lapse was
            // written, so "start" would have promised a clean card that no longer exists
            const resume = running || seconds > 0 || typed.length > 0 || wrongCountWord > 0;
            if (COARSE) return uiLang === "zh" ? (resume ? "点这里继续" : "点这里开始打字") : uiLang === "id" ? (resume ? "Ketuk di sini untuk lanjut" : "Ketuk di sini untuk mulai mengetik") : (resume ? "Tap here to continue" : "Tap here to start typing");
            return uiLang === "zh" ? (resume ? "按任意键继续" : "按任意键开始") : uiLang === "id" ? (resume ? "Tekan tombol apa saja untuk lanjut" : "Tekan tombol apa saja untuk mulai") : (resume ? "Press any key to continue" : "Press any key to start");
          })()}</b></div>}
          <div className="word-count">{String((index % learnItems.length) + 1).padStart(2,"0")} <span>/ {learnItems.length}</span></div>
          {/* ★ before ▶ in the DOM as on the card (the ★ sits 48 px left of the ▶): Tab used to reach the ▶ first and then jump back left */}
          {/* ...and the eye before both, 48 px left of the ★ (on the narrow 输入法 card at the band's other end, see
              globals.css): under dictation, on a Latin word or 输入法 (the ladder rungs have none), it does what holding
              TAB does (peekAnswer), for the touch screens that have no TAB; pressed again it hides the answer, and the
              word stays peeked. Like ★ and ▶ it keeps the focus in the box, so a phone's keyboard stays up, and on a
              paused card it shows the answer without starting the clock */}
          {dictation !== "off" && !zhLadder && !chapterFinished && <button type="button" className={reveal ? "peek-btn on" : "peek-btn"} aria-pressed={reveal} onMouseDown={e => e.preventDefault()} onClick={e => { e.stopPropagation(); if (reveal) setReveal(false); else peekAnswer(); }} aria-label={peekAnswerName} title={peekAnswerName}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 12C5 7.6 8.2 5.5 12 5.5s7 2.1 9.5 6.5c-2.5 4.4-5.7 6.5-9.5 6.5S5 16.4 2.5 12z" /><circle cx="12" cy="12" r="3.2" /></svg></button>}
          <button className={isFav ? "fav-btn on" : "fav-btn"} onMouseDown={e => e.preventDefault()} onClick={e => { e.stopPropagation(); toggleFav(); }} aria-label={isFav ? TX("取消收藏", "Hapus dari favorit", "Remove from favorites", uiLang) : TX("收藏", "Tambah ke favorit", "Add to favorites", uiLang)}>{isFav ? "★" : "☆"}</button>
          <button className={speakingWord === targetWord ? "sound speaking" : "sound"} onMouseDown={e => e.preventDefault()} onClick={e => { e.stopPropagation(); speak(); }} aria-label={TX("播放发音", "Putar pelafalan", "Play pronunciation", uiLang)}>▶</button>
          {speechBlocked && <button className="speech-unlock" onClick={e => { e.stopPropagation(); speechPrimed.current = false; setSpeechBlocked(false); speak(); }}>
            {uiLang === "zh" ? "点此启用发音" : uiLang === "id" ? "Ketuk untuk mengaktifkan suara" : "Tap to enable sound"}
          </button>}
          {loopTimes > 1 && <div className="loop-dots">{Array.from({ length: loopTimes }, (_, li) => <i key={li} className={li <= loopIx ? "on" : ""} />)}</div>}
          {/* on 选汉字 the hanzi stay out of the DOM (they are the answer), so the pinyin line is the
              card's heading there: without one the learn view had no h1 at that rung */}
          {practiceLang === "zh" && rung === "read" &&
            <p className="zh-annot" lang="zh-Latn" onClick={e => { e.stopPropagation(); speak(); }}>{zhToneText || "—"}</p>}
          {practiceLang === "zh" && rung === "choose" &&
            <h1 className="zh-annot solo" lang="zh-Latn" onClick={e => { e.stopPropagation(); speak(); }}>{zhToneText || "—"}</h1>}
          {!(practiceLang === "zh" && rung === "choose") && <h1 className={`target-word ${practiceLang === "zh" ? "zh" : practiceLang} ${wrongFlash ? "shake" : ""}`} lang={wordMasked ? undefined : htmlLang(practiceLang)} aria-label={wordMasked ? hiddenWordLetters : undefined} style={wordScale < 1 ? { "--word-scale": wordScale } as React.CSSProperties : undefined}>{targetWord.split("").map((letter,i)=><Fragment key={i}><span aria-hidden={wordMasked || undefined} className={`${typed[i] ? ((practiceLang === "zh" ? typed[i] === letter : typed[i].toLowerCase() === letter.toLowerCase()) ? "letter right" : "letter wrong") : "letter"}${letterVisible(i) ? "" : " masked"}`}>{letter === " " ? "\u00a0" : letter}</span>{/* the space is a no-break space so its span keeps its width at a line end, and
              the <wbr> after it is the only break opportunity: without one, overflow-wrap:anywhere
              splits a phrase in the middle of a word (pelayan / an) */}{letter === " " && <wbr />}</Fragment>)}</h1>}
          {/* the pronunciation line is in the word's language ("普通话 · nǐ hǎo"); one that ends in the interface-language
              call to action ("American English · ketuk untuk mendengar") is mixed and keeps the page language */}
          {!zhLadder && itemPron && <p className={pronHidden ? "phonetic pron-hidden" : "phonetic"} aria-hidden={pronHidden || undefined} lang={itemPron.lang}>{itemPron.body}</p>}
          {/* the meaning sits right under the word stack; the ladder pills come after it */}
          {(itemMeaningLang !== "none" || (itemExtras.length > 0 && (extrasShown || meaningHidden))) && <div className="meanings">
            {itemMeaningLang === "none" ? (meaningHidden ? peekButton(peekLabel) : null)
              // a favourite saved before glosses existed has its text, with no language to name
              : !itemMeaning && (item.glosses || !item.meaning)
                ? (itemMeaningLang
                  ? (missOther && meaningPeek ? <><span className="meaning-missing">{missNote}</span><span lang={htmlLang(missOther)}><small>{LANGUAGE_META[missOther].label}</small>{item.glosses?.[missOther]}</span></>
                    : missOther ? peekButton(<><span>{missNote}</span>{` · ${TX(`点一下看${LANG_NAME.zh[missOther]}释义`, `ketuk untuk arti ${LANG_NAME.id[missOther]}`, `tap for the ${LANG_NAME.en[missOther]} meaning`, uiLang)}`}</>)
                    : <span className="meaning-missing">{missNote}</span>)
                  // the dialog sets the current learning language; a review word from another one picks in place
                  : item.lang === lang ? <button type="button" className="meaning-pick" onClick={e => { e.stopPropagation(); setShowLangSetup(true); }}>{TX("选择释义语言", "Pilih bahasa arti", "Choose a meaning language", uiLang)}</button>
                  : <select className="meaning-pick" value="" aria-label={TX("释义语言", "Bahasa arti", "Meaning language", uiLang)} onClick={e => e.stopPropagation()} onChange={e => changeMeaning(e.target.value as MeaningLang, item.lang)}><option value="" disabled>{TX("选择释义语言", "Pilih bahasa arti", "Choose a meaning language", uiLang)}</option>{LANG_CARDS.filter(c => c.code !== item.lang).map(c => <option key={c.code} value={c.code} lang={htmlLang(c.code)}>{c.name}</option>)}<option value="none">{TX("不显示释义", "Tanpa arti", "No meaning", uiLang)}</option></select>)
              : meaningHidden ? peekButton(peekLabel)
              : itemMeaning ? <span lang={htmlLang(itemMeaning.lang)}>{extrasShown && itemExtras.length > 0 && <small>{itemMeaning.label}</small>}{itemMeaning.def ? <span lang="en">{itemMeaning.text}</span> : itemMeaning.text}</span>
              : <span>{item.meaning}</span>}
            {extrasShown && itemExtras.map(x => <span key={`${x.kind}:${x.label}`} className={`meaning-extra ${x.kind}`}><small>{x.label}</small><span lang={htmlLang(x.lang)}>{x.text}</span></span>)}
          </div>}
          {practiceLang === "zh" && <div className="zh-ladder" onClick={e => e.stopPropagation()}>
            {ZH_STEPS.map(st => <button key={st.id} className={rung === st.id ? "on" : ""} aria-pressed={rung === st.id} disabled={!!reviewKeys && st.id === "read"} onClick={() => { if (finishing.current) return; if (st.id !== zhStep) endChapterDictation(); setZhStep(st.id); setTyped(""); resetWordRun();
              // the 打拼音 box focuses itself on mount; the 输入法 box did not, so a pill pressed with
              // the clock running left a veiled card ("press any key to continue") inside focus mode
              // with the header still saying 暂停 — the box is focused as 开始 focuses it
              refocusBox(); }}>
              <i>{st.num}</i>{uiLang === "zh" ? st.zh : uiLang === "id" ? st.idn : st.en}
            </button>)}
          </div>}
          {zhLadder ? <ZhSteps
            key={`${wordId}:${loopIx}`}
            step={rung}
            word={targetWord}
            plain={plainPy}
            pool={zhPool}
            uiLang={uiLang}
            active={!showLangSetup}
            // a pass is the learner's move as a key into a box is: after 暂停 on a 认读 card, SPACE
            // advanced with pausedByButton still set, so the next Latin word mounted unfocused behind
            // its veil with the clock stopped while the header said it was running (the pinyin and
            // 选汉字 rungs resume through onResume before they pass)
            // ...a paused card takes no pass now (ZhSteps paused: that SPACE only continues it), so what
            // is cleared here is a flag left over on a running card — 开始 on 认读 or 选汉字 restarts the
            // clock with no box to focus, and pausedByButton stayed set behind it
            // false inside the 320 ms done window of the word before: the 认读 rung carries that
            // press to the next word, as 打拼音 carries its letters (the press was dropped)
            onPass={() => { pausedByButton.current = false; leftByKey.current = false; if (finishing.current) return false; finishWord(); }}
            onSkip={skipWord}
            onMiss={() => { if (finishing.current) return; if (!hadWrong.current) noteSlip(); setWrongCountWord(n => n + 1); }}
            onPeek={() => { peeked.current = wordId; }}
            onSpeak={auto => speak(targetWord, targetVoice, auto)}
            autoSpeak={autoSpeak}
            onLeave={() => { leftByKey.current = true; setRunning(false); }}
            onResume={() => { pausedByButton.current = false; leftByKey.current = false; setRunning(true); }}
            canFocus={() => !pausedByButton.current && !leftByKey.current}
            isRunning={() => runningRef.current}
          /> : <>
          <input ref={input} key={practiceLang} lang={practiceLang === "zh" ? "zh-CN" : practiceLang} placeholder={practiceLang === "zh" ? TX("请用拼音输入", "Ketik lewat pinyin", "Type with pinyin", uiLang) : ""} className={practiceLang === "zh" ? "ime-input" : "ghost-input"} defaultValue="" onChange={e=>{ if (!(e.nativeEvent as InputEvent).isComposing) isComposing.current = false; handleType(e.target.value); }} onCompositionStart={e=>{ isComposing.current = true; compStartLen.current = e.currentTarget.value.length; }} onCompositionUpdate={e => {
            // an input method holding two letters or more on an English or Indonesian word: the notice comes
            // up before anything is committed. Not on a touch screen, whose keyboards compose plain Latin words
            // for their suggestions, nor for one character (a dead key, the macOS accent menu)
            if (practiceLang !== "zh" && !COARSE && e.data.length >= 2) { window.clearTimeout(imeHintTimer.current); setImeHint("latin"); }
          }} onCompositionEnd={e=>{ isComposing.current = false; handleType(e.currentTarget.value); }} onKeyDown={handleGhostKeys} onKeyUp={e => { if (e.key === "Tab") { setReveal(false); caretEnd(e.currentTarget, true); } }} onMouseUp={e => caretEnd(e.currentTarget, false)} onFocus={()=>{ /* a new box (each language has its own) holds nothing of the old one, whose open composition went with it */ if (isComposing.current) crossed.current = true; isComposing.current = false; staleLen.current = 0; pausedByButton.current = false; leftByKey.current = false; setTypingFocus(true); resumeFocus.at = Date.now(); setRunning(true); }} onBlur={e=>{ setTypingFocus(false); setReveal(false); if (!finishing.current && !leftForControl(e)) { leftByKey.current = true; setRunning(false); } }} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label={PROMPTS[uiLang][practiceLang]} />
          {/* the notice the value names, not the word's language: in a mixed list it never gives the other one's advice */}
          {/* the three are one paragraph to React, which keeps its node: role=status sits on all of them, so the live
              region is in the page before a notice's text arrives in it. Put on the Latin notice alone, the role came
              with the text in one change, which screen readers do not announce */}
          {imeHint === "zh" ? <p className="hint ime-hint" role="status">{TX("请切换到中文输入法再输入", "Beralih dulu ke metode input Mandarin", "Switch to a Chinese input method first", uiLang)}</p> :
          imeHint === "latin" ? <p className="hint ime-hint" role="status">{TX("请先把输入法切到英文 · 刚才的输入不算错", "Ganti dulu ke keyboard huruf Latin · ketikan tadi tidak dihitung salah", "Switch your keyboard to English first · that input didn't count as a mistake", uiLang)}</p> :
          noVoice?.lang === practiceLang ? <p className="hint ime-hint" role="status">{noVoiceText(noVoice.lang, noVoice.failed)}</p> :
          <p className="hint" role="status">{TX("直接敲键盘", "Langsung ketik", "Just type", uiLang)} <span>·</span> {inputMode === "soft" ? TX("打错按退格改", "salah? tekan Backspace", "Backspace fixes a mistake", uiLang) : TX("打错自动回退", "salah = mundur otomatis", "a mistake rolls back", uiLang)} &nbsp;&nbsp; ENTER <span>·</span> {TX("跳过", "lewati", "skip", uiLang)} &nbsp;&nbsp; {"CTRL+J"} <span>·</span> {TX("重播发音", "ulang suara", "replay", uiLang)}</p>}
          </>}
          {zhLadder && noVoice?.lang === practiceLang && <p className="hint ime-hint" role="status">{noVoiceText(noVoice.lang, noVoice.failed)}</p>}
          {/* for a screen reader, once each: a new word with its meaning, and a wrong try (the boxes' names never
              change, and right and wrong are only colors). Nothing per letter; what the card hides stays hidden */}
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {wrongCountWord > 0 && `${TX("错了", "Salah", "Wrong", uiLang)}${wrongCountWord > 1 ? ` ${wrongCountWord}×` : ""}. `}
            {zhLadder && rung === "choose" ? <span lang="zh-Latn">{zhToneText}</span> : wordMasked ? hiddenWordName : <span lang={htmlLang(practiceLang)}>{targetWord}</span>}
            {!meaningHidden && itemMeaningLang !== "none" && itemMeaning && <>{". "}<span lang={itemMeaning.def ? "en" : htmlLang(itemMeaning.lang)}>{itemMeaning.text}</span></>}
            {loopTimes > 1 && ` (${loopIx + 1}/${loopTimes})`}
          </p>
          {wrongCountWord >= 3 && !(zhLadder && rung === "pinyin") && <button className="skip-btn" onMouseDown={e => e.preventDefault()} onClick={e => { e.stopPropagation(); skipWord(); }}>{uiLang === "zh" ? "跳过这个词" : uiLang === "id" ? "Lewati kata ini" : "Skip this word"} →</button>}
        </div>
        {/* 选汉字 draws its distractors from the neighbouring words: printing them here gave one away */}
        {/* nor under dictation: the next word, printed in full, was the answer one word early */}
        {neighboursShown && <div className="prevnext"><span lang={prevItem ? htmlLang(prevItem.lang) : undefined}>‹ {prevItem && prevItem.key !== item.key ? prevItem.text : "—"}</span><span lang={nextItem ? htmlLang(nextItem.lang) : undefined}>{nextItem && nextItem.key !== item.key ? nextItem.text : "—"} ›</span></div>}
        </>}
        {chapterFinished && <div className="reading-complete chapter-complete">
          <span>✓</span><small>{reviewKeys ? TX("复习完成", "Pengulangan selesai", "Review complete", uiLang) : TX("本章完成", "Bab selesai", "Chapter complete", uiLang)}</small>
          {/* the card replaces the practice word, so its title is the view's h1 */}
          <h1>{reviewKeys ? t.reviewing : uiLang === "zh" ? `第 ${finishedChapter + 1} 章` : uiLang === "id" ? `Bab ${finishedChapter + 1}` : `Chapter ${finishedChapter + 1}`}</h1>
          {/* a chapter gone through on 认读 answered nothing (recognition is no answer, advanceOrFinishChapter):
              the card claims no words, misses or accuracy for it — it said "20 个词 · 0 个错词 · 100%" — only its time */}
          {/* a skip is no word done (today's count leaves it out too): the words are the ones answered, the
              skipped ones are among the missed, and the accuracy is the clean answers over every word tried */}
          {chDone + chSkipped > 0 && <p role="status">{uiLang === "zh" ? `${chDone} 个词 · ${chWrongKeys.length} 个错词` : uiLang === "id" ? `${chDone} kata · ${chWrongKeys.length} salah` : `${chDone} ${enOne(chDone, "word", "words")} · ${chWrongKeys.length} missed`}</p>}
          <div className={chDone + chSkipped > 0 ? undefined : "time-only"}>{chDone + chSkipped > 0 && <><b>{Math.max(0, Math.round((chDone + chSkipped - chWrongKeys.length) / Math.max(chDone + chSkipped, 1) * 100))}%</b><small>{t.accuracy}</small></>}<b>{String(Math.floor(chElapsed / 60)).padStart(2, "0")}:{String(chElapsed % 60).padStart(2, "0")}</b><small>{t.timeUsed}</small></div>
          {/* the one moment the learner has earned a reason to come back: the first correct answer
              schedules a word for tomorrow (srs.ts INTERVALS[0] = 1 day). Only the words answered
              cleanly are promised — a missed word returns in ten minutes, not tomorrow. */}
          {(() => {
            const back = chTomorrow;
            const goal = `${Math.min(todayCount, dailyGoal)}/${dailyGoal}`;
            const streak = streakDays > 1 ? (uiLang === "zh" ? ` · 连续 ${streakDays} 天` : uiLang === "id" ? ` · ${streakDays} hari beruntun` : ` · ${streakDays}-day streak`) : "";
            const tomorrow = !back ? "" : uiLang === "zh" ? `${back} 个词明天回来复习 · ` : uiLang === "id" ? `${back} kata kembali besok · ` : `${back} ${enOne(back, "word comes", "words come")} back tomorrow · `;
            return <p className="finish-tomorrow">{tomorrow}{uiLang === "zh"
              ? `今日目标 ${goal}${streak}`
              : uiLang === "id"
              ? `target hari ini ${goal}${streak}`
              : `today's goal ${goal}${streak}`}</p>;
          })()}
          {/* and the way to be there tomorrow: one line, once, after something was finished */}
          {canInstall && !installDone && !STANDALONE && <p className="install-hint">
            {installEvent.current
              ? <button onClick={() => {
                  // a cancelled sheet is not an answer: Chrome re-arms beforeinstallprompt, and
                  // only an accepted install (or the appinstalled event) retires the line
                  const e = installEvent.current as { prompt: () => void; userChoice?: Promise<{ outcome: string }> } | null;
                  installEvent.current = null; setCanInstall(false);
                  e?.prompt();
                  e?.userChoice?.then(({ outcome }) => { if (outcome === "accepted") { setInstallDone(true); try { localStorage.setItem("ketiklab-install", "done"); } catch { /* ignore */ } } }).catch(() => {});
                }}>
                  {uiLang === "zh" ? "添加到主屏幕" : uiLang === "id" ? "Tambahkan ke layar utama" : "Add to home screen"}
                </button>
              : <span>{uiLang === "zh" ? "想明天接着练：分享 → 添加到主屏幕" : uiLang === "id" ? "Biar besok tinggal buka: Bagikan → Tambahkan ke Layar Utama" : "To pick it up tomorrow: Share → Add to Home Screen"}</span>}
            <button className="install-no" onClick={() => { setInstallDone(true); try { localStorage.setItem("ketiklab-install", "done"); } catch { /* ignore */ } }} aria-label={TX("不用了", "Tidak usah", "No thanks", uiLang)}>✕</button>
          </p>}
          {/* each missed word can be heard again: its ▶ reads it through speak() (语速 applies) in the word's own
              voice, named as 本章词表's ▶ is (a raw key no list names has nothing to read and gets none). A topic
              word's bracketed gloss stays on the chip but is not read or named: the card and 本章词表 read "full",
              not "full (after eating)". A click leaves the focus on the primary button below, so ENTER still
              presses it as its keycap says; Tab reaches each ▶, where SPACE and ENTER play the word */}
          {chWrongKeys.length > 0 && <div className="finish-wrong">{chWrongKeys.map(k => { const named = lookupKey(k); const info = named && !named.legacy ? named : itemInfo(k) || named; const spoken = !info ? "" : info.lang === "zh" ? info.text : info.text.replace(TRAILING_GLOSS, ""); return <span key={k}><b lang={langAttr(info?.lang)}>{info ? info.text : k.slice(k.lastIndexOf(":") + 1)}</b><small className={info?.note ? "meaning-missing" : undefined} lang={langAttr(info?.meaningLang)}>{defTag(info?.label)}{info ? info.meaning : ""}</small>{info && <button type="button" className={speakingWord === spoken ? "speaking" : undefined} onMouseDown={e => e.preventDefault()} onClick={() => speak(spoken, LANGUAGE_META[info.lang].voice)} aria-label={TX(`播放发音：${spoken}`, `Putar pelafalan: ${spoken}`, `Play pronunciation: ${spoken}`, uiLang)}>▶</button>}</span>; })}</div>}
          <div className="chapter-actions">
            {/* after a review: practise its missed words again or leave it; the chapter buttons belong to a chapter */}
            {!reviewKeys && <button onClick={retryChapter}>{uiLang === "zh" ? "重练本章" : uiLang === "id" ? "Ulangi bab" : "Retry chapter"}</button>}
            {/* not on a ladder rung, which takes no dictation (the mode row is not there), nor with one already on */}
            {!reviewKeys && !zhLadder && dictation === "off" && <button className="dictate" onClick={dictateChapter}>{TX("默写本章", "Dikte bab ini", "Dictate this chapter", uiLang)}</button>}
            {chWrongKeys.length > 0 && <button onClick={practiceChapterWrong}>{uiLang === "zh" ? `练习错词 (${chWrongKeys.length})` : uiLang === "id" ? `Latih kata salah (${chWrongKeys.length})` : `Practice missed (${chWrongKeys.length})`}</button>}
            {/* the primary button has the focus when the card comes up, so ENTER presses it: its keycap says so
                where there is a keyboard (globals.css). The key's name is the one the hints print in all three
                languages (ENTER 跳过 / ENTER untuk melewati / ENTER to skip); the button's name stays its label */}
            {reviewKeys ? <button className="go" onKeyDown={finishKey} onKeyUp={finishKey} onClick={exitReview}>{t.exitReview}{"\u00a0"}→<kbd className="keycap" aria-hidden="true">Enter</kbd></button>
              : <button className="go" onKeyDown={finishKey} onKeyUp={finishKey} onClick={nextChapter}>{uiLang === "zh" ? "下一章" : uiLang === "id" ? "Bab berikutnya" : "Next chapter"}{/* a no-break space: at 320px "Bab berikutnya" took the button's two lines and left the arrow alone on a third */"\u00a0"}→<kbd className="keycap" aria-hidden="true">Enter</kbd></button>}
          </div>
        </div>}
        <div className="metrics">
          <Metric value={numText(correct, uiLang)} label={t.words} accent="violet" />
          <Metric value={`${accuracy}%`} label={t.accuracy} accent="mint" />
          <Metric value={sessionWords && seconds - readSecs.current > 0 ? Math.round(sessionWords / (seconds - readSecs.current) * 60) : 0} label={TX("词/分", "KPM", "WPM", uiLang)} accent="amber" />
          <Metric value={`${streakDays} ${enOne(streakDays, "day", t.day)}`} label={t.streak} accent="blue" />
        </div>
        </>}
      </section>}

      {view === "library" && <Panel title={t.library} eyebrow={EYEBROW.library[uiLang]}>
        <div className="library-section-title"><b>{TX("KetikLab 主题词汇", "Kosakata Tematik KetikLab", "KetikLab Words by Topic", uiLang)}</b><span>{numText(catCount.all, uiLang)} {uiLang === "id" ? "kata" : uiLang === "zh" ? "词" : "words"}</span></div>{favorites.length > 0 && <button className={source === "fav" ? "fav-source active" : "fav-source"} aria-pressed={source === "fav"} onClick={selectFav}>★ {uiLang === "zh" ? "我的收藏" : uiLang === "id" ? "Favorit saya" : "My favorites"} · {favItems().length}</button>}
        <div className="category-tabs" ref={categoryTabs} onScroll={fadeCategoryTabs}>
          {CATEGORIES.map(catItem => <button key={catItem} className={source === "trio" && category === catItem ? "active" : ""} aria-pressed={source === "trio" && category === catItem} onClick={() => selectTrio(catItem)}>{catItem === "all" ? t.all : CATEGORY_META[catItem][uiLang]}<small>{numText(catCount[catItem], uiLang)}</small></button>)}
        </div>
        {dictsError && <div className="review-banner" role="status"><span><span aria-hidden="true">⚠ </span>{TX("考试与高频词库加载失败", "Daftar kata ujian & frekuensi gagal dimuat", "Exam & frequency word lists failed to load", uiLang)}</span><button onClick={loadManifest}>{TX("重试", "Coba lagi", "Retry", uiLang)}</button></div>}
        {dictLoadError && <div className="review-banner" role="status"><span><span aria-hidden="true">⚠ </span>{TX(`${dictName(dictLoadError)} 加载失败`, `${dictName(dictLoadError)} gagal dimuat`, `${dictName(dictLoadError)} failed to load`, uiLang)}</span><button onClick={() => selectDict(dictLoadError)}>{TX("重试", "Coba lagi", "Retry", uiLang)}</button></div>}
        {dicts.length > 0 && <>
          <div className="library-section-title"><b>{TX("考试与高频词库", "Daftar Kata Ujian & Frekuensi", "Exam & Frequency Word Lists", uiLang)}</b><span>{numText(dicts.reduce((a, d) => a + d.length, 0), uiLang)} {uiLang === "id" ? "kata" : uiLang === "zh" ? "词" : "words"}</span></div>
          <div className="dict-grid">
            {dictOrder.map(d => { const at = listAt(d); return <button key={d.id} className={source === d.id ? "dict-card active" : "dict-card"} aria-pressed={source === d.id} onClick={() => selectDict(d)}>
              <span className={`piece-language ${d.lang}`} lang={htmlLang(d.lang)}>{d.lang === "id" ? "ID" : d.lang === "zh" ? "中" : "EN"}</span>
              <div><b>{dictName(d)}</b><p>{dictDesc(d)}</p><small>{numText(d.length, uiLang)} {uiLang === "id" ? "kata" : uiLang === "zh" ? "词" : "words"} · {coverageNote(d)}</small>
                {at && <><span className="dict-at">{TX(`学到第 ${at.n} / ${at.m} 章`, `Sampai bab ${at.n} / ${at.m}`, `At chapter ${at.n} / ${at.m}`, uiLang)}</span><span className="dict-bar" aria-hidden="true"><span style={{ width: `${at.n / at.m * 100}%` }} /></span></>}</div>
              {source === d.id && <em>✓</em>}
            </button>; })}
          </div>
        </>}
        <div className="toolbar"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={globalSearch ? (uiLang === "zh" ? "在全部词库中搜索…" : uiLang === "id" ? "Cari di semua daftar kata…" : "Search all word lists…") : t.search} aria-label={globalSearch ? TX("在全部词库中搜索", "Cari di semua daftar kata", "Search all word lists", uiLang) : t.search.replace(/…$/, "")}/><button className={globalSearch ? "global-toggle on" : "global-toggle"} aria-pressed={globalSearch} onClick={toggleGlobal}>🌐 {TX("全部词库", "Semua daftar kata", "All word lists", uiLang)}</button><span>{globalSearch ? (globalLoading ? "…" : gq ? `${globalResults.length > libLimit ? `${libLimit} / ` : ""}${globalResults.length}${globalTotal > globalResults.length ? "+" : ""}` : numText(globalCount, uiLang)) : (libMatches > libLimit ? `${libLimit} / ${numText(libMatches, uiLang)}` : numText(libMatches, uiLang))} {uiLang === "id" ? "kata" : uiLang === "zh" ? "词" : enOne(globalSearch ? (globalLoading ? 2 : gq ? globalResults.length : globalCount) : libMatches, "word", "words")}</span></div>
        {globalSearch && !globalLoading && globalFailed.length > 0 && <div className="review-banner" role="status"><span><span aria-hidden="true">⚠ </span>{TX(`有 ${globalFailed.length} 个词库加载失败，搜索不包含它们`, `${globalFailed.length} daftar kata gagal dimuat dan tidak ikut dicari`, `${globalFailed.length} ${globalFailed.length === 1 ? "word list" : "word lists"} failed to load and can't be searched`, uiLang)}</span><button onClick={() => { ensureAllDicts(); }}>{TX("重试", "Coba lagi", "Retry", uiLang)}</button></div>}
        {globalSearch
          ? (globalLoading
              ? <div className="empty"><b aria-hidden="true">⏳</b><h2>{uiLang === "zh" ? "正在加载全部词库…" : uiLang === "id" ? "Memuat semua daftar kata…" : "Loading all word lists…"}</h2></div>
              : (!gq
                  ? <div className="empty"><b aria-hidden="true">🌐</b><h2>{uiLang === "zh" ? "输入关键词，在全部词库中搜索" : uiLang === "id" ? "Ketik untuk mencari di semua daftar kata" : "Type to search across all word lists"}</h2><p>{TX(`主题词汇 + ${searchable.length} 个词库，共 ${numText(globalCount, uiLang)} 词`, `Kosakata Tematik + ${searchable.length} daftar kata · ${numText(globalCount, uiLang)} kata`, `Words by Topic + ${searchable.length} ${enOne(searchable.length, "word list", "word lists")} · ${globalCount} words`, uiLang)}</p></div>
                  : (globalResults.length
                      ? <><div className="word-grid">{globalResults.slice(0, libLimit).map((r, i) => <button className={`vocab-card ${r.lang === "zh" ? "zh" : r.lang}`} key={`${r.src}-${r.key}-${i}`} onClick={() => { if (r.src !== "trio") { gotoDictWord(r.src, r.key); return; } const w = trioOf(r.key); if (w) gotoTrioWord(w); }}><span className={`res-src ${r.lang}`}>{r.dictName || TX("主题词汇", "Kosakata Tematik", "Words by Topic", uiLang)}</span><h2 lang={htmlLang(r.lang)}>{r.text}</h2><p lang={pronLang(r.lang)}>{dropLangName(r.sub)}</p><div>{meaningCell({ text: r.meaning, note: r.note, label: r.label, lang: r.meaningLang })}</div></button>)}</div>{libMore(globalResults.length)}</>
                      : <div className="empty"><b aria-hidden="true">🔍</b><h2>{uiLang === "zh" ? "没有找到" : uiLang === "id" ? "Tidak ditemukan" : "No matches"}</h2></div>)))
          : dictInfo || favList
          // a search with no match says so, as the global search does, instead of an empty grid under "0 词"
          ? (search && !activeItems.some(it => `${it.text} ${it.meaning}`.toLowerCase().includes(query))
              ? <div className="empty"><b aria-hidden="true">🔍</b><h2>{uiLang === "zh" ? "没有找到" : uiLang === "id" ? "Tidak ditemukan" : "No matches"}</h2></div>
              : <><div className="word-grid">{activeItems.map((it, ix) => ({ it, ix })).filter(({ it }) => `${it.text} ${it.meaning}`.toLowerCase().includes(query)).slice(0, libLimit).map(({ it, ix }) => <button className={`vocab-card ${it.lang}`} key={`${it.lang}-${it.key}-${ix}`} onClick={() => jumpToItem(ix)}><span>{String(ix + 1).padStart(3, "0")}</span><h2 lang={htmlLang(it.lang)}>{it.text}</h2><p lang={pronLang(it.lang)}>{dropLangName(stripHear(it.sub || ""))}</p><em>{dictInfo ? dictName(dictInfo) : it.dict || TX("主题词汇", "Kosakata Tematik", "Words by Topic", uiLang)}</em><div>{meaningCell(listMeaning(it))}</div></button>)}</div>{libMore(libMatches)}</>)
          : search && !filtered.length
          ? <div className="empty"><b aria-hidden="true">🔍</b><h2>{uiLang === "zh" ? "没有找到" : uiLang === "id" ? "Tidak ditemukan" : "No matches"}</h2></div>
          : <><div className="word-grid">{filtered.slice(0, libLimit).map((w,i)=><button className={`vocab-card ${lang}`} key={w.en} onClick={()=>practiceWord(w)}><span>{String(i+1).padStart(3,"0")}</span><h2 lang={htmlLang(lang)}>{wordValue(w, lang)}</h2><p lang={pronLang(lang)}>{gridSub(w, lang)}</p><em>{w.level} · {CATEGORY_META[w.category][uiLang]}</em><div>{meaningCell(listMeaning({ lang, glosses: trioGlosses(w, lang), meaning: "" }))}</div></button>)}</div>{libMore(filtered.length)}</>}
        <div className="source-note"><b>{uiLang === "zh" ? "词库来源" : uiLang === "id" ? "Sumber kosakata" : "Vocabulary sources"}</b><p><a href={DATA + "SOURCES.md"} target="_blank" rel="noreferrer">Open English WordNet · Chinese Open Wordnet · Wordnet Bahasa · wordfreq · CMUdict · pypinyin</a></p><span>{uiLang === "zh" ? "各词库的具体来源与授权见上方链接；其中托福词库取自第三方备考材料，未获再分发授权。" : uiLang === "id" ? "Sumber dan lisensi tiap daftar kata ada di tautan di atas; daftar TOEFL berasal dari materi pihak ketiga tanpa izin distribusi." : "Sources and licenses for each word list are linked above; the TOEFL list comes from third-party material with no redistribution license."}</span></div>
      </Panel>}

      {view === "mistakes" && <Panel title={t.mistakes} eyebrow={EYEBROW.mistakes[uiLang]}>
        <div className="review-summary"><Metric value={srs.due} label={t.due} accent="violet"/><Metric value={numText(srs.mastered, uiLang)} label={t.mastered} accent="mint"/><Metric value={srs.learning} label={t.learning} accent="amber"/></div>
        {reviewLoadFailed && <div className="review-banner" role="status"><span><span aria-hidden="true">⚠ </span>{TX("到期词所在的词库加载失败", "Daftar kata yang memuat kata yang perlu diulang gagal dimuat", "The word list holding the due words failed to load", uiLang)}</span><button onClick={() => { if (oldBuild.current) location.reload(); else startReview(); }}>{TX("重试", "Coba lagi", "Retry", uiLang)}</button></div>}
        <div className="review-cta"><div><b>{t.reviewHint}</b><small>{srs.total} {uiLang === "zh" ? "个词在复习计划中" : uiLang === "id" ? "kata dalam jadwal" : `${enOne(srs.total, "word", "words")} in your review schedule`}</small></div><button className={(srs.due || mistakes.length) ? "ready" : ""} disabled={!srs.due && !mistakes.length} aria-busy={reviewOpening || undefined} onClick={startReview}>{reviewOpening ? TX("载入中…", "Memuat…", "Loading…", uiLang) : <>{t.startReview}{srs.due ? ` · ${Math.min(srs.due, REVIEW_CAP)}${srs.due > REVIEW_CAP ? ` / ${srs.due}` : ""}` : ""}</>}</button></div>
        {dueEntries.length > 0 && <div className="library-section-title" style={{marginTop:0}}><b>{TX("错词本", "Kata yang salah", "Words you missed", uiLang)}</b><span>{dueEntries.length}</span></div>}
        {/* "nothing due" only when nothing is: due rows whose list is not loaded, or a
            clean run with no missed word, have no entry here but are still due above */}
        <div className="mistake-list">{dueEntries.length ? dueEntries.map((x,i)=><button key={x.key} onClick={()=>jumpToKey(x.key)}><span>{i+1}</span><b lang={htmlLang(x.info.lang)}>{x.info.text}</b><em className={x.info.note ? "meaning-missing" : undefined} lang={langAttr(x.info.meaningLang)}>{defTag(x.info.label)}{x.info.meaning}</em><i>{TX("练习 →", "Latih →", "Practice →", uiLang)}</i></button>)
          : dictsPending ? <div className="empty"><b aria-hidden="true">⏳</b><h2>{t.loading}</h2></div>
          : srs.due || mistakes.length ? <div className="empty"><b aria-hidden="true" lang="en">◎</b><h2>{TX("错词本里没有可显示的词", "Belum ada yang bisa ditampilkan di sini", "Nothing to list here", uiLang)}</h2><p>{srs.due ? TX(`有 ${srs.due} 个词到期，点上方“开始复习”。`, `${srs.due} kata perlu diulang — tekan “Mulai mengulang” di atas.`, `${srs.due} ${srs.due === 1 ? "word is" : "words are"} due: press “Start review” above.`, uiLang) : mistakesListless ? TX("错过的词已不在任何词库里，点上方“开始复习”时会从这里移除。", "Kata yang salah itu sudah tidak ada di daftar kata mana pun dan akan dihapus dari sini saat kamu menekan “Mulai mengulang” di atas.", `The missed ${enOne(mistakes.length, "word is", "words are")} no longer in any word list and will be removed from here when you press “Start review” above.`, uiLang)
            : TX("错过的词所在的词库还没有加载出来，请稍后再试。", "Daftar kata yang memuat kata yang salah belum termuat; coba lagi nanti.", "The word list holding the missed words hasn't loaded; try again later.", uiLang)}</p></div>
          : <div className="empty"><b aria-hidden="true">✓</b><h2>{t.noDueTitle}</h2><p>{t.noDueNote}</p></div>}</div>
      </Panel>}

      {view === "articles" && !readings.length && <section className="reading-panel"><div className="empty" role="status"><b aria-hidden="true">{readingsError ? "⚠" : "⏳"}</b><h2>{readingsError
        ? TX("阅读篇目加载失败", "Bacaan gagal dimuat", "Readings failed to load", uiLang)
        : TX("正在加载阅读篇目…", "Memuat bacaan…", "Loading readings…", uiLang)}</h2>
        {readingsError && <p><button className="primary" onClick={askReadings}>{TX("重试", "Coba lagi", "Retry", uiLang)}</button></p>}
      </div></section>}
      {view === "articles" && readings.length > 0 && <section className="reading-panel">
        <div className="reading-heading">
          <div><span>{EYEBROW.articles[uiLang]}</span><h1>{t.articles}</h1><p>{t.readingTagline}</p></div>
          <div className="reading-filters">
            {(["all","en","id","zh"] as ReadingLang[]).map(code => <button key={code} className={readingLang === code ? "active" : ""} aria-pressed={readingLang === code} lang={code === "all" ? undefined : htmlLang(code)} onClick={() => changeReadingFilter(code)}>{code === "all" ? t.allReadings : code === "en" ? "English" : code === "id" ? "Indonesia" : "中文"}</button>)}
          </div>
        </div>

        <div className="reading-layout">
          {/* a section, not an aside: a complementary landmark nested in main is announced as a
              top-level region of the page it is not */}
          <section className="reading-library" aria-label={t.classics}>
            <div className="reading-library-title"><b>{t.classics}</b><span>{readings.filter(piece => readingLang === "all" || piece.lang === readingLang).length} {t.pieces}</span></div>
            <div className="reading-list">
              {readingGroups.map(group => {
                const open = openReadingGroup === group.id;
                return <div className={open ? "reading-group open" : "reading-group"} key={group.id}>
                  <button type="button" className="reading-group-head" aria-expanded={open} onClick={() => setOpenReadingGroup(open ? null : group.id)}>
                    <span lang={readingLang === "all" ? undefined : htmlLang(readingLang)}>{readingLang === "all" ? group.label : readingLabel(group.label, READING_GENRE)}</span><em>{group.items.length}<i className="reading-chevron">▾</i></em>
                  </button>
                  {open && <div className="reading-group-items">
                    {group.items.map(piece => <button key={piece.id} className={piece.id === reading.id ? "active" : ""} aria-current={piece.id === reading.id ? "true" : undefined} onClick={() => chooseReading(piece.id)}>
                      <span className={`piece-language ${piece.lang}`} lang={htmlLang(piece.lang)}>{piece.lang === "en" ? "EN" : piece.lang === "id" ? "ID" : "中"}</span>
                      <div lang={htmlLang(piece.lang)}><small>{readingLabel(piece.genre, READING_GENRE)} · {readingLabel(piece.era, READING_ERA)}</small><b>{piece.title}</b><em>{piece.author}</em></div>
                    </button>)}
                  </div>}
                </div>;
              })}
            </div>
          </section>

          <article className="typing-reader">
            <div className="reader-top">
              <div lang={htmlLang(reading.lang)}><span>{readingLabel(reading.genre, READING_GENRE)} · {readingLabel(reading.era, READING_ERA)}</span><h2>{reading.title}</h2><p>{reading.author}</p></div>
              <button onClick={() => { if (readingAloud) stopReading(); else { speak(readingText, readingVoice); aloudRequest.current = speechRequest.current; } }} aria-label={readingAloud ? TX("停止朗读", "Hentikan pembacaan", "Stop reading aloud", uiLang) : t.readAll}>{readingAloud ? "■" : "▶"} <span>{readingAloud ? TX("停止", "Berhenti", "Stop", uiLang) : t.read}</span></button>
            </div>
            <p className="reader-voice" role="status">{noVoice?.lang === reading.lang && noVoiceText(noVoice.lang, noVoice.failed)}</p>

            {!readingDone ? <>
              <div className="passage-preview" lang={htmlLang(reading.lang)}>
                {reading.lines.map((line, i) => <p key={`${reading.id}-${i}`} className={i < readingLine ? "complete" : i === readingLine ? "current" : "waiting"}>{i < readingLine ? <span>✓</span> : <span>{String(i + 1).padStart(2,"0")}</span>}{line}</p>)}
              </div>
              <div className="line-practice">
                <div className="line-meta"><span>{uiLang === "zh" ? `第 ${readingLine + 1} / ${reading.lines.length} 句` : `${t.lineLabel} ${readingLine + 1} / ${reading.lines.length}`}</span><b>{readingAccuracy}% {t.accuracy}</b></div>
                <div className={`target-line ${reading.lang}`} lang={htmlLang(reading.lang)}>
                  {readingTarget.split("").map((character, i) => <span key={`${character}-${i}`} className={readingGraded[i] ? (readingTypedF[i] === readingTargetF[i] ? "right" : "wrong") : i === readingGraded.length ? "cursor" : ""}>{character}</span>)}
                </div>
                {readingTrans && readingTransLang && <p className="target-trans" lang={htmlLang(readingTransLang)}>{readingTrans}</p>}
                <div className="reading-input-wrap">
                  <textarea ref={readingInput} value={readingTyped} onFocus={() => setReadingActive(true)} onChange={e => readingTypedNow(e.target.value, readingComposingRef.current)} onCompositionStart={e => { readingComposingRef.current = true; readingCompBase.current = e.currentTarget.selectionStart ?? e.currentTarget.value.length; setReadingComposing(true); }} onCompositionEnd={e => { readingComposingRef.current = false; setReadingComposing(false); readingTypedNow(e.currentTarget.value, false); }} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); submitReading(); }}} placeholder={TX("照着上方文字输入…", "Ketik baris di atas…", "Type the line above…", uiLang)} aria-label={TX("照着上方文字输入", "Ketik baris di atas", "Type the line above", uiLang)} autoComplete="off" autoCapitalize={/^[^\p{L}]*\p{Lu}/u.test(readingTarget) ? "sentences" : "none"} autoCorrect="off" spellCheck={false} />
                  <button className={readingLineDone ? "ready" : ""} onClick={() => submitReading()} disabled={!readingLineDone}>{t.nextLine} <span>↵</span></button>
                </div>
                {!readingComposing && !readingLineDone && (readingHasWrong || readingGraded.length >= readingTarget.length) && <p className="typing-help">{t.typingHelp}</p>}
              </div>
            </> : <div className="reading-complete">
              <span>✓</span><small>{t.completed}</small><h2 lang={htmlLang(reading.lang)}>{reading.title}</h2><p>{reading.author === "KetikLab" ? TX("你刚刚完整地输入了一篇练习短文。", "Kamu baru saja mengetik satu teks latihan secara lengkap.", "You have typed an entire practice text.", uiLang) : t.completedNote}</p><div><b>{reading.lines.join("").length}</b><small>{t.characters}</small><b>{String(Math.floor(readingSeconds/60)).padStart(2,"0")}:{String(readingSeconds%60).padStart(2,"0")}</b><small>{t.timeUsed}</small></div><button onClick={restartReading}>{t.practiceAgain}</button>
            </div>}

            {/* a note is shown in the Chinese interface, and only when it has a Chinese version */}
            <div className="reader-footer">{uiLang === "zh" && reading.note && HAS_CJK.test(reading.note) && <p lang="zh-CN">{reading.note}</p>}<div><span>{readingProgress}%</span><i><b style={{width:`${readingProgress}%`}} /></i><time>{String(Math.floor(readingSeconds/60)).padStart(2,"0")}:{String(readingSeconds%60).padStart(2,"0")}</time></div></div>
          </article>
        </div>
      </section>}

      {view === "plan" && <Panel title={t.plan} eyebrow={EYEBROW.plan[uiLang]}>
        <div className="plan-layout">
          <div className="goal-card"><span>{t.finish}</span><strong>{goalPct}%</strong><div className="goal-ring" style={{"--p":`${goalPct*3.6}deg`} as React.CSSProperties}><b>{Math.min(todayCount, dailyGoal)}</b><small>/{dailyGoal} {TX("词", "kata", "words", uiLang)}</small></div>
            {/* the goal itself, under the ring it fills: the group is named by the line above it */}
            <div className="goal-pick"><span id="goal-pick-label">{TX("每日目标", "Target harian", "Daily goal", uiLang)}</span><Choice aria-labelledby="goal-pick-label" value={dailyGoal} options={([10, 20, 40] as const).map(g => [g, `${g} ${TX("词", "kata", "words", uiLang)}`] as const)} onPick={pickGoal} /></div></div>
          <div className="week">{last7.map((d, i) => <div className={d.count >= dailyGoal ? (i === 6 ? "today done" : "done") : i === 6 ? "today" : ""} key={i}><span>{d.label}</span><b>{i === 6 ? d.count : d.count >= dailyGoal ? "✓" : (d.count || "·")}</b><small>{i === 6 ? `/${dailyGoal}` : d.count ? `${d.count} ${TX("词", "kata", enOne(d.count, "word", "words"), uiLang)}` : TX("未练", "Absen", "No study", uiLang)}</small></div>)}</div>
        </div>
      </Panel>}

      {view === "stats" && <Panel title={t.stats} eyebrow={EYEBROW.stats[uiLang]}>
        <div className="stats-top"><Metric value={numText(totalTyped, uiLang)} label={uiLang === "zh" ? "累计打词" : uiLang === "id" ? "Total diketik" : "Total typed"} accent="violet"/><Metric value={`${streakDays} ${enOne(streakDays, "day", t.day)}`} label={t.streak} accent="mint"/><Metric value={activeDays} label={uiLang === "zh" ? "学习天数" : uiLang === "id" ? "Hari aktif" : "Active days"} accent="amber"/><Metric value={numText(srs.mastered, uiLang)} label={t.mastered} accent="blue"/></div>
        <div className="chart-card"><div><h2>{uiLang === "zh" ? "学习日历" : uiLang === "id" ? "Kalender belajar" : "Learning calendar"}</h2><p>{uiLang === "zh" ? "最近 13 周，颜色越深当天练得越多" : uiLang === "id" ? "13 minggu terakhir — makin gelap, makin banyak" : "Last 13 weeks — darker = more"}</p></div>
          {/* 91 cells with only a title tooltip said nothing to a screen reader: the grid is one image whose
              name sums it up, in the interface language; the tooltips stay for the mouse */}
          <div className="heatmap" role="img" aria-label={TX(`学习日历，最近 13 周：学习 ${heatDays} 天，共 ${heatWords} 词`, `Kalender belajar, 13 minggu terakhir: ${heatDays} hari aktif, ${heatWords} kata`, `Learning calendar, last 13 weeks: ${heatDays} active ${enOne(heatDays, "day", "days")}, ${heatWords} ${enOne(heatWords, "word", "words")}`, uiLang)}>{Array.from({ length: 13 }, (_, wk) => <div key={wk} className="heat-col">{Array.from({ length: 7 }, (_, dy) => { const cell = heat[wk * 7 + dy]; return <i key={dy} className={`heat l${cell ? heatLevel(cell.count) : 0}`} title={cell ? `${cell.day}: ${cell.count}` : ""} />; })}</div>)}</div>
          <div className="heat-legend"><span>{TX("少", "sedikit", "less", uiLang)}</span><i className="heat l0"/><i className="heat l1"/><i className="heat l2"/><i className="heat l3"/><i className="heat l4"/><span>{TX("多", "banyak", "more", uiLang)}</span></div>
        </div>
        <div className="chart-card"><div><h2>{uiLang === "zh" ? "最近 7 天" : uiLang === "id" ? "7 hari terakhir" : "Last 7 days"}</h2></div><div className="bars">{last7.map((d,i)=><span key={i}><i style={{height:`${Math.max(4, Math.round(d.count / last7max * 100))}%`}}/><small>{d.label}</small></span>)}</div></div>
        <div className="backup-row"><div><b>{uiLang === "zh" ? "进度备份" : uiLang === "id" ? "Cadangan progres" : "Backup progress"}</b><small>{uiLang === "zh" ? "导出成文件，换设备可导入恢复（含错词、复习、收藏、设置）" : uiLang === "id" ? "Ekspor ke file, impor di perangkat lain (kata salah, jadwal pengulangan, favorit, pengaturan)" : "Export a file and import it on another device (mistakes, review schedule, favorites, settings)"}</small></div><div className="backup-btns"><button onClick={exportProgress}>{uiLang === "zh" ? "导出备份" : uiLang === "id" ? "Ekspor" : "Export"} ↓</button><label className="import-btn">{uiLang === "zh" ? "导入" : uiLang === "id" ? "Impor" : "Import"} ↑<input type="file" accept="application/json" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importProgress(f); }} /></label></div></div>
      </Panel>}

      {view === "account" && <Panel title={TX("账号", "Akun", "Account", uiLang)} eyebrow={TX("登录与云端同步", "Masuk & Sinkronisasi Cloud", "SIGN IN & CLOUD SYNC", uiLang)}>
        <Suspense fallback={<p className="acct-note account-loading" role="status">{TX("载入中…", "Memuat…", "Loading…", uiLang)}</p>}><Account uiLang={uiLang} name={profileName} onName={setProfileName} /></Suspense>
      </Panel>}

      {view === "settings" && <Panel title={t.settings} eyebrow={EYEBROW.settings[uiLang]}>
        <div className="settings-grid"><Setting title={MODAL_T[uiLang].title} detail={MODAL_T[uiLang].subtitle}>{/* the only setting whose button text names no subject: a screen reader's button list read a bare "Open" */}<button aria-label={`${uiLang === "zh" ? "打开设置" : uiLang === "id" ? "Buka" : "Open"} · ${MODAL_T[uiLang].title}`} onClick={()=>setShowLangSetup(true)}>{uiLang === "zh" ? "打开设置" : uiLang === "id" ? "Buka" : "Open"}</button></Setting><Setting title={TX("学习语言", "Bahasa belajar", "Learning language", uiLang)} detail={TX("中文、印尼语或英语", "Mandarin, Indonesia, atau Inggris", "Chinese, Indonesian or English", uiLang)}><select value={settingsLang} onChange={e=>changeLanguage(e.target.value as Lang)}><option value="zh" lang="zh-CN">中文</option><option value="id" lang="id">Bahasa Indonesia</option><option value="en" lang="en">English</option></select></Setting><Setting title={TX("释义语言", "Bahasa arti", "Meaning language", uiLang)} detail={TX(`学${LANG_NAME.zh[settingsLang]}时显示的释义，每种学习语言分别记住`, `Arti saat belajar bahasa ${LANG_NAME.id[settingsLang]}; diingat per bahasa belajar`, `Meanings while learning ${LANG_NAME.en[settingsLang]}; remembered per learning language`, uiLang)}><select value={meaningFor(settingsLang) ?? ""} onChange={e => changeMeaning(e.target.value as MeaningLang, settingsLang)}>{meaningFor(settingsLang) === null && <option value="" disabled>{TX("请选择", "Pilih", "Choose", uiLang)}</option>}{LANG_CARDS.filter(c => c.code !== settingsLang).map(c => <option key={c.code} value={c.code} lang={htmlLang(c.code)}>{c.name}</option>)}<option value="none">{TX("不显示释义", "Tanpa arti", "No meaning", uiLang)}</option></select></Setting><Setting title={TX("附加释义", "Arti tambahan", "Extra meanings", uiLang)} detail={TX("在释义下方另起一行；英文释义只用于英文词", "Baris kecil di bawah arti; definisi Inggris hanya untuk kata bahasa Inggris", "Smaller lines under the meaning; the English definition is for English words", uiLang)}><select value={extraMeanings} onChange={e => setExtraMeanings(e.target.value as ExtraMeanings)}><option value="none">{TX("无", "Tidak ada", "None", uiLang)}</option><option value="def">{TX("英文释义", "Definisi Inggris", "English definition", uiLang)}</option><option value="all">{TX("全部语言", "Semua bahasa", "All languages", uiLang)}</option></select></Setting><Setting title={TX("释义", "Arti", "Meaning", uiLang)} detail={TX("默写和认读时照常显示", "Dikte dan Kenali tetap menampilkannya", "Dictation and Recognize still show it", uiLang)}><select value={meaningVisibility} onChange={e => setMeaningVisibility(e.target.value === "hidden" ? "hidden" : "shown")}><option value="shown">{TX("一直显示", "Selalu tampil", "Always shown", uiLang)}</option><option value="hidden">{TX("隐藏（按住 TAB 或点一下查看）", "Disembunyikan (tahan TAB atau ketuk untuk melihat)", "Hidden (hold TAB or tap to peek)", uiLang)}</option></select></Setting><Setting title={TX("默写时隐藏发音行", "Sembunyikan pelafalan saat dikte", "Hide pronunciation in dictation", uiLang)} detail={TX("只在“全隐藏”时生效，也不自动朗读，按 TAB 或 CTRL+J 再听", "Hanya saat dikte Semua; kata tidak dibacakan sampai TAB atau CTRL+J", "Only under Hide all; the word is not read aloud until TAB or CTRL+J", uiLang)}><select value={hidePron ? "1" : "0"} onChange={e => setHidePron(e.target.value === "1")}><option value="0">{TX("关闭", "Mati", "Off", uiLang)}</option><option value="1">{TX("开启", "Nyala", "On", uiLang)}</option></select></Setting><Setting title={TX("主题", "Tema", "Theme", uiLang)} detail={TX("选择舒适的阅读模式", "Pilih mode yang nyaman", "Choose a comfortable reading mode", uiLang)}><button onClick={() => setSavedDark(!dark)}>{dark ? TX("浅色模式", "Mode terang", "Light mode", uiLang) : TX("深色模式", "Mode gelap", "Dark mode", uiLang)}</button></Setting><Setting title={TX("字号", "Ukuran huruf", "Text size", uiLang)} detail={TX("练习卡上的单词、发音和释义一起放大或缩小", "Kata, lafal, dan arti di kartu latihan ikut membesar atau mengecil", "Scales the word, pronunciation and meaning on the practice card together", uiLang)}><Choice value={fontSize} options={[["s", TX("小", "Kecil", "Small", uiLang)], ["m", TX("标准", "Standar", "Standard", uiLang)], ["l", TX("大", "Besar", "Large", uiLang)]]} onPick={pickFontSize} /></Setting><Setting title={TX("发音", "Pelafalan", "Pronunciation", uiLang)} detail={<><span lang={htmlLang(practiceLang)}>{LANGUAGE_META[practiceLang].label}</span> · {numText(speechRate, uiLang)}×<span className="setting-voice" role="status">{noVoice?.lang === practiceLang ? noVoiceText(practiceLang, noVoice.failed) : voicesFor(targetVoice)?.length === 0 ? noVoiceText(practiceLang, false) : ""}</span></>}><button onClick={()=>speak(targetWord,targetVoice)}>{TX("测试发音", "Tes suara", "Test sound", uiLang)} ▶</button></Setting><Setting title={TX("语速", "Kecepatan ucapan", "Speech rate", uiLang)} detail={TX("单词和短文朗读的快慢，默认 0.8×", "Seberapa cepat kata dan bacaan dibacakan; bawaan 0,8×", "How fast words and readings are read aloud; default 0.8×", uiLang)}><Choice value={speechRate} options={[[0.6, `${numText(0.6, uiLang)}×`], [0.8, `${numText(0.8, uiLang)}×`], [1, "1×"]]} onPick={pickSpeechRate} /></Setting><Setting title={TX("自动朗读", "Baca otomatis", "Auto-play pronunciation", uiLang)} detail={TX("出词时自动读一遍；关闭后点 ▶ 或按 Ctrl+J 再听", "Kata dibacakan saat muncul; jika mati, tekan ▶ atau Ctrl+J", "Reads each word as it appears; when off, press ▶ or Ctrl+J to hear it", uiLang)}><Choice value={autoSpeak} options={[[true, TX("开启", "Nyala", "On", uiLang)], [false, TX("关闭", "Mati", "Off", uiLang)]]} onPick={pickAutoSpeak} /></Setting><Setting title={uiLang === "zh" ? "键盘音效" : uiLang === "id" ? "Suara ketik" : "Keyboard sound"} detail={TX("柔和 · 清脆 · 打字机 · 仅提示音 · 关", "lembut · renyah · mesin tik · nada petunjuk · mati", "soft · crisp · typewriter · cues only · off", uiLang)}><select value={soundProfile} onChange={e=>pickSound(e.target.value as SoundProfile)}><option value="soft">{TX("柔和", "Lembut", "Soft", uiLang)}</option><option value="crisp">{TX("清脆", "Renyah", "Crisp", uiLang)}</option><option value="typewriter">{TX("打字机", "Mesin tik", "Typewriter", uiLang)}</option><option value="cues">{TX("仅提示音", "Hanya nada petunjuk", "Cues only", uiLang)}</option><option value="off">{TX("关闭", "Mati", "Off", uiLang)}</option></select></Setting><Setting title={uiLang === "zh" ? "每词重复" : uiLang === "id" ? "Ulang tiap kata" : "Repeat each word"} detail={TX("连续打对几遍再进入下一个", "Berapa kali harus diketik benar sebelum lanjut ke kata berikutnya", "How many correct tries before the next word", uiLang)}><select value={loopTimes} onChange={e=>changeLoop(Number(e.target.value))}><option value={1}>1×</option><option value={2}>2×</option><option value={3}>3×</option></select></Setting><Setting className="setting-keys" title={TX("键盘快捷键", "Pintasan keyboard", "Keyboard shortcuts", uiLang)} detail={TX("练习时可以用的按键", "Tombol yang bisa dipakai saat latihan", "Keys you can use while practicing", uiLang)}><dl className="keys">{shortcutRows.map(([keys, what], i) => <div key={i}><dt>{keys}</dt><dd>{what}</dd></div>)}</dl></Setting><Setting title={TX("学习数据", "Data belajar", "Learning data", uiLang)} detail={TX("保存在本浏览器；登录后会同步到账号", "Tersimpan di browser ini; disinkronkan ke akun setelah masuk", "Kept in this browser; synced to your account when signed in", uiLang)}><button onClick={resetProgress}>{TX("重置进度", "Atur ulang progres", "Reset progress", uiLang)}</button></Setting></div>
      </Panel>}
    </main>

    {/* 本章词表, the chapter's words looked over before typing them: read-only, a row is no answer and
        moves nothing, only its ▶ plays the word. Each word is printed as the card prints it — the reading
        without a language name, the meaning in the learner's choice (none under 不显示释义) — and on 选汉字
        a Chinese word shows its pinyin, not the hanzi that rung asks for, while a word the card dictates
        is masked (a mixed favourites list keeps the list open on a ladder word under dictation) */}
    {chapterListOpen && <>
      <div className="chapter-list-backdrop" aria-hidden="true" onMouseDown={e => e.preventDefault()} onClick={() => setChapterListOpen(false)} />
      <div className="chapter-list" role="dialog" aria-modal="true" aria-labelledby="chapter-list-title" tabIndex={-1} onKeyDown={e => {
        // ENTER and SPACE on the list's own box (a click on its text focuses it) press nothing
        if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) e.preventDefault();
        trapTab(e);
      }}>
        <div className="chapter-list-head">
          <h2 id="chapter-list-title">{TX(`第 ${chapterSafe + 1} 章 · ${chapterItems.length} 词`, `Bab ${chapterSafe + 1} · ${chapterItems.length} kata`, `Chapter ${chapterSafe + 1} · ${chapterItems.length} ${enOne(chapterItems.length, "word", "words")}`, uiLang)}</h2>
          <button type="button" ref={chapterListClose} className="chapter-list-close" onClick={() => setChapterListOpen(false)} aria-label={TX("关闭", "Tutup", "Close", uiLang)}>✕</button>
        </div>
        <ol ref={chapterListRows} className="chapter-list-rows" role="list">
          {chapterItems.map((it, i) => {
            const ladder = onLadder(it), pinyinOnly = ladder && rung === "choose", masked = dictation !== "off" && !ladder;
            const tone = ladder && rung !== "pinyin" ? zhToneOf(it) : "";
            const pron = ladder || masked ? null : pronOf(it), m = rowMeaning(it);
            const name = pinyinOnly ? tone : masked ? "" : it.text;
            return <li key={`${it.lang}-${it.key}-${i}`} aria-current={!chapterFinished && i === index % chapterItems.length ? "true" : undefined}>
              <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
              <div>
                {pinyinOnly ? <b lang="zh-Latn">{tone || "—"}</b>
                  : masked ? <b className="masked" aria-hidden="true">{Array.from(it.text, ch => /\p{L}/u.test(ch) ? "_" : ch).join("")}</b>
                  : <b lang={htmlLang(it.lang)}>{it.text}</b>}
                {!pinyinOnly && tone && <small lang="zh-Latn">{tone}</small>}
                {pron && <small lang={pron.lang}>{pron.body}</small>}
                {m && <p>{meaningCell(m)}</p>}
              </div>
              <button type="button" className={speakingWord === it.text ? "speaking" : undefined} onClick={() => speak(it.text, it.voice || LANGUAGE_META[it.lang].voice)} aria-label={name ? TX(`播放发音：${name}`, `Putar pelafalan: ${name}`, `Play pronunciation: ${name}`, uiLang) : TX("播放发音", "Putar pelafalan", "Play pronunciation", uiLang)}>▶</button>
            </li>;
          })}
        </ol>
      </div>
    </>}
    {/* closing stores nothing: a first visit that never saved asks again on the next load */}
    {/* a first visit from a library page learns its language while the dialog is already open: the
        dialog follows it on the rows the learner has not touched (keyed on it, it remounted and lost every pick) */}
    {langDialog}
  </div>;
}

// The modal dialog pattern, for the language dialog and 本章词表: Tab and Shift+Tab wrap between a
// dialog's first and last control, as the page behind it is inert and Tab would otherwise leave the
// document for the browser's chrome. A dialog box that takes the focus itself (本章词表's, on a click
// on its text) sends Shift+Tab from there to its last control too; the language dialog's never has it
function trapTab(e: React.KeyboardEvent<HTMLElement>) {
  if (e.key !== "Tab") return;
  const all = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled),select,input,a[href]")).filter(el => el.offsetParent !== null);
  if (!all.length) return;
  const head = all[0], tail = all[all.length - 1];
  if (!e.shiftKey && document.activeElement === tail) { head.focus(); e.preventDefault(); }
  else if (e.shiftKey && (document.activeElement === head || document.activeElement === e.currentTarget)) { tail.focus(); e.preventDefault(); }
}

function LangSetup({ initialUi, initialLearn, defByLearn, onSave, onClose }: { initialUi: Lang; initialLearn: Lang; defByLearn: MeaningPrefs; onSave: (ui: Lang, learn: Lang, def: MeaningLang | null, learnTouched: boolean) => void; onClose: (settled: boolean) => void }) {
  const [ui, setUi] = useState<Lang>(initialUi);
  const [learn, setLearn] = useState<Lang>(initialLearn);
  // the languages set while the dialog is open (the list a ?lib= link named arrived, another tab
  // chose) reach the rows the learner has not touched; a row they picked on is theirs. The dialog
  // used to be remounted for that and came back with every pick (interface, learning, meaning) gone
  const uiTouched = useRef(false), learnTouched = useRef(false);
  useEffect(() => { if (!uiTouched.current) setUi(initialUi); }, [initialUi]);
  useEffect(() => { if (!learnTouched.current) setLearn(initialLearn); }, [initialLearn]);
  // null until the learner touches the meaning row; until then the pre-selection follows
  // the two rows above, and a pick that became the learning language no longer counts
  const [picked, setPicked] = useState<MeaningLang | null>(null);
  const def: MeaningLang | null = picked && picked !== learn ? picked : defByLearn[learn] ?? defaultDef(ui, learn, browserTag());
  const mt = MODAL_T[ui];
  const first = useRef<HTMLButtonElement>(null);
  const defRow = useRef<HTMLDivElement>(null);
  // a dialog takes the focus with it, or keys keep landing on the practice card behind it: on
  // the card already selected, so the focus ring and the 已选 mark sit on the same card (the
  // ring used to be drawn on 中文 while an Indonesian or English visit had its own card chosen)
  // and gives it back on close: after Escape or ✕ the focus sat on <body>, so the next Tab
  // started over from the top of the page instead of from the button that opened the dialog.
  // A first visit has no opener (the dialog mounts with the focus on <body>): the chapter
  // button in the header takes it then, not the typing box, whose focus starts the clock
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null; first.current?.focus();
    return () => {
      const target = opener && opener !== document.body && opener.isConnected && typeof opener.focus === "function" ? opener : document.querySelector<HTMLElement>(".main>header .chapter");
      target?.focus();
    };
  }, []);
  // Save starts disabled when the interface language and the learning language are the same and
  // the browser's own language is no help; the row that unlocks it is the third one, below the
  // fold on a phone. Focus its first option — that scrolls it into view and puts the keyboard
  // there too, instead of leaving Tab to walk back down from the interface row.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (def === null) defRow.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus(); }, []);
  // Escape closes it wherever the focus is: a click on the backdrop leaves the focus on <body>, outside this element
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(def !== null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // def is read in the handler: a choice made while the dialog is open has to reach it, or
    // Escape would report the state the dialog opened in
  }, [onClose, def]);
  // ...and Tab wraps inside it (trapTab): the page behind is inert, so Tab from 保存 left the document
  // for the browser's own chrome and came back one Tab later at ✕ — a first-time keyboard visitor fell
  // out of the page once per cycle
  return <div className="lang-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="lang-modal-title" onKeyDown={trapTab}>
    {/* the dialog redraws in the draft interface language before 保存, while <html lang> follows the
        committed one: tagged, a screen reader voices 语言设置 / Pengaturan Bahasa in that language */}
    <div className="lang-modal" lang={htmlLang(ui)}>
      <button className="lang-modal-close" onClick={() => onClose(def !== null)} aria-label={mt.cancel}>✕</button>
      <h2 id="lang-modal-title">{mt.title}</h2>
      <p className="lang-modal-subtitle">{mt.subtitle}</p>
      <div className="lang-modal-section">
        <h3>🖥 {mt.ui}</h3>
        <p>{mt.uiDesc}</p>
        <div className="lang-cards">
          {LANG_CARDS.map(c => <button key={c.code} ref={c.code === initialUi ? first : undefined} className={ui === c.code ? "lang-card active" : "lang-card"} aria-pressed={ui === c.code} onClick={() => { uiTouched.current = true; setUi(c.code); }}>
            <b lang={htmlLang(c.code)}>{c.name}</b><small lang={htmlLang(c.code)}>{c.uiDesc}</small>{ui === c.code && <span>{mt.selected}</span>}
          </button>)}
        </div>
      </div>
      <div className="lang-modal-section">
        <h3>⌨ {mt.learn}</h3>
        <p>{mt.learnDesc}</p>
        <div className="lang-cards">
          {LANG_CARDS.map(c => <button key={c.code} className={learn === c.code ? "lang-card active" : "lang-card"} aria-pressed={learn === c.code} onClick={() => { learnTouched.current = true; setLearn(c.code); }}>
            <b lang={htmlLang(c.code)}>{c.name}</b><small>{c.learnDesc[ui]}</small>{learn === c.code && <span>{mt.selected}</span>}
          </button>)}
        </div>
      </div>
      <div className={def === null ? "lang-modal-section wants" : "lang-modal-section"} ref={defRow}>
        <h3>🌐 {mt.def}</h3>
        <p>{mt.defDesc}{def === null && <b> · {mt.defRequired}</b>}</p>
        <div className="lang-cards">
          {LANG_CARDS.map(c => <button key={c.code} className={def === c.code ? "lang-card active" : "lang-card"} aria-pressed={def === c.code} disabled={c.code === learn} onClick={() => setPicked(c.code)}>
            <b lang={htmlLang(c.code)}>{c.name}</b>{c.code === learn ? <small>{mt.defSame}</small> : <small lang={htmlLang(c.code)}>{c.defDesc}</small>}{def === c.code && <span>{mt.selected}</span>}
          </button>)}
          <button className={def === "none" ? "lang-card active" : "lang-card"} aria-pressed={def === "none"} onClick={() => setPicked("none")}>
            <b>{mt.none}</b><small>{mt.noneDesc}</small>{def === "none" && <span>{mt.selected}</span>}
          </button>
        </div>
      </div>
      <div className="lang-modal-actions">
        {def === null && <small className="lang-modal-need">{mt.defRequired}</small>}
        <button className="lang-modal-cancel" onClick={() => onClose(def !== null)}>{mt.cancel}</button>
        <button className="lang-modal-save" disabled={def === null} onClick={() => { if (def !== null) onSave(ui, learn, picked && picked !== learn ? picked : null, learnTouched.current); }}>{mt.save}</button>
      </div>
    </div>
  </div>;
}

function Metric({value,label,accent}:{value:string|number;label:string;accent:string}) { return <div className={`metric ${accent}`}><i/><div><strong>{value}</strong><span>{label}</span></div></div> }
function Panel({title,eyebrow,children}:{title:string;eyebrow:string;children:React.ReactNode}) { return <section className="panel"><div className="panel-head"><span>{eyebrow}</span><h1>{title}</h1></div>{children}</section> }
// a select inside a setting is named by the setting's title and described by its detail line: the seven
// on the settings page had no accessible name at all. A button keeps its own text as its name.
// A Choice is a group of buttons, named and described as the select is
function Setting({title,detail,className,children}:{title:string;detail:React.ReactNode;className?:string;children:React.ReactNode}) {
  const id = useId();
  const control = isValidElement(children) && (children.type === "select" || children.type === Choice) ? cloneElement(children as React.ReactElement<Record<string, unknown>>, { "aria-labelledby": id, "aria-describedby": `${id}-d` }) : children;
  return <div className={className ? `setting ${className}` : "setting"}><div><b id={id}>{title}</b><p id={`${id}-d`}>{detail}</p></div>{control}</div>;
}
// a few values side by side as pressed-state buttons: the group carries the name (the setting's title
// inside a Setting, a label of its own elsewhere), each button its value's text, and aria-pressed the
// one in force
function Choice<T extends string | number | boolean>({ value, options, onPick, ...named }: { value: T; options: readonly (readonly [T, string])[]; onPick: (v: T) => void; "aria-label"?: string; "aria-labelledby"?: string; "aria-describedby"?: string }) {
  return <div className="seg" role="group" {...named}>{options.map(([v, label]) => <button key={String(v)} type="button" className={v === value ? "on" : undefined} aria-pressed={v === value} onClick={() => onPick(v)}>{label}</button>)}</div>;
}
