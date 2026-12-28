# Sony α6700 技术可行性与真机接入报告（历史 + v0.3 全系更新）

> **核实日期**：2026-12-27（α6700 单机型）/ **2026-12-28（v0.3 全系更新）** ｜ **适用机型**：ILCE-6700（α6700）为历史主体；v0.3 覆盖 Sony 全系 ｜ **产品**：Atelier 67 v0.3.0  
> **配套原始研究**：[`docs/research/sony-a6700-feasibility.md`](research/sony-a6700-feasibility.md)（约 3,570 字，41 个来源）  
> **v0.3 全系研究**：[`docs/research/sony-multicamera-connectivity.md`](research/sony-multicamera-connectivity.md)（约 3,700 字，48 个来源，2026-12-28 核实）  
> **证据标签**：`[已核实]` Sony 官方页面；`[第三方]` 开源 / 开发者自述，未独立复现；`[未知]` 需实机验证。  
> **原则**：本文不把“可能”写成“已支持”。所有真机写入、直连取图、固件升级均以书面授权与实机测试为准。

---

## v0.3 更新：方向调整与全系结论（2026-12-28）

> **本节优先于下文历史内容**。v0.3 已移除 App 内固件升级；α6700 单机型结论中被新研究修正的部分以本节为准。下文 §1–§7 保留作为 α6700 技术档案（固件相关章节仅作历史记录，不再是产品范围）。

**用户方向**：① 不做固件升级；② 保留 Wi-Fi / 蓝牙连接 Sony 相机、读取相机中已拍照片，并用 App 内创意外观编辑；③ 新增相机参数 + 自定义边框；④ 支持 Sony 全系。

**一句话结论**：“全系”今天能兑现的是**照片到手机之后的编辑**，不是“全系 App 内直连”。官方通道为 **Creators' App（CA，约 22 款）+ Imaging Edge Mobile（IEM，老机）**，均无第三方 API；App 内直连按机型分层，且需 Sony 授权 / 实机验证。

### 四档能力

| 档位 | 内容 | 证据 |
| --- | --- | --- |
| **可做（今天，无需 Sony 授权）** | 读卡器 / 系统相册 / 文件 / 系统分享导入；App 内创意外观 / LUT / 边框 / 导出；CA → 共享 / `CA_IMAGES` → 本 App；IEM → 相册 → 本 App；只读兼容性提示 | CA / IEM 官方文档；本机能力 |
| **演示 / 受控内测** | App 内 Wi-Fi / 蓝牙连接与相机读取为演示；真机直连先做 Android α6700（PTP/IP + SSH + BLE；社区项目最完整），再评估 A7R V / A7 V / ZV-E10；iOS 暂无已交付 α6700 读卡方案 | 第三方项目自述（SonyCompanion、MiniDiT、expo-sony-camera 等），非官方 |
| **待 Sony 授权** | Camera Remote Command 2.02（企业、约 50 款、唯一可能覆盖手机与老机的官方路径）；Camera Remote SDK 2.02 仅 Win / macOS / Linux、许可限「on your PC」，不能嵌入手机 | Sony 许可 / 官方页 |
| **不做** | App 内固件升级 / 刷机；BLE 传图；要求关闭访问认证；写机内存储 / 创意外观；未经实机验证就显示“已连接” | 产品决策 + 技术事实 |

### 关键事实（改写/新增，均见全系研究）

1. **机型分组**：A 强制 SSH 新机（α7 V、α7R VI、RX10 V——访问认证无 Off，PTP/IP 必须经 SSH 隧道；RX10 V 未列入 SDK / Command 2.02）；B CA 主力（α6700、α7C II / CR、ZV-E1、ZV-E10 II、ZV-1 II、α7R V、α7 IV、α7S III、α1 / α1 II、α9 III、RX1R III、FX3 / FX30 / FX2 等）；C IEM 过渡（α7C、α7 III、α7R IV、α9 II、ZV-E10、ZV-1、α6400 / α6600 / α6100、RX100 VII）；D ≤2018 旧机（IEM；旧 API 仅存量 PoC）；FX5 未列 CA / SDK / Command，单独评估。
2. **CA 不等于原图直出**：默认导入 2M / Proxy；须在 CA 与相机都设为「原始」。CA 图片在 `CA_IMAGES`，不一定自动进系统相册；可用 CA「共享」发到本 App（建议注册系统分享目标）。CA 支持 JPEG / RAW（Android）、JPEG / HEIF / RAW（iPhone / iPad）。**CA 与 IEM 互斥**。
3. **IEM 只传 JPEG**：RAW 会被转码，RAW+JPEG 仅传 JPEG；可选原尺寸 / 2M / VGA。
4. **2026 最大变化 = 强制 SSH**：α7 V / α7R VI / RX10 V 的访问认证菜单只有用户名 / 密码，没有 Off；SonyCompanion、MiniDiT 已真机实现 SSH 隧道。**产品不得要求用户关闭访问认证**，必须支持主机指纹校验与凭据安全存储。
5. **SDK / Command 2.02（2026-06-10）**：SDK 约 30 款、仅桌面、仅企业；Command 约 50 款（含 α6400 / α6600 / RX100 VII）、仅企业、许可「on your device」；RX10 V / FX5 均未列入；2027 年起 PTP2 部分机型可能失效；2026 年无移动端 SDK 或公开 API。中国大陆入口为 Sony「相机遥控工具包」。
6. **第三方直连实证有限**：α6700 最完整（Android：Wi-Fi / USB OTG 读卡、SSH、BLE、Creative Look 写入自述）；A7R V（列卡 / RAW）、A7 V（Mac）、ZV-E10（PTP/IP）有零散实证；iOS 未发现已交付 α6700 读卡方案；BLE 不传图。
7. **旧 Camera Remote API**：已于 2020-12 停止支持；公开资料未见旧 API `getContentData`（`SDIO_GetContentData` 属于 2026 Command）；老机仅适合存量 PoC，α6600 / α6400 / RX100 VII 更现实的是 IEM 接力或 Command 授权。
8. **固件**：已移出产品；移除不影响 Sony 授权资格与机型能力，但固件版本仍是兼容性前提（SDK / Command 只支持最新固件；CA 部分机型需固件升级）。因此保留**只读版本提示**，不提供 App 内升级、不引导刷机。

