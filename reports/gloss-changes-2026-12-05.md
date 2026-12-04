# 释义修正 · 2026-12-05

样本：`random.seed(20261205)` 从 words.json 3879 行抽 320 行，另加昨日 KEEP ☆ 2R 2 行（2006 / 3403）与单读者 ☆ 10 行（594 / 834 / 864 / 954 / 1109 / 2245 / 2295 / 2830 / 3612 / 3639），去重后共 331 行（scratchpad G/sample.tsv，R2 读逆序 sample_rev.tsv）。

两位读者盲读（R1 正序、R2 逆序，互不见对方，不看仓库与先例）：R1 id OK 315 / UNSURE 13 / WRONG 3，zh OK 324 / UNSURE 7 / WRONG 0；R2 id OK 315 / UNSURE 14 / WRONG 2，zh OK 321 / UNSURE 10 / WRONG 0。并集 35 字段 / 28 行（zh 14、id 21），15 字段两读者同标；WRONG 三处皆为既有主人项（1862 / 1863 SPT 大写、3093 vaginal 形容词词头组）。VG 独立裁定（先例 prec.out、ledger 释义项 133 条；indonesian.json / zh-* idtrans / en-* idtrans / wordfreq id-ms-zh 核对；jieba 未装，zh 词频按整串查表）：AGREE 4 / KEEP 12 / KEEP☆ 7 / OWNER 11 / SPLIT 1。全表见 vg-2026-12-05.md。

提交 `5668863`（分支 claude/daily-2026-12-05）：4 行 4 字段改义（zh 3、id 1）——

| i | en | before → after | 理由 | 置信 |
|---|---|---|---|---|
| 1862 | periodic tax return | zh 月度纳税申报 → 定期纳税申报 | 两读者同串同理：词头 periodic / id masa 为「期」，月度 把范围收窄为按月（UU KUP：masa pajak = 一个月或其它期间）；与 #1863 年度纳税申报 对称；id SPT masa 属大写集主人项未动；行原无 pinyin 字段，补 dìng qī nà shuì shēn bào；zh-pinyin 新键 | 中（0.6） |
| 3137 | unison | zh 一致 → 齐声；一致 | 两读者同串：id serentak = 一齐、同时（齐声回答），一致 单用读作 konsisten；一致 留次义（en-academic unison 一致）；钉 一致 → unison；zh-pinyin 新键 齐声 | 中（0.6） |
| 3403 | anvil | id landasan → paron | 携带 2R ☆（12-03 两读者、12-04 R2），今日两读者再次同给 = 第二次点头；KBBI paron = landasan tempa，landasan 为泛义底座（zh 铁砧 已定义）；paron 词频 0 记录在案；idSyllables pa·ron | 中（0.55） |
| 3529 | clammy | zh 冷湿；冷而黏 → 湿冷的；黏湿的 | 两读者同串：冷而黏 为释义片段，冷湿（1.16）为 湿冷（2.65）罕用倒序；形容词加 的 依 10-10 决定；id lembap dingin 两读者同给 lembap 但 VG 驳回（lembap = #1352 humid 的 id，Echols-Shadily clammy = lembab dan dingin）；钉 冷湿 → clammy；zh-pinyin 新键 湿冷的 | 中（0.6） |

机械处理：行内 pinyin 重算 3 行；idSyllables 重算 1 行；zh-renames +3 钉（月度纳税申报 / 一致 / 冷湿，均非 zh 词典词头、均不再为任何行首义），310 → 313，KEYS_FLAG v4.313；zh-pinyin.json +3（定期纳税申报 / 齐声 / 湿冷的 L4），5140 → 5143；旧键保留（孤键 61 → 64）。dup_id 26 不变（paron 无碰撞）；dup_zh 首义 48 不变（齐声 / 湿冷的 / 定期纳税申报 皆无他行首义）；整行重复仍只有 grandma / grandmother（主人项）。

## 携带 ☆ 结果

