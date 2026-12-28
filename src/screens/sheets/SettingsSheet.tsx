import { useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Crown,
  FileText,
  Frame as FrameIcon,
  Image as ImageIcon,
  Layers,
  Lock,
  LockOpen,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Smartphone,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { BrandSeal } from '../../components/Brand';
import { Sheet } from '../../components/Sheet';
import { SONY_CAMERAS } from '../../data/sonyCameras';
import { haptic } from '../../native/bridge';
import { useAppStore } from '../../store/useAppStore';
import { useUiStore } from '../../store/useUiStore';

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const device = useAppStore((s) => s.device);
  const library = useAppStore((s) => s.library);
  const installedLuts = useAppStore((s) => s.installedLuts);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const proUnlocked = useAppStore((s) => s.proUnlocked);
  const unlockPro = useAppStore((s) => s.unlockPro);
  const resetDemo = useAppStore((s) => s.resetDemo);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const pushToast = useUiStore((s) => s.pushToast);

  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const edits = library.filter((i) => i.kind === 'edit').length;

  const guides: Array<{
    topic: 'realdevice' | 'frame' | 'sdcard' | 'privacy' | 'sample-credits';
    icon: typeof ShieldCheck;
    title: string;
    desc: string;
  }> = [
    { topic: 'realdevice', icon: ShieldCheck, title: '真机接入：现状与边界', desc: '今天能真实用什么、无线直连如何按机型分层' },
    { topic: 'frame', icon: FrameIcon, title: '边框与相机参数', desc: '模板、留白、纸张、参数来源与自定义边框' },
    { topic: 'sdcard', icon: Layers, title: '把 LUT 装进相机（支持机型）', desc: 'SD 卡路径、User1–User16、PPLUT 与显示 LUT' },
    { topic: 'privacy', icon: Lock, title: '隐私与本地处理', desc: '照片不上传、免注册、本机数据与清除方式' },
    { topic: 'sample-credits', icon: Sparkles, title: '样片、配方与版权', desc: 'Unsplash 摄影师署名、原创配方与开源许可' },
  ];

  const handleReset = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      await resetDemo();
    } catch {
      setResetting(false);
      pushToast('重置失败，请手动清除本机站点数据', 'error');
    }
  };

  const handleUnlock = () => {
    void haptic('medium');
    unlockPro();
    pushToast('Pro 体验已解锁（演示环境）· 可在 LUT 市场下载大师胶片包', 'success');
  };

  return (
    <Sheet
      title="设置与关于"
      subtitle="本地优先 · 免注册 · 演示构建 0.4.1"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-ink btn-block" onClick={onClose}>
          完成
        </button>
      }
    >
      <div className="settings-sheet">
        <div className="settings-hero">
          <div className="settings-hero-top">
            <BrandSeal size={48} />
            <div>
              <div className="settings-hero-name">
                Atelier <em>67</em>
              </div>
              <div className="settings-hero-tag">一台 Sony 相机，一间随身暗房。</div>
            </div>
                <span className="pill pill-outline pill-mono settings-version">v0.4.1 DEMO</span>
          </div>
          <p>
            为 Sony 全系相机打造的随身影像工坊：连接、创意外观、LUT、边框与胶片配方。当前为可交互原型——创意外观、LUT、本地导入、边框与导出均为真实本机运行；无线连接、相机读取与 Pro 解锁为演示模拟；App 内不提供固件升级。
          </p>
          <div className="settings-stats">
            <div>
              <b>{library.length}</b>
              <span>图库</span>
            </div>
            <div>
              <b>{edits}</b>
              <span>作品</span>
            </div>
            <div>
              <b>{Object.keys(installedLuts).length}</b>
              <span>LUT</span>
            </div>
            <div>
              <b>{customRecipes.length}</b>
              <span>配方</span>
            </div>
          </div>
        </div>

        <div className="settings-pro-row">
          <div className={`settings-pro-icon ${proUnlocked ? 'is-on' : ''}`}>
            {proUnlocked ? <Crown size={19} strokeWidth={1.6} /> : <Lock size={18} strokeWidth={1.6} />}
          </div>
          <div className="settings-pro-copy">
            <b>{proUnlocked ? 'Atelier Pro · 演示已解锁' : 'Atelier Pro · 未解锁'}</b>
            <span>
              {proUnlocked
                ? '已可下载「大师胶片」Pro 包；正式版将提供更多 Pro 配方、批量导出与视频 LUT 工作流。'
                : '演示环境可免费体验解锁，用于预览 Pro LUT 包的下载与套用流程。正式版计划采用订阅 / 单包购买。'}
            </span>
          </div>
          {proUnlocked ? (
            <span className="pill pill-ok pill-mono">
              <CircleCheck size={10} /> 已解锁
            </span>
          ) : (
            <button type="button" className="btn btn-accent btn-xs settings-pro-btn" onClick={handleUnlock}>
              <LockOpen size={12} /> 体验解锁
            </button>
          )}
        </div>

        <div className="settings-section">
          <div className="settings-section-label mono">GUIDES · 指南与说明</div>
          <div className="settings-list">
            {guides.map((g) => {
              const Icon = g.icon;
              return (
                <button
                  key={g.topic}
                  type="button"
                  className="settings-row"
                  onClick={() => {
                    void haptic('light');
                    openOverlay({ type: 'guide', topic: g.topic, returnTo: 'settings' });
                  }}
                >
                  <span className="settings-row-icon">
                    <Icon size={17} strokeWidth={1.6} />
                  </span>
                  <span className="settings-row-copy">
                    <b>{g.title}</b>
                    <span>{g.desc}</span>
                  </span>
                  <ChevronRight size={16} className="settings-chev" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-section-label mono">DEMO DATA · 演示与数据</div>
          <div className="settings-demo-card">
            <div className="settings-demo-row">
              <span className="status-dot" />
              <div>
                <b>演示相机 · {SONY_CAMERAS.find((c) => c.id === device.cameraId)?.name ?? device.name} / {device.model}</b>
                <span>
                  电池 {device.battery}% · 存储 {device.storageFreeGB} GB · {device.ssid}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={() => {
                  openOverlay({ type: 'camera' });
                }}
              >
                更换相机
              </button>
            </div>
            <div className="settings-demo-row">
              <span className="settings-row-icon">
                <Smartphone size={16} strokeWidth={1.6} />
              </span>
              <div>
                <b>本机数据</b>
                <span>图库、LUT 与配方保存在浏览器 localStorage / IndexedDB，不会上传服务器。</span>
              </div>
            </div>
          </div>
        </div>

        {!confirmReset ? (
          <div className="settings-reset-row">
            <div>
              <b>重置演示数据</b>
              <span>清空图库、已安装 LUT、自定义配方、Pro 体验与演示连接状态，并恢复初始演示。</span>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-xs settings-reset-btn"
              onClick={() => {
                void haptic('light');
                setConfirmReset(true);
              }}
            >
              <RefreshCw size={12} /> 重置
            </button>
          </div>
        ) : (
          <div className="settings-reset-confirm">
            <div className="settings-reset-warn">
              <TriangleAlert size={16} />
              <div>
                <b>确认清空本机演示数据？</b>
                <span>图库中的本地照片、已保存作品、LUT 与自定义配方都会被移除，且不可恢复。已下载到手机的文件不受影响。</span>
              </div>
            </div>
            <div className="settings-reset-actions">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmReset(false)} disabled={resetting}>
                保留数据
              </button>
              <button type="button" className="btn btn-accent btn-sm" onClick={() => void handleReset()} disabled={resetting}>
                {resetting ? '正在重置…' : '确认重置'}
              </button>
            </div>
          </div>
        )}

        <div className="settings-about">
          <div className="settings-about-line">
            <BrandSeal size={24} variant="outline" />
            <span>Atelier 67 — 一台 Sony 相机，一间随身暗房。</span>
              <span className="mono">BUILD 0.4.1 · 2026.12</span>
          </div>
          <p>
            独立开发，非 Sony 官方应用；Sony、α、ILCE、Creators&apos; App 为 Sony Corporation 的商标或产品名。配方、LUT
            与作者为演示设定，样片来自 Unsplash 并依 Unsplash License 使用。App 内不提供固件升级；固件请使用 Sony 官方渠道。
          </p>
          <div className="settings-about-links">
            <button type="button" onClick={() => openOverlay({ type: 'guide', topic: 'sample-credits', returnTo: 'settings' })}>
              <ImageIcon size={12} /> 样片与版权 <ArrowUpRight size={11} />
            </button>
            <button type="button" onClick={() => openOverlay({ type: 'guide', topic: 'privacy', returnTo: 'settings' })}>
              <ShieldCheck size={12} /> 隐私说明 <ArrowUpRight size={11} />
            </button>
            <button type="button" onClick={() => openOverlay({ type: 'guide', topic: 'realdevice', returnTo: 'settings' })}>
              <FileText size={12} /> 真机接入说明 <ArrowUpRight size={11} />
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
