#!/usr/bin/env python3
"""English on the site is American only (the owner's rule of 2026-12-21).

Fails when a British spelling of scripts/british-forms.json stands in English a learner reads or
types: a headword, definition or gloss of a dictionary, a topic word or its example, the site's own
translation of a reading, a list's name. The readings themselves keep their authors' spelling.

Fails too when a rename table no longer matches the data. The app reads a list or words.json from
before a rename under the current headwords (currentRows in src/App.tsx), and moves the learner's
progress to them, so an old headword may not be a word again and its current one has to be there:
  src/en-dict-renames.json, src/id-renames.json    dictionary headwords
  src/en-renames.json                              English headwords of topic words

Usage: python3 scripts/check-us-spelling.py [--annotate]
"""
import json
import os
import sys

from us_spelling import FORMS, WORD

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


def load(path):
    with open(os.path.join(ROOT, path), encoding="utf-8") as fh:
        return json.load(fh)


def texts(data):
    """(where, English text) for everything the check covers."""
    for info in load("public/data/manifest.json"):
        yield f"manifest.json {info['id']}", f"{info.get('name_en') or ''} {info.get('description_en') or ''}"
    for list_id, (lang, rows) in data.items():
        for row in rows:
            where = f"{list_id} {row['name']}"
            if lang == "en":
                yield where + " headword", row["name"]
            yield where + " def", row.get("def") or ""
            for gloss in row.get("trans") or []:
                yield where + " trans", gloss
    for word in load("public/data/words.json"):
        yield f"words.json {word['en']}", word["en"]
        yield f"words.json {word['en']} example", (word.get("examples") or {}).get("en") or ""
    for piece in load("public/data/readings.json"):
        for line in (piece.get("trans") or {}).get("en") or []:
            yield f"readings.json {piece['id']} translation", line


def main():
    data = {i["id"]: (i["lang"], load("public/data/" + i["file"])) for i in load("public/data/manifest.json")}
    found = [f"{where}: {token} is {FORMS[token.lower()]} in American English"
             for where, text in texts(data) for token in WORD.findall(text) if token.lower() in FORMS]

    heads = {lang: {row["name"] for l, rows in data.values() if l == lang for row in rows} for lang in ("en", "id")}
    topics = {word["en"] for word in load("public/data/words.json")}
    for table, names in (("src/en-dict-renames.json", heads["en"]), ("src/id-renames.json", heads["id"]),
                         ("src/en-renames.json", topics)):
        for old, new in load(table).items():
            if old in names:
                found.append(f"{table}: {old} was renamed to {new} and is a headword again")
            if new not in names:
                found.append(f"{table}: {old} was renamed to {new}, which is no headword")

    for line in found:
        print(line)
    if found:
        print(f"{len(found)} problem(s)")
        if "--annotate" in sys.argv:
            shown = found[:40] + ([f"... {len(found) - 40} more in the log"] if len(found) > 40 else [])
            body = "\n".join(shown).replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
            print(f"::error title=American English only::{body}")
        return 1
    print(f"no British spelling ({len(FORMS)} forms looked for), and the rename tables match the data")
    return 0


if __name__ == "__main__":
    sys.exit(main())
