# QA 验收报告

> 版本：v0.4.1 “手机直出 · 本地照片”真机验证补丁（2026-12-28，含 v0.1 / v0.2 / v0.2.1 / v0.3 / v0.4.0 历史验收）｜ 环境：Windows 11、Node v22.20、npm 10.9.3、Playwright 1.66（Microsoft Edge headless）、Android 16 (API 36) 模拟器、**Xiaomi 2407FRK8EC 真机（Android 17 / API 37 / WebView 159）**  
> 测试对象：开发服务器 `http://127.0.0.1:5173` 与生产预览 `http://127.0.0.1:4173`（`npm run build` + `npm run preview`）  
> **范围声明**：Web/PWA 测试在桌面 / 移动模拟浏览器中完成；**Android Debug APK（v0.4.1）已在 Android 16 (API 36)、Pixel 7 AVD、WebView 133 模拟器上跑通 35/35 项 E2E 断言**（§2.10 / §2.11）；并首次在 **Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159）真机**完成直出相机权限、真实摄像头、相册、本地照片、边框、分享与返回键实测（§2.11）。**仅此 1 台真机**；其它 Android 机型与 **iOS 未测**；**未连接真实 Sony 相机**；无线连接 / 相机读取为演示；直出相机只用**手机摄像头 / AVD 虚拟摄像头**，不是 Sony 相机取景。真实手机与 Sony 相机实机清单见 [FEASIBILITY](FEASIBILITY.md) 与 [全系连接研究](research/sony-multicamera-connectivity.md)。

---

## 1. 构建与静态检查

| 检查 | 结果 |
| --- | --- |
| `npm run typecheck`（`tsc --noEmit`） | ✅ 通过，0 错误 |
| `npm run build` | ✅ 通过；Vite 7.3.8（v0.4.0 最终构建） |
| 产物 | `dist/`；主 JS 637.58 KB（gzip 205.31 KB）；CSS 197.89 KB（gzip 34.70 KB）；字体子集 ~0.8 MB；6 张封面 + 12 张创意外观缩略图约 2 MB |
| PWA | ✅ `sw.js` + `workbox` 生成；预缓存 85 项 / 9,570.02 KiB（含 14 张样片、封面与缩略图、字体）；`manifest.webmanifest` 更新为「Atelier 67 — Sony 相机影像工坊」 |
| Service Worker | ✅ 生产环境 `navigator.serviceWorker.ready`；离线刷新后首页仍可渲染（`pwa-offline.png`） |
| 控制台 | ✅ 所有自动化流程中 0 个 console error / pageerror |
| 字体 | ✅ 子集化覆盖新文案用字（含边框 / 全系 / 机型名）；离线加载，无外部字体请求 |
| 样片 | ✅ 14 张、共 5.2 MB；无缺失 / 404 |
| **Android 构建** | ✅ `gradlew assembleDebug` BUILD SUCCESSFUL；产物 `release/Atelier67-v0.4.1-debug.apk`（22.35 MB）；`aapt2`：`studio.atelier67.app` / versionName 0.4.1 / versionCode 6 / minSdk 24 / targetSdk 36 / compileSdk 36；权限 `INTERNET`、`VIBRATE`、**`CAMERA`**、`DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`；`camera` / `camera.autofocus` 为 `uses-feature-not-required`；SHA-256 `ad8872b7d9f55e35e0226054a24513d3d7f8535178e3120d50e98b0fcf2a2d2a`；APK 内 JS/CSS 静态校验：含「直出相机 / 本地照片 / v0.4.1 DEMO / 手机摄像头」，不含「固件中心」 |
| **Android 模拟器 E2E** | ✅ Android 16 (API 36) / Pixel 7 AVD / WebView 133 / Google APIs；**35/35 断言通过**（v0.4.1 重跑；保留 v0.3 的 21 项 + **直出相机取景 / 快门直出 / 相册写入 / 本地照片 → 调色或加边框**）；详见 §2.10 / §2.11 |
| **Android 真机（首次）** | ✅ **Xiaomi 2407FRK8EC / Android 17 / API 37 / WebView 159 / HyperOS**：相机权限弹窗与拒绝回退、真实 Camera2 前后摄取景、夜航直出、相册 + MediaStore、直出 → 边框、HyperOS Photo Picker → 本地照片 → 调色 / 边框、硬件返回、分享与取消、v0.4.1 相册回退标签修复均实测；**仅 1 台真机、成像质量未评估（测试时画面暗）、其它 OEM / iOS 未测**；详见 §2.11 |
| iOS 构建 | ❌ 未编译（需 macOS + Xcode；Windows 环境） |

> 权限口径：上述为合并后的清单（`VIBRATE` / `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` 由 Capacitor 插件合并进入）；App 源码 `android/app/src/main/AndroidManifest.xml` 仅声明 `INTERNET`、`CAMERA` 与可选 `uses-feature`（camera / autofocus / USB Host，均 `required=false`）；iOS `Info.plist` 为相册 add-only、相机、本地网络与蓝牙用途文案（后两者为 P1 预留）。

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

### 2.3 连接与指南（v0.3 起无固件）

| 场景 | 脚本 | 结果 |
| --- | --- | --- |
| Wi-Fi 连接面板：查看信息 → 断开 → 完成 | `test-camera.mjs` | ✅ 已连接态显示 SSID / IP / PTP-IP / 信号；断开后 Home / 连接行状态同步；相机端设置步骤 4 条；0 错误 |
| USB-C 连接 / 断开 | `test-camera.mjs` | ✅ 模拟连接后显示「已连接 · USB-C 高速」、演示速率 38 MB/s；断开后状态同步；0 错误 |
| 蓝牙：解除配对 → 扫描配对 | `test-final.mjs` | ✅ 默认已配对；解除后「扫描并配对」1.2s 后恢复「已配对」；界面明确不传照片；0 错误 |
| 全系机型选择器 | `test-camera.mjs` | ✅ 29 款目录；搜索 `α7 V` → 选中后 hero / SSID / 蓝牙名 / 能力提示更新，SSH 必需标注；筛「电影机」→ FX30；0 错误 |
| 无固件入口 | `test-camera.mjs` / `test-android.mjs` | ✅ Home / Camera / 指南无「固件中心」「演示升级」；保留只读兼容性提示与「固件请使用 Sony 官方渠道」；v0.3 起已删除全部固件代码与测试 |
| SD 卡 LUT 指南 | `test-final.mjs` | ✅ 四步导入、硬规则、监看 vs PPLUT、官方帮助链接、风险提醒 |
| 真机接入说明 | `test-sheets.mjs` | ✅ 今天可用 / 真机缺口 / 推荐路线 / 授权与安全；可从设置进入并「返回设置」 |
| 设置与关于 | `test-sheets.mjs` | ✅ 统计、Pro、5 条指南、演示数据、重置确认、版权与开源、外部入口；v0.4.1 显示 `v0.4.1 DEMO` / `BUILD 0.4.1` |
| 照片详情（原片 / 作品） | `test-sheets.mjs` / `test-delete.mjs` | ✅ 原片：DEMO EXIF、来源、开始调色 / 导出原图 / 删除；作品：配方、强度 / 颗粒 / 暗角、导出时间、EXIF、继续调整 / 分享预览 / 删除 |

### 2.4 响应式与展示

| 场景 | 结果 |
| --- | --- |
| 移动 390×844 @2x（Chromium 移动模拟） | ✅ 首页、外观、边框、图库、相机、调色台、直出相机、全部 Sheet 正常；无横向溢出（`docW=390`） |
| 桌面 1440×1000 | ✅ Showcase 海报 + 手机框；左侧 5 个场景入口可切换 / 打开调色台；手机内所有页面正常（含直出相机）；`34-desktop-showcase.png`、`35-desktop-editor.png` |
| 小屏 374px 以下 | 已加窄屏样式（标题 / 卡片 / 隐藏次要计数）；未做真机 320px 截图验收 |
| 键盘 / Esc / 返回 | ✅ Esc 关闭 Sheet / 调色台 / 直出相机（直出处理中锁定 Esc）；Android 返回键逻辑由 `onNativeBack` 接管（直出相机优先关闭）；原生返回键在模拟器验证 |

### 2.5 最终截图

