import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Frame as FrameIcon,
  ImagePlus,
  Info,
  RotateCcw,
  Share2,
  Trash2,
  Wand2,
} from 'lucide-react';
import { BrandSeal } from '../components/Brand';
import { formatExposureTime } from '../camera/params';
import type { CaptureSettingsRecord } from '../camera/params';
import { FRAME_FORMATS, FRAME_PAPERS, FRAME_TEMPLATES, FRAME_TEMPLATE_BY_ID, makeFrameConfig } from '../data/frames';
import {
  describePhotoMetaSource,
  resolveEditOriginal,
  resolveItemDisplaySrc,
  resolvePhotoOriginalSrc,
} from '../data/library';
import { SAMPLES, sampleUrl } from '../data/samples';
import {
  FRAME_META_FIELDS,
  drawFramePreview,
  ensureFrameFonts,
  loadFrameImage,
  renderFrameToBlob,
  resolveFrameMetaField,
} from '../engine/frame';
import { haptic, saveImageToDevice, shareBlobFile } from '../native/bridge';
import { useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';
import type {
  FrameConfig,
  FrameMetaFields,
  FrameTemplateId,
  LibraryItem,
  PhotoMeta,
} from '../types';

interface FrameSource {
  key: string;
  kind: 'edit' | 'photo' | 'sample';
  itemId?: string;
  sampleId?: string;
  /** underlying library record used for provenance classification */
  item?: LibraryItem;
  title: string;
  /** short source label shown in the picker meta */
  label: string;
  meta?: PhotoMeta;
  /** screen preview source */
  previewSrc: string;
  /** export source (original when available) */
  exportSrc: string;
  isDemo: boolean;
  fileName: string;
}

const EMPTY_META: PhotoMeta = {
  camera: '',
  lens: '',
  focal: '',
  aperture: '',
  shutter: '',
  iso: 0,
  date: '',
  location: '',
};

const CORE_META_KEYS: ReadonlyArray<keyof FrameMetaFields> = ['focal', 'aperture', 'shutter', 'iso'];

interface MetaDraftState {
  key: string;
  meta: PhotoMeta;
  edited: boolean;
}

function clonePhotoMeta(meta: PhotoMeta | undefined): PhotoMeta {
  const base: PhotoMeta = { ...EMPTY_META, ...(meta ?? {}) };
  if (meta?.captureSettings) {
    return { ...base, captureSettings: { ...meta.captureSettings } };
  }
  return base;
}

function formatSignedSetting(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return `${rounded > 0 ? '+' : ''}${rounded}`;
}

function formatCaptureSettings(settings: CaptureSettingsRecord): string {
  const parts: string[] = [`画幅 ${settings.aspect}`];
  if (settings.stillQuality === 'high') parts.push('高画质');
  else if (settings.stillQuality === 'standard') parts.push('标准画质');
  if (settings.timer > 0) parts.push(`定时 ${settings.timer}s`);
  if (typeof settings.ev === 'number' && Number.isFinite(settings.ev)) {
    parts.push(`EV ${formatSignedSetting(settings.ev)}`);
  }
  if (typeof settings.iso === 'number' && Number.isFinite(settings.iso) && settings.iso > 0) {
    parts.push(`ISO ${settings.iso}`);
  }
  if (typeof settings.shutter === 'number' && Number.isFinite(settings.shutter) && settings.shutter > 0) {
    parts.push(`快门 ${formatExposureTime(settings.shutter)}`);
  }
  if (typeof settings.wb === 'number' && Number.isFinite(settings.wb) && settings.wb > 0) {
    parts.push(`色温 ${settings.wb}K`);
  }
  if (typeof settings.focus === 'number' && Number.isFinite(settings.focus)) {
    parts.push(`对焦 ${settings.focus}`);
  }
  if (settings.fillLight === 'flash') parts.push('补光 闪光灯');
  else if (settings.fillLight === 'auto') parts.push('补光 自动');
  if (settings.torch) parts.push('手电筒 开');
  return `App 拍摄设置：${parts.join(' · ')}`;
}

function pickKey(sources: FrameSource[], init: { itemId?: string; sampleId?: string } | null): string | undefined {
  if (!init) return undefined;
  if (init.itemId) {
    const m = sources.find((s) => s.itemId === init.itemId);
    if (m) return m.key;
  }
  if (init.sampleId) {
    const m = sources.find((s) => s.sampleId === init.sampleId);
    if (m) return m.key;
  }
  return undefined;
}

function sourceFromItem(item: LibraryItem, library: LibraryItem[], blobUrls: Record<string, string>): FrameSource | null {
  const display = resolveItemDisplaySrc(item, blobUrls);
  if (!display) return null;
  let meta = item.meta;
  let isDemo = false;
  let exportSrc = display;
  let label = '原片';
  if (item.kind === 'edit') {
    const original = resolveEditOriginal(item, library, blobUrls);
    meta = meta ?? original?.meta;
    isDemo = item.sourceRef.kind === 'sample' || Boolean(original?.sampleId);
    label = item.edit.direct ? (item.meta?.camera === '手机相册' ? '相册直出' : '直出作品') : '已调色';
  } else if (item.kind === 'photo') {
    isDemo = Boolean(item.sampleId);
    if (item.source === 'local' || item.source === 'capture') exportSrc = resolvePhotoOriginalSrc(item, blobUrls) ?? display;
    label = item.sampleId
      ? '演示样片'
      : item.source === 'local'
        ? '本地导入'
        : item.source === 'capture'
          ? item.meta?.camera === '手机相册'
            ? '手机相册'
            : '手机直拍'
          : '原片';
  }
  return {
    key: `lib:${item.id}`,
    kind: item.kind === 'edit' ? 'edit' : 'photo',
    itemId: item.id,
    sampleId: item.kind === 'photo' ? item.sampleId : item.sourceRef.kind === 'sample' ? item.sourceRef.sampleId : undefined,
    item,
    title: item.title,
    label,
    meta,
    previewSrc: display,
    exportSrc,
    isDemo,
    fileName: item.fileName,
  };
}

export function FrameScreen() {
  const library = useAppStore((s) => s.library);
  const blobUrls = useAppStore((s) => s.blobUrls);
  const framePresets = useAppStore((s) => s.framePresets);
  const saveFramePreset = useAppStore((s) => s.saveFramePreset);
  const removeFramePreset = useAppStore((s) => s.removeFramePreset);
  const importLocalFiles = useAppStore((s) => s.importLocalFiles);
  const frameInit = useUiStore((s) => s.frameInit);
  const clearFrameInit = useUiStore((s) => s.clearFrameInit);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const pushToast = useUiStore((s) => s.pushToast);

  const sources = useMemo<FrameSource[]>(() => {
    const list: FrameSource[] = [];
    const ordered = [...library].sort((a, b) => b.addedAt - a.addedAt);
    for (const item of ordered) {
      const s = sourceFromItem(item, library, blobUrls);
      if (s) list.push(s);
    }
    const seen = new Set<string>();
    for (const item of ordered) {
      if (item.kind === 'photo' && item.sampleId) seen.add(item.sampleId);
      if (item.kind === 'edit' && item.sourceRef.kind === 'sample') seen.add(item.sourceRef.sampleId);
    }
    for (const sample of SAMPLES) {
      if (seen.has(sample.id)) continue;
      list.push({
        key: `sample:${sample.id}`,
        kind: 'sample',
        sampleId: sample.id,
        title: sample.title,
        label: '演示样片',
        meta: sample.meta,
        previewSrc: sampleUrl(sample.file),
        exportSrc: sampleUrl(sample.file),
        isDemo: true,
        fileName: sample.fileName,
      });
    }
    return list;
  }, [library, blobUrls]);

  const [selectedKey, setSelectedKey] = useState<string>(() => pickKey(sources, frameInit) ?? '');
  const [config, setConfig] = useState<FrameConfig>(() =>
    makeFrameConfig('silver-print', { caption: '', author: 'Atelier 67', format: 'jpeg' }),
  );
  const [presetName, setPresetName] = useState('');
  const [busy, setBusy] = useState<'export' | 'share' | null>(null);
  const [previewState, setPreviewState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [previewSize, setPreviewSize] = useState<{ w: number; h: number } | null>(null);
  const [importing, setImporting] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const cameraParamsRef = useRef<HTMLDivElement>(null);
  const captionKeyRef = useRef<string>('');

  const current = useMemo(() => {
    if (!sources.length) return undefined;
    return sources.find((s) => s.key === selectedKey) ?? sources.find((s) => s.kind === 'edit') ?? sources[0];
  }, [sources, selectedKey]);

  // Draft metadata is keyed to the current photo. Whenever the selection changes,
  // derive synchronously from that photo's own meta so preview/export never see
  // the previous photo's edits (the effect below commits the new key).
  const [metaState, setMetaState] = useState<MetaDraftState>(() => ({
    key: '',
    meta: clonePhotoMeta(undefined),
    edited: false,
  }));
  const draftState: MetaDraftState =
    current && metaState.key === current.key
      ? metaState
      : { key: current?.key ?? '', meta: clonePhotoMeta(current?.meta), edited: false };
  const metaDraft = draftState.meta;
  const metaEdited = draftState.edited;

  // Consume a one-shot init (from library or editor) once sources are available.
  useEffect(() => {
    if (!frameInit) return;
    const key = pickKey(sources, frameInit);
    if (key) setSelectedKey(key);
    clearFrameInit();
  }, [frameInit, sources, clearFrameInit]);

  const handleImportPhotos = async (fileList: FileList | null) => {
    const files = Array.from(fileList ?? []);
    if (importRef.current) importRef.current.value = '';
    if (!files.length || importing) return;
    setImporting(true);
    void haptic('light');
    pushToast(`正在导入 ${files.length} 张手机照片…`);
    try {
      const res = await importLocalFiles(files);
      if (res.ids.length > 0) {
        setSelectedKey(`lib:${res.ids[0]}`);
        pushToast(`已导入 ${res.added} 张，已选中第一张；可直接调参数或导出`, 'success');
      }
      if (res.warnings.length > 0) {
        const warning =
          res.warnings.length > 1
            ? `${res.warnings[0]}（另有 ${res.warnings.length - 1} 项提示）`
            : res.warnings[0];
        pushToast(warning, 'default');
      }
      if (res.errors.length > 0) pushToast(res.errors[0], 'error');
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '导入失败，请重试', 'error');
    } finally {
      setImporting(false);
    }
  };

  // When the photo changes, commit a fresh draft keyed to it and reset caption.
  useEffect(() => {
    if (!current) return;
    setMetaState((prev) => {
      if (prev.key === current.key) return prev;
      return { key: current.key, meta: clonePhotoMeta(current.meta), edited: false };
    });
    if (captionKeyRef.current !== current.key) {
      captionKeyRef.current = current.key;
      setConfig((prev) => ({ ...prev, caption: current.title }));
    }
  }, [current]);

  // Load preview image.
  useEffect(() => {
    if (!current) return;
    let alive = true;
    setPreviewState('loading');
    imgRef.current = null;
    loadFrameImage(current.previewSrc)
      .then((img) => {
        if (!alive) return;
        imgRef.current = img;
        setPreviewState('ready');
      })
      .catch(() => {
        if (alive) setPreviewState('error');
      });
    return () => {
      alive = false;
    };
  }, [current]);

  // Draw preview whenever image/config/metadata change.
  useEffect(() => {
    if (previewState !== 'ready' || !imgRef.current || !canvasRef.current || !current) return;
    let alive = true;
    const run = async () => {
      await ensureFrameFonts();
      if (!alive || !imgRef.current || !canvasRef.current || !current) return;
      const size = drawFramePreview(canvasRef.current, imgRef.current, {
        config,
        meta: metaDraft,
        title: current.title,
        longEdge: 1080,
      });
      setPreviewSize({ w: size.width, h: size.height });
    };
    const raf = requestAnimationFrame(() => void run());
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [previewState, config, metaDraft, current]);

  const applyTemplate = (id: FrameTemplateId) => {
    void haptic('light');
    setConfig((prev) =>
      makeFrameConfig(id, {
        caption: prev.caption,
        author: prev.author,
        format: prev.format,
        metaFields: prev.metaFields,
      }),
    );
  };

  const resetTemplate = () => {
    void haptic('light');
    setConfig((prev) =>
      makeFrameConfig(prev.templateId, {
        caption: prev.caption,
        author: prev.author,
        format: prev.format,
      }),
    );
  };

  const updateConfig = (patch: Partial<FrameConfig>) => setConfig((prev) => ({ ...prev, ...patch }));

  const toggleMetaField = (key: keyof FrameMetaFields) => {
    setConfig((prev) => ({ ...prev, metaFields: { ...prev.metaFields, [key]: !prev.metaFields[key] } }));
  };

  const setMetaText = (key: Exclude<keyof FrameMetaFields, 'iso'>, value: string) => {
    if (!current) return;
    setMetaState((prev) => {
      const base: MetaDraftState =
        prev.key === current.key
          ? prev
          : { key: current.key, meta: clonePhotoMeta(current.meta), edited: false };
      return { key: current.key, meta: { ...base.meta, [key]: value } as PhotoMeta, edited: true };
    });
  };

  const setMetaIso = (value: string) => {
    if (!current) return;
    const n = parseInt(value.replace(/[^\d]/g, ''), 10);
    const iso = Number.isFinite(n) ? n : 0;
    setMetaState((prev) => {
      const base: MetaDraftState =
        prev.key === current.key
          ? prev
          : { key: current.key, meta: clonePhotoMeta(current.meta), edited: false };
      return { key: current.key, meta: { ...base.meta, iso }, edited: true };
    });
  };

  const resetMeta = () => {
    if (!current) return;
    void haptic('light');
    setMetaState({ key: current.key, meta: clonePhotoMeta(current.meta), edited: false });
    pushToast('已恢复原片参数', 'default');
  };

  const applyPreset = (presetId: string) => {
    const preset = framePresets.find((p) => p.id === presetId);
    if (!preset) return;
    void haptic('light');
    setConfig({ ...preset.config, metaFields: { ...preset.config.metaFields } });
    pushToast(`已套用边框「${preset.name}」`, 'success');
  };

  const savePreset = () => {
    const name = presetName.trim();
    if (!name) {
      pushToast('先给边框起个名字', 'error');
      return;
    }
    saveFramePreset(name, config);
    setPresetName('');
    void haptic('medium');
    pushToast(`已保存边框「${name}」`, 'success');
  };

  const runExport = async () => {
    if (busy || !current) return;
    setBusy('export');
    try {
      const res = await renderFrameToBlob({
        src: current.exportSrc,
        config,
        meta: metaDraft,
        title: current.title,
        longEdge: 2000,
      });
      const delivery = await saveImageToDevice(res.blob, res.fileName, `${current.title} · 边框`);
      void haptic('heavy');
      pushToast(
        delivery.mode === 'album'
          ? `已保存到相册 · ${res.fileName}`
          : delivery.mode === 'download'
            ? `已导出 ${res.fileName}`
            : delivery.message,
        'success',
      );
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '边框导出失败，请重试', 'error');
    } finally {
      setBusy(null);
    }
  };

  const runShare = async () => {
    if (busy || !current) return;
    setBusy('share');
    try {
      const res = await renderFrameToBlob({
        src: current.exportSrc,
        config,
        meta: metaDraft,
        title: current.title,
        longEdge: 2000,
      });
      const delivery = await shareBlobFile(res.blob, res.fileName, `${current.title} · 边框`);
      if (delivery.mode !== 'cancelled') pushToast(delivery.message, 'success');
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '分享失败，请重试', 'error');
    } finally {
      setBusy(null);
    }
  };

  if (!current || sources.length === 0) {
    return (
      <div className="screen frame-screen">
        <div className="screen-scroll hide-scrollbar">
          <header className="page fr-head">
            <h1 className="page-title">
              给照片，
              <br />
              加一个边框。
            </h1>
          </header>
          <div className="empty page">
            <div className="empty-icon">
              <BrandSeal size={30} />
            </div>
            <h3>先选一张照片</h3>
            <p>从图库或样片里挑一张，就能开始搭配相机参数与边框。</p>
            <button type="button" className="btn btn-ink btn-sm" onClick={() => useUiStore.getState().setTab('library')}>
              去图库看看
            </button>
          </div>
        </div>
      </div>
    );
  }

  const tpl = FRAME_TEMPLATE_BY_ID[config.templateId];
  const sourceInfo = describePhotoMetaSource({
    item: current.item,
    library,
    sampleId: current.sampleId,
    isDemo: current.isDemo,
    meta: metaDraft,
    metaEdited,
  });
  const badgeClass = metaEdited ? 'is-edited' : sourceInfo.kind === 'demo' ? 'is-demo' : '';
  const missingCoreField = FRAME_META_FIELDS.find(
    (f) => CORE_META_KEYS.includes(f.key) && !resolveFrameMetaField(metaDraft, f.key).present,
  );
  const hasMissingCore = Boolean(missingCoreField);
  const scrollToMetaEditor = () => {
    void haptic('light');
    const scroller =
      scrollRef.current ?? document.querySelector<HTMLElement>('.screen-scroll');
    const container =
      cameraParamsRef.current ?? document.querySelector<HTMLElement>('.fr-camera-params');
    if (scroller && container) {
      const reduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const scrollerRect = scroller.getBoundingClientRect();
      const targetRect = container.getBoundingClientRect();
      const top = scroller.scrollTop + (targetRect.top - scrollerRect.top) - 8;
      scroller.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' });
    }
    const targetKey = missingCoreField?.key ?? 'camera';
    const label = FRAME_META_FIELDS.find((f) => f.key === targetKey)?.label ?? '相机';
    const input =
      container?.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`) ??
      container?.querySelector<HTMLInputElement>('input[aria-label="相机"]');
    input?.focus({ preventScroll: true });
  };
  return (
    <div className="screen frame-screen">
      <div className="screen-scroll hide-scrollbar" ref={scrollRef}>
        <header className="page fr-head">
          <div className="fr-head-row">
            <div>
              <h1 className="page-title">
                给照片，
                <br />
                加一个边框。
              </h1>
              <p className="page-lede">
                复框 · 只装框，不再调色。选照片、挑边框，把相机与拍摄参数留在照片边上；参数来自原片 EXIF、手机直拍 EXIF 或演示样片，可自行修改。
              </p>
            </div>
            <div className="fr-head-actions">
              <button
                type="button"
                className="icon-btn solid"
                aria-label="边框与参数说明"
                onClick={() => openOverlay({ type: 'guide', topic: 'frame' })}
              >
                <Info size={17} strokeWidth={1.7} />
              </button>
              <button
                type="button"
                className="icon-btn fr-head-export"
                onClick={() => void runExport()}
                disabled={busy !== null || previewState !== 'ready'}
                aria-label="导出边框图"
              >
                <Download size={17} strokeWidth={1.9} />
              </button>
            </div>
          </div>
        </header>

        <section className="page fr-source-wrap" aria-label="选择照片">
          <div className="fr-sec-head">
            <h2>选择照片</h2>
            <span className="fr-sec-meta">
              {current.title} · {current.label}
            </span>
          </div>
          <p className="fr-source-note">复框 · 只装框，不再调色</p>
          <div className="fr-source-strip hide-scrollbar">
            <button
              type="button"
              className="fr-source fr-source-import"
              onClick={() => importRef.current?.click()}
              disabled={importing}
              aria-label="导入手机照片"
            >
              {importing ? (
                <span className="fr-spinner" aria-hidden="true" />
              ) : (
                <>
                  <ImagePlus size={19} strokeWidth={1.7} />
                  <span>导入</span>
                </>
              )}
            </button>
            {sources.map((s) => {
              const active = s.key === current.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  className={`fr-source ${active ? 'is-active' : ''}`}
                  onClick={() => {
                    void haptic('light');
                    setSelectedKey(s.key);
                  }}
                  aria-pressed={active}
                  aria-label={`选择照片：${s.title}`}
                  title={`${s.title} · ${s.label}`}
                >
                  <img src={s.previewSrc} alt="" loading="lazy" draggable={false} />
                  {active ? (
                    <span className="fr-source-check">
                      <Check size={11} strokeWidth={2.4} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <input
            ref={importRef}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            aria-label="选择手机照片导入边框工作室"
            onChange={(e) => void handleImportPhotos(e.target.files)}
          />
        </section>

        <section className="page fr-param-summary" aria-label="照片参数摘要">
          <div className="fr-param-head">
            <h2>照片参数</h2>
            <span className={`fr-source-badge ${badgeClass}`}>{sourceInfo.frameBadge}</span>
          </div>
          <p className="fr-param-hint">{sourceInfo.frameHint}</p>
          <div className="fr-param-grid">
            {FRAME_META_FIELDS.map((f) => {
              const resolved = resolveFrameMetaField(metaDraft, f.key);
              return (
                <div key={f.key} className="fr-param-item" data-field={f.key}>
                  <span className="fr-param-label">{f.label}</span>
                  <b className={`fr-param-value ${resolved.present ? '' : 'is-missing'}`}>
                    {resolved.present ? resolved.value : '未记录'}
                  </b>
                </div>
              );
            })}
          </div>
          {metaDraft.captureSettings ? (
            <p className="fr-capture-settings">{formatCaptureSettings(metaDraft.captureSettings)}</p>
          ) : null}
          <div className="fr-param-actions">
            {hasMissingCore ? (
              <p className="fr-param-missing">部分参数未记录，可点击补全</p>
            ) : null}
            <button
              type="button"
              className="btn btn-outline btn-sm fr-param-edit-btn"
              onClick={scrollToMetaEditor}
            >
              {hasMissingCore ? '补全参数' : '编辑参数'}
            </button>
          </div>
        </section>

        <section className="page fr-stage-wrap" aria-label="边框预览">
          <div className={`fr-stage ${config.templateId === 'film-rebate' ? 'is-film' : ''}`}>
            {previewState === 'error' ? (
              <div className="fr-stage-state">
                <p>照片加载失败，换一张试试。</p>
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                className={`fr-canvas ${previewState === 'ready' ? 'is-ready' : ''}`}
                role="img"
                aria-label={`边框预览：${tpl.name}，${current.title}，相机 ${resolveFrameMetaField(metaDraft, 'camera').value || '未填写'}`}
              />
            )}
            {previewState === 'loading' ? (
              <div className="fr-stage-state">
                <span className="fr-spinner" aria-hidden="true" />
                <p>正在装裱…</p>
              </div>
            ) : null}
          </div>
          <div className="fr-preview-meta">
            <span>
              {tpl.name} <em>{tpl.en}</em>
            </span>
            <span className="mono">
              {previewSize ? `${previewSize.w}×${previewSize.h} 预览` : '预览'} · 导出最长边 2000 px · {config.format.toUpperCase()}
            </span>
          </div>
        </section>

        <section className="page fr-panel">
          {/* ---- templates ---- */}
          <div className="fr-group">
            <div className="fr-sec-head">
              <h2>边框样式</h2>
              <button type="button" className="fr-text-btn" onClick={resetTemplate}>
                <RotateCcw size={12} /> 恢复模板默认
              </button>
            </div>
            <div className="fr-templates hide-scrollbar" role="group" aria-label="边框模板">
              {FRAME_TEMPLATES.map((t) => {
                const active = t.id === config.templateId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`fr-template ${active ? 'is-active' : ''}`}
                    onClick={() => applyTemplate(t.id)}
                    aria-pressed={active}
                  >
                    <span className="fr-template-name">{t.name}</span>
                    <span className="fr-template-en mono">{t.en}</span>
                  </button>
                );
              })}
            </div>
            <p className="fr-tpl-desc">{tpl.desc}</p>
          </div>

          {/* ---- define border ---- */}
          <div className="fr-group">
            <div className="fr-sec-head">
              <h2>定义边框</h2>
              <span className="fr-sec-meta">留白、纸张、文字与印章</span>
            </div>
            <div className="fr-sliders">
              <label className="fr-slider">
                <span>
                  外边距 <b>{config.margin.toFixed(1)}%</b>
                </span>
                <input
                  type="range"
                  min={3}
                  max={14}
                  step={0.5}
                  value={config.margin}
                  onChange={(e) => updateConfig({ margin: Number(e.target.value) })}
                  aria-label="外边距百分比"
                />
              </label>
              <label className="fr-slider">
                <span>
                  底部留白 <b>{config.bottom.toFixed(1)}%</b>
                </span>
                <input
                  type="range"
                  min={12}
                  max={36}
                  step={1}
                  value={config.bottom}
                  onChange={(e) => updateConfig({ bottom: Number(e.target.value) })}
                  aria-label="底部留白百分比"
                />
              </label>
              <label className="fr-slider">
                <span>
                  照片圆角 <b>{config.radius}</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={config.radius}
                  onChange={(e) => updateConfig({ radius: Number(e.target.value) })}
                  aria-label="照片圆角"
                />
              </label>
            </div>

            <div className="fr-control-row">
              <span className="fr-control-label">纸张</span>
              <div className="fr-swatches" role="group" aria-label="纸张颜色">
                {FRAME_PAPERS.map((p) => {
                  const active = config.paper === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`fr-swatch ${active ? 'is-active' : ''}`}
                      onClick={() => updateConfig({ paper: p.id })}
                      aria-pressed={active}
                      aria-label={`纸张：${p.name}`}
                      title={p.name}
                    >
                      <span style={{ background: p.hex }} />
                      <em>{p.name}</em>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="fr-control-row">
              <span className="fr-control-label">文字</span>
              <div className="fr-mini-seg" role="group" aria-label="文字颜色">
                {(['auto', 'accent'] as const).map((ink) => (
                  <button
                    key={ink}
                    type="button"
                    className={config.ink === ink ? 'is-active' : ''}
                    aria-pressed={config.ink === ink}
                    onClick={() => updateConfig({ ink })}
                  >
                    {ink === 'auto' ? '纸墨' : '朱红'}
                  </button>
                ))}
              </div>
            </div>
            <div className="fr-control-row">
              <span className="fr-control-label">对齐</span>
              <div className="fr-mini-seg" role="group" aria-label="对齐方式">
                {(['left', 'center'] as const).map((a) => (
                  <button
                    key={a}
                    type="button"
                    className={config.align === a ? 'is-active' : ''}
                    aria-pressed={config.align === a}
                    onClick={() => updateConfig({ align: a })}
                  >
                    {a === 'left' ? '左对齐' : '居中'}
                  </button>
                ))}
              </div>
            </div>
            <div className="fr-control-row">
              <span className="fr-control-label">标题</span>
              <div className="fr-mini-seg" role="group" aria-label="标题大小">
                {(['sm', 'md', 'lg'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={config.titleSize === s ? 'is-active' : ''}
                    aria-pressed={config.titleSize === s}
                    onClick={() => updateConfig({ titleSize: s })}
                  >
                    {s === 'sm' ? '小' : s === 'md' ? '中' : '大'}
                  </button>
                ))}
              </div>
            </div>
            <div className="fr-control-row">
              <span className="fr-control-label">参数排版</span>
              <div className="fr-mini-seg" role="group" aria-label="参数排版">
                {(['line', 'grid'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={config.metaLayout === m ? 'is-active' : ''}
                    aria-pressed={config.metaLayout === m}
                    onClick={() => updateConfig({ metaLayout: m })}
                  >
                    {m === 'line' ? '单行' : '参数格'}
                  </button>
                ))}
              </div>
            </div>
            <div className="fr-toggle-row">
              {config.templateId === 'film-rebate' ? (
                <button type="button" className={`fr-toggle ${config.filmEdge ? 'is-on' : ''}`} aria-pressed={config.filmEdge} onClick={() => updateConfig({ filmEdge: !config.filmEdge })}>
                  <span /> 胶片齿孔与片边码
                </button>
              ) : null}
              <button type="button" className={`fr-toggle ${config.seal ? 'is-on' : ''}`} aria-pressed={config.seal} onClick={() => updateConfig({ seal: !config.seal })}>
                <span /> 67 印章
              </button>
              <button type="button" className={`fr-toggle ${config.texture ? 'is-on' : ''}`} aria-pressed={config.texture} onClick={() => updateConfig({ texture: !config.texture })}>
                <span /> 纸张颗粒
              </button>
            </div>
          </div>

          {/* ---- camera parameters ---- */}
          <div className="fr-group fr-camera-params" ref={cameraParamsRef}>
            <div className="fr-sec-head">
              <h2>相机参数</h2>
              <span className={`fr-source-badge ${badgeClass}`}>{sourceInfo.frameBadge}</span>
            </div>
            <p className="fr-group-hint">{sourceInfo.frameHint}</p>
            <div className="fr-field-chips" role="group" aria-label="边框显示哪些参数">
              {FRAME_META_FIELDS.map((f) => {
                const on = config.metaFields[f.key];
                return (
                  <button
                    key={f.key}
                    type="button"
                    className={`fr-field-chip ${on ? 'is-on' : ''}`}
                    aria-pressed={on}
                    onClick={() => toggleMetaField(f.key)}
                  >
                    {on ? <Check size={11} strokeWidth={2.4} /> : null}
                    {f.label}
                  </button>
                );
              })}
            </div>
            <div className="fr-meta-grid">
              {FRAME_META_FIELDS.map((f) => {
                if (f.key === 'iso') {
                  return (
                    <label key={f.key} className={`fr-field ${config.metaFields[f.key] ? '' : 'is-muted'}`}>
                      <span>{f.label}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={metaDraft.iso ? String(metaDraft.iso) : ''}
                        placeholder={f.placeholder}
                        onChange={(e) => setMetaIso(e.target.value)}
                        aria-label="ISO"
                      />
                    </label>
                  );
                }
                return (
                  <label key={f.key} className={`fr-field ${config.metaFields[f.key] ? '' : 'is-muted'} ${f.key === 'camera' || f.key === 'lens' || f.key === 'location' ? 'is-wide' : ''}`}>
                    <span>{f.label}</span>
                    <input
                      type="text"
                      value={metaDraft[f.key] ?? ''}
                      placeholder={f.placeholder}
                      onChange={(e) =>
                        setMetaText(f.key as Exclude<keyof FrameMetaFields, 'iso'>, e.target.value)
                      }
                      aria-label={f.label}
                    />
                  </label>
                );
              })}
            </div>
            <div className="fr-meta-actions">
              <button type="button" className="fr-text-btn" onClick={resetMeta}>
                <RotateCcw size={12} /> 恢复原片参数
              </button>
              <span className="fr-meta-tip">请只填写真实拍摄参数；不想展示的字段可点上方标签隐藏。</span>
            </div>
          </div>

          {/* ---- caption & author ---- */}
          <div className="fr-group">
            <div className="fr-sec-head">
              <h2>边框文案</h2>
              <span className="fr-sec-meta">标题、署名与展示开关</span>
            </div>
            <div className="fr-toggle-row">
              <button type="button" className={`fr-toggle ${config.showCaption ? 'is-on' : ''}`} aria-pressed={config.showCaption} onClick={() => updateConfig({ showCaption: !config.showCaption })}>
                <span /> 显示标题
              </button>
              <button type="button" className={`fr-toggle ${config.showAuthor ? 'is-on' : ''}`} aria-pressed={config.showAuthor} onClick={() => updateConfig({ showAuthor: !config.showAuthor })}>
                <span /> 显示署名
              </button>
              <button type="button" className={`fr-toggle ${config.showMeta ? 'is-on' : ''}`} aria-pressed={config.showMeta} onClick={() => updateConfig({ showMeta: !config.showMeta })}>
                <span /> 显示拍摄参数
              </button>
            </div>
            <div className="fr-meta-grid">
              <label className="fr-field is-wide">
                <span>标题 / 一句话</span>
                <input
                  type="text"
                  value={config.caption}
                  maxLength={40}
                  placeholder={current.title}
                  onChange={(e) => updateConfig({ caption: e.target.value })}
                  aria-label="边框标题"
                />
              </label>
              <label className="fr-field is-wide">
                <span>署名</span>
                <input
                  type="text"
                  value={config.author}
                  maxLength={28}
                  placeholder="Atelier 67"
                  onChange={(e) => updateConfig({ author: e.target.value })}
                  aria-label="边框署名"
                />
              </label>
            </div>
          </div>

          {/* ---- saved presets ---- */}
          <div className="fr-group">
            <div className="fr-sec-head">
              <h2>我的边框</h2>
              <span className="fr-sec-meta">把当前定义存成自己的模板</span>
            </div>
            <div className="fr-preset-save">
              <input
                type="text"
                value={presetName}
                maxLength={18}
                placeholder="给边框起个名字，如「银盐·夜航」"
                onChange={(e) => setPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) savePreset();
                }}
                aria-label="我的边框名称"
              />
              <button type="button" className="btn btn-ink btn-sm" onClick={savePreset}>
                <Wand2 size={14} /> 保存为我的边框
              </button>
            </div>
            {framePresets.length > 0 ? (
              <div className="fr-presets">
                {framePresets.map((p) => (
                  <span key={p.id} className="fr-preset">
                    <button type="button" className="fr-preset-apply" onClick={() => applyPreset(p.id)} title={`套用 ${p.name}`}>
                      <FrameIcon size={13} /> {p.name}
                    </button>
                    <button
                      type="button"
                      className="fr-preset-del"
                      aria-label={`删除边框 ${p.name}`}
                      onClick={() => {
                        removeFramePreset(p.id);
                        pushToast(`已删除边框「${p.name}」`);
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="fr-preset-empty">还没有自定义边框。调好留白、纸张与参数后，保存一枚下次直接套用。</p>
            )}
          </div>

          <p className="fr-note">
            <Info size={12} /> 边框会合成进导出图并保存为 {config.format === 'png' ? 'PNG' : 'JPEG'}，不写回相机，也不改动原片；原片的 EXIF / GPS 不会被写入边框图。带 67 印章与片边码的模板为 Atelier 67 原创设计，不使用 Sony、Leica、Hasselblad 等品牌标识。
          </p>
        </section>

        {/* ---- export controls (in flow, export is always available in the header too) ---- */}
        <div className="fr-export-bar">
          <div className="fr-format" role="group" aria-label="导出格式">
            {FRAME_FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={config.format === f.id ? 'is-active' : ''}
                aria-pressed={config.format === f.id}
                onClick={() => updateConfig({ format: f.id })}
              >
                {f.name}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-outline fr-share-btn" onClick={() => void runShare()} disabled={busy !== null || previewState !== 'ready'} aria-label="分享边框图">
            <Share2 size={16} />
          </button>
          <button type="button" className="btn btn-accent fr-export-btn" onClick={() => void runExport()} disabled={busy !== null || previewState !== 'ready'}>
            <Download size={16} /> {busy === 'export' ? '正在装裱…' : '导出边框图'}
          </button>
        </div>
      </div>
    </div>
  );
}
