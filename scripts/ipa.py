#!/usr/bin/env python3
"""American pronunciation in IPA, the way a learner's dictionary prints it, from CMUdict.

  love      /lʌv/             a stressed AH is ʌ, an unstressed one ə
  number    /ˈnʌmbɚ/          an unstressed ER is ɚ, a stressed one ɝ (bird /bɝd/)
  cashew    /ˈkæʃu/           the stress mark stands before the syllable, not before its vowel
  bedroom   /ˈbɛdˌrum/        a compound is cut where its words meet (not /ˈbɛˌdrum/)
  math      /mæθ/             a word of one syllable carries no mark

CMUdict marks more secondary stress than any dictionary prints (important ˌɪmˈpɔrtənt, company
ˈkʌmpəˌni) and spells one weak ending in two ways (located -təd, rotated -tɪd); _tidy() settles both.
What the source lacks, or has wrong, is in ipa-fixes.json, and that file goes before the source.

  python3 scripts/ipa.py straightforward "gas station"    print the transcription of these words
  python3 scripts/ipa.py --fill                           write it into every English row and topic word

A word that prints "?" is in neither: give its reading in ipa-fixes.json, never in a list, because a
rebuild writes the lists from here. scripts/check-ipa.py checks the result (standard library only).
"""
import json
import os
import re
import sys

import cmudict
from wordfreq import zipf_frequency

CMU = cmudict.dict()
_FIXES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ipa-fixes.json")
FIXES = json.load(open(_FIXES, encoding="utf-8")) if os.path.exists(_FIXES) else {}
VOWELS = {"AA": "ɑ", "AE": "æ", "AH": "ə", "AO": "ɔ", "AW": "aʊ", "AY": "aɪ", "EH": "ɛ", "ER": "ɚ", "EY": "eɪ", "IH": "ɪ",
          "IY": "i", "OW": "oʊ", "OY": "ɔɪ", "UH": "ʊ", "UW": "u"}
STRESSED = {**VOWELS, "AH": "ʌ", "ER": "ɝ"}
CONSONANTS = {"B": "b", "CH": "tʃ", "D": "d", "DH": "ð", "F": "f", "G": "ɡ", "HH": "h", "JH": "dʒ", "K": "k", "L": "l",
              "M": "m", "N": "n", "NG": "ŋ", "P": "p", "R": "r", "S": "s", "SH": "ʃ", "T": "t", "TH": "θ", "V": "v", "W": "w",
              "Y": "j", "Z": "z", "ZH": "ʒ"}
# consonants that can begin an English syllable together; a single one always can, but NG never
ONSETS = {tuple(o.split()) for o in (
    "P L,P R,P Y,B L,B R,B Y,T R,T W,D R,D W,K L,K R,K W,K Y,G L,G R,G W,F L,F R,F Y,TH R,TH W,SH R,V Y,M Y,HH Y,HH W,"
    "S P,S T,S K,S M,S N,S L,S W,S P L,S P R,S P Y,S T R,S K R,S K W,S K L,S K Y").split(",")}
# in their letters or sounds these look like two words that meet, and are not said that way
NOT_COMPOUND = set("""another assassinate carbonate estrange estranged mistake mistaken mustang portray rampage sublime suburban textile
transact transaction unless until upon wardrobe within without""".split())
NOT_A_PART = {"dis", "trans", "ate", "ing"}
FULL = {"AA", "AE", "AO", "AW", "AY", "EH", "EY", "OY"}
# endings whose weak vowel the source writes now ə, now ɪ: letters, sounds there, sounds here
ENDINGS = [(e + s, " ".join([w, z][:1 + bool(z)]), " ".join([n, z][:1 + bool(z)])) for s, z in (("", ""), ("s", "S")) for e, w, n in (
    ("ist", "AH0 S T", "IH0 S T"), ("ic", "AH0 K", "IH0 K"))] + [
    ("ness", "N IH0 S", "N AH0 S"), ("less", "L IH0 S", "L AH0 S"), ("ical", "AH0 K AH0 L", "IH0 K AH0 L"), ("ive", "AH0 V", "IH0 V"),
    ("age", "AH0 JH", "IH0 JH"), ("ege", "AH0 JH", "IH0 JH"), ("edge", "AH0 JH", "IH0 JH"), ("ent", "IH0 N T", "AH0 N T"), ("ice", "AH0 S", "IH0 S"), ("sis", "S AH0 S", "S IH0 S"), ("ify", "IH0 F AY2", "AH0 F AY2"), ("ity", "IH0 T IY0", "AH0 T IY0"),
    ("ism", "IH0 Z AH0 M", "IH2 Z AH0 M"), ("isms", "IH0 Z AH0 M Z", "IH2 Z AH0 M Z")]
