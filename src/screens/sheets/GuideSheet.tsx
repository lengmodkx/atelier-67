import {
  ArrowUpRight,
  Check,
  Frame as FrameIcon,
  Info,
  Layers,
  Lock,
  MonitorSmartphone,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { SONY_CAMERAS } from '../../data/sonyCameras';
import { useUiStore, type GuideTopic } from '../../store/useUiStore';

const SOURCE_URLS = {
  creators: 'https://support.sony.jp/electronics/support/e-mount-body-ilce-7-series/ilce-7sm3/articles/CCCA03001',
  accessAuth: 'https://helpguide.sony.net/ilc/2540/v1/en/contents/221h_access_authentication_settings.html',
  command: 'https://support.d-imaging.sony.co.jp/app/cameraremotecommand/en/index.html',
  sdk: 'https://support.d-imaging.sony.co.jp/app/sdk/en/index.html',
};

const META: Record<GuideTopic, { title: string; subtitle: string }> = {
  realdevice: { title: '真机接入：现状与边界', subtitle: 'Sony 全系 · 无线读片按机型分层' },
  frame: { title: '边框与相机参数', subtitle: '模板 · 留白 · 参数来源 · 我的边框' },
  sdcard: { title: '把 LUT 装进相机', subtitle: '仅支持机型 · S-Log3 视频 · SD 卡路径' },
  'pc-remote': { title: 'Sony 相机连接设置', subtitle: 'Wi-Fi Direct · 蓝牙 · USB-C · 访问认证' },
  privacy: { title: '隐私与本地处理', subtitle: '照片不上传 · 免注册 · 本机数据' },
  'sample-credits': { title: '样片、配方与版权', subtitle: 'Unsplash · 原创设定 · 开源许可' },
};

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a className="guide-link" href={href} target="_blank" rel="noopener noreferrer">
      {children} <ArrowUpRight size={12} />
    </a>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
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

export function GuideSheet({
  topic,
  returnTo,
  onClose,
}: {
  topic: GuideTopic;
  returnTo?: 'settings';
  onClose: () => void;
}) {
  const openOverlay = useUiStore((s) => s.openOverlay);
  const closeOverlay = useUiStore((s) => s.closeOverlay);
  const setTab = useUiStore((s) => s.setTab);
  const meta = META[topic];

  const finish = () => {
    if (returnTo === 'settings') {
      openOverlay({ type: 'settings' });
    } else {
      closeOverlay();
    }
  };

  return (
    <Sheet
      title={meta.title}
      subtitle={meta.subtitle}
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-ink btn-block" onClick={finish}>
          {returnTo === 'settings' ? '返回设置' : '知道了'}
        </button>
      }
    >
      <div className="guide-body">
        {topic === 'realdevice' ? <RealDeviceGuide /> : null}
        {topic === 'frame' ? <FrameGuide onGo={() => { closeOverlay(); setTab('frame'); }} /> : null}
        {topic === 'sdcard' ? <SdCardGuide /> : null}
        {topic === 'pc-remote' ? <ConnectionGuide /> : null}
        {topic === 'privacy' ? <PrivacyGuide /> : null}
        {topic === 'sample-credits' ? <CreditsGuide /> : null}
      </div>
    </Sheet>
  );
}

