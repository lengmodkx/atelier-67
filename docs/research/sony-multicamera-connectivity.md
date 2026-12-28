# Sony 全系相机：Wi-Fi / 蓝牙读片与第三方接入可行性（2026-12）

> **核实日期**：2026-12-28（所有链接当日访问）｜**范围**：Sony Alpha、Cinema Line、Cyber-shot 的代表机型；不含专业电影机（FX6/BURANO 等；FX5 仅作边界说明）、运动相机、PTZ。  
> **替代关系**：本文重审并改写 [α6700 研究](sony-a6700-feasibility.md) 中"只做 a6700、含 App 内固件升级"的前提；旧文仅保留为 a6700 历史记录，不能再作为多机型依据。  
> **证据等级**：`[官方]` Sony 页面/帮助指南/新闻稿；`[许可]` SDK/Command 协议原文；`[第三方实证]` 有真机记录的开源/商业项目或独立测试；`[社区逆向]` 抓包/反编译/单点报告；`[未核实]`。本次未在本地复跑第三方代码，真机结果均为他人自述。

## 0. 结论与四档表

1. **"Sony 全系"今天能兑现的是"照片到手机之后的编辑"，不是"全系 App 内直连"。** 官方通道是 **Creators' App（CA，新机）＋ Imaging Edge Mobile（IEM，老机）**；未发现对第三方开放的 API，只能由用户接力。
2. **第三方 Wi-Fi 直连已从"a6700 不可行"变为"部分机型可行"**：α6700、A7R V、A7 V、ZV-E10 已有真机证据；但**没有第三方项目覆盖全系**，且均非 Sony 授权实现。
3. **官方 SDK/Command 只解决授权路径，不解决"全系移动端"**：SDK 仅 Windows/macOS/Linux、仅企业可申请；Command 仅企业，覆盖约 50 款（含 α6400/α6600/RX100 VII），但 RX10 V、FX5 未列入，且 2027 年起 PTP2 有失效风险。
4. **BLE 不传图**，只做配对、唤醒 Wi-Fi、GPS、遥控。**固件升级已不属于本产品**；移除不影响 Sony 授权资格与机型能力，但相机固件版本仍是兼容性前提（SDK/Command 只支持最新固件）。

| 档位 | 内容 | 前提 / 证据 |
| --- | --- | --- |
| **可做**（今天，不依赖 Sony 授权） | 读卡器/系统相册/文件/系统分享导入；App 内创意外观、配方、LUT、边框、导出；CA→分享/CA_IMAGES→本 App、IEM→相册→本 App 的图文接力；只读兼容性提示 | `[官方]` CA/IEM 文档；本机能力 |
| **演示 / 受控内测**（技术可行、非官方、范围有限） | Android：PTP/IP＋SSH 读卡（α6700/A7R V/A7 V/ZV-E10 已实证）；BLE 唤醒/GPS；USB OTG（α6700）；机内 Creative Look 写入实验；iOS PTP/IP PoC | `[第三方实证]`＋实机复测；不进默认承诺 |
| **待 Sony 授权** | Camera Remote Command：移动端自研 PTP，官方兼容表与更广机型覆盖；SDK 桌面伴随（非手机）；Sony 对移动端实现、SSH、分发、保修的书面确认 | 企业申请；2027 PTP2 风险 |
| **不做 / 不承诺** | 固件升级/刷机；BLE 传图；全系 App 内直连；照片机内 LUT；把机内配方写入当卖点；未验证机型/固件 | 技术、许可或证据不足 |

## 1. 2026-12 的机型与官方通道

**2025–26 新机**：α7 V（ILCE-7M5，2025-12，33MP）、RX1R III（DSC-RX1RM3，2025-07，61MP）、FX2（2025-05）、α7R VI（ILCE-7RM6，2026-05，66.8MP）、RX10 V（DSC-RX10M5，2026-07，1 英寸）、FX5（ILME-FX5，2026-07，Cinema Line）[25][26][27][28][29]。**2026 年 Sony 仅发 α7R VI、RX10 V、FX5 三款，未发 APS-C 新机**；α6700（2023）仍是 APS-C 主力、未发布后继；α6400/α6600 在部分市场仍在售，但官方 App 只剩 IEM[8][41][42]。FX5 未列 CA/SDK/Command 2.02，不纳入[1][2][7][29]。