# re- "again" and pre- "before" keep their full vowel (repay /riˈpeɪ/); in any other word the first syllable
# is weak (review /rɪˈvju/, prepare /prɪˈpɛr/), and the source spells it both ways
FULL_PREFIX = set("""debug decode defrost dehydrate prepaid prepay prepayment preseason rebuild rebuilding rebuilt recapture recharge recycle
recycled recycling redesign refill refilling rejoin reload relocate relocated relocation rename renaming reopen repaid repay
repayment replay reprint reproduce reschedule reset resettle reshape restart restock restructure restructuring retake rethink reuse
reused rewrite rewritten""".split())


def _part(w):
    """How common a word is that may be half of a compound; 0 for what is no word."""
    z = zipf_frequency(w, "en")
    return z if z >= (3.0 if len(w) > 3 else 3.5) and w not in NOT_A_PART and (len(w) > 2 or w in ("up", "in", "on", "un", "be")) else 0


def _bare(phones):
    return [p.rstrip("0123") for p in phones]


def _seam(word, phones):
    """Where the two words of a compound meet in its sounds (bed|room, un|able), or None. Of two
    readings the one with the commoner halves counts: lip|stick, not lips|tick."""
    if word in NOT_COMPOUND:
        return None
    plain, best = _bare(phones), (0, None)
    cuts = [(word[:i], word[i:]) for i in range(2, len(word) - 1)]
    if word.count("-") == 1:
        cuts = [tuple(word.split("-"))]
    for a_word, b_word in cuts:
        common = min(_part(a_word), _part(b_word)) if "-" not in word else 1
        if common > best[0]:
            for a in CMU.get(a_word, ()):
                if any(_bare(a) + _bare(b) == plain for b in CMU.get(b_word, ())):
                    best = (common, len(a))
                    break
    return best[1]


