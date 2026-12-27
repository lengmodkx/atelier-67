import type { ReactNode } from 'react';
import {
  ArrowUpRight,
  BatteryCharging,
  Check,
  CircleAlert,
  CircleCheck,
  ExternalLink,
  FileText,
  FolderOpen,
  Info,
  Layers,
  Lock,
  MonitorSmartphone,
  ShieldCheck,
  Smartphone,
  Usb,
  Wifi,
} from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { FIRMWARE_SAFETY, FIRMWARE_RELEASES, LATEST_FIRMWARE } from '../../data/firmware';
import { useUiStore, type GuideTopic } from '../../store/useUiStore';

const SONY_LINKS = {
  lutManage: 'https://helpguide.sony.net/ilc/2320/v1/en/contents/211h_manage_lut.html',
  lutSelect: 'https://helpguide.sony.net/ilc/2320/v1/en/contents/211h_select_lut.html',
  lutDisplay: 'https://helpguide.sony.net/ilc/2320/v1/en/contents/211h_display_lut.html',
  creativeLook: 'https://helpguide.sony.net/ilc/2320/v1/en/contents/0411B_creative_look.html',
  pcRemote: 'https://helpguide.sony.net/ilc/2320/v1/en/contents/0903_pc_remote_function.html',
  firmwareSd: FIRMWARE_SAFETY.officialGuideUrl,
  firmwareApp: FIRMWARE_SAFETY.creatorsAppGuideUrl,
  firmwareSupport: FIRMWARE_SAFETY.productSupportUrl,
  crCommand: 'https://support.d-imaging.sony.co.jp/app/cameraremotecommand/en/index.html',
};

function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="guide-link" href={href} target="_blank" rel="noreferrer">
      {children} <ExternalLink size={11} />
    </a>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div className="guide-step">
      <span className="guide-step-n mono">{String(n).padStart(2, '0')}</span>
      <div className="guide-step-copy">
        <strong>{title}</strong>
        <div>{children}</div>
      </div>
    </div>
  );
}

function Note({ icon, children, tone = 'default' }: { icon?: ReactNode; children: ReactNode; tone?: 'default' | 'warn' | 'ok' }) {
  return (
    <div className={`guide-note ${tone}`}>
      {icon ?? <Info size={14} />}
      <div>{children}</div>
    </div>
  );
}

const TITLES: Record<GuideTopic, { title: string; subtitle: string }> = {
  realdevice: { title: '真机接入：现状与边界', subtitle: '诚实说明 · 2026.12 · 非 Sony 官方' },
  sdcard: { title: '把 LUT 装进 α6700', subtitle: 'User1–User16 · S-Log3 · SD 卡路径' },
  'pc-remote': { title: 'α6700 连接设置', subtitle: 'Wi-Fi Direct / USB-C / 蓝牙' },
  'firmware-official': { title: '官方固件升级方式', subtitle: 'Creators\' App 与 SD 卡 · 安全第一' },
  privacy: { title: '隐私与本地处理', subtitle: '照片不上传 · 免注册 · 本地优先' },
  'sample-credits': { title: '样片、配方与版权', subtitle: 'Unsplash 样片 · 原创配方 · 开源许可' },
};

export function GuideSheet({
  topic,
  returnTo,
  onClose,
}: {
  topic: GuideTopic;
  returnTo?: 'firmware' | 'settings';
  onClose: () => void;
}) {
  const openOverlay = useUiStore((s) => s.openOverlay);
  const closeOverlay = useUiStore((s) => s.closeOverlay);
  const meta = TITLES[topic];

  const finish = () => {
    if (returnTo === 'firmware') {
      openOverlay({ type: 'firmware' });
    } else if (returnTo === 'settings') {
      openOverlay({ type: 'settings' });
    } else {
      closeOverlay();
    }
  };

  return (
    <Sheet
      title={meta.title}
      subtitle={meta.subtitle}
      onClose={returnTo ? finish : onClose}
      footer={
        <button type="button" className="btn btn-ink btn-block" onClick={finish}>
          {returnTo === 'firmware' ? '返回固件中心' : returnTo === 'settings' ? '返回设置' : '知道了'}
        </button>
      }
    >
      {topic === 'sdcard' ? <SdCardGuide /> : null}
      {topic === 'realdevice' ? <RealDeviceGuide /> : null}
      {topic === 'pc-remote' ? <PcRemoteGuide /> : null}
      {topic === 'firmware-official' ? <FirmwareOfficialGuide /> : null}
      {topic === 'privacy' ? <PrivacyGuide /> : null}
      {topic === 'sample-credits' ? <CreditsGuide /> : null}
    </Sheet>
  );
}

