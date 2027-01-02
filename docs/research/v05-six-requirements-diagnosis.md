# Atelier 67 v0.5 · 六项需求诊断与实施范围

> **日期**：2027-01-02 ｜ **状态**：诊断完成，待逐项实现 ｜ **Timeline**：`tree-139f549b4b12b955`（R1–R6 六个独立需求，各自分析 / 实现 / 验收）
> **GitHub Issues（2027-01-02 创建）**：总览 [#7](https://github.com/lengmodkx/atelier-67/issues/7) ｜ R1 [#1](https://github.com/lengmodkx/atelier-67/issues/1) · R2 [#2](https://github.com/lengmodkx/atelier-67/issues/2) · R3 [#3](https://github.com/lengmodkx/atelier-67/issues/3) · R4 [#4](https://github.com/lengmodkx/atelier-67/issues/4) · R5 [#5](https://github.com/lengmodkx/atelier-67/issues/5) · R6 [#6](https://github.com/lengmodkx/atelier-67/issues/6)（标签 `v0.5` / `requirement`，milestone `v0.5.0`）
> **依据**：真机探测（Xiaomi 2407FRK8EC / Android 17 / API 37 / WebView 159.0.8154.107 / HyperOS / CSS 375×834）＋代码走查＋三份研究：[motion-photo-feasibility.md](motion-photo-feasibility.md)、[hassle-kam-cn-teardown.md](hassle-kam-cn-teardown.md)、[lumi400-look-study.md](lumi400-look-study.md)。
> **原则**：六项分别作为一个需求逐项交付，不合并成一次大改；每项单独测试、单独装到真机确认，再做下一项；不复制第三方代码 / 素材 / 字体 / 音效 / 品牌，不编造能力。

---

## 0. 一页速览

| # | 用户问题 | 诊断结论（根因） | v0.5 方案 | 诚实边界 |
| --- | --- | --- | --- | --- |
| **R1** | 不支持动态照片 | 数据模型与拍摄/导入/播放只有静帧；Photo Picker 还可能把动态照片变成合成静帧副本 | **App 内动态照片**：静帧 + 2.5s 带外观短视频（WebGL 实时烘焙 → MediaRecorder MP4）＋导入 Google/Samsung/小米 Motion Photo 播放/保存 | 不承诺系统 Live Photo / iOS 实况；不保证系统相册把文件认作“动态照片”；HEVC 不能解码时回退静帧；预录（快门前）不在首批 |
| **R2** | 拍照切换滤镜看不到效果 | 取景 `<video>` 是原始画面；外观/强度只在快门后参与 `renderPhotoToBlob`，没有实时渲染路径 | 取景画布实时 LUT 预览（WebGL2 + CPU 回退），与成片同一份外观/强度；按住对比原片；性能自适应 | 预览为降分辨率/近似颗粒，成片仍走全分辨率烘焙；非 Sony 实时取景 |
| **R3** | App 内拍照不能设相机参数 | 拍摄页只有 13 外观 + 强度；`getUserMedia` 固定 1600×1200；静帧取自视频帧 1200×1600 | **拍摄参数面板**：EV / ISO / 快门 / 白平衡 / 对焦 / 补光（真机 WebView 实测可用）+ 画幅 / 倒计时 / 网格 / 画质；静帧改走 `ImageCapture` 全分辨率 3072×4096 + EXIF | 能力因设备/OEM/WebView 而异，不支持的项自动隐藏并说明；Xiaomi 无 zoom 能力；无光圈/RAW/夜景；iOS/旧 WebView 未验证 |
| **R4** | 选边框没显示照片参数 | ① 直出静帧来自视频帧，无焦距/光圈/快门/ISO；② 来源徽标与提示把直出误写成「原片 EXIF」；③ 参数卡在页面下方，且画布只显示非空字段 | R3 的 EXIF 真实带入；来源徽标分五类；照片选择处直接显示「照片参数」摘要；缺项标「未记录」不造假；逐模板验证；可手改 | 直出照片若拿不到 EXIF（回退/桌面）仍诚实留空；不把 0 / 0.0s 当参数；地点仍只手动 |
| **R5** | 希望结合 Hassle-Kam-CN 特点 | 该项目是原生 Android 专业相机（无 LICENSE，仅可学概念）：Motion Photo、专业模式、16 水印、取景辅助/水平仪、快门仪式、halation 等 | 只做**原创概念落地**：取景辅助（三分/黄金螺旋/水平仪）、65:24 宽幅、快门/显影仪式、复框与参数诚实性；Motion Photo / 专业参数 / 边框 / 光晕分别落在 R1/R3/R4/R6 | 不复制代码、模板、字体、音效、机身图、品牌（HASSELBLAD/XPAN/LUNA 等）；不做 AI 识别、RAW/HDR/夜景/超分、悬浮窗/无障碍/保活、自更新 |
| **R6** | 调色质感参考 lumi400 | 现有 12 外观：33³ LUT + 单色细颗粒 + 径向暗角；无高光柔滚降/光晕、颗粒固定；lumi400 口碑点是暖橙高光、深青阴影、细颗粒、克制锐化、高光泛光与高光柔滚降 | 新增 2 枚原创外观（余晖印相 / 霜白）+ 质感引擎升级（高光滚降、颗粒尺寸/色粒、暖色 halation/bloom、暗角柔化）；调色台加「质感」控制 | 不叫 Lumi、不复刻片边/观片台/参数；不宣称“测得胶片数据/1:1 还原”；纯 CPU 近似，非物理仿真；不做 RAW 重显影 |

**建议实施顺序**：**R2 → R3 → R4 → R1 → R6 → R5**。R2 先做（同时为 R1 提供实时渲染画布）；R3 的 `ImageCapture` + EXIF 是 R4（真实参数）与 R1（高质量静帧）的基础；R4 见效快且直接回答用户抱怨；R1 最重；R6、R5 依赖前面能力但可独立验收。

---

## 1. R1 · 动态照片支持

**现状（代码 + 研究）**
- `CaptureScreen` 只有单帧：视频帧 → Canvas → JPEG；`LibraryPhoto` / PhotoSheet / 图库 / 边框均只处理静帧；本地导入 `accept="image/*"`，只做图片解码（`localImport.ts`）。
- 真机 Photo Picker 观察（2026-12-28）：选图返回 MediaProvider 合成副本（纯数字文件名）；`[推断]` 动态照片的视频部分可能被剥掉（待字节级复测）。桌面 Chromium 159 对 `<input accept="image/*">` 能拿到 Motion Photo 完整字节（JPEG + XMP + `ftyp` + MP4）。
- 格式：Google/Android Motion Photo 1.0 = 主图 JPEG/HEIC/AVIF + 追加 MP4 + XMP `GCamera:MotionPhoto`/`Container:Directory`；Samsung/Xiaomi 有变体（无 XMP、SEF、私有偏移）；Apple Live Photo = 配对 HEIC+MOV，Web 无法读写。研究已在本地生成示例并解析真实 Xiaomi 17T / Samsung S24+ 样片成功。
- 真机 WebView 159 实测：`MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42E01E,mp4a.40.2') = true`（也支持 WebM/AV1）；`canvas.captureStream`、`requestVideoFrameCallback`、`ImageCapture` 均可用；`@capacitor-community/media@9.1.0` 有 `saveVideo()`（复制到相册目录 + 媒体扫描）；Manifest 当前缺 `RECORD_AUDIO`。

**v0.5 方案（按 motion 研究推荐）**
- **P0 拍摄**：新增「动态」模式——静帧走 `ImageCapture`（或视频帧回退）烘焙；短视频 2.5s 由 WebGL 实时烘焙画布 `captureStream(30)` + `MediaRecorder`（优先 `video/mp4` H.264；失败回退 WebM/只拍静帧）；默认静音，后续可选录音（需 `RECORD_AUDIO` 运行时权限）；保存到 App 图库（静帧 + 动态片段），PhotoSheet 支持长按/点按播放、取静帧、保存静帧、保存 MP4 到相册（`saveVideo`，失败回退分享）。
- **P0 导入**：识别 Motion Photo（XMP 长度 / 文件尾倒推 / 主图尾累计 / `ftyp` 扫描）；提取 MP4 供 App 内播放；HEVC 无法解码则提示并回退静帧；JPEG 动态照片优先。Photo Picker 若拿不到原始字节，P1 增加原生选择器（`ACTION_OPEN_DOCUMENT`/`ACTION_PICK_IMAGES` + `ContentResolver` 复制）真机验证。
- **P1**：有声/静音切换、循环播放、半边呈现、分享。**不做**：系统级真 Motion Photo 导出（仅保留隐藏实验开关，不默认承诺）、iOS Live Photo、HEIC/AVIF 动态写入、GIF/动态 WebP、预录环形缓冲、视频再编辑。
- **验收**：真机 720p30 录制、实际时长 2.2–2.8s、连续 5 次拍摄内存稳定；静帧/视频观感一致；导入样例（含 Xiaomi/Samsung 真实样片）解析 <300ms 并可播；Photo Picker 只给静帧时明确提示且不崩溃；`saveVideo` 入库可见；0 崩溃。

## 2. R2 · 拍照时切换滤镜实时预览

**现状**：`CaptureScreen` 的 `<video class="cap-video">` 直接显示原始摄像头画面；`lookId` / `intensity` 只改变标题与最终 `renderPhotoToBlob`，选外观与拖强度时取景无任何变化（代码证据：预览循环不存在）。

**方案**
- 新增实时预览层（Canvas 覆盖在视频上）：WebGL2 采样 33³ LUT（3D/2D strip 纹理）+ 强度混合 + 颗粒/暗角；不可用 WebGL 时用现有 CPU `renderRgbaBuffer` 低分辨率回退；「原片」不套效果时显示原始视频。预览分辨率自适应（约 270–360p，按帧耗时降到更低档），目标真机 ≥24fps；按住「对比原片」看原始画面；选外观、拖强度、切换前后摄实时更新；隐藏/切后台暂停渲染。
- 成片仍走现有全分辨率 CPU 烘焙，同一 `look`/`intensity`/颗粒/暗角参数；用抽样色差/人工对照验收「预览 ≈ 成片」。R2 画布同时作为 R1 动态视频的渲染源。
- **验收**：Web（fake camera）断言：选不同外观后预览画布像素变化、强度变化生效、对比原片恢复、成片仍一致；真机帧率/切换延迟/发热体感；回退路径可用；0 报错。
- **边界**：实时预览为低分辨率近似（颗粒/暗角细节与成片略有差异）；不是 Sony 相机取景。

## 3. R3 · App 内相机拍摄参数

**现状**：CaptureScreen 无参数 UI；`getUserMedia` 固定 `video: { facingMode, width: 1600, height: 1200 }`；成片取视频帧（实际 1200×1600，约 1.9MP），元数据固定「手机相机 / 内置摄像头」，焦距/光圈/快门空、ISO 0。

**真机实测（Xiaomi 2407FRK8EC / Android 17 / WebView 159）**
- `MediaStreamTrack.getCapabilities()` 提供：`exposureCompensation -4…+4`（步进 1/6）、`iso 72…12800`、`exposureTime 0.53…300000`（单位 100µs）、`colorTemperature 2850…7000`（步进 50）、`whiteBalanceMode continuous/manual`、`focusMode continuous/single-shot/manual` + `focusDistance 0.1…10`、`torch true`、`width/height` 最大 4096×3072；**zoom 不支持**（`OverconstrainedError`）。
- 实测生效：EV -2→+2 亮度 45→188；手动快门 0.1s→0.5s 亮度 50→140；ISO 100/1600 生效并被读回；手动白平衡 2950K/6000K 可写；手动对焦 `focusDistance=3` 可写；补光 `torch` 可开；`applyConstraints` 参数重置需按组处理（白平衡/曝光模式需重新取流或组合约束）。
- `ImageCapture` 可用：`takePhoto()` 返回 **3072×4096 JPEG（约 2.5MB，耗时 739ms）**，带真实 EXIF：Xiaomi 2407FRK8EC、f/1.6、5.84mm（35mm 等效 23mm）、1/50s、ISO 200、DateTimeOriginal。`getPhotoCapabilities()` 提供 `fillLightMode off/auto/flash`。
- 视频流分辨率上限 1200×1600（4:3）/1600×1080（16:9），请求 2048/2400/3072 仍返回 1200×1600。

**方案**
- 拍摄页新增「参数」入口（不挤占快门/外观条）：分组面板——
  - **曝光**：EV 补偿（自动/手动）；ISO（自动 / 手动 72–12800）；快门（自动 / 手动，1/10000s–1s 实用档 + 读回实际值）；
  - **色彩**：白平衡自动 / 手动色温 2850–7000K；
  - **对焦**：AF / MF（0.1–10 距离，近→远）；
  - **补光**：关闭 / 常亮（torch）；闪光灯仅 ImageCapture 支持时提供「自动/关」；
  - **拍摄**：静帧画质（高清 12MP / 标准）——默认用 `ImageCapture.takePhoto()` 全分辨率静帧；失败回退视频帧；画幅比例（4:3 / 1:1 / 4:5 / 16:9，65:24 放 R5）；倒计时 0/3/10s；网格（R5 细化）；
  - 每个参数显示「原厂支持 / 不可用」状态；设备不支持时隐藏或禁用并说明；「恢复自动」一键复位；参数持久化到 UI store。
- 拍摄链路：仅影响成片的「像素/构图」类（EV 等）走硬件的同时，成片风格仍由外观烘焙；`ImageCapture` 静帧（全分辨率）→ 读取 EXIF → 存原片 + 按外观烘焙（最长边 2048）；`exifr` 只取 Make/Model/Lens/Focal/FNumber/ExposureTime/ISO/DateTimeOriginal，不取 GPS；混合使用 track 设置与 EXIF 记录实际参数（PV 见 R4）。
- **验收**：真机逐项验证设置读回 + 预览/成片实际变化（EV、快门、ISO、白平衡、对焦、补光）；拍摄 12MP 静帧与 EXIF；不支持项在桌面 Edge / 模拟器不崩溃并明确提示；重置/切前后摄后状态正确；0 报错。
- **边界**：相机参数能力取决于设备与 WebView；Xiaomi 无 zoom/光圈/RAW；不保证所有参数组合同时生效（曝光模式切换需重取流）；不伪装成单反专业模式。

## 4. R4 · 边框显示照片参数

**现状（复现：Edge + 真机）**
- 直出作品进入边框工作室时：来源徽标显示「原片 EXIF」、提示「参数读取自本地原片 EXIF」——**错误**（直出原片无 EXIF）；实际参数只有「相机=手机相机、镜头=内置摄像头、日期」，**焦距/光圈/快门/ISO 全空**；8 个参数 chip 全部打开但画布只显示非空字段 → 用户看到的就是「没显示照片参数」。
- 参数卡位于模板/定义边框之后，选照片处没有参数摘要；模板画布本身有 `showMeta`（6 模板默认开），并非模板不画，而是**数据缺失 + 错误徽标 + 展示位置**共同造成。
- 研究佐证：Hassle-Kam 的相框读 EXIF，但它缺数据时会显示 `0` / `0.0s`（错误示范）；我们应显示「—/未记录」并诚实提示。

**方案**
- R3 的 `ImageCapture` + EXIF：直出静帧自动带入真实 相机机型 / 焦距 / 光圈 / 快门 / ISO / 日期（如 `2407FRK8EC、5.84mm、f/1.6、1/50s、ISO 200`）；没有 EXIF 的旧直出/相册回退/桌面回退保留「手机相机 / 手机相册」+ 空项，不造假。
- 边框页：在「选择照片」下方新增**当前照片参数摘要**（相机 · 镜头 · 焦距 · 光圈 · 快门 · ISO · 日期 + 来源徽标 + 「编辑参数」锚点）；来源徽标细分：演示样片参数 / 手机直拍 EXIF / App 拍摄记录 / 本地原片 EXIF / 手机相册 / 已手动修改；提示文案随来源变化；缺项显示「未记录」，可点击补全；画布保留只显示非空字段（不出现 `f/0`、`ISO 0`）。
- 逐模板验证 6 款均显示参数（含胶片齿孔 / 即刻相纸 / 画廊留白等）；如某模板版式确实不画 meta 则修正 `frame.ts`；导出 2000px WYSIWYG 复核。
- **验收**：直出（真机 12MP EXIF）→ 边框顶栏摘要与画布立刻显示完整参数；本地 EXIF 照片 → 显示真实 EXIF；样片 → 演示样片参数；相册回退 → 手机相册、不显示假 EXIF；手改 → 已手动修改；6 模板截图；导出图含参数；旧测试不回退。

## 5. R5 · 结合 Hassle-Kam-CN 的特点

**研究结论**：`Bai-2008/Hassle-Kam-CN` 是非官方“哈苏风格”Android 专业相机（Kotlin + Camera2 + MediaCodec + 自绘 View + AGSL，约 7 万行，637 stars）。**无 LICENSE**，仅“个人/学习”自述，授权文本缺失 → **只学产品概念，不复制任何代码、模板、字体、音效、机身图或品牌**（HASSELBLAD/XPAN/LUNA/Yume 等）。它包含：真 Motion Photo（静帧 + 前后 1.5s MP4 + Google XMP）、专业模式（EV/S/ISO/WB/AF-MF）、16 款水印、取景辅助（三分/方形/黄金螺旋/水平仪）、双画幅（65:24 宽幅与 4:3）、19 款滤镜、halation/颗粒分层、机械快门音/触感/显影仪式等；公共风险（明文签名密钥、gh-proxy 自更新、悬浮窗/无障碍保活、可选云端 Gemini）一律不学。

**v0.5 选取的原创借鉴点**（落在 R1/R3/R4/R6 与 R5 自身）
1. **取景辅助**：三分线 / 黄金螺旋（可切换）、水平仪（`deviceorientation`，±1.5° 高亮，无传感器时隐藏）——在直出相机叠加层；不做 AI 构图。
2. **65:24 宽幅**：作为画幅选项之一（「宽幅 65:24」），预览/拍摄裁剪 WYSIWYG；不使用 XPAN/X2D 命名或机身设计。
3. **快门与显影仪式**：快门三级触感、可选合成快门声（默认关，WebAudio 生成，不用其音频）、结果页轻量显影过渡（尊重 reduced-motion）。
4. **复框与参数诚实性**：R4 的来源徽标、缺项「未记录」与一键补全；照片详情的加边框/复框入口（只装框不再调色）。
5. **预览分级、成片精确**：R2 的 WebGL 预览与 CPU 成片共用参数 + 色差对照测试；不照搬其 AGSL 代码。
- **不做**：AI 场景/色彩、云端上传、多帧 HDR/RAW/夜景/超分/100MP、9 模式、桌面小部件/图标包、机身拟物皮肤、无障碍叠 OEM 相机、悬浮窗/保活、自更新；不使用其任何素材/模板/配方名。
- **验收**：视觉与交互原创且不仿官方；开关/水平仪/画幅在真机可用；导出与预览一致；旧功能与设计基线不回退。

## 6. R6 · 参考 lumi400 的调色质感

**研究结论**：iOS「Lumi 400」（2026-12-24 上线，仅 iPhone，¥19.8/年，国区 4.9/238 评分）是单一色彩 + 5 轴拨盘（曝光/白平衡/高光/色调/肤色）+ 观片台/联系表的胶片暗房 App，官方称色彩由 Links 调校、模拟“负片→相纸”；口碑点是暖橙高光、深青蓝/棕阴影、偏青蓝、压沉绿、细颗粒、克制锐化、高光柔滚降与暖色高光泛光（halation），槽点是逆光高光、缺精确数值/裁剪、流畅度。**不复制**名称/图标/黑底琥珀片边/帧号/观片台 UI/介绍片与 Links 品牌；不宣称“测得胶片与相纸数据/1:1 还原”。

**方案（先 P0，后 P1）**
- **P0**：新增 2 枚原创外观——**余晖印相 / Ember Print**（暖橙高光 + 深青棕阴影 + 温和光晕）、**霜白 / Frostlight**（高调冷白 + 柔和肩部 + 粉肤色）；现有 12 枚保持兼容。**质感引擎**：① 高光滚降 shoulder（写入 LUT，零额外像素成本）；② 颗粒尺寸/色粒（扩展 grain：size 1–3、chroma 低强度、高光少颗粒）；③ 暗角柔化（椭圆/softness）；④ 暖色 halation/bloom（低分辨率亮部缓冲 + 可分离模糊 + 暖色加回；仅在参数 >0 时启用；预览/导出分档）。
- **P1**：调色台「质感」分组（光晕/颗粒大小等，默认 0）；余下 3 枚外观（茂林/灯下/潮线）视真机性能与反馈再做。
- **验收**：14 枚外观在直出/调色台/图库/边框/README 一致；新外观预览/成片/导出对照样片；旧 12 枚像素级不回退（基准对比）；halation 开启时真机导出耗时记录与阈值；0 报错；不出现 Lumi/胶片品牌名。
- **边界**：纯 CPU 近似，非物理胶片仿真；无 RAW/HEIF 重显影；`.cube` 仍为纯色彩（纹理不进 LUT）。

---

## 7. 实施节奏

- **每项独立完成**：实现 → 新增/更新测试 → Web 全量回归 → Android 模拟器与 Xiaomi 真机（若连接）→ 截图/记录 → 单独 commit → 安装 APK 供真机试用 → 简短汇报；不把六项混在一个大提交里。
- **顺序**：R2 → R3 → R4 → R1 → R6 → R5（可根据用户反馈调整；R6/R5 可交换）。
- **版本**：中间构建可使用同一 `0.5.0` 开发版本反复覆盖安装；六项全部验收后统一发 `v0.5.0`（含文档、截图、Release Notes、APK）。若某项范围过大，会先按本诊断的 P0 交付并明确 P1 后续。
- **每项验收后再开始下一项**，保留已完成工作与时间线记录（`tree-139f549b4b12b955`）。

## 8. 参考

- [motion-photo-feasibility.md](motion-photo-feasibility.md)（动态照片格式、WebView 链路、MediaRecorder、saveVideo、真机验证矩阵）
- [hassle-kam-cn-teardown.md](hassle-kam-cn-teardown.md)（Hassle-Kam-CN 拆解、许可与不照搬边界）
- [lumi400-look-study.md](lumi400-look-study.md)（Lumi 400 事实/推断、5 个原创外观与纹理引擎建议）
- 真机探测：`scripts/shots/`（本地诊断素材，不入库）；2026-12 v0.4.1 真机记录见 [QA §2.11](../QA.md#211-v041-真机验证2026-12-28)
