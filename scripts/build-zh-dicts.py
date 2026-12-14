#!/usr/bin/env python3
"""Build the Chinese practice libraries for Indonesian and English speakers.

KetikLab's whole point is Chinese for Indonesians, yet every specialist library
was English or Indonesian. This fills the gap.

Selection is by Chinese corpus frequency (wordfreq's zh list, which is ordered by
frequency), NOT by exam vocabulary: exam lists carry trademarks and their
published editions are not ours to redistribute, while a frequency ranking is a
measurement anyone may reproduce.

Glosses come from the open wordnets, linked through ILI:
  Chinese Open Wordnet (omw-cmn 1.4) -> ILI -> Open English WordNet 2024
                                            -> Wordnet Bahasa (omw-id 1.4)

Quality gates, learned the hard way on the English pipeline:
  1. two to four characters — single characters are too polysemous to gloss,
  2. at most four senses,
  3. both an English and an Indonesian gloss must exist for the SAME synset,
  4. the Indonesian gloss is picked by Indonesian corpus frequency, because
     Wordnet Bahasa lemma order is not meaningful,
  5. proper nouns and multi-word lemmas are dropped.

Whether the headword HEADS the synset it is glossed from decides where its row goes:

  it heads one       the libraries, as always. The synsets a word heads are tried first,
                     in wordnet order, so the sense is the one the word is filed under.
  it only belongs    queue/zh-candidates.json, which no page reads.

The second kind used to be thrown away, and that cost more words than it kept. omw-cmn
stores Chinese DEFINITIONS as lemmas, so the first lemma of a synset is often a phrase no
one would type: 孩子 lost "child" to 儿子或女儿, 工资 lost "wage" to 作报偿的东西, and of
the 6000 most frequent words 938 came through while 918 were dropped by that test alone.

They are kept now, but not published unread. A word that merely belongs to a synset gets
the same card as every other member of it (姑姑 姨妈 姑妈 婶婶 舅妈 and four more all read
"aunt, auntie, aunty"), and its sense is the wordnet's first guess: 傻瓜 and nine other
words come out as "asshole", 遣散 as "displace, fire, can" with the Indonesian for "be able
to". A candidate enters a library by being read, corrected and moved into the library file
by hand (name, trans, idtrans, def; the rebuild writes usphone); carry_hand_rows keeps it
there from then on, and a headword already in a library is never a candidate.

A rebuild leaves the committed libraries exactly as they are: the wordnet rows come out
again, hand corrections come back from zh-gloss-fixes.json, hand-written rows are carried,
and a headword in zh-withdrawn.json stays out.

Usage: python3 scripts/build-zh-dicts.py
"""
import importlib.util, json, os, re, unicodedata, warnings
warnings.filterwarnings("ignore")

import wn
from wordfreq import top_n_list, zipf_frequency
from pypinyin import pinyin, Style

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DATA = os.path.join(ROOT, "public", "data")

HAN = re.compile(r"^[一-鿿]+$")
SCAN = 60000
CANDIDATES = os.path.join(ROOT, "queue", "zh-candidates.json")

def annotate_coverage(manifest):
    # scripts/manifest-coverage.py has a hyphen in its name, so load it by path
    spec = importlib.util.spec_from_file_location(
        "manifest_coverage", os.path.join(os.path.dirname(os.path.abspath(__file__)), "manifest-coverage.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.annotate(manifest, DATA)

# Rank bands over the *kept* list, so each library has a usable size no matter
# how much the wordnets cover.
# The blurbs carry no word count or gloss languages: the app's library card prints the count
# and which meaning this reader gets from the coverage the manifest carries.
BANDS = [
    ("zh-core",  "中文核心词", "最高频中文词", "Kata inti Mandarin",         "Core Chinese",         "Kata Mandarin paling sering dipakai", "Highest-frequency Chinese words", 0,    1200),
    ("zh-plus",  "中文进阶词", "常用中文词",   "Kata lanjutan Mandarin",     "Intermediate Chinese", "Kata Mandarin umum",                   "Common Chinese words",            1200, 2200),
    ("zh-upper", "中文高阶词", "进阶中文词",   "Kata tingkat atas Mandarin", "Advanced Chinese",     "Kata Mandarin tingkat lanjut",         "Higher-level Chinese words",      2200, 999999),
]

# pypinyin takes the first heteronym (长凳 zhǎng, 弹跳 dàn, 分子 fèn); the readings the
# library teaches are pinned in pinyin-fixes.json and win over the guess
FIXES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "pinyin-fixes.json"), encoding="utf-8"))
def strip_tones(s):
    # ü becomes the IME "v" before the combining marks go: stripped first, the diaeresis
    # was gone and nǚ turned into "nu", which the pinyin rung then graded against
    return "".join(c for c in unicodedata.normalize("NFD", s).replace("u\u0308", "v") if not unicodedata.combining(c))

