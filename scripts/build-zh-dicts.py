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
  2. at most three senses,
  3. both an English and an Indonesian gloss must exist for the SAME synset,
  4. the Indonesian gloss is picked by Indonesian corpus frequency, because
     Wordnet Bahasa lemma order is not meaningful,
  5. proper nouns and multi-word lemmas are dropped.

Gate 2 used to add "and the headword must head its first sense", which threw away
more words than it kept: of the 6000 most frequent Chinese words, 938 came through
and 918 were dropped by that rule alone. omw-cmn stores Chinese DEFINITIONS as
lemmas, so lemmas[0] is often a phrase no one would type — 孩子 lost "child" to
儿子或女儿, 官员 lost "official" to 做负责人或行使特殊使命的人, 工资 lost "wage" to
作报偿的东西 — and 国家, 政府, 孩子, 城市, 市场, 自由, 技术, 电影 and 认为 were all
missing from a site that teaches Chinese. The rule contradicted gate 4, which
already states that wordnet lemma order is not meaningful.

Membership in the synset is now enough, so near-synonyms both come through:
妈妈 and 母亲, 老师 and 教师, 以为 and 认为. They share a leading gloss, which is
fine — the practice card prints the answer (src/App.tsx letterVisible), so two
cards cueing alike are still never ambiguous, and scripts/check-gloss-collisions.py
reports such overlaps without blocking a word.

A synset the word DOES head is still tried first. Dropping the rule outright left
the choice of sense to wordnet order, and 302 of the 3213 rows that were already in
the libraries changed under it: 平民 went from "civilian" to "park", 毒素 from
"toxin" to "virus", 教授 from "professor" to "teaching", 红色 from "red" to
"bloom" — and rows whose gloss had been corrected by hand kept the correction but
took the definition of a different sense. Heading a synset is good evidence of which
sense a word carries. It was only ever a bad reason to drop the word.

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

def head_lemma(syn):
    lemmas = [l.split("+")[0].strip() for l in syn.lemmas()]
    return lemmas[0] if lemmas else None

def main():
    cmn = wn.Wordnet("omw-cmn:1.4")
    eng = wn.Wordnet("oewn:2024")
    idn = wn.Wordnet("omw-id:1.4")

    kept, scanned = [], 0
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
            chosen = (ili, en_g, id_g)
            break
        if not chosen:
            continue
        ili, en_g, id_g = chosen
        definition = ""
        try:
            for x in eng.synsets(ili=ili):
                if x.definition():
                    definition = x.definition()
                    break
        except Exception:
            pass
        kept.append({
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
    for row in kept:
        for field, value in fixes.get(row["name"], {}).items():
            row[field] = value

    print(f"scanned {scanned} headwords, kept {len(kept)}")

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

    for dict_id, name, blurb, name_id, name_en, blurb_id, blurb_en, lo, hi in BANDS:
        rows = kept[lo:hi]
        if not rows:
            continue
        path = os.path.join(DATA, dict_id + ".json")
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
    annotate_coverage(manifest)
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
        f.write("\n")  # the committed file ends with a newline; without this every rebuild stripped it
    print(f"pinyin map: {len(pinmap)} entries")

if __name__ == "__main__":
    main()
