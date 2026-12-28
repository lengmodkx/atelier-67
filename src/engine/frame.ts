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

/** One-line EXIF-ish metadata summary, respecting enabled fields. */
export function frameMetaLine(meta: PhotoMeta | undefined, fields: FrameMetaFields): string {
  if (!meta) return '';
  const parts: string[] = [];
  const cam = friendlyCameraName(meta.camera);
  if (fields.camera && cam) parts.push(cam);
  if (fields.lens && meta.lens) parts.push(meta.lens);
  if (fields.focal && meta.focal) parts.push(meta.focal);
  if (fields.aperture && meta.aperture) parts.push(meta.aperture);
  if (fields.shutter && meta.shutter) parts.push(meta.shutter);
  if (fields.iso && meta.iso) parts.push(`ISO ${meta.iso}`);
  if (fields.date) {
    const d = formatFrameDate(meta.date);
    if (d) parts.push(d);
  }
  if (fields.location && meta.location) parts.push(meta.location);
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
  let size = opts.startSize;
  for (;;) {
    const font = `${opts.weight} ${size}px ${opts.family}`;
    ctx.font = font;
    let lines = wrapText(ctx, text, maxWidth);
    const lineH = size * lhRatio;
    let height = lines.length * lineH;
    let fits = lines.length <= maxLines && (opts.maxHeight == null || height <= opts.maxHeight + 0.5);
    if (!fits && size <= minSize) {
      const byHeight = opts.maxHeight ? Math.max(1, Math.floor((opts.maxHeight + 0.5) / lineH)) : maxLines;
      const keep = Math.max(1, Math.min(maxLines, byHeight));
      if (lines.length > keep) {
        lines = lines.slice(0, keep);
        let last = lines[keep - 1];
        while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
        lines[keep - 1] = `${last}…`;
      }
      height = lines.length * lineH;
      fits = true;
    }
    if (fits) return { size, lines, height, lineHeight: lineH, font };
    size = Math.max(minSize, size * 0.93);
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
  const contentW = photoW - reserve;
  const center = cfg.align === 'center' || mode === 'gallery' || mode === 'instant';
  const align: CanvasTextAlign = center ? 'center' : 'left';
  const x = photoX;
  const padTop = bottomH * (mode === 'gallery' ? 0.13 : mode === 'instant' ? 0.14 : 0.16);
  const padBottom = bottomH * 0.16;
  const availH = bottomH - padTop - padBottom;
  const captionText = (cfg.caption.trim() || title || '未命名作品').replace(/\s+/g, ' ');
  const sizes =
    mode === 'gallery'
      ? { sm: 0.044, md: 0.056, lg: 0.07 }
      : mode === 'instant'
        ? { sm: 0.036, md: 0.044, lg: 0.052 }
        : { sm: 0.042, md: 0.054, lg: 0.066 };
  const capStart = W * sizes[cfg.titleSize];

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
    });
  }
  // meta
  let metaFit: FittedText | null = null;
  if (cfg.showMeta) {
    const line = frameMetaLine(meta, cfg.metaFields);
    if (line) {
      metaFit = fitText(ctx, line, contentW, {
        family: MONO,
        weight: 500,
        startSize: W * (mode === 'gallery' ? 0.0158 : 0.017),
        minSize: W * 0.0105,
        maxLines: 2,
        lineHeight: 1.58,
      });
    }
  }
  const authorGap = authorFit ? W * 0.015 : 0;
  const metaGap = metaFit ? W * 0.016 : 0;
  const ruleH = mode === 'gallery' ? W * 0.024 : 0;

  let y = bottomTop + padTop;
  const reserved = (authorFit ? authorFit.height + authorGap : 0) + (metaFit ? metaFit.height + metaGap : 0) + ruleH;

  if (mode === 'gallery') {
    // caption first, centered
    if (cfg.showCaption) {
      const capFit = fitText(ctx, captionText, contentW, {
        family: hasCjk(captionText) ? SERIF_CN : SERIF,
        weight: hasCjk(captionText) ? 800 : 400,
        startSize: capStart,
        minSize: capStart * 0.55,
        maxLines: 2,
        maxHeight: Math.max(W * 0.05, availH - reserved),
        lineHeight: 1.24,
      });
      paintText(ctx, capFit, x, y, contentW, L.text, align);
      y += capFit.height + W * 0.018;
    }
    if (authorFit) {
      paintText(ctx, authorFit, x, y, contentW, L.muted, align);
      y += authorFit.height + W * 0.012;
    }
    // short rule
    const ruleW = W * 0.1;
    ctx.save();
    ctx.fillStyle = L.faint;
    const ruleX = center ? x + (contentW - ruleW) / 2 : x;
    ctx.fillRect(ruleX, y, ruleW, Math.max(1, W * 0.0014));
    ctx.restore();
    y += ruleH;
    if (metaFit) {
      paintText(ctx, metaFit, x, y, contentW, L.muted, align);
    }
  } else if (mode === 'instant') {
    if (cfg.showCaption) {
      const capFit = fitText(ctx, captionText, contentW, {
        family: hasCjk(captionText) ? SERIF_CN : SERIF,
        weight: hasCjk(captionText) ? 800 : 400,
        startSize: capStart,
        minSize: capStart * 0.58,
        maxLines: 2,
        maxHeight: Math.max(W * 0.045, availH - reserved),
        lineHeight: 1.26,
      });
      paintText(ctx, capFit, x, y, contentW, L.text, align);
      y += capFit.height + W * 0.015;
    }
    if (authorFit) {
      paintText(ctx, authorFit, x, y, contentW, L.muted, align);
      y += authorFit.height + W * 0.012;
    }
    if (metaFit) paintText(ctx, metaFit, x, y, contentW, L.muted, align);
  } else {
    // silver print / darkroom mat: author → caption → meta
    if (authorFit) {
      paintText(ctx, authorFit, x, y, contentW, L.muted, align);
      y += authorFit.height + authorGap;
    }
    if (cfg.showCaption) {
      const capFit = fitText(ctx, captionText, contentW, {
        family: hasCjk(captionText) ? SERIF_CN : SERIF,
        weight: hasCjk(captionText) ? 800 : 400,
        startSize: capStart,
        minSize: capStart * 0.56,
        maxLines: 2,
        maxHeight: Math.max(W * 0.055, availH - reserved),
        lineHeight: 1.26,
      });
      paintText(ctx, capFit, x, y, contentW, L.text, align);
      y += capFit.height + metaGap;
    }
    if (metaFit) paintText(ctx, metaFit, x, y, contentW, L.muted, align);
  }

  // bottom-right microline (print colophon)
  if (mode === 'print' || mode === 'darkroom') {
    const micro = mode === 'darkroom' ? 'ATELIER 67 · DARKROOM PRINT' : 'ATELIER 67 · SILVER PRINT';
    const mFit = fitText(ctx, micro, contentW, { family: MONO, weight: 500, startSize: W * 0.0115, minSize: W * 0.0085, maxLines: 1 });
    const my = bottomTop + bottomH - padBottom * 0.72 - mFit.height;
    if (!cfg.seal) paintText(ctx, mFit, x, my, contentW, hexToRgba(L.text, 0.4), cfg.align === 'center' ? 'center' : 'left');
    else paintText(ctx, mFit, x, my, contentW, hexToRgba(L.text, 0.4), cfg.align === 'center' ? 'center' : 'left');
  }

  if (cfg.seal) {
    drawSeal(ctx, photoX + photoW - sealR * 1.08, bottomTop + bottomH - sealR - W * 0.03, sealR, L.accent);
  }
}

