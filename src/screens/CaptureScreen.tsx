import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  CameraOff,
  Check,
  ChevronLeft,
  Frame as FrameIcon,
  ImagePlus,
  Info,
  LoaderCircle,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  SwitchCamera,
} from 'lucide-react';
import { FEATURED_RECIPE, RECIPE_BY_ID, RECIPES } from '../data/recipes';
import { DEFAULT_ADJUSTMENTS } from '../engine/color';
import { canvasToBlob, loadImage, renderPhotoToBlob } from '../engine/render';
import { haptic, saveImageToDevice } from '../native/bridge';
import { useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';
import type { EditSnapshot, PhotoMeta, Recipe } from '../types';

type Phase = 'requesting' | 'live' | 'capturing' | 'done' | 'error';

interface CaptureResult {
  rawId: string;
  editId?: string;
  edited: boolean;
  /** true when the source frame came from the album fallback, not the camera */
  fromAlbum: boolean;
  previewUrl: string;
  fileName: string;
  title: string;
  lookName: string;
  width: number;
  height: number;
  deliveryMsg: string;
  snapshot?: EditSnapshot;
}

const ORIGINAL = 'original';

async function blobSize(blob: Blob): Promise<{ w: number; h: number }> {
  try {
    const bmp = await createImageBitmap(blob);
    const size = { w: bmp.width, h: bmp.height };
    bmp.close();
    return size;
  } catch {
    const url = URL.createObjectURL(blob);
    try {
      const img = await loadImage(url);
      return { w: img.naturalWidth || 1, h: img.naturalHeight || 1 };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function describeCameraError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : e instanceof Error ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return '相机权限未开启，或当前环境不允许网页取景。你可以用「系统相机拍」或「从相册选一张」，也可以在系统设置里允许 Atelier 67 使用相机。';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return '没有找到可用的摄像头。请用「系统相机拍」或「从相册选一张」。';
  }
  if (name === 'NotReadableError') {
    return '摄像头正被其他 App 占用，或系统拒绝了访问。关掉占用相机的 App 后重试，或改用「系统相机拍」。';
  }
  return '无法启动实时取景（需要相机权限与可用的摄像头）。可以改用「系统相机拍」或「从相册选一张」。';
}

export function CaptureScreen() {
  const lastRecipeId = useAppStore((s) => s.lastRecipeId);
  const touchLastRecipe = useAppStore((s) => s.touchLastRecipe);
  const addCapturePhoto = useAppStore((s) => s.addCapturePhoto);
  const addEditFromExport = useAppStore((s) => s.addEditFromExport);
  const closeCapture = useUiStore((s) => s.closeCapture);
  const openFrame = useUiStore((s) => s.openFrame);
  const openEditor = useUiStore((s) => s.openEditor);
  const pushToast = useUiStore((s) => s.pushToast);

  const initialLook = RECIPE_BY_ID[lastRecipeId] ?? FEATURED_RECIPE;
  const [lookId, setLookId] = useState<string>(initialLook.id);
  const [intensity, setIntensity] = useState<number>(initialLook.look.intensity ?? 0.92);
  const [phase, setPhase] = useState<Phase>('requesting');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [streamKey, setStreamKey] = useState(0);
  const [result, setResult] = useState<CaptureResult | null>(null);
  const [processError, setProcessError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rawInputRef = useRef<HTMLInputElement>(null);
  const pickInputRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);

  const recipe: Recipe | undefined = lookId === ORIGINAL ? undefined : RECIPE_BY_ID[lookId];
  const lookName = recipe?.name ?? '原片';

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch {
        /* noop */
      }
    }
  }, []);

  // Start / restart the live viewfinder.
  useEffect(() => {
    let cancelled = false;
    setCameraError(null);
    setPhase('requesting');
    const start = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        throw new DOMException('unsupported', 'NotSupportedError');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: facing }, width: { ideal: 1600 }, height: { ideal: 1200 } },
      });
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      if (!cancelled) setPhase('live');
    };
    start().catch((e) => {
      if (cancelled) return;
      stopStream();
      setCameraError(describeCameraError(e));
      setPhase('error');
    });
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [facing, streamKey, stopStream]);

  // Esc closes (unless a photo is being processed).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (phase === 'capturing') return;
      closeCapture();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, closeCapture]);

  const selectLook = (id: string) => {
    void haptic('light');
    setLookId(id);
    if (id !== ORIGINAL) {
      const r = RECIPE_BY_ID[id];
      if (r) setIntensity(r.look.intensity ?? 0.92);
    } else {
      setIntensity(1);
    }
  };

  const processRaw = async (rawBlob: Blob, w: number, h: number, origin: 'camera' | 'album' = 'camera') => {
    setProcessError(null);
    setPhase('capturing');
    const fromAlbum = origin === 'album';
    const rawUrl = URL.createObjectURL(rawBlob);
    const now = new Date();
    const stamp = Date.now();
    const timeLabel = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    const meta: PhotoMeta = {
      camera: fromAlbum ? '手机相册' : '手机相机',
      lens: fromAlbum ? '来自相册' : '内置摄像头',
      focal: '',
      aperture: '',
      shutter: '',
      iso: 0,
      date: now.toISOString(),
      location: '',
    };
    try {
      const rawItem = await addCapturePhoto({
        blob: rawBlob,
        width: w,
        height: h,
        meta,
        title: `${fromAlbum ? '相册原片' : '直拍原片'} · ${timeLabel}`,
        fileName: `Atelier67_Direct_raw_${stamp}.jpg`,
      });

      let bakedBlob: Blob = rawBlob;
      let editId: string | undefined;
      let snapshot: EditSnapshot | undefined;
      let title = '直出原片';
      let fileName = `Atelier67_Direct_RAW_${stamp}.jpg`;
      let outW = w;
      let outH = h;
      let previewUrl = useAppStore.getState().blobUrls[rawItem.previewKey ?? ''] ?? '';

      if (recipe) {
        const grain = recipe.look.grain ?? 0.28;
        const vignette = recipe.look.vignette ?? 0.22;
        bakedBlob = await renderPhotoToBlob({
          src: rawUrl,
          look: recipe.look,
          intensity,
          grain,
          vignette,
          seed: `direct:${recipe.id}:${stamp}`,
          maxWidth: 2048,
          quality: 0.92,
        });
        const dims = await blobSize(bakedBlob);
        outW = dims.w;
        outH = dims.h;
        snapshot = {
          label: recipe.name,
          recipeId: recipe.id,
          look: { ...recipe.look },
          grain,
          vignette,
          intensity,
          adjustments: { ...DEFAULT_ADJUSTMENTS },
          direct: true,
        };
        title = `直出 · ${recipe.name}`;
        fileName = `Atelier67_Direct_${recipe.en.replace(/[^a-zA-Z0-9]+/g, '')}_${stamp}.jpg`;
        const edit = await addEditFromExport({
          sourceRef: { kind: 'library', itemId: rawItem.id },
          edit: snapshot,
          previewBlob: bakedBlob,
          width: outW,
          height: outH,
          fileName,
          title,
          meta,
        });
        editId = edit.id;
        previewUrl = useAppStore.getState().blobUrls[edit.previewKey ?? ''] ?? previewUrl;
        touchLastRecipe(recipe.id);
      }

      let deliveryMsg = '已存入我的图库';
      try {
        const delivery = await saveImageToDevice(bakedBlob, fileName, title);
        deliveryMsg =
          delivery.mode === 'album'
            ? '已保存到相册 · Atelier 67'
            : delivery.mode === 'download'
              ? '已下载直出照片'
              : delivery.message;
      } catch {
        deliveryMsg = '已存入我的图库；保存相册失败，可在作品页再次保存';
        pushToast('保存到相册失败，已存入我的图库', 'error');
      }

      if (!mountedRef.current) return;
      void haptic('heavy');
      setResult({
        rawId: rawItem.id,
        editId,
        edited: Boolean(recipe),
        fromAlbum,
        previewUrl,
        fileName,
        title,
        lookName,
        width: outW,
        height: outH,
        deliveryMsg,
        snapshot,
      });
      setPhase('done');
    } catch (e) {
      if (!mountedRef.current) return;
      const message = e instanceof Error ? e.message : '直出失败，请重试';
      setProcessError(message);
      setPhase('error');
      pushToast(message, 'error');
    } finally {
      URL.revokeObjectURL(rawUrl);
    }
  };

  const capture = async () => {
    if (phase !== 'live') return;
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('取景画面尚未准备好，请稍候再拍。');
      setPhase('error');
      return;
    }
    void haptic('medium');
    setPhase('capturing');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('当前设备不支持拍照渲染');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const rawBlob = await canvasToBlob(canvas, 'image/jpeg', 0.95);
      stopStream();
      await processRaw(rawBlob, canvas.width, canvas.height);
    } catch (e) {
      stopStream();
      setProcessError(e instanceof Error ? e.message : '拍照失败，请重试');
      setPhase('error');
    }
  };

  const handleFallbackFile = async (file: File | undefined | null, origin: 'camera' | 'album') => {
    if (!file) return;
    if (rawInputRef.current) rawInputRef.current.value = '';
    if (pickInputRef.current) pickInputRef.current.value = '';
    void haptic('light');
    setPhase('capturing');
    try {
      const blob = file;
      let dims = await blobSize(blob);
      if (!dims.w || !dims.h) dims = { w: 1600, h: 1200 };
      stopStream();
      await processRaw(blob, dims.w, dims.h, origin);
    } catch (e) {
      setProcessError(e instanceof Error ? e.message : '读取照片失败，请换一张');
      setPhase('error');
    }
  };

  const retake = () => {
    void haptic('light');
    setResult(null);
    setProcessError(null);
    setCameraError(null);
    setPhase('requesting');
    setStreamKey((k) => k + 1);
  };

  const finishToFrame = () => {
    if (!result) return;
    void haptic('medium');
    const id = result.editId ?? result.rawId;
    closeCapture();
    openFrame({ itemId: id });
  };

  const finishToEdit = () => {
    if (!result) return;
    void haptic('light');
    closeCapture();
    if (result.edited && result.snapshot) {
      openEditor({ sourceRef: { kind: 'library', itemId: result.rawId }, snapshot: result.snapshot });
    } else {
      openEditor({ sourceRef: { kind: 'library', itemId: result.rawId }, recipeId: lastRecipeId });
    }
  };

  return (
    <div
      className={`cap-root ${result ? 'is-result' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="直出相机"
    >
      {!result ? (
        <>
          <video
            ref={videoRef}
            className={`cap-video ${facing === 'user' ? 'is-mirror' : ''}`}
            playsInline
            muted
            autoPlay
            aria-hidden="true"
          />
          <div className="cap-shade" aria-hidden="true" />

          <header className="cap-top">
            <button type="button" className="cap-top-btn" onClick={closeCapture} aria-label="关闭直出相机">
              <ChevronLeft size={22} strokeWidth={1.8} />
            </button>
            <div className="cap-top-title">
              <b>直出相机</b>
              <span className="mono">DIRECT · {lookName}</span>
            </div>
            <div className="cap-top-actions">
              {phase === 'live' ? (
                <button
                  type="button"
                  className="cap-top-btn"
                  onClick={() => {
                    void haptic('light');
                    stopStream();
                    setFacing((f) => (f === 'environment' ? 'user' : 'environment'));
                  }}
                  aria-label="切换前后摄像头"
                >
                  <SwitchCamera size={19} strokeWidth={1.7} />
                </button>
              ) : (
                <span style={{ width: 40 }} />
              )}
            </div>
          </header>

          <div className="cap-live-meta">
            <span className="pill pill-cream-outline pill-mono">
              <span className="cap-dot" /> 手机摄像头 · 非 Sony 相机取景
            </span>
          </div>

          {phase === 'requesting' ? (
            <div className="cap-center" role="status">
              <LoaderCircle size={24} className="spin" />
              <p>正在打开取景…</p>
            </div>
          ) : null}

          {phase === 'error' ? (
            <div className="cap-center">
              <div className="cap-error-card">
                <span className="cap-error-icon">
                  <CameraOff size={24} strokeWidth={1.6} />
                </span>
                <h2>{processError ? '这次直出没有完成' : '实时取景不可用'}</h2>
                <p>{processError ?? cameraError ?? '无法打开相机。'}</p>
                <div className="cap-fallback-actions">
                  <button type="button" className="btn btn-cream btn-sm" onClick={() => rawInputRef.current?.click()}>
                    <Camera size={15} /> 用系统相机拍
                  </button>
                  <button type="button" className="btn btn-cream-outline btn-sm" onClick={() => pickInputRef.current?.click()}>
                    <ImagePlus size={15} /> 从相册选一张
                  </button>
                </div>
                <div className="cap-fallback-links">
                  {!processError ? (
                    <button type="button" className="cap-text-btn" onClick={() => setStreamKey((k) => k + 1)}>
                      <RefreshCw size={12} /> 重试实时取景
                    </button>
                  ) : null}
                  <button type="button" className="cap-text-btn" onClick={closeCapture}>
                    返回
                  </button>
                </div>
                <p className="cap-error-tip">
                  说明：App 优先使用实时取景；若系统 / WebView 不允许，会退回系统相机或相册。仍会按所选创意外观直出。
                </p>
              </div>
            </div>
          ) : null}

          {phase === 'capturing' ? (
            <div className="cap-center cap-processing" role="status">
              <LoaderCircle size={26} className="spin" />
              <p>{recipe ? `正在按「${recipe.name}」直出…` : '正在保存直拍原片…'}</p>
            </div>
          ) : null}

          {phase === 'live' || phase === 'requesting' ? (
            <div className="cap-bottom">
              <div className="cap-look-head">
                <div>
                  <b>{recipe ? recipe.name : '原片直出'}</b>
                  <span>{recipe ? `${recipe.en} · 强度 ${Math.round(intensity * 100)}%` : '不套用创意外观，只套用手机相机画面'}</span>
                </div>
                <span className="cap-look-hint">
                  <Sparkles size={12} /> 快门后直出
                </span>
              </div>

              <div className="cap-looks hide-scrollbar" role="group" aria-label="选择直出创意外观">
                <button
                  type="button"
                  className={`cap-look ${lookId === ORIGINAL ? 'is-active' : ''}`}
                  onClick={() => selectLook(ORIGINAL)}
                  aria-pressed={lookId === ORIGINAL}
                  aria-label="原片直出"
                >
                  <span className="cap-look-thumb cap-look-original">
                    <Camera size={18} strokeWidth={1.6} />
                  </span>
                  <span>原片</span>
                </button>
                {RECIPES.map((r) => {
                  const active = r.id === lookId;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className={`cap-look ${active ? 'is-active' : ''}`}
                      onClick={() => selectLook(r.id)}
                      aria-pressed={active}
                      aria-label={`直出外观：${r.name}`}
                    >
                      <span className="cap-look-thumb">
                        <img src={`/hero/thumbs/${r.id}.jpg`} alt="" loading="lazy" draggable={false} />
                        {active ? (
                          <span className="cap-look-check">
                            <Check size={11} strokeWidth={2.6} />
                          </span>
                        ) : null}
                      </span>
                      <span>{r.name}</span>
                    </button>
                  );
                })}
              </div>

              {recipe ? (
                <label className="cap-intensity">
                  <span>
                    <SlidersHorizontal size={12} /> 强度
                  </span>
                  <input
                    type="range"
                    min={0.4}
                    max={1}
                    step={0.02}
                    value={intensity}
                    onChange={(e) => setIntensity(Number(e.target.value))}
                    aria-label="直出外观强度"
                  />
                  <b className="mono">{Math.round(intensity * 100)}</b>
                </label>
              ) : null}

              <div className="cap-controls">
                <button type="button" className="cap-side" onClick={() => pickInputRef.current?.click()} aria-label="从相册选一张">
                  <ImagePlus size={19} strokeWidth={1.7} />
                  <span>相册</span>
                </button>
                <button
                  type="button"
                  className="cap-shutter"
                  onClick={() => void capture()}
                  disabled={phase !== 'live'}
                  aria-label="拍照并直出"
                >
                  <span className="cap-shutter-inner" />
                </button>
                <button type="button" className="cap-side" onClick={() => rawInputRef.current?.click()} aria-label="用系统相机拍">
                  <Camera size={19} strokeWidth={1.7} />
                  <span>系统相机</span>
                </button>
              </div>
              <p className="cap-legal">
                <Info size={11} /> 取景是手机摄像头的原片画面；按下快门后按所选创意外观直出（真实 33³ LUT + 颗粒 + 暗角），不是 Sony 相机取景，也不写入相机。成片元数据标注「手机相机」，不写 EXIF / GPS。
              </p>
            </div>
          ) : null}

          <input
            ref={rawInputRef}
            className="cap-file"
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="用系统相机拍"
            onChange={(e) => void handleFallbackFile(e.target.files?.[0], 'camera')}
          />
          <input
            ref={pickInputRef}
            className="cap-file"
            type="file"
            accept="image/*"
            aria-label="从相册选一张"
            onChange={(e) => void handleFallbackFile(e.target.files?.[0], 'album')}
          />
        </>
      ) : null}

      {result ? (
        <div className="cap-result">
          <header className="cap-result-top">
            <button type="button" className="cap-top-btn is-dark" onClick={closeCapture} aria-label="关闭">
              <ChevronLeft size={22} strokeWidth={1.8} />
            </button>
            <div className="cap-top-title is-dark">
              <b>{result.edited ? `已直出 · ${result.lookName}` : '已直出原片'}</b>
              <span className="mono">DIRECT RESULT</span>
            </div>
            <span style={{ width: 40 }} />
          </header>

          <div className="cap-result-scroll hide-scrollbar">
            <div className="cap-result-img-wrap">
              <img src={result.previewUrl} alt={result.title} draggable={false} />
              <span className="pill pill-cream-outline pill-mono cap-result-badge">
                <Check size={10} /> {result.edited ? '创意外观已烘焙' : '原片'}
              </span>
            </div>

            <div className="cap-result-info">
              <div className="cap-result-kicker mono">{result.fileName}</div>
              <h2>{result.title}</h2>
              <p className="cap-result-sub">
                {result.edited
                  ? `${result.fromAlbum ? '手机相册' : '手机摄像头'} · 已套用「${result.lookName}」（${Math.round((result.snapshot?.intensity ?? intensity) * 100)}%）· ${result.width}×${result.height}`
                  : `${result.fromAlbum ? '手机相册' : '手机摄像头'} · 未套用创意外观 · ${result.width}×${result.height}`}
              </p>
              <div className="cap-result-delivery">
                <Check size={13} /> {result.deliveryMsg}
              </div>
              <p className="cap-result-note">
                <Info size={12} /> 已存入「我的图库」：原片保留为「{result.fromAlbum ? '相册原片' : '直拍原片'}」，直出成片可作为作品继续调整或加边框。原片不动；成片不写 EXIF / GPS。
              </p>
            </div>

            <div className="cap-result-actions">
              <button type="button" className="btn btn-cream cap-cta-primary" onClick={finishToFrame}>
                <FrameIcon size={16} /> 给这张直出加边框
              </button>
              <div className="cap-result-secondary">
                <button type="button" className="btn btn-cream-outline" onClick={retake}>
                  <RefreshCw size={14} /> 再拍一张
                </button>
                <button type="button" className="btn btn-cream-outline" onClick={finishToEdit}>
                  <ArrowUpRight size={14} /> 继续调整
                </button>
              </div>
              <button type="button" className="cap-result-done" onClick={closeCapture}>
                完成 · 返回
              </button>
            </div>
          </div>
        </div>
      ) : null}

    </div>
  );
}
