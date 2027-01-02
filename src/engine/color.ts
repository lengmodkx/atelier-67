import { clamp255, sampleLut, type Lut3D } from './cube';

export interface LookTextureParams {
  /** 0..1; color-only highlight shoulder, baked into the LUT. */
  shoulder?: number;
  /** 1..3; default 1 is the legacy grain sampling scale. */
  grainSize?: number;
  /** 0..1; default 0 is legacy monochrome grain. */
  grainChroma?: number;
  /** 0..1; default 0 is the legacy radial vignette. */
  vignetteSoftness?: number;
  /** 0..1; default 0 disables warm halation. */
  halation?: number;
  /** 0..1; default 0 disables near-white bloom. */
  bloom?: number;
}

/** Colour-only film parameters. Spatial grain/vignette live alongside these on a look. */
export interface ColorParams {
  /** Exposure in stops, roughly -1.5..1.5 */
  exposure?: number;
  /** White balance, -1..1 (positive = warmer) */
  temperature?: number;
  /** Tint, -1..1 (positive = magenta) */
  tint?: number;
  /** -1..1 */
  contrast?: number;
  /** -1..1 */
  saturation?: number;
  /** -1..1 */
  vibrance?: number;
  /** 0..1 — matte black lift / highlight roll-off */
  fade?: number;
  /** -1..1 — positive lifts highlights, negative recovers them */
  highlights?: number;
  /** -1..1 — positive lifts shadows, negative deepens them */
  shadows?: number;
  /** 9 numbers, row-major 3×3 matrix around the colour vector */
  matrix?: number[];
  /** Master tone curve, points in [0,1] */
  curve?: [number, number][];
  curveR?: [number, number][];
  curveG?: [number, number][];
  curveB?: [number, number][];
  /** -1..1 per channel, added in shadows */
  shadowTint?: [number, number, number];
  /** -1..1 per channel, added in highlights */
  highlightTint?: [number, number, number];
  /** Grain amount, 0..1 */
  grain?: number;
  /** Vignette amount, 0..1 */
  vignette?: number;
  /** Default blend strength, 0..1 */
  intensity?: number;
  /** Optional spatial/print texture controls (shoulder is colour-only / LUT-baked). */
  texture?: LookTextureParams;
}

export interface Adjustments {
  /** EV, -1.5..1.5 */
  exposure: number;
  /** -50..50 */
  contrast: number;
  /** -50..50 */
  temperature: number;
  /** -50..50 */
  fade: number;
  /** -100..100 delta on grain */
  grain: number;
  /** -100..100 delta on vignette */
  vignette: number;
}

export const DEFAULT_ADJUSTMENTS: Adjustments = {
  exposure: 0,
  contrast: 0,
  temperature: 0,
  fade: 0,
  grain: 0,
  vignette: 0,
};

