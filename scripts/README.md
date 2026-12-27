# scripts

本目录包含可复现的设计、素材与 QA 工具。除 QA 外均不参与运行时。

| 文件 | 用途 |
| --- | --- |
| `subset_fonts.py` | 扫描 `src/**` 与 `index.html` 的实际用字，把 `fonts-src/` 的 OFL 字体子集化为 `public/fonts/*.woff2`（文案改动后重跑）。依赖 `fonttools`、`brotli`。 |
| `generate_icons.py` | 用 Pillow + 品牌字体生成 `public/icons/*`、`resources/icon*.png` 与 `resources/splash*.png`。 |
| `architecture.html` + `render-arch.mjs` | 架构图源文件与 Playwright 渲染脚本 → `docs/assets/architecture.png`。 |
| `preview_looks.ts` | 不启动 UI 即可把 12 枚配方渲染成联系表 `scripts/looks-contact.jpg`（用于校色；`docs/assets/looks-contact.jpg` 为一次输出）。依赖 `tsx`、`sharp`。 |
| `sample-import.cube` | 33³ `.cube` 测试夹具，用于验证导入 LUT 流程（由蜜桃配方生成）。 |
| `capture-final.mjs` | 对生产预览（`http://127.0.0.1:4173`）自动截取 27 张最终截图到 `docs/screenshots/`。需先 `npm run build && npm run preview`。 |
| `test-*.mjs` | Playwright 验收脚本（使用本机 Edge）；运行方式与验收记录见 [docs/QA.md](../docs/QA.md)。多数访问 `http://127.0.0.1:5173`；`test-final.mjs` 访问 `4173`。 |
| `check-links.py` | 校验 README 与 docs/*.md 的相对链接与图片是否存在，并统计精选截图数量。 |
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
