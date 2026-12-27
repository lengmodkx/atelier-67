# Atelier 67 · 样片库素材授权与选片说明

> 交付目录：`public/samples/`（14 张 JPEG）  
> 来源：Unsplash（全部为 **Unsplash License** 免费图，非 Unsplash+ / 非付费图库）  
> 下载日期：**2026-12-27**  
> 整理：photo-curator（2026-12-27）  
> 适用：Atelier 67（Sony α6700 专属影像 app）配方画廊、相机胶卷、滤镜前后对比与编辑器演示

---

## 1. 交付摘要

| 指标 | 结果 |
| --- | --- |
| 数量 | 14 张 JPEG（竖构图 9 张 / 横构图 5 张）；另附 `public/samples/samples.json` 元数据清单（22.4 KB，**非图片**，供前端接入/alt 文案/裁切焦点使用） |
| 合计大小 | **5,203.2 KB ≈ 5.08 MB**（上限 10 MB，余量约 4.9 MB） |
| 单张大小 | 188.9–594.0 KB；13 张落在 200–600 KB，1 张逆光平滑画面为 188.9 KB（见 §6.3） |
| 交付尺寸 | 长边 1600–2000 px，最短边 1120 px；全部满足「长边 ≥1600 px」编辑器要求 |
| 纵横比 | 竖：2:3 ×7、4:5 ×1、7:10 ×1；横：3:2 ×4、16:9 ×1 |
| 编码 | Pillow LANCZOS 重采样；JPEG quality 82–86；optimize + progressive；RGB / sRGB 解释；已剥离 EXIF 与全部元数据 |
| 题材覆盖 | 暖调/逆光人像 3、夜晚城市 2、山海/公路 2、咖啡馆/静物 2、建筑光影 1、花卉 1、城市黄昏/列车 1、黑白 2 |
| 许可 | **全部 Unsplash License**（免费商用、可改编；不强制署名，但本清单保留完整 credit） |
| 合规核对 | 14/14 逐张核对 `premium=false` / `plus=false`（非 Unsplash+）；无 Getty / 视觉中国；无 AI 生成图；无可见水印 |
| 质检 | 14/14 已用 `read_image` 逐张目视检查（内容、构图、文字/品牌、压缩伪影）；替换记录见 §6.2 |

**快速结论**：这组样片可直接用于 app demo、配方画廊、相机胶卷与编辑器默认样张。真正需要记住的许可边界只有三条：① 不得把原图（或仅做轻微修改的版本）单独打包转售；② 不得用这批图搭一个与 Unsplash 竞争的图库服务；③ 不要把人物肖像当成品牌代言使用。详见 §7。

---

## 2. 文件一览表

| # | 文件名 | 题材 | 尺寸（px） | 大小 | 摄影师 | 建议配方 / 场景 |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | [portrait-window-light.jpg](../../public/samples/portrait-window-light.jpg) | 暖调窗光人像 | 1200×1800 | 341.1 KB | Roman Manshin | 柯达金 200 / 暖房 400 · 人像卷、配方画廊 |
| 02 | [portrait-golden-backlight.jpg](../../public/samples/portrait-golden-backlight.jpg) | 逆光金调人像 | 1334×2000 | 188.9 KB | Guillaume Bolduc | 柯达金 200 / 电影感 500T · 竖屏主视觉、高光对比 |
| 03 | [portrait-amber-shadow.jpg](../../public/samples/portrait-amber-shadow.jpg) | 暗调琥珀男性人像 | 1200×1800 | 497.5 KB | Roman Laschov | 暖房 400 / 柯达 Portra 400 · 暗调人像、明暗对比 |
| 04 | [night-neon-street.jpg](../../public/samples/night-neon-street.jpg) | 东京雨夜街头 | 1201×1800 | 252.8 KB | Valentin Beauvais | 电影夜行 800 / 夜色 800T · 夜行卷、滤镜对比 |
| 05 | [night-neon-puddle.jpg](../../public/samples/night-neon-puddle.jpg) | 霓虹水洼倒影 | 1440×1800 | 354.9 KB | Ryiin C | 夜色 800T / 霓虹 1600 · 夜行卷、4:5 卡片 |
| 06 | [road-film-drive.jpg](../../public/samples/road-film-drive.jpg) | 胶片盘山公路 | 2000×1333 | 506.2 KB | Annie Spratt | 公路 400 / 柯达金 200 · 横屏主视觉、编辑器样张 |
| 07 | [coast-morning-haze.jpg](../../public/samples/coast-morning-haze.jpg) | 海雾悬崖 | 1328×2000 | 229.6 KB | Ilse Stokking | 海雾 400 / 冷调青 · 冷调配方、山海卷 |
| 08 | [cafe-amber-room.jpg](../../public/samples/cafe-amber-room.jpg) | 暖色咖啡馆内景 | 1333×2000 | 229.2 KB | Oleksii Piekhov | 暖房 400 / 午后 250 · 暖房封面、下午场景 |
| 09 | [cafe-morning-cup.jpg](../../public/samples/cafe-morning-cup.jpg) | 晨光咖啡杯静物 | 1200×1800 | 364.7 KB | Howard Bouchevereau | 暖房 400 / 静物 100 · 静物样张、木色对比 |
| 10 | [arch-silver-shadow.jpg](../../public/samples/arch-silver-shadow.jpg) | 曲面砖墙与斜影 | 1120×1600 | 594.0 KB | Sebastian Schuster | 银盐 400 / 高反差几何 · 银盐卷、建筑黑白 |
| 11 | [flowers-rainy-window.jpg](../../public/samples/flowers-rainy-window.jpg) | 雨天窗台野花 | 2000×1333 | 327.8 KB | Tanya Barrow | 柔调花卉 / 富士 Classic Chrome · 柔调封面、横屏 editorial |
| 12 | [train-dusk.jpg](../../public/samples/train-dusk.jpg) | 哥德堡黄昏电车轨 | 2000×1333 | 358.7 KB | Jeet Datta | 电影感 500T / 柯达金 200 · 横屏主视觉、旅行卷 |
| 13 | [bw-silver-gaze.jpg](../../public/samples/bw-silver-gaze.jpg) | 黑白男性凝视特写 | 2000×1125 | 466.4 KB | Pierre Borthiry | 银盐 400 / 银盐 1600 · 银盐主视觉、16:9 banner |
| 14 | [bw-film-portrait.jpg](../../public/samples/bw-film-portrait.jpg) | 黑白胶片女性人像 | 1800×1194 | 491.6 KB | Uliana Semenova | 银盐 400 / 黑白人像 · 银盐卷、人像对比 |

> 配方名为**建议占位**（对齐需求中出现的「柯达金 200 / 暖房 / 银盐」等示例）；若产品内配方命名不同，按「画面观感 → 配方色调」映射即可，见 §4。

---

## 3. 逐张明细

> 「图片直链」均为 Unsplash 官方 CDN 基址；实际下载使用 `?fm=jpg&fit=max&w=2600&q=92` 获取 2600 px 宽的高质量 JPEG，再用 Pillow 重采样到交付尺寸。许可核对：Unsplash 照片接口返回 `asset_type=photo`、`premium=false`、`plus=false`，即 **Unsplash License 免费图**。

### 01 · portrait-window-light.jpg

