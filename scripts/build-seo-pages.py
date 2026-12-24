#!/usr/bin/env python3
"""Post-build pages for search engines. Run after `vite build`:

    python3 scripts/build-seo-pages.py dist

Writes, from public/data and the built dist/index.html:
  dist/{zh,id,en}/index.html          the app shell with that language's <html lang>, title, description,
                                      og:locale, canonical, hreflang set and a single-language crawlable block
  dist/{lang}/lib/{id}/index.html     one static page per library (the manifest rows plus Words by Topic, id "trio"),
                                      listing the first entries with pronunciation and one meaning column, picked
                                      the way the app picks it for a reader of that page's language
  dist/{lang}/readings/index.html     the classic readings, with author, era and an opening line
  dist/sitemap.xml                    every page above with xhtml:link alternates
and adds the hreflang set plus links to the readings pages to dist/index.html itself, whose <main> is the
language chooser linking /zh/, /id/ and /en/.

The sub-pages carry <base href="/"> so the bundle's relative asset, data and sw.js URLs keep resolving at the
site root. Every structural pattern this script relies on is asserted, so a changed index.html fails the build
instead of silently shipping wrong pages.
"""
import html
import io
import json
import os
import re
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "dist")
DATA = os.path.join(ROOT, "public", "data")
SITE = "https://ketiklab.com"
LANGS = ("zh", "id", "en")
HTML_LANG = {"zh": "zh-CN", "id": "id", "en": "en"}
OG_LOCALE = {"zh": "zh_CN", "id": "id_ID", "en": "en_US"}
COLON = {"zh": "：", "id": ": ", "en": ": "}
ENTRIES_PER_PAGE = 150
esc = html.escape

