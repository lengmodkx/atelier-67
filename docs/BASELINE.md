# Atelier 67 · 制作基线（v0.4.1 “手机直出 · 本地照片 · 真机验证补丁”）

> **状态**：已确认方向（2026-12-28 用户调整；v0.3.0、v0.4.0 与 v0.4.1 已实现）｜ **基线**：v0.4.1（`git log` 为准；发布 tag 见仓库）｜ **上一基线**：tag `v0.4.0`（v0.4.0 初始数字保留为历史）/ tag `v0.3.0`（v0.3 数字保留在 §1 作历史对照）｜ **对应设计规范**：[DESIGN.md](../DESIGN.md)  
> **一句话**：后续功能、内容与视觉迭代沿用 v0.3 的 5-Tab 信息架构、暗房 + 暖纸视觉、边框工作室与「按机型分层」边界，沿用 v0.4 的直出相机暗房取景语法与手机入口，并沿用 v0.4.1 的真机验证修复与来源标注（直接拍摄 = 手机相机；相册回退 = 手机相册）；改动范围按本文 §2 执行。

---

## v0.4.1 真机验证补丁基线（2026-12-28；优先于 v0.4 与 v0.3）

**定位**：v0.4.0 的首轮真机验证补丁，**不新增功能 / 不改视觉体系**；修复 3 个真机发现的问题并补齐真机证据。首次真机：**Xiaomi 2407FRK8EC / Android 17 / API 37 / WebView 159.0.8154.107 / 1220×2712 @520dpi（CSS 375×834 / DPR 3.25）/ HyperOS**；USB adb 先装 v0.4.0 再覆盖 v0.4.1（数据保留）。