function SdCardGuide() {
  return (
    <div className="guide-body">
      <div className="guide-hero">
        <div className="guide-hero-icon">
          <Layers size={24} strokeWidth={1.5} />
        </div>
        <div>
          <div className="guide-hero-eyebrow mono">α6700 · MANAGE USER LUTS</div>
          <div className="guide-hero-title">机内 LUT 是视频工具，不是照片滤镜。</div>
          <p>
            α6700 提供 User1–User16 共 16 个用户 LUT 槽位，用于 S-Log3 视频的监看或烧录。照片不支持机内 LUT；照片风格请在
            Atelier 67 内套用配方后导出。
          </p>
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">STEP BY STEP</span>
          <h3>四步装进相机</h3>
        </div>
        <Step n={1} title="在 Atelier 67 里准备 .cube">
          在「色彩 → 我的」点「导出 SD 卡包」，或在配方 / LUT 包详情里直接下载 .cube。SD 卡包已按相机要求生成{' '}
          <code>Private/Sony/PRO/LUT</code> 目录结构，并把文件名改成 ≤63 字符的 ASCII 短名。
        </Step>
        <Step n={2} title="解压到 SD 卡根目录">
          用电脑把 <code>Atelier67_SD_LUT.zip</code> 解压到 SD 卡根目录，确认得到{' '}
          <code>/Private/Sony/PRO/LUT/*.cube</code>；建议先备份卡内原有照片。若这张卡还要用于固件升级，请单独准备：
          升级时卡根目录只能有唯一的 <code>BODYDATA.DAT</code>，不要与本包混放。
        </Step>
        <Step n={3} title="在相机里注册到 User1–User16">
          SD 卡插入 α6700 → <code>MENU</code> → 曝光/颜色 → 颜色/色调 → 管理用户 LUT → 导入/编辑 → 选择 User1–User16 →
          选择存储卡 → 选择 .cube → 确定。
        </Step>
        <Step n={4} title="在 Log 拍摄中使用">
          <code>MENU</code> → 曝光/颜色 → 颜色/色调 → 选择 LUT，选择 User1–User16；若要「监看」而不是「烧录」，在{' '}
          <code>显示 LUT</code> 中开启。想把 LUT 直接烧进视频，请使用 <code>PPLUT1–PPLUT4</code> 设置。
        </Step>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">A6700 RULES</span>
          <h3>相机端的硬规则</h3>
        </div>
        <div className="guide-check-list">
          <div>
            <Check size={13} />
            <span>
              <b>格式：</b>17 点或 33 点 CUBE 文件（.cube）；推荐 33 点。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
            <b>路径：</b>
              <code>/Private/Sony/PRO/LUT</code>（α6700 使用 SD 卡）。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
              <b>文件名：</b>含 .cube 在内 ≤63 个单字节字符；SD / SDHC 卡可能显示为 8.3 短名。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
              <b>输入：</b>S-Log3；仅视频。照片不支持机内 LUT。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
              <b>槽位：</b>User1–User16；固件 2.00 提升了使用用户 LUT 时的画质。
            </span>
          </div>
        </div>
        <Note icon={<Info size={14} />}>
          显示 LUT ≠ 烧录。监看用「显示 LUT」（通常只影响监看/元数据），要把 LUT 写进视频请使用 PPLUT1–PPLUT4。不同固件与拍摄模式下行为可能不同，请以实机与 Sony 帮助指南为准。
        </Note>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">OFFICIAL HELP</span>
          <h3>Sony 官方说明</h3>
        </div>
        <div className="guide-links">
          <Ext href={SONY_LINKS.lutManage}>Manage User LUTs — 注册与路径</Ext>
          <Ext href={SONY_LINKS.lutSelect}>Select LUT — 选择用户 LUT</Ext>
          <Ext href={SONY_LINKS.lutDisplay}>Display LUT — 显示 LUT</Ext>
          <Ext href={SONY_LINKS.creativeLook}>Creative Look — 机内直出参数</Ext>
        </div>
      </div>

      <Note tone="warn" icon={<CircleAlert size={15} />}>
        不要在相机上安装非官方插件或修改固件来实现 LUT 写入。这类方案不受 Sony 支持，存在无法开机、丢失数据与保修风险；Atelier 67 不依赖它们。
      </Note>
    </div>
  );
}

function RealDeviceGuide() {
  return (
    <div className="guide-body">
      <div className="guide-hero">
        <div className="guide-hero-icon">
          <ShieldCheck size={24} strokeWidth={1.5} />
        </div>
        <div>
          <div className="guide-hero-eyebrow mono">WHAT IS REAL TODAY</div>
          <div className="guide-hero-title">演示不是假装。我们把边界写清楚。</div>
          <p>
            当前构建是「演示相机」：连接、传输、固件升级均为本机模拟，不会访问或写入真实 α6700。下面哪些今天就能真实使用，哪些需要原生插件与 Sony 授权。
          </p>
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">WORKS TODAY</span>
          <h3>今天就能真实使用</h3>
        </div>
        <div className="guide-check-list">
          <div>
            <CircleCheck size={14} />
            <span>
              <b>本地导入：</b>用读卡器把 α6700 的 JPG 拷到手机，或先用 Sony Creators&apos; App 将照片导入系统相册，再在 Atelier 67 的「导入本地照片」中读取；也支持直接选手机相册照片。
            </span>
          </div>
          <div>
            <CircleCheck size={14} />
            <span>
              <b>配方与 LUT：</b>12 枚原创配方、LUT 市场、.cube 导入、实时对比、强度 / 颗粒 / 暗角微调、保存自定义配方、导出 .cube 与 SD 卡包——全部在本机真实执行。
            </span>
          </div>
          <div>
            <CircleCheck size={14} />
            <span>
              <b>导出与分享：</b>导出 JPEG 到相册 / 下载目录，或调用系统分享；本地处理、无需登录；示例固件更新只作演示。
            </span>
          </div>
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">REAL DEVICE PATH</span>
          <h3>真机直连还缺什么</h3>
        </div>
        <div className="guide-table">
          <div className="guide-tr">
            <span className="guide-th">能力</span>
            <span className="guide-th">现实情况</span>
          </div>
          <div className="guide-tr">
            <span>
              <b>Wi-Fi 取图 / 控制</b>
            </span>
            <span>
              第三方报告 a6700 不提供可用的旧版 Camera Remote API / ScalarWebAPI；现代方案是 <b>PC Remote + PTP/IP（TCP 15740）</b>。企业授权的 Sony Camera Remote Command 已有第三方在
              a6700 上经 Wi-Fi 读取属性、拍摄并下载 JPEG / ARW 的实证；个人/商业 app 需向 Sony 申请授权。
            </span>
          </div>
          <div className="guide-tr">
            <span>
              <b>USB-C 数据线</b>
            </span>
            <span>
              Android 可走 USB Host + PTP2；iOS 可走 ImageCaptureCore。现有开源 expo-sony-camera 在 Android USB PTP / UVC 上有 a6700 实证，但仍属实验性，需原生开发与实机测试。
            </span>
          </div>
          <div className="guide-tr">
            <span>
              <b>蓝牙 BLE</b>
            </span>
            <span>
              用于手机配对、定位、唤醒与切换 Wi-Fi（Creators&apos; App 方式），也可连接蓝牙遥控器；<b>照片传输仍走 Wi-Fi / USB</b>。第三方 BLE 凭据分发需实机验证。
            </span>
          </div>
          <div className="guide-tr">
            <span>
              <b>固件升级</b>
            </span>
            <span>
              官方仅支持 <b>Creators&apos; App</b> 或 <b>SD 卡 BODYDATA.DAT</b>（电脑仅用于下载/写卡）。Sony SDK 的 Remote Firmware Update 目前未确认支持 a6700；本 app 不提供真机刷写。
            </span>
          </div>
          <div className="guide-tr">
            <span>
              <b>LUT 写入相机</b>
            </span>
            <span>
              官方路径是 SD 卡导入 User1–User16；本 app 负责准备 .cube 与目录结构。非官方插件（如 PowerBox）涉及修改机身，存在变砖与保修风险，我们不依赖、不引导。
            </span>
          </div>
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">RECOMMENDED PATH</span>
          <h3>推荐落地顺序</h3>
        </div>
        <div className="guide-roadmap">
          <div className="guide-roadmap-item is-done">
            <span className="mono">P0 · 已交付</span>
            <b>本地导入 + 配方 / LUT 工作台 + 导出 + SD 卡包 + 官方固件引导</b>
            <p>不依赖 Sony 授权，今天就能给 a6700 用户使用；也是本原型的全部真实功能。</p>
          </div>
          <div className="guide-roadmap-item">
            <span className="mono">P1 · 需授权 / 原生</span>
            <b>企业申请 Camera Remote Command，原生插件做 Wi-Fi / USB 导入</b>
            <p>先完成 Android USB PTP2 / iOS ImageCaptureCore 与 Wi-Fi PTP/IP 的实机验证；保留 Mock 驱动用于演示与测试。</p>
          </div>
          <div className="guide-roadmap-item">
            <span className="mono">P2 · 需 Sony 确认</span>
            <b>远程固件更新 + BLE 自动重连 + 相机内 Creative Look 写入</b>
            <p>只有 Sony 明确支持 a6700 且完成签名/断电保护验证后才上线；否则继续做官方通道引导。</p>
          </div>
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">LICENSE & SAFETY</span>
          <h3>授权与安全要点</h3>
        </div>
        <div className="guide-check-list">
          <div>
            <Lock size={13} />
            <span>
              Camera Remote Command 免费但仅面向企业客户，可商用、需签许可；Camera Remote SDK 为桌面端。不得逆向、拆分或再分发 Sony 组件。
            </span>
          </div>
          <div>
            <Lock size={13} />
            <span>
              使用第三方控制方案时，应明确告知用户「设备经本应用控制后可能影响 Sony 保修」，且不得暗示 Sony 官方或背书。
            </span>
          </div>
          <div>
            <Lock size={13} />
            <span>
              USB PD 充电仅在相机关机时生效；开机连接通常只供电、不充电池，不能承诺「边充边拍」。
            </span>
          </div>
        </div>
        <div className="guide-links">
          <Ext href={SONY_LINKS.crCommand}>Sony Camera Remote Command — 授权申请与能力</Ext>
          <Ext href={SONY_LINKS.firmwareApp}>Sony 官方 — 通过 Creators&apos; App 升级固件</Ext>
          <Ext href={SONY_LINKS.firmwareSd}>Sony 官方 — SD 卡固件升级说明</Ext>
        </div>
      </div>

      <Note icon={<Info size={14} />}>
        本页结论来自 2026-12-27 可访问的官方文档与公开实证；完整来源、证据分级与实机测试清单见项目 <code>docs/research/sony-a6700-feasibility.md</code>。Sony、α、ILCE 为 Sony Corporation 的商标；Atelier 67 为独立产品，非 Sony 官方应用。
      </Note>
    </div>
  );
}

function PcRemoteGuide() {
  return (
    <div className="guide-body">
      <div className="guide-hero">
        <div className="guide-hero-icon">
          <MonitorSmartphone size={24} strokeWidth={1.5} />
        </div>
        <div>
          <div className="guide-hero-eyebrow mono">A6700 CONNECTION SETTINGS</div>
          <div className="guide-hero-title">三种连接，各司其职。</div>
          <p>
            Wi-Fi 负责取图与控制，USB-C 负责高速传输，蓝牙负责配对、唤醒与切换。真实的 a6700 不会通过蓝牙传照片；三者的角色不要混淆。
          </p>
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">WI-FI DIRECT</span>
          <h3>无线连接 · PC Remote / PTP-IP</h3>
        </div>
        <Step n={1} title="开启 PC Remote">
          相机 <code>MENU</code> → 网络 → Cnct./PC Remote → PC Remote Function → <b>PC Remote: 开</b>。
        </Step>
        <Step n={2} title="查看 Wi-Fi Direct 信息">
          <code>MENU</code> → 网络 → Cnct./PC Remote → Wi-Fi Direct Info，记录 SSID（通常为 DIRECT-xxxx:ILCE-6700）与密码。
        </Step>
        <Step n={3} title="手机加入相机热点">
          在手机系统 Wi-Fi 中连接相机热点；相机与手机不要同时连接 Creators&apos; App，避免抢占连接。
        </Step>
        <Step n={4} title="建立 PTP/IP 会话">
          相机通常位于 192.168.122.1，PTP/IP 端口 15740。授权 SDK / Command 按官方方式处理访问认证（Access Authen）；第三方 PoC 常见做法是关闭 Access Authen，但仅用于测试。
        </Step>
        <Note icon={<Wifi size={14} />}>
          a6700 不提供旧版 Camera Remote API / ScalarWebAPI；现代取图与控制走 PC Remote + PTP/IP。当前演示相机不会真的加入热点；真机方案见「真机接入」。
        </Note>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">USB-C</span>
          <h3>有线连接 · 更快、更稳</h3>
        </div>
        <Step n={1} title="准备数据线">
          使用支持数据传输的 USB-C 线（不是只有充电功能的线）；连接手机与相机。
        </Step>
        <Step n={2} title="选择 USB 连接模式">
          相机 <code>MENU</code> → 设置 → USB → USB Connection Mode：PC Remote 用于控制/取图；Mass Storage 或 MTP 用于文件访问。按你的原生方案选择。
        </Step>
        <Step n={3} title="授权与识别">
          Android 需允许 USB 访问；iOS 需支持 USB 主机并让 app 保持前台。随后由原生插件建立 PTP 会话或读取媒体。
        </Step>
        <Note tone="warn" icon={<BatteryCharging size={14} />}>
          USB PD 充电只在相机关机时生效；开机连接时通常只供电、不充电池。长时间拍摄请准备充足电量，不要依赖「边拍边充」。
        </Note>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">BLUETOOTH</span>
          <h3>蓝牙 · 配对与唤醒</h3>
        </div>
        <Step n={1} title="打开相机蓝牙">
          相机 <code>MENU</code> → 网络 → Bluetooth → Bluetooth 功能: 开；在手机上配对 ILCE-6700。
        </Step>
        <Step n={2} title="用于配对、定位与唤醒">
          在 Creators&apos; App 中，蓝牙用于手机与相机配对、位置信息与自动切换 Wi-Fi；a6700 也支持蓝牙遥控器（Bluetooth Rmt Ctrl）。
        </Step>
        <Step n={3} title="照片仍走 Wi-Fi / USB">
          蓝牙不具备媒体传输通道。Atelier 67 若检测到蓝牙已配对但 Wi-Fi/USB 未连接，会提示先建立传输通道。
        </Step>
      </div>

      <div className="guide-links">
        <Ext href={SONY_LINKS.pcRemote}>Sony Help Guide — PC Remote Function</Ext>
        <Ext href={SONY_LINKS.crCommand}>Sony Camera Remote Command — 支持的接口</Ext>
      </div>
    </div>
  );
}

function FirmwareOfficialGuide() {
  return (
    <div className="guide-body">
      <div className="guide-hero">
        <div className="guide-hero-icon">
          <FileText size={24} strokeWidth={1.5} />
        </div>
        <div>
          <div className="guide-hero-eyebrow mono">OFFICIAL FIRMWARE · {LATEST_FIRMWARE.version}</div>
          <div className="guide-hero-title">真机固件，请走 Sony 官方通道。</div>
          <p>
            a6700 最新系统软件为 <b>Ver. {LATEST_FIRMWARE.version}</b>（{LATEST_FIRMWARE.date}，BODYDATA.DAT 约 1.0 GB）。Sony 提供
            Creators&apos; App 与 SD 卡两种官方升级方式；本 app 的升级流程是演示，不会写入真实相机。
          </p>
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">METHOD A · RECOMMENDED</span>
          <h3>用 Creators&apos; App 升级</h3>
        </div>
        <Step n={1} title="确认系统版本">
          相机 <code>MENU</code> → 设置 → 设置选项 → 版本。如果已经是最新版本（2.00），无需重复升级。
        </Step>
        <Step n={2} title="更新 Creators' App">
          从 App Store / Google Play 安装或更新 Sony Creators&apos; App（建议 2.9.0 及以上），按 app 指引连接 α6700。
        </Step>
        <Step n={3} title="在 app 内检查更新">
          在 Creators&apos; App 的相机设置中找到系统软件更新；部分旧固件版本可能要求先通过 SD 卡 / 电脑升级到中转版本，以 Sony 官方页面说明为准。
        </Step>
        <Step n={4} title="保持供电与连接">
          建议使用充满电的 NP-FZ100（电量需高于 51%）、稳定 Wi-Fi，并保持 app 前台；升级完成后相机会自动重启。
        </Step>
        <Note icon={<CircleAlert size={14} />}>
          Sony 官方中国服务视频说明：部分机型/固件版本可能需要先使用电脑或存储卡更新到指定版本后，才能在 app 内升级。请以 Sony 官网与 Creators&apos; App 实际提示为准。
        </Note>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">METHOD B · SD CARD</span>
          <h3>用 SD 卡升级（BODYDATA.DAT）</h3>
        </div>
        <Step n={1} title="准备存储卡">
          用相机格式化一张 SD 卡；卡内不能再有其它 BODYDATA.DAT 文件（升级前请备份卡内照片）。
        </Step>
        <Step n={2} title="从 Sony 官网下载固件">
          在电脑上打开 Sony α6700 支持页，下载 Ver. {LATEST_FIRMWARE.version} 的 BODYDATA.DAT（约 1.0 GB），保存到格式化后的 SD 卡根目录，不要改名。
        </Step>
        <Step n={3} title="在相机上执行升级">
          插入 SD 卡，确认电池电量高于 51% 并推荐充满电；相机温度过高时先冷却。按 Sony 官方步骤执行升级，期间不要拔电池、断电或取出存储卡。
        </Step>
        <Step n={4} title="重启并验证">
          升级完成后相机自动重启；到 <code>MENU</code> → 设置 → 设置选项 → 版本确认显示 2.00。
        </Step>
        <Note tone="warn" icon={<CircleAlert size={14} />}>
          固件升级中断电可能导致相机无法工作。请使用满电电池、确认电池盖盖好、保持相机温度正常；不要在升级过程中操作相机或拔卡。
        </Note>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">VERSION NOTES</span>
          <h3>2.00 主要更新</h3>
        </div>
        <div className="guide-check-list">
          {LATEST_FIRMWARE.highlights.map((h) => (
            <div key={h}>
              <Check size={13} />
              <span>{h}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">OFFICIAL SOURCES</span>
          <h3>官方入口</h3>
        </div>
        <div className="guide-links">
          <Ext href={SONY_LINKS.firmwareSd}>Sony 中国 — ILCE-6700 Ver.2.00 存储卡升级说明</Ext>
          <Ext href={SONY_LINKS.firmwareApp}>Sony 中国 — 通过 Creators&apos; App 进行固件升级</Ext>
          <Ext href={SONY_LINKS.firmwareSupport}>Sony 支持 — ILCE-6700 系统软件下载页</Ext>
        </div>
      </div>

      <Note icon={<Info size={14} />}>
        为什么 Atelier 67 不直接刷固件？目前 Sony 仅通过 Creators&apos; App 与 SD 卡提供 a6700 固件更新；Camera Remote Command 的 Remote Firmware Update 未确认支持 a6700。演示升级仅用于验证「检查 → 说明 → 检查清单 → 进度 → 完成」的体验，不代表真机写入能力。
      </Note>
    </div>
  );
}

function PrivacyGuide() {
  return (
    <div className="guide-body">
      <div className="guide-hero">
        <div className="guide-hero-icon">
          <ShieldCheck size={24} strokeWidth={1.5} />
        </div>
        <div>
          <div className="guide-hero-eyebrow mono">PRIVACY BY DESIGN</div>
          <div className="guide-hero-title">你的照片，不必离开手机。</div>
          <p>
            当前原型没有账号系统、没有云端照片上传、没有分析 SDK。导入的照片、配方预览与导出图都在本机浏览器 / WebView 内处理；状态保存在本机
            localStorage 与 IndexedDB。
          </p>
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">WHAT WE STORE</span>
          <h3>本机保存了什么</h3>
        </div>
        <div className="guide-check-list">
          <div>
            <Check size={13} />
            <span>
              <b>设置与图库索引：</b>设备演示状态、图库条目、已安装 LUT / 自定义配方元数据，保存在 localStorage。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
              <b>照片与 LUT 文件：</b>本地导入的原片、预览图、导入的 .cube 与自定义配方 .cube 保存在 IndexedDB；不会发送到服务器。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
              <b>清除方式：</b>「设置 → 重置演示数据」会清空 localStorage、IndexedDB 中的本机数据并恢复初始演示状态。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
              <b>导出：</b>照片通过系统下载 / 分享 / 保存到相册离开 app，由你选择目标；原型不上传任何照片或 EXIF。
            </span>
          </div>
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">PERMISSIONS</span>
          <h3>权限与原生构建</h3>
        </div>
        <div className="guide-check-list">
          <div>
            <Check size={13} />
            <span>
              <b>相册：</b>仅在你点击「导出到手机 / 保存到相册」时请求写入权限；不读取整本相册。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
              <b>文件选择：</b>通过系统文件选择器导入 .cube / 照片；app 只读取你选中的文件。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
              <b>网络：</b>网页预览仅加载本机资源；原生真机方案接入后，若需连接相机热点或调用 Sony SDK，将单独说明并请求网络 / 本地网络权限。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
              <b>未来云功能：</b>若上线配方云同步、创作者市场或云备份，将默认关闭、单独征得同意，并提供删除与导出入口。
            </span>
          </div>
        </div>
      </div>

      <Note icon={<Info size={14} />}>
        本原型使用 Unsplash 样片做演示；样片会在首次加载配方封面时由本机读取，不涉及你的个人照片。完整隐私与上架合规清单见项目文档。
      </Note>
    </div>
  );
}

function CreditsGuide() {
  const photographers = [
    'Roman Manshin',
    'Guillaume Bolduc',
    'Roman Laschov',
    'Valentin Beauvais',
    'Ryiin C',
    'Annie Spratt',
    'Ilse Stokking',
    'Oleksii Piekhov',
    'Howard Bouchevereau',
    'Sebastian Schuster',
    'Tanya Barrow',
    'Jeet Datta',
    'Pierre Borthiry',
    'Uliana Semenova',
  ];
  return (
    <div className="guide-body">
      <div className="guide-hero">
        <div className="guide-hero-icon">
          <Smartphone size={24} strokeWidth={1.5} />
        </div>
        <div>
          <div className="guide-hero-eyebrow mono">CREDITS & LICENSES</div>
          <div className="guide-hero-title">好照片，来自真实的摄影师。</div>
          <p>
            内建样片来自 Unsplash，依 Unsplash License 使用；14 位摄影师的作品让配方有了可被看见的样子。完整来源页与授权台账见{' '}
            <code>docs/research/asset-attribution.md</code>。
          </p>
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">SAMPLE PHOTOGRAPHY</span>
          <h3>样片摄影师（Unsplash）</h3>
        </div>
        <div className="credits-grid">
          {photographers.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        <Note icon={<Info size={14} />}>
          Unsplash License 允许免费商用与改编，但不允许将原图单独转售或搭建竞品图库；也不包含肖像权与商标权。Atelier 67 的样片仅用于配方演示与氛围展示，不暗示摄影师、人物或品牌为产品背书。样片相机 / 镜头 / 拍摄参数为演示数据，非原图 EXIF。
        </Note>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">ORIGINAL CONTENT</span>
          <h3>配方、LUT 与作者</h3>
        </div>
        <div className="guide-check-list">
          <div>
            <Check size={13} />
            <span>
              <b>12 枚配方与 18 枚 LUT</b> 均为 Atelier 67 演示原创设定；作者名（Atelier Lab、阿澈、小满、林见夏、陈屿）为演示设定，不对应真实合作或代言。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
              <b>.cube 文件</b>由本 app 的 3D LUT 引擎生成，可自由用于个人调色；未使用 Kodak、Fujifilm、Ilford 等胶片品牌商标命名或暗示授权。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
              <b>固件信息</b>引用 Sony 官方公开说明；Sony、α、ILCE 为 Sony Corporation 商标。Atelier 67 为独立产品，非 Sony 官方应用、未获 Sony 背书。
            </span>
          </div>
        </div>
      </div>

      <div className="guide-section">
        <div className="guide-section-title">
          <span className="mono">OPEN SOURCE</span>
          <h3>字体与开源组件</h3>
        </div>
        <div className="guide-check-list">
          <div>
            <Check size={13} />
            <span>
              <b>字体（OFL）：</b>Instrument Serif、Instrument Sans、Noto Serif SC、Noto Sans SC、DM Mono；许可文件随 app 打包在 <code>public/fonts/licenses/</code>。
            </span>
          </div>
          <div>
            <Check size={13} />
            <span>
              <b>开源库：</b>React、Vite、Zustand、lucide-react、fflate、exifr、Capacitor、vite-plugin-pwa 等，遵循各自 MIT / Apache-2.0 / ISC 许可。
            </span>
          </div>
        </div>
      </div>

      <Note icon={<Info size={14} />}>
        公开检索未发现同名摄影 App，但「Atelier 67」在欧盟多类已有其他行业主体使用；正式商业化前请在 CNIPA / EUIPO 等做商标检索与注册，并评估是否使用「Atelier 670」等备选。
      </Note>
    </div>
  );
}
