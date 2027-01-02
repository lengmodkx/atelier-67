import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { RECIPE_BY_ID } from '../src/data/recipes';
import { RECIPES } from '../src/data/recipes';
import { buildFinalLut } from '../src/engine/render';
import { renderRgbaBuffer } from '../src/engine/cpu';
import { SAMPLE_BY_ID, sampleUrl } from '../src/data/samples';

/**
 * Generates the editorial hero images used by the desktop cover story and the
 * mobile home hero. Rendered with the same color engine as the app so the
 * marketing surface never promises a look the product cannot deliver.
 */
const HERO_IDS = ['sol-200', 'night-flight', 'mist-67', 'amber-room', 'cyan-ridge', 'silver-400'] as const;
const OUT = resolve('public/hero');
mkdirSync(resolve(OUT, 'thumbs'), { recursive: true });

for (const id of HERO_IDS) {
  const recipe = RECIPE_BY_ID[id];
  if (!recipe) throw new Error(`Unknown recipe ${id}`);
  const sample = SAMPLE_BY_ID[recipe.coverSample];
  const src = resolve('public', sampleUrl(sample.file).replace(/^\//, ''));
  const lut = buildFinalLut({ look: recipe.look });

  const render = async (width: number, quality: number, file: string) => {
    const { data, info } = await sharp(src)
      .resize({ width, withoutEnlargement: true })
      .removeAlpha()
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const out = renderRgbaBuffer(
      new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength),
      info.width,
      info.height,
      {
        lut,
        intensity: recipe.look.intensity ?? 0.92,
        grain: recipe.look.grain ?? 0.3,
        vignette: recipe.look.vignette ?? 0.22,
        seed: `${recipe.id}:${sample.id}`,
        texture: recipe.look.texture,
      },
    );
    await sharp(Buffer.from(out.buffer), { raw: { width: info.width, height: info.height, channels: 4 } })
      .jpeg({ quality, mozjpeg: true })
      .toFile(file);
  };

  await render(1400, 86, resolve(OUT, `${id}.jpg`));
  await render(420, 82, resolve(OUT, 'thumbs', `${id}.jpg`));
  console.log(`hero ${id} ← ${sample.id} (${recipe.en})`);
}

// Thumbnails for the whole recipe library (used by the home contact strip).
for (const recipe of RECIPES) {
  if ((HERO_IDS as readonly string[]).includes(recipe.id)) continue;
  const sample = SAMPLE_BY_ID[recipe.coverSample];
  const src = resolve('public', sampleUrl(sample.file).replace(/^\//, ''));
  const lut = buildFinalLut({ look: recipe.look });
  const { data, info } = await sharp(src)
    .resize({ width: 420, withoutEnlargement: true })
    .removeAlpha()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const out = renderRgbaBuffer(
    new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength),
    info.width,
    info.height,
    {
      lut,
      intensity: recipe.look.intensity ?? 0.92,
      grain: recipe.look.grain ?? 0.3,
      vignette: recipe.look.vignette ?? 0.22,
      seed: `${recipe.id}:${sample.id}`,
      texture: recipe.look.texture,
    },
  );
  await sharp(Buffer.from(out.buffer), { raw: { width: info.width, height: info.height, channels: 4 } })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(resolve(OUT, 'thumbs', `${recipe.id}.jpg`));
  console.log(`thumb ${recipe.id} ← ${sample.id}`);
}
