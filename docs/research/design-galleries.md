# Atelier 67 设计参考站研究：从「编辑风符号」到可复用的暗房规则

> **2026-12-27**｜第一条 X 帖子（DailyAIObserver）的 7 个站点｜本机 Edge + Playwright 实际访问，7 站均直连 200，无验证码/硬登录墙；首页 1440×1000、内页 1280×900，18 张截图（6.2MB，见 §5）。未登录、未付费，Premium/LOCKED 内容只看公开预览。
> **配套** [design-repos.md](design-repos.md) 讲「不要什么」；本报告讲「借什么、怎么落地」。结论一致：**A67 的暖纸/墨黑/朱红方向不用换；要换的是每屏重复的编辑符号、靠缩小字号做的“高级感”，以及被 UI 压住的照片。**

## 0. 一页结论

1. **有用排序**：Refero（方法：DESIGN.md + 同气质案例）＞ Landingfolio（结构：hero 类型、分栏 Showcase、证据与 footer）＞ CTA.gallery（文案：动词 + 对象 + 收益 + 消除风险）＞ Navbar Gallery（导航判断）＞ Scrolltide（只借触感控件）＞ React Bits（只借少量克制动效）＞ AffectUI（AI 产品风，参考价值最低）。
2. **A67 已在正确配色家族**：ORYZO（`#100904` / `#ffedd7` / `#dc5000`）、Peak Design（`#0c0c0c` / `#cc2e39`）、Intercom（`#faf9f6` / `#111111`）、Home（Parallel，`#e4dfd9` + 橙点）。缺的不是新色板，而是**角色规则、影像比例/图注、字号下限、CTA 文案与动效预算**。
3. **AI 生成感来自「符号堆叠 + 缺少产品事实」**。A67 有真实资产：α6700 专属、12 配方、双轨参数、16 个 User LUT 槽位、SD 路径、本地处理、非官方声明；放中心，符号可减半。
4. **五条最高优先级**：① 照片优先/图注带；② 符号减法 + Showcase 展览化；③ CTA 四组改写；④ 可读性与字体角色；⑤ 固化 `docs/DESIGN.md`。详见 §4。

## 1. 七个站点逐一速览

