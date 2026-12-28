# Sony α6700（ILCE-6700）技术可行性与协议研究

> **历史研究（2026-12-27）**：本文只覆盖 α6700 单机型，且其中“App 内固件升级 / 远程固件更新”相关结论已随 v0.3 方向调整**移出产品范围**。Sony 全系、CA / IEM、强制 SSH、Command 2.02 与 2027 PTP2 风险等最新结论，请以 2026-12-28 核实的 [`sony-multicamera-connectivity.md`](sony-multicamera-connectivity.md) 与 [`docs/FEASIBILITY.md`](../FEASIBILITY.md) 的 v0.3 更新为准；本文保留作为 α6700 协议档案。

**项目**：Atelier 67 · **核实日期**：2026-12-27（链接当日访问；页面可能变动）  
**范围**：ILCE-6700，固件 2.00（截至检索日最新）。**证据标签**：`[已核实]` Sony 官方；`[第三方]` 开源/开发者自述，未独立复现；`[未知]` 需实机。未在本地执行第三方代码。

## 0. 结论速览

1. **a6700 不是“开放相机”**：无旧 ScalarWebAPI；控制/取图走 PC Remote + PTP/IP（TCP 15740）或 USB PTP，需 Sony 认证/授权。官方 SDK 仅 PC、Command 仅企业，手机直连非现成能力。
2. **今天最稳闭环**：读卡器/相册导入（Creators' App 导入系统相册亦可）→ 本地 LUT/配方 → 系统分享；无需授权。
3. **官方 LUT 仅视频**：17/33 点 `.cube`、User1–16、`/Private/Sony/PRO/LUT`、S-Log3 输入；PPLUT1–4 可烧进视频，Select/Display 仅监看/元数据；**照片无 LUT**。
4. **固件最新 2.00（2025-06-10）**；官方仅 Creators' App / SD 卡 BODYDATA.DAT（电脑仅写卡）；Remote Firmware Update 仅 ILX-LR1，a6700 不应假定可用。
5. **PowerBox（FW 2.00 固件级插件平台，GPL-3.0）**：自定义外观、PPLUT 研究、隐藏 FTP 都有，但非官方、曾致黑屏、FTP 不稳，不能作产品依赖。相机控制走“授权适配器”，传输层须可替换；演示模式须标注。

## 1. 连接与传输

### 1.1 Wi-Fi、Wi-Fi Direct 与 PTP/IP

`[已核实]` a6700 支持 802.11a/b/g/n/ac（2.4/5 GHz）、Wi-Fi Direct 与基础设施模式；2.00 起移除 WEP/WPA，新增 Wi-Fi Direct Type1/Type2（默认 Type1，连不上才用 Type2）。PC Remote 支持 USB、Wi-Fi 接入点与 Wi-Fi Direct；后者在 `PC Remote Function → Wi-Fi Direct Info` 显示 SSID/密码；接入点模式需 `Access Authen.` 用户名/密码/指纹，官方建议 On。相机与手机（Creators' App，下称 CA）连接时不能同时做电脑 PC Remote。见[规格](https://helpguide.sony.net/ilc/2320/v1/en/contents/221h_specifications_ilc2320.html)、[Wi-Fi Direct](https://helpguide.sony.net/ilc/2320/v1/en/contents/241h_wifi_direct_setting.html)、[PC Remote](https://helpguide.sony.net/ilc/2320/v1/en/contents/0903_pc_remote_function.html)。

