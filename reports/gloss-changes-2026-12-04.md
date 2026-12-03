# 释义修正 · 2026-12-04

样本：`random.seed(20261204)` 从 words.json 3879 行抽 320 行，另加昨日 KEEP ☆ 2R 4 行（1844 / 2006 / 3403 / 3823）与单读者 ☆ 14 行（337 / 491 / 594 / 864 / 1030 / 1684 / 2103 / 2245 / 2933 / 3343 / 3353 / 3479 / 3639 / 3796），去重后共 336 行（scratchpad G/sample.tsv，R2 读逆序 sample_rev.tsv）。

两位读者盲读（R1 正序、R2 逆序，互不见对方，不看仓库与先例）：R1 zh OK 321 / UNSURE 15 / WRONG 0，id OK 326 / UNSURE 10 / WRONG 0；R2 zh OK 326 / UNSURE 9 / WRONG 1，id OK 314 / UNSURE 21 / WRONG 1。并集 40 字段 / 35 行（zh 18、id 22），17 字段两读者同标；WRONG 仅 R2 两处（3639 brasserie zh、3796 ignorant id）。VG 独立裁定（先例 prec.out、ledger 释义项 129 条；indonesian.json / zh-* idtrans / en-* idtrans / wordfreq id-ms-zh 核对）：AGREE 8 / KEEP 11 / KEEP☆ 12 / OWNER 6 / SPLIT 3。全表见 vg-2026-12-04.md。

提交 `c1e4fd3`（分支 claude/daily-2026-12-04）：8 行 8 字段改义（zh 4、id 4）——

| i | en | before → after | 理由 | 置信 |
|---|---|---|---|---|
| 942 | punch list | zh 收尾整改清单 → 整改清单；尾项清单 | 两读者皆判现值为临时六字复合（词频 0、无词典条目）、皆领 整改清单（验收文件用语）；尾项清单 留「收尾」义（R1）；钉 收尾整改清单 → punch list；zh-pinyin 新键 整改清单 | 中（0.6） |
| 1842 | whereas in fact | zh 可事实上 → 其实；明明 | 两读者同串、同点出规则：可+事实上 为短语（词频 0、非词头），译的是英文释义而非 padahal；汉印词典 padahal = 其实 / 明明；与 #1829 actually 首义 其实 共享（无其它词形；en / id 皆不同）；钉 可事实上 → whereas in fact | 中（0.6） |
| 1993 | message | zh 讯息 → 消息；信息 | 两读者同串；三轮四读皆领 消息（10-30 R5、11-17 R2、今日 R1+R2）；讯息 为台港倾向，大陆学习者打 消息 / 信息（大陆标准规则）；10-30 扣留仅因唯一性，该规则已废；消息 = #1991 news 首义、信息 = #2009 information 首义（不可避免，皆允许共享）；钉 讯息 → message | 中（0.6） |
| 3343 | sunburn | id terbakar matahari → kulit terbakar matahari | 携带 ☆（12-03 R2 单独，点头即改）；今日两读者同串 = 点头；en sunburn 为名词而 terbakar matahari 为谓语形；印尼健康网站标题用 kulit terbakar matahari（id 4.42）；idSyllables ku·lit ter·ba·kar ma·ta·ha·ri | 中（0.6） |
| 3513 | rummage | id menggeledah → mengaduk-aduk | 两读者同领首、同理由：KBBI menggeledah = 搜查（可疑藏匿物，官方搜查），本行 zh 首义为 翻找；KBBI mengaduk-aduk 义 2 = membongkar-bongkar untuk mencari sesuatu，正是 rummage；id 3.19 / ms 0；membongkar（R1 次义）为 #3276 unearth 首义，取交集；idSyllables me·nga·duk-a·duk | 中（0.6） |
| 3693 | attempt | zh 试图；企图 → 尝试；企图 | 两读者同领 尝试、同理由：id upaya 为名词（indonesian.json upaya = 努力；尝试；措施），试图 仅作动词，卡片所练 zh 译不出自己的 id；en-core attempt trans = 尝试, 企图（即 R1 串）；zh-core 企图 idtrans upaya；尝试 = #1950 try 首义（try / attempt 同义，id 动词 mencoba vs 名词 upaya 有别）；钉 试图 → attempt | 中（0.65） |
| 3709 | importance | id kepentingan → arti penting | 第 4 次两读者同领（11-26、11-27「点头即改」、今日；另 11-05 R2），按 2R 规则视为第二次点头；indonesian.json kepentingan = 利益；重要性，首义为「利益」，kepentingan pendidikan 读作教育的利益；arti penting id 4.98 / ms 3.80；反证：en-core importance idtrans 仍列 kepentingan；无碰撞；idSyllables ar·ti pen·ting | 中（0.6） |
| 3823 | clarify | id menjelaskan → memperjelas | 携带 2R ☆（12-03 两读者同值），今日两读者再次同领 = 第二次点头；en-plus / en-toefl clarify idtrans = memperjelas；mengklarifikasi（本站词典已如此释）；indonesian.json menjelaskan = 解释；说明（explain），本行 zh 为 澄清；反证：zh-core 澄清 idtrans menjelaskan；memperjelas id 3.54 / ms 0；mengklarifikasi（R1 次义）取交集舍去；idSyllables mem·per·je·las | 中（0.65） |

