#!/usr/bin/env python3
"""Leading-gloss collisions across the practice libraries.

A Chinese card shows one meaning line (the English line or the Indonesian one: the
meaning language the learner picked, by default the interface language, or the
browser's when the interface is Chinese too) and the learner types the Chinese word. Two
cards leading with the same gloss ask for two different answers to one prompt,
so the owner's rule for the Chinese libraries is that two cards may not share a
leading gloss. When a rarer word holds the gloss of a commoner one, the rarer
word gets a narrower gloss that is still right (事态 "state of affairs", so that
情况 can lead with "situation"); a gloss is never made wrong to be unique.

The libraries came out of the open wordnets with thousands of shared leads, and
those are worked down a batch at a time. What must not happen is a change that
adds one. So --check compares the libraries with the libraries at the merge base
of this branch and main, and reports only the overlaps the branch itself adds or
widens; an overlap main already had stays quiet until someone resolves it.

Collisions are counted per meaning line within one headword language, since
that is what a single card shows: for the zh libraries, trans is the English line
and idtrans the Indonesian one; for en libraries they are the Chinese and the
Indonesian line, and for the Indonesian library trans is the Chinese line and
entrans the English one. Libraries of different headword
languages never collide with each other: their cards ask for different words. A
headword listed in two libraries of one language is one word, not two cards that
collide.

Usage:
  python3 scripts/check-gloss-collisions.py                  report every collision
  python3 scripts/check-gloss-collisions.py --lang zh        only one headword language
  python3 scripts/check-gloss-collisions.py --check          what this branch adds, against
                                                             the merge base with origin/main
  python3 scripts/check-gloss-collisions.py --check --base-ref <commit>
                                                             ... against another commit
  python3 scripts/check-gloss-collisions.py --candidates batch.json
                                                             would these rows share a lead
                                                             with a row already in, or with
                                                             each other?

--check and --candidates print what they find and exit 0; with --strict they exit 1 when
they find something. CI runs --check --annotate --strict on the zh libraries (an overlap
a branch adds to the Chinese cards fails the build check) and without --strict on the
others, where it only annotates the commit. --annotate puts every overlap of a run in one
annotation, and in the step summary: the runner shows ten annotations of a kind per step.

A candidates file is a JSON list of rows, each needing at least a name and one of
trans / idtrans. A row named like a row already in stands for it, as an edit would:
  [{"name": "认为", "trans": ["think", "believe"], "idtrans": ["menganggap"]}]
"""
import argparse, json, os, subprocess, sys
from collections import defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
DATA = os.path.join(ROOT, "public", "data")

# the fields a card can print as its meaning line; "the word, not a definition",
# so def is not among them: it is never the line the learner answers from
FIELDS = ("trans", "idtrans", "entrans")

ADVICE = ("The commoner word keeps the plain gloss; give the rarer one a narrower gloss that "
          "is still right, or choose another right gloss for the new row. Never make a "
          "gloss wrong to make it unique.")


def norm(gloss):
    # the comparison the learner makes: case and surrounding space carry no meaning,
    # and a doubled inner space is not a different gloss ("state  of affairs")
    return " ".join(str(gloss or "").split()).lower()


def _libraries(manifest, read, only_lang):
    by_lang = defaultdict(list)
    for entry in manifest:
        lang = entry.get("lang")
        if not lang or (only_lang and lang != only_lang):
            continue
        rows = read(entry.get("file") or (entry["id"] + ".json"))
        if rows is None:
            print(f"warning: {entry['id']} is in the manifest but its file is missing", file=sys.stderr)
            continue
        for row in rows:
            by_lang[lang].append((entry["id"], row))
    return by_lang


def load_libraries(only_lang=None):
    """Rows grouped by headword language, from the manifest rather than a glob: a
    data file that is not in the manifest is not a library the app ever shows."""
    def read(name):
        path = os.path.join(DATA, name)
        if not os.path.exists(path):
            return None
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    with open(os.path.join(DATA, "manifest.json"), encoding="utf-8") as fh:
        return _libraries(json.load(fh), read, only_lang)


def git(*args):
    out = subprocess.run(["git", "-C", ROOT, *args], capture_output=True)
    return out.stdout.decode("utf-8") if out.returncode == 0 else None


