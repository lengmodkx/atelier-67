import { normalizeGrainSize, normalizeUnitTexture, type LookTextureParams } from './color';
import { prepareSampler, type Lut3D } from './cube';

export interface EffectOptions {
  /** Final 3D LUT (already includes colour adjustments) */
  lut: Lut3D;
  /** 0..1 blend between original and processed colour */
  intensity: number;
  /** 0..1 */
  grain: number;
  /** 0..1 */
  vignette: number;
  /** deterministic seed for grain */
  seed?: number | string;
  /** Optional spatial texture controls (grain size/chroma, vignette softness, halation/bloom). */
  texture?: LookTextureParams;
}

export function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1000003;
}

export function normalizeSeed(seed?: number | string): number {
  if (typeof seed === 'number') return Math.abs(Math.floor(seed)) % 1000003 || 7;
  if (typeof seed === 'string') return hashString(seed) || 7;
  return 7;
}

const NOISE_SIZE = 256;
const noiseCache = new Map<number, Float32Array>();

function getNoiseTile(seed: number): Float32Array {
  let tile = noiseCache.get(seed);
  if (tile) return tile;
  tile = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  let s = (seed >>> 0) || 1;
  const rnd = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
  for (let i = 0; i < tile.length; i++) {
    tile[i] = (rnd() + rnd()) * 0.72;
  }
  noiseCache.set(seed, tile);
  return tile;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const HALATION_BIAS = [1.0, 0.34, 0.1] as const;
const BLOOM_BIAS = [1.0, 0.96, 0.9] as const;
const POST_MAX_LONG_EDGE = 192;

interface PostPass {
  dw: number;
  dh: number;
  halation: number;
  bloom: number;
  haloRadius: number;
  bloomRadius: number;
  maxLuma: Float32Array;
  haloBlur: Float32Array | null;
  glowBlur: Float32Array | null;
  scratch: Float32Array;
}

interface RenderKernel {
  w: number;
  h: number;
  src: Uint8ClampedArray;
  out: Uint8ClampedArray;
  lut: ReturnType<typeof prepareSampler>;
  intensity: number;
  grain: number;
  vignette: number;
  tile: Float32Array;
  grainScale: number;
  grainScaleEffective: number;
  grainSize: number;
  grainChroma: number;
  grainAmp: number;
  gxOff: number;
  gyOff: number;
  xRad: Float32Array;
  vignetteSoftness: number;
  simple: boolean;
  post: PostPass | null;
}

function createPostPass(width: number, height: number, halation: number, bloom: number): PostPass {
  const longEdge = Math.max(width, height);
  const scale = longEdge > POST_MAX_LONG_EDGE ? POST_MAX_LONG_EDGE / longEdge : 1;
  const dw = Math.max(1, Math.round(width * scale));
  const dh = Math.max(1, Math.round(height * scale));
  const radiusFactor = Math.max(dw, dh) / POST_MAX_LONG_EDGE;
  const haloRadius = Math.max(1, Math.round(2 * radiusFactor));
  const bloomRadius = Math.max(1, Math.round(5 * radiusFactor));
  const cells = dw * dh;
  return {
    dw,
    dh,
    halation,
    bloom,
    haloRadius,
    bloomRadius,
    maxLuma: new Float32Array(cells),
    haloBlur: halation > 0 ? new Float32Array(cells) : null,
    glowBlur: bloom > 0 ? new Float32Array(cells) : null,
    scratch: new Float32Array(cells),
  };
}

function createKernel(width: number, height: number, src: Uint8ClampedArray, opts: EffectOptions): RenderKernel {
  const lut = prepareSampler(opts.lut);
  const seed = normalizeSeed(opts.seed);
  const grain = Math.max(0, Math.min(1, opts.grain));
  const vignette = Math.max(0, Math.min(1, opts.vignette));
  const grainSize = normalizeGrainSize(opts.texture?.grainSize);
  const grainChroma = normalizeUnitTexture(opts.texture?.grainChroma);
  const vignetteSoftness = normalizeUnitTexture(opts.texture?.vignetteSoftness);
  const halation = normalizeUnitTexture(opts.texture?.halation);
  const bloom = normalizeUnitTexture(opts.texture?.bloom);
  const longEdge = Math.max(width, height);
  const grainScale = Math.max(1, longEdge / 1600);
  const tile = grain > 0 ? getNoiseTile(seed) : (null as unknown as Float32Array);
  const xRad = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const dx = (x / (width - 1 || 1) - 0.5) * 2;
    xRad[x] = dx * dx;
  }
  const intensity = Math.max(0, Math.min(1, opts.intensity));
  return {
    w: width,
    h: height,
    src,
    out: new Uint8ClampedArray(src.length),
    lut,
    intensity,
    grain,
    vignette,
    tile,
    grainScale,
    grainScaleEffective: grainScale * grainSize,
    grainSize,
    grainChroma,
    grainAmp: grain * 0.115,
    gxOff: seed % 97,
    gyOff: (seed * 7) % 113,
    xRad,
    vignetteSoftness,
    simple: grain === 0 && vignette === 0,
    // Zero allocations for halation/bloom when both are disabled (legacy path).
    post: halation > 0 || bloom > 0 ? createPostPass(width, height, halation, bloom) : null,
  };
}

