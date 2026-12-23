#!/usr/bin/env python3
"""Generate the daily trilingual word batch and append it to queue/words.json.

Fully automated: walks the English frequency list, keeps only entries that have
BOTH a Chinese and an Indonesian gloss in the open wordnets, de-duplicates
against the live library and the existing queue, and stops at WORDS (default
100). Because it de-duplicates against a library that grows every day, each run
naturally advances further down the frequency list — no manual curation, no
repeats.

Sources (all redistributable, see public/data/SOURCES.md):
  Open English WordNet 2024 (CC BY 4.0) · Chinese Open Wordnet (WordNet License)
  Wordnet Bahasa (MIT) · wordfreq (Apache-2.0) · CMUdict (BSD-2) · pypinyin (MIT)

Usage:  python3 scripts/build-trio-queue.py [count]
Env:    WORDS=100  QUEUE_CAP=400
"""
import json, os, re, sys, warnings
warnings.filterwarnings("ignore")

import wn
from wordfreq import zipf_frequency, top_n_list
import cmudict
from pypinyin import pinyin, Style

from us_spelling import FORMS

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
LIVE = os.path.join(ROOT, "public", "data", "words.json")
QUEUE = os.path.join(ROOT, "queue", "words.json")
# headwords a reviewer took out of the library or the queue, one per line: the
# de-duplication only knows what is present, so without this list every removed
# row came back as a fresh candidate the next day
DROPPED = os.path.join(ROOT, "queue", "_dropped.txt")

# the workflow's count input arrives as text: "abc" or "" used to be an int() traceback with no word of what was wrong
_words = os.environ.get("WORDS") or (sys.argv[1] if len(sys.argv) > 1 else "100")
if not str(_words).strip().isdigit() or int(_words) < 1:
    sys.exit(f"build-trio-queue: WORDS must be a whole number of at least 1, got {_words!r}")
WORDS = int(_words)
QUEUE_CAP = int(os.environ.get("QUEUE_CAP", 400))

HAN = re.compile(r"^[一-鿿]+$")
# Ultra-frequent function words have no useful single gloss: "are" resolves to
# the unit of area, "will" to determination. Skip them outright.
ZIPF_CEILING = 5.3
# below this the Indonesian and Chinese wordnet lemmas were wrong in a third of the
# rows sampled (barnacle → angsa, marmot → kanak-kanak): not worth teaching blind
ZIPF_FLOOR = 3.3
STOP = set("""the be to of and a in that have i it for not on with he as you do at this but his by
from they we say her she or an will my one all would there their what so up out if about who get which go me
when make can like time no just him know take people into year your good some could them see other than then
now look only come its over think also back after use two how our work first well way even new want because
any these give day most us is are was were been has had did does am ain aren cant couldnt didnt doesnt dont
hadnt hasnt havent isnt lets shouldnt thats theres theyre wasnt werent whats wont wouldnt youre youve""".split())
ASCII_WORD = re.compile(r"^[a-z][a-z\- ]*[a-z]$")
# a synset the wordnet itself marks as offensive is never taught, nor a headword
# whose everyday use is a slur whatever its first synset says
PROFANITY = set("""cunt fuck fucking shit bitch nigger nigga faggot fag whore slut cock dick pussy
asshole arse bastard retard retarded twat wanker bollocks cum jizz tits""".split())
OFFENSIVE = re.compile(r"\b(offensive|vulgar|obscene|disparaging|derogatory|slur|profanity|taboo)\b", re.I)
# a Chinese lemma that is a definition rather than a word: "与海军有关", "为了慈善",
# "使引起注意", "似是而非的话"; real headwords are at most four characters
ZH_FRAGMENT = re.compile(r"^(与|为了|使|令人|有关|关于|属于)|(有关|的|之|地)$")
ZH_MAX_LEN = 4
# an Indonesian lemma with more senses than this is a generic word (kapal, lain,
# tahan, seni, mengubah) that omw-id lists under many synsets it only loosely fits
MAX_ID_SENSES = 3