### 产品边界（与 README / PRODUCT / LEGAL 一致）

- App 内 Wi-Fi / 蓝牙连接与相机读取**当前为演示**；演示设备可切换 29 款机型，但不会发起真实会话。
- 今天真实可用：读卡器 / 相册 / 文件导入、CA / IEM 接力、创意外观 / LUT、边框、导出、SD 卡 ZIP（仅支持机型）。
- 不承诺全系直连、BLE 传图、照片机内 LUT、边充边拍、App 内固件升级；不要求关闭访问认证。
- 最小授权 / 实机路径：企业主体经 Sony 中国工具包申请 Command，范围限定「只读照片导入」；先做 Android α6700 PTP/IP + SSH 内测；实机建议 α6700、α7C II 或 α7 IV、α7 V、α6600 或 α6400、RX100 VII、RX10 V + iPhone。
- 旧 §4（固件升级）与 §2/§3 中「远程固件更新 / 固件引导」内容已被本节取代；仅作历史研究档案。

---

## 0. 一页结论

1. **a6700 不是开放相机。** 第三方报告其不提供旧版 Camera Remote API / ScalarWebAPI；现代控制与取图走 **PC Remote + PTP/IP（TCP 15740）** 或 **USB PTP**。Sony 官方 SDK 仅支持桌面 OS，Camera Remote Command 仅面向企业；**手机直连取图不是现成能力**。[1][2][3]
2. **今天最稳的真实闭环是**：读卡器 / 系统相册（含 Creators' App 导入）→ 本地 LUT / 配方 → 系统分享。[3][4]
3. **官方 LUT 是视频工具**：17 / 33 点 `.cube`、User1–User16、`/Private/Sony/PRO/LUT`、S-Log3 输入；PPLUT1–PPLUT4 可把 LUT 烧进视频；**照片没有机内 LUT**。[5][6][7]
4. **固件最新为 2.00（2025-06-10）**，官方仅两条通道：**Creators' App** 或 **SD 卡 `BODYDATA.DAT`**；电脑只用于下载 / 写卡。**Remote Firmware Update 未确认支持 a6700，不应假定可用**。[8][9][10]
5. **第三方直连已被部分实证**：darkgrade 用授权 SDK 经 Wi-Fi 在 a6700 上读取 355 项属性、改光圈 / ISO / WB、拍摄、列出并下载 JPEG / ARW；expo-sony-camera 在 Android UVC（720p30）与 PTP/IP live view 上有 a6700 实证，但无媒体浏览、仍属实验性。[11][12][13]
6. **PowerBox 不能作为产品依赖**：GPL-3.0、仅 FW 2.00、需电脑 USB 首次安装、修改固件字段、无完整恢复；其「外观」不是 Sony User LUT；照片 PPLUT 未验收且有黑屏返修记录；FTP 不稳定。[14][15][16]
7. **Atelier 67 的诚实定位（v0.3 更新）**：P0 做本地导入 + 创意外观 / LUT + 调色 + 边框 + 导出 + SD 卡包 + 全系机型目录 + 官方接力指南；P1 申请 Command 授权并做已验证机型（α6700 优先）的原生读片内测；**App 内不提供固件升级与远程写入**（旧版固件演示已于 v0.3 移除，上文第 4 条仅作历史研究记录）。

---

## 1. 能力矩阵（用户需求 × 现实 × 本产品）