**官方 App 两轨**（`[官方]`）：
- **CA 支持约 22 款**：α1 II/α1/α9 III/α7R VI/α7R V/α7 V/α7 IV/α7S III/α7CR/α7C II/α6700/ZV-E1/ZV-E10 II/ZV-1 II/ZV-1F/RX1R III/RX10 V/FX3/FX3A/FX2/FX30/ILX-LR1。α1（FW 2.00+）、α7R V（2.00+）、α7S III（3.00+）、α7 IV（2.00+）、FX3（3.00+）、FX30（2.00+）需先升级固件[7]。
- **其余老机用 IEM**，包括 α6400/α6600/α6100、α7C、α7 III、α7R IV、α9 II、ZV-E10、ZV-1、RX100 VII 等；IEM 仍在维护（iOS 7.8.2，2025-10）[8][47]。
- **CA 不等于"原图直出"**：默认导入 2M（约 200 万像素）、视频传 Proxy；须在 CA 把"导入的影像尺寸"设为"原始"，并在相机"发送影像尺寸"选"原始"[9][10]。CA 支持 JPEG/RAW（Android）、JPEG/HEIF/RAW（iPhone/iPad；HEIF 受设备限制），RAW 删除受限[11][12]。CA 图像存入 `CA_IMAGES`/`Creators' App` 文件夹，并可用"共享"发给其他 App[9][11]。
- **IEM 不传 RAW 原文件**：RAW 会转 JPEG，RAW+JPEG 只传 JPEG；可选原尺寸/2M/VGA，图像存手机相册的 Imaging Edge Mobile 文件夹[13][14]。
- **USB**：CA 支持 USB-C 连接（比 Wi-Fi 稳定，高速需 USB 3.2）[48]；IEM 只走 Wi-Fi。读卡器是唯一对所有机型都成立的物理导入。
- **Wi-Fi / 蓝牙**：CA/IEM 机型均带 Wi-Fi（a6700 支持 2.4/5GHz，频段按机型）[46]；蓝牙为 BLE，仅配对/唤醒/GPS/遥控，**不传图**。
- **连接与批量**：相机可自建 AP（Wi-Fi Direct）、接入路由器或手机热点；CA 用 BLE 自动拉起 Wi-Fi，第三方也已实现 AP/QR/共享 Wi-Fi 三路[32][38]。CA/IEM 均可多选；CA 部分机型支持差异导入与传输中继续拍摄/暂停恢复[9]；第三方 PTP/IP 项目亦支持批量下载[32][37]。

**访问认证（SSH）是 2026 年最大变化**（`[官方]` 菜单 + `[第三方]` 隧道）：
- α6700、RX1R III 的"访问认证"有 On/Off 开关[20][24]；**α7 V、α7R VI、RX10 V 的菜单只有用户名/密码，没有 Off**，即必须认证[21][22][23]。
- Access Auth 开启后，PTP/IP 15740 需经 SSH 22 隧道；第三方（SonyCompanion、MiniDiT）已在真机实现[32][38]。Sony 未解释强制原因；社区归因于 EU RED 新规，`[未核实]`[45]。
- 结论：产品**不得要求用户关闭访问认证**；必须支持 SSH 主机指纹校验与凭据安全存储。

**Creative Look**（`[官方]` 12 个名称[30]；`[第三方]` 逐机型[31]）：α7S III 起的新菜单机型多有 Creative Look，但 α7C、ZV-E10、ZV-1 仍是"创意风格"；老机 α6400/α6600/α7 III/α7R IV/α9 II/RX100 VII 没有。多数 10 种，新机 12 种（+FL2/FL3；α7 V、RX10 V 已核，RX1R III、FX2 第三方已核）[30][31]。**机内 Creative Look 与 App 内创意外观是两套能力**：本产品的编辑在 App 内完成，不依赖机身 Look。

| 组别 | 代表机型 | 官方照片 App | Creative Look | 访问认证 | SDK / Command |
| --- | --- | --- | --- | --- | --- |
| A 新机（强制 SSH） | α7 V、α7R VI、RX10 V | CA | α7 V 12（第三方）、RX10 V 12（官方）；α7R VI 待核 | **强制**，无 Off | α7 V/α7R VI：SDK+Command；RX10 V：均未列入 |
| B CA 主力 | α6700、α7C II/CR、ZV-E1、ZV-E10 II、ZV-1 II/F、α7R V、α7 IV、α7S III、α1/α1 II、α9 III、FX3/FX3A/FX30/FX2、RX1R III | CA（部分需固件） | 有；多数 10 | 可选（按机型/固件；α6700、RX1R III 有开关） | ZV-1 II/F 仅 Command；其余 SDK+Command |
| C IEM 过渡 | α7C、α7 III、α7R IV、α9 II、ZV-E10、ZV-1、α6400、α6600、α6100、RX100 VII | IEM | 无 | 旧式认证；SSH 未逐机核实 | a7C/a7R IV：SDK+Command；其余仅 Command |
| D ≤2018 旧机 | α7 II/R II/S II、α6300、RX100 IV/V 等 | IEM；Camera Remote API 已停 | 无 | 无 | 未列入 |
| FX5（Cinema Line） | ILME-FX5 | 未列 CA | 有（官方新闻） | 未核实 | 未列入 2.02 |