`scripts/capture-final.mjs` 对生产构建自动生成 **42 张** v0.4.1 最终截图到 `docs/screenshots/`（0 错误）：v0.3 的 36 张全部重拍，新增 `37-capture-live`、`38-capture-result`、`39-capture-to-frame`、`40-local-photosheet`、`41-camera-mobile`、`42-capture-error`。v0.2.1 的 30 张存档在 `docs/screenshots/v0.2.1/`，v0.1 的 27 张在 `docs/screenshots/v0.1/`；Android 模拟器截图 **29 个文件**在 `docs/screenshots/android/`（v0.2.1 的 24 张在 `android-v0.2.1/`），v0.4 新增 `25-capture-live-cdp.png`、`25-capture-live-native.png`、`26-capture-result-cdp.png`、`27-capture-export-file.jpg`、`28-local-photosheet-cdp.png`；另有 **4 张真机证据**在 [`docs/screenshots/android-real/`](screenshots/android-real/)（v0.4.1 真机验证，去隐私：`01-album-fallback-result.png`、`02-local-photosheet.png`、`03-permission-denied.png`、`04-album-raw-sheet.png`）。v0.3.0 的 36 张 Web 截图可在 git tag `v0.3.0` 查看。**Web / 模拟器直出截图使用虚拟摄像头**（Web：ffmpeg Y4M 海岸样片 + Chromium fake device；Android 模拟器：AVD 虚拟后置摄像头），仅用于展示界面与流程，不代表真实手机相机成像。Android 模拟器的 `25-capture-live-native.png` 是原生截屏（可见虚拟摄像头彩条画面与夜航选中态）；`25-capture-live-cdp.png` 的取景区域为黑，因为 CDP 截屏抓不到 WebView 的 `<video>` SurfaceView（界面叠加层正常）。深色真机实拍画面 / 个人相册内容未入库。代表截图：

| | |
| --- | --- |
| ![直出相机](screenshots/37-capture-live.png) | ![直出成片](screenshots/38-capture-result.png) |
| ![直出→边框](screenshots/39-capture-to-frame.png) | ![本地照片](screenshots/40-local-photosheet.png) |
| ![首页](screenshots/01-home.png) | ![桌面封面](screenshots/34-desktop-showcase.png) |
| ![边框工作室](screenshots/26-frame-studio.png) | ![参数铭牌](screenshots/27-frame-spec.png) |
| ![Sony 全系](screenshots/23-camera-picker.png) | ![相机页手机入口](screenshots/41-camera-mobile.png) |
| ![胶片齿孔](screenshots/28-frame-film.png) | ![相机回退](screenshots/42-capture-error.png) |

| 真机 · 相册回退结果（v0.4.1，Unsplash 样片） | 真机 · 本地照片 PhotoSheet |
| --- | --- |
| ![真机相册回退](screenshots/android-real/01-album-fallback-result.png) | ![真机本地照片](screenshots/android-real/02-local-photosheet.png) |
| Xiaomi Android 17：从相册选片直出，结果标「手机相册」、原片记「相册原片」，无 Toast 遮挡、控制台 0 报错 | 真机 HyperOS Photo Picker 导入 1200×1800 样片；数字文件名回退为「本地照片 · 12.28 16:43」 |

| 真机 · 拒绝相机权限 | 真机 · 相册原片 PhotoSheet（v0.4.1） |
| --- | --- |
| ![真机拒绝权限](screenshots/android-real/03-permission-denied.png) | ![真机相册原片](screenshots/android-real/04-album-raw-sheet.png) |
| Android 17 拒绝后：错误卡 + 用系统相机拍 / 从相册选一张 / 重试 / 返回；video 0×0 | 相册回退原片：手机相册 / 来自相册 / 相册直出记录；不读源 EXIF、不编造参数 |

### 2.6 v0.2 设计升级验收（Cover Story，历史）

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

### 2.7 原生构建验收（Android Debug · v0.2.1，历史）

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

### 2.8 Android 模拟器验收（v0.2.1 · Android 16 · 2026-12-27，历史）

**环境**：Windows 11（WHPX 可用）、AMD Ryzen 9 7945HX、JDK 21、Android Emulator 37.3.10、AVD `atelier67_api36`（Pixel 7 / 1080×2400 @420dpi / 4 GB RAM / 6 核 / `-no-window -gpu swiftshader_indirect`）、Android 16 (API 36)、Google APIs x86_64、系统 WebView 133.0.6943.137。APK：`release/Atelier67-v0.2.1-debug.apk`。  
**驱动方式**：`adb` 负责安装 / 清理数据 / 原生截图 / 返回键 / 分享面板 / 文件选择器 / MediaStore 校验；WebView 通过 `adb forward` + raw CDP 驱动（`scripts/android-cdp.mjs` + `scripts/test-android.mjs`，一键复跑：`scripts/run-android-test.ps1`）。截图存于 [`android-v0.2.1/`](screenshots/android/)。

| # | 验收项 | 结果 | 证据 |
| --- | --- | --- | --- |
| 1 | 冷启动、Splash、首页封面与 Camera Ledger 在原生 WebView 渲染 | ✅ | `android-v0.2.1/01-launch.png`、`02-color-native.png` |
| 2 | 首页 CTA 进入调色台（金阳，1334×2000 样片） | ✅ | `android-v0.2.1/04-editor-native.png`、`22-editor-dark-native.png` |
| 3 | 对比模式分割手柄渲染；微调 Sheet 开合 | ✅ | `android-v0.2.1/05-compare-cdp.png`、`06-adjust-cdp.png` |
| 4 | 导出到手机相册；完成页显示「已保存到相册 · Atelier 67 · 已存入我的图库」 | ✅ | `android-v0.2.1/07-export-options-cdp.png`、`08-export-result-native.png` |
| 5 | **真实写入**：相册目录出现 JPEG；拉回文件为 1334×2000 / 702,614 bytes；MediaStore 已索引；**Google Photos 出现「Atelier 67」相簿并显示作品** | ✅ | `android-v0.2.1/23-google-photos-album.png`；`/sdcard/Android/media/studio.atelier67.app/Atelier 67/DSC06718_Atelier67_金阳.jpg` |
| 6 | 系统分享面板打开（ChooserActivity，带图片预览与标题「逆光里 · 金阳」）；按返回取消后无错误 Toast、完成页保留 | ✅ | `android-v0.2.1/09-share-sheet-native.png` |
| 7 | 「在图库中查看」打开刚保存的作品；我的图库数量 5→6；相机胶卷单选状态正确 | ✅ | `android-v0.2.1/10-photo-sheet-cdp.png`、`11-library-native-cdp.png`、`12-camera-roll-cdp.png` |
| 8 | 相机 → 固件中心 → 演示升级（1.03→2.00）；升级中硬件返回键被拦截；完成后返回相机 | ✅ | `android-v0.2.1/13-camera-cdp.png`、`14-firmware-cdp.png`、`15-firmware-flow-native.png`、`16-firmware-done-cdp.png` |
| 9 | 设置 → 真机接入指南；硬件返回键关闭 Sheet | ✅ | `android-v0.2.1/17-settings-cdp.png`、`18-guide-cdp.png` |
| 10 | **本地导入**：原生 Android Photo Picker（单张授权，无存储权限弹窗）选择图片 → 导入成功，我的图库 6→7，标题/来源正确 | ✅ | `android-v0.2.1/20-photo-picker.png`、`21-local-imported.png` |
| 11 | **持久化**：关闭并重启模拟器 + 覆盖安装新版 APK 后，图库 6 件、固件 2.00、最近配方等数据保留 | ✅ | `android-v0.2.1/19-persistence-relaunch.png`（重启后我的图库） |
| 12 | 控制台：分享取消前 0 console error / 0 exception；取消分享时仅 Capacitor bridge 的插件拒绝日志（上游行为）；无应用级异常 | ✅ | `scripts/test-android.mjs` 19/19 PASS（复跑：`scripts/run-android-test.ps1`） |
| 13 | 编辑器沉浸式暗房：状态栏 / 导航栏与页面同为暗色、图标浅色，无白条 / 无「全屏提示」遮挡 | ✅ | `android-v0.2.1/22-editor-dark-native.png` |

**模拟器测试中发现并修复的问题（已进入 v0.2.1）**：