| 能力 | a6700 现实 | 证据 | Atelier 67 v0.1 | 生产化前置条件 |
| --- | --- | --- | --- | --- |
| 无线取图 / 控制 | PC Remote + PTP/IP 15740；Wi-Fi Direct 或基础设施模式；需 Sony 认证 / SDK 或自研 PTP/IP | `[已核实]` PC Remote 支持 USB / Wi-Fi / Wi-Fi Direct；`[第三方]` SDK over Wi-Fi 与 PTP/IP 实证 | **演示**（连接、传输进度） | 企业申请 Camera Remote Command；原生 PTP/IP 插件；实机验证认证、重连、持续传输 |
| USB-C 取图 / 控制 | MSC / MTP / PC Remote / USB Streaming（UVC）；USB 3.2 5Gbps | `[已核实]` 模式；`[第三方]` Android UVC 720p30、Android PTP2 原型 | **演示** | Android USB Host PTP2 / UVC；iOS ImageCaptureCore；线材与机型矩阵 |
| 蓝牙 | 4.2：配对 / 自动重连、唤醒、定位 / 时间、关机连接、蓝牙遥控器（RMT-P1BT）；**不传照片** | `[已核实]`；`[第三方]` RMT-P1BT 快门 / AF / 变焦 / BULB | **演示**（配对状态与说明） | BLE 扫描 / 配对 / 凭据分发 PoC；实机验证 |
| 固件升级（App 内） | 官方仅 Creators' App / SD 卡；Remote Firmware Update 仅确认 ILX-LR1（SDK 1.13） | `[已核实]` 官方渠道；`[未知]` a6700 远程更新 | **演示流程 + 官方步骤引导**；不写真实相机 | 仅当 Sony 书面确认 a6700 支持并授权，才接入授权适配器；否则保持官方引导 |
| LUT 导入相机 | 17 / 33 点 `.cube`；`/Private/Sony/PRO/LUT`；User1–16；S-Log3；视频 | `[已核实]` | **真实**：生成 / 打包 SD 卡 ZIP + 步骤指南 | 仅需实机核对导入与播放 |
| 照片机内 LUT | **不支持**；照片只有 Creative Look / Picture Profile / WB | `[已核实]` | 不承诺；照片在 App 内后期套用 | 无（或等待 Sony 未来固件，不作规划） |
| 机内 Creative Look | 10 种 + 6 个 Custom Look；8 项参数；15 款 Sony 官方配方可经 Creators' App 导入 | `[已核实]` | **真实**：每枚配方附机内参考参数 + 复制；引导使用 Creative Look | 实机校对每枚配方的观感映射 |
| 本地导入 / 编辑 / 导出 | 不依赖 Sony 授权 | 本机实现 | **真实运行** | 真机原生相册权限与分享 / 保存测试 |
| 机内配方写入（Creative Look / WB） | 未公开兼容表；需授权后查 API | `[未知]` | 未实现；仅给出参数卡 | 授权后验证 API；写入失败可回退 |

---

## 2. 连接与传输

### 2.1 Wi-Fi 与 PTP/IP

- `[已核实]` a6700 支持 802.11a/b/g/n/ac（2.4 / 5 GHz）、Wi-Fi Direct 与基础设施模式；2.00 起移除 WEP / WPA，新增 WPA2 / WPA3。PC Remote 支持 USB、Wi-Fi 接入点与 Wi-Fi Direct；Wi-Fi Direct 的 SSID / 密码在 `PC Remote Function → Wi-Fi Direct Info` 查看；接入点模式通过 `Access Authen.` 用户名 / 密码 / 指纹访问，官方建议开启。[1][17][18]
- `[第三方]` a6700 不暴露旧 Camera Remote API / ScalarWebAPI（`http://相机IP:8080/sony/camera`）；PC Remote 走 **TCP 15740** 的 PTP/IP。[11][12] Wi-Fi Direct 可直连；基础设施模式下有实现经 SSH 隧道访问 `localhost:15740`（未在 a6700 完整验证）。[12]
- `[第三方]` darkgrade 于 2026-10-13 用已授权 SDK 在 a6700 上经 Wi-Fi（Access Authen On）读取 355 项属性、改光圈 / ISO / WB、拍摄、读取 AF 点与 OSD、列出并下载 6.18 MB JPEG 与 27.28 MB ARW。[13] 这是目前最有力的“a6700 Wi-Fi 取图 / 控制可行”证据，但**是桌面端授权 SDK，不是手机端方案**。
- `[第三方]` expo-sony-camera（MIT，0.2.1）在 a6700 上完成 PTP/IP 探测与 1 张 640×360 live view；其 Android UVC 在 Samsung / a6700 上实测 720p30、57 秒 1,725 帧；但其公开 API 无媒体浏览 / 删除，仍属实验性。[11]
- `[未知]` 手机端 PTP/IP 长时稳定性、后台与重连、iOS 本地网络权限、PTP2 在 2027 年后的影响。

**Atelier 67 的应对**：把“连接”做成可替换适配器；演示驱动只模拟状态机；真机驱动必须经过授权与实机验证。连接指南中把 Access Authen、PC Remote、Wi-Fi Direct 步骤写清，但**不声称当前演示会访问真实相机**。

### 2.2 蓝牙

- `[已核实]` 蓝牙 4.2：手机配对 / 自动重连、唤醒、定位 / 时间同步、`Cnct. while Power OFF`、蓝牙遥控器（RMT-P1BT 等）；Creators' App 通过蓝牙自动拉起 Wi-Fi。[19][20][21]
- **不传照片。** 媒体走 Wi-Fi 或 USB；BLE 负责配对、唤醒 / 拉起 Wi-Fi、位置、遥控。`[第三方]` darkgrade 在 a6700 上以 RMT-P1BT 完成蓝牙快门、AF、变焦、BULB；这是非官方遥控，不是 Sony 开放 API。[13]
- `[未知]` 第三方 app 通过 BLE 完成配对 / 凭据分发与自动重连在 a6700 上的可行性；Sony 的 BLE GATT 服务未公开。

**Atelier 67 的应对**：界面明确“蓝牙仅负责配对 / 唤醒 / 切换 Wi-Fi，不传照片”；演示中蓝牙连接只改变配对状态，不视为传输通道；照片导入仍要求 Wi-Fi 或 USB。

