# Atelier 67 工程架构

> **v0.4.1 真机验证补丁（2026-12-28）**：首轮真机（Xiaomi 2407FRK8EC / Android 17 / API 37 / WebView 159）后修复 3 项并补真机证据：① `CaptureScreen.processRaw(rawBlob, w, h, origin: 'camera' | 'album')` 记录来源；相册回退（`fromAlbum`）原片 / 结果 / meta 改为「相册原片 / 手机相册 / 来自相册」，直接拍摄保持「直拍原片 / 手机相机 / 内置摄像头」；图库 / 边框 / PhotoSheet 按 `meta.camera === '手机相册'` 区分「手机相册 / 相册原片 / 相册直出 / 相册直出作品 / 相册直出记录」；② 去掉直出成功 toast（结果页已显示保存去向与烘焙状态，避免遮挡主 CTA）；③ `saveImageToDevice` 改为先 `getAlbums`、仅相册不存在才 `createAlbum`（不再每次打印 `Album already exists`；模拟器 bridgeLogs 3→1，真机 0 报错）。APK v0.4.1 22.35 MB / SHA-256 `ad8872b7…` / versionCode 6；`test-capture.mjs` 38/38；Android 16 模拟器 35/35；真机证据 4 张 `docs/screenshots/android-real/`；QA §2.11。

> **v0.4.0 更新（2026-12-28）**：新增 `screens/CaptureScreen.tsx` + `styles/capture.css`（App 内「直出相机」）；`useUiStore` 新增 `captureOpen / pendingImport` 与 `openCapture / closeCapture / requestImport / consumeImportRequest`；`useAppStore` 新增 `addCapturePhoto`、`importLocalFiles` 返回 `ids`、`EditSnapshot.direct`、`LibraryPhoto.source: 'capture'`；图库 / 边框 / PhotoSheet 适配 `capture` 源与直出作品。原生新增 Android `CAMERA`（+ camera / autofocus `uses-feature required=false`）与 iOS `NSCameraUsageDescription`；Android WebView 经 Capacitor `BridgeWebChromeClient.onPermissionRequest` 运行时授权。手机摄像头不是 Sony 相机取景，直出是 App 内 LUT 而非机内 Creative Look。下文 §4.3 / §6.3 中的固件条目仅作 v0.2 历史记录，v0.3 起固件已移出产品，v0.4 仍无固件。

> **v0.3.0 更新（2026-12-28）**：新增 `engine/frame.ts` + `data/frames.ts` + `FrameScreen`（边框工作室）、`data/sonyCameras.ts` + `CameraPickerSheet`（29 款 Sony 机型）、`v03.css` / `frame.css`；**移除 `FirmwareScreen` / `data/firmware.ts` / `firmware.css` 与固件状态**；`TabId` 扩为 5 个（home / color / frame / library / camera）；`AppChromePlugin` 系统栏方案保留。下文 §4.3 / §6.3 中的「固件」条目仅作 v0.2 历史记录，v0.3 不再存在；以本节 + 下文的 v0.3 段落为准。

> 版本：0.4.1（2026-12-28）｜ 配套：[README](../README.md)、[DESIGN](../DESIGN.md)、[FEASIBILITY](FEASIBILITY.md)、[QA](QA.md)

![系统架构](assets/architecture.png)

---

## 1. 设计目标与约束

| 目标 | 设计选择 |
| --- | --- |
| 一套 UI 同时跑 Web / Android / iOS | React 19 + Vite 7 → 静态 PWA；Capacitor 8 WebView 壳；不依赖服务端 |
| 照片与 LUT 处理必须真实、可离线、可复现 | 纯 TypeScript 色彩引擎 + CPU 像素渲染；不依赖 WebGL / 云端 / 原生图像库 |
| 真机能力可替换、可测试 | 演示驱动与未来 Sony 原生桥接共用领域接口；UI 只订阅状态 |
| 本地优先、无需注册 | localStorage 存索引；IndexedDB 存大文件；无分析 SDK、无网络请求 |
| 不假装硬件能力 | 演示流程与真实流程在 UI、数据、文档三处显式区分；**直出相机使用手机摄像头并标注「非 Sony 相机取景」，直出是 App 内 LUT 而非机内 Look**；固件与相机控制默认走安全路径 |
| 移动端优先，同时能体面地展示 | 手机全屏 App；桌面宽屏为「编辑海报 + 手机框」的 Showcase；左侧目录直达四个场景 |

**运行环境**：现代浏览器（Chromium / Safari 16+ / Android WebView）；Node ≥ 22；Capacitor 8（Android minSdk 24 / targetSdk 36；iOS 15+）。直出相机在 Web/PWA 需 HTTPS 或 localhost 安全上下文；Android WebView 与 iOS WKWebView 使用各自相机权限链路（见 §6.4）。

---

## 2. 目录与模块职责

