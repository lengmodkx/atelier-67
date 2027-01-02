/**
 * Issue #6 / R6 · LUT texture engine, two new original looks & UI integration acceptance.
 * Run: `npm run dev` (5173) then `node scripts/test-r6-looks.mjs`
 *
 * Covers:
 *  A. Legacy regression fixture parity (12 recipes, 33^3 LUTs, sync + async RGBA)
 *  B. Recipe metadata / forbidden trademarks / zero refs-lumi references
 *  C. Hero thumbnail HTTP 200 + real JPEG decode for ember-print & frostlight
 *  D. Shoulder, halation, bloom, chromatic grain, vignette softness, determinism,
 *     alpha preservation, sync===async, .cube color-only validation, CPU benchmark
 *  E. Browser E2E at 375x834 and 390x844: 15 direct looks with loaded thumbs,
 *     Ember capture + decoded JPEG, ColorScreen 14 recipes, Editor texture sliders
 *     change preview & persist across reopen, custom recipe, old v2 snapshot
 *     compatibility, zero overflow, zero console/page errors.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const BASE = process.env.ATOR_BASE ?? 'http://127.0.0.1:5173/';
const origin = new URL(BASE).origin;
const results = [];
const errors = [];
const log = (step, ok, detail = '') => {
  results.push({ step, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${step}${detail ? ' — ' + detail : ''}`);
};
const watch = (page, label) => {
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[${label}] ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`[${label}] PAGEERROR: ${e.message}`));
};

/* ============================================================
   A. Engine checks via tsx helper
   ============================================================ */
try {
  const run = spawnSync(
    process.execPath,
    [resolve('node_modules/tsx/dist/cli.mjs'), resolve('scripts/r6-engine-check.ts')],
    { cwd: resolve('.'), encoding: 'utf8', timeout: 180000 },
  );
  const line = (run.stdout || '')
    .split(/\r?\n/)
    .find((l) => l.startsWith('R6_ENGINE_JSON:'));
  if (!line) {
    log('Engine check produced JSON', false, (run.stderr || run.stdout || '').slice(0, 400));
  } else {
    const parsed = JSON.parse(line.slice('R6_ENGINE_JSON:'.length));
    for (const c of parsed.checks) log(c.name, c.ok, c.detail);
    log('CPU benchmark completed at 1200 / 1600 / 2048 long edge (halation OFF vs ON)', parsed.benchmark?.length === 3, '');
    for (const b of parsed.benchmark ?? []) {
      console.log(
        `  BENCH ${b.width}x${b.height} (long ${b.longEdge}): halation OFF ${b.halationOffMs} ms | ON ${b.halationOnMs} ms | ×${b.ratio}`,
      );
    }
  }
} catch (e) {
  log('Engine check ran', false, e instanceof Error ? e.message : String(e));
}

/* ============================================================
   B. Forbidden trademark / refs-lumi scan
   ============================================================ */
const TEXT_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.json', '.html', '.css', '.md', '.txt', '.csv', '.svg']);
const FORBIDDEN_TOKEN_RE = /(?<![A-Za-z0-9_-])(?:lumi|links|kodak|fuji|ilford|portra|cinestill)(?![A-Za-z0-9_-])/i;
function walkFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(p));
    else if (TEXT_EXT.has(extname(entry.name).toLowerCase())) out.push(p);
  }
  return out;
}
try {
  const files = [...walkFiles(resolve('src')), ...walkFiles(resolve('public'))];
  const forbiddenHits = [];
  const refsHits = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    if (text.toLowerCase().includes('refs-lumi')) refsHits.push(file);
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (FORBIDDEN_TOKEN_RE.test(lines[i])) forbiddenHits.push(`${file}:${i + 1}`);
    }
  }
  log(
    'Forbidden trademarks absent from src/ and public/ (whole-word, case-insensitive)',
    forbiddenHits.length === 0,
    forbiddenHits.slice(0, 5).join(', ') || `${files.length} text files clean`,
  );
  log('Zero refs-lumi references in src/ and public/', refsHits.length === 0, refsHits.slice(0, 5).join(', ') || 'clean');
} catch (e) {
  log('Forbidden token scan ran', false, e instanceof Error ? e.message : String(e));
}

/* ============================================================
   C. Hero thumbnail HTTP 200 + JPEG decode
   ============================================================ */