### 2.3 USB-C

- `[已核实]` USB-C 为 SuperSpeed USB 5Gbps（USB 3.2），支持 USB PD；`USB Connection Mode` 有 Sel. When Connect、USB Streaming、MSC、MTP、PC Remote。MSC 读卡、MTP 传图、PC Remote 遥控 / 取图；USB Streaming 为 UVC（MJPEG / YUV420，720p 仅 MJPEG；PCM 48 kHz / 16 bit 2ch），可边流边录卡，但禁用网络 / 蓝牙 / 回放，不能 PTP 控制。[22][23][24]
- **USB PD 充电需关机**；开机时 USB 只供电、不充电池（仍需装电池）。无 RJ45，可用 USB-C USB-LAN 适配器，或手机热点 tethering；不保证所有适配器。[24][25][26]
- `[第三方]` expo：Android UVC 可用；Android USB PTP2 可 live view / 快门 / JPEG，但自称 experimental；iOS 仅源码、无完整实机矩阵。[11]

**Atelier 67 的应对**：USB 作为“高速导入 / 固件建议通道”；界面明确说明“USB PD 仅关机充电”，不承诺边充边拍；原生 USB 取图为 P1。

---

## 3. 照片导入与相机控制

### 3.1 SDK / Command 对照

| 维度 | Camera Remote SDK | Camera Remote Command |
| --- | --- | --- |
| 形态 | 高阶 C++ API + 示例 | PTP 协议参考 + 示例代码 |
| a6700 | 1.09.00（2023-07-19）起支持；最新 2.02.00（2026-06-10） | 支持；仅最新固件；最新 2.02.00 |
| 接口 | USB / 有线 LAN / Wi-Fi（按机型 / API） | 同；PTP-IP 自 2024.1.0 |
| 运行环境 | macOS / Windows / Linux；**无 iOS / Android** | 协议级，可自研移动端（需确认） |
| 远程固件更新 | 1.13 加入；仅 ILX-LR1 | 2.00 加入；按机型，公开未知 |
| 授权 | 免费、可商用；**企业申请**；个人能否获批需向 Sony 确认 | 免费、可商用；**仅企业客户** |

来源：[2][9][27][28]。中国大陆入口为「索尼相机遥控工具包」：SDK 申请表 / Command 页面 / 扫码留资；页面定位企业 / 商业方案。[29]

**许可关键条款**：非独占、不可转让；SDK 限“在 PC 上安装使用”；Command 写“on your device”；不得逆向、修改、拆分、再分发、绕过保护；须取得用户对“使用本应用控制设备后可能失去 Sony 保修”的同意；不得暗示 Sony 官方 / 背书、须自行支持；受出口管制。[28][29]  
**PTP2 风险**：Camera Remote Command 2.02（2026-06-10）称“部分机型自 2027 年起可能无法使用 Camera Control PTP 2，不推荐使用”；名单在许可 README，a6700 是否受影响未知；**不要把 PTP2 写死为长期协议**。[2]

### 3.2 照片导入的诚实结论

> “手机直接连相机取片”今天只有三条路：
> ① **Sony Creators' App**（Wi-Fi / USB-C）→ 系统相册 → 本 app；
> ② **读卡器 / Files / Photos** → 本 app；
> ③ 企业授权 **Camera Remote Command** + 原生 PTP/IP / USB 插件（P1，需实机验证）。

官方 Creators' App 本身能稳定传图（尤其 USB-C，以及 2.00 的边拍边传 / 断点续传）[30][31]；但没有 LUT 库、照片编辑或 SD 卡 LUT 导出。**Atelier 67 与 Creators' App 是互补关系，而不是重复造传输轮子**：在官方通道尚未被授权替代前，用“Creators' App / 读卡器导入 + 本 app 调色导出”即可提供真实价值；P1 再把直连导入补齐。

### 3.3 开源方案能否复用？

| 项目 | 结论 |
| --- | --- |
| **expo-sony-camera**（MIT，0.2.1） | 可用于 Android UVC / PTP 原型与 Android USB PTP2 参考；无媒体浏览 / 删除 / 录像 / 属性控制；实验性，商用需复核 Sony 协议与 2027 风险。[11] |
| **FilmLab（haml3t-sudo/sony-app）** | **无 LICENSE**，PTP/IP 仅模拟器测试、未上真机 a6700；不可复用其代码。[32] |
| **PowerBox**（GPL-3.0） | 固件级插件平台，不能作为产品依赖；详见下节。[14][15] |
| **darkgrade**（Apache-2.0） | 用授权 SDK 的桌面 Console；最佳参考实现，SDK 不随仓库分发；不是手机方案。[13] |

---

## 4. 固件升级（历史研究；v0.3 已移出产品）

### 4.1 官方事实