机械处理：行内 pinyin 重算 4 行（942 原无 pinyin 字段，补 zhěng gǎi qīng dān）；idSyllables 重算 4 行（均为音节器输出）；zh-renames +4 钉（收尾整改清单 / 可事实上 / 讯息 / 试图，均非 zh 词典词头、均不再为任何行首义）−0，306 → 310，KEYS_FLAG v4.310；zh-pinyin.json +1（整改清单 L4；其实 / 消息 / 尝试 已有键），5139 → 5140；旧键保留。dup_id 26 不变；dup_zh 首义 45 → 48（其实 / 消息 / 尝试 三处有意共享，practisedOnce 去重：zh 学习者主题词计数 1622 → 1620）；整行重复仍只有 grandma / grandmother（主人项）。

## KEEP ☆（明日优先复读，两读者同值者点头即改）

携带 2R ☆（今日各一位读者点头，仍开）：2006 job 职业 → 工作；职业（R1）· 3403 anvil landasan → paron（R2）。
今日无新 2R（2830 / 3612 两读者皆标但领首不同）。
单读者 ☆ 10：594 deed of establishment 设立契据（第 2 轮，异日异读者同领）· 834 village-owned enterprise 村办企业 · 864 final acceptance serah terima akhir（第 2 轮）· 954 first-level health facility 基层医疗机构；一级医疗机构（VG 倾向）· 1109 shared minibus 小巴 · 2245 owner 所有者；物主（第 2 轮）· 2295 surgery operasi · 2830 exclusion pengecualian；pengucilan（两读者领首不同）· 3612 adulteration pengoplosan（第 4 读）· 3639 brasserie id restoran（第 2 轮；借词 brasserie 被驳）。
昨日携带 ☆ 今日两读者皆 OK 而消去：1844 on the contrary（id + zh）、337 / 491 / 1030 / 1684 / 2103 / 2933 / 3353 / 3479。

## KEEP（驳回 / 先例）

372 borrow 借入（与 #373 lend 借出 成对，裸 借 方向不明；en-plus 列 借入）· 2774 akin sejenis（zh-core 类似 idtrans sejenis；serupa = #2505 alike）· 3066 reasoned（与 en-academic 完全一致；的 族主人规则）· 3181 reorganize merombak（KBBI 义 2 merombak kabinet = 改组）· 3365 piecemeal sedikit-sedikit（先例；sedikit demi sedikit = #2191）· 3605 underdevelopment 不发达（11-20 同读者同候选 KEEP）· 3655 curio barang langka（11-18 先例；zh-upper 珍品 idtrans benda langka）· 3729 merely id saja（先例 ×3）与 zh 仅（自由副词 5.17）· 3842 behold memandang（KBBI melihat dan memperhatikan ↔ 注视）· 3861 residual tersisa（形容词；sisa = #3005 residue）。

## SPLIT（两读者皆否现值、领首不同，交主人）

942 punch list id daftar perbaikan akhir（R1 daftar cacat / R2 daftar pekerjaan sisa；VG 倾向 daftar cacat）· 3639 brasserie zh 法式小餐馆；啤酒馆（昨日 a1e867b 刚改；今日两读者皆称领首为定义片段：R1 仅对调两义、R2 WRONG 小酒馆；啤酒餐厅；四读中 啤酒馆 三次出现，VG 倾向 啤酒馆；法式小餐馆；同日翻转不改，交主人）· 3796 ignorant id jahil（三次 KEEP 后首次两读者否：日常义为 usil；R1 tidak tahu / R2 tidak tahu apa-apa；ms 3.53 / id 3.46 非马来独有；en-plus ignorant idtrans bodoh, tidak tahu, awam；若改 VG 倾向 tidak tahu；awam）。

## OWNER（既有，新读数）

87 closed zh 关闭（R1 第 4 读 关门；标牌对 #86/#87 风格项）· 3089 bathtub id bak rendam（11-23 由 bak mandi 改来、VG 当时即交主人可回退；今日两读者皆 bak mandi，4 : 2 指称 vs 用频）与 zh 浴盆；浴缸；澡盆（两读者皆领 浴缸 3.58；若点头最小改动 浴缸；浴盆；澡盆）· 3268 ulcer borok（第 8 读 tukak，两读者；zh-upper 溃疡 idtrans borok）· 3354 amenable id rela（R2 penurut）与 zh（R2 仅要求对调 顺从的 领首）。不在样本：1614 / 1884 / 3517 / 820 / 1533 / 1752 / 2522 / 3552 / 3691 / 1799 / 3419。