```text
src/
├─ App.tsx                应用外壳：Boot、Tab 切换、Editor / Overlay、返回键、桌面 PhoneFrame、Showcase
├─ main.tsx               样式入口与 React 根
├─ types.ts               领域类型：Device / Recipe / LutPack / Sample / LibraryItem / EditSnapshot…
├─ data/
│  ├─ recipes.ts          12 枚配方（ColorParams + cameraLook + 叙事 + 色板 + 样片）
│  ├─ lutPacks.ts         4 组 18 枚 LUT 定义（由配方 look 派生变体）
│  ├─ samples.ts          14 张样片、演示 EXIF、相机胶卷排序、初始入库
│  ├─ frames.ts           6 款边框模板、纸张 / 墨色、默认配置、我的边框类型
│  ├─ sonyCameras.ts      29 款 Sony 机型目录、系列、能力（CA / IEM、SSH、SDK / Command）、演示设备
│  ├─ cameraNames.ts      EXIF 型号 → 友好机型名（ILCE-7M4 → Sony α7 IV）
│  ├─ cameraLook.ts       Creative Look 标签、参数范围与复制文本
│  ├─ lutRuntime.ts       LUT 运行时解析（pack/import/custom）、.cube 命名、展示名
│  ├─ lutRepository.ts    .cube 生成 / 解析 / 存储（IndexedDB）、look ↔ LUT
│  ├─ lutTransfer.ts      下载 .cube、导出 SD 卡 ZIP
│  ├─ sdPack.ts           fflate ZIP，`Private/Sony/PRO/LUT` + README（UTF-8 BOM）
│  ├─ library.ts          图库显示 / 原片 / 编辑源解析、格式化、文件名
│  └─ localImport.ts      文件校验、解码、EXIF（exifr）、预览生成
├─ engine/
│  ├─ color.ts            色彩管线、曲线、LUT 生成、调整合成
│  ├─ cube.ts             .cube 解析 / 采样 / 重采样 / 序列化 / Sampler
│  ├─ cpu.ts              LUT 三线性采样 + 强度混合 + 颗粒 + 暗角（纯函数，Node 可测）
│  ├─ render.ts           图片加载、缩略 / 预览、分块异步导出、预览生成
│  ├─ lookPreview.ts      封面 / 缩略图缓存与并发队列（3 并发，LRU 上限 180）
│  └─ frame.ts            边框 Canvas 引擎：布局 / 6 模板绘制 / 纸张纹理 / 印章 / 参数排版 / 2000px 导出
├─ hooks/
│  ├─ useLookPreview.ts   React 绑定：缓存命中 / 懒加载 / 错误状态
│  ├─ useLutRuntime.ts    异步解析 pack / import / custom LUT
│  └─ useMediaQuery.ts    桌面 Showcase 断点
├─ store/
│  ├─ useAppStore.ts      Zustand + persist v2；设备 / 29 机型、图库（含 capture 直拍原片与直出作品）、LUT、外观、边框预设、Pro、迁移
│  ├─ useUiStore.ts       5-Tab 导航、Overlay（含 camera 机型选择）、Editor、frameInit、captureOpen / pendingImport、Toast、返回锁
│  └─ idb.ts              IndexedDB KV 封装（失败回退内存）
├─ native/
│  └─ bridge.ts           Capacitor 检测、状态栏、Splash、返回键、触感、保存 / 分享 / 文件
├─ screens/               Home / Color / Frame / Library / Camera / Editor / Capture（无 Firmware）
│  ├─ CaptureScreen.tsx    v0.4 全屏直出相机：getUserMedia 取景 / 13 外观 / 快门烘焙 / 结果页 / 回退
│  └─ sheets/             Connect / CameraPicker / Recipe / Pack / Photo / Guide / Settings
├─ components/            Brand、Showcase、StatusBar、TabBar、Sheet、LookImage、CameraIllustration…
└─ styles/                tokens + base + 模块 CSS + redesign（v0.2）+ v03 + frame + capture（v0.4；无 CSS 框架）
```

**依赖原则**：`screens → store → data / engine → 无反向依赖`；`engine` 不导入 DOM 之外的应用状态；`cpu.ts` 可被 Node 脚本直接调用做配方校色。`data/lutRuntime.ts` 负责把各类 LUT 元数据（pack / import / custom）解析为渲染输入（`look` 或 `baseLut`），避免组件各自拼逻辑。

---

## 3. 色彩引擎

### 3.1 数据模型

```ts
ColorParams        // 单枚 look 的调色参数（曝光、白平衡、矩阵、曲线、分离色调、颗粒、暗角、默认强度）
Adjustments        // 用户在调色台的微调：曝光 EV / 对比 / 色温 / 褪色（以及恒为 0 的 grain/vignette 占位）
Recipe.look        // ColorParams
LutDef.look        // ColorParams（pack LUT 由 look 生成真实 .cube）
EditSnapshot       // label + recipeId? + lutId? + look + grain + vignette + intensity + adjustments
```

**统一渲染模型**：所有 look 先变为一个 33³ LUT，再叠加调色微调，再做空间效果与强度混合。这样配方、市场 LUT、导入 LUT、自定义配方走同一条渲染路径，视觉一致、可导出、可复现。

```text
Recipe look ──buildLookLut──┐
Pack LUT look ──────────────┤
Imported / Custom .cube ────┼─ baseLut(33³) ─ composeLut(adjustments) ─ finalLut ─┐
                            │                                                   │
源图 ──decode → 目标尺寸 ── getImageData ─────────────────────────────────────────┼─ CPU 三线性采样
                                                                                ├─ 强度混合
                                                                                ├─ 颗粒（确定性噪声 tile）
                                                                                ├─ 暗角（径向 smoothstep）
                                                                                └─ JPEG encode → Blob
```

### 3.2 色彩管线（`src/engine/color.ts`）

`evaluateColor()` 按以下顺序把 sRGB 输入映射到输出：

1. **曝光**：sRGB → linear，乘 `2^EV`，回 sRGB；
2. **白平衡**：Temperature / Tint 的 RGB 增益（暖调 R↑ B↓；品红 G↓）；
3. **3×3 色彩矩阵**：胶片式通道串扰（如青蓝阴影、暖高光）；
4. **对比**：围绕中灰 `0.5` 的增益；
5. **高光 / 阴影**：基于亮度遮罩的平滑提亮或回收；
6. **褪色 / 哑光**：抬黑 + 轻微压白，形成 matte 感；
7. **主曲线 + RGB 分通道曲线**：单调三次 Hermite（PCHIP）插值，预计算 1024 级 LUT，避免过冲；
8. **饱和度 / 自然饱和度**：亮度保持的饱和度缩放，Vibrance 对低饱和像素加权；
9. **分离色调**：在阴影 / 高光亮度区间叠加通道偏移（如青影、暖高光）。

线条参数在 `recipes.ts` 中按“先定曲线与分离色调、再用轻量参数微调”的思路设计；`scripts/preview_looks.ts` 可把 12 枚配方渲染成联系表（`scripts/looks-contact.jpg`），用于不启动 UI 的快速校色。优化：`compileColor()` 在构建 LUT 时只编译一次曲线与矩阵；33³ 构建从每枚约 1s 降到 ~15ms（Node 实测 12 枚共 0.6s 含解码 / 编码）。

**微调合成**：`applyAdjustmentsColor()` 在 LUT 节点采样之后叠加曝光、色温、对比、褪色；`composeLut(base, adjustments, 33)` 生成最终 LUT。因此「导出当前调色 .cube」会烘焙当前微调，**不包含**颗粒 / 暗角（空间效果无法由 3D LUT 表达；界面与文档均写明）。

### 3.3 `.cube` 与 3D LUT（`src/engine/cube.ts`）

