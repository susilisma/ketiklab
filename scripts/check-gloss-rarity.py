#!/usr/bin/env python3
"""Rows whose leading English gloss is rarer than the headword deserves.

A frequent word glossed with a rare English word has usually landed on the wrong
sense. 看到 came out of the wordnets as "descry, spot, espy", 严重 as "graveness,
gravity, sobriety", 以后 as "future, hereafter, futurity" -- in each case a common
word for the same idea was sitting further down the line, or missing entirely.

This does not judge meaning; it ranks rows by how much of a mismatch the gloss's
English corpus frequency is, so a batch has somewhere to start. Two kinds come out:

  REORDER  a commoner gloss is already on the row -- promoting it is free
  REWRITE  every gloss on the row is rare -- the sense itself needs looking at

Both are suggestions for a human batch, never applied automatically: which sense a
word should teach is a judgement, and measuring frequency is not making it. Frequency
alone promotes English homonyms, so a REORDER line is often wrong on its face -- in one
run it offered 'will' for 遗留, 'get' for 滚开, 'can' for 遣散, 'light' for 下马 and 'be'
for 饰演, each the commonest spelling of a different word. Read the line before taking it.
Only the English gloss is scored, because wordfreq's Indonesian list is too thin below
the common words to tell a rare word from an absent one.

Usage:
  python3 scripts/check-gloss-rarity.py                 zh libraries, worst 80
  python3 scripts/check-gloss-rarity.py --lang en --top 40
  python3 scripts/check-gloss-rarity.py --min-gap 1.5   only wide mismatches
"""
import argparse, json, os, sys

try:
    from wordfreq import zipf_frequency
except ImportError:
    sys.exit("needs wordfreq: pip install wordfreq")

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "data")

# Below this an English gloss is a word most readers would not use unprompted.
RARE = 3.6


def rows_by_lang(lang):
    with open(os.path.join(DATA, "manifest.json"), encoding="utf-8") as fh:
        manifest = json.load(fh)
    out = []
    for lib in manifest:
        if lib.get("lang") != lang:
            continue
        with open(os.path.join(DATA, lib["file"]), encoding="utf-8") as fh:
            for r in json.load(fh):
                out.append((lib["id"], r))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--lang", default="zh", help="headword language (default zh)")
    ap.add_argument("--top", type=int, default=80, help="how many rows to print")
    ap.add_argument("--min-gap", type=float, default=0.0,
                    help="only rows where a commoner gloss beats the leader by this much")
    args = ap.parse_args()

    flagged = []
    for lib, r in rows_by_lang(args.lang):
        trans = [t for t in (r.get("trans") or []) if t]
        if not trans:
            continue
        lead = zipf_frequency(trans[0], "en")
        if lead >= RARE:
            continue
        scored = sorted(((zipf_frequency(t, "en"), t) for t in trans), reverse=True)
        best, best_word = scored[0]
        gap = best - lead
        if gap < args.min_gap:
            continue
        flagged.append((best if gap > 0 else -lead, gap, lib, r["name"], trans, lead, best_word, best))

    flagged.sort(key=lambda t: (-t[1], t[5]))
    print(f"{len(flagged)} of the {args.lang} rows lead with an English gloss below "
          f"zipf {RARE}; worst {min(args.top, len(flagged))} first\n")
    for _, gap, lib, name, trans, lead, best_word, best in flagged[:args.top]:
        kind = "REORDER" if gap > 0 else "REWRITE"
        note = f"-> {best_word} (zipf {best:.2f})" if gap > 0 else "every gloss on the row is rare"
        print(f"{kind}  {name} [{lib}]  {trans}  lead {trans[0]!r} zipf {lead:.2f}  {note}")
    reorder = sum(1 for f in flagged if f[1] > 0)
    print(f"\n{reorder} could be fixed by promoting a gloss the row already carries; "
          f"{len(flagged) - reorder} need the sense itself looked at.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
