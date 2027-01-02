import type { FrameConfig, FrameMetaFields, PhotoMeta } from '../types';
import { FRAME_FORMATS, FRAME_PAPER_BY_ID, FRAME_TEMPLATE_BY_ID } from '../data/frames';
import { friendlyCameraName } from '../data/cameraNames';
import { sanitizeFileName } from '../data/library';

/* ------------------------------------------------------------------ */
/*  Canvas frame renderer — original editorial + film + spec designs.  */
/*  No third-party logos, brand marks or copied templates are used.    */
/* ------------------------------------------------------------------ */

const SERIF = '"Instrument Serif", "Noto Serif SC", serif';
const SERIF_CN = '"Noto Serif SC", "Songti SC", Georgia, serif';
const SANS = '"Instrument Sans", "Noto Sans SC", sans-serif';
const MONO = '"DM Mono", "SFMono-Regular", Consolas, monospace';

const hasCjk = (s: string) => /[\u3400-\u9fff]/.test(s);

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

/* ---------------- metadata helpers ---------------- */

export const FRAME_META_FIELDS: Array<{ key: keyof FrameMetaFields; label: string; placeholder: string }> = [
  { key: 'camera', label: '相机', placeholder: 'Sony α6700' },
  { key: 'lens', label: '镜头', placeholder: 'FE 50mm F1.4 GM' },
  { key: 'focal', label: '焦距', placeholder: '50mm' },
  { key: 'aperture', label: '光圈', placeholder: 'f/1.8' },
  { key: 'shutter', label: '快门', placeholder: '1/1000s' },
  { key: 'iso', label: 'ISO', placeholder: '100' },
  { key: 'date', label: '日期', placeholder: '2026.12.23' },
  { key: 'location', label: '地点', placeholder: '大理 · 洱海' },
];

export function formatFrameDate(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export interface FrameMetaFieldResolution {
  present: boolean;
  value: string;
}

function trimmedMetaString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isDashToken(value: string): boolean {
  return value === '—' || value === '-';
}

/** True for tokens such as `0`, `0mm`, `f/0`, `f/0.0`, `0s`, `0.0s`. */
function isZeroPhotographicToken(value: string): boolean {
  const nums = value.match(/\d+(?:\.\d+)?/g);
  if (!nums || nums.length === 0) return false;
  return nums.every((n) => Number(n) === 0);
}

/**
 * Shared field validity/formatting helper for Frame Studio summary and canvas
 * renderers, keyed by FrameMetaFields. Zero-valued photographic tokens and
 * blank/dash placeholders count as missing; valid values containing zero
 * (50mm, f/1.0, 1/1000s, ISO 100) remain valid.
 */
export function resolveFrameMetaField(
  meta: PhotoMeta | undefined,
  key: keyof FrameMetaFields,
): FrameMetaFieldResolution {
  if (!meta) return { present: false, value: '' };
  switch (key) {
    case 'camera': {
      const raw = trimmedMetaString(meta.camera);
      if (!raw || isDashToken(raw)) return { present: false, value: '' };
      const value = friendlyCameraName(raw).trim();
      if (!value || isDashToken(value)) return { present: false, value: '' };
      return { present: true, value };
    }
    case 'lens': {
      const raw = trimmedMetaString(meta.lens);
      if (!raw || isDashToken(raw)) return { present: false, value: '' };
      return { present: true, value: raw };
    }
    case 'focal':
    case 'aperture':
    case 'shutter': {
      const raw = trimmedMetaString(meta[key]);
      if (!raw || isDashToken(raw) || isZeroPhotographicToken(raw)) {
        return { present: false, value: '' };
      }
      return { present: true, value: raw };
    }
    case 'iso': {
      const iso = meta.iso;
      if (typeof iso !== 'number' || !Number.isFinite(iso) || iso <= 0) {
        return { present: false, value: '' };
      }
      return { present: true, value: String(iso) };
    }
    case 'date': {
      const raw = trimmedMetaString(meta.date);
      if (!raw || isDashToken(raw)) return { present: false, value: '' };
      const formatted = trimmedMetaString(formatFrameDate(raw));
      if (!formatted || isDashToken(formatted)) return { present: false, value: '' };
      return { present: true, value: formatted };
    }
    case 'location': {
      const raw = trimmedMetaString(meta.location);
      if (!raw || isDashToken(raw)) return { present: false, value: '' };
      return { present: true, value: raw };
    }
  }
}

/** One-line EXIF-ish metadata summary, respecting enabled fields. */
export function frameMetaLine(
  meta: PhotoMeta | undefined,
  fields: FrameMetaFields,
  showMeta = true,
): string {
  if (!meta || !showMeta) return '';
  const parts: string[] = [];
  const order: Array<keyof FrameMetaFields> = [
    'camera',
    'lens',
    'focal',
    'aperture',
    'shutter',
    'iso',
    'date',
    'location',
  ];
  for (const key of order) {
    if (!fields[key]) continue;
    const resolved = resolveFrameMetaField(meta, key);
    if (!resolved.present) continue;
    parts.push(key === 'iso' ? `ISO ${resolved.value}` : resolved.value);
  }
  return parts.join('  ·  ');
}

export function makeFrameFileName(title: string, templateName: string, ext: string): string {
  const base = sanitizeFileName(title || 'Atelier67').replace(/-/g, '');
  const tpl = sanitizeFileName(templateName || 'Frame').replace(/-/g, '');
  return `${base}_Atelier67_${tpl}.${ext}`;
}

/* ---------------- image + font loading ---------------- */

export function loadFrameImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('照片加载失败，请换一张'));
    img.src = src;
  });
}