- 支持 2–65 点 3D `.cube`；`TITLE`、`LUT_3D_SIZE`、`DOMAIN_MIN/MAX`、注释与未知 header 容错；1D LUT 明确拒绝；校验行数完整。
- 非 0..1 domain 的文件会在解析时重采样到标准 domain；内部统一 `Uint8Array`（0..255），索引 `(b*N*N + g*N + r)*3`，red 变化最快。
- 三线性采样 `sampleLut()` 用于构建 / 合成 / 重采样；`prepareSampler()` 预计算 256 项 `i0/i1/frac` 表，渲染循环使用 `cpu.ts` 的展开版本。
- 序列化为 Adobe `.cube`（6 位小数、0..1、`DOMAIN_MIN/MAX`、`TITLE`）。
- `.cube` 导出文件名由 `makeCubeFileName()` 生成：`A67_<slug>.cube`，仅 ASCII，总长 ≤63 字符，符合 a6700 要求。

### 3.4 CPU 渲染与导出（`src/engine/cpu.ts`, `render.ts`）

- **预览**：`loadPreviewSource(src, 1000)` 将长边限制在 1000px；`renderImageData()` 同步渲染到 2D Canvas（调色台在 `requestAnimationFrame` 中执行，滑块合并到每帧最多一次）。
- **封面 / 缩略图**：`lookPreview.ts` 将 `renderPhotoToBlob()` 放入并发 3 的队列，缓存 object URL；`LookImage` 用 `IntersectionObserver`（rootMargin 420px）懒加载，先显示纸感 shimmer，再淡入。
- **导出**：`exportRenderedPhoto()` 加载原片（原始尺寸上限 4096；可选 2048 / 1080），分块异步渲染（约 18 块，`setTimeout(0)` 让出主线程），进度回调驱动 UI；`toBlob('image/jpeg', 0.93)`；同时把作品缩成 960px 预览写入 IndexedDB。
- **直出复用（v0.4）**：快门帧取自 `<video>`（Canvas 按 `videoWidth × videoHeight`，JPEG 0.95）；选中外观时调用 `renderPhotoToBlob()` 走同一 33³ LUT + 颗粒 + 暗角管线（最长边 2048、JPEG 0.92），不经过 `exportRenderedPhoto()` 的分块导出路径。原片模式只保存取帧原片，不烘焙。
- **空间效果**：
  - **颗粒**：确定性 256×256 三角分布噪声 tile（xorshift），seed 由 `照片:look` 生成；按导出长边缩放颗粒尺度，亮度两端衰减；预览与导出观感一致。
  - **暗角**：按画面归一化径向距离、平滑衰减；与颗粒一并纳入 `EffectOptions`。
  - **强度**：在 LUT 映射结果与原始像素之间线性混合；强度 92% 即保留 8% 原片。
- **为什么用 CPU 而不是 WebGL**：跨 WKWebView / Android WebView / 桌面浏览器行为完全一致；无需处理纹理格式、浮点扩展与上下文丢失；可分块 + 可复现（LUT 导出与节点渲染使用同一数学）。代价是 4K 导出需数秒；当前已通过分块与 1000px 预览控制交互延迟。实测记录见 [QA](QA.md)；低端手机仍需实测，必要时可加 WebGL2 快速路径。

### 3.5 配方双轨

- `Recipe.cameraLook` 保存 α6700 Creative Look 基底 + 8 项微调（对比 / 高光 / 阴影 / 褪色 / 饱和 / 锐度 / 锐度范围 / 清晰度），范围为 Sony 帮助指南实测值（-9..+9 等）；`cameraLook.ts` 负责展示、复制与说明。
- 配方详情明确「机内参数是观感近似映射，不是精确 LUT 等价」；App 内 LUT 与机内 Creative Look 不互相同步（未获授权写入）。
- v0.4 直出相机是 App 轨的延伸：手机取景 → 选原片 / 外观 → 快门后在设备内烘焙；**不是 Sony 机内 Creative Look，也不是 Sony 相机取景**。
- LUT 市场中的 pack LUT 是配方 look 的变体；`ensurePackLut()` 在下载时生成 `.cube` 存入 IndexedDB；展示 / 套用使用同一 `look`，因此下载前后视觉一致。

---

## 4. 状态、数据与持久化

### 4.1 Store 划分

| Store | 内容 | 持久化 |
| --- | --- | --- |
| `useAppStore` | `device`（演示相机状态）、`library`（图库条目索引，含 v0.4 的 `source: 'capture'` 直拍原片与 `EditSnapshot.direct` 直出作品）、`installedLuts`、`customRecipes`、`proUnlocked`、`lastRecipeId`、`demoSeedDone`；瞬态：`blobUrls`、`hydrated`、`hydrating`；动作：`addCapturePhoto`、`importLocalFiles`（v0.4 返回 `{ added, errors, ids }`）、`addEditFromExport`、`removeLibraryItem` 等 | 仅前 7 项 → `localStorage['atelier67-app-v1']`（v1） |
| `useUiStore` | `tab`、`overlay`、`overlayLocked`、`editor`、`editorLocked`、`colorTab`、`libraryTab`、`category`、`toasts`；v0.4：`captureOpen`、`pendingImport`、`openCapture()`、`closeCapture()`、`requestImport()`、`consumeImportRequest()` | 不持久化 |
| 组件本地状态 | 调色台编辑会话（`base` / `adjustments` / `grain` / `vignette` / `intensity` / `export*`）、直出相机 `phase / lookId / intensity / facing / result`、导入流程、删除确认等 | 不持久化；编辑结果显式保存为作品或自定义配方；直出相机直接写入图库 |

**演示种子**：首次 `hydrate()` 时如 `demoSeedDone=false`，用金阳配方渲染一次 s02 样片 → 写入 `preview:edit-demo-sol200` → 在「我的图库」生成一件真实可再次编辑的演示作品（`sourceRef` 指向样片 s02）。这样首页「最近作品」、图库、PhotoSheet 与再编辑在首次打开就有真实内容，而不是静态假图。`demoSeedDone` 持久化，用户删除后不会重置时复活；`resetDemo` 会清空并重新种子。

### 4.2 IndexedDB 键空间

| Key | 值 | 用途 |
| --- | --- | --- |
| `photo:<libraryId>` | `File` / `Blob` | 本地导入原片（导出与再编辑用）；v0.4 直拍原片也写入 `photo:<captureId>` |
| `preview:<libraryId>` | `Blob` | 本地导入的 1400px 预览；v0.4 直拍原片写入 `preview:<captureId>`（与 `photo:` 同一 Blob） |
| `preview:<editId>` | `Blob` | 导出作品的 960px 预览（图库卡片、PhotoSheet） |
| `lut:<lutId>` | `string`（`.cube` 文本） | 下载的 pack LUT、导入 LUT、自定义配方 LUT |