- `[已核实]` 截至 2026-12-27，a6700 最新固件 **Ver. 2.00**，发布 **2025-06-10**；未检索到 2.01 / 3.00。[8][33]
- 2.00 更新：单文件夹上限 9,999 张；提升用户 LUT 画质；Wi-Fi 信号显示；固件更新通知；传输照片 / 视频时可以继续拍摄；断点续传；只传未传 / 追加视频（Creators' App ≥ 2.9.0）；直接上传 Creators' Cloud；移除 WPA / WEP，支持 WPA2 / WPA3；稳定性改进。[8][33]
- 官方渠道只有：
  - **Creators' App**：需登录；下载到手机再写入已初始化 SD 卡；电量 ≥ 51%；约 6 分钟；传输后可暂停，在 `Version → Software Update` 继续。[34]
  - **SD 卡**：电脑下载 `BODYDATA.DAT`（1,024,017,848 字节 ≈ 1.0 GB）→ 格式化卡 → 根目录、不改名、全卡仅一个 → 相机 `Version → Software Update` → 约 6 分钟 → 自动重启 → 核对 2.00。需 NP-FZ100 满电、电量 ≥ 51%、温度不过高、全程不断电 / 不拔卡。[8][9]
- **未找到 a6700 的电脑端刷机程序**：电脑只用于下载并写 SD 卡。

### 4.2 第三方远程固件更新的真实状态

- `[已核实]` **Remote Firmware Update**：SDK 1.13（2024-10-16）引入，兼容机型仅列 **ILX-LR1**；2.01 / 2.02 未扩展。Camera Remote Command 2.00（2025-06-23）也引入，但机型支持表在许可提供的 README / 命令参考内，公开资料未见 a6700。[9][27][28][35]
- **结论：a6700 不应假定可用**；须向 Sony 书面确认；即使可用，也要 SDK / Command 授权、最新固件与明确机型支持。不存在个人远程刷机授权。
- **第三方 App 能否合法安全升级？不能假定。** Sony 未授权第三方刷 `BODYDATA.DAT`；PowerBox / Pico 非官方且不提供完整固件恢复。**诚实方案**：只做版本识别、风险提示与官方渠道引导；不打包、不写入、不触发固件；若 Sony 书面确认并授权 a6700 Remote Firmware Update，再放入授权适配器评估。

### 4.3 Atelier 67 做了什么（以及为什么）

- **已实现（真实）**：固件中心展示当前 / 最新版本、2.00 更新记录、升级前检查清单（电量 > 51%、连接、温度 / 备份、保持前台）、官方 Creators' App 与 SD 卡分步指南、官方入口链接；当演示相机已是最新时显示「已是最新」。
- **演示（显式标注）**：为验证「检查 → 说明 → 清单 → 进度 → 成功」的升级体验，原型提供一段本机模拟的演示进度。界面在页头、提示条、流程卡与成功页反复标注「演示模式 / 不会写入真实相机 / 真机请走官方通道」；进度结束只更新本机演示相机版本，不触碰任何硬件。**这是原型 UX 验证用途；正式版不应提供模拟升级，只能走官方流程或授权适配器。**
- **为什么不直接刷？** 没有 Sony 授权与 a6700 支持证据；刷写失败可能导致相机无法工作，且涉及保修与法律风险；PowerBox 等非官方路径有变砖 / 数据丢失风险，不纳入产品。

---

## 5. LUT 与机内色彩

### 5.1 官方 LUT 规格（视频专用）

`[已核实]` 17 点或 33 点 `.cube`；User1–User16 共 16 槽；SD 路径 `/Private/Sony/PRO/LUT`；文件名 ≤ 63 个单字节字符（含 `.cube`）；SD / SDHC 显示 8.3 短名；Input 仅 `S-Gamut3.Cine/S-Log3` 或 `S-Gamut3/S-Log3`；AE Level Offset 0–2 EV。[5][6][7]

**监看 vs 烧录**：

- `Select LUT` + `Display LUT`：Log 拍摄 / 回放时在监视器预览；`Embed LUT File` 把 LUT 文件嵌入录制数据（不是烧进画面）。[7][36]
- **PPLUT1–PPLUT4**：直接以应用用户 LUT 的画面录制视频，即视频直出带 LUT；仅视频。[37]
- **照片没有 LUT**：相关菜单均标记 movie；照片只有 Creative Look、Picture Profile（PP1–11，含 S-Cinetone / HLG / S-Log3）与 WB。[5][6][38]

**Atelier 67 的 LUT 工作流**：在 App 内生成 / 下载 33³ `.cube`；导出时保证单字节短名（≤63 字符）；SD 卡 ZIP 内置 `Private/Sony/PRO/LUT`、`Atelier67_LUT_README.txt` 与映射表；拍照用户套用 LUT 后的 JPEG 由 App 渲染，不写相机。界面与文档反复说明「机内 LUT 仅用于 S-Log3 视频；照片不支持机内 LUT」。

### 5.2 Creative Look 与“云创式配方”的映射

`[已核实]` Creative Look：ST、PT、NT、VV、VV2、FL、IN、SH、BW、SE 共 **10 种**；**6 个 Custom Look 槽位**；可调 Contrast / Highlights / Shadows（-9..+9）、Fade（0..9）、Saturation（-9..+9）、Sharpness（0..9）、Sharpness Range（1..5，视频不可调）、Clarity（0..9）；BW / SE 不可调 Saturation；PP 非 Off 或 Log Shooting On（Flexible ISO）时 Creative Look 固定 `-`。[38] Sony 于 2026-08 上线 15 款免费配方，可在 Creators' App 中导入 a6700 的 Custom Look。[39][40]

