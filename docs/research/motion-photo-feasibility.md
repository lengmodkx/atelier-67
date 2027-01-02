# 动态照片 / 实况照片技术可行性（v0.5）

> **项目**：Atelier 67 · **核实日期**：2027-01-02（所有链接均为当日访问）
> **范围**：Web/PWA + Capacitor 8.7.2（Android 17 / API 37、WebView 159；对照 iOS 限制）。仅技术预研，不含业务实现。
> **证据标签**：`[已核实]` 官方规范/源码或本地可复现实验；`[推断]` 由公开资料与格式推理；`[待真机验证]` 需在 Xiaomi 2407FRK8EC（按型号为 Redmi K70 Ultra，第三方信息）等真机实测。
> **本地环境**：Windows；Node 22.20；ffmpeg 7.1.1；exiftool 13.72；Edge 159.0.4402.78（Chromium 159 桌面版，仅作 WebView 159 的 API 代理，不等于 Android WebView 结论；本机无 adb/真机）。
> **工程现状** `[已核实-源码]`：`android/variables.gradle` 为 targetSdk/compileSdk 36、minSdk 24；`AndroidManifest.xml` 仅声明 `CAMERA`（无 `RECORD_AUDIO`）；`CaptureScreen.tsx` 用 `<input type="file" accept="image/*">` 与 getUserMedia→canvas→CPU LUT 出 JPEG；`src/engine/cpu.ts`/`render.ts` 为 CPU ImageData 渲染，无 WebGL/MediaRecorder；`bridge.ts` 用 `Media.savePhoto` 存相册；`store/idb.ts` 已用 IndexedDB 存 Blob。

## 0. 结论速览

1. **格式没有新编码**：系统“动态照片”要么是单文件容器（Google/Android Motion Photo = 主图 + 追加 MP4 + XMP 目录），要么是配对文件（Apple Live Photo = 同 UUID 的静帧 + MOV）。读取靠 XMP/`ftyp`，不靠扩展名。
2. **导入识别可行且价值高**：识别 `GCamera:MotionPhoto`/`MicroVideoOffset`，再用“文件尾倒推、主图尾累计、`ftyp` 二进制扫描”三级候选定位视频；`[已核实-本地]` 生成的样例与真实 Xiaomi 17T、Samsung S24+ 样片均解析成功，提取的视频可播放。
3. **网页拿不到“保证原始”的动态照片**：Android 13+ 系统 Photo Picker 会拦截 `ACTION_GET_CONTENT`（Capacitor WebView 文件选择所用 Intent）并返回代理 URI；2026-12 在 Xiaomi 2407FRK8EC 上拿到数字文件名的合成副本，`[推断]` 是代理/转码后的派生文件、动态部分可能已丢失 → 只能按静帧处理。要拿原始字节需原生选择器（`ACTION_OPEN_DOCUMENT` 或 `ACTION_PICK_IMAGES`，不声明转码能力）+ `ContentResolver` 读取。
4. **App 内拍摄可行，但要新增实时渲染**：`[已核实-本地 Chromium 159]` `canvas.captureStream(30)` + `MediaRecorder` 可录 H.264/AAC 的 MP4，但产物是 fragmented MP4；Android WebView 159 的 H.264/AAC 支持与 HEVC 解码须真机实测。现有 LUT 是 CPU 离线渲染，2–3 秒视频需新增 WebGL2 LUT 路径，否则 720p30 跑不动。
5. **相册保存有现成 API**：`@capacitor-community/media@9.1.0` 存在 `saveVideo({path, albumIdentifier, fileName})`（Android/iOS，Web 不支持），Android 实现是复制到相册目录 + 媒体扫描广播；可与现有 `savePhoto` 分别保存静帧与 MP4。大视频建议走 Filesystem 缓存路径，少用 data URL。
6. **“真 Motion Photo”可写但不可承诺**：本地已验证“JPEG + XMP + 追加 MP4”能被 exiftool 13.72 识别、提取字节一致；但系统相册识别因厂商而异（小米三方合成需 HyperOS + 相册版本门槛、官方 SDK 需申请鉴权；vivo 要私有标签；OPPO 写旧 `MicroVideo` 反而不认），且我们录的是分片 MP4、Google Photos 无公开承诺。**v0.5 不把它作为默认能力，只保留隐藏实验开关。**
7. **iOS 不做 Live Photo**：配对要求 MakerApple 0x11 UUID + MOV 的 `com.apple.quicktime.content.identifier` 与 `still-image-time` 元数据轨，再经 PhotoKit 写入；WKWebView 无此能力。iOS 14.5+ 虽支持 MediaRecorder（MP4/H.264），v0.5 仍只做静帧/播放回退。
8. **推荐 v0.5 范围**：App 内“动态照片” = 既有静帧 + 2.5 秒带外观短视频（默认静音）；导入 Google/Samsung/Xiaomi 等动态照片并在 App 内播放/导出；不承诺系统 Live Photo。优先级见 §5。

## 1. 常见格式与平台现实

### 1.1 Google / Android Motion Photo 1.0

