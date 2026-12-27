import type { LibraryEdit, LibraryItem, LibraryPhoto, PhotoMeta, SourceRef } from '../types';
import { SAMPLE_BY_ID, sampleUrl } from './samples';

export function sampleSrcById(sampleId: string): string | undefined {
  const s = SAMPLE_BY_ID[sampleId];
  return s ? sampleUrl(s.file) : undefined;
}

/** Display (grid/detail) source for a library item. Prefer optimised previews. */
export function resolveItemDisplaySrc(item: LibraryItem, blobUrls: Record<string, string>): string | undefined {
  if (item.kind === 'edit') {
    if (item.previewKey && blobUrls[item.previewKey]) return blobUrls[item.previewKey];
    return undefined;
  }
  if (item.sampleId) return sampleSrcById(item.sampleId);
  const key = item.previewKey ?? item.blobKey;
  return key ? blobUrls[key] : undefined;
}

/** Full-quality original source for a library photo (used for editing & export). */
export function resolvePhotoOriginalSrc(item: LibraryPhoto, blobUrls: Record<string, string>): string | undefined {
  if (item.sampleId) return sampleSrcById(item.sampleId);
  if (item.blobKey && blobUrls[item.blobKey]) return blobUrls[item.blobKey];
  if (item.blobKey) return undefined;
  return undefined;
}

export interface ResolvedSource {
  src: string;
  /** same as src for uploads; sample URL for built-in samples */
  sampleId?: string;
  width: number;
  height: number;
  meta?: PhotoMeta;
  /** if the source is an imported local photo, the library item id */
  libraryPhotoId?: string;
}

/**
 * Resolve an editor source reference to a usable original image.
 * `library` item refs are followed one level if they point at an edit.
 */
export function resolveSourceRef(
  ref: SourceRef,
  library: LibraryItem[],
  blobUrls: Record<string, string>,
): ResolvedSource | null {
  if (ref.kind === 'sample') {
    const s = SAMPLE_BY_ID[ref.sampleId];
    if (!s) return null;
    return {
      src: sampleUrl(s.file),
      sampleId: s.id,
      width: s.width,
      height: s.height,
      meta: s.meta,
    };
  }
  const item = library.find((i) => i.id === ref.itemId);
  if (!item) return null;
  if (item.kind === 'photo') {
    const src = resolvePhotoOriginalSrc(item, blobUrls);
    if (!src) return null;
    return {
      src,
      sampleId: item.sampleId,
      libraryPhotoId: item.id,
      width: item.width,
      height: item.height,
      meta: item.meta,
    };
  }
  // edit item: resolve its original source
  return resolveSourceRef(item.sourceRef, library, blobUrls);
}

/** Resolve the original source an edit was made from. */
export function resolveEditOriginal(
  edit: LibraryEdit,
  library: LibraryItem[],
  blobUrls: Record<string, string>,
): ResolvedSource | null {
  return resolveSourceRef(edit.sourceRef, library, blobUrls);
}

export function formatShutter(seconds: number | undefined): string {
  if (!seconds) return '—';
  if (seconds >= 0.5) return `${seconds.toFixed(seconds >= 10 ? 0 : 1)}s`;
  return `1/${Math.round(1 / seconds)}s`;
}

export function formatAperture(f: number | undefined): string {
  if (!f) return '—';
  return `f/${f.toFixed(1).replace(/\.0$/, '')}`;
}

export function formatFocal(focal: number | undefined): string {
  if (!focal) return '—';
  return `${Math.round(focal)}mm`;
}

export function formatPhotoDate(iso: string | undefined, style: 'short' | 'long' = 'short'): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (style === 'short') {
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  }
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export function formatDateLong(d: Date = new Date()): string {
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} · ${weekdays[d.getDay()]}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function sanitizeFileName(name: string): string {
  return name
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || 'Atelier67';
}

export function makeEditFileName(sourceName: string, label: string): string {
  const base = sourceName.replace(/\.[a-z0-9]+$/i, '');
  const cleanLabel = label.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]+/g, '') || 'Look';
  return `${base}_Atelier67_${cleanLabel}.jpg`;
}

export function exifFromItem(item: LibraryPhoto | LibraryEdit | undefined): PhotoMeta | undefined {
  return item?.meta;
}
