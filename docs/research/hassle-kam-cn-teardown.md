# Hassle Kam（Hassle-Kam-CN）竞品拆解研究笔记

> **核实日期**：2027-01-02 ｜ **用途**：仅作研究、概念借鉴；不复制代码、素材、字体、音频与品牌 ｜ **研究任务**：tree-139f549b4b12b955 / r-hassle
> **仓库**：[Bai-2008/Hassle-Kam-CN](https://github.com/Bai-2008/Hassle-Kam-CN)（下称 CN 仓库） ｜ **官网**：https://bai-2008.github.io/Hassle-Kam-CN/
> **证据约定**：`APP/` 指 CN 仓库 `source/Hassle-Kam-8.5-New-Year-CN-source.zip` 内 `Xpan-Mode/app/src/main/java/com/xpanmode/app/`；`SITE/` 指 CN 仓库 `docs/`；`README-CN` 为仓库根 README；`README-SRC` 为 zip 内 `Xpan-Mode/README.md`。行号基于 HEAD `bdc4afc9a5c1865f8242eb8f6243987aa7bec7e8`。
> **研究方法**：仓库浅克隆到系统临时目录（后 unshallow 取全部 60 个提交），解压源码 zip 静态阅读；**未运行**任何 APK、脚本或二进制，**未安装** APK。GitHub 页面/Release 页/Feed 用于补充；API 被限流、Issues 列表未能完整抓取。

## 1. 仓库身份、许可与活跃度【事实】

| 项 | 结论（证据） |
| --- | --- |
| 它是什么 | 非官方“哈苏风格”Android 专业相机：原生宽幅 XPAN 65:24 与 X2D II 双画幅，从取景、按下快门到成片的整套“仪式”。作者自述为上游 **Hassle Kam.** 的简体中文汉化分支（`README-CN`；`SITE/index.html` 页脚）。 |
| 上游/作者 | 上游 `minhdat5122010-dev/XPAN-MODE.`（GitHub 页 11 stars、标题 Xpan-Mode；上游 README 拉取失败，CN 源码包内保留的 `README-SRC` 为越南语）；原作者 **Yume. System / Đỗ Đạt**、中文汉化 **Bai（Bai-2008）**（官网、`README-SRC:60` 版权说明、`README-CN` 页脚）。 |
| 平台/技术栈 | Android 10+（minSdk 29 / target 34）；Kotlin + Camera2 + MediaCodec + 自绘 Canvas View + AGSL `RuntimeShader`；仅 `androidx.core-ktx`、`androidx.exifinterface` 两个依赖；68 个 `.kt`、约 7.07 万行（含空行）；AGP 8.5.2 / Kotlin 1.9.24。版本 `8.5 New Year CN`、versionCode 76、包名 `com.xpanmode.app.cn`（`Xpan-Mode/app/build.gradle.kts:14-17`）。 |
| 活跃度 | 60 次提交、6 个 tag：v6.2-CN（2026-12-11）→ v8.5-CN（2026-12-23）→ HEAD（2027-01-02，提交 `bdc4afc9` “docs: polish concise 8.5 CN README”）；2027-01-02 仍在改。CN 仓库约 **637 stars**（抓取于 2027-01-02）。 |
| 许可 | **无 LICENSE / COPYING / NOTICE 文件**。`README-SRC:60` 仅声明 Hasselblad 名称与界面风格归权利人，项目“只用于个人/学习目的”（原文 “hãy dùng cho mục đích cá nhân/học tập”）。CN README 与官网页脚称“原作者授权”“版权归原作者”，但仓库内没有授权书或许可证文本。**不能视为开源；默认保留所有权利**。 |
| 产物 | Release `v8.5-CN`：APK 约 15.74 MiB、`SHA256SUMS.txt`、源码 zip（`releases.tag` 页面、`README-CN`）。README 声明 APK SHA-256 `ab11f066…`、源码 zip `ce5f735d…`；**本次未下载 APK，哈希未独立复核**。 |
| 提交核对 | HEAD `bdc4afc9a5c1865f8242eb8f6243987aa7bec7e8`；标签 v8.5-CN 指向 `be04e99a539b1c5160b7b74a0e76f1dab95677dc`；首提交 `37e2d8c`（2026-12-11）。`v8.5-CN` Release 条目抓取到的更新时间是 2027-01-02T10:33:29Z。 |

**一句话判断**：这是“越南作者做一个哈苏风味 Android 相机 + 中国维护者做简体中文/去引流分支”的项目；**不是开源许可的参考代码库**，只能当作“产品与交互概念样本”来研究。

## 2. 功能地图（逐项，带证据）【事实】

| 功能 | 实现证据与程度 |
| --- | --- |
| 两套机身 UI | XPAN 极简（黑底、白快门、65:24）与 X2D II（苔绿机身、黄铜/皮革拟物、4:3 或 16:9），⇄ 切换；`SITE` 首页/Design 区块；`APP/X2dViews.kt`、`Body.kt`；`README-SRC:154-159`。 |
| 9 种拍摄模式 | XPAN 全景、HQ（5 帧合成）、HQ RAW（DNG 合成）、LUNA.4I、快速拍摄、UP（9 帧、3× 插值约 55.8MP）、Night ART（夜景/长曝）、Live Art、双重曝光；`SITE` Modes；`APP/XpanPanorama.kt`、`MultiFrame.kt`、`RawHq.kt`、`LunaNight.kt`、`LongExp.kt`、`DoubleExp.kt`。 |
| 计算摄影 | LUNA.4I AI HDR（多曝光 0 / -2.0 / -4.2 EV 融合）、RAW 1× HDR+、Burst 4–5 帧、夜景、2× 输出、离线超分/降噪；`APP/NormalHdrPlus.kt:21`、`LunaHdrEngine.kt`、`LunaZoomSr.kt`、`PhotoProcessor.kt:258-288`。 |
| 专业/手动控制 | 编辑面板含 EV、快门、ISO、白平衡、AF/MF，快门/ISO/MF 只在 HAL 提供 `manualSensor` 时显示；`APP/EditPanel.kt:172-198`、`CameraController.kt:836`；OIS 可用即开启（`CameraController.kt:964-968`）。 |
| 物理镜头识别 | `cameraIdList` + 逻辑相机隐藏物理镜头 + 探测 ID 0–99；焦段切换有转场；`README-SRC:12`、`SITE` 设计区块。 |
| 内置滤镜/自调 | 19 款：Original、Hassle Cinema、Vibrant、Real Color、Natural、Portrait、Landscape、XPan Chrome、Golden Hour、Mono、Fuji Film、Leica M9、Vivo Zeiss、Portra 400、Ektar 100、Velvia 50、Tri-X 400、CineStill 800T、Vivo FILM；可调对比/冷暖/色调/饱和/锐度并存为自定义滤镜；`APP/Filters.kt:546-592`、`Edit.kt`。 |
| 3D LUT | `.cube` 导入，单次最多 10 个（`SITE`、`I18n.kt:615`）；单文件上限约 65³；Android 13+ 用 AGSL 做真实三线性采样，1:1 预览；旧机/驱动异常退回 ColorMatrix；`APP/Lut.kt:413`、`LutGpu.kt:12-15`、`Lut.kt:245-248`。 |
| 光圈星芒 | f/1.48、f/1.8、f/2.8、f/4 四档，对应 0/6/8/10 针；双阈值滞回防 60 FPS 闪烁；`APP/StarburstEngine.kt:15-36`。 |
| 取景辅助 | 三分线、方形、取景框、黄金螺旋；LUNA.FR 端侧小网络分析主体/横竖/推荐色彩与焦段，可选 Gemini 云端（用户自填 Key）；`APP/LunaCompositionGuides.kt:30-38`、`LunaFrameEngine.kt:43-57,813-932`。 |
| 水平仪 | 加速度计原始数据低通（系数 0.28），横/竖拍自动换轴；进/出锁定阈值 1.2°/2°；仅在 X2D II 或 LUNA.FR 开启时启用，带看门狗重注册；`APP/MainActivity.kt:3298,3332-3398,3237-3239`。 |
| 相框/参数水印 | `watermark` 0–15 共 16 种：经典白边、Gallery、参数条、画内、纯 Logo、氛围、Luna 系 5 种、2027 新年 5 种；参数为机型 + FL/光圈/快门/ISO；`APP/Prefs.kt:277-280`、`PhotoProcessor.kt:35,182-198,1810-1863`。 |
| 相框复用/实况 | 已有 JPEG 可读 EXIF 重新加框（`PhotoProcessor.kt:1533,1555`）；Live Art 的每个视频帧套用与静帧相同的框/水印（`LiveArt.kt:199-223,339`）。 |
| 机械交互 | 自拍定时拉杆（金属轴 + 拉杆，5/10s，逐档震动）、双重曝光半透明叠影、快门/帘幕/对焦/定时器多套音效 + 震动、开机光影、负片显影式过场、处理中计数；`README-SRC:81-86`、`APP/HassleWidgets.kt`、`SITE` 设计区块；部分仅见旧版说明/i18n 文案。 |
| 小部件/图标 | 6 个桌面小部件：胶片条、快捷栏、快门拨盘 × 深/浅（`APP/HassleWidgets.kt:41-94`）；官网称 11 款应用图标（默认 + 10 款新年）。 |
| 相册/批量 | **无内置相册时间轴**：相册按钮直接跳系统 Gallery/Photos（`MainActivity.kt:2597,2808`），长按可在 App 内看白框 + 参数预览（`:924`）。源码中未检索到批量加框/导出实现；批量仅见 `.cube` 单次导入 10 个与连拍处理队列。 |

## 3. 六个关注点的结论【事实 + 判断】

1. **动态照片/实况照片：真做了，但不是 Apple Live Photo。** `APP/LiveArt.kt:29-37`：相机预览额外开一路小 YUV 流，环形缓存快门前后各 1.5s、以 30 FPS 录制、输出宽 960、截成约 3s 的 H.264 MP4；色彩按静帧逐通道直方图匹配，先由 `frameBitmap` 逐帧套框/水印再编码（`LiveArt.kt:199-223,339`）；最后按 Google **Motion Photo** XMP（`MotionPhoto`/`MicroVideo`）把 MP4 追加进 JPEG（`LiveArt.kt:30-32,223`）。限制：仅普通照片模式，与 HQ/HQ RAW/UP/Night/长曝互斥；~+1MB；需相册支持解析；未做 HEIC+MOV 的 Apple Live Photo，也未做视频防抖或声音。**完成度高，是我们最值得借鉴的概念，不是可直接搬的实现。**
2. **拍照时实时滤镜预览：分级近似，不是处处 1:1。** 经典滤镜预览用 `ColorMatrix` 近似、成片走逐通道 LUT/曲线，`README-SRC:61` 承认可能轻微偏色（`APP/Filters.kt:9-11,449`）；LUT 预览在 Android 13+ 用 AGSL 做真实 3D 采样，旧机退回矩阵（`LutGpu.kt:12-15`）；AI 色彩仍走矩阵。理念是“**成片精确优先，预览能力分级**”。
3. **相机参数/专业模式：设备能力驱动，可隐藏。** EV 通常可用（按相机 EV 范围），S/ISO/AF-MF 依赖 `manualSensor`；编辑面板的 WB 是系统 AWB 模式列表；缺参数时相框里光圈显示 “—”，但焦距/ISO 可能为 0、快门显示 “0.0s”（`PhotoProcessor.kt:1533-1545`）——这种“未知参数仍显示默认值”的做法**不应学**。RAW/DNG、100MP、超分、夜景均依赖原生 Camera2，不是 Web 层能承诺的。
4. **边框/水印显示照片参数：完成度最高。** 参数来自 JPEG EXIF（`ExifInterface`），有白边参数条、画内参数、纯 Logo 等 16 种版式，可对已有照片“复框”，也会给实况的每一帧套框。**可借鉴的是结构（参数铭牌 + 复框 + 实况同框 + 横竖自适应），不是它的品牌字样与模板像素。**
5. **整体特色交互：机械隐喻 + 仪式感。** 双机身皮肤、黄铜拨盘/滚花/皮革/浮雕字标、开机动画、机械声与震动、自拍定时拉杆、双重曝光半透明叠影、显影过场、处理中徽标、6 个桌面小部件。官网把它包装为“不是滤镜相机，而是从取景、按下快门到成片的一整套仪式”。多数强交互依赖 Android 原生与大量素材，可迁移的是“节拍/触感/过程可见”的设计方法。
6. **色彩质感：配方多，“胶片质感”分层。** 19 款滤镜中既有风格化（Hassle Cinema、XPan Chrome、Golden Hour、Mono），也有以胶片命名的 Portra 400、Ektar 100、Velvia 50、Tri-X 400、CineStill 800T 等；Tri-X 带 halation 0.10、grain 0.62（`Filters.kt:586`）；`FilmFx.kt:10-14` 单独做高光才触发的红橙光晕（>0.86 亮度）与按亮度加权的颗粒。把“**调色 LUT + 高光光晕 + 颗粒**”拆层是可学的质感方法；具体名称、参数与常量不要照抄。

## 4. UI/UX 与视觉语言【事实】

- **暗房/相机拟物**：炭黑背景 + 橙色快门/强调色；X2D 的苔绿色、黄铜快门、皮革手柄、滚花拨盘、浮雕 H 字标；XPAN 的极简黑白与 65:24 画幅。官网、`SITE/assets/widgets`、`SITE/assets/camera` 可证。
- **参数条与胶片条**：小部件/样张把“胶片条 + 参数刻字”做成产品符号，如 `docs/research/refs-hassle/filmstrip-dark.png` 的 `23mm · f/1.6 · ISO 400 / XPAN 65:24`；`dial-dark.png` 的滚花拨盘与 `HASSLE CINEMA` 标注；`quickbar-dark.png` 的 HASSELBLAD 字标 + 四个模式胶囊 + 橙色快门。
- **站点的数字语言**：全站以“仪式、金属、光、显影”叙事；深色 section、玻璃拟态 chip、橙色数字、衬线/斜体字标并用；与 App 内的拟物一致。
- **多重品牌叠加**：哈苏机身与字标、LUNA 算法名、Yume 启动品牌、Hassle Kam 应用名并置。对 Atelier 67：这些是**商标/外观/字体素材的高风险区**，不可作为视觉模板；我们应保留自己“奶油纸感 + 暗房编辑”的系统，只借“触感与过程”的方法。

## 5. v0.5 可借鉴优先级清单（Web/PWA + Capacitor 内原创实现）【借鉴建议】

> 现有栈：React 19 + Vite + TS + Zustand + Capacitor 8（@capacitor/haptics、preferences、filesystem、share 等）+ `exifr` + `fflate` + PWA；已有 `CaptureScreen`（getUserMedia 取景、12 外观、快门后 33³ LUT + 颗粒 + 暗角烘焙）、`FrameScreen`（6 原创相框 + 参数）、`engine/{color,cube,frame,render}.ts`。

| 优先级 | 借鉴概念 | 在 Atelier 67 的原创实现路径 | 边界/验收 |
| --- | --- | --- | --- |
| **P0-1** | 实时滤镜/LUT 预览与成片一致（Hassle：预览近似、LUT 精确 GPU 采样） | 在 `CaptureScreen` 预览画布上以 **WebGL2** 采样同一份 33³ LUT（3D 纹理或 2D strip）+ 同一组 look/参数，导出仍走 CPU 引擎；预览分辨率先降到 ≤720p 并用 rAF 节流；WebGL 不可用则退回现有近似并在 UI 明示。用现有 `test-frame.mjs` 风格加“同参数预览/成片抽样色差”断言。 | 不照抄 AGSL/`LutGpu`；不承诺所有机 1:1；颗粒/光晕预览可近似，但必须标注。 |
| **P0-2** | 边框参数铭牌 v2 + 已有照片复框 | 扩 `frames.ts`/`engine/frame.ts`/`FrameScreen`：原创 3–4 种版式（留白参数条、胶片条、画内小签、纯字）；`exifr` 取 Make/Model、35mm 等效焦距、FNumber、ExposureTime、ISO；“—”占位、缺项隐藏，**绝不编造**；新增“本地 JPEG 复框”（只画框、不二次调色），复用现有 2000px 导出。 | 不复刻 HASSELBLAD/LUNA/新年模板、不复用其字体与版式像素；沿用“手机直出不写假 EXIF”的既有承诺。 |
| **P0-3** | 取景辅助：三分/黄金螺旋 + 水平仪 + 竖横提示 | `CaptureScreen` 叠一层 Canvas：三分线、黄金螺旋（旋转/镜像变体）；`deviceorientation` 读 roll/pitch 做水平仪，±1.5° 附近高亮锁定，竖拍自动换轴，不支持/无权限则隐藏；不需要云端或模型。 | 不抄 LUNA.FR 模型、权重、文案；不宣称 AI 构图；iOS 的 `DeviceOrientationEvent.requestPermission()` 需真机验证。 |
| **P1-4** | 实况短片段 + 长按播放（Hassle 的 Motion Photo 路线） | 先走低风险闭环：拍照时用 `MediaRecorder` 录约 3s（或前后各 1.5s）短片段，静帧 + 片段存入 IndexedDB 记录，长按静帧回放；导出仍为 JPEG（可另存 mp4），UI 标注“App 内实况，非系统 Live Photo”。如要系统可识别的 Motion Photo，另立 **Capacitor 原生插件**（Android 优先：CameraX/MediaCodec + 原创 XMP 追加实现）做可行性验证；iOS Live Photo 不在 v0.5 承诺。 | 不复用其 `LiveArt` 代码、XMP 拼接实现与“Live Art”命名；帧级加框、视频防抖/音轨先不做；先验证 1–2 台真机相册兼容性及 WebView 的编码/容器能力。 |
| **P1-5** | 仪式交互与胶片质感层（原创表达） | 用已有 `@capacitor/haptics` 做快门/档位/完成三级反馈；自录或授权音效作可选快门声；“负片→中性→成片”显影转场 + 处理中徽标；在现有 LUT/颗粒/暗角基础上加**独立的胶片质感层**（颗粒 + 仅高光触发的红橙光晕），由外观控制强度，导出再烘焙。 | 不复用其 wav、`xpan_mech.ttf`、UI 像素；不做机身拟物皮肤；不照搬其 grain/halation 数值与品牌配方名。 |

**不建议做 / 仅记录**

- LUNA.FR 端侧网络与 AI 色彩、云端 Gemini（上传图像）、LUNA.4I 多帧 HDR/夜景/超分/RAW/DNG、100MP、物理星芒模拟、9 种拍摄模式（多帧/RAW/夜景等）：工程与设备依赖远，超出 v0.5 与 Web/PWA 能力，仅记录“按场景给模式/参数建议”的产品思路。
- 无障碍服务叠加 OEM 相机 UI（Xiaomi 14 专用坐标）、`SYSTEM_ALERT_WINDOW`、忽略电池优化、开机自启、Foreground `specialUse` 保活、通过 `-PappId` 生成 `com.meitu.meiyancamera`/`com.fintech.life` 包名：高风险且不透明，**一律不借鉴**。
- 桌面小部件、11 套图标、开机动画、应用内检查更新（跳浏览器下载）、社区/捐赠引流：与 v0.5 无关，且涉及分发渠道与系统权限；更新走 `gh-proxy` 且代码中未见哈希校验，更不应照搬。
- 相册时间轴与批量加框：Hassle Kam 本身没有（相册交给系统、批量只到 LUT 导入），所以它**不是**这两项的参考来源。可另作专项调研。

## 6. 不照搬边界与风险【不照搬边界】

- **许可**：无 LICENSE，仅“个人/学习”自述；声称的“原作者授权”没有公开文本。**不得复制任何代码（含算法常量）、资源、模板、字体、音频；不得以“改一改”的方式移植。**
- **品牌/素材**：HASSELBLAD、XPAN、X2D、Leica、vivo、Portra、Ektar、Velvia、Tri-X、CineStill、Hassle Kam、LUNA.4I/LUNA.FR、Yume 等均为他家名称；`xpan_mech.ttf`、机身渲染图、样张、音效、图标/小部件预览的权属与授权不明。不要使用任何品牌字样、机身图或“Shot with …”水印，不要做“仿官方”。
- **密钥/发布链**：源码 zip 同时带有 `app/xpan-cn-release.jks` 与 `app/xpan-release.keystore`，CN 签名口令**明文**写在 `build.gradle.kts:25-28`。公开密钥意味着任何人都能签出可覆盖安装的“CN 正版”更新；且 `UpdateChecker.kt` 通过 `gh-proxy` 取 GitHub Release、未见哈希校验（`:36-44,225,347`）。这是**供应链风险**，不要学习，也不要在自己的项目中提交密钥。
- **高风险功能**：`AndroidManifest.xml:7-11` 申请悬浮窗、忽略电池优化、开机广播、`specialUse` 前台服务；`LunaCameraAccessibilityService` 配置可读窗口内容、执行手势、截图；`LunaSystemOverlay.kt` 面向 Xiaomi 14/HyperOS 的 Leica 相机 UI 坐标；`AiButtonOverlays.kt` 等；`-PappId` 可造第三方相机包名。隐私上，LUNA.FR 可选调用 Gemini，把图像发到 `generativelanguage.googleapis.com`。这些都不应进入 Atelier 67。
- **工程质量**：未见自动化测试（源码包只有构建 workflow）；源码 zip 里的 README 停留在 6.2.1/versionCode 49，而 `build.gradle.kts` 已是 8.5 CN/76；官网说“基于原版 APK 重译、精简并重签、仅静态校验”，README 又说“干净汉化工程源码”。宣传、源码与发布物的一致性存疑。

## 7. 未决问题

1. **授权链**：官网/README 的“原作者授权”无公开文件；上游仓库 README 未取到、许可未知；CN 仓库无 LICENSE。
2. **版本一致性**：源码 zip 的 `README-SRC` 为旧版（6.2.1/49），构建配置却是 8.5 CN/76；CN 版到底是源码级汉化还是 APK 重译重签，两处说法冲突；AI+ 与实验性 RAW/HDR 的排除边界也未说明。
3. **未实机验证**：未安装 APK、未真机跑相机；Live Art 在 Google Photos/各厂商相册的兼容性、Motion Photo 的识别效果、水平仪/无障碍叠加的真实表现均未验证；APK 哈希只是作者声明。
4. **Issues/社区**：GitHub API 限流、Issues 页面抓取不完整，未能确认已知问题与维护者响应；637 stars 与实际上手质量不能等同。
5. **密钥与发布**：两套 keystore 公开，无法确认上游是否知情、发布 APK 与本文源码的逐字节对应关系。
6. **口径差异**：官网称实况照片也能套用全部相框；README 又限定 Live Art 只在普通模式可用。两者是否等价待核。

## 8. 参考链接与截图（仅研究用途）

- 仓库：https://github.com/Bai-2008/Hassle-Kam-CN ；Release：https://github.com/Bai-2008/Hassle-Kam-CN/releases/tag/v8.5-CN ；官网：https://bai-2008.github.io/Hassle-Kam-CN/ ；上游：https://github.com/minhdat5122010-dev/XPAN-MODE.
- 截图参考存于 `docs/research/refs-hassle/`，均取自 CN 仓库 `docs/assets/`（HEAD `bdc4afc9`）：
  - `dial-dark.png` ← `docs/assets/widgets/dial-dark.png`（快门拨盘小部件：滚花拨盘、橙色快门、HASSLE CINEMA 标签）
  - `filmstrip-dark.png` ← `docs/assets/widgets/filmstrip-dark.png`（胶片条小部件：样张 + `23mm · f/1.6 · ISO 400` + `XPAN 65:24`）
  - `quickbar-dark.png` ← `docs/assets/widgets/quickbar-dark.png`（快捷栏：HASSELBLAD 字标 + XPAN/X2D II/PANO/NIGHT + 橙色快门）
  - `cam-xpan.png`、`cam-x2d.png` ← `docs/assets/camera/`（哈苏 XPan/X2D 机身渲染；机身外观与商标权归原权利人的可能性高）
- **声明**：以上图片仅用于本研究的界面/交互分析，版权/商标权归原权利人；**不得进入产品、设计稿、宣传或测试素材**。本笔记不摘录其大段文案或代码，仅引用短句并标注来源。