# {trio} {nen} {nfreq} {listed} {total} {readings} {classics} are filled from public/data at build time (see counts()).
# Only the code is open source (MIT): the data keeps its sources' licenses (public/data/SOURCES.md), so no
# string here calls the site or the app open source as a whole.
T = {
    # at most 60 characters with the site name, key phrase first (main() checks): /en/ and /id/ ran to 90
    # and 93, and a results page cut off the site name and the tail
    "title": {
        "zh": "打字背单词：学中文、印尼语或英语 — 免费 · 代码开源 | KetikLab",
        "id": "Latihan mengetik: Mandarin, Inggris, Indonesia | KetikLab",
        "en": "Typing practice: Chinese, English or Indonesian | KetikLab",
    },
    "desc": {
        "zh": "KetikLab：免费的打字背单词网站，代码开源。学中文、印尼语或英语，释义用你最熟悉的语言。中文按认读→打拼音→选汉字→输入法四步练习；{trio} 个主题词汇、{nen} 个英语词库（含托福）、{nfreq} 个中文与印尼语高频词库、{classics} 篇经典朗读，艾宾浩斯间隔复习。",
        "id": "KetikLab: latihan mengetik dan kosakata gratis; kode sumbernya terbuka. Belajar Mandarin, Inggris, atau Indonesia — artinya dalam bahasa yang paling kamu pahami. Tangga pinyin empat langkah, {trio} kosakata tematik, {nen} daftar kata bahasa Inggris (termasuk TOEFL), {nfreq} daftar kata frekuensi Mandarin dan Indonesia, {classics} bacaan klasik, pengulangan berjarak.",
        "en": "KetikLab: free typing and vocabulary practice; its code is open source. Learn Chinese, English or Indonesian, with meanings in the language you know best. A four-step pinyin ladder, {trio} words by topic, {nen} English word lists (TOEFL among them), {nfreq} Chinese and Indonesian frequency lists, {classics} classic readings, spaced repetition.",
    },
    "h1": {
        "zh": "打字背单词：学中文、印尼语或英语",
        "id": "Latihan mengetik dan kosakata: Mandarin, Inggris, atau Indonesia",
        "en": "Typing and vocabulary practice: Chinese, English or Indonesian",
    },
    # the ladder's rungs by the names the app's pills print in each language (ZH_STEPS in src/ZhSteps.tsx)
    "para": {
        "zh": "KetikLab：免费的打字背单词网站，代码开源。学中文、印尼语或英语，释义用你最熟悉的语言。{trio} 个主题词汇（日常、学习与政策、商务、印尼生活四类），{nen} 个英语词库（含托福）与 {nfreq} 个中文、印尼语高频词库共 {listed} 词（全站 {total} 词），{classics} 篇经典朗读。中文按“认读 → 打拼音 → 选汉字 → 输入法”四步阶梯练习，拼音印在汉字上方；艾宾浩斯间隔复习、错词本、收藏、学习日历与云端同步。浏览器打开即用，可安装到手机。",
        "id": "KetikLab: latihan mengetik dan kosakata gratis; kode sumbernya terbuka. Belajar Mandarin, Inggris, atau Indonesia — artinya dalam bahasa yang paling kamu pahami. Ada {trio} kosakata tematik (harian, belajar & kebijakan, bisnis, hidup di Indonesia), {listed} kata dalam {nen} daftar kata bahasa Inggris (termasuk TOEFL) dan {nfreq} daftar kata frekuensi Mandarin dan Indonesia ({total} kata di seluruh situs), dan {classics} bacaan klasik. Bahasa Mandarin dilatih lewat tangga empat langkah, “Kenali → Ketik pinyin → Pilih hanzi → Ketik hanzi”, dengan pinyin di atas hanzi; ada pengulangan berjarak, daftar kata yang salah, favorit, kalender belajar, dan sinkronisasi cloud. Langsung di browser, bisa dipasang di HP.",
        "en": "KetikLab: free typing and vocabulary practice; its code is open source. Learn Chinese, English or Indonesian, with meanings in the language you know best. There are {trio} words by topic (daily, study & policy, business, life in Indonesia), {listed} words in {nen} English word lists (TOEFL among them) and {nfreq} Chinese and Indonesian frequency lists ({total} across the site), and {classics} classic readings. Chinese is practiced on a four-step ladder, “Recognize → Type pinyin → Pick hanzi → IME typing”, with the pinyin printed above the character; spaced repetition, a mistakes book, favorites, a learning calendar and cloud sync. Runs in the browser and installs on your phone.",
    },
    "open": {"zh": "打开练习", "id": "Buka latihan", "en": "Open the trainer"},
    "noscript": {"zh": "请开启 JavaScript 再练习。", "id": "Aktifkan JavaScript untuk berlatih.", "en": "Please turn on JavaScript to practice."},
    # the share image's alt text, in the page's language (copied from index.html it stayed Chinese on /id/ and /en/)
    "og_alt": {"zh": "KetikLab — 拼音在汉字上方，释义用你选的语言", "id": "KetikLab — pinyin di atas hanzi, arti dalam bahasa pilihanmu", "en": "KetikLab — pinyin above the characters, meanings in the language you choose"},
    "libs": {"zh": "词库", "id": "Daftar Kata", "en": "Word Lists"},
    # the label counts all readings, two of which are KetikLab practice texts, so it does not say "classic"
    "readings": {"zh": "朗读", "id": "Bacaan", "en": "Readings"},
    "trio": {"zh": "主题词汇", "id": "Kosakata Tematik", "en": "Words by Topic"},
    "trio_desc": {
        "zh": "KetikLab 按主题分类的词汇：日常、学习与政策、商务、印尼生活四类。练习时默认只显示你选的那一种语言的释义；下表列出印尼语词和中文释义。",
        "id": "Kosakata KetikLab yang dikelompokkan per tema: harian, belajar & kebijakan, bisnis, hidup di Indonesia. Saat latihan, arti secara bawaan hanya tampil dalam satu bahasa pilihanmu; tabel di bawah memuat kata Mandarin, pinyin, dan artinya dalam Bahasa Indonesia.",
        "en": "KetikLab vocabulary grouped by topic: daily, study & policy, business, life in Indonesia. In practice the meaning is shown, by default, in the one language you pick; the table below lists the Chinese word, its pinyin and the English meaning.",
    },
    "showing": {"zh": "共 {n} 条，下面是前 {k} 条。完整词库在练习页里。", "id": "{n} entri; {k} pertama ditampilkan di bawah. Daftar kata lengkapnya ada di halaman latihan.", "en": "{n} entries; the first {k} are listed below. The full word list is in the trainer."},
    "cols": {"zh": ("词", "发音"), "id": ("Kata", "Pelafalan"), "en": ("Word", "Pronunciation")},
    # meaning labels by the language of the text shown; "def" is the English (WordNet) definition
    "meaning": {
        "zh": {"zh": "中文释义", "id": "印尼语释义", "en": "英文释义", "def": "英文定义"},
        "id": {"zh": "Arti Mandarin", "id": "Arti Bahasa Indonesia", "en": "Arti Inggris", "def": "Definisi Inggris"},
        "en": {"zh": "Chinese meaning", "id": "Indonesian meaning", "en": "English meaning", "def": "English definition"},
    },
    "coverage": {"zh": "释义列：{parts}。", "id": "Kolom arti: {parts}.", "en": "Meaning column: {parts}."},
    "no_meaning": {"zh": "暂无释义", "id": "tanpa arti", "en": "no meaning"},
    "missing": {"zh": "暂无{label}", "id": "{label} belum tersedia", "en": "No {label} yet"},
    "cols_trio": {"zh": ("印尼语", "中文释义"), "id": ("Mandarin", "Pinyin", "Arti Bahasa Indonesia"), "en": ("Chinese", "Pinyin", "English")},
    "cols_read": {"zh": ("篇名", "作者", "年代", "语言", "开头"), "id": ("Judul", "Penulis", "Era", "Bahasa", "Baris pertama"), "en": ("Title", "Author", "Era", "Language", "Opening line")},
    "read_desc": {
        "zh": "{n} 篇朗读，逐句照着输入：{pd} 篇公共领域经典作品，中文、印尼语、英语各有，另有本站原创练习短文。",
        "id": "{n} bacaan untuk diketik baris demi baris: {pd} karya klasik domain publik dalam bahasa Mandarin, Indonesia, dan Inggris, plus teks latihan buatan KetikLab.",
        "en": "{n} readings to type through line by line: {pd} public-domain classics in Chinese, Indonesian and English, plus KetikLab practice texts.",
    },
    "practice": {"zh": "练这个词库", "id": "Latih daftar kata ini", "en": "Practice this word list"},
    "lang_names": {"zh": "中文", "id": "Bahasa Indonesia", "en": "English"},
    "count": {"zh": "{n} 词", "id": "{n} kata", "en": "{n} words"},
    "pieces": {"zh": "{n} 篇", "id": "{n} bacaan", "en": "{n} readings"},
}
READ_LANG = {"zh": "中文", "id": "Bahasa Indonesia", "en": "English"}


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def load_json(name):
    d = json.load(open(os.path.join(DATA, name), encoding="utf-8"))
    for key in ("words", "readings", "dicts"):
        if isinstance(d, dict) and key in d:
            return d[key]
    return d


