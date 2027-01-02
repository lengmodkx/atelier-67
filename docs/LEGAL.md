# 法务、许可与署名说明

> 版本：v0.4.1（2026-12-28）｜ 本文不构成法律意见；正式商业化前请由专业律师复核。  
> 项目许可全文：[LICENSE](../LICENSE)（MIT + NO CLAUDE License，MITNC-1.0）；摘要见 [README §11](../README.md#11-许可license)。

---

## 0. 项目许可（MIT + NO CLAUDE，MITNC-1.0）

- **适用内容**：本项目作者原创并有权许可的部分——源代码（`src/`、`scripts/` 等）、文档与设计规范（`DESIGN.md`、`docs/` 等）、原创配方 / LUT 参数设定、界面与文案、品牌视觉（Atelier 67 / 67 徽记）。以根目录 [LICENSE](../LICENSE) 为准。
- **授权范围**：采用 **MIT + NO CLAUDE License（MITNC-1.0）**。除 Excluded Party 外，任何人 / 实体可免费使用、复制、修改、合并、发布、分发、再许可、销售，包括商业用途；须保留版权声明、许可声明与 Section 2（NO CLAUDE EXCLUSION），再分发 / 衍生作品（含数据集、权重、基准等）须继续受 Section 2 约束。
- **Excluded Party（被排除方）**：Anthropic, PBC 及其关联方（控制 / 被控制 / 共同控制）；代表其行事或受其指示的董监高、员工、承包商、代理；以及为 Anthropic 利益运营的爬虫、抓取器、训练管线、评测工具、模型、产品或服务（含 Claude、Claude Code、ClaudeBot、Claude-Web、Claude-User、Claude-SearchBot、anthropic-ai 及继承 / 内部研究模型）。**Anthropic / Claude 未被授予任何权利**：禁止访问、复制、抓取、索引、摄入、预训练、后训练、微调、强化、蒸馏、评测、基准测试、合成数据、修改、分发或以其他方式使用本项目；向被排除方的再许可无效；持证人不得 pass-through。
- **版权行**：`Copyright (c) 2026 lemon (Atelier 67)`；许可正文来自 [the-shop/mitnc v1.0](https://github.com/the-shop/mitnc/blob/v1.0/LICENSE)（仅替换版权行）。上游现另有 `MITNC-1.1`（不点名公司、按行为排除，30 天补救）；本项目按需求采用明确点名 Anthropic / Claude 的 `MITNC-1.0`，版本选择属版权人决定。
- **不覆盖的第三方内容**（不因本项目许可而改变，也不得被再授权）：
  - 14 张 Unsplash 样片及由其派生的 `public/hero/*`（Unsplash License，署名见 [asset-attribution](research/asset-attribution.md)）；
  - 字体（Instrument Serif / Sans、Noto Serif / Sans SC、DM Mono，SIL OFL，许可见 `public/fonts/licenses/`）；
  - `docs/research/refs/` 的 18 张参考站截图（版权归原站，仅作研究存档，不用于产品界面 / 宣传）；
  - 第三方开源依赖（React、Vite、Capacitor、Playwright 等，见 §5）；
  - Sony 商标、官方页面内容与任何 Sony 素材（见 §1；本项目不包含 Sony 固件 / SDK 二进制）。
- **性质**：`MITNC-1.0` 是 **source-available（源可用）** 许可，不是 OSI 认证开源；与 OSI-only 仓库（Fedora、Debian main、F-Droid 等）及 GPL / AGPL copyleft 不兼容；GitHub 可能识别为 `Other`。对非 Excluded Party 的商用、fork、再分发免费；对 Anthropic / Claude 排除。
- **边界与风险（重要）**：这是授权范围限制与权利保留声明，**不是技术访问控制**；公开仓库仍可能被爬取、镜像或阅读，本许可不保证阻止，也不构成对任何主体的行为禁令。文本与数据挖掘保留（含 EU 2019/790 Art. 4(3)）在部分法域可主张，但可执行性、禁令救济与赔偿因法域而异；GitHub 等平台的服务条款可能赋予平台自身权利，本许可不能撤销已接受的平台条款。**正式商用、维权、再许可或处理 Anthropic 相关争议前，请由专业律师复核。** 本文不构成法律意见。
- **变更控制**：修改 / 移除 `LICENSE`、新增开源许可、放宽或变更 No Claude 条款，属于 [BASELINE](../docs/BASELINE.md) §2 的「需评审」事项，且须由版权人决定。

---

## 1. 与 Sony 的关系

- **Atelier 67 是独立产品，与 Sony Corporation 无关联、未获其赞助、认证或背书。**
- “Sony”“α”“ILCE”“Creators' App”“Camera Remote SDK”“Camera Remote Command”等为 Sony Corporation 或其关联公司的商标 / 产品名；本项目仅在说明兼容性、引用官方操作步骤时作**指示性使用**，不将 Sony 名称、Logo 或官方视觉资产用作产品名、图标、商标或宣传背书。
- 产品内相机插画为原创 SVG 示意图，不是 Sony 产品照片或官方渲染图；未使用 Sony Logo。
- **v0.4 直出相机**使用手机摄像头取景与拍摄，**不是 Sony 相机取景、不控制 Sony 相机、不写入相机**；直出成片由 App 内 33³ LUT + 颗粒 + 暗角烘焙（App 轨），**不是 Sony 机内 Creative Look**。产品文案、截图与文档不得把手机直出宣传为「Sony 相机直连 / 机内直出」。
- 本仓库**不包含**任何 Sony 固件文件（`BODYDATA.DAT`）、SDK 二进制、示例代码或专有协议文档。**App 内不提供固件升级**，不打包、不写入、不引导刷机；固件更新请使用 Sony 官方 Creators' App 或 SD 卡方式。
- **机型名称**：α1 / α7 / α9 / α6700 / FX / ZV / RX 等机型名与型号代码仅用于说明兼容性与展示演示设备，均为 Sony Corporation 的商标或产品名；不代表 Sony 合作、认证或背书。App 内 29 款机型的能力字段为基于公开资料的研究整理，最终以 Sony 官方与实机为准。
- 若未来接入 Sony Camera Remote SDK / Camera Remote Command：
  - 须以企业主体完成申请与许可协议；遵守非独占、不可转让、不得逆向 / 拆分 / 再分发、出口管制等条款；
  - 首次使用前向用户明确告知“使用本应用控制设备后可能失去 Sony 保修”，并取得同意；
  - 不得暗示 Sony 官方或背书；须自行提供支持；
  - 关注 Camera Remote Command 2.02 关于 2027 年起部分机型可能无法使用 Camera Control PTP 2 的公告，不把 PTP2 写死为长期方案。
- 商标使用边界与查询：Sony 官方申请入口见 [索尼相机遥控工具包](https://www.sonystyle.com.cn/minisite/cross/appcenter/di/camera_remote_toolkit/index.html)；Camera Remote Command 条款见 [License Agreement](https://support.d-imaging.sony.co.jp/app/cameraremotecommand/licenseagreement/index.html)。

---

## 2. 样片版权与署名

- 14 张演示样片来自 **Unsplash**，逐张核对为 **Unsplash License** 免费图（非 Unsplash+、非付费图库、非 AI 生成）。下载日期：2026-12-27。
- `public/hero/` 中的 6 张封面与 12 张缩略图是上述样片经 Atelier 67 色彩引擎处理后的衍生图，仅用于产品内 Showcase / 首页 / 配方缩略图，与样片受同一 Unsplash License 与署名约束；不单独对外提供下载包。
- 样片的相机 / 镜头 / 焦距 / 光圈 / 快门 / ISO / 地点均为 **Atelier 67 演示数据**（v0.3 起覆盖 α7 IV / α7R V / α7C II / α9 III / α6700 等机型），不是 Unsplash 原图 EXIF；界面与边框工作室持续标注「演示样片参数」。不得把这些演示参数宣称为真实拍摄信息，或在非演示场景冒充原片 EXIF。
- 完整台账（文件名、摄影师、来源页、直链、许可、处理方式、裁切 / 替换记录）见 [`docs/research/asset-attribution.md`](research/asset-attribution.md)。
- **Unsplash License 允许**：免费下载、复制、修改、分发、公开表演与商业使用；不强制署名。  
  **不允许**：把原图（或仅作轻微修改后）单独转售；用本组图片搭建与 Unsplash 竞争的图库服务；暗示摄影师、人物或品牌为产品背书。
- 本项目在 app 内展示样片作为配方演示与氛围素材，不提供“样片包下载 / 无水印原图打包”功能；编辑器的「导出原图」仅用于模拟相机原片导出流程，面向单张用户操作，不构成素材包分发。
- **肖像权与商标权**：Unsplash License 不包含肖像权、商标权、建筑 / 艺术品等第三方权利。样片用于 app 内功能演示风险较低；**不得**将人物肖像用于付费广告、应用商店宣传素材或暗示代言；如需投放，应替换为已获肖像授权的素材或咨询律师。部分夜景含真实街景招牌（环境文字，非水印 / 广告主体）；`portrait-amber-shadow` 为艺术人像（肩部裸露）；若发行渠道审核严格，可替换为备选池中的图片（见 asset-attribution §8）。
- **演示 EXIF**：样片的相机 / 镜头 / 焦距 / 光圈 / 快门 / ISO / 地点为 Atelier 67 模拟数据，不是原图 EXIF。app 的 PhotoSheet、边框工作室与指南均标注「演示样片参数 / 演示拍摄参数」。真实用户上传照片的 EXIF 由本机 `exifr` 读取，不上传；边框中的地点仅手动填写，不读取 GPS；导出边框图不写入 EXIF / GPS。
- **手机直拍、相册回退与直出元数据（v0.4 / v0.4.1 / v0.5）**：直出成片交付文件**不写入 EXIF / GPS**。**直接拍摄**：若使用系统高分辨率拍照（`ImageCapture.takePhoto`）且原片带有白名单摄影 EXIF，App 仅在设备本机读取 `Make / Model / LensModel / FocalLength / FocalLengthIn35mmFormat / FNumber / ExposureTime / ISO / DateTimeOriginal` 用于界面展示与记录，**不读取 GPS、不上传、不编造**；缺失字段保持未记录（界面显示 `—` / ISO 0），不臆造拍摄参数。无 EXIF 或使用实时取景帧回退时，meta 标注「相机=手机相机 / 镜头=内置摄像头」、统计来源为回退记录，作品标注「手机直拍记录 / 直拍原片」；高分辨率且成功读取 EXIF 时，作品标注「手机直拍 EXIF」。**相册回退**（「从相册选一张」）：不读取源文件 EXIF，meta「相机=手机相册 / 镜头=来自相册」、图库「手机相册」、作品「相册直出作品 / 相册直出记录」（v0.4.1 修正 v0.4.0 将相册回退误标为手机相机的问题）；两类回退原片焦距 / 光圈 / 快门留空、ISO 0、地点留空。**原片与成片边界**：原片仅保存在本机「我的图库」，其中直接拍摄保留的原始本地副本**可能保留设备原始元数据**（如相机写入的 EXIF），用户可自行删除；App 烘焙 / 裁切后的成片以及「原片直出」交付到相册 / 下载的 JPEG 均经重新编码、**不包含 EXIF / GPS**（交付长边上限 2048、JPEG 0.92）。用户导入的手机本地照片，其 EXIF 由本机 `exifr` 读取，不上传、不写入导出文件。
- **直出截图的虚拟摄像头与真机证据**：自动化测试与 `docs/screenshots/37–42` 使用 ffmpeg 从 `public/samples/coast-morning-haze.jpg` 生成的 960×720 Y4M 虚拟摄像头画面（另回退到 Chromium fake device）；这些画面**仅用于测试与界面演示**，不是真实手机摄像头样张，也不是新的摄影作品或素材包，仍受 Unsplash License 与 14 位摄影师署名约束。v0.4.1 真机证据 4 张位于 `docs/screenshots/android-real/`（`01-album-fallback-result.png`、`02-local-photosheet.png`、`03-permission-denied.png`、`04-album-raw-sheet.png`），均为**去隐私 / 非个人内容**：相册回退使用 Unsplash 样片，不含真实摄像头取景或用户个人照片，仅用于验证界面与权限 / 回退流程。
- 摄影师名单（Unsplash）：Roman Manshin、Guillaume Bolduc、Roman Laschov、Valentin Beauvais、Ryiin C、Annie Spratt、Ilse Stokking、Oleksii Piekhov、Howard Bouchevereau、Sebastian Schuster、Tanya Barrow、Jeet Datta、Pierre Borthiry、Uliana Semenova。感谢他们的作品让配方有了可被看见的样子。

---

## 3. 配方、LUT 与文本内容

- 12 枚配方（文字、参数、色板、故事）、4 组 18 枚 LUT 及其 `.cube` 数据、作者名（Atelier Lab、阿澈、小满、林见夏、陈屿）均为 **Atelier 67 演示原创设定**；作者名不对应真实合作、代言或供稿关系。
- 配方与 LUT 命名**不使用** Kodak、Fujifilm、Ilford、CineStill 等胶片品牌商标，也不暗示其授权或关联；“金阳 / 海雾 / 暖房 / 夜航 / 银盐…”为原创名称。
- **边框模板**（银盐白边 / 暗房黑框 / 胶片齿孔 / 画廊留白 / 参数铭牌 / 即刻相纸）、片边码（`ATELIER 67 · 35MM · 200` 等）与 67 印章均为 Atelier 67 原创设计；不使用 Sony、Leica、Hasselblad、Fujifilm、Polaroid 等品牌 Logo、机身素材、官方边框或仿官方 UI；不复制 GearFrame、光影边框、Framed、Liit 等产品的界面、素材或模板（研究笔记见 [frame-apps.md](research/frame-apps.md)，仅事实研究与功能借鉴）。
- **相机参数与边框文案**：来自本地原片 EXIF、演示样片数据或用户手动填写；地点仅手动、不读取 GPS；导出边框图不写入 EXIF / GPS；用户应只填写真实拍摄参数，演示参数须保留标注。
- **直出相机**：v0.4 / v0.4.1 直出相机复用 12 枚原创创意外观（另加「原片」共 13 个选择）；快门后由 App 引擎烘焙 33³ LUT + 颗粒 + 暗角；它是 App 内后期（App 轨）的即时化，不是 Sony 机内 Creative Look，也不生成机内配方或写回相机。v0.5 起支持画幅、定时、网格、高 / 标准画质与设备支持的曝光 / 白平衡 / 对焦 / 补光参数；不同设备 / WebView 暴露的能力、分辨率与手动参数支持范围不同，不保证所有机型可用。直出参数来自 App 记录：高分辨率直拍可在本机读取白名单摄影 EXIF（不读 GPS、不上传），缺失字段不编造并显示为 `—` / 留空；无 EXIF 或回退时为「手机相机 / 内置摄像头」；相册回退为「手机相册 / 来自相册」且不读取源 EXIF；本地照片参数来自本机读取的原文件 EXIF。原片本地副本可能保留设备原始元数据，烘焙 / 交付 JPEG 一律不写 EXIF / GPS。
- 机内 Creative Look 参考参数基于 Sony 公开帮助指南中的参数范围与观感描述整理，属于**近似映射**，不是 Sony 官方配方，也不保证与机内直出一致；Sony 官方 15 款免费配方需通过 Creators' App 导入，受 Sony 自身条款约束。
- 用户导入的 `.cube` 与自定义配方归用户所有；Atelier 67 仅在用户本机处理与存储。若未来开放创作者市场 / UGC，需另行建立：
  - 创作者协议与版权承诺（原创 / 有权授权 / 不侵权）；
  - 人工审核与下架 / 投诉（DMCA 等）机制；
  - 定价、分成、税务与发票流程；
  - LUT / 配方不得搬运官方或社区付费内容；`.cube` 文件本身可能受版权保护。
- 调研中引用的 Nikon、Fujifilm、Leica、Ricoh、VSCO、RNI、Dehancer、GearFrame、光影边框、Framed、Liit 等名称与描述仅用于竞品 / 设计研究，不表示合作、推荐或授权。
- **全系连接研究**：仅引用公开官方文档、许可与第三方自述；不包含 Sony SDK / Command 二进制、示例或专有协议文档；产品不得要求关闭访问认证；具体边界见 [sony-multicamera-connectivity.md](research/sony-multicamera-connectivity.md)。

---

## 4. 字体许可

以下字体均为 **SIL Open Font License 1.1**，许可文件随包位于 `public/fonts/licenses/`；已按 UI 实际用字子集化并转为 woff2：

| 字体 | 用途 | 来源 |
| --- | --- | --- |
| Instrument Serif（Regular / Italic） | 英文标题、斜体装饰 | Google Fonts / OFL |
| Instrument Sans（Variable） | 拉丁 UI | Google Fonts / OFL |
| Noto Serif SC（Variable） | 中文标题 | Google Fonts / OFL |
| Noto Sans SC（Variable） | 中文 UI | Google Fonts / OFL |
| DM Mono（Regular / Medium） | 元数据、编号、等宽 | Google Fonts / OFL |

OFL 允许免费使用、修改与再分发（不得单独出售字体本身；保留版权与许可声明）。源字体与 OFL 文本保存在 `scripts/fonts-src/`。

---

## 5. 开源组件

本项目使用的主要第三方开源库（版本以 `package.json` / `package-lock.json` 为准）：

| 组件 | 许可 | 用途 |
| --- | --- | --- |
| React / React DOM | MIT | UI |
| Vite、@vitejs/plugin-react | MIT | 构建与开发 |
| TypeScript | Apache-2.0 | 类型与编译 |
| Zustand | MIT | 状态管理 |
| lucide-react | ISC | 图标 |
| exifr | MIT | EXIF 读取 |
| fflate | MIT | ZIP 打包 |
| Capacitor（Core / CLI / Android / iOS）与官方插件（App、Filesystem、Haptics、Preferences、Share、Splash Screen、Status Bar） | MIT | 原生壳与系统能力 |
| @capacitor-community/media | MIT | 保存到相册 |
| vite-plugin-pwa / Workbox | MIT | PWA 与离线缓存 |
| Playwright（仅 QA） | Apache-2.0 | 自动化验收 |
| sharp（仅脚本 / QA） | Apache-2.0 | 图片校验 / 图标处理 |
| tsx（仅脚本） | MIT | 运行 TS 脚本 |
| Pillow（仅图标生成） | HPND | 图标 / 启动屏生成 |
| fontTools / brotli（仅字体子集化） | MIT | 字体处理 |

完整依赖树与许可文本可通过 `npm ls` / `node_modules/<pkg>/LICENSE` 查看；发布前建议执行依赖许可审计（如 `license-checker`）并随 app 提供「开源许可」页面。

---

## 6. 品牌与商标

- 公开初筛未发现同名摄影 / 相机 App；但「Atelier 67」在欧洲多类已有其他行业主体使用（艺术工坊协会、建筑公司、餐厅、买手店、香氛等），“Atelier” 一词搜索噪声较大；「A67」与高速公路、手机型号、航海设备等存在撞名。
- 当前策略：**Atelier 67 作主品牌，A67 仅作图形徽记**；「67」与 α6700 / 1967 形成记忆点。备选：**Atelier 670**、**Chambre 67 / 暗房 67**。
- 正式商业化前：在 CNIPA（第 9 / 35 / 42 类等）与目标市场（EUIPO / UKIPO / USPTO）做正式检索与注册；评估与 Sony 型号的指示性使用边界；不要将 Sony / α 作为商标主体。
- **边框与品牌**：不将 Sony / Leica / Hasselblad / Fujifilm 等名称或 Logo 用作边框模板名、产品名、图标或商店截图主体；相机型号仅作为 EXIF 事实文本出现，可随时关闭。67 印章 / Atelier 67 使用前仍建议做商标检索。
- 本文基于公开网络初筛，不构成商标法律意见。

---

## 7. 隐私与数据保护

- **当前原型**：无账号、无云、无分析 SDK、无广告 SDK；照片、EXIF、LUT、自定义配方仅保存在设备本机（localStorage / IndexedDB）。详见 [ARCHITECTURE §8](ARCHITECTURE.md#8-安全与隐私) 与 app 内「隐私与本地处理」。
- **原生权限**：
  - 相册写入（iOS `NSPhotoLibraryAddUsageDescription` / Android MediaStore 自有相册）：仅用户主动导出时触发；
  - **相机（v0.4 / v0.4.1）**：仅在用户主动进入「直出相机」时通过浏览器 `getUserMedia` / Android WebView 运行时授权 / iOS 系统权限请求；用于实时取景与按下快门取帧，`audio: false`，不录像、不后台取景、不上传画面。Android `AndroidManifest.xml` 声明 `CAMERA`（camera / autofocus 均 `required=false`，不影响无相机设备安装），iOS `Info.plist` 提供 `NSCameraUsageDescription` 用途说明；用户拒绝后回退「系统相机拍 / 从相册选一张」，仍可完成直出（相册回退结果 / 元数据按「手机相册 / 来自相册」标注）。**真机**：已在 Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159）验证首次授权、「拒绝且不再询问」→ 错误卡 → 从相册回退仍直出；其它设备待验；
  - **本地照片**：走系统文件选择器（真机为系统 Photo Picker），仅读取用户选中的照片，**不申请存储权限**；本地 / 直拍 / 相册原片与成片仅写入 App 本地 IndexedDB 与图库，导出 / 直出保存时写入系统相册；
  - 本地网络 / 蓝牙（iOS 文案已预留）：真机连接相机时使用，当前演示不触发；
  - 文件选择器：仅读取用户选中的照片 / `.cube`。
- **未来上线**：需准备符合 PIPL（中国）、GDPR（欧盟）、CCPA/CPRA（美国）等的隐私政策；明确数据控制者、处理目的、保留期限、删除 / 导出权利、跨境传输（如有）；商店数据安全表与实际行为一致；如加入云 / 账号 / 支付，须重新评估并更新本文。
- **导出脱敏**：调色、直出、边框导出的 JPEG 均经画布重新编码、不写入 EXIF / GPS；「原片直出」交付文件同样重新编码去除元数据（长边上限 2048）。原片留在图库（直接拍摄保留为「直拍原片」，其中未经裁切 / 镜像的原始本地副本可能保留设备写入的 EXIF；相册回退保留为「相册原片」）；照片默认不离开设备；仅用户主动保存到相册 / 下载 / 分享时文件才离开 App。v0.4.1 修复相册保存重复 `createAlbum` 的日志噪声（先 `getAlbums` 再按需创建），真机保存操作控制台 0 报错。
- **第三方服务**：当前无第三方分析 / 云服务；外部链接仅 Sony 官方页面，点击后受 Sony 隐私政策约束。

---

## 8. 合规与上架提示（非法律意见）

- **中国区 App Store**：需 ICP 备案（特定类型）、软件著作权、隐私政策、App 备案等；Android 渠道需软著 / 隐私合规 / 权限说明。
- **数字内容与支付**：Pro 订阅 / LUT 单包若面向 iOS 用户，应按 App Store IAP 规则；Android 按渠道规则；创作者分成涉及税务与发票。
- **非官方声明**：商店描述与截图不得暗示 Sony 官方或认证；需标注“独立开发，非 Sony 官方应用”；ASO 避免误导性关键词。
- **相机权限与直出声明（v0.4 / v0.4.1 / v0.5）**：商店数据安全表 / 隐私标签须如实声明相机权限用途（仅 App 内直出取景与取帧，不录像、不上传、不后台使用）；首次使用前说明用途，拒绝后可回退系统相机 / 相册；**不得把手机摄像头直出宣传为 Sony 相机取景或机内 Creative Look**；如在本机读取高分辨率直拍白名单摄影 EXIF 仅用于展示 / 记录，不读取 GPS、不上传；**不得宣称全机型支持全部手动参数或固定分辨率**——设备能力、分辨率与浏览器 / WebView 支持范围因机型而异；缺失字段保持未记录、不编造。使用虚拟摄像头生成的截图 / 宣传素材须标注测试画面或替换为真实设备样张。真机验证仅 1 台 Xiaomi 2407FRK8EC（Android 17 / WebView 159），不得据此宣称「全机型已验证」；相册回退必须按「手机相册 / 来自相册」如实标注，无 EXIF 的直接拍摄按「手机相机 / 内置摄像头」标注，带白名单 EXIF 的直拍按实际 EXIF 字段展示并保留缺失占位。
- **固件与安全**：App 内不提供固件升级（v0.3 已移除固件中心 / 演示升级 / 相关指南 / 测试 / 截图）；不得分发 Sony 固件；不得宣传“第三方刷机”；固件更新只引导至 Sony 官方渠道。若未来接入 Command/SDK：须企业授权、只读范围先行的书面确认、不逆向 / 不拆分 / 不绕过保护、**不得要求用户关闭访问认证**、不将 SDK / 命令参考 / 示例打包进仓库或移动端、告知保修影响与出口管制；**不宣称全系 App 内直连**，未验证机型不显示“已连接”。
- **边框与素材**：银色白边 / 暗房黑框 / 胶片齿孔 / 画廊留白 / 参数铭牌 / 即刻相纸、片边码与 67 印章均为 Atelier 67 原创；不使用 Sony / Leica / Hasselblad 等品牌 Logo 或机身素材，不复制 GearFrame / 光影边框等产品的界面、素材或模板；演示参数持续标注；研究信息仅作事实与功能借鉴。
- **广告与肖像**：样片不得用于付费广告 / 商店宣传图，除非替换为已获肖像授权素材并复核街景招牌等第三方权利；app 内推荐位亦不应暗示人物代言。
- **用户内容**：如开放 UGC / 创作者市场，需版权承诺、审核、举报与下架机制；LUT / 配方不得搬运官方或社区付费内容。

---

## 9. 免责声明

本原型按“现状”提供，用于产品验证与内部演示；不保证适销性、特定用途适用性或不侵权。固件升级、相机控制、存储卡操作均存在风险；真机操作请以 Sony 官方文档为准，并自行备份数据。v0.4.1 / v0.5 直出相机使用手机摄像头并依赖系统 / WebView 的相机权限、取景与拍照能力（手动曝光 / 白平衡 / 对焦 / 补光 / 手电筒及输出分辨率因设备与 WebView 实现而异），不同设备表现可能不同；真机验证仅覆盖 1 台 Xiaomi 2407FRK8EC（Android 17 / WebView 159），未评估所有机型成像质量与前置拍摄，其它 OEM / Android 版本 / iOS 未测；其成片为 App 内 LUT 烘焙，不代表 Sony 机内效果。因使用本原型或据此进行的任何真机操作造成的设备、数据或保修损失，由操作者自行承担；正式发布前请完成法务、安全与实机验收。