- **画面**：米白针织衫的年轻女性侧坐在木框窗边，抱膝望向窗外；奶油色窗光从左上方漫入，毛绒外套与木色构成温暖、克制的室内层次。人物肤质自然、情绪安静，没有摆拍痕迹。整体是「暖纸 + 奶油高光」的编辑人像，适合作为 app 暖调视觉的门面。
- **摄影师**：Roman Manshin（[@rmanshin](https://unsplash.com/@rmanshin)，Saint Petersburg）
- **来源页面**：<https://unsplash.com/photos/woman-in-cozy-sweater-sits-by-warm-window-light-yF9XiOo4Ilo>
- **图片直链**：<https://images.unsplash.com/photo-1767439565605-628d6e875b7b>
- **许可**：Unsplash License（免费；非 Unsplash+）
- **下载日期**：2026-12-27
- **原图 → 交付**：4000×6000 → 1200×1800（2:3 竖），341.1 KB，q86
- **拍摄信息**：SONY ILCE-7M2 · 55mm · f/2.8 · 1/100s · ISO 800（摄影棚室内窗光布景）
- **建议配方 / 场景**：`柯达金 200`（金调皮肤、奶油高光）／`暖房 400`（室内暖光）；配方画廊「暖调人像」封面、相机胶卷「人像卷」、滤镜前后对比（暖光肤色与高光滚降）
- **建议用途**：竖屏 4:5 / 3:4 卡片；编辑器人像默认样张；主视觉备选（竖）
- **备注**：无文字、无品牌标识；无压缩伪影。

### 02 · portrait-golden-backlight.jpg

- **画面**：日落逆光下的侧脸女性，发丝被金色轮廓光点亮，背景是暖色车灯与围栏的虚化光斑；大面积高光溢出与深色剪影形成强反差。情绪真实、带电影感，是最典型的「逆光金调」样片。
- **摄影师**：Guillaume Bolduc（[@guibolduc](https://unsplash.com/@guibolduc)，Montreal）
- **来源页面**：<https://unsplash.com/photos/woman-standing-in-front-of-gray-metal-fence-during-sunset-SGzbP-t1vlg>
- **图片直链**：<https://images.unsplash.com/photo-1526835746352-0b9da4054862>
- **许可**：Unsplash License（免费；非 Unsplash+）
- **下载日期**：2026-12-27
- **原图 → 交付**：5304×7952 → 1334×2000（2:3 竖），188.9 KB，q86（4:4:4 色度采样）
- **拍摄信息**：Unsplash 原说明「golden hour」；原图 5304×7952（约 4200 万像素）
- **建议配方 / 场景**：`柯达金 200`（暖金逆光）／`电影感 500T`（高光溢出与光斑）；竖屏主视觉、滤镜前后对比（高光滚降 / 逆光肤色）
- **建议用途**：竖屏 hero / 登录页与配方详情页头图；相机胶卷「逆光 / 金调」
- **备注**：天空高光溢出为拍摄意图；手臂有个人纹身（深色文字、非品牌/非水印）；因画面平滑、细节少，2000 px 长边下自然压缩为 188.9 KB（见 §6.3）。

### 03 · portrait-amber-shadow.jpg

- **画面**：男性正面人像自纯黑暗部浮现，暖琥珀侧光扫过右脸、颈与肩，左脸隐入阴影；粗颗粒与暖褐色调带来强烈的胶片/电影剧照质感。是全组里唯一的男性暖调人像，补足性别与明暗层次。
- **摄影师**：Roman Laschov（[@romanlaschov](https://unsplash.com/@romanlaschov)）
- **来源页面**：<https://unsplash.com/photos/photo-of-man-with-shadows-M05rM5K_zYQ>
- **图片直链**：<https://images.unsplash.com/photo-1550783663-4c9ad5dee0eb>
- **许可**：Unsplash License（免费；非 Unsplash+）
- **下载日期**：2026-12-27
- **原图 → 交付**：4000×6000 → 1200×1800（2:3 竖），497.5 KB，q86
- **拍摄信息**：Unsplash 标题「photo of man with shadows」；原图 4000×6000
- **建议配方 / 场景**：`暖房 400`（暗部暖棕）／`柯达 Portra 400`（暗调人像肤色）；配方画廊深色卡片、滤镜对比（暗部层次 / 肤色暖度）
- **建议用途**：竖屏 4:5 / 3:4 卡片；编辑器暗调人像样张；相机胶卷「暖调人像」
- **备注**：肩部裸露，属艺术人像，无不当内容；若发行地区/渠道对裸露较敏感，可替换为 `portrait-window-light.jpg` 或备选 `q3V4_9AyhlE`（见 §8）；无文字、无品牌。

### 04 · night-neon-street.jpg

- **画面**：东京浅草雨夜街道，湿路面把青色路灯、红色信号灯与霓虹拉成长条倒影；远处车灯、斑马线与两侧楼宇把视线引向街道深处。冷蓝底 + 朱红点光，是「电影夜行」的标杆画面。
- **摄影师**：Valentin Beauvais（[@valentinbvs](https://unsplash.com/@valentinbvs)）
- **来源页面**：<https://unsplash.com/photos/wet-street-at-night-in-tokyo-yVUQlyRlJSw>
- **图片直链**：<https://images.unsplash.com/photo-1601042879364-f3947d3f9c16>
- **许可**：Unsplash License（免费；非 Unsplash+；4,030 likes，主题「Street Photography」收录）
- **下载日期**：2026-12-27
- **原图 → 交付**：5304×7952 → 1201×1800（2:3 竖），252.8 KB，q86
- **拍摄信息**：原说明「Tokyo by night near Asakusa」；原图 5304×7952
- **建议配方 / 场景**：`电影夜行 800`（青蓝 + 霓虹红）／`夜色 800T`；夜行卷封面、配方画廊「夜拍」、滤镜对比（霓虹饱和度 / 暗部降噪）
- **建议用途**：竖屏 4:5 卡片；夜行主题 hero；编辑器夜景样张
- **备注**：含真实街景招牌（「雷門 / Kaminarimon Gate」「HOTEL WING」、日文店招与停车场标识等），属环境文字，非水印、非广告主体；详见 §7.4。

### 05 · night-neon-puddle.jpg

- **画面**：雨夜霓虹街，餐厅与店铺的品红/青蓝灯牌倒映在积水里，形成上下镜像的对称构图；行人剪影与蒸汽点缀出烟火气。4:5 原生竖幅，霓虹与雨夜质感极强。
- **摄影师**：Ryiin C（[@nightwxnderer](https://unsplash.com/@nightwxnderer)）
- **来源页面**：<https://unsplash.com/photos/wet-street-in-between-building-at-night-t7w4NnjOwDk>
- **图片直链**：<https://images.unsplash.com/photo-1548317202-26d94742e8d8>
- **许可**：Unsplash License（免费；非 Unsplash+；1,271 likes）
- **下载日期**：2026-12-27
- **原图 → 交付**：3706×4632 → 1440×1800（**4:5 竖**），354.9 KB，q86
- **拍摄信息**：Unsplash 短描述「neon street reflection in night puddle」；原图 3706×4632
- **建议配方 / 场景**：`夜色 800T`（品红 / 青蓝霓虹）／`霓虹 1600`（高饱和夜景）；4:5 竖屏卡片、滤镜前后对比（霓虹溢出与高光压制）、相机胶卷「夜行卷」
- **建议用途**：**4:5 原生卡片**（无需裁切）、夜行卷封面、编辑器夜景样张
- **备注**：含中文霓虹招牌（「SPA / DIAMOND SPA」、火锅、茶餐厅等），为街景环境文字，非广告主体、无冒犯内容；详见 §7.4。

### 06 · road-film-drive.jpg

- **画面**：地中海式盘山公路在灰白岩壁间连续发卡弯，远处露出海面与晴空；暖黄岩草与青蓝海天形成胶片式互补色，画面带胶片扫描的颗粒与尘点。是「公路电影 / 胶片旅行」的横屏主视觉。
- **摄影师**：Annie Spratt（[@anniespratt](https://unsplash.com/@anniespratt)，New Forest, UK）
- **来源页面**：<https://unsplash.com/photos/winding-mountain-road-with-sharp-switchbacks-aie2LHqQ7uw>
- **图片直链**：<https://images.unsplash.com/photo-1795199976089-1a211f456de2>
- **许可**：Unsplash License（免费；非 Unsplash+；Unsplash「Film」主题收录）
- **下载日期**：2026-12-27
- **原图 → 交付**：7030×4686 → 2000×1333（3:2 横），506.2 KB，q86
- **拍摄信息**：胶片扫描（Plustek OpticFilm 120，120 中画幅扫描仪）；原图 7030×4686
- **建议配方 / 场景**：`公路 400`（暖岩 + 青蓝海）／`柯达金 200`（暖调胶片）；**横屏主视觉**（首页 / 配方详情 banner）、编辑器默认样张、相机胶卷「公路旅行」
- **建议用途**：**横屏 hero 首选**；配方画廊「公路 / 旅行」封面；编辑器风景演示
- **备注**：原片尘点、划痕与颗粒为胶片扫描风格；左上角有极小路牌，无品牌、无文字主体；无压缩伪影。

### 07 · coast-morning-haze.jpg

- **画面**：葡萄牙佩尼谢的雾中海崖，橙红多肉植物在虚焦前景形成色块，岩壁与浪花在中景层层退去，上半部大面积灰白雾气留白。低饱和冷调、层次柔和，是「海雾 / 冷调青」的绝佳竖构图。
- **摄影师**：Ilse Stokking（[@tostilse](https://unsplash.com/@tostilse)，Netherlands）
- **来源页面**：<https://unsplash.com/photos/a-foggy-day-at-a-rocky-cliff-overlooking-the-ocean-TRvdrmqA6hQ>
- **图片直链**：<https://images.unsplash.com/photo-1640863750150-0f99f05496db>
- **许可**：Unsplash License（免费；非 Unsplash+）
- **下载日期**：2026-12-27
- **原图 → 交付**：2848×4288 → 1328×2000（≈2:3 竖），229.6 KB，q86
- **拍摄信息**：Peniche, Portugal；原图 2848×4288
- **建议配方 / 场景**：`海雾 400`（低饱和冷青）／`冷调 青`；配方画廊「海雾 / 冷调」封面、冷色滤镜对比（雾感与低对比）、相机胶卷「山海卷」
- **建议用途**：竖屏 4:5 / 3:4 卡片（上方留白可放标题）；编辑器风景样张；主视觉备选（竖）
- **备注**：前景虚焦为拍摄手法；无文字、无品牌；雾气平滑区域无明显色带。

### 08 · cafe-amber-room.jpg

- **画面**：暖黄墙纸、百叶窗与壁灯的老派咖啡馆/餐厅内景；逆光窗格把桌面与沙发勾出暖边，前景虚化的桌面与椅背制造纵深。整幅像「暖房」配方的实体化：琥珀色、木色、柔和窗光。
- **摄影师**：Oleksii Piekhov（[@opiekhov](https://unsplash.com/@opiekhov)，Kyiv, Ukraine）
- **来源页面**：<https://unsplash.com/photos/a-dimly-lit-room-with-tables-and-benches--HoZKukBvRo>
- **图片直链**：<https://images.unsplash.com/photo-1691435378734-dd84726063bc>
- **许可**：Unsplash License（免费；非 Unsplash+）
- **下载日期**：2026-12-27
- **原图 → 交付**：4160×6240 → 1333×2000（2:3 竖），229.2 KB，q86
- **拍摄信息**：FUJIFILM X100V · 23mm · f/2.0 · 1/100s · ISO 500 · Kyiv, Ukraine；原图 4160×6240
- **建议配方 / 场景**：`暖房 400`（琥珀 + 木材 + 钨丝灯）／`午后 250`；配方画廊「暖房」标志图、相机胶卷「暖房卷」、咖啡馆场景 demo
- **建议用途**：竖屏 4:5 / 3:4 卡片；编辑器暖调样张；暖房配方详情头图
- **备注**：桌面调料瓶等小物不构成可读品牌；无文字、无水印。

### 09 · cafe-morning-cup.jpg

- **画面**：一只素白陶瓷杯放在暖色木桌上，晨光把杯影拉成一道长斜影，木纹与柔和阴影占据大面积画面。极简、安静、暖调，是「下午 / 静物 / 暖房」系列最干净的留白卡。
- **摄影师**：Howard Bouchevereau（[@howardbouchevereau](https://unsplash.com/@howardbouchevereau)，France）
- **来源页面**：<https://unsplash.com/photos/a-white-cup-casting-a-shadow-on-a-wooden-surface-YgGcvu9tyKA>
- **图片直链**：<https://images.unsplash.com/photo-1761384595903-9b339edd72ed>
- **许可**：Unsplash License（免费；非 Unsplash+）
- **下载日期**：2026-12-27
- **原图 → 交付**：4695×7042 → 1200×1800（2:3 竖），364.7 KB，q86
- **拍摄信息**：FUJIFILM X-T5 · 56mm · f/1.2 · 1/1250s · ISO 125；原说明「Morning Coffee」
- **建议配方 / 场景**：`暖房 400` / `静物 100`（奶油木色）；静物 / 咖啡配方封面、滤镜前后对比（木色暖调与阴影层次）、下午茶主题卡片
- **建议用途**：竖屏 4:5 / 3:4 卡片；编辑器静物样张；相机胶卷「静物卷」
- **备注**：杯身无 logo；无文字、无水印；画面柔和但有木纹细节，无压缩块。

### 10 · arch-silver-shadow.jpg

- **画面**：浅灰白砖砌的曲面建筑在正午顶光下投出利落的黑色斜影，左侧弧墙与右侧圆角体块形成对角张力；本身近乎单色，是「黑白 / 高反差 / 几何」的完美底片，也可直接用于降饱和演示。
- **摄影师**：Sebastian Schuster（[@sschusterphotoart](https://unsplash.com/@sschusterphotoart)）
- **来源页面**：<https://unsplash.com/photos/curved-modern-architecture-with-brickwork-TnyEb8oPdsk>
- **图片直链**：<https://images.unsplash.com/photo-1793666388289-6136d67ab963>
- **许可**：Unsplash License（免费；非 Unsplash+；Unsplash「Architecture」主题收录）
- **下载日期**：2026-12-27
- **原图 → 交付**：3888×5184 → 1120×1600（≈7:10 竖），594.0 KB，q82（左右各裁约 3.3% 以控制体积，见 §6.3）
- **拍摄信息**：Panasonic DC-G9 · 43mm · f/13 · 1/1000s · ISO 200；Unsplash 说明「Modern architecture」
- **建议配方 / 场景**：`银盐 400`（高反差黑白）／`高反差几何`；配方画廊「黑白建筑」封面、滤镜对比（彩转黑白 / 对比度）、相机胶卷「银盐卷」
- **建议用途**：竖屏 3:4 / 4:5 卡片；黑白配方主视觉备选；编辑器高反差样张
- **备注**：画面本身无文字、无品牌；因满幅细砖纹理信息量极大，为满足 600 KB 上限做了轻微裁边并将长边设为 1600 px，构图（双弧 + 斜影）完整保留。

### 11 · flowers-rainy-window.jpg

- **画面**：雨天窗台上的三只玻璃花瓶：中间插着野花，两侧为空瓶；玻璃上的雨滴与窗外灰绿树影构成柔和的低对比画面。冷灰绿中透一点枯橙，是「柔调 / 静物 / 雨天」的横屏 editorial。
- **摄影师**：Tanya Barrow（Unsplash 显示名「T」，[@tanyabarrow](https://unsplash.com/@tanyabarrow)，Southern England）
- **来源页面**：<https://unsplash.com/photos/flowers-sit-in-a-vase-by-a-window-lSmt56C8HzU>
- **图片直链**：<https://images.unsplash.com/photo-1752051665154-e9d5ad6a0519>
- **许可**：Unsplash License（免费；非 Unsplash+）
- **下载日期**：2026-12-27
- **原图 → 交付**：2976×1984 → 2000×1333（3:2 横），327.8 KB，q86
- **拍摄信息**：Canon EOS 77D · 28mm · f/6.3 · 1/250s · ISO 100；原图 2976×1984
- **建议配方 / 场景**：`柔调花卉`（灰绿低饱和）／`富士 Classic Chrome`（低饱和、柔对比）；配方画廊「柔调 / 花卉」封面、滤镜对比（低饱和与冷暖偏移）、横屏 editorial
- **建议用途**：横屏主视觉备选 / 配方详情横幅；竖屏卡片可从中间裁 4:5（花瓶主体居中）；编辑器静物样张
- **备注**：玻璃与雨滴细节自然；无文字、无品牌。

### 12 · train-dusk.jpg

- **画面**：哥德堡 Majorna 的黄昏电车轨道：青蓝天色过渡到地平线橙红光带，两侧树影与暖色球形路灯形成对称纵深，轨道在暖橙色路面上交汇。无车辆抢镜、无品牌文字，是「城市黄昏 / 旅行 / 电影感」的横屏主视觉。
- **摄影师**：Jeet Datta（[@nordicnomad](https://unsplash.com/@nordicnomad)，Europe）
- **来源页面**：<https://unsplash.com/photos/a-train-track-at-night-with-lights-on-BG8kTuWhAGw>
- **图片直链**：<https://images.unsplash.com/photo-1717457665691-c9347ea5347f>
- **许可**：Unsplash License（免费；非 Unsplash+）
- **下载日期**：2026-12-27
- **原图 → 交付**：6960×4640 → 2000×1333（3:2 横），358.7 KB，q86
- **拍摄信息**：Canon EOS M6 Mark II · 29mm · f/5.6 · 1/25s · ISO 10000 · Majorna, Gothenburg, Sweden
- **建议配方 / 场景**：`电影感 500T`（青蓝暮色 + 暖灯）／`柯达金 200`（橙红高光）；**横屏主视觉**（首页 / 旅行专题）、配方画廊「电影感」封面、相机胶卷「旅行 / 通勤卷」
- **建议用途**：**横屏 hero 首选**；编辑器风景 / 夜景过渡样张；滤镜对比（钨丝灯暖 vs 暮色蓝）
- **备注**：标题沿用文件名 `train-dusk`，实拍为有轨电车轨道与接触网；远处路牌/站牌文字极小不可读，无品牌；暗部噪点为高 ISO 拍摄风格，无明显色带。

### 13 · bw-silver-gaze.jpg

- **画面**：16:9 横幅黑白特写：男性半张脸从深黑中浮现，一只眼睛与眉骨被硬光勾出，粗颗粒覆盖全幅，左侧大面积暗部留白。张力强、极适合「银盐」配方主视觉与宽幅 banner。
- **摄影师**：Pierre Borthiry（Peiobty，[@peiobty](https://unsplash.com/@peiobty)，France）
- **来源页面**：<https://unsplash.com/photos/a-black-and-white-photo-of-a-mans-face-78_pNLBS2YQ>
- **图片直链**：<https://images.unsplash.com/photo-1739619285912-d34c8c707208>
- **许可**：Unsplash License（免费；非 Unsplash+）
- **下载日期**：2026-12-27
- **原图 → 交付**：4233×2381 → 2000×1125（**16:9 横**），466.4 KB，q86
- **拍摄信息**：SONY ILCE-7M4 · 50mm · f/1.2 · 1/400s · ISO 80；摄影师说明「数字黑白 + 后期添加颗粒」
- **建议配方 / 场景**：`银盐 400`（高反差颗粒）／`银盐 1600`（粗颗粒）；**银盐配方主视觉 / 16:9 banner**、滤镜对比（黑白对比与颗粒）、相机胶卷「银盐卷」
- **建议用途**：**横屏 hero 首选**（配方详情页、银盐主题页）；编辑器黑白样张；宽幅卡片
- **备注**：颗粒为摄影师后期添加（非 AI、非胶片扫描）；无文字、无品牌；暗部大面积压黑是有意风格，压缩后无明显色带。

### 14 · bw-film-portrait.jpg

- **画面**：黑白胶片人像：金发女性着黑色上衣，侧身靠在混凝土墙前，目光望向画外；柔和自然光、细密胶片颗粒与墙面肌理带来克制的纪实感。与 `bw-silver-gaze` 的强反差形成「一静一动」的黑白组合。
- **摄影师**：Uliana Semenova（[@ulyyyanka](https://unsplash.com/@ulyyyanka)，Young film photographer）
- **来源页面**：<https://unsplash.com/photos/a-black-and-white-photo-of-a-woman-5wh52i-AWPM>
- **图片直链**：<https://images.unsplash.com/photo-1707749172027-1e0dc1a3113e>
- **许可**：Unsplash License（免费；非 Unsplash+）
- **下载日期**：2026-12-27
- **原图 → 交付**：6774×4492 → 1800×1194（≈3:2 横），491.6 KB，q86
- **拍摄信息**：胶片扫描（NORITSU KOKI EZ Controller）；原图 6774×4492
- **建议配方 / 场景**：`银盐 400`（自然胶片颗粒）／`黑白人像`；配方画廊「银盐 / 黑白人像」、滤镜对比（黑白肤色与墙面层次）、相机胶卷「人像卷」
- **建议用途**：横屏 editorial（配方详情、文章头图）；竖屏 4:5 裁切（人物位于画面中右，裁切安全）；编辑器黑白样张
- **备注**：自然胶片颗粒与轻微灰尘；无文字、无品牌。

---

## 4. 配方 × 场景搭配矩阵

> 配方名按需求中的示例命名（`柯达金 200`、`暖房`、`银盐` 等），作为**建议映射**；产品内实际配方如为其他名称，按观感对应即可。每张样片建议在 UI 中标注 1–2 个「推荐配方」chip。

| 建议配方（占位名） | 观感关键词 | 首推样片 | 备选样片 | 最适合的界面 / 场景 |
| --- | --- | --- | --- | --- |
| 柯达金 200 | 暖金、奶油高光、青蓝阴影 | portrait-window-light | road-film-drive、portrait-golden-backlight、cafe-morning-cup | 配方画廊「暖调」封面；人像对比；相机胶卷「金调」 |
| 暖房 400 / 暖房 | 琥珀、木色、钨丝灯、室内 | cafe-amber-room | cafe-morning-cup、portrait-amber-shadow、portrait-window-light | 配方画廊「暖房」标志图；咖啡馆场景；暖调前后对比 |
| 柯达 Portra 400 | 柔和肤色、粉调高光、细腻 | portrait-window-light | portrait-amber-shadow、flowers-rainy-window | 人像配方；编辑器人像样张 |
| 银盐 400 / 银盐 1600 | 黑白、颗粒、高反差 / 灰阶 | bw-silver-gaze | arch-silver-shadow、bw-film-portrait | 银盐配方主视觉；黑白前后对比；银盐卷 |
| 电影夜行 800 | 青蓝 + 霓虹红、雨夜高光 | night-neon-street | night-neon-puddle、train-dusk | 夜行卷；夜拍配方封面；雨夜对比 |
| 夜色 800T / 霓虹 1600 | 品红 / 青蓝霓虹、倒影、高饱和 | night-neon-puddle | night-neon-street | 4:5 竖卡；霓虹滤镜对比；夜行卷 |
| 海雾 400 / 冷调青 | 低饱和冷青、雾气、留白 | coast-morning-haze | flowers-rainy-window、arch-silver-shadow | 冷调配方封面；雾感/低对比对比；山海卷 |
| 公路 400 / 山野 | 暖岩、青蓝海、中画幅颗粒 | road-film-drive | train-dusk、coast-morning-haze | 首页横屏 hero；公路旅行专题；编辑器默认样张 |
| 电影感 500T | 青蓝暮色、暖灯、钨丝灯对比 | train-dusk | portrait-golden-backlight、night-neon-street | 首页/专题横屏 hero；黄昏场景；旅行卷 |
| 柔调花卉 / 奶油 | 灰绿、低对比、柔光、雨滴 | flowers-rainy-window | cafe-morning-cup、coast-morning-haze | 柔调配方封面；静物/花卉专题；横屏 editorial |
| 高反差几何 / 黑白建筑 | 硬光斜影、砖墙肌理、近乎单色 | arch-silver-shadow | bw-silver-gaze | 建筑/黑白配方；彩转黑白对比；几何专题 |

### 4.1 相机胶卷（Camera Roll）分组建议

- **暖房卷**：cafe-amber-room → cafe-morning-cup → portrait-window-light → flowers-rainy-window
- **夜行卷**：night-neon-street → night-neon-puddle → train-dusk
- **山海 / 公路卷**：road-film-drive → coast-morning-haze → train-dusk
- **人像卷**：portrait-window-light → portrait-golden-backlight → portrait-amber-shadow → bw-film-portrait
- **银盐卷**：arch-silver-shadow → bw-silver-gaze → bw-film-portrait
- **静物卷**：cafe-morning-cup → flowers-rainy-window → cafe-amber-room

### 4.2 滤镜前后对比（Before / After）优先选片

| 样片 | 为什么适合做对比 | 建议对比维度 |
| --- | --- | --- |
| portrait-window-light | 暖窗光 + 奶油高光 + 自然肤色，差异一眼可见 | 暖调 / 肤色 / 高光滚降 |
| portrait-golden-backlight | 强逆光 + 高光溢出 + 暗部剪影 | 高光压制 / 光斑 / 暖金 |
| road-film-drive | 青蓝海 + 暖黄岩 + 胶片颗粒 | 青橙互补 / 颗粒 / 饱和 |
| night-neon-puddle | 品红/青蓝霓虹 + 倒影，高饱和 | 霓虹饱和度 / 高光 / 暗部降噪 |
| cafe-morning-cup | 大面积木色与长阴影 | 暖调 / 阴影层次 / 清晰度 |
| arch-silver-shadow | 近乎单色的砖墙与硬影 | 彩转黑白 / 对比 / 锐度 |
| coast-morning-haze | 低饱和雾景 + 橙红前景 | 冷调 / 去饱和 / 雾感 |
| train-dusk | 钨丝灯暖 vs 暮色蓝 | 白平衡 / 暖冷平衡 |

### 4.3 主视觉 / 编辑器样张推荐（2–3 张主推）

1. **road-film-drive.jpg**（2000×1333，横）：公路 + 海 + 胶片扫描，信息量与色彩最适合做首页/配方详情横屏 hero，也适合作为编辑器默认样张。
2. **bw-silver-gaze.jpg**（2000×1125，16:9 横）：强张力黑白特写，适合银盐配方页与宽幅 banner，左侧暗部可直接压标题。
3. **train-dusk.jpg**（2000×1333，横）：黄昏轨道 + 青橙互补，适合「电影感 / 旅行」主题横屏 hero。
4. 竖屏备选：**portrait-golden-backlight.jpg**（逆光人像，适合登录/引导页竖幅）、**night-neon-street.jpg**（夜行主题竖幅）、**cafe-amber-room.jpg**（暖房主题竖幅）。
5. 横屏 editorial 备选：**flowers-rainy-window.jpg**（柔调，适合留白与文字排版）。

### 4.4 卡片裁切适配建议

- **竖屏 2:3（1200×1800 等）→ 4:5 卡片**：上下各裁约 8.3%（保留 83.3% 高度）；本组人像面部均位于画面上半部安全区，`portrait-window-light`、`portrait-golden-backlight`、`portrait-amber-shadow`、`cafe-amber-room`、`cafe-morning-cup` 均可直接居中裁切。
- **竖屏 2:3 → 3:4 卡片**：上下各裁约 5.6%，更安全。
- **4:5 原生**：`night-neon-puddle.jpg` 已是 4:5，卡片无需裁切。
- **横屏 3:2（2000×1333）**：适合 16:9 / 2:1 banner（上下略裁）；`road-film-drive`、`train-dusk`、`flowers-rainy-window` 主体居中偏上，裁切安全。
- **16:9 原生**：`bw-silver-gaze.jpg` 可直接做宽幅 banner；主体在右侧，左侧为可压字的暗部。
- **7:10 竖屏**：`arch-silver-shadow.jpg` 介于 3:4 与 2:3 之间，适配 3:4 / 4:5 卡片时裁切量最小。

---

## 5. 界面落位速查

| 界面 | 首选样片 | 说明 |
| --- | --- | --- |
| 配方画廊封面（暖调） | portrait-window-light、cafe-amber-room、cafe-morning-cup | 奶油/琥珀/木色，统一下午与室内主题 |
| 配方画廊封面（夜拍） | night-neon-street、night-neon-puddle | 青蓝/品红霓虹，高识别度 |
| 配方画廊封面（银盐） | bw-silver-gaze、bw-film-portrait、arch-silver-shadow | 16:9 强张力 + 3:2 胶片人像 + 竖屏建筑 |
| 配方画廊封面（冷调/风景） | coast-morning-haze、road-film-drive、train-dusk | 雾青 / 青橙 / 暮色蓝 |
| 配方画廊封面（柔调/静物） | flowers-rainy-window、cafe-morning-cup | 灰绿低对比 + 暖木长影 |
| 相机胶卷 | 全 14 张（按 §4.1 分卷） | 9 竖 5 横，覆盖 4:5 / 3:4 / 2:3 / 3:2 / 16:9 |
| 滤镜前后对比 | §4.2 的 8 张 | 每张都有明确的色偏/对比/高光差异 |
| 编辑器默认 / 空状态 | road-film-drive、portrait-window-light、train-dusk | 横竖各一，避免默认样张只有一种构图 |
| 登录 / 引导页 | portrait-golden-backlight（竖）、bw-silver-gaze（横） | 情绪强、留白可压字 |
| 分享卡片 / 水印预览 | cafe-morning-cup、portrait-window-light | 干净、主体明确、不易裁坏 |

---

## 6. 处理与质检记录

### 6.1 处理流程

1. **选片**：使用 Unsplash 搜索/公开页面找到候选（关键词覆盖人像、夜景、海岸、咖啡、建筑、花卉、列车、黑白），逐条核对摄影师、来源页、原始尺寸与许可字段（`premium=false`、`plus=false`）。
2. **原图下载**：通过 `images.unsplash.com` CDN 以 `?fm=jpg&fit=max&w=2600&q=92` 下载 2600 px 宽的高质量 JPEG（浏览器 UA），存于工作区外临时目录；未使用任何抓取工具或付费图库。
3. **重采样与编码**：Pillow 12.3（`ImageOps.exif_transpose` → RGB → LANCZOS 重采样至目标长边）；JPEG `quality` 82–86、`optimize=True`、`progressive=True`；保存时**不写入 EXIF/ICC**，剥离全部元数据（保护隐私与减小体积）。
4. **尺寸策略**：竖屏长边 1800 px（横幅/hero 2000 px；`arch-silver-shadow` 1600 px）；在 200–600 KB 区间内优先取最高 quality。
5. **质检**：全部 14 张用 `read_image` 逐张检查（构图、肤色、文字/品牌、水印、压缩伪影、暗部/高光是否出现色带或块效应）；对不合格的候选替换（见 §6.2）。
6. **落盘**：写入 `public/samples/*.jpg`；最终复核文件数量、尺寸、大小与合计（§6.3）。

### 6.2 目视检查与替换记录（关键决策）

| 候选 | 摄影师 / 来源 | 发现 | 处理 |
| --- | --- | --- | --- |
| 米兰电车 `hbzfXkHOQ_g` | Simone Daino | 画面氛围极佳，但电车车身与车头有大幅 **PRIMADONNA** 品牌广告与编号 | **弃用**；改用哥德堡黄昏轨道 `train-dusk.jpg`（无品牌、青橙暮色） |
| 霓虹巷摩托车 `Z0aBm6359Oo` | Hiep Duong | 横向构图与青/品红氛围很好，但画面中央有可读的 **MASSAGE / cơ sở massage / HOTEL** 霓虹招牌，调性偏杂 | **弃用**；夜景改用 `night-neon-puddle.jpg`（炫目倒影、无敏感语义） |
| 暖调窗台花瓶 `rheZVLZ8Vi8` | 光术 山影 | 暖窗花景可用，但更偏家居装饰、柔调气质不足 | 保留为备选；主选 `flowers-rainy-window.jpg`（灰绿雨窗 + 玻璃瓶，柔调更明确） |
| 黑白花瓶长曝光 `54MLxE6vV2k` | Katarzyna Kościelniak | 画面极美，但摄影师简介自称使用 AI 工具且无相机 EXIF，无法确认非 AI 生成 | **为保证「不使用 AI 生成图」而排除** |
| 黑白纪实 `LUwlCLwenEc` | Anna Mould | 35mm 纪实质感很好，但主体为殡葬店门面（FUNERAL DIRECTORS），题材偏沉重 | **弃用**；黑白人像改用 `bw-film-portrait.jpg` + `bw-silver-gaze.jpg` |
| 时代广场 `g8Sq1d9Lm98`、`lQTf_EUo6Fk` | Andre Benz | 大量广告牌与品牌文字 | **弃用** |
| `mGfUD56sh7E`、`rOW9EzKY0ks`、`0x4Nwq1zEeg`、`sq4PniIBfXM` 等 | — | 标注为 **Unsplash+**（付费许可） | **弃用**（不符合「免费可商用」要求） |
| 城市砖楼 `tMTiE34Hcsg` | benjamin lehman | 建筑本身不错，但画面含交通灯、路灯与较多街道元素，与全组编辑感不统一 | 备选；主选 `arch-silver-shadow.jpg`。其原图砖墙纹理过于密集（1600 px q82 仍 635 KB），主选通过 3.3% 轻裁解决 |
| 手持红书田野人像 `3ZkcVGfVNQA` | Ciocan Ciprian | 朱红书本与暖田野很贴合品牌色，但姿态偏「图库摆拍」 | 备选；主选更自然的 `portrait-window-light` / `portrait-golden-backlight` |
| 胶片人像 `q3V4_9AyhlE`（Kodak Portra） | Sasha Matveeva | 成片优秀（2000×1342，493 KB），但会令「人像」达到 4 张，超出 2–3 张建议 | **备选**（若需 Portra 主视觉或增加第 4 张人像，可直接换用） |
| 苏黎世铁轨 `UXgvhD2x_zQ` | Ilia Bronskiy | 城市暮色与列车均好，但左下角有可读企业字样，且氛围偏灰暗 | 备选；主选 `train-dusk.jpg` |
| 黄昏车轨 `t-tracks` 试片、`vZNyrikOLWE`、`Wnh9eG3drig` | Ilia Bronskiy / Michael Förtsch / Maxim Tolchinskiy | 车轨/列车候选横向比较：`Wnh9eG3drig` 为红色拖影抽象（过于实验）；`vZNyrikOLWE` 为站场记录感；`train-dusk`（哥德堡）色彩与对称性最佳 | 仅保留 `train-dusk.jpg` |

**逐张目视结论**：14/14 均未发现水印、Logo 叠加、压缩块、明显色带或异常裁切；肤色自然、构图主体完整。`portrait-golden-backlight` 的柔和与高光溢出属拍摄风格；`arch-silver-shadow` 在 q82 下砖缝仍清晰、无糊块；`bw-silver-gaze` 的颗粒为后期风格；`train-dusk` 与 `night-neon-*` 的暗部噪点为高 ISO/夜景拍摄特征。

### 6.3 尺寸与大小偏差说明（与「200–600 KB」的差异）

| 文件 | 交付 | 说明 |
| --- | --- | --- |
| portrait-golden-backlight.jpg | 1334×2000 · **188.9 KB** | 逆光剪影 + 大面积平滑高光，本身高频细节极少；在 2000 px 长边、q86、4:4:4 最高质量下仍仅 189 KB（继续加大尺寸/质量将超出「长边 ≤2000、quality ≤86」约束）。画质与清晰度正常，体积更小对加载有利。 |
| arch-silver-shadow.jpg | 1120×1600 · **594.0 KB** | 满幅细砖纹理信息量极大（1350×1800 q84 达 869 KB）。为控制在 600 KB 内，将 3:4 画面左右各轻裁 3.3%（1200→1120 宽）、长边定为 1600 px、q82；构图完整、砖缝清晰、无块效应。 |
| 其余 12 张 | 1800–2000 px · 229.2–506.2 KB | 全部落在 200–600 KB 区间内。 |

> 合计 **5,203.2 KB（5.08 MB）**，低于 10 MB 上限；若后续替换高细节样片，建议以本次平均 ~370 KB/张估算预算。

### 6.4 内容与文字审查（逐张）

| 文件 | 可读文字 / 品牌 | 内容备注 |
| --- | --- | --- |
| portrait-window-light | 无 | 暖光女性人像，自然肤质；无不当内容 |
| portrait-golden-backlight | 手臂个人纹身（深色文字，非品牌） | 逆光人像；天空高光溢出为风格；无不当内容 |
| portrait-amber-shadow | 无 | 男性艺术人像，肩部裸露；无不当内容；如渠道保守可替换 |
| night-neon-street | 街景招牌：「雷門 / Kaminarimon Gate」「HOTEL WING」「自転車専用」「雷門地下駐車場」等日文店招 | 真实东京街景环境文字；无广告主体、无冒犯内容；非水印 |
| night-neon-puddle | 霓虹招牌：「SPA / DIAMOND SPA」、火锅、茶餐厅、酒店等中文店招 | 真实夜街环境文字；无广告主体、无冒犯内容；非水印 |
| road-film-drive | 左上极小路面标识（不可读） | 胶片扫描尘点/颗粒为原片风格；无品牌 |
| coast-morning-haze | 无 | 雾气海崖；无不当内容 |
| cafe-amber-room | 无清晰可读文字 | 老派咖啡馆内景；无品牌 |
| cafe-morning-cup | 无（杯身无 logo） | 极简静物；无不当内容 |
| arch-silver-shadow | 无 | 抽象建筑几何；无不当内容 |
| flowers-rainy-window | 无 | 雨窗野花静物；无不当内容 |
| train-dusk | 远处路牌/站牌极小不可读；无品牌 | 黄昏轨道；高 ISO 暗部噪点为拍摄风格 |
| bw-silver-gaze | 无 | 黑白男性特写；颗粒为后期添加（非 AI）；无不当内容 |
| bw-film-portrait | 无 | 黑白胶片人像（Noritsu 扫描）；自然颗粒；无不当内容 |

> 结论：**无可见水印、无叠加 logo、无广告主体、无冒犯或不当内容**。两张夜景含真实街景招牌文字（属于「夜晚城市街头」题材的天然组成部分），如需「零可读文字」的严格版本，可将 `night-neon-street.jpg` / `night-neon-puddle.jpg` 替换为无招牌的车流长曝光或城市天际线（当前版本仍建议保留，视觉价值最高）。

---

## 7. 许可与合规注意事项（给产品/法务的说明）

### 7.1 许可结论

- 14 张全部来自 Unsplash，逐张核对为 **Unsplash License** 免费图（`premium=false`、`plus=false`，`asset_type=photo`）；**没有**使用 Unsplash+、Getty Images、视觉中国、Shutterstock 等付费/版权图库，也**没有**使用 AI 生成图像。
- **Unsplash License 允许**：免费下载、复制、修改、分发、公开表演与商业使用；**不要求署名**（署名是礼貌与溯源，建议保留）。
- **Unsplash License 不允许**：
  1. 将照片**原样或仅作轻微修改后单独出售**（例如把 14 张图打包当素材包卖）；
  2. **汇编 Unsplash 图片以复制类似或竞争的图库服务**（例如做一个可下载的 Unsplash 替代站）；
  3. 暗示摄影师、人物或品牌为产品背书。

### 7.2 本项目的使用评估

- Atelier 67 是相机/影像 app，样片库作为**产品功能的一部分**（配方演示、胶卷浏览、滤镜对比、编辑器素材）内置展示，**不是**一个对外售卖或提供原图下载的图库服务；这属于 Unsplash License 允许的「在应用中使用照片」，合规。
- 建议**不要**在 app 内提供「一键下载原始样片包 / 导出无水印原图」之类功能；编辑器导出的是用户自己的照片，不涉及样片转售。
- 如未来将样片用于**广告投放、应用商店宣传图、品牌联名物料**，建议再复核（尤其涉及人物肖像与街景招牌的额外权利，见 §7.3–7.4）。

### 7.3 肖像权 / 其他权利（重要）

- Unsplash License 只覆盖**摄影作品的著作权**，不包含肖像权（model release）、商标权、建筑/艺术品等其他权利。样片用于 app 内功能演示/氛围展示风险很低；但**不要将人物肖像暗示为 Atelier 67 / Sony 的代言或推荐**（例如不要在人物脸旁放「代言人」「官方推荐」等文案）。
- 如用于付费广告或大规模宣传，建议替换为已获肖像授权的素材或咨询法务；demo 阶段使用本组样片无需额外授权。
- `portrait-amber-shadow.jpg` 含肩部裸露，属艺术人像；如发行渠道审核较严，可换为 `portrait-window-light.jpg` 或备选 `q3V4_9AyhlE`。
- `bw-film-portrait.jpg`、`portrait-*` 等含真实人物；建议在「关于 / 版权」页保留摄影师 credit 与来源，避免误认为 app 自有作品。

### 7.4 街景招牌与品牌文字

- `night-neon-street.jpg`（东京浅草）与 `night-neon-puddle.jpg` 含真实店招/酒店招牌（如「HOTEL WING」「DIAMOND SPA」及中文、日文店名）。这些是**街景环境文字**，不是水印，也不是画面主体或广告植入；Unsplash License 允许使用该照片，但商标本身仍归各自权利人。
- 用于 app 内样片展示/滤镜演示属于描述性、非商业推广使用，风险低；建议**不要**将这两张图裁成以招牌为视觉中心的广告图，也不要暗示品牌合作。
- 本组已主动排除含大幅品牌广告的候选（PRIMADONNA 电车、时代广场广告牌、MASSAGE/HOTEL 巷景），以降低品牌与调性风险（§6.2）。
- 如果产品要求「完全无任何可读品牌/店名」，可把两张夜景替换为无招牌的车流长曝光/城市天际线；本清单保留它们是因为其夜景质感与题材覆盖最佳。

### 7.5 署名（Credit）与建议在 app 内展示的文案

- Unsplash License **不强制署名**；但本清单与项目记录保留完整摄影师、来源页与许可，便于审计与善意署名。建议在 app「设置 → 关于 → 样片版权」或「样片库说明」页展示：

> **Sample Photography Credits**  
> Sample photos are sourced from Unsplash and used under the Unsplash License (free for commercial and non-commercial use; resale or competing image-library use is not permitted).  
> Photography by: Roman Manshin, Guillaume Bolduc, Roman Laschov, Valentin Beauvais, Ryiin C, Annie Spratt, Ilse Stokking, Oleksii Piekhov, Howard Bouchevereau, Sebastian Schuster, Tanya Barrow, Jeet Datta, Pierre Borthiry, Uliana Semenova — via Unsplash.  
> Images have been resized and recompressed for Atelier 67 demo use; no watermarks or overlays were added.

- 中文版可选：

> **样片来源说明**  
> 本应用内样片选自 Unsplash，依 Unsplash License 使用（可免费商用与改编；不得原样转售或用于搭建竞品图库）。摄影师：Roman Manshin、Guillaume Bolduc、Roman Laschov、Valentin Beauvais、Ryiin C、Annie Spratt、Ilse Stokking、Oleksii Piekhov、Howard Bouchevereau、Sebastian Schuster、Tanya Barrow、Jeet Datta、Pierre Borthiry、Uliana Semenova。样片已按 app 展示规格重采样与压缩，未添加水印。

- 每个摄影师主页链接见 §3；来源页 URL 已逐张记录。

### 7.6 记录留存

- 本文档即为素材来源与许可台账（文件名 ↔ 摄影师 ↔ 来源页 ↔ 直链 ↔ 许可 ↔ 下载日期 ↔ 处理方式）。  
- 若后续替换/新增样片：请保持 `public/samples/` 命名规范（kebab-case），并在本表补齐记录；继续只选用 Unsplash License / Pexels License / CC0 等免费可商用来源，排除 Unsplash+、付费图库与 AI 生成图。

---

## 8. 备选池（未入库，可二次选片）

| 候选 | 摄影师 | 来源页面 | 原图 / 说明 | 未入库原因 |
| --- | --- | --- | --- | --- |
| `q3V4_9AyhlE` | Sasha Matveeva | <https://unsplash.com/photos/a-young-woman-with-blonde-hair-in-a-blue-sweater-q3V4_9AyhlE> | 5456×3660，Nikon F5 / Kodak Portra，2000×1342 约 493 KB | 人像数量已满 2–3 张；若需「Portra 胶片人像」横屏主视觉可换用 |
| `rheZVLZ8Vi8` | 光术 山影（@mrtiger） | <https://unsplash.com/photos/a-vase-of-flowers-sits-beside-a-window-rheZVLZ8Vi8> | 5265×7894，暖窗红/粉绣球 | 柔调气质不如 `flowers-rainy-window`；保留为暖房花卉备选 |
| `Z0aBm6359Oo` | Hiep Duong | <https://unsplash.com/photos/motorcycle-on-neon-city-street-Z0aBm6359Oo> | 5978×3985，青/品红霓虹巷 + 摩托车 | 画面有 MASSAGE / HOTEL 招牌，调性风险 |
| `hbzfXkHOQ_g` | Simone Daino | <https://unsplash.com/photos/a-tram-travels-down-a-wet-street-at-dusk-hbzfXkHOQ_g> | 4720×5900，4:5 蓝调电车 | 电车带 PRIMADONNA 品牌广告 |
| `UXgvhD2x_zQ` | Ilia Bronskiy | <https://unsplash.com/photos/view-of-city-buildings-and-train-tracks-at-dusk-UXgvhD2x_zQ> | 2592×3888，苏黎世暮色铁轨 | 左下角有可读企业字样；氛围偏灰 |
| `tMTiE34Hcsg` | benjamin lehman | <https://unsplash.com/photos/large-brutalist-building-bathed-in-warm-sunset-light-tMTiE34Hcsg> | 4000×3000，粗野主义建筑 + 夕阳 | 与全组编辑调性略偏；街道元素多（交通灯等） |
| `3ZkcVGfVNQA` | Ciocan Ciprian | <https://unsplash.com/photos/woman-holding-a-red-book-in-a-field-at-sunset-3ZkcVGfVNQA> | 3253×4554，红书 + 金色田野 | 姿态偏图库摆拍；朱红概念可做下一期专题 |
| `54MLxE6vV2k` | Katarzyna Kościelniak | <https://unsplash.com/photos/a-silhouette-of-a-vase-with-flowers-54MLxE6vV2k> | 3761×5015，长曝光暖调花瓶 | 摄影师简介提及 AI 工具、无相机 EXIF，按「不用 AI 图」排除 |
| `Wnh9eG3drig` | Maxim Tolchinskiy | <https://unsplash.com/photos/a-blurry-photo-of-a-train-passing-by-Wnh9eG3drig> | 6000×4000，红色拖影列车（实验） | 抽象度较高，作为「列车/旅行」不如 `train-dusk` 直观 |
| `A8iFkTusQKw` | Vadim T | <https://unsplash.com/photos/sunset-over-a-railway-stations-platform-A8iFkTusQKw> | 站台日落 | 未下载/未目检，仅作方向记录 |

> 备选池仅作选片记录；如需替换，请重新核对许可并补录到 §3。

---

## 9. 复现与校验

### 9.1 下载与处理（参考命令）

```powershell
# 1) 下载 2600px 宽高质量 JPEG（示例：portrait-window-light）
curl.exe -sS -L -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36" `
  -o portrait-window-light-src.jpg `
  "https://images.unsplash.com/photo-1767439565605-628d6e875b7b?fm=jpg&fit=max&w=2600&q=92"
```

```python
from PIL import Image, ImageOps
import io

im = ImageOps.exif_transpose(Image.open("portrait-window-light-src.jpg")).convert("RGB")
w, h = im.size
long_side = 1800
if h >= w:
    size = (round(w * long_side / h), long_side)
else:
    size = (long_side, round(h * long_side / w))
out = im.resize(size, Image.LANCZOS)
out.save("public/samples/portrait-window-light.jpg", "JPEG",
         quality=86, optimize=True, progressive=True)  # 不传 exif/icc，自动剥离元数据
```

### 9.2 验收标准对照

| 要求 | 结果 |
| --- | --- |
| 约 12–14 张 | 14 张 |
| 每类至少 1 张；人像 2–3 张 | 人像 3；其余 7 类各 ≥1（夜景 2、山海/公路 2、咖啡/静物 2、建筑 1、花卉 1、城市黄昏/列车 1、黑白 2） |
| 2–3 张主视觉 | 横屏 3 张主推（road / bw-silver-gaze / train）+ 竖屏备选 3 张 |
| 输出到 `public/samples/`，kebab-case | 14 张全部在该目录，命名语义化 kebab-case；另附 `samples.json` 清单（非样片） |
| 长边 1600–2000 px | 1600（1 张）/ 1800（6 张）/ 2000（7 张） |
| JPEG q82–86，单张约 200–600 KB | q82–86；13/14 在 200–600 KB；`portrait-golden-backlight` 188.9 KB（见 §6.3） |
| 合计 <10 MB | 5.08 MB |
| 无裁死、主体居中/偏上 | 仅 `arch-silver-shadow` 左右各裁 3.3%；其余保留原生比例；主体均在安全区（§4.4） |
| 无水印、无品牌 logo/文字、无冒犯内容 | 逐张审查通过；两张夜景含街景环境招牌（§6.4、§7.4） |
| 逐张 `read_image` 检查 | 14/14 已检查并记录（§6.2–6.4） |
| 来源 / 摄影师 / 许可 / 日期 / 配方搭配 | 见 §2–§4；日期统一 2026-12-27 |
| 许可合规 | 全部 Unsplash License 免费图；非 Unsplash+ / Getty / AI（§7） |

---

## 10. 交付清单（按文件）

```
public/samples/
├── arch-silver-shadow.jpg          1120×1600   594.0 KB   Sebastian Schuster
├── bw-film-portrait.jpg            1800×1194   491.6 KB   Uliana Semenova
├── bw-silver-gaze.jpg              2000×1125   466.4 KB   Pierre Borthiry
├── cafe-amber-room.jpg             1333×2000   229.2 KB   Oleksii Piekhov
├── cafe-morning-cup.jpg            1200×1800   364.7 KB   Howard Bouchevereau
├── coast-morning-haze.jpg          1328×2000   229.6 KB   Ilse Stokking
├── flowers-rainy-window.jpg        2000×1333   327.8 KB   Tanya Barrow
├── night-neon-puddle.jpg           1440×1800   354.9 KB   Ryiin C
├── night-neon-street.jpg           1201×1800   252.8 KB   Valentin Beauvais
├── portrait-amber-shadow.jpg       1200×1800   497.5 KB   Roman Laschov
├── portrait-golden-backlight.jpg   1334×2000   188.9 KB   Guillaume Bolduc
├── portrait-window-light.jpg       1200×1800   341.1 KB   Roman Manshin
├── road-film-drive.jpg             2000×1333   506.2 KB   Annie Spratt
├── train-dusk.jpg                  2000×1333   358.7 KB   Jeet Datta
└── samples.json                    （元数据清单，22.4 KB，非样片；含 alt、配方、场景、裁切焦点与 sha256）
                                    图片合计     5,203.2 KB ≈ 5.08 MB（+ 清单 22.4 KB，仍 <5.11 MB）
docs/research/
└── asset-attribution.md            （本文件）
```

**结论**：14 张样片已就绪，覆盖全部题材与主视觉需求，许可清晰、来源可溯、体积可控；可直接进入配方画廊、相机胶卷、滤镜对比与编辑器演示的接入。若产品侧提供实际配方名清单，可将 §4 的占位名一一映射替换（无需改动图片文件）。

> 附：`public/samples/samples.json` 为前端可直接读取的元数据清单（`file / src / title / category / tags / description / orientation / aspect / width / height / sizeKB / photographer / source / image / license / recipes / scenes / roles / focalPoint / sha256`），`src` 已按 Vite 约定写成 `/samples/<file>`。该文件只含元数据，不含图片二进制，可被 `vite.config.ts` 的 `samples/*.jpg` 通配忽略；如团队已有统一 data 层，可忽略此文件、直接从本文档 §2–§4 转录。