| 站点 | 实际看到 | 可借鉴 | 不适合 / 边界 |
| --- | --- | --- | --- |
| [Navbar Gallery](https://www.navbar.gallery/) · [home](refs/navbar-gallery-home.png) [static](refs/navbar-gallery-static.png) [mobile](refs/navbar-gallery-mobile.png) | 537 个真实导航（Mega 155 / Dropdown 131 / Full Screen 106 / Static 83 / Side Bar 52；Mobile 518），可按风格/行业/平台筛选。 | Static 的「品牌 + 3–5 链接 + 单一 CTA」、透明压图；Side Bar 纵向索引；serbyte 的 Contact us 胶囊。 | Mega / Dropdown / Full Screen：4-tab app 用全屏菜单只会增加点击；Announcement 只做真实固件提示，不倒计时。 |
| [Scrolltide](https://www.scrolltide.co/) · [home](refs/scrolltide-home.png) [components](refs/scrolltide-components.png) | 218 模板 / 193 组件 / 41 shadcn / 200 视频 / 277 着色器；首页紫蓝渐变 + 星点 + $299 倒计时 + 26,000+；3D 模板标 Premium，The Long Light 明示 Three.js/GSAP/WebGL 与 “Reduced motion: Supported”。 | Hold Key、Detent Dial、Scrub Field、Send Halo、Hush 的「触感」概念；“One piece at a time”叙事 + 无障碍披露。 | 3D 翻页 / WebGL / 滚动劫持（全站技术栈含 Lenis）；限时价与 Lifetime；它自己的 hero；组件须轻量重写。 |
| [Refero Styles](https://styles.refero.design/) · [home](refs/refero-styles-home.png) [ORYZO](refs/refero-oryzo.png) [Peak Design](refs/refero-peak-design.png) [DESIGN.md](refs/refero-designmd.png) | 2,000+ 网站；每页 = 截图 + 气质 tagline + 分析 + 色板/字体/间距/Guidelines + DESIGN.md 面板（Tailwind / CSS Variables / Design Tokens；Compact/Extended；Copy/.md；Connect to AI）。 | DESIGN.md 的「规则而非 token 清单」；ORYZO、Peak Design、Home、Intercom、Steep、Amrit Palace 六案（下详）。 | 首页彩虹渐变字；把 AI 分析当官方规范（站方注明 normalized/interpreted）；app 正文不能照搬 ORYZO 的 29px。 |
| [CTA.gallery](https://www.cta.gallery/) · [home](refs/cta-gallery-home.png) [download](refs/cta-gallery-download.png) [pricing](refs/cta-gallery-pricing.png) | 按 Button / Call-to-Buy / Download / Form / Modal / Navigation / Newsletter / Pricing 分类；示例 “Available everywhere.” + 商店徽章、“Your trading sidekick is ready.” + Download Now、“Start today”、“Unlock the biggest vault…” + Unlock now；[cta-tips](https://www.cta.gallery/cta-tips) 对照：Sign up→Start building your website；Subscribe→Subscribe, cancel anytime；Try it→Try it free, no credit card required。 | 动词 + 对象 + 收益；按钮下加消除风险 microcopy；一屏一主行动；用具体对象替代 “Click here / Learn more”。 | 倒计时、虚构 social proof（“Join 10,000+”）、弹窗；A67 无真实用户/支付，不能造假。 |
| [Landingfolio](https://www.landingfolio.com/) · [home](refs/landingfolio-home.png) [mobile](refs/landingfolio-mobile.png) | 961 个站点；首页「961 SITES」眉题 + 黑/灰双色大标题 + 邮箱订阅 + 左筛选 + 卡片墙；组件库 Hero 477 / Feature 1025 / Footer 402 / Testimonial 307 / CTA 304；Hero = 光/暗 × 居中 / 分栏 / 产品截图；Mobile App 样本：RingOtter “Your business numbers. One phone.”、Loaf “Your baby's day, remembered.”。 | 真实产品截图当 hero；分栏/非对称；双色标题；真实计数；footer 边界；组件分类当检查表。 | 课程广告、赞助位、弹窗问卷、付费墙、“250k views”式广告。 |
| [React Bits](https://reactbits.dev/) · [home](refs/reactbits-home.png) [text](refs/reactbits-text.png) [micro](refs/reactbits-micro.png) | 240 个免费组件；Text 34（Split Text、Blur Text、Scroll Reveal、Count Up…）、Micro 50（Hold Button、Scrub Field、Focus Lens、Chapter Rail…）；背景偏霓虹、全息、ASCII。 | Hold Button、Scrub Field、Focus Lens、Chapter Rail、Scroll Reveal / Count Up；有预览与源码。 | Neon Text、Holo Card、Liquid Chrome、CRT Warp、Dither Veil 等炫技背景与霓虹底。 |
| [AffectUI](https://www.affectui.com/) · [home](refs/affectui-home.png) | 330+ 组件/屏幕/区块（75 free；206 组件 / 67 屏幕 / 22 区块）；面向 AI agents（run、审批、聊天、trace、thinking loader）；首页大留白 + “UI for AI agents” + 真实界面浮出 + logo 墙 + “75 free” 徽章。 | 真实界面当 hero；留白；组件目录预览。 | AI agent 语境、Thinking 动画、状态徽章、白底组件库模板；对 A67 最不相关。 |

### 1.1 值得细看的编辑 / 影像案例

- **[ORYZO AI](https://styles.refero.design/style/1f204e95-454a-437e-845b-c1b169d35607)**「Darkroom product editorial」：暖黑 `#100904` / 棕 `#382416` / 发丝线 `#40372e` / 奶油 `#ffedd7`，Ember `#dc5000` 只给署名/链接；一套字：标题全大写 500，正文 29px/400 是唯一“说话”的层级；无阴影/渐变，100vh 段间距、1px 虚线、12 / 22.5 / 36px 圆角；每段最多一个实心按钮。**借**：暖黑、少层级、一屏一按钮。**注意**：A67 的朱红是行动色，角色与它的 Ember 不同。
- **[Peak Design](https://styles.refero.design/style/6f3fb64d-d4c9-4ec1-86a1-7983e5180985)**「Gallery wall, half lit」：白面与近黑面板交替，一半斜体衬线标题、一半全出血照片；无彩色 UI、无渐变/阴影，只有发丝线、4/8px 圆角、极少量红 `#cc2e39`；三套字：Exposure 风格衬线 / Geist UI / 窄体大写标签。**借**：照片占半屏、图注、单色只留一个红。
- **[Home（Parallel）](https://styles.refero.design/style/2230ba53-445e-411d-b483-16410a072639)**「Warm editorial atelier」：奶油纸 `#e4dfd9` + 白面 + 全出血电影裁切 + ember 橙点；500 字重标题 + 系统 sans；20px 卡、8–12px 按钮、`#c7c7c7` 发丝线、单一柔阴影——最接近 A67。**借**：摄影当 hero、阴影只留一种。
- 另三案各取一条：**Intercom** 的 SaansMono 标签 + 300 字重 + 4px 角 + 无阴影；**Steep** 的 Signifier 只做 H1/H2（90/64/44，400）+ 桃 `#fbe1d1` / 棕 `#5d2a1a`；**Amrit Palace** 的羊皮纸 `#d8cbb8` + 藏红花 `#d49653` + 300 字重超大衬线 + 全出血叠层 + 0–3px 圆角。

![ORYZO AI：左侧案例与右侧 DESIGN.md、色板/字体/间距面板](refs/refero-oryzo.png)

![Peak Design「Gallery wall, half lit」：全出血照片、明暗面板与 DESIGN.md](refs/refero-peak-design.png)

## 2. 适合 Atelier 67 的 10 个具体手法

| # | 手法 | 来源 | 落地位置与要点 |
| --- | --- | --- | --- |
| 01 | 静态顶栏 + 4-tab 底栏 | Navbar Static；serbyte 的 Contact us 胶囊 | Showcase 顶栏/营销页：品牌 + ≤3 锚点 + 1 CTA（“进入演示”）；App 保持底栏 4 项；不引入全屏菜单/Mega Menu。 |
| 02 | 编号侧栏索引（展览目录） | Navbar Side Bar（52 例）；A67 已有 01–04 | Showcase 左栏：01–04 作展览索引，当前项朱红短线 + 1–2px 位移；编号配真实数字（10 Creative Look / 6 Custom Look / 16 槽位 / 12 配方 / 18 LUT），Count Up 只播一次，不造用户数。 |
| 03 | 画廊墙 + 明暗面板交替 | Peak Design、Home（Parallel）、Amrit Palace | Showcase 中段、首页精选、图库：大图 + 发丝线 + 大留白；明暗用整块面切换，不用渐变；内容卡半径收到 20–24px。 |
| 04 | 暖黑暗房面板 | ORYZO AI、当前 tokens | 调色台、固件、相机深色卡：暖黑 `#0E0D0C` + 奶油字 + 发丝线；朱红只做行动/选中；一屏一个实心 CTA。 |
| 05 | 图注带 | Peak Design / Amrit 的编辑图注；Landingfolio 产品截图 | 首页精选、配方详情、图库：照片下 1 行名称 + 1 行事实（“Sol 200 · 金阳 · FL · 5500K”）；图面最多 1 个状态；把「本周精选 / ATELIER LAB / NO.01」移出图面。 |
| 06 | 按住对比的触感反馈 | Scrolltide Hold Key / Send Halo；React Bits Hold Button | 调色台「按住看原图」：进度环 / 轻微缩放 / 键盘长按；对比滑块 44px 热区；按压态 100–160ms。 |
| 07 | 滑杆档位吸附 | Scrolltide Detent Dial / Scrub Field；React Bits Scrub Field | 调色台强度/颗粒/暗角：3–5 档吸附 + 轻触感；预览防抖；transform/opacity 反馈，避免每帧全量重渲染。 |
| 08 | 克制的入场与微视差 | React Bits Scroll Reveal / Blur Text / Scroll Float；Landingfolio hero 节奏 | Showcase 标题按行上浮 12–16px + 淡入；图片 4–8% 视差；卡片 stagger 40–60ms；只播一次；reduced-motion 全关；移动端只首屏一次。 |
| 09 | 章节细进度 / 胶片条 | React Bits Chapter Rail；Scrolltide filmstrip | 配方双轨（灵感→机内→App→SD）与导入/固件 4 步：顶部细进度线 + 编号 + 可返回；不做全屏滚动叙事。 |
| 10 | 桌面放大镜 | React Bits Focus Lens；Scrolltide 同名概念 | 配方大图/调色台细节：桌面 hover、移动长按；只放大照片，不改布局；不做全局指针跟随。 |

**落地节奏**：Showcase 用 01/02/03/08/10；App 用 05/06/07/09；营销页 01/03/05。每屏一个「作者时刻」（印章/下划线/水印三选一）；只动 `transform/opacity`；reduced-motion 退化为 120ms 透明度。

### 2.1 把 Refero 的 DESIGN.md 方法用于 A67

Refero 每页把「截图 + 气质判断」拆成：`# 标题 — Style Reference`、`> tagline`、Theme、来源声明（normalized/interpreted，非官方）、系统描述、`## Tokens — Colors`（Name / Value / Token / Role，每色写“用在哪、不用在哪”）、Typography（display / body / label 分工、字号、行高、字距、fallback）、Spacing & Shape（密度、padding、gap、圆角）、Guidelines 的 DO/DON'T；再导出 DESIGN.md / Tailwind / CSS Variables / Design Tokens（Compact / Extended、Copy / .md、Connect to AI）。[examples 页](https://styles.refero.design/ai-agents/design-md-examples) 又补三条：视觉选择要成为**可复用规则**而非 token 清单；记录何时换表面、哪套字负责标题/阅读、段落最大行宽；**图片的尺度、裁切、留白必须写**；颜色按功能（canvas / content / text / selected / action）定义。

这套方法可以直接照搬：建议 A67 建 `docs/DESIGN.md`（与 `src/styles/tokens.css` 同步）：**0 气质与边界** → **1 Color roles**（朱红只做行动/点睛；暗面只给调色台/固件/深色卡；不用纯白纯黑）→ **2 Typography**（Display / UI / Mono；功能小字 ≥11–12px、正文 15–16px、中文行长 24–32 字、斜体 ≤1 处/屏）→ **3 Spacing & Shape**（4/8 基准；控件 12–16、内容卡 20–24、Sheet 28–34；发丝线；仅浮层用柔阴影）→ **4 Imagery**（4:5 人像、3:2 风景、1:1 静物；图注带；图面 ≤1 状态；颗粒/暗角是引擎输出，不做 UI 装饰）→ **5 Components & states**（触控 ≥44px）→ **6 Motion**（160/260/480ms；approved：reveal / hold / detent / stagger；banned：3D / 滚动劫持 / 光标跟随 / 打字机；reduced-motion；性能预算）→ **7 Voice & CTA** → **8 Anti-patterns + 验收清单** → **9 Provenance**（截图索引、演示数据、Unsplash 授权、变更记录）。再做一页 **Compact** 供 AI/评审快速读取；DESIGN.md 是意图规范，不替代 375×667 与 1440×1000 的截图验收。

## 3. 明确不采用的手法，以及「AI 生成感」的来源

**3.1 不采用**

- **重 3D / WebGL / 滚动劫持**：Scrolltide 的 3D 模板（Three.js + GSAP + WebGL；全站技术栈含 Lenis）与 React Bits 3D 背景；调色台已用 CPU 3D LUT，移动 WebView 不宜再叠 GPU 特效，也与暗房/纸气质冲突。
- **霓虹 / 故障 / 全息 / ASCII / 液态金属 / 粒子**（Neon Text、Holo Card、Liquid Chrome、CRT Warp、Dither Veil、Acid Squares）与紫蓝渐变 hero：AI 工具味最重。
- **全局光标 / 磁吸按钮 / 卡片 3D 倾斜 / 扫光**：桌面最多「hover 1.02 + 2px」，移动不做。
- **全屏移动菜单 / Mega Menu / 多级下拉**：4 个入口用底栏 + Segmented 足够；Showcase 不需要站点级导航。
- **倒计时 / 限时 / 虚构用户数、评分、logo 墙**（Scrolltide 倒计时、CTA tips 的 “Join 10,000+”、Landingfolio 广告位）：无真实账号/支付/用户，改用真实能力数字。
- **广告 / 课程 / 弹窗问卷 / 赞助位**；无限 marquee（至多一条慢速可暂停的配方/EXIF ticker）；typewriter / decrypt / shuffle / 逐字中文。

**3.2 AI 生成感从哪来**：① 编辑符号堆叠（衬线斜体 + mono 眉题 + 红点 + 印章 + 水印 + 贴纸）；② 模板 hero（居中大标题 + 渐变高亮词 + 徽章 + 双胶囊 + logo 墙）；③ 假证据（抽象 3D / 渐变 blob、虚构数字）；④ 同质卡片流；⑤ 8px 低对比字当“高级感”；⑥ 过动；⑦ 空洞文案（“重新定义 / 颠覆 / 极致 / 一键封神”）；⑧ 品类错位（AI 紫 / 暗黑霓虹）。

**3.3 A67 当前可能中招的点**（据 `docs/screenshots/`）：

- **符号同屏过多**：`25` 同屏有巨型 67 水印、红圈 67、`VOL. 01` / `LIGHT, KEPT.`、红点眉题、手绘下划线、3 个胶囊、斜体英文、4 组编号；`01` / `02` 另有红圈/虚线圆 67、`NO. 01 · 本周精选`、`ATELIER LAB`、`Sol 200` 斜体与下划线。**不是错，是密度与重复让每屏同构。**
- **照片被压住**：`02`、`07`、`13` 的图面同时叠 2–3 个标签/按钮/勾选/图注；`13` 的「已在图库」胶囊与选择圆圈重复表达同一状态。
- **微小字与低对比**：Showcase 8px 元信息 + 38–46% 奶油字（约 3.3–4.3:1）；`TAP PHOTO TO TRY ON`、`INTENSITY 92%` 等 8px 标签；`--muted` 纸底 4.26:1、`--muted-2` 2.58:1（完整 282 处 <11px 清单见 [design-repos.md](design-repos.md)）。
- **圆角节奏单一 + 67 资产 4 种形态**：浅色页几乎都是大圆角卡 + 小圆角卡 + 胶囊；67 有红圈章、虚线圆章、巨型水印、文字 lockup 四种。

自检三句：遮住 logo 与 67，还认得出是 A67 吗？删掉眉题 / `VOL. 01` / 水印 / 红下划线，还剩下什么？这一屏有没有一个**只有 A67 能说**的事实？

## 4. 对当前 Atelier 67 的 5 条最高优先级改造建议

**1. 照片优先：大图 + 图注带，图面去徽章化。**（参考 Peak Design / Home（Parallel）/ Amrit；对应 `02`、`07`、`13`、`25`）
把「照片上的标签」移到图注带（名称 + 一句事实 + 一个状态）；图面只留 1 个操作（“试色”）；「本周精选 / 新配方 / ATELIER LAB / 已在图库 / 文件名」合并或删除；图库用「圈 = 选中，勾 = 已在图库」单一状态。裁切统一：人像 4:5、风景 3:2、静物 1:1；照片占卡 ≥60%；Showcase 加一幅全出血照片（如金阳日落）配图注。**验收**：图面 ≤1 标签；无截断胶囊（`02` 的「黑白 2」）；遮住图注仍读得懂主体。

**2. 编辑符号减法 + Showcase 展览化。**（参考 ORYZO / Navbar Side Bar / Landingfolio；对应 `25`、`01`、`02`、`20`）
每屏只留一个「作者时刻」（下划线 / 67 印章 / 水印三选一）；67 统一一枚封蜡章，每屏 ≤1 次；`VOL. 01`、`LIGHT, KEPT.`、`ATELIER 67 / 2026` 删或换成真实事实（`12 配方 · 18 LUT · 16 槽位`、本期精选、固件版本）；眉题红点与全大写 mono 二选一；「暖纸 × 墨黑 × 朱红」tag 换成用户收益。Showcase 左栏：品牌/期号 → 一句主张 → 01–04 索引 → 一条证据 → 主 CTA「进入演示」；手机旁加展签（当前画面名 + 一条事实）；「独立开发 · 非 Sony 官方 · 本地处理」从 8px 页脚提到可读位置。**验收**：每屏 1 个记忆点；删眉题/水印不丢信息；1280×800 首屏见主张 + 索引 + 主 CTA。

**3. CTA 四组改写：一屏一主 CTA + 结果导向 + 消除顾虑。**（参考 [cta-tips](https://www.cta.gallery/cta-tips) 与下载/定价示例；对应 `07`、`20`、`03`、`23`）
- **试色**：卡片保留短动词（“试色”“试金阳”），详情主按钮写「用这枚配方试色」+「先看样片，再换我的照片 · 原片不动」；卡片/详情/调色台同名。
- **导出**：保留「导出到手机」+「JPEG · 不含位置与 EXIF · 原片不动」；面板写清保存到图库/相册；不叫“分享”。
- **固件**：`下载并安装 2.00（演示）` → `演示升级到 2.00` + 按钮下「不会写入真实相机」，次按钮「官方升级方式」；不用「立即升级」。
- **Pro**：`升级 Pro` → `解锁大师胶片 6 枚`（或「解锁全部 18 枚 LUT」）+「本地体验解锁 · 当前无支付」；不写限时/假人数。
- 每屏一个朱红实心主按钮；详情「下载 .cube」保持描边 +「仅 LUT · 颗粒/暗角不写入」；卡片“试色”白胶囊。**验收**：动词 + 对象；主 CTA 旁 1 条消除顾虑 microcopy；无虚构数字/倒计时/假评分。
- **层级与动效**：主按钮朱红实心、次按钮描边、第三级文本链；CTA.gallery 的示例也多为单一主按钮 + 次级链接/商店徽章。动效只做按压（0.97、100–160ms）与成功态（文案替换为“已导出/已保存/已解锁”+ 一次轻回弹），不做撒花/长动画；该站以静态截图为主，动效不作参考。

**4. 可读性与字体角色：从“缩小字号”回到“分配角色”。**（参考 ORYZO 角色表、Intercom mono 标签、Steep 的衬线只做 H1/H2；对应 `tokens.css`、`25`、`02`、`03`、`20`）
功能小字 ≥11–12px（Showcase 元信息、配方卡标签、`INTENSITY/RECIPE`、`SAFETY FIRST`）；移动正文 14→15–16px；中文行长 24–32 字。对比度按 WCAG 估算：`--muted` 纸底 4.26:1 → `#6B6458`（约 5.0:1）；`--muted-2`（2.58:1）只做装饰；奶油字 38–46% → ≥62%（约 7:1）；朱红 `#E24A2A` + 奶油字约 3.6:1，实心主按钮改 `--vermilion-deep #B9361C`（约 5.2:1），`#E24A2A` 留给大字号强调与选中；小号红字纸底（3.43:1）也用 deep。衬线只做 H1/H2、配方名与数字；Sans 做功能/正文；Mono 只做 EXIF/参数/编号；斜体英文每屏 ≤1 处。**验收**：无功能文字 <11px；正文/按钮 ≥4.5:1；375×667 与 1440×1000 各过一遍；与 `design-repos.md` 清单合并执行。

**5. 写 `docs/DESIGN.md`：把 tokens 升级为决策规则。**（参考 Refero 的 DESIGN.md 方法）
按 §2.1 写 Extended 全文 + 一页 Compact；与 `tokens.css` 同步；把 §2 手法、§3 DONT、§4 CTA 表与验收纳入；加 6 条硬规则：① 每屏一个实心主按钮；② 每屏一个编辑记忆点（印章/下划线/水印三选一）；③ 图面 ≤1 标签，名称/参数进图注带；④ 功能小字 ≥11–12px、正文 ≥15px、对比 ≥4.5:1；⑤ 朱红 `#E24A2A` 只做点睛/大字号，实心按钮用 `#B9361C`；⑥ 动效仅 `transform/opacity`、≤480ms、reduced-motion 全关，禁 3D/滚动劫持/光标跟随。标为「内部活规范」：非官方品牌规范、演示数据、Unsplash 授权边界；每次改动更新静止态截图与变更记录。**验收**：新 PR 可只读 Compact 自检；与 `tokens.css` 无矛盾；`refs/` 与 `docs/screenshots/` 作为证据索引。

## 5. 截图索引与链接

截图在本目录 `refs/`（相对本文件）；首页 1440×1000，内页 1280×900；抓取于 2026-12-27，合计约 6.2 MB。

| 站点 | 截图文件 | 来源页 |
| --- | --- | --- |
| Navbar Gallery | [home](refs/navbar-gallery-home.png) · [static](refs/navbar-gallery-static.png) · [mobile](refs/navbar-gallery-mobile.png) | [首页](https://www.navbar.gallery/) · [Static](https://www.navbar.gallery/type/static) · [Mobile](https://www.navbar.gallery/mobile-navigation) |
| Scrolltide | [home](refs/scrolltide-home.png) · [components](refs/scrolltide-components.png) | [首页](https://www.scrolltide.co/) · [Components](https://www.scrolltide.co/components) · [shadcn](https://www.scrolltide.co/shadcn) · [The Long Light](https://www.scrolltide.co/templates/the-long-light) |
| Refero Styles | [home](refs/refero-styles-home.png) · [ORYZO](refs/refero-oryzo.png) · [Peak Design](refs/refero-peak-design.png) · [DESIGN.md](refs/refero-designmd.png) | [首页](https://styles.refero.design/) · [ORYZO AI](https://styles.refero.design/style/1f204e95-454a-437e-845b-c1b169d35607) · [Peak Design](https://styles.refero.design/style/6f3fb64d-d4c9-4ec1-86a1-7983e5180985) · [DESIGN.md examples](https://styles.refero.design/ai-agents/design-md-examples) |
| CTA.gallery | [home](refs/cta-gallery-home.png) · [download](refs/cta-gallery-download.png) · [pricing](refs/cta-gallery-pricing.png) | [首页](https://www.cta.gallery/) · [Download](https://www.cta.gallery/categories/download) · [Pricing](https://www.cta.gallery/categories/pricing) · [CTA tips](https://www.cta.gallery/cta-tips) |
| Landingfolio | [home](refs/landingfolio-home.png) · [mobile](refs/landingfolio-mobile.png) | [首页](https://www.landingfolio.com/) · [Mobile App](https://www.landingfolio.com/inspiration/landing-page/mobile-app) · [Hero examples](https://www.landingfolio.com/components/hero) |
| React Bits | [home](refs/reactbits-home.png) · [text](refs/reactbits-text.png) · [micro](refs/reactbits-micro.png) | [首页](https://reactbits.dev/) · [Text Animations](https://reactbits.dev/c/text-animations) · [Micro](https://reactbits.dev/c/micro) |
| AffectUI | [home](refs/affectui-home.png) | [首页](https://www.affectui.com/) · [Components](https://www.affectui.com/components) · [Motion](https://www.affectui.com/motion) |

**访问说明**：7 站均无需登录即可看到首页与代表页；Scrolltide 的 3D 模板/部分组件为 Premium（仅看公开预览），Landingfolio 部分卡片显示 LOCKED；Refero 公开 style 页与 DESIGN.md 预览可读；AffectUI 首访有 cookie 弹窗（未遮挡关键内容）。截图来自公开页面，不代表站点全部内容；数字与分类以抓取时为准。
