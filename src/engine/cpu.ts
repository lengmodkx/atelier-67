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
  grainAmp: number;
  gxOff: number;
  gyOff: number;
  xRad: Float32Array;
  simple: boolean;
}

function createKernel(width: number, height: number, src: Uint8ClampedArray, opts: EffectOptions): RenderKernel {
  const lut = prepareSampler(opts.lut);
  const seed = normalizeSeed(opts.seed);
  const grain = Math.max(0, Math.min(1, opts.grain));
  const vignette = Math.max(0, Math.min(1, opts.vignette));
  const longEdge = Math.max(width, height);
  const grainScale = Math.max(1, longEdge / 1600);
  const tile = grain > 0 ? getNoiseTile(seed) : (null as unknown as Float32Array);
  const xRad = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const dx = (x / (width - 1 || 1) - 0.5) * 2;
    xRad[x] = dx * dx;
  }
  return {
    w: width,
    h: height,
    src,
    out: new Uint8ClampedArray(src.length),
    lut,
    intensity: Math.max(0, Math.min(1, opts.intensity)),
    grain,
    vignette,
    tile,
    grainScale,
    grainAmp: grain * 0.115,
    gxOff: seed % 97,
    gyOff: (seed * 7) % 113,
    xRad,
    simple: grain === 0 && vignette === 0,
  };
}

function processRows(k: RenderKernel, yStart: number, yEnd: number): void {
  const { w, h, src, out, lut, tile, intensity, grainAmp, grainScale, vignette, xRad, simple } = k;
  const { data: lutData, r0, r1, rf, g0, g1, gf, b0, b1, bf, strideG, strideB } = lut;
  const useBlend = intensity < 0.999;
  for (let y = yStart; y < yEnd; y++) {
    const rowBase = y * w * 4;
    const dy = (y / (h - 1 || 1) - 0.5) * 2;
    const dy2 = dy * dy;
    const gy = Math.floor(y / grainScale + k.gyOff) & 255;
    const gyRow = gy * NOISE_SIZE;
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
          const gx = Math.floor(x / grainScale + k.gxOff) & 255;
          const g = tile[gyRow + gx];
          const luma = (nr + ng + nb) / 765;
          const falloff = 0.56 + 0.44 * (1 - Math.min(1, Math.abs(luma - 0.45) * 1.55));
          const n = g * grainAmp * 255 * falloff;
          nr += n;
          ng += n;
          nb += n;
        }
        if (vignette > 0) {
          const d = Math.sqrt(xRad[x] + dy2) * 0.70710678;
          let t = (d - 0.36) / 0.6;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const s = t * t * (3 - 2 * t);
          const m = 1 - vignette * 0.62 * s;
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

/** Pure CPU renderer for RGBA buffers (no DOM dependencies — also used by Node test scripts). */
export function renderRgbaBuffer(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  opts: EffectOptions,
): Uint8ClampedArray {
  const k = createKernel(width, height, src, opts);
  processRows(k, 0, height);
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
    const step = () => {
      if (y >= height) {
        onProgress?.(1);
        resolve(k.out);
        return;
      }
      const end = Math.min(height, y + rowsPerChunk);
      processRows(k, y, end);
      y = end;
      onProgress?.(Math.min(1, y / height));
      setTimeout(step, 0);
    };
    step();
  });
}
