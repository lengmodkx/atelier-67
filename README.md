# Atelier 67 · 为 Sony 相机而生的随身暗房

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE) [![GitHub](https://img.shields.io/badge/GitHub-lengmodkx%2Fatelier--67-181717?logo=github)](https://github.com/lengmodkx/atelier-67) [![Android](https://img.shields.io/badge/Android-v0.4.1%20debug-3DDC84?logo=android&logoColor=white)](https://github.com/lengmodkx/atelier-67/releases/tag/v0.4.1)

> 一台 Sony 相机，一间随身暗房。  
> 把这一刻，调成你的颜色。

**Atelier 67** 是一款为 **Sony 全系相机**（α1 / α7 / α9 / α6000 / FX / ZV / RX）打造的随身影像工坊：连接相机、读取刚拍的照片，或**从手机相册导入本地照片、直接用手机拍照直出**；套用 **12 枚原创创意外观**与 LUT，再为照片加上带**相机参数与自定义边框**的印样。它同时提供 **可立即体验的 PWA / Web 原型** 与 **Android / iOS 原生工程（Capacitor）**。

> **当前位置：v0.4.1 「手机直出 + 本地照片」真机验证补丁。** Web/PWA 可运行；**Android Debug APK（v0.4.1，22.35 MB）已在 Android 16 模拟器通过 35/35 项 E2E，并首次在 Xiaomi 真机（Android 17 / API 37 / WebView 159）实测核心流程通过**；其它真机与 iOS 待复核，iOS 工程已生成、未编译。v0.4 新增 **App 内直出相机**（手机摄像头取景 → 选创意外观 → 快门直出并保存）与 **手机本地照片 → 滤镜 / 边框** 全链路；App 内**仍不提供固件升级**；无线连接、相机读取与 Pro 解锁为显式标注的演示，不会访问或写入真实相机。真机边界见 [§6](#6-真机接入边界重要) 与 [全系连接研究](docs/research/sony-multicamera-connectivity.md)。

> **v0.4.1 真机验证补丁（2026-12-28）**：首次通过 USB 连接 Xiaomi 2407FRK8EC（Android 17 / WebView 159）完成真机实测，并修复 3 个真机问题：① **相册回退不再误标「手机摄像头 / 手机相机」**——从相册选片的直出结果 / 元数据 / 图库 / PhotoSheet / 边框改为「手机相册 / 来自相册 / 相册原片 / 相册直出记录 / 相册直出作品」；直接拍摄仍为「手机相机 / 内置摄像头 / 手机直拍 / 直出作品」，两条路径都不读源 EXIF、不编造、不写 EXIF/GPS。② 去掉直出结果页的成功 Toast（避免遮住「给这张直出加边框」主按钮）。③ `saveImageToDevice` 改为先查相册、仅缺失时才创建，消除每次保存的 `Album already exists` 控制台报错（模拟器 bridgeLogs 3→1，真机保存 0 报错）。真机实测详见 [QA §2.11](docs/QA.md#211-v041-真机验证2026-12-28) 与 [v0.4.1 Release Notes](docs/releases/v0.4.1.md)。

> **v0.4 更新（2026-12-28）**：① **直出相机**——全屏手机摄像头实时取景、原片 + 12 枚创意外观、强度 40–100%、快门后真实 33³ LUT + 颗粒 + 暗角烘焙、自动保存相册/下载，并同步保留「直拍原片」与「直出作品」；结果页可加边框 / 再拍 / 继续调整。相机不可用时回退「系统相机拍 / 从相册选一张」，回退后的照片同样直出。② **本地照片 → 滤镜 / 边框**——首页、相机页、图库页与边框工作室都有显式入口；导入后可在 PhotoSheet 一键调色或加边框；边框源条可直接导入手机照片。③ **诚实边界**——取景是**手机摄像头**，不是 Sony 相机取景；直出是 App 内 LUT，不是机内 Creative Look；成片不写 EXIF / GPS，元数据标注「手机相机」。  
> **v0.3 方向调整（2026-12-28）**：① **移除固件升级**——删除固件中心、演示升级、成功页与相关指南 / 测试 / 截图；固件请使用 Sony 官方渠道。② **保留并重做 Wi-Fi / 蓝牙连接与读取相机照片**——演示连接 + 多选导入，真机按机型分层（Creators' App / Imaging Edge Mobile 接力、α6700 PTP/IP + SSH 内测、Camera Remote Command 企业授权）；蓝牙只配对 / 唤醒，不传图。③ **新增「边框工作室」**——参考 GearFrame 的「机身 / 参数排版」与光影边框 App 的「参数水印、留白、自定义」产品思路，原创 6 款模板（银盐白边 / 暗房黑框 / 胶片齿孔 / 画廊留白 / 参数铭牌 / 即刻相纸）+ 相机参数编辑 + 自定义边框与保存预设；不使用任何品牌 Logo 或仿官方边框。④ **从 α6700 扩展到 Sony 全系**——29 款代表机型目录与选择器、按系列筛选、SSH / 官方 App / SDK·Command 能力标注、通用连接设置与真机边界指南。  
> **v0.2 设计基线**：上一轮基于两条设计帖子（[DailyAIObserver 7 站](https://x.com/DailyAIObserver/status/2136290749478326474) / [maxinspo 10 仓库](https://x.com/maxinspo/status/2136057735317733417)）完成了 Cover Story 重构；v0.3 沿用这套暗房 + 暖纸 + 重宋的设计语言，并新增 5-Tab Dock 与边框工作室。设计规范见 **[DESIGN.md](DESIGN.md)**；制作基线与变更控制见 **[docs/BASELINE.md](docs/BASELINE.md)**；历史截图存档：[`docs/screenshots/v0.2.1/`](docs/screenshots/v0.2.1/)（30 张）、[`docs/screenshots/v0.1/`](docs/screenshots/v0.1/)（27 张）。2026-12-28 新增研究：[边框 App 研究](docs/research/frame-apps.md)、[Sony 全系连接研究](docs/research/sony-multicamera-connectivity.md)。

> **GitHub**：[lengmodkx/atelier-67](https://github.com/lengmodkx/atelier-67)（公开仓库；采用 **MIT + NO CLAUDE License（MITNC-1.0）**，详见 [LICENSE](LICENSE) 与 [§11 许可](#11-许可license)）｜ **Android 测试包**：[Release v0.4.1](https://github.com/lengmodkx/atelier-67/releases/tag/v0.4.1)（APK 见 Release 附件；`release/` 不入库）｜ **Release Notes**：[docs/releases/v0.4.1.md](docs/releases/v0.4.1.md)（v0.4.0 为历史）

![Atelier 67 v0.4 桌面展示](docs/screenshots/34-desktop-showcase.png)

---

## 1. 它解决什么

Sony 相机拍完照后，真正麻烦的不是“没有滤镜”，而是：

- **照片散落**：官方 Creators' App / Imaging Edge Mobile 只负责把照片传到手机，调色、加边框、署名、导出发社媒还要在 3–4 个 App 之间来回倒；CA 默认还可能只传 2M。
- **调色与“创意外观”割裂**：机内 Creative Look 只有 10–12 种基础风格；想要胶片感，要么在相机里手调参数，要么在后期软件里从头拉曲线；手机端缺少“既懂相机、又懂后期”的轻量工作台。
- **相机参数与边框两难**：GearFrame 把「机身 / 参数」做成成片排版，光影边框提供了参数水印、留白、自定义与批量；但多数工具使用品牌 Logo 或机身素材，存在商标与“仿官方”风险，也缺少与调色、LUT、图库的连贯工作流。
- **“全系”承诺不可兑现**：Sony 不同年代机型的传输协议差异巨大（CA / IEM / 旧 Camera Remote API / PTP/IP / 强制 SSH / SDK·Command），任何“全系直连”的承诺都需要按机型与授权分层。

**Atelier 67 的选择**：

1. **照片优先的暗房工作流**：读入照片 → 创意外观 / LUT → 微调 / 对比 → 导出 → 边框印样；全部本地完成。
2. **手机也能拍、也能导入**：没有带相机时，直接从手机相册选片；想当场出片，就用 App 内「直出相机」——手机取景、选一枚创意外观、快门直出，原片与成片都进图库，成片自动保存到相册。取景是手机摄像头，不冒充 Sony 相机。
3. **从 α6700 到 Sony 全系**：29 款代表机型的目录、选择器与能力矩阵；不假装“全系直连”，把四档能力（今天可做 / 演示与内测 / 待授权 / 不做）写进产品。
4. **不做固件升级**：App 内不提供、不引导刷固件；固件只走 Sony 官方 Creators' App 或 SD 卡方式。
5. **原创、诚实的边框**：6 款原创模板 + 自定义留白 / 纸张 / 参数 / 印章 / 署名 + 保存为「我的边框」；相机参数来自原片 EXIF 或演示样片并明确标注，缺失不造数。

---

## 2. 一眼看懂：已实现 / 演示 / 规划

| 能力 | 本版本内容 | 状态 |
| --- | --- | --- |
| **App 内「直出相机」**（v0.4 新） | 手机摄像头全屏取景（前后摄像头可切）；原片 + 12 枚创意外观；强度 40–100%；快门后用真实 33³ LUT + 颗粒 + 暗角烘焙；自动保存到相册 / 下载；同时保留「直拍原片」与「直出作品」；结果页加边框 / 再拍 / 继续调整；相机不可用回退系统相机 / 相册（v0.4.1：回退按来源标注「手机相机」或「手机相册」，不混淆） | **真实运行**（手机摄像头取景，非 Sony 相机取景；成片不写 EXIF / GPS；v0.4.1 已 Xiaomi Android 17 真机验证） |
| **手机本地照片 → 滤镜 / 边框**（v0.4 强化） | 首页 / 相机页 / 图库页 / 边框源条四类入口；导入 JPEG / PNG / WebP / AVIF + EXIF；PhotoSheet 一键「开始调色」或「加边框」；边框页可直接导入并选中本地照片；本地 / 直拍原片按原图导出边框 | **真实运行**（本机读取与处理，无存储权限） |
| **Sony 全系机型** | 29 款代表机型（α1 II / α1 / α9 III / α7R VI / α7R V / α7 V / α7 IV / α7S III / α7C II / α7CR / α7C / α7 III / α7R IV / α9 II / α6700 / α6600 / α6400 / α6100 / ZV-E10 II / ZV-E10 / ZV-E1 / ZV-1 II / ZV-1 / FX3 / FX30 / FX2 / RX100 VII / RX10 V / RX1R III）；按系列筛选、搜索、切换「我的相机」；能力标注（官方 App、Creative Look、SSH、SDK / Command） | **机型库 / 切换 / 演示设备真实可用**；真实直连按机型分层，见 §6 |
| **Wi-Fi / 蓝牙 / USB-C 连接** | 连接中心：演示连接 / 断开、相机端步骤、SSID / IP / PTP-IP、蓝牙角色（配对 / 唤醒 / 切 Wi-Fi，不传图）、USB-C 备用通道；强制 SSH 机型提示（不得要求关闭访问认证） | **连接状态机与指南已实现**；真实网络 / USB 会话为 P1（当前为演示，不访问真实相机） |
| **读取相机照片** | 演示相机胶卷（14 张样片）多选读取 → 导入「我的图库」；本地导入（JPEG / PNG / WebP / AVIF + EXIF）；读卡器 / 相册 / 文件导入为真实路径 | **导入流程真实可用**；相机内直读为演示；官方接力路径（CA / IEM）见 §6 |
| **创意外观（12 枚原创胶片配方）** | 金阳 / 海雾 / 暖房 / 夜航 / 银盐 / 青岚 / 绯红 / 蜜桃 / 暗房 / 白昼 / 暮行 / 素瓷；故事、色板、机内 Creative Look 参考、App LUT 参数；分类、搜索、精选、保存自定义外观 | **真实运行** |
| **LUT 市场与 SD 卡包** | 4 组 18 枚真实 33³ `.cube`；下载 / 导入 / 套用；Pro 体验解锁；SD 卡 ZIP（`/Private/Sony/PRO/LUT`），仅适用于支持用户 LUT 机型的 S-Log3 视频 | **真实运行**（LUT 市场为演示内容） |
| **边框工作室（Frame Studio）** | 6 款原创模板：银盐白边 / 暗房黑框 / 胶片齿孔 / 画廊留白 / 参数铭牌 / 即刻相纸；相机参数 8 项（相机、镜头、焦距、光圈、快门、ISO、日期、地点）可编辑 / 开关；定义边框（外边距、底部留白、圆角、5 种纸张、文字色、对齐、标题字号、参数排版、胶片齿孔、67 印章、纸纹）；保存 / 套用 / 删除「我的边框」；JPEG / PNG，最长边 2000px；导出到相册 / 下载 / 分享 | **真实运行**（Canvas 渲染；参数来自 EXIF / 演示样片 / 手动） |
| **编辑与导出** | 实时对比分屏、按住看原图、强度、微调（曝光 / 对比 / 高光 / 阴影 / 色温 / 褪色 / 颗粒 / 暗角）、换图、保存外观、`.cube`、JPEG（原始≤4096 / 2048 / 1080）、作品回存 / 再编辑、级联删除、分享 | **真实运行** |
| **图库与作品** | 相机照片 / 我的图库；照片与已调色作品；PhotoSheet 拍摄参数、加边框、继续调整、导出原图 / 分享、移除；本地持久化（IndexedDB + localStorage） | **真实运行** |
| **支持 Android 与苹果** | PWA 可安装离线；Capacitor 8 Android / iOS 工程；**Android Debug APK v0.4.1**（versionCode 6 / 22.35 MB）已在 Android 16 模拟器 **35/35 项 E2E** 通过，并在 **Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159）真机**完成直出相机、权限、相册、本地照片、边框与分享实测 | PWA 已验证；Android 模拟器 + **1 台真机**已验证；其它真机 / iOS 待复核；均未上架 |
| **不做：App 内固件升级** | 已移除固件中心 / 演示升级 / 成功页 / 固件指南 / 相关测试与截图；UI、文档与法务均明确「固件请使用 Sony 官方渠道」 | **已移除**（v0.3.0） |
| **安全与信任** | 本地处理、免注册、不上传；不刷机、不写相机内部存储、不要求关闭访问认证；演示显式标注；隐私 / 版权 / 验收清单内置 | **已实现** |

---

## 3. 界面与体验

### 3.1 五个核心入口（v0.3 新 5-Tab Dock）

| 首页 · 照片封面 | 首页 · 相机 Ledger |
| --- | --- |
| ![首页](docs/screenshots/01-home.png) | ![相机 Ledger](docs/screenshots/02-home-ledger.png) |
| 62vh 全出血封面、重宋主张、一个主 CTA；下方是相机规格卡、边框工作室入口、创意外观 Contact Strip、LUT 波段与最近作品 | 当前 Sony 相机、连接状态、电量 / 空间、读取照片 / 相机与连接、切换机型入口 |

| 首页 · 边框工作室入口 | 外观 · 12 枚创意外观 |
| --- | --- |
| ![边框入口](docs/screenshots/03-home-frame-band.png) | ![创意外观](docs/screenshots/05-color-looks.png) |
| 一张真实的「印样」：暖纸留白、重宋标题、相机参数与 67 印章；点按进入边框工作室 | 下划线 Tabs（创意外观 / LUT 市场 / 我的）、文字分类、精选大图、无角标卡片 |

| 边框工作室 · 银盐白边 | 边框工作室 · 参数铭牌 |
| --- | --- |
| ![边框工作室](docs/screenshots/26-frame-studio.png) | ![参数铭牌](docs/screenshots/27-frame-spec.png) |
| 暗房预览台 + 6 款模板 + 定义边框 + 相机参数 + 文案 + 我的边框；顶部与底部都可导出 | 相机、镜头、日期与四格曝光参数；可改参数、切换排版、加标题与署名 |

| 边框工作室 · 胶片齿孔 | 边框工作室 · 画廊留白 |
| --- | --- |
| ![胶片齿孔](docs/screenshots/28-frame-film.png) | ![画廊留白](docs/screenshots/29-frame-gallery.png) |
| 原创齿孔、片边码（ATELIER 67 · 35MM · 200 / 12A）与相机参数；可关齿孔、换纸张与文字色 | 宽边装裱、居中标题、署名、细线与参数；像展览墙上的作品标签 |

| 直出相机 · 实时取景（v0.4 新） | 直出相机 · 成片 |
| --- | --- |
| ![直出相机](docs/screenshots/37-capture-live.png) | ![直出成片](docs/screenshots/38-capture-result.png) |
| 手机摄像头全屏取景、原片 + 12 枚创意外观、强度、前后摄切换；明确标注「非 Sony 相机取景」「快门后直出」 | 「夜航」直出：成片已烘焙（LUT + 颗粒 + 暗角）、自动保存相册 / 下载，同时保留直拍原片；可加边框、再拍、继续调整 |

| 直出 → 边框工作室 | 本地照片 · 调色 / 加边框入口 |
| --- | --- |
| ![直出加边框](docs/screenshots/39-capture-to-frame.png) | ![本地照片](docs/screenshots/40-local-photosheet.png) |
| 结果页一键「给这张直出加边框」：进入边框工作室并选中「直出 · 夜航」作品，直接调相机参数与导出 | 本地导入显示「本地导入 · 原片」；PhotoSheet 可一键开始调色，或进入边框工作室；EXIF 读取自原文件 |

| 相机页 · 手机直出与本地照片 | 相机不可用 · 回退 |
| --- | --- |
| ![手机入口](docs/screenshots/41-camera-mobile.png) | ![相机回退](docs/screenshots/42-capture-error.png) |
| 相机页新增两张入口卡：直出相机 / 从手机相册导入；与相机连接、读取功能并列 | 权限拒绝或取景不可用时给出清晰说明，可回退「用系统相机拍 / 从相册选一张」，仍按所选外观直出 |

| 相机 · Sony 全系 | 选择机型（29 款） |
| --- | --- |
| ![相机](docs/screenshots/20-camera-top.png) | ![机型选择器](docs/screenshots/23-camera-picker.png) |
| H1「Sony 全系，都在掌控中。」；演示设备、读取照片、连接方式、全系支持与真机边界；**无固件入口** | 搜索、系列筛选（全画幅 / APS-C / 电影机 / Vlog / 黑卡）、官方 App / Creative Look / SSH 必需 / SDK·Command 标注 |

| 我的相机 · α7 V | 真机边界指南 |
| --- | --- |
| ![α7 V](docs/screenshots/24-camera-a7v.png) | ![真机边界](docs/screenshots/25-realdevice-guide.png) |
| 切换机型后 hero、SSID、蓝牙名、电量 / 存储、读片方式与能力提示同步更新 | 四档能力（可做 / 演示与内测 / 待授权 / 不做）、机型分组、CA / IEM 注意事项、强制 SSH 与授权路径 |

| 调色台 · 金阳 | 导出完成 |
| --- | --- |
| ![调色台](docs/screenshots/08-editor.png) | ![导出完成](docs/screenshots/12-export-done.png) |
| 暗房沉浸式系统栏、对比 / 换图、强度、微调、保存外观、`.cube`、导出到手机 | 已导出到下载目录 / 已存入我的图库；可「在图库中查看」或「给这件作品加边框」 |

| 桌面 · Cover Story | 桌面 · 夜航 → 调色台 |
| --- | --- |
| ![桌面展示](docs/screenshots/34-desktop-showcase.png) | ![桌面编辑](docs/screenshots/35-desktop-editor.png) |
| 封面照片 + 6 格创意外观胶片条 + 真实可点的手机；顶栏：创意外观 / LUT 市场 / 调色台 / 边框工作室 / 真机边界 | 点按封面 / 胶片条后把当前创意外观带入调色台，与右侧 App 同步 |

更多截图（共 **42 张** Web + **29 张** Android 模拟器 + **4 张真机证据**）位于 [`docs/screenshots/`](docs/screenshots/)、[`docs/screenshots/android/`](docs/screenshots/android/) 与 [`docs/screenshots/android-real/`](docs/screenshots/android-real/)；v0.2.1 的 30 张与 v0.1 的 27 张基线分别存档在 [`docs/screenshots/v0.2.1/`](docs/screenshots/v0.2.1/)、[`docs/screenshots/v0.1/`](docs/screenshots/v0.1/)，Android v0.2.1 在 [`docs/screenshots/android-v0.2.1/`](docs/screenshots/android-v0.2.1/)。v0.3.0 的 36 张 Web 截图可在 git tag `v0.3.0` 查看。Web 直出截图使用虚拟摄像头（ffmpeg Y4M，海岸样片）拍摄，仅作界面与流程演示，不是真实手机摄像头样张；Android 模拟器取景的真实证据是 [`25-capture-live-native.png`](docs/screenshots/android/25-capture-live-native.png)（CDP 截图抓不到 WebView 的 `<video>` 层，所以同名的 `-cdp` 图取景区为黑，属截图限制）。真机证据（Xiaomi Android 17）：[`01-album-fallback-result.png`](docs/screenshots/android-real/01-album-fallback-result.png)、[`02-local-photosheet.png`](docs/screenshots/android-real/02-local-photosheet.png)、[`03-permission-denied.png`](docs/screenshots/android-real/03-permission-denied.png)、[`04-album-raw-sheet.png`](docs/screenshots/android-real/04-album-raw-sheet.png)——均为去隐私内容（相册回退使用 Unsplash 样片；不含真实摄像头取景或个人照片）。

### 3.2 设计语言

- **暗房封面 × 暖纸印样**：Showcase、Home 封面、Camera 黑卡、LUT 波段、调色台与边框预览台是暗房黑 + 安全灯橙；图库、外观阅读、边框设置、设置回到暖纸。走进暗房、回到印样桌。
- **四种字体，四种工作**：Poster = Noto Serif SC 700–800；Editorial = Instrument Serif（品牌字标、大数字、期号、封面编号）；UI = Instrument Sans + Noto Sans SC；Mono = DM Mono（EXIF、地址、日期、文件名、配方英文代号、片边码）。
- **一屏一记忆点**：首页是照片封面；外观是重宋标题 + 精选大图；边框是暗房预览台上的印样；相机是黑卡 + 相机线稿；调色台是照片。红色只做行动、印章、数字与激活线。
- **边框工作室的视觉**：纸张、留白、重宋标题、Mono 参数与 67 印章；预览台是暗房，参数区是印样桌；6 款模板各有不同的排版语法（编辑、画廊、铭牌、齿孔、相纸），而不是同一模板换色。
- **5-Tab Dock**：首页 / 外观 / 边框 / 图库 / 相机；保留浮动黑色胶囊，作为唯一的大胶囊例外。
- **直出相机的暗房语法（v0.4）**：全屏取景 + 底部外观胶片条（48px 方形缩略图，选中朱红环）+ 72px 奶油快门 + 左右「相册 / 系统相机」；结果页回到暗房黑 + 暖纸大 CTA；Home 用「暗卡直出 / 暖纸本地」双卡区分两种入口；所有取景页持续标注「手机摄像头 · 非 Sony 相机取景」。
- **可读性与可达性**：纸底次要文字 ≈5.3:1；暗底说明 ≥0.68；输入 16px；Sheet 焦点陷阱 / Esc / 焦点恢复；IME Enter 守卫；对比手柄 44px + 键盘；hover 门控；reduced-motion 保留轻淡入。边框页全控件 ≥32–42px 触控高度，画布预览与导出 WYSIWYG。
- **动效**：封面 900ms reveal、Sheet 420ms drawer、按钮 110–160ms、边框预览 280ms 淡入；无滚动劫持 / 3D / 光标跟随 / 自动轮播。

完整规范（tokens、版式、边框设计、CTA 表、参考取舍、Pre-Flight 自检）见 **[DESIGN.md](DESIGN.md)**；研究笔记见 [边框 App 研究](docs/research/frame-apps.md)、[Sony 全系连接研究](docs/research/sony-multicamera-connectivity.md)、[design-repos](docs/research/design-repos.md)、[design-galleries](docs/research/design-galleries.md) 与 18 张参考站截图 [`docs/research/refs/`](docs/research/refs/)。

### 3.3 内容资产

- **12 枚原创创意外观**：金阳 Sol 200、海雾 Mist 67、暖房 Amber Room、夜航 Night Flight、银盐 Silver 400、青岚 Cyan Ridge、绯红 Vermilion、蜜桃 Peach Soda、暗房 Darkroom、白昼 Daylight 67、暮行 Dusk Line、素瓷 Porcelain。每枚含故事、色板、3–4 张样片、App LUT 参数与机内 Creative Look 参考参数（支持机型与菜单因机型而异）。
- **4 组 18 枚 LUT**：夜行城市、人像柔光、远山与海、大师胶片（Pro 体验包）。全部为真实 33³ `.cube`，可下载、导入、导出、打包 SD 卡。
- **29 款 Sony 机型**：覆盖全画幅 / APS-C / 电影机 / Vlog / 黑卡；能力字段来自 [全系连接研究](docs/research/sony-multicamera-connectivity.md)（2026-12-28 核实）。
- **6 款原创边框模板**：银盐白边、暗房黑框、胶片齿孔、画廊留白、参数铭牌、即刻相纸；片边码、67 印章与版式均为 Atelier 67 原创。
- **14 张 Unsplash 样片**：覆盖暖调人像、雨夜霓虹、山海公路、咖啡馆、建筑、花卉、城市黄昏与黑白；每张保留摄影师与来源链接（见 [docs/research/asset-attribution.md](docs/research/asset-attribution.md)）。样片的相机 / 镜头 / 拍摄参数为**演示数据**（v0.3 起覆盖 α7 IV、α7R V、α7C II、α9 III、α6700 等），界面标注为「演示样片参数」，非原图 EXIF。
- **原创声明**：创意外观、LUT、作者名、故事与边框模板均为演示原创设定；不使用胶片品牌商标、Sony / Leica / Hasselblad 等品牌 Logo 或机身素材，不搬运官方或社区付费配方。

---

## 4. 快速开始

环境：**Node.js ≥ 22**（开发时使用 v22.20）、npm ≥ 10。iOS 构建需 macOS + Xcode；Android 构建需 Android Studio / JDK 21。

```bash
npm install
npm run dev          # http://127.0.0.1:5173
npm run build        # tsc --noEmit && vite build
npm run preview      # http://127.0.0.1:4173
npm run typecheck
```

> **如果你之前打开过旧版 / 安装过旧 PWA**：旧版会留在浏览器 Service Worker 缓存里，可能仍显示旧界面。请先确认新版标志：**Showcase 右上角显示「可交互原型 · v0.4.1」、首页封面下有「直出相机 / 本地照片」双卡、底部是 5 个 Tab（首页 / 外观 / 边框 / 图库 / 相机）、相机页有「手机直出与本地照片」区块、设置里显示 `v0.4.1 DEMO`**。更早的 v0.2.1 是 4 个 Tab 且含「固件中心」，**千万不要再把 v0.2.1 当作当前版本**。  
> 解决：硬刷新两次（`Ctrl+Shift+R` / `Cmd+Shift+R`），或在浏览器 DevTools → Application → Service Workers 点 **Unregister** + **Clear site data** 后重开；也可直接打开本机新端口 **[http://127.0.0.1:4174/](http://127.0.0.1:4174/)**（全新 origin，无旧缓存）。v0.3.0 起已加入新 Service Worker 接管后自动刷新一次；已安装的旧 PWA 建议关闭所有窗口后重开或重新安装。  
> **APK**：旧版 **v0.2.1** 仍含固件升级（[Release v0.2.1](https://github.com/lengmodkx/atelier-67/releases/tag/v0.2.1) 已标记为历史）；**v0.3.0** 已移除固件；请安装 **[v0.4.1](https://github.com/lengmodkx/atelier-67/releases/tag/v0.4.1)**（v0.4 直出相机 + 本地照片，v0.4.1 真机验证修复）。App 内「设置 → 关于」显示 `v0.4.1 DEMO`、Camera 页 `DEMO BUILD 0.4.1` 即新版。  
> **相机权限**：首次进入「直出相机」时，浏览器 / Android 会请求相机权限；拒绝后仍可用「系统相机拍 / 从相册选一张」完成直出。`npm run dev` 在 `http://127.0.0.1:5173` 可用本机摄像头；`http://127.0.0.1:4173` 预览同样可用（如浏览器未记住授权，请点地址栏权限图标允许）。

### 原生工程（Capacitor 8）

```bash
npx cap sync           # 将最新 dist 同步到 android/ 与 ios/
npx cap open android   # 需安装 Android Studio
npx cap open ios       # 仅 macOS + Xcode
```

**已构建的 Android 调试包（v0.4.1）**：[GitHub Release 下载](https://github.com/lengmodkx/atelier-67/releases/download/v0.4.1/Atelier67-v0.4.1-debug.apk)（22.35 MB，minSdk 24 / targetSdk 36，debug 签名，**仅供测试，不可上架**；也保存在本机 `release/Atelier67-v0.4.1-debug.apk`，`release/` 不入库）。

SHA-256：`ad8872b7d9f55e35e0226054a24513d3d7f8535178e3120d50e98b0fcf2a2d2a`（本机 debug 构建，不随 git 提交；重新构建会因签名时间戳变化）。

```bash
# 下载 Release 附件后
adb install -r Atelier67-v0.4.1-debug.apk
```

本机复现（Windows，JDK 21 + Android SDK 36）：安装 Android command-line tools 到 `D:\develop\android-sdk` 后，运行 `powershell -ExecutionPolicy Bypass -File scripts/build-android.ps1`；或 `cd android && .\gradlew.bat assembleDebug`。`android/local.properties` 指向本机 SDK、已 gitignore。

**Android 模拟器验收（已执行）**：AVD `atelier67_api36`（Pixel 7 / Android 16 / API 36 / Google APIs / WebView 133 / 4 GB RAM / swiftshader / 后置虚拟摄像头），用 `adb` + raw CDP（`scripts/android-cdp.mjs`）驱动，**35/35 项断言通过**。在保留 v0.3 的 21 项断言（调色 / 对比 / 微调、导出到相册、MediaStore、系统分享与取消、图库回看、相机照片选择、**无固件中心**、**Sony 全系选择器切到 α7 V**、**边框工作室参数铭牌导出到相册**、真机边界指南与硬件返回键、控制台错误断言）基础上，新增 **14 项 v0.4 断言**：`pm grant CAMERA`、直出取景（1200×1600 / 13 外观 / 非 Sony 取景标签）、快门直出「夜航」（1200×1600 / 已保存到相册 · Atelier 67）、直出 JPEG 从原生相册拉回（334,198 bytes，实际文件见 [27-capture-export-file.jpg](docs/screenshots/android/27-capture-export-file.jpg)）、MediaStore 索引、直出 → 边框自动选中、边框导出使用直出作品（`直出·夜航_Atelier67_参数铭牌.jpg`）、图库 raw + 直出双记录、PhotoSheet 直出标识、Android Photo Picker 打开并导入本地照片、数字文件名回退为友好标题（`本地照片 · 12.28 12:58` / `Atelier67_Local_20261228_1258.jpg`）、本地照片 PhotoSheet「开始调色 + 加边框」、本地照片带入边框工作室。详细结果与边界见 [docs/QA.md §2.10](docs/QA.md#210-v04-手机直出与本地照片验收2026-12-28)。复跑：`powershell -ExecutionPolicy Bypass -File scripts/run-android-test.ps1`（需先启动 AVD；命令见 QA §2.10）。

**真机验收（首次，已执行）**：通过 USB 连接 **Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159 / HyperOS；CSS 375×834 @ DPR 3.25 / 1220×2712）**，先装 v0.4.0 再覆盖 v0.4.1（数据保留），用 `adb` + raw CDP + 原生输入完成实测：Android 17 首次相机权限弹窗（「仅在使用中允许 / 本次使用允许 / 拒绝且不再询问」）与拒绝回退、真实 Camera2 后置/前置取景（1200×1600；后置→前置镜像→后置）、夜航直出（731ms / 396,747 bytes / 相册 + MediaStore）、直出 → 参数铭牌（1281×2000 / 4.4s）、HyperOS 系统 Photo Picker 导入样片 → PhotoSheet → 调色导出（1.87s）→ 银盐白边（1242×2000 / 4.7s）、硬件返回键、系统分享与取消、v0.4.1 相册回退标签修复与「保存 0 控制台报错」均验证通过；0 崩溃。**边界**：仅此 1 台真机；测试时后置摄像头被遮/对暗处（画面极暗），验证了管线而非成像质量；前置未拍；其它 OEM / Android 版本 / iOS 未测。详见 [QA §2.11](docs/QA.md#211-v041-真机验证2026-12-28)。

- 应用 ID：`studio.atelier67.app`；应用名：`Atelier 67`。
- 原生图标与启动屏已由 `@capacitor/assets` 从 `resources/` 生成；Android 声明 `INTERNET`、`VIBRATE` 与 **`CAMERA`**（仅直出相机取景时运行时请求；camera / autofocus 均为 `required=false`，不影响无相机设备安装）；`allowBackup=false`、竖屏、largeHeap 与 cleartext 已设置；iOS `Info.plist` 已写入相册（add-only）、**相机（`NSCameraUsageDescription`）**、本地网络与蓝牙用途文案（本地网络 / 蓝牙为 P1 预留，当前不会触发权限弹窗）。
- **注意**：Android Debug APK（v0.4.1）已在本机构建，**在 Android 16 模拟器跑通 35 项 E2E，并在 Xiaomi Android 17 真机完成核心流程实测**；其它真实手机矩阵与 iOS 仍待复核（iOS 工程尚未编译）。请按 [docs/QA.md](docs/QA.md) §4 / §6 的实机清单继续复核后再发布。App 内**不提供固件升级**；固件请使用 Sony 官方渠道。

### 推荐演示路线（约 4 分钟）

1. **首页**：封面「金阳」→ 点「开始调色」→ 进入调色台；或直接点封面下「直出相机」/ 右上「直出拍照」。
2. **直出相机**：选一枚外观（如「夜航」）→ 调强度 → 快门 → 看成片自动保存；点「给这张直出加边框」或「继续调整」。
3. **本地照片**：首页「本地照片」或图库「从手机相册导入」→ 选一张 JPG → 我的图库 → 点开 → 「开始调色」或「给这张照片加边框」。
4. **边框工作室**：顶部「导入」可直接选手机照片 → 切换「参数铭牌 / 胶片齿孔 / 画廊留白」→ 改相机为 `Sony α7R V`、改标题 → 调留白 / 纸张 / 印章 → 保存为「我的边框」→ 导出 JPEG / PNG。
5. **外观**：切到「创意外观」看 12 枚外观，打开「金阳」详情看机内 Creative Look 参考（支持机型）；切到 LUT 市场下载 / 打包 SD 卡。
6. **相机**：看「Sony 全系，都在掌控中。」→「手机直出与本地照片」两张入口卡 →「更换相机」搜索 `α7 V` 或筛「电影机」→ 切到 α7 V / FX30，观察 SSH 必需 / 官方 App / Creative Look 提示 → 打开「真机边界」看四档能力与机型分组。
7. **图库**：相机照片多选读取（演示）→ 导入完成；或右上角本地导入一张手机照片 → PhotoSheet 拍摄参数 / 加边框 / 导出原图。

---

## 5. 技术架构（速览）

![系统架构](docs/assets/architecture.png)

- **前端**：React 19 + TypeScript 5.9 + Vite 7；Zustand（持久化 + UI store，persist v2 迁移旧版 device / 清理 firmware）；轻量状态机路由；PWA 由 `vite-plugin-pwa` 生成离线缓存。
- **色彩引擎**（`src/engine/`）：纯 TypeScript / 无服务端依赖。`color.ts`（3D LUT：曝光、白平衡、矩阵、对比、高光 / 阴影、褪色、曲线、饱和 / 自然饱和度、分离色调）；`cube.ts`（`.cube` 解析 / 采样 / 序列化）；`cpu.ts`（三线性 LUT + 强度 + 颗粒 + 暗角）；`render.ts`（解码、缩放、分块异步渲染、JPEG）；`lookPreview.ts`（预览缓存 / 队列）。
- **直出相机**（`src/screens/CaptureScreen.tsx` + `src/styles/capture.css`）：`getUserMedia` 手机摄像头取景（后置 / 前置切换）→ `<video>` → 快门时 Canvas 取帧（JPEG 0.95）→ 选中创意外观时走同一 `renderPhotoToBlob` 管线（33³ LUT + 颗粒 + 暗角，最长边 2048 / JPEG 0.92）→ 原片与直出作品双写入 IndexedDB + 图库 → `saveImageToDevice` 自动存相册 / 下载。相机不可用或拒绝权限时回退 `<input type=file capture>` 或相册选择，回退文件同样直出；**v0.4.1 起记录来源**：实时/系统相机 → `手机相机 / 内置摄像头 / 直拍原片 / 手机直拍`，相册回退 → `手机相册 / 来自相册 / 相册原片 / 相册直出`（不读源 EXIF、不编造参数）。`saveImageToDevice` 先 `getAlbums()`、仅相册缺失时才 `createAlbum()`，避免重复创建的原生拒绝日志。无额外原生插件，Android 走 Capacitor `BridgeWebChromeClient.onPermissionRequest` 的 CAMERA 运行时授权。
- **边框引擎**（`src/engine/frame.ts` + `src/data/frames.ts`）：纯 Canvas 2D 渲染；6 款模板 + 自定义配置；统一 `computeFrameLayout`（最长边精确 2000px 导出 / 1080 预览）；WYSIWYG；字体、纸张、留白、圆角、齿孔、印章、标题 / 参数 / 署名排版；`renderFrameToBlob` 输出 JPEG（0.92）/ PNG。
- **机型与连接**（`src/data/sonyCameras.ts`、`cameraNames.ts`、`bridge.ts`）：29 款 Sony 机型目录、系列 / 能力 / 演示设备、EXIF 型号友好名；连接状态机为本地演示（Wi-Fi / BLE / USB-C），真机适配器按四档分层设计；**无固件模块**（v0.3 已删除 `FirmwareScreen` / `data/firmware.ts` / `firmware.css`）。
- **数据**：localStorage 保存设备状态 / 图库索引 / LUT 元数据 / 自定义外观 / 自定义边框；IndexedDB 保存本地原片、手机直拍原片、直出 / 调色预览图、`.cube` 文本；所有照片与边框处理在本机完成。直拍原片（`source: 'capture'`）与直出作品（`EditSnapshot.direct`）通过 `sourceRef` 关联，删除原片级联移除直出 / 调色作品。
- **原生壳**：Capacitor 8 + `@capacitor-community/media`（保存相册）、`@capacitor/share`、`@capacitor/filesystem`、`@capacitor/haptics`、`@capacitor/status-bar`、`@capacitor/splash-screen`、`@capacitor/app`；`AppChromePlugin` 处理 Android 15+ 窗口底色（暗色调色台系统栏）；SystemBars `native` 模式；保存相册失败回退系统分享。
- **真机适配器（规划）**：按 [全系连接研究](docs/research/sony-multicamera-connectivity.md) 分层——官方 CA / IEM 接力 + 系统分享目标；Android α6700 的 PTP/IP + SSH（含主机指纹与凭据安全存储）实验性内测；Sony Camera Remote Command 只读照片导入授权；SDK 桌面伴随。详见 [docs/FEASIBILITY.md](docs/FEASIBILITY.md) 与 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。
- **构建**：`tsc --noEmit && vite build`；v0.4.1 主 JS 637.58 KB（gzip 205.31 KB），CSS 197.89 KB（gzip 34.70 KB）；PWA 预缓存 85 项 / 9,570.02 KiB；无运行时 CDN 依赖。

---

## 6. 真机接入边界（重要）

这一节是整个项目最重要的诚实声明。完整证据、机型矩阵与 48 条来源见 [docs/research/sony-multicamera-connectivity.md](docs/research/sony-multicamera-connectivity.md) 与 [docs/FEASIBILITY.md](docs/FEASIBILITY.md)。**本 App 不提供固件升级**，详见 §6.4。

### 6.1 今天就能真实使用（无需 Sony 授权，全系通用）

| 路径 | 说明 |
| --- | --- |
| **读卡器 / 文件 / 相册导入** | 把相机 SD 卡里的 JPG 拷到手机，或从系统相册 / 文件选择器导入；支持 EXIF 读取（相机、镜头、光圈、快门、ISO、焦距、时间）。对**所有 Sony 机型**成立。 |
| **官方 App 接力** | **Creators' App（CA，约 22 款新机）**：相机 → CA →（共享到本 App / `CA_IMAGES` / 系统相册）→ 本 App「导入本地照片」。**Imaging Edge Mobile（IEM，老机）**：相机 → IEM → 系统相册 → 本 App。两者均无第三方 API，只能用户接力；**CA 默认只传 2M / Proxy**，须在 CA 与相机都设为「原始」；IEM 只传 JPEG（RAW 被转码）；CA 与 IEM 互斥。 |
| **创意外观 / LUT / 边框 / 导出** | 全部本机真实执行：12 枚创意外观、4 组 18 枚 LUT、真实 `.cube`、自定义外观、6 款边框 + 自定义 + 我的边框、JPEG / PNG 导出、保存相册 / 分享、作品回存 / 再编辑 / 级联删除、SD 卡 ZIP、PWA 离线。 |
| **手机直出相机（v0.4）** | 用手机摄像头取景，选原片或 12 枚创意外观，快门后在 App 内真实烘焙（33³ LUT + 颗粒 + 暗角）并保存到相册；同时保留直拍原片与直出作品，可继续调色或加边框。**不是 Sony 相机实时取景 / 遥控拍摄**，也不是机内 Creative Look。 |
| **本地照片 → 滤镜 / 边框（v0.4）** | 从手机相册选择 JPG / PNG / WebP / AVIF（EXIF 本机读取）→ 我的图库 → 套用创意外观、微调、加相机参数边框，最长边 2000px 导出；也可在边框源条直接导入。 |
| **SD 卡 LUT（仅支持机型）** | 本 App 生成的 ZIP 解压到 SD 卡根目录即 `/Private/Sony/PRO/LUT`，在支持用户 LUT 的机型中注册为 User1–User16；**仅 S-Log3 视频**，照片不支持机内 LUT，且并非所有机型都有该功能。 |
| **只读版本提示** | 机型兼容性参考可显示相机固件版本；**App 不提供、不引导任何固件写入**。 |

### 6.2 无线直连：按机型分层（当前为演示 / 受控内测方向）

| 层级 | 代表机型 | 官方照片通道 | 第三方直连现实 |
| --- | --- | --- | --- |
| **A · 强制 SSH 新机** | α7 V、α7R VI、RX10 V | CA | 访问认证无 Off，PTP/IP 必须经 SSH 隧道；α7 V 有第三方 Mac 实证；RX10 V 未列入 SDK / Command 2.02。**不得要求用户关闭认证**；优先 CA 接力 / 读卡器。 |
| **B · CA 主力** | α6700、α7C II / CR、ZV-E1、ZV-E10 II、ZV-1 II、α7R V、α7 IV、α7S III、α1 / α1 II、α9 III、RX1R III、FX3 / FX30 / FX2 | CA | α6700 最完整（Android 社区项目：Wi-Fi / USB OTG 读卡、SSH、BLE）；A7R V / A7 V / ZV-E10 有零散实证；其余未逐机验证。iOS 暂无已交付的 α6700 读卡方案。 |
| **C · IEM 过渡** | α7C、α7 III、α7R IV、α9 II、ZV-E10、ZV-1、α6400 / α6600 / α6100、RX100 VII | IEM | 旧 Camera Remote API 已于 2020-12 停止支持，仅老机存量 PoC；IEM 只得到 JPEG；更现实的是 IEM 接力或 Command 授权。 |
| **D · ≤2018 旧机** | α7 II / R II / S II、α6300、RX100 IV / V 等 | IEM | 旧 API 残余，不纳入直连承诺；仅接力 / 读卡器。 |

- **SDK / Command**：Camera Remote SDK 2.02 仅 Windows / macOS / Linux、仅企业、许可限「on your PC」，不能嵌入手机；**Camera Remote Command 2.02** 仅企业、覆盖约 50 款（含 α6400 / α6600 / RX100 VII），是唯一可能覆盖手机与老机的官方路径，但 RX10 V / FX5 未列入，且 2027 年起 PTP2 有失效风险；2026 年无移动端 SDK 或公开 API。
- **我们的最小路径**：企业主体经 Sony 中国「相机遥控工具包」申请 Command，范围限定「只读照片导入」；先做 Android α6700 的 PTP/IP + SSH 实验性内测，再以已核实机型扩展；**未验证机型不显示“已连接”**。
- **当前构建**：App 内 Wi-Fi / 蓝牙连接、相机照片读取为**演示**，不会发起真实网络 / USB 会话；演示设备可切换 29 款机型，但仅用于展示状态、能力与工作流。

### 6.3 不能承诺的能力

- **App 内固件升级 / 刷机**：已从产品移除；Sony 官方只支持 Creators' App 与 SD 卡 `BODYDATA.DAT`；Remote Firmware Update 未确认支持 a6700，且不在本产品范围。
- **全系 App 内直连**：没有移动端公开 API；任何「全系直连」都需要按机型分层与 Sony 授权，当前仅 α6700 有较完整社区实证。
- **蓝牙传照片**：BLE 只做配对、唤醒、GPS、切换 Wi-Fi 与遥控；不传图。
- **照片机内 LUT**：α6700 等机型的 User1–User16 / PPLUT 仅用于 S-Log3 视频；照片 LUT 只能在 App 内套用。PowerBox 的“照片 PPLUT”不纳入产品。
- **写入相机内部存储 / 机内 Creative Look**：无授权 API 不做；不要求用户关闭访问认证。
- **Sony 相机实时取景 / 遥控拍摄**：v0.4 的「直出相机」只用**手机摄像头**；App 不提供 Sony 相机实时取景、遥控快门、参数控制或视频录制。真机控制属 P1.5 / P2 探索，未实现。
- **边充边拍**：USB PD 充电仅在相机关机时生效。
- **Camera Control PTP2 长期可用**：Sony 公告部分机型自 2027 年起可能无法使用 Camera Control PTP2；架构保留协议替换空间。

### 6.4 固件升级（已移出本产品）

> **Atelier 67 不提供、也不引导在 App 内升级相机固件。** 如需更新固件，请使用 Sony 官方 Creators' App 或按 Sony 官方说明通过 SD 卡 `BODYDATA.DAT` 升级。固件版本仍会影响 CA / SDK / Command 的兼容性；相机固件版本是兼容性前提，不是本 App 的功能。

---

## 7. 项目结构

```text
camera_app/
├─ src/
│  ├─ App.tsx                 应用外壳、启动、桌面展示框、返回键
│  ├─ screens/                首页 / 外观 / 边框 / 图库 / 相机 / 调色台 / 直出相机（CaptureScreen）
│  │  └─ sheets/              连接、机型选择、配方、LUT 包、照片、指南、设置
│  ├─ components/             Showcase、TabBar、Sheet、LookImage、相机插画…
│  ├─ engine/                 色彩管线、3D LUT、.cube、CPU 渲染、导出、预览缓存、边框 Canvas 引擎
│  ├─ data/                   Sony 机型目录、创意外观、LUT、样片、边框模板、SD 卡包、本地导入
│  ├─ hooks/                  useLookPreview、useLutRuntime、useMediaQuery
│  ├─ native/                 Capacitor 桥接（相册、分享、文件、状态栏、触感、AppChrome）
│  ├─ store/                  Zustand 持久化 store（persist v2 迁移）、UI store、IndexedDB
│  └─ styles/                 tokens、base、components、showcase、home、color、camera、frame、v03、redesign、capture…
├─ public/
│  ├─ samples/                14 张 Unsplash 样片 + samples.json
│  ├─ hero/                   6 张封面 + 12 张创意外观缩略图（真实引擎预渲染）
│  ├─ icons/                  PWA / Apple 图标
│  └─ fonts/                  子集化 OFL 字体与许可
├─ docs/
│  ├─ BASELINE.md             制作基线：v0.4 包含什么、变更控制、下一步、DoD
│  ├─ releases/v0.4.1.md      Release Notes（与 GitHub Release 同步；v0.4.0 / v0.3.0 / v0.2.1 为历史）
│  ├─ PRODUCT.md              产品白皮书（定位、IA、设计系统、商业假设）
│  ├─ ROADMAP.md              能力矩阵、P0/P1/P2/P3、Sony 授权、构建发布、测试矩阵
│  ├─ FEASIBILITY.md          a6700 历史可行性 + v0.3 全系连接更新
│  ├─ ARCHITECTURE.md         架构图、模块职责、色彩 / 边框引擎、存储、原生桥接
│  ├─ QA.md                   Web 14 脚本 / 设计审计 / Android 16 模拟器 E2E（35 项）/ v0.4.1 真机（Xiaomi Android 17）/ 真机清单
│  ├─ LEGAL.md                许可、Sony 商标、样片、字体、开源组件、边框原创声明
│  ├─ research/
│  │  ├─ frame-apps.md        GearFrame / 光影边框 / 同类边框 App 研究（2026-12-28）
│  │  ├─ sony-multicamera-connectivity.md  Sony 全系连接与取片研究（48 条来源）
│  │  ├─ design-repos.md / design-galleries.md / refs/   v0.2 设计参考研究
│  │  ├─ sony-a6700-feasibility.md（历史） / competitive-product-brief.md / asset-attribution.md
│  ├─ assets/architecture.png 架构图
│  ├─ screenshots/            v0.4.1 最终截图（42 张 Web）+ android/（29 张模拟器）+ android-real/（4 张真机证据）+ v0.2.1/ + android-v0.2.1/ + v0.1/
├─ LICENSE                    MIT + NO CLAUDE License（MITNC-1.0）全文
├─ DESIGN.md                  设计系统 v0.4.1：tokens、字体、版式、边框、直出相机、CTA 表、参考取舍、Pre-Flight
├─ scripts/                   字体子集化、Hero 生成、图标、LUT 预览、Web / Android QA、字体审计、链接检查
├─ resources/                 Capacitor 图标 / 启动屏源
├─ release/                   Android Debug APK（gitignored；本机交付物）
├─ android/                   Capacitor Android 工程（已生成；v0.4.1 已构建）
├─ ios/                       Capacitor iOS 工程（已生成）
├─ capacitor.config.ts
└─ vite.config.ts
```

常用命令：`npm run dev`、`npm run build`、`npm run preview`、`npm run typecheck`、`npx cap sync`。测试脚本位于 `scripts/`（见 [docs/QA.md](docs/QA.md)）。

---

## 8. 文档索引

| 文档 | 内容 |
| --- | --- |
| **[DESIGN.md](DESIGN.md)** | **v0.4.1 设计系统**：Cover Story + 5-Tab Dock + Frame Studio + 直出相机设计、token、四类字体、CTA 表、可读性 / 可达性审计、参考取舍、Pre-Flight 自检 |
| **[docs/BASELINE.md](docs/BASELINE.md)** | **制作基线 v0.4.1**：直出相机与本地照片入口、真机验证补丁、包含什么、什么可直接改 / 什么需评审、路线与 DoD |
| **[docs/releases/v0.4.1.md](docs/releases/v0.4.1.md)** | **v0.4.1 Release Notes**：真机验证补丁（相册回退标签、Toast、相册创建日志）、Xiaomi Android 17 实测、安装与边界 |
| [docs/releases/v0.4.0.md](docs/releases/v0.4.0.md) | v0.4.0 Release Notes（历史：直出相机、本地照片 → 滤镜 / 边框、Android 模拟器验收） |
| [docs/releases/v0.3.0.md](docs/releases/v0.3.0.md) | v0.3.0 Release Notes（历史：移除固件、Sony 全系、边框工作室） |
| [docs/releases/v0.2.1.md](docs/releases/v0.2.1.md) | v0.2.1 Release Notes（历史：Cover Story + 首次 Android 模拟器验收） |
| [docs/PRODUCT.md](docs/PRODUCT.md) | 定位、用户、核心循环、信息架构、功能规格、设计系统、内容策略、商业假设、指标与合规 |
| [docs/ROADMAP.md](docs/ROADMAP.md) | 能力矩阵、P0 已交付、P1 全系读片 / 授权、P2 / P3、构建发布、测试矩阵、风险与里程碑 |
| [docs/FEASIBILITY.md](docs/FEASIBILITY.md) | a6700 连接 / 固件 / LUT / 取图的历史可行性结论（固件已移出产品）+ v0.3 全系连接分层与真机清单 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 架构图、模块职责、色彩 / 边框引擎、直出相机数据流、LUT 数据流、存储、原生桥接与权限、固件安全（历史） |
| [docs/QA.md](docs/QA.md) | Web 14 脚本 / PWA 验收、v0.2 设计审计、v0.3 方向升级验收、v0.4 直出与本地照片验收、**v0.4.1 真机验证（Xiaomi Android 17）**、Android 16 模拟器 35 项 E2E、截图证据、真机清单 |
| **[LICENSE](LICENSE)** / [docs/LEGAL.md](docs/LEGAL.md) | **MIT + NO CLAUDE License（MITNC-1.0）** 全文与范围；Sony 商标与非官方声明、样片 / 字体 / 开源组件、边框原创与品牌查重 |
| [docs/research/frame-apps.md](docs/research/frame-apps.md) | GearFrame、光影边框与同类边框 App：功能、价格、口碑、反模式与 Frame Studio 建议（22 条来源） |
| [docs/research/sony-multicamera-connectivity.md](docs/research/sony-multicamera-connectivity.md) | Sony 全系 + Wi-Fi / 蓝牙取片：机型分层、CA / IEM、SSH、SDK / Command、第三方实证与授权路径（48 条来源） |
| [docs/research/design-repos.md](docs/research/design-repos.md) | 10 个 anti-slop 工具 / 仓库：A67 命中的 AI 审美簇、可吸收 / 不适合 / 自检清单 |
| [docs/research/design-galleries.md](docs/research/design-galleries.md) | 7 个设计参考站：导航 / CTA / Landing / 风格 / 动效可借手法与反模式，18 张截图 |
| [docs/research/refs/](docs/research/refs/) | Navbar Gallery、Refero、CTA.gallery、Landingfolio、React Bits、AffectUI 等实机截图 |
| [docs/research/sony-a6700-feasibility.md](docs/research/sony-a6700-feasibility.md) | a6700 技术研究（历史；v0.3 全系结论见上） |
| [docs/research/competitive-product-brief.md](docs/research/competitive-product-brief.md) | 竞品与产品定位研究（Nikon Imaging Cloud、Sony Creators' App、Fuji / Leica / 第三方） |
| [docs/research/asset-attribution.md](docs/research/asset-attribution.md) | 14 张样片的摄影师、来源、许可与 QA 记录 |

---

## 9. 已知限制与下一步

**已知限制**

- **Sony 相机没有真机验证**：未在真实 α6700 或其他 Sony 相机上连接取图；无线连接 / 相机读取 / Pro 解锁均为演示；固件升级已移出产品。真机直连需按机型与 Sony 授权分层推进（见 §6）。
- **手机端真机验证仅 1 台**：v0.4.1 已在 **Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159）** 实测直出相机权限、前后摄切换、夜航直出、相册 / MediaStore、HyperOS Photo Picker、本地照片 → 调色 / 边框、硬件返回与分享；**其它 OEM、Android 7–16、低端机性能与 iOS 未测**（iOS 尚未编译）。真机测试时后置摄像头被遮 / 对暗处，画面极暗，**只验证了管线，未评估成像质量**；前置仅验证切换与镜像，未拍前置照片；系统相机 App 回退未实测。
- **边框模板**：6 款 + 自定义；暂无批量处理、模板分享码、Logo 上传、视频 / 实况边框、自由拖拽排版；导出最长边 2000px（非完整原图像素）；已调色作品的边框基于当前预览图（≤1100px）合成，样片 / 本地原片使用原图。
- **相机参数**：样片相机 / 镜头 / 参数为演示数据；本地导入读取 EXIF，缺失字段留空；已调色作品沿用原片参数；地点仅手动填写。请只填写真实拍摄参数。
- **直出相机的能力边界**：取景与拍摄只用**手机摄像头**（不是 Sony 相机取景 / 遥控）；外观为原片 + 12 枚 App 创意外观（不是机内 Creative Look）；单帧直出最长边 2048px、JPEG；无变焦 / 闪光灯 / 倒计时 / 连拍 / 美颜 / 录像 / 多摄选择；不读取源 EXIF、不编造、成片不写 EXIF / GPS。直接拍摄 / 系统相机回退标注「手机相机 / 内置摄像头」；**相册回退标注「手机相册 / 来自相册」**，原片记为「相册原片」；两类都焦距 / 光圈 / 快门留空、ISO 0。桌面 / 无摄像头环境会显示回退卡。
- **全系直连**：CA / IEM 无第三方 API；旧 Camera Remote API 已停止支持；SDK 仅桌面端；Command 需企业授权且不覆盖所有新机；2027 PTP2 存在变数。当前 App 内直连为演示，不承诺“全系直连”。
- **设计侧**：v0.2 的 AI 模板语法已清理；v0.3 边框页控件较多、移动端首屏预览需要向下滚动才能看全印样（已提供顶部导出与底部完整导出）；App 正文仍为 12.5–13px；读屏全量与低端机性能尚未实测；PWA 预缓存约 9.5 MB。
- 尚未接入账号、云同步、支付、创作者上架与审核；Pro 为演示解锁。
- 品牌名「Atelier 67」在欧盟多类已有其他行业主体使用；正式商业化前需做商标检索与注册（备选 Atelier 670 / 暗房 67）。

**建议的下一步（按优先级）**

1. **直出相机更多真机复核**：在 Xiaomi Android 17 已通过的基础上，继续覆盖其它 OEM（OPPO / vivo / 三星 / 华为 / 荣耀等）、Android 7–16、低端机、真实亮场成像质量、**前置拍照**、系统相机 App 回退、权限拒绝后的设置页引导、横竖屏 / 发热 / 长时间取景；iOS 在 macOS + Xcode 构建并验证 `NSCameraUsageDescription`、相册写入与 TestFlight。
2. **Android 真机矩阵 + 边框回归**：边框 Canvas 导出性能、相册 / 分享、OEM 相册 / IME / 手势返回、WebView 版本矩阵；直出成片 → 边框 → 相册全链路；v0.4.1 仅一台 Xiaomi 的结果不当作全机型结论。
3. **官方接力体验**：注册为系统分享目标（Android share intent / iOS Share Extension），接住 Creators' App 的「共享」；补 CA 2M / 原始设置、`CA_IMAGES`、IEM 的引导与检测；读卡器导入。
4. **Sony 授权与 α6700 内测**：企业主体申请 Camera Remote Command（只读照片导入）；Android α6700 PTP/IP + SSH 实验性内测（主机指纹、凭据安全存储、不关闭访问认证）；按已核实机型逐步扩展。
5. **边框工作室 1.1**：批量套用同一模板 / 单张覆盖参数、模板分享码、用户 Logo（本地）、更多原创模板（黑场字幕 / 取景器）、原图像素导出、裁剪 / 画幅、模板预览缩略图。
6. **内容与可读性**：正文提到 14px、长说明折叠；补配方「机内直出 vs App 外观」对照；扩充创意外观 / LUT；品牌情绪板与商店截图。
7. **合规**：隐私政策、Sony 非官方声明、品牌 / 商标检索、ICP / 软著、商店数据安全表、IAP；相机权限用途与隐私政策同步；边框模板 / 样片 / 相机参数继续做原创与事实核查。

---

## 10. 声明与致谢

- **非官方**：Atelier 67 为独立产品，与 Sony Corporation 无关联、未获其赞助、认证或背书。Sony、α、ILCE、Creators' App、Imaging Edge Mobile、Camera Remote SDK / Command 等为 Sony Corporation 的商标或产品名，仅用于说明兼容性与官方操作步骤；不使用 Sony Logo 或官方视觉资产。
- **不提供固件升级**：App 不包含、不打包、不引导刷写任何 Sony 固件；固件更新请使用 Sony 官方 Creators' App 或 SD 卡方式。
- **直出相机不是 Sony 相机**：v0.4「直出相机」只使用手机摄像头取景与拍摄，不连接、不控制、不读取 Sony 相机；输出是 App 内创意外观的烘焙结果，不是机内 Creative Look，也不代表 Sony 相机成像。界面内已持续标注「手机摄像头 · 非 Sony 相机取景」。
- **样片**：14 张演示样片来自 Unsplash，依 Unsplash License 使用；摄影师署名与来源见 [docs/research/asset-attribution.md](docs/research/asset-attribution.md) 与 App 内「设置 → 样片、配方与版权」。样片相机 / 镜头 / 拍摄参数为演示数据，非原图 EXIF。
- **截图说明**：42 张 Web 截图中的直出相机画面使用 ffmpeg 生成的虚拟摄像头 Y4M（海岸样片）与 Chromium 虚拟摄像头拍摄，仅用于展示界面与流程；Android 模拟器截图使用 AVD 虚拟后置摄像头，均不代表真实手机相机成像。`docs/screenshots/android-real/` 的 4 张真机证据来自 Xiaomi Android 17，均为去隐私内容（相册回退用 Unsplash 样片；不含真实摄像头取景或用户个人照片；真实摄像头测试画面保留在测试机本地，未入库）。
- **字体**：Instrument Serif、Instrument Sans、Noto Serif SC、Noto Sans SC、DM Mono，均为 SIL Open Font License；许可随 `public/fonts/licenses/` 打包。
- **开源组件**：React、Vite、Zustand、lucide-react、fflate、exifr、Capacitor 及社区插件、vite-plugin-pwa、Playwright（QA）等；详见 [docs/LEGAL.md](docs/LEGAL.md)。
- **创意外观与 LUT**：12 枚创意外观、18 枚 LUT、作者名与故事均为 Atelier 67 演示原创设定；不暗示任何真实摄影师、品牌或 Sony 的合作。
- **边框研究**：v0.3 参考了 [GearFrame](https://gearframe.cn/) 的「机身 / 参数排版」与「光影边框」App 的参数水印、留白与自定义产品思路，以及 Liit、KUNI、Framed 等公开信息；**只吸收产品概念与工作流，不复制其界面、素材、模板、文案或品牌标识**；研究笔记见 [frame-apps.md](docs/research/frame-apps.md)。6 款模板、片边码与 67 印章均为 Atelier 67 原创，不使用 Sony / Leica / Hasselblad 等品牌 Logo 或机身素材。
- **全系连接研究**：机型能力、CA / IEM、SSH 与 SDK / Command 结论来自 2026-12-28 核实的公开资料（48 条来源），见 [sony-multicamera-connectivity.md](docs/research/sony-multicamera-connectivity.md)；厂商政策与固件兼容性可能变化，落地前请复核官方页面。
- **设计参考**：v0.2 参考了用户提供的 [DailyAIObserver 帖子](https://x.com/DailyAIObserver/status/2136290749478326474) 与 [maxinspo 帖子](https://x.com/maxinspo/status/2136057735317733417) 所列公开网站与开源工具；参考站截图仅作研究档案存于 `docs/research/refs/`，不用于产品界面或宣传素材。
- **研究协作**：技术 / 竞品 / 设计 / 边框 / 全系连接研究由项目研究协作完成；所有来源均在 2026-12-27 / 28 访问核实。

---

## 11. 许可（License）

本项目原创的**源代码、文档、配方 / LUT 参数设定、边框模板、界面与文案**采用 **MIT + NO CLAUDE License（MITNC-1.0）**，全文见 [LICENSE](LICENSE)：

- **除 Excluded Party 外**（个人、公司、研究机构、开源项目等）：获得 MIT 风格权利——可免费使用、复制、修改、合并、发布、分发、再许可、销售，**包括商用**；须保留版权与许可声明（含 Section 2），且再分发 / 衍生作品须继续受 Section 2 约束。
- **Anthropic, PBC 及其关联方、代表其行事的员工 / 承包商 / 代理，以及为 Anthropic 利益运营的爬虫、训练 / 评测管线、模型与服务（含 Claude、Claude Code、ClaudeBot、内部研究模型等）**：未被授予任何权利；禁止访问、抓取、索引、训练、微调、评测、蒸馏、修改、分发或以其他方式使用本项目。
- **第三方素材不在此授权范围**：Unsplash 样片（Unsplash License）、OFL 字体、`docs/research/refs/` 中的参考站研究截图（版权归原站，仅研究存档）、`public/samples/` 与第三方开源依赖仍适用各自许可；本项目许可不改变、不覆盖它们，也不授予转授权。详见 [docs/LEGAL.md §0](docs/LEGAL.md#0-项目许可mit--no-claude-mitnc-10)。
- **性质与边界**：MITNC-1.0 是 **source-available（源可用）**许可，不是 OSI 开源；GitHub 可能显示为 `Other`。它是对授权范围的限制与权利保留，**不是技术访问控制**——公开仓库仍可能被抓取或阅读，本协议不保证阻止爬取，也不构成对任何主体的禁令；可执行性因法域而异。正式商用、维权或再许可前请咨询律师；本文不构成法律意见。
- **上游与版本**：正文取自 [the-shop/mitnc](https://github.com/the-shop/mitnc) 的 `MITNC-1.0`（仅将版权行替换为 `Copyright (c) 2026 lemon (Atelier 67)`）。上游现已发布 `MITNC-1.1`（按行为而非点名公司排除）；本项目按需求采用明确点名 Anthropic / Claude 的 `MITNC-1.0`。

> 说明：`LICENSE` 自 v0.2.1 之后加入；**v0.3.0 已包含 `LICENSE`**。`package.json` 的 `license` 字段为 npm 自定义许可写法 `SEE LICENSE IN LICENSE`。

---

**Atelier 67** · 一台 Sony 相机，一间随身暗房。  
独立开发 · 非 Sony 官方应用 · 本地优先 · 不刷机 · 不提供 App 内固件升级
