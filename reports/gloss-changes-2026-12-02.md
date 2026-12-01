# 释义修正 · 2026-12-02

样本：`random.seed(20261202)` 从 words.json 3879 行抽 320 行，另加昨日 KEEP ★ 2（1037 / 3341）、☆ 7（954 / 1465 / 2070 / 3202 / 3563 / 3640 / 3804）与 SPLIT 3（349 / 665 / 1823），去重后共 332 行（scratchpad G/sample.tsv，R2 读逆序 sample_rev.tsv）。

两位读者盲读（R1 正序、R2 逆序，互不见对方，不看仓库与先例）：R1 zh OK 321 / UNSURE 10 / WRONG 1，id OK 325 / UNSURE 7 / WRONG 0；R2 zh OK 325 / UNSURE 6 / WRONG 1，id OK 321 / UNSURE 9 / WRONG 2。并集 25 字段 / 24 行（zh 13、id 12），11 字段两读者同标。VG 独立裁定（读全部先例 prec.out、ledger 释义项 148 条；数据核对 vgcheck.py：伙伴字段、词典词头、zh-renames 键与目标、zh-pinyin 存在与等级、pypinyin、wordfreq id/ms、字符规则、整行重复）：**AGREE 6（zh 3 + id 3）· KEEP 9（☆ 3）· OWNER 9 · SPLIT 1**。全表见 `reports/vg-2026-12-02.md`。主代理逐项复核 6 项后套用（G/apply.py：紧凑序列化往返字节断言 → 改字段 → 行内 pinyin / idSyllables 重算 → 退场首义钉入 zh-renames（词典词头豁免、仍为他行首义不钉）→ 成为活首义的旧钉删除 → zh-pinyin 增条并继承退场首义等级（无可继承则 4）→ 钉键不得为活首义 → 钉值须为现有 en 词头）。

提交 `04df4a0`（分支 claude/daily-2026-12-02，已合入 main）：6 行 6 字段改义（zh 3、id 3）——

| i | en | before → after | 理由 | 置信 |
|---|---|---|---|---|
| 665 | population administration | zh 人口行政 → 户籍管理；人口行政 | 携带 SPLIT（11-29 → 12-01）；11 次读取全部称 人口行政 为直译，今日首次同一轮两读者同领首 户籍管理（户籍管理 为 KTP/KK 登记职能的大陆用词）；VG 放弃 人口管理 倾向；钉 人口行政 → population administration；zh-pinyin + 户籍管理 hù jí guǎn lǐ（L4）；行内 pinyin 新增 | 中低（本批最低） |
| 1037 | souvenir | zh 伴手礼 → 纪念品；伴手礼 | 携带 ★（11-30 两读者同串，VG 以 id oleh-oleh 驳回）；今日再度同串 = 连续第二轮两读者；规则锚点是英文词头：souvenir 一般词为 纪念品（zh-plus 纪念品 ↔ suvenir / cendera mata）；伴手礼 保留为次义承接 oleh-oleh；钉 伴手礼 → souvenir；行内 pinyin jì niàn pǐn | 中 |
| 2910 | enclosure | id kurungan → kandang | 两读者同值；zh 围场；围栏 = 围起的动物场地；KBBI kurungan = sangkar / tempat tahanan（笼 / 拘禁，ms 4.31 > id 3.66 偏马来），kandang = ruang berpagar tempat memelihara binatang（id 4.64）；与 #3408 hutch（zh 笼）共享 id，正确共享非整行重复；idSyllables kan·dang | 中高 |
| 3202 | binder | id map → ordner | 携带 ☆（11-26 R1、11-30 R2）；今日两读者同值；zh 活页夹 = 活页夹；KBBI map = 任何文件夹，ordner = map besar bertulang（办公用词，荷兰借词 wordfreq 0.00）；idSyllables 手改 ord·ner（音节器 VC·CCV 规则误切为 or·dner） | 中 |
| 3640 | encroach | zh 侵害；侵犯 → 侵占；蚕食；侵犯 | 携带 ☆（11-30 R2，VG 倾向读者）；今日两读者同串（3 次读取一致）；id merambah = 侵入 / 开垦 → 侵占 / 蚕食；侵害 = infringe/harm；侵犯 留第三义；钉 侵害 → encroach；zh-pinyin + 侵占 qīn zhàn（L4）；行内 pinyin → qīn zhàn | 中 |
| 3688 | marriage | id nikah → pernikahan | 两读者同值（11-05 KEEP 因新证据反转）：indonesian.json nikah = 结婚（行为），pernikahan = 婚姻；结婚；zh-core 婚姻 idtrans [pernikahan, perkawinan] 与本行 zh 婚姻（状态）一致；study A1 日常名词；与 #997 wedding（zh 婚礼）共享 id，正确共享；idSyllables per·ni·ka·han | 中 |