def sub1(pattern, repl, text, label, flags=0):
    new, n = re.subn(pattern, repl, text, count=1, flags=flags)
    if n != 1:
        sys.exit(f"build-seo-pages: expected exactly one match for {label} in dist/index.html, found {n}")
    return new


def num(n, lang):
    """Thousands separator: Indonesian writes 1.200, Chinese and English 1,200."""
    s = f"{n:,}"
    return s.replace(",", ".") if lang == "id" else s


def fmt(key, lang, **kw):
    return T[key][lang].format(**kw)


def floor_num(n, lang):
    """Site-size counts as floors ("3,700+"), the way the README and share card write them."""
    f = n // 100 * 100
    return num(f, lang) + "+" if 100 <= f < n else num(n, lang)


def counts(lang, manifest, dict_entries, words, readings):
    # the English lists (core to academic by Zipf band, Business English, TOEFL) and the Chinese and
    # Indonesian frequency lists, counted apart. Of them only TOEFL is exam material (SOURCES.md), so
    # neither count is called an exam count: the Zipf bands and the in-house business list are not
    n_en = len([r for r in manifest if r["lang"] == "en"])
    listed = sum(len(dict_entries[r["id"]]) for r in manifest)
    return {"trio": floor_num(len(words), lang), "nen": n_en, "nfreq": len(manifest) - n_en,
            "listed": floor_num(listed, lang), "total": floor_num(listed + len(words), lang), "readings": len(readings),
            # two of the readings are KetikLab's own practice texts, not classics
            "classics": len([r for r in readings if r.get("author") != "KetikLab"])}


def strip_hreflang(h):
    """Make re-runs on an already-processed dist idempotent."""
    return re.sub(r'\n[ \t]*<link rel="alternate" hreflang="[^"]*" href="[^"]*" />', "", h)


def x_default(zh_path):
    """The x-default of a page set: the root for the root and the landing pages, whose set the
    root belongs to; the set's own Chinese page everywhere else. The root used to be every
    set's x-default while it linked back to none of them, so no library, topic or readings
    set was reciprocal and search engines could discard the whole annotation."""
    return "/" if zh_path in ("/", "/zh/") else zh_path


def hreflang_links(path_for):
    """path_for(lang) -> URL path; x-default per x_default()."""
    out = [f'    <link rel="alternate" hreflang="{HTML_LANG[l]}" href="{SITE}{path_for(l)}" />' for l in LANGS]
    out.append(f'    <link rel="alternate" hreflang="x-default" href="{SITE}{x_default(path_for("zh"))}" />')
    return "\n".join(out)


# a link in a list is a touch target: 40 px tall with the padding (the text itself is 17 px)
TAP = "display:inline-block;min-width:40px;padding:10px 6px;margin:0 -6px"


def lib_list(lang, lib_rows, style=""):
    """The library links of a page: the manifest rows, then Words by Topic — its three pages are in the
    sitemap and were otherwise linked from nowhere, so a crawler never reached them."""
    st = f' style="{style}"' if style else ""
    links = [f'<a href="/{lang}/lib/{r["id"]}/"{st}>{esc(lib_name(r, lang))}</a>' for r in lib_rows]
    links.append(f'<a href="/{lang}/lib/trio/"{st}>{esc(T["trio"][lang])}</a>')
    return " · ".join(links)


