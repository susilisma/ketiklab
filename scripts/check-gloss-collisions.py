#!/usr/bin/env python3
"""Leading-gloss collisions across the practice libraries.

A practice card shows ONE meaning line and the learner types the headword, so two
cards in the same language may not lead with the same gloss: the learner is shown
"situation" and cannot know whether 情况, 局面 or 事态 is wanted. Only the FIRST
gloss matters — a word repeated further down a line is extra help, not a prompt.

This was adjudicated by hand for every batch, and rows kept slipping through: a
rare word would be sitting on a frequent word's gloss, and the frequent word then
could not be added at all. The check is mechanical, so it lives here.

Collisions are counted per interface language within one headword language, since
that is what a single card shows: for the zh libraries, trans is the English line
and idtrans the Indonesian one; for en and id libraries the same two fields carry
whatever that library's readers are shown. Libraries of different headword
languages never collide with each other — their cards ask for different words.

Usage:
  python3 scripts/check-gloss-collisions.py                  report every collision
  python3 scripts/check-gloss-collisions.py --lang zh        only one headword language
  python3 scripts/check-gloss-collisions.py --check          fail on collisions the
                                                             baseline does not already
                                                             record (what CI runs)
  python3 scripts/check-gloss-collisions.py --update-baseline
  python3 scripts/check-gloss-collisions.py --candidates batch.json
                                                             would these rows be
                                                             blocked?  The gate to run
                                                             before adjudicating a batch.

The baseline exists because the libraries are built from the open wordnets, which
hand out the same lemma to many synsets: thousands of rows arrived with a shared
leading gloss long before this check did. Fixing them all at once would mean
rewriting glosses wholesale, so --check only guards against NEW ones and the
backlog is worked down a batch at a time. Run --update-baseline when a commit
deliberately resolves some, so the count can only fall.

A candidates file is a JSON list of rows, each needing at least a name and one of
trans / idtrans:
  [{"name": "认为", "trans": ["think", "believe"], "idtrans": ["menganggap"]}]
"""
import argparse, json, os, sys
from collections import defaultdict

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DATA = os.path.join(ROOT, "public", "data")
BASELINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gloss-collisions-baseline.json")

# the two fields a card can print as its meaning line; "the word, not a definition",
# so def is not among them — it is never the line the learner answers from alone
FIELDS = ("trans", "idtrans")


def norm(gloss):
    # the comparison the learner makes: case and surrounding space carry no meaning,
    # and a doubled inner space is not a different gloss ("state  of affairs")
    return " ".join(str(gloss or "").split()).lower()


def load_libraries(only_lang=None):
    """Rows grouped by headword language, from the manifest rather than a glob: a
    data file that is not in the manifest is not a library the app ever shows."""
    with open(os.path.join(DATA, "manifest.json"), encoding="utf-8") as fh:
        manifest = json.load(fh)
    by_lang = defaultdict(list)
    for entry in manifest:
        lang = entry.get("lang")
        if not lang or (only_lang and lang != only_lang):
            continue
        path = os.path.join(DATA, entry.get("file") or (entry["id"] + ".json"))
        if not os.path.exists(path):
            print(f"warning: {entry['id']} is in the manifest but {path} is missing", file=sys.stderr)
            continue
        with open(path, encoding="utf-8") as fh:
            for row in json.load(fh):
                by_lang[lang].append((entry["id"], row))
    return by_lang


def leaders(rows, field):
    """gloss -> the headwords that LEAD with it (one entry each, so a row that
    repeats a gloss inside its own line is not counted twice)."""
    table = defaultdict(list)
    for dict_id, row in rows:
        values = row.get(field) or []
        if values:
            table[norm(values[0])].append((row["name"], dict_id))
    return table


def collisions(by_lang):
    out = {}
    for lang, rows in sorted(by_lang.items()):
        per_field = {}
        for field in FIELDS:
            clash = {g: sorted(m) for g, m in leaders(rows, field).items() if len(m) > 1}
            if clash:
                per_field[field] = clash
        if per_field:
            out[lang] = per_field
    return out


def as_baseline(found):
    # headwords only: which library a word sits in changes whenever the frequency
    # list moves, and that is not a new collision
    return {lang: {field: {g: [n for n, _ in m] for g, m in sorted(clash.items())}
                   for field, clash in sorted(fields.items())}
            for lang, fields in sorted(found.items())}


def report(found, by_lang):
    total = 0
    for lang, fields in found.items():
        print(f"\n{'=' * 68}\n{lang}: {len(by_lang[lang])} rows\n{'=' * 68}")
        for field, clash in fields.items():
            print(f"\n  {field}[0]: {len(clash)} colliding glosses")
            for gloss in sorted(clash, key=lambda g: (-len(clash[g]), g)):
                members = ", ".join(f"{n} [{d}]" for n, d in clash[gloss])
                print(f"    {gloss!r}: {members}")
                total += 1
    if not total:
        print("no leading-gloss collisions")
    return total