function processRows(k: RenderKernel, yStart: number, yEnd: number): void {
  const { w, h, src, out, lut, tile, intensity, grainAmp, grainScale, vignette, xRad, simple } = k;
  const { data: lutData, r0, r1, rf, g0, g1, gf, b0, b1, bf, strideG, strideB } = lut;
  const useBlend = intensity < 0.999;
  const legacyGrain = k.grainSize === 1 && k.grainChroma === 0;
  const legacyVignette = k.vignetteSoftness === 0;
  const effScale = k.grainScaleEffective;
  const chromaMix = 0.25 * k.grainChroma;
  const chromaBase = 1 - chromaMix;
  for (let y = yStart; y < yEnd; y++) {
    const rowBase = y * w * 4;
    const dy = (y / (h - 1 || 1) - 0.5) * 2;
    const dy2 = dy * dy;
    const gy = Math.floor(y / grainScale + k.gyOff) & 255;
    const gyRow = gy * NOISE_SIZE;
    let gyRowTex = 0;
    let gyTex = 0;
    if (!legacyGrain) {
      gyTex = Math.floor(y / effScale + k.gyOff) & 255;
      gyRowTex = gyTex * NOISE_SIZE;
    }
    for (let x = 0; x < w; x++) {
      const p = rowBase + x * 4;
      const R = src[p];
      const G = src[p + 1];
      const B = src[p + 2];

      const ar = r0[R], br = r1[R], fr = rf[R];
      const ag = g0[G], bg = g1[G], fg = gf[G];
      const ab = b0[B], bb = b1[B], fb = bf[B];
      const baseB0 = ab * strideB;
      const baseB1 = bb * strideB;
      const baseG0 = ag * strideG;
      const baseG1 = bg * strideG;
      const i000 = baseB0 + baseG0 + ar * 3;
      const i100 = baseB0 + baseG0 + br * 3;
      const i010 = baseB0 + baseG1 + ar * 3;
      const i110 = baseB0 + baseG1 + br * 3;
      const i001 = baseB1 + baseG0 + ar * 3;
      const i101 = baseB1 + baseG0 + br * 3;
      const i011 = baseB1 + baseG1 + ar * 3;
      const i111 = baseB1 + baseG1 + br * 3;

      const wf0 = 1 - fg;
      const wf1 = fg;
      const wb0 = 1 - fb;
      const wb1 = fb;

      const r00 = lutData[i000] * (1 - fr) + lutData[i100] * fr;
      const r10 = lutData[i010] * (1 - fr) + lutData[i110] * fr;
      const r01 = lutData[i001] * (1 - fr) + lutData[i101] * fr;
      const r11 = lutData[i011] * (1 - fr) + lutData[i111] * fr;
      let nr = (r00 * wf0 + r10 * wf1) * wb0 + (r01 * wf0 + r11 * wf1) * wb1;

      const g00 = lutData[i000 + 1] * (1 - fr) + lutData[i100 + 1] * fr;
      const g10 = lutData[i010 + 1] * (1 - fr) + lutData[i110 + 1] * fr;
      const g01 = lutData[i001 + 1] * (1 - fr) + lutData[i101 + 1] * fr;
      const g11 = lutData[i011 + 1] * (1 - fr) + lutData[i111 + 1] * fr;
      let ng = (g00 * wf0 + g10 * wf1) * wb0 + (g01 * wf0 + g11 * wf1) * wb1;

      const b00 = lutData[i000 + 2] * (1 - fr) + lutData[i100 + 2] * fr;
      const b10 = lutData[i010 + 2] * (1 - fr) + lutData[i110 + 2] * fr;
      const b01 = lutData[i001 + 2] * (1 - fr) + lutData[i101 + 2] * fr;
      const b11 = lutData[i011 + 2] * (1 - fr) + lutData[i111 + 2] * fr;
      let nb = (b00 * wf0 + b10 * wf1) * wb0 + (b01 * wf0 + b11 * wf1) * wb1;

      if (useBlend) {
        nr = R + (nr - R) * intensity;
        ng = G + (ng - G) * intensity;
        nb = B + (nb - B) * intensity;
      }

      if (!simple) {
        if (grainAmp > 0) {
          if (legacyGrain) {
            // EXACT legacy grain loop (must remain byte-identical when texture is default).
            const gx = Math.floor(x / grainScale + k.gxOff) & 255;
            const g = tile[gyRow + gx];
            const luma = (nr + ng + nb) / 765;
            const falloff = 0.56 + 0.44 * (1 - Math.min(1, Math.abs(luma - 0.45) * 1.55));
            const n = g * grainAmp * 255 * falloff;
            nr += n;
            ng += n;
            nb += n;
          } else {
            const gx = Math.floor(x / effScale + k.gxOff) & 255;
            const g0v = tile[gyRowTex + gx];
            const gR = tile[((gyTex + 17) & 255) * NOISE_SIZE + ((gx + 37) & 255)];
            const gG = tile[((gyTex + 53) & 255) * NOISE_SIZE + ((gx + 97) & 255)];
            const gB = tile[((gyTex + 101) & 255) * NOISE_SIZE + ((gx + 157) & 255)];
            const luma = (nr + ng + nb) / 765;
            const falloff = 0.56 + 0.44 * (1 - Math.min(1, Math.abs(luma - 0.45) * 1.55));
            const attenuation = 1 - 0.7 * smoothstep(0.72, 1.0, luma);
            const base = grainAmp * 255 * falloff * attenuation;
            nr += (g0v * chromaBase + gR * chromaMix) * base;
            ng += (g0v * chromaBase + gG * chromaMix) * base;
            nb += (g0v * chromaBase + gB * chromaMix) * base;
          }
        }
        if (vignette > 0) {
          let m: number;
          if (legacyVignette) {
            // EXACT legacy radial vignette.
            const d = Math.sqrt(xRad[x] + dy2) * 0.70710678;
            let t = (d - 0.36) / 0.6;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const s = t * t * (3 - 2 * t);
            m = 1 - vignette * 0.62 * s;
          } else {
            const s = k.vignetteSoftness;
            const d = Math.sqrt(xRad[x] * (1 - 0.12 * s) + dy2 * (1 + 0.12 * s)) * 0.70710678;
            let t = (d - (0.36 + 0.06 * s)) / (0.6 + 0.18 * s);
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            m = 1 - vignette * 0.62 * t * t * (3 - 2 * t);
          }
          nr *= m;
          ng *= m;
          nb *= m;
        }
      }

      out[p] = nr < 0 ? 0 : nr > 255 ? 255 : nr;
      out[p + 1] = ng < 0 ? 0 : ng > 255 ? 255 : ng;
      out[p + 2] = nb < 0 ? 0 : nb > 255 ? 255 : nb;
      out[p + 3] = src[p + 3];
    }
  }
}