`[第三方]` a6700 不暴露旧 Camera Remote API / ScalarWebAPI（`http://相机IP:8080/sony/camera`）；PC Remote 走 TCP 15740 的 PTP/IP，Wi-Fi Direct 可直连，基础设施模式下有实现经相机 SSH 隧道访问 `localhost:15740`。expo 的 PTP/IP 探测在 2.00 完成认证并取到 1 张 640×360 live view。darkgrade 于 2026-10-13 用 SDK 经 Wi-Fi（Access Authen On）实测 355 属性、改光圈/ISO/WB、拍摄、卡内 JPEG/ARW 下载、AF 点与 OSD。见 [expo 验证](https://github.com/jongan69/expo-sony-camera/blob/main/docs/HARDWARE_VALIDATION.md)、[darkgrade](https://github.com/darkgrade/darkgrade/blob/31927c09f2a52f00e0de46b9fe6906a45b5274fe/apps/docs/link/getting_started/sony-wifi-wip.mdx)、[KewkLW](https://github.com/KewkLW/sony-camera-mcp)。

`[未知]` a6700 是否彻底没有 ScalarWebAPI（无官方否定）；手机端 PTP/IP 长时稳定性、后台与重连；iOS 本地网络权限；PTP2/PTP3 在 2027 年后的实际影响。

**加入 `DIRECT-…`**：Creators' App 用蓝牙自动拉起 Wi-Fi；手动路径为相机 `Smartphone Connection`（按 Delete 显示 SSID/密码）或 PC Remote 的 `Wi-Fi Direct Info`，再由手机 Wi-Fi 手动加入。`[第三方]` sarnau 在 A7R V 实现“BLE 读 SSID/密码→PTP/IP”，未在 a6700 验证，不可假定可用。

### 1.2 蓝牙 4.2 的实际角色

`[已核实]` 蓝牙 4.2（2.4 GHz）：手机配对/自动重连、唤醒/定位/时间同步、`Cnct. while Power OFF`（关机时由手机经蓝牙浏览/传图）、蓝牙遥控器（RMT-P1BT 等）。Creators' App 通过蓝牙自动连 Wi-Fi。见 [蓝牙](https://helpguide.sony.net/ilc/2320/v1/en/contents/0706L_bluetooth_settings.html)、[关机连接](https://helpguide.sony.net/ilc/2320/v1/en/contents/0703_connect_while_power_off.html)、[位置](https://helpguide.sony.net/ilc/2320/v1/en/contents/202h_smartphone_location_info.html)、[CA 连接](https://helpguide.sony.net/di-app/ca/v1/en/contents/CA_connect_camera.html)。

**不传照片。** 媒体走 Wi-Fi；蓝牙负责配对、唤醒/拉起 Wi-Fi、位置、遥控。`[第三方]` 实际使用 BLE GATT：Creators' App 经 BLE 遥测/凭据分发，RMT-P1BT 另走 vendor 服务。darkgrade 于 2026-10-13 在 a6700 上以 RMT-P1BT 完成蓝牙快门、AF、变焦、BULB——第三方可做**非官方遥控**，但不是 Sony 开放 API。

### 1.3 USB-C：模式、供电与边拍边传

`[已核实]` USB-C 为 SuperSpeed USB 5Gbps（USB 3.2）、支持 USB PD；`USB Connection Mode` 有 Sel. When Connect、USB Streaming、MSC、MTP、PC Remote。MSC 读卡、MTP 传图、PC Remote 遥控/取图；USB Streaming 为 UVC（MJPEG/YUV420，720p 仅 MJPEG；PCM 48 kHz/16 bit 2ch），可边流边录卡，但禁用网络/蓝牙/回放且不能 PTP 控制。**USB PD 充电需关机**；开机时 USB 只供电、不充电池（需装电池）。无 RJ45，可用 USB-C USB-LAN 适配器接有线 LAN，或手机热点 tethering；不保证所有适配器。见 [USB 模式](https://helpguide.sony.net/ilc/2320/v1/en/contents/0601_usb_connection.html)、[USB Streaming](https://helpguide.sony.net/ilc/2320/v1/en/contents/211h_usb_streaming.html)、[供电](https://helpguide.sony.net/ilc/2320/v1/en/contents/0601B_usb_power_supply.html)、[充电](https://helpguide.sony.net/ilc/2320/v1/en/contents/0001D_charge_commercially_available_acadaptor.html)、[USB-LAN](https://helpguide.sony.net/ilc/2320/v1/en/contents/0706L_wired_lan_settting.html)。

`[第三方]` expo 在 Android 16/Samsung 上以 UVC 直连 a6700：720p30 MJPEG，57 秒 1,725 帧，最大帧间隔 69 ms；UVC 与 PTP 互斥。Android USB PTP2 可 live view/快门/JPEG，但自称 experimental、无完整矩阵；iOS 仅源码、无 iPhone 实机矩阵。见 [expo UVC](https://github.com/jongan69/expo-sony-camera/blob/main/docs/USB_STREAMING.md)。

**边拍边传**：`[已核实]` Creators' App 在 2.00 下支持传输中继续拍摄、断点续传、只传增量/追加（App ≥2.9.0）；`[未知]` SDK/第三方是否有同等后台传输（SDK 1.13 的 Background File Transfer 不含 a6700）；长期“边拍边传+供电”热/功耗未知。**勿承诺“边充边拍”。**

## 2. 固件升级

`[已核实]` **截至 2026-12-27，a6700 最新固件为 Ver. 2.00，发布 2025-06-10**；Sony 日本/中国页未检索到 2.01/3.00。2.00 更新：单文件夹上限 9,999 张；提升用户 LUT 画质；传输中可继续拍摄、断点续传、只传未传/追加视频（CA ≥2.9.0）；支持直接上传 Creators' Cloud；移除 WPA/WEP；稳定性。见 [Sony 中国固件页](https://service.sony.com.cn/download/firm/00003046.html)、[日本固件页](https://support.d-imaging.sony.co.jp/www/cscs/firm/?mdl=ILCE-6700&lang=jp&area=jp)。

`[已核实]` 官方渠道只有：
- **Creators' App**：需登录；下载到手机再传到已初始化 SD 卡；电量 ≥51%；约 6 分钟；传输后可暂停，在 `Version → Software Update` 继续。见 [CA 固件更新](https://helpguide.sony.net/di-app/ca/v1/en/contents/CA_update_software.html)。
- **SD 卡**：电脑下载 `BODYDATA.DAT`（1,024,017,848 bytes）→ 格式化卡 → 根目录、不改名、全卡仅一个 → 相机 `Version → Software Update` → 约 6 分钟 → 自动重启 → 核对 2.00。需 NP-FZ100 满电、电量 ≥51%、温度不过高、全程不断电/不拔卡。

**未找到 a6700 的电脑端刷机程序**：电脑只用于下载并写 SD 卡。

`[第三方/授权]` **Remote Firmware Update**：SDK 1.13（2024-10-16）引入，兼容机型仅列 ILX-LR1；2.01/2.02 未扩展。CRCommand 2.00（2025-06-23）也引入，但机型支持表在许可提供的 README/命令参考内，公开资料未见 a6700。**结论：a6700 不应假定可用；须向 Sony 书面确认；即使可用，也要 SDK/Command 授权、最新固件与明确机型支持。** 它是许可内功能，门槛随 SDK（免费/PC）或 CRCommand（企业）而来；无个人远程刷机授权。见 [SDK](https://support.d-imaging.sony.co.jp/app/sdk/en/index.html)、[Command](https://support.d-imaging.sony.co.jp/app/cameraremotecommand/en/index.html)。

**第三方 App 能否合法安全升级？** 不能假定。Sony 未授权第三方刷 BODYDATA.DAT；PowerBox/Pico 非官方，且 PowerBox 不提供固件刷写/完整恢复。**诚实方案**：只做版本识别、风险提示与官方渠道引导；不打包、不写入、不触发固件；若 Sony 书面确认并授权 a6700 Remote Firmware Update，再放入授权适配器评估；演示模式明确标注，不模拟刷机进度。

**中国大陆申请**：SDK 免费、可商业销售；CRCommand 免费但**仅企业客户**。入口为[索尼相机遥控工具包](https://www.sonystyle.com.cn/minisite/cross/appcenter/di/camera_remote_toolkit/index.html)，[SDK 申请表](https://www.sonystyle.com.cn/minisite/cross/appcenter/di/camera_remote_toolkit/sdk.html)，[Command](https://www.sonystyle.com.cn/minisite/cross/appcenter/di/camera_remote_toolkit/command.html)，[申请与支持](https://www.sonystyle.com.cn/minisite/cross/appcenter/di/camera_remote_toolkit/support.html)为扫码/官网留资。页面定位企业/商业方案；**个人能否获批 SDK 需向 Sony 确认，Command 不对个人开放**。只做读卡器/本地 LUT 无需申请；涉及相机控制/取图则需申请。

## 3. 照片导入与相机控制

### 3.1 SDK vs Command、许可与 a6700 能力

| 维度 | Camera Remote SDK | Camera Remote Command |
|---|---|---|
| 形态 | 高阶 C++ API + 示例 | PTP 协议参考 + 示例代码 |
| a6700 | 1.09.00（2023-07-19）起支持；最新 2.02.00（2026-06-10） | 支持；仅最新固件；最新 2.02.00 |
| 接口 | USB / 有线 LAN / Wi-Fi（按机型/API） | 同；PTP-IP 自 2024.1.0 |
| 运行环境 | macOS/Windows/Linux；**无 iOS/Android** | 协议级，可自研移动端（需确认） |
| 远程固件更新 | 1.13 加入；仅 ILX-LR1 | 2.00 加入；按机型，公开未知 |

`[已核实]` SDK 列 a6700 支持 USB/LAN/Wi-Fi（逐机型见 API 参考）；`[第三方]` darkgrade 已用 SDK 经 Wi-Fi（Access Authen On）实测控制/取图。故**技术上 a6700 的 Wi-Fi SDK 路径可行**，但官方机型级接口表未公开、许可仅 PC，不能把“手机直接嵌 SDK”当可行方案。

| a6700 功能 | 证据 |
|---|---|
| 遥控/属性/live view | `[已核实]` SDK/Command 支持；`[第三方]` darkgrade 实测 355 属性、AF 点、OSD、1024×680 live view |
| 媒体浏览/下载 | `[已核实]` SDK RemoteTransfer；`[第三方]` darkgrade 列卡并下载 6.18 MB JPEG、27.28 MB ARW |
| 删除/后台传输 | 删除：`[已核实]` SDK 2.00 列 a6700、`[未知]` 未实测；Command 2.00 有删除但按机型；后台：SDK 1.13 不含 a6700 |
| 录像 | `[未知]` darkgrade 因 SD 卡速度被拒（要求 SDXC Class10/U1/V10 或更高），需合格卡复测 |
| 远程固件更新 | `[未知/倾向不支持]` SDK 仅 ILX-LR1；Command 未公开 a6700 |
| 写 Creative Look/PP 参数 | `[未知]` 未见公开兼容表；授权后查 API 并实测 |

**许可关键条款**：非独占、不可转让；SDK 限“在 PC 上安装使用”，可嵌入二进制库并随 App 分发；Command 写“on your device”；不得逆向、修改、拆分、再分发、绕过保护；须取得用户对“使用本应用控制设备后可能失去 Sony 保修”的同意；不得暗示 Sony 官方/背书、须自行支持；受出口管制。**PTP2 风险**：CRCommand 2.02（2026-06-10）称“部分机型自 2027 年起可能无法使用 Camera Control PTP 2，不推荐使用”；名单在许可 README，a6700 是否受影响未知；勿把 PTP2 写死为长期协议。

`[第三方]` 开源实现：
- **expo-sony-camera**（MIT，0.2.1，15★）：Android USB PTP2（live view/拍摄/JPEG）、ScalarWebAPI（仅 A7 III 证据）、Android UVC（a6700 720p30 实证）、iOS PTP2（仅源码）；PTP3 仅路线图。无媒体浏览/删除/录像/属性控制，未认证；可作 Android UVC/PTP 原型，商用需复核 Sony 协议与 2027 风险。
- **FilmLab**（`haml3t-sudo/sony-app`，**无许可证**，0★）：iOS；Wi-Fi Direct + PTP/IP 15740，要求 Access Authen Off；自动取图、胶片模拟、画框、水印。**仅模拟器测试，未上真机 a6700**；无 LICENSE → 不可复用。`OpenPMCA/FilmLab`（MIT）为 PMCA 旧机 app，**不支持 a6700**。
- **PowerBox**（GPL-3.0，238★）：见 §3.2。
- **darkgrade**（Apache-2.0，37★）：用已许可 SDK 的桌面 Console；2026-10-13 在 a6700 验证 SDK over Wi-Fi、RemoteTransfer、BLE；SDK 不随仓库分发。**最佳参考实现**，非手机方案。
- 其他：rathlinus（AGPL-3.0，SDK+HAOS）、KewkLW（无许可证，SSH 隧道，自述 a6700）、sarnau（无许可证，A7R V）、mingwucn（FTP）。

**导入结论**：官方 Creators' App 可经 Wi-Fi/USB 传图；第三方直连须 PTP/IP（SDK/Command）或自研；a6700 无 ScalarWebAPI，SDK 仅 PC。**“手机直接连相机取片”今天只能：① Creators' App → 系统相册 → 本 app；② 读卡器/Files/Photos。** 合法且可立即交付。

### 3.2 PowerBox 专项核查（FW 2.00）

`[项目自述/源码]` 仅 ILCE-6700 FW 2.00；与 Sony 无关；经 USB 维护接口首次安装持久化核心 PBC（1.1.2；PBA 1.1.x；Windows x64 / macOS 13+ Apple Silicon），之后经局域网/Wi-Fi + 网页 4 位 PIN 管理插件。**会改固件字段；无完整备份/固件恢复**；Pico 为硬件救砖（需接线），非普通用户方案；可能“无法启动、数据丢失、影响保修”。见 [PowerBox](https://github.com/xyzhangxin/sony-a6700-powerful)、[安全边界](https://github.com/xyzhangxin/sony-a6700-powerful/blob/main/docs/safety.md)、[Pico](https://github.com/xyzhangxin/sony-a6700-powerful/blob/main/pico/README.md)。

- **LUT/外观**：`looks`（3.3.3）不是写 Sony User LUT，而是把 `.cube`/DCP 拟合为 `.pblook`（PBLF v2）的 4 级原生参数，注册 10 个自定义外观并绑定“创意外观 → 自订 1–6”；源码含 still/movie 矩阵与 gamma，并在 JPEG/ARW 写 XMP 图标。**照片/视频逐格式兼容未给出完整验收表，需实机。**
- **照片 PPLUT**：历史研究；仅 AP 加载/CP 最小候选通过，装 CP 记录器后**冷启动黑屏、无法进 MSC**，机主 2026-11-19 反馈已维修；照片主图 LUT、取景、菜单**均未验收**，且明确“不是可安装功能”。**照片机内 LUT 不可承诺。** 见 [快照](https://github.com/xyzhangxin/sony-a6700-powerful/tree/0aedf1aa8947eb383438542ae0375645f692c330/研究/照片PPLUT)。
- **FTP**：原厂无 FTP；PowerBox 解锁隐藏 FTP 菜单/相关自定义键与上传。历史自述 RAW+JPEG 上传正向；但 2026-12-07 issue #41 称“第二次传输失效，需拔电池”；`mingwucn` 的 FT-101 称回放 FTP 仍不可用、上传未建立。**不稳定，不纳入 app。** 见 [issue #41](https://github.com/xyzhangxin/sony-a6700-powerful/issues/41)、[FT-101](https://github.com/mingwucn/Sony_research_6700/issues/1)。
- **核心/固件**：PowerBox 核心是插件运行时，可经网页/USB 更新；**非相机固件，不提供固件刷写/完整恢复**。
- **风险/许可**：GPL-3.0-only；插件与相机共用进程；仅受信任局域网；机身/保修/数据风险。**不可作产品依赖或默认安装。**

## 4. LUT 与机内色彩

### 4.1 官方 LUT 规格：视频专用

`[已核实]` 17 点或 33 点 `.cube`；User1–User16 共 16 槽；SD 路径 `/Private/Sony/PRO/LUT`；文件名 ≤63 个单字节字符（含 `.cube`）；SD/SDHC 显示 8.3 短名；Input 仅 `S-Gamut3.Cine/S-Log3` 或 `S-Gamut3/S-Log3`；AE Level Offset 0–2 EV。见 [管理 User LUT](https://helpguide.sony.net/ilc/2320/v1/en/contents/211h_manage_lut.html)、[选择 LUT](https://helpguide.sony.net/ilc/2320/v1/en/contents/211h_select_lut.html)。

**监看还是直出？两者都有，但仅视频**：
- `Select LUT` + `Display LUT`：Log 拍摄/回放时在监视器预览；`Embed LUT File` 把 LUT 文件嵌入录制数据（SD/SDHC 锁定 Off；SDXC 可用性需实测），不是烧进画面。
- **PPLUT1–4**（Picture Profile）：直接“以应用了用户 LUT 的画面录制视频”，即视频直出带 LUT；仅视频。见 [Picture Profile](https://helpguide.sony.net/ilc/2320/v1/en/contents/0412D_picture_profile.html)、[Display LUT](https://helpguide.sony.net/ilc/2320/v1/en/contents/211h_display_lut.html)。
- **照片没有 LUT**：相关菜单均标记 movie；照片只有 Creative Look、Picture Profile（PP1–11，含 S-Cinetone/HLG/S-Log3）、WB。

### 4.2 Creative Look 与“尼康云创式配方”映射

`[已核实]` Creative Look：ST、PT、NT、VV、VV2、FL、IN、SH、BW、SE 共 10 种；6 个 Custom Look 槽；可调 Contrast/Highlights/Shadows（-9..+9）、Fade（0..9）、Saturation（-9..+9）、Sharpness（0..9）、Sharpness Range（1..5，视频不可调）、Clarity（0..9）；BW/SE 不可调 Saturation；PP 非 Off 或 Log Shooting On（Flexible ISO）时 Creative Look 固定 `-`。见 [Creative Look](https://helpguide.sony.net/ilc/2320/v1/en/contents/0411B_creative_look.html)。

| 配方要素 | a6700 机内 | 必须 app 后期/约束 |
|---|---|---|
| 基底风格 | Creative Look 10 种；PP1–11 或自编 PP | Creative Look 与 PP/Log 互斥；无配方库/云同步 |
| 对比/高光/阴影/褪色 | 8 个 Creative Look 参数；PP 黑位/Gamma/Knee | 无颗粒/光晕/分离色调；无 HSL |
| 饱和度/色相/WB | Saturation、WB Temp/Tint、PP 色彩/饱和度、DRO | 无分色 HSL、无精细 3D 曲线（照片） |
| 自定义曲线/3D LUT | 仅视频：User1–16 + PPLUT1–4（烧录） | **照片不可**；照片 LUT 只能在 app |
| 命名/颗粒/边框/水印/字幕 | 6 个 Custom Look 存参数但不可命名 | 配方库/云端/批量/颗粒/边框/水印/字幕在 app；写机未验证 |

**结论**：a6700 可“机内近似”部分胶片配方（基底 + 8 参数 + WB/曝光 + PP 细调），但无法复刻完整 LUT/曲线、颗粒、光晕、分色；**照片 LUT 只能后期**；视频可把 33 点 LUT 装入 User 槽并以 PPLUT 直出。

### 4.3 给 app 的 LUT 边界

1. **分域**：`Camera LUT`（S-Log3/S-Gamut3、17/33 点、视频、16 槽）与 `Photo LUT`（显示参考 sRGB/Display P3、照片/RAW、app 内）分开；不要把 S-Log3 LUT 套普通照片，也不要说照片 LUT“机内直出”。
2. **相机包**：只收 17/33 `.cube`；导出 33 点、文件名 ≤63、路径 `/Private/Sony/PRO/LUT`；附 User1–16/PPLUT1–4/“仅视频”说明与 SDXC/Embed 限制。
3. **照片/配方**：本地 3D LUT（17/33/可选 65）、强度、颗粒/光晕/分色/水印/边框；RAW 先渲染再套 LUT；保留 EXIF/ICC，导出 sRGB；系统分享。
4. **不做**：`.pblook`/PowerBox、照片 PPLUT、自动改机内 Creative Look（未见公开 API，未验证）、伪造“已写入相机”。

## 5. 结论与建议

### 5.1 能力矩阵（a6700）

| 能力 | Wi-Fi / 有线 LAN | 蓝牙 | USB-C |
|---|---|---|---|
| 照片/视频传输 | 官方 Creators' App；第三方需 SDK/CRCommand 的 PTP/IP（授权）；无旧 ScalarWebAPI | **不传媒体**；仅配对/凭证/控制 | MSC/MTP/PC Remote/UVC；SDK RemoteTransfer；读卡器最稳 |
| 相机控制 | SDK/Command；darkgrade 实测；需 Access Authen；PTP2 2027 风险 | RMT-P1BT 遥控（快门/AF/变焦）第三方实测；非官方；无媒体 | PC Remote/SDK；Android PTP2 实验；iOS 未认证；UVC 不可控 |
| 固件升级 | Creators' App 官方；SDK 远程更新不适用 a6700 | 无 | SD 卡 BODYDATA.DAT（电脑下载，非 PC 刷机）；无 PC 升级器 |
| LUT/色彩 | 官方不能经 Wi-Fi 写 LUT；PowerBox 网页可写 `.pblook`（非官方） | 无 | 读卡器写 `.cube` 到 SD → 相机 User1–16；仅视频；照片无 LUT |

注：有线 LAN 仅经 USB-C USB-LAN 适配器；手机热点 tethering 可行；LAN 支持按机型/API。

### 5.2 证据三档

- **已核实（官方）**：Wi-Fi/BLE/USB 规格与模式、Wi-Fi Direct Type1/2、WPA/WEP 移除、Creators' App 自动 Wi-Fi/传输/边拍边传、蓝牙不传媒体、USB PD 仅关机充电、UVC 禁用网络、LUT/PPLUT 仅视频、固件 2.00 与官方渠道、SDK/Command 支持 a6700、Remote Firmware Update 仅 ILX-LR1、PTP2 2027 提示。
- **第三方实证（自述，未独立复现）**：darkgrade（SDK over Wi-Fi、RemoteTransfer、BLE a6700，2026-10-13）、expo（UVC 2026-07-29、PTP/IP 单张 live view）、rathlinus/KewkLW/sarnau、PowerBox、FilmLab（模拟器）、mingwucn FT-101。
- **未知/需实机**：a6700 逐命令兼容；删除/后台传输/录像/远程固件更新；PTP2 2027 对 a6700；手机 PTP/IP 稳定性；iOS UVC/ImageCaptureCore；BLE 凭据分发；Creative Look 写入；PowerBox 兼容矩阵/FTP 稳定性；CRCommand 申请结果；USB-LAN 兼容；2.00 后固件兼容。

### 5.3 MVP 诚实范围

**今天可真实工作**：读卡器/系统相册导入（含 CA→相册）；本地 LUT/胶片配方（JPEG/HEIF；RAW 可选 LibRaw）；配方库/对比/强度/颗粒/边框/水印/EXIF；相机 LUT 包导出（33 点 `.cube` + 路径/槽位/PPLUT 说明，仅视频）；机内复现卡；系统分享；标注的演示模式。

**依赖授权/实机**：手机 PTP/IP 控制/取图/删除；SDK 桥；录像；后台传输；固件升级（不列入）；BLE 遥控；Android UVC；配方自动写机（未验证）。

**不做**：照片机内 LUT、PPLUT、FTP/PowerBox、一键刷机、不实“已连接”。

### 5.4 推荐架构

**Capacitor App（TS/Web）+ 原生插件**：`MediaImport`（Files/Photos、SAF、读卡器、可选 MTP/ImageCaptureCore）、`LutEngine`（GPU 3D LUT）、`SonyLink`（协议无关、能力探测）。

- `CardImport`：始终可用、零授权；`SdkBridge`：桌面/边缘 **Sony SDK 授权适配器**（SDK 不随 App 分发），经局域网/配对提供控制、live view、RemoteTransfer。
- `CrCommandPtpIp`：企业授权后，手机原生 PTP/IP（15740，Sony 认证），兼容 PTP2/PTP3；纯手机控制正路。
- `UsbUvc`：Android 预览（expo 可复用），不控制；`BleRemote`：RMT-P1BT，快门/AF/变焦，非官方、无媒体；`MockTransport`：演示独立，UI 徽标/水印，不伪装真实连接。

**安全**：凭证入 Keychain/Keystore、校验指纹；不要求关闭 Access Authen；不打包 SDK；许可/保修知情同意；Sony 商标仅作兼容说明；删除二次确认。

### 5.5 实机测试清单（P0→P2）

- **P0 固件/LUT**：记录 2.00；33 点 LUT → User1–16；PPLUT1–4 烧录；Select/Display/Embed；SD/SDHC/SDXC；63 字符/8.3 名；照片无 LUT；Creative Look 10 种/参数/6 自定义；PP/Log 互斥。
- **P0 导入/导出**：读卡器 JPEG/HEIF/ARW；CA→相册→app；EXIF/ICC；LUT 导出/导入；系统分享。
- **P1 链路**：Wi-Fi Direct（2.4/5G、Type1/2）；Access Authen On/Off；PC Remote；15740 认证；PTP2/PTP3；拍摄/下载/删除/RemoteTransfer；断连/重连/关机/断电；与 CA 互斥；iOS 本地网络；USB（PC Remote/USB-LAN/UVC/Android host/供电/热）；BLE（RMT-P1BT 快门/AF/变焦/BULB，前后台）。
- **P2/PowerBox**：仅备用机 + 备份/Pico；不验收 FTP/PPLUT。
- 记录：成功率、延迟、吞吐、帧率/最大间隔、重连、掉电/热、hash/EXIF、兼容矩阵。

### 5.6 关键风险与未知

- **授权**：SDK 仅 PC、Command 仅企业；结果/周期未知；不能先上线再补。
- **2027 PTP2**：名单在许可 README；a6700 是否受影响未知；勿写死 PTP2。
- **手机直连**：认证/稳定性证据有限；iOS 限制多；先桥接再纯手机。
- **法律**：BLE/PTP 逆向与改固件有许可/保修/安全风险；商用前取法律意见。
- **产品诚实**：机内一键配方、照片 LUT、app 刷机均无官方通道；演示模式必须标注。
- **硬件**：SD 卡速度（录像）、USB 供电/发热、读卡器兼容、镜头/固件差异。

---

**主要来源（均于 2026-12-27 访问）**：Sony [α6700 帮助指南](https://helpguide.sony.net/ilc/2320/v1/en/index.html)、[中国固件页](https://service.sony.com.cn/download/firm/00003046.html)、[Camera Remote SDK](https://support.d-imaging.sony.co.jp/app/sdk/en/index.html)、[SDK 许可](https://support.d-imaging.sony.co.jp/app/sdk/licenseagreement/en.html)、[Camera Remote Command](https://support.d-imaging.sony.co.jp/app/cameraremotecommand/en/index.html)、[Command 许可](https://support.d-imaging.sony.co.jp/app/cameraremotecommand/licenseagreement_d/en.html)、[索尼中国相机遥控工具包](https://www.sonystyle.com.cn/minisite/cross/appcenter/di/camera_remote_toolkit/index.html)；[expo-sony-camera](https://github.com/jongan69/expo-sony-camera)、[FilmLab](https://github.com/haml3t-sudo/sony-app)、[PowerBox](https://github.com/xyzhangxin/sony-a6700-powerful)、[PPLUT 快照](https://github.com/xyzhangxin/sony-a6700-powerful/tree/0aedf1aa8947eb383438542ae0375645f692c330/研究/照片PPLUT)、[issue #41](https://github.com/xyzhangxin/sony-a6700-powerful/issues/41)、[darkgrade 实测](https://github.com/darkgrade/darkgrade/blob/31927c09f2a52f00e0de46b9fe6906a45b5274fe/apps/docs/link/getting_started/sony-wifi-wip.mdx)。
