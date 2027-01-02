import { resolveOrientedAspectRatio, type CaptureAspect } from '../camera/params';
import type { Lut3D } from './cube';
import { createLivePreviewRenderer, type LivePreviewMode, type LivePreviewRenderer } from './livePreview';

export const MOTION_RECORDER_MIME_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4',
  'video/webm;codecs=vp8,opus',
  'video/webm;codecs=vp8',
  'video/webm',
] as const;

export interface MotionLookOptions {
  lut: Lut3D;
  intensity: number;
  grain: number;
  vignette: number;
  seed?: number | string;
}

export interface MotionRecorderOptions {
  video: HTMLVideoElement;
  aspect: CaptureAspect;
  facing: 'environment' | 'user';
  /** null/undefined = original look (draw the cropped frame directly). */
  look?: MotionLookOptions | null;
  durationMs?: number;
  sourceTrack?: MediaStreamTrack | null;
}

export type MotionRendererMode = 'original' | LivePreviewMode;

export interface MotionRecorderDebug {
  mime: string | null;
  width: number;
  height: number;
  dimensions: { width: number; height: number };
  durationMs: number;
  renderedFrames: number;
  rendererMode: MotionRendererMode;
}

export interface MotionRecorderResult {
  blob: Blob;
  mime: string;
  durationMs: number;
  width: number;
  height: number;
  hasAudio: false;
  renderedFrames: number;
  rendererMode: MotionRendererMode;
}

export interface MotionRecorderSession {
  readonly done: Promise<MotionRecorderResult | null>;
  readonly mime: string;
  readonly width: number;
  readonly height: number;
  stop(reason?: string): Promise<MotionRecorderResult | null>;
  cancel(): void;
  getDebug(): MotionRecorderDebug;
}

type FrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: (now: number, metadata: unknown) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

type CanvasWithCapture = HTMLCanvasElement & {
  captureStream?: (frameRate?: number) => MediaStream;
};

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function roundEven(value: number): number {
  const rounded = Math.max(2, Math.round(value));
  return rounded % 2 === 0 ? rounded : rounded + 1;
}

function targetDimensions(aspect: CaptureAspect, srcW: number, srcH: number): { width: number; height: number } {
  const ratio = resolveOrientedAspectRatio(aspect, srcW, srcH);
  const shortEdge = 720;
  let width: number;
  let height: number;
  if (ratio >= 1) {
    height = shortEdge;
    width = Math.max(shortEdge, Math.round(shortEdge * ratio));
  } else {
    width = shortEdge;
    height = Math.max(shortEdge, Math.round(shortEdge / ratio));
  }
  return { width: roundEven(width), height: roundEven(height) };
}