for (const id of ['ember-print', 'frostlight']) {
  try {
    const url = `${BASE.replace(/\/$/, '')}/hero/thumbs/${id}.jpg`;
    const res = await fetch(url);
    const buf = Buffer.from(await res.arrayBuffer());
    const meta = await sharp(buf).metadata();
    await sharp(buf).raw().toBuffer();
    log(
      `Hero thumb /hero/thumbs/${id}.jpg HTTP 200 + decoded JPEG`,
      res.status === 200 &&
        /image\/jpeg/i.test(res.headers.get('content-type') ?? '') &&
        buf.length > 1000 &&
        buf[0] === 0xff &&
        buf[1] === 0xd8 &&
        meta.format === 'jpeg' &&
        (meta.width ?? 0) > 100 &&
        (meta.height ?? 0) > 100,
      `status=${res.status} ${meta.width}x${meta.height} ${buf.length} bytes`,
    );
  } catch (e) {
    log(`Hero thumb /hero/thumbs/${id}.jpg HTTP 200 + decoded JPEG`, false, e instanceof Error ? e.message : String(e));
  }
}

/* ============================================================
   E. Browser E2E at 375x834 and 390x844
   ============================================================ */
const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: [
    '--force-color-profile=srgb',
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
  ],
});

async function setRange(page, label, value) {
  await page.locator(`input[aria-label="${label}"]`).evaluate((el, v) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}
async function sliderValue(page, label) {
  return page.locator(`input[aria-label="${label}"]`).inputValue();
}
async function sliderHeadValue(page, label) {
  return page.locator(`input[aria-label="${label}"]`).evaluate((el) => el.closest('.ed-adjust-row')?.querySelector('.ed-adjust-head b')?.textContent ?? '');
}
async function noOverflow(page, label) {
  const dims = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    body: document.body?.scrollWidth ?? 0,
    iw: window.innerWidth,
  }));
  log(`${label}: no horizontal overflow`, dims.doc <= dims.iw + 1 && dims.body <= dims.iw + 1, `doc=${dims.doc} body=${dims.body} viewport=${dims.iw}`);
}
async function openAdjustSheet(page) {
  await page.locator('.ed-tool', { hasText: '微调' }).click();
  await page.waitForSelector('.ed-adjust-sheet', { timeout: 8000 });
  await page.waitForTimeout(250);
}
async function checkTextureSliders(page, expected, label) {
  const got = {
    halation: await sliderValue(page, '光晕'),
    bloom: await sliderValue(page, '柔光'),
    grainSize: await sliderValue(page, '颗粒尺寸'),
    grainChroma: await sliderValue(page, '色粒'),
  };
  const ok =
    Number(got.halation) === expected.halation &&
    Number(got.bloom) === expected.bloom &&
    Math.abs(Number(got.grainSize) - expected.grainSize) < 0.011 &&
    Number(got.grainChroma) === expected.grainChroma;
  log(`${label}: texture sliders initialized/persisted`, ok, JSON.stringify(got));
  return ok;
}