| 配方要素 | a6700 机内 | 必须在 App 后期 / 约束 |
| --- | --- | --- |
| 基底风格 | Creative Look 10 种；可存 6 个 Custom Look | 无配方库 / 云同步 / 交易 |
| 对比 / 高光 / 阴影 / 褪色 | 8 项 Creative Look 参数 | 无颗粒、光晕、分离色调、HSL |
| 饱和度 / 色相 / WB | Saturation、WB Temp / Tint、PP、DRO | 无分色 HSL、无照片 3D 曲线 |
| 自定义曲线 / 3D LUT | 仅视频：User1–16 + PPLUT1–4 | **照片不可**；照片 LUT 只能在 app |
| 颗粒 / 暗角 / 强度 | 不支持 | App 渲染（导出时按分辨率重绘） |

**Atelier 67 的双轨模型**：每枚配方同时给出 App LUT 参数与 α6700 机内参考参数（Creative Look + 8 项微调）；界面明确「机内参数是观感近似映射，非精确 LUT 等价」，并提示可存入 Custom Look 1–6 或使用 Sony 官方配方。这样既尊重 α6700 的真实能力，也给用户一条“直出”和一条“后期”的完整路径。

---

## 6. PowerBox 专项结论（为何不纳入）

`[项目自述 / 源码]` PowerBox 是仅针对 ILCE-6700 FW 2.00 的开源插件平台（GPL-3.0，与 Sony 无关）：首次需用 USB 维护接口在电脑上安装持久化核心，之后经局域网 / Wi-Fi + 网页 4 位 PIN 管理插件；会修改固件字段；**无完整备份 / 固件恢复**；Pico 是需接线的硬件救砖方案，非普通用户方案；可能“无法启动、数据丢失、影响保修”。[14][15][16]

- **外观**：`looks` 不是写 Sony User LUT，而是把 `.cube` / DCP 拟合为 `.pblook` 参数并绑定自定义外观；照片 / 视频逐格式兼容未给出完整验收表。[14]
- **照片 PPLUT**：历史研究；装 CP 记录器后冷启动黑屏、无法进 MSC，机主反馈已维修；照片主图 LUT、取景、菜单均未验收，明确“不是可安装功能”。[15]
- **FTP**：原厂无 FTP；PowerBox 解锁隐藏 FTP 菜单；2026-12-07 issue 报告“第二次传输失效，需拔电池”；不纳入 app。[16]
- **核心 / 固件**：核心是插件运行时，可经网页 / USB 更新；**不是相机固件，不提供固件刷写 / 完整恢复**。[14]

**产品决策**：不依赖、不默认安装、不引导用户用 PowerBox 解决核心需求；文档中作为风险与替代路径记录。Atelier 67 的 LUT 能力只走官方 SD 卡路径与 App 内后期。

---

## 7. 实机测试清单

> 以下为真机阶段必须执行的最小测试集；每条需记录机型、系统版本、App 构建号、相机固件、连接模式与日志。

### 7.1 连接与传输（P1 前置）

- [ ] Android：USB-C 数据线 + PC Remote；系统弹窗授权；PTP 会话建立；列目录 / 下载 1 张 JPEG、1 张 ARW；持续 10 分钟不中断。
- [ ] Android：USB-C + MTP / MSC；系统文件访问；读取 DCIM。
- [ ] Android：Wi-Fi Direct（PC Remote）加入热点；PTP/IP 15740 握手；Access Authen On / Off 两种；获取 live view 或属性；下载 1 张 JPEG。
- [ ] Android：UVC 模式预览（与 PTP 互斥）；确认不影响相册导入路径。
- [ ] iOS：USB-C 主机模式 / ImageCaptureCore（iPhone 15+ / iPad USB-C）；读出 PTP 设备；下载 1 张 JPEG。
- [ ] iOS：Wi-Fi Direct 加入（NEHotspotConfiguration）；本地网络权限；PTP/IP 握手；实机确认。
- [ ] 蓝牙：系统配对、App 内扫描 / 配对、唤醒、自动重连；确认不传照片；RMT-P1BT 遥控是否可用（非必需）。
- [ ] 断开 / 重连：相机休眠、切换热点、拔线、App 后台 / 前台；记录恢复时间与失败提示。
- [ ] 与 Creators' App 互斥：确认同一时间只有一个 app 占用相机连接。

### 7.2 导入与导出

- [ ] 原生 Android：本地导入 JPG / PNG / WebP；EXIF 读取正确；重启后图库与预览仍显示。
- [ ] 原生 iOS：从“文件”或相册导入；HEIC 行为；超长文件名 / 大图（≥24MP）；内存与耗时。
- [ ] 导出原始尺寸 / 2048 / 1080；保存相册（`@capacitor-community/media`）权限弹窗与拒绝路径；分享回退。
- [ ] 导出 3 次连续操作；作品图库预览；重新编辑；删除原片级联提示与结果。
- [ ] 安全区 / 状态栏：iPhone 刘海 / 灵动岛、iPad、Android 挖孔 / 手势条；深色调色台与浅色页切换。

### 7.3 固件与 LUT

- [ ] 固件中心版本检测与官方升级步骤：在 a6700 FW 1.03 与 2.00 上分别核对（仅官方渠道）。
- [ ] 官方 Creators' App 升级：从 1.03 → 2.00 完整流程；记录耗时、电量、断点恢复。
- [ ] SD 卡升级：`BODYDATA.DAT` 写卡、全卡唯一、相机识别与重启；**不在第三方 app 内执行**。
- [ ] SD 卡 LUT：导入本 app 生成的 `A67_*.cube` 到 User1–User16；在 S-Log3 下验证 Display LUT、PPLUT1–4 烧录；照片确认无 LUT。
- [ ] 17 点与 33 点 LUT 兼容；中文文件名 / 长文件名拒绝行为；SDHC 8.3 显示。
- [ ] 固件 2.00 的「用户 LUT 画质提升」对比。

