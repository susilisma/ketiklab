import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { errorBeep, keyClick } from "./sounds";

export type ZhStep = "read" | "pinyin" | "choose" | "hanzi";
export type UiLang = "zh" | "id" | "en";

// the pill names; README.md and scripts/build-seo-pages.py name the rungs with these same words
export const ZH_STEPS: { id: ZhStep; num: string; zh: string; idn: string; en: string }[] = [
  { id: "read", num: "1", zh: "认读", idn: "Kenali", en: "Recognize" },
  { id: "pinyin", num: "2", zh: "打拼音", idn: "Ketik pinyin", en: "Type pinyin" },
  { id: "choose", num: "3", zh: "选汉字", idn: "Pilih hanzi", en: "Pick hanzi" },
  { id: "hanzi", num: "4", zh: "输入法", idn: "Ketik hanzi", en: "IME typing" },
];

const HINTS: Record<ZhStep, [string, string, string]> = {
  read: [
    "先看会：汉字 + 拼音 + 意思。按空格进入下一个。",
    "Kenali dulu: hanzi + pinyin + arti. Tekan SPASI untuk lanjut.",
    "Just look: hanzi + pinyin + meaning. Press SPACE for the next one.",
  ],
  pinyin: [
    "用普通英文键盘打出拼音，不需要中文输入法。TAB 看答案",
    "Ketik pinyin-nya dengan keyboard biasa, tanpa IME Mandarin. TAB untuk melihat jawaban",
    "Type the pinyin on a normal keyboard \u2014 no Chinese IME needed. TAB to peek",
  ],
  choose: [
    "看拼音和意思，选出正确的汉字。这是输入法选字的预演。",
    "Lihat pinyin dan artinya, lalu pilih hanzi yang benar. Ini latihan memilih kandidat IME.",
    "Read the pinyin and meaning, then pick the right hanzi \u2014 a dry run of IME candidate picking.",
  ],
  hanzi: [
    "打开中文输入法，用拼音打出这个词。",
    "Nyalakan IME Mandarin, lalu ketik kata ini lewat pinyin.",
    "Turn on a Chinese IME and type the word in pinyin.",
  ],
};

// how the focused control got its focus, shared by every instance: the component is keyed
// per word and remounts on each pass, and a ref inside it forgot the click that focused the
// 认读 pill, so only the first SPACE after a pill click advanced
const pointerFocus = { current: false };
// a finger is the pointer (a phone, a tablet): the screen names no keys there, and its keyboard may compose Latin words
export const COARSE = (() => { try { return matchMedia("(hover: none) and (pointer: coarse)").matches; } catch { return false; } })();
// a list box the learner has just picked from (the header's language, 跳到某一章) keeps the focus of the pick, and
// the next printable key is meant for the card, whose status line asks for it. One only reached with TAB keeps
// its keys: SPACE opens the list, a letter finds a line in it. Set by a pick, and by the pointer that opened the list
// whether or not a line was changed; ended by TAB on the page. Not by the focus leaving: another window in front, or
// the language dialog a pick opens, takes the focus away and gives it back, and SPACE then opened the list again
export const pickedSelect: { current: Element | null } = { current: null };
// letters typed one after another on a list reached with TAB are its own search ("english", chapter "12"): the first
// one picks, and the rest were graded on the card as a miss. A second without one ends the search, as in Chrome
let listSearchAt = -Infinity;
// a key pressed on the list just picked from is the card's
export const keyIsForCard = (e: KeyboardEvent, el: Element | null) => !!el && el === pickedSelect.current && e.timeStamp !== listSearchAt;
// tracked from the module's load, not from a ZhSteps effect: at the 输入法 rung (and on a word
// with no pinyin) no ZhSteps is mounted, so the click on the 认读 pill went unseen and the pill
// kept SPACE and ENTER until the next click elsewhere
if (typeof window !== "undefined") {
  const picked = (t: EventTarget | null) => { if (t instanceof HTMLSelectElement && t.matches("label.language select, .chapter-select")) pickedSelect.current = t; };
  window.addEventListener("pointerdown", e => { pointerFocus.current = true; picked(e.target); }, true);
  window.addEventListener("keydown", (e: KeyboardEvent) => {
    const t = e.target;
    if (e.key === "Tab") { pointerFocus.current = false; if (!(t instanceof Element && t.closest("[role=dialog]"))) pickedSelect.current = null; }
    else if (t instanceof HTMLSelectElement && e.key.length === 1 && e.key !== " " && (t !== pickedSelect.current || e.timeStamp - listSearchAt < 1000)) listSearchAt = e.timeStamp;
  }, true);
  window.addEventListener("change", e => picked(e.target), true);
}

