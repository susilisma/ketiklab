# 释义修正 · 2026-12-03

样本：`random.seed(20261203)` 从 words.json 3879 行抽 320 行，另加昨日 KEEP ☆ 3（1121 / 2070 / 3341）与 SPLIT 349（姊妹行 392 随行），去重后共 324 行（scratchpad G/sample.tsv，R2 读逆序 sample_rev.tsv）。

两位读者盲读（R1 正序、R2 逆序，互不见对方，不看仓库与先例）：R1 zh OK 295 / UNSURE 28 / WRONG 1，id OK 312 / UNSURE 11 / WRONG 1（41 字段）；R2 zh OK 304 / UNSURE 20 / WRONG 0，id OK 307 / UNSURE 16 / WRONG 1（37 字段）。并集 56 字段 / 53 行（zh 36、id 20），22 字段两读者同标；两读者同判 WRONG 仅 1203 subsidi BBM（大写规则，已驳回项 words-json-uppercase-ids）。VG 独立裁定（先例 prec.out、ledger 释义项 140 条；indonesian.json / zh-* idtrans / wordfreq id-ms 核对，G/tools/vgcheck.py）：AGREE 12 / KEEP 22 / KEEP☆ 19 / OWNER 3 / SPLIT 0。全表见 vg-2026-12-03.md。

提交 `a1e867b`（分支 claude/daily-2026-12-03）：12 行 12 字段改义（zh 10、id 2）——

| i | en | before → after | 理由 | 置信 |
|---|---|---|---|---|
| 349 | boarding house | zh 寄宿房 → 出租屋；寄宿公寓 | SPLIT 第 3 轮；09-15 扫描 + 3 日 4 位读者皆称 寄宿房 为生造（zh 词频 0、非词头）；今日两读者领首皆为出租词（屋/房 之别），出租屋 = R1 今日 = R1 12-01（隔日异读者）、VG 12-01 倾向、wordfreq 出租屋 2.91 > 出租房 1.85；寄宿公寓 两读者皆留次义；钉 寄宿房 → boarding house | 中（0.6，主人或偏 出租房） |
| 392 | boarding fee | zh 寄宿房租 → 寄宿费；房租 | 随 #349；两读者同串，R1 12-02 亦领 寄宿费（3 读）；寄宿房租 为临时复合（词频 0）；房租 = zh-plus 词头 rent，与 id biaya kos 相合；钉 寄宿房租 → boarding fee | 中高 |
| 1121 | chili paste | zh 参巴辣酱 → 辣椒酱；参巴酱 | 携带 ☆（12-02 R1 单独，点头即改）；今日 R2 给出完全相同串 = 点头，R1 同两词倒序；indonesian.json sambal = 辣椒酱；参巴 为马新音译（参巴酱 / 参巴辣酱 词频 0 vs 辣椒酱 2.9）；钉 参巴辣酱 → chili paste | 中高 |
| 1701 | ministry | zh 部委 → 部；部委 | 两读者同串；部委（3.82）为大陆「各部委」集合词，单个部（kementerian）为 部——indonesian.json kementerian = 部；部门；部 继承 L2；钉 部委 → ministry | 中高 |
| 1893 | frontline bureaucrat | zh 街头官僚 → 一线官僚；街头官僚 | 两读者同领首 一线官僚（= birokrat garis depan / frontline），皆留 街头官僚（Lipsky street-level）；取同首 + 交集；R2 基层官僚 为 #2174 现领首、R1 基层公务员 单读；副作用：街头官僚 不再为本行领首（VG 11-28 扣留 #2174 的理由消失）；钉 街头官僚 → frontline bureaucrat | 中 |
| 2070 | implementation gap | zh 执行落差 → 执行差距；执行落差 | 携带 ☆ 第 3 轮（点头即改于此串）；今日两读者皆领 执行差距，累计 7 读全领 执行差距（R1 11-26、R1+R2 11-29、R2 12-01、R1 12-02、R1+R2 今日）；执行落差 留次义（VG 11-26/11-29：落差 亦大陆用法，政策执行落差 有据）；钉 执行落差 → implementation gap | 中 |
| 2150 | restock | id isi ulang stok → mengisi ulang stok | 两读者同值；动词词头，本库动词用 me- 形（membuat、menjelaskan…）；isi ulang 为 #530 refill 名词释义，现值读作「补货（的）充装」片段；wordfreq 4.1 / 4.16 皆常见；idSyllables me·ngi·si u·lang stok（音节器正确） | 中高 |
| 2484 | dam | zh 坝；堤坝；堰 → 水坝；大坝；堤坝 | 两读者同串；单字 坝 非词头、现代汉语偏黏着（打字用 水坝 / 大坝；先例 3008 dew 露 → 露水 10-28）；水坝 3.66 / 大坝 3.66 / 坝 3.64 / 堤坝 3.1；堰（weir）两读者皆删；钉 坝 → dam | 中（0.65） |
| 3341 | guidebook | id panduan → buku panduan | 携带 ☆（12-01 ★ 两读者、12-02 ☆ R1，点头即改）；今日两读者 = 点头（3 日 4 位读者）；zh-core 手册 idtrans = buku panduan；panduan 单用 = 指导（id 4.26 / ms 4.46）；英文 -book 要完整形；idSyllables bu·ku pan·du·an | 中 |
| 3600 | hemorrhoid | zh 痔；痔疮；痔疾 → 痔疮；痔 | 两读者同串；痔 为黏着语素（2.38，非词头），打字用 痔疮（3.26）；痔疾（0）两读者皆删；wasir id 3.28 / ms 0.0；钉 痔 → hemorrhoid | 高 |
| 3639 | brasserie | zh 啤酒店 → 法式小餐馆；啤酒馆 | 两读者皆否 啤酒店（1.09，「啤酒商店」）、皆给 啤酒馆（1.8）；领首仅差一 小：牛津高阶 / 朗文 brasserie =（法国式）小餐馆，取词典形 法式小餐馆（R2 法式餐馆 为泛称）；小餐馆 单用为 #394 food stall；钉 啤酒店 → brasserie | 中（0.65） |
| 3755 | cargo | zh 船货；装载物 → 货物；船货 | 两读者同串（11-05 R2 单独提 货物，VG 当时 KEEP 为偏好——今日跨日收敛）；en cargo / id muatan 不限船运，船货（1.78）收窄本行；货物（4.5）为学习者会打的词，daily A2；装载物（0）两读者皆删；货物 与 #3821 commodity 次义共享（允许）；钉 船货 → cargo | 中 |