- `hydrate()` 在启动时遍历图库，批量读取键并创建 object URL，存入 `blobUrls`；导航时只消费 URL 映射，不重复解码。
- 若 IndexedDB 不可用（隐私模式 / 配额失败），`idb.ts` 自动回退进程内 Map；数据在本次会话可用，刷新后丢失并给出常规错误提示；重置与删除都做了容错。
- 本地导入流程：`inspectLocalFile()` 校验格式 / 大小（≤40MB）→ 解码 → 生成 1400px 预览 → `exifr` 读取 EXIF（设备、镜头、焦距、光圈、快门、ISO、时间）→ 原片与预览写入 IDB → 图库插入；`importLocalFiles()` 收集 `ids` 供边框源条自动选中。优先使用原始 object URL，不重复创建。
- 直出写入：`addCapturePhoto()` 写直拍原片（`source: 'capture'`，`photo:` / `preview:` 同一 Blob、同一 object URL，标题「直拍原片 · HH:mm」）；选中外观时 `addEditFromExport()` 写直出作品（`preview:<editId>` 为烘焙 JPEG、`EditSnapshot.direct = true`、`sourceRef` 指向直拍原片）。
- 删除策略：删除**原片**时，级联删除所有 `sourceRef` 指向它的作品（含直拍原片 → 直出作品；PhotoSheet 会显示关联数量并二次确认）；删除**作品**只影响该作品。文件与 URL 一并清理。

### 4.3 演示状态机

- **连接**：`device.wifi / ble / usb` 三个布尔；`activeTransport()` 优先 USB → Wi-Fi；BLE 不构成传输通道。`device.cameraId` 关联 29 款机型目录；切换机型重建 SSID / 蓝牙名 / 电量 / 存储并保留连接布尔。ConnectSheet 模拟 0.3–1.2s 握手；断开 / 连接改变首页、图库、相机页与读取照片的可用性。
- **传输**：Library 的导入流程在本机按估算时长推进（1.4s + 0.32s/张），到达 94% 后一次性入库，随后展示完成页；不发起任何网络 / USB 请求。
- **边框**：`FrameScreen` 本地状态（选片 / config / metaDraft / presetName / busy）；`drawFramePreview`（1080px 长边）与 `renderFrameToBlob`（2000px 长边）共用 `computeFrameLayout` + `drawFrame`；`framePresets` 存在 Zustand persist；`frameInit` 由 PhotoSheet / Editor 完成页一次性传入。
- **固件（历史，已移除）**：`FirmwareScreen` / `setFirmware` / `firmware.ts` 已于 v0.3 删除；`DeviceState.firmware` 字段移除，persist v2 迁移旧数据。真实接入时只保留只读版本提示（兼容性前提），无固件写入路径。

### 4.4 直出相机与本地照片链路（v0.4）

**直出相机**（`CaptureScreen` 由 `useUiStore.captureOpen` 控制，作为覆盖在 `app-body` 上的全屏 `role="dialog"`；不是第 6 个 Tab）：

1. **进入**：`openCapture()`（首页 `.home-cover-direct` / `.hm-card-capture`、相机页 `.cam-mobile-card.is-dark`、图库页 `.lib-head-actions` 第二按钮、Showcase 入口）→ `captureOpen = true`，同时清空 overlay / editor；`App.tsx` 将 `is-dark` 与系统栏切到暗色。
2. **取景**：`getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1600 }, height: { ideal: 1200 } } })`；`<video playsInline muted autoPlay>`；`facing = 'environment' | 'user'`，前置加 `.is-mirror`；切换 / 重试通过 `streamKey` 重建流，卸载或切换前 `stopStream()` 停掉全部 track。
3. **快门**：仅 `phase === 'live'` 可拍；Canvas 按 `videoWidth × videoHeight` 取帧（JPEG 0.95）；处理中禁用快门并锁定 Esc。
4. **写入与来源（v0.4.1）**：`processRaw(rawBlob, w, h, origin: 'camera' | 'album')`，`fromAlbum = origin === 'album'`。`addCapturePhoto` 先写来源原片（`source: 'capture'`、`photo:` / `preview:` 键、文件名 `Atelier67_Direct_raw_<ts>.jpg`）：直接拍摄 `title: '直拍原片 · HH:mm'`、meta `camera: '手机相机'` / `lens: '内置摄像头'`；相册回退 `title: '相册原片 · HH:mm'`、meta `camera: '手机相册'` / `lens: '来自相册'`；两类均 `focal/aperture/shutter: ''`、`iso: 0`、`location: ''`，不读取源 EXIF。选中外观时 `renderPhotoToBlob`（2048 / 0.92）→ `addEditFromExport({ sourceRef: { kind: 'library', itemId: rawId }, edit: { ..., direct: true }, ... })`；成片文件名 `Atelier67_Direct_<LookEn>_<ts>.jpg`，标题「直出 · <外观>」，`EditSnapshot.direct = true`；不写 EXIF / GPS。原片模式只保留来源原片，成片 `Atelier67_Direct_RAW_<ts>.jpg`。
5. **保存**：`saveImageToDevice(bakedBlob, fileName, title)` → Android 相册 `Atelier 67` / iOS add-only / Web 下载；**v0.4.1 起先 `getAlbums()` 查 `Atelier 67`，仅缺失时才 `createAlbum`**（避免每次保存打印 `Album already exists`）；失败时保留图库记录并提示可在作品页再次保存。**直出成功不再弹 toast**（结果页已显示保存去向与烘焙状态，避免遮挡「给这张直出加边框」）；仅保存失败时提示。
6. **结果页**：`给这张直出加边框` → `openFrame({ itemId: editId ?? rawId })`；`再拍一张` → 重置并重建流；`继续调整` → 直出带 `snapshot` 进 Editor（原片模式带 `recipeId`）；`完成 · 返回` → `closeCapture()`。
7. **回退**：`phase === 'error'` 时显示错误卡 + 两个隐藏 file input（`capture="environment"` / 相册选择）；`handleFallbackFile(file, origin)` 读取文件尺寸后走同一 `processRaw()`：系统相机回退传 `'camera'`，从相册选一张传 `'album'`。回退文件同样写入来源原片，并在选外观时直出烘焙；相册回退的结果 / 原片 / meta / 图库 / PhotoSheet 全部按 `album` 标注（见 §4.4 步骤 4 与 §8）。
8. **关闭**：`CaptureScreen` 自己监听 Esc（`phase === 'capturing'` 时不关闭）；`App.tsx` 的 Android `App.backButton` 在 `captureOpen` 时先调用 `closeCapture()`；全局 Esc / Overlay 逻辑在 `captureOpen` 时让位给直出相机。