### 7.4 发布前

- [ ] Android：`./gradlew assembleDebug` / `bundleRelease`；签名；64 位；权限清单；ProGuard；冷启动与后台恢复。
- [ ] iOS：Xcode 构建、签名、TestFlight；Info.plist 权限文案；相册 / 分享 / Blob 下载；iPad 兼容。
- [ ] PWA：Lighthouse / 安装提示 / 离线打开；Safari Web Share；低端 Android 内存与导出耗时。
- [ ] 法务与合规：隐私政策、Sony 非官方声明、样片与字体许可、商标检索。

---

## 8. 推荐架构（已落地为接口边界）

```text
┌────────────────────────────── App（React + Capacitor）─────────────────────────────┐
│  体验层：首页 / 色彩 / 图库 / 相机 / 调色台 / 固件中心                                  │
│       │                                                                             │
│  领域与状态：useAppStore（持久化） · useUiStore · EditorState · FirmwareState           │
│       │                          │                                                   │
│  引擎：Color / LUT / Render（真实）      Bridge 契约（可替换）                           │
│       │                          ├─ DemoCameraDriver（当前演示）                        │
│       │                          ├─ SonyA6700NativeBridge（P1：PTP/IP / USB / BLE）    │
│       │                          └─ OfficialFirmwareFlow（官方引导；授权后接适配器）      │
└───────┼─────────────────────────────────────────────────────────────────────────────┘
        │
   Capacitor 原生壳（Android / iOS）
        ├─ Media / Share / Filesystem / Haptics / StatusBar（已接入）
        ├─ 计划：Sony Camera Remote Command（企业授权，C++/PTP）· Android USB Host / UVC · iOS ImageCaptureCore · NEHotspotConfiguration
        └─ 官方通道：Creators' App · SD 卡 BODYDATA.DAT · SD 卡 User LUT
```

- **授权适配器**：企业申请 Camera Remote Command，用其 PTP 参考实现 `SdkBridge`（桌面 / 边缘代理）或纯手机 PTP/IP（需确认）。演示驱动与真机驱动同接口，测试与 UI 不依赖硬件。
- **传输层可替换**：Wi-Fi PTP/IP、USB PTP、USB UVC、BLE 各司其职；错误处理与能力探测优先于硬编码命令；为 2027 PTP2 风险保留 PTP3 / 替代路径。
- **固件状态机**：真机只允许「检查 → 官方引导」；如获书面授权，再增加「校验 → 写入 → 重启 → 验证」并强制电量、连接、签名与断点保护；默认禁止。
- **LUT 边界**：App 内照片 LUT 与相机内视频 LUT 分离；SD 卡打包只生成文件与指南，不写相机内部。
- **合规**：不逆向、不拆分、不再分发 Sony 组件；首次使用授权功能时让用户确认“可能影响保修”；不暗示 Sony 官方 / 背书。

---

## 9. 来源

> 所有链接于 2026-12-27 访问；完整 41 条来源见 [docs/research/sony-a6700-feasibility.md](research/sony-a6700-feasibility.md)。