export function zhStepHint(step: ZhStep, ui: UiLang) {
  const h = HINTS[step];
  return ui === "zh" ? h[0] : ui === "id" ? h[1] : h[2];
}
// the 打拼音 tip's ENTER clause: on a card whose clock is stopped ENTER is the start key the status
// line promises (按任意键开始 / 继续), not the skip, so the tip names the skip only while the clock runs
function pinyinHint(ui: UiLang, running: boolean) {
  const base = zhStepHint("pinyin", ui);
  if (!running) return base + (ui === "zh" ? "。" : ".");
  return base + (ui === "zh" ? "，ENTER 跳过。" : ui === "id" ? ", ENTER untuk melewati." : ", ENTER to skip.");
}

/* ---------- data ---------- */
/* zh-pinyin.json : { "实现": "shí xiàn|shi xian|1", ... }  level 1 = easiest */

// 78 kB over the wire, and nothing outside Chinese practice reads it: an Indonesian or
// English learner used to pay for it on the first screen. `needed` only ever turns on — once
// a Chinese word is in play the fetch starts and everything behaves as before, one round
// trip later. It stays on for the rest of the session, so switching back is instant.
// a first visit fetches the map before the worker is in charge of the page, so the worker never
// sees the request and nothing stores it: offline the next day, the ladder rated every word level 4.
// Once the worker has taken the page over — whether before or after the map arrived — the same
// request is made through it, which stores what the server revalidates (a 304 costs no transfer).
// A page the worker controlled from the start needs nothing: its request already went through.
// The map stays unfetched for learners who never need it.
// App.tsx uses the same pair for the library files a first visit loads (?lib=en-core).
export function uncontrolled() {
  const sw = typeof navigator !== "undefined" ? navigator.serviceWorker : undefined;
  return !!sw && !sw.controller;
}
export function keepOffline(url: string, wasUncontrolled: boolean) {
  const sw = typeof navigator !== "undefined" ? navigator.serviceWorker : undefined;
  if (!sw || !wasUncontrolled) return;
  const again = () => { fetch(url, { cache: "no-cache" }).catch(() => {}); };
  if (sw.controller) again();
  else sw.addEventListener("controllerchange", again, { once: true });
}

// a 200 whose body is not the map — a captive portal's or proxy's JSON, an error object, a bare
// string, an array — used to be stored as it parsed: it has keys, so stepForWord's empty-map
// guard let it through while zhLevel rated every word 4, and a level-1 word opened from the
// library climbed the rung to 输入法 and persisted it. Only "toned|plain|level" entries are kept;
// a body with none is the empty map, which the app treats like a failed fetch.
const ENTRY_SHAPE = /^[^|]+\|[^|]+\|[1-4]$/;
function asZhMap(d: unknown): Record<string, string> {
  if (!d || typeof d !== "object" || Array.isArray(d)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(d as Record<string, unknown>)) if (typeof v === "string" && ENTRY_SHAPE.test(v)) out[k] = v;
  return out;
}

const ZH_MAP_WAIT_MS = 20000;
export function useZhMap(base: string, needed = true) {
  const [map, setMap] = useState<Record<string, string>>({});
  // the ladder filters by level and every word is level 4 without the map: the caller waits
  // for `settled` before building a Chinese list, so a switch to Chinese cannot flash the
  // whole library. A failed fetch settles too — the app degrades as it did before.
  const [settled, setSettled] = useState(false);
  // ...and says so when it did: a 404, a corrupt file, a network error or the 20 s give-up all
  // settled in silence, and the 打拼音 rung offered every word of the category (82 chapters for
  // 22) with nothing to tell the learner why. The caller shows a notice; the degrade itself stays
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!needed) return;
    let alive = true;
    const wasUncontrolled = uncontrolled();
    // a request that never answers (a stalled connection) kept a Chinese learner on the loading
    // screen for good, words and all in hand: an error settles at once, a hang never did. After
    // 20 s the request is given up and the ladder degrades as it does for a failed fetch
    const ctl = new AbortController();
    const giveUp = setTimeout(() => ctl.abort(), ZH_MAP_WAIT_MS);
    fetch(base + "zh-pinyin.json", { signal: ctl.signal })
      .then(r => (r.ok ? r.json() : {}))
      .then(d => { if (alive) { const m = asZhMap(d); setMap(m); setFailed(!Object.keys(m).length); setSettled(true); } keepOffline(base + "zh-pinyin.json", wasUncontrolled); })
      .catch(() => { if (alive) { setFailed(true); setSettled(true); } })
      .finally(() => clearTimeout(giveUp));
    return () => { alive = false; clearTimeout(giveUp); };
  }, [base, needed]);
  return { map, settled: settled || !needed, failed: needed && failed };
}

// a map value is "toned|plain|level"; anything else (a number in a hand-edited or corrupt file)
// is treated as a missing entry rather than thrown at — v.split on a number blanked the page
const entry = (map: Record<string, string>, word: string) => { const v = map[word]; return typeof v === "string" ? v : ""; };
export function zhToned(map: Record<string, string>, word: string) {
  const v = entry(map, word);
  return v ? v.split("|")[0] : "";
}
export function zhPlain(map: Record<string, string>, word: string) {
  const v = entry(map, word);
  return v ? v.split("|")[1] : "";
}
export function zhLevel(map: Record<string, string>, word: string) {
  const v = entry(map, word);
  return v ? Number(v.split("|")[2]) || 4 : 4;
}