| # | 问题 | 修复 |
| --- | --- | --- |
| 27 | 编辑器打开后状态栏为白底 + 浅色图标（不可见）：Android 16 强制 edge-to-edge，`StatusBar.setBackgroundColor()` 无效；调色台为暗房却顶着白条 | 新增 `AppChromePlugin`（Android 原生）：设置 `decorView` / WebView 窗口底色；编辑态 `SystemBars.setStyle(Dark)` + `#0B0A09`，退出恢复纸色 `#F0EBE1` + 深色图标；同时把主题 `windowBackground` 设为纸色，浅色页状态栏/导航栏与页面融合。**未隐藏系统栏**，避免触发 Android 首次「Viewing full screen」提示遮挡 |
| 28 | 启动/重载时 Capacitor 8.7.2 报 `Error injecting safe area CSS: Cannot read properties of null (reading 'style')`（`SystemBars.insetsHandling: 'css'` 在 `documentElement` 就绪前的注入竞态） | 将 `SystemBars.insetsHandling` 改为 `'native'`（WebView 133 下同样以内边距处理安全区，不再注入 CSS 变量）；重载后 console error = 0。WebView ≥140 时走 `viewport-fit=cover` + `env()` 路径，需真机复核 |
| 29 | 导出成功页在成功文案下仍显示「已尝试保存到系统相册；若未找到，请检查相册写入权限…」，与「已保存到相册 · Atelier 67」矛盾 | 按投递结果分支：成功 →「已保存到系统相册「Atelier 67」；可在相册 / Google Photos 的「Atelier 67」相簿中查看…」；分享 → 分享面板说明；Web → 下载说明 |
| 30 | 在系统分享面板按返回取消后，应用弹错误 Toast「无法打开分享面板」（`Share.share` 以 `Share canceled` reject）；Capacitor bridge 还会记录一条 `[object Object]` console.error | `shareBlobFile` 识别 `cancel` → 返回 `{ mode: 'cancelled' }`，不弹错误 Toast、保留完成页；自动化测试将上游 bridge 日志与真实错误分开断言 |
| 31 | `@capacitor-community/media` 在 Android 上把照片写入 `Android/media/<pkg>/Atelier 67`（并非 `Pictures/`）；仅按 `Pictures/Atelier 67` 检查会误判失败 | 确认该目录由 MediaStore 索引：文件可拉回、MediaStore 有记录、Google Photos 显示「Atelier 67」相簿；测试改为校验真实相册路径 + MediaStore + 拉回文件；文案明确「相册 / Google Photos 的 Atelier 67 相簿」 |

**模拟器仍未覆盖**：真实手机 OEM 相册（小米 / 三星 / 华为等）是否把 `Android/media/.../Atelier 67` 显示为独立相簿；Android 13–15 的权限/MediaStore 行为；WebView ≥140 的 edge-to-edge 与 `env(safe-area-inset-*)` 路径；真实触控 / 手势返回（本测用硬件返回键）、键盘弹出与 IME、软键盘遮挡输入框；低端机导出耗时 / 内存；系统分享「发送到其他 App」的实际投递；release 签名 / AAB；iOS 全流程。**以上请在真实手机安装后复核**。

### 2.9 v0.3 方向升级验收（2026-12-28）

依据 2026-12-28 用户方向调整，完成 v0.3.0 改造并全量回归：

| 验收项 | 结果 | 证据 |
| --- | --- | --- |
| ① 移除 App 内固件升级 | ✅ 删除 `FirmwareScreen` / `data/firmware.ts` / `firmware.css` / overlay / 指南 / store 动作 / 测试 / 截图；Camera、Home、Showcase、Settings、README、PRODUCT、ROADMAP、FEASIBILITY、LEGAL、QA 不再提供固件入口；Camera 页无「固件中心」按钮；仍保留只读兼容性提醒 | `20-camera-top.png`、`02-home-ledger.png`、`android/13-camera-cdp.png`；`test-android.mjs` 断言 `!body.innerText.includes('固件中心')` |
| ② Wi-Fi / 蓝牙连接 + 读取相机照片 | ✅ 连接中心改为 Wi-Fi / 蓝牙 / USB-C 三通道；蓝牙只配对 / 唤醒、不传图；读取相机照片 → 演示相机照片多选 → 导入；ConnectSheet / 指南按机型重写（CA / IEM、强制 SSH、不关闭认证）；`读取相机照片` CTA 入口 Home / Camera / Library | `20-camera-top.png`、`21-camera-read.png`、`16-camera-roll.png`、`18-import-progress.png`、`19-import-complete.png`、`25-realdevice-guide.png` |
| ③ 边框工作室（参考 GearFrame / 光影边框） | ✅ 6 款原创模板；相机参数 8 项可编辑 / 开关；定义边框（留白 / 底部 / 圆角 / 5 纸张 / 文字色 / 对齐 / 字号 / 参数排版 / 齿孔 / 印章 / 纸纹）；保存 / 套用 / 删除「我的边框」；JPEG / PNG 最长边 2000px；Canvas 预览与导出 WYSIWYG；`test-frame.mjs` **16 项全通过**（6 模板 hash 不同、改参数更新画布、JPEG 1170×2000 / 315,891 bytes、PNG 1170×2000 / 2.6MB、刷新后预设保留、PhotoSheet → 边框带入选片） | `26-frame-studio.png`、`27-frame-spec.png`、`28-frame-film.png`、`29-frame-gallery.png`、`30-frame-panel.png`、`31-frame-params.png`、`32-frame-exported.png`；`scripts/test-frame.mjs` |
| ④ Sony 全系 | ✅ 29 款代表机型目录（α1 II / α1 / α9 III / α7R VI / α7R V / α7 V / α7 IV / α7S III / α7C II / α7CR / α7C / α7 III / α7R IV / α9 II / α6700 / α6600 / α6400 / α6100 / ZV-E10 II / ZV-E10 / ZV-E1 / ZV-1 II / ZV-1 / FX3 / FX30 / FX2 / RX100 VII / RX10 V / RX1R III）；搜索 / 系列筛选 / 切换；SSH 必需、CA / IEM、Creative Look、SDK·Command 标注；hero / SSID / 蓝牙名 / 读片方式动态更新；文案统一「Sony 全系 / 为 Sony 相机而生」；样片演示 EXIF 覆盖 5 款机型 | `22-camera-models.png`、`23-camera-picker.png`、`24-camera-a7v.png`、`05-color-looks.png`、`34-desktop-showcase.png`；`test-camera.mjs`（α7 V / FX30 切换）、`android/15-camera-a7v-native.png` |
| Web 回归 | ✅ 13 个脚本全部通过：`test-editor`、`test-editor2`、`test-library`、`test-market`、`test-camera`、`test-more`、`test-local`、`test-reload`、`test-delete`、`test-cascade`、`test-sheets`、`test-frame`、`test-final`（生产 4173 + PWA 离线）；0 console error / pageerror | `scripts/`；PWA 离线 `offline home cover: 1 ledger: 1` |
| Android 16 模拟器 | ✅ **21/21 断言通过**：8 项编辑 / 导出 / 相册 / 分享 / 图库旧流程 + 无固件中心 + 全系选择器 α7 V + **边框参数铭牌导出到原生相册（1170×2000 / 227KB，含标题与相机参数）** + 真机边界指南 + 硬件返回键 + 控制台断言 | `scripts/test-android.mjs`；`docs/screenshots/android/`（24 文件，含 `20-frame-export-file.jpg`） |
| 构建 / 品控 | ✅ `tsc --noEmit`、`npm run build`、`npx cap sync`、`gradlew assembleDebug`（v0.3.0 / versionCode 4 / 22.34MB / SHA `242bf423…`）；36 张 Web 截图 + 24 张 Android 证据；`check-links.py` 0 缺失 | `docs/QA.md`、`docs/BASELINE.md` |
| 诚实边界 | ✅ 无「全系直连」承诺；无直连发现则不显示“已连接”（演示设备统一“演示设备”徽标）；强制 SSH 不要求关闭；不写机内存储；固件明确移出；边框不使用品牌 Logo / 机身素材；演示样片参数标注 | `25-realdevice-guide.png`、`docs/research/sony-multicamera-connectivity.md`、`docs/research/frame-apps.md`、`LEGAL.md` |

**v0.3 新增 / 修复的问题**（接 §3）：

| # | 问题 | 修复 |
| --- | --- | --- |
| 32 | 固件升级与「Sony 全系 / 无刷机」方向冲突，且增加维护与法务负担 | 彻底移除固件中心 / 演示升级 / 数据 / 指南 / 测试 / 截图；全站改为「不提供固件升级；固件请使用 Sony 官方渠道」；仍保留固件兼容性只读提示 |
| 33 | 旧方向以 α6700 单一机型写死（标题、插画、菜单、LUT、指南、样片 EXIF） | 新增 29 款机型目录 + 机型选择器 + 通用连接 / 真机边界指南；动态 hero / SSID / 蓝牙名 / 读片方式；样片演示 EXIF 多样化；文案统一 Sony 全系 |
| 34 | 传输出片链路缺少「相机参数 + 边框」这一环；GearFrame / 光影边框验证了需求，但品牌 Logo / 机身素材有商标与仿官方风险 | 新增原创 Frame Studio：6 模板 + 8 项参数 + 留白 / 纸张 / 印章 / 齿孔 / 字号 / 排版 + 我的边框 + 2000px 导出；零品牌 Logo / 机身素材；演示参数显式标注 |
| 35 | 相机参数铭牌（spec-plate）在默认底部留白下把标题挤出画布，导出图缺 caption | 默认底部留白 27%→32%，重排相机 / 镜头 / 四格参数 / 标题 / 署名 / 印章；导出验证 1170×2000 含标题 |
| 36 | 导出最长边在缩放取整后出现 1999px（测试期望 2000） | `computeFrameLayout` 将长边精确锁定为 `targetLongEdge`；JPEG / PNG / Android 导出均为 2000px |
| 37 | 从 Camera 打开真机边界指南，点底部按钮误跳到设置（`returnTo` 默认值错误） | `GuideSheet` 的 `returnTo` 默认改为 `undefined`；仅从设置进入时返回设置，其他入口「知道了」关闭 |
| 38 | 5-Tab 下相机标题换行难看、机型副标题重复「全画幅」、`蓝牙` 说明截断、`.ed-done-library-link` 出现两个导致测试严格模式失败、加载旧持久化缺 `cameraId` | 标题改「Sony 全系，都在掌控中。」；去掉重复系列名；精简蓝牙说明；边框入口独立 class；persist v2 迁移旧 device / 清理 firmware；测试选择器改为按文案定位 |