## 2. 第三方取片路径的真实证据

### 2.1 PTP/IP、USB PTP、BLE

- **Wi-Fi PTP/IP 是第三方读卡的主路径**：相机 PC Remote + TCP 15740；前次实机记录称 α6700 不暴露旧 ScalarWebAPI[46]，2022+ 机型均走 PTP/IP；A7R V 上标准 PTP `GetObjectHandles` 返回 `StoreNotAvailable`，只有 Sony 私有的 **RemoteTransfer 0x923B–0x923E** 能列卡/下载 RAW[32][35]。旧 `ContentsTransferMode`（0x9212）会锁机，RemoteTransfer 不锁机；应优先后者[32]。
- **真机要点**（均为非官方、项目自述；细节见 2.3 表）：α6700 有 SonyCompanion（Wi-Fi/USB OTG 读卡、SSH、BLE、自述可写 Creative Look）、expo（PTP3 单张 live view，无媒体浏览）与 darkgrade（授权 SDK 桌面）；A7R V 有 sarnau（列卡/RAW/BLE 快门）；A7 V 有 MiniDiT（SSH/Mac）；ZV-E10 有 SonyPhotoTransfer（Android）。α6400 仅有 ScalarWebAPI 探测，文件访问未验证[40]；α7 III 的 ScalarWebAPI 控制/拍摄≠列卡读图[33]。
- **无 Sony 授权时**：PTP/IP 可技术实现但不保证稳定——依赖逆向、机型/固件碎片化、2027 PTP2 变化；只能作为受控内测，不能作为全系承诺。
- **iOS 仍是短板**：MiniDiT 的 iPhone 版暂缓；SonyCameraKit（无 LICENSE）很早期、需 HotspotConfiguration；FilmLab 仅在模拟器测试[36][38][39]；未发现已交付的 iOS α6700 读卡方案。
- **USB PTP**：Android USB Host 有 α6700 USB OTG 实证[32]；iOS 端只有 expo-sony-camera 的 ImageCaptureCore 源码路径，未完成 iPhone 矩阵[33]。读卡器/系统文件选择器仍是唯一全机型可靠路径。
- **BLE 不传图**：官方只写配对、唤醒/定位、遥控；第三方 GATT 实测传输的是遥测、SSID/密码、GPS、快门/录像控制，未发现图像传输服务[32][35]。BLE 带宽/协议也不适合照片；本产品不做 BLE 传图。

### 2.2 旧 Camera Remote API（ScalarWebAPI）

- 旧支持表集中在 2013–2016 年机型（α7 初代/α7R II/α7S II、α6300、RX100 III–V、RX10 系列等）[44]。相机需启用 Smart Remote Control；`setCameraFunction("Contents Transfer")` 后用 **`getContentList`** 列卡，再 HTTP 下载返回的 original/small URL[16][17][18]。
- **纠正一个常见说法**：公开资料和社区库中未见旧 API 的 `getContentData`；`SDIO_GetContentData` 是 2026 年 Camera Remote Command 的命令，二者不要混用[2]。
- 旧 API 在部分机型（A7 + Smart Remote Control v4）可列卡并下 RAW，但不是通用能力；且 2020-12 Sony 已宣布随 Camera Remote SDK 发布**停止支持**[15][17]。
- 社区库 `sony-camera-remote`（Ruby，2014）、`sony_camera_remote_api`（2016）的发布记录停留在 2014/2016 年，未见 2026 年维护；不适合作为新产品的商用依赖[18][19]。
- **结论**：旧 API 只适合"老机存量 PoC"，不是主线；α6600/α6400/RX100 VII 更现实的是 IEM 接力，或验证其 "Send to Smartphone" 下的 PTP/IP（目前仅 ZV-E10 真机实证）[37]。

### 2.3 第三方项目/库一览