/** max difficulty level allowed at each rung of the ladder */
export function zhMaxLevel(step: ZhStep) {
  return step === "read" ? 1 : step === "pinyin" ? 2 : step === "choose" ? 3 : 9;
}

const T = (ui: UiLang, zh: string, idn: string, en: string) => (ui === "zh" ? zh : ui === "id" ? idn : en);
// NFD first: tone marks fall away, and ü (also ǖǘǚǜ) is then u + U+0308,
// which becomes the IME "v" before the strip
const UMLAUT_U = "u" + String.fromCharCode(0x308);
// letters typed in the 320 ms after a 打拼音 pass: the box ignored them (the word was full) and
// the next word's instance mounted empty, so a learner typing without a pause at the boundary
// lost the first letters of every word and the key after them was graded a miss. The instance
// of the next word types them in as it mounts; a list change drops them.
// Shared with App's carry for Latin words, so letters typed on across a boundary between a pinyin
// word and an English or Indonesian one (a mixed review or favourites list) reach the next word.
export const pinyinCarry = { current: "" };
// when the App's window ENTER handler last refocused a box to continue a paused card: an ENTER
// that reaches the box within 320 ms of it is the same gesture bouncing, not a skip
export const resumeFocus = { at: 0 };
// what a paused 打拼音 card would take as its next letter: the App's window handler lets that one key
// through to the box it refocuses (typed, as the Latin veil types a matching letter) and holds back
// any other. Swallowing every key turned a fluent "shixian" typed straight after a pause into misses:
// the s was dropped, and h and i were graded against the empty box
export const pinyinNext = { takes: (_k: string) => false };
// the letters typed into the 打拼音 box so far, with the misses counted on them: the learn view
// unmounts with its ZhSteps, so 词库 and back emptied the box ("sh" of 实现 gone, the pinyin revealed
// after two misses hidden again) while the App's own box, whose letters are App state, kept them.
// Written as they change and read back by the instance that mounts for the same word and rung;
// a pass or a skip ends them, and the App drops them with the carry when it moves to another word
const kept = { key: "", typed: "", wrong: 0 };
// a SPACE on the 认读 rung that landed inside the done window of the word just passed: at most one,
// replayed on the next word as the pinyin letters are — it used to be dropped, and the card did not move
const spaceCarry = { current: false };
export function dropPinyinCarry() { pinyinCarry.current = ""; kept.key = ""; spaceCarry.current = false; }
// the letters in the 打拼音 box of the current word, for the App's status line: paused after the first
// letter and before the first clock tick, the line said 开始 — it only knew the App's own box and the
// seconds, and the rung's letters are kept here, not in App state
// a blur whose focus went to one of these is a control being pressed, not a click away: pausing on
// it reflowed the page (the sidebar back, the header wider) between mousedown and mouseup, and the
// click landed on whatever had moved under the pointer — a rung pill or the header's word-list button
// pressed while typing did nothing. The header is on screen in focus mode and the pills refocus their
// box, so neither needs the pause; Safari never moves focus to a button and never blurs here at all
export const FOCUS_CONTROLS = "header, .zh-ladder, .review-banner";
export const leftForControl = (e: { relatedTarget: EventTarget | null }) => e.relatedTarget instanceof Element && !!e.relatedTarget.closest(FOCUS_CONTROLS);
// a pick leaves the focus on its list box, and a printable key there is meant for the card, as on the page
// body (pickedSelect; the App's onAnyKey puts the focus in the card's box). 认读 and 选汉字 have no box: after a
// pick the SPACE and the 1–4 their status line asks for did nothing until the learner clicked the card.
// Arrows still pick
const onPicked = (el: Element | null) => !!el && el === pickedSelect.current;
export function keptPinyinLetters(): string { return kept.key.startsWith("pinyin\u0000") ? kept.typed : ""; }
const foldPinyin = (s: string) => s.normalize("NFD").toLowerCase().split(UMLAUT_U).join("v").replace(/[^a-z]/g, "");

// lüe/nüe are the one ü case every IME also takes as lue/nue (no other syllable
// spells that way), so both spellings meet at "ue" — for the target and the typing alike
const norm = (s: string) => s.normalize("NFD").toLowerCase().split(UMLAUT_U).join("v").replace(/[^a-z]/g, "").replace(/([ln])ve/g, "$1ue");
// the fold stays inside a syllable: run over the joined word it turned 女儿 "nv"+"er" into
// "nuer", so "nu er" (努儿) passed for nǚ ér
const normWord = (plain: string) => plain.split(" ").map(norm).join("");

