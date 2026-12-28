import { useState } from 'react';
import {
  ArrowUpRight,
  BatteryCharging,
  Bluetooth,
  Check,
  Info,
  LoaderCircle,
  Radio,
  ShieldCheck,
  Usb,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { SONY_CAMERAS } from '../../data/sonyCameras';
import { haptic } from '../../native/bridge';
import { useAppStore } from '../../store/useAppStore';
import { useUiStore } from '../../store/useUiStore';
import type { Transport } from '../../types';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

interface MethodConfig {
  title: string;
  en: string;
  icon: typeof Wifi;
  role: string;
  desc: string;
  connectedLabel: string;
  disconnectedLabel: string;
  connectAction: string;
  disconnectAction: string;
  toastConnect: string;
  toastDisconnect: string;
  details: Array<{ label: string; value: string }>;
  steps: Array<{ title: string; body: React.ReactNode }>;
  note?: { tone: 'default' | 'warn'; icon: React.ReactNode; text: React.ReactNode };
}

function buildMethodMeta(cameraName: string, model: string, ssid: string, ip: string, sshRequired: boolean): Record<Transport, MethodConfig> {
  return {
    wifi: {
      title: 'Wi-Fi 直连',
      en: 'Wi-Fi Direct · PC Remote',
      icon: Wifi,
      role: '读取相机照片 · 无线工作流',
      desc: `让手机加入 ${cameraName} 的 Wi-Fi Direct 热点或同一网络，通过 PC Remote 的 PTP/IP 会话读取相机里已拍的照片。适合无线取片；大批量 RAW / 视频建议使用 USB-C 或读卡器。`,
      connectedLabel: '已连接 · Wi-Fi Direct',
      disconnectedLabel: '未连接',
      connectAction: '模拟连接 Wi-Fi',
      disconnectAction: '断开 Wi-Fi',
      toastConnect: '已连接演示相机 · Wi-Fi Direct',
      toastDisconnect: '已断开 Wi-Fi 连接',
      details: [
        { label: 'SSID', value: ssid },
        { label: '相机 IP', value: ip },
        { label: 'PTP/IP 端口', value: '15740' },
        { label: '信号', value: '强 · 演示值' },
      ],
      steps: [
        {
          title: `在 ${cameraName} 上开启 PC Remote`,
          body: (
            <>
              <code>MENU</code> → 网络 → Cnct./PC Remote → PC Remote Function → <b>PC Remote: 开</b>。不同机型菜单名称可能略有差异，以相机实际菜单为准。
            </>
          ),
        },
        {
          title: '查看 Wi-Fi Direct 信息',
          body: (
            <>
              <code>MENU</code> → 网络 → Cnct./PC Remote → Wi-Fi Direct Info，记录 SSID 与密码。相机与手机不要同时被 Creators&apos; App 占用。
            </>
          ),
        },
        {
          title: '手机加入相机热点',
          body: <>在手机系统 Wi-Fi 中选择 {ssid} 并输入密码；保持相机开机。</>,
        },
        {
          title: '建立 PTP/IP 会话',
          body: (
            <>
              若相机开启「访问认证」，PTP/IP 需经 SSH（TCP 22）隧道；α7 V / α7R VI / RX10 V 为<b>强制 SSH（无 Off）</b>，本 App 不会要求用户关闭认证。需要经过实机验证的原生实现或 Sony Camera Remote Command 企业授权；当前演示不访问真实相机。
            </>
          ),
        },
      ],
      note: {
        tone: 'default',
        icon: <Info size={14} />,
        text: (
          <>
            {sshRequired ? '该机型开启访问认证后强制使用 SSH；' : '访问认证可在相机菜单开关；'}
            旧版 Camera Remote API 已于 2020-12 停止支持，仅适合老机存量 PoC。更现实的官方路径是 Creators&apos; App 接力：相机 → 官方 App → 共享 / 相册 → 本 App 导入。
          </>
        ),
      },
    },
    usb: {
      title: 'USB-C 数据线',
      en: 'USB-C · Wired',
      icon: Usb,
      role: '高速导入 · 备用通道',
      desc: '使用支持数据传输的 USB-C 线连接手机与相机，配合 PC Remote（PTP）或 MTP 访问媒体；对大量照片与 RAW 来说，这是最稳的通道。',
      connectedLabel: '已连接 · USB-C 高速',
      disconnectedLabel: '未连接',
      connectAction: '模拟连接 USB-C',
      disconnectAction: '断开 USB-C',
      toastConnect: '已连接演示相机 · USB-C 高速',
      toastDisconnect: '已断开 USB-C 连接',
      details: [
        { label: '模式', value: 'PC Remote（PTP）' },
        { label: '演示速率', value: '38 MB/s' },
        { label: '传输', value: 'JPG / RAW（HEIF 视支持）' },
        { label: '充电', value: '仅关机时 PD 充电' },
      ],
      steps: [
        {
          title: '准备数据线',
          body: <>使用支持数据传输的 USB-C 线（不是仅充电线）；必要时使用 USB-C 转接头连接手机。</>,
        },
        {
          title: '选择 USB 连接模式',
          body: (
            <>
              相机 <code>MENU</code> → 设置 → USB → USB Connection Mode：PC Remote 用于控制/取图；Mass Storage / MTP 用于文件访问。按原生方案选择。
            </>
          ),
        },
        {
          title: '允许访问',
          body: <>Android 需允许 USB 访问；iOS 需支持 USB 主机并让 App 保持前台。当前演示不访问真实 USB 设备。</>,
        },
        {
          title: '导入照片',
          body: <>连接建立后可多选导入原图。本 App 不提供固件升级；固件请使用 Sony 官方 Creators&apos; App 或 SD 卡方式。</>,
        },
      ],
      note: {
        tone: 'warn',
        icon: <BatteryCharging size={14} />,
        text: (
          <>
            USB PD 充电只在相机关机时生效；开机连接通常只供电、不充电池。不要把它当作「边拍边充」方案，也不要在 App 内尝试刷写固件。
          </>
        ),
      },
    },
    ble: {
      title: '蓝牙 BLE',
      en: 'Bluetooth · Pairing & Wake',
      icon: Bluetooth,
      role: '配对 · 唤醒 · 切换 Wi-Fi',
      desc: `${cameraName} 的蓝牙用于手机配对、定位与时间同步、相机唤醒，以及自动切换到 Wi-Fi；也支持蓝牙遥控器。它不传输照片——照片仍走 Wi-Fi Direct、USB-C 或读卡器。`,
      connectedLabel: `已配对 · ${model}`,
      disconnectedLabel: '未配对',
      connectAction: '扫描并配对',
      disconnectAction: '解除配对',
      toastConnect: `已配对 ${model} · 蓝牙用于配对与唤醒`,
      toastDisconnect: '已解除蓝牙配对',
      details: [
        { label: '设备', value: model },
        { label: '用途', value: '配对 / 唤醒 / 切换 Wi-Fi' },
        { label: '媒体传输', value: '不支持 · 请用 Wi-Fi / USB' },
        { label: '遥控', value: '支持蓝牙遥控器' },
      ],
      steps: [
        {
          title: '打开相机蓝牙',
          body: (
            <>
              相机 <code>MENU</code> → 网络 → Bluetooth → Bluetooth 功能: 开；在手机系统蓝牙中配对 {model}。
            </>
          ),
        },
        {
          title: '配对与授权',
          body: <>首次配对可能需要确认相机屏幕上的提示；配对后可在系统蓝牙中看到 {model}。</>,
        },
        {
          title: '用于唤醒与切换',
          body: <>蓝牙配对后可辅助唤醒相机与自动切换 Wi-Fi；相机读取仍需等待 Wi-Fi Direct 或 USB-C 通道建立。</>,
        },
        {
          title: '照片不通过蓝牙',
          body: <>BLE 带宽不适合媒体文件；本 App 中蓝牙仅表示「配对 / 唤醒」状态，不会把它当作传输连接。</>,
        },
      ],
      note: {
        tone: 'default',
        icon: <Info size={14} />,
        text: (
          <>
            第三方 App 通过 BLE 完成配对 / 唤醒 / 自动重连，需要按机型实机验证；Sony 的 Bluetooth Rmt Ctrl 主要面向遥控器。当前演示为模拟配对。
          </>
        ),
      },
    },
  };
}

export function ConnectSheet({ method, onClose }: { method: Transport; onClose: () => void }) {
  const device = useAppStore((s) => s.device);
  const connectTransport = useAppStore((s) => s.connectTransport);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const pushToast = useUiStore((s) => s.pushToast);
  const [busy, setBusy] = useState(false);

  const camera = SONY_CAMERAS.find((c) => c.id === device.cameraId) ?? SONY_CAMERAS[0];
  const meta = buildMethodMeta(camera.name, camera.model, device.ssid, device.ip, camera.ssh === 'required');
  const cfg = meta[method];
  const connected = method === 'wifi' ? device.wifi : method === 'usb' ? device.usb : device.ble;
  const Icon = cfg.icon;

  const toggle = async () => {
    if (busy) return;
    void haptic(connected ? 'light' : 'medium');
    setBusy(true);
    try {
      await sleep(connected ? 320 : method === 'ble' ? 1200 : 900);
      connectTransport(method, !connected);
      pushToast(connected ? cfg.toastDisconnect : cfg.toastConnect, connected ? 'default' : 'success');
    } finally {
      setBusy(false);
    }
  };

  const goReal = () => {
    openOverlay({ type: 'guide', topic: 'realdevice' });
  };

  return (
    <Sheet
      title={cfg.title}
      subtitle={`${cfg.en} · ${camera.name}`}
      onClose={onClose}
      footer={
        connected ? (
          <>
            <button type="button" className="btn btn-outline" onClick={() => void toggle()} disabled={busy}>
              {busy ? <LoaderCircle size={14} className="spin" /> : <WifiOff size={14} />} {cfg.disconnectAction}
            </button>
            <button type="button" className="btn btn-ink" style={{ flex: 1 }} onClick={onClose}>
              <Check size={15} /> 完成
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-outline" onClick={goReal}>
              <ShieldCheck size={14} /> 真机方案
            </button>
            <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={() => void toggle()} disabled={busy}>
              {busy ? <LoaderCircle size={15} className="spin" /> : <Icon size={15} />}
              {busy ? (method === 'ble' ? `正在扫描 ${camera.name}…` : '正在建立连接…') : cfg.connectAction}
            </button>
          </>
        )
      }
    >
      <div className="connect-sheet">
        <div className={`connect-hero ${connected ? 'is-on' : ''}`}>
          <div className="connect-hero-icon">
            <Icon size={24} strokeWidth={1.5} />
          </div>
          <div className="connect-hero-copy">
            <div className="connect-hero-status">
              <span className={`status-dot ${connected ? '' : 'off'}`} />
              <span>{connected ? cfg.connectedLabel : cfg.disconnectedLabel}</span>
              <span className="pill pill-outline pill-mono connect-demo-pill">演示模式</span>
            </div>
            <div className="connect-hero-role">{cfg.role}</div>
            <p>{cfg.desc}</p>
          </div>
        </div>

        {connected ? (
          <div className="connect-details">
            {cfg.details.map((d) => (
              <div key={d.label}>
                <span>{d.label}</span>
                <b>{d.value}</b>
              </div>
            ))}
          </div>
        ) : null}

        <div className="connect-section">
          <div className="connect-section-title">
            <span className="mono">ON YOUR {camera.name}</span>
            <h3>相机端设置</h3>
          </div>
          <div className="connect-steps">
            {cfg.steps.map((s, i) => (
              <div key={s.title} className="guide-step">
                <span className="guide-step-n mono">{String(i + 1).padStart(2, '0')}</span>
                <div className="guide-step-copy">
                  <strong>{s.title}</strong>
                  <div>{s.body}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {cfg.note ? (
          <div className={`guide-note ${cfg.note.tone === 'warn' ? 'warn' : ''}`}>
            {cfg.note.icon}
            <div>{cfg.note.text}</div>
          </div>
        ) : null}

        <button type="button" className="guide-mini connect-real-card" onClick={goReal}>
          <span className="guide-mini-icon">
            <ShieldCheck size={18} strokeWidth={1.6} />
          </span>
          <span className="guide-mini-copy">
            <span className="guide-mini-eyebrow mono">REAL DEVICE STATUS</span>
            <span className="guide-mini-title">演示连接不会访问真实相机</span>
            <span className="guide-mini-desc">哪些今天就能用、无线直连如何按机型分层、强制 SSH 怎么处理，都写在这里。</span>
          </span>
          <ArrowUpRight size={17} className="guide-mini-arrow" />
        </button>

        <div className="connect-fineprint">
          <Radio size={12} />
          <span>
            当前为演示构建：连接状态仅保存在本机，不会发起真实网络或 USB 会话。真机接入需在原生壳中实现，并遵循 Sony 的授权与安全要求；强制 SSH 机型不得要求用户关闭访问认证。
          </span>
        </div>
      </div>
    </Sheet>
  );
}