| 项目 | 真机/证据 | 限制与许可 |
| --- | --- | --- |
| expo-sony-camera 0.2.1 | α6700 UVC 720p30、PTP3 单张 live view；A7 III ScalarWebAPI 控制 | **无媒体浏览/删除**；iOS 无线未实现；PTP3 仅路线图；Android USB PTP2 实验性；MIT[33] |
| darkgrade | α6700 授权 SDK over Wi-Fi/Mac 桌面；2026-11 复测 | 桌面、依赖授权 SDK；不是手机方案[34] |
| SonyCompanion | α6700 最完整：Wi-Fi/USB OTG 读卡、SSH、BLE、Creative Look 写入（自述） | Android、非官方、以 α6700 为中心；逆向 PTP 属性；Apache-2.0[32] |
| SonyPhotoTransfer | ZV-E10 PTP/IP 真机；QR/前台服务/断点 | α6400/α6600/RX100 VII 仅"预期"；不支持仅旧 HTTP 的机型；MIT＋LGPL libptp[37] |
| sarnau | A7R V 列卡、RAW 下载、BLE 快门 | 无 LICENSE；Mac/Linux 自动连 Wi-Fi；个人工具，不维护[35] |
| SonyCameraKit | iOS/macOS Swift，BLE 唤醒＋PTP-IP＋0x923C | 早期；无 LICENSE；不能直接商用[36] |
| MiniDiT | A7 V SSH 读卡、USB、备份校验 | MIT；Mac；iPhone 版暂缓[38] |
| FilmLab | 声称 α6700→iPhone | **仅模拟器测试；未上真机**；无 LICENSE；不能引用为实证[39] |
| AlphaLuma | iOS 机内 Creative Look 写入（USB/无线），α6700 有用户连接成功记录 | 闭源商业 App；非读卡方案；非官方[31] |

### 2.4 SDK / Command / 授权

| 维度 | Camera Remote SDK 2.02.00 | Camera Remote Command 2.02.00 |
| --- | --- | --- |
| 形态 | 高阶 C++ API＋示例 | PTP 命令参考＋示例 |
| 平台 | Win 11、macOS 14.1+/15.1+/26.0、Linux ARMv8/ARMv7/x86；**无 Android/iOS**[1] | 协议级、环境无关；`[许可]` 写 "on your device"，理论上可移动实现[2][4] |
| 申请 | 免费、可销售；**仅企业**（Sony 日本 FAQ：个人不提供）[1][5] | 免费、可销售；**仅企业**（个人不可下载）[2] |
| 覆盖 | 约 30 款：含 α6700、a7C II/CR、a7S III、a7 IV、a7R V、α1/α1 II、α9 III、α7 V、α7R VI、RX1R III、ZV-E1、ZV-E10 II、FX3/FX3A/FX2/FX30；**不含 α6400/α6600/RX100 VII/a7 III/a9 II/ZV-1 II/F/RX10 V/FX5**[1] | 约 50 款：含 α6400/α6600/RX100 VII/a7 III/a9 II/a7C、ZV-1 II/F；**不含 RX10 V/FX5**[2] |
| 读图 | ContentsTransferMode：`GetContentsHandleList`/`PullContentsFile`；a6700 支持（SDK API 表镜像）[43] | 2.00 起 300+ 命令；2.00.01 提到 `SDIO_GetContentData`；逐机型列卡/下载以许可包 README 为准，a6700 未核实[2] |
| 固件 | Remote Firmware Update 仅 ILX-LR1（1.13 起）[1] | 2.00 起支持远程固件更新（按机型）；本产品不使用[2] |
| 限制 | `[许可]` "install and use on your PC"；不能嵌入手机；禁止逆向/拆分/再分发；须告知保修、不暗示官方[3] | PTP2 2027 起部分机型可能失效；须按 README 确认机型与协议；企业资质[2][4] |

- **2026 年政策**：SDK/Command 均更新到 2.02（2026-06-10，新增 α7R VI；2.01 新增 α7 V、RX1R III 等；2.00 新增 FX2、FX3A 等），**未发现移动端 SDK 或面向第三方的公开 API；个人申请仍未放开**；新增的是新机支持与 SSH 认证要求[1][2]。
- **关键结论**：若只做 CA/IEM 接力，不需要 Sony 授权；若要在 App 内直连读图，**Command 是唯一可能覆盖手机与老机的官方路径**，但必须企业申请并确认"移动端自研 PTP、SSH、内容下载、分发"边界。SDK 只能做桌面伴随，不能作为手机直连方案[1][3][4][5]。
- 中国大陆入口为 Sony"相机遥控工具包"（SDK/Command 申请表/扫码留资）[6]。

## 3. 产品能力矩阵与诚实边界