def check(found, annotate):
    """Fail only on what the baseline does not already record."""
    if not os.path.exists(BASELINE):
        print(f"no baseline at {BASELINE}; run --update-baseline first", file=sys.stderr)
        return 1
    with open(BASELINE, encoding="utf-8") as fh:
        base = json.load(fh)
    current = as_baseline(found)
    new, grown, resolved = [], [], []
    for lang, fields in current.items():
        for field, clash in fields.items():
            known = base.get(lang, {}).get(field, {})
            for gloss, members in clash.items():
                if gloss not in known:
                    new.append((lang, field, gloss, members))
                elif set(members) - set(known[gloss]):
                    grown.append((lang, field, gloss, sorted(set(members) - set(known[gloss])), members))
    for lang, fields in base.items():
        for field, clash in fields.items():
            now = current.get(lang, {}).get(field, {})
            for gloss in clash:
                if gloss not in now:
                    resolved.append((lang, field, gloss))

    for lang, field, gloss, members in new:
        line = f"{lang} {field}[0] {gloss!r} is now led by {', '.join(members)}"
        print(f"::error title=New leading-gloss collision::{line}" if annotate else f"NEW: {line}")
    for lang, field, gloss, added, members in grown:
        line = f"{lang} {field}[0] {gloss!r} gained {', '.join(added)} (now {', '.join(members)})"
        print(f"::error title=Leading-gloss collision grew::{line}" if annotate else f"GREW: {line}")
    if resolved:
        print(f"\n{len(resolved)} collision(s) in the baseline are resolved — "
              f"run --update-baseline to record that:")
        for lang, field, gloss in resolved:
            print(f"  {lang} {field}[0] {gloss!r}")
    if new or grown:
        print(f"\n{len(new)} new and {len(grown)} widened leading-gloss collision(s).")
        print("Give the rarer word a gloss of its own — one of the glosses already on "
              "its line is often free — or leave the frequent word its line.")
        return 1
    print(f"no new leading-gloss collisions ({sum(len(c) for f in current.values() for c in f.values())} "
          f"known, unchanged)")
    return 0


def headword_lang(name, available):
    """Which library language a candidate belongs to.

    Only its own language can block it: a zh card printing "keadaan" asks for 情况
    and an en card printing "keadaan" asks for "condition", so the two never compete.
    Pooling them reported 情况, 真的 and 主要 as blocked by English rows that merely
    share an Indonesian gloss. Han headwords are unambiguous; for a Latin one, pass
    --lang, since en and id headwords look alike.
    """
    if all("㐀" <= c <= "鿿" for c in name):
        return "zh" if "zh" in available else None
    return None


def candidates(path, by_lang, annotate, only_lang=None):
    """Which of these rows could not be added as they stand, and what holds the gloss."""
    with open(path, encoding="utf-8") as fh:
        rows = json.load(fh)
    if isinstance(rows, dict):          # a batch file that wraps its rows
        rows = rows.get("words") or rows.get("rows") or []
    tables = {lang: {f: leaders(rs, f) for f in FIELDS} for lang, rs in by_lang.items()}
    blocked = unknown = 0
    for row in rows:
        if not isinstance(row, dict) or not row.get("name"):
            print(f"skipped (no name): {row!r}", file=sys.stderr)
            continue
        lang = only_lang or headword_lang(row["name"], tables)
        if not lang:
            unknown += 1
            print(f"skipped   {row['name']}: cannot tell which library language this "
                  f"belongs to — pass --lang", file=sys.stderr)
            continue
        hits = []
        for field in FIELDS:
            values = row.get(field) or []
            if not values:
                continue
            # a row already in the libraries does not block itself
            held = [(n, d) for n, d in tables[lang][field].get(norm(values[0]), [])
                    if n != row["name"]]
            if held:
                hits.append(f"{field}[0] {values[0]!r} held by "
                            + ", ".join(f"{n} [{d}]" for n, d in held))
        if hits:
            blocked += 1
            line = f"{row['name']} ({lang}): " + "; ".join(hits)
            print(f"::warning title=Blocked candidate::{line}" if annotate else f"BLOCKED  {line}")
        else:
            print(f"clear     {row['name']} ({lang})")
    tail = f", {unknown} skipped" if unknown else ""
    print(f"\n{blocked} of {len(rows)} candidate rows are blocked on a leading gloss{tail}.")
    return 1 if blocked else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--lang", help="only this headword language (zh, en, id)")
    ap.add_argument("--check", action="store_true", help="fail on collisions not in the baseline")
    ap.add_argument("--update-baseline", action="store_true")
    ap.add_argument("--candidates", metavar="FILE", help="rows to test before adding them")
    ap.add_argument("--annotate", action="store_true", help="emit GitHub Actions annotations")
    args = ap.parse_args()

    by_lang = load_libraries(args.lang)
    if not by_lang:
        print("no libraries loaded", file=sys.stderr)
        return 1
    found = collisions(by_lang)

    if args.candidates:
        return candidates(args.candidates, by_lang, args.annotate, args.lang)
    if args.update_baseline:
        if args.lang:
            print("--update-baseline rewrites the whole file; drop --lang", file=sys.stderr)
            return 2
        with open(BASELINE, "w", encoding="utf-8") as fh:
            json.dump(as_baseline(found), fh, ensure_ascii=False, indent=1, sort_keys=True)
            fh.write("\n")
        n = sum(len(c) for f in as_baseline(found).values() for c in f.values())
        print(f"baseline written: {n} collisions over {sum(len(r) for r in by_lang.values())} rows")
        return 0
    if args.check:
        return check(found, args.annotate)
    report(found, by_lang)
    return 0


if __name__ == "__main__":
    sys.exit(main())
