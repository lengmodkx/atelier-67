import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  CameraOff,
  Check,
  ChevronLeft,
  Download,
  Eye,
  Frame as FrameIcon,
  ImagePlus,
  Info,
  LoaderCircle,
  Pause,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  SwitchCamera,
  Video,
} from 'lucide-react';
import {
  applyCaptureParams,
  didHardwareParamsChange,
  extractCaptureExif,
  loadCaptureParams,
  mergeHardwareParams,
  probeCaptureCapabilities,
  readCaptureSettings,
  resetCaptureParams,
  resolveOrientedAspectRatio,
  sanitizeCaptureParams,
  saveCaptureParams,
  turnOffTorchBeforeStop,
  type CaptureCapabilities,
  type CaptureParams,
  type CaptureReadback,
  type CaptureSettingsRecord,
} from '../camera/params';
import { buildGoldenSpiralGeometry } from '../camera/guides';
import { createShutterSoundController, type ShutterSoundController } from '../camera/shutterSound';
import { requestSpiritLevelPermission, useSpiritLevel } from '../camera/useSpiritLevel';
import { FEATURED_RECIPE, RECIPE_BY_ID, RECIPES } from '../data/recipes';
import { DEFAULT_ADJUSTMENTS, buildLookLut, hasSpatialTexture } from '../engine/color';
import type { Lut3D } from '../engine/cube';
import {
  createLivePreviewController,
  type LivePreviewController,
  type LivePreviewEffects,
  type LivePreviewStats,
} from '../engine/livePreview';
import {
  startMotionRecording,
  type MotionRecorderDebug,
  type MotionRecorderResult,
  type MotionRecorderSession,
} from '../engine/motionRecorder';
import { canvasToBlob, loadImage, renderPhotoToBlob } from '../engine/render';
import { haptic, saveImageToDevice, saveVideoToDevice } from '../native/bridge';
import { idbGet } from '../store/idb';
import { useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';
import type { EditSnapshot, MotionClipMeta, PhotoMeta, Recipe } from '../types';
import { CaptureParamsSheet } from './sheets/CaptureParamsSheet';

declare global {
  interface Window {
    readonly __atelierLivePreview?: LivePreviewStats;
    readonly __atelierCameraParams?: {
      capabilities: CaptureCapabilities | null;
      params: CaptureParams;
      readback: CaptureReadback;
      lastError: string | null;
    };
    readonly __atelierMotionDebug?: MotionRecorderDebug;
  }
}

type Phase = 'requesting' | 'live' | 'capturing' | 'done' | 'error';
type RawOrigin = 'camera' | 'album';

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
  motion?: MotionClipMeta;
  motionUrl?: string;
  motionNotice?: string;
  developReveal: boolean;
}

interface CaptureSnapshot {
  recipe: Recipe | undefined;
  lookId: string;
  lookName: string;
  intensity: number;
  params: CaptureParams;
  facing: 'environment' | 'user';
  stream: MediaStream | null;
  track: MediaStreamTrack | null;
  generation: number;
  token: number;
  capabilities: CaptureCapabilities | null;
  captureSettings: CaptureSettingsRecord;
  motionEnabled: boolean;
}

interface ProcessContext {
  recipe: Recipe | undefined;
  intensity: number;
  lookName: string;
  metaExif: Partial<PhotoMeta>;
  metaSource: 'device-exif' | 'capture-fallback' | 'album-fallback';
  captureSettings: CaptureSettingsRecord;
  token?: number;
  motionClip?: MotionRecorderResult | null;
  motionRequested?: boolean;
  developReveal: boolean;
}

interface DecodedSource {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

interface PhotoCapabilitiesMini {
  fillLightMode?: unknown;
  imageWidth?: unknown;
  imageHeight?: unknown;
}

interface ImageCaptureMini {
  getPhotoCapabilities?: () => Promise<PhotoCapabilitiesMini>;
  takePhoto?: (options?: Record<string, unknown>) => Promise<Blob>;
}

type ImageCaptureCtor = new (track: MediaStreamTrack) => ImageCaptureMini;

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
const EMPTY_CAPTURE_READBACK: CaptureReadback = {
  exposureCompensation: null,
  iso: null,
  exposureTime: null,
  colorTemperature: null,
  focusDistance: null,
  exposureMode: null,
  whiteBalanceMode: null,
  focusMode: null,
  torch: null,
};
const IDLE_MOTION_DEBUG: MotionRecorderDebug = {
  mime: null,
  width: 0,
  height: 0,
  dimensions: { width: 0, height: 0 },
  durationMs: 0,
  renderedFrames: 0,
  rendererMode: 'off',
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

function toSettingsRecord(params: CaptureParams, readback: CaptureReadback): CaptureSettingsRecord {
  return {
    aspect: params.aspect,
    timer: params.timer,
    stillQuality: params.stillQuality,
    ev: params.exposureCompensation,
    iso: params.iso,
    shutter: params.exposureTime,
    wb: params.colorTemperature,
    focus: params.focusDistance,
    torch: readback.torch !== null ? readback.torch : params.torch,
    fillLight: params.fillLightMode,
  };
}

async function decodeBlobToSource(blob: Blob): Promise<DecodedSource> {
  try {
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch {
      bitmap = await createImageBitmap(blob);
    }
    const width = bitmap.width || 1;
    const height = bitmap.height || 1;
    return {
      source: bitmap,
      width,
      height,
      close: () => {
        try {
          bitmap.close();
        } catch {
          /* noop */
        }
      },
    };
  } catch {
    const url = URL.createObjectURL(blob);
    try {
      const img = await loadImage(url);
      return {
        source: img,
        width: img.naturalWidth || img.width || 1,
        height: img.naturalHeight || img.height || 1,
        close: () => {
          try {
            URL.revokeObjectURL(url);
          } catch {
            /* noop */
          }
        },
      };
    } catch (err) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* noop */
      }
      throw err;
    }
  }
}