type Props = {
  step: ZhStep;
  word: string;
  plain: string;
  pool: string[];
  uiLang: UiLang;
  active: boolean;
  // false when the pass was not taken (a SPACE inside the App's 320 ms window on 认读)
  onPass: () => boolean | void;
  // false when the skip was not taken (a bounced ENTER inside the App's 320 ms window)
  onSkip: () => boolean | void;
  onMiss: () => void;
  // TAB showed the answer: the App scores the word as neither right nor wrong
  onPeek?: () => void;
  onSpeak: (auto?: boolean) => void;  // auto: read by itself (自动朗读), not asked for
  // 自动朗读 in the settings: off, a pass on 打拼音 or 选汉字 does not read the word aloud (absent: on)
  autoSpeak?: boolean;
  // Escape left the pinyin box on purpose: the App pauses the clock, as it does for its own box
  onLeave: () => void;
  // a key typed into the pinyin box: the App starts (or resumes) the clock, as its own box
  // does on its first key — after Escape the next key was graded on a card still "paused"
  onResume: () => void;
  // whether the next word's box may take focus by itself: false while the App holds the card
  // paused (暂停 pressed inside the done window, Escape), as for its own box
  // ...and, with isRunning, whether the rungs take an answer: a paused card takes none (see paused below)
  canFocus?: () => boolean;
  // whether the clock is running: ENTER in the box of a card whose status line says "press any
  // key to start / continue" is that key, as it is for the App box, not the skip
  isRunning?: () => boolean;
};

