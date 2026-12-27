import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BatteryCharging,
  Check,
  ChevronLeft,
  CircleAlert,
  CircleCheck,
  Clock,
  Cpu,
  FileText,
  Info,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Thermometer,
  TriangleAlert,
  Wifi,
} from 'lucide-react';
import { haptic } from '../native/bridge';
import { FIRMWARE_RELEASES, FIRMWARE_SAFETY, LATEST_FIRMWARE, compareFirmware } from '../data/firmware';
import { activeTransport, useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';

type Phase = 'idle' | 'flow' | 'done';
type StageKey = 'download' | 'verify' | 'install' | 'restart';

const STAGES: Array<{ key: StageKey; label: string; sub: string; duration: number; verb: string }> = [
  { key: 'download', label: '下载固件包', sub: 'BODYDATA.DAT · 约 1.0 GB', duration: 2300, verb: '正在下载' },
  { key: 'verify', label: '校验签名与完整性', sub: 'SHA-256 与签名校验（演示）', duration: 1000, verb: '正在校验' },
  { key: 'install', label: '写入相机系统', sub: '请勿断开连接、关闭相机或退出 app', duration: 3300, verb: '正在写入' },
  { key: 'restart', label: '重启并验证版本', sub: '等待 α6700 重新启动', duration: 1500, verb: '正在重启' },
];

const OVERALL_WEIGHTS = [0.42, 0.16, 0.32, 0.1];

export function FirmwareScreen() {
  const device = useAppStore((s) => s.device);
  const setFirmware = useAppStore((s) => s.setFirmware);
  const closeOverlay = useUiStore((s) => s.closeOverlay);
  const setOverlayLocked = useUiStore((s) => s.setOverlayLocked);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const pushToast = useUiStore((s) => s.pushToast);

  const [phase, setPhase] = useState<Phase>('idle');
  const [stageIndex, setStageIndex] = useState(0);
  const [stageProgress, setStageProgress] = useState(0);
  const [checking, setChecking] = useState(false);
  const mountedRef = useRef(true);
  const runRef = useRef(0);

  const hasUpdate = compareFirmware(device.firmware, LATEST_FIRMWARE.version) < 0;
  const connected = activeTransport(device) !== null;
  const batteryOk = device.battery >= FIRMWARE_SAFETY.minBattery;
  const ready = connected && batteryOk;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      runRef.current++;
      useUiStore.getState().setOverlayLocked(false);
    };
  }, []);

  const openOfficial = (fromReturn = true) => {
    openOverlay({ type: 'guide', topic: 'firmware-official', returnTo: fromReturn ? 'firmware' : undefined });
  };

  const handleBack = () => {
    if (phase === 'flow') {
      pushToast('升级演示进行中，请保持连接与供电', 'error');
      return;
    }
    closeOverlay();
  };

  const startUpdate = async () => {
    if (phase === 'flow' || !ready || !hasUpdate) return;
    void haptic('medium');
    setPhase('flow');
    setStageIndex(0);
    setStageProgress(0);
    setOverlayLocked(true);
    const runId = ++runRef.current;
    for (let si = 0; si < STAGES.length; si++) {
      setStageIndex(si);
      const dur = STAGES[si].duration;
      const start = performance.now();
      await new Promise<void>((resolve) => {
        const tick = () => {
          if (!mountedRef.current || runId !== runRef.current) return resolve();
          const t = Math.min(1, (performance.now() - start) / dur);
          setStageProgress(t);
          if (t < 1) setTimeout(tick, 60);
          else resolve();
        };
        tick();
      });
      if (!mountedRef.current || runId !== runRef.current) return;
    }
    setFirmware(LATEST_FIRMWARE.version);
    await new Promise<void>((r) => setTimeout(r, 220));
    if (!mountedRef.current || runId !== runRef.current) return;
    setPhase('done');
    setOverlayLocked(false);
    void haptic('heavy');
    pushToast(`演示升级完成 · 固件 ${LATEST_FIRMWARE.version}`, 'success');
  };

  const recheck = async () => {
    if (checking) return;
    setChecking(true);
    void haptic('light');
    await new Promise<void>((r) => setTimeout(r, 780));
    if (!mountedRef.current) return;
    setChecking(false);
    pushToast(hasUpdate ? `发现新版本 ${LATEST_FIRMWARE.version}` : `当前已是最新版本 ${device.firmware}`);
  };

  const overall =
    phase === 'flow'
      ? OVERALL_WEIGHTS.slice(0, stageIndex).reduce((a, b) => a + b, 0) + OVERALL_WEIGHTS[stageIndex] * stageProgress
      : 1;

  /* ---------- update flow view ---------- */
  if (phase === 'flow') {
    const activeStage = STAGES[stageIndex];
    return (
      <div className="screen fw-screen fw-flow-screen">
        <header className="overlay-top page">
          <button type="button" className="icon-btn solid" onClick={handleBack} aria-label="返回（升级中不可退出）">
            <ChevronLeft size={20} />
          </button>
          <div className="overlay-top-title">
            固件升级 <em>Updating</em>
          </div>
          <span className="pill pill-vermilion-soft pill-mono">演示模式</span>
        </header>
        <div className="screen-scroll hide-scrollbar">
          <div className="page fw-flow-page">
            <div className="fw-flow-card">
              <div className="fw-flow-glow" aria-hidden="true" />
              <div className="fw-flow-top">
                <span className="pill pill-cream-outline pill-mono">
                  <span className="cam-demo-dot" /> DEMO UPDATE · 不会写入真实相机
                </span>
                <span className="mono fw-flow-model">ILCE-6700</span>
              </div>
              <div className="fw-flow-heading">
                <div>
                  <div className="fw-flow-eyebrow mono">SYSTEM SOFTWARE UPDATE</div>
                  <h1>
                    正在升级到 <em>{LATEST_FIRMWARE.version}</em>
                  </h1>
                  <p>请保持相机供电与连接，不要关闭 app、不要拔线或断电。</p>
                </div>
                <div className="fw-flow-percent">
                  <span>{Math.round(overall * 100)}</span>
                  <em>%</em>
                </div>
              </div>
              <div className="fw-flow-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(overall * 100)}>
                <span style={{ width: `${Math.max(3, overall * 100)}%` }} />
              </div>
              <div className="fw-stage-list">
                {STAGES.map((s, i) => {
                  const state = i < stageIndex ? 'done' : i === stageIndex ? 'active' : 'pending';
                  return (
                    <div key={s.key} className={`fw-stage ${state}`}>
                      <span className="fw-stage-mark">
                        {state === 'done' ? (
                          <Check size={12} strokeWidth={2.4} />
                        ) : state === 'active' ? (
                          <LoaderCircle size={13} className="spin" />
                        ) : (
                          <span className="fw-stage-dot" />
                        )}
                      </span>
                      <div className="fw-stage-copy">
                        <div className="fw-stage-label">
                          {s.label}
                          {state === 'active' ? <em>{Math.round(stageProgress * 100)}%</em> : null}
                          {state === 'done' ? <em className="is-done">完成</em> : null}
                        </div>
                        <div className="fw-stage-sub">
                          {state === 'active' ? `${s.verb} · ${s.sub}` : s.sub}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="fw-flow-safety">
              <div>
                <BatteryCharging size={16} />
                <span>
                  <b>电量 {device.battery}%</b> · 高于 {FIRMWARE_SAFETY.minBattery}% 门槛
                </span>
              </div>
              <div>
                <Wifi size={16} />
                <span>
                  <b>{activeTransport(device) === 'usb' ? 'USB-C 高速连接' : 'Wi-Fi Direct 连接'}</b> · 演示链路
                </span>
              </div>
              <div>
                <Smartphone size={16} />
                <span>
                  <b>保持 app 前台</b> · 升级期间不可返回
                </span>
              </div>
            </div>

            <div className="fw-flow-current">
              <span className="mono">CURRENT STAGE</span>
              <b>{activeStage.verb}…</b>
              <p>
                演示流程结束后，本机演示相机版本会更新为 {LATEST_FIRMWARE.version}。真实 α6700 不会被修改；真机请使用 Sony
                官方 Creators&apos; App 或 SD 卡升级。
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- success view ---------- */
  if (phase === 'done') {
    return (
      <div className="screen fw-screen">
        <header className="overlay-top page">
          <button type="button" className="icon-btn solid" onClick={handleBack} aria-label="返回">
            <ChevronLeft size={20} />
          </button>
          <div className="overlay-top-title">
            固件中心 <em>Firmware</em>
          </div>
          <span className="pill pill-ok pill-mono">
            <Check size={10} /> DEMO DONE
          </span>
        </header>
        <div className="screen-scroll hide-scrollbar">
          <div className="page fw-done-page">
            <div className="fw-done-hero">
              <div className="fw-done-ring">
                <div className="fw-done-check">
                  <CircleCheck size={38} strokeWidth={1.5} />
                </div>
              </div>
              <div className="eyebrow">
                <span className="dot" /> UPDATE COMPLETE · DEMO
              </div>
              <h1>
                升级完成，
                <br />
                固件已是 <em>{LATEST_FIRMWARE.version}</em>。
              </h1>
              <p>
                演示相机已更新到 {LATEST_FIRMWARE.version}。现在可以体验「传输时继续拍摄 / 断点续传」等新特性对应的界面与说明；真实相机未做任何修改。
              </p>
              <div className="fw-done-stats">
                <div>
                  <span className="mono">PREVIOUS</span>
                  <b>1.03</b>
                </div>
                <div className="fw-done-arrow">
                  <ArrowRight size={16} />
                </div>
                <div>
                  <span className="mono">CURRENT</span>
                  <b>{LATEST_FIRMWARE.version}</b>
                </div>
                <div>
                  <span className="mono">DATE</span>
                  <b>{LATEST_FIRMWARE.date.replace(/-/g, '.')}</b>
                </div>
              </div>
            </div>

            <div className="fw-release-card">
              <div className="fw-release-head">
                <div>
                  <div className="mono fw-release-tag">WHAT&apos;S NEW · {LATEST_FIRMWARE.version}</div>
                  <h2>{LATEST_FIRMWARE.title}</h2>
                </div>
                <span className="pill pill-vermilion-soft pill-mono">JUN 2025</span>
              </div>
              <p>{LATEST_FIRMWARE.summary}</p>
              <ul className="fw-highlights">
                {LATEST_FIRMWARE.highlights.map((h) => (
                  <li key={h}>
                    <Check size={12} /> {h}
                  </li>
                ))}
              </ul>
            </div>

            <div className="fw-official-card">
              <div className="fw-official-icon">
                <ShieldCheck size={19} strokeWidth={1.6} />
              </div>
              <div>
                <b>这是演示升级，真机请走官方通道</b>
                <p>真实 α6700 的固件写入请使用 Sony Creators&apos; App 或 SD 卡 BODYDATA.DAT。演示只验证了升级体验流程。</p>
                <button type="button" className="fw-text-link" onClick={() => openOfficial(true)}>
                  查看官方升级方式 <ArrowRight size={12} />
                </button>
              </div>
            </div>

            <div className="fw-done-actions">
              <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={handleBack}>
                <Check size={15} /> 完成并返回相机
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setPhase('idle');
                }}
              >
                查看更新内容
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- idle view ---------- */
  return (
    <div className="screen fw-screen">
      <header className="overlay-top page">
        <button type="button" className="icon-btn solid" onClick={handleBack} aria-label="返回">
          <ChevronLeft size={20} />
        </button>
        <div className="overlay-top-title">
          固件中心 <em>Firmware</em>
        </div>
        <span className="pill pill-vermilion-soft pill-mono">演示模式</span>
      </header>

      <div className="screen-scroll hide-scrollbar">
        <div className="page fw-page">
          <div className="fw-hero">
            <div className="fw-hero-top">
              <span className="eyebrow">
                <span className="dot" /> System Software · {LATEST_FIRMWARE.date.replace(/-/g, '.')}
              </span>
              <span className="fw-hero-device mono">ILCE-6700</span>
            </div>
            <h1 className="fw-hero-title">
              {hasUpdate ? (
                <>
                  固件 <em>{LATEST_FIRMWARE.version}</em>，
                  <br />
                  为 α6700 准备好。
                </>
              ) : (
                <>
                  固件 <em>{device.firmware}</em>，
                  <br />
                  已是最新状态。
                </>
              )}
            </h1>
            <p className="fw-hero-sub">
              {hasUpdate
                ? '传输时继续拍摄、断点续传、Wi-Fi 信号显示与更安全的 WPA3——这次更新让连接和传输都更从容。'
                : '你的演示相机已运行最新系统软件。下面是更新记录、官方升级方式与安全说明。'}
            </p>
            <div className="fw-version-row">
              <div className="fw-version-box">
                <span className="mono">CURRENT · 当前</span>
                <b>{device.firmware}</b>
                <em>演示相机</em>
              </div>
              <div className={`fw-version-arrow ${hasUpdate ? '' : 'is-ok'}`}>
                {hasUpdate ? <ArrowRight size={18} /> : <CircleCheck size={19} />}
              </div>
              <div className={`fw-version-box ${hasUpdate ? 'is-new' : ''}`}>
                <span className="mono">LATEST · 最新</span>
                <b>{LATEST_FIRMWARE.version}</b>
                <em>{hasUpdate ? '可升级' : '已安装'}</em>
              </div>
              <div className="fw-version-meta">
                <span className="mono">PACKAGE</span>
                <b>≈ 1.0 GB</b>
                <em>BODYDATA.DAT</em>
              </div>
            </div>
          </div>

          <div className="fw-demo-notice">
            <div className="fw-demo-notice-icon">
              <TriangleAlert size={18} strokeWidth={1.7} />
            </div>
            <div className="fw-demo-notice-copy">
              <b>演示升级，不会写入真实相机</b>
              <p>
                真实 α6700 的固件写入仅通过 Sony 官方 Creators&apos; App 或 SD 卡 BODYDATA.DAT。Sony Remote Firmware
                Update 尚未确认支持 a6700，因此本 app 不提供真机刷写。
              </p>
            </div>
            <button type="button" className="fw-demo-link" onClick={() => openOfficial(true)}>
              官方步骤 <ArrowUpRight size={13} />
            </button>
          </div>

          {hasUpdate ? (
            <>
              <div className="fw-cta-row">
                <button type="button" className="btn btn-accent fw-cta-main" onClick={() => void startUpdate()} disabled={!ready}>
                  <Cpu size={16} /> 下载并安装 {LATEST_FIRMWARE.version}（演示）
                </button>
                <button type="button" className="btn btn-outline fw-cta-ghost" onClick={() => openOfficial(true)}>
                  官方升级方式
                </button>
              </div>
              {!ready ? (
                <div className="fw-block-note">
                  <CircleAlert size={14} />
                  <span>
                    {!connected
                      ? '演示相机尚未连接。请先在「相机」中连接 Wi-Fi 或 USB-C，再开始演示升级。'
                      : `电量 ${device.battery}% 低于 ${FIRMWARE_SAFETY.minBattery}% 门槛。请先充电再升级。`}
                  </span>
                </div>
              ) : (
                <div className="fw-ready-note">
                  <CircleCheck size={13} /> 演示条件已满足：电量 {device.battery}%（&gt; {FIRMWARE_SAFETY.minBattery}%） ·
                  {activeTransport(device) === 'usb' ? ' USB-C 已连接' : ' Wi-Fi Direct 已连接'}
                  <button type="button" onClick={() => void recheck()} disabled={checking}>
                    <RefreshCw size={11} className={checking ? 'spin' : ''} /> {checking ? '检查中…' : '重新检查'}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="fw-up-to-date">
              <div className="fw-uptodate-icon">
                <CircleCheck size={22} strokeWidth={1.6} />
              </div>
              <div>
                <b>系统已是最新版本 {device.firmware}</b>
                <p>演示相机已完成升级。你仍可在下方查看更新记录，或了解真实相机的官方升级方式。</p>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => openOfficial(true)}>
                官方方式 <ArrowUpRight size={13} />
              </button>
            </div>
          )}

          <section className="fw-section">
            <div className="fw-section-head">
              <div>
                <div className="eyebrow">
                  <span className="dot" /> Before You Start
                </div>
                <h2 className="fw-section-title">升级前检查清单</h2>
              </div>
              <span className="pill pill-outline pill-mono">SAFETY FIRST</span>
            </div>
            <div className="fw-safety-list">
              <div className={`fw-safety-item ${batteryOk ? 'is-ok' : 'is-warn'}`}>
                <span className="fw-safety-icon">
                  {batteryOk ? <Check size={13} /> : <TriangleAlert size={13} />}
                </span>
                <div>
                  <b>电池电量 &gt; {FIRMWARE_SAFETY.minBattery}%（建议充满）</b>
                  <span>当前 {device.battery}% · 升级期间请保持电池安装、电池盖关闭，不要断电。</span>
                </div>
                <span className={`pill pill-mono ${batteryOk ? 'pill-ok' : 'pill-warn'}`}>{batteryOk ? '通过' : '需充电'}</span>
              </div>
              <div className={`fw-safety-item ${connected ? 'is-ok' : 'is-warn'}`}>
                <span className="fw-safety-icon">{connected ? <Check size={13} /> : <TriangleAlert size={13} />}</span>
                <div>
                  <b>稳定连接与充足供电</b>
                  <span>
                    {connected
                      ? `${activeTransport(device) === 'usb' ? 'USB-C' : 'Wi-Fi Direct'} 已连接 · 真机固件包约 1.0 GB，建议 USB-C 或稳定 Wi-Fi。`
                      : '请先连接相机；真机升级时请使用满电电池，并保持连接稳定。'}
                  </span>
                </div>
                <span className={`pill pill-mono ${connected ? 'pill-ok' : 'pill-warn'}`}>{connected ? '通过' : '未连接'}</span>
              </div>
              <div className="fw-safety-item is-ok">
                <span className="fw-safety-icon">
                  <Check size={13} />
                </span>
                <div>
                  <b>相机温度正常、存储卡已备份</b>
                  <span>相机过热时先冷却；SD 卡升级会格式化存储卡，请先备份照片。升级过程中不要拔卡或关机。</span>
                </div>
                <span className="pill pill-ok pill-mono">提醒</span>
              </div>
              <div className="fw-safety-item is-ok">
                <span className="fw-safety-icon">
                  <Check size={13} />
                </span>
                <div>
                  <b>保持 app 前台、不要中断</b>
                  <span>真机升级中断电可能导致相机无法工作；本演示中断只影响演示进度，可重新开始。</span>
                </div>
                <span className="pill pill-ok pill-mono">提醒</span>
              </div>
            </div>
          </section>

          <section className="fw-section">
            <div className="fw-section-head">
              <div>
                <div className="eyebrow">
                  <span className="dot" /> Release Notes
                </div>
                <h2 className="fw-section-title">2.00 更新了什么</h2>
              </div>
              <span className="mono fw-section-date">{LATEST_FIRMWARE.date.replace(/-/g, '.')}</span>
            </div>
            <div className="fw-release-card">
              <div className="fw-release-head">
                <div>
                  <div className="mono fw-release-tag">WHAT&apos;S NEW · {LATEST_FIRMWARE.version}</div>
                  <h2>{LATEST_FIRMWARE.title}</h2>
                </div>
                <span className="pill pill-vermilion-soft pill-mono">JUN 2025</span>
              </div>
              <p>{LATEST_FIRMWARE.summary}</p>
              <ul className="fw-highlights">
                {LATEST_FIRMWARE.highlights.map((h) => (
                  <li key={h}>
                    <Check size={12} /> {h}
                  </li>
                ))}
              </ul>
              {LATEST_FIRMWARE.important ? (
                <div className="fw-important">
                  {LATEST_FIRMWARE.important.map((h) => (
                    <div key={h}>
                      <Info size={12} /> {h}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </section>

          <section className="fw-section">
            <div className="fw-section-head">
              <div>
                <div className="eyebrow">
                  <span className="dot" /> Version History
                </div>
                <h2 className="fw-section-title">版本记录</h2>
              </div>
            </div>
            <div className="fw-history">
              {FIRMWARE_RELEASES.map((r) => {
                const current = r.version === device.firmware;
                const latest = r.version === LATEST_FIRMWARE.version;
                return (
                  <div key={r.version} className={`fw-history-row ${latest ? 'is-latest' : ''}`}>
                    <div className="fw-history-ver">
                      <b>{r.version}</b>
                      {current ? <span className="pill pill-ok pill-mono">当前</span> : latest ? <span className="pill pill-vermilion-soft pill-mono">最新</span> : null}
                    </div>
                    <div className="fw-history-copy">
                      <div className="fw-history-title">
                        {r.title}
                        <span className="mono">{r.date.replace(/-/g, '.')}</span>
                      </div>
                      <p>{r.summary}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="fw-official-card">
            <div className="fw-official-icon">
              <FileText size={19} strokeWidth={1.6} />
            </div>
            <div>
              <b>真实相机升级：两条官方通道</b>
              <p>
                ① 在手机上的 Sony Creators&apos; App 内检查并更新；② 将 BODYDATA.DAT 放到格式化后的 SD 卡根目录，再在相机上执行升级。详细步骤与注意事项见官方指南。
              </p>
              <button type="button" className="fw-text-link" onClick={() => openOfficial(true)}>
                查看官方升级方式 <ArrowRight size={12} />
              </button>
            </div>
          </div>

          <div className="fw-foot">
            <Clock size={12} /> 固件信息与更新内容核对自 Sony 官方支持页（2026-12-27）。本页为演示流程，不构成 Sony 官方说明。
          </div>
        </div>
      </div>
    </div>
  );
}
