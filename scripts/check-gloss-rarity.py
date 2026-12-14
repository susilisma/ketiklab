#!/usr/bin/env python3
"""Chinese rows whose leading English gloss is rarer than the headword deserves.

A frequent word glossed with a rare English word has usually landed on the wrong
sense. 看到 came out of the wordnets as "descry, spot, espy", 严重 as "graveness,
gravity, sobriety", 以后 as "future, hereafter, futurity" -- in each case a common
word for the same idea was sitting further down the line, or missing entirely.

This does not judge meaning; it ranks rows by how much of a mismatch the gloss's
English corpus frequency is, so a batch has somewhere to start. Three kinds come out:

  REORDER  a commoner gloss is already on the row and no other card leads with it --
           promoting it is free. The commonest such gloss is offered; a still commoner
           one that another card leads with is named beside it
  TAKEN    the row carries commoner glosses, but another card already leads with each:
           promoting one would make two cards share a leading gloss, which the Chinese
           libraries do not allow (check-gloss-collisions.py). Leave the order, or find
           another right gloss; the commoner word keeps the plain one
  REWRITE  every gloss on the row is rare -- the sense itself needs looking at

All are suggestions for a human batch, never applied automatically: which sense a
word should teach is a judgement, and measuring frequency is not making it. Frequency
alone promotes English homonyms, so a REORDER line is often wrong on its face -- in one
run it offered 'will' for 遗留, 'get' for 滚开, 'can' for 遣散, 'light' for 下马 and 'be'
for 饰演, each the commonest spelling of a different word. Read the line before taking it.

Only the zh libraries are scored, and only their English line: in the en and id
libraries trans holds Chinese, and wordfreq's Indonesian list is too thin below the
common words to tell a rare word from an absent one. A trailing note in brackets
("you (plural)") is left out of the score: it is a clarifier, not part of the word.

Usage:
  python3 scripts/check-gloss-rarity.py                 worst 80
  python3 scripts/check-gloss-rarity.py --top 40
  python3 scripts/check-gloss-rarity.py --min-gap 1.5   only wide mismatches
"""
import argparse, json, os, re, sys

try:
    from wordfreq import zipf_frequency
except ImportError:
    sys.exit("needs wordfreq: pip install wordfreq")

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "data")

# Below this an English gloss is a word most readers would not use unprompted.
RARE = 3.6

BRACKETED = re.compile(r"\s*\([^)]*\)\s*$")


def norm(gloss):
    return " ".join(str(gloss or "").split()).lower()


def score(gloss):
    return zipf_frequency(BRACKETED.sub("", gloss) or gloss, "en")


def zh_rows():
    with open(os.path.join(DATA, "manifest.json"), encoding="utf-8") as fh:
        manifest = json.load(fh)
    out = []
    for lib in manifest:
        if lib.get("lang") != "zh":
            continue
        with open(os.path.join(DATA, lib["file"]), encoding="utf-8") as fh:
            for r in json.load(fh):
                out.append((lib["id"], r))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--top", type=int, default=80, help="how many rows to print")
    ap.add_argument("--min-gap", type=float, default=0.0,
                    help="only rows where a commoner gloss beats the leader by this much")
    args = ap.parse_args()

    rows = zh_rows()
    led_by = {}
    for lib, r in rows:
        if r.get("trans"):
            led_by.setdefault(norm(r["trans"][0]), []).append(r["name"])

    flagged = []
    for lib, r in rows:
        trans = [t for t in (r.get("trans") or []) if t]
        if not trans:
            continue
        lead = score(trans[0])
        if lead >= RARE:
            continue
        scored = sorted(((score(t), t) for t in trans), reverse=True)
        best, best_word = scored[0]
        gap = best - lead
        if gap < args.min_gap:
            continue
        def holders_of(gloss):
            return [n for n in led_by.get(norm(gloss), []) if n != r["name"]]
        # the commonest gloss above the lead that no other card leads with: the best one may be
        # taken while a commoner-than-the-lead one further down is free
        free = next(((s, t) for s, t in scored if s > lead and not holders_of(t)), None)
        holders = holders_of(best_word) if gap > 0 else []
        flagged.append((gap, lib, r["name"], trans, lead, best_word, best, holders, free))

    flagged.sort(key=lambda t: (-t[0], t[4]))
    print(f"{len(flagged)} of the zh rows lead with an English gloss below zipf {RARE}; "
          f"worst {min(args.top, len(flagged))} first\n")
    for gap, lib, name, trans, lead, best_word, best, holders, free in flagged[:args.top]:
        if gap <= 0:
            kind, note = "REWRITE", "every gloss on the row is rare"
        elif free:
            kind, note = "REORDER", f"-> {free[1]} (zipf {free[0]:.2f})"
            if holders:
                note += f"; {best_word} (zipf {best:.2f}) is the lead of {', '.join(holders)}"
        else:
            kind, note = "TAKEN  ", f"-> {best_word} (zipf {best:.2f}) is the lead of {', '.join(holders)}"
        print(f"{kind}  {name} [{lib}]  {trans}  lead {trans[0]!r} zipf {lead:.2f}  {note}")
    reorder = sum(1 for f in flagged if f[0] > 0 and f[8])
    taken = sum(1 for f in flagged if f[0] > 0 and not f[8])
    print(f"\n{reorder} could be fixed by promoting a gloss the row already carries; "
          f"{taken} carry a commoner gloss that another card already leads with; "
          f"{len(flagged) - reorder - taken} need the sense itself looked at.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
