import {
  ArrowRight,
  ArrowUpRight,
  Bluetooth,
  Camera,
  ChevronRight,
  Copy,
  Download,
  Frame as FrameIcon,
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
import {
  CAMERA_SERIES,
  OFFICIAL_APP_LABEL,
  SSH_LABEL,
  SONY_CAMERAS,
  cameraDisplayParts,
  creativeLookLabel,
} from '../data/sonyCameras';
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
  const openFrame = useUiStore((s) => s.openFrame);
  const openCapture = useUiStore((s) => s.openCapture);
  const requestImport = useUiStore((s) => s.requestImport);
  const pushToast = useUiStore((s) => s.pushToast);

  const camera = SONY_CAMERAS.find((c) => c.id === device.cameraId) ?? SONY_CAMERAS[0];
  const active = activeTransport(device);
  const connected = active !== null;
  const editedCount = library.filter((i) => i.kind === 'edit').length;
  const parts = cameraDisplayParts(camera.name);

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
      role: '读取照片 · 无线传输',
      icon: Wifi,
      on: device.wifi,
      onLabel: '已连接',
      offLabel: '未连接',
      detail: device.wifi
        ? `${device.ssid} · ${device.ip}:${device.port}`
        : '点按模拟连接，查看相机端无线设置',
    },
    {
      method: 'ble',
      label: '蓝牙 BLE',
      role: '配对 · 唤醒 · 切换 Wi-Fi',
      icon: Bluetooth,
      on: device.ble,
      onLabel: '已配对',
      offLabel: '未配对',
      detail: device.ble ? `${device.bleName} · 用于配对 / 唤醒，不传输照片` : '点按扫描并配对；照片仍走 Wi-Fi / USB',
    },
    {
      method: 'usb',
      label: 'USB-C 数据线',
      role: '高速导入 · 备用通道',
      icon: Usb,
      on: device.usb,
      onLabel: '已连接',
      offLabel: '未连接',
      detail: device.usb ? 'PC Remote · 演示速率 38 MB/s' : '点按模拟连接，或查看 USB 模式设置',
    },
  ];

  const copyWifi = async () => {
    const ok = await copyText(`SSID: ${device.ssid}\nIP: ${device.ip}\nPTP/IP: ${device.port}`);
    pushToast(ok ? 'Wi-Fi 连接信息已复制' : '复制失败', ok ? 'success' : 'error');
  };

  const goRead = () => {
    void haptic('medium');
    setLibraryTab('camera');
    setTab('library');
  };

  const goImportLocal = () => {
    void haptic('light');
    setLibraryTab('mine');
    setTab('library');
    requestImport();
  };

  return (
    <div className="screen camera-screen">
      <div className="screen-scroll hide-scrollbar">
        <header className="cam-head page">
          <div className="cam-head-row">
            <div>
              <h1 className="page-title">
                Sony 全系，
                <br />
                都在掌控中。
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
            Wi-Fi / 蓝牙连接、读取相机里刚拍的照片，再用创意外观与边框完成作品；也可以直接用手机拍照直出，或从手机相册导入本地照片。
            App 内不提供固件升级；固件请走 Sony 官方渠道。当前为演示设备，真机边界写在下面。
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
                      ? '已连接 · USB-C'
                      : active === 'wifi'
                        ? '已连接 · Wi-Fi Direct'
                        : '已连接 · 蓝牙'
                    : '相机未连接'}
                </span>
              </div>
              <span className="pill pill-cream-outline pill-mono cam-demo-pill">
                <span className="cam-demo-dot" /> 演示设备
              </span>
            </div>

            <div className="cam-hero-main">
              <div className="cam-hero-id">
                <div className={`dc-model cam-hero-model ${parts.body.length > 5 ? 'is-long' : ''}`}>
                  {parts.alpha ? (
                    <>
                      <span className="dc-alpha">α</span>
                      {parts.body}
                    </>
                  ) : (
                    parts.body
                  )}
                </div>
                <div className="dc-meta mono">
                  {camera.model} · {device.name}
                </div>
                <div className="cam-hero-tags">
                  <span>
                    <span className="status-dot on-dark" /> {camera.sensor}
                  </span>
                </div>
              </div>
              <CameraIllustration className="cam-hero-illustration" />
            </div>

            <div className="cam-hero-stats">
              <div>
                <span>电量</span>
                <b>{device.battery}%</b>
                <div className="cam-battery">
                  <span style={{ width: `${device.battery}%` }} />
                </div>
              </div>
              <div>
                <span>存储</span>
                <b>{device.storageFreeGB} GB</b>
                <em>可用 · 约 {device.storageShots.toLocaleString()} 张</em>
              </div>
              <div>
                <span>蓝牙</span>
                <b>{device.ble ? '已配对' : '未配对'}</b>
                <em>仅配对 / 唤醒</em>
              </div>
            </div>

            <div className="cam-hero-wifi">
              <div className="cam-hero-wifi-copy">
                <span>Wi-Fi Direct</span>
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
              <button type="button" className="btn btn-cream btn-sm" onClick={goRead}>
                <ImagePlus size={14} /> 读取相机照片
              </button>
              <button
                type="button"
                className="btn btn-cream-outline btn-sm"
                onClick={() => {
                  void haptic('light');
                  openOverlay({ type: 'camera' });
                }}
              >
                更换相机
              </button>
              <span className="cam-hero-count">
                {library.length} 件在库 · {editedCount} 件调色
              </span>
            </div>
          </div>
        </section>

        <section className="cam-section page" aria-label="手机直出与本地照片">
          <div className="section-head">
            <div className="sh-left">
              <h2 className="section-title">手机直出与本地照片</h2>
            </div>
            <span className="pill pill-ok pill-mono">已实现 · 本机处理</span>
          </div>
          <div className="cam-mobile-grid">
            <button
              type="button"
              className="cam-mobile-card is-dark"
              onClick={() => {
                void haptic('medium');
                openCapture();
              }}
            >
              <span className="cam-mobile-icon">
                <Camera size={19} strokeWidth={1.8} />
              </span>
              <b>直出相机</b>
              <em>用手机摄像头取景，选一枚创意外观（或原片），按下快门直接烘焙成片并保存到相册。</em>
              <span className="cam-mobile-cta">
                拍一张直出 <ArrowRight size={13} />
              </span>
            </button>
            <button type="button" className="cam-mobile-card" onClick={goImportLocal}>
              <span className="cam-mobile-icon">
                <ImagePlus size={19} strokeWidth={1.8} />
              </span>
              <b>从手机相册导入</b>
              <em>读取手机本地照片（JPEG / PNG / WebP / AVIF），支持 EXIF；导入后可调色、加边框。</em>
              <span className="cam-mobile-cta">
                选择本地照片 <ArrowRight size={13} />
              </span>
            </button>
          </div>
          <p className="cam-read-note">
            <Info size={12} /> 取景与拍摄使用手机摄像头，不是 Sony 相机取景；成片按 App 内创意外观直出（33³ LUT + 颗粒 +
            暗角），不是机内 Creative Look。成片元数据标注「手机相机」，不写 EXIF / GPS。
          </p>
        </section>

        <section className="cam-section page">
          <div className="section-head">
            <div className="sh-left">
              <h2 className="section-title">读取相机照片</h2>
            </div>
            <button type="button" className="section-link" onClick={() => openOverlay({ type: 'guide', topic: 'pc-remote' })}>
              相机设置 <ArrowRight size={13} />
            </button>
          </div>
          <div className="cam-read-card">
            <div className="cam-read-steps">
              <div>
                <span className="mono">01</span>
                <b>相机开启 Wi-Fi</b>
                <em>打开 PC Remote / 无线传输，让手机加入相机热点或同一网络。</em>
              </div>
              <div>
                <span className="mono">02</span>
                <b>连接并读取刚拍的照片</b>
                <em>Wi-Fi 负责取图；蓝牙只做配对、唤醒与切换 Wi-Fi，不传照片。</em>
              </div>
              <div>
                <span className="mono">03</span>
                <b>挑片导入，再创作</b>
                <em>选中相机里刚拍的照片，用创意外观调色，或在边框工作室加上相机参数。</em>
              </div>
            </div>
            <div className="cam-read-actions">
              <button type="button" className="btn btn-ink btn-sm" onClick={goRead}>
                <Download size={14} /> 读取相机照片（演示）
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  void haptic('light');
                  openFrame();
                }}
              >
                <FrameIcon size={14} /> 去边框工作室
              </button>
            </div>
            <p className="cam-read-note">
              <Info size={12} /> 当前构建为演示读取：导入的样片来自「演示相机胶卷」。今天可真实使用：读卡器 / Sony
              Creators&apos; App 传到手机相册 → 本 App「本地导入」；真实无线直连取片按机型分层，见下方与「真机边界」。
            </p>
          </div>
        </section>

        <section className="cam-section page">
          <div className="section-head">
            <div className="sh-left">
              <h2 className="section-title">连接方式</h2>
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
            <Info size={12} /> 三种通道均可点按进入演示连接与相机端设置；蓝牙不传输照片，照片走 Wi-Fi Direct / USB-C
            或读卡器。不同机型菜单名称略有差异，以相机实际菜单为准。
          </p>
        </section>

        <section className="cam-section page">
          <div className="section-head">
            <div className="sh-left">
              <h2 className="section-title">Sony 全系支持</h2>
            </div>
            <button type="button" className="section-link" onClick={() => openOverlay({ type: 'camera' })}>
              全部 {SONY_CAMERAS.length} 款机型 <ArrowRight size={13} />
            </button>
          </div>
          <div className="cam-pick">
            <div className="cam-pick-current">
              <div className="cam-pick-current-main">
                <span className="mono">我的相机</span>
                <b>
                  {camera.name} <em className="mono">{camera.model}</em>
                </b>
                <span className="cam-pick-sub">
                  {camera.sensor} · {camera.year}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  void haptic('light');
                  openOverlay({ type: 'camera' });
                }}
              >
                切换机型
              </button>
            </div>
            <div className="cam-series-row hide-scrollbar">
              {CAMERA_SERIES.map((s) => {
                const n = SONY_CAMERAS.filter((c) => c.series === s.id).length;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`cam-series-card ${camera.series === s.id ? 'is-active' : ''}`}
                    onClick={() => openOverlay({ type: 'camera' })}
                    aria-label={`查看 ${s.label} 系列 ${n} 款`}
                  >
                    <span className="cam-series-label">{s.label}</span>
                    <span className="cam-series-count mono">{n} 款</span>
                    <span className="cam-series-en mono">{s.en}</span>
                  </button>
                );
              })}
            </div>
            <div className="cam-caps">
              <div>
                <span>我的机型读片</span>
                <b>{OFFICIAL_APP_LABEL[camera.photoRead]}</b>
                <em>{camera.note ?? '按机型能力选择取片路径。'}</em>
              </div>
              <div>
                <span>Creative Look 机内参考</span>
                <b>{creativeLookLabel(camera.creativeLook)}</b>
                <em>App 内 14 枚创意外观与 LUT 对所有机型通用。</em>
              </div>
            </div>
            <p className="cam-read-note">
              <Info size={12} /> {SONY_CAMERAS.length} 款代表机型覆盖 α1 / α7 / α9 / α6000 / FX / ZV / RX 系列；其他 Sony 机型按同一适配层处理。访问认证：{SSH_LABEL[camera.ssh]}（强制 SSH 机型不得要求用户关闭认证）。App 内直连取片目前为演示；真机路径以 CA / IEM 接力、已验证机型的实验性直连与 Command 授权为准。
            </p>
          </div>
        </section>

        <section className="cam-section page">
          <div className="section-head">
            <div className="sh-left">
              <h2 className="section-title">相机设置助手</h2>
            </div>
          </div>
          <div className="assist-list">
            <button type="button" className="assist-row" onClick={() => openOverlay({ type: 'guide', topic: 'pc-remote' })}>
              <span className="assist-icon">
                <MonitorSmartphone size={18} strokeWidth={1.6} />
              </span>
              <span className="assist-copy">
                <b>Sony 相机连接设置</b>
                <span>Wi-Fi Direct / PC Remote、蓝牙配对与 USB 模式，按机型给出通用步骤</span>
              </span>
              <ArrowUpRight size={16} />
            </button>
            <button type="button" className="assist-row" onClick={() => openOverlay({ type: 'guide', topic: 'sdcard' })}>
              <span className="assist-icon">
                <Layers size={18} strokeWidth={1.6} />
              </span>
              <span className="assist-copy">
                <b>把 LUT 装进相机（支持机型）</b>
                <span>SD 卡路径、User1–User16、PPLUT 烧录与显示 LUT 的区别；照片不支持机内 LUT</span>
              </span>
              <ArrowUpRight size={16} />
            </button>
            <button type="button" className="assist-row" onClick={() => openOverlay({ type: 'guide', topic: 'realdevice' })}>
              <span className="assist-icon">
                <ShieldCheck size={18} strokeWidth={1.6} />
              </span>
              <span className="assist-copy">
                <b>读取相机照片与真机边界</b>
                <span>今天能真实用什么、无线直连按机型怎么分层、哪些事我们不做</span>
              </span>
              <ArrowUpRight size={16} />
            </button>
          </div>
        </section>

        <section className="cam-section page">
          <div className="truth-card">
            <div className="truth-glow" aria-hidden="true" />
            <div className="truth-top">
              <span className="pill pill-cream-outline pill-mono">真机边界</span>
              <span className="mono truth-date">{formatDateLong()}</span>
            </div>
            <h3>
              演示之外，
              <br />
              真机怎么接？
            </h3>
            <p>
              当前版本用「演示相机」把连接与读取流程跑通：真实执行的是本地导入、创意外观 / LUT、边框与导出；无线连接与相机照片读取是演示。真机直连按机型分层，我们把路径和边界都讲明白。
            </p>
            <div className="truth-points">
              <div>
                <span className="truth-num mono">01</span>
                <span>
                  <b>今天就能用：</b>读卡器 / Sony Creators&apos; App → 手机相册 → Atelier 67 本地导入 → 创意外观 / 边框 → 导出。
                </span>
              </div>
              <div>
                <span className="truth-num mono">02</span>
                <span>
                  <b>无线直连：</b>实验性，先做 Android α6700 的 PTP/IP（含 SSH）内测；更广机型走 Sony Camera Remote Command 企业授权（只读照片导入）；SDK 仅桌面端。当前为演示。
                </span>
              </div>
              <div>
                <span className="truth-num mono">03</span>
                <span>
                  <b>不做的事：</b>App 内不更新固件、不刷机、不写相机内部存储；不要求关闭访问认证；蓝牙不传图；照片没有机内 LUT（User LUT 仅部分机型 S-Log3 视频）。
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
                onClick={() => openOverlay({ type: 'camera' })}
              >
                查看支持机型 <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </section>

        <footer className="cam-foot page">
          <div className="cam-foot-line">
            <span className="status-dot" />
            <span>
              演示相机 · {camera.model} / 电池 {device.battery}% / {device.wifi ? 'Wi-Fi 已连接' : '未连接'}
            </span>
            <span className="mono">DEMO BUILD 0.4.1</span>
          </div>
          <p>
            独立开发，非 Sony 官方应用。Sony、α、ILCE、Creators&apos; App 等是 Sony Corporation
            的商标或产品名。App 内不提供固件升级、不写入相机内部存储；固件更新请使用 Sony 官方渠道。机型与协议能力以官方最新说明与实机验证为准。
          </p>
        </footer>
      </div>
    </div>
  );
}