机械处理：行内 pinyin 重算 3 行（665 hù jí guǎn lǐ 新键、1037 jì niàn pǐn 新键、3640 qīn zhàn）；idSyllables 重算 3 行（3202 手改）；zh-renames +3 钉（人口行政 / 伴手礼 / 侵害，均非词典词头）−0，293 → 296，KEYS_FLAG v4.296；zh-pinyin.json +2（户籍管理 / 侵占，退场首义 人口行政 L4 继承、侵害 无条目 → L4；纪念品 已有），5127 → 5129。**新共享 2（id）**：kandang ↔ #3408 hutch、pernikahan ↔ #997 wedding——均为正确共享，practisedOnce 各练一次（V s4 实测词库格与阶梯各一卡）；dup_id 24 → 26、dup_zh 45 不变；无整行重复。E check_work：仅基线差（dup_id 26、zh_pinyin 5129、orphan 114（+人口行政、伴手礼）、renames 296、4d 1179）。迁移实测（V s4-gloss.js）：v4.293 设备上 zh:人口行政 → zh:trio:population administration、zh:伴手礼 → zh:trio:souvenir、zh:侵害 + 裸 侵害 → zh:trio:encroach（合并 reps 5 lapses 3），旗标 v4.296；词库搜 纪念品 出卡、拼音 jì niàn pǐn。

## KEEP ☆（明日优先复读，点头即改）

☆ 3：1121 chili paste 辣椒酱；参巴酱（R1 单独；参巴 为马新音译，indonesian.json sambal = 辣椒酱；VG 倾向读者）· 2070 implementation gap 执行差距；执行落差（R1 单独，第 3 轮；5 次读取全领 执行差距，VG 以 政策执行落差 为大陆用法扣留）· 3341 guidebook buku panduan（★ 降 ☆：今日仅 R1；精确性非错误）。
KEEP 其余 6：392 boarding fee（随 #349）、786 akta cerai（两种官方用法）、795（借词组，OWNER 规则）、2590 gestur（isyarat 为日常词）、3233 meruncing（动词）、3704 biasa（语域偏好）。

## OWNER（新 2 + 既有）与 SPLIT（1）

OWNER 新：1799 past due zh（两读者同领首 逾期；形容词词头组 + 逾期 为 #1055 overdue 首义 + id tunggakan 为名词 arrears——行设计问题；可选 R2 串 逾期；逾期未付；逾期欠款 或改词头 arrears）、3419 catwalk zh（两读者同 T台，VG 同意事实——T台 大陆、伸展台 台湾——但含拉丁字母违字符规则；纯汉字最小改法 伸展台 单义、删 展示台）。
OWNER 既有读数：820 masa pemeliharaan（第 7 读）、1533 hotspot（第 4 读，借词组）、1752 x-ray X光（连续第 3 轮两读者 WRONG，字符规则；纯汉字选项 爱克斯光；爱克斯射线；伦琴射线）、2522 gigi（第 5 读）、3552 gulungan（第 2 读）、3691 evening zh 晚上（与 #22 night 共享）/ id 新候选 sore（与 #2266 afternoon 共享，R2 仍 malam）。
SPLIT：349 boarding house zh 第 2 轮（寄宿公寓 R1 vs 出租房 R2 领首互换，两读者皆判 寄宿房 为生造；VG 倾向 出租房 / 出租屋 领首；姊妹行 #392 寄宿房租 应同步）。

## 今日旗标结果

携带 ★ 2：1037 → AGREE 关闭；3341 → ☆。携带 ☆ 7：3202 / 3640 → AGREE 关闭；2070 → ☆ 第 3 轮；954 / 1465 / 3563 / 3804 → 两读者皆 OK，消退。携带 SPLIT 3：665 → AGREE 关闭；349 → SPLIT 第 2 轮；1823 → 两读者皆 OK，消退。