export function startMotionRecording(options: MotionRecorderOptions): MotionRecorderSession | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  const video = options.video;
  if (!video || !(video.videoWidth > 0) || !(video.videoHeight > 0)) return null;
  const MediaRecorderCtor = (globalThis as { MediaRecorder?: typeof MediaRecorder }).MediaRecorder;
  if (typeof MediaRecorderCtor !== 'function') return null;

  const srcW = video.videoWidth;
  const srcH = video.videoHeight;
  let outW: number;
  let outH: number;
  let targetRatio: number;
  if (options.aspect === '65:24') {
    // Fixed even panorama output while cropping the source with the exact 65:24 ratio.
    outW = 1280;
    outH = 472;
    targetRatio = 65 / 24;
  } else {
    const dims = targetDimensions(options.aspect, srcW, srcH);
    outW = dims.width;
    outH = dims.height;
    targetRatio = outW / outH;
  }
  let cropW = srcW;
  let cropH = srcH;
  if (srcW / srcH > targetRatio + 1e-6) {
    cropH = srcH;
    cropW = srcH * targetRatio;
  } else if (srcW / srcH < targetRatio - 1e-6) {
    cropW = srcW;
    cropH = srcW / targetRatio;
  }
  cropW = Math.max(1, Math.min(srcW, cropW));
  cropH = Math.max(1, Math.min(srcH, cropH));
  const sx = Math.max(0, (srcW - cropW) / 2);
  const sy = Math.max(0, (srcH - cropH) / 2);

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = outW;
  cropCanvas.height = outH;
  const cropCtx = cropCanvas.getContext('2d', { alpha: false });
  if (!cropCtx) {
    cropCanvas.width = 0;
    cropCanvas.height = 0;
    return null;
  }
  cropCtx.imageSmoothingEnabled = true;
  cropCtx.imageSmoothingQuality = 'high';

  const recordingCanvas = document.createElement('canvas');
  recordingCanvas.width = outW;
  recordingCanvas.height = outH;

  const look = options.look ?? null;
  let renderer: LivePreviewRenderer | null = null;
  let rendererMode: MotionRendererMode = 'original';
  let recCtx: CanvasRenderingContext2D | null = null;
  if (look) {
    try {
      renderer = createLivePreviewRenderer(recordingCanvas);
    } catch {
      renderer = null;
    }
    if (!renderer || renderer.mode === 'off') {
      try {
        renderer?.dispose();
      } catch {
        /* noop */
      }
      cropCanvas.width = 0;
      cropCanvas.height = 0;
      recordingCanvas.width = 0;
      recordingCanvas.height = 0;
      return null;
    }
    renderer.resize(outW, outH);
    rendererMode = renderer.mode;
  } else {
    recCtx = recordingCanvas.getContext('2d', { alpha: false });
    if (!recCtx) {
      cropCanvas.width = 0;
      cropCanvas.height = 0;
      recordingCanvas.width = 0;
      recordingCanvas.height = 0;
      return null;
    }
    recCtx.imageSmoothingEnabled = true;
    recCtx.imageSmoothingQuality = 'high';
  }

  let renderedFrames = 0;
  const drawFrame = () => {
    cropCtx.save();
    cropCtx.imageSmoothingEnabled = true;
    cropCtx.imageSmoothingQuality = 'high';
    if (options.facing === 'user') {
      cropCtx.translate(outW, 0);
      cropCtx.scale(-1, 1);
    }
    cropCtx.drawImage(video, sx, sy, cropW, cropH, 0, 0, outW, outH);
    cropCtx.restore();
    if (renderer && look) {
      renderer.render(cropCanvas, {
        lut: look.lut,
        intensity: look.intensity,
        grain: look.grain,
        vignette: look.vignette,
        seed: look.seed,
      });
      rendererMode = renderer.mode;
      if (renderer.mode === 'off') throw new Error('motion renderer unavailable');
    } else {
      if (!recCtx) throw new Error('motion recording canvas unavailable');
      recCtx.drawImage(cropCanvas, 0, 0, outW, outH);
    }
    renderedFrames++;
  };

  try {
    drawFrame();
  } catch {
    try {
      renderer?.dispose();
    } catch {
      /* noop */
    }
    cropCanvas.width = 0;
    cropCanvas.height = 0;
    recordingCanvas.width = 0;
    recordingCanvas.height = 0;
    return null;
  }

  let canvasStream: MediaStream | null = null;
  try {
    const capture = (recordingCanvas as CanvasWithCapture).captureStream;
    if (typeof capture !== 'function') throw new Error('captureStream unavailable');
    canvasStream = capture.call(recordingCanvas, 30);
  } catch {
    canvasStream = null;
  }
  if (!canvasStream) {
    try {
      renderer?.dispose();
    } catch {
      /* noop */
    }
    cropCanvas.width = 0;
    cropCanvas.height = 0;
    recordingCanvas.width = 0;
    recordingCanvas.height = 0;
    return null;
  }
  try {
    canvasStream.getAudioTracks().forEach((track) => track.stop());
  } catch {
    /* noop */
  }
  const canvasVideoTrack = canvasStream.getVideoTracks()[0] ?? null;
  if (!canvasVideoTrack) {
    try {
      canvasStream.getTracks().forEach((track) => track.stop());
    } catch {
      /* noop */
    }
    try {
      renderer?.dispose();
    } catch {
      /* noop */
    }
    cropCanvas.width = 0;
    cropCanvas.height = 0;
    recordingCanvas.width = 0;
    recordingCanvas.height = 0;
    return null;
  }

  let recorder: MediaRecorder | null = null;
  let actualMime = '';
  let chunks: Blob[] = [];
  let startedAt = 0;
  let finalDurationMs = 0;
  let settled = false;
  let cancelled = false;
  let failed = false;
  let stopping = false;
  let stopReason = '';
  let timer: ReturnType<typeof setTimeout> | null = null;
  let scheduleHandle: number | null = null;
  let scheduleKind: 'rvfc' | 'raf' | null = null;
  const listenerCleanups: Array<() => void> = [];
  let resolveDone!: (value: MotionRecorderResult | null) => void;
  const done = new Promise<MotionRecorderResult | null>((resolve) => {
    resolveDone = resolve;
  });

  const rvfcVideo = video as FrameVideo;
  let useRvfc =
    typeof rvfcVideo.requestVideoFrameCallback === 'function' &&
    typeof rvfcVideo.cancelVideoFrameCallback === 'function';
  let lastDrawAt = 0;

  function stopScheduler(): void {
    const handle = scheduleHandle;
    const kind = scheduleKind;
    scheduleHandle = null;
    scheduleKind = null;
    if (handle == null) return;
    try {
      if (kind === 'rvfc' && typeof rvfcVideo.cancelVideoFrameCallback === 'function') {
        rvfcVideo.cancelVideoFrameCallback(handle);
      } else if (kind === 'raf' && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(handle);
      }
    } catch {
      /* noop */
    }
  }

  function teardown(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    stopScheduler();
    for (const cleanup of listenerCleanups.splice(0)) {
      try {
        cleanup();
      } catch {
        /* noop */
      }
    }
    const activeRecorder = recorder;
    recorder = null;
    if (activeRecorder) {
      try {
        activeRecorder.ondataavailable = null;
        activeRecorder.onerror = null;
        activeRecorder.onstop = null;
      } catch {
        /* noop */
      }
    }
    try {
      renderer?.dispose();
    } catch {
      /* noop */
    }
    renderer = null;
    try {
      canvasStream?.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          /* noop */
        }
      });
    } catch {
      /* noop */
    }
    canvasStream = null;
    try {
      cropCanvas.width = 0;
      cropCanvas.height = 0;
    } catch {
      /* noop */
    }
    try {
      recordingCanvas.width = 0;
      recordingCanvas.height = 0;
    } catch {
      /* noop */
    }
  }

  function stopRecorderOnly(): void {
    const active = recorder;
    if (!active) return;
    try {
      active.ondataavailable = null;
      active.onerror = null;
      active.onstop = null;
    } catch {
      /* noop */
    }
    try {
      if (active.state !== 'inactive') active.stop();
    } catch {
      /* noop */
    }
  }

  function finalize(): void {
    if (settled) return;
    settled = true;
    finalDurationMs = Math.max(0, Math.round(nowMs() - startedAt));
    const mime = actualMime || recorder?.mimeType || MOTION_RECORDER_MIME_CANDIDATES[0];
    let blob: Blob | null = null;
    try {
      blob = new Blob(chunks, { type: mime });
    } catch {
      blob = null;
    }
    chunks = [];
    teardown();
    if (!blob || blob.size <= 0) {
      resolveDone(null);
      return;
    }
    resolveDone({
      blob,
      mime,
      durationMs: finalDurationMs,
      width: outW,
      height: outH,
      hasAudio: false,
      renderedFrames,
      rendererMode,
    });
  }

  function fail(): void {
    if (settled) return;
    settled = true;
    failed = true;
    finalDurationMs = Math.max(0, Math.round(nowMs() - startedAt));
    chunks = [];
    stopRecorderOnly();
    teardown();
    resolveDone(null);
  }

  function cancel(): void {
    if (settled) return;
    settled = true;
    cancelled = true;
    finalDurationMs = Math.max(0, Math.round(nowMs() - startedAt));
    chunks = [];
    stopRecorderOnly();
    teardown();
    resolveDone(null);
  }

  function stopNow(reason = 'close'): Promise<MotionRecorderResult | null> {
    if (settled) return done;
    if (stopping) return done;
    stopping = true;
    stopReason = reason;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    stopScheduler();
    const active = recorder;
    if (!active || active.state === 'inactive') {
      finalize();
      return done;
    }
    try {
      active.stop();
    } catch {
      fail();
    }
    return done;
  }

  function scheduleNext(): void {
    if (settled || stopping || scheduleHandle != null) return;
    if (document.hidden) return;
    if (useRvfc && typeof rvfcVideo.requestVideoFrameCallback === 'function') {
      try {
        scheduleKind = 'rvfc';
        const handle = rvfcVideo.requestVideoFrameCallback(() => {
          scheduleHandle = null;
          scheduleKind = null;
          onTick();
        });
        if (typeof handle === 'number') {
          scheduleHandle = handle;
          return;
        }
        scheduleHandle = null;
        scheduleKind = null;
        useRvfc = false;
      } catch {
        useRvfc = false;
        scheduleHandle = null;
        scheduleKind = null;
      }
    }
    if (typeof requestAnimationFrame !== 'function') return;
    try {
      scheduleKind = 'raf';
      scheduleHandle = requestAnimationFrame(() => {
        scheduleHandle = null;
        scheduleKind = null;
        onTick();
      });
    } catch {
      scheduleHandle = null;
      scheduleKind = null;
    }
  }

  function onTick(): void {
    if (settled || stopping) return;
    if (document.hidden) {
      void stopNow('hidden');
      return;
    }
    const now = nowMs();
    if (now - lastDrawAt >= 1000 / 30 - 2) {
      try {
        drawFrame();
      } catch {
        fail();
        return;
      }
      lastDrawAt = now;
    }
    scheduleNext();
  }

  function getDebug(): MotionRecorderDebug {
    const durationMs = settled
      ? finalDurationMs
      : startedAt > 0
        ? Math.max(0, Math.round(nowMs() - startedAt))
        : 0;
    return {
      mime: actualMime || null,
      width: outW,
      height: outH,
      dimensions: { width: outW, height: outH },
      durationMs,
      renderedFrames,
      rendererMode,
    };
  }

  // Probe MIME candidates in strict order; a construct/start failure tries the next.
  let startedAtCandidate = 0;
  for (const candidate of MOTION_RECORDER_MIME_CANDIDATES) {
    let supported = true;
    try {
      if (typeof MediaRecorderCtor.isTypeSupported === 'function') {
        supported = MediaRecorderCtor.isTypeSupported(candidate);
      }
    } catch {
      supported = false;
    }
    if (!supported) continue;
    let active: MediaRecorder | null = null;
    try {
      active = new MediaRecorderCtor(canvasStream, { mimeType: candidate });
      const candidateStart = nowMs();
      active.start();
      recorder = active;
      actualMime = active.mimeType || candidate;
      startedAtCandidate = candidateStart;
      break;
    } catch {
      if (active) {
        try {
          if (active.state !== 'inactive') active.stop();
        } catch {
          /* noop */
        }
      }
      recorder = null;
    }
  }

  if (!recorder) {
    teardown();
    return null;
  }

  startedAt = startedAtCandidate;
  lastDrawAt = startedAt;
  const activeRecorder = recorder;
  activeRecorder.ondataavailable = (event: BlobEvent) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };
  activeRecorder.onerror = () => {
    if (!settled) fail();
  };
  activeRecorder.onstop = () => {
    if (settled) return;
    if (failed || cancelled) {
      fail();
      return;
    }
    finalize();
  };

  const onVisibility = () => {
    if (document.hidden) void stopNow('hidden');
  };
  document.addEventListener('visibilitychange', onVisibility);
  listenerCleanups.push(() => document.removeEventListener('visibilitychange', onVisibility));
  const onPageHide = () => {
    void stopNow('pagehide');
  };
  window.addEventListener('pagehide', onPageHide);
  listenerCleanups.push(() => window.removeEventListener('pagehide', onPageHide));

  const addTrackEnded = (track: MediaStreamTrack | null | undefined) => {
    if (!track || typeof track.addEventListener !== 'function') return;
    const handler = () => {
      void stopNow('track-ended');
    };
    track.addEventListener('ended', handler);
    listenerCleanups.push(() => track.removeEventListener('ended', handler));
  };
  addTrackEnded(canvasVideoTrack);
  if (options.sourceTrack) {
    addTrackEnded(options.sourceTrack);
  } else {
    const source = video.srcObject as MediaStream | null;
    if (source && typeof source.getVideoTracks === 'function') {
      addTrackEnded(source.getVideoTracks()[0] ?? null);
    }
  }

  const targetDuration =
    typeof options.durationMs === 'number' && Number.isFinite(options.durationMs) && options.durationMs > 0
      ? options.durationMs
      : 2500;
  timer = setTimeout(() => {
    void stopNow('timeout');
  }, targetDuration);

  scheduleNext();

  return {
    done,
    get mime() {
      return actualMime;
    },
    get width() {
      return outW;
    },
    get height() {
      return outH;
    },
    stop: (reason?: string) => stopNow(reason ?? 'close'),
    cancel,
    getDebug,
  };
}