**建议**：本 App 应注册为系统分享目标（Android share intent / iOS Share Extension），接住 CA 的"共享"；内测仅 Android 已验证机型直连（α6700 → A7R V/A7 V/ZV-E10；iOS 待稳定 PTP/IP 实现）；RX10 V/FX5 暂不承诺直连。

| 机型组 | 连接方式 | 照片读取 | Creative Look | USB / 导入 | 建议 |
| --- | --- | --- | --- | --- | --- |
| A 强制 SSH 新机（α7 V、α7R VI、RX10 V） | CA（BLE 配对→Wi-Fi/USB-C）；PTP/IP 必须 SSH | CA；第三方仅 A7 V 有 Mac 实证；A7R VI/RX10 V 未核实 | 10/12；RX10 V 官方 12 | USB-C；CA USB-C；读卡器 | 默认接力；直连标"实验/未核实"；RX10 V 无 SDK/Command，不能承诺官方直连 |
| B CA 主力（α6700 等） | CA；PTP/IP±SSH；可选 AP/热点 | CA；a6700/A7R V 第三方实证，其余未逐机核实；SDK/Command 授权后可读 | 有（10/12） | USB-C；a6700 USB OTG 实证；读卡器 | 先做 CA/读卡器；Android a6700 直连内测；按机型灰度 |
| C IEM 过渡（α6400/α6600/RX100 VII 等） | IEM（Wi-Fi）；PTP/IP 预期；旧 ScalarWebAPI 残余 | IEM RAW→JPEG；ZV-E10 PTP/IP 已证；α6400/α6600/RX100 VII 未证 | 无（创意风格） | USB-C/micro-USB（按机型）；读卡器；相册 | 仅接力＋老机 PoC；不承诺直连 |
| D ≤2018 | IEM；旧 API 已停 | IEM（RAW→JPEG）；旧 API 仅旧机部分可用 | 无 | 读卡器/相册 | 仅接力 |
| FX5 专业线 | 未列 CA；专业 workflow | 未核实 | 有 | — | 不纳入"全系"，单独评估 |

**UI 必须展示的诚实提示**（建议逐条落地为组件/引导，而非页脚小字）：
- "独立第三方产品，非 Sony 官方、未获 Sony 背书"；使用 Sony 商标仅作兼容说明。
- "**本 App 不提供固件升级/刷机**；需要更新请使用 Creators' App 或 Sony 官方支持页"。
- "**蓝牙不传照片**；仅用于配对、唤醒、GPS、遥控/辅助连接，**BLE 已连 ≠ 可读图**（仍需 Wi-Fi/USB）"。
- "**无线直连为实验性**，仅限已列机型/固件；未列机型请用相册、文件、读卡器或官方 App"；连接后显示机型、固件、实测能力（能否列卡、格式、是否 SSH），未验证不显示"已连接"。
- "相机同一时间只接受一个连接：请先关闭 Creators' App / Imaging Edge Mobile / PC Remote"；直连期间手机可能失去互联网。
- "**CA 默认只传 2M / Proxy**；请在 CA 将尺寸设为'原始'，或使用 CA 分享到本 App；CA 图片在 CA_IMAGES 文件夹，不一定自动出现在系统相册"。
- "**旧机经 IEM 只得到 JPEG**（RAW 被转码）；HEIF 仅部分新机与 iPhone/iPad 支持；RAW 原文件在 App 内预览/解码可能更慢"。
- "若走 Sony 授权通道，须告知：使用本应用连接/使用相机可能影响 Sony 保修；并取得用户同意"[4]。
- "机内 Creative Look 写入为实验性、非官方；可能影响保修/兼容性，不作为默认功能"（若保留实验入口）。

## 4. Sony 授权与实机验证的最小路径

**授权（建议与实机并行，不先上线后补）**：
1. **企业主体＋入口**：通过 Sony 中国"相机遥控工具包"申请 Command（必要时并行 SDK），说明企业资质、产品、目标机型、商业模式、分发地区[6]。
2. **范围限定为"只读导入"**：列卡/下载卡内已拍照片，不写机内设置/Look、不控制拍摄、不碰固件；问清：是否允许 Android/iOS 自研 PTP（含 SSH）、`SDIO_GetContentData` 与 RemoteTransfer 逐机型支持、第三方开源 SSH 库、分发/审核要求。
3. **许可与资料**：签 NDA/许可，取 Command 2.02 的 README/命令参考；核对 a6700、a7C II、a7 IV、a7 V 等目标机型的**接口、内容传输命令、PTP2 2027 名单、Access Auth 要求**。
4. **材料**：数据流图（本地处理、不上传、凭据只存系统安全存储、主机指纹校验）、安全与隐私说明、测试计划、保修提示与"非官方"声明、客服与下架预案。
5. **不获批/无回应**：不发布直连；保留 CA/IEM/读卡器接力（Plan B），继续谈；不把逆向代码商用。

