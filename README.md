# KetikLab

**Free typing and vocabulary practice; its code is open source. Learn Chinese, English or Indonesian, with meanings in the language you know best.**
Type words and classic readings; the site teaches you the vocabulary while you type.

🌐 **https://ketiklab.com** · [中文](https://ketiklab.com/zh/) · [Bahasa Indonesia](https://ketiklab.com/id/) · [English](https://ketiklab.com/en/)

[![Build and deploy](https://github.com/susilisma/ketiklab/actions/workflows/site.yml/badge.svg)](https://github.com/susilisma/ketiklab/actions/workflows/site.yml)

![KetikLab — pinyin above the character, meaning in your language](public/og.png)

## What is in it

Counts as of 2026-12-24. New words are generated in batches, reviewed one by one, and released by the hourly job (see *Content pipeline* below).

| | |
|---|---|
| Words by Topic | **3,800+** words in four topics: daily, study & policy, business, life in Indonesia |
| Meanings | One meaning line per word, in the language you pick: Chinese, Indonesian or English, or none for typing only. An English definition or the other languages are opt-in extras, and meanings can be hidden until you peek |
| Word lists | **10 lists, 21,000+ words** (24,900+ across the site together with Words by Topic): 6 English lists — core / intermediate / advanced / academic (by Zipf frequency band), Business English and TOEFL — and 4 frequency lists: Chinese core / intermediate / advanced and Indonesian |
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
- **10 个词库，21,000+ 词**（连同主题词汇，全站 24,900+ 词）：6 个英语词库——核心 / 进阶 / 高阶 / 学术（按 Zipf 词频分档）、商务英语与托福；4 个高频词库——中文核心 / 进阶 / 高阶与印尼语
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
- **10 daftar kata, 21.000+ kata** (lebih dari 24.900 kata di seluruh situs): 6 daftar kata bahasa Inggris — inti / lanjutan / tingkat atas / akademik (per pita frekuensi Zipf), Inggris bisnis, dan TOEFL — serta 4 daftar kata frekuensi: Mandarin inti / lanjutan / tingkat atas dan bahasa Indonesia
- **160** bacaan yang diketik baris demi baris: karya klasik domain publik ditambah dua teks latihan buatan KetikLab
- Tangga Mandarin empat langkah: **Kenali** (pinyin di atas hanzi) → **Ketik pinyin** → **Pilih hanzi** → **Ketik hanzi**
- Pengulangan berjarak (1/2/4/7/15/30/60/120 hari), daftar kata yang salah, favorit, kalender belajar
- Progres tersimpan di browser dan bisa diekspor/diimpor; akun dan sinkronisasi cloud bersifat opsional
- PWA: langsung di browser, bisa dipasang di HP, bagian yang pernah dibuka bisa dipakai offline

Untuk: orang Indonesia yang belajar Mandarin atau Inggris, penutur Mandarin yang belajar bahasa Indonesia, dan siapa pun yang ingin latihan mengetik dalam bahasa Mandarin, Indonesia, atau Inggris. Tidak ada aplikasi di toko aplikasi, tidak ada tutor AI, tidak ada kelas langsung, tidak ada iklan.

Sumber dan lisensi tiap daftar kata ada di [public/data/SOURCES.md](public/data/SOURCES.md).

---

## Development

Vite + React 19 + TypeScript, CSS in `src/globals.css` (Tailwind v4 is imported): a static site on GitHub Pages. The optional accounts use Supabase (`supabase/schema.sql`). Content is JSON under `public/data/`, fetched at runtime, so the bundle does not grow with the content.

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
- 拼音与分级：`public/data/zh-pinyin.json`（主题词按 wordfreq 词频分四级，由 `scripts/build-zh-dicts.py` 写入；新增主题词后要跑一次，没有分级的词只在“输入法”一级出现）

### 间隔复习（艾宾浩斯 / IndexedDB）
`src/srs.ts` 用 Dexie 在浏览器 IndexedDB 记录每个词的复习状态：答对沿 1/2/4/7/15/30/60/120 天间隔阶梯上升，答错回到起点并很快重现；到期前答对不提前升级。"间隔复习"页显示今日待复习 / 已掌握 / 学习中，可一键复习到期词。

### 内容规则
词汇须中 - 印 - 英语义对齐（非表面直译），优先日常 / 商务 / 印尼生活与公共服务 / 公共政策 / 学术研究。朗读只用公共领域或开放授权全文，逐条记录作者、年代、来源、授权。界面支持三种语言但不混排；释义只显示用户选的一种。

**中文卡片不能共用首位释义。** 学习者看着一行释义打出中文词（释义语言选英语时这一行是 `trans`，选印尼语时是 `idtrans`，默认跟着界面语言，界面也是中文时跟浏览器语言，都不合适就由学习者自己选；行首是第一项），两张卡首位释义相同，就是一个提示对应两个答案。撞车时由更常用的词保留这个释义，较少用的那个改用一个同样正确、更窄的释义（事态 用 "state of affairs"，把 "situation" 留给 情况）；不能为了唯一把释义写错，也不能改成不是该词主要意思的义项。词网带来的旧撞车逐批清理，新的改动不许再加：`scripts/check-gloss-collisions.py --check` 只看本分支相对 main 分叉点新增的撞车，中文库里有一处 Build check 就失败；直接推到 main 的提交由 Build and deploy 对照推送前的 main 再查一遍（不拦部署，但整次运行标红），中文词库重建若会新增撞车就不推送。

### Content pipeline
- 追加工具：`node scripts/append-batch.mjs [--dry-run] <batch.json>` — 词条支持元组 `[en,id,zh,category,level?]` 或完整对象；自动 schema 校验 + 去重（词按 en/id/zh；朗读按 id 与 title+author）+ 幂等。例句只保留提交时给出的，不再自动生成。
- 发布流程跑在 GitHub Actions 上，不依赖任何本机计划任务：
  - `daily-words.yml`：手动触发（workflow_dispatch）从开放词网中挑选候选词写入 `queue/words.json`，人工校订后由小时任务放出；定时运行已关闭，等生成器的释义质量达标再开。挑不到时明确报错而不是静默通过。
  - `site.yml`：cron 排在每小时第 7 分，但 GitHub 的定时任务不准点，常常几个小时才跑一次（10 月实测约每天 4 次）。`scripts/promote.mjs` 因此按经过的时间放量（约每小时 12 词、每 6 小时 1 篇朗读，词与朗读各有独立时钟，一次最多补 24 小时的量）从 queue 提升到 `public/data/`，每天放出的总量不随运行次数变化；`scripts/snapshot-history.py` 在每次提升后、以及词库规模被手改时记录规模，供 `/ops/` 看板使用。push 到 `main`、手动运行和词库重建完成后一律部署；定时运行只在提升了内容、或 `main` 的最新提交还没上线（没有 `deployed` 状态，比如上次部署失败或被取消）时才部署。
- 词库重建：`scripts/build-en-dicts.py`、`scripts/build-zh-dicts.py`、`scripts/build-toefl-dict.py`（来源与授权见 `public/data/SOURCES.md`）。
  - 中文库只发布两种词条：词网里**以该词为首**的义项，和人工词条。"为首"并不说明义项对：omw-cmn 把同一义项的词按码位排序（约两万个多词义项里只有 24 个例外，如 蚝 排在 牡蛎 前面），排第一几乎纯属字形（以为 排在 认为 前面、变成 排在 成为 前面都是这样来的）；守着这条线，是因为这些行一直在库里、逐批核对过。只属于某个义项、尚未入库的词写进 `queue/zh-candidates.json` 候审，不上线：它们和同义项的其他词共用一张卡（九个词的英文行都是 "aunt, auntie, aunty"，另有十个共用同一句粗话），义项也没人核对过。候选词核对改好后**追加到词库文件末尾**（只写 `name`、`trans`、`idtrans`、`def` 四项，首位释义不能和库里任何一行撞车），合入 main 后在 Actions 里手动运行 "Rebuild Chinese word libraries"：重建补上 `usphone` 和拼音阶梯表 `zh-pinyin.json` 里的那一条（缺了它第 2、3 步练不了），并把它移出候选，此后原样保留。候选词上的钉子、撤词、`pinyin-fixes.json` 里的读音也都要重建一次才生效。
  - 重建不改动已入库的内容：人工改过的释义记在 `scripts/zh-gloss-fixes.json`（改库文件时把同一个值也写进去），撤下的词连同理由记在 `scripts/zh-withdrawn.json`，人工词条的释义以词库文件本身为准；每个词条（人工词条也一样）的 `usphone` 每次重建都由 pypinyin 加 `scripts/pinyin-fixes.json` 重新生成，读音只能改在 `pinyin-fixes.json` 里（词库文件里的读音同时改成同一个值，否则重建会把它列为改动而停下，要勾 "allow changes"）。重建若发现已发布的内容会变（释义、定义、读音，或某个生成词条被直接删掉而没有撤词），就在写入任何文件之前停下并列出来：那多半是只改了库文件、没记到重建读取的地方，照写会被冲掉（2026-12-11 的 54 条裁定就这样漏了 49 行，12-14 补记）。确实要改时，运行时勾选 "allow changes"；勾了它而推送时 main 已经变了，重建会停下，再运行一次即可。要读的文件缺了或读不出来，重建也会停下，不会当成空的。
- 英文音标：新增或改名的英文词条、主题词跑一次 `python3 scripts/ipa.py --fill`（需要 `pip install wordfreq==3.1.1 cmudict==1.1.3`）；脚本说没有读音的词，把读音写进 `scripts/ipa-fixes.json` 再跑一次。不要直接改词库里的音标，重建会覆盖；`scripts/check-ipa.py` 在每次推送时检查。

### License

The source code is released under the [MIT License](LICENSE).

The word lists and readings under `public/data/` are not covered by that license: each file keeps the license of its source, listed in [public/data/SOURCES.md](public/data/SOURCES.md). In particular `en-toefl.json` is extracted from third-party material with no redistribution license.

源代码采用 [MIT 许可证](LICENSE)。`public/data/` 下的词库与朗读数据不在此列，各文件沿用其来源的授权，详见 [SOURCES.md](public/data/SOURCES.md)；其中 `en-toefl.json` 取自第三方材料，未获再分发授权。
