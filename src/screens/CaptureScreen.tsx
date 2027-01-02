import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  CameraOff,
  Check,
  ChevronLeft,
  Eye,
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
import { DEFAULT_ADJUSTMENTS, buildLookLut } from '../engine/color';
import type { Lut3D } from '../engine/cube';
import {
  createLivePreviewController,
  type LivePreviewController,
  type LivePreviewEffects,
  type LivePreviewStats,
} from '../engine/livePreview';
import { canvasToBlob, loadImage, renderPhotoToBlob } from '../engine/render';
import { haptic, saveImageToDevice } from '../native/bridge';
import { useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';
import type { EditSnapshot, PhotoMeta, Recipe } from '../types';

declare global {
  interface Window {
    readonly __atelierLivePreview?: LivePreviewStats;
  }
}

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
const PREVIEW_SEED = 'direct-preview';
const IDLE_PREVIEW_STATS: LivePreviewStats = {
  mode: 'off',
  fps: 0,
  width: 0,
  height: 0,
  renderedFrames: 0,
  reason: 'inactive',
};

const previewLutCache = new Map<string, Lut3D>();

function getRecipePreviewLut(recipe: Recipe): Lut3D {
  let lut = previewLutCache.get(recipe.id);
  if (!lut) {
    lut = buildLookLut(recipe.look, 33);
    previewLutCache.set(recipe.id, lut);
  }
  return lut;
}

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
  const [compareHeld, setCompareHeld] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const [previewStats, setPreviewStats] = useState<LivePreviewStats>(IDLE_PREVIEW_STATS);

  const videoRef = useRef<HTMLVideoElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<LivePreviewController | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const streamGenRef = useRef(0);
  const rawInputRef = useRef<HTMLInputElement>(null);
  const pickInputRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);
  const lookIdRef = useRef(lookId);
  const intensityRef = useRef(intensity);
  const phaseRef = useRef<Phase>('requesting');
  const compareRef = useRef(false);
  const comparePointerRef = useRef<number | null>(null);
  const compareKeyRef = useRef<string | null>(null);
  const previewReadyRef = useRef(false);
  const previewStatsRef = useRef<LivePreviewStats>(IDLE_PREVIEW_STATS);
  const gateRef = useRef<{ baselineFrames: number; awaiting: boolean }>({
    baselineFrames: 0,
    awaiting: false,
  });

  const recipe: Recipe | undefined = lookId === ORIGINAL ? undefined : RECIPE_BY_ID[lookId];
  const lookName = recipe?.name ?? '原片';

  const changePhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const hidePreviewReady = useCallback(() => {
    gateRef.current = { baselineFrames: gateRef.current.baselineFrames, awaiting: false };
    previewReadyRef.current = false;
    if (mountedRef.current) setPreviewReady(false);
  }, []);

  const requireFreshPreview = useCallback(() => {
    const controller = controllerRef.current;
    const baselineFrames = controller ? controller.getStats().renderedFrames : 0;
    gateRef.current = { baselineFrames, awaiting: true };
    previewReadyRef.current = false;
    if (mountedRef.current) setPreviewReady(false);
  }, []);

  const syncGateWithController = useCallback(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    const stats = controller.getStats();
    if (stats.mode === 'off') {
      gateRef.current = { baselineFrames: stats.renderedFrames, awaiting: false };
      previewReadyRef.current = false;
      if (mountedRef.current) setPreviewReady(false);
      return;
    }
    const gate = gateRef.current;
    const eligibleNow =
      phaseRef.current === 'live' && lookIdRef.current !== ORIGINAL && !compareRef.current;
    if (gate.awaiting && eligibleNow && stats.renderedFrames > gate.baselineFrames) {
      gate.awaiting = false;
      previewReadyRef.current = true;
      if (mountedRef.current) setPreviewReady(true);
    }
  }, []);

  const disposePreviewController = useCallback(() => {
    const controller = controllerRef.current;
    controllerRef.current = null;
    comparePointerRef.current = null;
    compareKeyRef.current = null;
    if (compareRef.current) {
      compareRef.current = false;
      if (mountedRef.current) setCompareHeld(false);
    }
    gateRef.current = { baselineFrames: 0, awaiting: false };
    previewReadyRef.current = false;
    if (mountedRef.current) setPreviewReady(false);
    previewStatsRef.current = IDLE_PREVIEW_STATS;
    if (mountedRef.current) setPreviewStats(IDLE_PREVIEW_STATS);
    if (controller) {
      try {
        controller.dispose();
      } catch {
        /* noop */
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      compareRef.current = false;
      comparePointerRef.current = null;
      compareKeyRef.current = null;
      const controller = controllerRef.current;
      controllerRef.current = null;
      if (controller) {
        try {
          controller.dispose();
        } catch {
          /* noop */
        }
      }
      gateRef.current = { baselineFrames: 0, awaiting: false };
      previewReadyRef.current = false;
      previewStatsRef.current = IDLE_PREVIEW_STATS;
    };
  }, []);

  useEffect(() => {
    const readStats = () =>
      controllerRef.current ? controllerRef.current.getStats() : previewStatsRef.current;
    let defined = false;
    try {
      Object.defineProperty(window, '__atelierLivePreview', {
        configurable: true,
        enumerable: false,
        get: readStats,
      });
      defined = true;
    } catch {
      defined = false;
    }
    return () => {
      if (!defined) return;
      try {
        const desc = Object.getOwnPropertyDescriptor(window, '__atelierLivePreview');
        if (desc && desc.get === readStats) {
          Reflect.deleteProperty(window, '__atelierLivePreview');
        }
      } catch {
        /* noop */
      }
    };
  }, []);

  const stopStream = useCallback(() => {
    streamGenRef.current += 1;
    disposePreviewController();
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
  }, [disposePreviewController]);

  // Start / restart the live viewfinder.
  useEffect(() => {
    let cancelled = false;
    const generation = streamGenRef.current + 1;
    streamGenRef.current = generation;
    setCameraError(null);
    changePhase('requesting');
    const start = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        throw new DOMException('unsupported', 'NotSupportedError');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: facing }, width: { ideal: 1600 }, height: { ideal: 1200 } },
      });
      if (cancelled || !mountedRef.current || streamGenRef.current !== generation) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      let ended = false;
      const onTrackEnded = () => {
        ended = true;
        if (
          cancelled ||
          !mountedRef.current ||
          streamGenRef.current !== generation ||
          streamRef.current !== stream
        ) {
          return;
        }
        stopStream();
        if (mountedRef.current) {
          setCameraError('摄像头取景已中断，请重试，或改用系统相机 / 相册。');
          changePhase('error');
        }
      };
      const track = stream.getVideoTracks()[0];
      if (track) track.addEventListener('ended', onTrackEnded, { once: true });
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => undefined);
      }
      if (
        cancelled ||
        !mountedRef.current ||
        streamGenRef.current !== generation ||
        streamRef.current !== stream
      ) {
        if (streamRef.current === stream) {
          stream.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
          try {
            if (videoRef.current) videoRef.current.srcObject = null;
          } catch {
            /* noop */
          }
        }
        return;
      }
      if (ended) return;
      changePhase('live');
    };
    start().catch((e) => {
      if (cancelled || streamGenRef.current !== generation) return;
      stopStream();
      if (mountedRef.current) {
        setCameraError(describeCameraError(e));
        changePhase('error');
      }
    });
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [facing, streamKey, stopStream, changePhase]);

  // Create one live preview controller per active stream; look / intensity changes refresh it in place.
  useEffect(() => {
    if (phase !== 'live') return;
    const video = videoRef.current;
    const canvas = previewCanvasRef.current;
    const stream = streamRef.current;
    if (!video || !canvas || !stream) return;

    comparePointerRef.current = null;
    compareKeyRef.current = null;
    if (compareRef.current) {
      compareRef.current = false;
      if (mountedRef.current) setCompareHeld(false);
    }
    gateRef.current = { baselineFrames: 0, awaiting: true };
    previewReadyRef.current = false;
    if (mountedRef.current) setPreviewReady(false);
    previewStatsRef.current = IDLE_PREVIEW_STATS;
    if (mountedRef.current) setPreviewStats(IDLE_PREVIEW_STATS);

    const controller = createLivePreviewController({
      video,
      target: canvas,
      getEffects: () => {
        const id = lookIdRef.current;
        if (id === ORIGINAL) return null;
        const activeRecipe = RECIPE_BY_ID[id];
        if (!activeRecipe) return null;
        const effects: LivePreviewEffects = {
          lut: getRecipePreviewLut(activeRecipe),
          intensity: intensityRef.current,
          grain: activeRecipe.look.grain ?? 0.28,
          vignette: activeRecipe.look.vignette ?? 0.22,
          seed: PREVIEW_SEED,
        };
        return effects;
      },
      isEnabled: () =>
        phaseRef.current === 'live' && lookIdRef.current !== ORIGINAL && !compareRef.current,
      onStats: (stats) => {
        if (controllerRef.current !== controller) return;
        previewStatsRef.current = stats;
        if (mountedRef.current) setPreviewStats(stats);
        const gate = gateRef.current;
        if (stats.mode === 'off') {
          gate.awaiting = false;
          previewReadyRef.current = false;
          if (mountedRef.current) setPreviewReady(false);
          return;
        }
        const eligibleNow =
          phaseRef.current === 'live' && lookIdRef.current !== ORIGINAL && !compareRef.current;
        if (gate.awaiting && eligibleNow && stats.renderedFrames > gate.baselineFrames) {
          gate.awaiting = false;
          previewReadyRef.current = true;
          if (mountedRef.current) setPreviewReady(true);
        }
      },
    });
    controllerRef.current = controller;
    try {
      controller.start();
    } catch {
      /* controller is defensive; never break the capture screen */
    }
    syncGateWithController();

    return () => {
      if (controllerRef.current !== controller) return;
      controllerRef.current = null;
      try {
        controller.dispose();
      } catch {
        /* noop */
      }
      gateRef.current = { baselineFrames: 0, awaiting: false };
      previewReadyRef.current = false;
      if (mountedRef.current) setPreviewReady(false);
      previewStatsRef.current = IDLE_PREVIEW_STATS;
      if (mountedRef.current) setPreviewStats(IDLE_PREVIEW_STATS);
    };
  }, [phase, streamKey, facing, syncGateWithController]);

  // Compare must never stick across phase changes or when the creative look is cleared.
  useEffect(() => {
    if (phase !== 'live' || lookId === ORIGINAL) {
      if (compareRef.current) {
        compareRef.current = false;
        comparePointerRef.current = null;
        compareKeyRef.current = null;
        if (mountedRef.current) setCompareHeld(false);
      }
      if (phase !== 'live') hidePreviewReady();
    }
  }, [phase, lookId, hidePreviewReady]);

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
    const nextRecipe = id === ORIGINAL ? undefined : RECIPE_BY_ID[id];
    const nextIntensity = id === ORIGINAL ? 1 : nextRecipe?.look.intensity ?? 0.92;
    lookIdRef.current = id;
    intensityRef.current = nextIntensity;
    setLookId(id);
    setIntensity(nextIntensity);
    if (compareRef.current) {
      compareRef.current = false;
      comparePointerRef.current = null;
      compareKeyRef.current = null;
      if (mountedRef.current) setCompareHeld(false);
    }
    const controller = controllerRef.current;
    if (nextRecipe) {
      requireFreshPreview();
      if (controller) {
        controller.refresh();
        syncGateWithController();
      }
    } else {
      gateRef.current = { baselineFrames: gateRef.current.baselineFrames, awaiting: false };
      previewReadyRef.current = false;
      if (mountedRef.current) setPreviewReady(false);
      if (controller) controller.refresh();
    }
  };

  const changeIntensity = (value: number) => {
    intensityRef.current = value;
    setIntensity(value);
    const controller = controllerRef.current;
    if (controller) controller.refresh();
  };

  const beginCompare = useCallback(() => {
    if (compareRef.current) return;
    if (phaseRef.current !== 'live' || lookIdRef.current === ORIGINAL) return;
    compareRef.current = true;
    if (mountedRef.current) setCompareHeld(true);
    gateRef.current = { baselineFrames: gateRef.current.baselineFrames, awaiting: false };
    previewReadyRef.current = false;
    if (mountedRef.current) setPreviewReady(false);
    const controller = controllerRef.current;
    if (controller) controller.refresh();
  }, []);

  const endCompare = useCallback(() => {
    comparePointerRef.current = null;
    compareKeyRef.current = null;
    if (!compareRef.current) return;
    compareRef.current = false;
    if (mountedRef.current) setCompareHeld(false);
    if (phaseRef.current === 'live' && lookIdRef.current !== ORIGINAL) {
      requireFreshPreview();
      const controller = controllerRef.current;
      if (controller) {
        controller.refresh();
        syncGateWithController();
      }
    } else {
      hidePreviewReady();
      controllerRef.current?.refresh();
    }
  }, [requireFreshPreview, syncGateWithController, hidePreviewReady]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) endCompare();
    };
    const onWindowBlur = () => {
      endCompare();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [endCompare]);

  const handleComparePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    comparePointerRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events or unsupported pointer capture */
    }
    beginCompare();
  };

  const handleComparePointerRelease = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (comparePointerRef.current !== null && comparePointerRef.current !== e.pointerId) return;
    comparePointerRef.current = null;
    endCompare();
  };

  const handleCompareLostCapture = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (comparePointerRef.current !== e.pointerId) return;
    comparePointerRef.current = null;
    endCompare();
  };

  const handleCompareKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const isSpace = e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space';
    const isEnter = e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter';
    if (!isSpace && !isEnter) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (compareKeyRef.current) return;
    compareKeyRef.current = isSpace ? 'Space' : 'Enter';
    beginCompare();
  };

  const handleCompareKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const isSpace = e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space';
    const isEnter = e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter';
    if (!isSpace && !isEnter) return;
    e.preventDefault();
    e.stopPropagation();
    if (compareKeyRef.current === null) return;
    compareKeyRef.current = null;
    endCompare();
  };

  const handleCompareBlur = () => {
    comparePointerRef.current = null;
    compareKeyRef.current = null;
    endCompare();
  };

  const processRaw = async (rawBlob: Blob, w: number, h: number, origin: 'camera' | 'album' = 'camera') => {
    setProcessError(null);
    changePhase('capturing');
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
      changePhase('done');
    } catch (e) {
      if (!mountedRef.current) return;
      const message = e instanceof Error ? e.message : '直出失败，请重试';
      setProcessError(message);
      changePhase('error');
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
      changePhase('error');
      return;
    }
    void haptic('medium');
    changePhase('capturing');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('当前设备不支持拍照渲染');
      if (facing === 'user') {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const rawBlob = await canvasToBlob(canvas, 'image/jpeg', 0.95);
      stopStream();
      await processRaw(rawBlob, canvas.width, canvas.height);
    } catch (e) {
      stopStream();
      setProcessError(e instanceof Error ? e.message : '拍照失败，请重试');
      changePhase('error');
    }
  };

  const handleFallbackFile = async (file: File | undefined | null, origin: 'camera' | 'album') => {
    if (!file) return;
    if (rawInputRef.current) rawInputRef.current.value = '';
    if (pickInputRef.current) pickInputRef.current.value = '';
    void haptic('light');
    changePhase('capturing');
    try {
      const blob = file;
      let dims = await blobSize(blob);
      if (!dims.w || !dims.h) dims = { w: 1600, h: 1200 };
      stopStream();
      await processRaw(blob, dims.w, dims.h, origin);
    } catch (e) {
      setProcessError(e instanceof Error ? e.message : '读取照片失败，请换一张');
      changePhase('error');
    }
  };

  const retake = () => {
    void haptic('light');
    setResult(null);
    setProcessError(null);
    setCameraError(null);
    changePhase('requesting');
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

  const showPreview =
    phase === 'live' &&
    Boolean(recipe) &&
    !compareHeld &&
    previewReady &&
    previewStats.mode !== 'off';

  let previewStatusKind:
    | 'original'
    | 'compare'
    | 'unavailable'
    | 'cpu'
    | 'graded'
    | 'preparing' = 'original';
  let previewStatusText = '';
  if (lookId === ORIGINAL) {
    previewStatusKind = 'original';
    previewStatusText = '原片取景 · 未套用外观';
  } else if (compareHeld) {
    previewStatusKind = 'compare';
    previewStatusText = `对比原片 · 松开恢复${recipe ? `「${recipe.name}」` : '外观'}`;
  } else if (previewStats.mode === 'off') {
    if (controllerRef.current) {
      previewStatusKind = 'unavailable';
      previewStatusText = '实时预览不可用 · 显示原片取景';
    } else {
      previewStatusKind = 'preparing';
      previewStatusText = '正在准备实时预览…';
    }
  } else if (previewStats.mode === 'cpu') {
    previewStatusKind = 'cpu';
    previewStatusText = `CPU 兼容预览 · ${recipe?.name ?? ''} · 强度 ${Math.round(intensity * 100)}%`;
  } else {
    previewStatusKind = 'graded';
    previewStatusText = `实时预览 · ${recipe?.name ?? ''} · 强度 ${Math.round(intensity * 100)}%`;
  }

  return (
    <div
      className={`cap-root ${result ? 'is-result' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="直出相机"
      data-preview-mode={previewStats.mode}
      data-preview-fps={String(previewStats.fps)}
      data-preview-size={`${previewStats.width}x${previewStats.height}`}
      data-preview-frames={String(previewStats.renderedFrames)}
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
          <canvas
            ref={previewCanvasRef}
            className={`cap-preview ${facing === 'user' ? 'is-mirror' : ''} ${showPreview ? '' : 'is-hidden'}`}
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

          {phase === 'live' ? (
            <div
              className={`cap-preview-status is-${previewStatusKind}`}
              data-live-status={previewStatusKind}
            >
              {previewStatusText}
            </div>
          ) : null}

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
            <div className="cap-bottom-wrap">
              {phase === 'live' && recipe ? (
                <div className="cap-compare-row">
                  <button
                    type="button"
                    className={`cap-compare-btn ${compareHeld ? 'is-held' : ''}`}
                    aria-label="按住对比原片"
                    aria-pressed={compareHeld}
                    onPointerDown={handleComparePointerDown}
                    onPointerUp={handleComparePointerRelease}
                    onPointerCancel={handleComparePointerRelease}
                    onLostPointerCapture={handleCompareLostCapture}
                    onKeyDown={handleCompareKeyDown}
                    onKeyUp={handleCompareKeyUp}
                    onBlur={handleCompareBlur}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <Eye size={14} strokeWidth={1.8} aria-hidden="true" />
                    按住对比原片
                  </button>
                </div>
              ) : null}
              <div className="cap-bottom">
                <div className="cap-look-head">
                  <div>
                    <b>{recipe ? recipe.name : '原片直出'}</b>
                    <span>{recipe ? `${recipe.en} · 强度 ${Math.round(intensity * 100)}%` : '不套用创意外观，只套用手机相机画面'}</span>
                  </div>
                  <span className="cap-look-hint">
                    <Sparkles size={12} /> 低分辨率实时预览 · 快门烘焙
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
                      onChange={(e) => changeIntensity(Number(e.target.value))}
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
                  <Info size={11} /> 取景为手机摄像头实时预览：按所选外观在低分辨率下做 LUT 近似（颗粒 / 暗角为近似效果，非成片画质）；按下快门后以全分辨率烘焙同一外观与强度（真实 33³ LUT + 颗粒 + 暗角）。不是 Sony 相机取景，也不写入相机。成片元数据标注「手机相机」，不写 EXIF / GPS。
                </p>
              </div>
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
