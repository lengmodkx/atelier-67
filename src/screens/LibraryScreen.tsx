import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  Check,
  CircleCheck,
  Download,
  Image as ImageIcon,
  ImagePlus,
  LoaderCircle,
  Smartphone,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { Segmented } from '../components/Segmented';
import { Sheet } from '../components/Sheet';
import { CAMERA_ROLL, SAMPLE_BY_ID, sampleUrl } from '../data/samples';
import { SONY_CAMERAS, cameraDisplayParts } from '../data/sonyCameras';
import { resolveItemDisplaySrc } from '../data/library';
import { haptic } from '../native/bridge';
import { activeTransport, importedSampleIds, useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';
import type { LibraryItem } from '../types';

interface ImportFlow {
  phase: 'progress' | 'done';
  ids: string[];
  progress: number;
  addedIds: string[];
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function LibraryScreen() {
  const device = useAppStore((s) => s.device);
  const library = useAppStore((s) => s.library);
  const blobUrls = useAppStore((s) => s.blobUrls);
  const lastRecipeId = useAppStore((s) => s.lastRecipeId);
  const importSamples = useAppStore((s) => s.importSamples);
  const importLocalFiles = useAppStore((s) => s.importLocalFiles);
  const touchLastRecipe = useAppStore((s) => s.touchLastRecipe);
  const libraryTab = useUiStore((s) => s.libraryTab);
  const setLibraryTab = useUiStore((s) => s.setLibraryTab);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const openEditor = useUiStore((s) => s.openEditor);
  const openCapture = useUiStore((s) => s.openCapture);
  const pendingImport = useUiStore((s) => s.pendingImport);
  const consumeImportRequest = useUiStore((s) => s.consumeImportRequest);
  const pushToast = useUiStore((s) => s.pushToast);

  const active = activeTransport(device);
  const connected = active !== null;
  const camera = SONY_CAMERAS.find((c) => c.id === device.cameraId) ?? SONY_CAMERAS[0];
  const camParts = cameraDisplayParts(camera.name);
  const imported = importedSampleIds(library);
  const editableRoll = CAMERA_ROLL.filter((s) => !imported.has(s.id));

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [flow, setFlow] = useState<ImportFlow | null>(null);
  const [localBusy, setLocalBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const runIdRef = useRef(0);
  const importHandledRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      runIdRef.current++;
    };
  }, []);

  useEffect(() => {
    if (!connected) setSelected(new Set());
  }, [connected]);

  // A request from Home / Camera / Showcase to open the phone album picker.
  // The flag is consumed here so an early request survives until this screen mounts.
  useEffect(() => {
    if (!pendingImport) {
      importHandledRef.current = false;
      return;
    }
    if (importHandledRef.current) return;
    importHandledRef.current = true;
    consumeImportRequest();
    setLibraryTab('mine');
    fileRef.current?.click();
  }, [pendingImport, consumeImportRequest, setLibraryTab]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [libraryTab]);

  const mine = [...library].sort((a, b) => b.addedAt - a.addedAt);
  const editedCount = library.filter((i) => i.kind === 'edit').length;
  const allSelected = editableRoll.length > 0 && editableRoll.every((s) => selected.has(s.id));

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    void haptic('light');
  };

  const toggleSelectAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(editableRoll.map((s) => s.id)));
    void haptic('light');
  };

  const openImportedSample = (sampleId: string) => {
    const item = [...library]
      .sort((a, b) => b.addedAt - a.addedAt)
      .find((i) => i.kind === 'photo' && i.sampleId === sampleId);
    if (item) {
      void haptic('light');
      openOverlay({ type: 'photo', itemId: item.id });
    } else {
      setLibraryTab('mine');
    }
  };

  const startImport = async () => {
    const ids = CAMERA_ROLL.filter((s) => selected.has(s.id) && !imported.has(s.id)).map((s) => s.id);
    if (!ids.length || flow) return;
    void haptic('medium');
    const runId = ++runIdRef.current;
    setFlow({ phase: 'progress', ids, progress: 0, addedIds: [] });
    const duration = 1400 + ids.length * 320;
    const start = performance.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        if (!mountedRef.current || runId !== runIdRef.current) return resolve();
        const t = Math.min(1, (performance.now() - start) / duration);
        const eased = 1 - Math.pow(1 - t, 2.2);
        setFlow((prev) => (prev ? { ...prev, progress: Math.min(0.94, eased) } : prev));
        if (t < 1) setTimeout(tick, 70);
        else resolve();
      };
      tick();
    });
    if (!mountedRef.current || runId !== runIdRef.current) return;
    const count = importSamples(ids);
    await sleep(240);
    if (!mountedRef.current || runId !== runIdRef.current) return;
    setFlow({ phase: 'done', ids, progress: 1, addedIds: ids.slice(0, count) });
    setSelected(new Set());
    void haptic('medium');
  };

  const closeFlow = () => {
    if (flow?.phase === 'progress') return;
    setFlow(null);
  };

  const goColorize = () => {
    if (!flow) return;
    const firstId = flow.ids[0];
    const item = useAppStore
      .getState()
      .library.find((i) => i.kind === 'photo' && i.sampleId === firstId);
    if (!item) {
      setFlow(null);
      setLibraryTab('mine');
      return;
    }
    touchLastRecipe(lastRecipeId);
    setFlow(null);
    setLibraryTab('mine');
    openEditor({ sourceRef: { kind: 'library', itemId: item.id }, recipeId: lastRecipeId });
  };

  const handleLocalFiles = async (fileList: FileList | null) => {
    const files = Array.from(fileList ?? []);
    if (fileRef.current) fileRef.current.value = '';
    if (!files.length || localBusy) return;
    setLocalBusy(true);
    void haptic('light');
    pushToast(`正在导入 ${files.length} 张本地照片…`);
    try {
      const res = await importLocalFiles(files);
      if (res.added > 0) {
        pushToast(`已导入 ${res.added} 张，点开照片可套用创意外观或加边框`, 'success');
        setLibraryTab('mine');
      }
      if (res.warnings.length > 0) {
        const warning =
          res.warnings.length > 1
            ? `${res.warnings[0]}（另有 ${res.warnings.length - 1} 项提示）`
            : res.warnings[0];
        pushToast(warning, 'default');
      }
      if (res.errors.length > 0) {
        pushToast(res.errors[0], 'error');
      }
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '导入失败，请重试', 'error');
    } finally {
      setLocalBusy(false);
    }
  };

  const openMineItem = (item: LibraryItem) => {
    void haptic('light');
    openOverlay({ type: 'photo', itemId: item.id });
  };

  const currentIndex = flow ? Math.min(flow.ids.length, Math.max(1, Math.ceil(flow.progress * flow.ids.length))) : 0;
  const currentId = flow ? flow.ids[Math.min(flow.ids.length - 1, currentIndex - 1)] : undefined;

  return (
    <div className={`screen library-screen ${libraryTab === 'camera' && selected.size > 0 ? 'has-selectbar' : ''}`}>
      <div className="screen-scroll hide-scrollbar" ref={scrollRef}>
        <header className="lib-head page">
          <div className="lib-head-row">
            <div>
              <h1 className="page-title">
                你的光，
                <br />
                都在这里。
              </h1>
            </div>
            <button
              type="button"
              className="icon-btn solid"
              onClick={() => fileRef.current?.click()}
              disabled={localBusy}
              aria-label="导入本地照片"
            >
              {localBusy ? <LoaderCircle size={18} className="spin" /> : <ImagePlus size={18} strokeWidth={1.7} />}
            </button>
          </div>
          <div className="lib-head-actions">
            <button
              type="button"
              className="btn btn-ink btn-sm"
              onClick={() => fileRef.current?.click()}
              disabled={localBusy}
            >
              {localBusy ? <LoaderCircle size={14} className="spin" /> : <ImagePlus size={14} />}
              {localBusy ? '正在导入…' : '从手机相册导入'}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                void haptic('light');
                openCapture();
              }}
            >
              <Camera size={14} /> 直出拍照
            </button>
          </div>
          <p className="page-lede">
            从 Sony 相机读取照片、从手机相册导入本地照片，或直接用手机拍一张直出。选一张照片，套用创意外观、加边框，再把它变成作品——原片保持不动。
          </p>
        </header>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(e) => void handleLocalFiles(e.target.files)}
        />

        <div className="lib-tabs-wrap page">
          <Segmented
            ariaLabel="图库分区"
            variant="underline"
            options={[
              { value: 'camera', label: '相机照片', count: CAMERA_ROLL.length },
              { value: 'mine', label: '我的图库', count: library.length },
            ]}
            value={libraryTab}
            onChange={(v) => {
              void haptic('light');
              setLibraryTab(v);
            }}
          />
        </div>

        {libraryTab === 'camera' ? (
          <div className="lib-camera">
            {!connected ? (
              <div className="page">
                <div className="cam-offline">
                  <div className="cam-offline-icon">
                    <WifiOff size={26} strokeWidth={1.5} />
                  </div>
                  <h2>先把相机连上</h2>
                  <p>
                    读取相机照片需要通过 Wi-Fi Direct、USB-C 或 Sony Creators&apos; App 接力。连接后可多选原图，一键导入「我的图库」；也可以直接从手机相册导入。
                  </p>
                  <div className="cam-offline-actions">
                    <button
                      type="button"
                      className="btn btn-ink btn-sm"
                      onClick={() => openOverlay({ type: 'connect', method: 'wifi' })}
                    >
                      连接我的相机 <ArrowUpRight size={14} />
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()}>
                      <ImagePlus size={14} /> 导入手机照片
                    </button>
                  </div>
                  <button
                    type="button"
                    className="cam-offline-link"
                    onClick={() => openOverlay({ type: 'guide', topic: 'realdevice' })}
                  >
                    了解真机连接现状 <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="page">
                  <div className="cam-strip">
                    <div className="cam-strip-left">
                      <span className="status-dot" />
                      <div>
                        <div className="cam-strip-title">
                          {camera.name} · {active === 'usb' ? 'USB-C 高速连接' : active === 'wifi' ? 'Wi-Fi Direct' : '蓝牙'}
                        </div>
                        <div className="cam-strip-meta">
                          {CAMERA_ROLL.length} 张 JPG（演示）· {device.storageFreeGB} GB 可用 · 固件版本仅作兼容性参考
                        </div>
                      </div>
                    </div>
                    {editableRoll.length > 0 ? (
                      <button type="button" className="btn btn-outline btn-xs cam-select-all" onClick={toggleSelectAll}>
                        {allSelected ? '取消全选' : '全选'}
                      </button>
                    ) : (
                      <span className="pill pill-ok pill-mono">
                        <Check size={10} /> 已全部导入
                      </span>
                    )}
                  </div>
                </div>

                <div className="roll-head page">
                  <div className="roll-head-left">
                    <span className="mono">CAMERA ROLL · DEMO</span>
                    <span>演示读取：模拟相机里刚拍的照片 · 点按选择，多选后导入</span>
                  </div>
                  <button type="button" className="roll-local-link" onClick={() => fileRef.current?.click()}>
                    <Smartphone size={12} /> 从手机导入
                  </button>
                </div>

                <div className="roll-grid page">
                  {CAMERA_ROLL.map((sample) => {
                    const isImported = imported.has(sample.id);
                    const isSelected = selected.has(sample.id);
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        className={`roll-tile ${isSelected ? 'is-selected' : ''} ${isImported ? 'is-imported' : ''}`}
                        onClick={() => {
                          if (isImported) openImportedSample(sample.id);
                          else toggleSelect(sample.id);
                        }}
                        aria-label={
                          isImported
                            ? `${sample.title}，已在图库，点击查看`
                            : `${sample.title}，${isSelected ? '已选择' : '点击选择'}`
                        }
                        aria-pressed={isImported ? undefined : isSelected}
                      >
                        <img
                          src={sampleUrl(sample.file)}
                          alt={sample.title}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                        />
                        <span className="roll-shade" aria-hidden="true" />
                        {isImported ? (
                          <span className="roll-imported-tag" aria-label="已在图库">
                            <Check size={12} strokeWidth={2.4} />
                          </span>
                        ) : (
                          <span className={`roll-check ${isSelected ? 'on' : ''}`} aria-hidden="true">
                            {isSelected ? <Check size={12} strokeWidth={2.6} /> : null}
                          </span>
                        )}
                        <span className="roll-title">{sample.title}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="page roll-foot">
                  <p>
                    当前相机胶卷为演示样片与模拟拍摄参数；真机导入路径取决于原生连接方案（Sony 授权 SDK / 系统相册桥接），详见「真机连接现状」。已导入的照片仍会保留在「我的图库」。
                  </p>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="lib-mine">
            {mine.length > 0 ? (
              <>
                <div className="page mine-toolbar">
                  <div className="mine-summary">
                    <span className="mine-summary-strong">{mine.length} 件作品与照片</span>
                    <span className="mine-summary-dot">·</span>
                    <span>已调色 {editedCount}</span>
                    <span className="mine-summary-dot">·</span>
                    <span>原片 {mine.length - editedCount}</span>
                  </div>
                  <button
                    type="button"
                    className="mine-camera-link"
                    onClick={() => {
                      setLibraryTab('camera');
                      void haptic('light');
                    }}
                  >
                    相机胶卷 <ArrowRight size={12} />
                  </button>
                </div>
                <div className="page lib-masonry">
                  {mine.map((item) => {
                    const src = resolveItemDisplaySrc(item, blobUrls);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className="lib-card"
                        onClick={() => openMineItem(item)}
                        aria-label={`${item.title}，${item.kind === 'edit' ? '已调色作品' : '原片'}${item.motion ? '，动态照片' : ''}`}
                      >
                        <div className="lib-card-img" style={{ aspectRatio: `${item.width} / ${item.height}` }}>
                          {src ? (
                            <img src={src} alt={item.title} loading="lazy" decoding="async" draggable={false} />
                          ) : (
                            <div className="lib-card-placeholder">
                              <ImageIcon size={22} />
                              <span>预览准备中</span>
                            </div>
                          )}
                          {item.motion ? (
                            <span className="lib-motion-badge" aria-hidden="true">
                              动态
                            </span>
                          ) : null}
                        </div>
                        <div className="lib-card-body">
                          <div className="lib-card-title">{item.title}</div>
                          <div className="lib-card-meta">
                            {item.kind === 'edit'
                              ? `${item.edit.direct ? (item.meta?.camera === '手机相册' ? '相册直出' : '直出') : '已调色'} · ${item.edit.label} · ${item.fileName}`
                              : item.source === 'local'
                                ? `本地导入 · ${item.fileName}`
                                : item.source === 'capture'
                                  ? `${item.meta?.camera === '手机相册' ? '手机相册' : '手机直拍'} · ${item.fileName}`
                                  : `原片 · ${item.fileName}`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="page lib-add-more">
                  <button type="button" className="guide-mini" onClick={() => setLibraryTab('camera')}>
                    <span className="guide-mini-icon">
                      <Download size={18} strokeWidth={1.6} />
                    </span>
                    <span className="guide-mini-copy">
                      <span className="guide-mini-title">从相机再读取一些照片</span>
                      <span className="guide-mini-desc">原片保持不动；每次调色都会生成一件新的作品。</span>
                    </span>
                    <ArrowUpRight size={17} className="guide-mini-arrow" />
                  </button>
                  <button type="button" className="guide-mini" onClick={() => fileRef.current?.click()}>
                    <span className="guide-mini-icon">
                      <ImagePlus size={18} strokeWidth={1.6} />
                    </span>
                    <span className="guide-mini-copy">
                      <span className="guide-mini-title">从手机相册再导入一些照片</span>
                      <span className="guide-mini-desc">本地照片可直接套用创意外观，或进边框工作室加相机参数。</span>
                    </span>
                    <ArrowUpRight size={17} className="guide-mini-arrow" />
                  </button>
                </div>
              </>
            ) : (
              <div className="page">
                <div className="empty lib-empty">
                  <div className="empty-icon">
                    <ImageIcon size={23} />
                  </div>
                  <h3>图库还是空的</h3>
                  <p>去「相机照片」选几张导入，或直接从手机相册补充。所有处理都在本机完成。</p>
                  <div className="empty-actions">
                    <button type="button" className="btn btn-ink btn-sm" onClick={() => setLibraryTab('camera')}>
                      去相机照片 <ArrowRight size={13} />
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()}>
                      <ImagePlus size={13} /> 导入本地照片
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        void haptic('light');
                        openCapture();
                      }}
                    >
                      <Camera size={13} /> 直出拍一张
                    </button>
                  </div>
                </div>
              </div>
            )}
            <div className="page lib-foot">
              <span className="mono">LOCAL FIRST · 本地处理</span>
              <p>
                照片与创意外观预览在本机渲染，不上传云端、不用于训练。样片来自 Unsplash；演示相机与拍摄参数为模拟数据。删除原片会同时移除基于它导出的作品。
              </p>
            </div>
          </div>
        )}

        <div style={{ height: 16 }} />
      </div>

      {libraryTab === 'camera' && connected && selected.size > 0 ? (
        <div className="select-bar" role="region" aria-label="导入操作">
          <div className="select-bar-info">
            <span className="select-bar-count">{selected.size}</span>
            <span>
              张已选
              <em>约 {selected.size * 0.65 < 1 ? '<1' : (selected.size * 0.65).toFixed(1)} 秒</em>
            </span>
          </div>
          <button type="button" className="select-bar-cancel" onClick={() => setSelected(new Set())}>
            取消
          </button>
          <button type="button" className="btn btn-accent btn-sm select-bar-go" onClick={() => void startImport()}>
            <Download size={14} /> 导入 {selected.size} 张 <ArrowRight size={13} />
          </button>
        </div>
      ) : null}

      {flow ? (
        <Sheet
          title={flow.phase === 'progress' ? '从相机读取照片' : '导入完成'}
          subtitle={
            flow.phase === 'progress'
              ? `演示读取 · ${active === 'usb' ? 'USB-C 高速' : active === 'wifi' ? 'Wi-Fi Direct' : '蓝牙'} · 保持相机开机`
              : `${flow.ids.length} 张照片已加入「我的图库」`
          }
          onClose={closeFlow}
          dark={flow.phase === 'progress'}
          footer={
            flow.phase === 'progress' ? (
              <button type="button" className="btn btn-cream-outline" style={{ flex: 1 }} disabled>
                <LoaderCircle size={15} className="spin" /> 正在传输 {currentIndex} / {flow.ids.length}…
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ flex: 1 }}
                  onClick={() => {
                    setFlow(null);
                    setLibraryTab('mine');
                  }}
                >
                  查看图库
                </button>
                <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={goColorize}>
                  <Sparkles size={15} /> 去调色 <ArrowUpRight size={14} />
                </button>
              </>
            )
          }
        >
          {flow.phase === 'progress' ? (
            <div className="import-progress">
              <div className="ip-visual">
                <div className="ip-device">
                  {camParts.alpha ? (
                    <>
                      <span className="ip-device-alpha">α</span>
                      {camParts.body}
                    </>
                  ) : (
                    camParts.body
                  )}
                </div>
                <div className="ip-track" aria-hidden="true">
                  <span className="ip-track-dot" />
                  <Smartphone size={18} />
                </div>
                <div className="ip-files-strip">
                  {flow.ids.slice(0, 4).map((id, idx) => (
                    <div key={id} className={`ip-file ${idx < currentIndex - 1 ? 'done' : idx === currentIndex - 1 ? 'active' : ''}`}>
                      <img src={sampleUrl(SAMPLE_BY_ID[id].file)} alt="" draggable={false} />
                      {idx < currentIndex - 1 ? (
                        <span className="ip-file-check">
                          <Check size={10} />
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
              <div className="ip-meta">
                <div className="ip-meta-top">
                  <span className="ip-current">
                    {currentId ? SAMPLE_BY_ID[currentId].fileName : '…'}
                  </span>
                  <span className="ip-percent">{Math.round(flow.progress * 100)}%</span>
                </div>
                <div className="ip-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(flow.progress * 100)}>
                  <span style={{ width: `${Math.max(4, flow.progress * 100)}%` }} />
                </div>
                <div className="ip-sub">
                  <span>
                    正在传输第 {currentIndex} / {flow.ids.length} 张
                  </span>
                  <span className="mono">{flow.ids.length * 1.2 < 2 ? '≈ 2s' : `≈ ${Math.ceil(flow.ids.length * 0.65)}s`}</span>
                </div>
              </div>
              <p className="ip-note">
                演示模式：这是模拟的 Wi-Fi Direct 传输，不会访问真实相机。真机导入需要 Sony 授权 SDK / 系统相册桥接，或先用 Creators&apos; App 将照片存入手机相册，再通过「导入本地照片」进入 Atelier 67。
              </p>
            </div>
          ) : (
            <div className="import-done">
              <div className="id-check">
                <CircleCheck size={34} strokeWidth={1.5} />
              </div>
              <div className="id-title">原片已就位，接下来交给颜色。</div>
              <div className="id-thumbs">
                {flow.ids.slice(0, 5).map((id) => {
                  const s = SAMPLE_BY_ID[id];
                  return (
                    <div key={id} className="id-thumb">
                      <img src={sampleUrl(s.file)} alt={s.title} draggable={false} />
                      <span className="id-thumb-check">
                        <Check size={9} />
                      </span>
                    </div>
                  );
                })}
                {flow.ids.length > 5 ? <div className="id-more">+{flow.ids.length - 5}</div> : null}
              </div>
              <div className="id-summary">
                <div>
                  <span className="mono">IMPORTED</span>
                  <b>{flow.ids.length} 张 JPG</b>
                </div>
                <div>
                  <span className="mono">LOCATION</span>
                  <b>我的图库</b>
                </div>
                <div>
                  <span className="mono">NEXT</span>
                  <b>套用配方</b>
                </div>
              </div>
              <p className="id-note">
                原片保持不动。接下来会以「{SAMPLE_BY_ID[flow.ids[0]]?.title ?? '第一张'}」打开色彩工作室，套用你上次使用的配方；也可以随时切换照片与配方。
              </p>
            </div>
          )}
        </Sheet>
      ) : null}
    </div>
  );
}