function RealDeviceGuide() {
  return (
    <>
      <div className="guide-hero">
        <div className="guide-hero-icon">
          <ShieldCheck size={22} strokeWidth={1.6} />
        </div>
        <div>
          <div className="guide-hero-title">“全系”今天能兑现的，是照片到手机之后的编辑。</div>
          <p>
            Atelier 67 支持 {SONY_CAMERAS.length} 款代表机型的演示选择；真实照片链路按机型分四层。所有无线连接与相机读取在 App 内目前为演示，不会访问真实相机。
          </p>
        </div>
      </div>

      <section className="guide-section">
        <div className="guide-section-title">
          <span className="mono">TIERS</span>
          <h3>四档能力：可做 / 演示与内测 / 待授权 / 不做</h3>
        </div>
        <div className="guide-table">
          <div className="guide-tr">
            <b>可做（今天，无需 Sony 授权）</b>
            <span>
              读卡器 / 系统相册 / 文件 / 系统分享导入；App 内 14 枚创意外观、LUT、边框、导出；Creators&apos; App（CA）→ 共享 / CA_IMAGES → 本 App；Imaging Edge Mobile（IEM）→ 相册 → 本 App；只读版本提示。
            </span>
          </div>
          <div className="guide-tr">
            <b>演示 / 实验性内测</b>
            <span>
              App 内 Wi-Fi / 蓝牙连接与读取流程为演示；真机直连先做 Android α6700（PTP/IP + SSH + BLE，社区项目已有实证），再评估 A7R V / A7 V / ZV-E10；iOS 暂无已交付的 α6700 读卡方案。
            </span>
          </div>
          <div className="guide-tr">
            <b>待 Sony 授权</b>
            <span>
              Camera Remote Command 2.02（企业申请、覆盖约 50 款）是唯一可能覆盖手机与老机的官方路径；Camera Remote SDK 2.02 仅 Windows / macOS / Linux、许可限 PC；2026 年无移动端 SDK 或公开 API。
            </span>
          </div>
          <div className="guide-tr">
            <b>不做</b>
            <span>
              App 内固件升级 / 刷机；BLE 传图；写相机内部存储或机内配方；要求用户关闭访问认证；未经实机验证就宣称“已连接”。
            </span>
          </div>
        </div>
      </section>

      <section className="guide-section">
        <div className="guide-section-title">
          <span className="mono">MODELS</span>
          <h3>机型分组与注意事项</h3>
        </div>
        <div className="guide-table">
          <div className="guide-tr">
            <b>A · 强制 SSH 新机</b>
            <span>
              α7 V、α7R VI、RX10 V：访问认证菜单没有 Off，PTP/IP 必须经 SSH 隧道；RX10 V 未列入 SDK / Command 2.02。优先 CA 接力 / 读卡器。
            </span>
          </div>
          <div className="guide-tr">
            <b>B · CA 主力</b>
            <span>
              α6700、α7C II / CR、ZV-E1、ZV-E10 II、ZV-1 II、α7R V、α7 IV、α7S III、α1 / α1 II、α9 III、RX1R III、FX3 / FX30 / FX2 等。
            </span>
          </div>
          <div className="guide-tr">
            <b>C · IEM 过渡</b>
            <span>α7C、α7 III、α7R IV、α9 II、ZV-E10、ZV-1、α6400 / α6600 / α6100、RX100 VII：IEM 只得到 JPEG（RAW 被转码）。</span>
          </div>
          <div className="guide-tr">
            <b>D · ≤2018 旧机</b>
            <span>IEM 接力；旧 Camera Remote API 已于 2020-12 停止支持，仅适合老机存量 PoC。</span>
          </div>
        </div>
      </section>

      <section className="guide-section">
        <div className="guide-section-title">
          <span className="mono">CA / IEM</span>
          <h3>官方接力路径：两个容易踩的坑</h3>
        </div>
        <div className="guide-check-list">
          <div>
            <Check size={14} />
            <span>
              <b>CA 默认只传 2M / Proxy：</b>请在 Creators&apos; App 与相机都把影像尺寸设为「原始」；CA 图片在 <code>CA_IMAGES</code> 文件夹，不一定自动出现在系统相册，可用 CA 的「共享」发到本 App（后续可注册系统分享目标）。
            </span>
          </div>
          <div>
            <Check size={14} />
            <span>
              <b>CA 与 IEM 互斥：</b>同一台相机不要同时被两个官方 App 占用；IEM 只传 JPEG，RAW+JPEG 仅传 JPEG；HEIF 仅部分新机与 iPhone / iPad 支持。
            </span>
          </div>
          <div>
            <Check size={14} />
            <span>
              <b>蓝牙不传照片：</b>BLE 只做配对、唤醒、GPS 与切换 Wi-Fi / 遥控；照片走 WI-Fi Direct、USB-C 或读卡器。
            </span>
          </div>
        </div>
      </section>

      <div className="guide-note warn">
        <TriangleAlert size={14} />
        <div>
          <b>不提供固件升级：</b>本 App 不提供、也不引导在 App 内升级相机固件。固件更新请使用 Sony 官方 Creators&apos; App 或 SD 卡方式。相机固件版本仍会影响 CA / SDK / Command 的兼容性，请在相机与官方页面确认。
        </div>
      </div>

      <section className="guide-section">
        <div className="guide-section-title">
          <span className="mono">NEXT</span>
          <h3>最小实机与授权路径</h3>
        </div>
        <div className="guide-check-list">
          <div>
            <Check size={14} />
            <span>企业主体经 Sony 中国「相机遥控工具包」申请 Camera Remote Command，范围限定为「只读照片导入」，确认移动端自研 PTP / SSH、分发与保修边界。</span>
          </div>
          <div>
            <Check size={14} />
            <span>实机验证建议：α6700、α7C II 或 α7 IV、α7 V、α6600 或 α6400、RX100 VII、RX10 V + iPhone；以已核实机型为先。</span>
          </div>
        </div>
      </section>

      <div className="guide-links">
        <Ext href={SOURCE_URLS.creators}>Sony 官方 — Creators&apos; App 支持机型与传输说明</Ext>
        <Ext href={SOURCE_URLS.accessAuth}>Sony 帮助指南 — 访问认证（Access Authentication）</Ext>
        <Ext href={SOURCE_URLS.command}>Sony — Camera Remote Command 2.02</Ext>
        <Ext href={SOURCE_URLS.sdk}>Sony — Camera Remote SDK 2.02</Ext>
      </div>

      <div className="guide-note">
        <Info size={14} />
        <div>
          详细证据、逐机型矩阵与来源见 <code>docs/research/sony-multicamera-connectivity.md</code>（2026-12-28 核实，48 条来源）。本文不构成法律意见；Sony 授权、协议与机型支持以官方最新说明为准。
        </div>
      </div>
    </>
  );
}

