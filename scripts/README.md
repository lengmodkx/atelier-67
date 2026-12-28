# scripts

本目录包含可复现的设计、素材与 QA 工具。除 QA 外均不参与运行时。

| 文件 | 用途 |
| --- | --- |
| `subset_fonts.py` | 扫描 `src/**` 与 `index.html` 的实际用字，把 `fonts-src/` 的 OFL 字体子集化为 `public/fonts/*.woff2`（文案改动后重跑）。依赖 `fonttools`、`brotli`。 |
| `generate_icons.py` | 用 Pillow + 品牌字体生成 `public/icons/*`、`resources/icon*.png` 与 `resources/splash*.png`。 |
| `generate_heroes.ts` | 用真实色彩引擎把 6 枚配方预渲染为 `public/hero/<id>.jpg` 封面（1400px），并为 12 枚配方生成 420px 缩略图 `public/hero/thumbs/`（供 Showcase / Home 使用，避免首次渲染闪烁）。`npx tsx scripts/generate_heroes.ts` |
| `architecture.html` + `render-arch.mjs` | 架构图源文件与 Playwright 渲染脚本 → `docs/assets/architecture.png`。 |
| `preview_looks.ts` | 不启动 UI 即可把 12 枚配方渲染成联系表 `scripts/looks-contact.jpg`（用于校色；`docs/assets/looks-contact.jpg` 为一次输出）。依赖 `tsx`、`sharp`。 |
| `sample-import.cube` | 33³ `.cube` 测试夹具，用于验证导入 LUT 流程（由蜜桃配方生成）。 |
| `capture-final.mjs` | 对生产预览（`http://127.0.0.1:4173`）自动截取 36 张 v0.3 最终截图到 `docs/screenshots/`（保留 `v0.2.1/`、`v0.1/` 基线）。需先 `npm run build && npm run preview`。 |
| `test-*.mjs` | Web/PWA Playwright 验收脚本（使用本机 Edge）；运行方式与验收记录见 [docs/QA.md](../docs/QA.md)。多数访问 `http://127.0.0.1:5173`；`test-final.mjs` 访问 `4173`。`test-frame.mjs` 覆盖边框工作室 16 项；`test-android.mjs` 是 Android 模拟器 E2E（见下）。 |
| `check-links.py` | 校验 README 与 docs/*.md 的相对链接与图片是否存在，并统计精选截图数量。 |
| `font-audit.mjs` | 运行态字号审计：统计 Home / Color / Camera / Editor / Showcase 中 `<10px` / `<11px` 文本分组，用于可读性回归（访问 `5173`）。 |
| `build-android.ps1` | Windows 一键构建 Android Debug APK：写入 `android/local.properties`、调用 Gradle `assembleDebug`、复制到 `release/Atelier67-v<version>-debug.apk` 并输出 SHA-256。需 JDK 21 + Android SDK 36（`-Sdk` / `-Jdk` 可覆盖路径）。 |
| `android-cdp.mjs` | Android WebView raw-CDP + adb helper：绕过 Playwright `connectOverCDP` 对 WebView 的限制，支持点击、等待、WebView 截图、控制台/异常收集、adb 原生截图与命令。 |
| `test-android.mjs` | Android 模拟器 21 项 E2E（v0.3）：首页 / 调色台 / 对比 / 微调 / 导出到相册（MediaStore + Google Photos 相册证据）/ 分享与取消 / 图库 / 相机照片 / **无固件中心** / **Sony 全系选择器 α7 V** / **边框工作室参数铭牌导出到相册** / 真机边界指南与返回键 / 控制台断言。运行前需启动 AVD、安装 debug APK 并转发 WebView devtools 端口（由 `run-android-test.ps1` 完成）。截图输出到 `docs/screenshots/android/`。 |
| `run-android-test.ps1` | Android 模拟器一键复跑：检查 AVD → 安装 `release/Atelier67-v<version>-debug.apk`（当前 0.3.0）→ 清应用数据 → 启动 → 找 WebView devtools socket 并 `adb forward tcp:9222` → 运行 `test-android.mjs`。 |
| `fonts-src/` | 原始 OFL 字体与许可文本（Noto Serif/Sans SC、Instrument Serif/Sans、DM Mono）。 |

## 复跑 QA

```bash
npm run dev                 # 终端 1（测试脚本默认访问 5173）
node scripts/test-editor.mjs
# 其余脚本见 docs/QA.md
```

`test-final.mjs` 与 `capture-final.mjs` 需要生产预览：

```bash
npm run build && npm run preview   # 终端 1：4173
node scripts/test-final.mjs
node scripts/capture-final.mjs
```

脚本会写入 `scripts/shots/`、`scripts/downloads/`（已在 `.gitignore`）。本机需安装 Microsoft Edge（Playwright `channel: 'msedge'`）。

Android 模拟器 E2E 需要已启动的 AVD（`atelier67_api36`）与 debug 构建（WebView 调试端口仅 debug 可用）；完整环境、结果与残余项见 [docs/QA.md §2.9](../docs/QA.md#29-v03-方向升级验收2026-12-28)。v0.2.1 的历史记录在 §2.8。
