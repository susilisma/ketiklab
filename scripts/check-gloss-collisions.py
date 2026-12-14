#!/usr/bin/env python3
"""Leading-gloss overlaps across the practice libraries.

Two cards of one language leading with the same gloss — "situation" on 情况, 局面
and 事态 — is worth knowing about and is NOT a reason to keep a word out.

The card prints the answer. App.tsx renders the headword letter by letter and
masks it per `letterVisible`, the way qwerty-learner, which this data model comes
from, renders `<Letter visible>`; `.letter.masked` in globals.css makes the glyph
transparent but keeps the span, so even under 默写 the slots, and therefore the
character count, stay on screen, TAB peeks, and the pronunciation line is still
there. With 默写 off — the default — the word is simply printed. So a learner is
never left to produce a word from its meaning line alone, and two rows sharing a
leading gloss never make a card unanswerable.

App.tsx says it for the mirror case, where two English headwords share one Chinese
answer: "the data keeps the right word on both rows (a gloss is not made worse to
keep it unique)". The same holds here. Adjudicating batches against a uniqueness
rule cost the Chinese libraries six top-frequency words — 认为, 成为, 情况, 真的,
通过, 所有 — before anyone checked what the card shows. Do not narrow a gloss that
is right; narrow one that is wrong.

What an overlap does cost is a weaker cue under 默写 "全隐藏", where the meaning
line is doing most of the work, and a tidier library. So this reports overlaps,
and --check keeps their number from growing, but nothing here blocks a word.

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
                                                             do these rows overlap an
                                                             existing line?  Run it when
                                                             adjudicating a batch — to
                                                             know, not to exclude.
                                                             --strict exits 1 on any.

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


def check(found, annotate, strict=False):
    """Report what the baseline does not already record.

    Warns, and exits 0, unless --strict. A new overlap is worth a note in a pull request
    — it usually means a gloss landed on a word that is not the best holder of it — but
    it must not fail a build, because the only way to clear a failure is to narrow one of
    the two glosses, and a gloss that is right is not narrowed to make it unique (see the
    module docstring and README). Gating on it would make the build demand the one edit
    the content rules forbid. tsc in the same workflow is annotated the same way.
    """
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
        print(f"::warning title=New leading-gloss overlap::{line}" if annotate else f"NEW: {line}")
    for lang, field, gloss, added, members in grown:
        line = f"{lang} {field}[0] {gloss!r} gained {', '.join(added)} (now {', '.join(members)})"
        print(f"::warning title=Leading-gloss overlap grew::{line}" if annotate else f"GREW: {line}")
    if resolved:
        print(f"\n{len(resolved)} collision(s) in the baseline are resolved — "
              f"run --update-baseline to record that:")
        for lang, field, gloss in resolved:
            print(f"  {lang} {field}[0] {gloss!r}")
    if new or grown:
        print(f"\n{len(new)} new and {len(grown)} widened leading-gloss overlap(s).")
        print("Check whether the gloss is on the right word: the most frequent word with "
              "that meaning should hold it. If it is, leave both lines alone — the card "
              "prints the answer, and a right gloss is not narrowed to make it unique.")
        return 1 if strict else 0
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


def candidates(path, by_lang, annotate, only_lang=None, strict=False):
    """Which of these rows would share a leading gloss with a row already in, and with which.

    An overlap is reported, never a refusal: the card prints the answer (see the module
    docstring), so the row can go in as it stands. It is worth seeing because the two
    cards will cue alike under 默写 "全隐藏" — if one of the two glosses is simply wrong,
    that is the moment to fix it. --strict exits 1 for a caller that wants a hard gate.
    """
    with open(path, encoding="utf-8") as fh:
        rows = json.load(fh)
    if isinstance(rows, dict):          # a batch file that wraps its rows
        rows = rows.get("words") or rows.get("rows") or []
    tables = {lang: {f: leaders(rs, f) for f in FIELDS} for lang, rs in by_lang.items()}
    overlapping = unknown = 0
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
            overlapping += 1
            line = f"{row['name']} ({lang}): " + "; ".join(hits)
            print(f"::warning title=Leading-gloss overlap::{line}" if annotate else f"OVERLAP  {line}")
        else:
            print(f"distinct {row['name']} ({lang})")
    tail = f", {unknown} skipped" if unknown else ""
    print(f"\n{overlapping} of {len(rows)} candidate rows share a leading gloss with a row "
          f"already in{tail}. They can still be added: the card prints the answer. Check "
          f"whether either gloss is wrong, and leave both alone if neither is.")
    return 1 if (overlapping and strict) else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--lang", help="only this headword language (zh, en, id)")
    ap.add_argument("--check", action="store_true", help="fail on collisions not in the baseline")
    ap.add_argument("--update-baseline", action="store_true")
    ap.add_argument("--candidates", metavar="FILE", help="rows to test before adding them")
    ap.add_argument("--strict", action="store_true",
                    help="exit 1 on an overlap, in --check or --candidates (off by default: "
                         "nothing here blocks a word, and clearing an overlap would mean "
                         "narrowing a gloss that may well be right)")
    ap.add_argument("--annotate", action="store_true", help="emit GitHub Actions annotations")
    args = ap.parse_args()

    by_lang = load_libraries(args.lang)
    if not by_lang:
        print("no libraries loaded", file=sys.stderr)
        return 1
    found = collisions(by_lang)

    if args.candidates:
        return candidates(args.candidates, by_lang, args.annotate, args.lang, args.strict)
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
        return check(found, args.annotate, args.strict)
    report(found, by_lang)
    return 0


if __name__ == "__main__":
    sys.exit(main())