- 2R ☆ 2006 job 工作；职业 → 今日两读者皆 OK → 消去。
- 2R ☆ 3403 anvil paron → 两读者再次 paron = 第二次点头 → 已改。
- 单 ☆ 594 设立契据（R2 独给，第 3 轮）、834 村办企业（R2 独给，第 2 轮）、3612 pengoplosan（R2，第 3 轮）、3639 id restoran（R2，第 3 轮）→ 续 ☆。
- 单 ☆ 864 / 954 / 1109 / 2245 / 2295 / 2830 → 两读者皆 OK → 消去。
- 携带 SPLIT 3639 brasserie zh → 两读者再否领首、领首再异（R1 啤酒馆；法式小餐馆 / R2 小酒馆；法式餐馆）→ SPLIT 第 2 轮，VG 倾向不变 啤酒馆；法式小餐馆。942 punch list id / 3796 ignorant id 不在今日样本，仍待主人。

## KEEP ☆（明日优先复读，两读者同值者点头即改）

新 2R ☆：**1802 freight forwarder ekspedisi → perusahaan ekspedisi**（首次两读者同串；KBBI ekspedisi 义 2 = perusahaan pengangkutan barang 撑住现值，精度之争；第二次两读者点头即改）。
单读者 ☆ 6：594 deed of establishment 设立契据（第 3 轮；#1760 deed = akta → 契据 内部一致）· 834 village-owned enterprise 村办企业（第 2 轮）· 3200 aba zh 罩袍；阿拉伯长袍（随主人 gamis / abaya 之决）· 3566 anemic id anemia（anemis 词频 0；形容词词头组之虑）· 3612 adulteration pengoplosan（第 3 轮，第 5 读）· 3639 brasserie id restoran（第 3 轮）。

## KEEP（驳回 / 先例）

781 liquidated damages id ganti rugi yang telah ditetapkan（单读者，两串皆关系从句，法规用语为现值）与 zh 约定损害赔偿（11-11 同候选 KEEP；违约金 为 #502 penalty 第三义）· 807 corkscrew pembuka gabus（kotrek 词频 0，A2 日常词；与 #806 pembuka botol 平行）· 1610 landmark tengara（R2 明确支持现值；markah tanah 马来独有）· 2085 suddenly happen id mendadak 与 zh 突然；冷不防；突如其来（11-03 四方共识；缺陷在英文词头本身——主人项）· 2117 data validity 数据效度（11-24 KEEP；效度 家族 #439 / #1885 / #1886 / #2182）· 2167 compensation pay 权利补偿金（UPH 法定三项之一的汉译；09-15 同点保留）· 2509 haven tempat berlindung（en-plus idtrans 即此；suaka = #2694 sanctuary）· 3137 unison id serentak（keserentakan 为名词化，R1 独给）· 3529 clammy id lembap dingin（两读者同给 lembap 但 = #1352 humid 的 id）· 3594 resuscitate 复苏；苏醒（R2 独给 抢救；使复苏，zh-upper 复苏 idtrans 即 resuscitate 义）。

## OWNER（既有，新读数）

1862 / 1863 SPT masa / SPT tahunan（大写集主人项 words-id-values-with-capitals-and-digit；第二次两读者同给展开式 surat pemberitahuan masa / tahunan；注意 #625 tax return 已 = surat pemberitahuan tahunan，若展开需与 #625 合看）· 2098 disposable vape（借词组，R1 第 5 读 rokok elektrik sekali pakai）· 2890 legalize melegalkan（第 3 轮两读者同值，6 读皆 melegalkan；mengesahkan ms 4.59 > id 3.48）· 3093 vaginal id vagina（形容词词头组，新行；KBBI 有 vaginal (a) 但词频 0）· 3200 aba id gamis → abaya（11-06 项，首次两读者同给）· 3271 dissuade mencegah（11-25 项，R2 membujuk agar tidak）· 3379 rupiah 印尼卢比 → 印尼盾；印尼卢比（09-25 项，R1；indonesian.json / 词频 / 大陆规则皆倾向 印尼盾）· 3384 liberalize melonggarkan → meliberalisasi（第 2 轮两读者同值）· 3552 coiling spiral → melingkar（11-13 项，首次两读者同值，VG 现倾向 melingkar）· 3748 frequent acap → sering（11-24 起主人项，6 读 sering vs 3 读 kerap，VG 撤回 kerap 倾向）。

## SPLIT

3639 brasserie zh 法式小餐馆；啤酒馆（第 2 轮；改后四读皆否领首；R1 啤酒馆；法式小餐馆 / R2 小酒馆；法式餐馆；VG 倾向 啤酒馆；法式小餐馆）。
