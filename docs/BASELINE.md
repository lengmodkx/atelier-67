# Atelier 67 · 制作基线（v0.3.0 “Sony 全系 · 创意外观 · 相机参数边框”）

> **状态**：已确认方向（2026-12-28 用户调整；v0.3.0 已实现）｜ **基线**：tag `v0.3.0`（含 Android 16 模拟器 21 项 E2E；`git log` 为准）｜ **对应设计规范**：[DESIGN.md](../DESIGN.md)  
> **一句话**：后续功能、内容与视觉迭代沿用 v0.3 的设计语言、5-Tab 信息架构、边框工作室与「按机型分层」的真实/演示边界；改动范围按本文 §2 执行。

---

## 1. 本基线包含什么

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

**不在基线内 / 仍未完成**：真实手机 / 相机实机验收（Android 仅模拟器；iOS 未编译）、全系无线直连（需 Command 授权 + 原生插件 + 实机）、固件远程写入（已明确移出产品）、账号 / 云 / 支付 / 创作者市场、HEIC / ARW、低端机性能、读屏全量、正式隐私政策与商标注册。详见 [ROADMAP](ROADMAP.md)、[QA §4](QA.md#4-未覆盖--待实机验证)。

---

## 2. 变更控制

### 可直接做（不需要重新确认方向；按 DESIGN.md 与 Pre-Flight 自检）

- 修 bug、空态 / 错误 / 边界文案、性能与无障碍修复。
- 在既有模式内新增内容：新创意外观 / LUT 包 / 边框模板（原创命名与版式）/ 新机型条目（须更新能力字段与来源）/ 新指南 / 新样片（更新授权台账）。
- 文案微调、把演示数据写得更诚实、补测试 / CI / 构建脚本。
- 提升可读性到既定目标（如正文 14–15px、减少 9–10px 元数据），不改变版式家族与颜色语义。
- 边框工作室内的新模板或控件，只要沿用「暗房预览台 + 暖纸控件 + 原创无品牌 Logo」语法。

### 需先评审 / 更新 DESIGN.md / BASELINE

- 新增页面、改变 5-Tab 结构、改变边框工作室入口或主视觉构图。
- 新增字体族 / 新强调色 / 3D / 玻璃 / 全站 dashboard 化。
- 改变 CTA 语义、重新引入图面多标签 / 满屏胶囊。
- **重新引入任何固件升级入口、刷机引导或远程写入承诺**。
- **改变真实 / 演示边界**：宣称“全系无线直连”、展示未验证机型为“已连接”、把演示 EXIF 当真实、要求用户关闭访问认证、写票机内 Look / 存储。
- 商业 / 合规（价格、Pro 权益、Sony 授权表述、隐私数据流）与第三方品牌素材使用。
- 更改项目许可 / No Claude 条款、新增开源许可。

> 评审方式：先在 [DESIGN.md](../DESIGN.md) 写清理由与影响面并跑 Pre-Flight；涉及流程的补 [QA.md](QA.md) 用例与 390 / 1440 截图；涉及机型 / 连接 / 法务的同步 [FEASIBILITY](FEASIBILITY.md)、[ROADMAP](ROADMAP.md)、[LEGAL](LEGAL.md)、[sony-multicamera-connectivity.md](research/sony-multicamera-connectivity.md)。**不要把演示写成真实；不要把未验证的机型写成“已连接”；不要承诺全系直连。**

---

## 3. 按这个版本推进的路线

### 现在就可以（不等 Sony 授权）

1. **Android 真机复核 + iOS 构建**：在 Android 7+ 真机安装 `release/Atelier67-v0.3.0-debug.apk`，重点核对边框 Canvas 导出、相册 / 分享、OEM 相册、IME、手势返回、WebView ≥140、性能；iOS 在 macOS + Xcode 构建并走 TestFlight。
2. **官方接力体验**：注册系统分享目标（Android share intent / iOS Share Extension）接住 CA 的「共享」；补 CA 2M / 原始设置、`CA_IMAGES`、IEM 的引导与检测；读卡器导入引导。
3. **边框工作室 1.1**：批量套用 / 单张覆盖参数、模板分享码、本地 Logo、原图像素导出、裁剪 / 画幅、更多原创模板（黑场字幕 / 取景器）、模板缩略图。
4. **内容与可读性**：正文提到 14px、长说明折叠；补「机内直出 vs App 外观」对照；扩充创意外观 / LUT；品牌情绪板与商店截图。
5. **PWA 发布**：`dist/` 部署到 HTTPS 静态托管，验证安装、离线与更新；作为不依赖商店的试用通道。

### 需要外部条件

1. **P1 全系读片**：企业主体经 Sony 中国工具包申请 **Camera Remote Command**，范围限定「只读照片导入」；先做 Android α6700 的 PTP/IP + SSH 实验性内测（主机指纹校验、凭据安全存储、不关闭认证），再评估 α7R V / α7 V / ZV-E10；iOS 单独 PoC。**未授权 / 未实机前不发布未授权直连，不宣称全系。**
2. **P2 机内能力**：Creative Look 写入、BLE 自动重连、遥控等仅在 Sony 书面确认 + 实机验证后评估；固件更新不做。
3. **商业化**：IAP / 订阅、创作者协议、分成与审核、隐私政策 / ICP / 软著、商标检索与注册（备选 Atelier 670 / 暗房 67）。

### 明确不做

- App 内固件升级、刷机、打包 / 分发 Sony 固件、引导 PowerBox 或非官方插件、写相机内部存储。
- 承诺全系 App 内直连、BLE 传照片、照片机内 LUT、边充边拍。
- 使用 Sony / Leica / Hasselblad 等品牌 Logo 或机身素材做边框；复制 GearFrame / 光影边框的界面、模板或素材。
- 用演示 EXIF 冒充真实拍摄；自动读取 GPS；把未验证机型显示为“已连接”。

**Android 模拟器复跑（本机已建 AVD）**：

```powershell
# 1) 启动 AVD（Pixel 7 / Android 16 / API 36 / Google APIs；无窗口）
& "D:\develop\android-sdk\emulator\emulator.exe" -avd atelier67_api36 -no-window -no-audio -no-boot-anim -gpu swiftshader_indirect -no-snapshot -memory 4096 -cores 6
# 2) 另一终端：清数据 → 安装 v0.3.0 → 启动 → raw-CDP 21 项 E2E
powershell -ExecutionPolicy Bypass -File scripts/run-android-test.ps1
```

证据：`docs/screenshots/android/`（24 个文件，含原生边框工作室、边框导出成片 `20-frame-export-file.jpg`、机型选择器、α7 V、真机边界）；Web 36 张在 `docs/screenshots/`。历史基线：`v0.2.1/`、`android-v0.2.1/`、`v0.1/`。

---

## 4. 下一次交付的 Definition of Done（建议）

- [ ] Android 真机（≥1 台）+ iOS 真机（≥1 台，含刘海 / 灵动岛）完成 [QA §6](QA.md#6-发布前必须完成的验收门) 核心路径：本地导入、创意外观、边框导出、相册 / 分享、权限拒绝、安全区、返回键。
- [ ] 边框工作室在真机 Canvas 导出耗时 / 内存 / 字体加载通过；6 款模板与自定义预设可复现。
- [ ] 任何直连相关文案经 [FEASIBILITY](FEASIBILITY.md) / [全系研究](research/sony-multicamera-connectivity.md) / [LEGAL](LEGAL.md) 复核；演示与真实在 UI、数据、文档三处一致；**无固件入口**回归检查。
- [ ] `typecheck` / `build` / 13 个 Web 测试 / Android 21 项 E2E / PWA 离线 / 新截图通过；新增改动同步 DESIGN.md（若涉及）与 QA。
- [ ] 如启动 P1：完成企业申请留资与 `SonyLink` 接口 / Mock；α6700 Android 内测包与主机指纹 / 凭据方案评审；未获授权前不进入 Beta。

---

**基线确认**：2026-12-27 确认 v0.2 Cover Story 设计基线；**2026-12-28 按用户方向调整升级为 v0.3.0**（移除固件、Sony 全系、创意外观、边框工作室）。后续迭代以本文件与 [DESIGN.md](../DESIGN.md) 为准。
