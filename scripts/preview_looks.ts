import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { RECIPES } from '../src/data/recipes';
import { buildLookLut } from '../src/engine/color';
import { renderRgbaBuffer } from '../src/engine/cpu';
import { buildFinalLut } from '../src/engine/render';
import { SAMPLE_BY_ID, sampleUrl } from '../src/data/samples';
import { resolve } from 'node:path';

const OUT = resolve('scripts/preview');
mkdirSync(OUT, { recursive: true });
const CELL = 400;
const LABEL = 44;
const cols = 4;
const rows = Math.ceil(RECIPES.length / cols);

const files: string[] = [];
let total = 0;

for (const recipe of RECIPES) {
  const sample = SAMPLE_BY_ID[recipe.coverSample];
  const path = resolve('public', sampleUrl(sample.file).replace(/^\//, ''));
  const t0 = performance.now();
  const { data, info } = await sharp(path)
    .resize({ width: CELL, height: CELL, fit: 'inside', withoutEnlargement: true })
    .removeAlpha()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const lut = buildFinalLut({ look: recipe.look });
  const out = renderRgbaBuffer(new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength), info.width, info.height, {
    lut,
    intensity: recipe.look.intensity ?? 0.9,
    grain: recipe.look.grain ?? 0,
    vignette: recipe.look.vignette ?? 0,
    seed: `${recipe.id}:${sample.id}`,
    texture: recipe.look.texture,
  });
  const outPath = resolve(OUT, `${recipe.id}.jpg`);
  await sharp(Buffer.from(out.buffer), { raw: { width: info.width, height: info.height, channels: 4 } })
    .jpeg({ quality: 86 })
    .toFile(outPath);
  files.push(outPath);
  total += performance.now() - t0;
}

const canvasW = cols * CELL;
const canvasH = rows * (CELL + LABEL);
const composites: sharp.OverlayOptions[] = [];
let idx = 0;
for (const recipe of RECIPES) {
  const col = idx % cols;
  const row = Math.floor(idx / cols);
  const file = files[idx];
  const meta = await sharp(file).metadata();
  const x = col * CELL + Math.floor((CELL - (meta.width ?? CELL)) / 2);
  const y = row * (CELL + LABEL) + Math.floor((CELL - (meta.height ?? CELL)) / 2);
  composites.push({ input: file, left: x, top: y });
  const label = Buffer.from(
    `<svg width="${CELL}" height="${LABEL}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#F2EDE3"/><text x="14" y="29" font-family="Georgia, serif" font-size="22" fill="#171512">${recipe.en}</text><text x="${CELL - 14}" y="28" text-anchor="end" font-family="Arial" font-size="12" letter-spacing="1.5" fill="#756E61">${String(idx + 1).padStart(2, '0')}</text></svg>`,
  );
  composites.push({ input: label, left: col * CELL, top: row * (CELL + LABEL) + CELL });
  idx++;
}

await sharp({ create: { width: canvasW, height: canvasH, channels: 3, background: '#F2EDE3' } })
  .composite(composites)
  .jpeg({ quality: 88 })
  .toFile(resolve('scripts/looks-contact.jpg'));

console.log(`Generated ${files.length} looks in ${total.toFixed(0)}ms → scripts/looks-contact.jpg`);
