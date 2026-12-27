# Atelier 67 反 AI-slop 设计资源研究

> **调研日期**：2026-12-27｜**对象**：maxinspo 帖子所列 10 个仓库｜**方法**：逐个读 README、`SKILL.md`、规则/工作流、指南数据与关键源码；全部可访问，未安装依赖、未改代码。版本：impeccable 4.13.21、taste-skill 2.6、no-slop-ui 0.8.3、no-slop-design 1.24.0、hallmark 2.0.0。
> **一句话**：A67 不缺风格，缺的是"风格的选择性"和"产品的硬细节"。

## 0. 一页结论：对 A67 最有用的 5 条

1. **A67 撞上了官方点名的 AI 审美簇。** Anthropic 官方点名的第一类 AI 设计特征即"奶油底 + 高对比衬线 + 陶土/朱红"；Hallmark gate 65 叫它 "named look"；no-slop-design 点名 "Instrument Serif / Editor New italics … 'Vol. 01'"。暖纸、斜体、朱红、眉题、01–04、中圆点、箭头几乎全中。**品牌前提有真实理由，不必推翻；要推翻"每屏套同一模板语法"。**
2. **先内容后视觉，按 V/S/C 修。** 风险在 S（全页同一节奏）与 C（模板化自述），不在配色；自检一句："Was this chosen, or did it happen?"
3. **规则按"面"选。** no-slop-ui 的禁 pill、禁衬线混排、禁大圆角是给 dashboard/表格的；首页、配方、Showcase 走 Experience，调色台、设置、固件、Sheet 走 Operate。
4. **最实的缺口是可读性与对比。** 282 条 `font-size < 11px`（含调色台 6–6.5px 角标）；`--muted` 纸底 4.26:1、`--muted-2` 2.58:1；Showcase 深底 0.32–0.46 的 cream 约 2.7–4.3:1；朱红底 12px 白字 3.78:1。
5. **最后一公里在动效与交互。** 10 处 `transition: all`、44 处 `:hover` 无门控；Sheet 无焦点陷阱、把手不可拖；对比滑块仅指针、手柄 34px；保存配方 Enter 未处理中文 IME。

## 1. 十个资源逐个速览