| 层 | v0.4.1 内容 | 证据 |
| --- | --- | --- |
| 3 个修复 | ① **相册回退误标**：`CaptureScreen` 记录 `origin: 'camera' \| 'album'`（`fromAlbum`）；「从相册选一张」→ 结果「手机相册 · 已套用…」、原片「相册原片 · HH:mm」、meta「手机相册 / 来自相册」，图库 / 边框 / PhotoSheet「手机相册 / 相册原片 / 相册直出 / 相册直出作品 / 相册直出记录」；直接拍摄保持「手机相机 / 内置摄像头 / 直拍原片 / 手机直拍 / 直出作品」；两条路径均不读源 EXIF、不编造、不写 EXIF / GPS。② **结果页 toast 遮挡主 CTA**：去掉直出成功 toast（结果页已显示保存去向与烘焙状态）。③ **每次保存打印 `Album already exists`**：`saveImageToDevice` 先 `getAlbums`，仅缺失时才 `createAlbum`（模拟器 bridgeLogs 3→1；真机保存后 0 报错） | [`CaptureScreen.tsx`](../src/screens/CaptureScreen.tsx)、[`bridge.ts`](../src/native/bridge.ts)、[`PhotoSheet.tsx`](../src/screens/sheets/PhotoSheet.tsx)、[`FrameScreen.tsx`](../src/screens/FrameScreen.tsx)、[`LibraryScreen.tsx`](../src/screens/LibraryScreen.tsx) |
| 真机已验证 | 冷启 ~0.9s；首页 / 5-Tab / 双卡 / v0.4.1 标记正常；CSS 无横向溢出；相机权限允许 → 1200×1600 / readyState 4 / 13 外观 / 后置→前置（镜像）→后置；快门直出 731ms、396,747 bytes、`已保存到相册 · Atelier 67` + MediaStore；`pm revoke` → 「拒绝且不再询问」→ 错误卡（video 0×0）→「从相册选一张」回退仍直出；直出 → 边框 1281×2000 / 329,312 bytes / 4.4s；系统 Photo Picker 导入 1200×1800 → 调色 1.87s → 边框 1242×2000 / 440,099 bytes / 4.7s；硬件返回键关闭直出相机；分享面板打开 / 取消无错误 Toast；覆盖安装保留数据；0 崩溃；修复后保存 0 报错 | [QA §2.11](QA.md#211-v041-真机验证2026-12-28)、`docs/screenshots/android-real/` 4 张 |
| 质量基线 | `npm run typecheck` / `npm run build` 通过；**14 个 Web Playwright 脚本全部通过**（`test-capture.mjs` **38/38**；既有 13 脚本 0 失败）；**Android 16 模拟器 35/35**（v0.4.1 重跑；期间 qemu 崩溃一次，重启后通过；最终 bridgeLogs 1 / unexpected 0）；**42 张 Web + 29 张 Android 模拟器 + 4 张真机**（`docs/screenshots/android-real/`）；主 JS **637.58 KB / gzip 205.31 KB**；CSS **197.89 KB / gzip 34.70 KB**；PWA 85 项 / **9,570.02 KiB** | [QA §2.10](QA.md#210-v04-手机直出与本地照片验收2026-12-28)、[QA §2.11](QA.md#211-v041-真机验证2026-12-28)、`docs/screenshots/` |
| 产物 / 版本 | `release/Atelier67-v0.4.1-debug.apk`，**22.35 MB**，versionCode **6** / versionName **0.4.1**，SHA-256 `ad8872b7d9f55e35e0226054a24513d3d7f8535178e3120d50e98b0fcf2a2d2a`；权限同 v0.4.0（`INTERNET` / `CAMERA` / `VIBRATE` + 合并清单插件项；camera / autofocus `required=false`）；APK 静态校验含 v0.4.1 标记与直出相机、不含固件中心；iOS 工程 `0.4.1+6`（未编译）；UI 标记 Showcase / Home / Settings / Camera 均为 v0.4.1 | `release/`、[QA §2.11](QA.md#211-v041-真机验证2026-12-28) |
| 真机边界 | **仅 1 台 Xiaomi（Android 17 / WebView 159）**；其它 OEM / Android 版本 / iOS 未测；实拍画面过暗（RGB 约 9/20/40，仅验证权限 / 取景管线 / 烘焙 / 保存，**未评估成像质量**）；前置仅验证切换与镜像预览、未拍前置照片；模拟器仍是虚拟摄像头；无变焦 / 闪光灯 / 倒计时 / 连拍 / 美颜 / 录像 / 多摄 | [QA §2.11](QA.md#211-v041-真机验证2026-12-28)、[ROADMAP §7](ROADMAP.md#7-实机测试矩阵与步骤) |

**v0.4.1 验收清单**：
- [x] Web：`typecheck` / `build` 通过；14 个脚本全部通过；`test-capture.mjs` **38/38**（新增「相册回退结果 / 图库 / PhotoSheet 标为手机相册」断言）；既有 13 脚本 0 失败。
- [x] 截图：42 张 Web（v0.4.1 重新生成，含 37–42）；29 张 Android 模拟器（重新生成，含 25–28）；**4 张真机证据** `docs/screenshots/android-real/`（`01-album-fallback-result.png`、`02-local-photosheet.png`、`03-permission-denied.png`、`04-album-raw-sheet.png`；去隐私，相册回退用 Unsplash 样片，不含真实摄像头取景 / 个人照片）。
- [x] Android：v0.4.1 APK（22.35 MB / versionCode 6 / SHA `ad8872b7…`）；Android 16 模拟器 **35/35**；**Xiaomi 2407FRK8EC 真机核心流程实测**（QA §2.11）。
- [x] 3 修复回归：相册回退标签 / meta / PhotoSheet / 图库 / 边框正确；直出成功无 toast；保存不重复 `createAlbum`（真机 0 报错）。
- [x] 文档：PRODUCT / ROADMAP / ARCHITECTURE / LEGAL / BASELINE / DESIGN / scripts README 同步到 v0.4.1；**无固件入口回归**。
- [ ] 其它真机：其它 OEM / Android 版本 / iOS 编译与真机、成像质量、前置拍摄（见 [ROADMAP §7](ROADMAP.md#7-实机测试矩阵与步骤)）。

> 以下「v0.4 增补基线」记录 v0.4.0 的功能与视觉范围（v0.4.1 在其上打补丁）；v0.4.0 初始交付数字（`test-capture` 37 项、Android 模拟器 35/35、APK 22.58 MB / versionCode 5 / SHA `efd8866d23d5b1b15d0ffcb5724ad70a121f2baead0ba9f463e6f687d3de5291`、PWA 9,568.71 KiB）作为历史保留；当前数字以本节与 [QA §2.11](QA.md#211-v041-真机验证2026-12-28) 为准。

## v0.4 增补基线（2026-12-28；优先于下文 v0.3 历史记录）

**沿用不变**：5-Tab（首页 / 外观 / 边框 / 图库 / 相机）；暗房黑 + 暖纸 + 朱红点睛；12 枚创意外观 / 4 组 18 枚 LUT / 14 张样片 / 6 款原创边框 / 29 款 Sony 机型；真实 / 演示边界；**不提供 App 内固件升级、不刷机、不要求关闭访问认证**。

| 层 | v0.4 增补内容 | 证据 |
| --- | --- | --- |
| 直出相机（App 内） | 全屏手机摄像头实时取景（前后切换、前置镜像）；原片 + 12 外观 = 13 个选择；强度 40–100%；快门 → Canvas 取帧 → 真实 33³ LUT + 颗粒 + 暗角烘焙（最长边 2048 / JPEG 0.92）→ 自动存相册 / 下载；直拍原片 + 直出作品双记录；结果页加边框 / 再拍 / 继续调整 / 完成；失败回退系统相机 / 相册 | [`CaptureScreen.tsx`](../src/screens/CaptureScreen.tsx)、[`capture.css`](../src/styles/capture.css)、[`test-capture.mjs`](../scripts/test-capture.mjs)、[QA §2.10](QA.md#210-v04-手机直出与本地照片验收2026-12-28) |
| 本地照片 → 滤镜 / 边框 | 首页「本地照片」/ 相机页 / 图库动作行 / 边框源条「导入」四类入口；JPEG/PNG/WebP/AVIF + EXIF；PhotoSheet「本地导入 · 原片」→ 调色 / 加边框；边框源条导入后自动选中；本地 / 直拍源按原图导出；实测本地照片 → 边框 2000px JPEG | [`LibraryScreen.tsx`](../src/screens/LibraryScreen.tsx)、[`FrameScreen.tsx`](../src/screens/FrameScreen.tsx)、[`PhotoSheet.tsx`](../src/screens/sheets/PhotoSheet.tsx) |
| 权限 / 原生 | Android `CAMERA` + camera / autofocus `uses-feature required=false`；iOS `NSCameraUsageDescription`；WebView 经 Capacitor `onPermissionRequest` 运行时授权；仅用户主动进入直出相机时请求；本地照片无存储权限 | [`AndroidManifest.xml`](../android/app/src/main/AndroidManifest.xml)、[`Info.plist`](../ios/App/App/Info.plist)、[`bridge.ts`](../src/native/bridge.ts) |
| 视觉 / 入口 | 直出取景暗房（`#080706`）+ 底部外观胶片条 + 72px 奶油圆环快门 + 朱红激活勾选；结果页 `#0B0A09` + 奶油实心主 CTA；Home 双卡（暗卡直出 / 暖纸本地）、Camera 双卡、Library 动作行、Frame 导入 tile、PhotoSheet 直出 / 直拍标识；诚实标签「手机摄像头 · 非 Sony 相机取景」 | [`DESIGN.md`](../DESIGN.md)「v0.4 增补」、`docs/screenshots/37-capture-live.png` … `42-capture-error.png` |
| 质量基线 | v0.4.1：14 个 Web 脚本全通过（`test-capture.mjs` 38 项）；42 张 Web + 29 张 Android 模拟器 + 4 张真机；Android 模拟器 35/35；Xiaomi Android 17 真机核心流程；APK v0.4.1 22.35 MB / versionCode 6 / SHA `ad8872b7…`；PWA 9,570.02 KiB；JS 637.58 KB / gzip 205.31 KB（v0.4.0 初始值见上） | [QA §2.10](QA.md#210-v04-手机直出与本地照片验收2026-12-28)、[QA §2.11](QA.md#211-v041-真机验证2026-12-28)、[ROADMAP §2](ROADMAP.md#2-p0-已交付清单)、`docs/screenshots/` |
| 诚实边界 | 取景是手机摄像头，不是 Sony 相机取景；直出是 App 内 LUT，不是机内 Creative Look；成片不写 EXIF / GPS；直接拍摄标「手机相机 / 内置摄像头」、相册回退标「手机相册 / 来自相册」，均不读取源 EXIF、不编造参数；无连拍 / 变焦 / 美颜 / 录像 / 多摄切换；**仅 1 台 Xiaomi 真机已验证，成像质量未评估、前置未拍、其它 OEM / iOS 未验** | [LEGAL.md](LEGAL.md)、[PRODUCT.md](PRODUCT.md) §4.9、[QA §2.11](QA.md#211-v041-真机验证2026-12-28) |

**v0.4 验收清单**（v0.4.0 初始交付记录；v0.4.1 更新见上节）：
- [x] Web：`npm run typecheck` / `npm run build` 通过；**14 个 Playwright 脚本全部通过**；`test-capture.mjs` **37/37**（v0.4.0 初始，v0.4.1 为 38/38）；既有 13 脚本 0 失败。
- [x] 截图：`scripts/capture-final.mjs` 对生产构建生成 **42 张** Web 截图（36 张既有 + `37-capture-live` / `38-capture-result` / `39-capture-to-frame` / `40-local-photosheet` / `41-camera-mobile` / `42-capture-error`）；0 console error。直出截图使用 ffmpeg 生成的 960×720 Y4M 虚拟摄像头画面（海岸样片），不是真实手机摄像头。
- [x] Android：`release/Atelier67-v0.4.0-debug.apk`（22.58 MB，versionCode 5 / versionName 0.4.0，SHA-256 `efd8866d23d5b1b15d0ffcb5724ad70a121f2baead0ba9f463e6f687d3de5291`）；Android 16 模拟器 35/35 项（详见 QA §2.10）；v0.3 的 21 项 E2E 仍是基线；29 张 Android 截图（含原生取景 `25-capture-live-native.png`）。
- [x] 文档：PRODUCT / ROADMAP / ARCHITECTURE / LEGAL / BASELINE / DESIGN / scripts README 同步到 v0.4.0；**无固件入口回归**。
- [x] 真机：v0.4.1 已完成首台 Xiaomi 2407FRK8EC（Android 17 / WebView 159）核心流程验证（见上节与 QA §2.11）；其它真机 / iOS 见 [ROADMAP §7](ROADMAP.md#7-实机测试矩阵与步骤)。

> 以下 §1–§4 为 v0.3.0 基线记录（历史）；v0.3 数字（13 个 Web 脚本 / 21 项 Android E2E / 36 + 24 张截图 / APK 22.34 MB / JS 614 KB / 预缓存 85 项 / 9,532 KiB）保留作历史对照；v0.4 的当前数字以上节与 [QA §2.10](QA.md#210-v04-手机直出与本地照片验收2026-12-28) 为准。

## 1. v0.3 基线包含什么（历史记录；v0.4 沿用与增补见上）

| 层 | 基线内容 | 证据 |
| --- | --- | --- |
| 品牌与语气 | Atelier 67（A67 / 67 印记）；「一台 Sony 相机，一间随身暗房」；诚实、具体、克制；**不提供 App 内固件升级**、不刷机、不要求关闭访问认证 | [DESIGN.md](../DESIGN.md)、[LEGAL.md](LEGAL.md) |
| 方向调整 | ① 移除固件升级 ② 保留 Wi-Fi/蓝牙连接与读取相机照片 ③ 新增相机参数 + 自定义边框 ④ 从 α6700 扩到 Sony 全系 | [v0.3.0 Release Notes](releases/v0.3.0.md) |
| 视觉系统 | 暗房黑 + 暖纸印样；重宋 Poster / Editorial 数字 / UI / Mono 元数据；行动红 `#C93D20` + 安全灯橙 `#F2542D`；5-Tab 浮动 Dock；下划线 Tabs、无图面角标、照片优先；边框工作室 = 暗房预览台 + 暖纸控件 | [DESIGN.md](../DESIGN.md)、[redesign.css](../src/styles/redesign.css)、[frame.css](../src/styles/frame.css)、[v03.css](../src/styles/v03.css) |
| 桌面 Showcase | 封面照片 + 6 格创意外观胶片条 + 真实可点的 App；顶栏：创意外观 / LUT 市场 / 调色台 / 边框工作室 / 真机边界 | [Showcase.tsx](../src/components/Showcase.tsx)、`docs/screenshots/34-desktop-showcase.png` |
| 移动端 IA | 5-Tab：首页 / 外观 / 边框 / 图库 / 相机；调色台全屏；连接 / 机型选择 / 配方 / LUT 包 / 照片 / 设置 / 指南 Sheet | [ARCHITECTURE.md](ARCHITECTURE.md) |
| 创意外观与 LUT | 真实：12 枚原创胶片配方（故事 / 色板 / 机内 Creative Look 参考 / App LUT）、4 组 18 枚 LUT、真实 `.cube`、CPU 3D LUT、对比 / 微调、保存自定义外观、SD 卡 ZIP（仅支持用户 LUT 机型的 S-Log3 视频） | [QA.md](QA.md)、[LEGAL.md](LEGAL.md) |
| 边框工作室 | 6 款原创模板（银盐白边 / 暗房黑框 / 胶片齿孔 / 画廊留白 / 参数铭牌 / 即刻相纸）+ 相机参数 8 项编辑 + 定义边框 + 保存「我的边框」+ JPEG / PNG（最长边 2000 px）；Canvas WYSIWYG；演示样片参数明确标注 | [FrameScreen.tsx](../src/screens/FrameScreen.tsx)、[frame.ts](../src/engine/frame.ts)、[frames.ts](../src/data/frames.ts)、[QA §2.9](QA.md#29-v03-方向升级验收2026-12-28) |
| Sony 全系与连接 | 29 款代表机型目录（α1 / α7 / α9 / α6000 / FX / ZV / RX）；搜索 / 系列筛选 / 切换演示设备；能力标注（CA / IEM、Creative Look、SSH、SDK / Command）；Wi-Fi / 蓝牙 / USB-C 连接界面与指南；**连接与相机读取为演示**；真机按四档分层 | [sonyCameras.ts](../src/data/sonyCameras.ts)、[sony-multicamera-connectivity.md](research/sony-multicamera-connectivity.md)、[FEASIBILITY.md](FEASIBILITY.md) |
| 真实 / 演示边界 | 真实：本地导入（EXIF、IndexedDB）、创意外观 / LUT、调色、边框、导出、图库、自定义、SD ZIP、PWA 离线。演示：无线连接、相机照片读取、Pro 解锁。不做：固件升级、刷机、BLE 传图、写机内存储、要求关闭认证 | [README §6](../README.md#6-真机接入边界重要)、[LEGAL.md](LEGAL.md) |
| 质量基线 | typecheck / build 通过；13 个 Web Playwright 脚本通过（含边框 16 项）；**Android 16 模拟器 21 项 E2E 通过**（含边框参数铭牌导出到相册）；36 张 Web + 24 张 Android 截图；PWA 离线；设计审计 | [QA.md](QA.md) |
| 内容资产 | 12 枚创意外观、18 枚 LUT、14 张 Unsplash 样片（演示 EXIF 覆盖多机型）、6 张封面 + 12 张缩略图、6 款原创边框模板、29 款 Sony 机型；作者 / 故事为演示设定 | [LEGAL.md](LEGAL.md)、[asset-attribution](research/asset-attribution.md) |
| 许可 | **MIT + NO CLAUDE License（MITNC-1.0）**：非 Excluded Party 享 MIT 风格权利（含商用）；Anthropic / Claude 排除；第三方素材各自许可；source-available，非 OSI 开源 | [LICENSE](../LICENSE)、[LEGAL §0](LEGAL.md#0-项目许可mit--no-claude-mitnc-10) |

**不在基线内 / 仍未完成（v0.3 时点）**：真实手机 / 相机实机验收（Android 仅模拟器；iOS 未编译）、全系无线直连（需 Command 授权 + 原生插件 + 实机）、固件远程写入（已明确移出产品）、账号 / 云 / 支付 / 创作者市场、HEIC / ARW、低端机性能、读屏全量、正式隐私政策与商标注册。v0.4 已实现手机直出与本地照片全链路，见上节；v0.4.1 已完成首台 Xiaomi 2407FRK8EC（Android 17 / WebView 159）真机核心流程验证（见上节与 QA §2.11）；其它真机 / iOS 验证仍未完成。详见 [ROADMAP](ROADMAP.md)、[QA §4](QA.md#4-未覆盖--待实机验证)。

---

## 2. 变更控制

> 以 v0.4 为当前基线；下列条目同时约束直出相机、本地照片入口与既有的创意外观 / 边框 / 全系目录。

### 可直接做（不需要重新确认方向；按 DESIGN.md 与 Pre-Flight 自检）

- 修 bug、空态 / 错误 / 边界文案、性能与无障碍修复。
- 在既有模式内新增内容：新创意外观 / LUT 包 / 边框模板（原创命名与版式）/ 新机型条目（须更新能力字段与来源）/ 新指南 / 新样片（更新授权台账）。
- 文案微调、把演示数据写得更诚实、补测试 / CI / 构建脚本。
- 提升可读性到既定目标（如正文 14–15px、减少 9–10px 元数据），不改变版式家族与颜色语义。
- 边框工作室内的新模板或控件，只要沿用「暗房预览台 + 暖纸控件 + 原创无品牌 Logo」语法。
- 直出相机内的文案 / 空态 / 错误提示微调；复用现有配方扩充直出外观；本地照片入口与 PhotoSheet 标识的文案修正；不改变 5-Tab / 直出暗房语法 / 诚实边界。

### 需先评审 / 更新 DESIGN.md / BASELINE

- 新增页面、改变 5-Tab 结构、改变边框工作室入口或主视觉构图。
- 改变直出相机入口、全屏取景语法、结果页主 CTA 或相机权限请求时机。
- 新增字体族 / 新强调色 / 3D / 玻璃 / 全站 dashboard 化。
- 改变 CTA 语义、重新引入图面多标签 / 满屏胶囊。
- **重新引入任何固件升级入口、刷机引导或远程写入承诺**。
- **改变真实 / 演示边界**：宣称“全系无线直连”、展示未验证机型为“已连接”、把演示 EXIF 当真实、要求用户关闭访问认证、写入机内 Look / 存储；**把手机摄像头直出写成 Sony 相机取景或机内 Creative Look、给直出 / 调色 / 边框成片写入 EXIF / GPS、为本地照片申请存储权限、把相册回退标成手机相机或把直接拍摄标成相册**；把 1 台 Xiaomi 验证写成「全机型真机验证」。
- 商业 / 合规（价格、Pro 权益、Sony 授权表述、隐私数据流）与第三方品牌素材使用。
- 更改项目许可 / No Claude 条款、新增开源许可。

> 评审方式：先在 [DESIGN.md](../DESIGN.md) 写清理由与影响面并跑 Pre-Flight；涉及流程的补 [QA.md](QA.md) 用例与 390 / 1440 截图；涉及机型 / 连接 / 法务的同步 [FEASIBILITY](FEASIBILITY.md)、[ROADMAP](ROADMAP.md)、[LEGAL](LEGAL.md)、[sony-multicamera-connectivity.md](research/sony-multicamera-connectivity.md)；涉及相机权限 / 直出 / 来源标注的同步 [ARCHITECTURE](ARCHITECTURE.md)、[DESIGN.md](../DESIGN.md) 与 QA §2.10 / §2.11。**不要把演示写成真实；不要把未验证的机型写成“已连接”；不要承诺全系直连；不要把手机直出写成 Sony 取景或机内 Look；不要把 1 台 Xiaomi 的验证写成全机型验证。**

---

## 3. 按这个版本推进的路线（v0.4.1）

### 现在就可以（不等 Sony 授权）

1. **继续真机矩阵 + iOS 构建**：首台 **Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159 / HyperOS）** 已实测核心流程（见 QA §2.11、`docs/screenshots/android-real/`）；继续在其它 OEM / Android 版本（Android 12–16 等）安装 `release/Atelier67-v0.4.1-debug.apk`，核对**直出相机权限（允许 / 拒绝 / 被占用）、WebView 取景、前后切换、相册写入、系统 Photo Picker / 本地照片**，以及边框 Canvas 导出、分享、OEM 相册、IME、手势返回、WebView ≥140、性能；iOS 在 macOS + Xcode 构建并走 TestFlight（`NSCameraUsageDescription` 已在 Info.plist，**尚未编译**）。
2. **直出相机边界复核**：首台 Xiaomi 实拍画面过暗、成像质量未评估、前置仅验证切换 / 镜像预览；后续在光线正常环境补测成像、前置拍摄、快门 / 烘焙耗时与发热；收集其它真机「拒绝相机 → 系统相机 / 相册回退」与「WebView 相机不可用」的失败样本；**不把 1 台 Xiaomi 或虚拟摄像头结果当成全机型 / 成像结论**。
3. **官方接力体验**：注册系统分享目标（Android share intent / iOS Share Extension）接住 CA 的「共享」；补 CA 2M / 原始设置、`CA_IMAGES`、IEM 的引导与检测；读卡器导入引导。
4. **边框工作室 1.1**：批量套用 / 单张覆盖参数、模板分享码、本地 Logo、原图像素导出、裁剪 / 画幅、更多原创模板（黑场字幕 / 取景器）、模板缩略图。
5. **内容与可读性**：正文提到 14px、长说明折叠；补「机内直出 vs App 外观」对照；扩充创意外观 / LUT；品牌情绪板与商店截图。
6. **PWA 发布**：`dist/` 部署到 HTTPS 静态托管，验证安装、离线与更新；**核实 HTTPS 下直出相机 `getUserMedia`**；作为不依赖商店的试用通道。

### 需要外部条件

1. **P1 全系读片**：企业主体经 Sony 中国工具包申请 **Camera Remote Command**，范围限定「只读照片导入」；先做 Android α6700 的 PTP/IP + SSH 实验性内测（主机指纹校验、凭据安全存储、不关闭认证），再评估 α7R V / α7 V / ZV-E10；iOS 单独 PoC。**未授权 / 未实机前不发布未授权直连，不宣称全系。**
2. **P2 机内能力**：Creative Look 写入、BLE 自动重连、遥控等仅在 Sony 书面确认 + 实机验证后评估；固件更新不做。
3. **商业化**：IAP / 订阅、创作者协议、分成与审核、隐私政策 / ICP / 软著、商标检索与注册（备选 Atelier 670 / 暗房 67）。

### 明确不做

- App 内固件升级、刷机、打包 / 分发 Sony 固件、引导 PowerBox 或非官方插件、写相机内部存储。
- 承诺全系 App 内直连、BLE 传照片、照片机内 LUT、边充边拍。
- 使用 Sony / Leica / Hasselblad 等品牌 Logo 或机身素材做边框；复制 GearFrame / 光影边框的界面、模板或素材。
- 用演示 EXIF 冒充真实拍摄；自动读取 GPS；把未验证机型显示为“已连接”。
- 把手机摄像头直出宣传为 Sony 相机取景或机内 Creative Look；把 App LUT 直出写成机内直出；给直出 / 调色 / 边框成片写入 EXIF / GPS。

**Android 模拟器复跑（本机已建 AVD）**：

```powershell
# 1) 启动 AVD（Pixel 7 / Android 16 / API 36 / Google APIs；无窗口）
& "D:\develop\android-sdk\emulator\emulator.exe" -avd atelier67_api36 -no-window -no-audio -no-boot-anim -gpu swiftshader_indirect -no-snapshot -memory 4096 -cores 6
# 2) 另一终端：清数据 → 安装 v0.4.1 → 启动 → raw-CDP 35 项回归（保留 v0.3 21 项 + 直出 / 本地照片断言）
powershell -ExecutionPolicy Bypass -File scripts/run-android-test.ps1
```

> v0.4.1 直出相机需要 `CAMERA` 运行时权限：`pm clear` 会清掉授权，自动化在进入直出相机前执行 `adb shell pm grant studio.atelier67.app android.permission.CAMERA`（`test-android.mjs` 已实现）；用户拒绝时回退系统相机 / 相册。多设备连接时先设置 `$env:ANDROID_SERIAL='<serial>'`（adb 使用）再运行 runner。模拟器 v0.4.1 重跑期间 qemu 崩溃一次，重启后 35/35 通过（最终 bridgeLogs 1 / unexpected 0）。

证据：`docs/screenshots/` **42 张 Web**（v0.4.1 重新生成，含 `37-capture-live` … `42-capture-error`）；Android 模拟器 **29 张**（`docs/screenshots/android/`，含 `25-capture-live-cdp.png` / `25-capture-live-native.png` / `26-capture-result-cdp.png` / `27-capture-export-file.jpg` / `28-local-photosheet-cdp.png`）；**真机 4 张**（`docs/screenshots/android-real/`：`01-album-fallback-result.png`、`02-local-photosheet.png`、`03-permission-denied.png`、`04-album-raw-sheet.png`；去隐私、相册回退用 Unsplash 样片）。v0.3 历史证据：36 张 Web + 24 个 Android 文件（含原生边框工作室、边框导出成片 `20-frame-export-file.jpg`、机型选择器、α7 V、真机边界）；历史基线：`v0.2.1/`、`android-v0.2.1/`、`v0.1/`。

---

## 4. 下一次交付的 Definition of Done（建议）

- [x] **首台 Xiaomi 2407FRK8EC（Android 17 / WebView 159）** 完成直出相机权限（允许 / 拒绝且不再询问 / 相册回退）、真实取景 / 直出 / 相册写入、直出 → 边框、本地照片 → 调色 / 边框、返回键 / 分享、覆盖安装保留数据（QA §2.11、4 张真机证据）。
- [ ] 其它 OEM / Android 版本真机 + iOS 真机（≥1 台，含刘海 / 灵动岛）完成 [QA §6](QA.md#6-发布前必须完成的验收门) 核心路径：本地导入、创意外观、边框导出、相册 / 分享、权限拒绝、安全区、返回键；补成像质量、前置拍摄、低端机性能。
- [ ] 边框工作室在真机 Canvas 导出耗时 / 内存 / 字体加载通过；6 款模板与自定义预设可复现（Xiaomi 已导出参数铭牌 1281×2000 / 4.4s 与银盐白边 1242×2000 / 4.7s，仍待多模板 / 其它机型复核）。
- [ ] 任何直连相关文案经 [FEASIBILITY](FEASIBILITY.md) / [全系研究](research/sony-multicamera-connectivity.md) / [LEGAL](LEGAL.md) 复核；**直出相机文案经 LEGAL / DESIGN 复核**：手机摄像头非 Sony 取景、App LUT 非机内 Look 在 UI / 数据 / 文档三处一致；演示与真实一致；**无固件入口**回归检查。
- [ ] `typecheck` / `build` / **14 个 Web 测试**（含 `test-capture.mjs` 38 项）/ Android **35 项**回归 / PWA 离线 / 新截图（42 Web + 29 Android 模拟器 + 4 真机）通过；新增改动同步 DESIGN.md（若涉及）与 QA §2.11。
- [ ] 如启动 P1：完成企业申请留资与 `SonyLink` 接口 / Mock；α6700 Android 内测包与主机指纹 / 凭据方案评审；未获授权前不进入 Beta。

---

**基线确认**：2026-12-27 确认 v0.2 Cover Story 设计基线；**2026-12-28 按用户方向调整升级为 v0.3.0**（移除固件、Sony 全系、创意外观、边框工作室）；**2026-12-28 完成 v0.4.0 增补**（App 内直出相机、本地照片 → 滤镜 / 边框、相机权限最小化）；**2026-12-28 完成 v0.4.1 真机验证补丁**（Xiaomi Android 17 首轮真机、相册回退来源标注、去 toast、`getAlbums`-first、38/38 与 4 张真机证据）。后续迭代以本文件与 [DESIGN.md](../DESIGN.md) 为准。
