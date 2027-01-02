import {
  buildLookLut,
  composeLut,
  isNeutralAdjustments,
  type Adjustments,
  type ColorParams,
  type LookTextureParams,
} from './color';
import { renderRgbaBuffer, renderRgbaBufferAsync, type EffectOptions } from './cpu';
import { resampleLut, type Lut3D } from './cube';

export type { EffectOptions } from './cpu';
export { hashString, normalizeSeed } from './cpu';

export interface PreviewSource {
  imageData: ImageData;
  width: number;
  height: number;
  aspect: number;
  naturalWidth: number;
  naturalHeight: number;
}

/* ---------- image loading ---------- */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    if (!src.startsWith('blob:') && !src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败，请确认文件格式为 JPEG / PNG / WebP'));
    img.src = src;
  });
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Load an image and scale it so its long edge is at most `maxEdge`. */
export async function loadPreviewSource(src: string, maxEdge = 1200): Promise<PreviewSource> {
  const img = await loadImage(src);
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  const scale = Math.min(1, maxEdge / Math.max(nw, nh));
  const w = Math.max(1, Math.round(nw * scale));
  const h = Math.max(1, Math.round(nh * scale));
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('当前设备不支持 Canvas 2D 渲染');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  return { imageData, width: w, height: h, aspect: w / h, naturalWidth: nw, naturalHeight: nh };
}

/** Synchronous render of an ImageData buffer (live preview & small thumbs). */
export function renderImageData(image: ImageData, opts: EffectOptions): ImageData {
  const out = renderRgbaBuffer(image.data, image.width, image.height, opts);
  return new ImageData(out as unknown as Uint8ClampedArray<ArrayBuffer>, image.width, image.height);
}

/** Chunked async render that yields to the main thread and reports progress. */
export async function renderImageDataAsync(
  image: ImageData,
  opts: EffectOptions,
  onProgress?: (progress: number) => void,
): Promise<ImageData> {
  const out = await renderRgbaBufferAsync(image.data, image.width, image.height, opts, onProgress);
  return new ImageData(out as unknown as Uint8ClampedArray<ArrayBuffer>, image.width, image.height);
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/jpeg', quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('图片编码失败，请重试或选择较低分辨率'));
      },
      type,
      quality,
    );
  });
}

export function imageDataToCanvas(data: ImageData): HTMLCanvasElement {
  const c = makeCanvas(data.width, data.height);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('当前设备不支持 Canvas 2D');
  ctx.putImageData(data, 0, 0);
  return c;
}

export interface ExportResult {
  blob: Blob;
  previewBlob: Blob;
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
}

export interface ExportOptions {
  src: string;
  lut: Lut3D;
  intensity: number;
  grain: number;
  vignette: number;
  seed?: number | string;
  /** Optional spatial texture (halation/bloom, grain size/chroma, vignette softness). */
  texture?: LookTextureParams;
  /** Long edge cap for the exported file; undefined = original (capped at 4096) */
  maxEdge?: number;
  /** Hard cap for original-size export (defaults to 4096) */
  originalCap?: number;
  quality?: number;
  onProgress?: (progress: number) => void;
  onStage?: (stage: 'load' | 'render' | 'encode' | 'preview') => void;
}

/**
 * Full quality export. Loads the original at full resolution (bounded to
 * `originalCap`), renders with the final LUT and film effects, then encodes
 * JPEG + a small preview for the in-app library.
 */