export function ZhSteps({ step, word, plain, pool, uiLang, active, onPass, onSkip, onMiss, onPeek, onSpeak, autoSpeak = true, onLeave, onResume, canFocus, isRunning }: Props) {
  const keptKey = `${step}\u0000${word}\u0000${plain}`;
  const [typed, setTyped] = useState(() => kept.key === keptKey ? kept.typed : "");
  const [wrong, setWrong] = useState(() => kept.key === keptKey ? kept.wrong : 0);
  // the word was passed or skipped by this instance: its letters are not kept for a next one
  const over = useRef(false);
  const [peek, setPeek] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const box = useRef<HTMLInputElement>(null);
  // how the focused control got its focus (a ref: the effect below re-runs on every render)
  const byPointer = pointerFocus;
  const target = normWord(plain);
  // set on every render, so the App reads this card's letters as they stand (see pinyinNext above);
  // the same ve/ue fold and the same one-key-at-a-time l/n + v allowance as grade below
  pinyinNext.takes = step !== "pinyin" ? () => false : (k: string) => {
    const f = foldPinyin(typed + k).replace(/([ln])ve/g, (m, c: string, at: number) => target.startsWith("ue", at + 1) ? c + "ue" : m);
    return f.length > typed.length && (target.startsWith(f) || (/[ln]v$/.test(f) && target.startsWith(f.slice(0, -1) + "ue")));
  };
  // the App holds the card paused (暂停, Escape, a click away from the box) and its clock stopped: the
  // rungs take no answer then, and the learner's gesture only continues the run, as the status line
  // says (按空格继续, 选汉字继续, 按任意键继续). SPACE passed the 认读 card and a pick or a letter was
  // graded — a wrong one filing a lapse and a 错词本 entry — on a card the learner had stopped. The
  // paused pinyin box is blurred, so its letter comes through the App's window handler, which holds
  // it back there. A running clock is no pause: 开始 restarts it on 认读 and 选汉字 with no box to
  // focus, and the App's flag stays set behind it until the next answer clears it
  const paused = () => !(canFocus?.() ?? true) && !(isRunning?.() ?? true);

  // layout effects, this one and the carry below: as passive effects the next key could land in
  // the still-empty box before the carried letters were typed in, and was graded as a miss
  useLayoutEffect(() => { const same = kept.key === keptKey; setTyped(same ? kept.typed : ""); setWrong(same ? kept.wrong : 0); setPeek(false); setPicked(null); }, [word, step]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!over.current) { kept.key = keptKey; kept.typed = typed; kept.wrong = wrong; } }, [keptKey, typed, wrong]);
  // a callback that declined (a bounced ENTER the App ignored) leaves this instance live, with the
  // key of the letters it already holds: cleared before asking, a letter typed between the two
  // ENTERs was no longer kept across a view switch
  const end = (fn: () => boolean | void) => { const key = kept.key; over.current = true; kept.key = ""; if (fn() === false) { over.current = false; kept.key = key; } };
  // not while a dialog is open: the box would pull the focus out from under it
  // the card's own focus on mount is no gesture: the clock waits for the first letter, as it
  // always did, while a focus the learner gives the box (a click, ENTER on a paused card) resumes
  const autoFocus = useRef(false);
  // a Chinese input method composing in the pinyin box (see onChange below)
  const composing = useRef(false);
  // the word was completed inside a composition: it passes on compositionend, not under the open IME
  const passOnCommit = useRef(false);
  useEffect(() => { passOnCommit.current = false; }, [word, step]);
  // ...and on a standing card not out of a list box just picked from: the second ↓ on the closed chapter list was lost
  useEffect(() => { if (step === "pinyin" && active) setTimeout(() => { if ((canFocus?.() ?? true) && !(onPicked(document.activeElement) && !(isRunning?.() ?? true))) { autoFocus.current = true; box.current?.focus(); autoFocus.current = false; } }, 20); }, [step, word, active]); // eslint-disable-line react-hooks/exhaustive-deps

  const grade = (value: string) => {
    // the typing gets the "ve" → "ue" fold only where the target itself has "ue"
    const v = foldPinyin(value)
      .replace(/([ln])ve/g, (m, c: string, at: number) => target.startsWith("ue", at + 1) ? c + "ue" : m);
    // norm reads a finished "lve"/"nve" as "lue"/"nue", but the learner gets there
    // one key at a time: "celv" is on its way to "celve" for 策略, so a trailing
    // l/n + v is accepted when the target goes on with "ue" at that point
    const onItsWay = /[ln]v$/.test(v) && target.startsWith(v.slice(0, -1) + "ue");
    if (target.startsWith(v) || onItsWay) {
      // the App's box clicks on every accepted letter and buzzes on a wrong one; the ladder had
      // only the chime, so a learner with the sound on heard nothing until the word passed
      if (v.length > typed.length) keyClick();
      setTyped(v);
      if (v.length === target.length && v.length > 0) { if (composing.current) { passOnCommit.current = true; return; } if (autoSpeak) onSpeak(true); end(onPass); }
    } else {
      errorBeep();
      onMiss();
      setWrong(n => n + 1);
      // roll back to what was right so far — never to a slice of the target: a paste or
      // an autocorrect that put in several letters at once used to leave the box full
      // (then dead to every key) and, cut by one letter, spelled the answer out
      let k = 0;
      while (k < v.length && k < target.length && v[k] === target[k]) k++;
      // what was accepted so far stays: "celv" for 策略 was taken on its way to "celue", but
      // measured against the folded target it ends at "cel" and the v had to be typed again
      if (v.startsWith(typed)) k = Math.max(k, typed.length);
      // a correct prefix as long as the answer ("shixianq" for shixian) would fill the
      // box without passing it, and the length guard above then ignored every key: like
      // an over-long IME commit in App, it is rolled back one letter short instead
      if (k >= target.length) k = target.length - 1;
      setTyped(v.slice(0, k));
    }
  };
  // the letters carried over from the word just passed, typed into this word as it mounts
  useLayoutEffect(() => {
    const raw = pinyinCarry.current; pinyinCarry.current = "";
    if (!raw || step !== "pinyin") return;
    // ...and dropped on a paused card (暂停 or Escape inside the done window), as the App's own carry
    // and the 认读 press are: typed in, they were graded on a card the learner had stopped, and a
    // carry that completed the word (是 "shi") passed it there
    if (paused()) return;
    // only the letters this word's pinyin starts with: the rest was typed before the word was
    // on screen, and dropping it, as before, grades nothing — a carried key never counts a miss.
    // They are taken the way grade takes keys, one at a time ("celv", "celve" for 策略), and
    // the raw text is kept: App's carry needs the space of "ingin tahu"
    const fold = (s: string) => foldPinyin(s).replace(/([ln])ve/g, (m, c: string, at: number) => target.startsWith("ue", at + 1) ? c + "ue" : m);
    const takes = (s: string) => { const f = fold(s); return target.startsWith(f) || (/[ln]v$/.test(f) && target.startsWith(f.slice(0, -1) + "ue")); };
    let v = "", end = 0;
    for (let i = 0; i < raw.length; i++) {
      if (!foldPinyin(raw[i])) continue;
      if (!takes(v + raw[i])) break;
      v += raw[i]; end = i + 1;
      if (fold(v).length === target.length) break;
    }
    if (!v) return;
    grade(v);
    // the carried letters completed this word outright (是 "shi"): what follows them was typed
    // for the word after, and dropping it graded that word's first letters as missing
    if (fold(v).length === target.length && end < raw.length) pinyinCarry.current = raw.slice(end);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word, step]);


  /* step 1 — recognise, advance on SPACE / ENTER */
  useEffect(() => {
    if (step !== "read" || !active) return;
    // :focus-visible cannot tell at keydown time how the control got its focus: Chromium
    // already counts the key being pressed as keyboard use, so a ▶ or ★ that was clicked
    // with the mouse took SPACE for itself and the rung stopped advancing (byPointer above)
    const on = (e: KeyboardEvent) => {
      if (e.key === "Tab") return;
      if (e.key !== " " && e.key !== "Enter") return;
      // Ctrl/Cmd+Space is the replay, not the pass (see the pinyin box below); CTRL+J, the other replay key, never
      // reaches the pass (only SPACE and ENTER do) and is read by the App's window handler
      if (e.key === " " && (e.ctrlKey || e.metaKey) && !e.repeat) { e.preventDefault(); onSpeak(); return; }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target instanceof HTMLElement ? e.target : null;
      // fields, dialogs and a control the learner tabbed to keep their own keys;
      // a button that was merely clicked still lets SPACE advance
      // ...except SPACE and ENTER on a list box just picked from (keyIsForCard)
      if (t && t.closest("[role=dialog], input, textarea, select, [contenteditable=true]") && !keyIsForCard(e, t)) return;
      if (t && t !== document.body && !t.classList.contains("zh-go") && t.closest("button, a, [role=button]") && !byPointer.current) return;
      e.preventDefault();
      // a paused card is continued, not passed (按空格继续)
      if (paused()) { onResume(); return; }
      if (onPass() === false) spaceCarry.current = true;
    };
    window.addEventListener("keydown", on);
    return () => { window.removeEventListener("keydown", on); };
  }, [step, word, onPass, active]);
  // ...and the carried press passes the word that mounts next, the same call it would have made
  // after the window; a rung or list change drops it with the pinyin carry (dropPinyinCarry), and
  // so does this component going away (a chapter finished inside the window), so a later first
  // word is never passed by a press meant for the one before
  // ...unless the learner paused inside that window (暂停 or Escape after the press): the App's
  // own carry and the pinyin box stop for pausedByButton / leftByKey, and this one did not, so
  // the replay passed a card on a paused page and put the clock back on through finishWord
  useLayoutEffect(() => {
    if (step !== "read" || !active || !spaceCarry.current) return;
    spaceCarry.current = false;
    if (!(canFocus?.() ?? true)) return;
    onPass();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word, step]);
  useEffect(() => () => { spaceCarry.current = false; }, []);

  /* step 3 — options: correct answer plus three same-level distractors */
  // a nonce per mount (App remounts the card per word and repetition): the four options and the
  // answer's slot were a pure function of the word, so a retried word, a second device and the
  // next session showed the same card, and the answer sat in slot 1 on 28 % of the daily cards
  const nonce = useRef(Math.floor(Math.random() * 0x7fffffff)).current;
  const options = useMemo(() => {
    const others = Array.from(new Set(pool.filter(w => w && w !== word)));
    const seed = word.length + (word.codePointAt(0) || 0) + nonce;
    // the stride must be coprime with the pool size or the walk keeps landing on the same slots
    // (a pool of 35, 70, 105… words — a favourites list or a review of 36 Chinese words — divides
    // by both 7 and 5, and the walk then saw only seven slots: 12 of the first 36 topic words got
    // fewer same-length distractors than the pool held, and two showed the answer as the only
    // option of its length again)
    const stride = [7, 5, 11].find(s => others.length % s) || 1;
    const picks: string[] = [];
    // distractors of the answer's own length first: a one-character 是 among 昨天, 法规 and
    // 星期 was the only short option on the card, and the length gave the answer away (12 % of
    // all items, every single-character word of chapter 1); the rest fill in when the chapter
    // has too few words of that length
    const len = Array.from(word).length;
    for (const same of [true, false]) {
      for (let i = 0; i < others.length && picks.length < 3; i++) {
        const c = others[(seed + i * stride) % others.length];
        if ((Array.from(c).length === len) === same && !picks.includes(c)) picks.push(c);
      }
    }
    const all = [word, ...picks];
    // Fisher–Yates on the seed: the mod-7 sort tied often and, being stable, left the answer first
    let s = seed >>> 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; };
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    return all;
  }, [pool, word, nonce]);

  const pick = (o: string) => {
    if (picked === word) return;
    const wasPaused = paused();
    // a pick is the learner's first move on the card: the clock starts (or resumes after a
    // pause) as a key into the pinyin box does — the header used to say 按任意键开始 and the
    // clock to read 00:00 through every wrong pick until the right one passed the word
    onResume();
    // ...and on a paused card that is all it does: it continues the run and is not graded (选汉字继续)
    if (wasPaused) return;
    setPicked(o);
    if (o === word) { if (autoSpeak) onSpeak(true); onPass(); }
    // the wrong pick's own clear only: a right pick inside the 420 ms lost its green and the
    // guard above reopened, so a further click on the passed card buzzed and flashed red
    else { errorBeep(); onMiss(); setTimeout(() => setPicked(p => (p === o ? null : p)), 420); }
  };
  const pickRef = useRef(pick); pickRef.current = pick;
  // 1–4 pick the option in that position, as an IME candidate row does: a keyboard user had to
  // Tab through the four buttons to reach the one they could read at a glance.
  // Not while a dialog is open (active, as 认读 and the pinyin box have it): a click on the
  // language dialog's text leaves the focus on <body>, and a digit then picked an option on the
  // card behind it — a wrong one filed a lapse and a 错词本 entry for a word never seen
  useEffect(() => {
    if (step !== "choose" || !active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " && (e.ctrlKey || e.metaKey) && !e.repeat) { e.preventDefault(); onSpeak(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.key < "1" || e.key > "4") return;
      const el = document.activeElement as HTMLElement | null;
      if (el && !keyIsForCard(e, el) && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable || el.closest("[role=dialog]"))) return;
      const o = options[Number(e.key) - 1];
      if (!o) return;
      e.preventDefault();
      pickRef.current(o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, options, active]);

  if (step === "read") {
    return <div className="zh-step">
      {/* SPACE on this button belongs to the window handler above, which prevents its keydown: Firefox
          still clicks a focused button on the keyup, so one SPACE continued a paused card and then passed it */}
      <button className="zh-go" onKeyUp={e => { if (e.key === " ") e.preventDefault(); }} onClick={() => { if (paused()) onResume(); else onPass(); }}>
        {/* the keycap says what the hint under it says: SPASI in Indonesian ("Tekan SPASI untuk lanjut") */}
        {T(uiLang, "认识了，下一个", "Sudah paham, lanjut", "Got it, next")} <i>{T(uiLang, "SPACE", "SPASI", "SPACE")}</i>
      </button>
      <p className="zh-tip">{zhStepHint("read", uiLang)}</p>
    </div>;
  }

  if (step === "choose") {
    const glyphs = Math.max(...options.map(o => Array.from(o).length));
    return <div className="zh-step">
      {/* the choices are hanzi whatever the interface language: a screen reader reads them as Chinese */}
      {/* a five-glyph option (可行性研究 and its same-length distractors) wrapped mid-word in the
          90–115 px column four options get beside the sidebar (641–760 px), and six glyphs up to
          850 px: a card with one lays its options in two columns with smaller glyphs; seven glyphs
          and more (25 first senses) go smaller still, and one per row on a phone; four glyphs
          (交通堵塞 and its distractors) keep the four columns but need 108 px at 24 px, more than
          the 90–107 px they get beside the sidebar between 641 and 727 px — the state of the first
          card and of a paused one — so they shrink to 19 px in that band only */}
      <div className={glyphs >= 7 ? "zh-options long xlong" : glyphs >= 5 ? "zh-options long" : glyphs === 4 ? "zh-options four" : "zh-options"} lang="zh-CN">
        {options.map((o, i) => <button
          key={o}
          className={picked === o ? (o === word ? "ok" : "no") : ""}
          aria-keyshortcuts={String(i + 1)}
          onClick={() => pick(o)}>{o}</button>)}
      </div>
      <p className="zh-tip">{zhStepHint("choose", uiLang)}</p>
    </div>;
  }

  /* step 2 — type the pinyin on a plain ASCII keyboard */
  const syllables = plain ? plain.split(" ") : [];
  return <div className="zh-step">
    {/* the syllables are pinyin whatever the interface language */}
    <div className="zh-pinbox" lang="zh-Latn">
      {syllables.map((s, i) => {
        const before = normWord(syllables.slice(0, i).join(" "));
        const done = typed.length >= before.length + norm(s).length;
        const current = !done && typed.length >= before.length;
        return <span key={i} className={done ? "syl done" : current ? "syl now" : "syl"}>
          {peek || wrong >= 2 ? s : done ? s : "•".repeat(s.length)}
        </span>;
      })}
    </div>
    <input
      ref={box}
      className="zh-typebox"
      lang="zh-Latn"
      value={typed}
      inputMode="text"
      // the example is no topic word: "shi xian" was the answer to the first 打拼音 card every
      // learner meets (实现 opens 商务 and the whole collection), spelled out under its own box
      placeholder={T(uiLang, "用键盘打拼音，例如 zhong wen", "ketik pinyin, mis. zhong wen", "type the pinyin, e.g. zhong wen")}
      aria-label={T(uiLang, "拼音", "pinyin", "pinyin")}
      // a click into the box after Escape left the clock stopped and the status at 按任意键继续
      // until the first letter, unlike the App box, which resumes on focus
      // ...and a click that continues a stopped clock is the same gesture ENTER is below: an ENTER
      // right behind it (the "any key" the status promised) used to skip the word with a lapse
      onFocus={() => { if (!autoFocus.current) { resumeFocus.at = Date.now(); onResume(); } }}
      onChange={e => {
        onResume();
        if (target.length > 0 && typed.length >= target.length) { pinyinCarry.current += e.target.value.slice(typed.length); return; }
        // an IME left on: the letters it composes are graded as they come ("wo" accepted), but the
        // hanzi it then commits fold to nothing, and grading that "" reset `typed` — the next
        // syllable was measured from zero against "women", buzzed, and a correctly spelled 我们
        // was written as a lapse and filed in the 错词本. What a commit replaces the letters with
        // is never graded; the accepted letters stay, and compositionend puts them back in the box
        if (composing.current && foldPinyin(e.target.value).length < typed.length) return;
        grade(e.target.value);
      }}
      onCompositionStart={() => { composing.current = true; }}
      onCompositionEnd={e => { composing.current = false; if (e.currentTarget.value !== typed) e.currentTarget.value = typed; if (passOnCommit.current) { passOnCommit.current = false; if (autoSpeak) onSpeak(true); end(onPass); } }}
      onKeyDown={e => {
        // a key that reaches the box while an IME is composing (isComposing, or the "Process" key
        // with code 229 that Chromium sends in its place) belongs to the IME: a learner who left
        // a Chinese input method on had the ENTER that committed a candidate skip the word with a
        // lapse, and TAB reveal the answer and count a miss
        if (e.nativeEvent.isComposing || e.key === "Process" || e.keyCode === 229) return;
        // Ctrl/Cmd+Space and CTRL+J (⌃J, ⌘J) replay the word, as in the App's box: a read the learner asked for, so
        // autoSpeak does not gate it. With auto-play off these rungs had no keyboard way to hear the word. The input
        // method takes Ctrl+Space on Windows and ⌃Space / ⌘Space on a Mac; none binds Ctrl+J, which the browser's
        // Downloads does, so it is always taken here, and a held key's repeats read nothing (the App's window
        // handler sees it prevented and leaves it)
        if (e.key === " " && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onSpeak(); return; }
        if (e.code === "KeyJ" && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && !e.nativeEvent.defaultPrevented) { e.preventDefault(); if (!e.repeat) onSpeak(); return; }
        // the last letter held a little too long repeats into the next word, which was not up when the key went
        // down: a miss with a lapse on a word nobody had tried
        if (e.repeat && e.key.length === 1) { e.preventDefault(); return; }
        // Shift+TAB and Escape leave the box, so the page stays reachable by keyboard
        // TAB only shows the answer, as it does in the App's box at 输入法 and on Latin words: a peek is
        // never scored. It used to count as a miss here — an SRS lapse, a 错词本 entry and the word
        // graded wrong however it was then typed — and so started the clock as a wrong letter does
        if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); setPeek(true); onPeek?.(); }
        // leaving the box is a pause: with running left true the header kept saying FOCUS MODE
        // and the clock went on counting seconds the learner was not typing — after Shift+TAB
        // too, which moved the focus out but left the clock running and the sidebar hidden,
        // unlike the App box's Shift+TAB
        if (e.key === "Tab" && e.shiftKey) onLeave();
        if (e.key === "Escape") { onLeave(); box.current?.blur(); }
        // ...but not on a card whose clock is stopped: the box takes the focus by itself on mount
        // (the clock waits, above), so the first card and the first card after 下一章 stood at
        // 按任意键开始 / 继续 with the focus already inside — and ENTER, "any key" by that promise,
        // skipped the word the learner never tried, wrote an SRS lapse and filed it in the 错词本.
        // The App's window handler makes that ENTER the start key for a blurred box; the focused
        // box gets the same here, with the 320 ms bounce guard the handler sets
        if (e.key === "Enter") {
          e.preventDefault();
          if (e.repeat) return;
          if (!(isRunning?.() ?? true)) { resumeFocus.at = Date.now(); onResume(); return; }
          // a phone's screen does not say that its Enter skips: pressed out of habit after a finished word it skipped
          // the next one unseen, with a lapse and a 错词本 entry. There it skips only a word that was begun
          if (COARSE && !typed) return;
          if (Date.now() - resumeFocus.at >= 320) end(onSkip);
        }
      }}
      // the box centres its text, so a click (or a tap) back into it put the caret before or inside
      // the letters already typed, and the next letter was graded there — "shi", a click, "xian"
      // filed a correct 实现 as a miss; Shift+TAB then TAB selected the letters and the next key
      // replaced them. The caret goes back to the end unless a selection was made on purpose
      onKeyUp={e => { if (e.key === "Tab") { setPeek(false); const el = e.currentTarget, n = el.value.length; el.setSelectionRange(n, n); } }}
      onMouseUp={e => { const el = e.currentTarget, n = el.value.length; if (el.selectionStart === el.selectionEnd && el.selectionStart !== n) el.setSelectionRange(n, n); }}
      // Escape or a tap elsewhere while TAB is held: the keyup lands outside the box,
      // so the peek must end with the focus or the whole answer stays on screen
      // ...and a click or a tap away from the box is a pause, as Escape and Shift+TAB are: the clock
      // went on counting (the ladder has no veil to stop it) with the header saying 专注模式 / 暂停
      // while nothing was being typed, and the finish card's time and WPM carried those seconds
      // ...not when the focus went to a header control or a rung pill (leftForControl), and not once
      // the word has ended (over): a click elsewhere inside the done window paused the next card
      onBlur={e => { setPeek(false); if ((isRunning?.() ?? true) && !over.current && !leftForControl(e)) onLeave(); }}
      autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
    />
    <p className={wrong >= 3 ? "zh-tip has-skip" : "zh-tip"}>
      {pinyinHint(uiLang, isRunning?.() ?? true)}
      {/* a ü the IME spelling keeps as v (lǜ, nǚ): the box takes v or ü and refuses u, which nothing
          on the card said — "lu" for 律师 was graded a miss with no way to learn why. Not for lüe/nüe,
          where "lue" is taken as well */}
      {/v/.test(target) && " " + T(uiLang, "ü 用 v 打。", "ü diketik sebagai v.", "ü is typed as v.")}
      {wrong >= 3 && <button className="zh-skip" onMouseDown={e => e.preventDefault()} onClick={() => end(onSkip)}>{T(uiLang, "跳过", "Lewati", "Skip")} →</button>}
    </p>
  </div>;
}