| # | 资源 | 是什么 · 适合谁 | 核心规则（原文短引） | 对 A67 的价值 |
|---|---|---|---|---|
| 1 | [affectui](https://github.com/flohoeller/affectui) | React 19 组件库（75 免费项，偏 AI agent UI）；适合抄交互细节。 | "Every item is one `.tsx` file with its styles inside."；SegmentedControl："scrolls sideways with soft edges and keeps the active option in view." | 不是 anti-slop 规则集。只抄 `segmented-control.tsx`：键盘/Home/End、触摸 40px、按压 0.97、溢出淡出。 |
| 2 | [design-anti-slop](https://github.com/prathameshagrawal/design-anti-slop) | Claude skill：生成前五轴 brief + 25 模式三层审计；适合页面体检。 | "AI design slop is a statistical problem, not an aesthetic one."；"Rank remediations by layer, not by ease." | 审计序 C→S→V；S6 均质、C5 观点、C7 状态对症；别把反 AI 味做成新模板。 |
| 3 | [impeccable](https://github.com/pbakaus/impeccable) | 24 命令 + 63 规则 + critique/audit 的 skill/CLI；适合持续治理。 | "The brief wins."；"one authored moment, not scattered effects or identical section fades." | 按面分模式；craft floor 禁 eyebrow、无意义 01/02、mono 戏服；`detect` 可接 CI。 |
| 4 | [ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | 设计库（194 行业规则，含 Photography/Photo Editor）+ 141 条 UX 指南；适合 UX 兜底，不宜当风格裁判。 | "Animate 1-2 key elements per view maximum."；"Minimum 16px body text on mobile"；触控 44/48。 | 别用色板/风格生成；UX 表当 QA：chip 溢出、模态焦点 #141、拖拽替代 #103、IME #120、可取消过渡 #119。 |
| 5 | [taste-skill](https://github.com/Leonxlnx/taste-skill) | 设计 + 文案 skill v2.6；适合 landing/portfolio（8-section 配额不适用于 app）。 | "Skip decorative rules, invented marks, routine arrows, repeated giant names, accent italics, 01/02, eyebrows, uppercase mono labels…"；"Read the hero in three seconds… Add one fact the picture can't tell you." | Finish 清单几乎逐条命中装饰语法；三秒首屏 + 具体事实用于配方/包卡。 |
| 6 | [no-slop-ui](https://github.com/LeoStehlik/no-slop-ui) | dashboard/表单/表格审查 skill（PASS/REVISE/ESCALATE）；适合操作界面。 | "Use these defaults only where the product and brief leave a choice open."；"Compare the result with a neighbouring screen." | 只用于 Operate 面；别把禁 pill/大圆角/衬线混排/弹簧全站化；"删一个副标题/重复计数"可用。 |
| 7 | [anthropics/skills](https://github.com/anthropics/skills) | 官方 Agent Skills 仓库；`frontend-design` 是最权威的 AI 审美诊断；适合做 AI 界面/立规范。 | "warm cream … high-contrast serif … terracotta"；"tracked-out ALL-CAPS eyebrow …; middle dots ('A · B · C'); … monospace …; '→' appended to link and button text." | A67 几乎全中；但 "Where the brief pins down a visual direction, follow it exactly"——把无意默认改成有意选择。 |
| 8 | [no-slop-design](https://github.com/agshinrajabov/no-slop-design) | 完整流程（moodboard 先行）+ 反过度矫正表 + slop_lint/shoot/contrast；适合品牌从 0 到 1。 | "Was this chosen, or did it happen?"；"Editorial serif costume: Instrument Serif / Editor New italics … 'Vol. 01'"；"A genre is not slop; its untouched default is." | 反过度矫正当镜子；moodboard 规则（≥30% 非 UI、每条写 Taken）留作下一轮；全流程取四问 + studio test。 |
| 9 | [hallmark](https://github.com/Nutlope/hallmark) | 建站 skill：主题、照片库、多宽度 sloplint、Floor/Reflex/Finish gates；适合 landing 新建/audit。 | "The hero's headline, one sentence and primary action are all visible at 1280 x 800"；"About 80 words on any one screen"；Floor 禁 eyebrow、tracked caps、中圆点、箭头、单字斜体。 | 素材先行、先建 hero，再用 gates 审 Showcase 与 landing；主题库不适合（会换皮）。 |
| 10 | [emilkowalski/skills](https://github.com/emilkowalski/skills) | 动效 + 移动端 + 手势 skills；适合修交互手感。 | "UI animations stay under 300ms. Modals, drawers, sheets, and toasts are the documented exceptions."；"Never `transition: all`."；"Reduced motion means fewer and gentler animations, not zero." | 参数：强 ease-out、drawer 曲线 500ms、按压 100–160ms、弹跳仅拖拽、44px、hover 门控、dvh/svh。 |

## 2. 对 A67 的「应吸收 / 不适合 / 转化为自检清单」

| 应吸收 | 不适合照搬 | 转化为 A67 自检清单 |
|---|---|---|
| 先内容后视觉、按层修；一屏一想法；按面分语域；真实产品/状态/诚实边界；强 ease-out、44px、16px 输入、hover 门控、focus trap。 | dashboard 禁令全站化；把去 AI 味做成另一风格（text-only、纸感、mono 戏服）；套 Hallmark 主题或 taste 的 8 section；照搬 ui-ux-pro-max 色板；为编辑感继续堆眉题/Vol.01/编号/红词/箭头；reduced-motion 全灭。 | ① 选的还是碰巧？理由指得到品牌/内容/用户吗？② 遮住 logo 还认得出 A67？说得出 3 个模板做不出的决定？③ 删掉眉题、Vol.01、编号、红词，少了什么？④ 首屏 1280×800、375×667 见标题 + 一句 + 主行动？⑤ 一屏超 80 词？一个事实讲三遍？⑥ 正文 ≥4.5:1、控件 ≥3:1、功能小字 ≥11–12px？⑦ 每屏一个实心主按钮？`transition: all`/布局动画/无门控 hover 清零？⑧ 空/错/加载/禁用/选中态、触屏/键盘/读屏都过？ |

## 3. 针对当前设计的 11 条改造建议

| # | 改什么 · 为什么 | 参考 |
|---|---|---|
| 1 | **Showcase 首屏减负**：左栏砍到「品牌 + 一句主张 + 3 入口 + 1 主行动（进手机试色）」。`showcase.css:356–388` 已靠隐藏标签/描述/页脚保首屏；8–10.5px→11–13px，cream 透明 ≥.6。 | Hallmark 44b/58/75；no-slop-design 80 词 |
| 2 | **去模板标点**：删/弱化 `VOL. 01`、页脚年份、眉题、01–04、每屏单字朱红、卡片 `→/↗`；「暖纸 × 墨黑 × 朱红」换用户事实；留 67 徽记、相机插画、摄影。 | Anthropic 三类 tell；Hallmark 38iii/54/63/66/67；taste |
| 3 | **真实交互当主角**：手机 = 真实 App 是最大资产；加「正在演示」联动。`Showcase.tsx:151–157` 的 `role="listitem"` 覆盖 button → `<ul><li><button>`；`showcase.css:185/228/276` 去 `transition: all`、hover `padding-left` 与箭头位移，补 hover 门控。 | emil design-eng；impeccable craft floor；no-slop-ui |
| 4 | **移动可读性**：正文 14→15–16px；282 条 `<11px` 先修功能项（camera 8–8.5、color 8、editor 6–6.5、showcase 8–9）→ ≥11–12px；`--muted` 4.26→`#6b6457`（5.0:1）；`--muted-2` 不作必要文本；`.ed-export-btn`（12px、3.78）→15–16px + `#c93d20`（4.76）或墨字；输入 16px。 | ui-ux-pro-max #36/#67；Hallmark 75；mobile-native |
| 5 | **chips 与分段**：截图 02「黑白 2」被右缘裁掉；`.cat-row` 改换行或 `+2` 展开 + 淡出；计数 8→11px、chip 32→36–40px；分段抄 affectui：键盘、触摸 40px、活动可见。 | ui-ux-pro-max #115；affectui |
| 6 | **对比滑块**：手柄 34→44px 热区；`role="slider"`、`aria-valuenow`、←/→ ±2%、Home/End；`touch-action: none` 仅 compare 模式（现 `.ed-stage` 常态 none，会吞普通滚动）；「按住看原图」补键盘/开关替代。 | ui-ux-pro-max #103；emil gestures |
| 7 | **Sheet 与输入**：补 Tab 焦点陷阱 + 背景 `inert`；`.sheet-handle` 不可拖就删，或做真拖拽（1:1、速度/距离、方向一致、弹簧，别用 keyframe）；`EditorScreen.tsx:1236` 的 Enter 加 `isComposing`/229 守卫，否则中文 IME 选词误保存。 | ui-ux-pro-max #120/#141；emil gestures |
| 8 | **导航与 CTA**：每屏一个实心主按钮；动作「动词 + 对象」且全程同名；`→/↗` 只给真实跳转，主按钮（导出到手机、试色）去箭头——约 78 处箭头引用，功能路径保留；整卡可点别再嵌同动作按钮；导航别照抄「左 logo + 中间链接 + 右按钮」的 AI 模板 nav，手机导航要短。 | design-anti-slop C2；taste writing；Hallmark 19/42/63 |
| 9 | **卡片与间距**：22–34px 圆角 + 同一阴影 → 3 级（控件 12–16、内容卡 22–28、Sheet 28）；阴影只给浮层；每类卡保一个主角（配方=照片、LUT=主题图、相机=黑卡+插画、固件=版本/进度）；Operate 面再收敛。Operate 间距用 4/8/12/16/24/32 标尺；品牌页标题上间距 ≥ 下方两倍、板块 ≥120px 且变化。 | design-anti-slop V4/V6/S6；no-slop-ui；Hallmark 59/71 |
| 10 | **动效**：加 `--ease-out: cubic-bezier(.23,1,.32,1)`；Sheet 改 `--ease-drawer: cubic-bezier(.32,.72,0,1)` 400–500ms；spring 只留一次成功时刻（现 editor/firmware/library 三处）；10 处 `transition: all` 改列属性；补 `:active` 100–160ms；hover 门控；reduced-motion 留 120ms opacity、去位移；`pulse-dot` 仅真实进行中。 | emil design-eng；ui-ux-pro-max #7/#119；Hallmark 10a/11/27 |
| 11 | **文案与流程**：保留最强资产——演示标注、非官方、不造数字/评价/logo；每屏补一个只有 A67 能说的事实（33³ LUT、Custom Look、SD 路径、本地不出机）；新屏先 3 行 brief（主张/真实资产/避免），按 §2 自检并在 320/375/768/1024/1280×800/1440 截图；下一轮 moodboard（≥30% 非 UI、每条 Taken/Not taken）。 | no-slop-design；design-anti-slop；taste writing |

**顺序**：1–2（首屏、去模板）→ 4–7、10（可读性、交互、动效）→ 3、8、9、11。

## 4. 参考链接

**仓库与关键规则文件**（读取于 2026-12-27）：

1. affectui — [仓库](https://github.com/flohoeller/affectui)｜[segmented-control.tsx](https://github.com/flohoeller/affectui/blob/HEAD/components/segmented-control.tsx)
2. design-anti-slop — [仓库](https://github.com/prathameshagrawal/design-anti-slop)｜[structural.md](https://github.com/prathameshagrawal/design-anti-slop/blob/HEAD/skills/design-anti-slop/patterns/structural.md)｜[conceptual.md](https://github.com/prathameshagrawal/design-anti-slop/blob/HEAD/skills/design-anti-slop/patterns/conceptual.md)｜[pre-gen-brief.md](https://github.com/prathameshagrawal/design-anti-slop/blob/HEAD/skills/design-anti-slop/workflows/pre-gen-brief.md)
3. impeccable — [仓库](https://github.com/pbakaus/impeccable)｜[craft-floor.md](https://github.com/pbakaus/impeccable/blob/HEAD/.claude/skills/impeccable/reference/craft-floor.md)
4. ui-ux-pro-max-skill — [仓库](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)｜[ux-guidelines.csv](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/HEAD/src/ui-ux-pro-max/data/ux-guidelines.csv)
5. taste-skill — [仓库](https://github.com/Leonxlnx/taste-skill)｜[SKILL.md](https://github.com/Leonxlnx/taste-skill/blob/HEAD/skills/taste-skill/SKILL.md)｜[writing.md](https://github.com/Leonxlnx/taste-skill/blob/HEAD/skills/taste-skill/references/writing.md)
6. no-slop-ui — [仓库](https://github.com/LeoStehlik/no-slop-ui)｜[SKILL.md](https://github.com/LeoStehlik/no-slop-ui/blob/HEAD/SKILL.md)｜[banned-patterns.md](https://github.com/LeoStehlik/no-slop-ui/blob/HEAD/references/banned-patterns.md)
7. anthropics/skills — [仓库](https://github.com/anthropics/skills)｜[frontend-design/SKILL.md](https://github.com/anthropics/skills/blob/HEAD/skills/frontend-design/SKILL.md)
8. no-slop-design — [仓库](https://github.com/agshinrajabov/no-slop-design)｜[anti-slop.md](https://github.com/agshinrajabov/no-slop-design/blob/HEAD/references/anti-slop.md)｜[moodboard.md](https://github.com/agshinrajabov/no-slop-design/blob/HEAD/references/moodboard.md)
9. hallmark — [仓库](https://github.com/Nutlope/hallmark)｜[SKILL.md](https://github.com/Nutlope/hallmark/blob/HEAD/skills/hallmark/SKILL.md)｜[gates.md](https://github.com/Nutlope/hallmark/blob/HEAD/skills/hallmark/references/gates.md)
10. emilkowalski/skills — [仓库](https://github.com/emilkowalski/skills)｜[emil-design-eng](https://github.com/emilkowalski/skills/blob/HEAD/skills/emil-design-eng/SKILL.md)｜[mobile-native](https://github.com/emilkowalski/skills/blob/HEAD/skills/mobile-native/SKILL.md)｜[gestures](https://github.com/emilkowalski/skills/blob/HEAD/skills/gestures/SKILL.md)

**本地证据**：[展示页](../screenshots/25-desktop-showcase.png)｜[色彩页](../screenshots/02-color-recipes.png)｜[调色台](../screenshots/03-editor.png)｜[相机页](../screenshots/18-camera.png)｜[showcase.css](../../src/styles/showcase.css)｜[tokens.css](../../src/styles/tokens.css)｜[editor.css](../../src/styles/editor.css)｜[Sheet.tsx](../../src/components/Sheet.tsx)｜[Showcase.tsx](../../src/components/Showcase.tsx)｜[EditorScreen.tsx](../../src/screens/EditorScreen.tsx)

> 口径：`font-size < 11px`（282 条）、`transition: all`（10 条）、`:hover`（44 处）、箭头图标引用（约 78 处）为对 `src/**/*.css` 与 `src/**/*.tsx` 的文本统计；对比度按 WCAG 2.x 相对亮度计算，深底透明文字按 `#171614` 合成后估算；建议真机复核。