/* ---------- halation / bloom post-pass ---------- */

function downsampleRows(p: PostPass, out: Uint8ClampedArray, width: number, height: number, yStart: number, yEnd: number): void {
  const { dw, dh, maxLuma } = p;
  for (let y = yStart; y < yEnd; y++) {
    const dy = Math.min(dh - 1, Math.floor((y * dh) / height));
    const row = dy * dw;
    const base = y * width * 4;
    for (let x = 0; x < width; x++) {
      const i = base + x * 4;
      // Ignore fully transparent pixels when extracting highlights.
      if (out[i + 3] === 0) continue;
      const L = (0.2126 * out[i] + 0.7152 * out[i + 1] + 0.0722 * out[i + 2]) / 255;
      const dx = Math.min(dw - 1, Math.floor((x * dw) / width));
      const idx = row + dx;
      if (L > maxLuma[idx]) maxLuma[idx] = L;
    }
  }
}

function boxBlurH(src: Float32Array, dst: Float32Array, w: number, h: number, r: number): void {
  const win = r * 2 + 1;
  const inv = 1 / win;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let i = -r; i <= r; i++) {
      const xi = i < 0 ? 0 : i >= w ? w - 1 : i;
      sum += src[row + xi];
    }
    for (let x = 0; x < w; x++) {
      dst[row + x] = sum * inv;
      const outXi = x - r;
      const inXi = x + r + 1;
      const oc = outXi < 0 ? 0 : outXi >= w ? w - 1 : outXi;
      const ic = inXi < 0 ? 0 : inXi >= w ? w - 1 : inXi;
      sum += src[row + ic] - src[row + oc];
    }
  }
}

