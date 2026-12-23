#!/usr/bin/env python3
"""English on the site is American only (the owner's rule of 2026-12-21).

Fails when a British spelling of scripts/british-forms.json stands in English a learner reads or
types: a headword, definition or gloss of a dictionary, a topic word or its example, the site's own
translation of a reading, a list's name. The readings themselves keep their authors' spelling. What
waits in queue/ is read too: the hourly job puts it on the site without another check.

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

from us_spelling import FORMS, british

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


def load(path):
    with open(os.path.join(ROOT, path), encoding="utf-8") as fh:
        return json.load(fh)


def texts(data):
    """(where, English text) for everything the check covers."""
    for info in load("public/data/manifest.json"):
        yield f"manifest.json {info['id']}", f"{info.get('name_en') or ''}. {info.get('description_en') or ''}"
    waiting = [("zh-candidates.json", "zh", load("queue/zh-candidates.json"))]
    for list_id, lang, rows in [(k, lang, rows) for k, (lang, rows) in data.items()] + waiting:
        for row in rows:
            where = f"{list_id} {row['name']}"
            if lang == "en":
                yield where + " headword", row["name"]
            yield where + " def", row.get("def") or ""
            for gloss in (row.get("trans") or []) + (row.get("entrans") or []):
                yield where + " gloss", gloss
    for path in ("public/data/words.json", "queue/words.json"):
        for word in load(path):
            # a queued word may be a plain list: English, Indonesian, Chinese, category, level
            en, example = (word[0], "") if isinstance(word, list) else (word["en"], (word.get("examples") or {}).get("en") or "")
            yield f"{path} {en}", en
            yield f"{path} {en} example", example
    for path in ("public/data/readings.json", "queue/readings.json"):
        for piece in load(path):
            for line in (piece.get("trans") or {}).get("en") or []:
                yield f"{path} {piece.get('id') or piece.get('title')} translation", line


def main():
    data = {i["id"]: (i["lang"], load("public/data/" + i["file"])) for i in load("public/data/manifest.json")}
    found = [f"{where}: {token} is {us} in American English" for where, text in texts(data) for token, us in british(text)]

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