1. [Sony Help Guide — ILCE-6700 Specifications](https://helpguide.sony.net/ilc/2320/v1/en/contents/221h_specifications_ilc2320.html)
2. [Sony Camera Remote Command](https://support.d-imaging.sony.co.jp/app/cameraremotecommand/en/index.html)
3. [Sony Help Guide — Functions available with a smartphone (Creators' App)](https://helpguide.sony.net/ilc/2320/v1/en/contents/221h_creators_app.html)
4. [Sony Help Guide — Transferring images to a Smartphone](https://helpguide.sony.net/ilc/2320/v1/en/contents/201h_transfer_select_on_camera.html)
5. [Sony Help Guide — Manage User LUTs](https://helpguide.sony.net/ilc/2320/v1/en/contents/211h_manage_lut.html)
6. [Sony Help Guide — Select LUT](https://helpguide.sony.net/ilc/2320/v1/en/contents/211h_select_lut.html)
7. [Sony Help Guide — Display LUT](https://helpguide.sony.net/ilc/2320/v1/en/contents/211h_display_lut.html)
8. [Sony 中国 — ILCE-6700 Ver.2.00 固件升级操作方法（存储卡）](https://service.sony.com.cn/download/firm/00003046.html)
9. [Sony — Camera Remote SDK](https://support.d-imaging.sony.co.jp/app/sdk/en/index.html)
10. [Sony — ILCE-6700 System Software Update Ver. 2.00](https://www.sony.com/electronics/support/e-mount-body-ilce-6000-series/ilce-6700/software/00298441)
11. [expo-sony-camera](https://github.com/jongan69/expo-sony-camera)（MIT；硬件验证与限制见其 docs）
12. [KewkLW/sony-camera-mcp](https://github.com/KewkLW/sony-camera-mcp) / [FilmLab](https://github.com/haml3t-sudo/sony-app)
13. [darkgrade — Sony Wi-Fi WIP](https://github.com/darkgrade/darkgrade/blob/31927c09f2a52f00e0de46b9fe6906a45b5274fe/apps/docs/link/getting_started/sony-wifi-wip.mdx)
14. [PowerBox for Sony α6700](https://github.com/xyzhangxin/sony-a6700-powerful)
15. [PowerBox — 照片 PPLUT 研究快照](https://github.com/xyzhangxin/sony-a6700-powerful/tree/0aedf1aa8947eb383438542ae0375645f692c330/研究/照片PPLUT)
16. [PowerBox issue #41 — FTP 传输问题](https://github.com/xyzhangxin/sony-a6700-powerful/issues/41)
17. [Sony Help Guide — Wi-Fi Direct Settings](https://helpguide.sony.net/ilc/2320/v1/en/contents/241h_wifi_direct_setting.html)
18. [Sony Help Guide — PC Remote Function](https://helpguide.sony.net/ilc/2320/v1/en/contents/0903_pc_remote_function.html)
19. [Sony Help Guide — Bluetooth Settings](https://helpguide.sony.net/ilc/2320/v1/en/contents/0706L_bluetooth_settings.html)
20. [Sony Help Guide — Cnct. while Power OFF](https://helpguide.sony.net/ilc/2320/v1/en/contents/0703_connect_while_power_off.html)
21. [Sony Help Guide — Reading location information](https://helpguide.sony.net/ilc/2320/v1/en/contents/202h_smartphone_location_info.html)
22. [Sony Help Guide — USB Connection Mode](https://helpguide.sony.net/ilc/2320/v1/en/contents/0601_usb_connection.html)
23. [Sony Help Guide — USB Streaming](https://helpguide.sony.net/ilc/2320/v1/en/contents/211h_usb_streaming.html)
24. [Sony Help Guide — USB Power Supply](https://helpguide.sony.net/ilc/2320/v1/en/contents/0601B_usb_power_supply.html)
25. [Sony Help Guide — Charging with USB-PD](https://helpguide.sony.net/ilc/2320/v1/en/contents/0001D_charge_commercially_available_acadaptor.html)
26. [Sony Help Guide — Wired LAN (USB-LAN)](https://helpguide.sony.net/ilc/2320/v1/en/contents/0706L_wired_lan_settting.html)
27. [Sony — Camera Remote SDK / Command 版本公告](https://support.d-imaging.sony.co.jp/app/cameraremotecommand/en/index.html)（2.00–2.02 更新记录）
28. [Sony — Camera Remote Command License Agreement](https://support.d-imaging.sony.co.jp/app/cameraremotecommand/licenseagreement/index.html)
29. [索尼相机遥控工具包（中国大陆申请入口）](https://www.sonystyle.com.cn/minisite/cross/appcenter/di/camera_remote_toolkit/index.html)
30. [Sony Help Guide — Creators' App 连接相机](https://helpguide.sony.net/di-app/ca/v1/en/contents/CA_connect_camera.html)
31. [Sony 中国 — 通过 Creators' App 为索尼相机进行固件升级](https://service.sony.com.cn/eclassroom/00000298.html)
32. [haml3t-sudo/sony-app（FilmLab）](https://github.com/haml3t-sudo/sony-app)
33. [Sony 日本 — ILCE-6700 本体ソフトウェアアップデート](https://support.d-imaging.sony.co.jp/www/cscs/firm/?mdl=ILCE-6700&lang=jp&area=jp)
34. [Sony Help Guide — Creators' App 固件更新](https://helpguide.sony.net/di-app/ca/v1/en/contents/CA_update_software.html)
35. [Sony — Camera Remote SDK 1.13 发布说明 / 兼容性](https://support.d-imaging.sony.co.jp/app/sdk/en/index.html)
36. [Sony Help Guide — Picture Profile](https://helpguide.sony.net/ilc/2320/v1/en/contents/0412D_picture_profile.html)
37. [Sony Help Guide — PPLUT / Picture Profile 相关](https://helpguide.sony.net/ilc/2320/v1/en/contents/0412D_picture_profile.html)
38. [Sony Help Guide — Creative Look](https://helpguide.sony.net/ilc/2320/v1/en/contents/0411B_creative_look.html)
39. [Sony 中国 — 创意外观配方与相机云直传（2026-08-27）](https://www.sony.com.cn/content/sonyportal/zh-cn/cms/newscenter/product/2026/20260827-1.html)
40. [Sony 支持 — 配方导入教程](https://www.sony.com/zh-cn/electronics/support/e-mount-body-ilce-7-series/ilce-7rm5/articles/00410334)

---

## 10. 仍待实机 / 授权确认的问题

- a6700 相机端逐命令兼容表（SDK / Command 的许可 README / 命令参考）；删除、后台传输、录像、Remote Firmware Update 的实测结果。
- PTP2 自 2027 年起的实际影响是否覆盖 a6700；替代协议路线。
- 手机端 PTP/IP 长时稳定性、iOS 本地网络权限、BLE 凭据分发、Android USB Host 兼容性。
- Creative Look / Picture Profile 参数能否经授权 API 写入；写入后的回读与错误处理。
- 企业申请 Camera Remote Command 的实际周期与个人 / 小团队可行性（需向 Sony 确认）。
- 2.00 之后的新固件兼容性；PowerBox 照片 / 视频兼容矩阵与 FTP 长期稳定性（仅作风险监控）。
