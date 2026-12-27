# Atelier 67 · 为 Sony α6700 而生的随身暗房

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE) [![GitHub](https://img.shields.io/badge/GitHub-lengmodkx%2Fatelier--67-181717?logo=github)](https://github.com/lengmodkx/atelier-67) [![Android](https://img.shields.io/badge/Android-v0.2.1%20debug-3DDC84?logo=android&logoColor=white)](https://github.com/lengmodkx/atelier-67/releases/tag/v0.2.1)

> 一台 α6700，一间随身暗房。  
> 把这一刻，调成你的颜色。

**Atelier 67** 是一款只为 Sony α6700（ILCE-6700）打磨的移动影像工坊：连接相机、升级固件、下载 LUT、套用胶片配方，再把照片调成你的颜色导出到手机。它同时提供 **可立即体验的 PWA / Web 原型** 与 **Android / iOS 原生工程（Capacitor）**，并附上一份不回避边界的真机可行性与落地路线图。

> **当前位置：v0.2.1 “Cover Story” 制作基线（已确认）。** Web/PWA 可运行；**Android Debug APK（v0.2.1，22.3 MB）已在 Android 16 模拟器跑通 19 项 E2E 断言**，待真机复核；iOS 工程已生成、未编译。  
> 色彩引擎、配方 / LUT、本地导入、编辑、导出、SD 卡 LUT 打包均**真实运行在本机**；连接、相机胶卷传输与固件升级为**显式标注的演示**，不会访问或写入真实 α6700。真机直连需 Sony 授权与原生插件，详见 [真机接入边界](#真机接入边界重要) 与 [可行性报告](docs/FEASIBILITY.md)。

> **v0.2 设计升级（2026-12-27，已确认为当前制作基线）**：参考用户提供的两条设计帖子——[DailyAIObserver 的 7 个设计参考站](https://x.com/DailyAIObserver/status/2136290749478326474) 与 [maxinspo 的 10 个 anti-slop 工具 / 仓库](https://x.com/maxinspo/status/2136057735317733417)——做了一次 art-direction 级重构：桌面 Showcase 从「文字海报 + 四条 feature」改为**暗房封面 + 胶片条 + 真实可点的手机**；Home 从「标题 + 卡片」改为**全出血照片封面 + Camera Ledger + Contact Strip**；全站重宋排版、四类字体分工、下划线 Tabs、去眉题 / 朱红词 / 斜体英文 / 满屏胶囊 / 图面角标；同步修复对比度、字号、触控、Sheet 焦点陷阱、中文 IME 与对比滑块可达性。规范见 **[DESIGN.md](DESIGN.md)**，变更控制与下一步见 **[docs/BASELINE.md](docs/BASELINE.md)**；研究笔记见 [design-repos](docs/research/design-repos.md)、[design-galleries](docs/research/design-galleries.md)；[v0.1 截图存档](docs/screenshots/v0.1/) 可做 before / after 对照。

> **v0.2.1（Android 模拟器验收）**：在 Android 16 / Pixel 7 AVD / WebView 133 上安装 Debug APK 并跑通 19 项断言（调色、对比、微调、导出至相册、MediaStore、Google Photos「Atelier 67」相簿、系统分享、本地 Photo Picker 导入、固件演示、返回键、持久化），发现并修复 5 个原生问题：编辑器状态栏白底 + 浅色图标不可见（新增 `AppChromePlugin` 窗口底色）、Capacitor 安全区注入竞态报错、导出成功页误导性权限警告、取消分享弹错误 Toast、相册校验路径；详见 [docs/QA.md §2.8](docs/QA.md#28-android-模拟器验收v021--android-16--2026-12-27) 与 [`docs/screenshots/android/`](docs/screenshots/android/)。

> **GitHub**：[lengmodkx/atelier-67](https://github.com/lengmodkx/atelier-67)（公开仓库；采用 **MIT + NO CLAUDE License（MITNC-1.0）**——源可用、非 OSI 开源，详见 [LICENSE](LICENSE) 与 [§11 许可](#11-许可license)）｜ **Android 测试包**：[Release v0.2.1](https://github.com/lengmodkx/atelier-67/releases/tag/v0.2.1)（APK 见 Release 附件；`release/` 不入库）｜ **Release Notes**：[docs/releases/v0.2.1.md](docs/releases/v0.2.1.md)

![Atelier 67 桌面展示](docs/screenshots/25-desktop-showcase.png)

---

## 1. 它解决什么

Sony α6700 是一台很会拍的相机，但“拍完到发出去”之间仍然断裂：

- **官方 App 强在连接与传输，弱在风格与后期**：Creators' App 不管理 LUT 库、不编辑照片、不导出配方卡或 LUT 到 SD 卡。
- **机内风格有能力上限**：α6700 有 10 种 Creative Look + 6 个 Custom Look 槽位，但没有颗粒、分离色调与 HSL；照片不支持机内用户 LUT（User1–User16 仅用于 S-Log3 视频）。
- **第三方方案碎片化**：要么是通用传输工具，要么是高风险插件 / 未实机验证的极客项目；缺少一款中文、审美在线、安全透明、专门为 a6700 做的产品。

Atelier 67 的答案是 **“配方双轨 + 本地优先”**：

1. **机内直出参考**：每枚配方都给出 α6700 的 Creative Look 基底与 8 项微调参数，照着在相机里调，或用 Creators' App 把 Sony 官方 15 款免费配方导入 Custom Look。
2. **App 后期创作**：同一枚配方在 App 内是一张真实的 33³ 3D LUT + 颗粒 / 暗角，可微调、对比、保存为自定义配方、导出 `.cube` 或打包写进 SD 卡（用于 Log 视频的 User LUT 与 PPLUT）。
3. **本地优先与诚实边界**：无需注册、照片不上传；不刷机、不装插件、不写相机内部存储；固件与真机直连只走官方或书面授权通道。

更完整的产品定义见 [docs/PRODUCT.md](docs/PRODUCT.md)。

---

## 2. 一眼看懂：已实现 / 演示 / 规划

| 你想要的 | 现在能体验到什么 | 状态 |
| --- | --- | --- |
| **Wi-Fi / 蓝牙 / 数据线连接** | 三种通道的连接中心、演示连接 / 断开、相机端设置步骤、SSID / IP / PTP-IP 信息、BLE 角色说明 | 界面与状态机已实现；**真实硬件连接为演示**；真机直连为 P1 |
| **App 内升级固件** | 固件中心：版本对比、2.00 更新记录、升级前检查清单、更新流程、成功页；官方 Creators' App / SD 卡升级步骤 | 流程为**显式标注的演示**；真机写入只走官方通道；第三方远程刷写未被确认支持 a6700 |
| **下载 LUT** | LUT 市场 4 组 / 18 枚；下载真实 33³ `.cube` 到本机；导入 `.cube`；导出 `.cube`；打包 SD 卡 ZIP（`Private/Sony/PRO/LUT`） | **真实运行**（LUT 市场为演示内容；Pro 为演示解锁） |
| **导出照片** | 相机胶卷多选模拟导入；本地照片导入（JPEG / PNG / WebP / AVIF + EXIF 读取）；导出原图；作品导出 JPEG（原始尺寸≤4096 / 2048 / 1080）；保存相册 / 下载 / 系统分享；作品存回图库 | 本地导入与导出**真实运行**；相机胶卷导入为演示；真机直导为 P1 |
| **类似尼康云创的滤镜 / 配方** | 12 枚原创配方 + 4 组 LUT；配方详情（故事 / 样片 / 色板 / 机内参数 / 复制参数）；实时对比、按住看原图、强度 / 曝光 / 对比 / 色温 / 褪色 / 颗粒 / 暗角；胶片条即时试色；保存自定义配方；Pro 体验包 | **真实运行** |
| **支持 Android 与苹果** | PWA 可安装离线使用；Capacitor 8 的 `android/` 与 `ios/` 工程、图标、启动屏、相册 / 分享 / 状态栏插件与权限文案已就绪；**Android Debug APK 已构建并在模拟器验收**（[Release v0.2.1](https://github.com/lengmodkx/atelier-67/releases/tag/v0.2.1)，v0.2.1 / versionCode 3 / 22.3 MB） | PWA 已构建验证；Android 16 模拟器 19/19 E2E 通过（**待真机复核**）；iOS 未编译（需 macOS + Xcode）；均未上架 |
| **安全与信任** | 本地处理、免注册、不上传；不刷机、不写内部存储、不引导安装非官方插件；所有演示功能显式标注；隐私 / 版权 / 验收清单内置 | **已实现** |

> 完整的功能级状态见 [docs/ROADMAP.md](docs/ROADMAP.md)；实机验证清单见 [docs/FEASIBILITY.md](docs/FEASIBILITY.md#7-实机测试清单)。

---

## 3. 界面与体验

### 3.1 五个核心界面

| 首页 · 照片封面 | 首页 · 相机 Ledger |
| --- | --- |
| ![首页](docs/screenshots/01-home.png) | ![相机 Ledger](docs/screenshots/28-home-ledger.png) |
| 62vh 全出血封面、重宋主张、一个主 CTA；下方是 Contact Strip、暗房 LUT 波段与最近作品 | 状态 / 固件动作、相机线稿、电量 / 空间 / 固件三栏与导入入口 |

| 色彩工作室 | 调色台 |
| --- | --- |
| ![色彩](docs/screenshots/02-color-recipes.png) | ![调色台](docs/screenshots/03-editor.png) |
| 下划线 tabs、文字分类、精选大图、无角标配方卡、LUT 市场与「我的」 | 实时胶片条、强度、微调、保存配方、`.cube`、导出到手机 |

| 对比模式 | 微调面板 |
| --- | --- |
| ![对比](docs/screenshots/04-editor-compare.png) | ![微调](docs/screenshots/05-editor-adjust.png) |
| 原图与调色左右分屏，44px 手柄可拖动，也可聚焦后用 ←/→/Home/End | 曝光 / 对比 / 色温 / 褪色 / 颗粒 / 暗角；深色 Sheet 与可读字号 |

| 图库 · 相机胶卷 | 导入完成 |
| --- | --- |
| ![相机胶卷](docs/screenshots/13-camera-roll.png) | ![导入完成](docs/screenshots/16-import-complete.png) |
| 多选导入、已在图库标记、连接状态、本地导入入口 | 演示 Wi-Fi Direct 传输进度与结果，可一键去调色 |

| LUT 市场 | 配方详情 |
| --- | --- |
| ![LUT 市场](docs/screenshots/09-lut-market.png) | ![配方详情](docs/screenshots/07-recipe-detail.png) |
| 4 组 18 枚 LUT；真实 `.cube` 下载；Pro 体验解锁；SD 卡打包 | 配方故事、色板、机内 Creative Look 参数、App 后期说明 |

| 相机与连接 | 固件中心 |
| --- | --- |
| ![相机](docs/screenshots/18-camera.png) | ![固件中心](docs/screenshots/20-firmware.png) |
| 设备状态、三种连接方式、固件卡片、设置助手与真机接入说明 | 版本对比、更新记录、检查清单、演示升级与官方升级步骤 |

| 真机接入说明 | 桌面 Cover Story |
| --- | --- |
| ![真机接入](docs/screenshots/24-realdevice-guide.png) | ![桌面展示](docs/screenshots/25-desktop-showcase.png) |
| 今天能真实用什么、真机直连还缺什么、授权与风险 | 大幅封面照片 + 胶片条切换 + 真实可点的手机；顶栏 5 个章节入口 |

更多截图（`28-home-ledger`、`29-home-contact`、`30-showcase-night`、连接、LUT 包、我的、设置、导入中、固件升级、SD 卡说明等，共 30 张）位于 [`docs/screenshots/`](docs/screenshots/)；v0.1 的 27 张基线截图存档在 [`docs/screenshots/v0.1/`](docs/screenshots/v0.1/)；Android 模拟器实机截图 24 张在 [`docs/screenshots/android/`](docs/screenshots/android/)。

### 3.2 设计语言

- **暗房封面 × 暖纸印样**：不是整站奶油底。Showcase、Home 封面、Camera 黑卡、LUT 波段与调色台是暗房黑 `#0B0A09` + 安全灯橙；图库、配方阅读、固件清单、设置回到暖纸 `#F0EBE1`。走进暗房、回到印样桌。
- **四种字体，四种工作**：Poster = Noto Serif SC 700–800（重宋主张 / 配方名）；Editorial = Instrument Serif（只给品牌字标、大数字、期号与封面编号）；UI = Instrument Sans + Noto Sans SC；Mono = DM Mono（只做 EXIF、地址、日期、文件名、配方英文代号）。不再使用“眉题 + 朱红词 + 斜体英文”的固定拼装。
- **一屏一记忆点**：Showcase 是封面照片 + 胶片条；Home 是照片封面；Color 是重宋标题 + 精选大图；Camera 是黑卡 + 相机线稿；Firmware 是大版本号 + 检查清单；Editor 是照片。照片上最多 1 个操作，标签移到图注；主按钮不再是满屏胶囊，改为 10–11px 圆角的矩形行动块；红色只做行动、印章、数字与激活线（行动红 `#C93D20`，白字对比 ≈ 4.8:1）。
- **可读性与可达性**：纸底次要文字对比度从 4.26:1 提升到 ≈ 5.3:1；暗底说明 ≥ 0.68–0.82；App 页面 lede 12.5px、卡片描述 12px、元数据 10–10.5px；输入框 16px；Sheet 焦点陷阱 / Esc / 焦点恢复；中文 IME Enter 守卫；对比手柄 44px 并支持 ←/→/Home/End；hover 仅在有 hover 的设备生效；`prefers-reduced-motion` 保留 100–120ms 淡入而非全灭。
- **动效**：封面照片 900ms 慢 reveal；胶片条切换交叉淡入；Sheet 420ms drawer 曲线；按钮按压 110–160ms；成功回弹只用于首次导出 / 升级 / 导入完成；纸张噪点与暗房安全灯柔光。不采用滚动劫持、3D / WebGL 背景、光标跟随与自动轮播。
- **文案**：克制、具体、有温度；CTA 用「动词 + 对象」并全站同名（`用这枚配方试色`、`导出到手机`、`演示升级到 2.00`、`解锁大师胶片 6 枚`）；把限制直接写进界面，例如“演示升级，不会写入真实相机”“a6700 的照片不支持机内 LUT”。

完整规范（tokens、版式、组件、CTA 表、参考取舍、Pre-Flight 自检）见 **[DESIGN.md](DESIGN.md)**；研究笔记见 [design-repos.md](docs/research/design-repos.md)、[design-galleries.md](docs/research/design-galleries.md) 与 18 张参考站截图 [`docs/research/refs/`](docs/research/refs/)。

### 3.3 内容资产

- **12 枚原创配方**：金阳 Sol 200、海雾 Mist 67、暖房 Amber Room、夜航 Night Flight、银盐 Silver 400、青岚 Cyan Ridge、绯红 Vermilion、蜜桃 Peach Soda、暗房 Darkroom、白昼 Daylight 67、暮行 Dusk Line、素瓷 Porcelain。每枚含故事、色板、3–4 张样片、App LUT 参数与 α6700 机内参考参数。
- **4 组 18 枚 LUT**：夜行城市、人像柔光、远山与海、大师胶片（Pro 体验包）。全部为真实 33³ `.cube`，可下载、导入、导出、打包 SD 卡。
- **14 张 Unsplash 样片**：覆盖暖调人像、雨夜霓虹、山海公路、咖啡馆、建筑、花卉、城市黄昏与黑白；每张保留摄影师与来源链接，见 [docs/research/asset-attribution.md](docs/research/asset-attribution.md)。样片相机 / 镜头 / 拍摄参数为演示数据，界面中标注为「演示 EXIF」。
- **原创声明**：配方、LUT、作者名与故事均为演示原创设定；不使用 Kodak / Fujifilm / Ilford 等胶片品牌作为产品名；不搬运官方或社区配方。

---

## 4. 快速开始

环境：**Node.js ≥ 22**（开发时使用 v22.20）、npm ≥ 10。iOS 构建需 macOS + Xcode；Android 构建需 Android Studio / JDK 21。

```bash
# 安装依赖
npm install

# 开发（Web，自动热更新）
npm run dev            # http://127.0.0.1:5173

# 类型检查 + 生产构建 + PWA
npm run build

# 预览生产构建（PWA 与 Service Worker 生效）
npm run preview        # http://127.0.0.1:4173
```

### 原生工程（Capacitor 8）

```bash
npx cap sync           # 将最新 dist 同步到 android/ 与 ios/
npx cap open android   # 需安装 Android Studio
npx cap open ios       # 仅 macOS + Xcode
```

**已构建的 Android 调试包（v0.2.1）**：[GitHub Release 下载](https://github.com/lengmodkx/atelier-67/releases/download/v0.2.1/Atelier67-v0.2.1-debug.apk)（22.32 MB，minSdk 24 / targetSdk 36，debug 签名，**仅供测试，不可上架**；也保存在本机 `release/Atelier67-v0.2.1-debug.apk`，`release/` 不入库）。

SHA-256：`50167ac1a0e621f08a463b4b7fa58948cf76cf03ff6f10823d4276259df57759`（本机 debug 构建，不随 git 提交；重新构建会因签名时间戳变化）。

```bash
# 下载 Release 附件后
adb install -r Atelier67-v0.2.1-debug.apk
```

本机复现（Windows，JDK 21 + Android SDK 36）：安装 Android command-line tools 到 `D:\develop\android-sdk` 后，运行 `powershell -ExecutionPolicy Bypass -File scripts/build-android.ps1`；或 `cd android && .\gradlew.bat assembleDebug`。输出在 `android/app/build/outputs/apk/debug/app-debug.apk`。`android/local.properties` 指向本机 SDK、已 gitignore。

**Android 模拟器验收（已执行）**：AVD `atelier67_api36`（Pixel 7 / Android 16 / API 36 / Google APIs / WebView 133 / 4 GB RAM / swiftshader），用 `adb` + raw CDP（`scripts/android-cdp.mjs`）驱动，`scripts/test-android.mjs` 19 项断言全通过；复跑：`powershell -ExecutionPolicy Bypass -File scripts/run-android-test.ps1`（需先启动 AVD 并安装 APK；命令与结果见 [docs/QA.md §2.8](docs/QA.md#28-android-模拟器验收v021--android-16--2026-12-27)）。验证内容包括：首页 / 调色台 / 对比 / 微调、导出到相册（`Android/media/.../Atelier 67` + MediaStore + Google Photos 相簿）、系统分享与取消、图库回看、固件演示与返回键锁定、Photo Picker 本地导入、重启与覆盖安装后的持久化，以及编辑器沉浸式暗色系统栏。

- 应用 ID：`studio.atelier67.app`；应用名：`Atelier 67`。
- 原生图标与启动屏已由 `@capacitor/assets` 从 `resources/` 生成；Android 当前只声明 `INTERNET`（以及可选的 `android.hardware.usb.host` feature），`allowBackup=false`、竖屏、largeHeap 与 cleartext 已设置；iOS `Info.plist` 已写入相册（add-only）、本地网络与蓝牙用途文案（本地网络 / 蓝牙为 P1 预留，当前不会触发权限弹窗；`ITSAppUsesNonExemptEncryption=false`）。蓝牙 / 本地网络等 Android 运行时权限将在 P1 真机接入时按需补充，并同步隐私政策与商店数据安全表。
- 构建说明、商店合规与真机接入步骤见 [docs/ROADMAP.md](docs/ROADMAP.md)。
- **注意**：Android Debug APK（v0.2.1）已在本机构建并**在 Android 16 模拟器安装运行、19 项 E2E 通过**，但**尚未在真实手机验收**；iOS 工程尚未编译（开发环境为 Windows，无 Xcode）。请按 [docs/QA.md](docs/QA.md) §4 / §6 的实机清单复核后再发布。

### 推荐演示路线（约 3 分钟）

1. **首页** → 点「本周精选配方 · 金阳」→ 进入调色台。
2. 在底部胶片条切换「海雾 / 暖房 / 夜航 / 银盐」；拖动强度；点「对比」并拖动分割线；点「微调」调曝光 / 颗粒；点「按住画面看原图」。
3. 点「导出到手机」→ 选 1080 px → 导出 JPEG → 作品自动存入「我的图库」并可再次调整；桌面浏览器会下载文件，手机浏览器 / 原生壳会保存或唤起分享。
4. 回「图库」→「相机胶卷」→ 勾选两张 → 导入 → 查看导入进度 → 去调色。
5. 「色彩 → LUT 市场」→ 打开「夜行城市」→ 下载单枚或全部 → 导出 SD 卡包（ZIP 内为 `Private/Sony/PRO/LUT`）；在「我的」可导入自己的 `.cube`、保存的自定义配方、删除与再次套用。
6. 「相机」→ 点 Wi-Fi / USB-C / 蓝牙查看连接方式与相机端设置；进入「固件中心」→ 查看 2.00 更新说明 → 体验显式标注的演示升级（或查看官方升级方式）。
7. 「设置 → 重置演示数据」可恢复初始状态；「设置 → 真机接入」查看哪些能力真实、哪些需要授权。

---

## 5. 技术架构（速览）

![系统架构](docs/assets/architecture.png)

- **前端**：React 19 + TypeScript + Vite 7；状态用 Zustand（持久化 + 瞬态两个 store）；路由为轻量状态机，无额外路由依赖；PWA 由 `vite-plugin-pwa` 生成离线缓存。
- **色彩引擎**（`src/engine/`）：纯 TypeScript / 无服务端依赖。`color.ts` 负责 3D LUT 生成（曝光、白平衡、3×3 矩阵、对比、高光/阴影、哑光褪色、主曲线/分通道曲线、饱和/自然饱和度、分离色调）；`cube.ts` 负责 `.cube` 解析 / 三角插值采样 / 重采样 / 序列化；`cpu.ts` 负责三线性 LUT 采样 + 强度混合 + 颗粒 + 暗角；`render.ts` 负责解码、缩放、分块异步渲染、JPEG 编码与导出；`lookPreview.ts` 负责封面 / 缩略图缓存与并发队列。
- **LUT 工作流**：`.cube` ↔ IndexedDB；市场 LUT 由 look 参数按需生成并持久化为真实 `.cube`；SD 卡 ZIP 由 `fflate` 生成标准目录结构；`makeCubeFileName()` 保证 ≤63 单字节字符。
- **数据**：localStorage 保存设备状态 / 图库索引 / LUT 元数据 / 自定义配方；IndexedDB 保存本地原片、预览图、`.cube` 文本；所有照片处理在本机完成。
- **设计实现（v0.2）**：`src/styles/redesign.css` 在旧样式之上重定 tokens、字体、按钮 / 标签 / Tabs、Home 封面、Camera Ledger、下划线 Tabs、可读性下限与对比；`showcase.css` 重写为 Cover Story；`public/hero/` 存放 `scripts/generate_heroes.ts` 用真实引擎预渲染的 6 张封面与 12 张配方缩略图；字体仍为 7 个本地 WOFF2 子集。Sheet 加入焦点陷阱与焦点恢复；Editor 对比手柄可键盘操作；中文 IME Enter 守卫；`prefers-reduced-motion` 保留轻淡入。
- **原生壳**：Capacitor 8 + `@capacitor-community/media`（保存相册）、`@capacitor/share`、`@capacitor/filesystem`、`@capacitor/haptics`、`@capacitor/status-bar`、`@capacitor/splash-screen`、`@capacitor/app`。保存相册失败时自动退回系统分享；Web 端自动下载并支持 Web Share。
- **真机适配器（规划）**：`SonyA6700` 原生插件（Android USB Host PTP2 / UVC、iOS ImageCaptureCore、Wi-Fi Direct + PTP/IP、BLE 配对）与 `SdkBridge`（企业授权 Camera Remote Command）；演示驱动与真机驱动同接口，可替换、可测试。详见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

---

## 6. 真机接入边界（重要）

这一节是整个项目最重要的诚实声明。更完整的技术依据与来源见 [docs/FEASIBILITY.md](docs/FEASIBILITY.md) 与 [docs/research/sony-a6700-feasibility.md](docs/research/sony-a6700-feasibility.md)。

### 6.1 今天就能真实使用（无需 Sony 授权）

| 路径 | 说明 |
| --- | --- |
| **读卡器 / 文件导入** | 把 α6700 的 JPG 从 SD 卡拷到手机，在「图库 → 导入本地照片」中选择；支持 EXIF 读取（相机、镜头、光圈、快门、ISO、焦距、时间）。 |
| **官方 App 中转** | 用 Sony Creators' App 把照片以 Wi-Fi / USB-C 传到手机相册，再在 Atelier 67 中导入；这是目前最稳的“无线传输 + 本 app 调色”组合。 |
| **配方 / LUT / 导出** | 全部在本机真实执行：12 枚配方、LUT 市场、`.cube` 导入导出、SD 卡 ZIP、实时对比、自定义配方、JPEG 导出、保存相册 / 分享、作品图库。 |
| **官方固件升级** | 在 Creators' App 内更新，或把 Sony 官网下载的 `BODYDATA.DAT` 放到格式化后的 SD 卡根目录后由相机升级；步骤与安全条件已内置在固件中心。 |
| **SD 卡 LUT** | 本 app 生成的 ZIP 解压到 SD 卡根目录即为 `/Private/Sony/PRO/LUT`，在 α6700 中注册为 User1–User16（仅 S-Log3 视频）。 |

### 6.2 需要 Sony 授权 + 原生插件（P1 真机直连）

- a6700 不提供可用的旧版 Camera Remote API / ScalarWebAPI（第三方报告）；现代控制 / 取图走 **PC Remote + PTP/IP（TCP 15740）** 或 **USB PTP**。BLE 只用于配对、唤醒、切换 Wi-Fi 与蓝牙遥控，不传照片。
- 官方 **Camera Remote SDK** 仅支持 macOS / Windows / Linux；**Camera Remote Command** 为协议级 PTP 参考，免费但仅面向企业客户，可商用需签许可。已有第三方（darkgrade，2026-10）用授权 SDK 在 a6700 上经 Wi-Fi（Access Authen On）读取 355 项属性、拍摄并下载 JPEG / ARW 的实证；expo-sony-camera 在 Android UVC（720p30）与 PTP/IP live view 上有 a6700 实证，但无媒体浏览、仍属实验性。
- 因此：**手机直连取图不是现成能力**。需要企业主体申请 Camera Remote Command + 原生插件（Android USB Host / iOS ImageCaptureCore / Wi-Fi PTP/IP）+ 实机验证。我们已在 [docs/ROADMAP.md](docs/ROADMAP.md) 给出申请步骤、接口契约、验收标准与工期估算。

### 6.3 不能承诺的能力

- **第三方 App 直刷 a6700 固件**：Sony 官方只支持 Creators' App 与 SD 卡 `BODYDATA.DAT`；Remote Firmware Update 在 SDK 1.13 仅列 ILX-LR1，Camera Remote Command 2.00 虽引入该功能但未公开 a6700 支持；**不应假定可用**。本 app 的升级流程显式标注为演示；正式版不应模拟升级，只能走官方或 Sony 书面授权后的适配器。
- **照片机内 LUT**：α6700 的照片没有 LUT；User1–User16 与 PPLUT1–4 只用于 Log 视频。照片 LUT 只能在 app 内套用。PowerBox 的“照片 PPLUT”仍是未验收研究且有黑屏返修记录，不纳入产品。
- **边充边拍**：USB PD 充电仅在相机关机时生效；开机连接通常只供电、不充电池。
- **Camera Control PTP2 长期可用**：Sony 公告部分机型自 2027 年起可能无法使用 Camera Control PTP2；a6700 是否受影响未知，架构上需保留协议替换空间。

---

## 7. 项目结构

```text
camera_app/
├─ src/
│  ├─ App.tsx                 应用外壳、启动、桌面展示框、返回键
│  ├─ screens/                首页 / 色彩 / 图库 / 相机 / 调色台 / 固件中心
│  │  └─ sheets/              连接、配方、LUT 包、照片、指南、设置
│  ├─ components/             Showcase、TabBar、Sheet、LookImage、相机插画…
│  ├─ engine/                 色彩管线、3D LUT、.cube、CPU 渲染、导出、预览缓存
│  ├─ data/                   配方、LUT、样片、固件、LUT 运行时、SD 卡包
│  ├─ hooks/                  useLookPreview、useLutRuntime、useMediaQuery
│  ├─ native/                 Capacitor 桥接（相册、分享、文件、状态栏、触感）
│  ├─ store/                  Zustand 持久化 store、UI store、IndexedDB 封装
│  └─ styles/                 设计 tokens 与各屏幕样式
├─ public/
│  ├─ samples/                14 张 Unsplash 样片 + samples.json
│  ├─ hero/                   6 张封面 + 12 张配方缩略图（真实引擎预渲染）
│  ├─ icons/                  PWA / Apple 图标
│  ├─ fonts/                  子集化 OFL 字体 + licences
│  └─ favicon.svg
├─ docs/
│  ├─ BASELINE.md             制作基线：包含什么、变更控制、下一步、DoD
│  ├─ releases/v0.2.1.md      Release Notes（与 GitHub Release 同步）
│  ├─ PRODUCT.md              产品白皮书（定位、IA、设计系统、商业假设）
│  ├─ ROADMAP.md              落地路线图（P1 真机、授权申请、发布、风险）
│  ├─ FEASIBILITY.md          技术可行性与协议结论（含来源）
│  ├─ ARCHITECTURE.md         工程架构、色彩引擎、数据与桥接契约
│  ├─ QA.md                   自动化验收、截图、已知问题与实机清单
│  ├─ LEGAL.md                许可、商标、样片与开源归属
│  ├─ assets/architecture.png 架构图
│  ├─ screenshots/            v0.2 最终界面截图（30 张）+ v0.1 基线（27 张）+ android/（24 张模拟器实机）
│  └─ research/               技术 / 竞品 / 样片 / 设计资源 / 参考站 五份研究 + refs 截图
├─ LICENSE                    MIT + NO CLAUDE License（MITNC-1.0）全文
├─ DESIGN.md                  设计系统 v0.2：tokens、字体、版式、CTA 表、参考取舍、Pre-Flight 自检
├─ scripts/                   字体子集化、Hero 生成、图标、LUT 预览、QA、字体审计、链接检查、Android 构建 / 模拟器 E2E
├─ resources/                 Capacitor 图标 / 启动屏源
├─ release/                   Android Debug APK（gitignored；本机交付物）
├─ android/                   Capacitor Android 工程（已生成）
├─ ios/                       Capacitor iOS 工程（已生成）
├─ capacitor.config.ts
└─ vite.config.ts
```

常用命令：`npm run dev`、`npm run build`、`npm run preview`、`npm run typecheck`、`npx cap sync`。测试脚本位于 `scripts/`（见 [docs/QA.md](docs/QA.md)）。

---

## 8. 文档索引

| 文档 | 内容 |
| --- | --- |
| **[DESIGN.md](DESIGN.md)** | **v0.2 设计系统**：Design Read、token、四类字体、暗房/纸面版式、CTA 表、动效、可读性 / 可达性审计、参考取舍、Pre-Flight 自检 |
| **[docs/BASELINE.md](docs/BASELINE.md)** | **制作基线**：v0.2 包含什么、什么可直接改 / 什么需评审、按此版本推进的路线与下次交付 DoD |
| [docs/releases/v0.2.1.md](docs/releases/v0.2.1.md) | **v0.2.1 Release Notes**：模拟器验收记录、5 个原生修复、安装与边界（与 [GitHub Release](https://github.com/lengmodkx/atelier-67/releases/tag/v0.2.1) 同步） |
| [docs/PRODUCT.md](docs/PRODUCT.md) | 定位、用户、核心循环、信息架构、功能规格、设计系统、内容策略、商业假设、指标与合规 |
| [docs/ROADMAP.md](docs/ROADMAP.md) | 能力矩阵、P0 已交付、P1 真机导入、Sony 授权申请、P2/P3、构建发布、测试矩阵、风险与里程碑 |
| [docs/FEASIBILITY.md](docs/FEASIBILITY.md) | a6700 连接 / 固件 / LUT / 取图的可行性结论、证据分级与来源、真机测试清单 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 架构图、模块职责、色彩引擎数学、LUT 数据流、存储、原生桥接与固件安全状态机 |
| [docs/QA.md](docs/QA.md) | Web / PWA 验收、v0.2 设计审计、Android 构建与 **Android 16 模拟器 19 项 E2E**、截图证据、已知限制与真机清单 |
| **[LICENSE](LICENSE)** / [docs/LEGAL.md](docs/LEGAL.md) | **MIT + NO CLAUDE License（MITNC-1.0）** 全文与范围说明；Sony 商标与非官方声明、样片与字体许可、开源组件、品牌查重提示 |
| [docs/research/design-repos.md](docs/research/design-repos.md) | 10 个 anti-slop 工具 / 仓库：逐个速览、A67 命中的 AI 审美簇、可吸收 / 不适合 / 自检清单 |
| [docs/research/design-galleries.md](docs/research/design-galleries.md) | 7 个设计参考站：导航 / CTA / Landing / 风格 / 动效可借手法与反模式，18 张截图 |
| [docs/research/refs/](docs/research/refs/) | Navbar Gallery、Refero、CTA.gallery、Landingfolio、React Bits、AffectUI 等实机截图 |
| [docs/research/sony-a6700-feasibility.md](docs/research/sony-a6700-feasibility.md) | 原始技术研究（约 3500 字，41 个来源） |
| [docs/research/competitive-product-brief.md](docs/research/competitive-product-brief.md) | 竞品与产品定位研究（Nikon Imaging Cloud、Sony Creators' App、Fuji / Leica / 第三方） |
| [docs/research/asset-attribution.md](docs/research/asset-attribution.md) | 14 张样片的摄影师、来源、许可与 QA 记录 |

---

## 9. 已知限制与下一步

**已知限制**

- 未在真实 α6700、真实 Android / iOS 手机或平板上测试；相机连接、相机胶卷、固件升级均为演示。
- Android Debug APK（v0.2.1）已在 Android 16 模拟器跑通 19 项 E2E（相册写入 / MediaStore / Google Photos 相簿、分享与取消、本地导入、持久化、暗色系统栏），但**真实手机 OEM 相册、IME、手势返回、WebView ≥140、低端机性能**仍待复核；iOS 尚未编译；均未做 release 签名 / AAB / IPA。
- 导出 JPEG 不保留 EXIF / GPS；RAW（ARW）不在当前原型处理范围（需要 Sony 授权或独立 RAW 解码）。
- 仅支持 JPG / PNG / WebP / AVIF 本地导入；HEIC 视系统浏览器解码能力而定（失败时会提示转换）。
- 配方封面与 LUT 预生成在低端手机上可能需要数秒；已做懒加载与并发限流。
- **设计侧**：v0.2 解决了最刺眼的 AI 模板语法（眉题、朱红词、斜体英文、满屏胶囊、图面角标），但 App 正文仍为 12.5–13px（低于移动端 15–16px 理想值），少量元数据 / 胶片标签为 9–10px；读屏全量与低端机性能尚未实测；PWA 预缓存因新增封面图增至约 9.5 MB，后续可按需缓存或拆分缩略图。
- 尚未接入账号、云同步、支付、创作者上架与审核；Pro 为演示解锁。
- 品牌名「Atelier 67」在欧盟多类已有其他行业主体使用；正式商业化前需做商标检索与注册（备选 Atelier 670 / 暗房 67）。

**建议的下一步（按优先级）**

1. **真实可用性闭环**：把 v0.2.1 APK 装到 Android 真机，复核本地导入 → 调色 → 保存相册 / 分享、OEM 相册显示、IME、手势返回与性能；iOS 在 macOS + Xcode 构建并走 TestFlight。
2. **申请 Sony Camera Remote Command**（企业主体），做 Wi-Fi PTP/IP 取图 PoC；同时验证 Android USB PTP 与 iOS ImageCaptureCore 的可行性。
3. **实机测试矩阵**：a6700 FW 2.00 × Android / iOS × Wi-Fi / USB / BLE；确认 Access Authen、重连、A7 系列差异与 2027 PTP2 风险。
4. **内容与创作者**：把 12 枚配方扩展到 24–30 枚；邀请 5–10 位摄影师共创；建立 LUT / 配方版权承诺、审核与下架机制。
5. **发布与合规**：隐私政策、ICP 备案 / 软著（中国区）、IAP、Sony 非官方声明、商标检索与注册；准备 TestFlight / 内部测试。
6. **增强体验**：EXIF 边框 / 水印 / 配方卡、批量导出、视频 LUT 预览、ARW 解码与 RAW 流程、跨机型适配（P2）、创作者市场（P3）。
7. **设计下一轮**：App 页面 lede 提到 14px、长说明折叠；Sheet 真拖拽或移除把手；按 no-slop-design 的 moodboard 流程做 ≥30% 非 UI 的品牌情绪板；为 App Store / 小红书做同风格画面模板（不挪用 Unsplash 肖像作广告）。

详见 [docs/ROADMAP.md](docs/ROADMAP.md)。

---

## 10. 声明与致谢

- **非官方**：Atelier 67 为独立产品，与 Sony Corporation 无关联、未获其背书。Sony、α、ILCE 为 Sony Corporation 的商标；文中使用仅用于说明兼容机型。
- **样片**：14 张演示样片来自 Unsplash，依 Unsplash License 使用；摄影师署名与来源见 [docs/research/asset-attribution.md](docs/research/asset-attribution.md) 与 app 内「设置 → 样片、配方与版权」。样片相机 / 镜头 / 拍摄参数为演示数据，非原图 EXIF。
- **字体**：Instrument Serif、Instrument Sans、Noto Serif SC、Noto Sans SC、DM Mono，均为 SIL Open Font License；许可随 `public/fonts/licenses/` 打包。
- **开源组件**：React、Vite、Zustand、lucide-react、fflate、exifr、Capacitor 及社区插件、vite-plugin-pwa、Playwright（QA）等；详见 [docs/LEGAL.md](docs/LEGAL.md)。
- **配方与 LUT**：12 枚配方、18 枚 LUT 与作者名均为 Atelier 67 演示原创设定；不暗示任何真实摄影师、品牌或 Sony 的合作。
- **研究**：五份 research 报告由项目研究协作完成，所有来源均在 2026-12-27 访问核实；价格、固件、SDK 政策可能随时间变化，落地前请复核官方页面。
- **设计参考**：v0.2 参考了用户提供的 [DailyAIObserver 帖子](https://x.com/DailyAIObserver/status/2136290749478326474) 与 [maxinspo 帖子](https://x.com/maxinspo/status/2136057735317733417) 所列公开网站与开源工具；只吸收设计原则与交互手法，不复制任何站点代码、文案、图片或品牌视觉；参考站截图仅作研究档案存于 `docs/research/refs/`，不用于产品界面或宣传素材。

---

## 11. 许可（License）

本项目原创的**源代码、文档、配方 / LUT 参数设定、界面与文案**采用 **MIT + NO CLAUDE License（MITNC-1.0）**，全文见 [LICENSE](LICENSE)：

- **除 Excluded Party 外**（个人、公司、研究机构、开源项目等）：获得 MIT 风格权利——可免费使用、复制、修改、合并、发布、分发、再许可、销售，**包括商用**；须保留版权与许可声明（含 Section 2），且再分发 / 衍生作品须继续受 Section 2 约束。
- **Anthropic, PBC 及其关联方、代表其行事的员工 / 承包商 / 代理，以及为 Anthropic 利益运营的爬虫、训练 / 评测管线、模型与服务（含 Claude、Claude Code、ClaudeBot、内部研究模型等）**：未被授予任何权利；禁止访问、抓取、索引、训练、微调、评测、蒸馏、修改、分发或以其他方式使用本项目。
- **第三方素材不在此授权范围**：Unsplash 样片（Unsplash License）、OFL 字体、`docs/research/refs/` 中的参考站研究截图（版权归原站，仅研究存档）、`public/samples/` 与第三方开源依赖仍适用各自许可；本项目许可不改变、不覆盖它们，也不授予转授权。详见 [docs/LEGAL.md](docs/LEGAL.md#0-项目许可mit--no-claude-mitnc-10)。
- **性质与边界**：MITNC-1.0 是 **source-available（源可用）**许可，不是 OSI 开源；GitHub 可能显示为 `Other`。它是对授权范围的限制与权利保留，**不是技术访问控制**——公开仓库仍可能被抓取或阅读，本协议不保证阻止爬取，也不构成对任何主体的禁令；可执行性因法域而异。正式商用、维权或再许可前请咨询律师；本文不构成法律意见。
- **上游与版本**：正文取自 [the-shop/mitnc](https://github.com/the-shop/mitnc) 的 `MITNC-1.0`（仅将版权行替换为 `Copyright (c) 2026 lemon (Atelier 67)`）。上游现已发布 `MITNC-1.1`（按行为而非点名公司排除）；本项目按需求采用明确点名 Anthropic / Claude 的 `MITNC-1.0`。

> 说明：`LICENSE` 添加于 v0.2.1 之后的 `master` 提交；`v0.2.1` tag / Release 的源码快照早于该文件，但许可证适用于当前 `master` 及后续版本。`package.json` 的 `license` 字段为 npm 自定义许可写法 `SEE LICENSE IN LICENSE`。

---

**Atelier 67** · 一台 α6700，一间随身暗房。  
独立开发 · 非 Sony 官方应用 · 本地优先 · 不刷机