def load_libraries_at(ref, only_lang=None):
    """The same, as the libraries stood at a commit."""
    text = git("show", f"{ref}:public/data/manifest.json")
    if text is None:
        return None
    def read(name):
        blob = git("show", f"{ref}:public/data/{name}")
        return None if blob is None else json.loads(blob)
    return _libraries(json.loads(text), read, only_lang)


def leaders(rows, field):
    """gloss -> the headwords that LEAD with it, each once: a row that repeats a gloss
    inside its own line is not counted twice, and neither is a word listed in two
    libraries of one language (en-toefl and en-plus share hundreds of headwords)."""
    table = defaultdict(dict)
    for dict_id, row in rows:
        values = row.get(field) or []
        if values:
            table[norm(values[0])].setdefault(row["name"], dict_id)
    return {g: sorted(m.items()) for g, m in table.items()}


def collisions(by_lang):
    out = {}
    for lang, rows in sorted(by_lang.items()):
        per_field = {}
        for field in FIELDS:
            clash = {g: m for g, m in leaders(rows, field).items() if len(m) > 1}
            if clash:
                per_field[field] = clash
        if per_field:
            out[lang] = per_field
    return out


def names(found):
    return {lang: {field: {g: {n for n, _ in m} for g, m in clash.items()}
                   for field, clash in fields.items()}
            for lang, fields in found.items()}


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


def annotation(level, title, text):
    """One workflow command; % and line breaks are escaped so a long list stays one message."""
    body = text.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
    return f"::{level} title={title}::{body}"


def step_summary(markdown):
    """Append to the run's summary page when there is one (GitHub Actions sets the path)."""
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a", encoding="utf-8") as fh:
            fh.write(markdown + "\n")


def check(found, base_found, base_label, annotate, strict=False):
    """Report the overlaps the libraries have and the base did not: a new shared lead, or a
    word joining one. Exits 0 unless --strict."""
    current, base = names(found), names(base_found)
    new, grown, resolved = [], [], []
    for lang, fields in current.items():
        for field, clash in fields.items():
            known = base.get(lang, {}).get(field, {})
            for gloss, members in sorted(clash.items()):
                if gloss not in known:
                    new.append((lang, field, gloss, sorted(members)))
                elif members - known[gloss]:
                    grown.append((lang, field, gloss, sorted(members - known[gloss]), sorted(members)))
    for lang, fields in base.items():
        for field, clash in fields.items():
            now = current.get(lang, {}).get(field, {})
            resolved += [(lang, field, g) for g in sorted(clash) if g not in now]

    lines = [f"NEW: {lang} {field}[0] {gloss!r} is now led by {', '.join(members)}"
             for lang, field, gloss, members in new]
    lines += [f"GREW: {lang} {field}[0] {gloss!r} gained {', '.join(added)} (now {', '.join(members)})"
              for lang, field, gloss, added, members in grown]
    for line in lines:
        print(line)
    if resolved:
        print(f"{len(resolved)} overlap(s) of {base_label} are resolved here:")
        for lang, field, gloss in resolved:
            print(f"  {lang} {field}[0] {gloss!r}")
    total = sum(len(c) for f in current.values() for c in f.values())
    if new or grown:
        head = f"{len(new)} new and {len(grown)} widened leading-gloss overlap(s) against {base_label}"
        print(f"\n{head}.")
        print(ADVICE)
        if annotate:
            # one annotation for the run: the runner keeps ten of a kind per step, so one per
            # overlap hid the rest, and the widened ones, printed last, never showed
            shown = lines[:40] + ([f"... {len(lines) - 40} more in the log"] if len(lines) > 40 else [])
            print(annotation("error" if strict else "warning", "Leading-gloss overlaps",
                             head + ":\n" + "\n".join(shown) + "\n" + ADVICE))
            step_summary(f"### {head}\n\n" + "\n".join(f"- {line}" for line in lines) + f"\n\n{ADVICE}\n")
        return 1 if strict else 0
    print(f"no leading-gloss overlap added against {base_label} ({total} shared leads in all, "
          f"each already there)")
    return 0