function drawSpecPlate(ctx: CanvasRenderingContext2D, L: FrameLayout, cfg: FrameConfig, meta: PhotoMeta | undefined, title: string): void {
  const { W, bottomTop, bottomH, photoX, photoW } = L;
  const sealR = cfg.seal ? W * 0.0245 : 0;
  const contentW = photoW - (sealR ? sealR * 2.9 : 0);
  const x = photoX;
  let y = bottomTop + bottomH * 0.115;
  ctx.save();
  ctx.fillStyle = L.faint;
  ctx.fillRect(photoX, bottomTop + bottomH * 0.06, photoW, Math.max(1, W * 0.0013));
  ctx.restore();

  if (cfg.metaLayout === 'line') {
    const line = cfg.showMeta ? frameMetaLine(meta, cfg.metaFields) : '';
    let mFit: FittedText | null = null;
    if (line) {
      mFit = fitText(ctx, line, contentW, { family: MONO, weight: 500, startSize: W * 0.0168, minSize: W * 0.0105, maxLines: 2, lineHeight: 1.55 });
    }
    const captionText = (cfg.caption.trim() || title || '未命名作品').replace(/\s+/g, ' ');
    const reserved = (mFit ? mFit.height + W * 0.016 : 0) + W * 0.03;
    if (cfg.showCaption) {
      const capFit = fitText(ctx, captionText, contentW, {
        family: hasCjk(captionText) ? SERIF_CN : SERIF,
        weight: hasCjk(captionText) ? 800 : 400,
        startSize: W * 0.036,
        minSize: W * 0.022,
        maxLines: 2,
        maxHeight: Math.max(W * 0.04, bottomH - (y - bottomTop) - reserved),
        lineHeight: 1.25,
      });
      paintText(ctx, capFit, x, y, contentW, L.text, cfg.align === 'center' ? 'center' : 'left');
      y += capFit.height + W * 0.016;
    }
    if (mFit) paintText(ctx, mFit, x, y, contentW, L.muted, cfg.align === 'center' ? 'center' : 'left');
    if (cfg.seal) drawSeal(ctx, photoX + photoW - sealR * 1.08, bottomTop + bottomH - sealR - W * 0.03, sealR, L.accent);
    return;
  }

  // ---- spec plate: camera + lens + 4-up exposure plate + caption ----
  const cam = cfg.metaFields.camera ? friendlyCameraName(meta?.camera) : '';
  const lens = cfg.metaFields.lens ? (meta?.lens ?? '') : '';
  const dateText = cfg.metaFields.date ? formatFrameDate(meta?.date) : '';
  const locText = cfg.metaFields.location ? (meta?.location ?? '') : '';
  const showMeta = cfg.showMeta;
  let rowY = y;
  if (showMeta && cam) {
    const camFit = fitText(ctx, cam, contentW * 0.68, { family: SERIF_CN, weight: 800, startSize: W * 0.04, minSize: W * 0.026, maxLines: 1 });
    paintText(ctx, camFit, x, rowY, contentW * 0.68, L.text, 'left');
    if (dateText) {
      const dFit = fitText(ctx, dateText, contentW * 0.3, { family: MONO, weight: 500, startSize: W * 0.0145, minSize: W * 0.011, maxLines: 1 });
      paintText(ctx, dFit, x, rowY + camFit.height - dFit.height - W * 0.004, contentW, L.muted, 'right');
    }
    rowY += camFit.height + W * 0.012;
  }
  if (showMeta && (lens || locText)) {
    let lFit: FittedText | null = null;
    if (lens) lFit = fitText(ctx, lens, contentW * 0.68, { family: SANS, weight: 500, startSize: W * 0.0205, minSize: W * 0.014, maxLines: 1 });
    if (lFit) paintText(ctx, lFit, x, rowY, contentW * 0.68, L.muted, 'left');
    if (locText) {
      const locFit = fitText(ctx, locText, contentW * 0.3, { family: MONO, weight: 500, startSize: W * 0.0135, minSize: W * 0.0105, maxLines: 1 });
      paintText(ctx, locFit, x, rowY + (lFit ? lFit.height - locFit.height : 0), contentW, L.muted, 'right');
    }
    rowY += (lFit?.height ?? 0) + W * 0.02;
  }

  if (showMeta) {
    const specs: Array<{ label: string; value: string }> = [];
    if (cfg.metaFields.focal && meta?.focal) specs.push({ label: '焦距', value: meta.focal });
    if (cfg.metaFields.aperture && meta?.aperture) specs.push({ label: '光圈', value: meta.aperture });
    if (cfg.metaFields.shutter && meta?.shutter) specs.push({ label: '快门', value: meta.shutter });
    if (cfg.metaFields.iso && meta?.iso) specs.push({ label: 'ISO', value: String(meta.iso) });
    if (specs.length) {
      const colW = contentW / specs.length;
      let gridH = 0;
      specs.forEach((s, i) => {
        const cx = x + i * colW;
        if (i > 0) {
          ctx.save();
          ctx.fillStyle = L.faint;
          ctx.fillRect(cx - Math.max(1, W * 0.0008), rowY, Math.max(1, W * 0.0012), W * 0.095);
          ctx.restore();
        }
        const labelFit = fitText(ctx, s.label, colW - W * 0.025, { family: MONO, weight: 500, startSize: W * 0.0125, minSize: W * 0.0095, maxLines: 1 });
        paintText(ctx, labelFit, cx + (i > 0 ? W * 0.018 : 0), rowY, colW - W * 0.02, L.muted, 'left');
        const valFit = fitText(ctx, s.value, colW - W * 0.03, { family: SERIF, weight: 400, startSize: W * 0.058, minSize: W * 0.03, maxLines: 1 });
        paintText(ctx, valFit, cx + (i > 0 ? W * 0.018 : 0), rowY + labelFit.height + W * 0.006, colW - W * 0.02, L.text, 'left');
        gridH = Math.max(gridH, labelFit.height + W * 0.006 + valFit.height);
      });
      rowY += gridH + W * 0.018;
    }
  }

  // caption + author at the bottom row
  const captionText = (cfg.caption.trim() || title || '未命名作品').replace(/\s+/g, ' ');
  if (cfg.showCaption) {
    const capY = bottomTop + bottomH - W * 0.03 - W * 0.03;
    let cy = Math.max(rowY, capY);
    const remain = bottomTop + bottomH - W * 0.024 - cy;
    if (remain > W * 0.02) {
      const capFit = fitText(ctx, captionText, contentW * 0.72, {
        family: hasCjk(captionText) ? SERIF_CN : SERIF,
        weight: hasCjk(captionText) ? 700 : 400,
        startSize: W * 0.022,
        minSize: W * 0.014,
        maxLines: 1,
        maxHeight: remain,
      });
      paintText(ctx, capFit, x, cy + Math.max(0, remain - capFit.height) / 2, contentW * 0.72, L.text, 'left');
      cy += capFit.height;
    }
    if (cfg.showAuthor && cfg.author.trim()) {
      const aFit = fitText(ctx, cfg.author.trim(), contentW * 0.24, { family: MONO, weight: 500, startSize: W * 0.0125, minSize: W * 0.0095, maxLines: 1 });
      paintText(ctx, aFit, x + contentW * 0.74, bottomTop + bottomH - W * 0.026 - aFit.height, contentW * 0.26, L.muted, 'right');
      cy += 0;
    }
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
  const metaLine = cfg.showMeta ? frameMetaLine(meta, cfg.metaFields) : '';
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