def toned(word):
    fixed = FIXES.get(word)
    return fixed if fixed else " ".join(p[0] for p in pinyin(word, style=Style.TONE))

def plain(word):
    fixed = FIXES.get(word)
    return strip_tones(fixed) if fixed else " ".join(p[0] for p in pinyin(word, style=Style.NORMAL))

# WordNet lists numerals, roman numerals, single letters and unit symbols as lemmas of the
# number and unit synsets ("hundred; 100; c", "meter; m"); they are not English glosses.
def _roman(n):
    out = ""
    for v, r in ((1000, "m"), (900, "cm"), (500, "d"), (400, "cd"), (100, "c"), (90, "xc"), (50, "l"),
                 (40, "xl"), (10, "x"), (9, "ix"), (5, "v"), (4, "iv"), (1, "i")):
        while n >= v:
            out += r
            n -= v
    return out
ROMANS = {_roman(n) for n in range(1, 101)}
UNIT_SYMBOLS = {"mm", "cm", "km", "dm", "mi", "ml", "kg", "mg", "hg", "nmi", "ft", "yd", "oz", "lb", "meg"}

def clean_lemmas(raw):
    out = []
    for g in raw:
        g = g.split("+")[0].strip()
        if not g or " " in g or "_" in g or g[:1].isupper():
            continue
        if g.isdigit() or len(g) == 1 or g in ROMANS or g in UNIT_SYMBOLS:
            continue
        out.append(g)
    return list(dict.fromkeys(out))

def load_rows(path):
    """The committed rows of one list, [] when the file does not exist yet."""
    try:
        with open(path, encoding="utf-8") as f:
            rows = json.load(f)
        return rows if isinstance(rows, list) else []
    except (OSError, ValueError):
        return []

def carry_hand_rows(existing, generated):
    """The rows of a committed list whose headword the wordnet pass did not produce, in their
    committed order: hand-written and topic-sourced words are kept where they are instead of
    being dropped by a rebuild. A headword the pass now generates is left to the generated row."""
    hand = [r for r in existing if isinstance(r, dict) and r.get("name") and r["name"] not in generated]
    if hand:
        print(f"carried {len(hand)} hand-sourced rows that the wordnets do not produce")
    return hand

def head_lemma(syn):
    lemmas = [l.split("+")[0].strip() for l in syn.lemmas()]
    return lemmas[0] if lemmas else None