def headword_lang(name, available):
    """Which library language a candidate belongs to.

    Only its own language can collide with it: a zh card printing "keadaan" asks for 情况
    and an en card printing "keadaan" asks for "condition", so the two never compete.
    Han headwords are unambiguous; for a Latin one, pass --lang, since en and id
    headwords look alike.
    """
    if all("㐀" <= c <= "鿿" for c in name):
        return "zh" if "zh" in available else None
    return None


def candidates(path, by_lang, annotate, only_lang=None, strict=False):
    """Which of these rows would share a leading gloss with a row already in, or with another
    row of the batch, and with which. A batch row named like a row already in stands for it:
    that row's own leads no longer count."""
    with open(path, encoding="utf-8") as fh:
        rows = json.load(fh)
    if isinstance(rows, dict):          # a batch file that wraps its rows
        rows = rows.get("words") or rows.get("rows") or []
    batch = {row["name"] for row in rows if isinstance(row, dict) and row.get("name")}
    tables = {lang: {f: {g: [(n, d) for n, d in m if n not in batch] for g, m in leaders(rs, f).items()}
                     for f in FIELDS}
              for lang, rs in by_lang.items()}
    overlapping = skipped = 0
    for row in rows:
        if not isinstance(row, dict) or not row.get("name"):
            skipped += 1
            print(f"skipped (no name): {row!r}", file=sys.stderr)
            continue
        lang = only_lang or headword_lang(row["name"], tables)
        if lang not in tables:
            skipped += 1
            print(f"skipped   {row['name']}: cannot tell which library language this "
                  f"belongs to; pass --lang", file=sys.stderr)
            continue
        hits = []
        for field in FIELDS:
            values = row.get(field) or []
            if not values:
                continue
            table = tables[lang][field].setdefault(norm(values[0]), [])
            held = [(n, d) for n, d in table if n != row["name"]]
            if held:
                hits.append(f"{field}[0] {values[0]!r} held by " + ", ".join(f"{n} [{d}]" for n, d in held))
            # the rows after this one are checked against it too
            table.append((row["name"], "this batch"))
        if hits:
            overlapping += 1
            line = f"{row['name']} ({lang}): " + "; ".join(hits)
            print(f"::warning title=Leading-gloss overlap::{line}" if annotate else f"OVERLAP  {line}")
        else:
            print(f"distinct {row['name']} ({lang})")
    tail = f", {skipped} skipped" if skipped else ""
    print(f"\n{overlapping} of {len(rows)} candidate rows share a leading gloss with a row already in "
          f"or another row of the batch{tail}.")
    if overlapping:
        print(ADVICE)
    return 1 if (overlapping and strict) else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--lang", help="only this headword language (zh, en, id)")
    ap.add_argument("--check", action="store_true",
                    help="report the overlaps added since the merge base with origin/main")
    ap.add_argument("--base-ref", metavar="COMMIT",
                    help="with --check: compare with the libraries at this commit instead")
    ap.add_argument("--candidates", metavar="FILE", help="rows to test before adding them")
    ap.add_argument("--strict", action="store_true",
                    help="exit 1 when --check or --candidates finds an overlap")
    ap.add_argument("--annotate", action="store_true", help="emit GitHub Actions annotations")
    args = ap.parse_args()

    by_lang = load_libraries(args.lang)
    if not by_lang:
        print("no libraries loaded", file=sys.stderr)
        return 1
    if args.candidates:
        return candidates(args.candidates, by_lang, args.annotate, args.lang, args.strict)
    found = collisions(by_lang)
    if args.check:
        ref = args.base_ref
        if not ref:
            ref = (git("merge-base", "HEAD", "origin/main") or "").strip()
            if not ref:
                print("cannot find the merge base of HEAD and origin/main (fetch main, or pass "
                      "--base-ref)", file=sys.stderr)
                return 2
        base = load_libraries_at(ref, args.lang)
        if base is None:
            print(f"cannot read the libraries at {ref}", file=sys.stderr)
            return 2
        return check(found, collisions(base), f"{ref[:12]}", args.annotate, args.strict)
    report(found, by_lang)
    return 0


if __name__ == "__main__":
    sys.exit(main())
