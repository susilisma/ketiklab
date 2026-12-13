# 释义修正明细 · 2026-12-14

路线：en-upper 全 2,131 行、en-academic 全 2,439 行由四位盲读者分段全读（中文行 + 印尼行）；en-core sense-flag 37 行（中文行 / 印尼行 / 定义）、昨日分歧 12 条、en-toefl 244 个多读音音标由第五位读者处理。每段一位独立核验者逐条反驳；只应用「核验者 CONFIRM 且首项与读者一致」者（5 条 en-upper、1 条 en-academic 取核验者对同一义项的措辞，已标注）。全部钉入 scripts/en-gloss-fixes.json / zh-gloss-fixes.json。en-toefl 印尼列由 `build-toefl-dict.py --refresh` 从池同步（18 + 45 行，值即下表已核验值），不另列。

| 库 | 词头 | 字段 | before | after | 理由 |
|---|---|---|---|---|---|
| en-core | leave | trans | 休假 ; 假期 | 离开 ; 留下 ; 假期 | leading sense is the verb go away from; 休假 is the noun leave |
| en-core | leave | def | the period of time during which you are absent from work or duty | to go away from a person or place | defines noun leave of absence, not leading verb |
| en-core | board | trans | 活动船板 | 木板 ; 董事会 ; 板 | 活动船板 is a marginal/odd sense; leading is a flat piece of wood |
| en-core | board | def | a committee having supervisory powers | a flat, thin piece of wood or other hard material | defines committee sense instead of leading plank sense |
| en-core | interest | trans | 利息 | 兴趣 ; 利息 ; 利益 | leading everyday sense is 兴趣, not 利息 |
| en-core | interest | def | a fixed charge for borrowing money; usually a percentage of the amount borrowed | a feeling of wanting to know more about or take part in something | defines financial interest |
| en-core | fall | trans | 秋 ; 秋天 ; 秋季 | 落下 ; 跌倒 ; 秋天 | leading sense is to drop/fall down; 秋 is secondary |
| en-core | fall | def | the season when the leaves fall from the trees | to drop down from a higher place to a lower one | defines the season |
| en-core | match | trans | 火柴 | 比赛 ; 火柴 ; 相配 | leading sense is a game/contest; 火柴 secondary |
| en-core | match | def | lighter consisting of a thin piece of wood or cardboard tipped with combustible chemical; ignites with friction | a sports game or contest between two people or teams | defines matchstick |
| en-core | china | trans | 瓷器 | 中国 ; 瓷器 | lowercased headword of the country name; idtrans already leads with Tiongkok |
| en-core | china | def | high quality porcelain originally made only in China | the large country in East Asia; also fine porcelain dishes | defines porcelain only, not the leading country sense |
| en-core | lord | trans | 称王 | 领主 ; 贵族 ; 上帝 | 称王 is the verb "lord it"; leading is the noun |
| en-core | lord | def | make a lord of someone | a man of high rank or power; also a name used for God | defines rare verb sense |
| en-core | conditions | trans | 天气 ; 天气条件 | 条件 ; 状况 ; 环境 | 天气 is a narrow sense; leading is circumstances/state |
| en-core | conditions | def | the atmospheric conditions that comprise the state of the atmosphere in terms of temperature and wind and clouds and… | the situation or circumstances in which something exists or happens | defines weather conditions only, and is truncated |
| en-core | sitting | trans | 姿势 ; 姿态 | 坐着 ; 就座 ; 会议 | 姿势 is a photography sense; leading is the act of sitting |
| en-core | sitting | def | (photography) the act of assuming a certain position (as for a photograph or portrait) | the act or position of resting on a seat | defines marginal photography sense |
| en-core | abuse | trans | 侮辱 ; 无礼 ; 虐待 | 虐待 ; 滥用 ; 辱骂 | leading sense is mistreatment/misuse, not 侮辱 |
| en-core | abuse | idtrans | caci maki ; makian ; cacian | penganiayaan ; penyalahgunaan ; caci maki | all items are verbal-insult sense; leading is mistreatment/misuse |
| en-core | abuse | def | a rude expression intended to offend or hurt | cruel or harmful treatment of someone, or wrong use of something | defines only the verbal insult sense |
| en-core | charged | trans | 带电 ; 带电荷 | 被指控 ; 收费 ; 充电 | 带电 is the physics sense; leading is accused/charged money |
| en-core | charged | def | of a particle or body or system; having a net amount of positive or negative electric charge | accused of a crime, or asked to pay an amount of money | defines electric charge only |
| en-core | plot | trans | 密谋 | 情节 ; 阴谋 ; 小块土地 | leading sense is the story plot |
| en-core | plot | idtrans | persekongkolan ; konspirasi ; muslihat | alur cerita ; persekongkolan ; sebidang tanah | leading sense is the story plot, missing; conspiracy first |
| en-core | plot | def | a secret scheme to do something (especially something underhand or illegal) | the series of events that make up the story of a book, film or play | defines conspiracy sense |
| en-core | yard | trans | 码 | 院子 ; 码 | leading everyday sense is the yard around a house |
| en-core | yard | idtrans | ela ; yard | halaman ; pekarangan ; yard | ela is archaic unit; leading is the yard of a house |
| en-core | yard | def | a unit of length equal to 3 feet; defined as 91.44 centimeters; originally taken to be the average length of a stride | an area of ground next to a house, often covered with grass | defines unit of length |
| en-core | defined | def | showing clearly the outline or profile or boundary | having its meaning, limits or outline stated or marked clearly | defines outline sense only |
| en-core | baseball | def | a ball used in playing baseball | a game played with a bat and ball by two teams who run around four bases | defines the ball, not the game |
| en-core | attached | def | fond and affectionate | joined, fastened or added to something | defines fond sense only |
| en-core | bound | trans | 分界线 ; 界限 ; 范围 | 必定的 ; 受约束的 ; 被捆绑的 | 分界线 is the rare noun bound; leading is adjective bound to/bound for |
| en-core | bound | def | a line determining the limits of an area | certain to do or happen; tied or obliged | defines rare noun boundary sense |
| en-core | server | trans | 侍者 ; 服务员 | 服务器 ; 服务员 | leading modern sense is a computer server; 侍者 marginal |
| en-core | server | idtrans | pelayan | peladen ; server ; pelayan | only waiter sense; leading is computer server |
| en-core | server | def | a person whose occupation is to serve at table (as in a restaurant) | a computer or program that provides data or services to other computers | defines waiter |
| en-core | trail | trans | 循路而行 ; 线索 ; 追踪 | 小径 ; 踪迹 ; 追踪 | leading sense is a path; 循路而行 is not a natural gloss |
| en-core | trail | def | evidence pointing to a possible solution | a path through countryside, a forest or mountains | defines figurative evidence sense |
| en-core | scores | trans | 一大堆 ; 堆 ; 大堆 | 分数 ; 得分 ; 许多 | leading sense is points/scores; 一大堆 is the "scores of" sense |
| en-core | scores | def | a large number or amount | the numbers of points earned in games, tests or competitions | defines "scores of" sense |
| en-core | handed | trans | 有手 ; 用手 | 交给 ; 递给 | handed is the past of hand (give); 有手 is a marginal adjective sense |
| en-core | handed | def | having or involving the use of hands | gave something to someone by passing it with the hand | defines marginal adjective sense |
| en-core | shell | trans | 炮弹 | 壳 ; 贝壳 ; 炮弹 | leading sense is a hard covering/seashell |
| en-core | shell | def | ammunition consisting of a cylindrical metal casing containing an explosive charge and a projectile; fired from a large… | the hard outer covering of an egg, nut, or sea animal | defines artillery shell, truncated |
| en-core | gaming | trans | 投机 ; 赌博 ; 赌胜负 | 玩电子游戏 ; 电子游戏 ; 赌博 | leading modern sense is video gaming |
| en-core | gaming | def | the act of playing for stakes in the hope of winning (including the payment of a price for a chance to win a prize) | the activity of playing video or computer games | defines gambling |
| en-core | regard | trans | 注意 ; 注重 | 认为 ; 看待 ; 尊重 | leading sense is regard X as Y |
| en-core | regard | def | paying particular notice (as to children or helpless people) | to think of someone or something in a particular way | defines marginal "paying notice" sense |
| en-core | fancy | trans | 幻想 ; 幻觉 | 精美的 ; 高档的 ; 想要 | leading sense is the adjective (fancy restaurant); 幻想 is marginal |
| en-core | fancy | def | something many people believe that is false | expensive, decorated, or more elaborate than usual | defines marginal "false belief" sense |
| en-core | blues | trans | 忧郁 ; 忧郁症 ; 郁闷 | 蓝调 ; 布鲁斯音乐 ; 忧郁 | leading sense is the music genre; idtrans already leads with blues |
| en-core | blues | def | a state of depression | a slow, sad style of music that began among African Americans | defines depression only |
| en-core | fighter | trans | 强击机 | 战士 ; 斗士 ; 战斗机 | leading sense is a person who fights; 强击机 is attack aircraft, also inexact |
| en-core | fighter | def | a high-speed military or naval airplane designed to destroy enemy aircraft in the air | a person who fights, such as a boxer or a soldier | defines aircraft |
| en-core | underground | trans | 地下铁路 ; 地下铁道 ; 地铁 | 地下的 ; 秘密的 ; 地铁 | leading sense is the adjective/adverb below ground |
| en-core | underground | def | an electric railway operating below the surface of the ground (usually in a city) | below the surface of the ground | defines subway railway |
| en-core | relation | trans | 亲属 ; 亲戚 ; 家属 | 关系 ; 联系 ; 亲属 | leading sense is connection |
| en-core | relation | def | a person related by blood or marriage | the way in which two or more people or things are connected | defines relative |
| en-core | nuts | trans | 乖张反常 ; 发狂 ; 发疯 | 坚果 ; 疯狂的 | leading sense is plural of nut; idtrans leads kacang |
| en-core | nuts | def | informal or slang terms for mentally irregular | dry fruits with a hard shell and an edible part inside | defines slang crazy sense |
| zh-core | 以为 | def | judge or regard; look upon; judge | to believe or assume something is so, often wrongly | live repeats "judge" and misses the (often mistaken) belief nuance; "judge" is not the sense |
| zh-core | 全体 | def | the state of being total and complete | all the members of a group; the whole group | defines abstract totality, not "all members" |
| zh-core | 睡觉 | def | sleep | to rest with the eyes closed and the mind unconscious, usually at night | live is a one-word circular gloss, not a definition |
| zh-core | 原文 | def | the words of something written | the original text from which a translation or quotation is taken | defines "text", missing the "original" sense |
| zh-core | 一年 | trans | year ; twelvemonth ; yr | one year ; a year | 一年 is "one year"; twelvemonth is archaic and yr an abbreviation |
| zh-core | 一口 | trans | morsel ; bit ; bite | a mouthful ; a bite ; a sip | leading sense is a mouthful; morsel is a small piece, not 一口 |
| zh-core | 针对 | idtrans | mengarahkan ; mengacu ; membidik | menyasar ; ditujukan kepada ; terhadap | mengacu means "refer to", mengarahkan "direct"; leading sense is be aimed at/target |
| zh-core | 坚持 | idtrans | bersikeras | bertahan ; berpegang teguh ; bersikeras | only the "insist" sense; leading sense persist/keep on is missing |
| en-core | assumed | trans | 假 ; 假装 ; 做作 | 假定 ; 认为 ; 承担 | leading use is the past/participle of assume (suppose, take on); 假/做作 only fit "assumed name" |
| en-toefl | impact | usphone | ˌɪmpˈækt | ˈɪmpækt | leading 碰撞/影响 is the noun, stress on first syllable |
| en-toefl | associate | usphone | əsˈoʊsiət | əsˈoʊsiˌeɪt | leading 联系/联合 is the verb, final -ate as /eɪt/ |
| en-toefl | estimate | usphone | ˈɛstəmət | ˈɛstəmˌeɪt | leading 估计/估算 is the verb, final -ate as /eɪt/ |
| en-toefl | tissue | usphone | tˈɪsjˌu | tˈɪʃu | /ˈtɪsju/ is British; General American is /ˈtɪʃu/ |
| en-toefl | combine | usphone | kˈɑmbaɪn | kəmbˈaɪn | leading 结合 is the verb, stress on second syllable |
| en-toefl | decade | usphone | dɛkˈeɪd | dˈɛkeɪd | standard GA stresses first syllable /ˈdɛkeɪd/ |
| en-toefl | recall | usphone | rˈikˌɔl | rɪkˈɔl | leading 召回/回想 is the verb, stress on second syllable |
| en-toefl | extract | usphone | ˈɛkstrˌækt | ɪkstrˈækt | leading 提取 is the verb, stress on second syllable |
| en-toefl | endure | usphone | ɛndjˈʊr | ɪndˈʊr | yod /dj/ is British; GA /ɪnˈdʊr/ |
| en-toefl | coordinate | usphone | koʊˈɔrdənət | koʊˈɔrdənˌeɪt | leading 协调 is the verb, final -ate as /eɪt/ |
| en-toefl | elaborate | usphone | ɪlˈæbrət | ɪlˈæbɝˌeɪt | leading 详尽说明 is the verb, final -ate as /eɪt/ |
| en-toefl | convert | usphone | kˈɑnvɝt | kənvˈɝt | leading 转变 is the verb, stress on second syllable |
| en-toefl | attribute | usphone | ˈætrəbjˌut | ətrˈɪbjˌut | leading 认为是/归于 is the verb, stress on second syllable |
| en-toefl | survey | usphone | sɝvˈeɪ | sˈɝvˌeɪ | leading 调查 is primarily the noun (a survey), stress on first syllable |
| en-toefl | converse | usphone | kˈɑnvɝs | kənvˈɝs | leading 交谈 is the verb, stress on second syllable |
| en-toefl | extraordinary | usphone | ˌɛkstrəˈɔrdənˌɛri | ɪkstrˈɔrdənˌɛri | standard GA is /ɪkˈstrɔrdəˌnɛri/; the live form is a spelling pronunciation |
| en-toefl | discount | usphone | dɪskˈaʊnt | dˈɪskaʊnt | leading 打折/折扣 sense is usually /ˈdɪskaʊnt/ in GA (noun and sale verb) |
| en-toefl | duplicate | usphone | dˈupləkət | dˈupləkˌeɪt | leading 复制 is the verb, final -ate as /eɪt/ |
| en-academic | homestead | idtrans | ∅ | rumah pertanian ; tanah pekarangan | empty |
| en-academic | siding | idtrans | ∅ | papan dinding luar ; pelapis dinding | empty |
| en-academic | supplemental | idtrans | bantuan ; tambahan | tambahan ; pelengkap | first item 'bantuan' (help, noun) is not the sense; adj = tambahan |
| en-academic | wen | idtrans | ∅ | kista lemak | empty |
| en-academic | plunge | idtrans | membenamkan ; menenggelamkan ; menjunam | terjun ; anjlok ; menceburkan | leading sense is drop/fall sharply; membenamkan (immerse) first, menjunam Malay |
| en-academic | badger | idtrans | ∅ | luak ; teledu | empty |
| en-academic | bodied | idtrans | menggambarkan ; mewujudkan | bertubuh ; berbadan | verbs 'menggambarkan/mewujudkan' wrong POS/meaning for adj 'bodied' |
| en-academic | bowler | idtrans | ∅ | topi bowler ; pelempar bola | empty |
| en-academic | diner | idtrans | ∅ | rumah makan ; pengunjung restoran | empty |
| en-academic | faggot | idtrans | ∅ | ikatan kayu bakar | empty |
| en-academic | fascination | idtrans | pemikat hati ; pesona | ketertarikan ; daya pikat ; pesona | 'pemikat hati' = a charmer, not fascination |
| en-academic | hopper | idtrans | ∅ | corong ; bak penampung | empty |
| en-academic | aggravated | idtrans | ∅ | diperberat ; diperparah | empty |
| en-academic | aperture | idtrans | ∅ | bukaan ; celah ; apertur | empty |
| en-academic | char | idtrans | ∅ | arang ; menghanguskan | empty |
| en-academic | coupling | idtrans | ∅ | kopling ; sambungan | empty |
| en-academic | eddy | idtrans | berlingkar ; berolak ; berpusar | pusaran air ; berpusar | 'berlingkar' = coiled; eddy = whirlpool |
| en-academic | shire | idtrans | ∅ | kabupaten ; daerah | empty |
| en-academic | taboo | trans | 亵渎 ; 忌讳 ; 禁忌 | 禁忌 ; 忌讳 | first item 亵渎 = profane, not taboo |
| en-academic | throttle | idtrans | ∅ | katup gas ; mencekik | empty |
| en-academic | advert | idtrans | periklanan ; iklan ; pengiklanan | iklan ; reklame | first item 'periklanan' = advertising industry, not an advert |
| en-academic | bondage | idtrans | penaklukan ; penghambaan ; penguasaan | perbudakan ; penghambaan | 'penaklukan' = conquest; bondage = slavery |
| en-academic | flattering | idtrans | ∅ | menyanjung ; memuji-muji | empty |
| en-academic | looting | idtrans | jarahan ; penggarongan ; penjarahan | penjarahan ; penggarongan | first item 'jarahan' = loot (goods), not the act of looting |
| en-academic | slater | idtrans | ∅ | kutu kayu | empty |
| en-academic | spectral | idtrans | ∅ | spektral ; seperti hantu | empty |
| en-academic | cunning | idtrans | kelicikan ; muslihat | licik ; cerdik | nouns kelicikan/muslihat for adjective headword |
| en-academic | divinity | idtrans | betara ; keagungan ; dewa | ketuhanan ; dewa ; teologi | 'betara' archaic Javanese title placed first |
| en-academic | keystone | idtrans | ∅ | batu kunci ; landasan utama | empty |
| en-academic | unfold | idtrans | memampangkan ; membeberkan ; membentang | membuka lipatan ; membentangkan ; berlangsung | rare 'memampangkan' first; leading sense open out/develop missing |
| en-academic | unfold | trans | 呈现 ; 显露 | 展开 ; 呈现 ; 逐渐明朗 | leading sense 展开 missing; 呈现/显露 secondary |
| en-academic | acquitted | idtrans | ∅ | dibebaskan ; dinyatakan tidak bersalah | empty |
| en-academic | admiralty | idtrans | ∅ | admiralitas ; departemen angkatan laut | empty |
| en-academic | daft | trans | 乖张反常 ; 发狂 ; 发疯 | 愚蠢的 ; 傻的 | daft = silly/foolish; 乖张反常/发狂 not the leading sense |
| en-academic | diversified | idtrans | ∅ | beragam ; terdiversifikasi | empty |
| en-academic | jubilee | idtrans | ∅ | yubileum ; peringatan ulang tahun | empty |
| en-academic | orderly | trans | 安排好 ; 整洁 ; 整齐 | 整齐的 ; 有秩序的 ; 有条理的 | 安排好 is not a translation of adj orderly |
| en-academic | sectional | idtrans | ∅ | per bagian ; sektoral ; penampang | empty |
| en-academic | antiquity | idtrans | purba | zaman kuno ; zaman purba ; barang antik | 'purba' is an adjective; headword is a noun |
| en-academic | apocalyptic | idtrans | ∅ | apokaliptik ; seperti kiamat | empty |
| en-academic | appraisal | idtrans | pendapat ; penilaian | penilaian ; penaksiran ; evaluasi | first item 'pendapat' (opinion) not the sense |
| en-academic | aspen | idtrans | ∅ | pohon aspen | empty |
| en-academic | chow | idtrans | ∅ | anjing chow chow ; makanan | empty |
| en-academic | dirk | idtrans | ∅ | belati ; pisau belati | empty |
| en-academic | homelessness | idtrans | gelandangan ; tunawisma | ketunawismaan ; keadaan tanpa rumah | 'gelandangan/tunawisma' denote the person, not the condition |
| en-academic | hostel | idtrans | asrama ; hostel ; telatap | asrama ; hostel ; penginapan murah | 'telatap' is not standard Indonesian |
| en-academic | locating | idtrans | peletakan ; kedudukan ; lokasi | penentuan lokasi ; penempatan | 'kedudukan ; lokasi' = position/location, not the act of locating |
| en-academic | proficiency | trans | 手法 ; 技巧 ; 技能 | 熟练 ; 精通 ; 熟练程度 | 手法/技巧 = technique, not proficiency |
| en-academic | rumble | trans | 低沉地说 ; 使隆隆响 ; 发隆隆声 | 隆隆作响 ; 发出隆隆声 | leading sense is rumble (noise); 低沉地说 first |
| en-academic | childbirth | trans | 出生 ; 分娩 ; 娩 | 分娩 ; 生产 | first item 出生 = birth (being born), not childbirth |
| en-academic | selves | idtrans | ego | diri ; jati diri | 'ego' is not the gloss of selves |
| en-academic | turret | idtrans | ∅ | menara meriam ; kubah meriam | empty |
| en-academic | bullock | idtrans | ∅ | sapi jantan muda ; lembu kebiri | empty |
| en-academic | signalling | idtrans | alamat ; isyarat ; petunjuk | pemberian isyarat ; pensinyalan ; isyarat | first item 'alamat' (address) is misleading/archaic |
| en-academic | accession | idtrans | ∅ | aksesi ; penambahan ; kenaikan takhta | empty |
| en-academic | bender | idtrans | ∅ | pesta mabuk ; alat pembengkok | empty |
| en-academic | buzzer | idtrans | ∅ | bel ; pendengung | empty |
| en-academic | dildo | idtrans | ∅ | dildo ; alat bantu seks | empty |
| en-academic | familiarity | idtrans | perkenalan ; pengetahuan | keakraban ; pengenalan ; pemahaman | first item 'perkenalan' = introduction, not familiarity |
| en-academic | matchup | idtrans | ∅ | pertandingan ; pasangan lawan | empty |
| en-academic | riff | idtrans | ∅ | riff ; frasa musik berulang | empty |
| en-academic | scripted | idtrans | ∅ | bernaskah ; sesuai naskah | empty |
| en-academic | turnaround | idtrans | kebalikan ; pengembalian ; terbalik | pembalikan ; perubahan haluan ; pemulihan | 'kebalikan/pengembalian/terbalik' = opposite/return/upside-down, not turnaround |
| en-academic | langley | idtrans | ∅ | langley | empty |
| en-academic | magnum | idtrans | ∅ | botol magnum ; botol anggur besar | empty |
| en-academic | conn | idtrans | ∅ | mengemudikan kapal ; mengarahkan kemudi | empty |
| en-academic | digs | idtrans | ∅ | pondokan ; tempat tinggal sementara | empty |
| en-academic | fife | idtrans | ∅ | suling kecil ; seruling | empty |
| en-academic | kraft | idtrans | ∅ | kertas kraft ; kertas cokelat | empty |
| en-academic | madras | idtrans | ∅ | kain madras | empty |
| en-academic | sow | idtrans | babi betina | menabur ; menyemai ; babi betina | leading sense of sow (to plant seeds) missing; trans has 播种 first |
| en-academic | dixie | idtrans | ∅ | panci besar ; kuali tentara | empty |
| en-academic | douche | idtrans | ∅ | alat bilas ; pembilasan vagina | empty |
| en-academic | rutherford | idtrans | ∅ | rutherford | empty |
| en-academic | ting | idtrans | menggelenting | berdenting ; mendentingkan | 'menggelenting' is not a standard word |
| en-academic | archaic | trans | 原始 ; 古老 | 古老的 ; 过时的 ; 古体的 | 原始 = primitive; archaic leading sense is old/outdated |
| en-academic | censor | trans | 取缔 ; 禁止 | 审查 ; 删改 | 取缔/禁止 = ban; censor = examine and cut |
| en-academic | discredit | trans | 怀疑 ; 使丧失信誉 | 使丧失信誉 ; 败坏名声 ; 使不可信 | first item 怀疑 (doubt) is not the leading sense |
| en-academic | gripping | idtrans | mengagumkan ; mengesankan | menegangkan ; memikat ; mencekam | 'mengagumkan' = admirable; gripping = absorbing/thrilling |
| en-academic | hefty | idtrans | ∅ | besar ; berat ; kekar | empty |
| en-academic | infect | idtrans | menjangkit ; menjangkitkan ; menular | menulari ; menjangkiti ; menginfeksi | 'menjangkit/menular' intransitive; infect is transitive |
| en-academic | supplementary | idtrans | bantuan ; tambahan | tambahan ; pelengkap | first item 'bantuan' (help, noun) is not the sense |
| en-academic | aroused | idtrans | ∅ | terangsang ; tergugah ; bangkit | empty |
| en-academic | deli | idtrans | ∅ | toko makanan siap saji ; delikatesen | empty |
| en-academic | dumps | idtrans | ∅ | kemurungan ; rasa sedih | empty |
| en-academic | elongated | trans | 伸长 ; 延长 ; 扩大 | 细长的 ; 拉长的 ; 伸长的 | 扩大 = enlarge, wrong; adjective headword |
| en-academic | heaviest | trans | 密度大 ; 比重大 ; 沉重 | 最重的 ; 最沉重的 | superlative missing; 密度大/比重大 are definition fragments |
| en-academic | parkway | idtrans | jalan ; lorong | jalan raya berpemandangan ; jalan bertaman | 'lorong' = alley; 'jalan' too generic |
| en-academic | approving | idtrans | ∅ | menyetujui ; bernada setuju | empty |
| en-academic | revered | trans | 尊严的 ; 尊敬 | 受尊敬的 ; 受崇敬的 | 尊严的 = dignified, not revered |
| en-academic | sturgeon | idtrans | ∅ | ikan sturgeon | empty |
| en-academic | unaffected | trans | 不受影响 ; 无知觉 ; 未受影响 | 不受影响的 ; 未受影响的 ; 自然的 | 无知觉 = unconscious, mistranslation |
| en-academic | bullpen | idtrans | ∅ | area pelempar cadangan | empty |
| en-academic | dun | idtrans | ∅ | cokelat keabu-abuan ; menagih utang | empty |
| en-academic | unfolding | idtrans | ∅ | perkembangan ; berlangsungnya ; pembukaan | empty |
| en-academic | brig | idtrans | ∅ | kapal brig ; sel tahanan kapal | empty |
| en-academic | buggy | idtrans | ∅ | kereta kuda ; kereta bayi | empty |
| en-academic | mirrored | idtrans | ∅ | berlapis cermin ; dicerminkan | empty |
| en-academic | bodied | trans | 使人格化 ; 拟人 ; 赋与人性 | 有身体的 ; 有形体的 | 使人格化 is a verb sense; bodied is the adjective (verifier dropped the finder's ellipsis) |
| en-academic | oblivion | idtrans | ∅ | kelupaan ; keadaan terlupakan | empty field |
| en-academic | primal | trans | 初期 ; 原始 ; 原始时代 | 原始的 ; 最初的 ; 根本的 | 初期/原始时代 are nouns ("early period"); adjective headword |
| en-academic | quid | idtrans | pound ; pound sterling | pon ; pon sterling | "pound" is English, Indonesian is pon |
| en-academic | sideline | trans | 业余爱好 ; 副业 | 副业 ; 兼职 | 业余爱好 (hobby) is a mistranslation of sideline (side business) |
| en-academic | sideline | idtrans | hobi ; kegemaran ; kerja sampingan | usaha sampingan ; kerja sampingan | hobi/kegemaran = hobby, mistranslation |
| en-academic | dehydration | trans | 干燥 ; 脱水 | 脱水 ; 干燥 | leading everyday sense is bodily dehydration 脱水, not drying |
| en-academic | dehydration | idtrans | pengeringan ; dehidrasi | dehidrasi ; pengeringan | leading sense is dehidrasi (body), not drying |
| en-academic | doubting | trans | 怀疑 ; 怀疑性 ; 怀疑论 | 怀疑的 ; 多疑的 | 怀疑论 = skepticism (doctrine), wrong |
| en-academic | lac | idtrans | ∅ | lak ; embalau | empty field |
| en-academic | latency | idtrans | ∅ | latensi ; penundaan | empty field |
| en-academic | shite | idtrans | berak ; najis ; sial | tahi ; kotoran | berak is a verb, najis = ritual impurity; not "feces" |
| en-academic | strung | idtrans | ∅ | dirangkai ; dironce ; digantung | empty field |
| en-academic | uptown | idtrans | ∅ | kawasan permukiman ; bagian atas kota | empty field |
| en-academic | auntie | trans | 伯母 ; 叔母 ; 妗 | 阿姨 ; 姑妈 ; 姨妈 | 伯母 (wife of father's elder brother) not the leading sense of auntie |
| en-academic | broaden | trans | 伸展 ; 变宽 ; 延伸 | 拓宽 ; 扩大 ; 变宽 | 伸展 (stretch) is not broaden's leading sense |
| en-academic | headphone | trans | 受话器 ; 耳机 | 耳机 ; 头戴式耳机 | 受话器 (telephone receiver) first; leading sense is 耳机 |
| en-academic | teaspoon | trans | 一茶匙容量 | 茶匙 ; 一茶匙的量 | leading sense is the spoon itself |
| en-academic | grange | idtrans | ∅ | rumah pertanian ; tanah pertanian | empty field |
| en-academic | perch | idtrans | tempat bertengger ; ikan kakap | tempat bertengger ; bertengger | ikan kakap = snapper, not perch |
| en-academic | perpendicular | trans | 垂直线 ; 垂线 ; 正交线 | 垂直的 ; 垂线 | leading everyday sense is the adjective 垂直的 |
| en-academic | perpendicular | idtrans | garis tegak lurus | tegak lurus ; garis tegak lurus | leading everyday sense is the adjective tegak lurus |
| en-academic | purification | trans | 提炼 | 净化 ; 提纯 | 提炼 (refine/extract) is not leading; purification = 净化 |
| en-academic | tending | trans | 援助 ; 注意 | 照料 ; 照看 ; 倾向于 | 援助 (aid) is a mistranslation of tending |
| en-academic | adamant | trans | 不妥协 ; 不屈不挠 ; 非妥协性 | 坚定不移的 ; 固执的 | 非妥协性 is a non-word |
| en-academic | ethernet | idtrans | ∅ | ethernet | empty field |
| en-academic | lawless | idtrans | ∅ | tanpa hukum ; kacau balau | empty field |
| en-academic | predominant | idtrans | berpengaruh ; terutama ; utama | dominan ; utama ; menonjol | berpengaruh = influential, not predominant |
| en-academic | refine | trans | 推敲 ; 精练 | 改进 ; 精炼 ; 完善 | 推敲 (deliberate over wording) is not refine's leading sense |
| en-academic | shabby | trans | 破旧 ; 破烂 ; 虫蛀 | 破旧的 ; 寒酸的 | 虫蛀 (moth-eaten) is a mistranslation |
| en-academic | squire | idtrans | ∅ | pengawal kesatria ; tuan tanah | empty field |
| en-academic | symmetrical | trans | 均匀 ; 对称 | 对称的 ; 匀称的 | 均匀 (even/uniform) is not symmetrical |
| en-academic | distal | idtrans | ∅ | distal ; jauh dari pangkal | empty field |
| en-academic | picket | idtrans | piket ; pengawal | pengunjuk rasa ; barisan pemogok | piket = duty roster/guard, not strike picket |
| en-academic | trembling | trans | 振动 ; 震动 ; 颤动 | 颤抖 ; 发抖 | 振动/震动 = vibration, not trembling |
| en-academic | assortment | trans | 杂录 ; 杂烩 ; 杂集 | 什锦 ; 各式各样 ; 混合物 | 杂录 (miscellany writings) is wrong first |
| en-academic | bandwagon | idtrans | ∅ | tren ; arus populer | empty field |
| en-academic | birdie | idtrans | ∅ | birdie ; burung kecil | empty field |
| en-academic | dank | idtrans | lembap ; lembab | lembap ; pengap | lembab is non-standard spelling (KBBI: lembap), duplicate |
| en-academic | dismal | trans | 单调 ; 忧郁 ; 悲观 | 阴沉的 ; 凄凉的 ; 糟糕的 | 单调 (monotonous) is not dismal |
| en-academic | morbid | idtrans | mengerikan | tidak sehat ; suram ; mengerikan | mengerikan = horrifying, not morbid |
| en-academic | visceral | idtrans | visera | naluriah ; mendalam ; viseral | visera is a noun (viscera); adjective headword, leading sense instinctive |
| en-academic | wannabe | trans | 怀抱大志者 ; 野心家 | 想成为某种人的人 ; 模仿者 | 野心家 (schemer) is a mistranslation of wannabe |
| en-academic | aggregation | trans | 集 ; 集会 ; 集合 | 聚集 ; 集合 ; 聚合 | 集会 (assembly/rally) is wrong; 集 is a fragment |
| en-academic | fathom | trans | 英寻 ; 理解 | 理解 ; 英寻 | leading everyday sense is the verb (can't fathom) |
| en-academic | fathom | idtrans | depa ; memahami | memahami ; depa | leading everyday sense is the verb |
| en-academic | hedgehog | idtrans | landak | landak susu ; landak mini | landak alone = porcupine |
| en-academic | leach | idtrans | ∅ | pelindian ; melindi | empty field |
| en-academic | rapping | idtrans | mengetuk ; menggoleng ; menguit | mengetuk ; bernyanyi rap | menggoleng/menguit are not standard words for rapping |
| en-academic | throwback | idtrans | ∅ | kilas balik ; nostalgia | empty field |
| en-academic | insidious | idtrans | ∅ | berbahaya secara diam-diam ; licik | empty field |
| en-academic | offside | idtrans | ∅ | ofsaid ; offside | empty field |
| en-academic | orgy | trans | 放荡 ; 狂欢 ; 酒神节 | 狂欢聚会 ; 淫乱聚会 | 放荡 is an adjective/verb; noun headword |
| en-academic | orgy | idtrans | berpesta pora ; pesta ; rusuh | pesta seks ; pesta pora | berpesta pora is a verb, rusuh = riot; mistranslation |
| en-academic | paternity | idtrans | ∅ | status sebagai ayah ; paternitas | empty field |
| en-academic | terrier | idtrans | ∅ | anjing terier | empty field |
| en-academic | volley | idtrans | ∅ | rentetan tembakan ; tendangan voli | empty field |
| en-academic | annum | trans | 岁 ; 年 | 年 ; 每年 | 岁 (years of age) is wrong for annum |
| en-academic | clegg | idtrans | ∅ | pikat ; lalat kuda | empty field |
| en-academic | commemorative | idtrans | memperingati ; peringatan | peringatan ; kenang-kenangan | memperingati is a verb; adjective headword |
| en-academic | crucible | idtrans | ∅ | kowi ; wadah lebur | empty field |
| en-academic | hawthorn | idtrans | ∅ | pohon hawthorn | empty field |
| en-academic | moot | idtrans | ∅ | masih diperdebatkan ; tidak relevan | empty field |
| en-academic | pollard | idtrans | ∅ | pohon pangkas | empty field |
| en-academic | truthfully | trans | 反映现实 ; 合乎事实 ; 如实 | 诚实地 ; 如实地 | 反映现实/合乎事实 are not adverbs of truthfully |
| en-academic | armistice | trans | 停战协定 ; 缓和 | 停战协定 ; 停战 | 缓和 (ease) is a mistranslation |
| en-academic | calamity | trans | 悲剧 ; 惨事 ; 惨案 | 灾难 ; 灾祸 | 悲剧 (tragedy) is not calamity's leading sense |
| en-academic | curvature | idtrans | kurvatur | kelengkungan ; lengkungan | kurvatur is not standard Indonesian; KBBI uses kelengkungan |
| en-academic | frivolous | idtrans | remeh ; semberono ; sembrono | remeh ; sembrono | semberono is a Malay variant; KBBI standard is sembrono |
| en-academic | ire | idtrans | berang ; gusar ; marah | kemarahan ; amarah ; kegusaran | berang/gusar/marah are adjectives; noun headword |
| en-academic | mingle | trans | 参加 ; 混入 ; 混合起来 | 混合 ; 交往 ; 掺杂 | 参加 (participate) first is a mistranslation |
| en-academic | outcry | trans | 叫喊 ; 叫声 ; 吆喝 | 强烈抗议 ; 公众抗议 ; 呼声 | leading sense is public protest, not shouting |
| en-academic | sassy | trans | 不慎 ; 冒失 ; 无礼 | 无礼的 ; 冒失的 ; 时髦的 | 不慎 (careless) is a mistranslation |
| en-academic | soma | trans | 人体 ; 体形 ; 体格 | 躯体 ; 细胞体 | 体形/体格 (figure/build) mistranslate soma |
| en-academic | soma | idtrans | bentuk ; jasmani ; rangka | tubuh ; jasmani ; badan sel | bentuk = shape, rangka = skeleton; mistranslations |
| en-academic | symmetric | trans | 均匀 ; 对称 | 对称的 ; 匀称的 | 均匀 (even/uniform) is not symmetric |
| en-academic | affirm | trans | 宣誓 ; 断言 ; 肯定 | 肯定 ; 断言 ; 确认 | 宣誓 (take an oath) is not affirm's leading sense |
| en-academic | ani | idtrans | ∅ | burung ani | empty field |
| en-academic | assassinate | idtrans | bunuh ; membunuh | membunuh ; menghabisi | bunuh is a bare root, verb needs meN- form |
| en-academic | clockwork | idtrans | ∅ | mekanisme jam ; pegas jam | empty field |
| en-academic | equate | trans | 一致 ; 相当 ; 等同 | 等同 ; 使相等 ; 相当于 | 一致 (consistent) is wrong first for equate |
| en-academic | flaps | idtrans | kepak ; pukul | kepak ; sirip sayap | pukul (hit) is a mistranslation |
| en-academic | flask | idtrans | ∅ | labu ; botol | empty field |
| en-academic | lien | idtrans | ∅ | hak gadai ; hak retensi | empty field |
| en-academic | chute | idtrans | ∅ | saluran luncur ; peluncur | empty field |
| en-academic | exaggerate | idtrans | membesar-besarkan ; melebih-lebihkan ; memperbanyakkan | melebih-lebihkan ; membesar-besarkan | memperbanyakkan = multiply, non-standard and wrong |
| en-academic | functionally | idtrans | ∅ | secara fungsional | empty field |
| en-academic | oculus | idtrans | optik ; mata | mata | optik = optics, mistranslation |
| en-academic | sprawling | trans | 脱离行列 ; 蔓延 ; 零乱四散 | 蔓延的 ; 杂乱延伸的 ; 四肢摊开的 | 脱离行列 (fall out of ranks) is a mistranslation |
| en-academic | swag | idtrans | ∅ | barang curian ; barang rampasan | empty field |
| en-academic | tori | idtrans | ∅ | torus | empty field |
| en-academic | bagged | idtrans | menggeleber | dikantongi ; dimasukkan ke kantong | menggeleber is not a standard word for bagged |
| en-academic | britt | idtrans | ∅ | anak ikan haring | empty field |
| en-academic | hookup | idtrans | ∅ | sambungan ; koneksi | empty field |
| en-academic | marquee | idtrans | ∅ | tenda besar ; kanopi | empty field |
| en-academic | overdrive | idtrans | ∅ | kecepatan penuh ; aktivitas berlebihan | empty field |
| en-academic | sitter | idtrans | ∅ | pengasuh anak ; model lukisan | empty field |
| en-academic | tacky | trans | 发粘 ; 发黏 | 俗气的 ; 发黏的 | leading everyday sense is tasteless/cheap |
| en-academic | tacky | idtrans | ∅ | norak ; lengket | empty field |
| en-academic | anecdotal | idtrans | ∅ | anekdotal ; berdasarkan cerita | empty field |
| en-academic | croft | idtrans | ∅ | ladang kecil ; pertanian kecil | empty field |
| en-academic | greyhound | idtrans | ∅ | anjing greyhound | empty field |
| en-academic | hotspot | idtrans | ∅ | tempat populer ; titik rawan ; hotspot | empty field |
| en-academic | infestation | trans | 侵染 | 侵扰 ; 大量滋生 | 侵染 is plant-pathology infection, not infestation |
| en-academic | rapport | trans | 一致 ; 互信 ; 协调关系 | 融洽关系 ; 默契 ; 互信 | 一致 (consistency) first is not rapport |
| en-academic | aunty | trans | 伯母 ; 叔母 ; 妗 | 阿姨 ; 姑妈 ; 姨妈 | 伯母 (wife of father's elder brother) not the leading sense of aunty |
| en-academic | cockroach | idtrans | lipas | kecoak | lipas is the Malaysian form; Indonesian is kecoak |
| en-academic | hackney | idtrans | ∅ | kereta sewaan | empty field |
| en-academic | chairperson | trans | 主席 ; 会长 ; 总裁 | 主席 ; 会长 | 总裁 (company president/CEO) is a mistranslation |
| en-academic | curvy | idtrans | ∅ | berlekuk-lekuk ; melengkung | empty field |
| en-academic | grunt | idtrans | dengkuran ; menggerutu | dengusan ; mendengus ; menggerutu | dengkuran = snore, mistranslation |
| en-academic | hogg | idtrans | ∅ | domba muda | empty field |
| en-academic | jigsaw | idtrans | ∅ | teka-teki gambar ; gergaji ukir | empty field |
| en-academic | mink | idtrans | ∅ | bulu mink | empty field |
| en-academic | regenerate | idtrans | ∅ | meregenerasi ; tumbuh kembali ; memperbarui | empty field |
| en-academic | singleton | trans | 一个 | 单个 ; 单身者 | 一个 ("one") is a fragment, not a gloss |
| en-academic | tablespoon | trans | 一大汤匙 | 汤匙 ; 一汤匙的量 | leading sense is the spoon itself |
| en-academic | turd | idtrans | berak ; najis ; sial | tahi ; kotoran | berak is a verb, najis = ritual impurity; not "feces" |
| en-upper | batting | trans | 棉絮 | 击球 ; 棉絮 | leading sense is batting in baseball/cricket |
| en-upper | batting | idtrans | kapas pengisi ; bahan pengisi ; lapisan kapas | memukul bola ; kapas pengisi | leading sense is batting in baseball/cricket |
| en-upper | enthusiastic | idtrans | asyik ; hangat ; berapi-api | antusias ; bersemangat | asyik means engrossed/fun, not enthusiastic |
| en-upper | exploitation | trans | 利用 ; 剥削 ; 牺牲 | 剥削 ; 利用 | 牺牲 is a mistranslation |
| en-upper | exploitation | idtrans | eksploitasi ; pemerasan ; penganiayaan | eksploitasi ; pemerasan | penganiayaan means abuse, not exploitation |
| en-upper | grill | trans | 格架 ; 烤架 ; 铁格子 | 烤架 ; 烧烤 | leading sense is cooking grill |
| en-upper | grill | idtrans | jerjak ; jerejak | panggangan ; memanggang | jerjak is a grille/bars, not a cooking grill |
| en-upper | nationally | trans | 举国一致 ; 全国 ; 全国一致 | 全国性地 ; 在全国范围内 | 举国一致 means national unanimity, wrong first sense for adverb |
| en-upper | breakthrough | trans | 发现 ; 发觉 ; 突破性进展 | 突破 ; 重大进展 | 发现/发觉 is not the leading sense |
| en-upper | critique | trans | 分析 ; 回顾 ; 评论 | 评论 ; 批评 | 分析/回顾 is not the meaning of critique |
| en-upper | depressing | trans | 压抑 ; 忧郁 ; 无精打采 | 令人沮丧的 ; 压抑的 | 无精打采 (listless) is a mistranslation |
| en-upper | dominance | trans | 优势 ; 优越 ; 俯视 | 支配地位 ; 优势 | 俯视 (look down) is a mistranslation |
| en-upper | gateway | trans | 入口 ; 门口 ; 门框 | 门户 ; 入口 ; 通道 | 门框 (door frame) is a mistranslation |
| en-upper | justification | trans | 借口 ; 正当的理由 ; 理由 | 理由 ; 正当理由 | 借口 (excuse) as first sense is wrong |
| en-upper | organizational | idtrans | berorganisasi ; organisasi | organisasi ; keorganisasian | berorganisasi means to be in/form an organization, not the adjective |
| en-upper | popping | idtrans | menonjol ; mencuat ; menyembul | meletup ; muncul tiba-tiba | leading sense is popping sound / popping up |
| en-upper | archbishop | trans | 大教主 | 大主教 | 大教主 is not the standard term |
| en-upper | athletics | idtrans | atletik ; olahraga ; sport | atletik ; olahraga | sport is not Indonesian (olahraga) |
| en-upper | capita | trans | 头状突起 | 人均 | capita occurs in per capita; 头状突起 is a rare anatomical sense |
| en-upper | capita | idtrans | ∅ | per kapita | empty |
| en-upper | consolidated | trans | 合并 ; 熔化 | 合并的 ; 巩固的 | 熔化 (melt) is a mistranslation |
| en-upper | decree | idtrans | arahan ; dekret ; perintah | dekret ; keputusan ; perintah | arahan (directive) is not the leading sense of decree |
| en-upper | dividend | trans | 债息 ; 红利 ; 股利 | 股息 ; 红利 | 债息 (bond interest) first is wrong |
| en-upper | pardon | trans | 大赦 ; 恩赦 ; 特赦 | 原谅 ; 赦免 ; 特赦 | leading everyday sense is pardon/forgive (Pardon?), not amnesty |
| en-upper | reckless | trans | 愚勇 ; 有勇无谋 ; 莽撞 | 鲁莽的 ; 不顾后果的 | 愚勇 is not a standard word |
| en-upper | worthless | trans | 卑劣 ; 卑微 ; 无价值 | 无价值的 ; 毫无用处的 | 卑劣/卑微 first is not the leading sense |
| en-upper | yacht | trans | 快艇 ; 游艇 ; 赛艇 | 游艇 ; 帆船 | 快艇 means speedboat |
| en-upper | bidding | trans | 吩咐 ; 命令 ; 指令 | 竞标 ; 出价 ; 吩咐 | leading sense is bidding at auction/tender |
| en-upper | bidding | idtrans | perintah ; instruksi ; suruhan | penawaran ; lelang | leading sense is bidding at auction/tender |
| en-upper | dubbed | trans | 授予称号 ; 授以爵位 | 被称为 ; 配音 | leading sense is "nicknamed/called" and "dubbed (film)", not knighting |
| en-upper | gal | trans | 盖尔 | 姑娘 ; 女孩 | leading everyday sense is gal = girl; the unit is rare |
| en-upper | gal | idtrans | ∅ | gadis ; cewek | empty |
| en-upper | manor | idtrans | ∅ | rumah bangsawan ; tanah milik bangsawan | empty |
| en-upper | mic | trans | 扩音器 ; 话筒 ; 麦克风 | 麦克风 ; 话筒 | 扩音器 (amplifier/megaphone) first is wrong |
| en-upper | privileged | idtrans | beruntung | memiliki hak istimewa ; istimewa | beruntung means lucky |
| en-upper | prolonged | trans | 伸长 ; 延长 ; 扩大 | 长期的 ; 持久的 ; 延长的 | 伸长 (stretch) first is wrong |
| en-upper | suburb | idtrans | ∅ | pinggiran kota ; daerah pinggiran | empty |
| en-upper | temper | trans | 心境 ; 心情 ; 情绪 | 脾气 ; 情绪 | leading sense is temper = 脾气 (lose one's temper) |
| en-upper | automation | idtrans | ∅ | otomatisasi ; otomasi | empty |
| en-upper | colorful | idtrans | semarak ; berwarna-warni ; pusparagam | berwarna-warni ; semarak | semarak first (lively) and pusparagam are not the leading sense |
| en-upper | decorative | trans | 装璜 ; 装饰 ; 装饰性 | 装饰性的 ; 装饰的 | 装璜 is a variant/typo of 装潢 and first item is a noun |
| en-upper | eternity | idtrans | abadi ; akhirat ; kekekalan | keabadian ; kekekalan | abadi is an adjective; akhirat means the afterlife |
| en-upper | filthy | trans | 恶劣 ; 恶臭 ; 污秽 | 肮脏的 ; 污秽的 | 恶劣 first is wrong |
| en-upper | filthy | idtrans | busuk ; cemar ; kotor | kotor ; jorok | busuk (rotten) first is wrong |
| en-upper | performer | idtrans | pelaku ; penari ; penghibur | pemain ; penampil ; artis | pelaku/penari (dancer) are wrong |
| en-upper | psychologist | idtrans | psikolog ; psikologis | psikolog ; ahli psikologi | psikologis means psychological (adj) |
| en-upper | righteous | idtrans | muhsin ; salih | saleh ; benar ; adil | muhsin is a rare Arabic loan, not standard |
| en-upper | sticky | idtrans | ∅ | lengket ; lekat | empty |
| en-upper | tutorial | trans | 家庭教师 ; 辅导的 ; 辅导老师 | 教程 ; 辅导课 | 家庭教师 (tutor) is a mistranslation |
| en-upper | copied | trans | 仿效 ; 学样 ; 摹拟 | 复制 ; 抄写 ; 模仿 | leading sense is copy/duplicate |
| en-upper | curb | idtrans | ∅ | mengekang ; membatasi ; tepi trotoar | empty |
| en-upper | distribute | idtrans | melaksanakan ; membagi ; membagi-bagikan | mendistribusikan ; membagikan ; menyalurkan | melaksanakan (carry out) is a mistranslation |
| en-upper | dong | trans | 东 ; 盾 ; 越南盾 | 越南盾 | 东 is a mistranslation |
| en-upper | gamble | trans | 赌金 | 赌博 ; 冒险 | 赌金 (stake) first is not leading sense |
| en-upper | gamble | idtrans | taruhan ; pertaruhan ; judi | berjudi ; mempertaruhkan ; pertaruhan | leading sense is gamble = to bet/risk |
| en-upper | hesitate | trans | 不愿 ; 动摇 ; 犹豫 | 犹豫 ; 踌躇 | 不愿 first is wrong |
| en-upper | horny | trans | 有角 ; 有角状突起 ; 角状 | 性欲旺盛的 ; 好色的 | leading everyday sense is sexually aroused; horned is rare |
| en-upper | horny | idtrans | bertanduk ; seperti tanduk | bernafsu ; terangsang | leading everyday sense is sexually aroused |
| en-upper | loudly | trans | 吵闹 ; 吵闹地 ; 嘈杂地 | 大声地 ; 响亮地 | 吵闹 is an adjective and not the leading sense of loudly |
| en-upper | neglect | trans | 废止 ; 忽视 ; 无视 | 忽视 ; 忽略 ; 疏忽 | 废止 (abolish) is a mistranslation |
| en-upper | oppression | idtrans | penganiayaan ; penindasan | penindasan ; kezaliman | penganiayaan (abuse) first is wrong |
| en-upper | pitcher | trans | 一水壶量 | 投手 ; 水罐 | 一水壶量 is a rare sense; leading are pitcher (baseball)/jug |
| en-upper | pitcher | idtrans | buyung ; isi ; kendi | pelempar ; kendi ; teko | isi is a fragment; leading are pitcher/jug |
| en-upper | populated | trans | 有人居住地 | 有人居住的 ; 人口稠密的 | 有人居住地 is a fragment/noun |
| en-upper | pumped | idtrans | ∅ | bersemangat ; dipompa | empty |
| en-upper | surroundings | trans | 环境或背景 | 环境 ; 周围 | 环境或背景 is a definition fragment |
| en-upper | tearing | trans | 泪液分泌 ; 流泪 | 撕裂 ; 撕扯 ; 流泪 | leading sense is tearing = ripping |
| en-upper | tearing | idtrans | berair mata ; mengeluarkan air mata ; menangis | merobek ; mengoyak | leading sense is tearing = ripping |
| en-upper | alignment | trans | 同盟 ; 联盟 | 对齐 ; 排列 ; 一致 | 同盟 first is not the leading sense |
| en-upper | alignment | idtrans | persekutuan ; aliansi ; koalisi ; penyelarasan | penyelarasan ; kesejajaran | persekutuan/aliansi first is not the leading sense |
| en-upper | bliss | idtrans | gembira ; kebahagiaan ; ketenangan | kebahagiaan ; sukacita | gembira is an adjective for a noun headword |
| en-upper | fertility | trans | 丰产 ; 丰饶 ; 多产 | 生育力 ; 肥沃 | 丰产/丰饶 first is not the leading sense |
| en-upper | jade | idtrans | jed ; batu giok | giok ; batu giok | jed is not a standard word |
| en-upper | participant | idtrans | pengikut ; peserta | peserta ; partisipan | pengikut means follower |
| en-upper | phantom | trans | 妖怪 ; 幻影 ; 幽灵 | 幽灵 ; 幻影 | 妖怪 (monster) is a mistranslation |
| en-upper | render | trans | 供应 ; 供给 ; 提供 | 使成为 ; 提供 ; 渲染 | 供应/供给 first is not the leading sense |
| en-upper | sociology | idtrans | sosiologi ; sosiolog | sosiologi | sosiolog means sociologist |
| en-upper | tenant | trans | 佃户 ; 房客 ; 承租人 | 租户 ; 房客 ; 承租人 | 佃户 (tenant farmer) first is not the leading sense |
| en-upper | crawl | trans | 匍 ; 匍匐 ; 爬 | 爬 ; 爬行 ; 匍匐 | 匍 alone is not a word |
| en-upper | flats | trans | 平跟鞋 | 公寓 ; 平底鞋 | leading sense is flats = apartments |
| en-upper | flats | idtrans | sepatu datar ; sepatu tanpa hak | apartemen ; rumah susun ; sepatu datar | leading sense is flats = apartments |
| en-upper | flint | trans | 弗林特 ; 打火石 ; 燧石 | 燧石 ; 打火石 | 弗林特 (transliteration) first is wrong |
| en-upper | tesla | idtrans | ∅ | tesla | empty |
| en-upper | wheeler | idtrans | ∅ | kuda penarik belakang | empty |
| en-upper | payroll | idtrans | ∅ | daftar gaji ; penggajian | empty |
| en-upper | shipment | idtrans | angkutan ; barang ; beban | pengiriman ; kiriman ; muatan | beban (burden) is a mistranslation |
| en-upper | stainless | trans | 不锈钢 | 不锈的 | 不锈钢 is a noun; headword is an adjective |
| en-upper | stainless | idtrans | ∅ | tahan karat ; antikarat | empty |
| en-upper | unveiled | idtrans | ∅ | diungkap ; diresmikan ; diperkenalkan | empty |
| en-upper | warmer | trans | 保温器 ; 加热器 ; 取暖器 | 更温暖的 ; 保暖器 | leading sense is comparative of warm |
| en-upper | warmer | idtrans | pemanas | lebih hangat ; pemanas | leading sense is comparative of warm |
| en-upper | attach | trans | 依附 | 附上 ; 系上 ; 连接 | 依附 first is not the leading sense |
| en-upper | cue | trans | 线索 | 提示 ; 信号 ; 线索 | leading sense is cue = prompt/signal |
| en-upper | deed | trans | 转让契约 | 行为 ; 事迹 ; 契约 | leading sense is deed = act |
| en-upper | deed | idtrans | akta | perbuatan ; tindakan ; akta | leading sense is deed = act |
| en-upper | gore | idtrans | pesak | darah kental ; menanduk | leading sense is gore = blood/violence |
| en-upper | halo | trans | 环 ; 环状物 | 光环 ; 光晕 | 环 first is not the leading sense |
| en-upper | mortar | trans | 曲射炮 ; 榴弹炮 ; 迫击炮 | 迫击炮 ; 灰浆 | 曲射炮/榴弹炮 (howitzer) are wrong |
| en-upper | pyramid | trans | 棱锥 ; 棱锥体 ; 角锥 | 金字塔 ; 棱锥 | leading sense is pyramid (Egypt) |
| en-upper | pyramid | idtrans | limas | piramida ; limas | leading sense is pyramid (Egypt) |
| en-upper | retailer | idtrans | ∅ | pengecer ; peritel | empty |
| en-upper | rigid | trans | 严厉 ; 严格 ; 顽固 | 僵硬的 ; 死板的 ; 严格的 | 严厉 first is not the leading sense |
| en-upper | violate | trans | 妨碍 ; 违反 | 违反 ; 侵犯 | 妨碍 (hinder) first is wrong |
| en-upper | anticipation | idtrans | mengharapkan ; penuh harapan | antisipasi ; harapan ; penantian | mengharapkan is a verb for a noun headword |
| en-upper | contempt | idtrans | kekejian ; penghinaan | penghinaan ; cemoohan | kekejian (atrocity) first is wrong |
| en-upper | ingredient | trans | 因素 ; 成份 ; 成分 | 成分 ; 原料 ; 配料 | 因素 (factor) first is wrong |
| en-upper | ironically | trans | 嘲讽 ; 挖苦 ; 讽刺 | 讽刺的是 ; 具有讽刺意味地 | 嘲讽/挖苦 (mock) are wrong for ironically |
| en-upper | mil | idtrans | ∅ | seperseribu inci | empty |
| en-upper | rainy | trans | 下阵雨 ; 下雨 ; 多阵雨 | 多雨的 ; 下雨的 | 下阵雨 is a verb phrase; headword is an adjective |
| en-upper | rust | trans | 生锈 ; 类似铁锈的斑痕或外层 ; 锈 | 锈 ; 铁锈 ; 生锈 | definition fragment item |
| en-upper | transferring | trans | 再分配 ; 再指定 ; 调任 | 转移 ; 调动 ; 转让 | 再分配/再指定 first are wrong |
| en-upper | vanity | trans | 自尊 ; 自负 ; 虚荣心 | 虚荣心 ; 自负 | 自尊 (self-respect) first is wrong |
| en-upper | aerospace | trans | 航空宇宙 | 航空航天 | 航空宇宙 is not standard Chinese |
| en-upper | aerospace | idtrans | langit ; dirgantara ; kedirgantaraan | kedirgantaraan ; dirgantara | langit (sky) first is wrong |
| en-upper | bacterial | idtrans | ∅ | bakteri ; bakterial | empty |
| en-upper | excel | trans | 凌驾 ; 引人注目 ; 擅长 | 擅长 ; 胜过 | 凌驾 first is not the leading sense |
| en-upper | excel | idtrans | melebihi ; mengatasi ; mengungguli | unggul ; mengungguli ; berprestasi | melebihi first is not the leading sense |
| en-upper | faded | trans | 变白 ; 已褪色 ; 漂白了 | 褪色的 ; 已褪色 | 变白 first is wrong |
| en-upper | sorrow | trans | 后悔 ; 悲伤 ; 懊悔 | 悲伤 ; 悲痛 ; 哀伤 | 后悔 (regret) first is wrong |
| en-upper | termination | trans | 届期 ; 满期 ; 终止 | 终止 ; 结束 ; 解雇 | 届期/满期 first are wrong |
| en-upper | undertake | idtrans | memikul ; menanggulangi ; menerima | melakukan ; menjalankan ; mengemban | menanggulangi means to tackle/cope with |
| en-upper | aisle | trans | 林中小径 ; 狭长通道 ; 过道 | 过道 ; 通道 | 林中小径 first is wrong |
| en-upper | dismissal | trans | 解职令 ; 解雇通知书 | 解雇 ; 开除 ; 驳回 | 解职令 (dismissal notice) first is not the leading sense |
| en-upper | hallway | trans | 大厅 ; 走廊 ; 门厅 | 走廊 ; 门厅 | 大厅 (hall) first is wrong |
| en-upper | homosexual | trans | 同性性欲 ; 同性恋 | 同性恋的 ; 同性恋者 | 同性性欲 is not the leading sense |
| en-upper | microphone | trans | 扩音器 ; 话筒 ; 麦克风 | 麦克风 ; 话筒 | 扩音器 (amplifier/megaphone) first is wrong |
| en-upper | motto | idtrans | cogan ; semboyan ; moto | semboyan ; moto | cogan is Malaysian |
| en-upper | obstacle | trans | 妨碍 ; 栅栏 ; 障碍 | 障碍 ; 障碍物 | 栅栏 (fence) is a mistranslation |
| en-upper | plantation | idtrans | ladang ; perkebunan | perkebunan | ladang (field) first is wrong |
| en-upper | raining | trans | 下雨般 ; 像雨点般落下 | 下雨 | 下雨般 is a fragment |
| en-upper | shaping | idtrans | pembatasan ; pembentukan | pembentukan | pembatasan (limitation) is a mistranslation |
| en-upper | slogan | trans | 口号 ; 座右铭 ; 标语 | 口号 ; 标语 | 座右铭 (motto) is a mistranslation for slogan |
| en-upper | strive | trans | 企图 ; 力争 ; 力图 | 努力 ; 力争 ; 奋斗 | 企图 (attempt, pejorative) first is wrong |
| en-upper | volatile | trans | 挥发性 ; 易挥发 ; 易气化 | 不稳定的 ; 易变的 ; 易挥发的 | leading sense is unstable |
| en-upper | volatile | idtrans | volatil | bergejolak ; tidak stabil ; mudah menguap | leading sense is unstable |
| en-upper | continuation | trans | 冗长 ; 延伸 ; 延长 | 继续 ; 延续 ; 后续 | 冗长 (tedious) first is wrong |
| en-upper | convoy | trans | 护航 ; 护运 | 车队 ; 船队 ; 护送队 | 护航 first is not the leading sense |
| en-upper | detector | trans | 传感器 | 探测器 ; 检测器 | 传感器 (sensor) first is wrong |
| en-upper | hazardous | trans | 冒危险 ; 冒险 ; 危险 | 危险的 ; 有害的 | 冒危险 is a verb phrase for an adjective |
| en-upper | litter | trans | 乱扔 | 垃圾 ; 乱扔的杂物 ; 乱扔 | 乱扔 is a verb; leading sense is rubbish |
| en-upper | marginal | trans | 仅仅 ; 刚刚充足 ; 刚好够 | 边缘的 ; 微小的 ; 勉强够的 | 仅仅 (merely) first is wrong |
| en-upper | pedestrian | idtrans | ∅ | pejalan kaki | empty |
| en-upper | programmed | trans | 安排活动 | 编程的 ; 预设的 | 安排活动 is a fragment |
| en-upper | relaxation | trans | 弛松 | 放松 ; 休息 | 弛松 is not a standard word |
| en-upper | spontaneous | trans | 无意识 ; 自发 ; 自然 | 自发的 ; 自然的 | 无意识 first is wrong |
| en-upper | starred | trans | 星号标记 | 主演 ; 标星号的 | leading sense is starred in (a film) |
| en-upper | starred | idtrans | ∅ | dibintangi ; membintangi | empty |
| en-upper | tract | trans | 小册子 | 大片土地 ; 消化道 ; 小册子 | leading sense is a tract of land / digestive tract |
| en-upper | tract | idtrans | risalah | bidang tanah ; saluran ; risalah | leading sense is a tract of land / digestive tract |
| en-upper | winding | trans | 卷 ; 卷绕 ; 弯曲 | 蜿蜒的 ; 弯曲的 ; 卷绕 | 卷 first is not the leading sense |
| en-upper | winding | idtrans | penggulungan ; pemutaran ; berliku-liku | berliku-liku ; berkelok-kelok ; penggulungan | leading sense is winding (road) |
| en-upper | chronicle | trans | 历史 ; 历史记录 ; 经历 | 编年史 ; 记录 | 历史/经历 are not the meaning |
| en-upper | emission | trans | 发射 ; 辐射 | 排放 ; 排放物 ; 发射 | leading sense is emission = 排放 |
| en-upper | fracture | trans | 打破 ; 折断 ; 破碎 | 骨折 ; 断裂 | 打破 first is not the leading sense |
| en-upper | gaze | idtrans | renungan ; pandangan ; tatapan | tatapan ; pandangan | renungan (contemplation) first is wrong |
| en-upper | hustle | trans | 欺诈 ; 行骗 ; 诈骗 | 忙乱 ; 催促 ; 诈骗 | leading sense is hustle (and bustle) |
| en-upper | hustle | idtrans | penipuan | kesibukan ; hiruk-pikuk ; penipuan | leading sense is hustle (and bustle) |
| en-upper | irregular | trans | 不合法 ; 不合规范的 ; 不规则的 | 不规则的 ; 不规律的 ; 不合规范的 | 不合法 first is wrong |
| en-upper | mack | idtrans | ∅ | jas hujan | empty |
| en-upper | meaningless | trans | 不起作用 ; 徒劳 ; 徒劳无益 | 无意义的 ; 毫无意义 | 不起作用 first is wrong |
| en-upper | modelling | trans | 模制件 ; 模子 ; 铸造物 | 建模 ; 模特工作 ; 造型 | 模制件/模子 are wrong senses first |
| en-upper | overlap | trans | 完全一致 ; 重叠 | 重叠 ; 部分重合 | 完全一致 is a mistranslation |
| en-upper | prank | idtrans | bercanda ; bergurau ; gelagat | lelucon ; keisengan ; olok-olok | bercanda is a verb; gelagat is wrong |
| en-upper | premature | trans | 不到时候 ; 不合时宜 ; 不当令 | 过早的 ; 早产的 | 不到时候/不当令 first are not the leading sense |
| en-upper | quartz | idtrans | kuarza ; kuarsa | kuarsa | kuarza is not standard Indonesian |
| en-upper | accomplishment | trans | 完成 ; 成就 | 成就 ; 成绩 ; 完成 | 完成 first is not the leading sense |
| en-upper | accomplishment | idtrans | pelaksanaan ; pencapaian ; penyelesaian | pencapaian ; prestasi | pelaksanaan first is not the leading sense |
| en-upper | allegiance | trans | 奉献 ; 忠诚 ; 忠贞 | 忠诚 ; 效忠 | 奉献 first is wrong |
| en-upper | beads | trans | 念珠 | 珠子 ; 串珠 | 念珠 first is not the leading sense |
| en-upper | chalk | trans | 白垩 | 粉笔 ; 白垩 | leading everyday sense is chalk for writing |
| en-upper | chilling | trans | 冷却 ; 致冷 | 令人毛骨悚然的 ; 冷却 | leading sense is chilling = frightening |
| en-upper | chilling | idtrans | pendinginan ; penyejukan ; udara dingin | mengerikan ; menyeramkan ; pendinginan | leading sense is chilling = frightening |
| en-upper | ghetto | trans | 生活区 | 贫民区 ; 少数民族聚居区 | 生活区 is a mistranslation |
| en-upper | helpless | trans | 不由自主 ; 不能自立 ; 无力 | 无助的 ; 无能为力的 | 不由自主 first is wrong |
| en-upper | negatively | trans | 有害 | 消极地 ; 负面地 | 有害 is not an adverb and not the leading sense |
| en-upper | poetic | trans | 诗 ; 诗意 | 诗意的 ; 诗的 | 诗 is a noun for an adjective |
| en-upper | receipts | trans | 总收入 ; 收入 ; 毛利 | 收据 ; 收入 | leading sense is receipts = slips of paper |
| en-upper | receipts | idtrans | gros ; pendapatan | kuitansi ; tanda terima ; penerimaan | gros is not a word; leading sense is receipts |
| en-upper | scoop | trans | 一满勺 ; 一满斗 ; 一满铲 | 勺子 ; 舀 ; 独家新闻 | 一满勺 is not the leading sense |
| en-upper | scoop | idtrans | ∅ | sendok ; menyendok ; sekop | empty |
| en-upper | scotch | trans | 刻痕 | 苏格兰威士忌 ; 苏格兰的 | leading sense is Scotch (whisky) |
| en-upper | sol | idtrans | ∅ | sol | empty |
| en-upper | communal | trans | 公有 ; 社区人民 | 公共的 ; 社区的 | 社区人民 is a fragment |
| en-upper | defect | idtrans | kecacatan ; kecelaan ; kelemahan | cacat ; kerusakan ; kelemahan | kecelaan is not a standard word |
| en-upper | mutually | trans | 互助 ; 互相 ; 彼此 | 互相 ; 彼此 | 互助 (mutual aid) is a mistranslation |
| en-upper | reinforce | trans | 增援 ; 补充 | 加强 ; 巩固 ; 增援 | 加强 missing; 增援 first is not the leading sense |
| en-upper | restart | idtrans | pulih | memulai ulang ; memulai kembali | pulih (recover) is a mistranslation |
| en-upper | staple | trans | 日常必须品 | 主食 ; 主要产品 ; 订书钉 | 日常必须品 is a fragment and contains a typo |
| en-upper | strand | trans | 串 | 缕 ; 股 ; 串 | 串 alone is not the leading sense |
| en-upper | stunned | idtrans | ∅ | tertegun ; terpana | empty |
| en-upper | swelling | idtrans | bengkak ; benjol ; cakap besar | pembengkakan ; bengkak | cakap besar (boasting) is a mistranslation |
| en-upper | tails | trans | 燕尾服 ; 男式夜礼服 | 尾巴 ; 反面 | leading sense is tails (plural of tail / coin side) |
| en-upper | tails | idtrans | ∅ | ekor ; sisi angka koin | empty |
| en-upper | activism | trans | 激进主义 | 社会运动 ; 行动主义 | 激进主义 (radicalism) is a mistranslation |
| en-upper | borne | trans | 具有 ; 怀有 | 承担 ; 携带 ; 传播 | 具有/怀有 are not the leading sense of borne |
| en-upper | bunker | trans | 沙障 | 地堡 ; 掩体 | 沙障 (golf) is not the leading sense |
| en-upper | disappoint | idtrans | hampa ; kecewa ; menghampakan | mengecewakan | hampa/kecewa are adjectives for a verb headword |
| en-upper | fixture | idtrans | pemasangan | perlengkapan tetap ; perabot tetap | pemasangan (installation) is a mistranslation |
| en-upper | garrison | trans | 堡垒 ; 要塞 | 驻军 ; 卫戍部队 | 堡垒 first is not the leading sense |
| en-upper | goodwill | trans | 信誉 ; 商誉 | 善意 ; 友好 ; 商誉 | leading everyday sense is goodwill = good intention |
| en-upper | goodwill | idtrans | nama baik ; niat baik ; muhibah | niat baik ; iktikad baik | nama baik first is not the leading sense |
| en-upper | govern | trans | 决定 ; 统治 | 统治 ; 治理 ; 管理 | 决定 first is not the leading sense |
| en-upper | govern | idtrans | memerintah ; memerintahi ; memerintahkan | memerintah ; mengatur | memerintahkan means to order/command |
| en-upper | lag | trans | 过渡期间 | 滞后 ; 延迟 ; 时间差 | 过渡期间 is a mistranslation |
| en-upper | locality | trans | 周围 ; 周边 ; 附近 | 地区 ; 地点 | 周围/附近 are vicinity glosses, not locality |
| en-upper | locality | idtrans | kawasan ; sekitar ; tempat | daerah ; tempat ; kawasan | kawasan/sekitar are vicinity glosses |
| en-upper | mist | idtrans | kabut ; kabus | kabut | kabus is Malaysian |
| en-upper | peculiar | trans | 特别 ; 特殊 ; 独特 | 奇怪的 ; 特有的 | leading sense is peculiar = strange |
| en-upper | peculiar | idtrans | khas ; khusus ; spesial | aneh ; ganjil ; khas | leading sense is peculiar = strange |
| en-upper | proprietary | trans | 占有权 ; 所有权 | 专有的 ; 专利的 | 占有权 is a noun and not the leading sense |
| en-upper | rash | idtrans | kudis ; ruam | ruam ; bintik merah | kudis (scabies) first is wrong |
| en-upper | reside | idtrans | bercokol ; berdiam ; bersemayam | tinggal ; bertempat tinggal ; berdiam | bercokol/bersemayam are wrong first senses |
| en-upper | tutor | trans | 指导 ; 指导员 ; 教练 | 家庭教师 ; 导师 ; 辅导 | 指导 (verb) first is not the leading sense |
| en-upper | popping | trans | 凸出 ; 突出 | 砰地爆开 ; 冒出 ; 突出 | leading sense is popping sound / popping up (verifier's wording of the same sense) |
| en-upper | gore | trans | 三角形布 | 血腥场面 ; 用角顶伤 | leading sense is gore = blood/violence (verifier's wording of the same sense) |
| en-upper | thrill | idtrans | ∅ | menggetarkan hati ; menggembirakan ; sensasi | empty (verifier's wording of the same sense) |
| en-upper | scotch | idtrans | takik ; torehan | wiski Skotlandia ; takik | leading sense is Scotch (whisky) (verifier's wording of the same sense) |
| en-upper | bunker | idtrans | ∅ | bungker ; kubu perlindungan | empty (verifier's wording of the same sense) |
| en-upper | scarlet | trans | 樱桃色 ; 洋红色 ; 深红色 | 猩红色 ; 鲜红色 | 樱桃色/洋红色 are not scarlet |
| en-upper | adapter | idtrans | ∅ | adaptor | empty |
| en-upper | adjustable | idtrans | ∅ | dapat disetel ; dapat disesuaikan | empty |
| en-upper | adulthood | trans | 完全发育 ; 成熟 | 成年 ; 成年期 | 完全发育 is a definition fragment |
| en-upper | attendant | trans | 跟班 ; 随从 | 服务员 ; 侍者 ; 随从 | 跟班 is not the leading sense |
| en-upper | binge | idtrans | makan ; melahap ; memajuh | makan berlebihan ; melahap ; pesta pora | makan too generic; memajuh Malaysian |
| en-upper | brutality | idtrans | barbarisme ; kebiadaban ; keganasan | kebrutalan ; kekejaman ; kebiadaban | barbarisme first is off |
| en-upper | caste | trans | 社会地位 | 种姓 ; 等级 | 社会地位 is not caste |
| en-upper | cellar | idtrans | ∅ | ruang bawah tanah ; gudang bawah tanah | empty |
| en-upper | cinematic | idtrans | ∅ | sinematik | empty |
| en-upper | cinematic | trans | 有关电影 ; 电影院 | 电影的 ; 电影般的 | 电影院 (cinema) is a mistranslation |
| en-upper | climax | trans | 达到顶点 | 高潮 ; 顶点 | 达到顶点 is a verb phrase; noun headword |
| en-upper | crimson | idtrans | kemerah-merahan ; kemerahan ; merah | merah tua ; merah darah | kemerah-merahan (reddish) is a mistranslation |
| en-upper | crimson | trans | 樱桃色 ; 洋红色 ; 深红色 | 深红色 ; 绯红 | 樱桃色 is not crimson |
| en-upper | cultivated | idtrans | ∅ | dibudidayakan ; berbudaya | empty |
| en-upper | incurred | idtrans | melibatkan ; menanggung ; mendatangkan | menanggung ; mengalami ; mendatangkan | melibatkan (involve) is a mistranslation |
| en-upper | mare | idtrans | ∅ | kuda betina | empty |
| en-upper | muddy | idtrans | berawa-rawa ; berpaya | berlumpur ; keruh | berpaya is Malaysian; rawa not muddy |
| en-upper | muddy | trans | 似沼泽 ; 多沼地 ; 沼地 | 泥泞的 ; 沾满泥的 ; 浑浊的 | 似沼泽 is not the leading sense |
| en-upper | nominal | trans | 写有名字 ; 含名字 | 名义上的 ; 象征性的 ; 名词性的 | 写有名字 is a fragment |
| en-upper | pairing | idtrans | ∅ | pemasangan ; pasangan | empty |
| en-upper | pairing | trans | 成对 ; 摞合 ; 配双 | 配对 ; 成对 ; 搭配 | 摞合 is a non-word |
| en-upper | restless | idtrans | gelisah ; miang ; gatal | gelisah ; resah ; tidak bisa diam | miang/gatal (itchy) are mistranslations |
| en-upper | sap | idtrans | getah ; sap | getah ; cairan tumbuhan | sap is English, not Indonesian |
| en-upper | segregation | trans | 分异 ; 分离 | 隔离 ; 种族隔离 ; 分离 | 分异 is a rare technical sense |
| en-upper | shaken | idtrans | bergegar ; bergetar ; menggegar | terguncang ; diguncang ; gemetar | bergegar/menggegar are Malaysian |
| en-upper | strait | trans | 困境 ; 窘境 | 海峡 ; 困境 | leading sense is 海峡 |
| en-upper | suppressed | idtrans | ∅ | tertekan ; ditekan ; terpendam | empty |
| en-upper | accumulation | idtrans | himpunan ; kumpulan ; timbunan | akumulasi ; penumpukan ; timbunan | himpunan (set) first is off |
| en-upper | accumulation | trans | 增长 | 积累 ; 积聚 ; 堆积 | 增长 is not accumulation |
| en-upper | admiration | idtrans | hormat ; penghargaan | kekaguman ; penghargaan | hormat (respect) is not admiration |
| en-upper | aesthetics | idtrans | estetik ; estetika ; aestetika | estetika | estetik/aestetika non-standard |
| en-upper | asserted | idtrans | ∅ | ditegaskan ; dinyatakan | empty |
| en-upper | barker | trans | 狗 | 招揽顾客的人 | 狗 is not barker |
| en-upper | billing | idtrans | ∅ | penagihan ; tagihan | empty |
| en-upper | booty | idtrans | jarah ; penjarahan ; curian | rampasan ; jarahan | jarah is a root form |
| en-upper | bravery | idtrans | berani ; bersemangat ; keberanian | keberanian | berani/bersemangat are adjectives; noun headword |
| en-upper | browse | idtrans | berbelanja ; melihat-lihat | melihat-lihat ; menjelajah ; membaca sekilas | berbelanja (shop) is not browse |
| en-upper | buff | idtrans | ∅ | penggemar ; pencinta | empty |
| en-upper | buff | trans | 牛皮 | 爱好者 ; 迷 ; 浅黄色 | 牛皮 is a rare sense first |
| en-upper | commence | idtrans | berangkat ; bermula ; beroleh | memulai ; dimulai | berangkat/beroleh wrong; bermula Malaysian |
| en-upper | congratulate | idtrans | ∅ | memberi selamat ; mengucapkan selamat | empty |
| en-upper | cynical | trans | 厌恶人类 ; 愤世嫉俗 | 愤世嫉俗的 ; 怀疑的 | 厌恶人类 (misanthropic) is not the leading sense |
| en-upper | echoes | idtrans | gaung ; kumandang ; tala | gema ; gaung ; kumandang | tala (tuning) is a mistranslation |
| en-upper | elastic | idtrans | ∅ | elastis ; karet | empty |
| en-upper | elastic | trans | 弹性织品 | 有弹性的 ; 松紧带 | 弹性织品 not the leading sense |
| en-upper | fetish | trans | 物神 ; 符咒 ; 迷信 | 迷恋 ; 恋物癖 ; 物神 | 物神 rare sense first |
| en-upper | grin | trans | 裂口笑 ; 露齿而笑 | 露齿而笑 ; 咧嘴笑 | 裂口笑 is a non-word |
| en-upper | happiest | idtrans | besar hati ; ceria ; gemirang | paling bahagia ; terbahagia | gemirang is a non-word; besar hati off |
| en-upper | lumber | trans | 制材 ; 成材 ; 方材 | 木材 ; 木料 | 制材/方材 rare technical terms |
| en-upper | marital | idtrans | ∅ | perkawinan ; pernikahan | empty |
| en-upper | nineteen | idtrans | ∅ | sembilan belas | empty |
| en-upper | orbital | idtrans | ∅ | orbital ; orbit | empty |
| en-upper | patriotism | idtrans | nasionalisme ; patriotisme | patriotisme ; cinta tanah air | nasionalisme is a different concept |
| en-upper | rested | idtrans | ∅ | segar kembali ; cukup istirahat | empty |
| en-upper | rested | trans | 休息 | 休息好的 ; 精力恢复的 | 休息 is a verb; adjective headword |
| en-upper | sermon | idtrans | ∅ | khotbah ; ceramah | empty |
| en-upper | sucker | idtrans | ∅ | orang yang mudah ditipu ; pengisap | empty |
| en-upper | sucker | trans | 根出条 | 容易受骗的人 ; 吸盘 ; 棒棒糖 | 根出条 is a rare sense first |
| en-upper | superiority | idtrans | kemenangan ; keunggulan ; superioritas | keunggulan ; superioritas | kemenangan (victory) is a mistranslation |
| en-upper | supervised | idtrans | ∅ | diawasi | empty |
| en-upper | surreal | idtrans | ∅ | surealis ; tidak nyata | empty |
| en-upper | tease | idtrans | usikan ; ejek | menggoda ; mengejek ; ejekan | usikan is Malaysian; ejek root |
| en-upper | unreal | idtrans | ∅ | tidak nyata ; khayal | empty |
| en-upper | vibration | idtrans | getaran ; gigil | getaran ; vibrasi | gigil (shiver) is a mistranslation |
| en-upper | wartime | idtrans | ∅ | masa perang | empty |
| en-upper | abdominal | idtrans | abdomen | perut ; abdominal | abdomen is a noun; adjective headword |
| en-upper | awaited | idtrans | ∅ | dinanti-nantikan ; ditunggu | empty |
| en-upper | cheesy | idtrans | buruk ; kotor ; murah | murahan ; norak ; picisan | kotor (dirty) is a mistranslation |
| en-upper | citrus | idtrans | ∅ | jeruk ; sitrus | empty |
| en-upper | clad | idtrans | ∅ | berpakaian ; berlapis | empty |
| en-upper | competence | idtrans | kelayakan ; kemampuan ; kompeten | kompetensi ; kemampuan ; kecakapan | kompeten is an adjective |
| en-upper | constituent | idtrans | ahli ; anasir ; bagian | unsur ; komponen ; pemilih | ahli (Malaysian member)/anasir off |
| en-upper | constituent | trans | 元件 ; 成分 ; 组件 | 成分 ; 组成部分 ; 选民 | 元件 not the leading sense |
| en-upper | dictate | idtrans | merencanakan | mendikte ; menentukan | merencanakan (plan) is a mistranslation |
| en-upper | dominating | idtrans | ∅ | mendominasi ; dominan | empty |
| en-upper | duct | idtrans | ∅ | saluran ; pipa | empty |
| en-upper | electromagnetic | idtrans | elektromagnet | elektromagnetik | elektromagnet is a noun (the device) |
| en-upper | flyer | idtrans | pelekat ; selebaran ; surat edaran | selebaran ; brosur | pelekat (sticker) is a mistranslation |
| en-upper | foreman | trans | 上司 ; 工头 ; 社长 | 工头 ; 领班 | 社长 is a mistranslation; 上司 not leading |
| en-upper | improper | idtrans | sumbang | tidak pantas ; tidak patut ; tidak layak | sumbang is a mistranslation |
| en-upper | influx | idtrans | kebanjiran | arus masuk ; masuknya ; serbuan | kebanjiran (flooded) wrong |
| en-upper | installment | idtrans | ∅ | cicilan ; angsuran | empty |
| en-upper | kernel | idtrans | ∅ | inti biji ; biji ; kernel | empty |
| en-upper | miner | idtrans | ∅ | penambang ; buruh tambang | empty |
| en-upper | mosaic | idtrans | ∅ | mosaik | empty |
| en-upper | mustang | idtrans | ∅ | kuda mustang | empty |
| en-upper | priceless | idtrans | ∅ | tak ternilai ; sangat berharga | empty |
| en-upper | swipe | idtrans | berpupuh ; memukul | menggesek ; mengusap ; memukul | berpupuh is non-standard |
| en-upper | swipe | trans | 猛打 ; 用力挥击 | 刷 ; 滑动 ; 猛击 | leading modern sense is swipe (card/screen) |
| en-upper | tang | idtrans | pedar ; rasa | rasa tajam ; aroma menyengat | pedar non-standard |
| en-upper | tolerant | idtrans | tahan sabar ; toleran ; bersabar | toleran ; bertoleransi ; sabar | tahan sabar is not standard |
| en-upper | toxicity | idtrans | ∅ | toksisitas ; daya racun | empty |
| en-upper | wrapping | idtrans | berbulang ; memalut ; membukut | membungkus ; pembungkus ; kertas pembungkus | berbulang/memalut/membukut are Malaysian or non-standard |
| en-upper | affirmative | idtrans | ∅ | afirmatif ; positif | empty |
| en-upper | archaeology | idtrans | arkeologi ; arkeolog ; arkeologis | arkeologi | arkeolog = archaeologist (wrong word) |
| en-upper | arse | idtrans | ∅ | pantat ; bokong | empty |
| en-upper | arse | trans | 屁眼 | 屁股 | 屁眼 (anus) is not the leading sense of arse |
| en-upper | attained | idtrans | ∅ | tercapai ; diraih | empty |
| en-upper | autopsy | idtrans | ∅ | autopsi ; bedah mayat | empty |
| en-upper | brightness | idtrans | cahaya ; cerah ; kilauan | kecerahan ; terang | cerah is an adjective; cahaya is light, not brightness |
| en-upper | brushed | idtrans | ∅ | disikat ; diusap | empty |
| en-upper | cloak | trans | 遮盖物 | 斗篷 ; 披风 ; 遮盖物 | 遮盖物 not the leading sense |
| en-upper | colt | idtrans | ∅ | anak kuda jantan | empty |
| en-upper | deportation | trans | 放逐 ; 流亡 ; 流放 | 驱逐出境 ; 遣返 | 放逐/流亡 not the leading sense |
| en-upper | deserving | idtrans | ∅ | layak ; pantas | empty |
| en-upper | discourage | idtrans | mematahkan ; menahan ; menghalang | mencegah ; mematahkan semangat ; menghalangi | menghalang is Malaysian |
| en-upper | distressed | idtrans | ∅ | tertekan ; sedih ; kesusahan | empty |
| en-upper | distressed | trans | 窘迫 ; 财政紧迫 ; 贫困的 | 苦恼的 ; 痛苦的 ; 陷入困境的 | 财政紧迫 is a narrow sense first |
| en-upper | dungeon | idtrans | ∅ | penjara bawah tanah | empty |
| en-upper | fiery | idtrans | benar-benar ; berapi-api ; bersemangat | berapi-api ; bersemangat ; menyala | benar-benar (truly) is a mistranslation |
| en-upper | flipping | idtrans | ∅ | membalik ; membolak-balik | empty |
| en-upper | flux | trans | 流动率 | 不断变化 ; 流动 ; 通量 | 流动率 is a fragment |
| en-upper | goofy | idtrans | sinting | konyol ; bodoh ; lucu | sinting (crazy) is a mistranslation |
| en-upper | immensely | trans | 广大 ; 极大 | 极大地 ; 非常 | 广大 is an adjective; headword is an adverb |
| en-upper | indicative | idtrans | menerangkan ; deklaratif ; indikatif | menunjukkan ; indikatif | menerangkan (explain) is a mistranslation |
| en-upper | indicative | trans | 直陈 ; 陈述 | 表明的 ; 指示的 ; 直陈语气 | 直陈/陈述 rare grammar sense first |
| en-upper | inexpensive | idtrans | picisan ; murah | murah ; tidak mahal | picisan (trashy) is a mistranslation |
| en-upper | majestic | idtrans | ∅ | megah ; agung | empty |
| en-upper | offend | idtrans | menggores hati ; menggunting hati ; menyakiti | menyinggung ; menyakiti hati | menggunting hati is a non-word |
| en-upper | piercing | idtrans | melengking ; meruncing ; pedih | melengking ; menusuk ; tajam | meruncing (taper) is a mistranslation |
| en-upper | piercing | trans | 厉害 ; 敏锐 ; 有识别力 | 尖锐的 ; 刺耳的 ; 穿孔 | 厉害 is a mistranslation |
| en-upper | poisonous | idtrans | berbisa | beracun ; berbisa | berbisa = venomous; beracun is leading |
| en-upper | pretended | idtrans | berpura-pura ; kepura-puraan ; memperdaya | pura-pura ; berpura-pura ; palsu | memperdaya (deceive) is a mistranslation; adjective headword |
| en-upper | purge | trans | 剥夺 ; 开除 ; 排除异己 | 清洗 ; 清除 ; 肃清 | 剥夺 (deprive) is a mistranslation |
| en-upper | riches | idtrans | kaya ; kekayaan ; kemewahan | kekayaan ; harta | kaya is an adjective; noun headword |
| en-upper | sandstone | idtrans | ∅ | batu pasir | empty |
| en-upper | satisfactory | idtrans | memuaskan ; puas | memuaskan ; memadai | puas (satisfied) is a mistranslation |
| en-upper | secrecy | idtrans | ∅ | kerahasiaan | empty |
| en-upper | seeded | idtrans | pilihan | unggulan ; berbiji | pilihan is not seeded |
| en-upper | skipping | idtrans | melampaui ; melejit ; melewatkan | melewatkan ; melompati | melampaui/melejit are mistranslations |
| en-upper | springer | idtrans | ∅ | anjing springer | empty |
| en-upper | springer | trans | 待产的牛 | 史宾格犬 ; 待产的母牛 | 待产的牛 is a rare sense first |
| en-upper | summed | idtrans | memendekkan ; mengikhtisarkan ; menyarikan | menjumlahkan ; meringkas ; merangkum | memendekkan (shorten) is a mistranslation |
| en-upper | upsetting | idtrans | campur aduk ; memalak ; membencanai | menjengkelkan ; menyedihkan ; mengecewakan | campur aduk/memalak/membencanai are wrong |
| en-upper | wary | trans | 不信任 ; 猜疑 | 警惕的 ; 谨慎的 ; 小心翼翼的 | 不信任 not the leading sense |
| en-upper | abdomen | trans | 肚子 ; 胃 ; 腹 | 腹部 ; 肚子 | 胃 (stomach) is a mistranslation |
| en-upper | bedtime | idtrans | ∅ | waktu tidur | empty |
| en-upper | belongings | trans | 地产 ; 所有物 ; 财产 | 财物 ; 所有物 ; 行李 | 地产 (real estate) is a mistranslation |
| en-upper | blush | idtrans | merah | tersipu ; merona ; perona pipi | merah not the leading sense |
| en-upper | blush | trans | 玫瑰红 ; 红色 | 脸红 ; 腮红 | 玫瑰红 not the leading sense |
| en-upper | booster | trans | 中继站 | 加强剂 ; 助推器 ; 增强器 | 中继站 is a mistranslation |
| en-upper | cleansing | idtrans | ∅ | pembersihan ; membersihkan | empty |
| en-upper | complementary | idtrans | ∅ | saling melengkapi ; komplementer | empty |
| en-upper | contend | idtrans | berbantah ; berbincang ; berbincang-bincang | bersaing ; berpendapat ; berselisih | berbincang (discuss) is a mistranslation |
| en-upper | culinary | idtrans | ∅ | kuliner ; masak-memasak | empty |
| en-upper | culinary | trans | 厨房 ; 厨房用 ; 烹调 | 烹饪的 ; 烹调的 | 厨房 (kitchen) not the sense |
| en-upper | din | idtrans | berdebum ; berdebur ; berdentam | hiruk-pikuk ; kebisingan | berdebum etc. are not din |
| en-upper | din | trans | 发隆隆声 ; 唠叨 ; 喋喋不休 | 喧闹声 ; 嘈杂声 | leading sense is noun din (noise) |
| en-upper | discrete | trans | 不同 ; 个别 ; 单独 | 离散的 ; 分立的 ; 独立的 | 不同 first is wrong |
| en-upper | eminent | idtrans | lantang ; luhur ; mulia | terkemuka ; ternama ; terpandang | lantang (loud) is a mistranslation |
| en-upper | hardship | idtrans | bencana ; kecelakaan ; kegetiran | kesulitan ; kesusahan ; penderitaan | bencana/kecelakaan are mistranslations |
| en-upper | hen | idtrans | ∅ | ayam betina ; induk ayam | empty |
| en-upper | implication | trans | 推论 | 影响 ; 含意 ; 暗示 | 推论 not the leading sense |
| en-upper | insecurity | idtrans | kegoyahan | rasa tidak aman ; ketidakamanan ; rasa minder | kegoyahan is off |
| en-upper | liabilities | idtrans | ∅ | kewajiban ; utang ; liabilitas | empty |
| en-upper | overlapping | idtrans | ∅ | tumpang tindih ; bertumpang tindih | empty |
| en-upper | overlapping | trans | 搭接叠覆 ; 鳞状重叠 | 重叠的 ; 交叠的 | 搭接叠覆 is a fragment |
| en-upper | planetary | idtrans | planet | planeter | planet is a noun; adjective headword |
| en-upper | rue | idtrans | dukacita ; kedukaan ; kesedihan | menyesali ; penyesalan | leading sense is verb rue (regret) |
| en-upper | sparkling | idtrans | berbuih ; gerlap ; jemerlang | berkilauan ; berkilau ; bersoda | gerlap/jemerlang non-standard; berbuih off |
| en-upper | submitting | idtrans | membawakan ; mementaskan ; menghadapkan | menyerahkan ; mengajukan ; tunduk | membawakan/mementaskan are mistranslations |
| en-upper | tame | trans | 乏味 ; 单调的 ; 平淡 | 驯服的 ; 温顺的 ; 平淡的 | 乏味 is not the leading sense |
| en-upper | tanner | idtrans | ∅ | penyamak kulit | empty |
| en-upper | tanner | trans | 六便士 | 制革工人 ; 鞣皮工 | 六便士 is an obsolete slang sense |
| en-upper | tipping | idtrans | ∅ | memberi tip ; memiringkan | empty |
| en-upper | topping | idtrans | ∅ | taburan ; lapisan atas | empty |
| en-upper | topping | trans | 一流 ; 第一流 | 浇头 ; 配料 | 一流 is a rare British sense |
| en-upper | upstream | idtrans | ∅ | hulu ; ke hulu | empty |
| en-upper | vapor | idtrans | asap ; kabus | uap ; uap air | asap (smoke) wrong; kabus Malaysian |
| en-upper | woven | idtrans | ∅ | tenunan ; ditenun ; anyaman | empty |
| en-upper | ambush | idtrans | jerat ; perangkap | penyergapan ; serangan mendadak ; menyergap | jerat/perangkap (trap) is not ambush |
| en-upper | canton | idtrans | ∅ | kanton ; wilayah | empty |
| en-upper | canton | trans | 划成行政区 | 州 ; 行政区 | 划成行政区 is a verb fragment; leading is noun |
| en-upper | colourful | idtrans | ∅ | berwarna-warni ; penuh warna | empty |
| en-upper | comrade | trans | 兄弟 ; 同志 | 同志 ; 战友 ; 伙伴 | 兄弟 not the leading sense |
| en-upper | convertible | idtrans | ∅ | mobil atap terbuka ; konvertibel | empty |
| en-upper | deity | idtrans | betara ; keagungan ; dewa | dewa ; dewata ; ilah | keagungan (majesty) wrong; betara archaic first |
| en-upper | desperation | idtrans | kepiluan ; kesedihan ; putus asa | keputusasaan ; putus asa | kepiluan/kesedihan (sadness) wrong first |
| en-upper | disposed | idtrans | ∅ | cenderung ; bersedia | empty |
| en-upper | disposed | trans | 准备好了 | 倾向于的 ; 愿意的 | 准备好了 not the leading sense |
| en-upper | doctoral | idtrans | ∅ | doktoral | empty |
| en-upper | drifting | idtrans | bergelandangan ; bertualang ; terapung | hanyut ; terapung ; mengembara | bergelandangan first is off |
| en-upper | edged | idtrans | ∅ | bertepi ; bermata | empty |
| en-upper | harassed | idtrans | ∅ | terganggu ; dilecehkan | empty |
| en-upper | harassed | trans | 恼怒 ; 烦恼 | 被骚扰的 ; 疲于应付的 ; 烦恼的 | 恼怒 is not harassed |
| en-upper | hesitation | idtrans | keengganan ; keberatan ; keraguan | keraguan ; kebimbangan | keengganan/keberatan (unwillingness) not leading |
| en-upper | impairment | idtrans | kebinasaan ; kecelaan ; kecelakaan | gangguan ; kerusakan ; hendaya | kebinasaan/kecelakaan are mistranslations |
| en-upper | intricate | idtrans | ∅ | rumit ; berbelit-belit | empty |
| en-upper | meltdown | idtrans | peleburan | pelelehan inti reaktor ; kehancuran total | peleburan (smelting) is a mistranslation |
| en-upper | ministerial | idtrans | ∅ | kementerian ; tingkat menteri | empty |
| en-upper | ministerial | trans | 牧师职务 | 部长的 ; 内阁的 | 牧师职务 is a rare sense first |
| en-upper | mocking | trans | 古怪 ; 嘲弄 ; 引人发笑 | 嘲弄的 ; 嘲笑的 | 古怪 is a mistranslation |
| en-upper | mystical | idtrans | mengagumkan ; mistik ; mistis | mistis ; mistik ; gaib | mengagumkan (amazing) is a mistranslation |
| en-upper | plum | idtrans | ∅ | prem ; buah plum | empty |
| en-upper | plum | trans | 李树 | 李子 ; 梅子 | 李树 (tree) first; fruit is leading |
| en-upper | plural | idtrans | ∅ | jamak ; plural | empty |
| en-upper | plural | trans | 多元的 | 复数 ; 复数的 | 多元的 is not the leading sense |
| en-upper | portrayal | idtrans | gambar ; potret | penggambaran ; gambaran | gambar/potret are pictures, not portrayal |
| en-upper | portrayal | trans | 肖像 ; 面部画 | 描绘 ; 刻画 ; 描写 | 肖像/面部画 not portrayal |
| en-upper | replicate | idtrans | ∅ | mereplikasi ; meniru ; menggandakan | empty |
| en-upper | replicate | trans | 反折 ; 弯回 ; 翻转 | 复制 ; 重复 | 反折/弯回 are rare botanical senses |
| en-upper | retaliation | idtrans | dendam ; pembalasan ; balas dendam | pembalasan ; balas dendam | dendam (grudge) first is off |
| en-upper | rooting | idtrans | ∅ | perakaran ; berakar | empty |
| en-upper | safeguard | trans | 安全护卫 ; 安全护送 | 保护 ; 保障 ; 防护措施 | 安全护卫/护送 is a fragment |
| en-upper | sewage | idtrans | ∅ | limbah ; air limbah | empty |
| en-upper | slid | idtrans | memasukkan ; menyelipkan ; menyerosoh | meluncur ; tergelincir ; tergeser | memasukkan/menyelipkan/menyerosoh not slide |
| en-upper | teasing | idtrans | usikan ; ejek | godaan ; ejekan ; olok-olok | usikan is Malaysian; ejek root |
| en-upper | tuck | idtrans | mencantumkan ; menghunjamkan ; menyela | menyelipkan ; memasukkan | mencantumkan/menghunjamkan/menyela are mistranslations |
| en-upper | urgency | idtrans | penting ; urgensi | urgensi ; desakan | penting is an adjective |
| en-upper | wording | idtrans | ∅ | susunan kata ; redaksi ; pilihan kata | empty |
| en-upper | wording | trans | 吐字 ; 措辞 ; 用语 | 措辞 ; 用语 | 吐字 (enunciation) is a mistranslation |
| en-upper | academia | idtrans | ∅ | dunia akademis ; kalangan akademisi | empty |
| en-upper | accreditation | trans | 鉴定 | 认证 ; 资格认可 | 鉴定 is not accreditation |
| en-upper | administer | idtrans | menjalankan ; menyelenggarakan ; urus | mengelola ; menyelenggarakan ; memberikan | urus is a root form |
| en-upper | aforementioned | idtrans | ∅ | tersebut ; yang disebutkan di atas | empty |
| en-upper | asbestos | idtrans | ∅ | asbes | empty |
| en-upper | buffet | idtrans | bufet ; bupet | prasmanan ; bufet | bupet non-standard; leading sense missing |
| en-upper | buffet | trans | 餐具柜 | 自助餐 ; 餐具柜 | 餐具柜 rare sense first; leading is buffet meal |
| en-upper | burner | idtrans | dapur ; pembakar | pembakar ; kompor | dapur (kitchen) is a mistranslation |
| en-upper | consolation | idtrans | penghargaan ; penghiburan ; kelegaan | penghiburan ; pelipur lara | penghargaan (award) is a mistranslation |
| en-upper | covert | idtrans | lindungan ; pelindung ; penutup | rahasia ; terselubung ; diam-diam | nouns of rare sense; adjective leading |
| en-upper | covert | trans | 掩蔽物 | 秘密的 ; 隐蔽的 | 掩蔽物 rare noun sense first |
| en-upper | cringe | idtrans | gementar ; menakuti ; mengecut | merasa ngeri ; bergidik | gementar/mengecut Malaysian; menakuti wrong |
| en-upper | dagger | idtrans | badik ; kerambit ; pisau | belati ; pisau | badik/kerambit are specific regional weapons |
| en-upper | deferred | idtrans | membekukan ; membelakangkan ; membenamkan | ditunda ; ditangguhkan | membekukan/membelakangkan/membenamkan wrong |
| en-upper | dialect | idtrans | pelat ; telor ; bahasa daerah | dialek ; logat ; bahasa daerah | pelat/telor (accent) first is off |
| en-upper | downfall | idtrans | kejatuhan ; keruntuhan ; memusnahkan | kejatuhan ; keruntuhan | memusnahkan is a verb |
| en-upper | executing | idtrans | pembunuhan ; hukuman mati ; pelaksanaan | melaksanakan ; pelaksanaan ; eksekusi | pembunuhan (murder) first is wrong |
| en-upper | executing | trans | 处决 ; 处死 ; 极刑 | 执行 ; 处决 | 处决 not the leading sense of executing |
| en-upper | flair | trans | 款式 ; 风度 | 天赋 ; 才华 ; 风格 | 款式 is a mistranslation |
| en-upper | headset | idtrans | ∅ | headset ; pelantang telinga | empty |
| en-upper | homecoming | idtrans | ∅ | kepulangan ; pulang kampung | empty |
| en-upper | homecoming | trans | 同学会 | 回家 ; 返乡 ; 返校节 | 同学会 is not the leading sense |
| en-upper | invaluable | idtrans | ∅ | sangat berharga ; tak ternilai | empty |
| en-upper | menace | trans | 凶兆 ; 威胁 | 威胁 ; 危险人物 | 凶兆 not the leading sense |
| en-upper | pastoral | trans | 牧师 | 田园的 ; 教牧的 ; 牧师的 | 牧师 is a noun; adjective headword |
| en-upper | physiological | idtrans | fisiologi ; faali | fisiologis ; faali | fisiologi is a noun; adjective headword |
| en-upper | physiological | trans | 生理学 | 生理的 ; 生理学的 | 生理学 is a noun; adjective headword |
| en-upper | prosecute | idtrans | mendakwa ; menghukum ; menuntut | menuntut ; mendakwa | menghukum (punish) is a mistranslation |
| en-upper | seismic | idtrans | ∅ | seismik ; kegempaan | empty |
| en-upper | sighted | idtrans | celek | dapat melihat ; tidak buta | celek is Malaysian |
| en-upper | skinned | idtrans | ∅ | dikuliti ; berkulit | empty |
| en-upper | skinned | trans | 有毛皮 | 剥了皮的 ; 去皮的 | 有毛皮 is a mistranslation |
| en-upper | stash | idtrans | khazanah | simpanan rahasia ; timbunan ; menyimpan | khazanah (treasury) wrong |
| en-upper | stash | trans | 聚藏的钱财 | 藏匿物 ; 私藏 ; 储藏 | 聚藏的钱财 is a fragment |
| en-upper | stimulating | idtrans | ∅ | merangsang ; menggugah | empty |
| en-upper | transcription | trans | 转移 | 转录 ; 抄写 ; 誊写 | 转移 is a mistranslation |
| en-upper | unrealistic | idtrans | ∅ | tidak realistis | empty |
| en-upper | vat | trans | 大桶 ; 大盆 ; 浴缸 | 大桶 ; 大缸 | 浴缸 (bathtub) is a mistranslation |
| en-upper | amused | trans | 好玩 ; 感到有趣的 | 被逗乐的 ; 觉得好笑的 | 好玩 (fun) is the wrong meaning |
| en-upper | backbone | idtrans | pembela ; penyokong ; tulang belakang | tulang punggung ; tulang belakang ; pilar | pembela/penyokong are wrong |
| en-upper | backbone | trans | 主旨 ; 基石 ; 支柱 | 脊柱 ; 支柱 ; 骨干 | 主旨 is a mistranslation |
| en-upper | conform | idtrans | berbetulan ; membenarkan ; menurut | menyesuaikan diri ; mematuhi ; sesuai dengan | berbetulan/membenarkan are mistranslations |
| en-upper | customary | idtrans | biasa ; kebiasaan ; kelaziman | lazim ; biasa | kebiasaan/kelaziman are nouns; adjective headword |
| en-upper | devote | idtrans | berbakti ; melakukan ; membawakan | mengabdikan ; mencurahkan ; membaktikan | melakukan/membawakan are mistranslations |
| en-upper | dispose | idtrans | ∅ | membuang ; menyingkirkan | empty |
| en-upper | dispose | trans | 变卖 ; 处理 ; 处置 | 处理 ; 处置 ; 丢弃 | 变卖 not leading sense |
| en-upper | flourish | idtrans | bagus ; berbiak ; meluaskan | berkembang ; tumbuh subur ; berjaya | bagus/meluaskan are wrong |
| en-upper | hoax | idtrans | memperdaya ; memperolok-olokkan ; menipu | hoaks ; tipuan ; berita bohong | verbs for a noun headword |
| en-upper | lingerie | idtrans | ∅ | pakaian dalam wanita | empty |
| en-upper | maneuver | idtrans | cara ; muslihat ; taktik | manuver ; taktik ; siasat | cara (way) first is off |
| en-upper | maneuver | trans | 战术 ; 战略 ; 策略 | 策略 ; 花招 ; 机动 | 战术/战略 not the leading sense |
| en-upper | omitted | idtrans | lalai ; melalaikan ; menghilangkan | dihilangkan ; terlewat ; tidak dimasukkan | lalai/melalaikan (negligent) are wrong |
| en-upper | omitted | trans | 排斥 ; 排除 ; 省略 | 省略 ; 遗漏 ; 删去 | 排斥 is a mistranslation |
| en-upper | pediatric | idtrans | ∅ | pediatrik ; kesehatan anak | empty |
| en-upper | playful | idtrans | ∅ | suka bermain ; jenaka ; lucu | empty |
| en-upper | quota | idtrans | bagian ; jatah ; kadar | kuota ; jatah | bagian first and kadar (rate) wrong |
| en-upper | recess | idtrans | ceruk ; lekuk ; relung | istirahat ; reses ; ceruk | ceruk rare sense first |
| en-upper | recess | trans | 凹处 ; 凹陷 ; 凹面 | 休息 ; 休会 ; 凹处 | 凹处 rare sense first |
| en-upper | redeem | idtrans | membawa ; menauri ; menebus | menebus ; menukarkan ; menyelamatkan | membawa/menauri are wrong |
| en-upper | redeem | trans | 弥补 ; 拯救 ; 挽救 | 赎回 ; 兑换 ; 弥补 | 弥补 not leading |
| en-upper | scanned | idtrans | meneliti ; meneropong ; mengamati | dipindai ; memindai ; meneliti | meneropong (telescope) wrong |
| en-upper | simultaneous | trans | 一致 ; 同时发生 ; 暗合 | 同时的 ; 同时发生的 | 一致/暗合 are mistranslations |
| en-upper | strained | idtrans | ∅ | tegang | empty |
| en-upper | subscribed | idtrans | ∅ | berlangganan ; ditandatangani | empty |
| en-upper | subscribed | trans | 同意 ; 签字 ; 署名 | 已订阅的 ; 签署的 | 同意 not leading sense |
| en-upper | swore | idtrans | bersumpah ; menguman ; mengumpat | bersumpah ; mengumpat ; memaki | menguman is a non-word |
| en-upper | swore | trans | 亵渎 ; 咒骂 ; 诅咒 | 发誓 ; 咒骂 | 亵渎 first is off |
| en-upper | tad | idtrans | ∅ | sedikit | empty |
| en-upper | tandem | idtrans | ∅ | tandem ; beriringan | empty |
| en-upper | tandem | trans | 协力自行车 | 串联 ; 协同 ; 双人自行车 | 协力自行车 rare sense first |
| en-upper | thyroid | idtrans | ∅ | tiroid | empty |
| en-upper | timeless | idtrans | ∅ | abadi ; tak lekang oleh waktu | empty |
| en-upper | unreliable | idtrans | ∅ | tidak dapat diandalkan | empty |
| en-upper | usable | idtrans | ∅ | dapat digunakan | empty |
| en-upper | weave | idtrans | berkepang ; bertenun ; menenun | menenun ; menganyam | berkepang (braided) first is off |
| en-upper | ballroom | idtrans | ∅ | ruang dansa | empty |
| en-upper | canopy | trans | 座舱盖 ; 驾驶舱盖 | 天篷 ; 顶篷 ; 树冠 | 座舱盖 is a rare sense first |
| en-upper | comb | idtrans | balung ; sikat ; sisir | sisir ; menyisir | balung (crest) is a mistranslation |
| en-upper | conceal | idtrans | melindungi ; menahan ; menangap | menyembunyikan ; merahasiakan | melindungi/menahan/menangap are wrong |
| en-upper | cruiser | idtrans | ∅ | kapal penjelajah ; mobil patroli | empty |
| en-upper | curl | idtrans | belit ; gelung ; gelungan | ikal ; gulungan ; melingkar | belit/gelung off |
| en-upper | denim | idtrans | ∅ | denim ; kain jins | empty |
| en-upper | disconnected | idtrans | pisah | terputus ; terpisah | pisah is a root form |
| en-upper | doubtful | idtrans | tentatif | ragu-ragu ; diragukan ; bimbang | tentatif is a mistranslation |
| en-upper | doubtful | trans | 可疑 ; 暂定 ; 没有把握 | 怀疑的 ; 不确定的 ; 可疑的 | 暂定 is a mistranslation |
| en-upper | fluent | trans | 有口才 ; 雄辩 | 流利的 ; 流畅的 | 有口才/雄辩 not the leading sense |
| en-upper | flute | idtrans | bangsi ; seruling ; serunai | seruling ; suling | bangsi is Malaysian/regional |
| en-upper | fore | idtrans | haluan ; pinggir ; tepi | depan ; bagian depan ; haluan | pinggir/tepi (edge) are mistranslations |
| en-upper | fore | trans | 船头 ; 船首 | 前部 ; 前面 ; 船头 | 船头 rare sense first |
| en-upper | grouped | idtrans | ∅ | dikelompokkan | empty |
| en-upper | hardened | idtrans | ∅ | mengeras ; dikeraskan ; keras hati | empty |
| en-upper | inherit | idtrans | menurunkan ; memusakai ; mewarisi | mewarisi | menurunkan (pass down) wrong; memusakai Malaysian |
| en-upper | jeopardy | idtrans | aral ; bahaya ; kerugian | bahaya ; risiko | aral first is off; kerugian wrong |
| en-upper | jeopardy | trans | 冒险 ; 危险 ; 危险之源 | 危险 ; 危险境地 | 冒险 (adventure) first is off |
| en-upper | mediocre | idtrans | sederhana | biasa-biasa saja ; medioker ; kelas dua | sederhana (simple) is not mediocre |
| en-upper | piracy | idtrans | ∅ | pembajakan | empty |
| en-upper | practise | idtrans | berbuat ; berlatih ; buat | berlatih ; mempraktikkan ; menjalankan | berbuat/buat are wrong |
| en-upper | practise | trans | 实行 ; 实践 ; 行使 | 练习 ; 实践 ; 从事 | leading sense is practise (train) |
| en-upper | rave | idtrans | mengacau ; mengungam ; meracau | meracau ; memuji-muji | mengacau/mengungam wrong |
| en-upper | rave | trans | 参加瑞舞 ; 跳锐舞 | 热烈赞扬 ; 胡言乱语 ; 锐舞派对 | rare sense first |
| en-upper | recreate | idtrans | bermain ; bermain-main ; main | menciptakan kembali ; menghidupkan kembali | bermain/main is a rare sense |
| en-upper | recreate | trans | 得到娱乐 ; 消遣 ; 自娱 | 重现 ; 再现 ; 重建 | 得到娱乐 is a rare sense |
| en-upper | restricting | idtrans | ∅ | membatasi | empty |
| en-upper | robe | idtrans | gaun ; jubah | jubah ; jubah mandi | gaun (dress) first is wrong |
| en-upper | robe | trans | 礼服 | 长袍 ; 浴袍 ; 礼袍 | 礼服 is formal dress, not robe |
| en-upper | sensational | idtrans | sensasi | sensasional ; menghebohkan | sensasi is a noun; adjective headword |
| en-upper | spanning | idtrans | melenda ; mencoreng ; menjangkau | membentang ; mencakup ; menjangkau | melenda/mencoreng are mistranslations |
| en-upper | stricken | idtrans | ∅ | dilanda ; terserang ; menderita | empty |
| en-upper | stripping | idtrans | pemecahan ; denudasi | pengupasan ; pelepasan ; penelanjangan | pemecahan (solving) wrong |
| en-upper | subscriber | idtrans | pembaca ; pelanggan | pelanggan ; pengikut | pembaca (reader) first is off |
| en-upper | tripping | idtrans | ∅ | tersandung ; terjatuh | empty |
| en-upper | tripping | trans | 欢快 ; 活泼 ; 活泼轻快 | 绊倒 ; 跳闸 ; 轻快 | 欢快 rare sense first |
| en-upper | wellbeing | idtrans | kebajikan ; keselamatan ; kesejahteraan | kesejahteraan ; kesehatan | kebajikan Malaysian; keselamatan wrong |
| en-upper | acquainted | idtrans | ∅ | kenal ; mengenal ; akrab | empty |
| en-upper | acquainted | trans | 有知识 ; 知晓 | 熟悉的 ; 认识的 | 有知识 is not acquainted |
| en-upper | angular | idtrans | kaku ; kurus ; sudut | bersudut ; kurus | kaku (stiff) wrong first; sudut noun |
| en-upper | brethren | idtrans | adik ; adinda ; kakanda | saudara-saudara ; saudara seiman | adik/adinda/kakanda are wrong |
| en-upper | brethren | trans | 亲兄弟 ; 兄弟 ; 哥哥 | 弟兄们 ; 同胞 ; 教友 | 亲兄弟/哥哥 wrong for brethren |
| en-upper | brink | trans | 边沿 ; 边缘 ; 阈值 | 边缘 ; 边沿 | 阈值 (threshold) is a mistranslation |
| en-upper | collaborate | idtrans | menyepakati ; berdamping ; berdampingan | berkolaborasi ; bekerja sama | menyepakati/berdamping are wrong |
| en-upper | cosmos | idtrans | buana ; ciptaan ; langit | kosmos ; alam semesta | buana/ciptaan/langit off |
| en-upper | cosmos | trans | 万物 ; 世界 ; 太空 | 宇宙 ; 太空 | 万物 not leading |
| en-upper | cyclone | trans | 暴风 ; 飓风 | 气旋 ; 旋风 ; 飓风 | 暴风 not cyclone |
| en-upper | dedicate | idtrans | mempersembahkan ; mengamanahkan | mendedikasikan ; membaktikan ; mempersembahkan | mengamanahkan wrong |
| en-upper | deposition | idtrans | deposit ; simpanan | pengendapan ; deposisi ; kesaksian tertulis | deposit/simpanan (savings) wrong |
| en-upper | derive | idtrans | memperoleh ; mencatat ; mendapat | memperoleh ; berasal dari ; menurunkan | mencatat (record) is a mistranslation |
| en-upper | descending | idtrans | ∅ | menurun ; turun | empty |
| en-upper | discriminate | idtrans | melainkan ; membatasi ; menceraikan | mendiskriminasi ; membedakan | melainkan/membatasi/menceraikan are wrong |
| en-upper | excerpt | idtrans | kutipan ; pati ; petikan | kutipan ; petikan | pati (essence) is a mistranslation |
| en-upper | fabricated | idtrans | dongeng ; khayalan ; rekaan | rekaan ; dibuat-buat ; palsu | dongeng/khayalan are nouns off |
| en-upper | fabricated | trans | 幻想 ; 编造 ; 虚构 | 捏造的 ; 编造的 ; 虚构的 | 幻想 first is off |
| en-upper | instructional | idtrans | ∅ | instruksional ; pengajaran | empty |
| en-upper | loft | idtrans | ∅ | loteng | empty |
| en-upper | massively | idtrans | ∅ | secara besar-besaran | empty |
| en-upper | modular | trans | 有标准组件 | 模块化的 ; 组合式的 | 有标准组件 is a fragment |
| en-upper | nutrient | idtrans | santapan ; zat makanan ; gizi | nutrisi ; zat gizi ; zat makanan | santapan (meal) first is wrong |
| en-upper | nutrient | trans | 滋养物 ; 营养物 ; 食品 | 营养物 ; 养分 ; 营养素 | 食品 (food) is a mistranslation |
| en-upper | oversee | idtrans | membawahkan ; membenahi ; mengawasi | mengawasi ; menyelia | membawahkan/membenahi first are wrong |
| en-upper | oversee | trans | 处理 ; 指导 ; 指挥 | 监督 ; 监管 | 处理 first is off |
| en-upper | postage | idtrans | ∅ | ongkos kirim ; biaya pos | empty |
| en-upper | procedural | idtrans | prosedur | prosedural | prosedur is a noun; adjective headword |
| en-upper | repression | idtrans | penahanan ; pengekangan ; penindasan | represi ; penindasan ; pengekangan | penahanan (detention) first is wrong |
| en-upper | ridiculously | idtrans | ∅ | sangat ; secara konyol | empty |
| en-upper | roaring | idtrans | ∅ | menderu ; menggelegar ; ramai | empty |
| en-upper | scrapped | idtrans | melempar ; membatalkan ; membuang | dibuang ; dibatalkan ; dibesituakan | melempar (throw) is a mistranslation |
| en-upper | submerged | idtrans | ∅ | terendam ; tenggelam | empty |
| en-upper | symmetry | idtrans | keseimbangan ; nisbah ; simetri | simetri ; kesetangkupan | keseimbangan/nisbah first are wrong |
| en-upper | syndicate | idtrans | ∅ | sindikat | empty |
| en-upper | trustworthy | idtrans | andal ; safih ; setia | tepercaya ; dapat dipercaya ; andal | safih is a non-word |
| en-upper | twelfth | idtrans | ∅ | kedua belas | empty |
| en-upper | vascular | trans | 有脉管 | 血管的 ; 脉管的 | 有脉管 is a fragment |
| en-upper | wholesome | idtrans | ∅ | sehat ; menyehatkan ; baik | empty |
| en-upper | absorbing | idtrans | mengagumkan ; mengesankan | mengasyikkan ; memikat ; menyerap | mengagumkan (amazing) first is off |
| en-upper | alternating | idtrans | ∅ | bergantian ; bolak-balik | empty |
| en-upper | alternating | trans | 交互 | 交替的 ; 交变的 | 交互 (interactive) is a mistranslation |
| en-upper | arresting | idtrans | ∅ | memukau ; menarik perhatian | empty |
| en-upper | augmented | idtrans | ∅ | ditambah ; diperbesar | empty |
| en-upper | birch | idtrans | ∅ | pohon birch ; betula | empty |
| en-upper | birch | trans | 桦条 | 桦树 ; 桦木 | 桦条 (birch rod) rare first |
| en-upper | bong | idtrans | ∅ | berdentang | empty |
| en-upper | bridal | trans | 婚礼 ; 结婚 | 新娘的 ; 婚礼的 | 婚礼/结婚 nouns; leading is bridal (of the bride) |
| en-upper | broccoli | trans | 椰菜 ; 球花甘蓝 ; 花椰菜 | 西兰花 ; 西蓝花 | 椰菜 is cabbage; 花椰菜 is cauliflower |
| en-upper | canoe | idtrans | jalur ; kano ; kolek | kano ; perahu kano | jalur first is Malaysian/off |
| en-upper | correlated | idtrans | ∅ | berkorelasi ; saling berhubungan | empty |
| en-upper | despise | idtrans | meleja ; mencaci ; mencercai | membenci ; memandang rendah ; meremehkan | meleja/mencaci/mencercai are wrong |
| en-upper | destroyer | idtrans | pemusnah ; destroyer ; kapal perusak | kapal perusak ; pemusnah | pemusnah first is wrong |
| en-upper | doorstep | trans | 入口 ; 门槛 ; 门阶 | 门阶 ; 门口 | 入口 first is off |
| en-upper | equip | idtrans | bersua alurnya ; melengkapi ; memasang | melengkapi ; memperlengkapi ; membekali | bersua alurnya is a non-word |
| en-upper | hangover | idtrans | ∅ | pengar ; pusing setelah mabuk | empty |
| en-upper | irritated | idtrans | ∅ | jengkel ; kesal | empty |
| en-upper | jackpot | idtrans | ∅ | hadiah utama ; hadiah besar | empty |
| en-upper | mapped | idtrans | ialah ; melambangkan ; memetakan | memetakan ; dipetakan | ialah/melambangkan are wrong |
| en-upper | mixer | idtrans | ∅ | mikser ; pengaduk | empty |
| en-upper | mixer | trans | 混频器 | 搅拌器 ; 搅拌机 ; 混音器 | 混频器 rare technical sense first |
| en-upper | modeled | idtrans | ∅ | dimodelkan ; ditiru | empty |
| en-upper | modeled | trans | 雕刻 ; 雕刻般 | 仿照的 ; 模仿的 ; 造型的 | 雕刻 is not modeled |
| en-upper | monumental | idtrans | kenangan ; monumental | monumental ; kolosal | kenangan (memory) is a mistranslation |
| en-upper | monumental | trans | 纪念性 ; 纪念碑 | 巨大的 ; 不朽的 ; 纪念性的 | 纪念碑 is a noun |
| en-upper | moth | idtrans | kupu-kupu ; ngengat ; rama-rama | ngengat ; rama-rama | kupu-kupu (butterfly) is a mistranslation |
| en-upper | nuisance | idtrans | gangguan ; kemarahan ; pengacau | gangguan ; pengganggu | kemarahan (anger) is a mistranslation |
| en-upper | payable | idtrans | ∅ | harus dibayar ; terutang | empty |
| en-upper | payable | trans | 应付客账 ; 应付款 ; 应付款项 | 应付的 ; 应支付的 | 应付客账 rare accounting noun first |
| en-upper | pivot | idtrans | ∅ | poros ; berputar ; titik tumpu | empty |
| en-upper | primer | idtrans | ∅ | cat dasar ; buku dasar | empty |
| en-upper | primer | trans | 导火线 ; 引信 ; 点火器 | 底漆 ; 入门读物 ; 引信 | 导火线 rare first |
| en-upper | provoke | idtrans | berbangkit ; memancing ; memberhentikan | memprovokasi ; memancing ; menimbulkan | berbangkit/memberhentikan are wrong |
| en-upper | pulmonary | trans | 肺 ; 肺炎 | 肺的 ; 肺部的 | 肺炎 (pneumonia) is a mistranslation |
| en-upper | punishing | idtrans | ∅ | melelahkan ; berat | empty |
| en-upper | raspberry | idtrans | ∅ | frambos ; raspberi | empty |
| en-upper | raspberry | trans | 三月泡 ; 乌藨子 ; 刺葫芦 | 覆盆子 ; 树莓 | 三月泡 dialect first |
| en-upper | reconcile | idtrans | berdamai ; memperdamaikan ; menampung | mendamaikan ; merekonsiliasi ; menyelaraskan | menampung is a mistranslation |
| en-upper | regression | trans | 退行作用 ; 退行机制 | 回归 ; 倒退 ; 退化 | 退行作用 rare psychiatric sense first |
| en-upper | shortened | idtrans | ∅ | dipersingkat ; diperpendek | empty |
| en-upper | shortened | trans | 仅可遮体的 ; 缩短 | 缩短的 ; 简化的 | 仅可遮体的 is a mistranslation |
| en-upper | striving | idtrans | ∅ | perjuangan ; berjuang | empty |