def language_page(index_html, lang, lib_rows, n_readings, c):
    url = f"{SITE}/{lang}/"
    desc = fmt("desc", lang, **c)
    h = strip_hreflang(index_html)
    h = sub1(r'<html lang="[^"]*">', f'<html lang="{HTML_LANG[lang]}">', h, "<html lang>")
    h = sub1(r"<head>", '<head>\n    <base href="/" />', h, "<head>")
    h = sub1(r"<title>[^<]*</title>", f"<title>{esc(T['title'][lang])}</title>", h, "<title>")
    h = sub1(r'(<meta\s+name="description"\s+content=")[^"]*(")', lambda m: m.group(1) + esc(desc, quote=True) + m.group(2), h, "description", re.S)
    for prop in ("og:title", "twitter:title"):
        h = sub1(rf'(<meta (?:property|name)="{prop}" content=")[^"]*(")', lambda m: m.group(1) + esc(T["title"][lang], quote=True) + m.group(2), h, prop)
    for prop in ("og:description", "twitter:description"):
        h = sub1(rf'(<meta (?:property|name)="{prop}" content=")[^"]*(")', lambda m: m.group(1) + esc(desc, quote=True) + m.group(2), h, prop)
    h = sub1(r'<link rel="canonical" href="[^"]*" />', f'<link rel="canonical" href="{url}" />', h, "canonical")
    h = sub1(r'<meta property="og:url" content="[^"]*" />', f'<meta property="og:url" content="{url}" />', h, "og:url")
    # the structured data is per language too: copied from index.html, the /zh/ /id/ /en/ pages
    # still declared the root address, the three languages and the trilingual description
    h = sub1(r'("url":\s*")[^"]*(")', lambda m: m.group(1) + url + m.group(2), h, "ld+json url")
    h = sub1(r'"inLanguage":\s*\[[^\]]*\]', f'"inLanguage": {json.dumps(HTML_LANG[lang])}', h, "ld+json inLanguage")
    h = sub1(r'("description":\s*")[^"]*(")', lambda m: m.group(1) + json.dumps(desc)[1:-1] + m.group(2), h, "ld+json description")
    h = sub1(r'(<meta property="og:image:alt" content=")[^"]*(")', lambda m: m.group(1) + esc(T["og_alt"][lang], quote=True) + m.group(2), h, "og:image:alt")
    h = sub1(r'<meta property="og:locale" content="[^"]*" />', f'<meta property="og:locale" content="{OG_LOCALE[lang]}" />', h, "og:locale")
    others = [l for l in LANGS if l != lang]
    h = re.sub(r'\s*<meta property="og:locale:alternate" content="[^"]*" />', "", h)
    h = sub1(r'(<meta property="og:locale" content="[^"]*" />)', lambda m: m.group(1) + "".join(f'\n    <meta property="og:locale:alternate" content="{OG_LOCALE[o]}" />' for o in others), h, "og:locale (alternates)")
    h = sub1(r"</head>", hreflang_links(lambda l: f"/{l}/") + "\n  </head>", h, "</head>")
    lib_links = lib_list(lang, lib_rows, TAP)
    block = (
        f'<main style="max-width:720px;margin:0 auto;padding:48px 24px;font-family:Inter,\'PingFang SC\',\'Microsoft YaHei\',sans-serif;line-height:1.7">\n'
        f'        <h1 style="font-size:28px;margin:0 0 8px">{esc(T["h1"][lang])} — KetikLab</h1>\n'
        f'        <p lang="{HTML_LANG[lang]}">{esc(fmt("para", lang, **c))}</p>\n'
        f'        <p><a href="/?ui={lang}" style="color:var(--purple,#6355e9);font-weight:700;{TAP}">{esc(T["open"][lang])} →</a></p>\n'
        f'        <noscript><p><b>{esc(T["noscript"][lang])}</b></p></noscript>\n'
        f'        <p style="color:var(--muted,#62657a);font-size:14px"><b>{esc(T["libs"][lang])}{COLON[lang].strip()}</b> {lib_links} · <a href="/{lang}/readings/" style="{TAP}">{esc(T["readings"][lang])} ({n_readings})</a></p>\n'
        f'        <p style="color:var(--muted,#62657a);font-size:14px">' + " · ".join(f'<a href="/{l}/" hreflang="{HTML_LANG[l]}" lang="{HTML_LANG[l]}" style="{TAP}">{T["lang_names"][l]}</a>' for l in LANGS) + "</p>\n"
        f"      </main>"
    )
    h = sub1(r'<main style="[^"]*">.*?</main>', lambda m: block, h, "crawlable <main>", re.S)
    return h


def root_page(index_html, n_readings):
    h = strip_hreflang(index_html)
    h = sub1(r"</head>", hreflang_links(lambda l: f"/{l}/") + "\n  </head>", h, "</head> (root)")
    # index.html's <main> already links the three language pages; the build adds each language's readings page
    links = " · ".join(f'<a href="/{l}/readings/" hreflang="{HTML_LANG[l]}" lang="{HTML_LANG[l]}" style="color:var(--purple,#6355e9);{TAP}">{esc(T["readings"][l])}</a>' for l in LANGS)
    if "/zh/readings/" not in h:
        h = sub1(r"(\s*</main>)", lambda m: f'\n        <p style="color:var(--muted,#62657a);font-size:14px">{links} ({n_readings})</p>' + m.group(1), h, "</main> (root)")
    return h


def lib_name(row, lang):
    return row.get(f"name_{lang}") or row["name"] if lang != "zh" else row["name"]


def lib_desc(row, lang):
    return row.get(f"description_{lang}") or row["description"] if lang != "zh" else row["description"]


def default_def(ui, learn):
    """The app's defaultDef with no browser signal: the page language reads the meanings unless it is the list's own."""
    return ui if ui != learn else None