**v0.3 仍未覆盖**：真实手机（OEM 相册 / IME / 手势返回 / WebView ≥140 / 性能）、iOS、真实 Sony 相机直连（需 Command 授权 + 原生插件 + 实机）、边框批量 / 模板分享码 / 原图像素导出、低端机 Canvas 导出耗时、读屏全量、release 签名 / AAB。**以上请在真机与后续版本中继续验证。**

**旧缓存混淆与修复（2026-12-28 用户反馈）**：用户截图显示的是 **v0.2.1 桌面 Showcase 的旧缓存**（4 Tab、固件 2.00、固件中心；手机框内时钟为实时 11:25，说明是网页而非 APK）。核查：当前 `http://127.0.0.1:4173/` 与 `http://127.0.0.1:4174/` 均返回 v0.3.0（Showcase 5 链接 + `可交互原型 · v0.3.0`；5 Tab；`固件中心` 文本 0 次）；GitHub Release v0.3.0 为最新，v0.2.1 已加历史警告；APK v0.3.0 已静态校验无固件入口。  
修复 / 缓解：① `main.tsx` 增加 `controllerchange`（已有 controller 时）自动 reload 一次，避免后续版本继续停在旧 SW 缓存；② Showcase 右上角增加 `v0.3.0`、Home 页脚 `ATELIER 67 / 2026 · v0.3.0`、设置 `v0.3 DEMO`，便于一眼识别；③ 提供全新 origin 预览 `http://127.0.0.1:4174/` 绕过旧缓存；④ README / Release / v0.2.1 Release Notes 写明旧版与升级步骤。

### 2.10 v0.4 手机直出与本地照片验收（2026-12-28，v0.4.0）

依据 2026-12-28 用户新需求——**① App 读取手机本地照片，并使用 App 的滤镜和边框；② App 内拍照，直接套用滤镜直出**——完成 v0.4.0 并全量回归。v0.3 的方向（无固件、5-Tab、边框工作室、Sony 全系）保持不变。