let fontsPromise: Promise<void> | null = null;

export function ensureFrameFonts(): Promise<void> {
  if (!fontsPromise) {
    fontsPromise = (async () => {
      if (typeof document === 'undefined' || !document.fonts) return;
      try {
        await Promise.all([
          document.fonts.load('800 48px "Noto Serif SC"', '边框相机参数一张照片'),
          document.fonts.load('400 48px "Instrument Serif"', 'ATELIER 67'),
          document.fonts.load('500 24px "DM Mono"', 'ISO 100 1/1000s f/1.8'),
          document.fonts.load('500 24px "Instrument Sans"', 'Sony lens 50mm'),
        ]);
        await document.fonts.ready;
      } catch {
        /* fonts remain usable with fallbacks */
      }
    })();
  }
  return fontsPromise;
}

/* ---------------- layout ---------------- */

export interface FrameLayout {
  W: number;
  H: number;
  dark: boolean;
  paper: string;
  text: string;
  muted: string;
  faint: string;
  accent: string;
  margin: number;
  photoX: number;
  photoY: number;
  photoW: number;
  photoH: number;
  film: boolean;
  topBand: number;
  botBand: number;
  bottomTop: number;
  bottomH: number;
}

function layoutForWidth(W: number, imgW: number, imgH: number, cfg: FrameConfig): FrameLayout {
  const paper = FRAME_PAPER_BY_ID[cfg.paper] ?? FRAME_PAPER_BY_ID.paper;
  const dark = paper.dark;
  const text = cfg.ink === 'accent' ? (dark ? '#F2542D' : '#C93D20') : dark ? '#F4EFE4' : '#14120F';
  const accent = dark ? '#F2542D' : '#C93D20';
  const muted = hexToRgba(text, dark ? 0.68 : 0.62);
  const faint = hexToRgba(text, dark ? 0.22 : 0.16);
  const M = W * (cfg.margin / 100);
  const pw = Math.max(1, W - 2 * M);
  const ph = pw * (imgH / imgW);
  const base = {
    W,
    dark,
    paper: paper.hex,
    text,
    muted,
    faint,
    accent,
    margin: M,
    photoX: M,
    photoW: pw,
    photoH: ph,
  };
  if (cfg.templateId === 'film-rebate') {
    const topBand = W * (cfg.filmEdge ? 0.085 : 0.032);
    const botBand = W * Math.max(0.14, (cfg.bottom + 2.5) / 100);
    return {
      ...base,
      H: topBand + ph + botBand,
      photoY: topBand,
      film: true,
      topBand,
      botBand,
      bottomTop: topBand + ph,
      bottomH: botBand,
    };
  }
  const bottomH = W * (cfg.bottom / 100);
  return {
    ...base,
    H: M + ph + bottomH,
    photoY: M,
    film: false,
    topBand: 0,
    botBand: 0,
    bottomTop: M + ph,
    bottomH,
  };
}

/** Compute final canvas dimensions: the longest edge equals `targetLongEdge`. */
export function computeFrameLayout(imgW: number, imgH: number, cfg: FrameConfig, targetLongEdge = 2000): FrameLayout {
  const ratio = imgW > 0 && imgH > 0 ? imgH / imgW : 1;
  let W = targetLongEdge;
  let layout = layoutForWidth(W, imgW, imgH, cfg);
  const longest = Math.max(layout.W, layout.H);
  if (longest > targetLongEdge + 0.5) {
    W = Math.max(240, Math.round((W * targetLongEdge) / longest));
    layout = layoutForWidth(W, imgW, imgH, cfg);
  }
  // Pin the longest edge exactly to the requested export edge (rounding can leave 1999/2001).
  if (layout.H >= layout.W) layout.H = targetLongEdge;
  else layout.W = targetLongEdge;
  layout.W = Math.round(layout.W);
  layout.H = Math.round(layout.H);
  void ratio;
  return layout;
}

/* ---------------- text helpers ---------------- */

interface FitOptions {
  family: string;
  weight: number;
  startSize: number;
  minSize?: number;
  maxLines?: number;
  maxHeight?: number;
  lineHeight?: number;
}

