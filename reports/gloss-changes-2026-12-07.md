# 释义修正 · 2026-12-07

样本：`random.Random(20261207)` 从 words.json 3879 行抽 320 行，另加昨日 KEEP ☆ 3 行（2112 / 2759 / 3612），共 323 行（scratchpad G/sample.tsv，R2 读逆序 sample_rev.tsv）。两位盲读者只见 idx / en / id / zh / pinyin，不见账本、往日报告与对方读数；VG 以 indonesian.json、zh-*.json、en-*.json、wordfreq（id vs ms；zh 整串查表）、历次 gloss-changes 与 vg 报告为证据逐条尝试推翻，并对每个替换做碰撞检查（同 id、同首义、整行重复）。

读者统计：R1 标 16 字段（WRONG 1）、R2 标 24 字段（WRONG 6）；并集 29 字段 / 28 行（zh 10、id 19），两读者同标 11、单读者 18。VG 裁定：AGREE 4 / KEEP 9 / KEEP☆ 9 / OWNER 6 / SPLIT 1（详见 `vg-2026-12-07.md`）。

## 已改（提交 e74ca77，4 行 4 字段：zh 2、id 2）

| idx | en | 字段 | before | after | 理由 |
|---|---|---|---|---|---|
| 1641 | crop | id | tanaman pangan | tanaman | 两读者 DOUBT 且同串；tanaman pangan = 粮食作物，收窄了领首，而词头与 zh 农作物 都是通称；KBBI tanaman 义 1 = tumbuhan yang biasa ditanam orang；wordfreq 5.08 id；无行用 tanaman；推翻 10-30 单读者 OK（两读者汇合即改的 11-17 prioritas 先例）；idSyllables ta·na·man |
| 2112 | outsourcing | zh | 劳务外包 | 外包；劳务外包 | 昨日携带 ☆（12-06 仅 R2），今日 R1 外包 + R2 外包；劳务外包 领首同串 → 2R ☆ 第二次点头即改；en-business outsourcing trans 外包 / idtrans alih daya；劳务外包 是劳务外包这一子类的展开式，按并集规则留作第 2 义；pinyin láo wù wài bāo → wài bāo |
| 2727 | decree | id | dekrit | dekret | 两读者 WRONG 且同串；KBBI 词头为 dekret，dekrit 列为 bentuk tidak baku 转见；en-upper decree idtrans dekret；印尼语释义以 KBBI 为准（11-19 kukuh / kokoh 一线）；wordfreq dekrit 3.21 / dekret 0.00 记录的是非标准拼法的使用量而非规范地位；无行用 dekret；idSyllables dek·ret |
| 3514 | refilling | zh | 再充填；补充；补给 | 再填充；补充；补给 | 两读者 DOUBT 且同串；充填 是牙科 / 矿业技术语体（zh 2.75），填充（3.53）才是通用词，故 再充填 作领首属技术展开式；再填充 已是 #530 refill 的后续义（仅后续义共享）；第 2–3 义不变；pinyin zài chōng tián → zài tián chōng |

机械：zh-renames 315 → 317（劳务外包 → outsourcing、再充填 → refilling，均非 zh 词典词头、均不再为任何行首义），KEYS_FLAG v4.315 → v4.317；zh-pinyin 5145 → 5147（外包 wài bāo|wai bao|4、再填充 zài tián chōng|zai tian chong|4）；idSyllables 重算 2 行；dup_id 26 / dup_zh 首义 48 不变；无新 id 共享、无新首义共享、无整行重复新增；「后续义为他行首义」63 → 64（再填充 既为 refill 后续义又为 refilling 首义，允许的共享）；首义缺 zh-pinyin 1171 → 1169；死汉字孤键 63 不变（劳务外包 仍为第 2 义被引用）。

迁移实测（:4182）：B s7-317 18/18（zh:劳务外包 → zh:trio:outsourcing、zh:再充填 → zh:trio:refilling，flag v4.317，v4.315 设备重跑，二次加载幂等，已标记设备不迁移但 错词本 仍解析旧键）；A migrate 16/16。

## 携带 ☆ 的结果

- 2R ☆ 2112 outsourcing 劳务外包：今日两读者同串 外包 → 已改（上表）。
- 单读者 ☆ 2759 pneumonia id pneumonia：两读者今日皆 OK → 消去。
- 单读者 ☆ 3612 adulteration pemalsuan → pengoplosan：仍只 R2 一人给出（R1 OK，pemalsuan pangan 为标准用法）→ KEEP☆ 第 5 轮（第 7 读）。

## 新 KEEP☆ 9（明日带上）

2R：2038 fun 愉快 → 有趣；愉快（zh-core 愉快 idtrans menyenangkan 与现 id 配对；有趣 为 #2039 interesting 领首）、3525 stagnate terhenti → mandek（三次 KEEP 后首次两读者汇合；KBBI mandek 标 cak，en-academic 用 kemandekan）。单读者：319 outcome 结果；成果、611 insect repellent zh 驱虫剂；驱蚊剂（须与 id 或词头同动）、1083 storefront bagian depan toko（11-25 失效 ★ 复活）、2145 puff count 抽吸次数；口数（与 12-01 2R 改动相反）、2958 exhaustion 疲惫 领首（疲惫 为 zh-renames 键 → tired，须先解钉）、3612（见上）、3753 attract menarik（en-plus attract idtrans menarik；= #2039 的 id）。

## OWNER 6 / SPLIT 1

1144 hari kemerdekaan（大写集，第 2 次两读者同串）；1149 KITAS → kartu izin tinggal terbatas（第 2 次两读者；与 #1150 同动）；1468 NPWP → nomor pokok wajib pajak（连续第 2 次两读者；= #426 的 id）；1678 SIM → surat izin mengemudi（首次两读者；= #388 driver's license 的 id，账本 gloss-1678-sim-vs-388）；2522 dental gigi（第 7 读，R2 WRONG）；3397 cortical korteks → kortikal（形容词词头组，kortikal wordfreq 0.00）。SPLIT：3677 decant zh 倒；轻轻倒出 — R1 滗 / R2 倒出，两读者皆否 倒（过宽、多音、= #1269 pour 后续义），VG 倾向 倒出；滗；轻轻倒出。另：611 insect repellent 两释义（驱蚊剂 / obat nyamuk）彼此一致，错在词头——改词头 mosquito repellent 或 zh+id 同动（pengusir / penangkal serangga，非 penolak serangga 0.00）。

## KEEP 9

611 id obat nyamuk（penolak serangga 0.00）、928 pas naik（12-06 同读者先例）、1321 rindu rumah（4.59 > rindu kampung halaman 4.31；10-29 / 11-24 KEEP）、2198 pastikan（indonesian.json 自有词头；memastikan = #1835 confirm）、3283 pergantian（pergiliran 0.00；zh-plus 交替 idtrans penggantian）、3344 暗指（11-16 改动 + en-toefl；暗示 = #3617 insinuate 领首）、3727 penghuni（penduduk 会与 #3567 inhabitant 整行重复，按规则驳回）、3729 saja（12-04 同论据已驳）、3861 tersisa（12-04 同）。