**实机最小集**（建议）：α6700（Android：CA+读卡器+Wi-Fi PTP/IP+USB OTG）、a7C II 或 a7 IV（CA 主流机型＋Command 兼容）、α7 V（强制 SSH 新代）、α6600 或 α6400（老机 IEM＋Command）、RX100 VII（IEM＋Command）、RX10 V（CA-only，验证"已知缺口"）；再加至少一台 iPhone 验证权限/分享/接力。  
**必测**：CA 2M vs Original、CA 分享/CA_IMAGES、IEM RAW→JPEG、JPEG/HEIF/ARW、20+ 张批量、断连/重连/后台、CA/IEM 互斥、Access Auth On/Off（实验室）、SSH 主机指纹、BLE 唤醒、USB-C/MTP/PTP、2027 PTP2 路线（优先 PTP3）。

**主要风险**：① Sony 不批或周期长（先做 Plan B）；② 移动端自研 PTP/SSH 的许可与法律边界（不要用反编译代码）；③ 新机强制 SSH＋2027 PTP2；④ iOS 热点权限/本地网络/后台限制；⑤ Android OEM 后台与 Wi-Fi 掉线；⑥ CA 默认 2M＋文件夹摩擦；⑦ RX10 V/FX5 无官方 SDK/Command。

## 5. 移除"App 内固件升级"：删什么、改什么、影响什么

**必须删除（否则产品自相矛盾）**：
- 产品叙事中的"连接、固件、LUT 与胶片配方""固件 1.03→2.00""下载/校验/写入/重启演示""升级成功页""固件中心/固件与系统"；"Atelier 67 为 α6700 而生/专属"。
- 界面与代码：`FirmwareScreen`、`data/firmware.ts`、`styles/firmware.css`、`useAppStore` 的 `firmware/setFirmware`、`useUiStore` 的 firmware overlay、`SettingsSheet`/`HomeScreen`/`CameraScreen`/`LibraryScreen`/`GuideSheet`/`ConnectSheet` 的固件入口与文案、`OverlayHost`/`main.tsx` 引用、固件指南与升级检查清单。
- 文档：`FEASIBILITY.md` §4/§7.3/§8/§10、`ROADMAP.md` §4（P2 固件）、T10、R3、M3、G4、`PRODUCT.md` §1/§4.7/§5/§6/§7/§8、`ARCHITECTURE.md` §6.3、`LEGAL.md` 远程升级/失败恢复条款、`QA.md` 固件用例、`README.md`/`DESIGN.md` 特性表与 CTA、`docs/releases/*`、商店素材与截图（20–22、Android 14–16）、固件相关测试脚本。`LEGAL.md` 仅保留"不刷机、不改固件"的边界声明。
- 仍可保留的仅是**只读帮助**："本 App 不提供固件升级；请用 Creators' App/官方页"＋链接，不能有进度、成功页或"一键升级"按钮。

**必须改写**：
- "α6700 专属"→"Sony Alpha/Cyber-shot 多机型（分层支持）"；机型/固件以兼容表为准；品牌名/"67"叙事是否保留另议。
- 机内参考参数、Creative Look 双轨、SD 卡 LUT 包→按机型/固件标注适用性（老机无 Creative Look；部分机型无 User LUT/PPLUT）；在产品主线只作"参考/可选"，不承诺全系可写。
- 加入"相机需最新/兼容固件"提示；不得再引导 App 内升级，只能外链官方。
- 同时建议评估：原 P1.5 实时取景/遥控、P2 BLE 遥控与 Creative Look 写机与新定位无关，宜移出默认路线图（如保留，仅作为授权后的实验项）。
- 文档结构：`FEASIBILITY.md` 改为多机型（或由本文替代）；`ROADMAP.md` 重排为"官方 App/读卡器接力 → Android 已验证机型直连内测 → Command 授权扩展"，删除单机型 P2 固件与 G4；`PRODUCT.md` 重写定位与边界；旧 `sony-a6700-feasibility.md` 加"历史/已过期"标识。