async function runViewport(width, height) {
  const label = `${width}x${height}`;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    acceptDownloads: true,
  });
  await context.grantPermissions(['camera'], { origin });
  const page = await context.newPage();
  watch(page, label);
  try {
    await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3200);
    await noOverflow(page, `${label} home`);

    /* ---------- direct capture: 15 looks, loaded thumbs, guidance ---------- */
    await page.locator('.hm-card-capture').click();
    await page.waitForSelector('.cap-root', { timeout: 10000 });
    await page.waitForFunction(
      () => {
        const v = document.querySelector('.cap-video');
        return v && v.readyState >= 2 && v.videoWidth > 0 && !v.paused;
      },
      null,
      { timeout: 20000 },
    );
    await page.waitForTimeout(300);
    const lookCount = await page.locator('.cap-looks .cap-look').count();
    const lookLabels = await page.locator('.cap-looks .cap-look').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
    const lookNames = await page.locator('.cap-looks .cap-look').allInnerTexts();
    log(
      `${label}: 15 direct looks include original + 14 recipes (incl. Ember/Frostlight)`,
      lookCount === 15 &&
        lookLabels[0] === '原片直出' &&
        lookLabels.includes('直出外观：余晖印相') &&
        lookLabels.includes('直出外观：霜白') &&
        lookNames.some((n) => n.includes('余晖印相')) &&
        lookNames.some((n) => n.includes('霜白')),
      `count=${lookCount}`,
    );
    // Scroll through the horizontal filmstrip to trigger lazy thumbnail loads.
    const strip = page.locator('.cap-looks');
    for (let x = 0; x <= 900; x += 180) {
      await strip.evaluate((el, pos) => {
        el.scrollLeft = pos;
      }, x);
      await page.waitForTimeout(140);
    }
    let thumbsOk = false;
    try {
      await page.waitForFunction(
        () => {
          const imgs = [...document.querySelectorAll('.cap-looks .cap-look img')];
          return imgs.length === 14 && imgs.every((img) => img.complete && img.naturalWidth > 0);
        },
        null,
        { timeout: 15000 },
      );
      thumbsOk = true;
    } catch {
      thumbsOk = false;
    }
    const thumbStats = await page.locator('.cap-looks .cap-look img').evaluateAll((imgs) => ({
      count: imgs.length,
      loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length,
    }));
    log(`${label}: all 14 direct-look thumbnails loaded`, thumbsOk && thumbStats.count === 14 && thumbStats.loaded === 14, JSON.stringify(thumbStats));
    await strip.evaluate((el) => {
      el.scrollLeft = 0;
    });

    const guidance = '光晕、柔光与细颗粒以快门静态成片为准；取景与动态短片呈色及高光滚降一致。';
    await page.getByRole('button', { name: '直出外观：霜白' }).click();
    await page.waitForTimeout(220);
    const frostHint = await page.locator('.cap-texture-hint').textContent();
    await page.getByRole('button', { name: '直出外观：余晖印相' }).click();
    await page.waitForTimeout(220);
    const emberHint = await page.locator('.cap-texture-hint').textContent();
    log(
      `${label}: spatial-texture guidance shown for Ember/Frostlight`,
      (emberHint ?? '').trim() === guidance && (frostHint ?? '').trim() === guidance,
      JSON.stringify({ emberHint, frostHint }),
    );
    await noOverflow(page, `${label} capture live`);

    /* ---------- Ember capture + decoded JPEG ---------- */
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 45000 });
    await page.waitForFunction(
      () => {
        const img = document.querySelector('.cap-result-img-wrap img');
        return Boolean(img && img.complete && img.naturalWidth > 0);
      },
      null,
      { timeout: 15000 },
    );
    const capTitle = await page.locator('.cap-result-info h2').innerText();
    const capKicker = await page.locator('.cap-result-kicker').innerText();
    const capDecode = await page.evaluate(async () => {
      const img = document.querySelector('.cap-result-img-wrap img');
      const res = await fetch(img.src);
      const buf = new Uint8Array(await res.arrayBuffer());
      let decoded = { width: 0, height: 0 };
      try {
        const bmp = await createImageBitmap(new Blob([buf], { type: 'image/jpeg' }));
        decoded = { width: bmp.width, height: bmp.height };
        bmp.close();
      } catch {
        decoded = { width: 0, height: 0 };
      }
      return {
        bytes: buf.length,
        jpegMagic: buf[0] === 0xff && buf[1] === 0xd8,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        decoded,
      };
    });
    log(
      `${label}: Ember capture renders, saves and decodes JPEG`,
      capTitle === '直出 · 余晖印相' &&
        capKicker.includes('Atelier67_Direct_EmberPrint_') &&
        capDecode.bytes > 1000 &&
        capDecode.jpegMagic &&
        capDecode.naturalWidth > 0 &&
        capDecode.decoded.width > 0,
      JSON.stringify({ capTitle, capKicker, capDecode }),
    );
    await noOverflow(page, `${label} capture result`);

    /* ---------- continue to editor: texture sliders change preview ---------- */
    await page.locator('.cap-result-secondary .btn', { hasText: '继续调整' }).click();
    await page.waitForSelector('.ed-root', { timeout: 12000 });
    await page.waitForSelector('.ed-look-name', { timeout: 12000 });
    await page.waitForTimeout(1100);
    const edLabel = await page.locator('.ed-look-name').first().innerText();
    await openAdjustSheet(page);
    await checkTextureSliders(page, { halation: 45, bloom: 12, grainSize: 1.35, grainChroma: 10 }, `${label} capture→editor initial`);
    const cubeNote = await page.locator('.ed-adjust-note').innerText();
    log(
      `${label}: .cube note explains shoulder baked, spatial not in .cube`,
      cubeNote.includes('.cube') && cubeNote.includes('高光滚降') && cubeNote.includes('空间质感'),
      cubeNote.trim(),
    );
    await page.locator('.sheet-footer .btn-cream', { hasText: '完成' }).click();
    await page.waitForTimeout(350);
    const beforePreview = await page.locator('.ed-processed').evaluate((c) => c.toDataURL());
    await openAdjustSheet(page);
    await setRange(page, '光晕', 100);
    await setRange(page, '柔光', 80);
    await setRange(page, '颗粒尺寸', 2.5);
    await setRange(page, '色粒', 40);
    await page.waitForTimeout(250);
    let previewChanged = false;
    try {
      await page.waitForFunction(
        (prev) => document.querySelector('.ed-processed')?.toDataURL() !== prev,
        beforePreview,
        { timeout: 8000 },
      );
      previewChanged = true;
    } catch {
      previewChanged = false;
    }
    const shown = {
      halation: await sliderHeadValue(page, '光晕'),
      bloom: await sliderHeadValue(page, '柔光'),
      grainSize: await sliderHeadValue(page, '颗粒尺寸'),
      grainChroma: await sliderHeadValue(page, '色粒'),
    };
    const changedCanvas = await page.locator('.ed-processed').evaluate((c) => c.toDataURL());
    log(
      `${label}: Editor texture sliders change preview pixels`,
      edLabel === '余晖印相' &&
        previewChanged &&
        changedCanvas !== beforePreview &&
        shown.halation === '100' &&
        shown.bloom === '80' &&
        shown.grainSize === '2.50' &&
        shown.grainChroma === '40',
      JSON.stringify({ edLabel, previewChanged, shown }),
    );
    await noOverflow(page, `${label} editor adjust sheet`);
    await page.locator('.sheet-footer .btn-cream', { hasText: '完成' }).click();
    await page.waitForTimeout(300);

    /* ---------- save custom recipe ---------- */
    const customName = '余晖印相 · 纹理测试';
    await page.locator('.ed-tool', { hasText: '保存配方' }).click();
    await page.waitForSelector('#recipe-name-input', { timeout: 8000 });
    await page.locator('#recipe-name-input').fill(customName);
    await page.locator('.sheet-footer .btn-accent', { hasText: '保存配方' }).click();
    await page.waitForFunction(() => !document.querySelector('#recipe-name-input'), null, { timeout: 8000 });
    await page.waitForTimeout(350);
    log(`${label}: custom recipe saved from editor`, true, customName);

    /* ---------- export edit to persist texture snapshot across reopen ---------- */
    await page.locator('.ed-export-btn').click();
    await page.waitForSelector('.ed-export-options', { timeout: 10000 });
    await page.locator('.sheet-footer .btn-accent', { hasText: '导出 JPEG' }).click();
    await page.waitForSelector('.ed-export-done', { timeout: 60000 });
    const doneMeta = await page.locator('.ed-done-meta').innerText();
    await page.locator('.sheet-footer .btn-cream-outline', { hasText: '完成' }).click();
    await page.waitForTimeout(400);
    await page.locator('.ed-top .icon-btn').first().click();
    await page.waitForSelector('.ed-root', { state: 'detached', timeout: 8000 });
    await page.waitForTimeout(500);
    log(`${label}: edited snapshot exported to library`, /JPEG/.test(doneMeta), doneMeta);

    /* ---------- reopen edit from library: texture persists ---------- */
    await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
    await page.waitForTimeout(900);
    await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
    await page.waitForTimeout(1100);
    await page.locator('.lib-card', { hasText: '余晖印相' }).first().click();
    await page.waitForTimeout(1000);
    await page.locator('.sheet-footer .btn-accent').click();
    await page.waitForSelector('.ed-root', { timeout: 12000 });
    await page.waitForSelector('.ed-look-name', { timeout: 12000 });
    await page.waitForTimeout(900);
    await openAdjustSheet(page);
    await checkTextureSliders(page, { halation: 100, bloom: 80, grainSize: 2.5, grainChroma: 40 }, `${label} library edit reopen`);
    await noOverflow(page, `${label} library edit sheet`);
    await page.locator('.sheet-footer .btn-cream', { hasText: '完成' }).click();
    await page.waitForTimeout(250);
    await page.locator('.ed-top .icon-btn').first().click();
    await page.waitForSelector('.ed-root', { state: 'detached', timeout: 8000 });
    await page.waitForTimeout(400);

    /* ---------- ColorScreen: 14 recipes + apply custom recipe persists texture ---------- */
    await page.locator('.tabbar .tab-item', { hasText: '外观' }).click();
    await page.waitForTimeout(1600);
    const recipeCount = (await page.locator('.recipe-feature').count()) + (await page.locator('.recipe-card').count());
    const colorNote = await page.locator('.color-list-note').innerText();
    const colorText = await page.locator('.screen-scroll, .color-list, body').first().innerText();
    log(
      `${label}: ColorScreen lists 14 recipes including Ember/Frostlight`,
      recipeCount === 14 &&
        colorNote.includes('14 枚创意外观') &&
        colorText.includes('余晖印相') &&
        colorText.includes('霜白'),
      `count=${recipeCount} note=${colorNote.replace(/\n/g, ' / ')}`,
    );
    await noOverflow(page, `${label} ColorScreen recipes`);

    await page.locator('.color-tabs-wrap .segmented-item', { hasText: '我的' }).click();
    await page.waitForTimeout(1300);
    const customRow = page.locator('.lut-row', { hasText: customName });
    log(`${label}: custom recipe appears in My Recipes`, (await customRow.count()) === 1, `rows=${await customRow.count()}`);
    await customRow.locator('.btn', { hasText: '套用' }).click();
    await page.waitForSelector('.ed-root', { timeout: 12000 });
    await page.waitForSelector('.ed-look-name', { timeout: 12000 });
    await page.waitForTimeout(900);
    const customLabel = await page.locator('.ed-look-name').first().innerText();
    await openAdjustSheet(page);
    await checkTextureSliders(page, { halation: 100, bloom: 80, grainSize: 2.5, grainChroma: 40 }, `${label} custom recipe reopen`);
    await page.locator('.sheet-footer .btn-cream', { hasText: '完成' }).click();
    await page.waitForTimeout(250);
    await page.locator('.ed-top .icon-btn').first().click();
    await page.waitForSelector('.ed-root', { state: 'detached', timeout: 8000 });
    await page.waitForTimeout(400);
    log(`${label}: custom recipe applies with saved texture`, customLabel === customName, customLabel);

    /* ---------- old v2 snapshot compatibility (missing texture/seed) ---------- */
    const mutated = await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('atelier67-app-v1') ?? 'null');
      if (!raw?.state?.library) return false;
      const demo = raw.state.library.find((i) => i.id === 'edit-demo-sol200');
      if (!demo?.edit) return false;
      delete demo.edit.texture;
      delete demo.edit.seed;
      if (demo.edit.look) {
        delete demo.edit.look.texture;
      }
      raw.version = 2;
      localStorage.setItem('atelier67-app-v1', JSON.stringify(raw));
      return true;
    });
    await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3200);
    await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
    await page.waitForTimeout(900);
    await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
    await page.waitForTimeout(1100);
    const oldCard = page.locator('.lib-card', { hasText: '逆光里' }).first();
    const oldCardCount = await oldCard.count();
    if (oldCardCount) {
      await oldCard.click();
      await page.waitForTimeout(900);
      await page.locator('.sheet-footer .btn-accent').click();
      await page.waitForSelector('.ed-root', { timeout: 12000 });
      await page.waitForSelector('.ed-look-name', { timeout: 12000 });
      await page.waitForTimeout(900);
      const oldLabel = await page.locator('.ed-look-name').first().innerText();
      await openAdjustSheet(page);
      const slidersDefault = await checkTextureSliders(page, { halation: 0, bloom: 0, grainSize: 1, grainChroma: 0 }, `${label} old v2 snapshot`);
      await page.locator('.sheet-footer .btn-cream', { hasText: '完成' }).click();
      await page.waitForTimeout(250);
      await page.locator('.ed-top .icon-btn').first().click();
      await page.waitForSelector('.ed-root', { state: 'detached', timeout: 8000 });
      log(
        `${label}: old v2 snapshot lacking texture/seed opens & renders`,
        mutated && oldLabel === '金阳' && slidersDefault,
        JSON.stringify({ mutated, oldLabel }),
      );
    } else {
      log(`${label}: old v2 snapshot lacking texture/seed opens & renders`, false, `mutated=${mutated} card=${oldCardCount}`);
    }
    await noOverflow(page, `${label} final library`);
  } catch (e) {
    log(`${label}: flow completed`, false, e instanceof Error ? e.message.split('\n')[0] : String(e));
    errors.push(`[${label}] FLOW: ${e instanceof Error ? e.stack : String(e)}`);
  } finally {
    await context.close();
  }
}

try {
  await runViewport(375, 834);
  await runViewport(390, 844);
} catch (e) {
  log('Browser E2E setup', false, e instanceof Error ? e.message : String(e));
}

errors.length && log('No console / page errors across flows', false, JSON.stringify(errors.slice(0, 6)));
!errors.length && log('No console / page errors across flows', true, '0 errors');

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log('\n=== SUMMARY ===');
console.log(`${results.length - failed.length}/${results.length} checks passed, ${failed.length} failed`);
if (failed.length) {
  console.log(JSON.stringify(failed, null, 2));
  process.exitCode = 2;
}