function FrameGuide({ onGo }: { onGo: () => void }) {
  return (
    <>
      <div className="guide-hero">
        <div className="guide-hero-icon">
          <FrameIcon size={22} strokeWidth={1.6} />
        </div>
        <div>
          <div className="guide-hero-title">调色之后的印样桌：把相机参数留在照片边上。</div>
          <p>
            Frame Studio 参考了 GearFrame 的“机身 / 参数排版”与光影边框的参数水印、留白与自定义思路，但模板、命名与画面全部为 Atelier 67 原创，不使用 Sony、Leica、Hasselblad 等品牌标识或机身素材。
          </p>
        </div>
      </div>

      <section className="guide-section">
        <div className="guide-section-title">
          <span className="mono">TEMPLATES</span>
          <h3>6 款原创模板 + 我的边框</h3>
        </div>
        <div className="guide-check-list">
          <div>
            <Check size={14} />
            <span>
              <b>银盐白边 / 暗房黑框 / 胶片齿孔：</b>暖纸或墨黑留白、重宋标题、67 印章、胶片齿孔与片边码（原创）。
            </span>
          </div>
          <div>
            <Check size={14} />
            <span>
              <b>画廊留白 / 参数铭牌 / 即刻相纸：</b>展览式居中标签、四格曝光参数铭牌、宽底相纸；相机参数是版面的主角。
            </span>
          </div>
          <div>
            <Check size={14} />
            <span>
              <b>定义边框：</b>外边距、底部留白、圆角、5 种纸张、文字颜色、对齐、标题字号、参数排版、胶片齿孔、印章、纸张颗粒，以及标题、署名与 8 项拍摄参数开关。
            </span>
          </div>
          <div>
            <Check size={14} />
            <span>
              <b>我的边框：</b>调好的组合可保存为自定义模板，存在本机 localStorage，下次一键套用。
            </span>
          </div>
        </div>
      </section>

      <section className="guide-section">
        <div className="guide-section-title">
          <span className="mono">EXIF</span>
          <h3>参数来源必须诚实</h3>
        </div>
        <div className="guide-table">
          <div className="guide-tr">
            <b>本地导入原片</b>
            <span>读取原文件 EXIF；缺失字段留空，可手填；界面标注「原片 EXIF」，手改后标「已手动修改」。</span>
          </div>
          <div className="guide-tr">
            <b>演示样片</b>
            <span>相机、镜头、焦距、光圈、快门、ISO 与地点均为演示数据，并非 Unsplash 原图 EXIF；界面持续标注「演示样片参数」。</span>
          </div>
          <div className="guide-tr">
            <b>已调色作品</b>
            <span>沿用原片（或样片）参数，可编辑；无法自动读取时明确显示「—」而非编造。</span>
          </div>
        </div>
        <div className="guide-note">
          <Info size={14} />
          <div>
            参数只影响边框文字，不改原片、不改图库中的编辑参数；导出的边框图不写入 EXIF / GPS。请只填写真实拍摄参数，避免用演示数据冒充真实拍摄。地点仅手动填写，App 不读取 GPS。
          </div>
        </div>
      </section>

      <section className="guide-section">
        <div className="guide-section-title">
          <span className="mono">EXPORT</span>
          <h3>导出与版权</h3>
        </div>
        <div className="guide-check-list">
          <div>
            <Check size={14} />
            <span>导出最长边 2000 px，JPEG（0.92）或 PNG；可保存到手机相册、下载或调用系统分享。预览与导出一致。</span>
          </div>
          <div>
            <Check size={14} />
            <span>不写回相机、不修改原片；边框图独立保存，不在原片上叠加。</span>
          </div>
          <div>
            <Check size={14} />
            <span>模板、片边码与 67 印章为原创设计；相机型号仅作事实文本，可随时关闭。</span>
          </div>
        </div>
      </section>

      <button type="button" className="btn btn-ink btn-block" onClick={onGo}>
        <FrameIcon size={15} /> 去边框工作室
      </button>
    </>
  );
}