function boxBlurV(src: Float32Array, dst: Float32Array, w: number, h: number, r: number): void {
  const win = r * 2 + 1;
  const inv = 1 / win;
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let i = -r; i <= r; i++) {
      const yi = i < 0 ? 0 : i >= h ? h - 1 : i;
      sum += src[yi * w + x];
    }
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum * inv;
      const outYi = y - r;
      const inYi = y + r + 1;
      const oc = outYi < 0 ? 0 : outYi >= h ? h - 1 : outYi;
      const ic = inYi < 0 ? 0 : inYi >= h ? h - 1 : inYi;
      sum += src[ic * w + x] - src[oc * w + x];
    }
  }
}

/** Three separable box blur passes (H then V each pass), edge-clamped sliding window. */
function blurThreePasses(buf: Float32Array, scratch: Float32Array, w: number, h: number, r: number): void {
  for (let pass = 0; pass < 3; pass++) {
    boxBlurH(buf, scratch, w, h, r);
    boxBlurV(scratch, buf, w, h, r);
  }
}

/** Prepare extract buffers and run box blurs; sync and async both call this once. */
function prepareBlurredBuffers(p: PostPass): void {
  const cells = p.dw * p.dh;
  if (p.haloBlur) {
    for (let i = 0; i < cells; i++) p.haloBlur[i] = smoothstep(0.78, 0.96, p.maxLuma[i]);
    blurThreePasses(p.haloBlur, p.scratch, p.dw, p.dh, p.haloRadius);
  }
  if (p.glowBlur) {
    for (let i = 0; i < cells; i++) p.glowBlur[i] = smoothstep(0.68, 0.94, p.maxLuma[i]);
    blurThreePasses(p.glowBlur, p.scratch, p.dw, p.dh, p.bloomRadius);
  }
}

