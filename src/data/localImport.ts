import exifr from 'exifr';
import { blobToPreview, loadImage } from '../engine/render';
import { formatAperture, formatFocal, formatShutter } from './library';
import type { PhotoMeta } from '../types';

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const ACCEPTED_EXT = /\.(jpe?g|png|webp|avif)$/i;
export const MAX_LOCAL_FILE_MB = 40;

export interface InspectedLocalFile {
  file: File;
  src: string;
  width: number;
  height: number;
  previewBlob: Blob;
  meta: PhotoMeta;
  title: string;
  fileName: string;
}

function cleanModel(model?: string): string | undefined {
  if (!model) return undefined;
  const m = String(model).trim();
  return m.replace(/^SONY\s+/i, '').slice(0, 28);
}

function parseExposure(v: unknown): string | undefined {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return formatShutter(v);
  if (typeof v === 'string' && v.trim()) return v.trim();
  return undefined;
}

export function isSupportedLocalImage(file: File): boolean {
  if (ACCEPTED_TYPES.has(file.type)) return true;
  if (!file.type && ACCEPTED_EXT.test(file.name)) return true;
  return false;
}

export async function inspectLocalFile(file: File): Promise<InspectedLocalFile> {
  if (!isSupportedLocalImage(file)) {
    throw new Error(`「${file.name}」格式暂不支持，请使用 JPEG / PNG / WebP / AVIF`);
  }
  if (file.size > MAX_LOCAL_FILE_MB * 1024 * 1024) {
    throw new Error(`「${file.name}」超过 ${MAX_LOCAL_FILE_MB}MB，请压缩后再导入`);
  }
  const src = URL.createObjectURL(file);
  let width = 0;
  let height = 0;
  try {
    const img = await loadImage(src);
    width = img.naturalWidth || img.width;
    height = img.naturalHeight || img.height;
  } catch {
    URL.revokeObjectURL(src);
    throw new Error(`无法解码「${file.name}」，请转换为 JPEG 后重试（HEIC 请先在相册中导出为 JPEG）`);
  }
  let previewBlob: Blob;
  try {
    const preview = await blobToPreview(src, 1400);
    previewBlob = preview.blob;
  } catch {
    URL.revokeObjectURL(src);
    throw new Error(`无法处理「${file.name}」`);
  }

  let exif: Record<string, unknown> | null = null;
  try {
    exif = (await exifr.parse(file, {
      pick: ['Make', 'Model', 'LensModel', 'FocalLength', 'FNumber', 'ExposureTime', 'ISO', 'DateTimeOriginal'],
      translateValues: true,
      reviveValues: true,
    })) as Record<string, unknown> | null;
  } catch {
    exif = null;
  }

  const camera = cleanModel(exif?.Model as string | undefined) ?? '本地照片';
  const lens = (exif?.LensModel as string | undefined)?.trim() || '未记录镜头';
  const focal = formatFocal(typeof exif?.FocalLength === 'number' ? exif.FocalLength : undefined);
  const aperture = formatAperture(typeof exif?.FNumber === 'number' ? exif.FNumber : undefined);
  const shutter = parseExposure(exif?.ExposureTime) ?? '—';
  const iso = typeof exif?.ISO === 'number' ? Math.round(exif.ISO) : 0;
  let date = new Date(file.lastModified || Date.now()).toISOString();
  const dto = exif?.DateTimeOriginal;
  if (dto instanceof Date && !Number.isNaN(dto.getTime())) date = dto.toISOString();
  else if (typeof dto === 'string' && dto) {
    const d = new Date(dto);
    if (!Number.isNaN(d.getTime())) date = d.toISOString();
  }

  const meta: PhotoMeta = {
    camera,
    lens,
    focal,
    aperture,
    shutter,
    iso,
    date,
  };

  // Android's Photo Picker hands WebView a content URI; some OEM/WebView builds
  // expose only a numeric display name ("49.jpg"). Keep the real file name when
  // it is meaningful, and fall back to a dated title / ASCII export name when it
  // is just digits, so the library never shows a bare number as a photo title.
  const originalName = (file.name || '').trim();
  const extMatch = originalName.match(/\.[a-z0-9]+$/i);
  const ext = (extMatch?.[0] ?? '.jpg').toLowerCase();
  const base = originalName.replace(/\.[a-z0-9]+$/i, '');
  const numericName = !base || /^\d+$/.test(base);
  const when = new Date(date);
  const pad = (n: number) => String(n).padStart(2, '0');
  const title = numericName
    ? `本地照片 · ${pad(when.getMonth() + 1)}.${pad(when.getDate())} ${pad(when.getHours())}:${pad(when.getMinutes())}`
    : base.slice(0, 40) || '本地照片';
  const fileName = numericName
    ? `Atelier67_Local_${when.getFullYear()}${pad(when.getMonth() + 1)}${pad(when.getDate())}_${pad(when.getHours())}${pad(when.getMinutes())}${ext}`
    : originalName;

  return {
    file,
    src,
    width,
    height,
    previewBlob,
    meta,
    title,
    fileName,
  };
}