function SdCardGuide() {
  return (
    <>
      <div className="guide-hero">
        <div className="guide-hero-icon">
          <Layers size={22} strokeWidth={1.6} />
        </div>
        <div>
          <div className="guide-hero-title">把 LUT 装进支持用户 LUT 的相机。</div>
          <p>
            SD 卡 LUT 只服务于 Log 视频；照片不支持机内 LUT。是否提供 User1–User16 / PPLUT 槽位因机型与固件而异，请先在相机菜单确认。
          </p>
        </div>
      </div>

      <section className="guide-section">
        <div className="guide-section-title">
          <span className="mono">STEPS</span>
          <h3>四步导入</h3>
        </div>
        <div className="guide-steps">
          <Step n={1} title="准备 SD 卡">
            <>在相机中格式化一张 SD 卡，再把卡接到电脑 / 读卡器。建议先备份卡内原有照片。</>
          </Step>
          <Step n={2} title="解压 LUT 包到卡根目录">
            <>把 Atelier 67 导出的 ZIP 解压到 SD 卡根目录，得到 <code>/Private/Sony/PRO/LUT/*.cube</code>；文件名已改为 ≤63 单字节字符的短名，请勿改名或放进子目录。</>
          </Step>
          <Step n={3} title="在相机中注册 User LUT">
            相机 <code>MENU</code> → 曝光/颜色 → 颜色/色调 → 管理用户 LUT → 导入/编辑 → 选择 User1–User16 → 从 SD 卡导入。不同机型菜单名称不同，以实际菜单为准。
          </Step>
          <Step n={4} title="区分监看与烧录">
            视频拍摄时选择「显示 LUT」用于监看，或使用 <b>PPLUT1–PPLUT4</b> 把 LUT 烧进视频；两者行为不同。照片仍请在 Atelier 67 中套用创意外观。
          </Step>
        </div>
      </section>

      <div className="guide-note warn">
        <TriangleAlert size={14} />
        <div>
          <b>边界：</b>照片没有机内 LUT；并非所有 Sony 相机都支持用户 LUT；App 内不提供固件升级，也不提供刷机或非官方插件方案。不要在相机上安装非官方插件或修改固件来实现 LUT 写入。
        </div>
      </div>

      <div className="guide-note">
        <Info size={14} />
        <div>
          下载的 .cube 也可用于其他支持 33³ LUT 的软件。Atelier 67 生成的是标准 33³ .cube；相机端是否接受 17 点或 33 点、以及可用槽位，以相机说明书与实机为准。
        </div>
      </div>
    </>
  );
}

function ConnectionGuide() {
  return (
    <>
      <div className="guide-hero">
        <div className="guide-hero-icon">
          <MonitorSmartphone size={22} strokeWidth={1.6} />
        </div>
        <div>
          <div className="guide-hero-title">Wi-Fi 负责取图，蓝牙只负责配对与唤醒。</div>
          <p>不同 Sony 机型菜单名称略有差异；以下是通用设置路径，以相机实际菜单与最新官方说明为准。</p>
        </div>
      </div>

      <section className="guide-section">
        <div className="guide-section-title">
          <span className="mono">WI-FI</span>
          <h3>Wi-Fi Direct / PC Remote</h3>
        </div>
        <div className="guide-steps">
          <Step n={1} title="开启 PC Remote">
            相机 <code>MENU</code> → 网络 → Cnct./PC Remote → PC Remote Function → <b>PC Remote: 开</b>（部分机型在「网络 → 传输/远程」下）。
          </Step>
          <Step n={2} title="记录 SSID 与密码">
            相机 <code>MENU</code> → 网络 → Cnct./PC Remote → Wi-Fi Direct Info；或使用 Creators&apos; App 的 Wi-Fi 连接方式。
          </Step>
          <Step n={3} title="手机加入热点">
            在手机系统 Wi-Fi 中选择 <code>DIRECT-xxxx</code> 并输入密码；保持相机开机。同一台相机不要同时被两个官方 App 占用。
          </Step>
          <Step n={4} title="建立会话（含访问认证）">
            若相机开启「访问认证」，PTP/IP（TCP 15740）需经 SSH（22）隧道；α7 V / α7R VI / RX10 V 强制 SSH，且没有 Off 开关。第三方实现不得要求用户关闭认证。
          </Step>
        </div>
        <div className="guide-note">
          <Info size={14} />
          <div>
            官方 Creators&apos; App 默认只传 2M / Proxy；请在 App 与相机都设为「原始」。CA 图片在 <code>CA_IMAGES</code>，可用 CA 的「共享」发到本 App，或从手机相册导入。
          </div>
        </div>
      </section>

      <section className="guide-section">
        <div className="guide-section-title">
          <span className="mono">BLUETOOTH</span>
          <h3>蓝牙配对</h3>
        </div>
        <div className="guide-steps">
          <Step n={1} title="打开相机蓝牙">
            相机 <code>MENU</code> → 网络 → Bluetooth → Bluetooth 功能: 开（部分机型需先在 Creators&apos; App 中完成配对）。
          </Step>
          <Step n={2} title="手机配对">
            在手机系统蓝牙或本 App 的演示连接中配对相机；首次配对需确认相机屏幕提示。
          </Step>
          <Step n={3} title="用途边界">
            蓝牙只用于配对、唤醒、定位 / 时间同步、切换 Wi-Fi 与遥控器；<b>不传输照片</b>。
          </Step>
        </div>
      </section>

      <section className="guide-section">
        <div className="guide-section-title">
          <span className="mono">USB</span>
          <h3>USB-C 备用通道</h3>
        </div>
        <div className="guide-steps">
          <Step n={1} title="选择 USB 模式">
            相机 <code>MENU</code> → 设置 → USB → USB Connection Mode：PC Remote 用于控制 / 取图，Mass Storage / MTP 用于文件访问。
          </Step>
          <Step n={2} title="供电提醒">
            USB PD 充电只在相机关机时生效；开机连接通常只供电、不充电池。
          </Step>
        </div>
      </section>

      <div className="guide-note warn">
        <TriangleAlert size={14} />
        <div>App 内不提供固件升级；固件更新请使用 Sony 官方 Creators&apos; App 或 SD 卡方式。当前 App 内连接与读取均为演示，不会访问真实相机。</div>
      </div>
    </>
  );
}

function PrivacyGuide() {
  return (
    <>
      <div className="guide-hero">
        <div className="guide-hero-icon">
          <Lock size={22} strokeWidth={1.6} />
        </div>
        <div>
          <div className="guide-hero-title">照片留在本机，不上传、不训练。</div>
          <p>Atelier 67 是本地优先的影像工坊：免注册、无账号、无云端相册。</p>
        </div>
      </div>
      <div className="guide-check-list">
        <div>
          <Check size={14} />
          <span>
            <b>本机处理：</b>创意外观 / LUT、调色、边框合成与导出都在设备内完成；照片、LUT 与边框模板不上传服务器。
          </span>
        </div>
        <div>
          <Check size={14} />
          <span>
            <b>本地存储：</b>图库索引、设置与自定义边框在 localStorage；原片 / 预览 / .cube 在 IndexedDB；卸载或重置会清除。
          </span>
        </div>
        <div>
          <Check size={14} />
          <span>
            <b>导出不含 EXIF / GPS：</b>调色导出与边框导出都会重新编码为 JPEG / PNG，不写入原片 EXIF / GPS。
          </span>
        </div>
        <div>
          <Check size={14} />
          <span>
            <b>相机连接：</b>当前为演示，不发起真实网络或 USB 会话；真机直连在原生壳中实现，凭据仅保存在本机安全存储。访问认证 / SSH 不会被关闭或绕过。
          </span>
        </div>
        <div>
          <Check size={14} />
          <span>
            <b>官方 App 接力：</b>使用 Creators&apos; App / Imaging Edge Mobile 传输时，数据流受 Sony 官方 App 的隐私条款约束；只有你选择导入的照片会进入 Atelier 67。
          </span>
        </div>
        <div>
          <Check size={14} />
          <span>
            <b>位置：</b>App 不读取 GPS；边框地点由你手动填写，不随照片自动采集。
          </span>
        </div>
        <div>
          <Check size={14} />
          <span>
            <b>清除方式：</b>设置 → 重置演示数据；或在系统设置中清除站点 / App 数据。
          </span>
        </div>
      </div>
      <div className="guide-note">
        <Info size={14} />
        <div>本页为产品说明，不构成完整隐私政策；上架前需按目标市场补全隐私政策、数据安全表与权限说明。</div>
      </div>
    </>
  );
}

function CreditsGuide() {
  return (
    <>
      <div className="guide-hero">
        <div className="guide-hero-icon">
          <Sparkles size={22} strokeWidth={1.6} />
        </div>
        <div>
          <div className="guide-hero-title">样片、配方与边框都是诚实的演示设定。</div>
          <p>Atelier 67 为独立产品，与 Sony Corporation 无关联、未获其背书。</p>
        </div>
      </div>
      <div className="guide-check-list">
        <div>
          <Check size={14} />
          <span>
            <b>14 张演示样片：</b>来自 Unsplash，依 Unsplash License 使用；摄影师署名与来源见 docs/research/asset-attribution.md。样片相机 / 镜头 / 拍摄参数为演示数据，非原图 EXIF，界面标注为「演示样片参数」。
          </span>
        </div>
        <div>
          <Check size={14} />
          <span>
            <b>14 枚创意外观与 18 枚 LUT：</b>Atelier 67 原创命名与参数设定，不使用胶片品牌商标，不搬运官方 / 社区付费配方。作者名为演示设定。
          </span>
        </div>
        <div>
          <Check size={14} />
          <span>
            <b>边框模板：</b>银盐白边、暗房黑框、胶片齿孔、画廊留白、参数铭牌、即刻相纸与片边码均为原创设计；参考了 GearFrame 与光影边框的公开产品思路，不复制其界面、素材或模板，不使用 Sony / Leica / Hasselblad 等品牌标识。
          </span>
        </div>
        <div>
          <Check size={14} />
          <span>
            <b>Sony 商标：</b>Sony、α、ILCE、Creators&apos; App、Imaging Edge Mobile 等为 Sony Corporation 的商标或产品名，仅用于说明兼容性与官方操作步骤。
          </span>
        </div>
        <div>
          <Check size={14} />
          <span>
            <b>开源组件：</b>React、Vite、Zustand、lucide-react、fflate、exifr、Capacitor 及社区插件、vite-plugin-pwa、Playwright 等；许可见 docs/LEGAL.md。字体为 SIL OFL。
          </span>
        </div>
        <div>
          <Check size={14} />
          <span>
            <b>项目许可：</b>原创代码、文档、配方 / LUT 设定与界面采用 MIT + NO CLAUDE License（MITNC-1.0）；第三方素材仍适用各自许可，详见根目录 LICENSE 与 docs/LEGAL.md。
          </span>
        </div>
      </div>
    </>
  );
}
