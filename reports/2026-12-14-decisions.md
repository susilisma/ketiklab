# 主人授权自定的决定 · 2026-12-14（Asia/Jakarta）

主人 12-14 的话：「优化，自行解决问题」。账本里没关的 266 条（needs-owner 172、deferred 94）今天逐条处理：

- 今天直接修好并上线的代码与文案问题：见下文「今天上线的修复」。
- 定下规则、交给每日维护执行的：账本 status = deferred，reason 以「12-14 主人授权自定」开头。
- 决定保持现状并关闭的：账本 status = refuted，写明理由。
- 仍需主人本人的只剩 1 条：登录后端（Supabase 项目要用主人自己的账号新建）。

以后 needs-owner 只用于两类事：要用主人自己账号的操作，以及改变产品设计方向的事。其余按下面的规则自己定。

## 定下的规则（已写进每日维护的提示词）

1. **释义候选**：两位独立读者给出同一替换即改，不再等主人点头；分歧交第三读者，与任一方一致即定；唯一性不挡正确释义；印尼语取 KBBI 标准形，英语拼写的借词不算印尼语。
2. **印尼语词库**：撤下人名、党派、机构、品牌、地名词头，与全写重复的聊天缩写，以及有标准印尼语形式的纯英文词；按印尼语拼写的 KBBI 借词保留。词典印尼语行用日常印尼语形式。
3. **英语词库**：撤下日常义为人名、品牌、公司、地名、天体名的词头，侮辱性称呼，和只有粗俗义的词；有常用普通义的同形词（miller、sawyer、adobe、dal 等）保留并按普通义释义。撤行写进构建脚本的排除表或钉值文件，重建后不再回来；同步 manifest 与 SOURCES.md，站内词数文案保持是下限。
4. **印尼语缩写**：日常就用缩写的词（SIM、KTP、NPWP、KITAS、KITAP、BPJS、STNK、UMP、UMK、APBD、SPT、PKWT、PKWTT）以缩写为正确释义，允许大写与数字。
5. **中文字段**：只用汉字与「；」的规则不变；标准写法必须带拉丁字母的主题词（p-value、t-test）撤下。形容词的中文首义不带尾随「的」。撤下 zh-upper 的 巴尼。
6. **语域标记**（〈俚〉等）保留。每日词批量保持暂停，恢复前先修生成器。
7. **主题词改名与合并**：批准加 en / id 改名表，由现有键迁移执行，种子数据实测后上线，旧键上的进度、收藏、错词迁到新键。
8. **复习规则**：失误行在 10 分钟重试内答对也升档；到期按本地日界（到期那天 04:00）计，「今日待复习」数到今天结束，完成卡的「明天」按同一日界；错词本条目在之后一次答对时移出，没有到期词时明说；导入备份按键保留较新的行。都要有测试。
9. **评分**：偷看（TAB）在任何档位都不计分；认读档的空格不是作答，什么都不计（今天已上线）。
10. **同步**：退出登录只退本机（今天已上线）；同一天两台设备取最大值（保持）。其他同步缺陷批准修，但等接上新后端再做。
11. 账本里其余 P2 / P3 代码缺陷一律批准，维护任务在能验证的前提下按优先级修，每次 12 项上限不变。

## 保持现状并关闭的（23 条）

同日两设备取最大值；回访学习者保存的语言选择优先于链接参数；18e9867 的章节优先级；默写模式每次默认关；小屏 ü 提示第三次错才显示；星标按拼写；⌨ 字形小是沙箱字体；〈俚〉标记保留；印尼语日常缩写保留（4 条）；三轮车 两行共用首义；已注册邮箱的提示保留；会员页 WhatsApp 按钮（页面隐藏）；过期过程记录 4 条；钉值按词库键的设计注记；与登录后端重复的 2 条。

## 今天上线的修复（第一轮，main 44b1eb3，Build check 与 Build and deploy 均成功、0 注解）
六个代理各在独立工作区修一类问题，各自配一位对抗复查者；合并到 claude/optimize-2026-12-14 后再按复查意见修了六处，快进到 main。每条的提交号即 main 上的提交号。