async function prepareRawCapture(opts: {
  source: CanvasImageSource;
  srcW: number;
  srcH: number;
  aspect: CaptureParams['aspect'];
  facing: 'environment' | 'user';
  originalBlob?: Blob;
  preserveOriginal: boolean;
  maxEdge?: number;
}): Promise<{ blob: Blob; width: number; height: number }> {
  const srcW = Math.max(1, Math.round(opts.srcW));
  const srcH = Math.max(1, Math.round(opts.srcH));
  if (opts.preserveOriginal && opts.originalBlob) {
    return { blob: opts.originalBlob, width: srcW, height: srcH };
  }
  const targetRatio = resolveOrientedAspectRatio(opts.aspect, srcW, srcH);
  let cropW = srcW;
  let cropH = srcH;
  const ratio = srcW / srcH;
  if (ratio > targetRatio + 1e-6) {
    cropW = Math.max(1, Math.round(srcH * targetRatio));
    cropH = srcH;
  } else if (ratio < targetRatio - 1e-6) {
    cropH = Math.max(1, Math.round(srcW / targetRatio));
    cropW = srcW;
  }
  cropW = Math.min(srcW, Math.max(1, cropW));
  cropH = Math.min(srcH, Math.max(1, cropH));
  const sx = Math.max(0, Math.floor((srcW - cropW) / 2));
  const sy = Math.max(0, Math.floor((srcH - cropH) / 2));
  let outW = cropW;
  let outH = cropH;
  if (opts.maxEdge && opts.maxEdge > 0 && Math.max(cropW, cropH) > opts.maxEdge) {
    const scale = opts.maxEdge / Math.max(cropW, cropH);
    outW = Math.max(1, Math.round(cropW * scale));
    outH = Math.max(1, Math.round(cropH * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('当前设备不支持拍照渲染');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (opts.facing === 'user') {
      ctx.translate(outW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(opts.source, sx, sy, cropW, cropH, 0, 0, outW, outH);
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.95);
    return { blob, width: outW, height: outH };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function reencodeMetadataFree(
  blob: Blob,
  maxEdge = 2048,
  quality = 0.92,
): Promise<{ blob: Blob; width: number; height: number }> {
  const decoded = await decodeBlobToSource(blob);
  try {
    const scale = Math.min(1, maxEdge / Math.max(decoded.width, decoded.height));
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('当前设备不支持拍照渲染');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(decoded.source, 0, 0, decoded.width, decoded.height, 0, 0, width, height);
      const out = await canvasToBlob(canvas, 'image/jpeg', quality);
      return { blob: out, width, height };
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    decoded.close();
  }
}

function getImageCaptureCtor(): ImageCaptureCtor | null {
  const g = globalThis as unknown as { ImageCapture?: unknown };
  return typeof g.ImageCapture === 'function' ? (g.ImageCapture as ImageCaptureCtor) : null;
}

function timeoutValue<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise<T | null>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(null);
    }, ms);
    Promise.resolve(promise).then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

function maxDimension(value: unknown): number | null {
  if (!value || typeof value !== 'object') return null;
  const max = (value as { max?: unknown }).max;
  if (typeof max !== 'number' || !Number.isFinite(max) || max <= 0) return null;
  return Math.round(max);
}

function fillModeList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  if (typeof value === 'string') return [value];
  return [];
}

async function takeHighQualityStill(
  track: MediaStreamTrack,
  capabilities: CaptureCapabilities | null,
  fillLightMode: CaptureParams['fillLightMode'],
): Promise<Blob | null> {
  const Ctor = getImageCaptureCtor();
  if (!Ctor) return null;
  let imageCapture: ImageCaptureMini;
  try {
    imageCapture = new Ctor(track);
  } catch {
    return null;
  }
  if (typeof imageCapture.takePhoto !== 'function') return null;

  let photoCaps: PhotoCapabilitiesMini | null = null;
  if (typeof imageCapture.getPhotoCapabilities === 'function') {
    try {
      photoCaps = await timeoutValue(imageCapture.getPhotoCapabilities(), 1200);
    } catch {
      photoCaps = null;
    }
  }

  const options: Record<string, unknown> = {};
  const widthMax = maxDimension(photoCaps?.imageWidth) ?? maxDimension(capabilities?.imageWidth);
  const heightMax = maxDimension(photoCaps?.imageHeight) ?? maxDimension(capabilities?.imageHeight);
  if (widthMax !== null) options.imageWidth = widthMax;
  if (heightMax !== null) options.imageHeight = heightMax;

  const supportedFills = fillModeList(photoCaps?.fillLightMode);
  const availableFills =
    supportedFills.length > 0 ? supportedFills : capabilities?.fillLightMode ?? [];
  if (availableFills.includes(fillLightMode)) {
    options.fillLightMode = fillLightMode;
  }

  let photoPromise: Promise<Blob | null>;
  try {
    photoPromise = Promise.resolve(imageCapture.takePhoto(options)).then(
      (blob) => (blob instanceof Blob ? blob : null),
      () => null,
    );
  } catch {
    return null;
  }
  return await timeoutValue(photoPromise, 6000);
}

export function CaptureScreen() {
  const lastRecipeId = useAppStore((s) => s.lastRecipeId);
  const touchLastRecipe = useAppStore((s) => s.touchLastRecipe);
  const addCapturePhoto = useAppStore((s) => s.addCapturePhoto);
  const addEditFromExport = useAppStore((s) => s.addEditFromExport);
  const ensureMotionUrl = useAppStore((s) => s.ensureMotionUrl);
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
  const [motionEnabled, setMotionEnabled] = useState(false);
  const [motionRecording, setMotionRecording] = useState(false);
  const [motionElapsed, setMotionElapsed] = useState(0);
  const [resultVideoPlaying, setResultVideoPlaying] = useState(false);
  const [motionSaving, setMotionSaving] = useState(false);

  const [params, setParamsState] = useState<CaptureParams>(() => loadCaptureParams());
  const [capabilities, setCapabilitiesState] = useState<CaptureCapabilities | null>(null);
  const [readback, setReadbackState] = useState<CaptureReadback>(EMPTY_CAPTURE_READBACK);
  const [lastError, setLastErrorState] = useState<string | null>(null);
  const [paramsOpen, setParamsOpenState] = useState(false);
  const [paramsNotice, setParamsNoticeState] = useState<string | null>(null);
  const [countdown, setCountdownState] = useState<number | null>(null);
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [rootSize, setRootSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  const videoRef = useRef<HTMLVideoElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<LivePreviewController | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const streamGenRef = useRef(0);
  const rawInputRef = useRef<HTMLInputElement>(null);
  const pickInputRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);
  const lookIdRef = useRef(lookId);
  const intensityRef = useRef(intensity);
  const phaseRef = useRef<Phase>('requesting');
  const facingRef = useRef<'environment' | 'user'>('environment');
  const compareRef = useRef(false);
  const comparePointerRef = useRef<number | null>(null);
  const compareKeyRef = useRef<string | null>(null);
  const previewReadyRef = useRef(false);
  const previewStatsRef = useRef<LivePreviewStats>(IDLE_PREVIEW_STATS);
  const gateRef = useRef<{ baselineFrames: number; awaiting: boolean }>({
    baselineFrames: 0,
    awaiting: false,
  });

  const paramsRef = useRef<CaptureParams>(params);
  const capabilitiesRef = useRef<CaptureCapabilities | null>(null);
  const readbackRef = useRef<CaptureReadback>(EMPTY_CAPTURE_READBACK);
  const lastErrorRef = useRef<string | null>(null);
  const paramsOpenRef = useRef(false);
  const acceptedParamsRef = useRef<CaptureParams>(params);

  const captureBusyRef = useRef(false);
  const captureTokenRef = useRef(0);
  const countdownRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const countdownTokenRef = useRef(0);

  const applyBusyRef = useRef(false);
  const applyPendingRef = useRef<{
    params: CaptureParams;
    generation: number;
    allowRestart: boolean;
    extraNotice?: string | null;
  } | null>(null);
  const applyLoopRef = useRef<Promise<void>>(Promise.resolve());
  const motionEnabledRef = useRef(false);
  const motionSessionRef = useRef<MotionRecorderSession | null>(null);
  const motionDebugRef = useRef<MotionRecorderDebug>(IDLE_MOTION_DEBUG);
  const resultVideoRef = useRef<HTMLVideoElement>(null);
  const motionErrorToastRef = useRef(false);
  const shutterSoundRef = useRef<ShutterSoundController | null>(null);

  const recipe: Recipe | undefined = lookId === ORIGINAL ? undefined : RECIPE_BY_ID[lookId];
  const lookName = recipe?.name ?? '原片';
  const spirit = useSpiritLevel(phase === 'live' && params.levelEnabled && !result);

  const getShutterSound = useCallback((): ShutterSoundController => {
    if (!shutterSoundRef.current) {
      shutterSoundRef.current = createShutterSoundController();
    }
    return shutterSoundRef.current;
  }, []);

  const changePhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const updateParams = useCallback((next: CaptureParams) => {
    paramsRef.current = next;
    setParamsState(next);
  }, []);

  const updateCapabilities = useCallback((next: CaptureCapabilities | null) => {
    capabilitiesRef.current = next;
    setCapabilitiesState(next);
  }, []);

  const updateReadback = useCallback((next: CaptureReadback) => {
    readbackRef.current = next;
    setReadbackState(next);
  }, []);

  const updateLastError = useCallback((next: string | null) => {
    lastErrorRef.current = next;
    setLastErrorState(next);
  }, []);

  const updateParamsNotice = useCallback((next: string | null) => {
    setParamsNoticeState(next);
  }, []);

  const updateParamsOpen = useCallback((next: boolean) => {
    paramsOpenRef.current = next;
    setParamsOpenState(next);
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

  const cancelCountdown = useCallback(() => {
    countdownTokenRef.current += 1;
    if (countdownTimerRef.current !== null) {
      clearTimeout(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (countdownRef.current !== null) {
      countdownRef.current = null;
      if (mountedRef.current) setCountdownState(null);
      captureBusyRef.current = false;
    }
  }, []);

  const stopStream = useCallback(
    (options?: { preserveCapture?: boolean }) => {
      const preserveCapture = Boolean(options?.preserveCapture);
      streamGenRef.current += 1;
      applyPendingRef.current = null;
      cancelCountdown();
      if (!preserveCapture) {
        captureTokenRef.current += 1;
        captureBusyRef.current = false;
      }
      disposePreviewController();
      const stream = streamRef.current;
      streamRef.current = null;
      const activeTrack = stream?.getVideoTracks()[0] ?? null;
      const torchWasOn = Boolean(paramsRef.current.torch) || readbackRef.current.torch === true;
      if (videoRef.current) {
        try {
          videoRef.current.srcObject = null;
        } catch {
          /* noop */
        }
      }
      updateCapabilities(null);
      updateReadback(EMPTY_CAPTURE_READBACK);
      if (paramsRef.current.torch) {
        const nextParams: CaptureParams = { ...paramsRef.current, torch: false };
        paramsRef.current = nextParams;
        if (mountedRef.current) setParamsState(nextParams);
        saveCaptureParams(nextParams);
      }
      const finish = () => {
        try {
          stream?.getTracks().forEach((track) => track.stop());
        } catch {
          /* noop */
        }
      };
      if (activeTrack && torchWasOn) {
        void (async () => {
          try {
            await turnOffTorchBeforeStop(activeTrack, 300);
          } finally {
            finish();
          }
        })();
      } else {
        try {
          finish();
        } finally {
          /* tracks stopped */
        }
      }
    },
    [cancelCountdown, disposePreviewController, updateCapabilities, updateReadback],
  );

  const stopStreamRef = useRef(stopStream);
  stopStreamRef.current = stopStream;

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
      const motionSession = motionSessionRef.current;
      motionSessionRef.current = null;
      if (motionSession) {
        try {
          motionSession.cancel();
        } catch {
          /* noop */
        }
      }
      gateRef.current = { baselineFrames: 0, awaiting: false };
      previewReadyRef.current = false;
      previewStatsRef.current = IDLE_PREVIEW_STATS;
      try {
        shutterSoundRef.current?.dispose();
      } catch {
        /* noop */
      }
      shutterSoundRef.current = null;
    };
  }, []);

  useEffect(() => {
    return () => {
      countdownTokenRef.current += 1;
      if (countdownTimerRef.current !== null) {
        clearTimeout(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      stopStreamRef.current();
    };
  }, []);

  useEffect(() => {
    facingRef.current = facing;
  }, [facing]);

  // Track root size for crop mask / grid geometry.
  useEffect(() => {
    const measure = () => {
      const el = rootRef.current;
      if (el && typeof el.getBoundingClientRect === 'function') {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setRootSize({ w: rect.width, h: rect.height });
          return;
        }
      }
      if (typeof window !== 'undefined') {
        setRootSize({ w: window.innerWidth, h: window.innerHeight });
      }
    };
    measure();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && rootRef.current) {
      try {
        observer = new ResizeObserver(measure);
        observer.observe(rootRef.current);
      } catch {
        observer = null;
      }
    }
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
      try {
        observer?.disconnect();
      } catch {
        /* noop */
      }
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

  useEffect(() => {
    const readParams = () => ({
      capabilities: capabilitiesRef.current,
      params: paramsRef.current,
      readback: readbackRef.current,
      lastError: lastErrorRef.current,
    });
    let defined = false;
    try {
      Object.defineProperty(window, '__atelierCameraParams', {
        configurable: true,
        enumerable: false,
        get: readParams,
      });
      defined = true;
    } catch {
      defined = false;
    }
    return () => {
      if (!defined) return;
      try {
        const desc = Object.getOwnPropertyDescriptor(window, '__atelierCameraParams');
        if (desc && desc.get === readParams) {
          Reflect.deleteProperty(window, '__atelierCameraParams');
        }
      } catch {
        /* noop */
      }
    };
  }, []);

  useEffect(() => {
    const readMotionDebug = () => motionSessionRef.current?.getDebug() ?? motionDebugRef.current;
    let defined = false;
    try {
      Object.defineProperty(window, '__atelierMotionDebug', {
        configurable: true,
        enumerable: false,
        get: readMotionDebug,
      });
      defined = true;
    } catch {
      defined = false;
    }
    return () => {
      if (!defined) return;
      try {
        const desc = Object.getOwnPropertyDescriptor(window, '__atelierMotionDebug');
        if (desc && desc.get === readMotionDebug) {
          Reflect.deleteProperty(window, '__atelierMotionDebug');
        }
      } catch {
        /* noop */
      }
    };
  }, []);

  useEffect(() => {
    if (!motionRecording) {
      setMotionElapsed(0);
      return;
    }
    const started = performance.now();
    setMotionElapsed(0);
    const timer = window.setInterval(() => {
      if (mountedRef.current) setMotionElapsed(Math.min(2500, performance.now() - started));
    }, 100);
    return () => window.clearInterval(timer);
  }, [motionRecording]);

  useEffect(() => {
    motionErrorToastRef.current = false;
    setResultVideoPlaying(false);
    if (!result) {
      try {
        resultVideoRef.current?.pause();
      } catch {
        /* noop */
      }
    }
  }, [result]);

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
          updateParamsOpen(false);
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
      if (video && video.videoWidth > 0 && video.videoHeight > 0) {
        setFrameSize({ w: video.videoWidth, h: video.videoHeight });
      }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing, streamKey]);

  // Probe camera capabilities for each fresh live stream and validate persisted params.
  useEffect(() => {
    if (phase !== 'live') return;
    const stream = streamRef.current;
    const track = stream?.getVideoTracks()[0];
    if (!track) return;
    const generation = streamGenRef.current;
    const video = videoRef.current;
    if (video && video.videoWidth > 0 && video.videoHeight > 0) {
      setFrameSize({ w: video.videoWidth, h: video.videoHeight });
    }
    let cancelled = false;
    const run = async () => {
      const caps = await probeCaptureCapabilities(track);
      if (cancelled || !mountedRef.current || streamGenRef.current !== generation) return;
      updateCapabilities(caps);
      const current = paramsRef.current;
      const sanitized = sanitizeCaptureParams(caps, current);
      const target = sanitized.params;
      if (sanitized.changed.length > 0) {
        paramsRef.current = target;
        setParamsState(target);
        saveCaptureParams(target);
        if (sanitized.notice) {
          updateParamsNotice(sanitized.notice);
          pushToast(sanitized.notice, 'default');
        }
      }
      const baseAccepted: CaptureParams = {
        ...target,
        exposureCompensation: null,
        iso: null,
        exposureTime: null,
        colorTemperature: null,
        focusDistance: null,
        torch: false,
      };
      acceptedParamsRef.current = baseAccepted;
      const initialRead = readCaptureSettings(track);
      if (cancelled || !mountedRef.current || streamGenRef.current !== generation) return;
      updateReadback(initialRead);
      const needsHardwareApply =
        target.exposureCompensation !== null ||
        target.iso !== null ||
        target.exposureTime !== null ||
        target.colorTemperature !== null ||
        target.focusDistance !== null ||
        target.torch;
      if (needsHardwareApply) {
        runHardwareApplyRef.current(target, generation, false, sanitized.notice);
      }
    };
    run().catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, streamKey, facing]);

  const runHardwareApply = useCallback(
    (
      next: CaptureParams,
      generation: number,
      allowRestart: boolean,
      extraNotice: string | null = null,
    ): Promise<void> => {
      applyPendingRef.current = { params: next, generation, allowRestart, extraNotice };
      if (applyBusyRef.current) return applyLoopRef.current;
      applyBusyRef.current = true;
      const loop = (async () => {
        let shouldRestart = false;
        try {
          while (applyPendingRef.current) {
            const item = applyPendingRef.current;
            applyPendingRef.current = null;
            if (!mountedRef.current || streamGenRef.current !== item.generation) continue;
            const track = streamRef.current?.getVideoTracks()[0];
            const caps = capabilitiesRef.current;
            if (!track || !caps) continue;
            const previous = acceptedParamsRef.current;
            const res = await applyCaptureParams(track, caps, previous, item.params);
            if (!mountedRef.current || streamGenRef.current !== item.generation) continue;
            acceptedParamsRef.current = mergeHardwareParams(acceptedParamsRef.current, res.params);
            updateReadback(res.readback);
            const hasPending = applyPendingRef.current !== null;
            if (!hasPending) {
              const merged = mergeHardwareParams(paramsRef.current, res.params);
              updateParams(merged);
              saveCaptureParams(merged);
            }
            if (res.warning) {
              updateLastError(res.warning);
              updateParamsNotice(res.warning);
              pushToast(res.warning, 'default');
            } else if (item.extraNotice) {
              updateLastError(item.extraNotice);
              updateParamsNotice(item.extraNotice);
            } else {
              updateLastError(null);
              updateParamsNotice(null);
            }
            if (res.restartRequired && item.allowRestart) {
              shouldRestart = true;
            }
          }
        } finally {
          applyBusyRef.current = false;
        }
        if (shouldRestart && mountedRef.current) {
          stopStream();
          if (mountedRef.current) setStreamKey((k) => k + 1);
        }
      })();
      applyLoopRef.current = loop;
      return loop;
    },
    [pushToast, stopStream, updateLastError, updateParams, updateParamsNotice, updateReadback],
  );
  const runHardwareApplyRef = useRef(runHardwareApply);
  runHardwareApplyRef.current = runHardwareApply;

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

  const toggleMotionEnabled = useCallback(() => {
    if (phaseRef.current !== 'live' || countdownRef.current !== null || motionSessionRef.current) return;
    const next = !motionEnabledRef.current;
    motionEnabledRef.current = next;
    setMotionEnabled(next);
    void haptic('light');
  }, []);

  const cancelActiveMotion = useCallback(() => {
    const session = motionSessionRef.current;
    motionSessionRef.current = null;
    if (session) {
      motionDebugRef.current = session.getDebug();
      try {
        session.cancel();
      } catch {
        /* noop */
      }
    }
    if (mountedRef.current) setMotionRecording(false);
  }, []);

  const handleCancelRecording = useCallback(() => {
    captureTokenRef.current += 1;
    captureBusyRef.current = false;
    cancelActiveMotion();
    cancelCountdown();
    stopStream();
    if (mountedRef.current) {
      setProcessError(null);
      changePhase('requesting');
      setStreamKey((k) => k + 1);
    }
  }, [cancelActiveMotion, cancelCountdown, changePhase, stopStream]);

  const handleClose = useCallback(() => {
    cancelActiveMotion();
    stopStream();
    try {
      shutterSoundRef.current?.dispose();
    } catch {
      /* noop */
    }
    shutterSoundRef.current = null;
    if (mountedRef.current) closeCapture();
  }, [cancelActiveMotion, stopStream, closeCapture]);

  const notifyMotionDecodeError = useCallback(() => {
    if (motionErrorToastRef.current) return;
    motionErrorToastRef.current = true;
    setResultVideoPlaying(false);
    pushToast('当前浏览器无法解码该动态视频，仅显示静帧', 'default');
  }, [pushToast]);

  const toggleResultMotion = async () => {
    const video = resultVideoRef.current;
    if (!result?.motion || !result.motionUrl || !video) {
      if (result?.motion) notifyMotionDecodeError();
      return;
    }
    if (resultVideoPlaying) {
      try {
        video.pause();
      } catch {
        /* noop */
      }
      setResultVideoPlaying(false);
      return;
    }
    try {
      video.currentTime = 0;
      await video.play();
      if (mountedRef.current) setResultVideoPlaying(true);
    } catch {
      if (mountedRef.current) {
        setResultVideoPlaying(false);
        notifyMotionDecodeError();
      }
    }
  };

  const saveResultMotion = async () => {
    const motion = result?.motion;
    if (!motion || motionSaving) return;
    setMotionSaving(true);
    try {
      const blob = await idbGet<Blob>(motion.blobKey);
      if (!blob) throw new Error('动态视频文件不可用，请重新拍摄或导入');
      const ext = /webm/i.test(motion.mime) ? '.webm' : '.mp4';
      const baseName = result?.fileName.replace(/\.[a-z0-9]+$/i, '') || 'Atelier67_Motion';
      const delivery = await saveVideoToDevice(
        blob,
        `${baseName}_Live_${Date.now()}${ext}`,
        result?.title,
      );
      pushToast(
        delivery.mode === 'album'
          ? '动态视频已保存到相册 · Atelier 67'
          : delivery.mode === 'download'
            ? '已下载动态视频'
            : delivery.message,
        'success',
      );
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '保存动态视频失败', 'error');
    } finally {
      if (mountedRef.current) setMotionSaving(false);
    }
  };

  // Escape priority: countdown cancel -> close params sheet -> close capture screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (countdownRef.current !== null) {
        e.preventDefault();
        e.stopImmediatePropagation();
        cancelCountdown();
        return;
      }
      if (paramsOpenRef.current) {
        e.preventDefault();
        e.stopImmediatePropagation();
        updateParamsOpen(false);
        return;
      }
      if (phaseRef.current === 'capturing') {
        if (motionSessionRef.current) {
          e.preventDefault();
          e.stopImmediatePropagation();
          handleCancelRecording();
        }
        return;
      }
      handleClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [cancelCountdown, handleCancelRecording, handleClose, updateParamsOpen]);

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

  const processRaw = async (
    rawBlob: Blob,
    w: number,
    h: number,
    origin: RawOrigin,
    context: ProcessContext,
  ) => {
    if (!mountedRef.current) return;
    setProcessError(null);
    changePhase('capturing');
    const fromAlbum = origin === 'album';
    const rawUrl = URL.createObjectURL(rawBlob);
    const now = new Date();
    const stamp = Date.now();
    const timeLabel = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    const fallbackSource = origin === 'album' ? 'album-fallback' : context.metaSource;
    const meta: PhotoMeta = {
      camera: fromAlbum ? '手机相册' : '手机相机',
      lens: fromAlbum ? '来自相册' : '内置摄像头',
      focal: '',
      aperture: '',
      shutter: '',
      iso: 0,
      date: now.toISOString(),
      location: '',
      captureSettings: { ...context.captureSettings },
      metaSource: fallbackSource,
    };
    if (!fromAlbum && context.metaSource === 'device-exif') {
      const exif = context.metaExif;
      meta.camera = exif.camera ?? '';
      meta.lens = exif.lens ?? '';
      meta.focal = exif.focal ?? '';
      meta.aperture = exif.aperture ?? '';
      meta.shutter = exif.shutter ?? '';
      meta.iso = typeof exif.iso === 'number' ? exif.iso : 0;
      meta.date = exif.date ?? now.toISOString();
    }
    const recipeForShot = context.recipe;
    const intensityForShot = context.intensity;
    const lookNameForShot = context.lookName;
    const token = context.token;
    const motionClip = context.motionClip ?? null;
    const motionRequested = Boolean(context.motionRequested);
    let motionNotice =
      motionRequested && !motionClip ? '当前环境不支持动态录制，已保留静帧' : undefined;
    const motionInput = motionClip
      ? {
          motionBlob: motionClip.blob,
          motionMeta: {
            mime: motionClip.mime,
            durationMs: motionClip.durationMs,
            mode: 'capture' as const,
            hasAudio: false,
            width: motionClip.width,
            height: motionClip.height,
          },
        }
      : {};
    try {
      const rawItem = await addCapturePhoto({
        blob: rawBlob,
        width: w,
        height: h,
        meta,
        title: `${fromAlbum ? '相册原片' : '直拍原片'} · ${timeLabel}`,
        fileName: `Atelier67_Direct_raw_${stamp}.jpg`,
        ...(!recipeForShot && motionClip ? motionInput : {}),
      });

      let deliveryBlob: Blob;
      let editId: string | undefined;
      let snapshot: EditSnapshot | undefined;
      let resultMotion: MotionClipMeta | undefined = recipeForShot ? undefined : rawItem.motion;
      let title = '直出原片';
      let fileName = `Atelier67_Direct_RAW_${stamp}.jpg`;
      let outW = w;
      let outH = h;
      let previewUrl = useAppStore.getState().blobUrls[rawItem.previewKey ?? ''] ?? '';

      if (recipeForShot) {
        const grain = recipeForShot.look.grain ?? 0.28;
        const vignette = recipeForShot.look.vignette ?? 0.22;
        const shotTexture = recipeForShot.look.texture;
        const shotSeed = `direct:${recipeForShot.id}:${stamp}`;
        const bakedBlob = await renderPhotoToBlob({
          src: rawUrl,
          look: recipeForShot.look,
          intensity: intensityForShot,
          grain,
          vignette,
          seed: shotSeed,
          texture: shotTexture,
          maxWidth: 2048,
          quality: 0.92,
        });
        const dims = await blobSize(bakedBlob);
        outW = dims.w;
        outH = dims.h;
        deliveryBlob = bakedBlob;
        snapshot = {
          label: recipeForShot.name,
          recipeId: recipeForShot.id,
          look: { ...recipeForShot.look },
          grain,
          vignette,
          intensity: intensityForShot,
          texture: shotTexture ? { ...shotTexture } : undefined,
          seed: shotSeed,
          adjustments: { ...DEFAULT_ADJUSTMENTS },
          direct: true,
        };
        title = `直出 · ${recipeForShot.name}`;
        fileName = `Atelier67_Direct_${recipeForShot.en.replace(/[^a-zA-Z0-9]+/g, '')}_${stamp}.jpg`;
        const edit = await addEditFromExport({
          sourceRef: { kind: 'library', itemId: rawItem.id },
          edit: snapshot,
          previewBlob: bakedBlob,
          width: outW,
          height: outH,
          fileName,
          title,
          meta,
          ...(motionClip ? motionInput : {}),
        });
        editId = edit.id;
        resultMotion = edit.motion;
        previewUrl = useAppStore.getState().blobUrls[edit.previewKey ?? ''] ?? previewUrl;
        touchLastRecipe(recipeForShot.id);
      } else {
        // 原片直出: keep the prepared raw blob in the library, but deliver a freshly
        // re-encoded JPEG (canvas encoding writes no EXIF/GPS).
        const delivery = await reencodeMetadataFree(rawBlob, 2048, 0.92);
        deliveryBlob = delivery.blob;
        outW = delivery.width;
        outH = delivery.height;
      }

      if (motionClip && !resultMotion) {
        motionNotice = '动态视频保存失败，已保留静帧';
      }

      if (!mountedRef.current) return;
      if (token !== undefined && captureTokenRef.current !== token) return;

      let deliveryMsg = '已存入我的图库';
      try {
        const delivery = await saveImageToDevice(deliveryBlob, fileName, title);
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
      if (token !== undefined && captureTokenRef.current !== token) return;
      let motionUrl: string | undefined;
      if (resultMotion) {
        try {
          motionUrl = await ensureMotionUrl(resultMotion.blobKey);
        } catch {
          motionUrl = undefined;
        }
        if (!mountedRef.current) return;
        if (token !== undefined && captureTokenRef.current !== token) return;
        if (!motionUrl) {
          motionNotice = motionNotice ?? '动态视频暂不可用，仅显示静帧';
        }
      }
      if (motionNotice) pushToast(motionNotice, 'default');
      void haptic('heavy');
      setResult({
        rawId: rawItem.id,
        editId,
        edited: Boolean(recipeForShot),
        fromAlbum,
        previewUrl,
        fileName,
        title,
        lookName: lookNameForShot,
        width: outW,
        height: outH,
        deliveryMsg,
        snapshot,
        motion: resultMotion,
        motionUrl,
        motionNotice,
        developReveal: context.developReveal,
      });
      changePhase('done');
    } catch (e) {
      if (!mountedRef.current) return;
      if (token !== undefined && captureTokenRef.current !== token) return;
      const message = e instanceof Error ? e.message : '直出失败，请重试';
      setProcessError(message);
      changePhase('error');
      pushToast(message, 'error');
    } finally {
      URL.revokeObjectURL(rawUrl);
    }
  };

  const captureNow = async (snapshot: CaptureSnapshot) => {
    const token = snapshot.token;
    const generation = snapshot.generation;
    const motionRequested = snapshot.motionEnabled;
    const isStale = () =>
      !mountedRef.current ||
      captureTokenRef.current !== token ||
      streamGenRef.current !== generation;
    let pendingDecoded: DecodedSource | null = null;
    let motionSession: MotionRecorderSession | null = null;
    let motionPromise: Promise<MotionRecorderResult | null> | null = null;
    try {
      const video = videoRef.current;
      if (!video || !video.videoWidth || !video.videoHeight) {
        throw new Error('取景画面尚未准备好，请稍候再拍。');
      }
      const videoW = video.videoWidth;
      const videoH = video.videoHeight;
      if (snapshot.params.shutterSound) {
        try {
          getShutterSound().play();
        } catch {
          /* silent */
        }
      }
      void haptic(snapshot.params.hapticStrength);
      changePhase('capturing');

      if (motionRequested) {
        const session = startMotionRecording({
          video,
          aspect: snapshot.params.aspect,
          facing: snapshot.facing,
          look: snapshot.recipe
            ? {
                lut: getRecipePreviewLut(snapshot.recipe),
                intensity: snapshot.intensity,
                grain: snapshot.recipe.look.grain ?? 0.28,
                vignette: snapshot.recipe.look.vignette ?? 0.22,
                seed: `motion:${snapshot.recipe.id}`,
              }
            : null,
          durationMs: 2500,
          sourceTrack: snapshot.track,
        });
        if (session) {
          motionSession = session;
          motionSessionRef.current = session;
          motionDebugRef.current = session.getDebug();
          setMotionRecording(true);
          motionPromise = session.done.then((result) => {
            if (motionSessionRef.current === session) motionSessionRef.current = null;
            motionDebugRef.current = session.getDebug();
            if (mountedRef.current) setMotionRecording(false);
            return result;
          });
        } else {
          motionDebugRef.current = { ...IDLE_MOTION_DEBUG };
        }
      }

      const waitMotion = async (): Promise<MotionRecorderResult | null> => {
        if (!motionPromise) return null;
        try {
          return await motionPromise;
        } catch {
          return null;
        }
      };
      const abortMotion = () => {
        if (!motionSession) return;
        const session = motionSession;
        motionSession = null;
        if (motionSessionRef.current === session) motionSessionRef.current = null;
        try {
          session.cancel();
        } catch {
          /* noop */
        }
        motionDebugRef.current = session.getDebug();
        if (mountedRef.current) setMotionRecording(false);
      };

      let acceptedBlob: Blob | null = null;
      let acceptedSource: DecodedSource | null = null;
      let exif: Partial<PhotoMeta> = {};
      let metaSource: 'device-exif' | 'capture-fallback' = 'capture-fallback';

      if (snapshot.params.stillQuality === 'high' && snapshot.track) {
        const photoBlob = await takeHighQualityStill(
          snapshot.track,
          snapshot.capabilities,
          snapshot.params.fillLightMode,
        );
        if (isStale()) {
          abortMotion();
          return;
        }
        if (photoBlob) {
          const parsedExif = await extractCaptureExif(photoBlob);
          if (isStale()) {
            abortMotion();
            return;
          }
          try {
            const decoded = await decodeBlobToSource(photoBlob);
            pendingDecoded = decoded;
            if (isStale()) {
              decoded.close();
              pendingDecoded = null;
              abortMotion();
              return;
            }
            const hasExif = Object.keys(parsedExif).length > 0;
            const areaOk = decoded.width * decoded.height >= videoW * videoH * 0.9;
            if (hasExif || areaOk) {
              acceptedBlob = photoBlob;
              acceptedSource = decoded;
              exif = parsedExif;
              metaSource = hasExif ? 'device-exif' : 'capture-fallback';
            } else {
              decoded.close();
              pendingDecoded = null;
            }
          } catch {
            pendingDecoded = null;
          }
        }
      }
      if (isStale()) {
        abortMotion();
        return;
      }

      if (!acceptedSource) {
        const currentVideo = videoRef.current;
        if (!currentVideo || !currentVideo.videoWidth || !currentVideo.videoHeight) {
          throw new Error('取景画面尚未准备好，请稍候再拍。');
        }
        const prepared = await prepareRawCapture({
          source: currentVideo,
          srcW: videoW,
          srcH: videoH,
          aspect: snapshot.params.aspect,
          facing: snapshot.facing,
          preserveOriginal: false,
        });
        if (isStale()) {
          abortMotion();
          return;
        }
        const motionClip = await waitMotion();
        if (isStale()) {
          abortMotion();
          return;
        }
        stopStream({ preserveCapture: true });
        await processRaw(prepared.blob, prepared.width, prepared.height, 'camera', {
          recipe: snapshot.recipe,
          intensity: snapshot.intensity,
          lookName: snapshot.lookName,
          metaExif: {},
          metaSource: 'capture-fallback',
          captureSettings: snapshot.captureSettings,
          token,
          motionClip,
          motionRequested,
          developReveal: snapshot.params.developReveal,
        });
        return;
      }

      const sourceW = acceptedSource.width;
      const sourceH = acceptedSource.height;
      const targetRatio = resolveOrientedAspectRatio(snapshot.params.aspect, sourceW, sourceH);
      const sourceRatio = sourceW / sourceH;
      const within4x3Tolerance =
        snapshot.params.aspect === '4:3' &&
        Math.abs(sourceRatio - targetRatio) / targetRatio <= 0.02;
      const preserveOriginal =
        snapshot.params.aspect !== '65:24' &&
        Boolean(acceptedBlob) &&
        snapshot.facing === 'environment' &&
        within4x3Tolerance;
      const prepared = await prepareRawCapture({
        source: acceptedSource.source,
        srcW: sourceW,
        srcH: sourceH,
        aspect: snapshot.params.aspect,
        facing: snapshot.facing,
        originalBlob: acceptedBlob ?? undefined,
        preserveOriginal,
        // A no-EXIF takePhoto (desktop fake device / fallback still) is accepted
        // for its pixels, but matching the live frame's long edge keeps the
        // delivered still consistent with the requested viewfinder resolution.
        maxEdge:
          metaSource !== 'device-exif' && Math.max(sourceW, sourceH) > Math.max(videoW, videoH)
            ? Math.max(videoW, videoH)
            : undefined,
      });
      acceptedSource.close();
      if (pendingDecoded === acceptedSource) pendingDecoded = null;
      acceptedSource = null;
      if (isStale()) {
        abortMotion();
        return;
      }
      const motionClip = await waitMotion();
      if (isStale()) {
        abortMotion();
        return;
      }
      stopStream({ preserveCapture: true });
      await processRaw(prepared.blob, prepared.width, prepared.height, 'camera', {
        recipe: snapshot.recipe,
        intensity: snapshot.intensity,
        lookName: snapshot.lookName,
        metaExif: exif,
        metaSource,
        captureSettings: snapshot.captureSettings,
        token,
        motionClip,
        motionRequested,
        developReveal: snapshot.params.developReveal,
      });
    } catch (e) {
      if (pendingDecoded) {
        pendingDecoded.close();
        pendingDecoded = null;
      }
      if (motionSession) {
        const session = motionSession;
        motionSession = null;
        if (motionSessionRef.current === session) motionSessionRef.current = null;
        try {
          session.cancel();
        } catch {
          /* noop */
        }
        motionDebugRef.current = session.getDebug();
        if (mountedRef.current) setMotionRecording(false);
        if (motionPromise) {
          try {
            await motionPromise;
          } catch {
            /* noop */
          }
        }
      }
      const stale = !mountedRef.current || captureTokenRef.current !== token;
      stopStream();
      if (stale) return;
      setProcessError(e instanceof Error ? e.message : '拍照失败，请重试');
      changePhase('error');
    } finally {
      if (motionSession && motionSessionRef.current === motionSession) {
        try {
          motionSession.cancel();
        } catch {
          /* noop */
        }
        motionSessionRef.current = null;
        motionDebugRef.current = motionSession.getDebug();
        if (mountedRef.current) setMotionRecording(false);
      }
      captureBusyRef.current = false;
    }
  };
  const captureNowRef = useRef(captureNow);
  captureNowRef.current = captureNow;

  const startCountdown = (seconds: number, snapshot: CaptureSnapshot) => {
    const token = ++countdownTokenRef.current;
    let remaining = seconds;
    countdownRef.current = remaining;
    setCountdownState(remaining);
    const tick = () => {
      if (token !== countdownTokenRef.current || !mountedRef.current) return;
      const next = remaining - 1;
      if (next <= 0) {
        countdownRef.current = null;
        countdownTimerRef.current = null;
        setCountdownState(null);
        void captureNowRef.current(snapshot);
        return;
      }
      remaining = next;
      countdownRef.current = remaining;
      setCountdownState(remaining);
      countdownTimerRef.current = window.setTimeout(tick, 1000);
    };
    countdownTimerRef.current = window.setTimeout(tick, 1000);
  };

  const triggerShutter = () => {
    if (captureBusyRef.current || countdownRef.current !== null) return;
    if (phaseRef.current !== 'live') return;
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('取景画面尚未准备好，请稍候再拍。');
      changePhase('error');
      return;
    }
    const stream = streamRef.current;
    const activeRecipe = lookIdRef.current === ORIGINAL ? undefined : RECIPE_BY_ID[lookIdRef.current];
    const snapshotParams: CaptureParams = { ...paramsRef.current };
    const snapshot: CaptureSnapshot = {
      recipe: activeRecipe,
      lookId: lookIdRef.current,
      lookName: activeRecipe?.name ?? '原片',
      intensity: intensityRef.current,
      params: snapshotParams,
      facing: facingRef.current,
      stream,
      track: stream?.getVideoTracks()[0] ?? null,
      generation: streamGenRef.current,
      token: captureTokenRef.current,
      capabilities: capabilitiesRef.current,
      captureSettings: toSettingsRecord(snapshotParams, readbackRef.current),
      motionEnabled: motionEnabledRef.current,
    };
    captureBusyRef.current = true;
    if (snapshotParams.shutterSound) {
      try {
        getShutterSound().prepareFromGesture();
      } catch {
        /* silent */
      }
    }
    if (snapshotParams.timer > 0) {
      startCountdown(snapshotParams.timer, snapshot);
    } else {
      void captureNowRef.current(snapshot);
    }
  };

  const handleFallbackFile = async (file: File | undefined | null, origin: RawOrigin) => {
    if (!file) return;
    if (rawInputRef.current) rawInputRef.current.value = '';
    if (pickInputRef.current) pickInputRef.current.value = '';
    void haptic('light');
    changePhase('capturing');
    const paramsSnapshot: CaptureParams = { ...paramsRef.current };
    const readbackSnapshot: CaptureReadback = { ...readbackRef.current };
    const snapshotRecipe =
      lookIdRef.current === ORIGINAL ? undefined : RECIPE_BY_ID[lookIdRef.current];
    const context: ProcessContext = {
      recipe: snapshotRecipe,
      intensity: intensityRef.current,
      lookName: snapshotRecipe?.name ?? '原片',
      metaExif: {},
      metaSource: origin === 'album' ? 'album-fallback' : 'capture-fallback',
      captureSettings: toSettingsRecord(paramsSnapshot, readbackSnapshot),
      developReveal: paramsSnapshot.developReveal,
    };
    try {
      const blob = file;
      let dims = await blobSize(blob);
      if (!dims.w || !dims.h) dims = { w: 1600, h: 1200 };
      let rawBlob: Blob = blob;
      let rawW = dims.w;
      let rawH = dims.h;
      const isPanorama = paramsSnapshot.aspect === '65:24';
      const panoramaDecodeError = '无法解码所选照片，无法生成 65:24 宽幅画面';
      if (origin === 'album') {
        if (paramsSnapshot.aspect !== '4:3') {
          try {
            const decoded = await decodeBlobToSource(blob);
            try {
              const prepared = await prepareRawCapture({
                source: decoded.source,
                srcW: decoded.width,
                srcH: decoded.height,
                aspect: paramsSnapshot.aspect,
                facing: 'environment',
                preserveOriginal: false,
              });
              rawBlob = prepared.blob;
              rawW = prepared.width;
              rawH = prepared.height;
            } finally {
              decoded.close();
            }
          } catch {
            if (isPanorama) throw new Error(panoramaDecodeError);
            rawBlob = blob;
            rawW = dims.w;
            rawH = dims.h;
          }
        }
      } else {
        try {
          const decoded = await decodeBlobToSource(blob);
          try {
            const prepared = await prepareRawCapture({
              source: decoded.source,
              srcW: decoded.width,
              srcH: decoded.height,
              aspect: paramsSnapshot.aspect,
              facing: 'environment',
              preserveOriginal: false,
            });
            rawBlob = prepared.blob;
            rawW = prepared.width;
            rawH = prepared.height;
          } finally {
            decoded.close();
          }
        } catch {
          if (isPanorama) throw new Error(panoramaDecodeError);
          rawBlob = blob;
          rawW = dims.w;
          rawH = dims.h;
        }
      }
      stopStream();
      await processRaw(rawBlob, rawW, rawH, origin, context);
    } catch (e) {
      stopStream();
      if (!mountedRef.current) return;
      setProcessError(e instanceof Error ? e.message : '读取照片失败，请换一张');
      changePhase('error');
    }
  };

  const retake = () => {
    void haptic('light');
    cancelActiveMotion();
    cancelCountdown();
    stopStream();
    captureBusyRef.current = false;
    updateParamsOpen(false);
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
    stopStream();
    closeCapture();
    openFrame({ itemId: id });
  };

  const finishToEdit = () => {
    if (!result) return;
    void haptic('light');
    stopStream();
    closeCapture();
    if (result.edited && result.snapshot) {
      openEditor({ sourceRef: { kind: 'library', itemId: result.rawId }, snapshot: result.snapshot });
    } else {
      openEditor({ sourceRef: { kind: 'library', itemId: result.rawId }, recipeId: lastRecipeId });
    }
  };

  const handleParamsChange = useCallback(
    (rawNext: CaptureParams) => {
      if (rawNext.levelEnabled === true && paramsRef.current.levelEnabled !== true) {
        // Must run synchronously inside the user's enable-level toggle gesture (iOS).
        requestSpiritLevelPermission();
      }
      const previous = paramsRef.current;
      const caps = capabilitiesRef.current;
      let next = rawNext;
      let notice: string | null = null;
      if (caps) {
        const sanitized = sanitizeCaptureParams(caps, next);
        next = sanitized.params;
        if (sanitized.notice) notice = sanitized.notice;
      }
      paramsRef.current = next;
      setParamsState(next);
      saveCaptureParams(next);
      if (notice) {
        updateParamsNotice(notice);
        pushToast(notice, 'default');
      }
      const track = streamRef.current?.getVideoTracks()[0];
      const generation = streamGenRef.current;
      if (
        track &&
        caps &&
        phaseRef.current === 'live' &&
        didHardwareParamsChange(previous, next)
      ) {
        void runHardwareApplyRef.current(next, generation, true);
      }
    },
    [pushToast, updateParamsNotice],
  );

  const handleResetParams = useCallback(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    const caps = capabilitiesRef.current;
    if (!track || !caps) {
      const reset: CaptureParams = {
        ...paramsRef.current,
        exposureCompensation: null,
        iso: null,
        exposureTime: null,
        colorTemperature: null,
        focusDistance: null,
        torch: false,
        fillLightMode: 'off',
      };
      paramsRef.current = reset;
      setParamsState(reset);
      acceptedParamsRef.current = reset;
      saveCaptureParams(reset);
      updateParamsNotice(null);
      updateLastError(null);
      return;
    }
    const generation = streamGenRef.current;
    applyPendingRef.current = null;
    const previousAccepted = acceptedParamsRef.current;
    void (async () => {
      const res = await resetCaptureParams(track, caps, previousAccepted);
      if (!mountedRef.current || streamGenRef.current !== generation) return;
      acceptedParamsRef.current = mergeHardwareParams(acceptedParamsRef.current, res.params);
      const merged = mergeHardwareParams(paramsRef.current, res.params);
      updateParams(merged);
      saveCaptureParams(merged);
      updateReadback(res.readback);
      if (res.warning) {
        updateLastError(res.warning);
        updateParamsNotice(res.warning);
        pushToast(res.warning, 'default');
      } else {
        updateLastError(null);
        updateParamsNotice(null);
      }
      if (res.restartRequired) {
        stopStream();
        if (mountedRef.current) setStreamKey((k) => k + 1);
      }
    })();
  }, [
    pushToast,
    stopStream,
    updateLastError,
    updateParams,
    updateParamsNotice,
    updateReadback,
  ]);

  const openParamsSheet = () => {
    void haptic('light');
    updateParamsNotice(null);
    updateParamsOpen(true);
  };

  const switchFacing = () => {
    void haptic('light');
    cancelCountdown();
    stopStream();
    const nextFacing = facingRef.current === 'environment' ? 'user' : 'environment';
    facingRef.current = nextFacing;
    setFacing(nextFacing);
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

  const hardwareActive =
    params.exposureCompensation !== null ||
    params.iso !== null ||
    params.exposureTime !== null ||
    params.colorTemperature !== null ||
    params.focusDistance !== null ||
    params.torch ||
    params.fillLightMode !== 'off';
  const summaryParts: string[] = [params.aspect];
  if (params.timer > 0) summaryParts.push(`${params.timer}s`);
  if (params.grid === 'thirds') summaryParts.push('网格');
  else if (params.grid === 'golden') summaryParts.push('黄金螺旋');
  if (params.stillQuality === 'standard') summaryParts.push('标准');
  if (hardwareActive) summaryParts.push('手动');
  const paramsSummary = summaryParts.join(' · ');

  const sourceW = frameSize.w || videoRef.current?.videoWidth || 1600;
  const sourceH = frameSize.h || videoRef.current?.videoHeight || 1200;
  const cropRatio = resolveOrientedAspectRatio(params.aspect, sourceW, sourceH);
  let framedRect = { x: 0, y: 0, w: rootSize.w, h: rootSize.h };
  if (params.aspect !== '4:3') {
    const rootW = Math.max(1, rootSize.w);
    const rootH = Math.max(1, rootSize.h);
    let w = rootW;
    let h = rootW / cropRatio;
    if (h > rootH) {
      h = rootH;
      w = rootH * cropRatio;
    }
    framedRect = { x: (rootW - w) / 2, y: (rootH - h) / 2, w, h };
  }
  const showCropMask = params.aspect !== '4:3' && !result;
  const showGrid = params.grid === 'thirds' && !result;
  const showGolden = params.grid === 'golden' && !result;
  const goldenGeometry = showGolden
    ? buildGoldenSpiralGeometry(Math.max(1, framedRect.w), Math.max(1, framedRect.h), 7)
    : null;
  const frameBoxStyle = {
    left: framedRect.x,
    top: framedRect.y,
    width: framedRect.w,
    height: framedRect.h,
  };
  const videoFrameStyle =
    params.aspect !== '4:3'
      ? { ...frameBoxStyle, right: 'auto', bottom: 'auto' }
      : undefined;
  const levelAngleText = `${spirit.roll.toFixed(1)}°`;

  return (
    <div
      ref={rootRef}
      className={`cap-root ${result ? 'is-result' : ''} ${countdown !== null ? 'is-countdown' : ''} ${motionRecording ? 'is-recording' : ''}`}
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
            style={videoFrameStyle}
            data-framed={params.aspect !== '4:3' ? 'true' : 'false'}
            playsInline
            muted
            autoPlay
            aria-hidden="true"
          />
          <canvas
            ref={previewCanvasRef}
            className={`cap-preview ${facing === 'user' ? 'is-mirror' : ''} ${showPreview ? '' : 'is-hidden'}`}
            style={videoFrameStyle}
            data-framed={params.aspect !== '4:3' ? 'true' : 'false'}
            aria-hidden="true"
          />
          <div className="cap-shade" aria-hidden="true" />

          {showCropMask ? (
            <div className="cap-crop-mask" aria-hidden="true">
              <div
                className="cap-crop-frame"
                data-ratio={cropRatio.toFixed(4)}
                style={{
                  left: `${framedRect.x}px`,
                  top: `${framedRect.y}px`,
                  width: `${framedRect.w}px`,
                  height: `${framedRect.h}px`,
                }}
              />
            </div>
          ) : null}
          {showGrid ? (
            <div
              className="cap-grid"
              aria-hidden="true"
              style={{
                left: `${framedRect.x}px`,
                top: `${framedRect.y}px`,
                width: `${framedRect.w}px`,
                height: `${framedRect.h}px`,
              }}
            >
              <span className="cap-grid-line is-v" style={{ left: '33.3333%' }} />
              <span className="cap-grid-line is-v" style={{ left: '66.6667%' }} />
              <span className="cap-grid-line is-h" style={{ top: '33.3333%' }} />
              <span className="cap-grid-line is-h" style={{ top: '66.6667%' }} />
            </div>
          ) : null}
          {showGolden && goldenGeometry ? (
            <div
              className="cap-grid is-golden"
              aria-hidden="true"
              data-guide="golden"
              data-subdivisions={String(goldenGeometry.subdivisions)}
              style={{
                left: `${framedRect.x}px`,
                top: `${framedRect.y}px`,
                width: `${framedRect.w}px`,
                height: `${framedRect.h}px`,
              }}
            >
              <svg
                className="cap-golden-svg"
                viewBox={`0 0 ${Math.max(1, framedRect.w)} ${Math.max(1, framedRect.h)}`}
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                <rect
                  className="cap-golden-frame"
                  x={goldenGeometry.frame.x}
                  y={goldenGeometry.frame.y}
                  width={goldenGeometry.frame.w}
                  height={goldenGeometry.frame.h}
                />
                {goldenGeometry.boundaries.map((line, index) => (
                  <line
                    key={`b-${index}`}
                    className="cap-golden-divider"
                    x1={line.x1}
                    y1={line.y1}
                    x2={line.x2}
                    y2={line.y2}
                  />
                ))}
                {goldenGeometry.arcs.map((arc, index) => (
                  <path key={`a-${index}`} className="cap-golden-arc" d={arc.d} />
                ))}
              </svg>
            </div>
          ) : null}
          {spirit.visible ? (
            <div
              className={`cap-level ${spirit.aligned ? 'is-aligned' : ''}`}
              aria-hidden="true"
              data-level-aligned={spirit.aligned ? 'true' : 'false'}
              data-level-roll={spirit.roll.toFixed(1)}
              style={{
                left: `${framedRect.x}px`,
                top: `${framedRect.y}px`,
                width: `${framedRect.w}px`,
                height: `${framedRect.h}px`,
              }}
            >
              <span className="cap-level-pill mono">
                <span className="cap-level-mark" aria-hidden="true" />
                <span className="cap-level-value">{levelAngleText}</span>
              </span>
            </div>
          ) : null}

          <header className="cap-top">
            <button type="button" className="cap-top-btn" onClick={handleClose} aria-label="关闭直出相机">
              <ChevronLeft size={22} strokeWidth={1.8} />
            </button>
            <div className="cap-top-title">
              <b>直出相机</b>
              <span className="mono">DIRECT · {lookName}</span>
            </div>
            <div className="cap-top-actions">
              <button
                type="button"
                className="cap-top-btn cap-params-btn"
                onClick={openParamsSheet}
                disabled={phase !== 'live' || countdown !== null}
                aria-label="拍摄参数"
                title={`拍摄参数 · ${paramsSummary}`}
              >
                <SlidersHorizontal size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>参数</span>
                <em className="cap-params-summary">{paramsSummary}</em>
              </button>
              {phase === 'live' ? (
                <button
                  type="button"
                  className="cap-top-btn"
                  onClick={switchFacing}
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

          {countdown !== null ? (
            <div
              className="cap-countdown"
              role="status"
              aria-live="assertive"
              aria-label={`倒计时 ${countdown} 秒`}
            >
              <div className="cap-countdown-num">{countdown}</div>
              <p>倒计时 {countdown} 秒</p>
              <button
                type="button"
                className="cap-countdown-cancel"
                onClick={cancelCountdown}
                aria-label="取消倒计时"
              >
                取消
              </button>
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
                  <button type="button" className="cap-text-btn" onClick={handleClose}>
                    返回
                  </button>
                </div>
                <p className="cap-error-tip">
                  说明：App 优先使用实时取景；若系统 / WebView 不允许，会退回系统相机或相册。仍会按所选创意外观直出。
                </p>
              </div>
            </div>
          ) : null}

          {phase === 'capturing' && motionRecording ? (
            <div className="cap-motion-progress" role="status" aria-live="polite">
              <div className="cap-motion-progress-card">
                <div className="cap-motion-progress-head">
                  <span className="cap-dot" aria-hidden="true" />
                  <b>动态录制中 2.5s</b>
                </div>
                <div
                  className="cap-motion-progress-bar"
                  role="progressbar"
                  aria-label="动态录制进度"
                  aria-valuemin={0}
                  aria-valuemax={2500}
                  aria-valuenow={Math.round(motionElapsed)}
                >
                  <span style={{ width: `${Math.min(100, Math.max(0, (motionElapsed / 2500) * 100))}%` }} />
                </div>
                <div className="cap-motion-progress-foot">
                  <span>静帧与短视频分开保存</span>
                  <button
                    type="button"
                    className="cap-motion-cancel"
                    onClick={handleCancelRecording}
                    aria-label="取消录制"
                  >
                    取消录制
                  </button>
                </div>
              </div>
            </div>
          ) : phase === 'capturing' ? (
            <div className="cap-center cap-processing" role="status">
              <LoaderCircle size={26} className="spin" />
              <p>{recipe ? `正在按「${recipe.name}」直出…` : '正在保存直拍原片…'}</p>
            </div>
          ) : null}

          {phase === 'live' || phase === 'requesting' || motionRecording ? (
            <div className="cap-bottom-wrap">
              {phase === 'live' && recipe ? (
                <div className="cap-compare-row">
                  <button
                    type="button"
                    className={`cap-compare-btn ${compareHeld ? 'is-held' : ''}`}
                    aria-label="按住对比原片"
                    aria-pressed={compareHeld}
                    disabled={motionRecording}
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
                {recipe && hasSpatialTexture(recipe.look.texture) ? (
                  <p className="cap-texture-hint">
                    光晕、柔光与细颗粒以快门静态成片为准；取景与动态短片呈色及高光滚降一致。
                  </p>
                ) : null}

                <div className="cap-motion-row">
                  <button
                    type="button"
                    className={`cap-motion-toggle ${motionEnabled ? 'is-on' : ''}`}
                    onClick={toggleMotionEnabled}
                    aria-label="动态照片"
                    aria-pressed={motionEnabled}
                    disabled={phase !== 'live' || countdown !== null || motionRecording}
                  >
                    <Video size={14} strokeWidth={1.8} aria-hidden="true" />
                    <span>动态</span>
                    <em>2.5s · 无声</em>
                  </button>
                  <span className="cap-motion-hint">静帧 + 短视频，分开保存</span>
                </div>

                <div className="cap-looks hide-scrollbar" role="group" aria-label="选择直出创意外观">
                  <button
                    type="button"
                    className={`cap-look ${lookId === ORIGINAL ? 'is-active' : ''}`}
                    onClick={() => selectLook(ORIGINAL)}
                    disabled={motionRecording}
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
                        disabled={motionRecording}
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
                      disabled={motionRecording}
                      aria-label="直出外观强度"
                    />
                    <b className="mono">{Math.round(intensity * 100)}</b>
                  </label>
                ) : null}

                <div className="cap-controls">
                  <button
                    type="button"
                    className="cap-side"
                    onClick={() => pickInputRef.current?.click()}
                    disabled={motionRecording}
                    aria-label="从相册选一张"
                  >
                    <ImagePlus size={19} strokeWidth={1.7} />
                    <span>相册</span>
                  </button>
                  <button
                    type="button"
                    className="cap-shutter"
                    onClick={triggerShutter}
                    disabled={phase !== 'live' || countdown !== null || motionRecording}
                    aria-label="拍照并直出"
                  >
                    <span className="cap-shutter-inner" />
                  </button>
                  <button
                    type="button"
                    className="cap-side"
                    onClick={() => rawInputRef.current?.click()}
                    disabled={motionRecording}
                    aria-label="用系统相机拍"
                  >
                    <Camera size={19} strokeWidth={1.7} />
                    <span>系统相机</span>
                  </button>
                </div>
                <p className="cap-legal">
                  <Info size={11} /> 取景为手机摄像头实时预览：按所选外观在低分辨率下做 LUT 近似（颗粒 / 暗角为近似效果，非成片画质）；按下快门后以全分辨率烘焙同一外观与强度（真实 33³ LUT + 颗粒 + 暗角）。不是 Sony 相机取景，也不写入相机。高分辨率直拍可能在本机读取白名单摄影 EXIF（不读 GPS、不上传）；缺失字段不编造。原片只存本机图库，交付的成片不写 EXIF / GPS。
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
            disabled={motionRecording}
            onChange={(e) => void handleFallbackFile(e.target.files?.[0], 'camera')}
          />
          <input
            ref={pickInputRef}
            className="cap-file"
            type="file"
            accept="image/*"
            aria-label="从相册选一张"
            disabled={motionRecording}
            onChange={(e) => void handleFallbackFile(e.target.files?.[0], 'album')}
          />
        </>
      ) : null}

      {result ? (
        <div className="cap-result">
          <header className="cap-result-top">
            <button type="button" className="cap-top-btn is-dark" onClick={handleClose} aria-label="关闭">
              <ChevronLeft size={22} strokeWidth={1.8} />
            </button>
            <div className="cap-top-title is-dark">
              <b>{result.edited ? `已直出 · ${result.lookName}` : '已直出原片'}</b>
              <span className="mono">DIRECT RESULT</span>
            </div>
            <span style={{ width: 40 }} />
          </header>

          <div className="cap-result-scroll hide-scrollbar">
            <div className={`cap-result-img-wrap ${result.developReveal ? 'is-develop-reveal' : ''}`}>
              <img src={result.previewUrl} alt={result.title} draggable={false} />
              {result.motion ? (
                <video
                  ref={resultVideoRef}
                  className={`cap-result-video ${resultVideoPlaying ? 'is-visible' : ''}`}
                  src={result.motionUrl}
                  playsInline
                  muted
                  loop
                  preload="metadata"
                  aria-label="动态视频预览"
                  onError={notifyMotionDecodeError}
                  onPlay={() => setResultVideoPlaying(true)}
                  onPause={() => setResultVideoPlaying(false)}
                />
              ) : null}
              <span className="pill pill-cream-outline pill-mono cap-result-badge">
                <Check size={10} /> {result.edited ? '创意外观已烘焙' : '原片'}
              </span>
              {result.motion ? (
                <span className="pill pill-mono cap-result-motion-badge">
                  <Video size={10} /> 动态
                </span>
              ) : null}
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
                <Info size={12} /> 已存入「我的图库」：原片保留为「{result.fromAlbum ? '相册原片' : '直拍原片'}」，直出成片可作为作品继续调整或加边框。原片只存本机图库；交付的成片不写 EXIF / GPS。
              </p>
            </div>

            {result.motion ? (
              <section className="cap-result-motion" aria-label="动态照片">
                <div className="cap-result-motion-head">
                  <span className="pill pill-accent pill-mono">
                    <Video size={10} /> 动态
                  </span>
                  <span className="cap-result-motion-meta mono">
                    {`${(Math.max(0, result.motion.durationMs) / 1000).toFixed(1)}s · ${(result.motion.mime || '').split(';')[0]}${result.motion.width && result.motion.height ? ` · ${result.motion.width}×${result.motion.height}` : ''}`}
                  </span>
                </div>
                <p className="cap-result-motion-title">App 内动态照片（静帧 + 短动态视频）</p>
                <p className="cap-result-motion-copy">
                  静帧与动态视频分开保存在「我的图库」；不是系统 Live Photo，也不保证系统相册识别为动态照片。
                </p>
                <div className="cap-result-motion-actions">
                  <button
                    type="button"
                    className="btn btn-cream-outline btn-sm"
                    onClick={() => void toggleResultMotion()}
                    disabled={!result.motionUrl}
                  >
                    {resultVideoPlaying ? <Pause size={14} /> : <Play size={14} />}
                    {resultVideoPlaying ? '暂停' : '播放动态'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-cream-outline btn-sm"
                    onClick={() => void saveResultMotion()}
                    disabled={motionSaving}
                  >
                    <Download size={14} />
                    {motionSaving ? '正在保存…' : '保存动态视频'}
                  </button>
                </div>
              </section>
            ) : null}

            {result.motionNotice ? (
              <div className="cap-result-motion-notice" role="status">
                <Info size={13} /> {result.motionNotice}
              </div>
            ) : null}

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
              <button type="button" className="cap-result-done" onClick={handleClose}>
                完成 · 返回
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {paramsOpen && !result ? (
        <CaptureParamsSheet
          params={params}
          capabilities={capabilities}
          readback={readback}
          notice={paramsNotice ?? lastError}
          onChange={handleParamsChange}
          onReset={handleResetParams}
          onClose={() => updateParamsOpen(false)}
        />
      ) : null}
    </div>
  );
}
