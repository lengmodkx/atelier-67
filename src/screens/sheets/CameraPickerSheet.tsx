import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import {
  CAMERA_SERIES,
  OFFICIAL_APP_LABEL,
  SONY_CAMERAS,
} from '../../data/sonyCameras';
import { haptic } from '../../native/bridge';
import { useAppStore } from '../../store/useAppStore';
import { useUiStore } from '../../store/useUiStore';
import type { CameraSeries } from '../../types';

export function CameraPickerSheet({ onClose }: { onClose: () => void }) {
  const device = useAppStore((s) => s.device);
  const selectCamera = useAppStore((s) => s.selectCamera);
  const pushToast = useUiStore((s) => s.pushToast);
  const [series, setSeries] = useState<CameraSeries | 'all'>('all');
  const [query, setQuery] = useState('');

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SONY_CAMERAS.filter((c) => {
      if (series !== 'all' && c.series !== series) return false;
      if (!q) return true;
      return `${c.name} ${c.model} ${c.family} ${c.sensor}`.toLowerCase().includes(q);
    });
  }, [series, query]);

  return (
    <Sheet
      title="选择你的 Sony 相机"
      subtitle="Sony 全系 · 当前切换的是演示设备，不会连接真实相机"
      onClose={onClose}
    >
      <div className="cp-sheet">
        <label className="cp-search">
          <Search size={15} strokeWidth={1.8} aria-hidden="true" />
          <input
            type="search"
            value={query}
            placeholder="搜索机型，如 α7 IV、FX3、ZV-E1"
            onChange={(e) => setQuery(e.target.value)}
            aria-label="搜索 Sony 相机机型"
          />
        </label>
        <div className="cp-series hide-scrollbar" role="group" aria-label="按系列筛选">
          <button
            type="button"
            className={`cp-series-chip ${series === 'all' ? 'is-active' : ''}`}
            aria-pressed={series === 'all'}
            onClick={() => setSeries('all')}
          >
            全部 <em>{SONY_CAMERAS.length}</em>
          </button>
          {CAMERA_SERIES.map((s) => {
            const n = SONY_CAMERAS.filter((c) => c.series === s.id).length;
            return (
              <button
                key={s.id}
                type="button"
                className={`cp-series-chip ${series === s.id ? 'is-active' : ''}`}
                aria-pressed={series === s.id}
                onClick={() => setSeries(s.id)}
              >
                {s.label} <em>{n}</em>
              </button>
            );
          })}
        </div>

        <div className="cp-list">
          {list.map((c) => {
            const active = c.id === device.cameraId;
            return (
              <button
                key={c.id}
                type="button"
                className={`cp-camera ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={() => {
                  void haptic('medium');
                  selectCamera(c.id);
                  pushToast(`已切换到 ${c.name}（演示设备）`, 'success');
                  onClose();
                }}
              >
                <span className="cp-camera-main">
                  <span className="cp-camera-name">
                    {c.name}
                    <em className="mono">{c.model}</em>
                  </span>
                  <span className="cp-camera-sub">
                    {c.sensor} · {c.year}
                  </span>
                  <span className="cp-camera-badges">
                    {c.wifi ? <span>Wi-Fi</span> : null}
                    {c.ble ? <span>蓝牙</span> : null}
                    {c.creativeLook ? <span>Creative Look</span> : null}
                    <span className={`tier tier-${c.photoRead}`}>{OFFICIAL_APP_LABEL[c.photoRead]}</span>
                    {c.ssh === 'required' ? <span className="tier tier-ssh">SSH 必需</span> : null}
                  </span>
                </span>
                {active ? (
                  <span className="cp-camera-check">
                    <Check size={14} strokeWidth={2.4} />
                  </span>
                ) : null}
              </button>
            );
          })}
          {list.length === 0 ? (
            <div className="cp-empty">
              <p>没有匹配的机型。试试「α7」「FX」「ZV」或清空搜索。</p>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => { setQuery(''); setSeries('all'); }}>
                清空筛选
              </button>
            </div>
          ) : null}
        </div>

        <p className="cp-note">
          官方接力：<b>Creators’ App</b>（新机约 22 款）或 <b>Imaging Edge Mobile</b>（老机）→ 手机相册 / CA_IMAGES → 本 App 导入；两者均无第三方 API。CA 默认只传 2M，请在 CA 与相机都设为「原始」。α7 V / α7R VI / RX10 V 的访问认证为<b>强制 SSH</b>（无 Off），本 App 不会要求关闭认证。App 内“无线读取相机照片”目前为演示；真机边界见「真机边界」。
        </p>
      </div>
    </Sheet>
  );
}