### w5 工作流与部署（6 项）
- `2d77cfa` ci(workflows): every job held a write token, npm and Vite included; read-only by default now
- `68fb8ae` ci(data): pip installs in three workflows were unpinned; pinned to today's releases
- `a346582` ci(build-check): tsc errors in a path with ( or , were counted, not annotated; fixed
- `0db6c44` ci(site): a push could be cancelled or left undeployed by hourly runs; fixed
- `6e07d21` fix(site): a hand edit to words.json never reached history.json; it is recorded now
- `3577e4a` docs(site): the README said the hourly job runs every hour; it fires a few times a day

### w4 打包与死代码（4 项）
- `209b079` fix(membership): pay.json was published in dist with membership wording, moved to src/data
- `8f3ac17` refactor(css): membership rules shipped to every learner, moved to Membership.css
- `3ff5c86` refactor(css): 56 font-size declarations the 12px type floor always overrode, removed
- `6589371` refactor(css): 8 byte-identical repeated declarations in globals.css, removed

### w2 主题、对比度与无障碍（8 项）
- `d95686c` fix(theme): a first visit ignored the system's dark mode; with nothing saved the theme now follows it
- `2ad1d5a` fix(theme): the browser bar stayed brand purple over the dark theme; theme-color now follows the theme
- `10d782e` fix(a11y): purple text and white-on-purple buttons were under 4.5:1; the purple tokens now reach WCAG AA
- `f631a19` fix(seo-pages): the static pages and the no-JS block printed #7165eb text at 4.12-4.41:1; they use the AA purples
- `9e966a9` fix(a11y): the "press any key" veil dimmed the pronunciation line and meaning labels to 2.2-2.8:1; now 4.5:1 or more
- `8b8f39d` fix(a11y): failure banners, the reading load state and the finish summary were silent to screen readers; they are role=status
- `310b4ab` fix(a11y): a mouse click left a focus ring on 导入 ↑ and the header language control; the ring is for keyboard focus only
- `2c7f8a2` fix(a11y): the "selected" badge and the veiled meaning lines cleared 4.5:1 only before 8-bit rounding; both keep a margin

### w3 导航与词库视图（3 项）
- `01944fa` fix(nav): views were not history entries and ?view= knew only articles, fixed
- `7ddee93` fix(site): a wrong address got GitHub's English-only 404, added a trilingual 404.html
- `2eddc44` fix(library): the word grid drew up to 300 cards at once (56,000 px on a phone), now 120 plus 显示更多

### w6 判分与暂停（5 项）
- `afe235c` fix(zh-ladder): TAB on the 打拼音 rung was scored as a miss, now it only reveals
- `ca82bef` fix(practice): a wrong key on the press-any-key veil was graded as a miss, now it only starts the run
- `6574d40` fix(zh-ladder): a paused 认读 / 打拼音 / 选汉字 card still took answers, now the gesture only continues it
- `17a527d` fix(zh-ladder): a 认读 pass counted as a correct answer everywhere, now recognition counts toward nothing
- `02b5777` fix(cloud): 退出登录 revoked the account's sessions on every device, now it signs out this one only

### w1 文案与三语术语（16 项）
- `1b17aac` fix(copy): "open source" called the whole site open; it now qualifies the code only, and landing titles fit 60 chars
- `430466a` fix(copy): word lists had three names per language and "10 exam libraries" counted frequency lists; one term, honest counts
- `b14678e` fix(copy): README and the landing pages named the ladder rungs differently from the app's pills; they use the pill names now
- `a93bdbc` fix(i18n): the missing-meaning note was written in the meaning language; it is in the UI language and names that language
- `4d99f69` fix(i18n): Indonesian sync wording and eyebrow case, and UK/US spelling mixed in English; one form each
- `b35cd30` fix(i18n): the speed metric read "WPM" in every interface; Chinese and Indonesian get their own label
- `1aff163` fix(i18n): the review view's eyebrow repeated its h1 in Chinese and Indonesian; it says something of its own
- `fddada5` fix(i18n): the Indonesian Recognize rung said "Tekan SPASI" beside a SPACE keycap; the keycap reads SPASI
- `104a38c` refactor(ui): the interface dictionary still carried member, prompt and chapter strings and View had a "member" arm; both removed
- `de2ed9b` docs(data): SOURCES.md did not list history.json and manifest.json; it names them as metadata with no third-party content
- `6644c56` fix(copy): an empty 错词本 told the learner to open "the other list" for words no list has; it says they are gone and will be removed
- `97a31b5` fix(i18n): reading genres and eras printed in each piece's own language; they follow the interface language
- `50e5d90` fix(copy): the share card listed "开源 · Open source" beside "免费 · Free" as if the product were open; its pill says the code is
- `bdfb83b` fix(i18n): the Indonesian settings button still read "Reset progres"; it reads "Atur ulang progres"
- `b580c75` refactor(review): the comment on how the 错词本 folds bare keys sat two declarations above dueEntries; it is back on it
- `8788a7f` docs(data): SOURCES.md spelled "licence" while the app and README now say "license"; one spelling

### 合并后的复查修复（6 项）
- `feb333a` fix(nav): a ?view= landing ran the mistakes fetch and the tab-bar effect before the words loaded, and a grown grid kept its count on return
- `79c2fa3` fix(zh): a paused 打拼音 card swallowed its own next letter, so a word typed straight after a pause was graded against an empty box; and Firefox passed a 认读 card on the SPACE that resumed it
- `e8f8775` fix(stats): time spent on 认读 lowered the WPM, and unstarring the last word of a recognised chapter sent the card back a word
- `13c2451` fix(a11y): the :has() focus rings sat beside an unconditional rule with the same declarations, which the CSS optimiser can merge, dropping the chapter select's ring where :has() is unsupported
- `6748a3b` fix(copy): the landing pages and README called all six English lists exam lists, the README counts were three months old, and the demo video script still said "开源" and "Exam libraries"
- `44b1eb3` ci(site): a scheduled run that promoted nothing could cancel a push's pending build or deploy while that push was still in flight

## 第二批：参考 qwertylearner.ai 补的七样（main 8e8e55f，Build check 与 Build and deploy 均成功、0 注解）

主人说「参考之前的网站 qwerty 看看人家的设计思路」。在他们站上看了练习页、本章词表、词库、错题本、学习计划和设置，只借思路、不抄代码（他们是 GPL，我们是 MIT）。KetikLab 已有的（默写三档、纠错两档、前后词预览、按键音、每词重复、学习日历、间隔复习）不动；补的是下面七样，两个代理各做一支分支，各配一位对抗复查者，复查出的五处随后修掉。

没有采用：章节乱序、错题表格与导出、徽章、从词表跳到某个词（会绕过顺序与判分）；他们的宠物、会员、分享海报与整体外观也不借。

### 功能（7 项）与复查修复（5 项）
- `222559e` feat(settings): the practice card's text had one size for every eye and screen; 字号 draws it small, standard or large
- `2287dd2` feat(settings): every word was read aloud as it came up, with no way to keep the card quiet; 自动朗读 can be turned off
- `e8d2e14` feat(settings): the card's keys were told only one or two at a time in its hint line; 键盘快捷键 lists them all
- `7b1cd51` feat(plan): the daily goal was a fixed 20 words for everyone; 每日目标 can be 10, 20 or 40
- `aadc753` feat(library): a word list's card did not say how far the learner had got in it; it shows 学到第 n / m 章 and a bar
- `dc5ceba` feat(practice): a chapter's 20 words could only be met one card at a time; 本章词表 lists them beside the card
- `ef8cf53` feat(finish): a chapter just typed could only be retried as it was, never from memory; 默写本章 runs it again under dictation
- `05d751d` fix(settings): the 字号 and 自动朗读 controls stretched to the width of their row, an empty outlined cell trailing the last option
- `6268532` fix(zh): Ctrl/Cmd+Space did nothing on 认读, 打拼音 and 选汉字, while the 自动朗读 detail and the shortcut list promised a replay
- `7a42da0` fix(library): a word list typed in but still on its first chapter showed no 学到第 n / m 章 line
- `055fd28` fix(practice): closing 本章词表 with the mouse made the App forget the click, so SPACE on the ☰ reopened the list while the 认读 rung passed the word
- `8e8e55f` fix(practice): on phones the session clock vanished whenever the run was paused, to make room for the ☰

## 第三批：登录后端重建（main 16de090，Build check、Build and deploy、Backend keepalive 均成功，0 注解）

主人看到 Backend keepalive 的红叉后说「那你建啊」，登录 Supabase 后由我在其账号里操作；数据库密码与「Create new project」两步由主人自己点。

做了什么：
- **新项目** `vmfgemksmbcmwipvvyxh`（组织 susilisma's Org，免费档，新加坡区）。建项目时保留 Data API、不勾「自动授予新表 API 权限」、勾上「新表自动开启 RLS」。
- **建表**：`supabase/schema.sql` 原样（核对过哈希）在 SQL 编辑器执行，再用一条只读查询回读：`profiles`、`progress` 两张表 RLS 均开；两条「本人行」策略只对 authenticated；两个 `updated_at` 触发器；authenticated 有 select / insert / update，匿名 key 读写都被拒（42501）。
- **认证设置**：Site URL 由默认的 `http://localhost:3000` 改为 `https://ketiklab.com`（确认邮件的链接落在这里），回跳白名单加 `https://ketiklab.com/`（重置密码用）。
- **代码**（`16de090`）：`src/cloud.ts` 换成新项目的 URL 与 publishable key；在旧项目登录过的设备，本机存的账号关联指向一个已不存在的账号，登录新账号时会看到「这台设备上的学习记录属于另一个账号」，选「只用云端记录」会把本机记录换成空的——现在首次对着新项目启动时忘掉这条关联一次，记录原地不动，下次登录直接合并；`src/Account.tsx` 给 `email_address_not_authorized` 单独一句话；`supabase/schema.sql` 头部写明新项目与重建时要在后台重复的设置。

验证：
- Backend keepalive #5 第一次变绿：auth HTTP 200，database HTTP 401（匿名 key 被拒，属预期）。
- 线上包 `index-DhlI4_xv.js` 含新域名、不含旧域名；在线上页面内请求：auth health 200，一次必然失败的登录返回 `invalid_credentials`（界面对应「邮箱或密码不对」，不再是「连不上服务器」）。
- 关联迁移在线上用测试档案验证：种入假关联 → 加载后被清除、进度键长度不变；标记已是当前项目时关联保留，只跑一次。
- 没有在线上后端创建任何账号；真实的注册 → 同步往返留给主人做。

- **安全顾问清零**（`27237c5`）：后台 Security Advisor 起初有 3 条警告——我们的触发器函数没固定 search_path，以及「新表自动开启 RLS」这个选项自带的 `rls_auto_enable()` 可被 PUBLIC 执行（记两条）。都没法被实际利用，但留着会淹没以后真正的警告：前者加 `set search_path = ''`，后者收回 execute。回读确认只有 owner 可执行、之后新建的表仍自动开启 RLS，Advisor 现在 0 错误 0 警告；`schema.sql` 已同步并按现状完整重跑过一遍。

没法挽回的：旧项目（`spnvuseebxnacjfmfupm`）的账号和云端记录随冻结一起没了，所有人需要重新注册；各设备上的本机记录不受影响，登录后会上传。

**还要主人拿主意的一件事**：Supabase 的默认邮件服务只给组织成员的邮箱发信，而且每小时 2 封（文档与后台 Rate Limits 页都这么写，升级套餐也不变）。「Confirm email」现在是开的，所以目前只有主人自己的邮箱能完成注册，其他人注册时会被拒。两条路：关掉 Confirm email（注册立刻对所有人可用；重置密码邮件仍发不出）；或配置自定义 SMTP（注册确认与重置密码都可用，需要一个发信服务账号和域名 DNS 记录）。账本记为 `signup-mail-only-to-org-members`（needs-owner）。

每日任务的提示词同日更新：后端一节改为「已重建」，keepalive 变红改记 P0 且仍归主人处理、不许改工作流，其余同步缺陷不再等后端。

## 第四批（12-15）：关掉「Confirm email」，补上新账号的资料行与数据库上限（main 2857718 + 5045edc，Build check #177、Build and deploy #1059 均成功，0 注解）

主人对「确认邮件怎么办」的答复是「你自己评估然后做决定，不用问我」。

**决定：关掉「Confirm email」，暂不配 SMTP。** 理由：
- 内置邮件服务只给组织成员发信，开着确认邮件，除主人外没人能注册成功——等于登录功能对学习者不存在。
- SMTP 需要主人自己的发信账号、密钥和域名 DNS 记录，我不能替主人开账号或填密钥。
- 关掉的代价：不再验证邮箱归属。有人可以拿别人的邮箱注册，但拿不到对方的任何数据（每个账号只能读写自己的行）。以后配好 SMTP 可以重新打开，期间注册的账号保持已确认。
- 任何人都能直接拿到会话，所以同时给数据库加了上限（见下）。

做了什么：
- **后台**：Authentication → Sign In / Providers 只动了「Confirm email」这一个开关并保存；「允许注册」仍开，匿名登录、手动关联仍关。从外部读 `/auth/v1/settings`：`mailer_autoconfirm: true`、`disable_signup: false`；匿名读两张表仍是 401。
- **新账号的资料行**（`2857718`，账本 `profile-row-trigger-missing`，P1）：`schema.sql` 从来没建 profiles 行，旧项目的触发器没写进仓库。后果：在已关联另一账号的设备上注册，冲突卡片把新账号叫「学习者」，选「合并进这个账号」后，表单里填的名字丢了。（在本机仿真的 GoTrue / PostgREST 上，用线上包复现。）现在由 `handle_new_user()` 在 auth.users 插入后建行，名字取注册时填的、截到 24 字；函数的 execute 权限收回，只有 owner 能执行。另有一次回滚探针实测：没有 execute 权限，触发器照样触发。
- **大小上限**（同一提交，账本 `progress-size-guard`，P3）：每个账号的记录最多 800 万字符，名字最多 200 字符。客户端自己的上限把一份记录压在 153 万字符以内，正常用户碰不到。
- **客户端**（`5045edc`）：关掉确认后，重复注册返回 422 `user_already_exists`，表单原先停在「注册」，下面却说「直接登录即可」。现在会切到「登录」，邮箱和密码都留着。

验证：
- `schema.sql` 整份在 SQL 编辑器执行，编辑器内容哈希与仓库文件一致。回读结果：
  - 触发器在，两条约束在，函数只有 owner 能执行，策略与 RLS 没变；
  - Security Advisor 重跑后 0 错误 0 警告。
- 回滚探针（DO 块最后 raise exception，全部撤销）：
  - 插三个用户，资料行自动出现，名字分别是截到 24 字的长名、空、空；
  - 800 万零 1 字符的记录被拒，160 万的被接受，201 字的名字被拒；
  - 事后用户 / 资料 / 进度都是 0 行。
- 线上包 `index-ByzgKLw-.js` 已含新逻辑。用本机仿真后端加线上包复测：
  - 重复注册显示那句话，表单切到「登录」，邮箱密码保留；
  - 再点一次「登录」就成功，提示「这台设备上的学习记录已上传到你的账号。」
  - 此前同一套仿真已逐项跑过：注册即登录并上传、刷新仍同步、登出、第二台设备恢复、忘记密码两种情况、密码错误。
- 没有在线上后端建任何账号。

**还要主人的一件事**（账本 `password-reset-needs-smtp`，P2，needs-owner）：「忘记密码」的重置邮件仍然只能发给组织成员。
- 学习者用已注册邮箱点「忘记密码」，会看到「本站的发信服务还没开通，暂时无法向这个邮箱发邮件。」
- 要修只能在后台 Authentication → Emails → SMTP Settings 接一个发信服务（如 Resend、Brevo 的免费额度），需要主人的账号和密钥。
- 不急：注册、登录、同步都不受影响。

**每日任务**：
- 提示词的邮件一节改写：确认邮件已关、触发器与上限要保留、schema.sql 改了要有人去后台执行才生效。现在 22,131 字符，仍是 13 个小标题，逐字核对过服务器上存的版本。
- 12-15 的运行因 Fable 周额度用满立即失败（4 秒，没耗额度），额度 12-21 05:00 UTC 重置。账号的「所有模型」周额度已用 74%，六次重型运行改跑 Opus 很可能把剩下的用光，连主人自己的会话也会停。所以模型保持 Fable：这几天每次启动就失败、不耗额度，12-21 那次（12-22 04:45 WIB）起自动恢复。
- 更正（12-15 08:09Z）：主人随后说「我现在还有容量你就处理呀」，本会话据此把模型改回 claude-opus-5-5，让每日维护从 12-16 04:45 WIB 起恢复。08:58Z 查到「所有模型」周额度已用 82%；12-21 05:00Z 重置后由人手动换回 Fable，不用本机定时任务。
- 主人的决定（12-15 15:4xZ）：「先用opus 额度还没恢复，等恢复后再调整。而且这个月我想用fable 优化论文」。所以任务继续用 Opus；上一行「12-21 后手动换回 Fable」作废。12 月的 Fable 额度留给主人写论文，12-21 额度重置后要不要调整，等主人定。当时「所有模型」周额度已用 87%（10:58Z），主人知道 Opus 运行可能把余量用光，仍选择先跑。

## 第五批（12-15 下午）：重置邮件的链接不再怕扫描器（main 9bd416a…703103e，模板 8425266；Build check #180–#182、Build and deploy #1061 均成功，0 注解）

**为什么**：主人要接 SMTP，重置邮件马上要真正寄到学员手里。上线前先做了一次只读审计（12 条，另一个代理逐条复核）。最要紧的一条：默认模板的链接一打开就会用掉账号唯一的恢复令牌，学校、公司邮箱的安全扫描器会抢先打开它，学员自己再点就永远是「已失效」。

**改了什么**（8 个修复提交 + 3 个审查跟进，三轮对抗审查）：
- 链接改成 `ketiklab.com/?view=account&reset=<TokenHash>`：打开不花令牌，账号页出现「继续重置密码」卡片，按下才去验证。老模板的 `#access_token` 链接照常能用。
- 忘记密码不再对任何邮箱都说「已发到」；请求超时、回答迟到都如实说明。
- 多个窗口时，一边存了新密码，其他窗口的表单一起收起；在表单里填当前密码，会提示「这个密码已经在用了，可以直接用它登录」。
- 「链接已失效」的红字在重新申请、恢复成功后自动消失；新密码表单带隐藏的用户名字段，密码管理器能对上账号。

**实测**（本地假 GoTrue 新增 POST /verify，跑的是线上脚本 index-CxkWy4kO.js）：
- 扫描器 GET 链接不花令牌；地址栏里的令牌立即清掉；按下后验证 200，设新密码后旧密码 400、新密码 200。
- 作废的链接 403，显示「已失效」；被截断的链接显示「无效」。
- 15 秒超时，以及迟到的成功和迟到的失败。
- 两个窗口；same_password；重置请求未回时登录，登录的报错不被覆盖；退出登录时卡片立即收起。
- 属于 B 的设备上用 A 的链接：出守卫提示，不合并，不给 A 建行。
- 老模板的 `#access_token` 链接；手机宽度下的排版。

**还差**：后台的 Reset Password 模板要在主人接好 SMTP 之后，换成 `supabase/templates/reset-password.html`（主题见同目录 README）。顺序是先 SMTP、再模板。

**账本**：新增 12 条，6 fixed、1 needs-owner（`reset-mail-english-only`，和 SMTP 一起上）、4 deferred、1 refuted。
- 交给维护任务的 4 条：R6 共用设备上「只用云端记录」不经确认就覆盖；R7 恢复标记随标签消失；R10 新设备打开链接时的界面语言；R12 改密码后其他设备被悄悄登出。
- refuted 的那条：ketikyuk.com 已是主人的另一个站。
