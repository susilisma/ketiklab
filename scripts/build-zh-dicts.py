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

  it heads one       the libraries. The synsets a word heads are tried first, in wordnet
                     order, so a word published while heading a synset was required keeps
                     exactly the sense it had.
  it only belongs    queue/zh-candidates.json, which no page reads.

Heading says nothing about the sense. omw-cmn lists the lemmas of a synset in code-point
order, so the head is whichever synonym sorts first: 以为 heads the synset of 认为 and 变成
the one of 成为, and 太阳光 and 杀人者 came out ahead of 阳光 and 杀手, all by spelling. The
rule stays because the rows it publishes are the ones the libraries have carried all along,
read and corrected batch by batch since (most carry pins below); the words it leaves out
are unread. Of the 6000 most frequent words 918 fail it, nearly all to a synonym that sorts
first, now and then to a definition stored as a lemma (孩子 behind 儿子或女儿).

A word that only belongs to a synset gets the same card as every other member of it, the
head included (姑姑 姨妈 姑妈 婶婶 舅妈 and four more all read "aunt, auntie, aunty"), and
nobody has checked that the synset is its sense: 傻瓜 and nine other words come out as
"asshole", 遣散 as "displace, fire, can" with the Indonesian for "be able to". A candidate
enters a library by being read, corrected and appended by hand to the END of the library
file (name, trans, idtrans, def only); the next rebuild (Actions, "Rebuild Chinese word
libraries", run by hand) writes its usphone and its pinyin-map entry and drops it from the
candidates. carry_hand_rows keeps it from then on, after the generated rows.

A rebuild reproduces the committed libraries: the wordnet rows come out again, hand
corrections come back from zh-gloss-fixes.json, hand-written rows are carried, and a
headword in zh-withdrawn.json stays out. It stops before writing anything when a published
line would change, which is what an edit made in a library file without its pin looks like
(2026-12-11: 49 rows); pin the edit, or pass --allow-changes when the change is meant. It
also stops when a file it reads does not parse, rather than read it as empty.

Usage: python3 scripts/build-zh-dicts.py [--allow-changes]
"""
import argparse, importlib.util, json, os, re, sys, unicodedata, warnings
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

def load_json(path, missing):
    """A committed JSON file, or `missing` when it does not exist yet. One that does not parse
    stops the rebuild: read as empty, it would be overwritten without its contents."""
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return missing
    except ValueError as e:
        sys.exit(f"{path} does not parse ({e}); fix it before rebuilding")

def load_rows(path):
    """The committed rows of one list, [] when the file does not exist yet. Anything but a list
    of named rows stops the rebuild: the hand-written rows live in this file and nowhere else."""
    rows = load_json(path, [])
    if not isinstance(rows, list) or not all(isinstance(r, dict) and r.get("name") for r in rows):
        sys.exit(f"{path} is not a list of rows with a name; fix it before rebuilding")
    return rows

def carry_hand_rows(existing, generated):
    """The rows of a committed list whose headword the wordnet pass does not head: written by
    hand or taken from the topic collection. They keep their committed order and follow the
    generated rows. A headword the pass now heads is left to the generated row."""
    return [r for r in existing if r["name"] not in generated]

PIN_FIELDS = ("trans", "idtrans", "def")

def load_fixes():
    """zh-gloss-fixes.json: headword -> the fields corrected by hand. A missing file would put
    every wordnet gloss back, and a misspelt field would publish a stray key while the field it
    meant went unpinned, so both stop the rebuild."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "zh-gloss-fixes.json")
    if not os.path.exists(path):
        sys.exit(f"{path} is missing: a rebuild without it puts back every corrected gloss")
    fixes = load_json(path, {})
    bad = []
    for word, pin in fixes.items():
        if word.startswith("_"):
            continue
        if not isinstance(pin, dict) or not pin:
            bad.append(f"{word}: {pin!r}")
            continue
        for field, value in pin.items():
            if field in ("trans", "idtrans"):
                ok = isinstance(value, list) and value and all(isinstance(g, str) and g.strip() for g in value)
            else:
                ok = field == "def" and isinstance(value, str)
            if not ok:
                bad.append(f"{word}.{field} = {value!r}")
    if bad:
        sys.exit(f"{path}: pins must name {', '.join(PIN_FIELDS)} with a list of glosses or a "
                 f"definition; fix: " + "; ".join(bad[:20]))
    return {k: v for k, v in fixes.items() if not k.startswith("_")}

def head_lemma(syn):
    lemmas = [l.split("+")[0].strip() for l in syn.lemmas()]
    return lemmas[0] if lemmas else None

def load_withdrawn():
    """Headwords taken out of the libraries by hand, with the reason. They are filtered out
    after the bands are cut, so withdrawing one never moves another word across a band."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "zh-withdrawn.json")
    return {k for k in load_json(path, {}) if not k.startswith("_")}

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--allow-changes", action="store_true",
                    help="write even when a published line would change (a pin changed on purpose)")
    args = ap.parse_args()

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
    fixes = load_fixes()
    for row in kept + pool:
        for field, value in fixes.get(row["name"], {}).items():
            row[field] = value

    print(f"scanned {scanned} headwords, kept {len(kept)}, {len(pool)} more by membership only")

    # everything the rebuild reads is read before anything is written, so a file that stops it
    # leaves the others as they were
    manifest_path = os.path.join(DATA, "manifest.json")
    manifest = load_json(manifest_path, None)
    if not isinstance(manifest, list):
        sys.exit(f"{manifest_path} is missing or not a list")
    manifest = [m for m in manifest if not m["id"].startswith("zh-")]
    pin_path = os.path.join(DATA, "zh-pinyin.json")
    pinmap = load_json(pin_path, {})
    committed = {band[0]: load_rows(os.path.join(DATA, band[0] + ".json")) for band in BANDS}
    withdrawn = load_withdrawn()
    generated = {r["name"] for r in kept}

    bands, live, hand_rows = [], set(), {}
    for band in BANDS:
        dict_id, lo, hi = band[0], band[7], band[8]
        hand = [r for r in carry_hand_rows(committed[dict_id], generated) if r["name"] not in withdrawn]
        rows = [r for r in kept[lo:hi] if r["name"] not in withdrawn] + hand
        # every reading comes from pypinyin and pinyin-fixes.json, hand-written rows included:
        # filled only when missing, a reading pinned later reached the ladder map but not the card
        for r in rows:
            r["usphone"] = toned(r["name"])
        hand_rows.update((r["name"], r) for r in hand)
        live.update(r["name"] for r in rows)
        bands.append((band, rows, len(hand)))

    # a rebuild reproduces the published lines. One that would change them has met an edit made
    # in a library file without its pin (2026-12-11: 49 rows), and writing would throw it away
    published = {r["name"]: r for rows in committed.values() for r in rows if r["name"] in generated}
    changes = []
    for r in kept:
        old = published.get(r["name"])
        if old is None or r["name"] in withdrawn:
            continue
        for field in PIN_FIELDS:
            if old.get(field) != r.get(field):
                how = "pinned" if field in fixes.get(r["name"], {}) else "not pinned: edited in the library file only?"
                changes.append(f"  {r['name']} {field}: {json.dumps(old.get(field), ensure_ascii=False)} -> "
                               f"{json.dumps(r.get(field), ensure_ascii=False)} ({how})")
    if changes:
        print(f"{len(changes)} published field(s) would change:")
        print("\n".join(changes[:300]))
        if not args.allow_changes:
            sys.exit("stopped before writing anything. Pin each correction in scripts/zh-gloss-fixes.json "
                     "with the value the library shows, or pass --allow-changes if the change is meant.")

    # pins that reach no output: a hand-written row is its own source (edit the library file),
    # so a pin on one only records the line, and one that disagrees with the row is stale
    waiting = [r for r in pool if r["name"] not in live and r["name"] not in withdrawn]
    waiting_names = {r["name"] for r in waiting}
    on_hand, stale, idle, out = 0, [], [], []
    for word, pin in fixes.items():
        if word in generated and word not in withdrawn or word in waiting_names:
            continue
        if word in withdrawn:
            out.append(word)
        elif word in hand_rows:
            on_hand += 1
            stale += [f"  {word} {f}: pin {json.dumps(v, ensure_ascii=False)} | row "
                      f"{json.dumps(hand_rows[word].get(f), ensure_ascii=False)}"
                      for f, v in pin.items() if hand_rows[word].get(f) != v]
        else:
            idle.append(word)
    print(f"pins on {on_hand} hand-written rows record their lines without being applied"
          + (f"; {len(out)} name a withdrawn word" if out else "")
          + (f"; {len(idle)} name a word in no list ({', '.join(idle[:12])})" if idle else ""))
    if stale:
        print(f"warning: {len(stale)} of those pinned fields disagree with the row they name:")
        print("\n".join(stale))

    for (dict_id, name, blurb, name_id, name_en, blurb_id, blurb_en, lo, hi), rows, n_hand in bands:
        if not rows:
            continue
        with open(os.path.join(DATA, dict_id + ".json"), "w", encoding="utf-8") as f:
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
        print(f"{dict_id}: {len(rows)} words, {n_hand} of them hand-written")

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
    os.makedirs(os.path.dirname(CANDIDATES), exist_ok=True)
    with open(CANDIDATES, "w", encoding="utf-8", newline="\n") as f:
        f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in waiting) + "\n]\n")
    print(f"candidates: {len(waiting)} words waiting in queue/zh-candidates.json")
    annotate_coverage(manifest)
    # newline="\n": the committed file has LF, and Windows would otherwise write CRLF
    with open(manifest_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
        f.write("\n")  # the committed file ends with a newline; without this every rebuild stripped it
    print(f"pinyin map: {len(pinmap)} entries")

if __name__ == "__main__":
    main()