def meaning_chain(lang, row_lang):
    """[(field, language of its text)] in the app's fallback order for a page in `lang` on a `row_lang` list.
    trans is Chinese on en/id lists and English on zh lists; the Indonesian list has its English in entrans."""
    reader = default_def(lang, row_lang)
    if reader is None:  # same-language page: the audience the list is actually for
        return {"zh": [("idtrans", "id")], "id": [("trans", "zh")], "en": [("def", "def"), ("idtrans", "id")]}[lang]
    if reader == "id":
        return [("idtrans", "id"), ("def", "def")] if row_lang == "en" else [("idtrans", "id")]
    return [("entrans" if reader == "en" and row_lang == "id" else "trans", reader)]


def gloss_text(e, field, text_lang):
    v = e.get(field)
    if isinstance(v, list):
        v = ("；" if text_lang == "zh" else "; ").join(x for x in v if x)
    return (v or "").strip()


def lang_attr(text_lang, page_lang):
    """lang="…" on a cell whose text is not in the page's language (a reader otherwise hears Chinese or
    Indonesian words in the page's voice); "def" is the English definition, "pinyin" romanised Chinese."""
    tl = {"def": "en", "pinyin": "zh-Latn-pinyin"}.get(text_lang, text_lang)
    return "" if tl == page_lang else f' lang="{HTML_LANG.get(tl, tl)}"'


def pct(k, n):
    """Rounded down so a partial coverage never reads as 100%."""
    p = k * 100 // max(n, 1)
    return "<1%" if k and not p else f"{p}%"


def meaning_column(lang, row, entries):
    """(header, cell(entry) -> html, coverage sentence) for the one meaning column of a library page."""
    chain = meaning_chain(lang, row["lang"])
    labels = T["meaning"][lang]
    have = [sum(1 for e in entries if gloss_text(e, f, tl)) for f, tl in chain]
    lead_i = next((i for i, k in enumerate(have) if k), 0)
    head_field, head_lang = chain[lead_i]
    header = labels[head_lang]
    chain = chain[lead_i:]

    def cell(e):
        for f, tl in chain:
            text = gloss_text(e, f, tl)
            if text:
                la = lang_attr(tl, lang)
                body = f"<span{la}>{esc(text)}</span>" if la else esc(text)
                return body if f == head_field else f'<small class="tag">{esc(labels[tl])}</small> {body}'
        return f'<span class="none">{esc(fmt("missing", lang, label=header))}</span>'

    n = len(entries); left = entries; parts = []
    for f, tl in chain:  # each entry counts once, under the field that fills its cell
        rest = [e for e in left if not gloss_text(e, f, tl)]
        if len(rest) < len(left):
            parts.append(f"{labels[tl]} {pct(len(left) - len(rest), n)}")
        left = rest
    if left:
        parts.append(f"{T['no_meaning'][lang]} {pct(len(left), n)}")
    return header, cell, fmt("coverage", lang, parts=" · ".join(parts))


# the same palette and dark switch as the app (index.html reads ketiklab-dark before paint, or with none saved
# the system's scheme; globals.css defines html.dark): a dark-mode learner following the in-app library links
# used to get a white page
CSS = (
    ":root{--bg:#f6f7fb;--surface:#fff;--text:#1c1d26;--muted:#62657a;--line:#e6e6ef;--row:#f0f0f5;--head:#fafafd;--purple:#6355e9;--purple-fill:var(--purple);--tag-bg:#f0effd;--tag:#5b52c9}"
    "html.dark{--bg:#111218;--surface:#1b1c24;--text:#f2f2f6;--muted:#9697a4;--line:#2a2c37;--row:#2a2c37;--head:#15161d;--purple:#8f82ff;--purple-fill:#6d5dff;--tag-bg:#2b284c;--tag:#c9c3ff}"
    "*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.65 Inter,'PingFang SC','Microsoft YaHei',sans-serif}"
    "header{display:flex;align-items:center;gap:12px;padding:18px 24px;border-bottom:1px solid var(--line);background:var(--surface)}"
    "header a{color:inherit;text-decoration:none;font-weight:800;padding:3px 0}header i{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:10px;background:var(--purple-fill);color:#fff;font:700 13px Inter,sans-serif;font-style:normal}"
    "main{max-width:960px;margin:0 auto;padding:36px 24px 64px}h1{font-size:30px;margin:0 0 10px;line-height:1.25}.lead{color:var(--muted);margin:0 0 22px}"
    ".cta{display:inline-block;background:var(--purple-fill);color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px;margin:6px 0 28px}"
    ".wrap{overflow-x:auto;background:var(--surface);border:1px solid var(--line);border-radius:14px}table{border-collapse:collapse;width:100%;min-width:560px}"
    "th,td{padding:9px 14px;border-bottom:1px solid var(--row);text-align:left;vertical-align:top}th{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);background:var(--head)}"
    "td.w{font-weight:700;white-space:nowrap}td.p{color:var(--purple);white-space:nowrap}"
    "td .tag{display:inline-block;margin-right:4px;padding:0 6px;border-radius:6px;background:var(--tag-bg);color:var(--tag);font-size:12px}td .none{color:var(--muted);font-size:14px}"
    "nav.more{margin-top:34px;color:var(--muted);font-size:14px;line-height:2}nav.more a{color:var(--purple);text-decoration:none;display:inline-block;min-width:40px;padding:6px 6px;margin:0 -6px}"
    "footer{color:var(--muted);font-size:13px;padding:24px;text-align:center}footer a{color:var(--purple);text-decoration:none;display:inline-block;min-width:40px;padding:10px 2px}"
    # on a phone each row becomes a block, the word and its reading on one line and the meaning under them: as a table it
    # was 560 px wide in a 362 px box, and the meaning, the point of the page, stood off screen
    "@media(max-width:640px){main{padding:24px 14px 48px}h1{font-size:24px}table{min-width:0}thead{display:none}tr{display:block;padding:9px 12px;border-bottom:1px solid var(--row)}"
    "td{display:inline;padding:0 8px 0 0;border:0}td.w,td.p{white-space:normal}td:last-child{display:block;padding:0}}"
)


