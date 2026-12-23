#!/usr/bin/env python3
"""Every English word on the site carries an American transcription in one notation. Standard library only.

  python3 scripts/check-ipa.py [--annotate]     the six English lists and the topic words

A row fails when it has no transcription, when the transcription uses a sign outside the notation, when a
word of two or more syllables has not exactly one main stress (a word of one syllable takes no mark), when a
stress mark stands anywhere but before a syllable, or when two lists give one headword two readings. The
notation is described in scripts/ipa.py; a reading the source has wrong is put right in scripts/ipa-fixes.json,
never in a list: a rebuild writes the lists from there.
"""
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
LISTS = ("en-core", "en-plus", "en-upper", "en-academic", "en-business", "en-toefl")
VOWELS = "aʊ aɪ eɪ oʊ ɔɪ ɑ æ ʌ ə ɔ ɛ ɝ ɚ ɪ i ʊ u".split()
CONSONANTS = "tʃ dʒ b d ð f ɡ h k l m n ŋ p r s ʃ t θ v w j z ʒ".split()
SOUND = re.compile("ɔ(?=ɪŋ)|" + "|".join(sorted(VOWELS + CONSONANTS, key=len, reverse=True)))     # drawing /ˈdrɔɪŋ/ has two vowels
VOWEL_SIGNS = "aeiouæɑɔəɛɝɚɪʊʌ"


def problems(text):
    out = []
    for w in text.split(" "):
        body = re.sub("[ˈˌ]", "", w)
        rest = SOUND.sub("", body)
        if not body or rest:
            out.append(f"unknown sign {rest!r} in {w!r}")
            continue
        syllables, main = sum(s in VOWELS for s in SOUND.findall(body)), w.count("ˈ")
        if not syllables:
            out.append(f"no vowel in {w}")
        elif syllables == 1 and (main or "ˌ" in w):
            out.append(f"a word of one syllable takes no mark: {w}")
        elif syllables > 1 and main != 1:
            out.append(f"{main} main stresses in {w}")
        if re.search(rf"[ˈˌ](?:ŋ|[^{VOWEL_SIGNS}ˈˌ]*(?:[ˈˌ]|$))", w):
            out.append(f"a stress mark where no syllable begins in {w}")
        if re.match(rf"[^{VOWEL_SIGNS}ˈˌ]+[ˈˌ]", w):
            out.append(f"the mark belongs before the consonants of its syllable in {w}")
    return out


def main():
    bad, seen, rows = [], {}, 0
    def look(where, word, text):
        nonlocal rows
        rows += 1
        if not text:
            bad.append(f"{where}: {word} has no transcription")
            return
        bad.extend(f"{where}: {word} /{text}/: {p}" for p in problems(text))
        first = seen.setdefault(word, (where, text))
        if first[1] != text:
            bad.append(f"{word} is /{first[1]}/ in {first[0]} and /{text}/ in {where}")
    for k in LISTS:
        for r in json.load(open(os.path.join(ROOT, "public/data", k + ".json"), encoding="utf-8")):
            look(k, r["name"], r.get("usphone"))
    for w in json.load(open(os.path.join(ROOT, "public/data/words.json"), encoding="utf-8")):
        text = w.get("phonetic") or ""
        if text and not re.fullmatch(r"/[^/]+/", text):
            bad.append(f"words: {w['en']} {text!r}: a topic word's transcription stands between slashes")
        look("words", re.sub(r"\s*\([^)]*\)\s*$", "", w["en"]), text.strip("/"))
    for k, pins in json.load(open(os.path.join(ROOT, "scripts/en-gloss-fixes.json"), encoding="utf-8")).items():
        if isinstance(pins, dict):
            bad += [f"en-gloss-fixes.json, {k}: {w} pins a transcription; it belongs in ipa-fixes.json" for w, pin in pins.items() if "usphone" in pin]
    shown = bad[:40] + ([f"... {len(bad) - 40} more"] if len(bad) > 40 else [])
    for line in shown:
        print(line)
    if bad and "--annotate" in sys.argv:
        body = "\n".join(shown).replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
        print(f"::error title=English transcriptions::{body}")
    print(f"{rows} rows, {len(bad)} problem(s)")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