机械处理：行内 pinyin 重算 10 行；idSyllables 重算 2 行（均为音节器输出）；zh-renames +10 钉（寄宿房 / 寄宿房租 / 参巴辣酱 / 部委 / 街头官僚 / 执行落差 / 坝 / 痔 / 啤酒店 / 船货，均非 zh 词典词头、均不再为任何行首义）−0，296 → 306，KEYS_FLAG v4.306；zh-pinyin.json +10（出租屋 / 寄宿费 / 辣椒酱 / 部 L2 继承 / 一线官僚 / 执行差距 / 水坝 / 痔疮 / 法式小餐馆 / 货物，其余 L4），5129 → 5139；旧键保留（孤键 114 → 120）。dup_id 26 / dup_zh 45 不变；无新首义等于他行首义；整行重复仍只有 grandma / grandmother（主人项）。

## KEEP ☆（明日优先复读，两读者同值者点头即改）

两读者同值 ☆（2R，点头即改）：1844 on the contrary id malah → sebaliknya + zh 反而 → 相反；反而（须同改；VG 以 11-06 先例「malah 为反预期义，Echols-Shadily 释 on the contrary; instead」扣留，置信 0.55）· 2006 job 职业 → 工作；职业（职业 正确，工作 为 #35 work 释义，疑为刻意区分，0.6）· 3403 anvil landasan → paron（KBBI 有 paron 但 wordfreq id/ms 皆 0，landasan 含 铁砧 义，0.55）· 3823 clarify menjelaskan → memperjelas（第 4 次 KEEP，精确性非错误；zh-core 澄清 idtrans menjelaskan，0.55）。
单读者 ☆ 14：337 报价；报价单 · 491 洗衣；洗衣物 · 594 设立契据 · 864 serah terima akhir · 1030 跑；跑步 · 1684 族群；民族 · 2103 劳资关系法院；劳动法院 · 2245 所有者；物主 · 2933 水族箱；鱼缸；水族馆 · 3343 kulit terbakar matahari · 3353 顶点；极点 · 3479 存放处；贮藏室 · 3639 id restoran · 3796 zh 无知；愚昧（次义 无学 非现代词形，点头即改）。

## KEEP（驳回 / 先例）

1203 subsidi BBM（大写官方缩写，已驳回项）· 844 kebaikan suai（id 0.0 / ms 4.04，马来独有）· 1803 surat jalan（= #581 delivery note；resi = AWB）· 3365 sedikit demi sedikit（= #2191 little by little；sedikit-sedikit KBBI 5.35）· 3645 jala（zh-upper 渔网 idtrans jaring）· 2047 kendali mutu（GKM；4.02 > 3.93）· 3796 id jahil（09-16 先例；zh-plus 愚昧 idtrans jahil）· 1037 oleh-oleh（12-01/02 配对一致）· 1819 gerobak（11-17 KEEP）· 535 所有者权益 / 1934 制作 / 3857 有机体（词典有据）· 的-族 10 行（154 / 155 / 159 / 1288 / 1291 / 1299 / 1314 / 1318 / 1321 / 1324，主人 2026-10-10 决定）。

## OWNER（既有 3，无新增）

1614 backpacker id（第 8+ 读；今日 pelancong ransel / wisatawan ransel 分歧；wordfreq pejalan ransel 3.52、wisatawan ransel 3.71、turis ransel 3.62、pelancong ransel 3.31 且 pelancong 偏马来——若主人择一，wisatawan ransel 最印尼）· 1884 grounded theory id（teori dasar 第 2 次两读者收敛；teori dasar 兼有「基础理论」义）· 3517 predilection id（kegemaran 第 3 次两读者收敛；新证据：kegemaran id 3.45 / ms 4.56 偏马来，若改以 kesukaan / kecenderungan 更稳）。既有 OWNER 行 820 / 1533 / 1752 / 2522 / 3552 / 3691 / 1799 / 3419 今日不在样本。

## 今日旗标结果

携带 ☆ 3：1121 / 2070 / 3341 → 全部 AGREE 关闭。携带 SPLIT 349 → AGREE 关闭（392 随行）。
