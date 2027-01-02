import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RECIPES, RECIPE_BY_ID } from '../src/data/recipes';
import { SAMPLE_BY_ID } from '../src/data/samples';
import { buildLookLut, evaluateColor, type ColorParams, type LookTextureParams } from '../src/engine/color';
import { parseCube, serializeCube, identityLut } from '../src/engine/cube';
import { renderRgbaBuffer, renderRgbaBufferAsync, type EffectOptions } from '../src/engine/cpu';
import {
  LEGACY_RECIPE_IDS,
  LEGACY_RENDER_CASES,
  legacyEffectOptions,
  lutSha256,
  makeSyntheticBuffer,
  sha256Hex,
} from './r6-cases';

interface Check {
  name: string;
  ok: boolean;
  detail: string;
}
const checks: Check[] = [];
const check = (name: string, ok: boolean, detail = '') => {
  checks.push({ name, ok: Boolean(ok), detail });
};

const fixturePath = resolve('scripts/fixtures/r6-legacy-baseline.json');
const fixture = JSON.parse(readFileSync(fixturePath, 'utf8')) as {
  recipeIds: string[];
  recipes: Array<{ id: string; recipeSha256: string; lutSha256: string }>;
  renders: Array<{
    name: string;
    recipeId: string;
    outputSha256: string;
    width: number;
    height: number;
    bufferSeed: number;
    alphaMode: 'opaque' | 'mixed';
    seed: number | string;
    intensity: number;
    grain: number;
    vignette: number;
  }>;
};