> v0.4.1 真机验证补丁、相册回退标签修复、38 项 Web 断言与真实设备结果见 [§2.11](#211-v041-真机验证2026-12-28)；本节保留 v0.4.0（模拟器）验收记录。

| 验收项 | 结果 | 证据 |
| --- | --- | --- |
| ① App 内「直出相机」 | ✅ 全屏实时取景（`getUserMedia`，后置 / 前置切换、前置镜像预览）；13 个外观（原片 + 12 创意外观）；强度 40–100%；快门 → Canvas 取帧 → 真实 `renderPhotoToBlob`（33³ LUT + 颗粒 + 暗角，最长边 2048 / JPEG 0.92）→ 自动保存相册 / 下载；同时入库「直拍原片」（`source: 'capture'`）+「直出作品」（`direct: true`）；结果页可加边框 / 再拍 / 继续调整 / 完成；相机不可用或拒绝权限 → 错误卡 +「用系统相机拍 / 从相册选一张」，回退后同样直出；取景页持续标注「手机摄像头 · 非 Sony 相机取景」 | `37-capture-live.png`、`38-capture-result.png`、`39-capture-to-frame.png`、`42-capture-error.png`；`scripts/test-capture.mjs` 37 项；`android/` 新增直出证据 |
| ② 手机本地照片 → 滤镜 / 边框 | ✅ 四类入口（Home 双卡 / Camera 手机区 / Library 动作行 / Frame 源条导入）；本地导入（JPG/PNG/WebP/AVIF + EXIF）→ 我的图库 → PhotoSheet「开始调色」或「加边框」；边框源条导入后自动选中，本地 / 直拍按原图合成，**2000px JPEG / PNG** 导出；PhotoSheet 区分「本地导入 · 原片 / 手机直拍 · 原片 / 直出作品」，直出作品标「Atelier 67 直出」「直出烘焙 JPEG」「手机直拍记录」；删除 / 级联文案同步 | `40-local-photosheet.png`、`41-camera-mobile.png`；`test-capture.mjs`（本地照片 → 调色 1 项、本地照片 → 边框 2000px、直出 → 边框）；`test-local.mjs` / `test-frame.mjs` 无回退 |
| ③ 权限 / 原生 | ✅ AndroidManifest 增加 `CAMERA`（+ camera / autofocus `required=false`）；iOS `Info.plist` 增加 `NSCameraUsageDescription`；Android WebView 权限走 Capacitor `BridgeWebChromeClient.onPermissionRequest` 运行时授权；本地照片仍用系统文件选择器、不申请存储权限；相机只在用户主动打开直出相机时请求 | `android/app/src/main/AndroidManifest.xml`、`ios/App/App/Info.plist`、`scripts/test-android.mjs`（`pm grant` + 直出）；`aapt2` 权限校验 |
| Web 自动化 | ✅ **14 个脚本全部通过**：13 个既有脚本 0 失败 + 新增 `test-capture.mjs` **37/37 断言**（实时取景 1600×1200、13 外观、夜航 80% 直出 1600×1200、原片直出、再拍一张、图库 raw×2 + 直出作品、PhotoSheet 标识、直出 → 边框、边框源条导入、本地照片 → 调色 / 边框 2000px、权限拒绝回退、相册回退 + 继续调整、Home 本地选择器、桌面 v0.4.0、0 console error）；`test-local` / `test-frame`（16 项）/ `test-camera` / `test-final` 等旧回归全通过 | `scripts/test-capture.mjs` 输出；`scripts/` 全量 |
| Web 截图 | ✅ `capture-final.mjs` 重新生成 **42 张**（0 错误）：36 张全部重拍 + 6 张新增；直出截图用 ffmpeg Y4M 虚拟摄像头（海岸样片）与 Chromium fake device，仅作流程与界面演示 | `docs/screenshots/01-home.png` … `42-capture-error.png` |
| Android 16 模拟器 | ✅ **35/35 断言通过**（Android 16 / Pixel 7 AVD / WebView 133 / 后置虚拟摄像头）：保留 v0.3 的 21 项；新增 `pm grant CAMERA`、直出取景 **1200×1600 / readyState 4 / 13 外观 / 非 Sony 标签**、夜航直出结果（`直出 · 夜航` / 手机摄像头 / 已保存到相册 · Atelier 67 / 1200×1600）、直出 JPEG 从相册拉回（334,198 bytes，`Atelier67_Direct_NightFlight_*.jpg`）、MediaStore 索引、直出 → 边框（`直出 · 夜航 · 直出作品`）与参数铭牌导出（`直出·夜航_Atelier67_参数铭牌.jpg`，279,954 bytes）、图库 raw + 直出双记录、PhotoSheet 直出标识、`从手机相册导入` 真实手势打开 Android Photo Picker（`PhotopickerGetContentActivity`）→ 首格 + Done → 导入、数字文件名回退（`本地照片 · 12.28 12:58` / `Atelier67_Local_20261228_1258.jpg`）、本地照片 PhotoSheet（`本地导入 · 原片` + 开始调色 + 加边框）、本地照片带入边框（`本地照片 · 12.28 12:58 · 本地导入`） | `scripts/test-android.mjs`；`docs/screenshots/android/`（29 文件）：`25-capture-live-native.png`、`26-capture-result-cdp.png`、`27-capture-export-file.jpg`、`28-local-photosheet-cdp.png`；`android-test-v04.log`（本地日志，gitignored） |
| 构建 / 品控 | ✅ `tsc --noEmit`、`npm run build`、`npx cap sync`、`gradlew assembleDebug`（v0.4.0 / versionCode 5 / 22.58 MB / SHA `efd8866d…`）；主 JS 637 KB（gzip 205 KB）、CSS 198 KB（gzip 35 KB）、PWA 85 项 / 9,569.08 KiB；`check-links.py` 0 缺失 | `docs/QA.md`、`docs/releases/v0.4.0.md` |
| 诚实边界 | ✅ 取景页 / 结果页 / PhotoSheet / 文档持续标注「手机摄像头 · 非 Sony 相机取景」；直出为 App LUT，不冒充机内 Creative Look；元数据固定「手机相机」，不读手机 EXIF、不编造焦距 / 光圈 / 快门 / ISO；成片不写 EXIF / GPS；不恢复固件入口；不承诺全系直连 | `37-capture-live.png`、`40-local-photosheet.png`、`LEGAL.md`、`docs/research/` |

**v0.4 新增 / 修复的问题**（接 §3）：

| # | 问题 | 修复 |
| --- | --- | --- |
| 39 | 直出 / 调色作品的「来源」只按 `sourceRef.kind` 判断，无法区分「手机直拍原片」与普通本地导入；初版用 `ResolvedSource.kind` 判断导致 TS 报错 | 用 `resolveEditOriginal().libraryPhotoId` 反查图库原片，识别 `source === 'capture'`；EditSnapshot 增加 `direct` 标记；PhotoSheet / Frame / 图库卡片分别显示「直出作品 / 直出 / 手机直拍 / 本地导入」 |
| 40 | `getUserMedia` 被拒绝或 WebView 不支持时，用户会卡在空白取景；直出烘焙失败时错误卡误显示「实时取景不可用」 | 按错误名（NotAllowed / NotFound / NotReadable / 其他）给出可执行说明；提供「用系统相机拍 / 从相册选一张」回退（仍走直出）；取帧 / 烘焙失败单独走 `processError` 分支，不再误报实时取景问题；`Esc` 在处理中锁定 |
| 41 | 从 Home「本地照片」请求打开相册时，Library 尚未挂载，简单的 tick / 回调会丢失或因重挂载重复弹出；StrictMode 下还可能出现双触发 | 改为可消费的 `pendingImport` 标记：Home / Camera 置位并切到图库，Library 挂载后 effect 只消费一次并触发文件选择器；加 ref 守卫避免 StrictMode 双点 |
| 42 | 边框源条导入本地照片后默认仍选中旧的演示作品，用户以为「导入没生效」 | 源条头部新增「导入」tile；导入成功后按返回的 `ids[0]` 直接选中新照片；PhotoSheet 直出 → 边框、本地照片 → 边框均自动带入选片 |
| 43 | 直出成片与手机直拍原片在 PhotoSheet 被当成普通相机原片 / 已调色作品，出现「读取自原文件」「Atelier 67 后期」等不实文案 | 新增直出 / 手机直拍分支：副标题、编辑卡（Atelier 67 直出 / 直出烘焙 JPEG）、meta 标注「手机直拍记录」、提示「不读取手机 EXIF、不编造参数」；原图导出与删除 / 级联文案按 capture / local 分支；继续调整基于原片重新渲染 |
| 44 | 测试期望把边框页默认选中项当作刚导入的本地照片（实际默认选中最新作品），断言误报 | 修正测试：先断言本地照片出现在源条，再点选后验证 `本地导入` 与 2000px 导出；产品行为不变 |
| 45 | Android Photo Picker 通过 `ACTION_GET_CONTENT` 返回 MediaProvider 合成副本（如 `49.jpg` / `25.png`），本地照片标题会变成纯数字「49」，导出名也无意义 | `inspectLocalFile` 检测纯数字文件名：标题回退为「本地照片 · MM.DD HH:mm」、导出名回退为 `Atelier67_Local_<日期_时间>.jpg`；Web / 普通文件名保持原样；Android E2E 增加回退断言，实测 `本地照片 · 12.28 12:58` / `Atelier67_Local_20261228_1258.jpg` |

**Android 模拟器边界（v0.4）**：① 模拟器后置摄像头是无窗口模式下的**静态彩条测试卡**（真实 Camera2 管线帧、`camera2 0, facing back`、1200×1600、readyState 4，但非实景；无前摄，前后摄切换仅 Web 虚拟摄像头与真机验证）；② 测试在 `pm clear` 后显式 `adb shell pm grant studio.atelier67.app android.permission.CAMERA`，因此**首次运行时权限弹窗**与「拒绝后回退」仍以 Web 测试 + 真机清单为准；③ 打开直出相机到 live 约 1.5s、快门到结果约 1.1s（AVD / WebView 133 实测）；④ Photo Picker 返回数字文件名、只授予所选照片访问；⑤ CDP 截屏抓不到 `<video>` 层，取景证据用原生截屏；⑥ 测试期间 qemu 无窗口进程崩溃过一次（ADB 失联），重启 AVD 后全部通过（环境问题，非 App 崩溃）。

**v0.4 仍未覆盖**：真实手机（前后摄切换、OEM WebView 相机权限弹窗与拒绝、系统相机 / 相册回退、成像 / 编码耗时 / 发热 / 存储）、iOS 编译与 WKWebView 相机、真实 Sony 相机直连、边框批量 / 模板分享码 / 原图像素、低端机性能、读屏全量、release 签名 / AAB。直出相机无变焦 / 闪光灯 / 倒计时 / 连拍 / 美颜 / 录像 / 多摄选择；单帧最长边 2048px。**以上请在真机与后续版本中继续验证。**

### 2.11 v0.4.1 真机验证（2026-12-28）

首次通过 USB 连接真实手机完成端到端实测，并据此发布 **v0.4.1 真机验证补丁**。

**设备 / 方式**：**Xiaomi 2407FRK8EC**（Android **17 / API 37**，WebView **159.0.8154.107**，HyperOS，1220×2712 @ 520dpi → CSS 375×834 / DPR 3.25）；用本机 `adb` 先安装 v0.4.0、再覆盖安装 v0.4.1（versionCode 6，数据保留）；通过 raw CDP（`scripts/android-cdp.mjs`）+ 原生 `input` / `uiautomator` / `screencap` 驱动；真实相机画面、个人相册内容与大部分真机截图**仅保留在测试机 / 本机 `scripts/shots/`，不入库**；入库的 4 张见 `docs/screenshots/android-real/`（去隐私、相册回退使用 Unsplash 样片）。

| 验收项 | 结果 | 证据 |
| --- | --- | --- |
| 安装 / 启动 / 布局 | ✅ v0.4.0 → v0.4.1 覆盖安装成功，图库 / 数据保留；冷启动约 0.9s；首页、5-Tab、直出/本地双卡、页脚 `v0.4.1` 正常；CSS 无横向溢出；0 崩溃 | 本机 `device-01-home*.png`、`device-11-home-v041.png`（未入库） |
| 首次相机权限（Android 17） | ✅ 首次进入直出相机弹出「允许“Atelier 67”拍摄照片或录制视频？」→ 选「仅在使用中允许」→ `CAMERA granted=true`；再次进入不再弹窗 | 系统 `GrantPermissionsActivity`（UI dump）；`dumpsys package` |
| 真实摄像头取景 / 切换 | ✅ 真实 Camera2 后置取景 **1200×1600 / readyState 4 / paused=false**；13 个外观；快门可用；「手机摄像头 · 非 Sony 相机取景」标签；**后置 → 前置（`is-mirror`、track facing=user）→ 后置（facing=environment）** 切换成功；0 WebView 报错 | 本机 `device-02-capture-live*.png`（未入库，含真实取景） |
| 直出「夜航」+ 相册 | ✅ 快门到结果 **731ms**；结果 `直出 · 夜航` / `手机摄像头 · 已套用「夜航」（94%）· 1200×1600` / `已保存到相册 · Atelier 67`；原生相册 `Atelier67_Direct_NightFlight_1798447012662.jpg` **396,747 bytes / 1200×1600 JPEG**；MediaStore Row 3626；0 报错。**画面边界**：测试时后置摄像头被遮 / 对暗处，成片平均 RGB 约 9 / 20 / 40，仅验证管线，未评估成像质量 | 本机 `device-03-direct-night.jpg`（未入库）；`content query` 行 3626 |
| 直出 → 边框 | ✅ 结果页「给这张直出加边框」→ 边框页自动选中 `直出 · 夜航 · 直出作品`（selected=1，6 模板，导入 tile 存在）；改 `Sony α7R V` + 参数铭牌 → `直出·夜航_Atelier67_参数铭牌.jpg`，**1281×2000 / 329,312 bytes / 4.4s**，相册 + MediaStore Row 3629 | `device-04-frame-export.jpg`（拉回校验，未入库） |
| 图库 / PhotoSheet（直出） | ✅ 我的图库出现 `直出 · 夜航` 与 `直拍原片 · 16:36`；直出 PhotoSheet：`直出作品 · 夜航 / Atelier 67 直出 / 直出烘焙 JPEG / 手机直拍记录` + 不编造参数说明 + 加边框入口；直拍原片 Sheet：`手机直拍 · 原片 / 手机直拍记录 / 手机相机` | 本机 `device-05-direct-sheet*.png`（未入库） |
| 拒绝相机权限 → 回退 | ✅ `pm revoke CAMERA` 后 App 进程被系统结束；重启后进入直出相机 → Android 17 弹窗「拒绝且不再询问」→ 选拒绝 → 错误卡 `实时取景不可用 / 相机权限未开启…`、video 0×0、按钮「用系统相机拍 / 从相册选一张」、链接「重试实时取景 / 返回」；点「从相册选一张」真实手势打开选择器 → 选样片 → 直出成功（1200×1800 / 687,441 bytes / 相册）；测试后已重新授予 `CAMERA` | `docs/screenshots/android-real/03-permission-denied.png`；本机 `device-10-album-fallback.jpg` |
| 本地照片（HyperOS Photo Picker） | ✅ 真实手势点击「从手机相册导入」→ 系统选择器 `com.android.photopicker/.hyper.HyperMainActivity`；交互为「点缩略图 → 预览 → 右上勾选 → 确认」（首次点击会进入预览且确认按钮需先勾选）；选择样片导入 **1200×1800** → `本地照片 · 12.28 16:43 / Atelier67_Local_20261228_1643.jpg`（数字文件名回退）；PhotoSheet `本地导入 · 原片 / 读取自原文件` + 开始调色 / 导出原图 / 加边框 | `docs/screenshots/android-real/02-local-photosheet.png`；本机 `device-06-local-sheet*.png` |
| 本地照片 → 调色 / 边框 | ✅ PhotoSheet「开始调色」→ 调色台（夜航）→ 导出 **1200×1800 / 1.87s**，`Atelier67_Local_20261228_1643_Atelier67_夜航.jpg`，相册 + MediaStore Row 3635；PhotoSheet「加边框」→ 自动选中 `本地照片 · 12.28 16:43 · 本地导入` → 银盐白边导出 **1242×2000 / 440,099 bytes / 4.7s**，`本地照片·12.281643_Atelier67_银盐白边.jpg`，MediaStore Row 3636 | 拉回 `device-07-editor-exported` / `device-08-local-frame.jpg`（未入库）；`content query` 行 3635 / 3636 |
| 返回键 / 分享 | ✅ 硬件返回键关闭直出实时取景并回到首页；编辑作品 PhotoSheet「分享预览」打开系统分享面板（`com.android.intentresolver/.ChooserActivity`）；取消后回到 PhotoSheet、无错误 Toast | 本机 `device-*`（未入库）；`dumpsys window` |
| v0.4.1 修复验证（真机） | ✅ 实时取景页点「相册」→ 选样片 → 结果 **`手机相册 · 已套用「夜航」（94%）· 1200×1800`**、备注「原片保留为『相册原片』」、**无 Toast**、**consoleErrors=[]**；相册文件 `Atelier67_Direct_NightFlight_1798448124820.jpg` 1200×1800 / MediaStore Row 3642；图库 `相册原片 · 16:55 / 手机相册 · …`、`相册直出 · 夜航`；PhotoSheet `相册原片 / 手机相册 · 原片 / 相册直出记录 / 相机=手机相册 / 镜头=来自相册`、编辑卡 `相册直出作品 · 夜航`；实时取景与权限仍正常 | `docs/screenshots/android-real/01-album-fallback-result.png`、`04-album-raw-sheet.png`；本机 `device-11/12/13-*`（未入库） |
| 回归（Web / 模拟器） | ✅ **14 个 Web 脚本全部通过**；`test-capture.mjs` **38/38**（新增相册回退结果 / 图库 / PhotoSheet 标为手机相册 3 项断言）；13 个既有脚本 0 失败；Android 16 模拟器 **35/35**（v0.4.1 重跑；期间 qemu 无窗口进程 APPCRASH 一次，重启 AVD 后通过；最终 bridgeLogs 1 / unexpected 0）；42 张 Web + 29 张 Android 模拟器截图重新生成 + 4 张真机证据 | `scripts/test-capture.mjs`、`scripts/test-android.mjs`、`android-test-v041.log`（本机）；`docs/screenshots/` |
| 构建 / 品控 | ✅ `tsc --noEmit`、`npm run build`、`npx cap sync`、`gradlew assembleDebug`（v0.4.1 / versionCode 6 / 22.35 MB / SHA `ad8872b7…`）；主 JS 637.58 KB（gzip 205.31 KB）、CSS 197.89 KB（gzip 34.70 KB）、PWA 85 项 / 9,570.02 KiB；`check-links.py` 0 缺失 | `docs/QA.md`、`docs/releases/v0.4.1.md` |
| 诚实边界 | ✅ 相册回退标「手机相册 / 来自相册」、直接拍摄标「手机相机 / 内置摄像头」；都不读源 EXIF、不编造、不写 EXIF / GPS；取景页持续「非 Sony 相机取景」；真机仅 1 台 Xiaomi，未把单机结果外推全机型；测试画面暗、前置未拍、系统相机回退未测 | `docs/screenshots/android-real/`、`LEGAL.md`、`docs/releases/v0.4.1.md` |

**v0.4.1 新增 / 修复的问题**（接 §3）：

| # | 问题 | 修复 |
| --- | --- | --- |
| 46 | 真机用「从相册选一张」回退直出时，结果页仍写「手机摄像头」、元数据仍写「手机相机 / 内置摄像头」，与照片实际来自相册不符 | `CaptureScreen.processRaw` 增加 `origin: 'camera' \| 'album'`；相册回退 → `手机相册 / 来自相册 / 相册原片 / 相册直出`，直接拍摄保持 `手机相机 / 内置摄像头 / 直拍原片 / 手机直拍`；图库 / 首页 / 边框 / PhotoSheet 同步；Web 测试新增 3 项相册回退标签断言（37→38） |
| 47 | 真机直出结果页的成功 Toast「已直出『夜航』」会盖住主按钮「给这张直出加边框」约 2.8s（结果页已有保存状态与徽标） | 去掉直出成功 Toast（保留错误 Toast）；真机截图与 v0.4.1 复核确认结果页无遮挡、无 Toast |
| 48 | 真机每次保存相册，`Media.createAlbum()` 都因相册已存在而 reject；JS 虽然 catch，但 Capacitor 会把原生拒绝打印为 `console.error("Object"/"Album already exists")`（每次保存 +1） | `saveImageToDevice()` 改为先 `getAlbums()`，仅当「Atelier 67」不存在才 `createAlbum()` 并重新取标识；模拟器 bridgeLogs 3→1，真机保存后 `consoleErrors=[]` |

**真机尚未覆盖**：其它 OEM / Android 7–16 / 低端机；真实亮场成像质量（本次画面暗）；前置拍照、系统相机 App 回退、长时取景发热与耗电；横屏（App 竖屏锁定）；iOS。模拟器 AVD 仍为虚拟后置摄像头（静态彩条测试卡），CDP 截图抓不到 `<video>`，取景证据用原生截屏。**上述结果仅代表 1 台 Xiaomi Android 17 真机 + 1 个 Android 16 模拟器 + 桌面 Chromium。**

### 2.12 v0.5 六项需求验收（Issues #1–#6，2027-01-02）

针对 [Issue #7](https://github.com/lengmodkx/atelier-67/issues/7) 跟踪的六项需求，按依赖顺序（`#2 → #3 → #4 → #1 → #6 → #5`）逐项实现、Web 自动化验收并在 **Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159 / HyperOS）** 真机上完成分项与最终集成验证。零新增 npm 依赖，保留 5-Tab 架构与无固件中心边界。

| Issue | 需求 | 自动化验收（Web / Node） | Xiaomi 2407FRK8EC 真机实测 |
| --- | --- | --- | --- |
| **#2 (R2)** | 实时滤镜取景 + 按住对比原片 | `scripts/test-live-preview.mjs` **52/52**（WebGL2 1089×33 2D-strip 33³ LUT 与 `cpu.ts` 三线性对齐、CPU 回退、off 降级、自适应降分辨、前置镜像与按住对比） | WebGL2 `360×480` 稳定 **30.1 FPS**（摄像头 `1200×1600`）；切外观像素差 `47.20`；按住对比不误触发快门；JS Heap 13 MB；0 报错 |
| **#3 (R3)** | 相机参数面板 + 12MP 高清拍照 + 白名单 EXIF | `scripts/test-camera-params.mjs` **65/65**（能力探测、约束应用与读数回读、画幅/倒计时/网格/画质持久化、手电筒不持久化、白名单 EXIF 且 `gps: false`、交付 JPEG 去元数据） | 探测 EV `-4..+4` / ISO `72..12800` / 快门 `0.53..300000` / WB `2850..7000K` / 对焦 `0.1..10` / 手电筒 / 补光 / `ImageCapture 4096×3072`；**12/12** 通过（含 Xiaomi WebView 159 `exposureMode: 'none'` 与 Camera2 离散 WB 预设兼容、`恢复自动`流重启、12MP 直拍 1359ms、真实 EXIF `Xiaomi 2407FRK8EC / 5.84mm (等效 23mm) / f/1.6 / 1/50s / ISO 1804`、`手机直拍 EXIF`、0 GPS） |
| **#4 (R4)** | 边框工作室首屏参数摘要与诚实来源标注 | `scripts/test-frame-params.mjs` **69/69** + `scripts/test-frame.mjs` **16/16**（7 种来源判定、零值假参数过滤、`复框 · 只装框，不再调色`、6 模板越界与日期/地点修复） | 12MP 直拍进入边框后首屏可见 `.fr-param-summary`（`y=403..722 / 834`），徽标 `手机直拍 EXIF`，8 项参数准确且缺失字段显示 `未记录`，6 模板 0 溢出、0 报错 |
| **#1 (R1)** | App 内动态照片录制 + JPEG Motion Photo 解析 | `scripts/test-motion-photo.mjs` **54/54**（纯 TS 三层 JPEG Motion Photo / MicroVideo 解析器、720p+ 偶数尺寸 WebGL2 烘焙 2.5s `MediaRecorder`、`motion:<id>` IDB 引用计数级联清理、视频原生导出与分享回退） | 连续 5 次 720×960 WebGL2 烘焙 H.264 MP4（`video/mp4;codecs=avc1.42E01E,mp4a.40.2`，2502–2508ms，JS Heap 稳定 `32→32 MB`）；结果页与 PhotoSheet 播放 `readyState=4`；`Media.saveVideo` 写入 MediaStore（487 KB，`video/mp4`）；0 报错 |
| **#6 (R6)** | 2 枚原创外观（余晖印相 / 霜白）+ 胶片质感引擎 | `scripts/test-r6-looks.mjs` **75/75**（12 枚既有配方与基线 `scripts/fixtures/r6-legacy-baseline.json` 逐字节一致；高光肩部、颗粒尺寸/色粒、暗角柔化、3-pass 可分离框模糊光晕/柔光，2048×1536 开启光晕仅增 **+27.4ms / ×1.16**） | 15 枚直出外观 + 新缩略图（420×630）加载完整；余晖印相 WebGL2 实时预览 **30.1 FPS**；12MP 余晖印相直出 1638ms；调色台质感滑杆（光晕/柔光/颗粒尺寸/色粒）0 溢出、0 报错 |
| **#5 (R5)** | 黄金螺旋、水平仪、65:24 宽幅、快门声、触感与显影过渡 | `scripts/test-r5-hassle-inspired.mjs` **61/61**（黄金螺旋 SVG 几何与零像素污染、水平仪数学与倾斜/水平/超时代退、65:24 实拍与 1280×472 动态录制、WebAudio 快门声与 3 档触感、显影动画与 `prefers-reduced-motion`、84 文件合规扫描 0 第三方禁用词） | 真机硬件陀螺仪触发水平仪（`liveSensorVisible=true`）；黄金螺旋 7 段弧线 + 65:24 取景裁切（实测比例 `2.708`）；12MP 余晖印相 65:24 成片 `2048×756`（1694ms）带入边框显示 `手机直拍 EXIF`；65:24 动态照片录制 `1280×472` WebGL2 H.264 MP4（2503ms）；参数面板同帧多点切换不丢失；0 报错 |

**全量回归与构建汇总（2027-01-02）**：
- `npm run typecheck`、`npm run build`（Vite 7.3.8；主 JS 781.27 KB / gzip 250.94 KB；CSS 218.61 KB / gzip 38.17 KB；PWA 预缓存 87 项 / 9,775.22 KiB）通过。
- **全部 20 套 Web Playwright 测试脚本 0 失败通过**（8 套结构化测试共 **430/430** 项断言通过 + 12 套既有脚本 `test-editor` / `test-editor2` / `test-camera` / `test-library` / `test-local` / `test-delete` / `test-cascade` / `test-reload` / `test-sheets` / `test-market` / `test-more` / `test-final` 全部 exit 0）；`python scripts/check-links.py` 0 缺失。
- **Android Debug APK**：`npm run cap:sync` + `scripts/build-android.ps1` 构建成功（`release/Atelier67-v0.4.1-debug.apk`，22.51 MB，SHA-256 `82a1cdd2edd1d1ad480fb1ce0a5b256310fb03d13216e2f66c34601fba0f090c`），已在 **Xiaomi 2407FRK8EC** 真机完成上述 6 项分项验证与最终 R1–R6 集成冒烟验证，测试媒体已清理。
- **本轮未覆盖 / 诚实边界**：本轮未重启运行 Android 16 AVD 模拟器 E2E（已同步更新 `scripts/test-android.mjs` 以覆盖 R1–R6 断言）；真机实测仍仅覆盖 **1 台 Xiaomi 2407FRK8EC（Android 17 / WebView 159）**；其它 Android OEM / 低端机 / iOS（WKWebView、DeviceOrientation 权限弹窗、MediaRecorder 编解码）尚未实机验证；动态照片仍明确标注为「App 内动图 + MP4 导出」，非 iOS Live Photo 或小米/Google 原生 Motion Photo 容器封装。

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
| 真实 Sony 相机连接 / 读片（CA / IEM / PTP-IP / SSH / BLE） | ❌ 未测试 | 当前为演示；官方接力 CA / IEM 可真实使用；直连按机型分层，需 P1（Command 授权 / 原生插件 / 实机）；详见 [全系连接研究](research/sony-multicamera-connectivity.md) |
| 真实固件写入 | — **已移出产品** | App 内不提供固件升级；请使用 Sony 官方 Creators' App / SD 卡；Camera / Home / 指南均无入口 |
| Android 构建 & 模拟器 | ✅ **v0.4.1 Debug APK 已在 Android 16 模拟器通过 35/35 项 E2E**（v0.4.1 重跑；保留编辑 / 导出 / 相册 / 分享 / 图库 / 无固件 / 全系选择器 / 边框导出 / 返回键，并含直出相机、本地照片流程；详见 §2.11） | 见 §2.10 / §2.11；APK `release/Atelier67-v0.4.1-debug.apk`（22.35 MB，SHA `ad8872b7…`） |
| Android 真机 | ✅ **已测 1 台 Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159）核心流程** | 首次相机权限与拒绝回退、真实前后摄取景、夜航直出、相册 + MediaStore、直出 → 边框、HyperOS Photo Picker → 本地照片 → 调色 / 边框、硬件返回、分享取消、v0.4.1 修复项均通过（§2.11）；**仍缺**其它 OEM / Android 7–16 / 低端机 / 亮场成像质量 / 前置拍照 / 系统相机 App 回退 / iOS；再补 release 签名 / AAB |
| iOS 构建 & 真机 | ❌ 未编译 | 需 macOS + Xcode；验证 SPM 插件、相册 add-only 权限、**相机权限（`NSCameraUsageDescription`）与 WKWebView `getUserMedia`**、Web Share 回退、刘海 / 灵动岛安全区、Share 面板 |
| 直出相机 | ⚠️ **桌面虚拟摄像头 + Android 模拟器（虚拟后置）+ 1 台 Xiaomi 真机** | Xiaomi Android 17 真机已实测首次权限弹窗、前后摄切换（预览）、夜航直出（731ms / 1200×1600 / 相册 + MediaStore）、直出 → 边框、相册回退与拒绝回退（§2.11）；**但测试时后置摄像头被遮/对暗处，未评估成像质量；前置未拍照；系统相机 App 回退未测**。其它 OEM / Android 版本 / 低端机 / 长时发热未验；无变焦 / 闪光灯 / 倒计时 / 连拍 / 美颜 / 录像 / 多摄选择；单帧最长边 2048px；直接拍摄标「手机相机 / 内置摄像头」、相册回退标「手机相册 / 来自相册」，均不写 EXIF / GPS |
| 原生保存相册 / 分享 | ✅ 模拟器 + Xiaomi 真机已验证 | 调色 / 直出 / 边框图均保存至 `Atelier 67` 相簿并进 MediaStore（模拟器另见 Google Photos 相簿）；真机系统分享面板打开并取消、无错误 Toast；更多 OEM 相册与「发送到其他 App」仍待复核 |
| Web Share 实际分享 | ⚠️ 仅 API 可用性 | headless 下未完成真实系统分享；移动浏览器不同版本行为需验证 |
| HEIC / 超大图 / 24MP+ | ⚠️ 未覆盖 | 仅测试 1200×1800 与 1334×2000 样片；本地导入上限 40MB；HEIC 视浏览器解码能力 |
| 低端手机性能 | ⚠️ 未测 | CPU 渲染 4096px 导出可能数秒；已分块让出主线程；建议实测并考虑 WebGL2 快路径 |
| 设计 / 可读性残余 | ⚠️ 部分 | App 正文 12.5–13px 仍低于移动正文 15–16px；边框页控件较多、首屏预览需滚动看全印样（顶部有导出）；未跑 axe 全量与读屏实测；`prefers-reduced-motion` 未做逐组件人工走查 |
| 边框工作室深度 | ⚠️ 未覆盖 | 无批量 / 模板分享码 / 本地 Logo / 原图像素（>2000px）/ 视频与实况 / 裁剪旋转；已调色作品边框基于 ≤1100px 预览合成；6 模板在真机的字体加载与导出耗时待测 |
| 边框 / 相机参数真实性 | ⚠️ 已知 | 样片 EXIF 为演示数据并显式标注；本地导入读取真实 EXIF；已调色作品沿用原片参数；地点仅手动；导出边框图不写 EXIF / GPS |
| 设计素材缓存体积 | ⚠️ 已知 | PWA 预缓存 9.6 MB（9,570.02 KiB，含封面与样片）；后续可按需缓存 / 分离缩略图 |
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
node scripts/test-editor2.mjs       # 再编辑 / 对比 / 微调 / 换图 / 保存外观 / 套用
node scripts/test-library.mjs       # 相机照片多选模拟导入
node scripts/test-market.mjs        # LUT 市场、单枚/全部安装、SD ZIP、导入 .cube
node scripts/test-camera.mjs        # 全系选择器（α7 V / FX30）、连接、读取照片、无固件、真机边界
node scripts/test-more.mjs          # Pro、删除 LUT、重置数据
node scripts/test-local.mjs         # 本地照片导入 + 刷新持久化
node scripts/test-capture.mjs       # v0.4.1+：直出相机（虚拟摄像头）+ 回退（含相册标签）+ 本地照片 → 调色 / 边框（38 项）
node scripts/test-live-preview.mjs  # v0.5 R2：WebGL2/CPU 实时滤镜取景、像素一致、按住对比、前置镜像（52 项）
node scripts/test-camera-params.mjs # v0.5 R3：相机参数面板、硬件约束与读数回读、12MP 拍照、白名单 EXIF（65 项）
node scripts/test-frame-params.mjs  # v0.5 R4：边框参数摘要、7 类诚实来源标注、零值过滤与 6 模板边界（69 项）
node scripts/test-motion-photo.mjs  # v0.5 R1：动态照片 720p+ 录制、JPEG Motion Photo 解析器、引用计数清理（54 项）
node scripts/test-r6-looks.mjs      # v0.5 R6：余晖印相/霜白外观、高光肩部/色粒/光晕柔光与 12 枚既有基线回归（75 项）
node scripts/test-r5-hassle-inspired.mjs # v0.5 R5：黄金螺旋、水平仪、65:24 宽幅、快门声/触感/显影过渡与合规扫描（61 项）
node scripts/test-reload.mjs        # LUT / 自定义外观刷新持久化
node scripts/test-delete.mjs        # 1080 导出 + 删除作品
node scripts/test-cascade.mjs       # 删除原片级联
node scripts/test-sheets.mjs        # 创意外观、设置、指南、照片详情
node scripts/test-frame.mjs         # 边框工作室：6 模板 / 参数编辑 / 我的边框 / JPEG·PNG 导出 / PhotoSheet 联动（16 项）
node scripts/test-final.mjs         # 导出原图、BLE、机型选择、真机边界 / 边框指南、PWA 离线（访问 4173）

# 3) 最终截图（访问 4173；先 npm run build && npm run preview）
node scripts/capture-final.mjs      # → docs/screenshots/*.png（42 张；直出截图用 ffmpeg Y4M 虚拟摄像头，ffmpeg 缺失时退回默认假摄像头）

# 4) 设计审计辅助
node scripts/font-audit.mjs         # 运行态 <10px 文本分组审计（访问 5173）
python scripts/check-links.py       # README / docs 相对链接与截图检查

# 5) Android 模拟器 E2E（需先启动 AVD 并构建 APK，见 docs/BASELINE.md §3）
powershell -ExecutionPolicy Bypass -File scripts/run-android-test.ps1   # 清数据→装 v0.4.1→启动→CDP 35 项 E2E（测试内 pm grant CAMERA；多设备时先 $env:ANDROID_SERIAL='emulator-5554'）
```

**注意**：测试脚本会写入 `scripts/shots/`、`scripts/downloads/`（均在 `.gitignore`）；`test-local.mjs` 与 `test-capture.mjs` 依赖 `public/samples/portrait-window-light.jpg` / `coast-morning-haze.jpg`；`test-market.mjs` 依赖 `scripts/sample-import.cube`。`test-capture.mjs` 需要 Edge 的 `--use-fake-device-for-media-stream`（脚本已自带）；`capture-final.mjs` 如本机有 `ffmpeg` 会生成 `scripts/fake-camera.y4m` 作为更接近真实照片的虚拟取景画面（临时文件，不提交）。Android 测试使用已安装的 debug APK、系统 WebView 调试端口、`adb` 与 Edge 无关；`test-android.mjs` 会在测试内 `pm grant CAMERA`，并用 `uiautomator dump` + `input tap` 操作 Android Photo Picker（首格 + Done）；脚本每次用唯一文件名推送一张样片到 `/sdcard/Pictures/`，确保它是最新一格；模拟器启动命令见 [BASELINE §3](BASELINE.md#3-按这个版本做的路线) / §2.11。**多设备**（模拟器 + 真机同时连接）时，先 `$env:ANDROID_SERIAL='emulator-5554'` 再跑模拟器脚本；真机步骤为人工清单（`adb -s <serial> ...` + raw CDP + `uiautomator`），详见 §2.11。

---

## 6. 发布前必须完成的验收门

1. **原生真机矩阵**：Android 已完成 1 台 Xiaomi Android 17（§2.11）；仍需 Android 至少再 2 台不同 OEM / 版本（含一台较旧 Android 与一台低端机）+ iOS 至少 2 台（含刘海屏）跑通 §2 全部流程 + 相册 / 分享 / 权限 / 状态栏 / 安全区 / 返回键 + **边框 6 模板 / 导出 / 自定义预设** + **直出相机前后摄 / 首次相机授权 / 拒绝回退 / 系统相机与相册回退 / 成片写入相册**；重点复核其它 OEM 相册、IME、手势返回、WebView 版本矩阵、相机权限、亮场成像与边框 Canvas 导出性能。
2. **性能**：已在 Xiaomi Android 17 实测直出 1200×1600 约 0.73s、本地照片调色导出 1200×1800 约 1.9s、边框 2000px 约 4.4–4.7s（§2.11）；仍需中低端机验证「直出 ≤ 3s、4096px 调色导出 ≤ 8s、边框 2000px ≤ 4s、1000px 预览拖动 ≥ 20fps、内存峰值不崩溃」。
3. **相机实机**（若上线 P1）：按 [FEASIBILITY](FEASIBILITY.md) 与 [全系连接研究](research/sony-multicamera-connectivity.md) 完成；未通过前，App 内保持「演示 + 官方 CA / IEM 接力 + 本地导入」路径，不显示未验证机型为“已连接”。
4. **方向回归**：确认 App 内无固件升级入口、无全系直连 / BLE 传图 / 照片机内 LUT 承诺；直出相机明确标注「手机摄像头 · 非 Sony 相机取景」，不冒充 Sony 相机 / 机内 Look；相册回退标「手机相册 / 来自相册」、不冒充手机摄像头；边框无第三方品牌 Logo / 机身素材；演示参数标注持续存在。
5. **合规**：隐私政策（含相机权限用途与照片不离开设备）、Sony 非官方声明、版权 / 商标检索、ICP / 软著（中国区）、商店数据安全表（相机权限 / 照片处理）、IAP 配置。
6. **回归**：本报告 §2 全量重跑；`npm run typecheck` / `npm run build` 通过；Lighthouse PWA 基本项达标。

---

## 7. 结论

- **作为可交互原型**：Web / PWA 与 Android Debug 端功能闭环完整、视觉与文案达到交付水准；Web 端 14 个脚本 / 0 控制台错误（含直出相机 38 项断言）；Android 16 模拟器 **35/35** E2E 通过；**Xiaomi 2407FRK8EC（Android 17 / WebView 159）真机**完成直出相机权限、真实前后摄取景、夜航直出、相册 + MediaStore、直出 → 边框、HyperOS Photo Picker → 本地照片 → 调色 / 边框、分享 / 返回键与 v0.4.1 标签修复验证（0 崩溃；详见 §2.11）。
- **作为可上架商品**：仍需完成 iOS 编译、**更多真实手机矩阵**（当前仅 1 台 Xiaomi；含亮场成像质量、前置拍照、系统相机回退、其它 OEM 权限与相册）、release 签名 / AAB、P1 全系读片授权与实机测试、支付 / 账号 / 合规与内容版权体系；请勿把当前演示的连接 / 相机读取当成真机能力，不要把手机直出相机说成 Sony 相机取景 / 机内直出，也不要把 1 台真机结果外推全机型；不要再引入 App 内固件升级或“全系直连”承诺。