**本地照片请求与入口**：

- 首页「本地照片」/ 相机页「从手机相册导入」：`requestImport()` + `setTab('library')` + `setLibraryTab('mine')`；`pendingImport` 由 `LibraryScreen` 的 effect 消费（`importHandledRef` 防止 StrictMode / 重渲染重复触发），调用 `consumeImportRequest()` 后点击隐藏 `<input type="file" accept="image/*" multiple>`。
- 图库动作行 / 图标按钮：直接点击 `fileRef`；`handleLocalFiles` → `importLocalFiles()` → toast「已导入 N 张，点开照片可套用创意外观或加边框」。
- 边框源条：`.fr-source-import` → `importLocalFiles()` → `res.ids[0]` → `setSelectedKey('lib:' + id)`；`sources` 含演示样片 / 本地导入 / 手机直拍 / 已调色作品 / 直出作品；`source === 'local' || 'capture'` 时 `exportSrc` 用原图（`resolvePhotoOriginalSrc`），直出作品沿用已烘焙预览。
- PhotoSheet：`isDirect = edit.direct`；`isCapture = source === 'capture'`（直出作品沿 `sourceRef` 找原片）；`isAlbumCapture = captureMeta?.camera === '手机相册'`（v0.4.1），用于切换「手机相册 / 相册原片 / 相册直出作品 / 相册直出记录 / 来自相册」与直接拍摄的「手机直拍 / 直拍原片 / 直出作品 / 手机直拍记录 / 内置摄像头」；直出作品「继续调整」以 `snapshot` 进 Editor，基于原片重新渲染；本地照片 EXIF 仍读取自原文件；两类直出均不读取源 EXIF、不编造。

---

## 5. 界面架构与设计实现

- **导航**：`useUiStore.tab`（home / color / frame / library / camera）+ 五个 `.screen` 组件；`captureOpen` 时由 `CaptureScreen` 覆盖整个 `app-body`（不渲染 TabBar），`Editor` 同样独占 `app-body`。Overlay 覆盖在页面之上（底部 Sheet 或机型选择）。`closeOverlay()` / `closeEditor()` 检查 `overlayLocked` / `editorLocked`，防止导出等短流程被误关；Android 返回键在 `captureOpen` 时先关直出相机，再按 Editor / Overlay / Tab 顺序回退；`Esc` 由 CaptureScreen 自己处理（处理中锁定）；`frameInit` 支持从 PhotoSheet / Editor / 直出结果页带入选片。
- **桌面 Showcase**：`useIsDesktop()`（≥1024px）时在 `.stage` 中并排展示编辑海报与 412×886 手机框；左侧场景入口直接驱动 `useUiStore` / `openEditor()`；手机屏内是同一套 App，不另写桌面版。窄屏时隐藏展示壳，App 占满视口并启用 `env(safe-area-inset-*)`。
- **LookImage**：统一负责「原片 → 目标 look → blob URL」的展示；传入 `cacheKey` 包含配方 / LUT 与样片；`maxWidth` 按卡片尺寸分档（190 / 260 / 640 / 900 / 980），避免同一图在多个尺寸重复渲染。加载中显示纸感 skeleton，失败自动回退原图。
- **字体**：`scripts/fonts-src/` 保存 OFL 源文件；`scripts/subset_fonts.py` 扫描 `src/**` 中所有出现的字符，用 fontTools 子集化为 7 个 woff2 到 `public/fonts/`（约 0.8 MB），`@font-face` 中声明 unicode-range；文案改动后重跑脚本。这样离线、无外部字体请求，中文与拉丁字形统一。
- **样式**：原生 CSS 变量与模块文件（无 Tailwind / CSS-in-JS）；`tokens.css` 定义纸色、墨色、朱红、绿、金、字体、圆角、阴影与缓动；深色编辑器有独立 token。所有动画支持 `prefers-reduced-motion`。触控目标 ≥ 36–44px；抽屉 / 弹窗有 `role="dialog"`、`aria-modal`、Esc 关闭与焦点恢复；主要按钮有可读 `aria-label`。
- **v0.2 “Cover Story” 设计层**：`src/styles/redesign.css` 最后加载，重定 tokens（纸/墨/行动红/安全灯橙）、四类字体角色、矩形主按钮、6px 方标签、下划线 Tabs、Home 封面 / Camera Ledger / Contact Strip / LUT 暗房段、可读性下限与对比；`showcase.css` 重写为「照片封面 + 胶片条 + 真实手机」。`public/hero/` 为 `scripts/generate_heroes.ts` 用同一色彩引擎预渲染的 6 张封面与 12 张缩略图（避免首屏闪烁、保证宣传面与产品一致）。Sheet 增加 Tab 焦点陷阱与焦点恢复，Editor 对比手柄支持键盘（←/→/Home/End）与 44px 热区，配方名输入增加 IME Enter 守卫。完整规范见 [`DESIGN.md`](../DESIGN.md)；v0.1 → v0.2 差异与参考取舍见其 §1、§10。
- **v0.3 设计层**：`v03.css` 处理 5-Tab Dock、长机型名、Camera 读片卡 / 全系矩阵、机型选择 Sheet、Home 印样入口、PhotoSheet 加边框入口、Editor 完成页双链接；`frame.css` 负责边框工作室（暗房预览台 / 模板条 / 滑杆 / 纸张色板 / 参数表单 / 预设 / 导出栏）。`TabBar` 5 项；`DESIGN.md` 顶部“v0.3 增补”为最新视觉规则；`FrameScreen` 与 `engine/frame.ts` 的 WYSIWYG 设计见 DESIGN V0.3-3。
- **v0.4 设计层**：`capture.css` 负责直出相机（全屏暗房取景 `#080706`、底部 13 外观胶片条、72px 奶油快门、结果页 `#0B0A09` + 奶油主 CTA）与手机入口（首页 `.home-cover-direct` / `.home-mobile` 双卡、相机页 `.cam-mobile-grid` 双卡、图库 `.lib-head-actions` 动作行、边框 `.fr-source-import` 导入 tile、PhotoSheet `.ps-photo-badge` / 直出标识）。`CaptureScreen` 是 `role="dialog"` 全屏层，不改变 5-Tab；`CaptureScreen` 内文案常驻「手机摄像头 · 非 Sony 相机取景」。`DESIGN.md` 的「v0.4 增补」为最新视觉规则。
- **Android 原生系统栏（v0.2.1）**：Capacitor 8 `SystemBars.insetsHandling: 'native'` 避免安全区 CSS 注入竞态（WebView 133 走原生内边距；≥140 走 `viewport-fit=cover` + `env()`）。`android/.../AppChromePlugin.java` 设置 `decorView` / WebView 窗口底色：调色台进入暗房时系统栏与页面同为 `#0B0A09` + 浅色图标，浅色页恢复纸色 + 深色图标；`windowBackground` 设为 `#F0EBE1`。不隐藏系统栏，避免 Android 首次「Viewing full screen」提示。`Media` 写入 app 相册 `Android/media/<pkg>/Atelier 67` 并进 MediaStore；分享取消识别为 `cancelled`。
- **图片与版权**：样片静态存放于 `public/samples/`；全部 `crossOrigin=anonymous` 读取，不引入外部图床，避免离线 / CORS / 隐私问题。

