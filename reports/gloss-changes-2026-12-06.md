# 释义修正 · 2026-12-06

样本：`random.seed(20261206)` 从 words.json 3879 行抽 320 行，另加昨日 KEEP ☆ 2R 1 行（1802）与单读者 ☆ 6 行（594 / 834 / 3200 / 3566 / 3612 / 3639），去重后共 327 行（scratchpad G/sample.tsv，R2 读逆序 sample_rev.tsv）。两位盲读者只见 idx / en / id / zh / category / level，不见账本与往日报告；VG 以 indonesian.json、zh-*.json、en-*.json、wordfreq（id vs ms；zh 整串查表）、历次 gloss-changes 与 vg 报告为证据逐条尝试推翻，并对每个替换做碰撞检查（同 id、同首义、整行重复）。

读者统计：R1 标 20 字段（WRONG 9）、R2 标 17 字段（WRONG 6）；并集 25 字段 / 21 行（zh 10、id 15），两读者同标 12、单读者 13。VG 裁定：AGREE 2 / KEEP 8 / KEEP☆ 3 / OWNER 12 / SPLIT 0（详见 `vg-2026-12-06.md`）。

## 已改（提交 e2dfa48，2 行 2 字段，均为 zh）

| idx | en | 字段 | before | after | 理由 |
|---|---|---|---|---|---|
| 1481 | grill | zh | 炭烤 | 烤；烧烤 | 两读者 WRONG 且同串；炭烤（wordfreq 1.58）只是「炭火烤」，收窄了领首；烤（4.24）是与 id membakar 对应的通用动词；了结 11-21 以来的领首次序 SPLIT；行原无 pinyin 字段，补 kǎo |
| 3467 | foolhardy | zh | 愚勇；有勇无谋；莽撞 | 鲁莽的；有勇无谋；莽撞 | 两读者 WRONG 且领首同为 鲁莽的；愚勇（1.03）是罕用名词，现值逐字抄自 en-upper reckless 的 trans；形容词词头依 10-10 的 决定带 的；后续义取并集（R2 串） |

机械：zh-renames 313 → 315（炭烤 → grill、愚勇 → foolhardy，均非 zh 词典词头、均不再为任何行首义），KEYS_FLAG v4.313 → v4.315；zh-pinyin 5143 → 5145（烤 kǎo|kao|4、鲁莽的 lǔ mǎng de|lu mang de|4）；无 id 改动故无 idSyllables 重算；新首义无碰撞、无整行重复；旧键 炭烤 / 愚勇 留在 zh-pinyin（与 12-05 做法一致，孤键 62 → 63）。

## 携带 ☆ 的结果

- 2R ☆ 1802 freight forwarder perusahaan ekspedisi：两读者今日皆 OK → 消去（12-01 KBBI 义项 2 的 KEEP 维持）。
- 单读者 ☆ 594 设立契据（第 3 轮）、834 村办企业（第 2 轮）、3200 aba zh 罩袍、3566 anemic anemia、3639 brasserie id restoran（第 3 轮）：两读者今日皆 OK → 消去 5 项。
- 单读者 ☆ 3612 adulteration pengoplosan：仍只 R2 一人给出 → KEEP☆ 第 4 轮（第 6 读）。
- 携带 SPLIT 3639 brasserie zh：今日只 R2 否现值（小酒馆 领首，第 3 次）→ 留主人，倾向不变（啤酒馆；法式小餐馆）。

## KEEP ☆（明日带上）

单读者 3：2112 outsourcing zh 劳务外包 → 外包；劳务外包（en-business outsourcing trans 外包 ↔ alih daya；收窄领首规则需第二读者）、2759 pneumonia id → radang paru-paru（本土词优先条款，wordfreq 3.78 vs 3.58，KBBI 两者皆收；若第二读者加入即属借词组）、3612 adulteration id → pengoplosan（第 4 轮）。

## OWNER（新读数，点头即改）

- **250 change money（新）**：两读者皆指词头读作「换钱」而 id uang kembalian / zh 找零 为「找回的零钱」——词头 = 进度键；可改词头（change (returned)）保留释义，或改词头 exchange money 并取 R2 的 menukar uang / 换钱。
- **1799 past due**：zh 第二次两读者同串 逾期；逾期未付；id 两读者皆否现值但领首不同（R1 tertunggak、R2 lewat jatuh tempo；后者会使 #1799 与 #1055 overdue 整行重复，驳回）。两条路：(a) 词头改 arrears（zh 欠款；拖欠款；逾期欠款）；(b) 形容词路 zh 逾期；逾期未付 + id tertunggak。
- **1468 NPWP → nomor pokok wajib pajak**：首次两读者同给展开式；该展开式已是 #426 tax identification number 的 id（同词对，参 #1678 SIM / #388），合并或保留由主人定。
- **1877 PKWTT → perjanjian kerja waktu tidak tertentu**：第二次两读者同给（第 4 读）；#1876 PKWT 须同步。
- **868 pengesahan tahunan STNK**：R2 展开 pengesahan tahunan surat tanda nomor kendaraan；#389 已用全称（家族不一致）。
- **759 t-test 均值检验**：两读者分歧（t检验 / 均值差异检验）；zh-pinyin.json 已含 t检验 / P值 / X光 键，拉丁字母路线不需新 pinyin 键。
- 1095 pembayaran QRIS（仅形式异议）、2522 dental（gigi 第 6 读）、3200 aba abaya（R2；abaya 非 KBBI、wordfreq 0）、3639 brasserie zh（见上）。
- KEEP 行里给主人的注记：3140 morbid id——en-academic idtrans = mengerikan、wordfreq 0（第 3 单读）。

## KEEP 8（驳回或先例已定）

928 pas naik（Badan Bahasa 对应词，唯一替代为被禁借词且读者未给串）、1481 id membakar（11-21 KEEP；memanggang = #1480 bake）、2389 istimewa（en-core / en-toefl idtrans 领首 istimewa；luar biasa = #3702 incredible）、2976 耗尽；枯竭 与 3140 病态；不健康（单读者仅「缺 的」不算错：outer / systematic 11-15、blooming 11-18、ascending 11-21 先例）、3140 id morbid（11-06 + 11-21 KEEP）、3207 jug 小壶；小罐（11-12 KEEP；en-academic jug trans 同）、3525 terhenti（11-04 对 mandek 的 KEEP；mandek 0.00、KBBI cak）。