async function main() {
  /* ---------- 1. Legacy byte-for-byte parity ---------- */
  const firstTwelve = RECIPES.slice(0, 12);
  check(
    'legacy: first 12 recipe IDs match fixture order',
    JSON.stringify(firstTwelve.map((r) => r.id)) === JSON.stringify(fixture.recipeIds) &&
      JSON.stringify(fixture.recipeIds) === JSON.stringify([...LEGACY_RECIPE_IDS]),
    `ids=${firstTwelve.map((r) => r.id).join(',')}`,
  );

  let recipeHashOk = true;
  let lutHashOk = true;
  const recipeMismatches: string[] = [];
  const lutMismatches: string[] = [];
  for (const expected of fixture.recipes) {
    const recipe = RECIPE_BY_ID[expected.id];
    if (!recipe) {
      recipeHashOk = false;
      lutHashOk = false;
      recipeMismatches.push(`${expected.id}:missing`);
      continue;
    }
    const rh = sha256Hex(JSON.stringify(recipe));
    if (rh !== expected.recipeSha256) {
      recipeHashOk = false;
      recipeMismatches.push(`${expected.id}:recipe`);
    }
    const lh = lutSha256(buildLookLut(recipe.look, 33));
    if (lh !== expected.lutSha256) {
      lutHashOk = false;
      lutMismatches.push(`${expected.id}:lut`);
    }
  }
  check('legacy: all 12 recipe objects byte-identical', recipeHashOk, recipeMismatches.join(',') || '12/12 match');
  check('legacy: all 12 33^3 LUT byte-identical', lutHashOk, lutMismatches.join(',') || '12/12 match');

  let syncOk = true;
  let asyncOk = true;
  const renderMismatches: string[] = [];
  for (const expected of fixture.renders) {
    const c = LEGACY_RENDER_CASES.find((x) => x.name === expected.name);
    if (!c) {
      syncOk = false;
      asyncOk = false;
      renderMismatches.push(`${expected.name}:case-missing`);
      continue;
    }
    const recipe = RECIPE_BY_ID[expected.recipeId];
    const lut = buildLookLut(recipe.look, 33);
    const src = makeSyntheticBuffer(c.width, c.height, c.bufferSeed, c.alphaMode);
    const options = legacyEffectOptions(c, lut);
    const syncOut = renderRgbaBuffer(src, c.width, c.height, options);
    const asyncOut = await renderRgbaBufferAsync(src, c.width, c.height, options);
    if (sha256Hex(syncOut) !== expected.outputSha256) {
      syncOk = false;
      renderMismatches.push(`${expected.name}:sync`);
    }
    if (sha256Hex(asyncOut) !== expected.outputSha256) {
      asyncOk = false;
      renderMismatches.push(`${expected.name}:async`);
    }
  }
  check('legacy: all 16 sync RGBA renders byte-identical', syncOk, renderMismatches.filter((m) => m.endsWith(':sync') || m.endsWith(':case-missing')).join(',') || `${fixture.renders.length} cases match`);
  check('legacy: all 16 async RGBA renders byte-identical', asyncOk, renderMismatches.filter((m) => m.endsWith(':async') || m.endsWith(':case-missing')).join(',') || `${fixture.renders.length} cases match`);

  /* ---------- 2. Recipe library metadata ---------- */
  const ids = RECIPES.map((r) => r.id);
  check('recipes: 14 recipes with unique IDs', RECIPES.length === 14 && new Set(ids).size === 14, `count=${RECIPES.length}`);
  const metadataIssues: string[] = [];
  for (const r of RECIPES) {
    for (const key of ['id', 'name', 'en', 'tagline', 'description', 'story', 'author', 'authorRole', 'coverSample'] as const) {
      if (typeof r[key] !== 'string' || !String(r[key]).trim()) metadataIssues.push(`${r.id}.${key}`);
    }
    if (!Array.isArray(r.categories) || r.categories.length === 0) metadataIssues.push(`${r.id}.categories`);
    if (!Array.isArray(r.sampleIds) || r.sampleIds.length === 0) metadataIssues.push(`${r.id}.sampleIds`);
    if (!Array.isArray(r.palette) || r.palette.length < 3) metadataIssues.push(`${r.id}.palette`);
    if (!SAMPLE_BY_ID[r.coverSample]) metadataIssues.push(`${r.id}.coverSample-missing`);
    for (const sid of r.sampleIds) if (!SAMPLE_BY_ID[sid]) metadataIssues.push(`${r.id}.sample-${sid}`);
    if (!r.look || typeof r.look !== 'object') metadataIssues.push(`${r.id}.look`);
    if (!r.cameraLook || typeof r.cameraLook.creativeLook !== 'string') metadataIssues.push(`${r.id}.cameraLook`);
  }
  check('recipes: metadata completeness', metadataIssues.length === 0, metadataIssues.join(',') || 'all fields valid');
  const ember = RECIPE_BY_ID['ember-print'];
  const frost = RECIPE_BY_ID['frostlight'];
  const emberOk =
    Boolean(ember) &&
    ember.name === '余晖印相' &&
    ember.en === 'Ember Print' &&
    ember.coverSample === 's02' &&
    JSON.stringify(ember.sampleIds) === JSON.stringify(['s02', 's08', 's12', 's07']) &&
    JSON.stringify(ember.categories) === JSON.stringify(['portrait', 'street', 'landscape']) &&
    ember.look.texture?.shoulder === 0.45 &&
    ember.look.texture?.halation === 0.45 &&
    ember.look.texture?.bloom === 0.12 &&
    ember.look.texture?.grainSize === 1.35 &&
    ember.look.texture?.grainChroma === 0.1 &&
    ember.look.texture?.vignetteSoftness === 0.3;
  check('recipes: ember-print metadata + starter texture', emberOk, JSON.stringify(ember?.look.texture));
  const frostOk =
    Boolean(frost) &&
    frost.name === '霜白' &&
    frost.en === 'Frostlight' &&
    frost.coverSample === 's01' &&
    JSON.stringify(frost.sampleIds) === JSON.stringify(['s01', 's07', 's09', 's11']) &&
    JSON.stringify(frost.categories) === JSON.stringify(['portrait', 'still', 'landscape']) &&
    frost.look.texture?.shoulder === 0.55 &&
    frost.look.texture?.halation === 0 &&
    frost.look.texture?.bloom === 0.05 &&
    frost.look.texture?.grainSize === 1.15 &&
    frost.look.texture?.grainChroma === 0.05 &&
    frost.look.texture?.vignetteSoftness === 0.35;
  check('recipes: frostlight metadata + starter texture', frostOk, JSON.stringify(frost?.look.texture));

  const forbiddenRe = /\b(lumi|links|kodak|fuji|ilford|portra|cinestill)\b/i;
  const recipeJson = JSON.stringify(RECIPES);
  check('recipes: no forbidden trademarks in recipe data', !forbiddenRe.test(recipeJson), forbiddenRe.test(recipeJson) ? 'matched' : 'clean');

  /* ---------- 3. Shoulder ---------- */
  const shoulderParams: ColorParams = { texture: { shoulder: 0.6 } };
  let monotonic = true;
  let maxStep = 0;
  let prev = -1;
  let prevOut: number | null = null;
  for (let k = 0; k <= 500; k++) {
    const x = k / 500;
    const out = evaluateColor(x, x, x, shoulderParams)[0];
    if (out < prev - 1e-9) monotonic = false;
    if (prevOut !== null) maxStep = Math.max(maxStep, Math.abs(out - prevOut));
    prev = out;
    prevOut = out;
  }
  const exactKnee = evaluateColor(0.72, 0.72, 0.72, shoulderParams)[0];
  const below = evaluateColor(0.7, 0.7, 0.7, shoulderParams)[0];
  const above = evaluateColor(0.7205, 0.7205, 0.7205, shoulderParams)[0];
  const plainBelow = evaluateColor(0.7, 0.7, 0.7, {})[0];
  const plainHigh = evaluateColor(0.9, 0.9, 0.9, {})[0];
  const rolledHigh = evaluateColor(0.9, 0.9, 0.9, shoulderParams)[0];
  const expectedHigh = 0.9 - (0.6 * 0.4 * 0.18 * 0.18) / 0.28;
  check(
    'shoulder: monotonic, continuous at 0.72, only rolls highlights above knee',
    monotonic &&
      maxStep < 0.01 &&
      Math.abs(exactKnee - 0.72) < 1e-6 &&
      Math.abs(above - 0.7205) < 1e-4 &&
      Math.abs(below - plainBelow) < 1e-9 &&
      Math.abs(above - 0.72) < 0.002 &&
      rolledHigh < plainHigh &&
      Math.abs(rolledHigh - expectedHigh) < 1e-6,
    `monotonic=${monotonic} maxStep=${maxStep.toFixed(5)} knee=${exactKnee.toFixed(6)} roll@0.9=${rolledHigh.toFixed(6)}`,
  );

  // Shoulder is baked into LUT; spatial-only texture fields must not alter LUT bytes.
  const emberLook = ember.look;
  const lutWithShoulder = buildLookLut(emberLook, 33);
  const lookNoShoulder: ColorParams = {
    ...emberLook,
    texture: { ...emberLook.texture, shoulder: 0 },
  };
  const lookSpatialOnly: ColorParams = {
    ...emberLook,
    texture: { shoulder: emberLook.texture?.shoulder },
  };
  const lutNoShoulder = buildLookLut(lookNoShoulder, 33);
  const lutSpatialOnly = buildLookLut(lookSpatialOnly, 33);
  check(
    'shoulder: baked into 33^3 LUT (changes high-end bytes)',
    lutSha256(lutWithShoulder) !== lutSha256(lutNoShoulder),
    `with=${lutSha256(lutWithShoulder).slice(0, 12)} without=${lutSha256(lutNoShoulder).slice(0, 12)}`,
  );
  check(
    'texture: spatial fields do not alter LUT bytes',
    lutSha256(lutWithShoulder) === lutSha256(lutSpatialOnly),
    'halation/bloom/grain/vignette-softness excluded from LUT',
  );

  /* ---------- 4. Texture pixel behavior ---------- */
  const idLut = identityLut(33);
  const flat = (w: number, h: number, r: number, g: number, b: number, a = 255) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = a;
    }
    return data;
  };
  const fillRect = (
    data: Uint8ClampedArray,
    w: number,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    r: number,
    g: number,
    b: number,
    a = 255,
  ) => {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * w + x) * 4;
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        data[i + 3] = a;
      }
    }
  };
  const baseOpts = (o: Partial<EffectOptions>): EffectOptions => ({
    lut: idLut,
    intensity: 1,
    grain: 0,
    vignette: 0,
    seed: 'r6',
    ...o,
  });

  // Halation: warm R > G > B spill, ignores alpha=0, preserves alpha.
  {
    const W = 192;
    const H = 192;
    const src = flat(W, H, 8, 8, 8);
    fillRect(src, W, 80, 80, 112, 112, 255, 255, 255);
    const rx = 0.8;
    const out = renderRgbaBuffer(src, W, H, baseOpts({ texture: { halation: rx } }));
    let maxSpill = 0;
    let warmPixel = false;
    let saturationOrder = true;
    let alphaOk = true;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (out[i + 3] !== src[i + 3]) alphaOk = false;
        const inside = x >= 80 && x < 112 && y >= 80 && y < 112;
        if (!inside) {
          const r = out[i], g = out[i + 1], b = out[i + 2];
          const baseR = src[i];
          if (r > baseR + 2) {
            maxSpill++;
            if (r > g && g > b) warmPixel = true;
            if (!(r >= g && g >= b)) saturationOrder = false;
          }
        }
      }
    }
    // Transparent source square must not contribute to halation.
    const srcTransparent = flat(W, H, 8, 8, 8, 255);
    fillRect(srcTransparent, W, 80, 80, 112, 112, 255, 255, 255, 0);
    const outTransparent = renderRgbaBuffer(srcTransparent, W, H, baseOpts({ texture: { halation: rx } }));
    let transparentSpill = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (x >= 80 && x < 112 && y >= 80 && y < 112) continue;
        const i = (y * W + x) * 4;
        if (outTransparent[i] > srcTransparent[i] + 2) transparentSpill++;
      }
    }
    check(
      'halation: warm R>G>B spill, ignores alpha=0 sources, alpha untouched',
      maxSpill > 40 && warmPixel && saturationOrder && transparentSpill === 0 && alphaOk,
      `spillPixels=${maxSpill} warm=${warmPixel} order=${saturationOrder} transparentSpill=${transparentSpill} alpha=${alphaOk}`,
    );
  }

  // Bloom: wider near-white spread than halation, near-neutral bias.
  {
    const W = 192;
    const H = 192;
    const src = flat(W, H, 0, 0, 0);
    fillRect(src, W, 80, 80, 112, 112, 232, 232, 232);
    const haloOut = renderRgbaBuffer(src, W, H, baseOpts({ texture: { halation: 0.6 } }));
    const glowOut = renderRgbaBuffer(src, W, H, baseOpts({ texture: { bloom: 0.6 } }));
    const row = 96;
    let haloReach = 0;
    let glowReach = 0;
    let haloRatio = 0;
    let glowRatio = 0;
    let glowWarmOrder = true;
    for (let x = 112; x < W; x++) {
      const i = (row * W + x) * 4;
      if (haloOut[i] > 0) {
        haloReach = Math.max(haloReach, x - 112);
        if (haloRatio === 0 && haloOut[i] >= 8) haloRatio = haloOut[i + 1] / haloOut[i];
      }
      if (glowOut[i] > 0) {
        glowReach = Math.max(glowReach, x - 112);
        if (glowRatio === 0 && glowOut[i] >= 8) glowRatio = glowOut[i + 1] / glowOut[i];
        if (!(glowOut[i] >= glowOut[i + 1] && glowOut[i + 1] >= glowOut[i + 2])) glowWarmOrder = false;
      }
    }
    check(
      'bloom: wider near-white spread than halation with neutral-ish bias',
      glowReach > haloReach + 2 && glowReach > haloReach && haloRatio > 0 && glowRatio > haloRatio + 0.2 && glowWarmOrder,
      `haloReach=${haloReach}px glowReach=${glowReach}px haloG/R=${haloRatio.toFixed(2)} glowG/R=${glowRatio.toFixed(2)}`,
    );
  }

  // Chromatic grain variance & highlight attenuation.
  {
    const W = 160;
    const H = 96;
    const gray = flat(W, H, 128, 128, 128);
    const legacyOut = renderRgbaBuffer(gray, W, H, baseOpts({ grain: 0.8, seed: 'r6-grain', texture: { grainSize: 1, grainChroma: 0 } }));
    const chromaOut = renderRgbaBuffer(gray, W, H, baseOpts({ grain: 0.8, seed: 'r6-grain', texture: { grainSize: 1, grainChroma: 0.65 } }));
    const monoOut = renderRgbaBuffer(gray, W, H, baseOpts({ grain: 0.8, seed: 'r6-grain', texture: { grainSize: 1.5, grainChroma: 0 } }));
    let legacyMono = true;
    let legacyMeanRG = 0;
    let chromaMeanRG = 0;
    let monoMeanRG = 0;
    let chromaChanged = 0;
    for (let i = 0; i < gray.length; i += 4) {
      if (legacyOut[i] !== legacyOut[i + 1] || legacyOut[i + 1] !== legacyOut[i + 2]) legacyMono = false;
      legacyMeanRG += Math.abs(legacyOut[i] - legacyOut[i + 1]);
      chromaMeanRG += Math.abs(chromaOut[i] - chromaOut[i + 1]);
      monoMeanRG += Math.abs(monoOut[i] - monoOut[i + 1]);
      if (chromaOut[i] !== monoOut[i] || chromaOut[i + 1] !== monoOut[i + 1] || chromaOut[i + 2] !== monoOut[i + 2]) chromaChanged++;
    }
    const n = (W * H);
    legacyMeanRG /= n;
    chromaMeanRG /= n;
    monoMeanRG /= n;
    const chromaVar = chromaMeanRG;

    const mid = flat(W, H, 128, 128, 128);
    const high = flat(W, H, 235, 235, 235);
    const tex: LookTextureParams = { grainSize: 1.5, grainChroma: 0.3 };
    const midBase = renderRgbaBuffer(mid, W, H, baseOpts({ grain: 0, seed: 'r6-atten' }));
    const midGrain = renderRgbaBuffer(mid, W, H, baseOpts({ grain: 0.8, seed: 'r6-atten', texture: tex }));
    const highBase = renderRgbaBuffer(high, W, H, baseOpts({ grain: 0, seed: 'r6-atten' }));
    const highGrain = renderRgbaBuffer(high, W, H, baseOpts({ grain: 0.8, seed: 'r6-atten', texture: tex }));
    let midAmp = 0;
    let highAmp = 0;
    for (let i = 0; i < mid.length; i += 4) {
      midAmp += Math.abs(midGrain[i] - midBase[i]);
      highAmp += Math.abs(highGrain[i] - highBase[i]);
    }
    midAmp /= n;
    highAmp /= n;
    check(
      'grain: legacy monochrome exact; chromatic grain adds per-channel variance',
      legacyMono && legacyMeanRG === 0 && chromaMeanRG > monoMeanRG + 1 && chromaVar > 1 && chromaChanged > n * 0.8,
      `legacyMono=${legacyMono} chromaRG=${chromaMeanRG.toFixed(2)} monoRG=${monoMeanRG.toFixed(2)} changed=${chromaChanged}/${n}`,
    );
    check(
      'grain: highlight attenuation reduces near-white grain amplitude',
      highAmp > 0.2 && midAmp > 0 && highAmp < midAmp * 0.62,
      `midAmp=${midAmp.toFixed(2)} highAmp=${highAmp.toFixed(2)} ratio=${(highAmp / midAmp).toFixed(2)}`,
    );
  }

  // Vignette softness + determinism + alpha preservation + sync===async.
  {
    const W = 160;
    const H = 120;
    const src = makeSyntheticBuffer(W, H, 4242, 'mixed');
    const fullTexture: LookTextureParams = {
      shoulder: 0.45,
      grainSize: 1.35,
      grainChroma: 0.1,
      vignetteSoftness: 0.3,
      halation: 0.45,
      bloom: 0.12,
    };
    const look = ember.look;
    const lut = buildLookLut(look, 33);
    const opts = baseOpts({
      lut,
      intensity: 0.92,
      grain: 0.3,
      vignette: 0.22,
      seed: 'r6-full-texture',
      texture: fullTexture,
    });
    const a = renderRgbaBuffer(src, W, H, opts);
    const b = renderRgbaBuffer(src, W, H, opts);
    let deterministic = a.length === b.length;
    let alphaOk = true;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) deterministic = false;
      if (i % 4 === 3 && a[i] !== src[i]) alphaOk = false;
    }
    const progress: number[] = [];
    const asyncOut = await renderRgbaBufferAsync(src, W, H, opts, (p) => progress.push(p));
    let syncAsyncOk = asyncOut.length === a.length;
    for (let i = 0; i < a.length && syncAsyncOk; i++) if (asyncOut[i] !== a[i]) syncAsyncOk = false;
    let monotoneProgress = progress.length > 1;
    for (let i = 1; i < progress.length; i++) if (progress[i] < progress[i - 1] - 1e-12) monotoneProgress = false;
    const ones = progress.filter((p) => p >= 1).length;
    check(
      'texture: deterministic output and alpha preserved',
      deterministic && alphaOk,
      `deterministic=${deterministic} alpha=${alphaOk}`,
    );
    check(
      'texture: async bytes identical to sync, chunked progress ends at 1 only when complete',
      syncAsyncOk && monotoneProgress && progress.length > 5 && ones === 1 && progress[progress.length - 1] === 1,
      `calls=${progress.length} last=${progress[progress.length - 1]} progressOnes=${ones}`,
    );
    // Shoulder is LUT-only: CPU texture must never apply it a second time (e.g. custom LUT re-apply).
    const withShoulderTex = renderRgbaBuffer(
      makeSyntheticBuffer(64, 48, 3131, 'opaque'),
      64,
      48,
      baseOpts({ lut, intensity: 0.92, grain: 0, vignette: 0, texture: fullTexture }),
    );
    const withoutShoulderTex = renderRgbaBuffer(
      makeSyntheticBuffer(64, 48, 3131, 'opaque'),
      64,
      48,
      baseOpts({ lut, intensity: 0.92, grain: 0, vignette: 0, texture: { ...fullTexture, shoulder: 0 } }),
    );
    let sameWithoutShoulder = true;
    for (let i = 0; i < withShoulderTex.length; i++) {
      if (withShoulderTex[i] !== withoutShoulderTex[i]) {
        sameWithoutShoulder = false;
        break;
      }
    }
    check(
      'texture: CPU never double-applies shoulder (LUT-only)',
      sameWithoutShoulder,
      'shoulder field ignored by spatial renderer',
    );

    // Vignette softness changes corner/edge falloff while keeping center unchanged.
    const gray = flat(160, 120, 128, 128, 128);
    const vigLegacy = renderRgbaBuffer(gray, 160, 120, baseOpts({ vignette: 0.6, texture: { vignetteSoftness: 0 } }));
    const vigSoft = renderRgbaBuffer(gray, 160, 120, baseOpts({ vignette: 0.6, texture: { vignetteSoftness: 0.4 } }));
    let softDiff = 0;
    for (let i = 0; i < vigLegacy.length; i += 4) {
      if (Math.abs(vigLegacy[i] - vigSoft[i]) > 1) softDiff++;
    }
    const centerIdx = ((60 * 160) + 80) * 4;
    check(
      'vignette: softness alters falloff shape without changing center',
      softDiff > 200 && Math.abs(vigLegacy[centerIdx] - vigSoft[centerIdx]) <= 2,
      `changedPixels=${softDiff} centerDelta=${Math.abs(vigLegacy[centerIdx] - vigSoft[centerIdx])}`,
    );

    // Seed changes grain output when grain is active.
    const seedA = renderRgbaBuffer(gray, 160, 120, baseOpts({ grain: 0.6, seed: 'seed-a', texture: { grainSize: 1.4, grainChroma: 0.2 } }));
    const seedB = renderRgbaBuffer(gray, 160, 120, baseOpts({ grain: 0.6, seed: 'seed-b', texture: { grainSize: 1.4, grainChroma: 0.2 } }));
    let seedDiff = 0;
    for (let i = 0; i < seedA.length; i++) if (seedA[i] !== seedB[i]) seedDiff++;
    check('texture: grain seed changes output deterministically', seedDiff > 100, `changedBytes=${seedDiff}`);
  }

  /* ---------- 5. .cube color-only validation ---------- */
  {
    const cubeText = serializeCube(lutWithShoulder, '余晖印相 — Atelier 67');
    const lines = cubeText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const dataLines = lines.filter((l) => !/^(#|TITLE|LUT_3D_SIZE|DOMAIN_MIN|DOMAIN_MAX)/i.test(l.trim()));
    const headerLines = lines.filter((l) => /^(#|TITLE|LUT_3D_SIZE|DOMAIN_MIN|DOMAIN_MAX)/i.test(l.trim()));
    const noSpatialHeaders = headerLines.every((l) => !/(grain|vignette|halation|bloom|texture|shoulder|grainSize|chroma|softness)/i.test(l));
    const allRowsRgb = dataLines.every((l) => {
      const parts = l.trim().split(/\s+/);
      return parts.length === 3 && parts.every((v) => /^-?\d+(\.\d+)?$/.test(v));
    });
    const parsed = parseCube(cubeText);
    let roundTrip = parsed.size === 33 && parsed.data.length === lutWithShoulder.data.length;
    if (roundTrip) {
      for (let i = 0; i < parsed.data.length; i++) {
        if (Math.abs(parsed.data[i] - lutWithShoulder.data[i]) > 0) {
          roundTrip = false;
          break;
        }
      }
    }
    check(
      '.cube: strictly 33^3 RGB rows, no spatial headers, shoulder baked in LUT',
      lines.some((l) => /^LUT_3D_SIZE 33$/.test(l)) &&
        dataLines.length === 33 * 33 * 33 &&
        allRowsRgb &&
        noSpatialHeaders &&
        roundTrip &&
        lutSha256(lutWithShoulder) !== lutSha256(lutNoShoulder),
      `headerLines=${headerLines.length} dataRows=${dataLines.length} roundTrip=${roundTrip}`,
    );
  }

  /* ---------- 6. CPU benchmark 1200 / 1600 / 2048 ---------- */
  const benchmark: Array<{
    longEdge: number;
    width: number;
    height: number;
    halationOffMs: number;
    halationOnMs: number;
    ratio: number;
  }> = [];
  {
    const look = ember.look;
    const lut = buildLookLut(look, 33);
    const offTexture: LookTextureParams = { ...look.texture, halation: 0 };
    const onTexture: LookTextureParams = { ...look.texture, halation: 0.45 };
    // Warm up JIT / noise tiles.
    const warmSrc = makeSyntheticBuffer(256, 192, 99, 'opaque');
    renderRgbaBuffer(warmSrc, 256, 192, baseOpts({ lut, intensity: 0.92, grain: 0.3, vignette: 0.22, seed: 'bench', texture: offTexture }));
    renderRgbaBuffer(warmSrc, 256, 192, baseOpts({ lut, intensity: 0.92, grain: 0.3, vignette: 0.22, seed: 'bench', texture: onTexture }));
    for (const longEdge of [1200, 1600, 2048]) {
      const width = longEdge;
      const height = Math.round((longEdge * 3) / 4);
      const src = makeSyntheticBuffer(width, height, 7000 + longEdge, 'opaque');
      const time = (texture: LookTextureParams) => {
        const t0 = performance.now();
        renderRgbaBuffer(src, width, height, baseOpts({ lut, intensity: 0.92, grain: 0.3, vignette: 0.22, seed: 'bench', texture }));
        return performance.now() - t0;
      };
      const off1 = time(offTexture);
      const on1 = time(onTexture);
      const off2 = time(offTexture);
      const on2 = time(onTexture);
      const halationOffMs = Math.min(off1, off2);
      const halationOnMs = Math.min(on1, on2);
      benchmark.push({
        longEdge,
        width,
        height,
        halationOffMs: Number(halationOffMs.toFixed(1)),
        halationOnMs: Number(halationOnMs.toFixed(1)),
        ratio: Number((halationOnMs / Math.max(0.001, halationOffMs)).toFixed(2)),
      });
    }
  }

  console.log(
    'R6_ENGINE_JSON:' +
      JSON.stringify({
        checks,
        benchmark,
      }),
  );
  if (checks.some((c) => !c.ok)) process.exitCode = 2;
}

main().catch((e) => {
  console.error('R6 engine check crashed:', e);
  process.exit(3);
});
