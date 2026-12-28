# Atelier 67 · DESIGN.md

> **Version** v0.3.0 “Sony 全系 · 创意外观 · 相机参数边框” · 2026-12-28 · **Status**: ✅ 当前制作基线（见 [docs/BASELINE.md](docs/BASELINE.md)）；v0.2 的封面 / 暗房 / 字体 / 纸色体系继续有效，v0.3 增补 5-Tab、边框工作室、全系机型与「无固件」方向。不是官方 Sony 设计，不含未授权素材。 · **Scope**: Web/PWA + Capacitor Android/iOS prototype  
> **Companion docs**: [README](README.md) · [PRODUCT](docs/PRODUCT.md) · [ARCHITECTURE](docs/ARCHITECTURE.md) · [QA](docs/QA.md) · [设计资源研究](docs/research/design-repos.md) · [参考站研究](docs/research/design-galleries.md)

> **Design Read**：Reading this as a **mobile photo atelier for α6700 owners**, with an **editorial / darkroom** language, leaning toward **photo-magazine covers + contact-sheet artifacts + a live, tappable app** — not a SaaS landing page and not a generic filter app.

---

## v0.3 增补（优先于下文；§1–§12 保留为 v0.2 设计档案）

> 2026-12-28 用户方向调整：**移除固件升级；保留 Wi-Fi / 蓝牙连接与读取相机照片、App 内创意外观编辑；参考 GearFrame / 光影边框新增相机参数与自定义边框；支持 Sony 全系**。  
> 下文 §1–§12 记录 v0.2 “Cover Story” 的诊断、tokens 与改造；其中 **Firmware 页面、4-Tab、α6700 专属文案、部分 CTA（「演示升级到 2.00」等）均为历史**，以本节 + [README](README.md) + [BASELINE](docs/BASELINE.md) + [QA §2.9](docs/QA.md#29-v03-方向升级验收2026-12-28) 为准。

### V0.3-1 信息架构：4 → 5 Tab，移除固件

```text
首页 ｜ 外观 ｜ 边框 ｜ 图库 ｜ 相机
```

- **首页**：照片封面（Sol 200）→ 相机 Ledger（当前 Sony 机型 / 连接 / 读取照片 / 切换机型）→ 边框工作室印样入口 → 更多创意外观 Contact Strip → LUT 暗房波段 → 最近作品。
- **外观**（原「色彩」）：下划线 Tabs = 创意外观 12 / LUT 市场 18 / 我的；**创意外观**成为统一用户词（12 枚原创胶片配方 + LUT 市场）；单项仍叫「配方 / 外观」；CTA「用这枚外观试色」；机内参考改名「机内 Creative Look 参考」，注明仅部分机型支持。
- **边框**：新一级入口；见 V0.3-3。
- **图库**：Tabs = 相机照片 / 我的图库；照片详情新增「给这张照片加边框」入口。
- **相机**：H1「Sony 全系，都在掌控中。」；读取相机照片 / 连接方式 / Sony 全系 29 款 / 设置助手 / 真机边界；**无固件中心**。
- **桌面 Showcase**：顶栏 = 创意外观 / LUT 市场 / 调色台 / 边框工作室 / 真机边界；品牌标签「Sony 全系」；标题「一台 Sony 相机，/ 一间随身暗房。」；lede「把连接、创意外观、边框与胶片配方，收进同一间暗房。」；colophon 真实 = 本地导入 · 创意外观 / LUT · 调色 · 边框 · 导出，演示 = 相机连接 · 无线读片。
- **移除**：`FirmwareScreen`、`data/firmware.ts`、`firmware.css`、固件 overlay / 指南 / 检查清单 / 成功页 / 测试 / 截图。任何页面不再出现「固件中心 / 演示升级」；仅保留「不提供固件升级；固件请使用 Sony 官方渠道」的诚实提示与只读兼容性提醒。

### V0.3-2 全系语言与机型选择

- 品牌文案：「为 Sony 相机而生的随身暗房」；H1 / 封面 / 设置统一「一台 Sony 相机」；α6700 只作为**默认演示机**出现，不再是全站唯一主语。
- **29 款目录**：`sonyCameras.ts`（α1 II / α1 / α9 III / α7R VI / α7R V / α7 V / α7 IV / α7S III / α7C II / α7CR / α7C / α7 III / α7R IV / α9 II / α6700 / α6600 / α6400 / α6100 / ZV-E10 II / ZV-E10 / ZV-E1 / ZV-1 II / ZV-1 / FX3 / FX30 / FX2 / RX100 VII / RX10 V / RX1R III）。
- **CameraPickerSheet**：搜索 + 系列筛选（全部 29 / 全画幅 14 / APS-C 4 / 电影机 3 / Vlog·ZV 5 / 黑卡 3）+ 机型卡（名称 + model + 传感器 / 年份 + 能力 badge：Wi-Fi、蓝牙、Creative Look、Creators' App 接力 / Imaging Edge Mobile 接力、SSH 必需）+ 底部说明；切换后 hero / SSID / 蓝牙名 / 电量 / 存储 / 读片方式 / 能力提示同步。
- **诚实标注**：`SSH 必需`（α7 V / α7R VI / RX10 V）用朱红浅底；`Creators' App 接力` 用 OK 绿；`Imaging Edge Mobile 接力` 用金浅底；所有设备带「演示设备」徽标；App 内连接与读取始终说明为演示；不复刻 Sony 官方 App 的配色 / 图标 / 版式。
- 租户语言：不用「全系直连」；改为「Sony 全系支持 · 读片按机型分层」；不把未验证机型显示“已连接”。

### V0.3-3 Frame Studio：边框工作室

**定位**：调色之后的「印样桌」——一张照片 + 相机参数 + 纸 / 留白 / 印章 / 标题 / 署名；不是又一个滤镜，也不是机身 Logo 贴纸工具。参考 [GearFrame](https://gearframe.cn/) 的参数排版与 [光影边框](https://apps.apple.com/cn/app/id6446897199) 的参数水印 / 留白 / 自定义思路；**零品牌 Logo、零机身素材、零仿官方 UI**。

**版式**（移动优先）：

```text
给照片，加一个边框。        [ⓘ] [↓ 导出]
选照片、挑边框，把相机与拍摄参数留在照片边上…

选择照片   [6–12 张缩略图横向胶片条，选中朱红描边]
┌──────────── 暗房预览台 #0B0A09 ────────────┐
│              Canvas WYSIWYG 印样            │
└────────────────────────────────────────────┘
参数铭牌 SPEC PLATE           651×1080 预览 · 导出 2000px

边框样式  [银盐白边][暗房黑框][胶片齿孔][画廊留白][参数铭牌][即刻相纸]  ← 横向滚动
定义边框  外边距 / 底部留白 / 圆角 滑杆；纸张 5 色；文字 纸墨/朱红；对齐；标题大小；参数排版；齿孔 / 67 印章 / 纸纹
相机参数  [相机✓][镜头✓][焦距✓][光圈✓][快门✓][ISO✓][日期✓][地点] + 8 个输入框
边框文案  标题 / 署名 + 显示开关
我的边框  命名保存 → 可套用 / 删除
导出      [JPEG | PNG] [分享] [导出边框图]
```

- **6 模板**（原创命名 + 各自版式语法，不是换色）：
  1. **银盐白边**（暖纸、左对齐、作者 → 重宋标题 → EXIF 行、67 印章、纸纹）
  2. **暗房黑框**（墨黑卡纸、奶油字、照片细线内框、67 印章）
  3. **胶片齿孔**（墨黑片基、上下齿孔、片边码 `ATELIER 67 · 35MM · 200` / `12A`、底部标题 + 参数）
  4. **画廊留白**（纯白宽边、居中重宋大标题、署名、短细线、参数）
  5. **参数铭牌**（相机 + 镜头 + 日期 + 四格曝光参数：大字 Instrument Serif + 小 Mono 标签；底部小标题 + 署名 + 印章）
  6. **即刻相纸**（奶油宽底相纸、居中标题 + 参数、67 印章）
- **相机参数**：`PhotoMeta` 8 项；演示样片标「演示样片参数」；本地 EXIF 标「原片 EXIF」；手改后标「已手动修改」；字段 chip 开关控制是否上图；缺失留空不造数；地点仅手动；「恢复原片参数」。
- **导出**：JPEG（0.92）/ PNG；最长边精确 2000 px；预览 1080 px 同引擎 WYSIWYG；导出不写 EXIF/GPS；不修改原片；App 内保存到相册 / 下载 / 分享；Android 模拟器实测保存到 `Atelier 67` 相册（1170×2000 / 227 KB；见 `android/20-frame-export-file.jpg`）。
- **入口**：Tab「边框」、首页印样卡、PhotoSheet「给这张照片加边框」、Editor 完成页「给这件作品加边框」。
- **视觉**：控件 = 暖纸印样桌（与外观 / 图库同纸面）；预览 = 暗房黑；朱红只用于激活 / 主按钮 / 印章 / 滑块；标题重宋；模板按钮 = 10px 圆角深色激活态；输入 16px；滑块 accent 朱红；芯片触摸高度 32–36px；照片条 62px；卡片 / 控件不用大圆角胶囊。
- **诚实**：不伪造未拍参数；演示 EXIF 持续标注；不使用品牌名称做边框模板名（例如不叫「Sony 机身框」「Leica 白边」）；片边码与印章为 Atelier 67 原创。

### V0.3-4 键盘 / 读屏 / 触控补充

- 边框：模板按钮 `aria-pressed`；纸张 swatch `aria-label`；参数 chip `aria-pressed`；滑杆 `aria-label`；Canvas `role="img"` + `aria-label`（模板 + 照片 + 相机）；预览加载态 `role` 文本；导出按钮禁用态。
- 机型选择 Sheet：搜索 `aria-label`、系列 chip `aria-pressed`、机型卡 `aria-pressed`；沿用 Sheet 焦点陷阱 / Esc / 焦点恢复。
- 5-Tab Dock：`aria-current="page"`；激活态胶囊从 4 → 5 项仍满足 44px 高、单行 390px 无溢出（360px 降字号 / 图标）。
- 移除固件后：全站不再有「升级中锁定返回」状态；剩余 `overlayLocked` 仅用于导出等短流程。

### V0.3-5 CTA 增补（替换 / 新增）

| 场景 | 主 CTA | 次行动 | 说明 |
| --- | --- | --- | --- |
| 首页封面 | 开始调色 | 看 12 枚创意外观 → | 沿用 |
| 外观精选 / 卡片 | 用这枚外观试色 | ⓘ 外观故事 | 文案从「配方」升级为「外观」 |
| 相机 | 读取相机照片（演示） | 更换相机 / 去边框工作室 | 读取后进入相机照片多选 |
| 机型选择 | 点选机型卡即切换 | 搜索 / 系列筛选 | 切换后 toast「已切换到 α7 V（演示设备）」 |
| 边框 | 导出边框图（顶部图标 + 底部完整） | 分享 / 保存为我的边框 | 导出成功 toast「已保存到相册 / 已导出…」 |
| 照片详情 | 开始调色 / 继续调整 | 给这张照片加边框 · 分享 / 导出原图 | 加边框为新次行动 |
| 导出完成 | 给这件作品加边框 | 在图库中查看 / 完成 / 分享 | 调色 → 印样闭环 |
| 固件 | —（已移除） | — | 任何页面不再出现固件升级 CTA |

### V0.3-6 Pre-Flight 增补

- [x] 全站无「固件中心 / 演示升级 / 刷机」入口与 CTA；仅保留「不提供固件升级」说明与只读版本兼容提示。
- [x] 5-Tab Dock 在 390 / 360px 不溢出、可点；TabBar 仍是唯一大胶囊。
- [x] 边框页 Canvas 预览与导出 WYSIWYG；6 模板版面均含标题（可关）；参数铭牌含标题 / 相机 / 镜头 / 四格参数 / 署名 / 印章；最长边 2000px。
- [x] 边框无品牌 Logo / 机身素材 / 仿官方名称；模板 / 片边码 / 印章原创；演示参数显式标注；手改有状态。
- [x] 29 款机型可搜索 / 按系列筛选 / 切换；能力 badge 与强制 SSH 提示正确；无「全系直连」或“已连接”误导。
- [x] 4 → 5 Tab、外观 / 边框文案、机型名、移除固件后全量回归：13 个 Web 测试 + Android 21 项 E2E 通过；36 + 24 张截图。
- [x] 许可 / 法务：无固件；边框原创；研究参考不复制；MITNC-1.0 保留；第三方素材不覆盖。

---

## 0. Compact · 一页自检（给 PR / Agent 用）

```text
品牌：Atelier 67（A67 / 徽记 67）· 一台 α6700，一间随身暗房
主张：把连接、固件、LUT 与胶片配方，收进同一间暗房。
      App 端核心句：把这一刻，调成你的颜色。

四类字体，四种工作，不串岗：
  Poster   Noto Serif SC 700-800   → 页面主张 / 大标题 / 配方名
  Editorial Instrument Serif 400   → 只给品牌字标、数字、期号、胶片编号
  UI       Instrument Sans / Noto Sans SC → 正文、按钮、标签
  Mono     DM Mono                 → 真实参数据：EXIF、地址、日期、计数、文件名

颜色：纸 #F0EBE1 · 墨 #14120F · 行动红 #C93D20（白字 AA）· 安全灯橙 #F2542D（暗底发光）
      深色暗房 #0B0A09；同屏只用一个红，红只点睛（按钮 / 激活 / 印章 / 数字）。

形状：控件 9–12px；内容卡 14–18px；Sheet 24px；照片 9–16px（全出血封面 16px）。
      胶囊只留给 TabBar 浮动 Dock 与极少数状态；不再让所有按钮都是 pill。

一屏一记忆点：Showcase = 大幅照片 + 重宋标题 + 胶片条；Home = 封面照片；
              Color = 重宋标题 + 精选大图；Camera = 黑卡 + 相机线稿；
              Editor = 照片；Firmware = 大版本号 + 检查清单。
一屏一实心主按钮；按钮 = 动词 + 对象；主按钮不加箭头，文字链才加。
照片上最多 1 个操作/状态；标签与文件名移到图注或图下。
功能小字 ≥ 10px（元数据）/ 正文 ≥ 12.5px（App）/ 14–15px（桌面正文）；输入 16px。
正文与控件 ≥ 4.5:1；暗底说明文字 ≥ rgba(247,242,232,.72)。
动效只用 transform / opacity / color；≤ 420ms；reduced-motion 保留 100–120ms 淡入，不位移。
不刷机、不装插件、不写相机内部存储；演示有徽标；每个 CTA 旁写清结果与边界。
```

---

## 1. 为什么改：三条参考线合流

v0.1 已经有一套完整、好看的「暖纸 + 墨黑 + 朱红 + 衬线 + 胶囊」体系，但它正好落在 2026 年 AI 审美的默认聚簇里：

| 诊断来源 | 点名的问题 | v0.1 的中招处 |
| --- | --- | --- |
| Anthropic `frontend-design` / Hallmark gate 65 | 奶油底 + 高对比衬线 + 陶土/朱红；tracked ALL-CAPS 眉题；中圆点 meta；mono 小标签；`→` 后缀；单字斜体 | 每屏 `• COLOR STUDIO` 眉题、`LIGHT, KEPT. — VOL. 01`、`01–04` 编号、每屏一个朱红词、Instrument Serif 斜体英文、`→/↗` 满屏 |
| Impeccable（“without” 示例） | “tasteful default”：cream page + thin serif + italic accent + pill buttons，围绕文字而不是围绕一张照片 | 整站以文字与卡片为主；Showcase 用 4 条同构 feature 行，照片只是背景 |
| no-slop-design / no-slop-ui / design-anti-slop | 不是推翻品牌，而是推翻**每屏套同一模板语法**；结构/概念层比换色更重要 | 所有页面同一节奏：眉题 → 大标题红词 → 描述 → 卡片；Operate 面也继承展示面的装饰语法 |

**保留**：Atelier 67 的暗房叙事、暖纸/墨黑/朱红的品牌资产、67 徽记、相机线稿、真实摄影、双轨配方、诚实边界、可交互手机。
**推翻**：装饰语法的一致性——每屏的眉题、红词、斜体英文、编号、胶囊、箭头；把「文字海报」改成「照片封面 + 真实产品」。
**吸收**：Refero 的 `DESIGN.md` 方法；Landingfolio 的 product-screenshot hero；CTA.gallery 的结果导向与去顾虑；Navbar.gallery 的单行导航；emilkowalski 的动效/触控纪律；ui-ux-pro-max 的可读性与交互兜底；no-slop-design 的「Was this chosen, or did it happen?」。

完整证据与逐站/逐仓库笔记见 [`docs/research/design-repos.md`](docs/research/design-repos.md) 与 [`docs/research/design-galleries.md`](docs/research/design-galleries.md)（含 18 张参考站截图）。v0.1 → v0.2 的 before/after 见 [`docs/screenshots/v0.1/`](docs/screenshots/v0.1/) 与 [`docs/screenshots/`](docs/screenshots/)。

---

## 2. 设计原则

1. **先内容，后视觉；先真实，后装饰。** 每屏先回答「用户在这里要完成什么」，再决定版式；演示与真实必须一眼可分。真实可操作的 App 是最大的、模板做不出的资产。
2. **一屏一想法、一记忆点。** 首页是封面，Color 是大图 + 重宋，Camera 是黑卡与相机线稿，Firmware 是版本与清单，Editor 是照片。装饰符号不再全站复制。
3. **照片优先，图面去徽章化。** 照片占卡 ≥ 60%；操作最多 1 个；标签、文件名、状态移到图注或图下。参考 ORYZO / Peak Design 的“图面只留必要信息”。
4. **有意的选择，而非默认的惯性。** 用衬线，是因为「暗房 / 摄影书 / 胶片元数据」需要编辑感，且需重宋而非细衬线；用暖纸，是因为实体接触印样与暗房纸张；用朱红，是因为安全灯与印章——但**主视觉改为暗房黑**，纸只做阅读与印样面。每一处装饰都应能回答 “chosen, not happened”。
5. **诚实是设计的一部分。** 演示升级、非官方、不刷机、照片无机内 LUT、BLE 不传图——这些不是法律脚注，而是产品语言的一部分；但也不再用 8px 页脚把边界藏起来。
6. **按面分语域。** 展示面（Showcase / 封面 / 配方详情）允许 Editorial 表达；操作面（调色台 / 固件 / 设置 / Sheet / 图库）服从可读性、可触达、状态完整与低干扰；不把 landing 的高方差规则硬套到 Operate 面。
7. **克制的关系动词。** 主 CTA 用「动词 + 对象」，全站同名；次要动作用文字链；箭头只给真实跳转/次要链接，不撒在每张卡和每个主按钮上。

---

## 3. 字体系统

| 角色 | 字体 | 用法 | 不用于 |
| --- | --- | --- | --- |
| **Poster** | Noto Serif SC（700–800） | H1 / 页面主张 / 配方与包名 / Sheet 标题 / 关键数字旁的中文 | 正文、按钮、标签 |
| **Editorial** | Instrument Serif（400，正体优先） | 品牌字标 `Atelier 67`、大数字（67 / 6700 / 2.00）、期号、封面编号 | 装饰性英文副标题；不再做 “中文标题 + 斜体英文” 的固定搭配 |
| **UI** | Instrument Sans + Noto Sans SC | 正文、按钮、表单、分类、说明、Sheet 内容 | 长标题 |
| **Mono** | DM Mono | 真实元数据：EXIF、SSID/IP、日期、文件名、计数、配方英文代号（`SOL 200`、`MIST 67`） | 装饰性全大写眉题 |

规则：

- **中文标题重、紧、少行**：`font-weight: 800`，`letter-spacing: -0.012em`，`line-height: 1.15–1.18`，`text-wrap: balance`；390px 宽下 H1 约 34–40px，桌面 Showcase 56px。
- **不再“一个朱红词”**：标题整句用墨色/奶油色；红色出现在印章、数字、按钮、激活线与小面积重点。Firmware `2.00`、Showcase 序号 `01`、封面印章 `67` 属于“版本/胶片编号”，是功能性数字而非修辞性变色。
- **英文名回归元数据**：配方与 LUT 的英文名（`Sol 200`、`Night Flight`、`Midnight Portrait`）使用 DM Mono 大写小字（8–10px，字距 0.06–0.09em），不再使用斜体衬线。这样中文重宋 + 技术小字形成“摄影书 + 胶片盒”的对比，也避免 Instrument Serif 斜体成为新的 AI 面具。
- **Instrument Serif 只保留品牌与数字**：`Atelier 67`、`01`–`67`、`α6700`、`1.03 / 2.00`、大号计数。`ateline: 0`；这些数字承担“胶片编号/版本印章”的功能。
- **正文**：App 12.5–13px（页面 lede）、11–12px（卡片描述）、10–11px（元数据）；桌面 Showcase 正文 13px、次要 10.5–11px。**不再低于 10px 承载功能信息**；10px 以下只允许品牌印章微字、SVG 内文字与装饰性编号。
- **输入框 16px**（避免 iOS 聚焦缩放）；按钮 12–14px；`tabular-nums` 用于计数、曝光值、尺寸。

---

## 4. 色彩与对比

| Token | 值 | 角色 |
| --- | --- | --- |
| `--paper` | `#F0EBE1` | 阅读 / 印样 / 图库 / 清单的纸面 |
| `--paper-warm` | `#E8E2D5` | 骨架、占位、次级纸面 |
| `--card-strong` | `#FCFAF6` | 卡片与 Sheet 内容面（不再满屏纯白） |
| `--ink` | `#14120F` | 正文与纸面标题 |
| `--muted` | `#655E52` | 次要正文（纸底约 5.3:1） |
| `--muted-2` | `#746D5F` | 三级元数据（约 4.6:1，不再用作必要正文） |
| `--vermilion` | `#C93D20` | **行动红**：主按钮、激活线、红字；白字对比 ≈ 4.8:1 |
| `--vermilion-bright` | `#F2542D` | **安全灯橙**：仅暗底发光、大编号、编辑态滑块 |
| `--vermilion-deep` | `#AB3119` | 红字 hover / 深红文本（约 6:1） |
| `--editor` / `--editor-2` | `#0B0A09` / `#151311` | 暗房：Showcase、封面、相机卡、调色台、LUT 波段 |
| `--cream` | `#F7F2E8` | 暗底正文与标题 |
| `--cream-muted` | `rgba(247,242,232,.68)` | 暗底次要正文（≥ 5:1） |
| `--ok` / `--warn` | `#4D7150` / `#B77A2A` | 只表达真实状态（通过 / 提醒） |

- **纸与暗房的分工**：首次进入（Showcase / Home）与调色台是暗房；图库、配方阅读、固件清单、设置回到纸面。不是“浅色页里随便插一段黑”，而是“走进暗房 / 回到印样桌”的叙事。Showcase 与 Home 的封面、LUT 波段、Camera 卡、Editor 是暗房面；其余为纸面。
- **单一强调色**：只保留朱红一个强调色系；语义绿/黄仅用于状态。去掉旧的橄榄/金色装饰用法（电量条除外）。
- **不再用低对比当高级**：v0.1 的纸底 `--muted` 为 4.26:1、`--muted-2` 2.58:1；深底 cream 0.32–0.46；朱红底白字 3.78:1。v0.2 全部提升到 AA 附近或以上（见 §8 审计）。
- **照片上的文字**：必须位于 scrim/渐变之上且保持 ≥ 0.72 cream；不把正文压在亮部；封面标题加轻 text-shadow。照片上的小标签移除，保留 1 个操作与最多 1 个真实状态。

---

## 5. 版式与标志性画面

### 5.1 桌面 Showcase：Cover Story（v0.2）

```text
┌─ 顶栏：Atelier 67 | α6700 专属 ─── 胶片配方  LUT 市场  调色台  固件中心  真机边界 ── ● 可交互原型 ─┐
│                                                                                              │
│  ┌──────────────────────────── 大幅封面照片（真实引擎渲染）──────────────┐   ┌──────────┐   │
│  │                                                       [67 封蜡章]   │   │          │   │
│  │  01 SOL 200 · 金阳                                                   │   │  实时 App │   │
│  │  一台 α6700，                                                        │   │  手机框   │   │
│  │  一间随身暗房。                                                      │   │  （可点） │   │
│  │  把连接、固件、LUT 与胶片配方，收进同一间暗房。                       │   │          │   │
│  │  [用这枚配方试色]  [看 12 枚配方 →]                                   │   │          │   │
│  └──────────────────────────────────────────────────────────────────────┘   └──────────┘   │
│  配方胶片条  [金阳][夜航][暖房][海雾][银盐][青岚]   点按切换封面，再进调色台试试               │
│  真实运行 本地导入 · 配方 / LUT · 调色 · 导出 ｜ 演示 相机连接 · 固件升级 ｜ 本地优先 · 非 Sony 官方 │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

- 首屏只做四件事：**一张大照片**、**一句主张**、**一个主 CTA**、**一台真的能点的 App**。导航五条、单行、≤56px；不再有 4 条编号 feature 行、3 个 pill tag、巨幅水印与 “VOL. 01”。
- 胶片条是“第二眼”：点按换封面（图片预渲染 / 切换动画 900ms 慢 reveal），再把当前封面带入调色台；App 内胶片条同样换图。真实与演示的边界压缩为页脚一行可读的 colophon，而非藏在 8px。
- 手机是活的：可切 Tab、点配方、导出、切固件、看真机边界；Showcase 当前章节与 App 状态同步（编辑时高亮「调色台」，Color 时高亮对应 tab，firmware overlay 时高亮「固件中心」）。
- 响应式：≥1024 显示；1024–1240 缩窄手机至 360、隐藏 hint；≤820 高隐藏 lede、缩标题；≤720 高隐藏胶片条头与页脚说明；移动端完全隐藏 Showcase（全屏 App）。

### 5.2 Home：一张封面，而不是海报 + 卡片

- 62vh 全出血封面照（`/hero/sol-200.jpg`，实际引擎渲染而非滤镜预览），深色 scrim；顶部品牌 + 设置；底部：编号 + 本周精选、重宋主张、一句 sub、主 CTA「开始调色」+ 文字链「看 12 枚配方」、胶片 tagline 与样片编号。无眉题、无红词、无 pill。
- 封面下是 **Camera Ledger**：像相机规格卡而不是营销卡——状态 / 固件动作、Instrument Serif 的 `α6700`、相机线稿、电量/空间/固件三栏、主次操作与在库计数。它承担“设备状态 + 导入 + 固件”入口，替代旧的 dark device card + 独立固件 banner。
- **Contact Strip**：其余 11 枚配方的 4:5 缩略图（真实压缩图），点按直接进调色台；下方图注只有「中文名 + 英文代号」。
- **LUT Dark Band**：暗房段落，重宋标题「把色调，装进相机。」+ 三张 LUT 封面 + 一个主 CTA；不再用「pill + 三行小标题」的旧促销卡。
- **Recent**：132px 4:5 作品列，名称 + 元信息（已调色 / 原片 / 本地导入），**无图面角标**；横向滚动取消 scroll-snap，避免初始偏移；「全部作品」是带箭头的小方卡。
- 页脚：品牌章 + 一句定位 + 年份；免责声明 10.5px、可读对比。

### 5.3 Color / Library / Camera / Firmware

- **Color**：H1「给照片，一种情绪。」重宋墨色；无眉题、无 seal；`配方 / LUT 市场 / 我的` 改为**下划线 tabs**（15.5px 重宋 + 红 3px 激活线 + mono 计数）；分类改为**文字 tab**，6 类在 390px 下完整展示、不再裁切；精选大图只留一个「用这枚配方试色」奶油按钮 + info 圆钮；网格卡**无图面徽章/试色角标**，照片 4:5，下面标题 + info 内联按钮 + tagline + 色板/作者/分类；LUT 包卡 14px、封面大图、信息带；「我的」统计/列表更轻。
- **Library**：H1 明确两行「你的光，/ 都在这里。」；下划线 tabs；相机胶卷状态条；tile 用**圈（未选）/ 红圈勾（选中）/ 奶油圆勾（已在图库）**三种单一状态，不再用文字 pill；标题 11.5px 重宋；我的图库作品无角标，状态写进图注（已调色 / 本地导入 / 原片）；空态与离线态保留完整引导。
- **Camera**：H1 重宋 + 两个方形图标按钮；保留黑卡 + 相机线稿 + 规格三栏 + Wi-Fi 信息；规格标签改中文；去掉 Connections / System & Firmware / Setup Helpers 眉题与斜体英文；连接行、固件卡、设置助手、真机边界卡保留完整信息；真机边界卡改可读字号与对比。
- **Firmware**：保留版本对比、警告、检查清单、更新记录、版本记录、官方通道；去掉 Before You Start / Release Notes / Version History 眉题；`2.00` 用 Editorial 朱红大数字；CTA 改为「演示升级到 2.00」（不再写“下载并安装”以免误导），上方警告与官方方式并列；清单项 10.5px、标签 11.5px；成功页 1.03→2.00、更新内容、官方卡片与操作保留。
- **Editor**：照片为主；顶部「调色台」重宋 + mono `COLOR STUDIO`；按钮 36–38px、10px 圆角；底部面板 22px 顶角、胶片条 64×78、标签 10px；名称重宋 25px + mono 英文；移除了 `INTENSITY 92%` 重复标签；导出按钮 48px 高、14px、深红 `#C93D20`（白字 AA）；对比手柄 44px、可键盘操作；`按住画面看原图` 9.5px 高对比。
- **Sheets / Settings / Guides**：标题重宋 25px；关闭按钮 36px 方角；`field-label` 11px；输入 16px；所有 pill 变 6px 方标签；标签/说明 10.5–11.5px；Settings 保留品牌、Pro、5 条指南、演示数据、重置、版权；去掉指南/设置里多余的眉题与斜体英文；照片详情把 EXIF 标题改为中文「拍摄参数」，删掉 `Color Recipe` / `Export JPEG` 的装饰块。

---

## 6. 组件规范

| 组件 | 规范 |
| --- | --- |
| **主按钮** | 高 44–48px（Sheet 46 / 编辑器 48 / 手机次级 38）；圆角 10–11px；字重 700；主按钮实心红或墨；不带箭头；`:active` translateY(1px) scale(.995) |
| **次按钮** | 描边 1px `--line-strong`，透明底；38–46px；不带箭头除非是文字链 |
| **文字链** | 11–12px、下划线或 1px border-bottom；仅用于“看全部 / 官方步骤 / 查看图库”等次级路径；可带 `→` |
| **Icon button** | 40–42px 方形圆角 12px（Editor 回退键保留圆形 40px）；纯图标，aria-label 必填 |
| **Pill / Tag** | 高 24px、圆角 6px、10px（mono 9px）；只做状态、计数、Pro/Free、EXIF 等真实标签；不在照片上堆叠多个 pill；Pro/Free 在 PackCard 用无底 mono kicker；`pill-paper` 在白底照片卡上不再使用 |
| **输入框** | 48px 高、圆角 10px、16px 字号；label 在上方（11px 600）；focus 2px 红 ring；深色 Sheet 使用 `ed-dark-input` |
| **下划线 Tabs** | 15.5px 重宋 + mono 计数；高 46px；激活 3px 红底线；sticky 时使用纸色渐变底 |
| **分类 Filter** | 文字 tab，12px 600；高 38px；激活墨色 + 2px 红底线；gap 16px；390px 内完整展示 |
| **照片卡** | 圆角 9–10px；4:5；不加边框/阴影（仅极轻的 0 1px 3px）；hover 仅图片 scale 1.035（hover 能力门控）；图面最多 1 个操作 |
| **Sheet** | 24px 顶角；背景 `--card`；标题 25px 重宋；body 可滚、隐藏滚动条；footer 固定；焦点陷阱 + Esc + 焦点恢复；打开 420ms `--ease-drawer` |
| **Compare slider** | 手柄 44px、可 Tab 聚焦、←/→ ±2%、Home/End、aria-valuenow；仅 compare/hold 时 `touch-action: none` |
| **TabBar** | 保留浮动黑色 Dock（唯一保留的大胶囊）；4 个 Tab；激活项奶油胶囊 + 图标；未激活线性图标；位置固定，不被内容遮挡（内容底部留 112px 安全距） |

---

## 7. 动效

- 曲线：`--ease-out: cubic-bezier(.23,1,.32,1)`；`--ease-drawer: cubic-bezier(.32,.72,0,1)`（Sheet 420ms）；`--ease-spring` 只用于首次成功（导出/升级/导入完成图标），不用于按钮 hover。
- 时长：微交互 110–160ms；卡片移入 / reveal 220–400ms；封面图 900ms 慢 reveal（一次，不循环）；hover 图片 scale 600ms；Toast 2.8s；不再用无限循环动画（仅真实进行中的状态点/进度）。
- 只动 `transform / opacity / color / background / border-color`；`showcase.css` 中已去掉 `transition: all` 与 hover padding 重排；hover 规则门控在 `@media (hover: hover)`。
- 按压反馈：按钮 `translateY(1px)` / `scale(.995)`；tile `scale(.985)`；icon button `scale(.95)`。
- `prefers-reduced-motion`：封面 reveal 关闭；按钮/TabBar 过渡降至 100ms；不隐藏状态变化。
- **不采用**：滚动劫持、3D/WebGL 背景、鼠标跟随/磁吸（移动优先）、Lenis 惯性滚动、粒子/故障/液态金属、自动轮播。

---

## 8. 可读性、触控与无障碍审计（v0.2 实测）

对照 R1 审计（v0.1）：CSS 中 `<11px` 声明 282 条；`--muted` 纸底 4.26:1、`--muted-2` 2.58:1；Showcase cream 0.32–0.46；主按钮白字 3.78:1。

v0.2 改动与结果：

- **对比度**：`--muted` → `#655E52`（≈5.3:1）、`--muted-2` → `#746D5F`（≈4.6:1）；主按钮与红字用 `#C93D20`（白字 ≈4.8:1，纸底红字 ≈5.0:1）；暗底说明文字提升到 `.68–.82`；Showcase footer `.74`、hint `.62`；Editor 按钮 `#C93D20` + 14px。
- **字号**：运行态审计（Home / Color / Camera / Editor / Showcase 可见文本）中 `<10px` 组从 42 组降到 35 组，且剩余主要是：品牌印章内 5.6px「ATELIER 67」、相机线稿内 8px 标注、胶片编号、计数、日期、文件名；功能正文与按钮均在 10–15px。App 页面 lede 12.5px；卡片描述 12px；元数据 10–10.5px；Showcase 正文 13px、次要 10.5px。**仍低于“移动正文 15–16px”的理想值**：这是移动 App 的信息密度取舍；下一轮可把页面 lede 提到 14px，并将长说明折叠进 Sheet。
- **触控**：主按钮 44–48px；icon button 40–42px；Close 36–40px；分类 tab 38–40px；下划线 tab 46px；照片卡整卡可点；compare 手柄 44px；滑杆热区 ≥ 28px 行高；film item 66px 宽。
- **键盘 / 读屏**：Sheet 焦点陷阱 + Tab 循环 + Esc + 关闭后焦点恢复；Compare 手柄 `role="slider"` + 键盘；所有 icon button 有 aria-label；卡片的选中/展开有 aria-pressed / aria-current；`role="slider"` 提供 aria-valuetext。
- **输入**：Recipe 名称输入 16px；Enter 保存增加 `isComposing` 守卫（中文 IME 不再误触发）；label 与 input 关联。
- **触屏 / 安全区**：`min-height: 100dvh`；底部 padding 使用 `env(safe-area-inset-bottom)`；TabBar 不与内容重叠（scroll padding-bottom 112px）；无横向溢出（`docW=390`）。
- **尚未完成**：完整 axe 全量扫描、读屏实测；Sheet 背景 `inert`；`<img>` 的 loading 优先级优化；低端机性能；原生安全区 / 状态栏实测。

---

## 9. 文案与 CTA

**声音**：克制、具体、有温度；像编辑手记，不像广告。不用“颠覆 / 极致 / 封神 / 一键大片 / AI 魔法”；不造数字、评价、Logo 墙、限时、假库存；把限制写进界面。允许的“编辑句”是短而具体的：如「把日落多留十分钟」「先把 α6700 连上」「演示升级，不会写入真实相机」。

**CTA 表**（一屏一主行动；同名同意图）：

| 场景 | 主 CTA | 次行动 | 结果与顾虑说明 |
| --- | --- | --- | --- |
| Showcase 封面 | 用这枚配方试色 | 看 12 枚配方 → | 进入真实调色台；下方胶片条可换封面 |
| Home 封面 | 开始调色 | 看 12 枚配方 → | 当前为本周精选 Sol 200；次行写「为 α6700 而生的随身暗房」 |
| 配方卡 / 精选 | 用这枚配方试色 | ⓘ（故事 / 机内参数） | 图面只留一个 CTA；info 圆钮/标题进入详情 |
| 配方详情 | 用这枚配方试色 | 下载 .cube | 底部可复制机内参数；写明机内参考非等价 |
| 导出面板 | 导出 JPEG | 取消 | 写清尺寸、JPEG / sRGB、不含 EXIF/GPS、原片保留、同时存图库 |
| 导出完成 | 分享到相册 / 其他 app | 完成 · 在图库中查看 | 写清保存位置与「原片不动」 |
| 固件中心 | 演示升级到 2.00 | 官方升级方式 | 按钮上方大警告「演示升级，不会写入真实相机」；完成页再次说明 |
| Pro 包 | 解锁大师胶片 6 枚 | SD 卡包 | 说明「演示环境免费体验解锁；正式版订阅 / 单包」；不放限时/假人数 |
| 图库导入 | 导入 2 张 | 取消 | 写明演示传输、约 1.3 秒 / 张；页脚说明演示模式 |
| 空态 | 去导入照片 / 打开色彩工作室 | 看配方 | 说明如何开始，不给死路 |

**保留的诚实文案**：演示徽标、非 Sony 官方、真机边界、照片无机内 LUT、BLE 不传图、不刷机、固件官方通道、Unsplash 授权、样片 EXIF 为演示数据。

---

## 10. 参考来源与取舍

**两条帖子**：
1. [DailyAIObserver — 7 sites to fix your references](https://x.com/DailyAIObserver/status/2136290749478326474)：navbar.gallery、scrolltide.co、styles.refero.design、cta.gallery、landingfolio.com、reactbits.dev、affectui.com。
2. [maxinspo — Stop AI slop with these](https://x.com/maxinspo/status/2136057735317733417)：affectui、design-anti-slop、impeccable、ui-ux-pro-max-skill、taste-skill、no-slop-ui、anthropics/skills、no-slop-design、hallmark、emilkowalski/skills。

**采用**（详见两份研究笔记）：
- Refero：`DESIGN.md` 格式（本文件）、ORYZO 的暖黑暗房与单一主行动、Peak Design 的全出血摄影 + 单色 + 一点红、Parallel 的奶油纸 + 电影裁切。
- Landingfolio：product-screenshot hero（保留并放大真实手机 / 真实产品）；首屏结构自检。
- CTA.gallery：结果导向、去顾虑、一屏一主 CTA；不学倒计时与虚构社会证明。
- Navbar.gallery：单行静态顶栏 ≤5 链接；移动端保留底部 Dock。
- Scrolltide / React Bits：只借 Hold、Scrub、Reveal 等克制动效概念；不借 3D/WebGL/滚动劫持/光标跟随。
- Hallmark / Impeccable / taste-skill / design-anti-slop：photo-first、去眉题/红词/斜体/编号/箭头、一屏一记忆点、真实产品、pre-flight；audit 发现的对比度/字号/IME/焦点/compare 可访问性全部修复。
- emilkowalski：ease-out、drawer 曲线、≤300ms 微交互、44px、`dvh`、hover 门控、reduced-motion 少而柔、`transition: all` 清理。
- ui-ux-pro-max：可读性、chip 溢出、输入 16px、滚动/触控/模态焦点、IME 守卫。

**不采用**：
- 把 dashboard 的“禁衬线/禁 pill/禁大圆角”规则全站化——会抹掉暗房的编辑气质；只用于 Operate 面的可读性与状态纪律。
- 套用 Hallmark 主题库 / 换一套完全不同的品牌皮肤——品牌资产（67、暖纸、墨黑、朱红、相机线稿）保留，只重构语法。
- 纯文字极简 / 无照片 / 假截图；3D、Liquid Chrome、滚动劫持、光标跟随、自动轮播、撒花；logo 墙 / 假评价 / 倒计时 / 虚构数字。
- 重做信息架构、改变 4-Tab 结构或真实流程——保持功能与路径稳定，只改视觉、节奏与可读性。
- 把 `Atelier 67` 改成通用“摄影工具”品牌；保留暗房叙事与中文编辑语气。

**参考站截图**（18 张）：[`docs/research/refs/`](docs/research/refs/)；**研究笔记**：[`design-repos.md`](docs/research/design-repos.md)、[`design-galleries.md`](docs/research/design-galleries.md)。

---

## 11. Pre-Flight 自检（v0.2 结果）

- [x] Design Read / 三档 dials（8 / 6 / 4）/ redesign-preserve 已声明
- [x] 一屏一记忆点；每屏一实心主按钮；不重复 CTA 意图
- [x] 图面无多标签；照片下方图注完整；封面/卡图来自真实引擎渲染
- [x] 无“每个标题上一个眉题”语法；剩余眉题仅是内容型 kicker 或真实元数据
- [x] 无“每屏一个朱红词”；朱红只做行动、印章、数字、激活线
- [x] 无斜体衬线英文装饰；Instrument Serif 只做品牌与数字
- [x] 无 `VOL. 01` / `LIGHT, KEPT.`；`ATELIER 67 / 2026` 仅作品页脚/版本信息
- [x] 无 `transition: all`（新样式）/ 无布局动画 / hover 门控；reduced-motion 非全灭
- [x] 对比度：正文、按钮、暗底说明均 ≥ 4.5:1（按 WCAG 2.x 估算）
- [x] 输入 16px；Compare 键盘可达；Sheet 焦点陷阱；IME Enter 守卫
- [x] 390 / 1024 / 1280 / 1440 无横向溢出；`dvh`；安全区 padding
- [x] 空 / 加载 / 错误 / 禁用 / 选中 / 成功状态齐全（沿用并验证）
- [ ] 原生真机安全区 / 状态栏 / 相册；读屏全量实测；axe 全量；低端机性能（列入 QA 门）
- [x] 诚实边界在 UI 与文档一致；演示不伪装真实

---

## 12. 下一步（设计侧）

1. **P0.2 可读性再进一步**：App 页面 lede 提到 14px、长说明折叠进可展开区；把 10px 以下元数据再减少；为图库和相机做一次真实读屏走查。
2. **Moodboard 2.0**：按 no-slop-design 做 ≥30% 非 UI 的情绪板（暗房放大机、接触印样、胶片盒、摄影书排版、Sony 工业设计），给下一轮品牌资产（图标、启动屏、包装）定调。
3. **动效最后 1 公里**：Sheet 真拖拽（1:1 跟手 + 速度收尾）或移除把手；Compare 按住状态加键盘替代；成功反馈统一一次轻回弹；`inert` 背景。
4. **实机验证**：iOS 刘海 / 灵动岛、Android 挖孔 / 手势条、相册权限、Web Share、低端机封面图与导出性能。
5. **内容与品牌**：每枚配方补一张“机内直出 vs App LUT”对照；商标检索后确定是否启用 Atelier 670；为 App Store / 小红书准备同风格画面模板（不挪用 Unsplash 肖像作广告）。