def _tidy(word, phones, seam):
    """The phones with the stresses and weak vowels a dictionary prints."""
    p = list(phones)
    for i in range(len(p) - 1):                                            # hear /hɪr/, poor /pʊr/, tuition /tuˈɪʃən/: the source has both ways
        if p[i] in ("IY1", "IY2", "UW1", "UW2") and p[i + 1] == "R" and not (i + 2 < len(p) and p[i + 2][-1] in "12"):
            p[i] = ("IH" if p[i][0] == "I" else "UH") + p[i][-1]
        elif p[i] in ("T", "D") and p[i + 1] == "Y" and p[i + 2][:2] in ("UW", "UH"):
            p[i + 1] = ""
        elif p[i] == "AH0" and p[i + 1] == "W" and i and p[i - 1] in ("CH", "JH", "SH", "ZH", "Y"):
            p[i:i + 2] = "UW0", ""                                         # usual /ˈjuʒuəl/ as unusual, fluctuate /ˈflʌktʃuˌeɪt/
    p = [x for x in p if x]
    at = [i for i, x in enumerate(p) if x[-1].isdigit()]
    first = next((i for i in at if p[i].endswith("1")), None)
    if first is None:                                                      # a function word the source leaves unstressed
        full = next((i for i in at if p[i].endswith("2")), at[0] if len(at) == 1 else None)
        if full is None:
            return p
        first, p[full] = full, p[full][:-1] + "1"
    weak = lambda i: p.__setitem__(i, p[i][:-1] + "0")
    for i in at:
        if i != first and p[i].endswith("1"):
            p[i] = p[i][:-1] + "2"
    last = len(p) - 1
    whole = seam is None
    for i in at:
        if not p[i].endswith("2"):
            continue
        v, after = p[i][:-1], p[i + 1] if i < last else ""
        if i == last and (v == "AH" or whole and v in ("OW", "UW") or v == "IY" and word.endswith(("y", "i")) and not word.endswith("ey")):
            weak(i)                                                        # company, photo, statue, papa
        elif v in ("IY", "UW") and after[-1:].isdigit() or v == "ER" and after[-1:].isdigit() or v == "AH" and after == "W":
            weak(i)                                                        # serial, unusual, liberal, homosexual
        elif v == "IH" and i == last - 1 and p[last] == "NG" and word.endswith("ing") and any(_part(b) for b in _bases(word)):
            weak(i)                                                        # modeling, not offspring
    k = at.index(first)
    full = k > 1 and p[at[0]] in ("IH0", "IY0", "AH0") and p[at[k - 1]][:2] not in ("AH", "IH")   # electronic /ɪˌlɛkˈtrɑnɪk/
    if k and p[at[k - 1]].endswith("2") and not full and "-" not in word and not word.startswith(("north", "south")):
        weak(at[k - 1])                                                    # important, review
    for a, b in zip(at, at[1:]):
        if b < first and p[a].endswith("2") and p[b].endswith("2"):
            weak(a)                                                        # investigation
    if k == 1 and p[at[0]] in ("IY0", "AH0") and not p[at[0] + 1][-1].isdigit() and word not in FULL_PREFIX and word.startswith(("re", "pre", "de", "be", "e")):
        p[at[0]] = "IH0"                                                   # review, prepare, reform
    if len(at) > 2 and word.endswith("ity") and p[-3:] == ["IH0", "T", "IY0"]:
        p[-3] = "AH0"                                                      # identity, as ability
    if word[:2] in ("un", "up") and word not in NOT_COMPOUND and p[0] == "AH0" and p[1] in ("N", "P"):
        p[0] = "AH3"                                                       # un- and up- keep their full vowel: unable /ʌnˈeɪbəl/
    if word[:2] in ("ex", "en", "em") and p[0] == "EH0" and at[1] == first:
        p[0] = "IH0"                                                       # extreme, enjoy
    if len(p) > 2 and p[-2] == "AH0" and not p[-3][-1].isdigit():
        if (p[-1] == "D" and (word.endswith("id") or word.endswith("ed") and p[-3] in ("T", "D"))
                or p[-1] == "Z" and word.endswith("es") and p[-3] in ("S", "Z", "SH", "ZH", "CH", "JH")
                or p[-1] == "T" and word.endswith(("it", "et")) or p[-1] == "JH" and word.endswith("age")):
            p[-2] = "IH0"                                                  # located, boxes, limit, market, language
    for end, was, now in ENDINGS:                                          # one weak ending, one spelling
        was, now = was.split(), now.split()
        if word.endswith(end) and p[-len(was):] == was:
            p[-len(was):] = now
    tail = 3 if p[-1] in ("Z", "D") else 2
    if re.search("[^ao]in(e|es|ed|s)?$", word) and word.rstrip("s") not in ("basin", "cousin", "raisin") and p[-tail:][:2] == ["AH0", "N"]:
        p[-tail] = "IH0"                                                   # engine, margin, ruined
    for n, i in enumerate(at[2:], 2):
        if p[i] == "EY0" and p[i + 1:i + 2] == ["T"] and p[at[n - 1]].endswith("0") and re.search("at(e|es|ed|ing|or|ors|ive)$", word):
            p[i] = "EY2"                                                   # violate, validated, decorator
    for i in at[k + 1:]:
        if p[i][-1] == "0" and p[i][:-1] in FULL:
            p[i] = p[i][:-1] + "2"                                         # context /ˈkɑnˌtɛkst/, as contest: a full vowel after the main stress has the second one
    if k >= 2 and all(p[i][-1] in "03" for i in at[:k]):
        p[at[0]] = p[at[0]][:-1] + "2"                                     # two or more syllables before the stress: the first has the second one
    return p