def static_page(lang, title, desc, path, body, alt_path_for, lib_rows, n_readings):
    url = f"{SITE}{path}"
    head = (
        f'<!doctype html>\n<html lang="{HTML_LANG[lang]}">\n<head>\n<meta charset="utf-8" />\n'
        f'<meta name="viewport" content="width=device-width, initial-scale=1" />\n'
        f"<title>{esc(title)}</title>\n<meta name=\"description\" content=\"{esc(desc, quote=True)}\" />\n"
        f'<link rel="canonical" href="{url}" />\n<link rel="icon" type="image/svg+xml" href="/favicon.svg" />\n'
        f'<meta property="og:type" content="website" /><meta property="og:site_name" content="KetikLab" />\n'
        f'<meta property="og:title" content="{esc(title, quote=True)}" /><meta property="og:description" content="{esc(desc, quote=True)}" />\n'
        f'<meta property="og:url" content="{url}" /><meta property="og:image" content="{SITE}/og.png" /><meta property="og:locale" content="{OG_LOCALE[lang]}" />\n'
        f'<meta name="twitter:card" content="summary_large_image" />\n'
        + hreflang_links(alt_path_for).replace("    <", "<")
        + '\n<script>(function(){var d=null;try{d=localStorage.getItem("ketiklab-dark")}catch(e){}try{if(d==="1"||d!=="0"&&matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")}catch(e){}})()</script>'
        + f"\n<style>{CSS}</style>\n</head>\n"
    )
    libs_nav = lib_list(lang, lib_rows)
    langs_nav = " · ".join(f'<a href="/{l}/" hreflang="{HTML_LANG[l]}" lang="{HTML_LANG[l]}">{T["lang_names"][l]}</a>' for l in LANGS)
    tail = (
        f'<nav class="more"><b>{esc(T["libs"][lang])}{COLON[lang].strip()}</b> {libs_nav} · <a href="/{lang}/readings/">{esc(T["readings"][lang])} ({n_readings})</a><br>{langs_nav}</nav>\n</main>\n'
        f'<footer><a href="/{lang}/">KetikLab</a> · <a href="https://github.com/susilisma/ketiklab">GitHub</a></footer>\n</body>\n</html>\n'
    )
    return head + f'<body>\n<header><a href="/{lang}/"><i>KL</i> KetikLab</a></header>\n<main>\n' + body + tail


def lib_page(lang, row, entries, lib_rows, n_readings):
    name = lib_name(row, lang); desc = lib_desc(row, lang)
    n = len(entries); shown = entries[:ENTRIES_PER_PAGE]
    title = f"{name} — {fmt('count', lang, n=num(n, lang))} | KetikLab"
    header, cell, coverage = meaning_column(lang, row, entries)
    pron = any(e.get("usphone") for e in entries)  # the Indonesian list has no pronunciation field
    cols = (T["cols"][lang] if pron else T["cols"][lang][:1]) + (header,)
    rows = "\n".join(
        # the zh-* lists' usphone is pinyin, tagged as the topic pages tag theirs; the en-* lists' is IPA, which has no language
        f'<tr><td class="w"{lang_attr(row["lang"], lang)}>{esc(e["name"])}</td>' + (f'<td class="p"{lang_attr("pinyin", lang) if row["lang"] == "zh" else ""}>{esc(e.get("usphone") or "")}</td>' if pron else "")
        + f"<td>{cell(e)}</td></tr>"
        for e in shown)
    body = (
        f"<h1>{esc(name)}</h1>\n<p class=\"lead\">{esc(desc)}<br>{esc(coverage)}</p>\n"
        # ...and names the list's language: without ?learn= a first visit started on the default
        # Chinese card (and fetched the pinyin map) until the manifest named the list's language
        f'<a class="cta" href="/?ui={lang}&amp;learn={row["lang"]}&amp;lib={row["id"]}">{esc(T["practice"][lang])} →</a>\n'
        f"<p>{esc(fmt('showing', lang, n=num(n, lang), k=len(shown)))}</p>\n"
        f'<div class="wrap"><table><thead><tr>' + "".join(f"<th>{esc(c)}</th>" for c in cols) + f"</tr></thead>\n<tbody>\n{rows}\n</tbody></table></div>\n"
    )
    path = f"/{lang}/lib/{row['id']}/"
    # the description names the size and the meaning column too: "Core English: Zipf frequency 4.3–9.0" alone
    # was 12–46 characters, too short for a result snippet and the same for every page of a library
    stop = "。" if lang == "zh" else ". "
    meta = f"{name} — {fmt('count', lang, n=num(n, lang))}{stop}{desc}{stop}{coverage}"
    return path, static_page(lang, title, meta, path, body, lambda l: f"/{l}/lib/{row['id']}/", lib_rows, n_readings)


