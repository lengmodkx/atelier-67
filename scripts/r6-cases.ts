import { createHash } from 'node:crypto';
import type { EffectOptions } from '../src/engine/cpu';
import type { Lut3D } from '../src/engine/cube';

/** Original 12 recipe IDs in declaration order (R6 baseline set). */
export const LEGACY_RECIPE_IDS = [
  'sol-200',
  'mist-67',
  'amber-room',
  'night-flight',
  'silver-400',
  'cyan-ridge',
  'vermilion',
  'peach-soda',
  'darkroom',
  'daylight-67',
  'dusk-line',
  'porcelain',
] as const;

export type AlphaMode = 'opaque' | 'mixed';

export interface LegacyRenderCase {
  name: string;
  recipeId: string;
  width: number;
  height: number;
  seed: number | string;
  intensity: number;
  grain: number;
  vignette: number;
  alphaMode: AlphaMode;
  bufferSeed: number;
}

/**
 * Deterministic synthetic RGBA buffers covering multiple dimensions, alpha
 * values (opaque + mixed with fully transparent and partial-alpha pixels),
 * seeds, intensities, and grain/vignette on/off.
 */
export const LEGACY_RENDER_CASES: LegacyRenderCase[] = [
  { name: 'sol-200/mixed/grain-vig', recipeId: 'sol-200', width: 64, height: 48, seed: 'legacy-a', intensity: 1, grain: 0.4, vignette: 0.35, alphaMode: 'mixed', bufferSeed: 101 },
  { name: 'mist-67/opaque/grain', recipeId: 'mist-67', width: 97, height: 61, seed: 42, intensity: 0.5, grain: 0.6, vignette: 0, alphaMode: 'opaque', bufferSeed: 202 },
  { name: 'amber-room/mixed/intensity0', recipeId: 'amber-room', width: 160, height: 90, seed: 'legacy-b', intensity: 0, grain: 0.5, vignette: 0.5, alphaMode: 'mixed', bufferSeed: 303 },
  { name: 'night-flight/opaque/vignette', recipeId: 'night-flight', width: 33, height: 17, seed: 7, intensity: 1, grain: 0, vignette: 0.4, alphaMode: 'opaque', bufferSeed: 404 },
  { name: 'silver-400/mixed/heavy', recipeId: 'silver-400', width: 120, height: 80, seed: 'silver', intensity: 0.85, grain: 0.8, vignette: 0.6, alphaMode: 'mixed', bufferSeed: 505 },
  { name: 'cyan-ridge/opaque/medium', recipeId: 'cyan-ridge', width: 80, height: 120, seed: 'ridge', intensity: 1, grain: 0.3, vignette: 0.3, alphaMode: 'opaque', bufferSeed: 606 },
  { name: 'vermilion/mixed/light', recipeId: 'vermilion', width: 48, height: 48, seed: 123, intensity: 0.7, grain: 0.2, vignette: 0.2, alphaMode: 'mixed', bufferSeed: 707 },
  { name: 'peach-soda/opaque/light', recipeId: 'peach-soda', width: 64, height: 32, seed: 'peach', intensity: 1, grain: 0.1, vignette: 0.1, alphaMode: 'opaque', bufferSeed: 808 },
  { name: 'darkroom/mixed/heavy', recipeId: 'darkroom', width: 96, height: 64, seed: 'dark', intensity: 1, grain: 0.5, vignette: 0.5, alphaMode: 'mixed', bufferSeed: 909 },
  { name: 'daylight-67/opaque/light', recipeId: 'daylight-67', width: 72, height: 72, seed: 'day', intensity: 1, grain: 0.25, vignette: 0.15, alphaMode: 'opaque', bufferSeed: 1010 },
  { name: 'dusk-line/mixed/medium', recipeId: 'dusk-line', width: 128, height: 72, seed: 'dusk', intensity: 0.9, grain: 0.35, vignette: 0.25, alphaMode: 'mixed', bufferSeed: 1111 },
  { name: 'porcelain/opaque/light', recipeId: 'porcelain', width: 54, height: 36, seed: 'porc', intensity: 1, grain: 0.2, vignette: 0.16, alphaMode: 'opaque', bufferSeed: 1212 },
  { name: 'sol-200/mixed/lut-only', recipeId: 'sol-200', width: 65, height: 49, seed: 0, intensity: 1, grain: 0, vignette: 0, alphaMode: 'mixed', bufferSeed: 1313 },
  { name: 'night-flight/opaque/extremes', recipeId: 'night-flight', width: 16, height: 16, seed: 'tiny', intensity: 0.33, grain: 1, vignette: 1, alphaMode: 'opaque', bufferSeed: 1414 },
  { name: 'silver-400/mixed/lut-only', recipeId: 'silver-400', width: 32, height: 24, seed: 'mono', intensity: 1, grain: 0, vignette: 0, alphaMode: 'mixed', bufferSeed: 1515 },
  { name: 'vermilion/mixed/extremes', recipeId: 'vermilion', width: 100, height: 70, seed: 'edge', intensity: 0.5, grain: 0.9, vignette: 0.9, alphaMode: 'mixed', bufferSeed: 1616 },
];

export function makeSyntheticBuffer(
  width: number,
  height: number,
  bufferSeed: number,
  alphaMode: AlphaMode,
): Uint8ClampedArray {
  let s = (bufferSeed >>> 0) || 1;
  const rnd = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const fx = width > 1 ? x / (width - 1) : 0;
      const fy = height > 1 ? y / (height - 1) : 0;
      // Smooth gradients + hot spots + deterministic noise (catches LUT, grain, vignette).
      const hot = (x > width * 0.35 && x < width * 0.55 && y > height * 0.3 && y < height * 0.5) ? 120 : 0;
      data[i] = Math.max(0, Math.min(255, Math.round(fx * 190 + rnd() * 45 + hot)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round(fy * 185 + rnd() * 45 + hot * 0.8)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round((1 - fx) * 170 + rnd() * 55 + hot * 0.5)));
      if (alphaMode === 'opaque') {
        data[i + 3] = 255;
      } else {
        const m = (x * 7 + y * 13 + bufferSeed) % 11;
        data[i + 3] = m === 0 ? 0 : m === 1 ? 64 : m === 2 ? 200 : 255;
      }
    }
  }
  return data;
}

export function sha256Hex(data: Uint8Array | string): string {
  return createHash('sha256').update(data).digest('hex');
}

export function lutSha256(lut: Lut3D): string {
  return sha256Hex(lut.data);
}

export interface LegacyRenderCaseOpts {
  lut: Lut3D;
  intensity: number;
  grain: number;
  vignette: number;
  seed?: number | string;
}

export function legacyEffectOptions(c: LegacyRenderCase, lut: Lut3D): EffectOptions {
  return {
    lut,
    intensity: c.intensity,
    grain: c.grain,
    vignette: c.vignette,
    seed: c.seed,
  };
}