`[已核实]` 官方 [Motion Photo format 1.0](https://developer.android.com/media/platform/motion-photo-format) 定义：文件 = 主图（JPEG/HEIC/AVIF）+ 追加的视频；主图 XMP 同时含 Camera 元数据（`http://ns.google.com/photos/1.0/camera/`）和 Container 目录（`.../container/`、`.../container/item/`）。

- `GCamera:MotionPhoto="1"`、`MotionPhotoVersion="1"`、`MotionPhotoPresentationTimestampUs`（静帧对应视频帧，微秒；缺省读取器取视频中点；`-1`=未指定）。`Camera:MicroVideo*` 来自旧 MicroVideo V1，**本规范已删除、读取器必须忽略**，`MicroVideoOffset` 由 `Item:Length` 取代。
- `Container:Directory` 是有序 `Container:Item`：首项必须 `Semantic="Primary"`；唯一视频项 `Semantic="MotionPhoto"` 必须在文件末尾、之后不得有其它字节；**主图 `Length` 应为 0**（主图长度由解析 JPEG 得到），二级项必须给 `Length`；`Padding` 仅首项可带（JPEG 可选；HEIC/AVIF 必为 8）；Ultra HDR 主图还须在视频前加 `GainMap` 项。
- 写入者文件名应为 `...MP.jpg`（规范给出正则，否则读取器“可以忽略”）；`MotionPhoto="1"` 不是充分条件——编辑器常保留 XMP 却删掉视频，规范要求读取器必须确认视频存在。
- 视频容器至少一条主视频轨（AVC/HEVC/AV1），可选 16-bit AAC 音轨和 `mett` 元数据轨（`application/motionphoto-image-meta`）。

检测/提取顺序：① 在 JPEG APP1 找到 XMP 包，读 `MotionPhoto` 与目录，取 `MotionPhoto.Length`，`videoStart = size − Length`；② 校验 `videoStart` 处为 `ftyp`（长度不符时在附近重同步）；③ 旧格式读 `MicroVideoOffset`（距文件尾字节数）得 `size − offset`，同样需 `ftyp` 重同步；④ 无 XMP/目录异常（部分小米、Samsung S24 FE 的 SEF-only 文件）时，在 JPEG EOI 后扫描合法 `ftyp` box（`00 00 00 xx 'ftyp'` + 常见品牌），从 box 起点取到文件尾；⑤ 失败则按静帧处理。

`[第三方]` 真机样片显示“自相矛盾”很常见：[lucky0523/lossless-motionphoto-mux](https://github.com/lucky0523/lossless-motionphoto-mux) 的 README 实测 OPPO Find X9 Ultra 的 `MotionPhoto.Length` 少 131 字节（倒推落进 `moov` 内），vivo X300 Pro 只有倒推法可用，Samsung S24+ 把 `Padding` 挂在 `Primary` 而实际间隙在 GainMap 之后。该工具按“两种算法都校验、且写入纯 Google 标准元数据”处理，在 ColorOS / HyperOS / One UI 均被识别为动态照片（vivo 仍需额外 3 个 `VCamera:*` 私有属性）。→ **导入器必须多候选 + `ftyp` 校验，不能只信 XMP 长度。**

### 1.2 Samsung

- `[第三方]` One UI 5+ 仍是 Google 标准 XMP + 目录（Primary/GainMap/MotionPhoto），但额外带 Samsung SEF trailer：`MotionPhoto_Data`（主视频，前有 24 B SEF 头）、`MotionPhoto_AutoPlay`（短无音轨次视频）和末尾 `SEFH` 索引；S24+ 的 `MotionPhoto.Length` 把尾部 104 B 索引也计入——倒推得到 `ftyp` 起点、可正常播放，但提取结果不是“纯 MP4”，播放器通常容忍尾随字节（[exiftool 论坛 topic 15565](https://exiftool.org/forum/index.php?topic=15565.msg83606)、[immich #30654](https://github.com/immich-app/immich/issues/30654)、lucky0523 README）。
- `[第三方]` immich #30654（2026-08-08）记录 Samsung Galaxy S24 FE 的 `Container:Directory` 只有 `Primary`+`GainMap`、**没有 `MotionPhoto` 项**，视频只存在于 SEF `MotionPhoto_Data`，只依赖目录的提取器拿不到视频（`GCamera:MotionPhoto="1"` 仍在，MediaStore 也标成动态照片）→ 只能靠 `ftyp` 扫描兜底。
- 旧机（Galaxy S9）：`GCamera:MicroVideo="1"` + `MicroVideoOffset`，视频前同样有 24 B SEF 头（[commons PR #7337](https://github.com/commons-app/apps-android-commons/pull/7337)，2026-11-15）→ 以 `ftyp` 定位并跳过厂商头。
- `[第三方]` 纯标准格式的三方合成件在 Samsung Gallery 可识别（S24+ 实测），无需复刻 SEF。

### 1.3 Xiaomi / HyperOS

- `[已核实-官方]` [小米动态照片 SDK 文档](https://dev.mi.com/xiaomihyperos/documentation/detail?pId=2003)（更新 2026-11-24）：小米动态照片是“一个 Jpeg 文件和一个 MP4 文件合成的特殊结构文件”；提供 `isLivePhoto`（媒体库或文件头两种识别）、`decodeLivephoto`（拆出 JPEG/MP4，返回 `videoOffset`=视频相对图片数据尾部的偏移/字节数、`videoPresentationTimestampUs`）与 `muxLivephoto(jpeg, video, tsUs, out, insertMediaStore)`。`tsUs` 必传，传 0 不保证相册正常播放/编辑；**仅 HyperOS**（`ro.miui.ui.version.code ≥ 816`）识别三方合成，且相册 `com.miui.gallery` versionCode > 407621 才支持播放；SDK 需在开放平台申请审核后获取 Maven/AAR 账号（`com.xiaomi.camera:livephoto:1.0.3`，依赖 `com.adobe.xmp:xmpcore:5.1.3`）。→ 原生专用，Web 不可直接用。
- `[第三方+本地]` 小米新机（Xiaomi 17T 样片）是“最干净”的标准实现：`GCamera:MotionPhoto` + 目录（Primary/GainMap/MotionPhoto），单段 HEVC+AAC，`PresentationTimestampUs` 落在末帧（1,339,417 µs / 1,339,356 µs ≈ 100%）。
- `[第三方]` 也有机型把 MP4 直接追加进 JPEG 而**完全不写 XMP**（[Aves PR #2120](https://github.com/deckerst/aves/pull/2120)，2026-06-10）→ 需要 `ftyp` 扫描兜底。
- `[已核实-官方]` 小米文档用 `MediaStore.Images.Media.XMP LIKE '%MotionPhoto%'/'%MicroVideo%'` 查询动态照片；Android 17 起原生还可读 `MediaStore.Files.FileColumns.SPECIAL_FORMAT`（`SPECIAL_FORMAT_MOTION_PHOTO = 2`，API 37 / S Extensions 21）。

### 1.4 Apple Live Photo

`[已核实-架构；元数据细节为第三方复现]` Live Photo 是两项资源：静帧（JPEG/HEIC）与配对 MOV，共享同一 UUID 的 content identifier。静帧的 Apple MakerNote（`kCGImagePropertyMakerAppleDictionary` 的 key `"17"`，tag 0x11）写该 UUID；MOV 写 `com.apple.quicktime.content.identifier`，并带 `com.apple.quicktime.still-image-time` 定时元数据轨（标记静帧时间点）。写入用 PhotoKit 的 `PHAssetCreationRequest` 添加 `.photo` + `.pairedVideo` 资源，播放用 `PHLivePhoto`/`PHLivePhotoView`。第三方复现见 [flutter_photo_manager PR #1416](https://github.com/fluttercandies/flutter_photo_manager/pull/1416)（2026-07-08）与 [vid2live](https://github.com/coolkidddddd/vid2live)（2026-12-20）：缺配对元数据时资源会退化为普通照片/视频。

Web 限制：`<input type=file accept="image/*">` 只交付单个静帧（HEIC 常被转成 JPEG），拿不到配对 MOV；没有写入 Live Photo 的 Web API；Canvas 只能导出 JPEG/PNG/WebP，不能写 HEIC，也写不了 MakerApple 0x11 与 MOV 元数据轨。→ **v0.5 不做 iOS Live Photo**；将来若做，只能加原生 iOS 插件（AVAssetWriter + PhotoKit）。

`[已核实-源码/待真机]` Capacitor 8.7.2 的 iOS `WebViewDelegationHandler` 已实现 `webView(_:requestMediaCapturePermissionFor:...)`（受信来源 `.grant`）；`ios/App/App/Info.plist` 有 `NSCameraUsageDescription`、**没有 `NSMicrophoneUsageDescription`**，若开录音必须补。WKWebView 内 getUserMedia/MediaRecorder 的可用性仍需 iOS 真机验证。

### 1.5 本地验证结果（可复现，生成方法见附录 A）

| 样例 | 判别依据 | 视频起点 / 结论 |
|---|---|---|
| 生成的 `MotionPhoto_SampleMP.jpg`（40,085 B JPEG + 484,040 B MP4，XMP Primary Length=0 / MotionPhoto Length） | `xmp-motion-item-length` | 起点 40,085；提取 MP4 的 SHA-256 与原 `clip.mp4` 一致 |
| 人为把 `Item:Length` 改错 131 B 的 `MotionPhoto_WrongLengthMP.jpg` | XMP 倒推失败 → 累计/扫描兜底 | 仍定位 40,085，提取一致（验证 OPPO 类偏差可恢复） |
| `MotionPhoto_LegacyMP.jpg`（含 `MicroVideo*`） | `MicroVideoOffset` | 起点 40,240；注意新写入不建议带旧标签（§4） |
| `MotionPhoto_NoXmpMP.jpg`（无 XMP） | `ftyp` 扫描 | 起点 39,099，判为 `appended-video-no-xmp`（小米无 XMP 类） |
| `PlainStill.jpg` | 无 `ftyp` | `still-only`，回退静帧 |
| 真实 `Xiaomi_sample.jpg`（Xiaomi 17T，第三方样片） | `xmp-motion-item-length` | 5,236,323 B；JPEG 2,086,054；GainMap 519,891；视频起点 2,605,945；HEVC 1296×1728 + AAC 1.34 s |
| 真实 `Samsung_sample.jpg`（Galaxy S24+） | `xmp-motion-item-length` | 8,448,312 B；视频起点 4,366,005；提取 4,082,307 B（含 104 B SEF 尾），HEVC 1312×984 + AAC 3.08 s，ffprobe 可读 |

## 2. WebView 导入链路：实际能拿到什么

### 2.1 当前链路与平台行为

- `[已核实-源码]` `<input type=file accept="image/*">` → WebView `onShowFileChooser` → Capacitor `BridgeWebChromeClient.onShowFileChooser` 调用 `fileChooserParams.createIntent()`，多类型/扩展名时补 `EXTRA_MIME_TYPES`，结果用 `FileChooserParams.parseResult` 返回；没有设置 `EXTRA_ACCEPT_ORIGINAL_MEDIA_FORMAT` 或 `EXTRA_MEDIA_CAPABILITIES`。`capture="environment"` 时走 `ACTION_IMAGE_CAPTURE` 临时文件。
- `[已核实-公开 issue]` Android 13+ 对 image/video MIME 的 `ACTION_GET_CONTENT` 会由系统 Photo Picker 接管，返回 `content://media/picker/...` 代理 URI；其 `last_modified` 不一致会触发 Chromium `ERR_UPLOAD_FILE_CHANGED`（[GutenbergKit PR #415](https://github.com/wordpress-mobile/GutenbergKit/pull/415)，2026-04-09 改用 `ACTION_OPEN_DOCUMENT` 规避；[issue #447](https://github.com/wordpress-mobile/GutenbergKit/issues/447)）。Android 18 预览页也显示 GET_CONTENT 继续走 PhotoPicker，并收回转码媒体的原始格式/位置语义。
- `[已核实-官方]` Photo Picker 的 HDR 视频转码是 opt-in（`PickVisualMedia.MediaCapabilities`，默认不启用）；`[第三方分析，2026-12-23]` [Gracker/android-internals-wiki](https://github.com/Gracker/android-internals-wiki/blob/master/src/part5-app/ch24-io-network/04-mediastore-photo-picker-transcoding.md) 指出 MediaProvider 兼容转码（HEVC→AVC 等）在 MediaStore/SAF/分享等路径仍可能产生派生文件。**公开文档没有“选择动态照片会交付含内嵌视频的原始字节”的承诺。**
- `[实测/推断]` 2026-12 在 Xiaomi 2407FRK8EC 上 Photo Picker 返回数字文件名的“合成副本”，与代理 URI/转码/缓存副本的行为一致；若交付的是转码 JPEG，追加 MP4 已被剥离，或代理 URI 只能读到静帧。**未做字节级取证** → `[待真机验证]`。
- `[已核实-本地，桌面 Chromium 159]` 对 524,125 B 的 `MotionPhoto_SampleMP.jpg` 使用 `<input accept="image/*">`，页面拿到的 File 为完整 524,125 B，`GCamera:MotionPhoto="1"` 存在，`ftyp` 在 40,089，尾部 484,040 B。说明 **Web 层 File API/ArrayBuffer 能处理完整动态照片；瓶颈在原生选择器与交付层**。

### 2.2 建议的导入架构

1. **P0（无原生改动）**：保留现有 `<input>`，读到文件后先按 §1.5 探测；可提取则进入动态播放；否则按现有静帧导入，并提示“这张动态照片只拿到静帧”，不阻断。
2. **P1（小原生插件，拿原图字节）**：`ACTION_OPEN_DOCUMENT`（`CATEGORY_OPENABLE`、`image/*`）或 `ACTION_PICK_IMAGES`（不传 `EXTRA_MEDIA_CAPABILITIES`，避免转码）；`ContentResolver.openInputStream(uri)` 复制到 `cacheDir/import/<uuid>.jpg`，返回 `{path, name, size, mime}`；Android 17 可顺带查 `SPECIAL_FORMAT`。JS 侧用 `Filesystem.readFile` 或 Capacitor 本地服务器 `convertFileSrc(path)` 取 Blob 后走同一识别器。是否 `ACTION_OPEN_DOCUMENT` 就能拿到完整字节、`ACTION_PICK_IMAGES` 是否交付原始字节 → `[待真机验证]`。
3. 不建议依赖 `Media.getMedias()`（iOS only）或 `androidGalleryMode`（需 `READ_MEDIA_*` 权限）。

### 2.3 真机验证步骤（待做）

1. 用附录 A 重建 `MotionPhoto_SampleMP.jpg`、`MotionPhoto_LegacyMP.jpg`、`MotionPhoto_NoXmpMP.jpg`、`MotionPhoto_WrongLengthMP.jpg`、`PlainStill.jpg`、`MotionPhoto_RecorderMP.jpg`；再取真实样片（Xiaomi 17T、Samsung Galaxy S24+、Pixel、OPPO、vivo；lucky0523 仓库 `samples/` 有前两家与 OPPO/vivo）。
2. `adb push` 到 `/sdcard/Download/`（DocumentsUI 可见）；要让文件出现在 Photo Picker/MediaStore，放到 `/sdcard/Pictures/` 后触发媒体扫描（或重启/用系统相册打开一次）。
3. 对同一文件分别走三条路径：① 现有 WebView `<input accept="image/*">`；② 原生 `ACTION_OPEN_DOCUMENT`；③ 原生 `ACTION_PICK_IMAGES`。记录 `name`、`size`、SHA-256、`hasXmp`/`MotionPhoto`、`ftyp` 偏移、`Item:Length`、提取结果、`<video>` 可播性、首帧尺寸与时长。
4. 与源文件 SHA-256 对比：一致=原始字节；有 XMP 无 `ftyp`=仅静帧；尺寸/哈希不同=派生或转码副本。
5. 矩阵：Pixel/Samsung/Xiaomi/OPPO/vivo 原片（含 HEIC 动态照片）、系统相册编辑副本、微信/QQ 转发副本（通常已扁平化）、纯 JPEG、`accept` 变体（`image/*`、`image/jpeg`、`image/*,video/*`）、多选；另测 `<input>` 触发 `ERR_UPLOAD_FILE_CHANGED` 的可能（尤其后续若改为 fetch 上传）。

## 3. App 内拍摄、存储与导出

### 3.1 拍摄管线

建议：`getUserMedia({video:{facingMode:'environment', width:{ideal:1280}, height:{ideal:720}, frameRate:{ideal:30}}, audio:false})` → `<video>` → 每帧上传 WebGL2 纹理 → 33³ LUT（3D 纹理三线性采样）+ intensity + 颗粒（噪声纹理/哈希）+ 暗角 → `canvas.captureStream(30)` → `MediaRecorder`。静帧继续用现有 CPU `renderPhotoToBlob`（最高质量，复用图库/边框/编辑器），视频用 WebGL；**两套渲染必须做观感一致性验收**（同帧静帧与视频首/中帧的 ΔE/SSIM 或人工对照），否则会出现“静帧和动态外观不一致”。

- 时长取 2.5 s：按下快门即开始录制并截静帧（静帧=首帧），或录约 1 s 后截静帧；v0.5 取简单方案（快门→录 2.5 s，静帧取同一时刻），不做持续环形缓冲；到时停止并显示进度。
- 音频默认**静音**，不请求麦克风；显式开启才 `getUserMedia({audio:true})`。`[已核实-源码]` Android Capacitor 的 `BridgeWebChromeClient.onPermissionRequest` 对 `AUDIO_CAPTURE` 会运行时申请 `RECORD_AUDIO` + `MODIFY_AUDIO_SETTINGS`；**当前 Manifest 缺 `RECORD_AUDIO`，必须补**；拒绝权限时静音继续。iOS 需补 `NSMicrophoneUsageDescription`。
- 监听 `visibilitychange`/`pagehide`，后台立即停录并丢弃未完成片段，避免锁屏后继续占用摄像头/麦克风。

### 3.2 容器与编码：Chromium 159 本地实测

环境：Edge 159（桌面、headless），960×540，1.8 s，`canvas.captureStream(30)` + 振荡器音轨；每个候选用 MIME 显式声明。

| 请求 MIME | `isTypeSupported` | 实际 `recorder.mimeType` | 文件大小 | 结果/注意 |
|---|---|---|---|---|
| `video/mp4;codecs=avc1.42E01E,mp4a.40.2` | true | `avc1.42001f,mp4a.40.2` | 294,795 B | H.264 Baseline + AAC-LC 48 kHz 双声道；`<video>` 可播，时长 1.81 s；顶层 box 为 `ftyp/moov/moof/mdat/mfra`（**分片 MP4**） |
| `video/mp4;codecs=vp9,opus` | true | 同请求 | 242,232 B | MP4 内 VP9+Opus，可播；系统相册兼容性差 |
| `video/mp4;codecs=vp8,opus` | false | — | — | 不要作为 MP4 回退项 |
| `video/webm;codecs=vp9,opus` | true | 同请求 | 224,111 B | WebM VP9+Opus；本机 `<video>` 的 `loadedmetadata.duration` 为 null，进度 UI 需用已知时长兜底 |
| `video/webm`（无 codecs） | true | `video/webm;codecs=av01,opus` | 124,343 B | 实际默认 AV1，禁止裸写 |
| `video/webm;codecs=h264,opus` | true | `video/x-matroska;codecs=avc1,opus` | 349,256 B | **不是 WebM 而是 Matroska**，禁止裸写 |

`[已核实]` [Chrome 126 发布说明](https://developer.chrome.com/release-notes/126)（2024-06-11）起 MediaRecorder 支持 MP4 容器；Chromium 2025-11 的 [提交](https://chromium.googlesource.com/chromium/src/+/fe859e0c9f9e8388fe9ec15bc85eeed391880e46%5e%21/) 修复了 Android 上 H.264 MediaRecorder 的“可选视频类型”回归，说明 Android 上存在 H.264 录制路径但依赖版本/设备。

选择策略：`video/mp4;codecs=avc1.42E01E,mp4a.40.2`（或 video-only）→ `video/mp4;codecs=avc1.4D401F,mp4a.40.2` → `video/mp4;codecs=vp9,opus` → `video/webm;codecs=vp9,opus` → `video/webm;codecs=vp8,opus`；以 `MediaRecorder.isTypeSupported` 判断、以 `recorder.mimeType` 为最终值；全不支持则只拍静帧并提示。**Android WebView 159 必须真机跑同一张表。**

分片 MP4 的影响：`<video>` 可播；但若直接追加进 Motion Photo，系统相册解析器是否接受 `moof/mfra` 分片 `[待真机验证]`。若要做真导出，需先重封装为常规 MP4（原生 MediaMuxer/ffmpeg 或 ffmpeg.wasm，体积与成本另计）。

### 3.3 存储、播放与导出

- `[已核实-源码]` `store/idb.ts` 已用 IndexedDB 存 Blob，`useAppStore` 维护 `blobUrls`。动态素材可沿用：静帧沿用现有 `blobKey`/`previewKey`；视频新增 `motionKey`；元数据 `{durationSec, mime, codec, hasAudio, source:'capture'|'import', width, height, lookSnapshot?}`。删除时 `idbDel` 并 `revokeObjectURL`。体积可控：实测 1.8 s 720p 级 H.264 约 0.3 MB（2 Mbps）；导入的视频按原大小保存（样片 2.6–4.1 MB）。
- 播放：`<video src={objectUrl} muted={muted} loop={loop} playsinline preload="metadata">`；长按/按住播放；默认静音。导入的 HEVC 依赖 WebView 解码能力：`error`/无时长时回退静帧并提示“此设备无法播放动态部分”。WebM 无时长问题用 Blob 记录的时长兜底。
- 导出：首选 MP4（H.264/AAC），可原样导出录制文件；WebM 仅兜底；GIF/动态 WebP 需额外编码器（`canvas.toBlob('image/webp')` 只出静帧；GIF 需库/Worker，动态 WebP 需 libwebp 等）→ v0.5 不做，列 P2。

### 3.4 保存到系统相册：API 核查

- `[已核实-源码/类型定义]` `@capacitor-community/media@9.1.0` 的 `MediaPlugin` 提供 `saveVideo(options?: MediaSaveOptions): Promise<PhotoResponse>`；`MediaSaveOptions = { path, albumIdentifier?, fileName? }`；README 说明支持 web URL、base64 data URL、本地文件；Android 支持系统播放器能放的视频格式；**Web 不支持**。类型/文档位于 `node_modules/@capacitor-community/media/dist/esm/definitions.d.ts` 与 `README.md`。
- `[已核实-源码]` Android `MediaPlugin.saveVideo` → `_saveMedia`：`albumIdentifier` **必填且必须是已存在目录**（`getAlbums()`/`getAlbumsPath()` 得到，现有 `Atelier 67` 流程相同）；扩展名取自输入文件路径（data URL 时由 MIME 经 `MimeTypeMap` 映射，`video/mp4→mp4`）；复制到 `getExternalMediaDirs()[0]/<album>/<fileName><ext>`；返回 `{filePath}`；随后发 `ACTION_MEDIA_SCANNER_SCAN_FILE` 广播。非 galleryMode 时不需要存储权限。**没有直接写 MediaStore 的 API**。
- 推荐调用：视频 Blob → `Filesystem.writeFile({path:'exports/<name>.mp4', directory: Directory.Cache})` → `Media.getAlbums()` 找到/创建 `Atelier 67` → `Media.saveVideo({path: <缓存文件的实际路径或 file:// uri>, albumIdentifier, fileName})`；失败则回退 `Share.share({files:[uri]})`（沿用现有 `shareNativeBlob` 模式），再失败提示“仅保存在 App 图库”。插件对本地路径用 `new File(Uri.parse(inputPath).getPath())`；需真机确认 Filesystem 返回的是 `file://` 而非 `content://`；大视频不要走 data URL（桥传 Base64 约 +33% 内存）。`[待真机验证]`：媒体扫描广播在 HyperOS/Android 17 上是否及时入库，以及 `saveVideo` 保存的 MP4 能否被系统相册播放。
- 若现成 API 失准，再考虑最小原生插件：API 29+ 用 `MediaStore.Video.Media.EXTERNAL_CONTENT_URI` 插入（`DISPLAY_NAME`、`MIME_TYPE="video/mp4"`、`RELATIVE_PATH="Movies/Atelier 67"`、`IS_PENDING=1`）→ `openOutputStream` 复制 → `IS_PENDING=0`；minSdk 24 的旧机沿用现有相册目录法。仅作为兜底，不在 v0.5 默认引入。

### 3.5 iOS WKWebView

`[已核实]` [caniuse](https://caniuse.com/mediarecorder) 显示 Safari on iOS 14.5+ 支持 MediaRecorder；但 v0.5 不承诺 iOS 动态拍摄：能力检测失败或非 Android 时隐藏入口/只保存静帧。若后续启用，必须补 `NSMicrophoneUsageDescription`、验证 WKWebView 内 getUserMedia/MediaRecorder、后台与权限行为；WebM 不录制，MP4/H.264 是唯一现实选择。

## 4. 真 Motion Photo / Live Photo 的生成边界

- **纯 Web 写入 Motion Photo 1.0 在字节层成立**：本地 generator 在 JPEG SOI 后插入 XMP APP1（`GCamera:MotionPhoto=1`、`Version=1`、`PresentationTimestampUs`，`Container:Directory` 含 `Primary` Length=0 Padding=0 与 `MotionPhoto` Length=MP4 长度），再追加 MP4。`[已核实-本地]` exiftool 13.72 读出 `XMP-GCamera MotionPhoto=1` 与 `XMP-GContainer DirectoryItemMime/Semantic/Length`（`image/jpeg, video/mp4` / `Primary, MotionPhoto` / `0, 484040`）；提取视频 SHA-256 与原 MP4 一致（`5EAD…B1EB`）。文件名用 `...MP.jpg` 以满足规范建议。
- **格式坑（第三方实测）**：[lucky0523 README](https://github.com/lucky0523/lossless-motionphoto-mux) 给出三条要点：XMP 命名空间布局要照真机风格（`xmlns:rdf` 放在 `rdf:RDF`、其余放在 `rdf:Description`，前缀用 `GCamera`/`Container`/`Item`），否则小米等相册的简易解析器会认不出；**不要写已废弃的 `MicroVideo*`**（ColorOS 会据此走旧分支，反而不认标准目录）；给 `Primary` 写非零 `Padding` 时注意 exiftool ≤13.50 的解析 bug。我们生成的样例只在 Primary 写 `Padding="0"`，exiftool 13.72 正常。
- **系统识别现实**：`[第三方]` 纯 Google 标准（不加厂商私有层）在 OPPO Find X9 Ultra / Xiaomi 17T / Samsung Galaxy S24+ 相册被识别（2026-08 四家样片实测）；vivo X300 Pro 必须同时写 3 个 `VCamera:*` 属性。`[已核实-官方]` 小米：三方合成仅 HyperOS（`ro.miui.ui.version.code≥816`）且相册 versionCode>407621 才可能正常播放/编辑，`videoPresentationTimestampUs` 必须正确，官方 SDK 还需申请。`[未核实]` Google Photos 对第三方写入文件的识别没有官方说明。
- **我们的额外缺口**：① MediaRecorder 产出分片 MP4，若直接写入需验证或先重封装；② 静帧对应视频帧的时间戳要对齐（静帧=首帧则 `tsUs=0`，取中帧则按实际中点），否则相册起播会跳变。
- **结论与诚实边界**：v0.5 的“动态照片”是 **App 语义的动态照片**（静帧 + 短视频，可分别保存/播放/分享/导出），不是系统 Live Photo。**“导出真 Motion Photo（Beta）”仅在 Pixel/Samsung/Xiaomi/Google Photos 真机矩阵通过后作为隐藏开关放行**，且只支持 JPEG + H.264/AAC 常规 MP4；不写 SEF/VCamera 等厂商私有层，不承诺系统相册显示“动态”角标。
- **原生替代路径（未来，不在 v0.5）**：Android 17 + CameraX/MediaStore 原生实现（第三方 [CameraView PR #105](https://github.com/Xlythe/CameraView/pull/105) 于 2026-11-29 在 API 37 上实现 CameraX 动态照片拍摄）、小米官方 SDK、iOS PhotoKit + AVAssetWriter；都在 WebView 之外。

## 5. v0.5 推荐范围与验收标准

**推荐方案（明确）**：**以“App 内动态照片 = 静帧 + 2.5 秒带外观短视频”为主，以“导入 Google/Samsung/Xiaomi 等 Motion Photo 并在 App 内播放/导出”为辅**；不把“系统可识别的真 Motion Photo”或“iOS Live Photo”放进 v0.5 承诺。这是复杂度最低、价值最高、风险可控的组合。

| 优先级 | 范围 | 复杂度 | 主要风险 | 验收标准 |
|---|---|---|---|---|
| P0-a | 导入识别与播放：Google MP 1.0、旧 `MicroVideo`、无 XMP `ftyp` 扫描；JPEG 动态照片；HEIC/AVIF 动态照片与 Apple Live Photo 仅回退静帧 | 中 | 选择器不给原字节；HEVC 不能解码；大文件内存；代理 URI | 真机矩阵：Xiaomi/Samsung/Pixel 原片可识别并可播放；≤25 MB 单文件解析 <300 ms（中端机）；无视频/解码失败时提示一次后按静帧导入；离线不崩溃；留存 SHA/长度/`ftyp` 记录 |
| P0-b | 拍摄 2.5 s 动静：静帧=现有烘焙 JPEG；视频=WebGL LUT 实时烘焙；进 App 图库；长按播放/取静帧/分享/存相册 | 中高 | 缺 WebGL 路径；H.264/AAC 支持；分片 MP4；帧率与发热；静帧/视频观感不一致 | 720p30 或 1080p30；实际时长 2.2–2.8 s；按 §3.2 策略自动选 MIME；连续 5 次拍摄内存不持续增长；静帧与视频帧 ΔE/SSIM 达阈值或人工验收；不支持时回退只拍静帧并有提示 |
| P1 | 静音/有声切换、循环播放、半边/半幅呈现、保存相册（`saveVideo`）、分享、取静帧 | 低中 | 麦克风权限与隐私；媒体扫描入库时延；半幅裁切与封面比例 | 默认静音；开启才请求麦克风，拒绝后仍可拍；相册中可见且可播；分享成功；取静帧得到烘焙 JPEG |
| P2 | 真 Motion Photo 导出（Beta）、GIF/动态 WebP、预录（快门前后）、iOS 原生 Live Photo | 高 | 厂商识别差异；fMP4 重封装；原生插件成本 | 未经真机矩阵不默认开放；GIF/WebP 与预录不进 v0.5 |

**明确不做（v0.5）**：系统 Live Photo（Android 原生 CameraX/小米 SDK、iOS PhotoKit）、Google Photos 兼容承诺、HEIC/AVIF 动态照片写入、HEIC 解码/转码、GIF/WebP 导出、视频修剪/再编辑、预录环形缓冲、iOS 动态拍摄承诺。

**性能与真机测试要点**：先 720p30、1080p30 可选；录制时渲染帧率 ≥28 fps；测 5 次连续拍摄、后台/锁屏/来电中断、旋转、低存储、麦克风拒绝、录制中关闭页面；导入后测列表滚动与长按播放；Xiaomi 2407FRK8EC（HyperOS、WebView 159）为首要真机，补 Pixel/Samsung；所有结论以真机日志（MIME 矩阵、SHA、`ftyp`、帧率、时长）为准。

## 6. 主要风险与未决问题

1. **Photo Picker 是否交付原始字节（最大产品风险）**：目前只有 2026-12 的“合成副本”观察；缓解为原生选择器插件 + 静帧回退 + §2.3 实测。
2. **HEVC 动态视频在 Android WebView 159 的可播性**：Pixel/Samsung/Xiaomi 样片多为 HEVC；不支持则只能在 App 内回退静帧（v0.5 不做转码）。
3. **实时 LUT 视频烘焙的性能与观感一致性**：WebGL2 + 720p 上限 + 与 CPU 静帧做色彩一致性验收。
4. **MediaRecorder 在 Android WebView 的 MIME 支持与 fMP4 生态**：MIME 探测 + 多级回退 + 真机矩阵；真 Motion Photo 导出延后。
5. **相册保存/媒体扫描在 OEM 上的可靠性**：`saveVideo` + Share 回退；必要时再写原生 MediaStore 插件。
6. **iOS**：无 Web Live Photo、缺麦克风 usage、WKWebView 差异 → 排除出 v0.5 承诺。
7. **厂商碎片化**：OPPO/Xiaomi/Samsung/vivo/Google Photos 各有一套隐式要求，写入侧不可轻诺。

**未决**：Android 17 是否对 Photo Picker 交付动态照片原始字节有新增保证（本轮未检索到）；`ACTION_PICK_IMAGES` 在 HyperOS 上是否返回原始字节；WebView 159 的 HEVC 解码与 H.264/AAC 录制支持；`Media.saveVideo` 在 HyperOS 的入库时延。

## 7. 参考来源（核实日期均为 2027-01-02）

1. Android Developers：[Motion Photo format 1.0](https://developer.android.com/media/platform/motion-photo-format)。
2. Android Developers：[About the photo picker](https://developer.android.com/training/data-storage/shared/photo-picker)（页面更新 2026-12-24）与 [Integrate the standard photo picker](https://developer.android.com/training/data-storage/shared/photo-picker/standard)（HDR 视频转码为 opt-in）。
3. Android Developers：[MediaStore.Files.FileColumns](https://developer.android.com/reference/android/provider/MediaStore.Files.FileColumns)（`SPECIAL_FORMAT_MOTION_PHOTO`，API 37 / S Extensions 21）；[MediaStore.EXTRA_ACCEPT_ORIGINAL_MEDIA_FORMAT](https://developer.android.com/reference/android/provider/MediaStore#EXTRA_ACCEPT_ORIGINAL_MEDIA_FORMAT)。
4. Android Developers：[Android 17 release notes](https://developer.android.com/about/versions/17/release-notes)、[Android 17 is here](https://android-developers.googleblog.com/2026/06/Android-17.html)（2026-06-16，API 37）。
5. 小米澎湃 OS 开发者平台：[动态照片 SDK 客户端接入指南](https://dev.mi.com/xiaomihyperos/documentation/detail?pId=2003)（更新 2026-11-24）。
6. ExifTool：[TagNames](https://exiftool.org/TagNames.pdf)（XMP-GCamera / XMP-GContainer）；[issue #254](https://github.com/exiftool/exiftool/issues/254)（Samsung GCamera XMP，2024-04-17）；[forum topic 15565](https://exiftool.org/forum/index.php?topic=15565.msg83606)（Samsung 目录/Padding 差异，2026-03-19）。
7. lucky0523：[lossless-motionphoto-mux](https://github.com/lucky0523/lossless-motionphoto-mux)（四家真机样片、单变量实测与坑位；README 更新约 2026-08-05）。
8. Aves：[PR #2120](https://github.com/deckerst/aves/pull/2120)（小米无 XMP 动态照片，2026-06-10）；immich：[issue #30654](https://github.com/immich-app/immich/issues/30654)（Samsung S24 FE 无 MotionPhoto 目录项，2026-08-08）；commons-app：[PR #7337](https://github.com/commons-app/apps-android-commons/pull/7337)（Galaxy S9 MicroVideo + Samsung 头，2026-11-15）、[issue #7335](https://github.com/commons-app/apps-android-commons/issues/7335)（2026-11-14）。
9. GutenbergKit：[PR #415](https://github.com/wordpress-mobile/GutenbergKit/pull/415)（2026-04-09，`ACTION_GET_CONTENT`→Photo Picker 代理 URI 与 `ERR_UPLOAD_FILE_CHANGED`）、[issue #447](https://github.com/wordpress-mobile/GutenbergKit/issues/447)；Chrome bug [40123366](https://issues.chromium.org/issues/40123366)。
10. Gracker：[MediaStore、Photo Picker 与媒体转码](https://github.com/Gracker/android-internals-wiki/blob/master/src/part5-app/ch24-io-network/04-mediastore-photo-picker-transcoding.md)（2026-12-23 版；Android 17 转码说明）。
11. Chrome for Developers：[Chrome 126 release notes](https://developer.chrome.com/release-notes/126)（2024-06-11，MediaRecorder MP4）；Chromium [commit](https://chromium.googlesource.com/chromium/src/+/fe859e0c9f9e8388fe9ec15bc85eeed391880e46%5e%21/)（2025-11-10，Android H.264 MediaRecorder 回归修复）。
12. caniuse：[MediaRecorder API](https://caniuse.com/mediarecorder)（Safari on iOS 14.5+）。
13. Apple：[WKUIDelegate `webView(_:requestMediaCapturePermissionFor:...)`](https://developer.apple.com/documentation/webkit/wkuidelegate/webview(_:requestmediacapturepermissionfor:initiatedbyframe:type:decisionhandler:))；[PHLivePhoto](https://developer.apple.com/documentation/photokit/phlivephoto)；[PHAssetCreationRequest](https://developer.apple.com/documentation/photokit/phassetcreationrequest)。
14. flutter_photo_manager：[PR #1416](https://github.com/fluttercandies/flutter_photo_manager/pull/1416)（Live Photo 配对元数据，2026-07-08）；[vid2live](https://github.com/coolkidddddd/vid2live)（2026-12-20）。
15. 本地源码：`node_modules/@capacitor-community/media@9.1.0`（`README.md`、`dist/esm/definitions.d.ts`、`android/.../MediaPlugin.java`）；`node_modules/@capacitor/android@8.7.2`（`BridgeWebChromeClient.java`）；`node_modules/@capacitor/ios@8.7.2`（`WebViewDelegationHandler.swift`）；本仓库 `src/engine/cpu.ts`、`render.ts`、`src/screens/CaptureScreen.tsx`、`src/native/bridge.ts`、`src/store/idb.ts`、`android/variables.gradle`、`android/app/src/main/AndroidManifest.xml`。
16. 型号信息：Xiaomi 2407FRK8EC = Redmi K70 Ultra（第三方，如 [fonearena](https://www.fonearena.com/blog/428024/redmi-k70-ultra-benchmark-leak.html)、[搜狐/GSMChina](https://www.sohu.com/a/762417209_99900743)，2024-03/07）。

## 附录 A：最小 Motion Photo 生成与验证（可复现）

本次研究在 `scripts/research-tmp-motion/` 生成并校验下列文件（按任务范围已在收尾时清理，可按下面步骤重建）：

- `MotionPhoto_SampleMP.jpg`（Google Motion Photo 1.0；JPEG 40,085 B + MP4 484,040 B，总 524,125 B）
- `MotionPhoto_LegacyMP.jpg`（额外写 `MicroVideo*`，仅供旧读取器测试）
- `MotionPhoto_NoXmpMP.jpg`（无 XMP、仅追加 MP4，模拟无 XMP 的小米类文件）
- `MotionPhoto_WrongLengthMP.jpg`（把 `MotionPhoto.Length` 故意改小 131 B，模拟 OPPO 类偏差）
- `MotionPhoto_RecorderMP.jpg`（用 Chromium 159 录制的分片 MP4 合成）
- `PlainStill.jpg`（纯静帧）；真实样片 `samples/Xiaomi_sample.jpg`、`samples/Samsung_sample.jpg`（取自 lucky0523 仓库）

重建步骤（Windows、已装 ffmpeg/Node 22）：

```powershell
$d = 'scripts/research-tmp-motion'
New-Item -ItemType Directory -Force -Path $d | Out-Null
# 1) 2.4 s、960x540、H.264 High + AAC 的 MP4（faststart），再抽中点帧作静帧
ffmpeg -y -f lavfi -i "testsrc2=size=960x540:rate=30:duration=2.4" -f lavfi -i "sine=frequency=440:duration=2.4" `
  -c:v libx264 -pix_fmt yuv420p -profile:v high -preset veryfast -b:v 1500k -c:a aac -b:a 96k -shortest -movflags +faststart "$d/clip.mp4"
ffmpeg -y -ss 1.2 -i "$d/clip.mp4" -frames:v 1 -q:v 2 "$d/still.jpg"
# 2) 注入 XMP 并追加 MP4（脚本见下）
node "$d/make-motion-photo.mjs" "$d/still.jpg" "$d/clip.mp4" "$d/MotionPhoto_SampleMP.jpg" --ts-us 1200000
node "$d/make-motion-photo.mjs" "$d/still.jpg" "$d/clip.mp4" "$d/MotionPhoto_LegacyMP.jpg" --legacy --ts-us 1200000
node "$d/make-motion-photo.mjs" "$d/still.jpg" "$d/clip.mp4" "$d/MotionPhoto_NoXmpMP.jpg" --plain
```

`make-motion-photo.mjs`（最小实现；`--legacy` 仅用于测试旧读取器，正式写入不要带）：

```js
import { readFileSync, writeFileSync } from 'node:fs';
const [still, clip, out, ...flags] = process.argv.slice(2);
const tsUs = Number(flags[flags.indexOf('--ts-us') + 1] || 0);
const legacy = flags.includes('--legacy');
const plain = flags.includes('--plain');
let jpeg = readFileSync(still);
const mp4 = readFileSync(clip);
if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error('still is not JPEG');
if (mp4.length < 12 || mp4.readUInt32BE(4) !== 0x66747970) throw new Error('clip must start with ftyp');

// 1) 截到 JPEG EOI（SOS 之后第一个 FF D9）
let sos = -1, pos = 2;
while (pos + 4 <= jpeg.length) {
  if (jpeg[pos] !== 0xff) break;
  if (jpeg[pos + 1] === 0xda) { sos = pos; break; }
  pos += 2 + jpeg.readUInt16BE(pos + 2);
}
if (sos < 0) throw new Error('JPEG SOS not found');
const eoi = jpeg.indexOf(Buffer.from([0xff, 0xd9]), sos + 4);
if (eoi < 0) throw new Error('JPEG EOI not found');
jpeg = jpeg.subarray(0, eoi + 2);

// 2) 去除旧 XMP APP1 段，保留其它段
const XMP_NS = Buffer.from('http://ns.adobe.com/xap/1.0/\0', 'latin1');
const parts = [jpeg.subarray(0, 2)];
for (pos = 2; pos < sos;) {
  const len = jpeg.readUInt16BE(pos + 2);
  const seg = jpeg.subarray(pos, pos + 2 + len);
  const isXmp = jpeg[pos + 1] === 0xe1 && seg.subarray(4, 4 + XMP_NS.length).equals(XMP_NS);
  if (!isXmp) parts.push(seg);
  pos += 2 + len;
}
parts.push(jpeg.subarray(sos));
jpeg = Buffer.concat(parts);
if (plain) {
  writeFileSync(out, Buffer.concat([jpeg, mp4]));
  process.exit(0);
}

// 3) XMP：Primary Length=0，MotionPhoto Length=MP4 字节数（视频项在文件末尾）
const xmp = `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:GCamera="http://ns.google.com/photos/1.0/camera/"
    xmlns:Container="http://ns.google.com/photos/1.0/container/"
    xmlns:Item="http://ns.google.com/photos/1.0/container/item/"
    GCamera:MotionPhoto="1"
    GCamera:MotionPhotoVersion="1"
    GCamera:MotionPhotoPresentationTimestampUs="${tsUs}"${legacy ? `
    GCamera:MicroVideo="1" GCamera:MicroVideoVersion="1"
    GCamera:MicroVideoOffset="${mp4.length}" GCamera:MicroVideoPresentationTimestampUs="${tsUs}"` : ''}>
   <Container:Directory>
    <rdf:Seq>
     <rdf:li rdf:parseType="Resource">
      <Container:Item Item:Mime="image/jpeg" Item:Semantic="Primary" Item:Length="0" Item:Padding="0"/>
     </rdf:li>
     <rdf:li rdf:parseType="Resource">
      <Container:Item Item:Mime="video/mp4" Item:Semantic="MotionPhoto" Item:Length="${mp4.length}"/>
     </rdf:li>
    </rdf:Seq>
   </Container:Directory>
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

// 4) APP1（FF E1 + 长度 + 命名空间 + XMP）插在 SOI 后，再追加 MP4
const payload = Buffer.concat([XMP_NS, Buffer.from(xmp, 'utf8')]);
const app1 = Buffer.alloc(4);
app1[0] = 0xff; app1[1] = 0xe1; app1.writeUInt16BE(payload.length + 2, 2);
writeFileSync(out, Buffer.concat([jpeg.subarray(0, 2), app1, payload, jpeg.subarray(2), mp4]));
```

验证命令与结果（本机）：

```powershell
ffprobe -v error -show_entries "format=duration,size:stream=codec_name,codec_type,width,height" -of json extracted.mp4
exiftool -G1 -a -s -MotionPhoto -MicroVideo -ContainerDirectory -DirectoryItem* MotionPhoto_SampleMP.jpg
# => [XMP-GCamera] MotionPhoto: 1
#    [XMP-GContainer] DirectoryItemMime: image/jpeg, video/mp4
#    [XMP-GContainer] DirectoryItemSemantic: Primary, MotionPhoto
#    [XMP-GContainer] DirectoryItemLength: 0, 484040
```

提取算法（本次解析器实现，供导入器参考）：① 解析 JPEG 段找到 SOS/EOI，读 APP1 XMP 的 `Container:Item`；② 候选顺序 = `size − MotionPhoto.Length`（有则先）、`size − MicroVideoOffset`、`jpegEnd + Primary.Padding + Σ(前序二级项 Length+Padding)`、JPEG EOI 后扫描 `ftyp`；③ 选第一个在起点校验到 `ftyp` 的候选（否则在 0–256 B 内向前重同步，跳过 SEF 等厂商头）；④ 视频 = `[videoStart, EOF)`；⑤ 提取后校验容器含至少一条视频轨（真机可直接尝试 `<video>` 播放），否则回退静帧；⑥ 保留 `detectedBy` 与 `verdict`（`motion-photo` / `appended-video-no-xmp` / `still-only`）供埋点与诊断。