# the app reads the same file when a row carries no pinyin of its own (App.tsx zhToneText)
first_zh = lambda w: w["zh"].split("；")[0]


def trio_page(lang, words, lib_rows, n_readings, zh_pinyin):
    name = T["trio"][lang]; desc = T["trio_desc"][lang]
    n = len(words); shown = words[:ENTRIES_PER_PAGE]
    title = f"{name} — {fmt('count', lang, n=num(n, lang))} | KetikLab"
    cols = T["cols_trio"][lang]
    # one learning language per page, with the page language's meaning next to it: /zh/ Indonesian word, /id/ and /en/ Chinese
    rows = "\n".join(
        f'<tr><td class="w" lang="id">{esc(w["id"])}</td><td>{esc(w["zh"])}</td></tr>' if lang == "zh" else
        # the practice word is the first sense; the pinyin belongs to it, not to the whole "实现；达到" field
        f'<tr><td class="w" lang="zh-CN">{esc(first_zh(w))}</td><td class="p" lang="zh-Latn-pinyin">{esc(zh_pinyin.get(first_zh(w), "").split("|")[0] or w.get("pinyin") or "")}</td><td>{esc(w[lang])}</td></tr>'
        for w in shown)
    body = (
        f"<h1>{esc(name)}</h1>\n<p class=\"lead\">{esc(desc)}</p>\n"
        # the page lists one learning language (Indonesian words on /zh/, Chinese on /id/ and /en/), so
        # its button names that language: without ?learn= the Chinese page opened a Chinese card
        # lib=trio names the topic collection itself: without it a reader who had saved a
        # dictionary landed on that dictionary (App.tsx reads ENTRY.lib === "trio")
        f'<a class="cta" href="/?ui={lang}&amp;learn={"id" if lang == "zh" else "zh"}&amp;lib=trio">{esc(T["practice"][lang])} →</a>\n'
        f"<p>{esc(fmt('showing', lang, n=num(n, lang), k=len(shown)))}</p>\n"
        f'<div class="wrap"><table><thead><tr>' + "".join(f"<th>{esc(c)}</th>" for c in cols) + f"</tr></thead>\n<tbody>\n{rows}\n</tbody></table></div>\n"
    )
    path = f"/{lang}/lib/trio/"
    return path, static_page(lang, title, f"{name}{COLON[lang]}{desc}", path, body, lambda l: f"/{l}/lib/trio/", lib_rows, n_readings)


def era_attr(r, page_lang):
    """lang attribute for the era cell when the era carries words (a dynasty, "1930-an"), not for a bare year."""
    era = str(r.get("era") or "")
    return lang_attr(r["lang"], page_lang) if re.search(r"[^\d\s.\-\u2013\u2014~]", era) else ""


def readings_page(lang, readings, lib_rows):
    name = T["readings"][lang]; n = len(readings)
    # the two KetikLab practice texts are not public domain: counted apart from the classics
    pd = len([r for r in readings if r.get("author") != "KetikLab"])
    desc = fmt("read_desc", lang, n=n, pd=pd)
    title = f"{name} — {fmt('pieces', lang, n=n)} | KetikLab"
    cols = T["cols_read"][lang]
    rows = "\n".join(
        # the era too: a dynasty (唐, 北宋) or "1930-an" is written in the piece's language, a bare year in none
        f'<tr><td class="w"{lang_attr(r["lang"], lang)}>{esc(r["title"])}</td><td{lang_attr(r["lang"], lang)}>{esc(r.get("author") or "")}</td><td{era_attr(r, lang)}>{esc(str(r.get("era") or ""))}</td>'
        # the language name is written in that language (中文, Bahasa Indonesia, English), so it carries lang too
        f'<td{lang_attr(r["lang"], lang)}>{esc(READ_LANG.get(r["lang"], r["lang"]))}</td><td{lang_attr(r["lang"], lang)}>{esc((r.get("lines") or [""])[0])}</td></tr>'
        for r in readings)
    body = (
        f"<h1>{esc(name)}</h1>\n<p class=\"lead\">{esc(desc)}</p>\n"
        f'<a class="cta" href="/?ui={lang}&amp;view=articles">{esc(T["open"][lang])} →</a>\n'
        f'<div class="wrap"><table><thead><tr>' + "".join(f"<th>{esc(c)}</th>" for c in cols) + f"</tr></thead>\n<tbody>\n{rows}\n</tbody></table></div>\n"
    )
    path = f"/{lang}/readings/"
    return path, static_page(lang, title, desc, path, body, lambda l: f"/{l}/readings/", lib_rows, n)


