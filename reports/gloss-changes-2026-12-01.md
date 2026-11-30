# 释义修正 · 2026-12-01

样本：`random.seed(20261201)` 从 words.json 3879 行抽 320 行，另加昨日 KEEP ★ 8 行（1078 / 1770 / 2070 / 2174 / 2333 / 2706 / 3236 / 3703）与 SPLIT 4 行（665 / 954 / 1823 / 3561），去重后共 331 行（scratchpad G/sample.tsv，R2 读逆序 sample_rev.tsv）。

两位读者盲读（R1 正序、R2 逆序，互不见对方，不看仓库与先例）：R1 zh OK 317 / UNSURE 13 / WRONG 1，id OK 322 / UNSURE 9 / WRONG 0；R2 zh OK 313 / UNSURE 16 / WRONG 2，id OK 319 / UNSURE 11 / WRONG 1。并集 39 字段 / 38 行（zh 26、id 13），14 字段两读者同标。VG 独立裁定（读全部先例 prec.out 367 行、ledger gloss-* / words-* 项 145 条；数据核对 vgcheck.py：伙伴行、词典词头、zh-renames 键与目标、zh-pinyin 存在与等级、pypinyin、wordfreq id/ms、字符规则、整行重复、idSyllables）：**AGREE 6（zh 3 + id 3）· KEEP 24（★ 2 / ☆ 7）· OWNER 6 · SPLIT 3**。全表见 `reports/vg-2026-12-01.md`。主代理逐项复核 6 项后套用（G/apply.py：紧凑序列化往返字节断言 → 改字段 → 行内 pinyin / idSyllables 重算 → 退场首义钉入 zh-renames（词典词头豁免、仍为他行首义不钉）→ 成为活首义的旧钉删除 → zh-pinyin 增条并继承退场首义等级（无可继承则 4）→ 钉键不得为活首义 → 钉值须为现有 en 词头）。

提交 `834f3be`（分支 claude/daily-2026-12-01）：6 行 6 字段改义（zh 3、id 3）——

| i | en | before → after | 理由 | 置信 |
|---|---|---|---|---|
| 1770 | organizational chart | id struktur organisasi → bagan organisasi | 图表是 bagan（KBBI bagan = skema），struktur organisasi 是结构本身；11-29 KEEP ★ 点头即改 + 今日两读者同值（连续第二轮）；idSyllables ba·gan or·ga·ni·sa·si | 中 |
| 2145 | puff count | zh 抽吸口数 → 口数；抽吸次数 | id jumlah isapan 即口数；口数 为电子烟行业用词，抽吸口数 为技术性展开；两读者同串；钉 抽吸口数 → puff count；zh-pinyin + 口数 kǒu shù（L4） | 中 |
| 2706 | bomber | id pengebom → pesawat pengebom | zh 轰炸机 是飞机，zh-core 轰炸机 idtrans = pesawat pengebom；KBBI pengebom 首义为投弹的人；携带 ★ 第 3 轮，今日两读者同值（R2 WRONG）；idSyllables pe·sa·wat pe·nge·bom | 高 |
| 2708 | lining | id pelapis → furing | zh 衬里 为衣服内衬，KBBI furing = kain pelapis bagian dalam pakaian；pelapis 是上位词（涂层 / 衬垫）；11-25 ★ + 今日两读者同值；idSyllables fu·ring；本批置信最低（wordfreq 0.00） | 中低 |
| 3621 | alarmist | zh 大惊小怪者；杞人忧天者 → 危言耸听者；大惊小怪者 | id penyebar kepanikan = 散布恐慌者，词典译法 危言耸听者；两读者同领首（第 3 轮）；大惊小怪者 保留为次义；钉 大惊小怪者 → alarmist；zh-pinyin + 危言耸听者（L4） | 中 |
| 3660 | triglyceride | zh 甘油三酸酯 → 甘油三酯；三酰甘油 | 甘油三酯 为大陆临床 / 教材术语，三酰甘油 为系统名，甘油三酸酯 为台湾用形（台湾专用规则）；R1 WRONG = R2 同串；钉 甘油三酸酯 → triglyceride；zh-pinyin + 甘油三酯 gān yóu sān zhǐ（L4） | 高 |