# Wordnet Bahasa lemma lists mix Malaysian usage with Indonesian, and a synset's
# Indonesian lemmas sometimes translate one of its *other* English members
# ("career, calling, vocation" carries memanggil, the verb "to call"). Two cheap
# checks catch most of it: the word must be at least as common in Indonesian
# text as in Malay, and its form must fit the part of speech of the synset.
MIN_ID_ZIPF = 3.0          # rarer than this and it is either junk or too obscure to teach
MALAY_MARGIN = 0.5         # zipf points by which Malay use may exceed Indonesian use
BASE_VERBS = set("""ada makan minum tidur pergi datang duduk lari jalan bangun mandi
pulang masuk keluar naik turun tahu mau bisa punya suka jadi lihat dengar bilang
kerja main tinggal hidup mati lahir tumbuh jatuh buka tutup beli jual bayar kirim
terima ambil bawa cari kasih tolong pakai lupa ingat mulai tunggu bantu belajar""".split())

def id_zipf(g):
    try: return zipf_frequency(g, "id")
    except LookupError: return 0.0

def ms_zipf(g):
    try: return zipf_frequency(g, "ms")
    except LookupError: return 0.0

def fits_pos(pos, g):
    """Reject a verb form for a noun, a noun form for a verb, and so on."""
    g = g.lower()
    verbish = len(g) > 4 and g.startswith(("me", "ber", "ter", "di"))
    if pos == "v": return verbish or g in BASE_VERBS
    if pos == "n": return not verbish
    # me-...-kan is a common adjective shape (menyenangkan, mengejutkan); a plain
    # me- or di- form is a verb
    if pos in ("a", "s"): return not (len(g) > 4 and g.startswith(("me", "di")) and not g.endswith("kan"))
    # an adverb is not a bare adjective or noun with a verb prefix either
    if pos == "r": return not verbish
    return True

def clean_zh(g):
    return bool(HAN.match(g)) and len(g) <= ZH_MAX_LEN and not ZH_FRAGMENT.search(g)

# ---------------------------------------------------------------- phonetics
ARPA2IPA = {
    "AA":"ɑ","AE":"æ","AH":"ə","AO":"ɔ","AW":"aʊ","AY":"aɪ","B":"b","CH":"tʃ","D":"d",
    "DH":"ð","EH":"ɛ","ER":"ɝ","EY":"eɪ","F":"f","G":"ɡ","HH":"h","IH":"ɪ","IY":"i",
    "JH":"dʒ","K":"k","L":"l","M":"m","N":"n","NG":"ŋ","OW":"oʊ","OY":"ɔɪ","P":"p",
    "R":"r","S":"s","SH":"ʃ","T":"t","TH":"θ","UH":"ʊ","UW":"u","V":"v","W":"w",
    "Y":"j","Z":"z","ZH":"ʒ",
}
CMU = cmudict.dict()

def ipa(word):
    prons = CMU.get(word)
    if not prons:
        return ""
    out, stressed = [], False
    for ph in prons[0]:
        stress = ph[-1] if ph[-1].isdigit() else ""
        base = ph[:-1] if ph[-1].isdigit() else ph
        if stress == "1" and not stressed:
            out.append("ˈ"); stressed = True
        elif stress == "2":
            out.append("ˌ")
        out.append(ARPA2IPA.get(base, ""))
    return "".join(out)

FIXES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "pinyin-fixes.json"), encoding="utf-8"))
def toned(zh):
    # readings pypinyin guesses wrong are pinned in pinyin-fixes.json (see build-zh-dicts.py)
    fixed = FIXES.get(zh)
    return fixed if fixed else " ".join(p[0] for p in pinyin(zh, style=Style.TONE))

