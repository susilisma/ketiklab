#!/usr/bin/env python3
"""One reading per Chinese word, everywhere it is stored.

A reading stands in up to three places: the row (`usphone` in zh-core, zh-plus and zh-upper, `pinyin`
in words.json), the map the app looks in first (zh-pinyin.json), and, where pypinyin guesses wrong, a
pin in scripts/pinyin-fixes.json. On 2026-12-15 some 300 topic words lost a trailing 的 and their
readings were made again, while the pins still stood under the old forms: 长 (long) was taught as zhǎng,
and a learner who typed chang was marked wrong. This check fails when

- a row and the map, or a pin and either of them, disagree about the same word;
- a pin stands under X的 while the bare X is in use with another reading, or the other way round;
- a longer word reads a pinned word inside it differently (合同 hé tong, 合同期限 hé tóng qī xiàn). Where
  the longer word is right that way (地方政府 dì fāng), it gets a pin of its own.

  python3 scripts/check-pinyin.py [--annotate]"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load(path):
    with open(os.path.join(ROOT, path), encoding="utf-8") as f:
        return json.load(f)


def main():
    pins = {k: v for k, v in load("scripts/pinyin-fixes.json").items() if not k.startswith("_")}
    readings = {}                                   # word -> [(where, toned reading)]
    for word, line in load("public/data/zh-pinyin.json").items():
        readings.setdefault(word, []).append(("zh-pinyin.json", line.split("|")[0]))
    used = set()
    for row in load("public/data/words.json"):
        word = row["zh"].split("；")[0]
        used.add(word)
        if row.get("pinyin"):
            readings.setdefault(word, []).append((f"words.json ({row['en']})", row["pinyin"]))
    for name in ("zh-core", "zh-plus", "zh-upper"):
        for row in load(f"public/data/{name}.json"):
            used.add(row["name"])
            readings.setdefault(row["name"], []).append((name, row["usphone"]))

    problems = []
    for word, found in readings.items():
        if word not in used:
            continue
        pin = pins.get(word)
        if pin is None:
            twin = word[:-1] if word.endswith("的") else word + "的"
            if twin in pins:
                pin = pins[twin][:-3] if twin.endswith("的") else pins[twin] + " de"
        want = pin or found[0][1]
        for where, got in found:
            if got.replace(" ", "") != want.replace(" ", ""):
                problems.append(f"{word}: {where} has {got}, {'the pin' if pin else found[0][0]} has {want}")
        if word in pins:
            continue
        got = found[0][1].split(" ")
        if len(got) != len(word):
            continue
        for i in range(len(word)):
            for j in range(i + 2, len(word) + 1):
                part = word[i:j]
                if part != word and part in pins and pins[part].split(" ") != got[i:j]:
                    problems.append(f"{word}: {' '.join(got)}, but {part} is pinned as {pins[part]}")
    # not a fault, but a topic word without its entry is offered on 输入法 alone (see build-zh-dicts.py)
    unrated = sorted({r["zh"].split("；")[0] for r in load("public/data/words.json")} - set(load("public/data/zh-pinyin.json")))
    if unrated:
        print(f"{len(unrated)} topic word(s) have no level yet, run scripts/build-zh-dicts.py: {' '.join(unrated[:20])}")
    for line in problems:
        print(("::error title=Pinyin::" if "--annotate" in sys.argv else "") + line)
    print(f"{len(used)} words, {len(pins)} pins, {len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
