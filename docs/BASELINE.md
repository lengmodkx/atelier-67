# Atelier 67 · 制作基线（v0.2.1 “Cover Story”）

> **状态**：已确认（2026-12-27）｜ **基线**：tag `v0.2.1`（含 Android 模拟器验收；`git log` 为准）｜ **对应设计规范**：[DESIGN.md](../DESIGN.md)  
> **一句话**：后续功能与内容迭代沿用 v0.2 的设计语言、信息架构与真实/演示边界；改动范围按本文 §2 的「自由 / 需评审」执行。

---

## 1. 本基线包含什么

| 层 | 基线内容 | 证据 |
| --- | --- | --- |
| 品牌与语气 | Atelier 67（A67 / 67 印记）；「一台 α6700，一间随身暗房」；诚实、具体、克制；不刷机、不装插件、不写内部存储 | [DESIGN.md](../DESIGN.md)、[LEGAL.md](LEGAL.md) |
| 视觉系统 | 暗房黑 + 暖纸印样；重宋 Poster / Editorial 数字 / UI / Mono 元数据；行动红 `#C93D20` + 安全灯橙 `#F2542D`；10–11px 圆角主按钮、6px 方标签、下划线 Tabs、无图面角标、照片优先 | [DESIGN.md](../DESIGN.md)、[redesign.css](../src/styles/redesign.css) |
| 桌面 Showcase | Cover Story：大幅引擎渲染封面 + 6 格胶片条切封面 + 真实可点的 App + 5 章节顶栏 + 可读边界 colophon | [Showcase.tsx](../src/components/Showcase.tsx)、`docs/screenshots/25-desktop-showcase.png`、`30-showcase-night.png` |
| 移动端 IA | 4-Tab：首页 / 色彩 / 图库 / 相机；调色台全屏；连接 / 配方 / LUT 包 / 照片 / 设置 / 指南 Sheet；固件中心整屏 | [ARCHITECTURE.md](ARCHITECTURE.md) |
| 功能范围 | 真实：本地导入（EXIF、IndexedDB）、12 配方、4 组 18 LUT、真实 `.cube`、CPU 3D LUT、对比 / 微调、JPEG 导出（≤4096 / 2048 / 1080）、作品回存 / 再编辑 / 级联删除、自定义配方、SD 卡 ZIP、PWA 离线。演示：连接、相机胶卷、固件升级、Pro 解锁 | [README](../README.md)、[QA.md](QA.md) |
| 真机边界 | 今天：读卡器 / Creators' App → 本地导入 → 调色 → 导出；真机直连 = P1（Sony Camera Remote Command 企业授权 + 原生插件 + 实机）；固件仅官方通道；照片无机内 LUT；BLE 不传图 | [FEASIBILITY.md](FEASIBILITY.md)、[ROADMAP.md](ROADMAP.md) |
| 质量基线 | typecheck / build / cap sync 通过；12 个 Web Playwright 流程通过；**Android 16 模拟器 19 项 E2E 通过**（v0.2.1）；30 张 v0.2 截图 + 27 张 v0.1 基线 + 24 张模拟器截图；PWA 离线；对比度 / 字号审计记录；Sheet 焦点陷阱、IME 守卫、Compare 键盘；**Android Debug APK**（`release/Atelier67-v0.2.1-debug.apk`，v0.2.1 / 22.32 MB，gitignored 本机交付物，模拟器已验证、真机待复核） | [QA.md](QA.md) |
| 内容资产 | 12 枚原创配方、18 枚 LUT、14 张 Unsplash 样片、6 张封面 + 12 张缩略图（引擎预渲染）；作者与故事为演示设定 | [LEGAL.md](LEGAL.md)、[asset-attribution](research/asset-attribution.md) |
| 许可 | **MIT + NO CLAUDE License（MITNC-1.0）**：非 Excluded Party 享 MIT 风格权利（含商用）；Anthropic / Claude 排除；第三方素材（Unsplash、OFL 字体、参考站截图、开源依赖）各自许可；source-available，非 OSI 开源 | [LICENSE](../LICENSE)、[LEGAL §0](LEGAL.md#0-项目许可mit--no-claude-mitnc-10) |

**不在基线内 / 仍未完成**：Android 真机实测（模拟器已完成）、iOS 编译与真机、真实相机直连、固件远程写入、账号 / 云 / 支付 / 创作者市场、HEIC / ARW、低端机性能基线、读屏全量审计、正式隐私政策与商标注册。详见 [ROADMAP](ROADMAP.md) 与 [QA §4](QA.md#4-未覆盖--待实机验证)。

---

## 2. 变更控制：什么可直接做，什么需要先评审

### 可直接做（不需要重新确认设计方向；按 DESIGN.md 与 Pre-Flight 自检即可）

- 修 bug、空态 / 错误态 / 边界文案、性能与无障碍修复。
- 在既有模式内新增内容：新配方（用同一模板与信息层级）、新 LUT 包、新指南条目、新固件版本记录、新样片（须更新授权台账）。
- 文案微调（符合 §9 语气与 CTA 表）；把已存在的硬编码改为真实数据；在既有 Sheet / 列表内加字段。
- 用已定 tokens 做局部间距 / 对比 / 字号修正；补测试、CI、构建脚本。
- 提升可读性到既定目标（如正文 14–15px、减少 9–10px 元数据）——只要不改变版式家族与颜色语义。

### 需先评审 / 更新 DESIGN.md（避免风格漂移）

- 新增页面、主导航 / Tab 结构、新的浮层类型（如全屏编辑器、引导流程）。
- 更改主视觉构图（如 Showcase 去掉封面照片 / 回到文字海报；Home 首屏不再是照片）。
- 新增字体族、改变四类字体分工、引入新强调色或大面积渐变 / 玻璃 / 3D。
- 改变主 CTA 语义或全局按钮形态、重新引入图面多标签 / 满屏胶囊。
- 商业 / 合规相关承诺（价格、Pro 权益、Sony 授权表述、固件能力、隐私数据流）。
- 更改项目许可（`LICENSE` / No Claude 条款）、新增开源许可或放宽 AI 使用限制。
- 任何可能被理解为「已支持真机 / 可刷机」的文案或演示状态。

> 评审方式：先在 [DESIGN.md](../DESIGN.md) 写清变更理由与影响面，跑 §11 Pre-Flight；涉及用户流程的补 [QA.md](QA.md) 用例与 390 / 1440 截图；涉及真机 / 固件 / 法务的同步 [FEASIBILITY](FEASIBILITY.md)、[ROADMAP](ROADMAP.md)、[LEGAL](LEGAL.md)。**不要把演示写成真实；不要把未验证的能力放进主路径。**

---

## 3. 按这个版本「做」的路线

### 现在就可以（不等 Sony 授权）

1. **Android 真机复核 + iOS 构建**：Android 16 模拟器已跑通 19 项 E2E（见 [QA §2.8](QA.md#28-android-模拟器验收v021--android-16--2026-12-27)）；把 `release/Atelier67-v0.2.1-debug.apk` 装到 Android 7+ 真机，重点核对 OEM 相册 / IME / 手势返回 / WebView ≥140 / 性能；iOS 在 macOS + Xcode 构建并走 TestFlight；修复差异后回到 [QA §6](QA.md#6-发布前必须完成的验收门)，再补 release 签名 / AAB。
2. **PWA 发布**：`dist/` 部署到静态托管（HTTPS），验证安装、离线、更新与移动浏览器分享；作为不依赖商店的试用通道。
3. **内容与可读性**：正文提到 14px、长说明折叠；补配方「机内直出 vs App LUT」对照；扩充 4–8 枚配方 / 1 个 LUT 包；补品牌情绪板与商店截图模板。
4. **小步体验**：全尺寸分享、LUT 重装引导、导出队列 / 批量导出、空态与错误提示细化；为后续真机导入预留 `SonyLink` 接口与 Mock（不改 UI 主路径）。

**Android 模拟器复跑（本机已建 AVD）**：

```powershell
# 1) 启动 AVD（Pixel 7 / Android 16 / API 36 / Google APIs；无窗口）
& "D:\develop\android-sdk\emulator\emulator.exe" -avd atelier67_api36 -no-window -no-audio -no-boot-anim -gpu swiftshader_indirect -no-snapshot -memory 4096 -cores 6
# 2) 另一终端：清数据 → 安装 v0.2.1 → 启动 → raw-CDP 19 项 E2E
powershell -ExecutionPolicy Bypass -File scripts/run-android-test.ps1
```

证据：`docs/screenshots/android/`（24 张，含暗色编辑器、导出结果、分享面板、Photo Picker、本地导入、Google Photos 相簿、持久化）；结果与残余项见 [QA §2.8](QA.md#28-android-模拟器验收v021--android-16--2026-12-27)。

### 需要外部条件（按 [ROADMAP](ROADMAP.md) 推进）

1. **P1 真机直连**：企业主体申请 Sony Camera Remote Command → 核对 a6700 命令 / PTP2 名单 / 固件能力 → Android USB PTP + Wi-Fi PTP/IP PoC → iOS ImageCaptureCore → 实机矩阵 → Beta。**授权与实机未过前，不发布未授权直连。**
2. **P2 固件 / BLE / 机内写入**：固件远程更新默认 No-Go；仅 Sony 书面确认 a6700 支持且许可允许时评估；BLE 只做配对 / 唤醒；Creative Look 写入须授权 API + 实机。
3. **商业化**：IAP / 订阅、创作者协议、分成与审核、隐私政策 / ICP / 软著、商标检索与注册（备选 Atelier 670 / 暗房 67）。

### 明确不做

- 不刷机、不打包 / 分发 Sony 固件、不引导 PowerBox / 非官方插件、不写相机内部存储。
- 不承诺照片机内 LUT、BLE 传照片、边充边拍；不虚构固件远程更新支持。
- 不做通用修图 / 剪辑 / 云相册 / 社交信息流 / AI 生成；不搬运官方或社区付费配方 / LUT。
- 不把 Unsplash 样片用于付费广告 / 商店宣传图；不暗示摄影师、人物或 Sony 背书。

---

## 4. 下一次交付的 Definition of Done（建议）

- [ ] Android 真机（≥1 台）+ iOS 真机（≥1 台，含刘海 / 灵动岛）完成 [QA §6](QA.md#6-发布前必须完成的验收门) 核心路径；相册保存、分享、权限拒绝、安全区、返回键通过。
- [x] Android 16 模拟器 19 项 E2E 通过（v0.2.1）；真机复核 OEM 差异后记录修复。
- [ ] 原生构建产物可复现（Debug APK / TestFlight 构建号），版本号 `0.2.x`；`npx cap sync` 后与 `dist` 一致。
- [ ] `typecheck` / `build` / 12 流程 / PWA 离线 / 新截图通过；新增改动同步 DESIGN.md（若涉及）与 QA。
- [ ] 任何真机 / 固件相关文案经 FEASIBILITY / LEGAL 复核；演示与真实在 UI、数据、文档三处一致。
- [ ] 如启动 P1：完成企业申请留资与 `SonyLink` 接口 / Mock；未获授权前不进入 Beta。

---

**基线确认**：2026-12-27，用户确认 v0.2 “Cover Story” 为当前制作版本。后续迭代以本文件与 [DESIGN.md](../DESIGN.md) 为准。
