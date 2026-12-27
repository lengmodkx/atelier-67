import {
  ArrowRight,
  ArrowUpRight,
  Bluetooth,
  Check,
  ChevronRight,
  CircleCheck,
  Copy,
  Cpu,
  HardDrive,
  ImagePlus,
  Info,
  Layers,
  MonitorSmartphone,
  Settings2,
  ShieldCheck,
  Usb,
  Wifi,
} from 'lucide-react';
import { CameraIllustration } from '../components/CameraIllustration';
import { formatDateLong } from '../data/library';
import { FIRMWARE_SAFETY, LATEST_FIRMWARE, compareFirmware } from '../data/firmware';
import { copyText, haptic } from '../native/bridge';
import { activeTransport, useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';
import type { Transport } from '../types';

export function CameraScreen() {
  const device = useAppStore((s) => s.device);
  const library = useAppStore((s) => s.library);
  const setTab = useUiStore((s) => s.setTab);
  const setLibraryTab = useUiStore((s) => s.setLibraryTab);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const pushToast = useUiStore((s) => s.pushToast);

  const active = activeTransport(device);
  const connected = active !== null;
  const hasUpdate = compareFirmware(device.firmware, LATEST_FIRMWARE.version) < 0;
  const editedCount = library.filter((i) => i.kind === 'edit').length;

  const connections: Array<{
    method: Transport;
    label: string;
    role: string;
    icon: typeof Wifi;
    on: boolean;
    onLabel: string;
    offLabel: string;
    detail: string;
  }> = [
    {
      method: 'wifi',
      label: 'Wi-Fi 直连',
      role: '照片导入 · 相机控制',
      icon: Wifi,
      on: device.wifi,
      onLabel: '已连接',
      offLabel: '未连接',
      detail: device.wifi
        ? `${device.ssid} · ${device.ip}:${device.port}`
        : 'PC Remote + PTP/IP · 点按查看相机端设置',
    },
    {
      method: 'usb',
      label: 'USB-C 数据线',
      role: '高速导入 · 固件 · 最稳定',
      icon: Usb,
      on: device.usb,
      onLabel: '已连接',
      offLabel: '未连接',
      detail: device.usb ? 'PC Remote · 演示速率 38 MB/s' : '点按模拟连接，或查看 USB 模式设置',
    },
    {
      method: 'ble',
      label: '蓝牙 BLE',
      role: '配对 · 唤醒 · 自动重连',
      icon: Bluetooth,
      on: device.ble,
      onLabel: '已配对',
      offLabel: '未配对',
      detail: device.ble ? 'ILCE-6700 · 用于配对 / 唤醒，不传输照片' : '点按扫描并配对；照片仍走 Wi-Fi / USB',
    },
  ];

  const copyWifi = async () => {
    const ok = await copyText(`SSID: ${device.ssid}\nIP: ${device.ip}\nPTP/IP: ${device.port}`);
    pushToast(ok ? 'Wi-Fi 连接信息已复制' : '复制失败', ok ? 'success' : 'error');
  };

  return (
    <div className="screen camera-screen">
      <div className="screen-scroll hide-scrollbar">
        <header className="cam-head page">
          <div className="cam-head-row">
            <div>
              <span className="eyebrow">
                <span className="dot" /> Camera · 相机
              </span>
              <h1 className="page-title">
                你的 <span className="cam-title-alpha">α6700</span>，
                <br />
                都在<span className="title-accent">掌控中</span>。
              </h1>
            </div>
            <div className="cam-head-actions">
              <button
                type="button"
                className="icon-btn solid"
                aria-label="真机接入说明"
                onClick={() => openOverlay({ type: 'guide', topic: 'realdevice' })}
              >
                <ShieldCheck size={17} strokeWidth={1.7} />
              </button>
              <button
                type="button"
                className="icon-btn solid"
                aria-label="设置"
                onClick={() => openOverlay({ type: 'settings' })}
              >
                <Settings2 size={17} strokeWidth={1.7} />
              </button>
            </div>
          </div>
          <p className="page-lede">
            连接、固件与 LUT 工作流，一处搞定。当前为演示相机；真机接入需要什么，我们写在下面，不藏着。
          </p>
        </header>

        <section className="page cam-hero-wrap">
          <div className="cam-hero">
            <div className="cam-hero-glow" aria-hidden="true" />
            <div className="cam-hero-mark" aria-hidden="true">
              67
            </div>
            <div className="cam-hero-top">
              <div className="dc-status">
                <span className={`status-dot on-dark ${connected ? '' : 'off'}`} />
                <span>
                  {connected
                    ? active === 'usb'
                      ? '已连接 · USB-C 高速'
                      : '已连接 · Wi-Fi Direct'
                    : '相机未连接'}
                </span>
              </div>
              <span className="pill pill-cream-outline pill-mono cam-demo-pill">
                <span className="cam-demo-dot" /> 演示设备
              </span>
            </div>

            <div className="cam-hero-main">
              <div className="cam-hero-id">
                <div className="dc-model cam-hero-model">
                  <span className="dc-alpha">α</span>6700
                </div>
                <div className="dc-meta mono">ILCE-6700 · {device.name}</div>
                <div className="cam-hero-tags">
                  <span>
                    <span className="status-dot on-dark" /> APS-C 轻旗舰 · 2600 万像素
                  </span>
                </div>
              </div>
              <CameraIllustration className="cam-hero-illustration" />
            </div>

            <div className="cam-hero-stats">
              <div>
                <span className="mono">BATTERY</span>
                <b>{device.battery}%</b>
                <div className="cam-battery">
                  <span style={{ width: `${device.battery}%` }} />
                </div>
              </div>
              <div>
                <span className="mono">STORAGE</span>
                <b>{device.storageFreeGB} GB</b>
                <em>可用 · 约 {device.storageShots.toLocaleString()} 张</em>
              </div>
              <div>
                <span className="mono">FIRMWARE</span>
                <b>{device.firmware}</b>
                <em>{hasUpdate ? `${LATEST_FIRMWARE.version} 可升级` : '已是最新'}</em>
              </div>
            </div>

            <div className="cam-hero-wifi">
              <div className="cam-hero-wifi-copy">
                <span className="mono">WI-FI DIRECT</span>
                <b>{device.ssid}</b>
                <em>
                  {device.ip} · PTP/IP {device.port}
                </em>
              </div>
              <button type="button" className="icon-btn on-dark" onClick={() => void copyWifi()} aria-label="复制 Wi-Fi 信息">
                <Copy size={15} strokeWidth={1.7} />
              </button>
            </div>

            <div className="cam-hero-actions">
              <button
                type="button"
                className="btn btn-cream btn-sm"
                onClick={() => {
                  void haptic('light');
                  setLibraryTab('camera');
                  setTab('library');
                }}
              >
                <ImagePlus size={14} /> 导入照片
              </button>
              <button
                type="button"
                className="btn btn-cream-outline btn-sm"
                onClick={() => {
                  void haptic('light');
                  openOverlay({ type: 'firmware' });
                }}
              >
                <Cpu size={14} /> 固件中心
              </button>
              <span className="cam-hero-count">
                {library.length} 件在库 · {editedCount} 件调色
              </span>
            </div>
          </div>
        </section>

        <section className="cam-section page">
          <div className="section-head">
            <div className="sh-left">
              <span className="eyebrow">
                <span className="dot" /> Connections
              </span>
              <h2 className="section-title">
                连接方式 <span className="en">three ways in</span>
              </h2>
            </div>
            <button
              type="button"
              className="section-link"
              onClick={() => openOverlay({ type: 'guide', topic: 'pc-remote' })}
            >
              相机设置 <ArrowRight size={13} />
            </button>
          </div>
          <div className="conn-list">
            {connections.map((c) => {
              const Icon = c.icon;
              return (
                <button
                  key={c.method}
                  type="button"
                  className={`conn-row ${c.on ? 'is-on' : ''}`}
                  onClick={() => {
                    void haptic('light');
                    openOverlay({ type: 'connect', method: c.method });
                  }}
                >
                  <span className="conn-icon">
                    <Icon size={19} strokeWidth={1.6} />
                  </span>
                  <span className="conn-copy">
                    <span className="conn-title-row">
                      <span className="conn-title">{c.label}</span>
                      <span className="conn-role">{c.role}</span>
                    </span>
                    <span className="conn-detail">{c.detail}</span>
                  </span>
                  <span className={`conn-state ${c.on ? 'on' : ''}`}>
                    <span className={`status-dot ${c.on ? '' : 'off'}`} />
                    {c.on ? c.onLabel : c.offLabel}
                  </span>
                  <ChevronRight size={16} className="conn-chevron" />
                </button>
              );
            })}
          </div>
          <p className="cam-hint">
            <Info size={12} /> 蓝牙只负责配对与唤醒；照片传输走 Wi-Fi Direct 或 USB-C。三种通道均可点按进入演示连接与相机端设置步骤。
          </p>
        </section>

        <section className="cam-section page">
          <div className="section-head">
            <div className="sh-left">
              <span className="eyebrow">
                <span className="dot" /> System & Firmware
              </span>
              <h2 className="section-title">
                固件与系统 <span className="en">keep it current</span>
              </h2>
            </div>
            <button type="button" className="section-link" onClick={() => openOverlay({ type: 'firmware' })}>
              固件中心 <ArrowRight size={13} />
            </button>
          </div>
          <button type="button" className="cam-fw-card" onClick={() => openOverlay({ type: 'firmware' })}>
            <span className="cam-fw-icon">
              <Cpu size={20} strokeWidth={1.6} />
            </span>
            <span className="cam-fw-copy">
              <span className="cam-fw-eyebrow mono">
                {hasUpdate ? `UPDATE AVAILABLE · ${LATEST_FIRMWARE.date.replace(/-/g, '.')}` : 'UP TO DATE'}
              </span>
              <span className="cam-fw-title">
                {hasUpdate ? `系统固件 ${LATEST_FIRMWARE.version} 已发布` : `已是最新版本 ${device.firmware}`}
                <em>{hasUpdate ? '传输时继续拍摄 · 断点续传 · Wi-Fi 信号显示' : '查看更新记录与官方升级方式'}</em>
              </span>
            </span>
            <span className="cam-fw-arrow">
              <ArrowUpRight size={17} />
            </span>
          </button>
          <div className="cam-fw-official">
            <ShieldCheck size={13} />
            <span>
              真机写入仅通过 Sony 官方 Creators&apos; App 或 SD 卡 BODYDATA.DAT；本 app 的升级流程为演示，不写真实相机。
            </span>
            <button type="button" onClick={() => openOverlay({ type: 'guide', topic: 'firmware-official', returnTo: 'firmware' })}>
              官方步骤
            </button>
          </div>
        </section>

        <section className="cam-section page">
          <div className="section-head">
            <div className="sh-left">
              <span className="eyebrow">
                <span className="dot" /> Setup Helpers
              </span>
              <h2 className="section-title">
                相机设置助手 <span className="en">get set up</span>
              </h2>
            </div>
          </div>
          <div className="assist-list">
            <button type="button" className="assist-row" onClick={() => openOverlay({ type: 'guide', topic: 'pc-remote' })}>
              <span className="assist-icon">
                <MonitorSmartphone size={18} strokeWidth={1.6} />
              </span>
              <span className="assist-copy">
                <b>PC Remote / Wi-Fi Direct 设置</b>
                <span>无线取图与控制的相机端开关、SSID 与 PTP/IP 端口</span>
              </span>
              <ArrowUpRight size={16} />
            </button>
            <button type="button" className="assist-row" onClick={() => openOverlay({ type: 'guide', topic: 'sdcard' })}>
              <span className="assist-icon">
                <Layers size={18} strokeWidth={1.6} />
              </span>
              <span className="assist-copy">
                <b>把 LUT 装进 α6700</b>
                <span>SD 卡路径、User1–User16、PPLUT 烧录与显示 LUT 的区别</span>
              </span>
              <ArrowUpRight size={16} />
            </button>
            <button
              type="button"
              className="assist-row"
              onClick={() => openOverlay({ type: 'guide', topic: 'firmware-official', returnTo: 'firmware' })}
            >
              <span className="assist-icon">
                <ShieldCheck size={18} strokeWidth={1.6} />
              </span>
              <span className="assist-copy">
                <b>官方固件升级步骤</b>
                <span>Creators&apos; App 与 SD 卡方式、51% 电量门槛与注意事项</span>
              </span>
              <ArrowUpRight size={16} />
            </button>
          </div>
        </section>

        <section className="cam-section page">
          <div className="truth-card">
            <div className="truth-glow" aria-hidden="true" />
            <div className="truth-top">
              <span className="pill pill-cream-outline pill-mono">
                <ShieldCheck size={10} /> REALITY CHECK
              </span>
              <span className="mono truth-date">{formatDateLong()}</span>
            </div>
            <h3>
              演示之外，
              <br />
              真机怎么接？
            </h3>
            <p>
              当前版本用「演示相机」把完整体验跑通：真实执行的是本地导入、配方 / LUT 处理与导出；连接与固件是模拟。真机直连需要原生插件与 Sony
              授权，我们把路径和边界都讲明白。
            </p>
            <div className="truth-points">
              <div>
                <span className="truth-num mono">01</span>
                <span>
                  <b>今天就能用：</b>读卡器 / 系统相册（含 Creators&apos; App 导入）→ Atelier 67 调色 → 导出。
                </span>
              </div>
              <div>
                <span className="truth-num mono">02</span>
                <span>
                  <b>真机直连：</b>Sony Camera Remote Command 企业授权 + 原生 PTP/IP / USB 插件；a6700 已有 Wi-Fi 取图实证。
                </span>
              </div>
              <div>
                <span className="truth-num mono">03</span>
                <span>
                  <b>固件与 LUT：</b>只走官方通道（Creators&apos; App / SD 卡）；不刷机、不装插件、不写内部存储。
                </span>
              </div>
            </div>
            <div className="truth-actions">
              <button
                type="button"
                className="btn btn-cream btn-sm"
                onClick={() => openOverlay({ type: 'guide', topic: 'realdevice' })}
              >
                查看真机接入方案 <ArrowUpRight size={14} />
              </button>
              <button
                type="button"
                className="truth-link"
                onClick={() => openOverlay({ type: 'guide', topic: 'firmware-official', returnTo: 'firmware' })}
              >
                官方固件升级步骤 <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </section>

        <footer className="cam-foot page">
          <div className="cam-foot-line">
            <span className="status-dot" />
            <span>演示相机 · ILCE-6700 / FW {device.firmware} / 电池 {device.battery}%</span>
            <span className="mono">DEMO BUILD 0.1</span>
          </div>
          <p>
            独立开发，非 Sony 官方应用。Sony、α、ILCE 是 Sony Corporation 的商标。真机固件包与升级操作请以 Sony
            官方支持页为准；升级前请确认电量 &gt; {FIRMWARE_SAFETY.minBattery}% 并备份数据。
          </p>
        </footer>
      </div>
    </div>
  );
}
