# QA 验收报告

> 版本：v0.2.1 “Cover Story” + Android 模拟器验收（2026-12-27，含 v0.1 全部验收）｜ 环境：Windows 11、Node v22.20、npm 10.9.3、Playwright 1.66（Microsoft Edge headless）、Android 16 (API 36) 模拟器  
> 测试对象：开发服务器 `http://127.0.0.1:5173` 与生产预览 `http://127.0.0.1:4173`（`npm run build` + `npm run preview`）  
> **范围声明**：Web/PWA 测试在桌面 / 移动模拟浏览器中完成；**Android Debug APK（v0.2.1）已在 Android 16 (API 36)、Pixel 7 AVD、WebView 133 模拟器上安装并跑通 19 项 E2E 断言**（详见 §2.8）；**未在真实 Android 手机运行**；iOS 未编译；**未连接真实 α6700**。真实手机上的 OEM 相册 / 权限 / 状态栏 / 安全区 / 性能仍需验收，清单见 [FEASIBILITY §7](FEASIBILITY.md#7-实机测试清单)。

---

## 1. 构建与静态检查

| 检查 | 结果 |
| --- | --- |
| `npm run typecheck`（`tsc --noEmit`） | ✅ 通过，0 错误 |
| `npm run build` | ✅ 通过；Vite 7.3.8；2342 modules（v0.2.1 最终构建） |
| 产物 | `dist/`；主 JS 582 KB（gzip 188 KB）；CSS 176 KB（gzip 31 KB）；字体子集 ~0.8 MB；6 张封面 + 12 张配方缩略图约 2 MB |
| PWA | ✅ `sw.js` + `workbox` 生成；预缓存 85 项 / 9,484 KB（含 14 张样片、封面与缩略图、字体）；`manifest.webmanifest` 名称、图标、主题色正确 |
| Service Worker | ✅ 生产环境 `navigator.serviceWorker.ready`；离线刷新后首页仍可渲染（`pwa-offline.png`） |
| 控制台 | ✅ 所有自动化流程中 0 个 console error / pageerror |
| 字体 | ✅ 子集化覆盖 1106 个字符；离线加载，无外部字体请求 |
| 样片 | ✅ 14 张、共 5.2 MB；无缺失 / 404 |
| **Android 构建** | ✅ `gradlew assembleDebug` BUILD SUCCESSFUL；产物 `release/Atelier67-v0.2.1-debug.apk`（22.32 MB）；`aapt2`：`studio.atelier67.app` / versionName 0.2.1 / versionCode 3 / minSdk 24 / targetSdk 36 / compileSdk 36；权限 `INTERNET`、`VIBRATE`、`DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` |
| **Android 模拟器 E2E** | ✅ Android 16 (API 36) / Pixel 7 AVD / WebView 133 / Google APIs；**19/19 断言通过**（启动、编辑、导出、相册、MediaStore、分享、取消分享、图库、固件、返回键、本地导入、持久化）；详见 §2.8 |
| iOS 构建 | ❌ 未编译（需 macOS + Xcode；Windows 环境） |

---

## 2. 自动化验收（Playwright）

测试脚本位于 `scripts/`，使用本机 Edge（`playwright-core` channel `msedge`）。运行方式：先启动开发服务器（部分脚本固定访问 5173）或生产预览（`test-final.mjs` / 截图脚本访问 4173），再 `node scripts/<name>.mjs`。

### 2.1 主流程

| 场景 | 脚本 | 结果 |
| --- | --- | --- |
| 首页 → 本周精选 → 调色台 → 对比 → 微调 → 导出 1080 px → 下载 JPEG → 作品入库 | `test-delete.mjs` / `test-editor.mjs` | ✅ 下载 `DSC06712_Atelier67_海雾.jpg`；`sharp` 校验 **720×1080 JPEG**；成功页显示 0.25 MB、图库 +1 |
| 首页 → 精选配方 → 调色台 → 导出原始尺寸 → 下载 | `test-editor.mjs` | ✅ 下载 `DSC06718_Atelier67_金阳.jpg`（1334×2000 原片） |
| 色彩 → 配方详情 → 下载 `.cube` | `test-sheets.mjs` | ✅ 下载 `A67_sol-200.cube`；配方详情 / 机内参数 / App 说明完整 |
| 图库 → 相机胶卷 → 多选 → 模拟导入 → 完成页 → 去调色 | `test-library.mjs` | ✅ 2 张选中、进度、完成页、调色台加载「金阳」；0 错误 |
| 我的图库 → 作品 → 继续调整 | `test-editor2.mjs` | ✅ 从 `EditSnapshot` 还原「金阳」、强度 92%、颗粒 32、暗角 22；可继续调整 |
| 对比模式 | `test-editor2.mjs` | ✅ 分屏显示原图 / 调色后；分割线拖动从 50% → 25%；标签与手柄正常 |
| 保存自定义配方 → 「我的」显示 → 套用 | `test-editor2.mjs` | ✅ 保存「金阳 · 暖调实验」；「我的配方」出现；套用后调色台显示 `MY RECIPE`，LUT 来自 IndexedDB |
| 换图 | `test-editor2.mjs` | ✅ 从 s02 换到 s01；保留配方 / 微调；胶片条全部重渲染；分辨率与 EXIF 更新 |
| 导出原图 | `test-final.mjs` | ✅ 下载 `DSC06712.JPG`；图库原片可正常导出 |

### 2.2 LUT 市场、导入与持久化

| 场景 | 脚本 | 结果 |
| --- | --- | --- |
| LUT 市场 → 夜行城市 → 单枚下载 → 全部下载 → 套用 | `test-market.mjs` | ✅ 4 枚安装；单枚 / 全部下载状态正确；Toast 提示「已下载 3 枚」（已有 1 枚）符合预期 |
| SD 卡包导出 | `test-market.mjs` | ✅ 下载 `Atelier67_SD_LUT.zip`（462,655 字节）；解压检查：`Private/Sony/PRO/LUT/A67_neon-tide.cube` 等 4 枚 + `Atelier67_LUT_README.txt`；无多余 `.keep`；单字节短名 ≤63 字符；README 为 UTF-8 BOM |
| 导入 `.cube` | `test-market.mjs` | ✅ `sample-import.cube`（33³）导入成功；Toast「已导入 · 33³」；「我的」计数 +1；可套用 / 导出 / 删除 |
| Pro 包：锁定 → 体验解锁 → 全部下载 → 套用 | `test-more.mjs` | ✅ 锁定态按钮禁用、解锁后可下载 6 枚；「我的」显示 6 枚；可套用「金阳 200」 |
| 删除 LUT | `test-more.mjs` | ✅ 确认面板 → 移除；行数 6 → 5；IndexedDB 数据清除 |
| 刷新持久化（LUT + 自定义配方） | `test-reload.mjs` | ✅ 刷新后：4 枚 pack LUT + 1 自定义配方仍在；套用「午夜肖像」从 IndexedDB `.cube` 正常渲染；无错误 |
| 本地照片导入 + 刷新 | `test-local.mjs` | ✅ 导入 `portrait-window-light.jpg`：图库 6 件；本地原片 / 预览 blob 可用；刷新后 6 件且 6 张图片 `naturalWidth > 0` |
| 本地照片 PhotoSheet | `test-local.mjs` | ✅ 显示「本地导入 · 原片」、尺寸 1200×1800、EXIF 未记录字段以 — 显示、提示本机读取 |
| 删除原片级联 | `test-cascade.mjs` | ✅ 原片关联 1 件作品时，确认面板提示「关联 1 件…同时移除」；确认后卡片 6 → 4（原片 + 作品一并移除）；已下载文件不受影响 |
| 重置演示数据 | `test-more.mjs` | ✅ 确认面板 → 重置后自动刷新；localStorage 状态：`lib=5, fw=1.03, luts=0, pro=false`；首页恢复初始 5 张在库 |

### 2.3 连接、固件与指南

| 场景 | 脚本 | 结果 |
| --- | --- | --- |
| Wi-Fi 连接面板：查看信息 → 断开 → 完成 | `test-camera.mjs` | ✅ 已连接态显示 SSID / IP / PTP-IP / 信号；断开后 Home / 连接行状态同步；相机端设置步骤 4 条；0 错误 |
| USB-C 连接 → 固件中心 | `test-camera.mjs` | ✅ 模拟连接后显示「已连接 · USB-C 高速」、演示速率 38 MB/s；固件中心检查清单识别 USB-C；固件 2.00 演示升级后版本变为 2.00、显示「已是最新」 |
| 蓝牙：解除配对 → 扫描配对 | `test-final.mjs` | ✅ 默认已配对；解除后「扫描并配对」1.2s 后恢复「已配对」；界面明确不传照片；0 错误 |
| 固件演示流程 | `test-camera.mjs` | ✅ 四阶段（下载 / 校验 / 写入 / 重启）进度、阶段高亮、百分比、锁定返回；完成页展示 1.03 → 2.00 与 2.00 更新记录；无错误 |
| 官方固件指南 → 返回固件中心 | `test-final.mjs` | ✅ Creators' App + SD 卡步骤、安全提示、官方链接；点「返回固件中心」回到固件页 |
| SD 卡 LUT 指南 | `test-final.mjs` | ✅ 四步导入、硬规则、监看 vs PPLUT、官方帮助链接、风险提醒 |
| 真机接入说明 | `test-sheets.mjs` | ✅ 今天可用 / 真机缺口 / 推荐路线 / 授权与安全；可从设置进入并「返回设置」 |
| 设置与关于 | `test-sheets.mjs` | ✅ 统计、Pro、5 条指南、演示数据、重置确认、版权与开源、外部入口 |
| 照片详情（原片 / 作品） | `test-sheets.mjs` / `test-delete.mjs` | ✅ 原片：DEMO EXIF、来源、开始调色 / 导出原图 / 删除；作品：配方、强度 / 颗粒 / 暗角、导出时间、EXIF、继续调整 / 分享预览 / 删除 |

### 2.4 响应式与展示

| 场景 | 结果 |
| --- | --- |
| 移动 390×844 @2x（Chromium 移动模拟） | ✅ 首页、色彩、图库、相机、调色台、全部 Sheet 与固件整屏正常；无横向溢出（`docW=390`） |
| 桌面 1440×1000 | ✅ Showcase 海报 + 手机框；左侧 4 个场景入口可切换 / 打开调色台；手机内所有页面正常；`26-desktop-editor.png` |
| 小屏 374px 以下 | 已加窄屏样式（标题 / 卡片 / 隐藏次要计数）；未做真机 320px 截图验收 |
| 键盘 / Esc / 返回 | ✅ Esc 关闭 Sheet / 调色台；升级中锁定；Android 返回键逻辑由 `onNativeBack` 接管（原生待实测） |

### 2.5 最终截图

`scripts/capture-final.mjs` 对生产构建自动生成 **30 张**最终截图到 `docs/screenshots/`（0 错误）：原有 27 个文件名全部更新为 v0.2 界面，另加 `28-home-ledger`、`29-home-contact`、`30-showcase-night`；v0.1 的 27 张基线截图保存在 `docs/screenshots/v0.1/`，用于 before / after 对照。代表截图：

| | |
| --- | --- |
| ![首页](screenshots/01-home.png) | ![桌面封面](screenshots/25-desktop-showcase.png) |
| ![调色台](screenshots/03-editor.png) | ![夜航封面](screenshots/30-showcase-night.png) |
| ![相机胶卷](screenshots/13-camera-roll.png) | ![固件更新](screenshots/21-firmware-updating.png) |
| ![桌面编辑](screenshots/26-desktop-editor.png) | ![真机接入](screenshots/24-realdevice-guide.png) |

### 2.6 v0.2 设计升级验收（Cover Story）

依据 [DESIGN.md](../DESIGN.md) 与两份设计研究（[design-repos](research/design-repos.md)、[design-galleries](research/design-galleries.md)），对 v0.1 做了一轮 art-direction 级重构并全量回归：

| 验收项 | 结果 |
| --- | --- |
| 信息架构 / 流程 / 数据不变 | ✅ Tab、Overlay、Editor、导入、导出、LUT、固件演示、重置全部复用；12 个流程测试重跑通过（脚本与复跑方式见 §5） |
| 桌面 Showcase | ✅ 改为封面照片 + 6 格胶片条 + 真实手机；顶栏 5 章节可导航；点胶片条切封面（夜航）；封面 CTA 进编辑器；导航与 App 状态联动；1440×1000 无滚动、无溢出 |
| 首页 | ✅ 62vh 封面 + Camera Ledger + 11 枚 Contact Strip + LUT 暗房段 + Recent；CTA 进编辑器、Contact Card 直接试色、最近作品无角标；修复最近作品横向初始偏移（取消 scroll-snap） |
| 色彩 / 图库 / 相机 / 固件 / 调色台 | ✅ 下划线 Tabs、文字分类、无角标照片卡、相机 Ledger、固件 CTA 与清单、编辑器对比控件；逐屏截图复核；0 控制台错误 |
| 可读性 / 对比 | ✅ `--muted` 4.26→5.3:1；`--muted-2` 2.58→4.6:1；主按钮白字 3.78→4.8:1；暗底说明 ≥0.68–0.82；App 页面 lede 12.5px、卡片描述 12px、元数据 10–10.5px；输入 16px |
| 字体 / 模板语法 | ✅ 移除主页面眉题 12 处、标题朱红词 4 处、主标题斜体英文后缀 6 处、图面角标/胶囊 12+ 处；配方英文名改 mono；`INTENSITY` 重复标签移除；`VOL. 01` / `LIGHT, KEPT.` 删除 |
| 触控 / 键盘 / 读屏 | ✅ Sheet 焦点陷阱 + 焦点恢复；Compare `role=slider` + ←/→/Home/End + 44px 手柄；IME Enter 守卫；icon button 40–42px；按钮 44–48px；`aria-pressed` / `aria-current` 保留 |
| 动效 / 降级 | ✅ 新样式无 `transition: all`；hover 门控；`--ease-out` / `--ease-drawer`；reduced-motion 关闭封面 reveal、保留 100ms 过渡 |
| 响应式 | ✅ 390×844（无横向溢出）、1440×1000；1024–1240 桌面压缩规则与 ≤820 高度规则已写；未做 320px 实机截图 |
| 运行态字号审计 | ✅ `scripts/font-audit.mjs`：Home 12→8 组、Color 6→4 组、Camera 17→10 组、Editor 7→4 组为 `<10px`（剩余为印章微字、SVG 标注、编号、计数、日期等元数据） |
| 构建 / 原生同步 | ✅ `npm run typecheck`、`npm run build`、`npx cap sync` 通过；字体重新子集化；`android/` 与 `ios/` 静态资源与 `dist` 同步；仍无原生编译 |

**v0.2 新增 / 修复的问题**（接 §3）：

| # | 问题 | 修复 |
| --- | --- | --- |
| 18 | 全站命中 AI 审美簇：每屏眉题 + 朱红词 + 斜体英文 + 满屏胶囊 + 图面角标；Showcase 用 4 条同构 feature 行靠隐藏内容保首屏 | 重写 Showcase 为 Cover Story；Home/Color/Camera/Firmware/Editor 去装饰语法；新建 `redesign.css` 与 `DESIGN.md` |
| 19 | 对比度不达 AA：纸底 muted 4.26 / muted-2 2.58，白色主按钮 3.78；Showcase cream 0.32–0.46 | 新色彩 token；按钮与红字 `#C93D20`；暗底文字提亮；Showcase 全部 ≥0.62–0.96 |
| 20 | 282 处功能字号 <11px；调色台 6–6.5px 角标；Showcase 8–9px | 关键功能字号上调；对比标签 9.5px、胶片 10px、按钮 11.5–14px；审计复核 |
| 21 | Sheet 无焦点陷阱；中文 IME Enter 会误保存；Compare 仅指针、手柄 34px；`touch-action:none` 常态吞滚动 | Sheet Tab 循环 + 焦点恢复；`isComposing` 守卫；`role=slider` + 键盘 + 44px；仅 compare / hold 禁 touch-action |
| 22 | Home 新 Recent 横向滚动初始偏移 142px（scroll-snap 导致） | 取消 recent-scroll 的 scroll-snap 与 scroll-padding；初始 `scrollLeft=0` |
| 23 | 配方卡图面堆叠「新配方 / 试色 / info」三个元素；图库「已在图库」文字胶囊压在图上；作品有 3 种角标 | 图面最多 1 个操作；图库改「圈 / 红圈勾 / 奶油圆勾」；作品状态移到图注；配方 info 移入标题行 |
| 24 | 图库标题「你的光，都 / 在这里。」孤字换行；Home 页脚折行；`我的 A6700` 大写变形 | 标题显式两行；页脚缩排；移除 `text-transform` |
| 25 | 移动端 `<img>` 封面/缩略图首次渲染慢，且 Showcase 需与 App 一致 | `scripts/generate_heroes.ts` 用真实引擎预渲染 6 封面 + 12 缩略图到 `public/hero/` |
| 26 | 相机页 / 固件页残留 `BATTERY` `SAFETY FIRST` `WHAT'S NEW` 等全大写 mono 装饰；CTA 文案「下载并安装」易误解 | 改为中文功能标签；CTA 改「演示升级到 2.00」；Pro CTA 改「解锁大师胶片 6 枚」；主按钮去箭头 |

### 2.7 原生构建验收（Android Debug · v0.2.1）

| 项 | 结果 |
| --- | --- |
| 工具链 | JDK 21.0.11（`D:\develop\java\openjdk21`）；Android command-line tools 13114758；Android SDK `platforms;android-36`、`build-tools;36.0.0`、`platform-tools`；Emulator 37.3.10；system image `system-images;android-36;google_apis;x86_64`；Gradle 8.14.3（wrapper）；AGP 8.13.0；Capacitor 8.7.2 |
| 命令 | `cd android && gradlew.bat assembleDebug --no-daemon`；复现脚本 `scripts/build-android.ps1`（含写入 `local.properties`、复制到 `release/`、输出 SHA-256） |
| 结果 | ✅ BUILD SUCCESSFUL；335 tasks；debug 签名（Android debug keystore） |
| 产物 | `release/Atelier67-v0.2.1-debug.apk`（22.32 MB）；包名 `studio.atelier67.app`；`versionName 0.2.1` / `versionCode 3`；minSdk 24 / targetSdk 36 / compileSdk 36 |
| SHA-256 | `50167ac1a0e621f08a463b4b7fa58948cf76cf03ff6f10823d4276259df57759`（本机 debug 构建；重新构建会因签名时间戳变化） |
| 静态校验 | `aapt2 dump badging`：label `Atelier 67`；权限仅 `INTERNET`、`VIBRATE`、AndroidX 动态接收器内部权限；未申请相册 / 蓝牙 / 位置权限（`@capacitor-community/media` 走 MediaStore app 相册；模拟器已验证可见，见 §2.8） |
| 改动 | v0.2.1 相对 v0.2.0：新增 `AppChromePlugin`（Android 15+ 状态栏/导航栏底色随页面）；`SystemBars.insetsHandling: 'native'`（消除 Capacitor 安全区注入竞态报错）；编辑态导出说明、分享取消处理；版本 0.2.1 / versionCode 3 |
| 未验证 | 未在真实 Android 手机运行；未测 OEM 相册 / 权限拒绝 / 低端机性能 / WebView ≥140 的 edge-to-edge 路径；未做 release 签名 / AAB；iOS 未编译 |
| 备注 | `android/local.properties`、`release/`、模拟器 AVD 均在仓库外或 gitignore，不随仓库分发；`npm run preview` / 模拟器均属本机验证环境 |

### 2.8 Android 模拟器验收（v0.2.1 · Android 16 · 2026-12-27）

**环境**：Windows 11（WHPX 可用）、AMD Ryzen 9 7945HX、JDK 21、Android Emulator 37.3.10、AVD `atelier67_api36`（Pixel 7 / 1080×2400 @420dpi / 4 GB RAM / 6 核 / `-no-window -gpu swiftshader_indirect`）、Android 16 (API 36)、Google APIs x86_64、系统 WebView 133.0.6943.137。APK：`release/Atelier67-v0.2.1-debug.apk`。  
**驱动方式**：`adb` 负责安装 / 清理数据 / 原生截图 / 返回键 / 分享面板 / 文件选择器 / MediaStore 校验；WebView 通过 `adb forward` + raw CDP 驱动（`scripts/android-cdp.mjs` + `scripts/test-android.mjs`，一键复跑：`scripts/run-android-test.ps1`）。截图存于 [`android/`](screenshots/android/)。

| # | 验收项 | 结果 | 证据 |
| --- | --- | --- | --- |
| 1 | 冷启动、Splash、首页封面与 Camera Ledger 在原生 WebView 渲染 | ✅ | `android/01-launch.png`、`02-color-native.png` |
| 2 | 首页 CTA 进入调色台（金阳，1334×2000 样片） | ✅ | `android/04-editor-native.png`、`22-editor-dark-native.png` |
| 3 | 对比模式分割手柄渲染；微调 Sheet 开合 | ✅ | `android/05-compare-cdp.png`、`06-adjust-cdp.png` |
| 4 | 导出到手机相册；完成页显示「已保存到相册 · Atelier 67 · 已存入我的图库」 | ✅ | `android/07-export-options-cdp.png`、`08-export-result-native.png` |
| 5 | **真实写入**：相册目录出现 JPEG；拉回文件为 1334×2000 / 702,614 bytes；MediaStore 已索引；**Google Photos 出现「Atelier 67」相簿并显示作品** | ✅ | `android/23-google-photos-album.png`；`/sdcard/Android/media/studio.atelier67.app/Atelier 67/DSC06718_Atelier67_金阳.jpg` |
| 6 | 系统分享面板打开（ChooserActivity，带图片预览与标题「逆光里 · 金阳」）；按返回取消后无错误 Toast、完成页保留 | ✅ | `android/09-share-sheet-native.png` |
| 7 | 「在图库中查看」打开刚保存的作品；我的图库数量 5→6；相机胶卷单选状态正确 | ✅ | `android/10-photo-sheet-cdp.png`、`11-library-native-cdp.png`、`12-camera-roll-cdp.png` |
| 8 | 相机 → 固件中心 → 演示升级（1.03→2.00）；升级中硬件返回键被拦截；完成后返回相机 | ✅ | `android/13-camera-cdp.png`、`14-firmware-cdp.png`、`15-firmware-flow-native.png`、`16-firmware-done-cdp.png` |
| 9 | 设置 → 真机接入指南；硬件返回键关闭 Sheet | ✅ | `android/17-settings-cdp.png`、`18-guide-cdp.png` |
| 10 | **本地导入**：原生 Android Photo Picker（单张授权，无存储权限弹窗）选择图片 → 导入成功，我的图库 6→7，标题/来源正确 | ✅ | `android/20-photo-picker.png`、`21-local-imported.png` |
| 11 | **持久化**：关闭并重启模拟器 + 覆盖安装新版 APK 后，图库 6 件、固件 2.00、最近配方等数据保留 | ✅ | `android/19-persistence-relaunch.png`（重启后我的图库） |
| 12 | 控制台：分享取消前 0 console error / 0 exception；取消分享时仅 Capacitor bridge 的插件拒绝日志（上游行为）；无应用级异常 | ✅ | `scripts/test-android.mjs` 19/19 PASS（复跑：`scripts/run-android-test.ps1`） |
| 13 | 编辑器沉浸式暗房：状态栏 / 导航栏与页面同为暗色、图标浅色，无白条 / 无「全屏提示」遮挡 | ✅ | `android/22-editor-dark-native.png` |

**模拟器测试中发现并修复的问题（已进入 v0.2.1）**：

| # | 问题 | 修复 |
| --- | --- | --- |
| 27 | 编辑器打开后状态栏为白底 + 浅色图标（不可见）：Android 16 强制 edge-to-edge，`StatusBar.setBackgroundColor()` 无效；调色台为暗房却顶着白条 | 新增 `AppChromePlugin`（Android 原生）：设置 `decorView` / WebView 窗口底色；编辑态 `SystemBars.setStyle(Dark)` + `#0B0A09`，退出恢复纸色 `#F0EBE1` + 深色图标；同时把主题 `windowBackground` 设为纸色，浅色页状态栏/导航栏与页面融合。**未隐藏系统栏**，避免触发 Android 首次「Viewing full screen」提示遮挡 |
| 28 | 启动/重载时 Capacitor 8.7.2 报 `Error injecting safe area CSS: Cannot read properties of null (reading 'style')`（`SystemBars.insetsHandling: 'css'` 在 `documentElement` 就绪前的注入竞态） | 将 `SystemBars.insetsHandling` 改为 `'native'`（WebView 133 下同样以内边距处理安全区，不再注入 CSS 变量）；重载后 console error = 0。WebView ≥140 时走 `viewport-fit=cover` + `env()` 路径，需真机复核 |
| 29 | 导出成功页在成功文案下仍显示「已尝试保存到系统相册；若未找到，请检查相册写入权限…」，与「已保存到相册 · Atelier 67」矛盾 | 按投递结果分支：成功 →「已保存到系统相册「Atelier 67」；可在相册 / Google Photos 的「Atelier 67」相簿中查看…」；分享 → 分享面板说明；Web → 下载说明 |
| 30 | 在系统分享面板按返回取消后，应用弹错误 Toast「无法打开分享面板」（`Share.share` 以 `Share canceled` reject）；Capacitor bridge 还会记录一条 `[object Object]` console.error | `shareBlobFile` 识别 `cancel` → 返回 `{ mode: 'cancelled' }`，不弹错误 Toast、保留完成页；自动化测试将上游 bridge 日志与真实错误分开断言 |
| 31 | `@capacitor-community/media` 在 Android 上把照片写入 `Android/media/<pkg>/Atelier 67`（并非 `Pictures/`）；仅按 `Pictures/Atelier 67` 检查会误判失败 | 确认该目录由 MediaStore 索引：文件可拉回、MediaStore 有记录、Google Photos 显示「Atelier 67」相簿；测试改为校验真实相册路径 + MediaStore + 拉回文件；文案明确「相册 / Google Photos 的 Atelier 67 相簿」 |

**模拟器仍未覆盖**：真实手机 OEM 相册（小米 / 三星 / 华为等）是否把 `Android/media/.../Atelier 67` 显示为独立相簿；Android 13–15 的权限/MediaStore 行为；WebView ≥140 的 edge-to-edge 与 `env(safe-area-inset-*)` 路径；真实触控 / 手势返回（本测用硬件返回键）、键盘弹出与 IME、软键盘遮挡输入框；低端机导出耗时 / 内存；系统分享「发送到其他 App」的实际投递；release 签名 / AAB；iOS 全流程。**以上请在真实手机安装后复核**。

---

## 3. QA 过程中发现并修复的问题

| # | 问题 | 修复 |
| --- | --- | --- |
| 1 | 首页「最近作品」初始被横向滚动 160px（演示作品异步插入触发 scroll anchoring） | `overflow-anchor: none` + `scroll-padding: 0 20px`；首项完整显示 |
| 2 | 移动端页面可横向滚动（展示层巨型 `67` 装饰伪元素溢出） | 移动断点隐藏 `.stage::after` 并 `overflow: hidden`；`docW=390` |
| 3 | 深色「微调」面板滑杆轨道不可见（CSS 变量被更高优先级覆盖） | 提高 `input.range.ed-range` 选择器优先级；轨道可见 |
| 4 | 演示作品 PhotoSheet 把模拟参数标为「读取自原文件」 | 按 `sourceRef` / 原片判断 `isDemo`；编辑作品同样显示「演示拍摄参数」 |
| 5 | 演示作品提示「原片仍保存在图库」不准确（样片原片实际在相机胶卷） | 按 `sourceRef` 区分「我的图库 / 演示相机胶卷」 |
| 6 | SD 卡 ZIP 含 `.keep` 空文件、中文 README 文件名可能在部分解压器乱码 | 移除 `.keep`；README 改为 ASCII 文件名 + UTF-8 BOM |
| 7 | 配方下载 Toast 文件名与真实文件不一致 | 统一为 `makeCubeFileName()` 的 `A67_*.cube` |
| 8 | 切换色彩 / 图库子标签后滚动位置停留 | `colorTab` / `libraryTab` 变化时滚动回顶部 |
| 9 | 分类 chip 行左侧被裁切 | 修正负 margin；padding 与页面一致 |
| 10 | 配方详情导出副标题顺序为「配方 · 照片」 | 改为「照片 · 配方」 |
| 11 | 导入中缩略图全部提前打勾 | 仅在 `idx < currentIndex - 1` 标完成，当前项高亮 |
| 12 | 自定义配方 / 已安装 LUT 在胶片条末尾不可见，包内 LUT 未进入胶片条 | 胶片条顺序调整为：我的配方 → 全部已安装 LUT（含包内与导入）→ 12 配方；套用 LUT 时选中项位于可见区首位 |
| 13 | `指南` 中「a6700 不适配 ScalarWebAPI」表述过于绝对 | 改为「第三方报告不提供可用路径」，区分证据等级 |
| 14 | SD 指南「不要混放 BODYDATA.DAT」语义不清 | 改写为：固件升级时根目录只能有唯一 BODYDATA.DAT，单独准备 |
| 15 | 导入测试首次失败：测试假设 BLE 初始未配对 | 应用默认已配对；更新脚本先解除再配对，验证双向状态机（非应用缺陷） |
| 16 | 级联删除测试首次误点到作品而非原片 | 精确匹配标题后验证 6 → 4 与关联提示（非应用缺陷） |
| 17 | 2.00 亮点把「从 Creators' App 升级」写成 2.00 新增能力；SD 指南误写 CFexpress（a6700 仅 SD 卡槽） | 亮点改为「配套 Creators' App 2.9.0 及以上版本 / 通知」，App 内升级作为后续能力单列；删除 CFexpress 表述 |
| 27 | 编辑器状态栏白底 + 浅色图标不可见（Android 16 edge-to-edge 下 `StatusBar.setBackgroundColor` 无效） | 新增 `AppChromePlugin` 设置窗口底色；编辑态深色系统栏 + 浅色图标，浅色页恢复纸色；不隐藏系统栏，避免全屏提示；详见 §2.8 |
| 28 | 启动时 Capacitor 安全区 CSS 注入竞态报错 | `SystemBars.insetsHandling: 'native'`；console error 清零 |
| 29 | 导出成功页仍显示「检查相册写入权限」警告 | 按投递模式分支显示文案 |
| 30 | 取消系统分享后弹错误 Toast | 识别 `Share canceled` → `cancelled`，不弹错误 |
| 31 | 相册校验误判（MediaStore app 相册路径非 `Pictures/`） | 校验真实路径 + MediaStore + 拉回文件 + Google Photos 相簿；文案写清位置 |

---

## 4. 未覆盖 / 待实机验证

| 项 | 状态 | 说明 |
| --- | --- | --- |
| 真实 α6700 连接（Wi-Fi / USB / BLE） | ❌ 未测试 | 当前为演示；P1 需 Sony 授权与原生插件 |
| 真实固件写入 | ❌ 未测试 / 未实现 | 仅官方渠道引导；演示流程不触碰硬件 |
| Android 构建 & 模拟器 | ✅ **v0.2.1 Debug APK 已在 Android 16 模拟器跑通 19 项断言**（编辑 / 导出 / 相册 / 分享 / 本地导入 / 持久化 / 返回键 / 固件演示） | 见 §2.8；APK `release/Atelier67-v0.2.1-debug.apk` |
| Android 真机 | ⚠️ **未在真实手机运行** | 安装 `release/Atelier67-v0.2.1-debug.apk` 到 Android 7+ 真机；复核 OEM 相册 / 权限拒绝 / 触控与手势返回 / IME / 状态栏与安全区 / WebView ≥140 / 性能；再补 release 签名 / AAB |
| iOS 构建 & 真机 | ❌ 未编译 | 需 macOS + Xcode；验证 SPM 插件、相册 add-only 权限、Web Share 回退、刘海 / 灵动岛安全区、Share 面板 |
| 原生保存相册 / 分享 | ✅ 模拟器已验证（Android 16 / WebView 133） | 保存至 `Atelier 67` 相簿并进 MediaStore / Google Photos；分享面板打开并取消；真实 OEM 相册与「发送到其他 App」仍待真机 |
| Web Share 实际分享 | ⚠️ 仅 API 可用性 | headless 下未完成真实系统分享；移动浏览器不同版本行为需验证 |
| HEIC / 超大图 / 24MP+ | ⚠️ 未覆盖 | 仅测试 1200×1800 与 1334×2000 样片；本地导入上限 40MB；HEIC 视浏览器解码能力 |
| 低端手机性能 | ⚠️ 未测 | CPU 渲染 4096px 导出可能数秒；已分块让出主线程；建议实测并考虑 WebGL2 快路径 |
| 设计 / 可读性残余 | ⚠️ 部分 | App 正文 12.5–13px 仍低于移动正文 15–16px；仍有少量 9–10px 胶片/计数元数据；未跑 axe 全量与读屏实测；`prefers-reduced-motion` 未做逐组件人工走查 |
| 设计素材缓存体积 | ⚠️ 已知 | PWA 预缓存 9.5 MB（含封面与样片）；后续可按需缓存 / 分离缩略图 |
| 离线首次安装 / 缓存更新 | ⚠️ 部分 | 已测已安装后的离线刷新；首次离线安装不适用；`autoUpdate` 更新策略需真机验证 |
| 极端数据量 | ⚠️ 未测 | 图库 100+ 张、IndexedDB 配额、localStorage 索引大小、大量 LUT 缓存 |
| 无障碍完整审计 | ⚠️ 部分 | 已有 aria / role / 焦点恢复 / reduced-motion；未跑 axe 全量扫描与读屏实测 |
| 浏览器矩阵 | ⚠️ 部分 | 仅 Edge（Chromium）桌面 / 移动模拟；Safari、Firefox、Samsung Internet 未测 |
| 支付 / 账号 / 云 / 创作者市场 | — | 未实现；Pro 为演示解锁 |

---

## 5. 如何复跑

```bash
# 1) 启动开发服务器（多数 test-*.mjs 访问 5173）
npm run dev

# 2) 另开终端运行流程测试（需要本机 Edge；Playwright 使用 channel: msedge）
node scripts/test-editor.mjs        # 调色台 + 原始尺寸导出
node scripts/test-editor2.mjs       # 再编辑 / 对比 / 微调 / 换图 / 保存配方 / 套用
node scripts/test-library.mjs       # 相机胶卷多选模拟导入
node scripts/test-market.mjs        # LUT 市场、单枚/全部安装、SD ZIP、导入 .cube
node scripts/test-camera.mjs        # 连接、USB、固件演示
node scripts/test-more.mjs          # Pro、删除 LUT、重置数据
node scripts/test-local.mjs         # 本地照片导入 + 刷新持久化
node scripts/test-reload.mjs        # LUT / 自定义配方刷新持久化
node scripts/test-delete.mjs        # 1080 导出 + 删除作品
node scripts/test-cascade.mjs       # 删除原片级联
node scripts/test-sheets.mjs        # 配方、设置、指南、照片详情
node scripts/test-final.mjs         # 导出原图、BLE、官方指南、PWA 离线（访问 4173）

# 3) 最终截图（访问 4173；先 npm run build && npm run preview）
node scripts/capture-final.mjs      # → docs/screenshots/*.png

# 4) 设计审计辅助
node scripts/font-audit.mjs         # 运行态 <10px 文本分组审计（访问 5173）
python scripts/check-links.py       # README / docs 相对链接与截图检查

# 5) Android 模拟器 E2E（需先启动 AVD 并构建 APK，见 docs/BASELINE.md §3）
powershell -ExecutionPolicy Bypass -File scripts/run-android-test.ps1   # 清数据→装 v0.2.1→启动→CDP E2E
```

**注意**：测试脚本会写入 `scripts/shots/`、`scripts/downloads/`（均在 `.gitignore`）；`test-local.mjs` 依赖 `public/samples/portrait-window-light.jpg`；`test-market.mjs` 依赖 `scripts/sample-import.cube`。Android 测试使用已安装的 debug APK、系统 WebView 调试端口、`adb` 与 Edge 无关；模拟器启动命令见 [BASELINE §3](BASELINE.md#3-按这个版本做的路线)。

---

## 6. 发布前必须完成的验收门

1. **原生真机**：Android / iOS 各至少 2 台设备（含一台 iOS 刘海屏、一台 Android 挖孔屏）跑通 §2 全部流程 + 相册 / 分享 / 权限 / 状态栏 / 安全区 / 返回键；Android 模拟器已完成 §2.8，真机重点复核 OEM 相册、IME、手势返回、WebView ≥140、性能。
2. **性能**：中端 Android 上 4096px 导出 ≤ 8s、1000px 预览拖动 ≥ 20fps；内存峰值不崩溃。
3. **相机实机**（若上线 P1）：按 [FEASIBILITY §7](FEASIBILITY.md#7-实机测试清单) 完成；未通过前，App 内保持「演示 + 官方导入」路径并明确说明。
4. **合规**：隐私政策、Sony 非官方声明、版权 / 商标检索、ICP / 软著（中国区）、商店数据安全表、IAP 配置。
5. **回归**：本报告 §2 全量重跑；`npm run typecheck` / `npm run build` 通过；Lighthouse PWA 基本项达标。

---

## 7. 结论

- **作为可交互原型**：Web / PWA 与 Android Debug 端功能闭环完整、视觉与文案达到交付水准；Web 端 12 个流程 0 控制台错误；Android 16 模拟器 19/19 断言通过（相册写入、MediaStore、Google Photos 相簿、分享、本地导入、持久化均实测）。
- **作为可上架商品**：仍需完成 iOS 编译、真实手机矩阵验收、release 签名 / AAB、P1 相机直连授权与实机测试、支付 / 账号 / 合规与内容版权体系；请勿把当前演示的连接 / 固件流程当成真机能力对外宣传。