# PUEBI-style, without a morphological analyser: V·CV (bu·ku), VC·CV (kan·tor), VC·CCV
# (in·stru·men); ng, ny, kh, sy are one consonant (sa·ngat, ting·gal, a·khir); the
# diphthongs ai/au/ei/oi stay together at the end of a word (pan·dai, pu·lau), at the end of
# the stem before a suffix (pa·kai·an, ke·pu·lau·an, me·nga·cau·kan) and in the roots listed in
# ROOT_DIPHTHONGS (sau·da·ra, ba·gai·ma·na); every other vowel pair is two syllables (bu·ah,
# ma·in, di·a, and per·ba·i·kan, whose stem is baik). Prefixes come out
# phonologically (me·ngam·bil), which is what a reading hint needs. The old rule split
# only at V-C-V, so "mencapai" came out as menca·pai and "kantor" not at all.
VOWELS = set("aeiou")
DIGRAPHS = ("ng", "ny", "kh", "sy")
FINAL_DIPHTHONGS = ("ai", "au", "ei", "oi")
# a stem that ends in ai or au, with the suffixes it takes (pe·ni·lai·an, me·lam·bai·kan) ...
STEM_DIPHTHONG = re.compile(r"(?:ai|au)(?=(?:kan|an|i|nya|pun|lah|kah)$)")
# ... but kebaikan, perbaikan, kenaikan and kelaikan are baik, naik, laik + an,
K_STEM = re.compile(r"^(?:ke|per|pe)(?:b|n|l)aikan$")
# and the -i of memercayai or menyukai is a suffix after a stem in -a, a syllable of its own (the
# stems are written as they stand after me-, which swallows a first p, t, k or s)
I_SUFFIX = re.compile(r"(?:ercaya|suka|nyuka|luka|cinta|jumpa|[kg]uasa|punya|warna|[tn]anda|nama|biaya)i$")
# roots KBBI prints with the diphthong whole (sau·da·ra, ba·gai·ma·na, ma·lai·kat, au·dit ...)
ROOT_DIPHTHONGS = {"audi": "au", "auto": "au", "saudara": "au", "daulat": "au", "kausa": "au", "klausa": "au",
                   "klausul": "au", "fauna": "au", "trauma": "au", "bagaimana": "ai", "malaikat": "ai",
                   "gairah": "ai", "kontainer": "ai", "neuro": "eu", "leukemia": "eu", "pneumo": "eu"}

# English words Indonesian took over unread: the rule made four syllables of headphone
ENGLISH = {"headphone": "head·phone", "grounded": "ground·ed", "theory": "the·o·ry", "regulatory": "reg·u·la·to·ry", "vape": ""}

def _diphthongs(w):
    """Index of the first letter of every diphthong inside the word (the one that ends it is FINAL_DIPHTHONGS')."""
    at = {m.start() for m in STEM_DIPHTHONG.finditer(w)} if not K_STEM.search(w) else set()
    for root, pair in ROOT_DIPHTHONGS.items():
        i = w.find(root)
        if i >= 0:
            at.add(i + root.index(pair))
    return at
# consonant clusters that can open a syllable (KBBI: in·stru·men, ab·strak, per·sne·ling,
# rit·sle·ting, des·krip·tif, an·jlok; ph for the foreign del·phi); sf, sm, tg, db, skl, spl cannot
ONSETS = {"pr", "br", "tr", "dr", "kr", "gr", "fr", "pl", "bl", "kl", "gl", "fl",
          "sp", "st", "sk", "sl", "sn", "sw", "kw", "dw", "jl", "ph", "str", "spr", "skr"}

def _syllabify(word):
    w = word.lower()
    if not w.isalpha():
        return ""
    if w in ENGLISH:
        return ENGLISH[w]
    units, i, whole = [], 0, _diphthongs(w)
    together = set()                 # units whose vowel runs on into the next one
    while i < len(w):
        if i in whole:
            together.add(len(units))
        if w[i] not in VOWELS and w[i:i + 2] in DIGRAPHS:
            units.append(w[i:i + 2]); i += 2
        else:
            units.append(w[i]); i += 1
    cuts, n = set(), len(units)
    for k, u in enumerate(units):
        if u not in VOWELS:
            continue
        j = k + 1
        while j < n and units[j] not in VOWELS:
            j += 1
        if j >= n:
            break
        cons = j - k - 1
        if cons == 0:
            if k not in together and not (j == n - 1 and u + units[j] in FINAL_DIPHTHONGS and not I_SUFFIX.search(w)):
                cuts.add(k + 1)
        elif cons == 1:
            cuts.add(k + 1)
        else:
            # the first consonant closes the syllable; the rest opens the next one only if it
            # can start an Indonesian syllable. Cutting after the first consonant regardless
            # gave onsets no syllable has (tran·sfer, ron·tgen, om·bud·sman, ek·sklu·sif):
            # in a cluster of three or more the cut moves right until the onset is possible
            # (trans·fer, ront·gen, om·buds·man, eks·klu·sif). Two-consonant clusters keep
            # the old cut (an·tre, kon·trak, ang·klung).
            m = 1
            while cons > 2 and m < cons - 1 and "".join(units[k + 1 + m:j]) not in ONSETS:
                m += 1
            cuts.add(k + 1 + m)
    if not cuts:
        return ""
    out, pos, cur = [], 0, ""
    for k, u in enumerate(units):
        if k in cuts:
            out.append(word[pos:pos + len(cur)]); pos += len(cur); cur = ""
        cur += u
    out.append(word[pos:])
    return "·".join(out)