function sampleBilinear(buf: Float32Array, dw: number, dh: number, x: number, y: number, width: number, height: number): number {
  let sx = ((x + 0.5) * dw) / width - 0.5;
  let sy = ((y + 0.5) * dh) / height - 0.5;
  sx = sx < 0 ? 0 : sx > dw - 1 ? dw - 1 : sx;
  sy = sy < 0 ? 0 : sy > dh - 1 ? dh - 1 : sy;
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const x1 = x0 + 1 < dw ? x0 + 1 : x0;
  const y1 = y0 + 1 < dh ? y0 + 1 : y0;
  const fx = sx - x0;
  const fy = sy - y0;
  const a = buf[y0 * dw + x0];
  const b = buf[y0 * dw + x1];
  const c = buf[y1 * dw + x0];
  const d = buf[y1 * dw + x1];
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

function blendRows(
  p: PostPass,
  out: Uint8ClampedArray,
  width: number,
  height: number,
  yStart: number,
  yEnd: number,
  intensity: number,
): void {
  const { dw, dh, halation, bloom, haloBlur, glowBlur } = p;
  const hasHalo = Boolean(haloBlur) && halation > 0;
  const hasGlow = Boolean(glowBlur) && bloom > 0;
  for (let y = yStart; y < yEnd; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const halo = hasHalo ? sampleBilinear(haloBlur as Float32Array, dw, dh, x, y, width, height) : 0;
      const glow = hasGlow ? sampleBilinear(glowBlur as Float32Array, dw, dh, x, y, width, height) : 0;
      const h = Math.max(0, Math.min(1, halation * intensity * halo * 0.3));
      const b = Math.max(0, Math.min(1, bloom * intensity * glow * 0.22));
      if (h === 0 && b === 0) continue;
      for (let c = 0; c < 3; c++) {
        const cN = out[i + c] / 255;
        const res = 1 - (1 - cN) * (1 - h * HALATION_BIAS[c]) * (1 - b * BLOOM_BIAS[c]);
        const v = res * 255;
        out[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
      // Alpha is intentionally never altered.
    }
  }
}

function finishPostPassSync(k: RenderKernel): void {
  const p = k.post;
  if (!p) return;
  downsampleRows(p, k.out, k.w, k.h, 0, k.h);
  prepareBlurredBuffers(p);
  blendRows(p, k.out, k.w, k.h, 0, k.h, k.intensity);
}

/** Pure CPU renderer for RGBA buffers (no DOM dependencies — also used by Node test scripts). */
export function renderRgbaBuffer(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  opts: EffectOptions,
): Uint8ClampedArray {
  const k = createKernel(width, height, src, opts);
  processRows(k, 0, height);
  finishPostPassSync(k);
  return k.out;
}

export function renderRgbaBufferAsync(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  opts: EffectOptions,
  onProgress?: (progress: number) => void,
): Promise<Uint8ClampedArray> {
  const k = createKernel(width, height, src, opts);
  const rowsPerChunk = Math.max(24, Math.ceil(height / 18));
  return new Promise((resolve) => {
    let y = 0;
    const finish = () => {
      onProgress?.(1);
      resolve(k.out);
    };
    const stepProcess = () => {
      if (y >= height) {
        if (!k.post) {
          finish();
          return;
        }
        y = 0;
        stepDownsample();
        return;
      }
      const end = Math.min(height, y + rowsPerChunk);
      processRows(k, y, end);
      y = end;
      onProgress?.(k.post ? Math.min(0.6, (y / height) * 0.6) : Math.min(1, y / height));
      setTimeout(stepProcess, 0);
    };
    const stepDownsample = () => {
      const p = k.post as PostPass;
      if (y >= height) {
        prepareBlurredBuffers(p);
        onProgress?.(0.75);
        y = 0;
        stepBlend();
        return;
      }
      const end = Math.min(height, y + rowsPerChunk);
      downsampleRows(p, k.out, width, height, y, end);
      y = end;
      onProgress?.(0.6 + Math.min(0.12, (y / height) * 0.12));
      setTimeout(stepDownsample, 0);
    };
    const stepBlend = () => {
      const p = k.post as PostPass;
      if (y >= height) {
        finish();
        return;
      }
      const end = Math.min(height, y + rowsPerChunk);
      blendRows(p, k.out, width, height, y, end, k.intensity);
      y = end;
      onProgress?.(0.75 + Math.min(0.24, (y / height) * 0.24));
      setTimeout(stepBlend, 0);
    };
    if (!k.post) {
      // Legacy progress sequence for default texture.
      const legacyStep = () => {
        if (y >= height) {
          finish();
          return;
        }
        const end = Math.min(height, y + rowsPerChunk);
        processRows(k, y, end);
        y = end;
        onProgress?.(Math.min(1, y / height));
        setTimeout(legacyStep, 0);
      };
      legacyStep();
      return;
    }
    stepProcess();
  });
}
