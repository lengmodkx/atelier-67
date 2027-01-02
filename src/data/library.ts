import type {
  LibraryEdit,
  LibraryItem,
  LibraryPhoto,
  MotionClipMeta,
  PhotoMeta,
  SourceRef,
} from '../types';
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

export interface ResolvedMotionClip {
  motion: MotionClipMeta;
  origin: 'own' | 'source';
}

/**
 * Resolve the motion clip shown in PhotoSheet. An edit owns its clip when it
 * baked one; otherwise follow sourceRef through edits (cycle-safe) to find
 * the original photo's clip and label it as not adjusted.
 */
export function resolveItemMotion(
  item: LibraryItem,
  library: LibraryItem[],
): ResolvedMotionClip | null {
  if (item.motion) return { motion: item.motion, origin: 'own' };
  if (item.kind !== 'edit') return null;
  const visited = new Set<string>([item.id]);
  let ref: SourceRef = item.sourceRef;
  for (;;) {
    if (ref.kind === 'sample') return null;
    const nextId = ref.itemId;
    if (visited.has(nextId)) return null;
    visited.add(nextId);
    const next = library.find((candidate) => candidate.id === nextId);
    if (!next) return null;
    if (next.motion) return { motion: next.motion, origin: 'source' };
    if (next.kind === 'photo') return null;
    ref = next.sourceRef;
  }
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

/* ------------------------------------------------------------------ */
/*  Photo metadata provenance — shared by Frame Studio & PhotoSheet.   */
/*  Resolved from library records (never from blob URLs / hydration).  */
/* ------------------------------------------------------------------ */

export type PhotoMetaSourceKind =
  | 'demo'
  | 'device-exif'
  | 'capture-fallback'
  | 'album-fallback'
  | 'local'
  | 'camera'
  | 'unknown';

export interface PhotoMetaSourceDescription {
  kind: PhotoMetaSourceKind;
  frameBadge: string;
  frameHint: string;
  photoSheetNote: string;
}

const PHOTO_META_SOURCE_COPY: Record<
  PhotoMetaSourceKind,
  Omit<PhotoMetaSourceDescription, 'kind'>
> = {
  demo: {
    frameBadge: '演示样片参数',
    frameHint:
      '当前照片是演示样片：相机与拍摄参数为演示数据，并非原图 EXIF。可自由修改，只影响边框文字，不改原片与图库。',
    photoSheetNote: '演示拍摄参数',
  },
  'device-exif': {
    frameBadge: '手机直拍 EXIF',
    frameHint:
      '手机直拍 EXIF：在本机读取白名单摄影字段（不读取 GPS）；缺失字段显示未记录，可点击补全。只影响边框文字，不改原片与图库。',
    photoSheetNote: '手机直拍 EXIF',
  },
  'capture-fallback': {
    frameBadge: 'App 拍摄记录',
    frameHint:
      'App 拍摄记录：未读取到手机相机 EXIF，焦距 / 光圈 / 快门 / ISO 未记录，不编造；可点击补全，只影响边框文字。',
    photoSheetNote: '手机直拍记录',
  },
  'album-fallback': {
    frameBadge: '手机相册',
    frameHint:
      '手机相册直出记录：不读取原文件 EXIF；焦距 / 光圈 / 快门 / ISO 未记录，不编造；可点击补全，只影响边框文字。',
    photoSheetNote: '相册直出记录',
  },
  local: {
    frameBadge: '本地原片 EXIF',
    frameHint:
      '本地原片 EXIF：读取自原文件；缺失字段显示未记录，可点击补全。只影响边框文字，不改原片与图库。',
    photoSheetNote: '读取自原文件',
  },
  camera: {
    frameBadge: '原片 EXIF',
    frameHint:
      '原片 EXIF：读取自相机原片；缺失字段显示未记录，可点击补全。只影响边框文字，不改原片与图库。',
    photoSheetNote: '读取自原文件',
  },
  unknown: {
    frameBadge: '来源未明',
    frameHint:
      '来源未明：无法确认拍摄参数来源，不编造；可手动补全真实参数，只影响边框文字，不改原片与图库。',
    photoSheetNote: '来源未明',
  },
};

function describeKind(kind: PhotoMetaSourceKind, metaEdited?: boolean): PhotoMetaSourceDescription {
  const base = PHOTO_META_SOURCE_COPY[kind];
  if (!metaEdited) return { kind, ...base };
  return {
    kind,
    frameBadge: '已手动修改',
    frameHint: `已手动修改参数（原始来源：${base.frameBadge}）；只影响边框文字，不改原片与图库。`,
    photoSheetNote: base.photoSheetNote,
  };
}

function hasExifEvidence(meta: PhotoMeta | undefined): boolean {
  if (!meta) return false;
  if (meta.metaSource === 'device-exif') return true;
  if (typeof meta.iso === 'number' && Number.isFinite(meta.iso) && meta.iso > 0) return true;
  return [meta.focal, meta.aperture, meta.shutter].some((raw) => {
    if (typeof raw !== 'string') return false;
    const text = raw.trim();
    if (!text || text === '—' || text === '-') return false;
    const nums = text.match(/\d+(?:\.\d+)?/g);
    if (!nums || nums.length === 0) return false;
    return nums.some((n) => Number(n) > 0);
  });
}

function captureKindFromMeta(meta: PhotoMeta | undefined): PhotoMetaSourceKind {
  if (!meta) return 'capture-fallback';
  if (meta.metaSource === 'album-fallback' || meta.camera?.trim() === '手机相册') {
    return 'album-fallback';
  }
  if (meta.metaSource === 'device-exif') return 'device-exif';
  return 'capture-fallback';
}

function orphanEditKind(edit: LibraryEdit, meta: PhotoMeta | undefined): PhotoMetaSourceKind {
  if (meta?.metaSource === 'album-fallback') return 'album-fallback';
  if (meta?.metaSource === 'device-exif') return 'device-exif';
  if (meta?.metaSource === 'capture-fallback') return 'capture-fallback';
  if (edit.edit.direct) {
    if (meta?.camera?.trim() === '手机相册') return 'album-fallback';
    if (!hasExifEvidence(meta)) return 'capture-fallback';
  }
  return 'unknown';
}

type ProvenanceTrace =
  | { type: 'sample' }
  | { type: 'photo'; photo: LibraryPhoto }
  | { type: 'missing'; cycle?: boolean };

/** Follow edit → edit → photo/sample refs with a visited set to stop cycles. */
function followEditSource(
  edit: LibraryEdit,
  library: LibraryItem[],
  visited: Set<string>,
): ProvenanceTrace {
  let ref: SourceRef = edit.sourceRef;
  for (;;) {
    if (ref.kind === 'sample') return { type: 'sample' };
    const nextId = ref.itemId;
    if (visited.has(nextId)) return { type: 'missing', cycle: true };
    visited.add(nextId);
    const next = library.find((i) => i.id === nextId);
    if (!next) return { type: 'missing' };
    if (next.kind === 'photo') return { type: 'photo', photo: next };
    ref = next.sourceRef;
  }
}

function metaSourceWithoutItem(meta: PhotoMeta): PhotoMetaSourceKind {
  if (meta.metaSource === 'album-fallback' || meta.camera?.trim() === '手机相册') {
    return 'album-fallback';
  }
  if (meta.metaSource === 'device-exif') return 'device-exif';
  if (meta.metaSource === 'capture-fallback') return 'capture-fallback';
  return 'unknown';
}

/**
 * Classify where a photo's metadata came from, independent of blob hydration.
 * Used by both Frame Studio and PhotoSheet so provenance copy stays in sync.
 */
export function describePhotoMetaSource(args: {
  item?: LibraryItem;
  library: LibraryItem[];
  sampleId?: string;
  isDemo?: boolean;
  meta?: PhotoMeta;
  metaEdited?: boolean;
}): PhotoMetaSourceDescription {
  const { item, library } = args;
  const done = (kind: PhotoMetaSourceKind) => describeKind(kind, args.metaEdited);

  if (args.isDemo || args.sampleId) return done('demo');

  if (!item) {
    return done(args.meta ? metaSourceWithoutItem(args.meta) : 'unknown');
  }

  if (item.kind === 'photo') {
    if (item.sampleId) return done('demo');
    if (item.source === 'capture') {
      return done(captureKindFromMeta(item.meta ?? args.meta));
    }
    if (item.source === 'local') return done('local');
    if (item.source === 'camera') return done('camera');
    return done('unknown');
  }

  // Edit record: resolve through its source chain.
  if (item.sourceRef.kind === 'sample') return done('demo');
  const visited = new Set<string>([item.id]);
  const trace = followEditSource(item, library, visited);
  if (trace.type === 'sample') return done('demo');
  if (trace.type === 'photo') {
    const photo = trace.photo;
    if (photo.sampleId) return done('demo');
    if (photo.source === 'capture') {
      return done(captureKindFromMeta(photo.meta ?? item.meta ?? args.meta));
    }
    if (photo.source === 'local') return done('local');
    if (photo.source === 'camera') return done('camera');
    return done('unknown');
  }
  return done(orphanEditKind(item, item.meta ?? args.meta));
}