interface FittedText {
  size: number;
  lines: string[];
  height: number;
  lineHeight: number;
  font: string;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const tokens = text.match(/[\u3400-\u9fff]|[^\s\u3400-\u9fff]+|\s+/g) ?? [text];
  const lines: string[] = [];
  let current = '';
  const pushLong = (token: string) => {
    let chunk = '';
    for (const ch of token) {
      if (chunk && ctx.measureText(chunk + ch).width > maxWidth) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    current = chunk;
  };
  for (const token of tokens) {
    if (/^\s+$/.test(token)) {
      if (current && ctx.measureText(current + ' ').width <= maxWidth) current += ' ';
      continue;
    }
    const next = current + token;
    if (ctx.measureText(next).width <= maxWidth || !current) {
      if (!current && ctx.measureText(token).width > maxWidth) {
        pushLong(token);
      } else {
        current = next;
      }
    } else {
      lines.push(current.trimEnd());
      if (ctx.measureText(token).width > maxWidth) {
        pushLong(token);
      } else {
        current = token;
      }
    }
  }
  if (current.trim() || lines.length === 0) lines.push(current.trimEnd());
  return lines.length ? lines : [text];
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, opts: FitOptions): FittedText {
  const maxLines = opts.maxLines ?? 1;
  const lhRatio = opts.lineHeight ?? 1.24;
  const minSize = opts.minSize ?? opts.startSize * 0.6;
  const effectiveMin =
    opts.maxHeight != null
      ? Math.max(4, Math.min(minSize, opts.maxHeight / lhRatio))
      : minSize;
  let size = opts.startSize;
  for (;;) {
    const font = `${opts.weight} ${size}px ${opts.family}`;
    ctx.font = font;
    let lines = wrapText(ctx, text, maxWidth);
    const lineH = size * lhRatio;
    let height = lines.length * lineH;
    let fits = lines.length <= maxLines && (opts.maxHeight == null || height <= opts.maxHeight + 0.5);
    if (!fits && size <= effectiveMin) {
      const byHeight = opts.maxHeight
        ? Math.max(1, Math.floor((opts.maxHeight + 0.5) / lineH))
        : maxLines;
      const keep = Math.max(1, Math.min(maxLines, byHeight));
      lines = lines.slice(0, keep);
      // Guarantee every painted line fits the available width.
      for (let i = 0; i < lines.length; i++) {
        let line = lines[i];
        if (ctx.measureText(line).width <= maxWidth) continue;
        if (i === lines.length - 1 || keep > 1) {
          while (line.length > 1 && ctx.measureText(`${line}…`).width > maxWidth) {
            line = line.slice(0, -1);
          }
          if (ctx.measureText(`${line}…`).width <= maxWidth) {
            line = `${line}…`;
          } else if (line.length > 1) {
            while (line.length > 1 && ctx.measureText(line).width > maxWidth) {
              line = line.slice(0, -1);
            }
          } else {
            line = '';
          }
        } else {
          while (line.length > 1 && ctx.measureText(line).width > maxWidth) {
            line = line.slice(0, -1);
          }
        }
        lines[i] = line;
      }
      lines = lines.filter((line) => line.length > 0);
      if (lines.length === 0) lines = [''];
      height = lines.length * lineH;
      fits = true;
    }
    if (fits) return { size, lines, height, lineHeight: lineH, font };
    size = Math.max(effectiveMin, size * 0.93);
  }
}

function paintText(
  ctx: CanvasRenderingContext2D,
  fitted: FittedText,
  x: number,
  top: number,
  maxWidth: number,
  color: string,
  align: CanvasTextAlign = 'left',
): void {
  ctx.save();
  ctx.font = fitted.font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  const ax = align === 'center' ? x + maxWidth / 2 : align === 'right' ? x + maxWidth : x;
  fitted.lines.forEach((line, i) => ctx.fillText(line, ax, top + i * fitted.lineHeight));
  ctx.restore();
}

/* ---------------- illustration helpers ---------------- */

function drawTexture(ctx: CanvasRenderingContext2D, W: number, H: number, dark: boolean): void {
  const rnd = mulberry32(Math.round(W * 31 + H * 17));
  const count = Math.min(1600, Math.round((W * H) / 3200));
  ctx.save();
  for (let i = 0; i < count; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const r = (0.35 + rnd() * 1.05) * (W / 1000);
    ctx.fillStyle = dark ? `rgba(247,242,232,${0.018 + rnd() * 0.034})` : `rgba(20,18,15,${0.014 + rnd() * 0.03})`;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.35, r), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = dark ? 'rgba(247,242,232,0.028)' : 'rgba(20,18,15,0.022)';
  ctx.lineWidth = Math.max(0.5, W * 0.0007);
  for (let i = 0; i < 42; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const len = (6 + rnd() * 28) * (W / 1000);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y + (rnd() - 0.5) * 3, x + len, y + (rnd() - 0.5) * 5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSeal(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, accent: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.06);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(247,242,232,0.58)';
  ctx.lineWidth = Math.max(1, r * 0.075);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#F7F2E8';
  ctx.font = `400 ${r * 1.12}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('67', 0, r * 0.03);
  ctx.restore();
}

function drawPhoto(ctx: CanvasRenderingContext2D, img: HTMLImageElement, L: FrameLayout, cfg: FrameConfig, mode: 'print' | 'darkroom' | 'film' | 'gallery' | 'instant' | 'spec'): void {
  const { photoX: x, photoY: y, photoW: w, photoH: h, W } = L;
  const r = Math.max(0, Math.min(cfg.radius * (W / 1000), w / 2, h / 2));
  if (mode !== 'film' && mode !== 'darkroom') {
    ctx.save();
    ctx.shadowColor = L.dark ? 'rgba(0,0,0,0.6)' : 'rgba(23,21,18,0.24)';
    ctx.shadowBlur = W * 0.026;
    ctx.shadowOffsetY = W * 0.009;
    ctx.fillStyle = L.paper;
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();
  if (mode === 'darkroom') {
    const inset = W * 0.011;
    ctx.save();
    ctx.strokeStyle = hexToRgba(L.text, 0.22);
    ctx.lineWidth = Math.max(1, W * 0.0014);
    roundRectPath(ctx, x - inset, y - inset, w + inset * 2, h + inset * 2, r + inset * 0.5);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEditorialBottom(
  ctx: CanvasRenderingContext2D,
  L: FrameLayout,
  cfg: FrameConfig,
  meta: PhotoMeta | undefined,
  title: string,
  mode: 'print' | 'darkroom' | 'gallery' | 'instant',
): void {
  const { W, bottomTop, bottomH, photoX, photoW } = L;
  const sealR = cfg.seal ? W * 0.0245 : 0;
  const reserve = sealR ? sealR * 2.85 : 0;
  const contentW = Math.max(1, photoW - reserve);
  const center = cfg.align === 'center' || mode === 'gallery' || mode === 'instant';
  const align: CanvasTextAlign = center ? 'center' : 'left';
  const x = photoX;
  const padTop = bottomH * (mode === 'gallery' ? 0.13 : mode === 'instant' ? 0.14 : 0.16);
  const padBottom = bottomH * 0.16;
  const availH = Math.max(0, bottomH - padTop - padBottom);
  const captionText = (cfg.caption.trim() || title || '未命名作品').replace(/\s+/g, ' ');
  const sizes =
    mode === 'gallery'
      ? { sm: 0.044, md: 0.056, lg: 0.07 }
      : mode === 'instant'
        ? { sm: 0.036, md: 0.044, lg: 0.052 }
        : { sm: 0.042, md: 0.054, lg: 0.066 };
  const capStart = W * sizes[cfg.titleSize];
  const capRatio = mode === 'gallery' ? 1.24 : 1.26;
  const capMinRatio = mode === 'gallery' ? 0.55 : mode === 'instant' ? 0.58 : 0.56;

  const gGalCap = Math.min(W * 0.018, availH * 0.08);
  const gA = Math.min(W * 0.015, availH * 0.08);
  const gM = Math.min(W * 0.016, availH * 0.08);
  const gSmall = Math.min(W * 0.012, availH * 0.08);
  const ruleH = mode === 'gallery' ? Math.min(W * 0.024, availH * 0.12) : 0;

  // author
  const authorText = cfg.author.trim();
  let authorFit: FittedText | null = null;
  if (cfg.showAuthor && authorText) {
    authorFit = fitText(ctx, authorText, contentW, {
      family: MONO,
      weight: 500,
      startSize: W * 0.0145,
      minSize: W * 0.0105,
      maxLines: 1,
      maxHeight: Math.max(4, availH * 0.24),
    });
  }
  // meta
  let metaFit: FittedText | null = null;
  const metaLine = frameMetaLine(meta, cfg.metaFields, cfg.showMeta);
  if (metaLine) {
    metaFit = fitText(ctx, metaLine, contentW, {
      family: MONO,
      weight: 500,
      startSize: W * (mode === 'gallery' ? 0.0158 : 0.017),
      minSize: W * 0.0105,
      maxLines: 2,
      lineHeight: 1.58,
      maxHeight: Math.max(4, availH * (mode === 'gallery' ? 0.42 : 0.4)),
    });
  }

  type BlockType = 'caption' | 'author' | 'rule' | 'meta';
  interface EditorialBlock {
    type: BlockType;
    height: number;
    fit?: FittedText;
  }
  const gapBetween = (a: BlockType, b: BlockType): number => {
    if (mode === 'gallery') {
      if (a === 'caption' && (b === 'author' || b === 'rule' || b === 'meta')) return gGalCap;
      if (a === 'author' && (b === 'rule' || b === 'meta')) return gSmall;
      return 0;
    }
    if (mode === 'instant') {
      if (a === 'caption' && (b === 'author' || b === 'meta')) return gA;
      if (a === 'author' && b === 'meta') return gSmall;
      return 0;
    }
    if (a === 'author' && b === 'caption') return gA;
    if (a === 'caption' && b === 'meta') return gM;
    if (a === 'author' && b === 'meta') return gA;
    return 0;
  };
  const sequenceHeight = (blocks: EditorialBlock[]): number => {
    let total = 0;
    for (let i = 0; i < blocks.length; i++) {
      total += blocks[i].height;
      if (i > 0) total += gapBetween(blocks[i - 1].type, blocks[i].type);
    }
    return total;
  };

  const authorBlock: EditorialBlock | null = authorFit
    ? { type: 'author', height: authorFit.height, fit: authorFit }
    : null;
  const metaBlock: EditorialBlock | null = metaFit
    ? { type: 'meta', height: metaFit.height, fit: metaFit }
    : null;
  const ruleBlock: EditorialBlock | null =
    mode === 'gallery' ? { type: 'rule', height: ruleH } : null;

  const nonCaptionBlocks: EditorialBlock[] = [];
  if (mode === 'gallery') {
    if (authorBlock) nonCaptionBlocks.push(authorBlock);
    if (ruleBlock) nonCaptionBlocks.push(ruleBlock);
    if (metaBlock) nonCaptionBlocks.push(metaBlock);
  } else {
    if (authorBlock) nonCaptionBlocks.push(authorBlock);
    if (metaBlock) nonCaptionBlocks.push(metaBlock);
  }

  let captionFit: FittedText | null = null;
  let blocks = nonCaptionBlocks;
  if (cfg.showCaption) {
    const captionMarker: EditorialBlock = { type: 'caption', height: 0 };
    let withCaption: EditorialBlock[];
    if (mode === 'print' || mode === 'darkroom') {
      withCaption = [];
      if (authorBlock) withCaption.push(authorBlock);
      withCaption.push(captionMarker);
      if (metaBlock) withCaption.push(metaBlock);
    } else {
      withCaption = [captionMarker, ...nonCaptionBlocks];
    }
    const capBudget = availH - sequenceHeight(withCaption);
    if (capBudget >= 5) {
      captionFit = fitText(ctx, captionText, contentW, {
        family: hasCjk(captionText) ? SERIF_CN : SERIF,
        weight: hasCjk(captionText) ? 800 : 400,
        startSize: capStart,
        minSize: capStart * capMinRatio,
        maxLines: 2,
        maxHeight: capBudget,
        lineHeight: capRatio,
      });
      blocks = withCaption.map((b) =>
        b.type === 'caption'
          ? { type: 'caption', height: captionFit!.height, fit: captionFit! }
          : b,
      );
    }
  }

  let y = bottomTop + padTop;
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (i > 0) y += gapBetween(blocks[i - 1].type, block.type);
    if (block.type === 'rule') {
      const ruleW = W * 0.1;
      ctx.save();
      ctx.fillStyle = L.faint;
      const ruleX = center ? x + (contentW - ruleW) / 2 : x;
      ctx.fillRect(ruleX, y, ruleW, Math.max(1, W * 0.0014));
      ctx.restore();
      y += block.height;
    } else if (block.fit) {
      paintText(
        ctx,
        block.fit,
        x,
        y,
        contentW,
        block.type === 'caption' ? L.text : L.muted,
        align,
      );
      y += block.height;
    }
  }

  // bottom-right microline (print colophon)
  if (mode === 'print' || mode === 'darkroom') {
    const micro = mode === 'darkroom' ? 'ATELIER 67 · DARKROOM PRINT' : 'ATELIER 67 · SILVER PRINT';
    const mFit = fitText(ctx, micro, contentW, {
      family: MONO,
      weight: 500,
      startSize: W * 0.0115,
      minSize: W * 0.0085,
      maxLines: 1,
    });
    const my = bottomTop + bottomH - padBottom * 0.72 - mFit.height;
    paintText(
      ctx,
      mFit,
      x,
      my,
      contentW,
      hexToRgba(L.text, 0.4),
      cfg.align === 'center' ? 'center' : 'left',
    );
  }

  if (cfg.seal) {
    drawSeal(ctx, photoX + photoW - sealR * 1.08, bottomTop + bottomH - sealR - W * 0.03, sealR, L.accent);
  }
}

function drawSpecPlate(ctx: CanvasRenderingContext2D, L: FrameLayout, cfg: FrameConfig, meta: PhotoMeta | undefined, title: string): void {
  const { W, bottomTop, bottomH, photoX, photoW } = L;
  const sealR = cfg.seal ? W * 0.0245 : 0;
  const contentW = Math.max(1, photoW - (sealR ? sealR * 2.9 : 0));
  const x = photoX;
  const padTop = bottomH * 0.115;
  const padBottom = bottomH * 0.08;
  const availH = Math.max(0, bottomH - padTop - padBottom);
  const align: CanvasTextAlign = cfg.align === 'center' ? 'center' : 'left';
  ctx.save();
  ctx.fillStyle = L.faint;
  ctx.fillRect(photoX, bottomTop + bottomH * 0.06, photoW, Math.max(1, W * 0.0013));
  ctx.restore();

  if (cfg.metaLayout === 'line') {
    const line = frameMetaLine(meta, cfg.metaFields, cfg.showMeta);
    const captionText = (cfg.caption.trim() || title || '未命名作品').replace(/\s+/g, ' ');
    const gap = Math.max(4, Math.min(W * 0.016, availH * 0.08));
    let mFit: FittedText | null = null;
    if (line) {
      mFit = fitText(ctx, line, contentW, {
        family: MONO,
        weight: 500,
        startSize: W * 0.0168,
        minSize: W * 0.0105,
        maxLines: 2,
        lineHeight: 1.55,
        maxHeight: Math.max(4, availH * (cfg.showCaption ? 0.48 : 0.9)),
      });
    }
    let capFit: FittedText | null = null;
    if (cfg.showCaption) {
      const capBudget = availH - (mFit ? mFit.height + gap : 0);
      if (capBudget >= 5) {
        capFit = fitText(ctx, captionText, contentW, {
          family: hasCjk(captionText) ? SERIF_CN : SERIF,
          weight: hasCjk(captionText) ? 800 : 400,
          startSize: W * 0.036,
          minSize: W * 0.022,
          maxLines: 2,
          maxHeight: capBudget,
          lineHeight: 1.25,
        });
      }
    }
    let y = bottomTop + padTop;
    if (capFit) {
      paintText(ctx, capFit, x, y, contentW, L.text, align);
      y += capFit.height;
      if (mFit) y += gap;
    }
    if (mFit) paintText(ctx, mFit, x, y, contentW, L.muted, align);
    if (cfg.seal) drawSeal(ctx, photoX + photoW - sealR * 1.08, bottomTop + bottomH - sealR - W * 0.03, sealR, L.accent);
    return;
  }

  // ---- spec plate: camera + lens + 4-up exposure plate + caption ----
  const captionText = (cfg.caption.trim() || title || '未命名作品').replace(/\s+/g, ' ');
  const resolveField = (key: keyof FrameMetaFields): FrameMetaFieldResolution => {
    if (!cfg.showMeta || !cfg.metaFields[key]) return { present: false, value: '' };
    return resolveFrameMetaField(meta, key);
  };
  const cam = resolveField('camera');
  const date = resolveField('date');
  const lens = resolveField('lens');
  const loc = resolveField('location');
  const specDefs: Array<{ key: keyof FrameMetaFields; label: string }> = [
    { key: 'focal', label: '焦距' },
    { key: 'aperture', label: '光圈' },
    { key: 'shutter', label: '快门' },
    { key: 'iso', label: 'ISO' },
  ];
  const specs: Array<{ label: string; value: string }> = [];
  for (const def of specDefs) {
    const resolved = resolveField(def.key);
    if (resolved.present) specs.push({ label: def.label, value: resolved.value });
  }
  const authorText = cfg.author.trim();
  const hasAuthor = cfg.showAuthor && Boolean(authorText);
  const hasHeader = cam.present || date.present;
  const hasLensRow = lens.present || loc.present;
  const hasSpecs = specs.length > 0;
  const hasCaptionRow = cfg.showCaption || hasAuthor;

  const camSize = W * 0.04;
  const dateSize = W * 0.0145;
  const lensSize = W * 0.0205;
  const locSize = W * 0.0135;
  const labelSize = W * 0.0125;
  const valueSize = W * 0.058;
  const capSize = W * 0.022;
  const authorSize = W * 0.0125;
  const lh = 1.24;
  const gapHeaderBase = W * 0.012;
  const gapLensBase = W * 0.02;
  const gapSpecsBase = W * 0.018;
  const specGapBase = W * 0.006;

  const headerBase = hasHeader
    ? Math.max(cam.present ? camSize : 0, date.present ? dateSize : 0) * lh
    : 0;
  const lensBase = hasLensRow
    ? Math.max(lens.present ? lensSize : 0, loc.present ? locSize : 0) * lh
    : 0;
  const labelBase = labelSize * lh;
  const valueBase = valueSize * lh;
  const specsBase = hasSpecs ? labelBase + specGapBase + valueBase : 0;
  const captionBase = hasCaptionRow
    ? Math.max(cfg.showCaption ? capSize : 0, hasAuthor ? authorSize : 0) * lh
    : 0;

  const blocks: Array<'header' | 'lens' | 'specs' | 'caption'> = [];
  if (hasHeader) blocks.push('header');
  if (hasLensRow) blocks.push('lens');
  if (hasSpecs) blocks.push('specs');
  if (hasCaptionRow) blocks.push('caption');
  const baseHeight = (block: (typeof blocks)[number]): number =>
    block === 'header'
      ? headerBase
      : block === 'lens'
        ? lensBase
        : block === 'specs'
          ? specsBase
          : captionBase;
  const baseGapAfter = (block: (typeof blocks)[number]): number =>
    block === 'header'
      ? gapHeaderBase
      : block === 'lens'
        ? gapLensBase
        : block === 'specs'
          ? gapSpecsBase
          : 0;
  let totalBase = 0;
  for (let i = 0; i < blocks.length; i++) {
    totalBase += baseHeight(blocks[i]);
    if (i < blocks.length - 1) totalBase += baseGapAfter(blocks[i]);
  }
  const scale = totalBase > availH && totalBase > 0 ? Math.max(0.05, availH / totalBase) : 1;
  const headerBudget = Math.max(4, headerBase * scale);
  const lensBudget = Math.max(4, lensBase * scale);
  const labelBudget = Math.max(4, labelBase * scale);
  const valueBudget = Math.max(4, valueBase * scale);
  const specGap = specGapBase * scale;
  const captionBudget = Math.max(4, captionBase * scale);
  const gapAfter = (block: (typeof blocks)[number]): number => baseGapAfter(block) * scale;

  let camFit: FittedText | null = null;
  let dateFit: FittedText | null = null;
  if (hasHeader) {
    if (cam.present) {
      camFit = fitText(ctx, cam.value, contentW * 0.68, {
        family: SERIF_CN,
        weight: 800,
        startSize: camSize,
        minSize: camSize * 0.65,
        maxLines: 1,
        maxHeight: headerBudget,
      });
    }
    if (date.present) {
      dateFit = fitText(ctx, date.value, contentW * 0.3, {
        family: MONO,
        weight: 500,
        startSize: dateSize,
        minSize: dateSize * 0.72,
        maxLines: 1,
        maxHeight: headerBudget,
      });
    }
  }
  let lensFit: FittedText | null = null;
  let locFit: FittedText | null = null;
  if (hasLensRow) {
    if (lens.present) {
      lensFit = fitText(ctx, lens.value, contentW * 0.68, {
        family: SANS,
        weight: 500,
        startSize: lensSize,
        minSize: lensSize * 0.68,
        maxLines: 1,
        maxHeight: lensBudget,
      });
    }
    if (loc.present) {
      locFit = fitText(ctx, loc.value, contentW * 0.3, {
        family: MONO,
        weight: 500,
        startSize: locSize,
        minSize: locSize * 0.78,
        maxLines: 1,
        maxHeight: lensBudget,
      });
    }
  }
  const colW = hasSpecs ? contentW / specs.length : 0;
  const cellPad = hasSpecs ? Math.min(W * 0.018, colW * 0.12) : 0;
  const cellFits = specs.map((spec, i) => {
    const cx = x + i * colW;
    const leftPad = i > 0 ? cellPad : 0;
    const availableW = Math.max(1, colW - leftPad - cellPad);
    const labelFit = fitText(ctx, spec.label, availableW, {
      family: MONO,
      weight: 500,
      startSize: labelSize,
      minSize: labelSize * 0.76,
      maxLines: 1,
      maxHeight: labelBudget,
    });
    const valFit = fitText(ctx, spec.value, availableW, {
      family: SERIF,
      weight: 400,
      startSize: valueSize,
      minSize: valueSize * 0.52,
      maxLines: 1,
      maxHeight: valueBudget,
    });
    return { cx, leftPad, availableW, labelFit, valFit };
  });
  const gridH = cellFits.reduce(
    (max, cell) => Math.max(max, cell.labelFit.height + specGap + cell.valFit.height),
    0,
  );
  let capFit: FittedText | null = null;
  let authorFit: FittedText | null = null;
  if (hasCaptionRow) {
    if (cfg.showCaption) {
      capFit = fitText(ctx, captionText, contentW * 0.72, {
        family: hasCjk(captionText) ? SERIF_CN : SERIF,
        weight: hasCjk(captionText) ? 700 : 400,
        startSize: capSize,
        minSize: capSize * 0.64,
        maxLines: 1,
        maxHeight: captionBudget,
      });
    }
    if (hasAuthor) {
      authorFit = fitText(ctx, authorText, contentW * 0.24, {
        family: MONO,
        weight: 500,
        startSize: authorSize,
        minSize: authorSize * 0.76,
        maxLines: 1,
        maxHeight: captionBudget,
      });
    }
  }

  let y = bottomTop + padTop;
  let prev: (typeof blocks)[number] | null = null;
  const beginBlock = (block: (typeof blocks)[number]) => {
    if (prev) y += gapAfter(prev);
    prev = block;
  };

  if (hasHeader) {
    beginBlock('header');
    const rowH = Math.max(camFit?.height ?? 0, dateFit?.height ?? 0);
    if (camFit) paintText(ctx, camFit, x, y, contentW * 0.68, L.text, 'left');
    if (dateFit) {
      paintText(ctx, dateFit, x, y + Math.max(0, rowH - dateFit.height), contentW, L.muted, 'right');
    }
    y += rowH;
  }

  if (hasLensRow) {
    beginBlock('lens');
    const rowH = Math.max(lensFit?.height ?? 0, locFit?.height ?? 0);
    if (lensFit) paintText(ctx, lensFit, x, y, contentW * 0.68, L.muted, 'left');
    if (locFit) {
      paintText(ctx, locFit, x, y + Math.max(0, rowH - locFit.height), contentW, L.muted, 'right');
    }
    y += rowH;
  }

  if (hasSpecs) {
    beginBlock('specs');
    cellFits.forEach((cell, i) => {
      if (i > 0) {
        ctx.save();
        ctx.fillStyle = L.faint;
        ctx.fillRect(cell.cx - Math.max(1, W * 0.0008), y, Math.max(1, W * 0.0012), gridH);
        ctx.restore();
      }
      paintText(ctx, cell.labelFit, cell.cx + cell.leftPad, y, cell.availableW, L.muted, 'left');
      paintText(
        ctx,
        cell.valFit,
        cell.cx + cell.leftPad,
        y + cell.labelFit.height + specGap,
        cell.availableW,
        L.text,
        'left',
      );
    });
    y += gridH;
  }

  if (hasCaptionRow) {
    beginBlock('caption');
    const rowH = Math.max(capFit?.height ?? 0, authorFit?.height ?? 0);
    if (capFit) paintText(ctx, capFit, x, y, contentW * 0.72, L.text, 'left');
    if (authorFit) {
      paintText(
        ctx,
        authorFit,
        x + contentW * 0.74,
        y + Math.max(0, rowH - authorFit.height),
        contentW * 0.26,
        L.muted,
        'right',
      );
    }
    y += rowH;
  }

  if (cfg.seal) drawSeal(ctx, photoX + photoW - sealR * 1.08, bottomTop + bottomH - sealR - W * 0.028, sealR, L.accent);
}

function drawFilmBottom(ctx: CanvasRenderingContext2D, L: FrameLayout, cfg: FrameConfig, meta: PhotoMeta | undefined, title: string): void {
  const { W, H, photoX, photoW, bottomTop, bottomH } = L;
  const holeColor = L.dark ? 'rgba(240,234,220,0.92)' : 'rgba(18,17,15,0.9)';
  // sprocket holes on top & bottom bands
  if (cfg.filmEdge) {
    const hw = W * 0.031;
    const hh = W * 0.021;
    const gap = W * 0.019;
    const drawHoles = (y: number) => {
      ctx.save();
      ctx.fillStyle = holeColor;
      for (let x = W * 0.026; x + hw <= W - W * 0.018; x += hw + gap) {
        roundRectPath(ctx, x, y, hw, hh, W * 0.0045);
        ctx.fill();
      }
      ctx.restore();
    };
    drawHoles(W * 0.013);
    drawHoles(H - hh - W * 0.013);
    // edge codes
    const codeY = W * 0.043;
    const left = fitText(ctx, 'ATELIER 67  ·  35MM  ·  200', photoW * 0.8, { family: MONO, weight: 500, startSize: W * 0.0125, minSize: W * 0.0095, maxLines: 1 });
    paintText(ctx, left, photoX, codeY, photoW * 0.8, hexToRgba(L.text, 0.58), 'left');
    const right = fitText(ctx, '12A', photoW * 0.18, { family: MONO, weight: 500, startSize: W * 0.0125, minSize: W * 0.0095, maxLines: 1 });
    paintText(ctx, right, photoX, codeY, photoW, hexToRgba(L.text, 0.58), 'right');
    const botCode = fitText(ctx, 'ATELIER 67  ·  FRAME 12A', photoW, { family: MONO, weight: 500, startSize: W * 0.011, minSize: W * 0.0085, maxLines: 1 });
    paintText(ctx, botCode, photoX, H - W * 0.043, photoW, hexToRgba(L.text, 0.34), 'left');
  }
  const sealR = cfg.seal ? W * 0.0245 : 0;
  const contentW = photoW - (sealR ? sealR * 2.9 : 0);
  const padTop = bottomH * 0.14;
  let y = bottomTop + padTop;
  const availH = bottomH - padTop - (cfg.filmEdge ? W * 0.044 : W * 0.02) - W * 0.012;
  const captionText = (cfg.caption.trim() || title || '未命名作品').replace(/\s+/g, ' ');
  const metaLine = frameMetaLine(meta, cfg.metaFields, cfg.showMeta);
  let mFit: FittedText | null = null;
  if (metaLine) {
    mFit = fitText(ctx, metaLine, contentW, { family: MONO, weight: 500, startSize: W * 0.0155, minSize: W * 0.0105, maxLines: 1 });
  }
  if (cfg.showCaption) {
    const reserved = mFit ? mFit.height + W * 0.012 : 0;
    const capFit = fitText(ctx, captionText, contentW, {
      family: hasCjk(captionText) ? SERIF_CN : SERIF,
      weight: hasCjk(captionText) ? 800 : 400,
      startSize: W * 0.034,
      minSize: W * 0.022,
      maxLines: 2,
      maxHeight: Math.max(W * 0.03, availH - reserved),
      lineHeight: 1.25,
    });
    paintText(ctx, capFit, photoX, y, contentW, L.text, cfg.align === 'center' ? 'center' : 'left');
    y += capFit.height + W * 0.013;
  }
  if (mFit) paintText(ctx, mFit, photoX, y, contentW, L.muted, cfg.align === 'center' ? 'center' : 'left');
  if (cfg.seal) {
    drawSeal(ctx, photoX + photoW - sealR * 1.08, bottomTop + bottomH - sealR - (cfg.filmEdge ? W * 0.044 : W * 0.02), sealR, L.accent);
  }
}

/** Draw a complete frame into a 2D context at the layout's pixel size. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cfg: FrameConfig,
  meta: PhotoMeta | undefined,
  title: string,
  layout: FrameLayout,
): void {
  const L = layout;
  ctx.save();
  ctx.fillStyle = L.paper;
  ctx.fillRect(0, 0, L.W, L.H);
  if (cfg.texture) drawTexture(ctx, L.W, L.H, L.dark);

  if (cfg.templateId === 'film-rebate') {
    drawPhoto(ctx, img, L, cfg, 'film');
    drawFilmBottom(ctx, L, cfg, meta, title);
  } else if (cfg.templateId === 'spec-plate') {
    drawPhoto(ctx, img, L, cfg, 'spec');
    drawSpecPlate(ctx, L, cfg, meta, title);
  } else {
    const mode = cfg.templateId === 'darkroom-mat' ? 'darkroom' : cfg.templateId === 'gallery-caption' ? 'gallery' : cfg.templateId === 'instant' ? 'instant' : 'print';
    drawPhoto(ctx, img, L, cfg, mode);
    drawEditorialBottom(ctx, L, cfg, meta, title, mode);
  }
  ctx.restore();
}

export interface FrameRenderResult {
  blob: Blob;
  width: number;
  height: number;
  fileName: string;
}

export interface RenderFrameOptions {
  src: string;
  config: FrameConfig;
  meta?: PhotoMeta;
  title: string;
  longEdge?: number;
}

/** Render a frame at export resolution and encode to JPEG/PNG. */
export async function renderFrameToBlob(opts: RenderFrameOptions): Promise<FrameRenderResult> {
  const img = await loadFrameImage(opts.src);
  await ensureFrameFonts();
  const layout = computeFrameLayout(img.naturalWidth || 1200, img.naturalHeight || 800, opts.config, opts.longEdge ?? 2000);
  const canvas = document.createElement('canvas');
  canvas.width = layout.W;
  canvas.height = layout.H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前设备不支持画布渲染');
  drawFrame(ctx, img, opts.config, opts.meta, opts.title, layout);
  const fmt = FRAME_FORMATS.find((f) => f.id === opts.config.format) ?? FRAME_FORMATS[0];
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('边框导出失败，请重试'));
      },
      fmt.mime,
      0.92,
    );
  });
  const templateName = FRAME_TEMPLATE_BY_ID[opts.config.templateId]?.name ?? '边框';
  return {
    blob,
    width: layout.W,
    height: layout.H,
    fileName: makeFrameFileName(opts.title, templateName, fmt.ext),
  };
}

/** Draw the on-screen preview canvas (WYSIWYG with export). */
export function drawFramePreview(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  opts: { config: FrameConfig; meta?: PhotoMeta; title: string; longEdge?: number },
): { width: number; height: number } {
  const layout = computeFrameLayout(img.naturalWidth || 1200, img.naturalHeight || 800, opts.config, opts.longEdge ?? 1080);
  canvas.width = layout.W;
  canvas.height = layout.H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: layout.W, height: layout.H };
  drawFrame(ctx, img, opts.config, opts.meta, opts.title, layout);
  return { width: layout.W, height: layout.H };
}
