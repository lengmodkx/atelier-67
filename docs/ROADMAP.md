# Atelier 67 落地路线图

> **版本** v0.4.1（真机验证补丁）｜ **日期** 2026-12-28 ｜ **构建** DEMO 0.4.1 ｜ **配套**：[产品白皮书](PRODUCT.md)、[设计系统](../DESIGN.md)、[制作基线](BASELINE.md)、[QA](QA.md)、[全系连接研究](research/sony-multicamera-connectivity.md)、[边框 App 研究](research/frame-apps.md)、[α6700 可行性（历史）](research/sony-a6700-feasibility.md)、[竞品简报](research/competitive-product-brief.md)、[样片授权](research/asset-attribution.md)
> 文中工期、人数、阈值均为**建议估算或目标**，不是承诺或实测；Sony 页面、许可与协议以官方最新为准（核对日 2026-12-28）。

## 0. 结论与当前阶段

**当前：P0 可演示（v0.4.1），P1 未开始。** Web/PWA 端真实运行本地导入、**App 内手机直出**、创意外观 / LUT、调色、边框、导出；**Android Debug APK（v0.4.1，22.35 MB，versionCode 6）已在 Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159）真机实测核心流程（详见 [QA §2.11](QA.md#211-v041-真机验证2026-12-28)），并在 Android 16 模拟器通过 35/35 项 E2E（详见 [QA §2.10](QA.md#210-v04-手机直出与本地照片验收2026-12-28)）**；iOS 工程已生成（0.4.1+6）但未编译；均未上架；无真实相机连接、无 Sony 授权、无原生插件。

> **2026-12-28 v0.4.1 真机验证补丁**：首轮真机（Xiaomi 2407FRK8EC / Android 17 / API 37 / WebView 159，CSS 375×834 / DPR 3.25 / HyperOS）后修复 3 项：① **相册回退误标**——「从相册选一张」记为「手机相册 / 来自相册 / 相册原片 / 相册直出 / 相册直出作品 / 相册直出记录」；直接拍摄保持「手机相机 / 内置摄像头 / 直拍原片 / 手机直拍 / 直出作品」；两条路径均不读源 EXIF、不编造、不写 EXIF / GPS；② **结果页 toast 遮挡主 CTA**——去掉直出成功 toast；③ **每次保存 `Album already exists`**——`saveImageToDevice` 先 `getAlbums` 仅缺失时 `createAlbum`（模拟器 bridgeLogs 3→1；真机保存后 0 报错）。真机已验证权限允许 / 「拒绝且不再询问」→ 错误卡 → 相册回退、真实取景 / 直出 / 相册写入、直出 → 边框、本地照片 → 调色 / 边框、返回键 / 分享、覆盖安装保留数据；边界见 §7 与 QA §2.11。APK v0.4.1 22.35 MB / SHA-256 `ad8872b7d9f55e35e0226054a24513d3d7f8535178e3120d50e98b0fcf2a2d2a` / versionCode 6；`test-capture.mjs` 38/38；真机证据 4 张见 `docs/screenshots/android-real/`。

> **2026-12-28 v0.4.0 更新**：在 v0.3.0 基线上新增 ① **App 内直出相机**（手机摄像头实时取景 → 原片 + 12 外观 → 快门后 33³ LUT + 颗粒 + 暗角烘焙 → 自动存相册 / 图库双记录）；② **本地照片 → 滤镜 / 边框**全链路与首页 / 相机 / 图库 / 边框源条四处入口；③ Android `CAMERA` 与 iOS `NSCameraUsageDescription`、WebView 运行时授权。**手机摄像头不是 Sony 相机取景；直出是 App 内 LUT，不是机内 Creative Look；成片不写 EXIF / GPS。** v0.3 的 Sony 全系、边框工作室、无固件方向继续有效。验收见 [QA §2.10](QA.md#210-v04-手机直出与本地照片验收2026-12-28)。

> **2026-12-28 方向升级（v0.3.0）**：按用户调整——① **移除 App 内固件升级**；② 保留 Wi-Fi / 蓝牙连接与读取相机照片（演示 + 官方接力）；③ 新增 **边框工作室**（6 原创模板 + 相机参数 + 自定义 + 我的边框）；④ **Sony 全系 29 款机型**目录与选择器。研究依据：[frame-apps.md](research/frame-apps.md)、[sony-multicamera-connectivity.md](research/sony-multicamera-connectivity.md)；验收见 [QA §2.9](QA.md#29-v03-方向升级验收2026-12-28)。v0.2 “Cover Story” 设计基线继续有效；视觉语法变更需按 [BASELINE](BASELINE.md) §2 评审。

**三个判断**：① P1 的瓶颈不是界面，而是 **Sony 授权与原生 PTP / SSH 稳定性**；Command 2.02 仅企业、免费、可商用，约 50 款；2026 年无移动端 SDK / 公开 API；α6700 是 Android 第三方实证最完整的机型。② **强制 SSH 是 2026 最大变化**（α7 V / α7R VI / RX10 V 无 Off），且 **2027 年 PTP2 风险临近**：PoC 首日核对 README，支持 SSH 指纹与凭据安全存储，传输层可替换；**不要求用户关闭访问认证**。③ 不押单一路径：授权不获批时，Plan B 放大 P0 真实价值（读卡器 / CA / IEM 接力 → 本地导入 → 创意外观 → 边框 → 导出 / SD 卡包），不发布未授权直连。

**路径**：P0 冻结（v0.4 已交付）‖ 企业主体 + Command 留资 ‖ `SonyLink` + Android α6700 PTP/IP + SSH 内测（4–6 周）→ 第 6 周 Go/No-Go → Beta（8–12 周，20–50 人）→ P2（条件触发）→ P3（PMF 后）。

## 1. 能力现状矩阵

| 需求 | 状态 | 现状/证据 | 依赖/下一步 |
| --- | --- | --- | --- |
| 读卡器/相册导入、图库、EXIF、级联删除 | 已实现 | JPEG/PNG/WebP/AVIF ≤40 MB；v0.4 首页 / 相机 / 图库 / 边框源条入口强化；`localImport.ts`、`useAppStore.ts`、`LibraryScreen.tsx` | 无；P1 补 HEIF/预览 |
| **手机直出相机（App 内）** | 已实现 | 手机摄像头实时取景（前后切换、前置镜像）、原片 + 12 外观、强度 40–100%、快门后 33³ LUT + 颗粒 + 暗角烘焙（≤2048 / JPEG 0.92）、自动保存相册 / 下载、原片 + 直出作品双记录（直接拍摄 / 相册回退分源）、结果页加边框 / 再拍 / 继续调整；`CaptureScreen.tsx`、`capture.css`、`test-capture.mjs` 38 项；**Xiaomi Android 17 真机实测核心流程（QA §2.11）** | 其它 OEM / Android 版本 / iOS / 成像质量 / 前置拍摄待验；无连拍 / 变焦 / 美颜 / 录像 / 多摄切换；不是 Sony 相机取景 |
| **本地照片 → 滤镜 / 边框** | 已实现 | 首页 / 相机 / 图库 / 边框源条入口；JPEG/PNG/WebP/AVIF + EXIF；PhotoSheet 调色 / 加边框；边框源条导入并自动选中；2000px JPEG 导出；`test-capture.mjs` | HEIC / ARW 仍不支持；无批量导出 |
| 相机直连导入、相机照片读取 | 演示 | 14 张演示样片 + 模拟读取；`LibraryScreen.tsx`、`CameraScreen.tsx` | P1 授权 + 原生插件 + 实机；官方 CA / IEM 接力今天可用 |
| 连接 / 相机信息 / 控制 | 演示 | `CameraScreen.tsx`、`ConnectSheet.tsx`；29 款机型切换；默认 Wi-Fi 演示连接；强制 SSH 提示；**v0.4 直出相机的取景来自手机摄像头，不是 Sony 相机** | P1；Sony 实时取景 / 拍摄控制列 P1.5 |
| 创意外观、试色、故事、双轨参考 | 已实现 | 12 枚 / 5 作者；`recipes.ts`、`RecipeSheet.tsx`；机内参考已通用化到支持 Creative Look 的机型 | 分机型机内参考待实机校准 |
| 边框工作室 | 已实现 | 6 模板 + 8 项参数 + 定义边框 + 我的边框 + JPEG/PNG 2000px；v0.4 源条「导入」tile、本地 / 直拍 / 相册源按原图导出；`FrameScreen.tsx`、`engine/frame.ts`；`test-frame.mjs` 16 项 + `test-capture.mjs` 直出 / 本地 → 边框；真机直出 → 边框 1281×2000（参数铭牌）、本地 → 边框 1242×2000（银盐白边） | 批量 / 分享码 / 原图像素 / Logo 列 1.1 |
| Sony 全系目录 | 已实现 | 29 款机型；`sonyCameras.ts`；`CameraPickerSheet.tsx`、`GuideSheet.tsx` 四档能力 | 能力字段随研究与授权更新 |
| 照片 LUT 调色、对比、三档导出 | 已实现 | 33³ CPU 引擎；`EditorScreen.tsx`、`engine/*` | HEIC/RAW、低端机性能待补 |
| `.cube` 导入/导出、SD 卡 ZIP | 已实现 | 解析 2–65 点、导出 33³；`cube.ts`、`sdPack.ts` | 用户手动写卡；不代写相机 |
| 机内 LUT / Creative Look 写入 | 仅指南 / 规划 | SD/PPLUT 指南已实现；写机无公开 API | P2：授权 API + 实机 + 书面确认 |
| 固件升级 | — **已移出产品** | v0.3 删除固件中心 / 演示升级 / 数据 / 指南 / 测试 / 截图；只读版本提示保留 | 不做；固件走 Sony 官方渠道 |
| 创作者市场 / 云 / 视频 LUT / RAW | 演示或规划 | Pro 体验解锁无支付；其余无 | P3；见 §5 |

## 2. P0 已交付清单

| 模块 | 交付与证据 |
| --- | --- |
| 设计 / 壳 | `tokens.css`、`redesign.css`、`v03.css`、`frame.css`、**`capture.css`**、`Showcase.tsx`、`App.tsx`、5-Tab `TabBar`；`docs/screenshots/01-home.png`、`03-home-frame-band.png`、`34-desktop-showcase.png`、`37-capture-live.png`、`38-capture-result.png`、`39-capture-to-frame.png`、`40-local-photosheet.png`、`41-camera-mobile.png`、`42-capture-error.png` |
| 内容 / 数据 | 12 创意外观、4 组 18 LUT、14 样片、6 边框模板、29 Sony 机型；`recipes.ts`、`lutPacks.ts`、`samples.ts`、`frames.ts`、`sonyCameras.ts`；研究 7 份 + `asset-attribution.md` |
| 导入 / 图库 | `localImport.ts`、`useAppStore.ts`；`scripts/test-local/library/cascade/delete.mjs`、**`test-capture.mjs`（本地照片 → 图库 / 调色 / 边框）**；`docs/screenshots/16-camera-roll.png`、`18-import-progress.png`、`19-import-complete.png`、`15-library-mine.png`、`40-local-photosheet.png`；`docs/QA.md` |
| 引擎 / 调色台 | `cube.ts`、`color.ts`、`cpu.ts`、`render.ts`、`EditorScreen.tsx`；`scripts/test-editor.mjs`、`test-editor2.mjs`、`test-final.mjs`、**`test-capture.mjs`（直出复用 `renderPhotoToBlob`）**；`docs/screenshots/05-color-looks.png`、`08-editor.png`、`09-editor-compare.png`、`11-export-options.png`、`12-export-done.png`；`.cube` 由 `test-sheets.mjs` 实时生成并校验 |
| **直出相机 / 本地照片（v0.4 / v0.4.1）** | `CaptureScreen.tsx`（`origin: 'camera' \| 'album'` / `fromAlbum`）、`capture.css`、`useUiStore`（`captureOpen` / `pendingImport` / `requestImport` / `consumeImportRequest`）、`addCapturePhoto`、`EditSnapshot.direct`、`LibraryPhoto.source: 'capture'`；`scripts/test-capture.mjs`（38 项）；`docs/screenshots/37-capture-live.png` … `42-capture-error.png`；**真机证据 4 张 `docs/screenshots/android-real/`**（01-album-fallback-result / 02-local-photosheet / 03-permission-denied / 04-album-raw-sheet）；本地照片 → 调色 / 边框 → 2000px JPEG 导出 |
| 边框工作室 | `frames.ts`、`engine/frame.ts`、`FrameScreen.tsx`、`frame.css`；`scripts/test-frame.mjs`（16 项）+ `test-capture.mjs` 直出 → 边框 / 本地照片 → 边框；`docs/screenshots/26-frame-studio.png`、`27-frame-spec.png`、`28-frame-film.png`、`29-frame-gallery.png`、`30-frame-panel.png`、`31-frame-params.png`、`32-frame-exported.png`、`39-capture-to-frame.png`；Android 导出 `android/20-frame-export-file.jpg`（1170×2000 / 227 KB） |
| SD 卡包 | `sdPack.ts`、`lutTransfer.ts`；`scripts/test-market.mjs` 实时生成并校验 ZIP（`Private/Sony/PRO/LUT/*.cube` + README、ASCII 短名）；`docs/QA.md` §2.2 |
| 相机 / 全系 / 指南 / 设置 | `CameraScreen`（含 v0.4「手机直出与本地照片」区块）、`CameraPickerSheet`、`ConnectSheet`、`GuideSheet`、`SettingsSheet`、`sonyCameras.ts`；`scripts/test-camera/sheets/final.mjs`；`docs/screenshots/20-camera-top.png`、`21-camera-read.png`、`22-camera-models.png`、`23-camera-picker.png`、`24-camera-a7v.png`、`25-realdevice-guide.png`、`33-settings.png`、`41-camera-mobile.png`、`42-capture-error.png`；**无固件中心** |
| PWA/原生 | `vite.config.ts`、`dist/sw.js`、`manifest.webmanifest`；`capacitor.config.ts`、`android/*`、`ios/App/App/Info.plist`、`resources/*`、图标；构建通过（precache 85 项 / **9,570.02 KiB**；JS **637.58 KB / gzip 205.31 KB**；CSS **197.89 KB / gzip 34.70 KB**）；`npx cap sync` 已同步最新 `dist`；**Android Debug APK v0.4.1**（`release/Atelier67-v0.4.1-debug.apk`，22.35 MB，versionCode 6 / versionName 0.4.1，SHA-256 `ad8872b7d9f55e35e0226054a24513d3d7f8535178e3120d50e98b0fcf2a2d2a`；**Android 16 模拟器 35/35 项 E2E，详见 [QA §2.10](QA.md#210-v04-手机直出与本地照片验收2026-12-28)**；**Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159）真机核心流程实测通过，详见 [QA §2.11](QA.md#211-v041-真机验证2026-12-28)**）；**其它真机 / iOS 未验证、未 release 签名、无 AAB / IPA；iOS 未编译（0.4.1+6）**；Android `CAMERA` + camera / autofocus `required=false`（合并清单含 `INTERNET` / `VIBRATE`），iOS 新增 `NSCameraUsageDescription` |
| 文档 / 测试 | 白皮书、路线图、制作基线、`DESIGN.md`、研究 7 份（设计 2 + 边框 1 + 全系连接 1 + 技术 / 竞品 / 样片 3 + 18 张参考站截图）、`docs/QA.md`、`docs/ARCHITECTURE.md`、`docs/LEGAL.md`、`docs/FEASIBILITY.md`；`docs/screenshots/` **42 张 Web** + **29 张 Android 模拟器** + **4 张真机证据**（`android-real/`）+ v0.2.1 / v0.1 基线；**14 个 Web Playwright 脚本**（含 `test-capture.mjs` 38 项）+ Android raw-CDP **35 项 E2E**；断言较弱、无 CI、无单测 |

**判断**：按「本机完成手机直出 / 本地导入 → 创意外观 → 微调 → 导出 → 回存 / 再编辑 → 加边框；直出 / 本地照片 → 边框 2000px；`.cube`/ZIP 可生成；PWA 离线；Android 模拟器可安装运行；29 款机型切换；**Xiaomi Android 17 真机核心流程**」已可外部试用；`docs/QA.md` 记录了 Web/PWA 自动化验收（14 个脚本，含直出 38 项断言）、Android 16 模拟器 35/35 项 E2E（§2.10）与首台真机验证（§2.11；v0.3 的 21 项与 36 + 24 张截图作为历史保留）。按「可上架、可真机、可自动回归」仍缺**其它真机矩阵（其它 OEM / Android 版本 / iOS、成像质量与前置拍摄）**、iOS 构建、release 签名与上架、强断言测试、CI 与合规材料。**P0 不是上线，是获取真实反馈的起点。**

## 3. P1 全系读片：官方接力 + α6700 内测 + 授权

### 3.1 目标与范围

> v0.4 的直出相机使用手机摄像头，只是 P0 的随身出片入口，**不替代**本节的 Sony 相机读片；Sony 实时取景 / 拍摄控制仍列 P1.5，且需授权与实机验证。

**P1.0（不依赖 Sony 授权，立刻做）**：注册系统分享目标（Android share intent / iOS Share Extension）接住 CA「共享」；补 CA 2M / 原始设置、`CA_IMAGES`、IEM（RAW→JPEG）的引导与检测；读卡器导入引导；**覆盖全系可导入**，这是“全系”最诚实的兑现方式。

**P1.1（Android α6700 实验性内测）**：α6700（最新固件）通过 Wi-Fi PTP/IP + SSH / USB OTG 直接列卡并下载到「我的图库」；支持主机指纹校验、凭据安全存储、**不要求关闭访问认证**；连接状态、机型 / 固件实测能力、传输进度真实；可取消、重试、重连；复用 EXIF / IndexedDB / 创意外观 / 边框 / 导出。先 JPEG，HEIF 次之，ARW 可先「原文件 + 预览」；**不含固件、写机、视频、实时取景**（控制列 P1.5）。未验证机型 / 固件不显示“已连接”。

**P1.2（Sony Camera Remote Command 授权后扩展）**：企业主体申请 Command 2.02，范围限定「只读照片导入」；确认移动端自研 PTP / SSH、`SDIO_GetContentData` / RemoteTransfer 逐机型支持、分发与保修条款；按已核实机型扩展（α6700 → α7C II / α7 IV → α7R V / α7 V / ZV-E10 → α6600 / α6400 / RX100 VII）；RX10 V / FX5 不承诺；2027 PTP2 风险保留协议替换。SDK 2.02 只做桌面伴随，不作为手机直连方案。

> 详细四档能力、机型分组与 48 条来源见 [sony-multicamera-connectivity.md](research/sony-multicamera-connectivity.md)。下文 3.2–3.6 的 α6700 PTP / USB / 授权流程仍适用，但**不得要求用户关闭访问认证**；固件更新已移出本产品。

### 3.2 架构与 Capacitor 原生插件接口建议

```text
React UI（现有 Web 内核）
  └─ Capacitor 原生插件（Android Kotlin / iOS Swift）
        └─ src/native/sonyLink.ts（TS 能力探测 + 统一接口 + MockTransport）
        ├─ MockTransport   演示/测试
        ├─ UsbPtp          Android USB Host + PTP（P1）；iOS 用 ImageCaptureCore 仅导入
        ├─ CrCommandPtpIp  P1 主力：授权后 PTP/IP（15740，优先 PTP3）
        ├─ BleLink         P2：配对/唤醒/重连，不传媒体
        └─ SdkBridge       可选桌面伴随（P2+）；SDK 仅 PC，不随 App 分发
```

接点：`LibraryScreen`「相机照片」改为可选 `listMedia()`（保留演示 fallback）；`importLocalFiles` 复用为导入入口；`CameraScreen` / `ConnectSheet` / `CameraPickerSheet` 读真实快照与已核实能力；**无固件模块**；P1.0 先注册系统分享目标接住 CA「共享」。SSH 主机指纹校验、凭据入 Keychain / Keystore，日志脱敏，不上传相机数据；**不要求关闭访问认证**。

```ts
type Transport = 'usb' | 'wifi' | 'ble';
interface SonyCaps {
  model: string; firmware: string; // 只读兼容性提示，不参与升级
  ptp: 'ptp2' | 'ptp3' | 'unknown'; auth: 'ssh-required' | 'optional' | 'legacy';
  transports: Transport[]; canList: boolean; canDownload: boolean;
  canControl: boolean; canWriteLook: boolean;
}
interface MediaItem { id: string; kind: 'jpeg' | 'heif' | 'raw' | 'movie'; fileName: string; bytes: number; width?: number; height?: number; capturedAt?: string; }
interface SonyLink {
  capabilities(): Promise<SonyCaps>;
  connect(o: { transport: 'usb' | 'wifi'; ssid?: string; passphrase?: string; host?: string; port?: number }): Promise<SonyCaps>;
  disconnect(): Promise<void>;
  status(): Promise<{ connected: boolean; transport?: Transport; battery?: number; freeBytes?: number }>;
  listMedia(o?: { cursor?: string; limit?: number; kinds?: MediaItem['kind'][] }): Promise<{ items: MediaItem[]; nextCursor?: string }>;
  download(o: { ids: string[]; onProgress: (p: { index: number; total: number; bytes: number; item: MediaItem }) => void }): Promise<void>;
  cancel(): Promise<void>;
  // P2 仅书面确认 + 实机后：blePair() / bleWake() / setCreativeLook()
}
```

事件：`transferProgress`、`connectionChanged`、`error`；错误码：`PERMISSION_DENIED`、`USB_DETACHED`、`AUTH_REQUIRED`、`AUTH_FAILED`、`TIMEOUT`、`UNSUPPORTED`、`BUSY`、`CANCELLED`、`IO_ERROR`。**主链路不引入实验性 NAPI/Node 原生模块**；RAW 解码若需原生库，用独立插件或 WASM，与 PTP 隔离。

### 3.3 Sony 授权申请（中国大陆）

| 维度 | Camera Remote Command（P1 首选） | Camera Remote SDK |
| --- | --- | --- |
| 形态/对象 | PTP 协议参考 + 示例；免费；**仅企业**；可销售应用 | C++ API；免费；个人能否获批需确认；适合内部/桌面 |
| 运行环境 | 协议级，可在自有设备实现（许可写 "on your device"） | macOS/Windows/Linux；**无 iOS/Android** |
| a6700 | 支持（仅最新固件）；USB/LAN/Wi-Fi；PTP-IP 自 2024.1 | 1.09 起支持；Wi-Fi 经第三方实证 |
| 远程固件（仅记录；**本产品不做**） | 2.00 起，按机型；**a6700 公开未知** | 仅 ILX-LR1 |
| 2027 风险 | PTP2 部分机型可能失效（README 为准） | 不适用 |

**步骤（建议，以官方留资/沟通为准）**：

1. **主体**：境内注册企业（营业执照、统一社会信用代码、对公信息、授权代表、联系人）；Command 不对个人开放。
2. **入口**：索尼中国「[相机遥控工具包](https://www.sonystyle.com.cn/minisite/cross/appcenter/di/camera_remote_toolkit/index.html)」→ [Command](https://www.sonystyle.com.cn/minisite/cross/appcenter/di/camera_remote_toolkit/command.html) / [申请与支持](https://www.sonystyle.com.cn/minisite/cross/appcenter/di/camera_remote_toolkit/support.html) 扫码留资；全球 Command 页的 Mainland China 亦指向该入口。官方 FAQ：免费、可销售应用、个人不可下载。
3. **首次沟通**：产品（Atelier 67，Sony 全系 Android/iOS；先 α6700 内测）、集成范围（**只读照片导入**；控制 / 写入另议）、机型与固件（ILCE-6700 等；**不涉及固件更新**）、移动端自研 PTP + SSH 的许可边界、商业模式（Free + Pro 订阅 / 单包）、地区与量级。
4. **材料包（建议，以实际要求为准）**：企业资质与简介、产品演示、功能清单与分期、技术与数据流图（本地处理、不上传、不存凭据）、机型与测试计划、安全与隐私说明、合规承诺（不逆向、不拆分/再分发、不绕过认证、不暗示官方、告知保修影响）、商业计划、联系人与时间表。
5. **签 NDA/许可**：确认移动端自研 PTP 是否被允许、能否随 App 分发、商用/地区/出口管制、宣传审核。
6. **取资料包**：Command 2.02.00（命令参考、示例、README、许可）；核对 α6700 等目标机型支持命令、接口、`SDIO_GetContentData` / RemoteTransfer、**PTP2 2027 名单**、Access Authen / SSH 要求、移动端分发与保修边界。**不申请、不实现 Remote Firmware Update。**
7. **合规落地**：律师审阅；应用内非官方声明、保修提示与用户同意、隐私政策；不要求关闭 Access Authen；不把 SDK/参考/示例打包进公开仓库或移动端。

**许可红线**：不逆向、不修改/拆分/再分发 Sony 组件、不绕过保护；不暗示官方/背书；自行支持；告知可能影响保修；遵守出口管制；**不把 SDK 嵌入手机**。**不获批/无回应**：不发布直连，转 Plan B（§10）；SDK 桌面伴随仅在拿到 SDK 且验证价值后考虑。

### 3.4 Android / iOS 传输方案

| 平台 | 方案 | 范围 | 风险/备注 |
| --- | --- | --- | --- |
| Android USB | USB Host + PTP（优先 PTP3）；PC Remote | 列卡、下载、取消/重连 | 运行时 USB 授权；OEM 差异；开源参考仅 PoC，不直接复用无许可代码 |
| Android Wi-Fi | 加入 Wi-Fi Direct 热点 + TCP 15740 PTP/IP | 列卡、下载；可选控制 | Access Authen；Android 10+ 热点加入体验；前台稳定优先 |
| iOS USB | ImageCaptureCore | 仅导入 | 需 USB-C 线/转接；相机 PC Remote 模式 |
| iOS Wi-Fi | 加入 `DIRECT-…` + Network.framework | 列卡、下载 | 本地网络权限；前台限制；需实测 |
| BLE（P2） | CoreBluetooth / BluetoothGatt | 配对/唤醒/重连 | 私有 GATT 未公开，需实机与法律评审 |
| 兜底 | Creators' App→相册→本地导入；读卡器 | 始终可用 | 始终保留 |

**顺序**：Android USB → Android Wi-Fi → iOS（Wi-Fi 或 ImageCaptureCore，按用户结构与授权）→ 另一条 → BLE。Creators' App/PC Remote 互斥、PD 仅关机充电、Access Authen 等限制必须讲清。

### 3.5 验收标准

- **功能**：FW 2.00 下至少一条链路完成「连接→列卡→多选→下载→入图库→调色→导出→回存」；20+ 张 JPEG（含大图）成功；取消/断连/重连/去重可用；EXIF 与方向正确；真实/演示可区分；失败可一键回退本地导入。
- **目标（建议，非实测）**：50 张成功率 ≥99%、无丢图/损坏（大小/hash 校验）；冷启动连接成功率 ≥90%；无伪连接；崩溃会话率 ≤1%；记录首图与单张平均耗时作基线。
- **安全合规**：凭据入 Keychain/Keystore 不打日志；显式同意与保修提示；不要求关闭 Access Authen；不分发 Sony 组件；权限拒绝有引导；律师与许可确认。
- **证据**：按 §7 矩阵留档，QA、法务与 Sony 对接人签字。

### 3.6 工期估算（建议）

| 阶段 | 周期 | 内容 |
| --- | --- | --- |
| 准备 | 第 1–2 周 | 企业主体/留资/许可沟通；`SonyLink` + Mock；测试环境（a6700 FW 2.00、测试机、USB-C 线/转接、SD 卡） |
| PoC | 第 3–5 周 | Android USB PTP、iOS ImageCaptureCore；Wi-Fi PTP/IP 预研；法律评审 |
| 决策 | 第 6 周 | **Go/No-Go**（授权进展 + 一条链路 + PTP 路线） |
| 集成 | 第 7–10 周 | 接图库、错误/重试/取消、引导/权限、性能、第二条链路 |
| Beta | 第 11–12 周 | 20–50 位用户、修阻塞、发布候选与报告 |

合计 **4–6 周 PoC、8–12 周 Beta**；授权周期另计（假设 4–12+ 周，不保证）；第 6 周未过门不进入 Beta。

## 4. P2：BLE 唤醒、机内写入与其他增强（条件触发）

- **固件远程更新：不做（永久移出产品）。** 不打包、不写入、不引导刷机；只保留只读版本兼容性提示。Sony 官方仅支持 Creators' App 或 SD 卡 `BODYDATA.DAT`。
- **BLE**：配对、唤醒、自动重连与辅助切 Wi-Fi；**不传照片**。Android 补蓝牙/附近设备/网络权限，iOS 用 CoreBluetooth 并完善文案；优先官方公开规范或 Command 能力，私有 GATT 需实机与法律评审；RMT-P1BT 类遥控仅非官方实验，不默认启用。
- **Creative Look 写入**：仅当 Command/SDK 明确暴露且 a6700 实机验证通过。验收：写入 Custom Look 1–6 或基底成功、读回一致、槽位/PP/Log 冲突处理正确、失败可回滚、保修边界清晰；保留「复制参数 + 手动设置」；不做「已写入」假象；API 不支持则永久维持手动参考。
- **其他**：HEIC、ARW 原文件/预览、日期/类型筛选、SAF 直接写 SD 卡、英文/繁中、可访问性、opt-in 崩溃/性能监控。

## 5. P3：市场、云、视频 LUT、RAW 与跨机型（PMF 后）

- **创作者市场**：邀请 10–20 位，联名/预售验证；UGC 需版权承诺、原创声明、样片授权、AI 标注、人工审核、举报下架；定价 ¥18–38/包或订阅内含，分成 60–70%（扣渠道费后）；接 IAP、结算、发票与个税；建榜单/评价与防搬运。前置：WEW/留存/导出达标、支付分账合规、10+ 创作者签约。
- **云（可选）**：只同步配方/LUT 元数据/收藏，默认关闭、单独同意、可导出删除；照片不上云或端到端加密；遵守 PIPL/GDPR/CCPA；不做云相册、不训练模型。
- **视频 LUT**：先 S-Log3 输入监看/套用/导出 1080p，再 4K；做 S-Gamut3(.Cine)→Rec.709 管理与编码性能；对齐 User1–16/PPLUT 说明；不做剪辑/降噪/多机位。
- **RAW**：先「原文件 + 内嵌预览」，再评估 LibRaw/WASM 或原生，16-bit 与性能/内存；需求不足不投入。
- **边框市场与创作者**：原创边框模板分享码 / 市场、Pro 模板、本地 Logo、批量；与创意外观 / LUT 同一创作者体系；不使用品牌 Logo / 机身素材。
- **跨机型**：v0.3 已建立 29 款目录与能力字段；P3 按真实授权与实机结果更新能力矩阵、扩展 Command 覆盖与分机型测试；评估「Atelier 670」；不早于 α6700 内测 PMF。
- **其他**：桌面伴随（SDK 授权下的控制/取图）、DaVinci/Premiere 插件、B2B（工作室/教育/旅拍）、联名。
- **不做**：通用修图/剪辑/降噪；云相册；刷机/改固件/插件市场；PowerBox/FTP；照片机内 LUT；AI 生成；社交信息流；硬件/电商。

## 6. 构建与发布清单

**当前状态与缺口**：`npm run typecheck`、`npm run build` 通过（precache 85 项 / **9,570.02 KiB**；JS **637.58 KB / gzip 205.31 KB**；CSS **197.89 KB / gzip 34.70 KB**）；`npx cap sync` 已同步最新 `dist`；**Android Debug APK v0.4.1** 已构建（`release/Atelier67-v0.4.1-debug.apk`，22.35 MB，versionCode 6 / versionName 0.4.1，SHA-256 `ad8872b7d9f55e35e0226054a24513d3d7f8535178e3120d50e98b0fcf2a2d2a`），在 Android 16 模拟器通过 35/35 项 E2E（`docs/QA.md` §2.10），并在 **Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159）真机实测核心流程**（`docs/QA.md` §2.11）。**仍缺**：其它真机矩阵（其它 OEM / Android 版本 / iOS、实拍成像质量与前置拍摄）、iOS 编译 / IPA、release 签名 / AAB、商店素材 / 隐私政策 / 备案、CI。

- **Web/PWA**：`npm install` → `npm run typecheck` → `npm run build` → `npm run preview`；按 `docs/QA.md` §1/§5 复跑构建、PWA 离线与 PWA 验收；截图见 `docs/screenshots/`；**HTTPS 部署**（直出相机 `getUserMedia` 需要安全上下文，localhost 除外）；核对 `manifest.webmanifest`、SW 缓存、离线回退；字体/样片本地；隐私政策/协议/客服入口；中国大陆自建站需 ICP 备案；清理测试文案。
- **Android**：JDK 21、Android SDK 36、Gradle 8.14.3、AGP 8.13；`minSdk 24`、`target/compileSdk 36`、`applicationId studio.atelier67.app`、`versionName 0.4.1` / `versionCode 6`（`android/variables.gradle`、`app/build.gradle`）。流程：`scripts/build-android.ps1` 或 `npx cap sync android` → `cd android && ./gradlew assembleDebug`；图标在 `resources/`（`npx capacitor-assets generate` 重建）。Release keystore 不入库；复核 `usesCleartextTraffic`（当前 `true`，Release 建议收紧）；当前权限：`INTERNET`、`CAMERA`、`VIBRATE`（合并清单，另有系统/插件项）与可选 `uses-feature`（camera / autofocus / USB Host，均 `required=false`）；`CAMERA` 由 Capacitor `BridgeWebChromeClient.onPermissionRequest` 在首次进入直出相机时运行时请求；`saveImageToDevice` 先 `getAlbums` 仅缺失时 `createAlbum`（v0.4.1，消除 `Album already exists`）；P1/P2 按需补 USB / 蓝牙 / 附近设备 / 本地网络并同步隐私与商店声明；原生库注意 16KB page size。商店：图标/截图/隐私 URL/数据安全/分级/客服；Google Play Billing；中国区需软著、App 备案、隐私合规；**相机权限用途须在数据安全表与隐私政策如实声明**。**真机**：Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159）已实测核心流程；其它 OEM / 版本待测。
- **iOS**：macOS + Xcode（本机 Windows，无 `xcodebuild`）；部署 iOS 15.0；Bundle ID `studio.atelier67.app`；SPM 结构；工程版本 0.4.1+6。流程：`npm run build` → `npx cap sync ios` → `npx cap open ios`；签名、Archive、TestFlight；补 Privacy Manifest 与隐私标签（当前无采集，Beta 埋点须更新）。`Info.plist` 已有相册、**相机（`NSCameraUsageDescription`）**、本地网络、蓝牙用途文案与 `ITSAppUsesNonExemptEncryption=false`；按需补 `NSBonjourServices`、后台说明；热点加入用系统引导或评估 NEHotspotConfiguration；触发时说明权限。商店：元数据/截图/视频/隐私政策/支持 URL；非官方声明与审核备注；StoreKit 2 订阅组、恢复购买、续订/退款；如开账号提供删除。
- **商店合规**：ICP/App 备案、软著；隐私政策/用户协议；权限最小化说明；IAP 与自动续订；Sony 非官方声明与商标指示性使用（不用其 logo、不暗示合作）；UGC 审核（如开市场）；审核账号/视频；出口合规。当前均未完成。
- **发布必查**：`dist` 与 `android/.../assets/public`、`ios/App/App/public` 哈希一致（当前已同步，发布前复查）；P0 关键路径回归；隐私/客服可达；商店素材无 Sony logo/官方暗示；版本号与更新日志一致；回滚/下架预案。

## 7. 实机测试矩阵与步骤

**环境**：a6700（仅 FW 2.00；NP-FZ100 满电；UHS-I/II SD 卡，备份后格式化）；数据线/转接；Android 至少 2 台（Android 12–16）；iPhone 至少 1 台；Windows 构建 Android、macOS 构建 iOS；Wi-Fi 2.4/5 GHz；装 Creators' App 作基线。**本机无 a6700、无 iPhone、无 Xcode；已通过 USB 实测 1 台 Xiaomi 2407FRK8EC（Android 17 / API 37 / WebView 159 / HyperOS / 1220×2712 @520dpi → CSS 375×834 / DPR 3.25，见 QA §2.11）；Android 16 模拟器 E2E 已执行（v0.3 21 项 + v0.4.1 35 项，见 QA §2.9 / §2.10）。除下表「已执行真机记录」外，其它真机与 iOS 矩阵仍未执行，结果须实机补录。**

**已执行的真机记录（2026-12-28，Xiaomi 2407FRK8EC，Android 17 / API 37 / WebView 159.0.8154.107 / HyperOS，USB adb）**：

| 项 | 结果 | 证据 |
| --- | --- | --- |
| 冷启 / 界面 / 覆盖安装 | 冷启 ~0.9s；首页 / 5-Tab / 双卡 / v0.4.1 标记正常；CSS 无横向溢出；先装 v0.4.0 再覆盖 v0.4.1，数据 / 图库 / 相册保留；0 崩溃 | QA §2.11 |
| 相机权限 | 首次弹窗「允许“Atelier 67”拍摄照片或录制视频？」→「仅在使用中允许」→ granted；`pm revoke` 后重弹 →「拒绝且不再询问」→ 错误卡（实时取景不可用 / 用系统相机拍 / 从相册选一张 / 重试 / 返回，video 0×0）→ 相册回退仍直出成功 | QA §2.11、`android-real/03-permission-denied.png`、`01-album-fallback-result.png` |
| 真实摄像头直出 | 1200×1600 / readyState 4 / 13 外观；后置 → 前置（镜像）→ 后置切换成功；快门直出 731ms、1200×1600、`已保存到相册 · Atelier 67`、396,747 bytes、MediaStore 索引。**实拍画面过暗（RGB 约 9/20/40），只验证管线，未评估成像质量；前置仅验证切换与镜像预览，未拍前置照片** | QA §2.11 |
| 直出 → 边框 | 结果页「给这张直出加边框」自动选中「直出 · 夜航 · 直出作品」；参数铭牌改 Sony α7R V → `直出·夜航_Atelier67_参数铭牌.jpg`，1281×2000 / 329,312 bytes / 4.4s / MediaStore 索引 | QA §2.11 |
| 本地照片 → 调色 / 边框 | 系统 Photo Picker（`com.android.photopicker/.hyper.HyperMainActivity`）真实手势选样片；导入 1200×1800；数字文件名回退「本地照片 · 12.28 16:43」/ `Atelier67_Local_20261228_1643.jpg`；PhotoSheet「本地导入 · 原片」；调色（夜航）导出 1200×1800 / 1.87s；边框（银盐白边）1242×2000 / 440,099 bytes / 4.7s；均写相册 + MediaStore | QA §2.11、`android-real/02-local-photosheet.png` |
| 返回键 / 分享 / 控制台 | 硬件返回键关闭直出相机回首页；分享面板（ChooserActivity）打开、取消无错误 Toast；修复后保存操作控制台 0 报错；v0.4.1 修复项复测：相册回退结果「手机相册 · 已套用「夜航」（94%）· 1200×1800」、无 toast、图库「相册原片 / 手机相册」、PhotoSheet「相册原片 / 手机相册 · 原片 / 相册直出记录 / 手机相册 / 来自相册」、编辑卡「相册直出作品 · 夜航」 | QA §2.11、`android-real/01` / `04` |

| 编号 | 链路 | 场景 | 通过标准（建议） |
| --- | --- | --- | --- |
| T1 | Android USB | PC Remote 下连接、列卡、下载 20 张 JPEG（含大图） | 清单完整；成功 ≥99%；无损坏；EXIF 正确；可取消/重连 |
| T2 | Android USB | 断开、锁屏、后台、杀 App 后重连 | 状态正确、无伪连接、可恢复、无崩溃 |
| T3 | Android Wi-Fi | Wi-Fi Direct + PTP/IP（Access Authen On） | 可连接/列卡/下载；认证失败有提示；不要求关闭安全 |
| T4 | Android Wi-Fi | 2.4/5 GHz、弱信号、相机休眠 | 记录耗时/失败率/重连；不丢图 |
| T5 | iOS USB | ImageCaptureCore 导入 20 张 JPEG | 权限引导正确；导入成功；方向/EXIF 正确 |
| T6 | iOS Wi-Fi | 加入热点 + PTP/IP；本地网络拒绝/允许 | 拒绝时解释清楚；允许后可列卡/下载；后台限制有说明 |
| T7 | BLE（P2） | 配对、唤醒、重连；确认不传图 | 配对/唤醒可用；不出现「BLE 已连=照片通道已连」 |
| T8 | 相机侧 LUT | 17/33 点写卡 → User1–16；PPLUT1–4；Display/Embed；63 字符名；照片无 LUT | 与 Sony 帮助指南一致；无照片 LUT 假象 |
| T9 | 相机侧 Look（P2） | 10 种 Look、8 参数、6 个 Custom Look；对照 12 配方参考 | 记录偏差，决定校准或改文案 |
| T10 | 固件（只读） | 版本仅作兼容性提示；**不提供 App 内升级 / 不写入** | 与官网一致；无任何固件 CTA |
| T11 | 边界 | 低电、过热、Creators' App 冲突、PC Remote 切换、PTP2/3 差异、卡满 | 提示明确与可回退；不损坏数据 |
| T12 | 手机直出（Android 真机 / iOS） | 首次进入直出相机：允许 / 拒绝 / 被占用；前后切换；快门直出；保存相册；图库直拍原片 + 直出作品；结果页加边框 / 继续调整 | 权限引导清晰；拒绝可回退系统相机 / 相册；成片与相册文件可读；无 EXIF / GPS；不误标 Sony 取景 |
| T13 | 本地照片（Android 真机 / iOS） | 系统文件选择器导入 JPEG / PNG / WebP / AVIF；EXIF；PhotoSheet 调色 / 加边框；边框源条导入并导出 2000px | 无存储权限；EXIF 正确；导出 2000px JPEG；无崩溃 / 无溢出 |

**步骤**：记构建号/设备/OS/FW/链路/文件数 → 相机设置（PC Remote、Wi-Fi Direct、Access Authen / SSH、时间）→ 连接/权限 → 列卡 → 下载 20 张（中途取消一次）→ 校验数量/大小/hash/EXIF/方向 → 入图库、调色、导出、回存 → 断开/锁屏/后台/重连/杀 App → 记耗时、失败点、电量与温度 → 导出脱敏日志。**记录**：日期、测试人、构建号、平台/OS、FW、链路、用例、文件、结果、耗时、错误、附件；建议存 `docs/qa/`（未建立）。LUT 按 T8 单记；固件只记录兼容性提示，不做升级测试；如需参考第三方 Access Authen 设置，仅限内部实验并记录风险（**不得将关闭认证作为产品步骤**）。

## 8. 风险登记

概率/影响为当前判断（高/中/低），非实测。

| # | 风险 | 概率 | 影响 | 缓解 |
| --- | --- | --- | --- | --- |
| R1 | 授权不获批或周期长 | 中高 | 高 | 提前留资、备材料；Plan B；不发布未授权直连；SDK 桌面伴随仅备选 |
| R2 | 2027 PTP2 失效或 a6700 受影响 | 中 | 高 | PoC 首日核对 README；优先 PTP3；协议层可替换；保留 USB/读卡器/相册 |
| R3 | 固件远程更新被误引入或用户被引导刷机 | 低 | 致命 | **已永久移出产品**：不打包 BODYDATA、不写内部存储、无固件 CTA；只保留只读版本兼容提示与 Sony 官方渠道说明；回归检查「无固件入口」 |
| R4 | 手机 PTP/IP 不稳、后台/耗电/发热 | 高 | 中 | 先 USB/读卡器；状态机/重连/重试/取消；前台；真机矩阵；可回退相册 |
| R5 | iOS 本地网络/后台/热点加入限制 | 中 | 高 | ImageCaptureCore 先导入；Network.framework + 权限引导；前台限定；多版本测试 |
| R6 | 实验性 NAPI/原生扩展或私有协议兼容 | 中 | 中 | 主链路零 NAPI/Node 模块；能力仅经 Capacitor 插件；适配层隔离；灰度回滚 |
| R7 | 单机型 TAM、增长天花板 | 高 | 中 | 先做透 a6700；单包/联名/Pro；P3 评估共享体系机型 |
| R8 | 版权/UGC（配方、样片、搬运、胶片商标） | 中 | 高 | 原创命名与样片台账；邀请制与人工审核；版权承诺/下架；律师审阅 |
| R9 | Sony 官方补齐配方/LUT/市场 | 高 | 中 | 不拼配方列表；做本地优先、中文策展、SD 工作流、导出与创作者生态 |
| R10 | 品牌/商标冲突（欧盟多类同名） | 中 | 高 | CNIPA/EUIPO 检索注册；备选 Atelier 670/暗房 67；律师意见 |
| R11 | 过度承诺、演示混淆、审核受阻 | 中 | 中高 | 演示徽标与边界页；非官方声明；审核视频/备注；素材不用 Sony logo |
| R12 | 大图/低端机导出失败、发热、内存不足 | 中 | 中 | 真机基线；分块渲染；降尺寸/重试；后续评估 OffscreenCanvas/WebGL/Worker |
| R13 | 付费意愿不足或定价失误 | 中 | 高 | 假门/预售/访谈；免费边界测试；单包与订阅并行；不先投入重成本市场 |
| R14 | 样片肖像/街景招牌的广告用途 | 低 | 中 | 仅产品内演示；广告前复核或替换；保留 credit；不暗示代言 |
| R15 | 手机摄像头权限 / WebView 相机差异：Xiaomi Android 17 真机已验证允许 / 拒绝且不再询问 / 相册回退；其它 OEM、Android 版本、iOS WKWebView、桌面浏览器未验 | 中 | 中 | 拒绝 / 不可用回退系统相机或相册；运行时授权 + iOS 文案；扩真机矩阵（T12）；不承诺「一定可实时取景」 |
| R16 | 直出被误认为 Sony 取景 / 机内 Look，或直出元数据 / 相册回退被误读为真实 EXIF | 中 | 中 | 取景页常驻「手机摄像头 · 非 Sony 相机取景」；直接拍摄标「手机相机 / 内置摄像头」、相册回退标「手机相册 / 来自相册 / 相册原片 / 相册直出记录」，参数留空不编造；成片不写 EXIF / GPS；v0.4.1 已修相册回退误标；文档与 QA 同步 |
| R17 | 真机仅 1 台 Xiaomi；其它 OEM / Android 版本 / iOS 的权限、相册与取景行为未测；实拍画面暗、成像质量未评估、前置未拍 | 中 | 中 | 扩大真机矩阵（T12 / T13）；保留系统相机 / 相册回退；不宣称「全机型真机验证」；成像质量与前置拍摄后续补测 |

## 9. 里程碑与资源建议

| 里程碑 | 建议时间（自 2026-12-27） | 交付 | 通过条件 |
| --- | --- | --- | --- |
| M0 P0 冻结（v0.4.1） | 0–2 周（至 2027-01-10） | 补全尺寸分享与重装引导；补引擎 / 直出单测与 E2E；**首台 Xiaomi 真机验证已完成（QA §2.11）；继续其它 OEM / iOS 编译与成像质量 / 前置复核**；复核 Sony 官方口径与机内参考；访谈 8–12 人；商标检索与隐私初稿 | 关键路径可回归；访谈有结论；首台真机验证记录；其余设备矩阵计划明确 |
| M1 授权 + PoC | 第 2–6 周（至 2027-02-07） | 留资/许可；`SonyLink` + Mock；Android USB、iOS ImageCaptureCore；协议路线 | G1、G2 通过 |
| M2 Beta | 第 7–12 周（至 2027-03-21） | 至少一条链路集成、错误/权限/引导、20–50 人 Beta、测试报告 | G3 通过；验收达标 |
| M3 P2 | 授权后 / PMF 后 | BLE 唤醒、Creative Look 写入（如支持）、边框市场 / 批量；**固件不做** | 条件门通过，否则不做 |
| M4 P3 | PMF 后（2027 H2 起） | 市场、云、视频 LUT、RAW、跨机型 | G5/G6 通过 |

**团队**：最小 2–3 人（1 全栈/前端、1 移动原生 Android 先行、0.5 产品/设计/内容；QA/法务/财务外聘；Sony 对接 0.2；iOS 与 P2 延后）。推荐 4–5 人（加 iOS、QA、内容/创作者运营、法务合规）。**关键能力**：Android USB Host/PTP、iOS Network.framework/ImageCaptureCore、BLE、色彩管理与性能、合规与创作者运营。**预算项**（不给金额）：设备（a6700、镜头、SD 卡、测试机）、Apple/Google 开发者账号、云与构建、商标注册、法务、内容/样片、创作者预付/分成、支付渠道与税务。**不要先买量**，先验证导入与付费。

## 10. 决策门（Go / No-Go）

| 门 | 时点 | 问题 | Go 条件 | No-Go 动作 |
| --- | --- | --- | --- | --- |
| G0 P0 冻结 | 第 2 周 | 是否值得给外部用？ | 关键路径可回归；无阻断 bug；访谈完成；手机直出首台真机复核完成（其余设备边界已记录） | 不推广；先修体验 |
| G1 授权 | 第 4–6 周 | Sony 是否受理、允许移动端实现、PTP 路线明确？ | 进入许可/资料流程；自研边界明确；PTP2 风险可管理 | 转 Plan B；不发布直连；继续谈 |
| G2 技术 PoC | 第 6 周 | 一条链路能否在 FW 2.00 上稳定导入？ | 20+ JPEG ≥95%（建议阈值）、无崩溃、无伪连接、无丢图；路线确定 | 延 2 周或降级单平台；仍不过则 Plan B |
| G3 Beta 发布 | 第 12 周 | 能否负责任地交给用户？ | 验收达标；许可/法务/隐私/商店材料就绪；报告与回退方案完成 | 继续内测；不公开 |
| G4 授权扩展 | 第 12–20 周 | Command 授权是否覆盖更多机型且允许移动端实现？ | 书面许可 + α6700 内测达标 + 安全 / 分发 / 保修边界明确 | 维持 CA / IEM 接力 + α6700 内测，不扩展未授权机型 |
| G5 创作者市场 | PMF 后 | 是否开放交易？ | WEW/留存/导出达标；10+ 创作者；IAP/分账/审核/法务就绪 | 先邀请制免费/联名，不开放交易 |
| G6 全系读片扩展 | 授权后 / PMF 后 | 是否扩展 Command 直连机型？ | 已核实机型矩阵 + 实机达标 + 内容与支持可复制；单位经济成立 | 维持官方接力 + 已核实机型；不承诺全系直连 |

**Plan B**：不发布未授权直连；P0 深化为「本地导入 + HEIC/预览 + 水印/边框 + 配方内容 + SD 卡包/指南 + 创作者预售/联名（Web 先行）」，用免费/Pro 验证付费意愿；保持与 Sony 的许可沟通，条件成熟再启动 P1。

---

**依据**：Sony 中国 [ILCE-6700 Ver.2.00 固件页](https://service.sony.com.cn/download/firm/00003046.html)、[α6700 帮助指南](https://helpguide.sony.net/ilc/2320/v1/en/index.html)、[Camera Remote Command](https://support.d-imaging.sony.co.jp/app/cameraremotecommand/en/index.html) 及 [License](https://support.d-imaging.sony.co.jp/app/cameraremotecommand/licenseagreement_d/en.html)、[Camera Remote SDK](https://support.d-imaging.sony.co.jp/app/sdk/en/index.html)、[索尼中国相机遥控工具包](https://www.sonystyle.com.cn/minisite/cross/appcenter/di/camera_remote_toolkit/index.html)；项目内 [可行性研究](research/sony-a6700-feasibility.md)、[竞品简报](research/competitive-product-brief.md)、[样片授权](research/asset-attribution.md)、[PRODUCT.md](PRODUCT.md) 与 `src/`、`scripts/` 实测物（v0.4 直出 / 本地照片验收见 [QA §2.10](QA.md#210-v04-手机直出与本地照片验收2026-12-28)；v0.4.1 真机验证见 [QA §2.11](QA.md#211-v041-真机验证2026-12-28)）。Sony 信息核实日 2026-12-27；v0.4.1 实测与文档核对日 2026-12-28。
