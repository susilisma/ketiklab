# 释义修正 · 2026-11-29

样本：`random.seed(20261129)` 从 words.json 3879 行抽 320 行，另加昨日 KEEP ★ 7 行（3822 / 389 / 1136 / 2052 / 2174 / 2706 / 3486）与 SPLIT 2 行（1489 / 2888），其中 1 行已在随机样本内，共 328 行（scratchpad G/sample.tsv，R2 读逆序 sample_rev.tsv）。

两位读者盲读（R1 正序、R2 逆序，互不见对方，不看仓库与先例）：R1 zh OK 313 / UNSURE 13 / WRONG 2，id OK 319 / UNSURE 9 / WRONG 0；R2 zh OK 306 / UNSURE 20 / WRONG 2，id OK 317 / UNSURE 11 / WRONG 0。并集 39 字段 / 39 行（zh 27、id 12），18 字段两读者同标。VG 独立裁定（读全部先例 prec.out 832 行、ledger gloss-* / words-* 项 156 条、vg-2026-11-28 / gloss-changes-2026-11-28 全文、11-28 的 需要主人决定的事；数据核对 vgcheck.py：伙伴行、词典词头、zh-renames 键与目标、zh-pinyin 存在与等级、pypinyin、wordfreq id/ms、字符规则、整行重复、idSyllables）：**AGREE 10（zh 8 + id 2）· KEEP 18（★ 9）· OWNER 7 · SPLIT 4**。全表见 `reports/vg-2026-11-29.md`。主代理逐项复核 10 项后套用（G/apply.py：紧凑序列化往返字节断言 → 改字段 → 行内 pinyin / idSyllables 重算 → 退场首义钉入 zh-renames（词典词头豁免）→ 成为活首义的旧钉删除 → zh-pinyin 增条并继承退场首义等级（无可继承则 4，与缺条等价）→ 钉键不得为活首义 → 钉值须为现有 en 词头）。

提交 `6f5d565`（分支 claude/daily-2026-11-29）：10 行 10 字段改义（zh 8、id 2）——

| i | en | before → after | 理由 | 置信 |
|---|---|---|---|---|
| 1136 | call to prayer | zh 唤拜声 → 宣礼；唤礼；唤拜 | 宣礼 为《现汉》词头与大陆通行伊斯兰术语（宣礼塔 / 宣礼员）；唤拜声 加「声」是描述而非词；R1 11-27 / 11-28 + 今日 R1 = R2 同串（四读两读者） | 高 |
| 1489 | portion | zh 份量 → 份；一份；分量 | 份量 为 分量 的非推荐异形词（2001《第一批异形词整理表》），不该让学习者打；两读者今日 WRONG 且同串，第 3 轮收敛（六读皆指同一事实）；porsi = 份 / 一份 | 中 |
| 1982 | heart | zh 心 → 心脏；心 | 本行 id 11-03 已定为 jantung（器官义），心脏 才是该义的词，心 兼指内心；两读者同串；旧钉 心脏 → cardiac 因 心脏 成活首义而删除 | 中 |
| 2461 | cave | zh 洞；洞穴；洞窟 → 洞穴；山洞；洞 | 洞 单用即 lubang（孔），洞穴 / 山洞 才是 gua；现值为 en-plus cave 的 trans 原序，非选择；两读者同串 | 中 |
| 2970 | applaud | zh 拍手；拍手喝彩；称赞 → 鼓掌；拍手；称赞 | zh-plus 鼓掌 trans [applaud, clap] idtrans [bertepuk tangan]——正是本行 id；拍手 是动作描述；两读者同领首（取 R1 串，保留现值为次义）；旧钉 鼓掌 → applause 删除；拍手 为 zh-upper 词头不钉 | 高 |
| 3486 | emitter | zh 发射体；射极 → 发射器；发射体；发射极 | pemancar 是发射 / 发送的器件，发射器 即此（红外发射器）；发射体 边缘、射极 为台湾简称；R2 11-28 + 今日 R1 = R2 同串（三读两读者）；发射器 与 #3128 launcher 共享首义（有意，id 不同） | 中 |
| 3822 | coupon | zh 代金券；优惠券 → 优惠券；代金券 | 优惠券 为日常词，代金券 为其子类（现金券）；现序为 en-plus 原序；R1 11-28 + R2 今日同串（隔日异读者） | 中 |
| 389 | vehicle registration | zh 车辆登记证 → 行驶证；车辆登记证 | STNK 是随车携带、按年 / 五年换的证 = 行驶证；登记证书 是 BPKB 一侧，现值指错文件；R1 11-28 行驶证 + R2 今日 机动车行驶证（同一证件的全称），次义相同，取短串；#868 / #909 的 车辆登记 家族留主人跟进 | 中 |
| 974 | mop | id kain pel → alat pel | zh 拖把 是带杆器具，kain pel 是拖布 / 拖把头（KBBI pel = kain untuk mengelap lantai），id / zh 指物不同；R1 11-20 / 11-24 / 11-25 + 今日 R1 = R2（五读两读者）；wordfreq 持平、无马来倾向；idSyllables ka·in pel → a·lat pel | 中 |
| 2052 | advance payment | id uang panjar → uang muka | KBBI panjar = uang muka（同义冗余）；本项目词典 panjar 在 定金 一侧（zh-upper 定金 idtrans [uang muka, panjar, deposit]），uang muka 对 预付（zh-plus 预付）；姊妹行 #779 已是 jaminan uang muka；R2 11-28 + R1 今日（隔日异读者；R2 今日 pembayaran di muka 并注 uang muka 等价）；wordfreq 4.79 vs 0.00；与 #415 deposit 共享 id（有意，zh 不同）；idSyllables u·ang pan·jar → u·ang mu·ka | 中 |