---

## 6. 原生桥接与系统栏（固件安全为历史）

### 6.1 现有 Capacitor 能力（`src/native/bridge.ts`）

| 能力 | 实现 | Web 回退 | 状态 |
| --- | --- | --- | --- |
| 保存作品 / 边框到相册 | Android：先 `Media.getAlbums()` 查 `Atelier 67`，仅缺失时 `Media.createAlbum({name})` → `Media.savePhoto({path: dataURL, albumIdentifier, fileName})`（**v0.4.1 getAlbums-first**，避免每次保存打印 `Album already exists`）；文件落在 `Android/media/studio.atelier67.app/Atelier 67` 并经 MediaStore 索引（Google Photos 显示「Atelier 67」相簿）；iOS：`Media.savePhoto({path: dataURL})`（add-only）。调色导出、边框导出与 **v0.4 直出成片**共用 `saveImageToDevice` | 触发 `<a download>` | 模拟器已验证（调色 1334×2000 / 702 KB；边框 1170×2000 / 227 KB；MediaStore / Google Photos；v0.4.1 直出 / 本地照片回归见 QA §2.10）；**Xiaomi Android 17 真机已验证**（直出 396,747 bytes、边框 329,312 bytes、本地照片边框 440,099 bytes 均写相册 + MediaStore；保存后 0 报错，见 QA §2.11）；其它真机待复核 |
| 分享作品 | 写入 `Directory.Cache/exports/`（base64）→ `Share.share({files:[uri]})`；取消 → `{mode:'cancelled'}`（不弹错误） | `navigator.share({files})` → 失败回退下载 | Android 模拟器已验证（ChooserActivity + 取消）；真机小米已验证（ChooserActivity 打开、取消无错误 Toast，QA §2.11） |
| 导出 `.cube` / ZIP | 写入缓存 → 系统分享面板（可存「文件」） | 直接下载 | 已接入 |
| 状态栏 / 系统栏 | 浅色页 `SystemBars.setStyle(Light)` + 纸色窗口底；调色台 `Dark` + `#0B0A09`（`AppChromePlugin` 设窗口底色，兼容 Android 15+ edge-to-edge）；`StatusBar` 仅作旧系统兼容 | 无 | Android 16 模拟器已验证（暗色编辑器无白条 / 无全屏提示）；WebView ≥140 待真机复核 |
| 启动屏 / 返回键 / 触感 | `SplashScreen.hide`；`App.backButton` 路由回退；`Haptics.impact` | 无（Esc 关闭） | 已接入 |
| 相册保存失败 | 自动回退到系统分享；UI 提示权限 / 再次保存 | — | 已实现（模拟器与 Xiaomi 真机均走成功路径；失败回退待专项验证） |
| **直出相机取景（v0.4 / v0.4.1）** | Web/PWA：`navigator.mediaDevices.getUserMedia`（需 HTTPS / localhost）；Android WebView：Capacitor `BridgeWebChromeClient.onPermissionRequest` 运行时请求 `CAMERA`（AndroidManifest 已声明，camera / autofocus `uses-feature required=false`）；iOS：`NSCameraUsageDescription`；无额外原生插件 | 浏览器权限弹窗；拒绝 / 不可用 → 错误卡 + 隐藏 file input（系统相机 `capture="environment"` / 相册）→ 同一 `processRaw(file, origin)` | Web 用虚拟摄像头（`test-capture.mjs`）；Android 16 模拟器见 QA §2.10；**Xiaomi Android 17 真机已验证**：允许 → 1200×1600 / readyState 4 / 13 外观 / 前后切换（镜像）；`pm revoke` 后「拒绝且不再询问」→ 错误卡（video 0×0）→ 相册回退成功（QA §2.11）；iOS 待验证 |

### 6.2 计划的 Sony 适配器（P1）

> v0.4 的直出相机是**手机摄像头**功能，与本节 Sony 适配器无关；P1 的 Sony 实时取景 / 拍摄控制须另行授权与实机验证。下方接口中的 `firmwareUpdate` 为 v0.2 历史草案字段——v0.3 起固件已永久移出产品，实际适配器不实现任何固件路径，只保留只读版本兼容提示。

```ts
export interface SonyA6700Bridge {
  readonly kind: 'demo' | 'native';
  readonly capabilities: {
    wifi: boolean; usb: boolean; ble: boolean;
    mediaList: boolean; mediaDownload: boolean; raw: boolean;
    remoteControl: boolean; firmwareUpdate: 'none' | 'official-only' | 'licensed';
  };
  scanBluetooth(): Promise<BluetoothDeviceInfo[]>;
  pairBluetooth(id: string): Promise<void>;
  joinCameraWifi(ssid: string): Promise<void>;
  connect(transport: 'wifi' | 'usb'): Promise<SessionInfo>;
  listMedia(opts: { cursor?: string; kind?: 'jpeg' | 'raw' | 'video' | 'all' }): Promise<MediaPage>;
  downloadMedia(id: string, onProgress: (p: number) => void): Promise<{ blob: Blob; fileName: string; meta?: PhotoMeta }>;
  disconnect(): Promise<void>;
}
```

