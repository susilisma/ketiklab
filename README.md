# KetikLab

**Free typing and vocabulary practice; its code is open source. Learn Chinese, English or Indonesian, with meanings in the language you know best.**
Type words and classic readings; the site teaches you the vocabulary while you type.

🌐 **https://ketiklab.com** · [中文](https://ketiklab.com/zh/) · [Bahasa Indonesia](https://ketiklab.com/id/) · [English](https://ketiklab.com/en/)

[![Build and deploy](https://github.com/susilisma/ketiklab/actions/workflows/site.yml/badge.svg)](https://github.com/susilisma/ketiklab/actions/workflows/site.yml)

![KetikLab — pinyin above the character, meaning in your language](public/og.png)

## What is in it

Counts as of 2026-12-14. New words are generated in batches, reviewed by hand, and released by the hourly job (see *Content pipeline* below).

| | |
|---|---|
| Words by Topic | **3,800+** words in four topics: daily, study & policy, business, life in Indonesia |
| Meanings | One meaning line per word, in the language you pick: Chinese, Indonesian or English, or none for typing only. An English definition or the other languages are opt-in extras, and meanings can be hidden until you peek |
| Word lists | **10 lists, 18,600+ words** (22,500+ across the site together with Words by Topic): 6 English lists — core / intermediate / advanced / academic (by Zipf frequency band), Business English and TOEFL — and 4 frequency lists: Chinese core / intermediate / advanced and Indonesian |
| Readings | **160** texts in Chinese, Indonesian or English, typed line by line: public-domain classics plus two KetikLab practice pieces |
| Chinese ladder | **Recognize** (pinyin printed above the character) → **Type pinyin** → **Pick hanzi** → **IME typing** |
| Memory | Spaced repetition on a 1 / 2 / 4 / 7 / 15 / 30 / 60 / 120-day ladder, a mistakes book, favorites, a learning calendar |
| Account | Optional; progress lives in the browser. Stats, calendar, favorites, chapters and settings can be synced through an account; the review schedule travels by export / import |
| Platform | A PWA: runs in any modern browser, installs to the home screen, works offline for the parts you have opened |

**Who it is for:** Indonesians learning Chinese or English; Chinese speakers learning Indonesian; anyone who wants typing practice in Chinese, Indonesian or English.

**What it is not:** there is no app in the stores, no AI tutor, no live classes, and no ads.

Data sources and licenses for every word list are listed in [public/data/SOURCES.md](public/data/SOURCES.md).

---

## 中文

**免费的打字背单词网站，代码开源。学中文、印尼语或英语，释义用你最熟悉的语言。** 一边打字，一边把词记住。

- **3,800+** 个主题词汇，分日常、学习与政策、商务、印尼生活四类
- 每个词只显示一行释义，语言由你选：中文、印尼语或英语，也可以不显示释义、只练打字；英文定义或其他语言是可选的附加行，释义也可以先隐藏、需要时再看
- **10 个词库，18,600+ 词**（连同主题词汇，全站 22,500+ 词）：6 个英语词库——核心 / 进阶 / 高阶 / 学术（按 Zipf 词频分档）、商务英语与托福；4 个高频词库——中文核心 / 进阶 / 高阶与印尼语
- **160** 篇朗读，逐句照着输入：公共领域经典作品，另有两篇本站原创练习短文
- 中文四步阶梯：**认读**（拼音印在汉字上方）→ **打拼音** → **选汉字** → **输入法**
- 艾宾浩斯间隔复习（1/2/4/7/15/30/60/120 天）、错词本、收藏、学习日历
- 进度存在浏览器里，可导出导入；账号与云同步为可选
- PWA：浏览器打开即用，可安装到手机，打开过的内容可离线使用

适合：学中文或英语的印尼人、学印尼语的中文使用者，以及想练中文、印尼语或英语打字的人。没有应用商店版本、没有 AI 老师、没有直播课、没有广告。

各词库的来源与授权见 [public/data/SOURCES.md](public/data/SOURCES.md)。

---

## Bahasa Indonesia

**Latihan mengetik dan kosakata gratis; kode sumbernya terbuka. Belajar Mandarin, Inggris, atau Indonesia — artinya dalam bahasa yang paling kamu pahami.** Sambil mengetik, kata-katanya ikut hafal.

- **3.800+** kata Kosakata Tematik dalam empat tema: harian, belajar & kebijakan, bisnis, hidup di Indonesia
- Satu baris arti per kata, dalam bahasa pilihanmu: Mandarin, Indonesia, atau Inggris, atau tanpa arti untuk latihan mengetik saja. Definisi Inggris atau bahasa lain bisa ditambahkan, dan arti bisa disembunyikan sampai kamu mengintip
- **10 daftar kata, 18.600+ kata** (lebih dari 22.500 kata di seluruh situs): 6 daftar kata bahasa Inggris — inti / lanjutan / tingkat atas / akademik (per pita frekuensi Zipf), Inggris bisnis, dan TOEFL — serta 4 daftar kata frekuensi: Mandarin inti / lanjutan / tingkat atas dan bahasa Indonesia
- **160** bacaan yang diketik baris demi baris: karya klasik domain publik ditambah dua teks latihan buatan KetikLab
- Tangga Mandarin empat langkah: **Kenali** (pinyin di atas hanzi) → **Ketik pinyin** → **Pilih hanzi** → **Ketik hanzi**
- Pengulangan berjarak (1/2/4/7/15/30/60/120 hari), daftar kata yang salah, favorit, kalender belajar
- Progres tersimpan di browser dan bisa diekspor/diimpor; akun dan sinkronisasi cloud bersifat opsional
- PWA: langsung di browser, bisa dipasang di HP, bagian yang pernah dibuka bisa dipakai offline

Untuk: orang Indonesia yang belajar Mandarin atau Inggris, penutur Mandarin yang belajar bahasa Indonesia, dan siapa pun yang ingin latihan mengetik dalam bahasa Mandarin, Indonesia, atau Inggris. Tidak ada aplikasi di toko aplikasi, tidak ada tutor AI, tidak ada kelas langsung, tidak ada iklan.

Sumber dan lisensi tiap daftar kata ada di [public/data/SOURCES.md](public/data/SOURCES.md).

---

## Development

Vite + React 19 + TypeScript, plain CSS, no backend: a static site on GitHub Pages. Content is JSON under `public/data/`, fetched at runtime, so the bundle does not grow with the content.

```bash
npm install
npm run dev      # local preview
npm run build    # dist/
```

### 部署
GitHub Actions（`.github/workflows/site.yml`）在每次 push 到 `main` 时构建并发布到 GitHub Pages；首次需在仓库 Settings → Pages → Source 选 **GitHub Actions**。构建后 `scripts/build-seo-pages.py` 会生成 `/zh/`、`/id/`、`/en/` 三个语言落地页、每个词库一页静态词表、朗读列表页和完整的 `sitemap.xml`。

### 数据架构（参考 qwerty-learner）
内容不打包进代码，放在 JSON 文件里、运行时由前端 `fetch` 加载：
- 主题词汇（内部 id 仍为 `trio`）：`public/data/words.json`（`Word` 对象数组）
- 考试与高频词库：`public/data/manifest.json` 登记，各词库 `public/data/<id>.json` 按需加载
- 朗读：`public/data/readings.json`（公共领域全文与两篇本站原创练习短文，带作者 / 年代 / 来源 / 授权）
- 拼音与分级：`public/data/zh-pinyin.json`

### 间隔复习（艾宾浩斯 / IndexedDB）
`src/srs.ts` 用 Dexie 在浏览器 IndexedDB 记录每个词的复习状态：答对沿 1/2/4/7/15/30/60/120 天间隔阶梯上升，答错回到起点并很快重现；到期前答对不提前升级。"间隔复习"页显示今日待复习 / 已掌握 / 学习中，可一键复习到期词。

### 内容规则
词汇须中 - 印 - 英语义对齐（非表面直译），优先日常 / 商务 / 印尼生活与公共服务 / 公共政策 / 学术研究。朗读只用公共领域或开放授权全文，逐条记录作者、年代、来源、授权。界面支持三种语言但不混排；释义只显示用户选的一种。

**释义正确优先于释义唯一。** 两个词的首位释义撞车（听到 / 听见 都是 "hear"，本来就是同义词）不是把词挡在库外的理由：卡片本来就把答案印在屏幕上，默写时也留着字位和 TAB 偷看，学习者从来不需要只凭释义行把词造出来。只在某一边的释义**确实写错**时才改它，不要为了凑唯一把对的释义改窄——`src/App.tsx` 对镜像情形（两个英文词共用一个中文答案）写的就是这条：*a gloss is not made worse to keep it unique*。`scripts/check-gloss-collisions.py` 只用来知情和防止重叠变多。

### Content pipeline
- 追加工具：`node scripts/append-batch.mjs [--dry-run] <batch.json>` — 词条支持元组 `[en,id,zh,category,level?]` 或完整对象；自动 schema 校验 + 去重（词按 en/id/zh；朗读按 id 与 title+author）+ 幂等。例句只保留提交时给出的，不再自动生成。
- 发布流程跑在 GitHub Actions 上，不依赖任何本机计划任务：
  - `daily-words.yml`：手动触发（workflow_dispatch）从开放词网中挑选候选词写入 `queue/words.json`，人工校订后由小时任务放出；定时运行已关闭，等生成器的释义质量达标再开。挑不到时明确报错而不是静默通过。
  - `site.yml`：cron 排在每小时第 7 分，但 GitHub 的定时任务不准点，常常几个小时才跑一次（10 月实测约每天 4 次）。`scripts/promote.mjs` 因此按经过的时间放量（约每小时 12 词、每 6 小时 1 篇朗读，词与朗读各有独立时钟，一次最多补 24 小时的量）从 queue 提升到 `public/data/`，每天放出的总量不随运行次数变化；`scripts/snapshot-history.py` 在每次提升后、以及词库规模被手改时记录规模，供 `/ops/` 看板使用。push 到 `main`、手动运行和词库重建完成后一律部署；定时运行只在提升了内容、或 `main` 的最新提交还没上线（没有 `deployed` 状态，比如上次部署失败或被取消）时才部署。
- 词库重建：`scripts/build-en-dicts.py`、`scripts/build-zh-dicts.py`、`scripts/build-toefl-dict.py`（来源与授权见 `public/data/SOURCES.md`）。
  - 中文库只发布两种词条：词网里**以该词为首**的义项，和人工词条。只是"属于"某个义项的词（三千四百多个）写进 `queue/zh-candidates.json` 候审，不上线：它们和同义项的其他词是同一张卡（九个词的英文行都是 "aunt, auntie, aunty"，另有十个共用同一句粗话），义项也只是词网的第一猜测。候选词核对改好后，手动移进词库文件、再跑一次重建就算入库（只写 `name`、`trans`、`idtrans`、`def` 四项；`usphone` 和拼音阶梯表 `zh-pinyin.json` 里的那一条由重建补上，缺了它第 2、3 步练不了），此后重建原样保留。
  - 重建不改动已入库的内容：人工改过的释义记在 `scripts/zh-gloss-fixes.json`，撤下的词连同理由记在 `scripts/zh-withdrawn.json`。生成词条的改动只写进词库文件、不记进这两处，下一次重建就会被冲掉（2026-12-11 的 54 条裁定就这样漏了 49 行，12-14 补记）；人工词条以词库文件本身为准。

### License

The source code is released under the [MIT License](LICENSE).

The word lists and readings under `public/data/` are not covered by that license: each file keeps the license of its source, listed in [public/data/SOURCES.md](public/data/SOURCES.md). In particular `en-toefl.json` is extracted from third-party material with no redistribution license.

源代码采用 [MIT 许可证](LICENSE)。`public/data/` 下的词库与朗读数据不在此列，各文件沿用其来源的授权，详见 [SOURCES.md](public/data/SOURCES.md)；其中 `en-toefl.json` 取自第三方材料，未获再分发授权。