export function isNeutralAdjustments(a: Adjustments): boolean {
  return (
    a.exposure === 0 &&
    a.contrast === 0 &&
    a.temperature === 0 &&
    a.fade === 0 &&
    a.grain === 0 &&
    a.vignette === 0
  );
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Normalize an optional 0..1 texture parameter. Non-finite/missing -> default (0). */
export function normalizeUnitTexture(v: unknown, fallback = 0): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Normalize optional grain sampling scale into [1, 3], default 1. */
export function normalizeGrainSize(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 1;
  return v < 1 ? 1 : v > 3 ? 3 : v;
}

/** True when a texture has non-default spatial effects (excludes LUT-baked shoulder). */
export function hasSpatialTexture(t?: LookTextureParams): boolean {
  if (!t) return false;
  return (
    normalizeGrainSize(t.grainSize) !== 1 ||
    normalizeUnitTexture(t.grainChroma) > 0 ||
    normalizeUnitTexture(t.vignetteSoftness) > 0 ||
    normalizeUnitTexture(t.halation) > 0 ||
    normalizeUnitTexture(t.bloom) > 0
  );
}

const shoulderChannel = (v: number, s: number): number => {
  const x = Math.max(0, Math.min(1, v));
  if (x <= 0.72) return x;
  const d = x - 0.72;
  return x - (s * 0.4 * d * d) / 0.28;
};

/* ---------- sRGB transfer functions ---------- */
function srgbToLinear(v: number): number {
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
function linearToSrgb(v: number): number {
  return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

/* ---------- monotone cubic tone curves ---------- */
const CURVE_RES = 1024;

function buildCurve(points?: [number, number][]): Float32Array | null {
  if (!points || points.length < 2) return null;
  const pts = [...points]
    .map(([x, y]) => [clamp01(x), clamp01(y)] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  // de-duplicate x
  const uniq: [number, number][] = [];
  for (const p of pts) {
    if (uniq.length && Math.abs(uniq[uniq.length - 1][0] - p[0]) < 1e-6) uniq[uniq.length - 1] = p;
    else uniq.push(p);
  }
  if (uniq.length < 2) return null;
  const n = uniq.length;
  const xs = uniq.map((p) => p[0]);
  const ys = uniq.map((p) => p[1]);
  const h: number[] = [];
  const delta: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    delta[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  const m: number[] = new Array(n).fill(0);
  m[0] = delta[0];
  m[n - 1] = delta[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (delta[i - 1] * delta[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
    }
  }
  const table = new Float32Array(CURVE_RES);
  for (let k = 0; k < CURVE_RES; k++) {
    const x = k / (CURVE_RES - 1);
    if (x <= xs[0]) {
      table[k] = ys[0];
      continue;
    }
    if (x >= xs[n - 1]) {
      table[k] = ys[n - 1];
      continue;
    }
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i];
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    table[k] = clamp01(h00 * ys[i] + h10 * h[i] * m[i] + h01 * ys[i + 1] + h11 * h[i] * m[i + 1]);
  }
  return table;
}

function sampleCurve(table: Float32Array, x: number): number {
  const p = clamp01(x) * (CURVE_RES - 1);
  const i = Math.min(CURVE_RES - 2, Math.floor(p));
  return lerp(table[i], table[i + 1], p - i);
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/* ---------- colour pipeline ---------- */
const IDENTITY_MATRIX = [1, 0, 0, 0, 1, 0, 0, 0, 1];

interface CompiledColor {
  exposureK: number;
  temp: number;
  tint: number;
  matrix: number[] | null;
  contrastK: number;
  highlights: number;
  shadows: number;
  fade: number;
  master: Float32Array | null;
  cr: Float32Array | null;
  cg: Float32Array | null;
  cb: Float32Array | null;
  sat: number;
  vib: number;
  shadowTint: [number, number, number] | null;
  highlightTint: [number, number, number] | null;
  shoulder: number;
}

function compileColor(p: ColorParams): CompiledColor {
  return {
    exposureK: p.exposure ? Math.pow(2, p.exposure) : 1,
    temp: p.temperature ?? 0,
    tint: p.tint ?? 0,
    matrix: p.matrix && p.matrix.length === 9 && p.matrix !== IDENTITY_MATRIX ? p.matrix : null,
    contrastK: 1 + (p.contrast ?? 0) * 1.05,
    highlights: p.highlights ?? 0,
    shadows: p.shadows ?? 0,
    fade: p.fade ?? 0,
    master: buildCurve(p.curve),
    cr: buildCurve(p.curveR),
    cg: buildCurve(p.curveG),
    cb: buildCurve(p.curveB),
    sat: p.saturation ?? 0,
    vib: p.vibrance ?? 0,
    shadowTint: p.shadowTint ?? null,
    highlightTint: p.highlightTint ?? null,
    shoulder: normalizeUnitTexture(p.texture?.shoulder, 0),
  };
}

function evaluateCompiled(rIn: number, gIn: number, bIn: number, c: CompiledColor): [number, number, number] {
  let r = clamp01(rIn);
  let g = clamp01(gIn);
  let b = clamp01(bIn);

  // 1. exposure in linear light
  if (c.exposureK !== 1) {
    r = linearToSrgb(clamp01(srgbToLinear(r) * c.exposureK));
    g = linearToSrgb(clamp01(srgbToLinear(g) * c.exposureK));
    b = linearToSrgb(clamp01(srgbToLinear(b) * c.exposureK));
  }

  // 2. white balance (channel gains, gently scaled so skin stays natural)
  if (c.temp !== 0 || c.tint !== 0) {
    const tg = c.temp * 0.26;
    const ig = c.tint * 0.16;
    r = clamp01(r * (1 + tg * 0.95 + ig * 0.38));
    g = clamp01(g * (1 - tg * 0.08 - ig));
    b = clamp01(b * (1 - tg * 1.02 + ig * 0.32));
  }

  // 3. colour matrix (cross-channel film response)
  const m = c.matrix;
  if (m) {
    const nr = m[0] * r + m[1] * g + m[2] * b;
    const ng = m[3] * r + m[4] * g + m[5] * b;
    const nb = m[6] * r + m[7] * g + m[8] * b;
    r = clamp01(nr);
    g = clamp01(ng);
    b = clamp01(nb);
  }

  // 4. contrast around mid-grey
  if (c.contrastK !== 1) {
    r = clamp01(0.5 + (r - 0.5) * c.contrastK);
    g = clamp01(0.5 + (g - 0.5) * c.contrastK);
    b = clamp01(0.5 + (b - 0.5) * c.contrastK);
  }

  // 5. highlights / shadows (luma-masked, applied per channel)
  const hl = c.highlights;
  const sh = c.shadows;
  if (hl !== 0 || sh !== 0) {
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const hw = smoothstep(0.52, 0.98, l);
    const sw = 1 - smoothstep(0.02, 0.48, l);
    const add = hl * 0.24 * hw + sh * 0.26 * sw;
    r = clamp01(r + add);
    g = clamp01(g + add);
    b = clamp01(b + add);
  }

  // 6. matte fade / lifted blacks
  const fade = c.fade;
  if (fade > 0) {
    const f = clamp01(fade);
    r = r * (1 - 0.16 * f) + 0.13 * f;
    g = g * (1 - 0.16 * f) + 0.13 * f;
    b = b * (1 - 0.16 * f) + 0.13 * f;
  }

  // 7. master + per-channel tone curves
  if (c.master) {
    r = sampleCurve(c.master, r);
    g = sampleCurve(c.master, g);
    b = sampleCurve(c.master, b);
  }
  if (c.cr) r = sampleCurve(c.cr, r);
  if (c.cg) g = sampleCurve(c.cg, g);
  if (c.cb) b = sampleCurve(c.cb, b);

  // 8. saturation / vibrance
  const sat = c.sat;
  const vib = c.vib;
  if (sat !== 0 || vib !== 0) {
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const satAmount = mx - mn;
    let f = Math.max(0, 1 + sat);
    f *= 1 + vib * 0.42 * (1 - satAmount);
    f = Math.min(2.6, f);
    r = clamp01(l + (r - l) * f);
    g = clamp01(l + (g - l) * f);
    b = clamp01(l + (b - l) * f);
  }

  // 9. split toning
  const st = c.shadowTint;
  const ht = c.highlightTint;
  if (st || ht) {
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const sw = 1 - smoothstep(0.04, 0.56, l);
    const hw = smoothstep(0.44, 0.96, l);
    if (st) {
      r = r + st[0] * 0.17 * sw;
      g = g + st[1] * 0.17 * sw;
      b = b + st[2] * 0.17 * sw;
    }
    if (ht) {
      r = r + ht[0] * 0.17 * hw;
      g = g + ht[1] * 0.17 * hw;
      b = b + ht[2] * 0.17 * hw;
    }
  }

  // 10. highlight shoulder (colour-only; baked into the 33^3 LUT)
  if (c.shoulder > 0) {
    r = shoulderChannel(r, c.shoulder);
    g = shoulderChannel(g, c.shoulder);
    b = shoulderChannel(b, c.shoulder);
  }

  return [clamp01(r), clamp01(g), clamp01(b)];
}

/** Evaluate one colour through the film pipeline (compiles curves per call; for batches use buildLookLut). */
export function evaluateColor(rIn: number, gIn: number, bIn: number, p: ColorParams): [number, number, number] {
  return evaluateCompiled(rIn, gIn, bIn, compileColor(p));
}

/** Build a 3D LUT from colour parameters. Output nodes are 0..255. */
export function buildLookLut(p: ColorParams, size = 33): Lut3D {
  const N = size;
  const m = N - 1;
  const data = new Uint8Array(N * N * N * 3);
  const compiled = compileColor(p);
  for (let b = 0; b < N; b++) {
    const bv = b / m;
    for (let g = 0; g < N; g++) {
      const gv = g / m;
      for (let r = 0; r < N; r++) {
        const rv = r / m;
        const out = evaluateCompiled(rv, gv, bv, compiled);
        const i = (b * N * N + g * N + r) * 3;
        data[i] = Math.round(out[0] * 255);
        data[i + 1] = Math.round(out[1] * 255);
        data[i + 2] = Math.round(out[2] * 255);
      }
    }
  }
  return { size: N, data };
}

/** Colour-only adjustments applied after a base LUT (inputs/outputs 0..1). */
export function applyAdjustmentsColor(rIn: number, gIn: number, bIn: number, a: Adjustments): [number, number, number] {
  let r = clamp01(rIn);
  let g = clamp01(gIn);
  let b = clamp01(bIn);

  if (a.exposure !== 0) {
    const k = Math.pow(2, a.exposure);
    r = linearToSrgb(clamp01(srgbToLinear(r) * k));
    g = linearToSrgb(clamp01(srgbToLinear(g) * k));
    b = linearToSrgb(clamp01(srgbToLinear(b) * k));
  }
  if (a.temperature !== 0) {
    const t = (a.temperature / 50) * 0.32;
    r = clamp01(r * (1 + t * 0.95));
    g = clamp01(g * (1 - t * 0.08));
    b = clamp01(b * (1 - t * 1.02));
  }
  if (a.contrast !== 0) {
    const k = 1 + (a.contrast / 50) * 0.42;
    r = clamp01(0.5 + (r - 0.5) * k);
    g = clamp01(0.5 + (g - 0.5) * k);
    b = clamp01(0.5 + (b - 0.5) * k);
  }
  if (a.fade !== 0) {
    const f = (a.fade / 50) * 0.22;
    r = clamp01(r * (1 - 0.22 * f) + 0.12 * f);
    g = clamp01(g * (1 - 0.22 * f) + 0.12 * f);
    b = clamp01(b * (1 - 0.22 * f) + 0.12 * f);
  }
  return [r, g, b];
}

export function hasColorAdjustments(a: Adjustments): boolean {
  return a.exposure !== 0 || a.contrast !== 0 || a.temperature !== 0 || a.fade !== 0;
}

/**
 * Compose a base LUT (any size) with colour adjustments into a 33³ LUT.
 * This is the final LUT used for rendering and `.cube` export.
 */
export function composeLut(base: Lut3D, adjustments: Adjustments, size = 33): Lut3D {
  const N = size;
  const m = N - 1;
  const data = new Uint8Array(N * N * N * 3);
  const neutral = !hasColorAdjustments(adjustments);
  for (let b = 0; b < N; b++) {
    for (let g = 0; g < N; g++) {
      for (let r = 0; r < N; r++) {
        const i = (b * N * N + g * N + r) * 3;
        let out: [number, number, number];
        if (base.size === N && neutral) {
          out = [base.data[i], base.data[i + 1], base.data[i + 2]];
        } else {
          const s = sampleLut(base, (r / m) * 255, (g / m) * 255, (b / m) * 255);
          if (neutral) {
            out = [s[0], s[1], s[2]];
          } else {
            const c = applyAdjustmentsColor(s[0] / 255, s[1] / 255, s[2] / 255, adjustments);
            out = [c[0] * 255, c[1] * 255, c[2] * 255];
          }
        }
        data[i] = clamp255(Math.round(out[0]));
        data[i + 1] = clamp255(Math.round(out[1]));
        data[i + 2] = clamp255(Math.round(out[2]));
      }
    }
  }
  return { size: N, data };
}

/** Modest, neutral colour settings used when only an imported LUT is active. */
export const NEUTRAL_LOOK: ColorParams = {
  grain: 0,
  vignette: 0,
  intensity: 1,
};