- **能力探测优先**：`capabilities` 决定 UI 是否展示“真机导入 / 真机控制”；无 `mediaList` 的设备降级到“本地导入 + 官方 App”路径，不假装可用。
- **传输实现**：Android USB Host PTP2 / UVC 可参考 expo-sony-camera（MIT，实验性）；iOS USB 走 ImageCaptureCore；Wi-Fi 需加入 `DIRECT-…` + PTP/IP 15740；桌面授权 SDK 可做边缘代理（`SdkBridge`）供手机调用。BLE 仅配对 / 唤醒。
- **错误与降级**：认证失败、相机休眠、热点被系统切走、另一 app 占用、PTP2 被弃用等都要有可恢复错误；始终保留「读卡器 / 官方 App」兜底。
- **测试**：Demo 驱动与真机驱动同接口；Playwright 用 Demo；真机用 [FEASIBILITY §7](FEASIBILITY.md#7-实机测试清单) 的矩阵。

### 6.3 固件安全状态机（历史；v0.3 已移除）

```text
[真机默认] 检查版本 → 更新说明 → 升级检查清单 → 官方 Creators' App / SD 卡步骤 → 外部 / 手动完成
[演示原型] 检查版本 → 说明 → 清单 → 明确标注“演示”的四阶段模拟 → 更新本地演示版本 → 成功页
[授权后 P2] 仅当 Sony 书面确认 a6700 支持 + 适配器就绪：
             检查 → 电量/连接/温度/签名校验 → 下载并校验 → 写入 → 重启 → 版本确认；
             任一失败可恢复 / 可重试；默认禁止，需显式开启。
```

> **v0.3 / v0.4 状态**：固件状态机、演示升级与所有写入路径已从产品移除；App 不打包 / 不镜像 / 不写入固件，固件更新只走 Sony 官方渠道。以下为 v0.1–v0.2 历史设计记录。

### 6.4 相机权限链路（v0.4）

```text
用户主动进入直出相机（Home / Camera / Library / Showcase）
  → openCapture()（captureOpen = true；App 切 is-dark 与暗色系统栏）
  → CaptureScreen: getUserMedia({ facingMode, width 1600 / height 1200 ideal })
      Web/PWA        : 浏览器权限提示（HTTPS / localhost 安全上下文）
      Android WebView: BridgeWebChromeClient.onPermissionRequest → 系统运行时授权 CAMERA
      iOS WKWebView  : NSCameraUsageDescription 文案 + 系统权限提示
  → 允许 → <video> 实时取景；拒绝 / 无设备 / 被占用 → 错误卡 + 回退（系统相机 / 相册）
  → 关闭 / 切流 → stopStream() 释放全部 track；不录像、不后台取景、不上传
```

- **Android**：`AndroidManifest.xml` 声明 `CAMERA` 与 `uses-feature camera / autofocus required=false`；`pm clear` 会清掉运行时授权，自动化测试在进入直出相机前 `pm grant`（以 `scripts/test-android.mjs` 实际实现为准）；用户拒绝后仍可用「系统相机拍 / 从相册选一张」。
- **真机验证（v0.4.0 / v0.4.1，Xiaomi 2407FRK8EC / Android 17 / API 37 / WebView 159.0.8154.107）**：首次进入弹窗「允许“Atelier 67”拍摄照片或录制视频？」→ 选「仅在使用中允许」→ granted；`pm revoke` 后重弹 → 选「拒绝且不再询问」→ 错误卡（实时取景不可用 / 用系统相机拍 / 从相册选一张 / 重试实时取景 / 返回，video 0×0）→ 「从相册选一张」回退仍直出成功；关闭 / 切流释放 track。其它 OEM / Android 版本 / iOS 未测（QA §2.11）。
- **iOS**：`Info.plist` 的 `NSCameraUsageDescription` 说明仅用于 App 内直出取景、不后台使用相机。
- **本地照片**：始终走系统文件选择器（只读选中文件），**不申请存储权限**；相册写入只在用户触发导出 / 直出保存时发生（Android MediaStore 自有相册 / iOS add-only）。
- **最小化**：相机权限只在进入直出相机时请求；不请求麦克风（`audio: false`）、不持续定位、不读取手机 EXIF。

---

## 7. 性能与可靠性

- **LUT 构建**：编译一次曲线，33³ ≈ 36k 节点；Node 实测 12 枚配方共 0.62s（含解码 / 编码）。
- **预览**：1000px 长边；1.0MP 图像在桌面 Edge 调色台交互流畅；低端手机需实测；滑块变动通过 `requestAnimationFrame` 合并。
- **导出**：分块异步 + 进度；1080px 导出约 0.7MP，实测在 headless Edge 中数秒内完成（含解码 / 编码 / 入库）；原始尺寸上限 4096，避免移动端内存峰值。
- **直出相机（v0.4 / v0.4.1）**：`getUserMedia` 理想 1600×1200；快门取帧后 2048 长边烘焙（JPEG 0.92）；`test-capture.mjs` 在 Edge 虚拟摄像头下断言实时取景 1600×1200、夜航 80% 直出 1600×1200；`capture-final.mjs` 与截图使用 ffmpeg 生成的 **960×720 Y4M 虚拟摄像头画面**（仅测试与截图，不是产品能力，也不是真实手机摄像头）。**真机（Xiaomi Android 17）**：取景 1200×1600 / readyState 4 / 13 外观；夜航快门直出 **731ms**、1200×1600、396,747 bytes、`已保存到相册 · Atelier 67`、MediaStore 索引；直出 → 边框 1281×2000 / 329,312 bytes / 4.4s；本地照片 → 调色 1.87s、→ 边框 1242×2000 / 440,099 bytes / 4.7s；**实拍画面过暗（RGB 约 9/20/40），仅验证管线，未评估成像质量；前置仅验证切换 / 镜像预览**；其它 OEM / iOS 未测（QA §2.11）。
- **缓存**：Look 预览上限 180 项，超限逐出并 revoke object URL；`blobUrls` 在删除时 revoke；`resetDemo` 清空 IDB。
- **持久化风险**：localStorage 仅存索引与元数据；图库极大时索引会增长（当前量级无问题）；IndexedDB 配额满时导入 / 直出会失败并提示错误；PWA 预缓存 85 项 / **9,570.02 KiB**（含 14 张样片、6 张封面、12 张缩略图、字体）。
- **构建**：`tsc --noEmit && vite build`；v0.4.1 主 JS **637.58 KB（gzip 205.31 KB）**、CSS **197.89 KB（gzip 34.70 KB，含 `capture.css`）**；PWA 预缓存 **85 项 / 9,570.02 KiB**；无运行时 CDN 依赖。边框导出：2000px 长边，Canvas 2D；模拟器导出 1170×2000 JPEG 约 227–238 KB。v0.4.0 初始交付（37 项、APK 22.58 MB / versionCode 5 / SHA `efd8866d…`、PWA 9,568.71 KiB）与 v0.3.0 数字见 [BASELINE](BASELINE.md)。

---

## 8. 安全与隐私

- **本地优先**：无账号、无云、无分析 / 埋点；照片、LUT、EXIF 不离开设备（除用户主动保存 / 分享 / 下载）。
- **外部链接**：指南中 Sony 官方链接使用 `target="_blank" rel="noreferrer"`；不加载外部脚本 / 字体 / 图片。
- **输入校验**：`.cube` 大小 ≤12MB、解析失败清晰报错；本地图片 ≤40MB、格式白名单 + 解码校验；文件名清洗；LUT 文件名 ASCII 化并限制长度。
- **导出**：调色 / 直出 / 边框导出的 JPEG 均不写入 EXIF / GPS（避免位置泄露），UI 与文档均提示；原片仍在图库保留。
- **手机直拍、相册回退与直出元数据（v0.4 / v0.4.1）**：不读取源 EXIF、不编造拍摄参数。**直接拍摄**：`camera: '手机相机'`、`lens: '内置摄像头'`、原片「直拍原片」、图库「手机直拍」、作品「直出作品 / 手机直拍记录」；**相册回退**：`camera: '手机相册'`、`lens: '来自相册'`、原片「相册原片」、图库「手机相册」、作品「相册直出作品 / 相册直出记录」。两类均焦距 / 光圈 / 快门留空、`iso: 0`、`location: ''`；成片不写 EXIF / GPS。PhotoSheet / 结果页 / 边框与文档同步标注。本地导入照片的 EXIF 仍由本机 `exifr` 读取、不上传。
- **权限最小化**：Web 端为文件选择器 + 用户主动进入直出相机时的 `getUserMedia`；原生为相册写入（用户触发）、分享、触感、**相机（仅直出相机，运行时请求；`audio: false`、不录像、不后台取景）**；本地照片走系统文件选择器，无存储权限；本地网络 / 蓝牙文案已为 P1 预留，当前不请求。Android `allowBackup=false`、`largeHeap=true`、`CAMERA` + camera / autofocus `uses-feature required=false`（合并清单含 `INTERNET` / `VIBRATE` 与系统项）；iOS `NSCameraUsageDescription`，强制浅色外观与竖屏，避免系统暗色 / 横屏破坏版式。**真机**：Xiaomi 2407FRK8EC（Android 17 / WebView 159）已验证授权 / 拒绝且不再询问 / 相册回退、保存后控制台 0 报错；其它设备待验。
- **待补**：正式发布前补充隐私政策、ICP / 软著 / 商店数据安全表、CSP、依赖审计与签名 / 公证；原生权限与第三方 SDK 逐项复核。

---

## 9. 已知取舍与演进方向

| 取舍 | 原因 | 演进 |
| --- | --- | --- |
| CPU 渲染 | 跨端一致、可复现、零 GPU 依赖 | 低端机慢时加 WebGL2 快路径；导出保持 CPU 以便校对 |
| JPEG 导出剥 EXIF | 实现简单、隐私安全 | 可选保留 EXIF / 写入配方与作者元数据；边框 / 水印 / 配方卡 |
| 无 RAW | ARW 解码需授权 / 独立解码器，超出 P0 | P1 评估 Sony SDK 取 RAW 原文件（仅传输不解码）→ 保留给桌面；App 内 RAW 解码另立项 |
| 相机胶卷为演示 | 真机取图需授权 | P1 原生 PTP/IP / USB；保持本地导入与官方 App 路径 |
| 固件升级 | 无 a6700 远程刷写授权与证据；用户方向明确不需要 | **已移出产品**：不提供 App 内固件功能，只保留只读版本兼容提示与官方渠道说明 |
| 单机型 → 全系 | v0.3 改为 29 款代表机型目录 + 按机型分层；不承诺全系直连 | 能力字段随研究 / 授权 / 实机更新；P1 先 α6700 Android 内测，Command 授权后扩展 |
| 边框为 Canvas 2D | 跨端 WYSIWYG、可复现、无第三方依赖；无 GPU / 批处理 | 2000px 上限；1.1 评估批量、模板分享码、原图像素、本地 Logo |
| **直出相机用手机摄像头** | 无 Sony 授权 / 真机读片尚未实现；先让「没带相机 / 没连相机」的场景闭环 | 与 P1 Sony 读片并行；UI / 文档明确「手机摄像头 · 非 Sony 相机取景」；不宣称替代真机；真机权限矩阵复核 |
| **直出用 App LUT 而非机内 Look** | 机内无公开写入 API，照片无机内 LUT；与 App 轨一致 | 保留配方机内参考；P2 待授权 API + 实机确认；不写「已写入机内」假象 |
| **直拍 / 相册回退均不读源 EXIF、成片不写 EXIF** | 隐私、诚实、实现简单；手机取帧 / 相册选片均无可靠拍摄参数 | 直接拍摄固定「手机相机 / 内置摄像头」，相册回退固定「手机相册 / 来自相册」，参数留空不编造；v0.4.1 修正相册回退误标为手机相机；可选保留 EXIF / 配方元数据另议 |
| **真机验证范围有限** | 首轮仅 1 台 Xiaomi（Android 17 / WebView 159） | UI / 文档明确「仅 1 台 Xiaomi 已验证」；保留系统相机 / 相册回退；成像质量未评估、前置未拍；后续扩其它 OEM / Android 版本 / iOS |
| **直出相机不持久化取景流** | `getUserMedia` 生命周期与省电 / 隐私 | 关闭 / 切流即 `stopStream()`；不后台取景、不录像；后续若做录像须单独立项与评审 |
| Pro 演示解锁 | 无支付与账号 | IAP + 服务端校验（或本地签名包）；创作者上架与审核后台 |
| PWA 预缓存全部样片 | 离线可用 | 按需缓存 + 图片变体（缩略图 / 大图分离） |