export async function exportRenderedPhoto(opts: ExportOptions): Promise<ExportResult> {
  opts.onStage?.('load');
  opts.onProgress?.(0.02);
  const img = await loadImage(opts.src);
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  const cap = opts.originalCap ?? 4096;
  const targetLong = opts.maxEdge ? Math.min(opts.maxEdge, Math.max(nw, nh)) : Math.min(Math.max(nw, nh), cap);
  const scale = targetLong / Math.max(nw, nh);
  const w = Math.max(1, Math.round(nw * scale));
  const h = Math.max(1, Math.round(nh * scale));
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('当前设备不支持 Canvas 2D 渲染');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  const source = ctx.getImageData(0, 0, w, h);
  opts.onStage?.('render');
  const outData = await renderImageDataAsync(
    source,
    {
      lut: opts.lut,
      intensity: opts.intensity,
      grain: opts.grain,
      vignette: opts.vignette,
      seed: opts.seed,
      texture: opts.texture,
    },
    (p) => opts.onProgress?.(0.05 + p * 0.82),
  );
  const outCanvas = imageDataToCanvas(outData);
  opts.onStage?.('encode');
  const quality = opts.quality ?? 0.92;
  const blob = await canvasToBlob(outCanvas, 'image/jpeg', quality);
  opts.onProgress?.(0.95);
  opts.onStage?.('preview');
  const preview = await makePreviewBlob(outCanvas, 960, 0.8);
  opts.onProgress?.(1);
  return { blob, previewBlob: preview, width: w, height: h, naturalWidth: nw, naturalHeight: nh };
}

async function makePreviewBlob(canvas: HTMLCanvasElement, maxEdge: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxEdge / Math.max(canvas.width, canvas.height));
  const c = makeCanvas(canvas.width * scale, canvas.height * scale);
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, c.width, c.height);
  }
  return canvasToBlob(c, 'image/jpeg', quality);
}

/**
 * Resolve the final LUT for a look + adjustments:
 *  - `look` builds the base LUT (recipes, generated LUT packs, custom recipes)
 *  - `baseLut` overrides (imported/custom `.cube`)
 */
export function buildFinalLut(input: {
  look?: ColorParams;
  baseLut?: Lut3D | null;
  adjustments?: Adjustments | null;
  size?: number;
}): Lut3D {
  const size = input.size ?? 33;
  let base: Lut3D;
  if (input.baseLut) {
    base = input.baseLut.size === size ? input.baseLut : resampleLut(input.baseLut, size);
  } else {
    base = buildLookLut(input.look ?? {}, size);
  }
  if (!input.adjustments || isNeutralAdjustments(input.adjustments)) return base;
  return composeLut(base, input.adjustments, size);
}

/** Render a processed image to a JPEG blob at a bounded size (used for cards & thumbs). */
export async function renderPhotoToBlob(opts: {
  src: string;
  look?: ColorParams;
  baseLut?: Lut3D | null;
  adjustments?: Adjustments | null;
  intensity: number;
  grain: number;
  vignette: number;
  seed?: number | string;
  texture?: LookTextureParams;
  maxWidth: number;
  quality?: number;
}): Promise<Blob> {
  const img = await loadImage(opts.src);
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  const scale = Math.min(1, opts.maxWidth / Math.max(nw, nh));
  const w = Math.max(1, Math.round(nw * scale));
  const h = Math.max(1, Math.round(nh * scale));
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('当前设备不支持 Canvas 2D');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  const src = ctx.getImageData(0, 0, w, h);
  const lut = buildFinalLut({ look: opts.look, baseLut: opts.baseLut, adjustments: opts.adjustments });
  const out = renderImageData(src, {
    lut,
    intensity: opts.intensity,
    grain: opts.grain,
    vignette: opts.vignette,
    seed: opts.seed,
    texture: opts.texture,
  });
  return canvasToBlob(imageDataToCanvas(out), 'image/jpeg', opts.quality ?? 0.86);
}

/** Downscale + encode an existing Blob as a JPEG preview (for user uploads). */
export async function blobToPreview(src: string, maxEdge = 1200): Promise<{ blob: Blob; width: number; height: number; aspect: number }> {
  const img = await loadImage(src);
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  const scale = Math.min(1, maxEdge / Math.max(nw, nh));
  const w = Math.max(1, Math.round(nw * scale));
  const h = Math.max(1, Math.round(nh * scale));
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前设备不支持 Canvas 2D');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.86);
  return { blob, width: w, height: h, aspect: w / h };
}