def load_withdrawn():
    """Headwords taken out of the libraries by hand, with the reason. They are filtered out
    after the bands are cut, so withdrawing one never moves another word across a band."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "zh-withdrawn.json")
    try:
        with open(path, encoding="utf-8") as f:
            return {k for k in json.load(f) if not k.startswith("_")}
    except OSError:
        return set()

def main():
    cmn = wn.Wordnet("omw-cmn:1.4")
    eng = wn.Wordnet("oewn:2024")
    idn = wn.Wordnet("omw-id:1.4")

    # kept: the word heads the synset it is glossed from. pool: it only belongs to it.
    kept, pool, scanned = [], [], 0
    for word in top_n_list("zh", SCAN):
        scanned += 1
        if not HAN.match(word) or not (2 <= len(word) <= 4):
            continue
        senses = cmn.synsets(word)
        if not senses or len(senses) > 4:
            continue
        # the synsets this word heads first, then the ones it only belongs to; the sort is
        # stable, so each group keeps wordnet order and a word that heads a usable synset
        # gets exactly the sense it had while heading one was required
        heads = {id(syn): head_lemma(syn) for syn in senses}
        senses = sorted(senses, key=lambda syn: heads[id(syn)] != word)
        chosen = None
        for syn in senses:
            if heads[id(syn)] is None:               # a synset with no lemma is broken
                continue
            ili = syn.ili if isinstance(syn.ili, str) else (syn.ili.id if syn.ili else None)
            if not ili:
                continue
            en_g = clean_lemmas([g for x in eng.synsets(ili=ili) for g in x.lemmas()])
            id_g = clean_lemmas([g for x in idn.synsets(ili=ili) for g in x.lemmas()])
            if not en_g or not id_g:
                continue
            id_g.sort(key=lambda g: zipf_frequency(g, "id"), reverse=True)
            if zipf_frequency(id_g[0], "id") < 2.0:  # too rare to teach
                continue
            chosen = (ili, en_g, id_g, heads[id(syn)] == word)
            break
        if not chosen:
            continue
        ili, en_g, id_g, headed = chosen
        definition = ""
        try:
            for x in eng.synsets(ili=ili):
                if x.definition():
                    definition = x.definition()
                    break
        except Exception:
            pass
        (kept if headed else pool).append({
            "name": word,
            "trans": en_g[:3],          # shown to zh / en interface users
            "idtrans": id_g[:3],        # shown to id interface users
            "def": definition,
            "usphone": toned(word),     # the card's phonetic line
        })

    # pinned corrections: rows whose English line, Indonesian line or definition was corrected
    # by hand (不能 fail → cannot, 卧室 bilik → kamar tidur). Applied last, so a rebuild keeps
    # them instead of putting the WordNet sense back (scripts/zh-gloss-fixes.json, keyed by
    # headword only: a word moves between the bands when the frequency list changes)
    fixes_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "zh-gloss-fixes.json")
    fixes = json.load(open(fixes_path, encoding="utf-8")) if os.path.exists(fixes_path) else {}
    for row in kept + pool:
        for field, value in fixes.get(row["name"], {}).items():
            row[field] = value

    print(f"scanned {scanned} headwords, kept {len(kept)}, {len(pool)} more by membership only")

    manifest_path = os.path.join(DATA, "manifest.json")
    with open(manifest_path, encoding="utf-8") as f:
        manifest = json.load(f)
    manifest = [m for m in manifest if not m["id"].startswith("zh-")]

    pin_path = os.path.join(DATA, "zh-pinyin.json")
    try:
        with open(pin_path, encoding="utf-8") as f:
            pinmap = json.load(f)
    except Exception:
        pinmap = {}

    generated = {r["name"] for r in kept}
    withdrawn = load_withdrawn()
    live = set()
    for dict_id, name, blurb, name_id, name_en, blurb_id, blurb_en, lo, hi in BANDS:
        path = os.path.join(DATA, dict_id + ".json")
        # rows the wordnets never produced (since 2026-12-07: 739 words taken from the topic
        # collection or written by hand, see public/data/SOURCES.md) live only in the committed
        # file; a rebuild used to write the wordnet rows alone and would have deleted them
        rows = [r for r in kept[lo:hi] + carry_hand_rows(load_rows(path), generated) if r["name"] not in withdrawn]
        if not rows:
            continue
        # a row written by hand leaves its reading to pypinyin and pinyin-fixes.json, like every
        # generated row: add it without "usphone" and the next rebuild fills the line in
        for r in rows:
            if not r.get("usphone"):
                r["usphone"] = toned(r["name"])
        live.update(r["name"] for r in rows)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(rows, f, ensure_ascii=False, separators=(",", ":"))
        manifest.append({
            "id": dict_id,
            "name": name,
            "description": blurb,
            "name_id": name_id,
            "name_en": name_en,
            "description_id": blurb_id,
            "description_en": blurb_en,
            "lang": "zh",
            "length": len(rows),
            "file": dict_id + ".json",
        })
        # every practice word needs a pinyin ladder entry or step 2/3 breaks
        for r in rows:
            w = r["name"]
            # a pinned reading also replaces an entry already in the map, which used to
            # keep the old guess while the library's usphone showed the fix
            if w not in pinmap or w in FIXES:
                level = pinmap[w].split("|")[2] if w in pinmap else "4"
                pinmap[w] = f"{toned(w)}|{plain(w)}|{level}"
        print(f"{dict_id}: {len(rows)} words")

    # a pin on a key that is no dictionary headword (a topic word's first sense, kept in the map
    # by hand) was never revisited: only the bands above are, so pinyin-fixes.json changed the
    # inline value the trio generator writes but the map, which the card displays, kept the guess
    for w in list(pinmap):
        if w in FIXES and not pinmap[w].startswith(toned(w) + "|"):
            pinmap[w] = f"{toned(w)}|{plain(w)}|{pinmap[w].split('|')[2]}"

    with open(pin_path, "w", encoding="utf-8") as f:
        json.dump(pinmap, f, ensure_ascii=False, separators=(",", ":"))

    # the words that only belong to their synset wait here until someone has read them: one
    # row to a line, so a correction or a promotion shows up as that line in a diff
    waiting = [r for r in pool if r["name"] not in live and r["name"] not in withdrawn]
    os.makedirs(os.path.dirname(CANDIDATES), exist_ok=True)
    with open(CANDIDATES, "w", encoding="utf-8", newline="\n") as f:
        f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in waiting) + "\n]\n")
    print(f"candidates: {len(waiting)} words waiting in queue/zh-candidates.json")
    annotate_coverage(manifest)
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
        f.write("\n")  # the committed file ends with a newline; without this every rebuild stripped it
    print(f"pinyin map: {len(pinmap)} entries")

if __name__ == "__main__":
    main()