def syllables(word):
    """Rough Indonesian syllabification for the reading hint; "" for a single syllable."""
    if " " in word:
        return " ".join(syllables(p) or p for p in word.split(" "))
    if "-" in word:
        return "-".join(_syllabify(p) or p for p in word.split("-"))
    return _syllabify(word)

# ---------------------------------------------------------------- taxonomy
DAILY = {"noun.food","noun.body","noun.animal","noun.plant","noun.person","noun.time",
         "noun.feeling","noun.artifact","noun.object","noun.substance","noun.phenomenon",
         "verb.body","verb.consumption","verb.motion","verb.emotion","verb.contact",
         "verb.perception","verb.weather","adj.ppl"}
BUSINESS = {"noun.possession","noun.act","noun.group","noun.quantity",
            "verb.possession","verb.competition","verb.social","verb.creation"}
STUDY = {"noun.cognition","noun.communication","noun.attribute","noun.relation",
         "noun.state","noun.process","noun.event","noun.motive","noun.shape",
         "verb.cognition","verb.communication","verb.stative","verb.change","adj.all","adv.all"}

def category_for(lexfile):
    if lexfile in BUSINESS: return "business"
    if lexfile in STUDY:    return "study"
    if lexfile in DAILY:    return "daily"
    return "daily"

def level_for(z):
    if z >= 4.5: return "A1"
    if z >= 4.0: return "A2"
    if z >= 3.5: return "B1"
    return "B2"

# ---------------------------------------------------------------- dedup keys
def load(path, fallback):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        # a queue that does not parse must stop the run: read as [] it would be
        # overwritten with the new rows and the hand-reviewed batch lost
        return fallback

NOTE = re.compile(r"\s*\([^)]*\)\s*$")


def index(rows):
    en, idn, zh = set(), set(), set()
    for r in rows:
        if isinstance(r, list):
            e, i, z = r[0], r[1], r[2]
        else:
            e, i, z = r.get("en", ""), r.get("id", ""), r.get("zh", "")
        # without a trailing "(note)": the App types the text before it, so a row that differs
        # from a live one only by its note would give two cards the same word (append-batch.mjs)
        # and with whitespace runs collapsed, as append-batch.mjs compares: "uang  muka" is the
        # live "uang muka", not a new word
        en.add(" ".join(NOTE.sub("", str(e)).split()).lower()); idn.add(" ".join(NOTE.sub("", str(i)).split()).lower())
        for part in str(z).split("；"):
            if part.strip():
                zh.add(part.strip())
    return en, idn, zh