**是否影响 Sony 授权与机型能力？**
- **不影响授权资格，反而更简单。** SDK/Command 许可的核心是"连接/使用相机"；固件升级是可选能力，消费机型覆盖有限（SDK 仅 ILX-LR1；Command 2.00 起按机型，公开页未列）。申请时明确"只读照片导入、无固件、无写机"，范围更清晰、风险更低；不再需要讨论 Remote Firmware Update、BODYDATA、刷机风险[1][2][3][4]。
- **不影响机型能力判断。** Wi-Fi/BLE/CA/IEM/Creative Look/SDK/Command 覆盖与固件升级无关；删除固件不会丢失任何读片或编辑能力。需要保留的是"固件版本只读检查"，因为 SDK/Command 只支持最新固件、CA 部分机型需固件升级后才能用[1][2][7]。
- **真正受影响的是旧承诺与页面**：所有"固件中心/升级演示"入口、截图、测试、运营文案、博主/商店介绍需同步下架；否则等于继续暗示可升级。

## 6. 来源（均 2026-12-28 访问）

**Sony 官方 / 许可**
1. [Camera Remote SDK 2.02（平台、机型、更新）](https://support.d-imaging.sony.co.jp/app/sdk/en/index.html)
2. [Camera Remote Command 2.02（机型、更新、PTP2 2027）](https://support.d-imaging.sony.co.jp/app/cameraremotecommand/en/index.html)
3. [SDK License Agreement（"on your PC"）](https://support.d-imaging.sony.co.jp/app/sdk/licenseagreement/en-US.html)
4. [Command License Agreement（"on your device"）](https://support.d-imaging.sony.co.jp/app/cameraremotecommand/licenseagreement_d/en.html)
5. [Sony 法人 SDK 页面（个人不提供）](https://www.sony.jp/camera-biz/sdk/)
6. [索尼相机遥控工具包（中国申请入口）](https://www.sonystyle.com.cn/minisite/di/alphauniverse/camera_remote_toolkit/index.htm)
7. [Creators' App 支持相机与固件要求](https://support.sony.jp/electronics/support/e-mount-body-ilce-7-series/ilce-7sm3/articles/CCCA03001)
8. [Which mobile applications does my camera support?（CA/IEM 机型）](https://www.sony-asia.com/electronics/support/lenses-e-mount-lenses/sel100m28gm/articles/00284526)
9. [Creators' App：导入相机影像（2M、CA_IMAGES）](https://helpguide.sony.net/di-app/ca/v1/zh-cn/contents/CA_import_from_camera.html)
10. [Creators' App：如何选择"原始"尺寸](https://www.sony.com/zh-cn/electronics/support/compact-cameras-zv-series/zv-1f/articles/00408687)
11. [Creators' App：存储设备屏幕（分享）](https://helpguide.sony.net/di-app/ca/v1/zh-cn/contents/CA_storage_screen.html)
12. [Creators' App：支持的文件（Android JPEG/RAW；iOS JPEG/HEIF/RAW）](https://www.sony.com.hk/zh/electronics/support/compact-cameras-dsc-w-series/dsc-w55/articles/CCCA01000)
13. [IEM：RAW 转 JPEG 与传输限制](https://support.sony.jp/electronics/support/action-cam-fdr-x-series/fdr-x1000vr/articles/00277776)
14. [IEM：图像保存位置](https://www.sony.com/zh-cn/electronics/support/compact-cameras-dsc-wx-series/dsc-wx500/articles/00020267)
15. [Sony：Camera Remote API 随 SDK 停止支持（2020-12-09）](https://www.sony.jp/ichigan/info2/20201209.html)
16. [Stack Overflow：getContentList 工作流（2016）](https://stackoverflow.com/questions/35160077/getcontentlist-does-not-return-videos/35213130)
17. [Stack Overflow：A7 通过 Contents Transfer 下 RAW（2015）](https://stackoverflow.com/questions/22619743/how-to-download-raw-files-from-a7-api)
18. [kota65535/sony_camera_remote_api（2016 旧 API 库）](https://github.com/kota65535/sony_camera_remote_api)
19. [sony-camera-remote Ruby gem（2014）](https://rubygems.org/gems/sony-camera-remote)
20. [α6700 帮助指南：Access Authen. Settings](https://helpguide.sony.net/ilc/2320/v1/en/contents/221h_access_authentication_settings.html)
21. [α7 V 帮助指南：Access Authen. Settings（无 Off）](https://helpguide.sony.net/ilc/2540/v1/en/contents/221h_access_authentication_settings.html)
22. [α7R VI 帮助指南：Access Authen. Settings（无 Off）](https://helpguide.sony.net/ilc/2620/v1/en/contents/221h_access_authentication_settings.html)
23. [RX10 V 帮助指南：Access Authen. Settings（无 Off）](https://helpguide.sony.net/dsc/2610/v1/en/contents/221h_access_authentication_settings.html)
24. [RX1R III 帮助指南：Access Authen. Settings（有 Off）](https://helpguide.sony.net/dsc/2510/v1/en/contents/221h_access_authentication_settings.html)
25. [α7 V 新闻（2025-12）](https://www.sony.jp/CorporateCruise/Press/202512/25-1202/)
26. [α7R VI 新闻（2026-05）](https://www.sony.eu/presscentre/sony-accelerates-high-resolution-photography-with-the-alpha-7r-vi)
27. [RX10 V 新闻（2026-07）](https://www.sony.com.cn/content/sonyportal/zh-cn/cms/newscenter/product/2026/20260709.html)
28. [RX1R III 新闻（2025-07）](https://www.sony.jp/CorporateCruise/Press/202507/25-0715/)
29. [FX5 新闻（2026-07）](https://www.sony.com.cn/content/sonyportal/zh-cn/cms/newscenter/product/2026/20260724-1.html)
30. [Sony：Creative Look 字母含义（12 种，2026-09）](https://www.sony.com/zh-cn/electronics/support/articles/00276940)

**第三方实证 / 社区**
31. [AlphaLuma 支持机型（Creative Look 10/12、α6700 等）](https://alphaluma.com/zh-Hans/supported-cameras)
32. [SonyCompanion（Apache-2.0；协议手册）](https://github.com/pixelboy-au/SonyCompanion/blob/main/docs/PROTOCOLS_AND_HARDWARE.md)
33. [expo-sony-camera 0.2.1 与 Support Matrix](https://github.com/jongan69/expo-sony-camera/blob/main/docs/SUPPORT_MATRIX.md)
34. [darkgrade：Sony 兼容性 / α6700 复测（2026-11）](https://darkgrade.com/docs/slate/getting_started/feature-compatibility)
35. [sarnau/sony-camera-protocol（A7R V 真机）](https://github.com/sarnau/sony-camera-protocol)
36. [wangrunji0408/SonyCameraKit（iOS 早期）](https://github.com/wangrunji0408/SonyCameraKit)
37. [Morning-Sea/SonyPhotoTransfer（ZV-E10 真机）](https://github.com/Morning-Sea/SonyPhotoTransfer)
38. [751K/MiniDiT（A7 V；iPhone 版暂缓）](https://github.com/751K/MiniDiT)
39. [haml3t-sudo/sony-app（FilmLab；仅模拟器）](https://github.com/haml3t-sudo/sony-app)
40. [AlphaPrism E0662：a6400 文件访问是模式门槛（2026-11）](https://github.com/AlphaPrism-dev/prism-research/blob/main/docs/evidence/0662-file-access-is-a-camera-mode.md)
41. [CameraDecision：2026 新机统计（Sony 仅 α7R VI/RX10 V/FX5，无 APS-C）](https://cameradecision.com/blog/Every-Camera-Released-in-2026-So-Far-It-Has-Been-a-Quiet-Year)
42. [Sony 台湾商店（α6400/α6600 仍在售）](https://store.sony.com.tw/category/listAll/ilc?sort=priceAsc)
43. [SDK API 表镜像（第三方，2025-11；ContentsTransferMode 逐机型）](https://github.com/johnnybyzhang/crsdk-api-reference/blob/a1e92d3a8aa37cf54f92df857421a92e9e4be1b3/api_list/api_list.html)
44. [旧 Camera Remote API 支持机型整理（第三方，2021）](https://www.eet-china.com/mp/a88540.html)
45. [掌镜 Zlens：Sony 协议档案（商业页；EU RED 归因）](https://lenscript.cn/products/zlens/cameras/sony/)

**项目内**
46. [α6700 技术可行性（2026-12-27 旧版）](sony-a6700-feasibility.md)｜[FEASIBILITY.md](../FEASIBILITY.md)｜[ROADMAP.md](../ROADMAP.md)｜[PRODUCT.md](../PRODUCT.md)｜[ARCHITECTURE.md](../ARCHITECTURE.md)

**补充官方资料**
47. [Imaging Edge Mobile 官方页（2025-10 更新）](https://support.d-imaging.sony.co.jp/app/iemobile/ja/)
48. [Creators' App：使用 USB 连接](https://helpguide.sony.net/di-app/ca/v1/zh-cn/contents/CA_usb_connect.html)