def _bases(word):
    b = word[:-3]
    return [b, b + "e"] + ([b[:-1]] if len(b) > 2 and b[-1] == b[-2] else [])


def spell(phones, word=""):
    """The IPA of a list of CMUdict phones."""
    seam = _seam(word, phones) if word else None
    phones = _tidy(word, phones, seam)
    for i in range(len(phones) - 1, 0, -1):                                # arena /əˈrinə/, temporary /ˈtɛmpəˌrɛri/, but counter|act
        if phones[i - 1] == "ER0" and phones[i][-1] in "12" and seam != i:
            phones[i - 1:i] = ["AH0", "R"]
            seam = seam + 1 if seam is not None and seam > i else seam
    at = [i for i, p in enumerate(phones) if p[-1].isdigit()]              # the vowels
    marks = {}
    for k, i in enumerate(at):
        if len(at) < 2 or phones[i][-1] not in "12":
            continue
        start, floor = i, at[k - 1] + 1 if k else 0
        if not k:
            start = 0                                                       # whatever begins the word begins its first syllable
        elif seam is not None and floor <= seam <= i:
            start = seam
        else:
            while start > floor and phones[start - 1] != "NG" and (start == i or tuple(phones[start - 1:i]) in ONSETS):
                start -= 1
        marks[start] = "ˈ" if phones[i][-1] == "1" else "ˌ"
    out = []
    for i, p in enumerate(phones):
        out.append(marks.get(i, ""))
        base = p.rstrip("0123")
        out.append(CONSONANTS[base] if base in CONSONANTS else (VOWELS if p.endswith("0") else STRESSED)[base])
    return "".join(out)


# the words a phrase leaves weak
WEAK = {"a": "ə", "an": "ən", "the": "ðə", "of": "əv", "to": "tə", "and": "ənd", "for": "fɚ", "at": "ət", "from": "frəm", "or": "ɚ",
        "as": "əz", "but": "bət", "can": "kən", "than": "ðən"}


def ipa(word):
    """The transcription of a headword or a phrase, or "" where neither the source nor ipa-fixes.json has it."""
    if word in FIXES:
        return FIXES[word]
    if " " in word:
        parts = word.split()
        out = [WEAK[w] if w in WEAK and i < len(parts) - 1 else ipa(w) for i, w in enumerate(parts)]
        return " ".join(out) if all(out) else ""
    w = word.lower().replace("’", "'")
    if w in CMU:
        return spell(CMU[w][0], w)
    halves = [h for h in re.split("-", w) if h]
    if len(halves) == 2 and all(h in CMU for h in halves):
        a, b = CMU[halves[0]][0], CMU[halves[1]][0]
        return spell(a + [x.replace("1", "2") for x in b], w)
    return ""


ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
LISTS = ("en-core", "en-plus", "en-upper", "en-academic", "en-business", "en-toefl")
TRAILING_GLOSS = re.compile(r"\s*\([^)]*\)\s*$")                            # full (after eating): the bracket is not said


def fill():
    """Write usphone in the English lists and phonetic in the topic words; returns the words without a reading."""
    missing = []
    for path in [f"public/data/{k}.json" for k in LISTS] + ["public/data/words.json"]:
        full = os.path.join(ROOT, path)
        with open(full, encoding="utf-8") as fh:
            text = fh.read()
        rows, topic = json.loads(text), path.endswith("words.json")
        for row in rows:
            word = TRAILING_GLOSS.sub("", row["en"]) if topic else row["name"]
            said = ipa(word)
            if not said:
                missing.append(word)
            elif topic:
                row["phonetic"] = f"/{said}/"
            else:
                row["usphone"] = said
        new = json.dumps(rows, ensure_ascii=False, separators=(",", ":"))
        if new != text:
            with open(full, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(new)
            print(path, "updated")
    return missing


if __name__ == "__main__":
    if sys.argv[1:] == ["--fill"]:
        left = fill()
        print("no reading for:", ", ".join(left) if left else "none")
        sys.exit(1 if left else 0)
    for w in sys.argv[1:]:
        print(w, "/" + ipa(w) + "/" if ipa(w) else "?")