机械处理：行内 pinyin 重算 4 行（2461 dòng xué、2970 gǔ zhǎng、3486 fā shè qì、3822 yōu huì quàn；389 / 1136 / 1489 / 1982 本无行内 pinyin 键，照 11-20 惯例不补）；idSyllables 重算 2 行（974 a·lat pel、2052 u·ang mu·ka）；zh-renames +7 钉（唤拜声 / 份量 / 心 / 洞 / 发射体 / 代金券 / 车辆登记证 → 各自 en；拍手 为 zh-upper 词头按豁免不钉）−2 钉（心脏 → cardiac、鼓掌 → applause：键成活首义，按 11-05 娱乐 先例删除），285 → 290，KEYS_FLAG v4.290；zh-pinyin.json +7（宣礼 L4 继承 唤拜声、份 L3 继承 份量、心脏 L1 继承 心、行驶证 L4 继承 车辆登记证、洞穴 / 发射器 / 优惠券 退场首义无条目 → L4，与缺条在阶梯上等价，无档位变化；鼓掌 已有），5117 → 5124。**有意共享 2 对**：发射器（#3486 emitter ↔ #3128 launcher，id 不同）、uang muka（#2052 advance payment ↔ #415 deposit，zh 不同）；dup_zh 44 → 45，dup_id 23 → 24；无整行重复产生。practisedOnce 阶梯：id business 614 → 613、id all 3856 → 3855、zh daily 1623 → 1622、zh all 3835 → 3834（各因一对共享），其余不变。

旧钉删除的后果：已迁移到 v4.285 的设备不受影响（zh:心脏 / zh:鼓掌 早已移到 zh:trio:cardiac / zh:trio:applause）；从未迁移的设备上留存的旧 zh:心脏 行此后按旧键回退规则落到 heart（今日的首义 心脏），而非 cardiac——仅影响 10-08 之前、至今未打开过站点的设备，报告中记录。

## KEEP ★（明日优先复读，9）

1078 salary raise zh 加薪（zh-plus 加薪 ↔ kenaikan gaji）· 1770 organizational chart id bagan organisasi（两读者同值，VG 按精确性而非错误扣留，点头即改）· 2070 implementation gap zh 执行差距（两读者今日同领首 + R1 11-26；点头即改 执行差距；执行落差）· 2174 street level bureaucracy zh 街头官僚制（第 2 轮；R2 今日 = VG 11-28 领首 = 09-24 查找者）· 2333 engineer zh（最小改：删 工艺人员 / 工艺学家）· 2706 bomber id pesawat pengebom（第 3 轮；点头即改）· 3236 atrocious zh 残暴（极恶 非独立词）· 3703 obvious id jelas（kentara 系 09-17 唯一性规则的变通；与 #2034 clear 共享）。

## OWNER（7）与 SPLIT（4）

OWNER：1752 x-ray zh（字符规则；**连续第二轮两读者 WRONG 且领首同为 X光**；备选 爱克斯光；爱克斯射线；伦琴射线 或删 放射线）、2890 legalize id melegalkan（借词组；第二轮两读者同值，四读）、1618 residential id（形容词词头风格组）、2170 employment insurance scheme zh（既有主人项）、2888 assortment zh（两读者今日同领首 各式各样——但该领首 10-09 被两方裁定退场且仍为 zh-renames 键；选项 (a) 各式各样；花色品种 (b) 花色品种 领首）、3517 predilection id kegemaran（**第二次两读者收敛**，六读；ms 4.56 > id 3.45 一条反证）、3748 frequent id（既有主人项；kerap 第 3 读）。SPLIT：665 population administration zh（R1 人口管理；户籍管理 / R2 人口行政管理；户籍管理，七读皆含 户籍管理，VG 倾向 R1）、954 first-level health facility zh（R1 基层医疗机构；一级医疗机构 / R2 初级医疗机构；基层医疗机构，VG 倾向 R1）、1823 three-wheeler zh（R1 机动三轮车；三轮车 / R2 三轮摩托车；机动三轮车，VG 倾向以 机动三轮车 领首）、3561 barracuda zh（R1 金梭鱼；魣；梭鱼 / R2 梭鱼；魣，VG 倾向 R2 最小改；注意 魣 pypinyin 读 xù，若领首需钉 yú）。

## 今日旗标结果

携带 ★ 7：3822 / 389 / 1136 / 2052 / 3486 → AGREE 关闭；2174 → KEEP ★ 第 2 轮；2706 → KEEP ★ 第 3 轮。携带 SPLIT 2：1489 → AGREE 关闭（第 3 轮同串）；2888 → OWNER。