# ---------------------------------------------------------------- build
def main():
    queue = load(QUEUE, [])
    if len(queue) >= QUEUE_CAP:
        print(f"queue already holds {len(queue)} words (cap {QUEUE_CAP}) — skipping")
        return

    live = load(LIVE, [])
    EN, ID, ZH = index(live)
    qe, qi, qz = index(queue)
    EN |= qe; ID |= qi; ZH |= qz
    try:
        with open(DROPPED, encoding="utf-8") as f:
            EN |= {ln.strip().lower() for ln in f if ln.strip() and not ln.startswith("#")}
    except FileNotFoundError:
        pass

    en_wn  = wn.Wordnet("oewn:2024")
    cmn_wn = wn.Wordnet("omw-cmn:1.4")
    idn_wn = wn.Wordnet("omw-id:1.4")

    picked, seen_scan = [], 0
    per_cat = {"daily": 0, "business": 0, "study": 0}
    # three categories together must be able to hold WORDS: with floor division a run asking for
    # 4, 5, 7 or 8 words admitted only 3, 3, 6 or 6 and then blamed an exhausted pool
    cap = max(1, -(-WORDS // 3) + WORDS // 10)

    for w in top_n_list("en", 80000):
        if len(picked) >= WORDS:
            break
        seen_scan += 1
        if len(w) < 3 or not ASCII_WORD.match(w) or w.lower() in EN or w in STOP or w in PROFANITY or w in FORMS:
            continue
        z = zipf_frequency(w, "en")
        if z >= ZIPF_CEILING:          # function-word tier, no clean single sense
            continue
        if z < ZIPF_FLOOR:             # rare words are where the wordnet glosses go wrong most
            continue

        # Quality gate. Wordnet Bahasa lemma lists are unordered and sometimes
        # corrupt, and highly polysemous words translate badly in any case, so:
        #   1. only headwords with few senses,
        #   2. only the primary sense, and only when the headword heads it,
        #   3. Chinese gloss by lemma order (meaningful in omw-cmn),
        #   4. Indonesian gloss by Indonesian corpus frequency (order is not
        #      meaningful in omw-id, so pick the synonym learners will meet).
        senses = en_wn.synsets(w)
        if not senses or len(senses) > 3:
            continue
        syn = senses[0]
        ili = syn.ili if isinstance(syn.ili, str) else (syn.ili.id if syn.ili else None)
        if not ili:
            continue
        lemmas = syn.lemmas()
        if not lemmas or lemmas[0].lower() != w or any(l[:1].isupper() for l in lemmas):
            continue
        if OFFENSIVE.search(syn.definition() or "") or any(OFFENSIVE.search(x.definition() or "") for x in senses[1:]):
            continue

        zh_g = [g.split("+")[0].strip() for x in cmn_wn.synsets(ili=ili) for g in x.lemmas()]
        zh_g = [g for g in dict.fromkeys(zh_g) if clean_zh(g)][:3]
        if not zh_g:
            continue
        id_c = [g for x in idn_wn.synsets(ili=ili) for g in x.lemmas()]
        id_c = [g for g in dict.fromkeys(id_c) if g and not g[:1].isupper() and " " not in g]
        id_c = [g for g in id_c if fits_pos(syn.pos, g) and id_zipf(g) >= MIN_ID_ZIPF and ms_zipf(g) <= id_zipf(g) + MALAY_MARGIN
                and len(idn_wn.synsets(g)) <= MAX_ID_SENSES]
        id_c.sort(key=lambda g: -id_zipf(g))
        # the most frequent surviving synonym, or nothing: when it is already taken
        # by a word the library holds, this headword is a near-synonym of that word,
        # and the next lemma down glossed the batch of 2026-09-14 with junk
        idw = id_c[0] if id_c else None
        if not idw or idw.lower() in ID:
            continue
        lexfile = syn.lexfile() or ""

        # the primary gloss is the pinyin target and must stay unique across the
        # library; a secondary gloss another word already uses is simply dropped
        if zh_g[0] in ZH:
            continue
        zh_g = [zh_g[0]] + [g for g in zh_g[1:] if g not in ZH]
        zh = "；".join(zh_g)

        cat = category_for(lexfile)
        if per_cat[cat] >= cap:
            continue

        row = {
            "en": w,
            "id": idw,
            "zh": zh,
            "category": cat,
            "level": level_for(z),
            "pinyin": toned(zh_g[0]),
        }
        ph = ipa(w)
        if ph:
            row["phonetic"] = f"/{ph}/"
        syl = syllables(idw)
        if syl:
            row["idSyllables"] = syl

        picked.append(row)
        per_cat[cat] += 1
        EN.add(w); ID.add(idw.lower())
        for g in zh_g:
            ZH.add(g)

    print(f"scanned {seen_scan} headwords")
    print(f"new words: {len(picked)}  {per_cat}")
    if not picked:
        # a green run that adds nothing hides an exhausted generator; only a
        # failed job reaches anyone
        print("::error::generator exhausted: no headword in the list passed the filters")
        sys.exit(1)
    if len(picked) < WORDS:
        print(f"::warning::only {len(picked)} of {WORDS} words found; the candidate pool is nearly exhausted")

    out = queue + picked
    os.makedirs(os.path.dirname(QUEUE), exist_ok=True)
    with open(QUEUE, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"queue: {len(queue)} -> {len(out)}")
    print("sample:", ", ".join(f"{r['en']}={r['zh'].split('；')[0]}/{r['id']}" for r in picked[:8]))

if __name__ == "__main__":
    main()
