#!/usr/bin/env python3
"""Rebuild the English word libraries from openly-licensed sources.

Sources (all redistributable, attribution kept in public/data/SOURCES.md):
  - Open English WordNet 2024  : definitions          (CC BY 4.0)
  - Chinese Open Wordnet 1.4   : Chinese glosses      (WordNet license)
  - Wordnet Bahasa 1.4         : Indonesian glosses   (MIT)
  - wordfreq 3.x               : frequency banding    (Apache-2.0, open corpora)
  - CMUdict                    : US pronunciation     (BSD-2-Clause)

Output: public/data/en-core.json / en-plus.json / en-upper.json / en-academic.json
Format: {"name","trans":[zh...],"idtrans":[id...],"def":"english gloss","usphone":"ipa"}
"""
import importlib.util, json, os, re, sys, unicodedata, warnings
warnings.filterwarnings("ignore")

import wn
from wordfreq import zipf_frequency, top_n_list
import cmudict

from us_spelling import american

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "data")

def annotate_coverage(manifest):
    # scripts/manifest-coverage.py has a hyphen in its name, so load it by path
    spec = importlib.util.spec_from_file_location(
        "manifest_coverage", os.path.join(os.path.dirname(os.path.abspath(__file__)), "manifest-coverage.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.annotate(manifest, OUT)

def refresh_toefl():
    spec = importlib.util.spec_from_file_location(
        "build_toefl_dict", os.path.join(os.path.dirname(os.path.abspath(__file__)), "build-toefl-dict.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if os.path.exists(mod.OUT):
        print("en-toefl.json refreshed from the pool:", mod.refresh(), "rows")

ARPA2IPA = {
    "AA":"ɑ","AE":"æ","AH":"ə","AO":"ɔ","AW":"aʊ","AY":"aɪ","B":"b","CH":"tʃ","D":"d",
    "DH":"ð","EH":"ɛ","ER":"ɝ","EY":"eɪ","F":"f","G":"ɡ","HH":"h","IH":"ɪ","IY":"i",
    "JH":"dʒ","K":"k","L":"l","M":"m","N":"n","NG":"ŋ","OW":"oʊ","OY":"ɔɪ","P":"p",
    "R":"r","S":"s","SH":"ʃ","T":"t","TH":"θ","UH":"ʊ","UW":"u","V":"v","W":"w",
    "Y":"j","Z":"z","ZH":"ʒ",
}
CMU = cmudict.dict()

# CMUdict is American: a British spelling (flavour, analyse, programmes, litre, modelled, ageing,
# aeroplane …) has no entry, and 50 cards printed "American English" with no transcription. The
# pronunciation is the same word, so it is looked up under the American spelling instead (only
# pairs said alike: maths and spelt keep their own sounds and stay without a transcription).
US_SPELLING = {"aeroplane": "airplane", "ageing": "aging", "jewellery": "jewelry",
               "offence": "offense", "defence": "defense", "licence": "license", "pretence": "pretense",
               "programme": "program", "programmes": "programs", "tyre": "tire",
               "cheque": "check", "grey": "gray", "mould": "mold", "plough": "plow", "sceptical": "skeptical",
               "storey": "story", "whisky": "whiskey", "pyjamas": "pajamas", "kerb": "curb", "draught": "draft"}
US_RULES = [(re.compile(r"our(s|ful|able|ite|ing|ed|ism|ist|al|ally|less)?$"), r"or\1"),      # flavour, colourful, favourable, behavioural
            (re.compile(r"isation(s|al)?$"), r"ization\1"),                                  # civilisation, organisational
            (re.compile(r"is(e|es|ed|ing|er|ers)$"), r"iz\1"),                                 # organise, specialised, minimise, utilised
            (re.compile(r"ys(e|es|ed|ing)$"), r"yz\1"),                                        # analyse, paralysed
            (re.compile(r"(t|b)re(s)?$"), r"\1er\2"),                                          # litre, calibre, centre, theatre
            (re.compile(r"ll(ed|ing|er|ers)$"), r"l\1"),                                        # modelled, counselling, traveller
            (re.compile(r"ogue(s)?$"), r"og\1")]                                               # catalogue, dialogue

def us_spellings(word):
    """American spellings to try for a word CMUdict does not list, most likely first."""
    out = []
    if word in US_SPELLING:
        out.append(US_SPELLING[word])
    for rx, rep in US_RULES:
        alt = rx.sub(rep, word)
        if alt != word and alt not in out:
            out.append(alt)
    return out

def ipa(word):
    if " " in word:                                  # a phrase, word by word: cash flow
        parts = [ipa(w) for w in word.split()]
        return " ".join(parts) if all(parts) else ""
    prons = CMU.get(word)
    if not prons:
        for alt in us_spellings(word):
            prons = CMU.get(alt)
            if prons:
                break
    if not prons:
        return ""
    out, stressed = [], False
    for ph in prons[0]:
        stress = ph[-1] if ph[-1].isdigit() else ""
        base = ph[:-1] if ph[-1].isdigit() else ph
        sym = ARPA2IPA.get(base, "")
        if stress == "1" and not stressed:
            out.append("ˈ"); stressed = True
        elif stress == "2":
            out.append("ˌ")
        out.append(sym)
    return "".join(out)


HAN = re.compile(r"[\u4e00-\u9fff]")
def is_han(g):
    return bool(HAN.search(g))

def clean_gloss(g):
    # omw-cmn encodes part-of-speech tails like "不安+的"; strip them
    g = g.split("+")[0].strip()
    # a private-use or format character in the source (terrier's "狗的一种\ue019")
    # has no glyph and printed as a box on the meaning line
    g = "".join(c for c in g if unicodedata.category(c) not in ("Co", "Cn", "Cf")).strip()
    return g


def entry(w, en, cmn, idn):
    """Best sense for a headword: first synset that carries a Chinese gloss,
    preferring senses the word itself heads, skipping proper-noun senses."""
    synsets = en.synsets(w)
    if not synsets:
        return None
    pick = None
    for rank, syn in enumerate(synsets[:6]):
        ili = syn.ili if isinstance(syn.ili, str) else (syn.ili.id if syn.ili else None)
        if not ili:
            continue
        lemmas = syn.lemmas()
        if any(l[:1].isupper() for l in lemmas):
            continue
        zh = [clean_gloss(l) for x in cmn.synsets(ili=ili) for l in x.lemmas()]
        zh = [g for g in dict.fromkeys(zh) if g and is_han(g)][:3]
        if not zh:
            continue
        idg = [l for x in idn.synsets(ili=ili) for l in x.lemmas()]
        idg = [g for g in dict.fromkeys(idg) if g and not g[:1].isupper()][:3]
        head = bool(lemmas) and lemmas[0].lower() == w
        score = rank - (2 if head else 0)
        if pick is None or score < pick[0]:
            pick = (score, zh, idg, american((syn.definition() or "").strip()))
        if head and rank == 0:
            break
    if pick is None:
        return None
    _, zh, idg, defi = pick
    return {"name": w, "trans": zh, "idtrans": idg, "def": clip(defi), "usphone": ipa(w)}


def clip(defi, n=120):
    """A long definition ends at a word boundary with an ellipsis, not mid-word at
    character 120 ("...average duration or passage of time or")."""
    if len(defi) <= n:
        return defi
    cut = defi[:n].rsplit(" ", 1)[0].rstrip(" ,;:")
    return (cut or defi[:n]) + "…"


BANDS = [
    ("en-business",  "商务英语",     "Bahasa Inggris bisnis",       "Business English",     None, None),
    ("en-core",     "英语核心词",   "Kata inti Inggris",           "Core English",         4.30, 9.0),
    ("en-plus",     "英语进阶词",   "Kata lanjutan Inggris",       "Intermediate English", 3.85, 4.30),
    ("en-upper",    "英语高阶词",   "Kata tingkat atas Inggris",   "Advanced English",     3.50, 3.85),
    ("en-academic", "英语学术词",   "Kata akademik Inggris",       "Academic English",     3.15, 3.50),
]

SKIP = re.compile(r"[^a-z]")
# Roman numerals (iii, vii, xxx, liv, ccc …) rank high in the frequency list and have
# wordnet entries, so a rebuild used to put them back after they were dropped by hand;
# "mix" is the one real word that spells like one
ROMAN = re.compile(r"^m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$")
ROMAN_WORDS = {"mix"}
# headwords withdrawn by the owner's rule (2026-12-14): their everyday sense is a personal
# name, brand, place or celestial body, or a slur. Two of three readers agreed on each (2026-12-15).
# The second line: slurs and words whose everyday sense is only vulgar, 2 of 3 readers (2026-12-18).
# The last line: words Americans do not use (lorry, petrol), 2026-12-24; what Americans say has its own row.
# Homographs with a common ordinary sense (miller, sawyer, adobe, dal) stay.
WITHDRAWN = set("""lucifer bach kylie raj meg amelia veronica brit rick levant marseille somerset
afghan airbus chevy fag welch andromeda heller tod
shit crap asshole bitch piss goddamn bastard cunt whore pussy slut homo faggot boob shite
pissing arse shitty pissed
rubbish kirk guinea randy petrol chap mack dixie lorry motorway fortnight telly advert gran daft dodgy hackney nan veg quid centenary exchequer shire croft crore lakh pip""".split())
# American spelling only (the owner's rule, 2026-12-21). src/en-dict-renames.json names every
# British headword these lists have held and its American form; the app reads the same file to
# move a learner's progress from one key to the other, so a pair is never deleted from it.
RENAMES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "en-dict-renames.json")

def american_rows(buckets):
    """The rows of a British headword under its American spelling, in the place the British one
    earned. Where one of these lists already holds the American form (colour beside color, flavour
    in en-upper and flavor in en-plus) the British row goes and the American row keeps its own
    glosses."""
    with open(RENAMES, encoding="utf-8") as f:
        renames = json.load(f)
    held = {row["name"] for rows in buckets.values() for row in rows}
    for key, rows in buckets.items():
        kept = []
        for row in rows:
            us = renames.get(row["name"])
            if us in held:
                continue
            if us:
                held.add(us)
                row = {**row, "name": us, "usphone": ipa(us) or row["usphone"]}
            kept.append(row)
        buckets[key] = kept

# ultra-high-frequency function words carry no learning value in a typing trainer
STOP = set("""the be to of and a in that have i it for not on with he as you do at this but his by
from they we say her she or an will my one all would there their what so up out if about who get which go me
when make can like time no just him know take people into year your good some could them see other than then
now look only come its over think also back after use two how our work first well way even new want because
any these give day most us is are was were been has had did does am s t don ll re ve d m o y ain""".split())

def build():
    en  = wn.Wordnet("oewn:2024")
    cmn = wn.Wordnet("omw-cmn:1.4")
    idn = wn.Wordnet("omw-id:1.4")

    candidates = [w for w in top_n_list("en", 60000)
                  if len(w) >= 3 and not SKIP.search(w) and w not in STOP
                  and not (ROMAN.match(w) and w not in ROMAN_WORDS)
                  and w not in WITHDRAWN]

    buckets = {b[0]: [] for b in BANDS}
    seen = set()
    for w in candidates:
        z = zipf_frequency(w, "en")
        band = next((b for b in BANDS if b[4] is not None and b[4] <= z < b[5]), None)
        if not band or w in seen:
            continue
        row = entry(w, en, cmn, idn)
        if not row:
            continue
        seen.add(w)
        buckets[band[0]].append(row)
    american_rows(buckets)

    # business library: headwords AND glosses authored in-house (business
    # register), English definition borrowed from Open English WordNet
    biz_path = os.path.join(os.path.dirname(__file__), "business-glosses.tsv")
    biz = []
    for line in open(biz_path, encoding="utf-8"):
        line = line.rstrip("\n")
        if not line.strip():
            continue
        w, zh, idg = line.split("\t")
        # no English definition here: WordNet's first sense often does not match
        # the business register these glosses were written for
        biz.append({
            "name": w,
            "trans": [g for g in zh.split(";") if g],
            "idtrans": [g for g in idg.split(";") if g],
            "usphone": ipa(w),
        })
    buckets["en-business"] = biz

    # pinned corrections: rows where the WordNet pass picks a rare synset (water → 小便, dog →
    # 法兰克福香肠) and glosses corrected by hand. Applied last, so a rebuild keeps them instead
    # of putting the wrong sense back (scripts/en-gloss-fixes.json, keyed by library then headword)
    fixes_path = os.path.join(os.path.dirname(__file__), "en-gloss-fixes.json")
    fixes = json.load(open(fixes_path, encoding="utf-8")) if os.path.exists(fixes_path) else {}
    manifest_rows = []
    for key, zh_name, id_name, en_name, lo, hi in BANDS:
        rows = buckets[key]
        for row in rows:
            for field, value in fixes.get(key, {}).get(row["name"], {}).items():
                row[field] = value
        # no word count or gloss languages here: the app's library card prints the count and
        # which meaning this reader gets from the coverage the manifest carries
        if lo is None:
            desc, desc_id, desc_en = "精选商务词汇", "Kosakata bisnis pilihan", "Curated business vocabulary"
        else:
            desc = f"词频 Zipf {lo}–{hi}"
            desc_id = f"Frekuensi Zipf {lo}–{hi}"
            desc_en = f"Zipf frequency {lo}–{hi}"
        with open(os.path.join(OUT, key + ".json"), "w", encoding="utf-8") as f:
            json.dump(rows, f, ensure_ascii=False, separators=(",", ":"))
        manifest_rows.append({
            "id": key,
            "name": zh_name,
            "description": desc,
            "name_id": id_name,
            "name_en": en_name,
            "description_id": desc_id,
            "description_en": desc_en,
            "lang": "en",
            "length": len(rows),
            "file": key + ".json",
        })
        print(f"{key:12s} {len(rows):5d} words  (zipf {lo}-{hi})")
    # Replace only the rows this script owns: dropping every lang == "en" row would
    # delete any other English library from the picker and reshuffle the rest.
    man_path = os.path.join(OUT, "manifest.json")
    man = json.load(open(man_path, encoding="utf-8"))
    order = {b[0]: i for i, b in enumerate(BANDS)}
    fresh = {r["id"]: r for r in manifest_rows}
    man = [fresh.get(m["id"], m) for m in man]
    listed = {m["id"] for m in man}
    man += [r for r in sorted(manifest_rows, key=lambda r: order[r["id"]])
            if r["id"] not in listed]
    # en-toefl copies its Indonesian glosses and pronunciations from the libraries just
    # written: refresh it now, or a correction pinned above stays wrong there (its PDF
    # source is not in the repository, so this is the only way it follows the pool)
    refresh_toefl()
    annotate_coverage(man)
    with open(man_path, "w", encoding="utf-8") as f:
        json.dump(man, f, ensure_ascii=False, indent=1)
        f.write("\n")  # the committed file ends with a newline; without this every rebuild stripped it
    print("manifest.json rewritten:", ", ".join(m["id"] for m in man))
    return manifest_rows

if __name__ == "__main__":
    build()