def sitemap(groups):
    """groups: list of dicts {lang: path} — one entry per translated page set."""
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for g in groups:
        # the root is one page for every language: list it once, and point its language
        # alternates at the landing pages rather than at itself three times over
        one = len(set(g.values())) == 1
        alts = {l: f"/{l}/" for l in g} if one else g
        for path in dict.fromkeys(g.values()):
            out.append("  <url>")
            out.append(f"    <loc>{SITE}{path}</loc>")
            for l2, p2 in alts.items():
                out.append(f'    <xhtml:link rel="alternate" hreflang="{HTML_LANG[l2]}" href="{SITE}{p2}" />')
            out.append(f'    <xhtml:link rel="alternate" hreflang="x-default" href="{SITE}{x_default(alts["zh"])}" />')
            out.append("  </url>")
    out.append("</urlset>")
    return "\n".join(out) + "\n"


# One short address per promotion channel. Xiaohongshu allows no link at all, so a visitor
# from there arrives by typing the address — which is indistinguishable from direct traffic
# unless the address itself names the channel. Each page opens the app in the language pair
# that channel's posts are about, tags the visit with ?from= and is kept out of the sitemap
# and out of search.
CHANNELS = {
    "xhs": ("zh", "id", None, "KetikLab · 小红书", "打开 KetikLab …"),
    "ig": ("id", "zh", "pinyin", "KetikLab · Instagram", "Membuka KetikLab …"),
}


def channel_page(slug, ui, learn, step, title, waiting):
    q = f"?ui={ui}&learn={learn}" + (f"&step={step}" if step else "") + f"&from={slug}"
    # the href and the refresh content are attribute values: a bare & there is a markup error (the
    # library pages already write &amp;); the script line is JavaScript and keeps the plain query
    qa = esc(q, quote=True)
    return f"""<!doctype html>
<html lang="{HTML_LANG[ui]}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, follow" />
    <meta http-equiv="refresh" content="0; url=/{qa}" />
    <link rel="canonical" href="{SITE}/" />
    <title>{title}</title>
  </head>
  <body style="margin:0;display:grid;place-items:center;min-height:100vh;font:16px/1.6 system-ui,-apple-system,'PingFang SC',sans-serif;background:#f6f6fb;color:#2a2a35">
    <p><a href="/{qa}" style="color:#6355e9">{waiting}</a></p>
    <script>location.replace("/{q}");</script>
  </body>
</html>
"""

def main():
    index_path = os.path.join(DIST, "index.html")
    if not os.path.exists(index_path):
        sys.exit(f"build-seo-pages: {index_path} not found (run after vite build)")
    long_titles = {l: t for l, t in T["title"].items() if len(t) > 60}
    if long_titles:
        sys.exit(f"build-seo-pages: landing page titles over 60 characters: {long_titles}")
    index_html = read(index_path)
    manifest = load_json("manifest.json")
    words = load_json("words.json")
    readings = load_json("readings.json")
    zh_pinyin = load_json("zh-pinyin.json")
    dict_entries = {row["id"]: load_json(row["file"]) for row in manifest}
    n_pages = 0
    groups = [{l: "/" for l in LANGS}]  # the root is one page in every language

    groups.append({l: f"/{l}/" for l in LANGS})
    for lang in LANGS:
        c = counts(lang, manifest, dict_entries, words, readings)
        write(os.path.join(DIST, lang, "index.html"), language_page(index_html, lang, manifest, len(readings), c)); n_pages += 1

    for row in manifest:
        for lang in LANGS:
            path, page = lib_page(lang, row, dict_entries[row["id"]], manifest, len(readings))
            write(os.path.join(DIST, path.strip("/"), "index.html"), page); n_pages += 1
        groups.append({l: f"/{l}/lib/{row['id']}/" for l in LANGS})
    for lang in LANGS:
        path, page = trio_page(lang, words, manifest, len(readings), zh_pinyin)
        write(os.path.join(DIST, path.strip("/"), "index.html"), page); n_pages += 1
    groups.append({l: f"/{l}/lib/trio/" for l in LANGS})
    for lang in LANGS:
        path, page = readings_page(lang, readings, manifest)
        write(os.path.join(DIST, path.strip("/"), "index.html"), page); n_pages += 1
    groups.append({l: f"/{l}/readings/" for l in LANGS})

    for slug, (ui, learn, step, title, waiting) in CHANNELS.items():
        write(os.path.join(DIST, slug, "index.html"), channel_page(slug, ui, learn, step, title, waiting)); n_pages += 1

    write(index_path, root_page(index_html, len(readings)))
    write(os.path.join(DIST, "sitemap.xml"), sitemap(groups))
    urls = sum(len(set(g.values())) for g in groups)
    print(f"build-seo-pages: {n_pages} pages written ({len(CHANNELS)} channel entries), sitemap lists {urls} URLs, "
          f"{len(manifest)} libraries + trio ({len(words)} words) + {len(readings)} readings")


if __name__ == "__main__":
    main()