机械处理：行内 pinyin 重算 3 行（2145 kǒu shù、3621 wēi yán sǒng tīng zhě、3660 gān yóu sān zhǐ）；idSyllables 重算 3 行；zh-renames +3 钉（抽吸口数 / 大惊小怪者 / 甘油三酸酯，均非词典词头）−0，290 → 293，KEYS_FLAG v4.293；zh-pinyin.json +3（退场首义无条目 → L4，三行皆 B2，阶梯档位不变），5124 → 5127。**无新共享**：dup_id 24、dup_zh 45 不变；无整行重复。E check_work：1a–2s 全 PASS（2d / 2h 既知 WARN），3a 293、4a 5127、4d 1188（原 1191，三条新增）、4f 112 不变。迁移实测（M/t_migrate293.js）：v4.290 设备上 zh:抽吸口数 / zh:大惊小怪者 / zh:甘油三酸酯 → zh:trio:puff count（与既有 trio 行合并，档 3 / 次数 11）/ zh:trio:alarmist / zh:trio:triglyceride，旗标 v4.293。

## KEEP ★ / ☆（明日优先复读）

★（两读者同替换，VG 驳回）：1037 souvenir 伴手礼（id oleh-oleh 正是 伴手礼；zh-plus 纪念品 ↔ suvenir / cendera mata）· 3341 guidebook panduan（精确性而非错误；zh 指南 为泛指；两读者首轮同值，同 1770 / 2174 首轮）。
☆（单读者，VG 倾向读者或携带轮次，主人点头即改）：954 first-level health facility（R1 单独，串同 11-29 R2；VG 驳：词头本身是 first-level）· 1465 small food stall 小吃摊 · 2070 implementation gap 执行差距；执行落差（R2 单独，第 2 轮）· 3202 binder ordner（第 2 轮）· 3563 maggot 删 蛴 · 3640 encroach 侵占（第 2 轮）· 3804 affiliated（第 2 轮；关联公司 = affiliated company）。
KEEP 其余 15：433、791、1802（KBBI ekspedisi 义 2 = 公司）、2150、2163（11-15 KEEP）、3159、3200、3343、3566、3624 zh（11-12 既定值）、3631（滑行 为 zh-renames 键 = 本行退场首义，单读者反转不收）、3649 id + zh（zh-core 院士 ↔ akademisi / akademikus 同时驳回两个相反旗标）、3658、3825（zh-core 热心 ↔ antusias）。

## OWNER（6）与 SPLIT（3）

OWNER：765 saucepan zh（账本 gloss-candidates-2026-11-26；今日首次两读者同串 炖锅；深平底锅；VG 注 炖锅 为煲，panci kecil = 奶锅 / 长柄锅）、820 defect liability period id（账本 11-17 四读收敛 → 六读 masa pemeliharaan）、3295 equatorial id ekuatorial 与 3531 lemony id beraroma lemon（形容词词头风格组；3531 两读者同值已记）、3538 situate zh（账本 10-02；zh-core 安置 ↔ menempatkan）、3624 cubby id bilik（账本 11-12；bilik 偏马来，wordfreq ms 5.72 > id 4.01）。
SPLIT：349 boarding house zh（领首 出租屋 / 寄宿公寓 互换；VG 倾向 R1 出租屋；寄宿公寓；姊妹行 #392 寄宿房租 应同步）、665 population administration zh（第 2 轮，仍是 户籍管理 / 人口管理 两营；VG 倾向 人口管理；户籍管理 不变）、1823 three-wheeler zh（第 2 轮，顺序对称互换；VG 现倾向跨日同串 三轮摩托车；机动三轮车 = 11-29 R2 = 今日 R1）。

## 今日旗标结果

携带 ★ 8：1770 / 2706 → AGREE 关闭；2070 → ☆ 第 2 轮（今日仅 R2）；1078 / 2174 / 2333 / 3236 / 3703 → 两读者今日皆 OK，旗标消退。携带 SPLIT 4：954 → ☆（降为单读者 KEEP）；665 / 1823 → SPLIT 第 2 轮；3561 → 两读者皆 OK，消退。
