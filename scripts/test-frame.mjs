import { chromium } from 'playwright-core';
import { createHash } from 'node:crypto';
import { mkdirSync, statSync } from 'node:fs';
import sharp from 'sharp';

mkdirSync('scripts/shots', { recursive: true });
mkdirSync('scripts/downloads', { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--force-color-profile=srgb'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  acceptDownloads: true,
});
const page = await context.newPage();
const errors = [];
const results = [];
const log = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${step}${detail ? ' — ' + detail : ''}`);
};
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(4200);

const canvasHash = async () => {
  await page.waitForTimeout(800);
  const url = await page.evaluate(() => document.querySelector('.fr-canvas')?.toDataURL('image/png') ?? '');
  return createHash('sha1').update(url).digest('hex').slice(0, 12);
};

// open from home frame band
await page.locator('.tabbar .tab-item', { hasText: '首页' }).click();
await page.waitForTimeout(800);
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 980 }));
await page.waitForTimeout(900);
await page.screenshot({ path: 'scripts/shots/frame-home-band.png' });
await page.locator('.home-frame-art').click();
await page.waitForTimeout(2400);
log('Open Frame Studio from home', (await page.locator('.frame-screen').count()) === 1, await page.locator('.fr-head .page-title').innerText().then((t) => t.replace(/\n/g, ' ')));
const docW = await page.evaluate(() => document.documentElement.scrollWidth);
log('No horizontal overflow at 390px', docW === 390, `docW=${docW}`);
const initial = await canvasHash();
log('Preview canvas renders', initial.length > 0, `hash=${initial}`);

// templates
const tpls = ['银盐白边', '暗房黑框', '胶片齿孔', '画廊留白', '参数铭牌', '即刻相纸'];
const hashes = new Set([initial]);
for (const t of tpls) {
  await page.locator('.fr-template', { hasText: t }).click();
  await page.waitForTimeout(900);
  hashes.add(await canvasHash());
}
log('All 6 templates render distinct previews', hashes.size >= 6, `hashes=${hashes.size}`);

// switch to spec plate and edit camera parameters
await page.locator('.fr-template', { hasText: '参数铭牌' }).click();
await page.waitForTimeout(900);
const beforeEdit = await canvasHash();
await page.locator('input[aria-label="相机"]').fill('Sony α7R V');
await page.locator('input[aria-label="镜头"]').fill('FE 85mm F1.4 GM');
await page.locator('input[aria-label="焦距"]').fill('85mm');
await page.locator('input[aria-label="边框标题"]').fill('光落在她肩上');
const afterEdit = await canvasHash();
log('Editing camera parameters & caption updates canvas', beforeEdit !== afterEdit, `${beforeEdit} → ${afterEdit}`);
const editBadge = await page.locator('.fr-camera-params .fr-source-badge').innerText();
const summaryBadge = await page.locator('.fr-param-summary .fr-source-badge').innerText();
log(
  'Manual edit badge appears',
  (await page.locator('.fr-camera-params .fr-source-badge.is-edited').count()) === 1 &&
    (await page.locator('.fr-param-summary .fr-source-badge.is-edited').count()) === 1 &&
    summaryBadge === editBadge,
  `${editBadge} / summary ${summaryBadge}`,
);

// move sliders & paper & seal
await page.locator('input[aria-label="外边距百分比"]').evaluate((el) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(el, '10');
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
});
await page.locator('button[aria-label="纸张：墨黑"]').click();
await page.waitForTimeout(900);
const afterStyle = await canvasHash();
log('Border definition controls change preview', afterStyle !== afterEdit, `margin=10%, paper=ink, hash=${afterStyle}`);
await page.screenshot({ path: 'scripts/shots/frame-custom-ink.png' });
await page.locator('.fr-template', { hasText: '参数铭牌' }).click();
await page.waitForTimeout(500);

// save custom preset
await page.locator('input[aria-label="我的边框名称"]').fill('光落在肩上·夜航');
await page.locator('.fr-preset-save .btn').click();
await page.waitForTimeout(900);
log('Save custom frame preset', (await page.locator('.fr-preset').count()) === 1, await page.locator('.fr-preset').innerText().then((t) => t.replace(/\n/g, ' ')));

// export JPEG
const [dlJpg] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('.fr-head-export').click()]);
const jpgPath = 'scripts/downloads/' + dlJpg.suggestedFilename();
await dlJpg.saveAs(jpgPath);
const jpgMeta = await sharp(jpgPath).metadata();
const jpgStat = await sharp(jpgPath).stats();
log('Export JPEG from header', jpgMeta.format === 'jpeg' && Math.max(jpgMeta.width, jpgMeta.height) === 2000, `${dlJpg.suggestedFilename()} ${jpgMeta.width}×${jpgMeta.height} ${statSync(jpgPath).size} bytes`);
log('Export is a non-blank rendered frame', jpgStat.channels.some((c) => c.stdev > 20), `channel stdev=${jpgStat.channels.map((c) => Math.round(c.stdev)).join('/')}`);

// export PNG from bottom bar
await page.locator('.fr-format button', { hasText: 'PNG' }).click();
await page.locator('.fr-export-btn').scrollIntoViewIfNeeded();
await page.waitForTimeout(500);
const [dlPng] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('.fr-export-btn').click()]);
const pngPath = 'scripts/downloads/' + dlPng.suggestedFilename();
await dlPng.saveAs(pngPath);
const pngMeta = await sharp(pngPath).metadata();
log('Export PNG from bottom bar', pngMeta.format === 'png' && Math.max(pngMeta.width, pngMeta.height) === 2000, `${dlPng.suggestedFilename()} ${pngMeta.width}×${pngMeta.height} ${Math.round(statSync(pngPath).size / 1024)} KB`);
await page.waitForTimeout(900);
await page.screenshot({ path: 'scripts/shots/frame-exported.png' });

// reload: preset persists & can be applied
await page.waitForTimeout(2000);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(4200);
await page.locator('.tabbar .tab-item', { hasText: '边框' }).click();
await page.waitForTimeout(2200);
log('Custom preset persists after reload', (await page.locator('.fr-preset').count()) === 1, await page.locator('.fr-preset').innerText().then((t) => t.replace(/\n/g, ' ')));
const beforePreset = await canvasHash();
await page.locator('.fr-preset-apply').click();
await page.waitForTimeout(900);
const afterPreset = await canvasHash();
log('Applying saved preset restores custom frame', beforePreset !== afterPreset, `${beforePreset} → ${afterPreset}`);
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 0 }));
await page.waitForTimeout(700);
await page.screenshot({ path: 'scripts/shots/frame-preset-applied.png' });

// PhotoSheet → Frame Studio integration
await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
await page.waitForTimeout(1800);
await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
await page.waitForTimeout(1300);
const cardTitle = (await page.locator('.lib-card-title').first().innerText()).trim();
await page.locator('.lib-card').first().click();
await page.waitForTimeout(1200);
log('PhotoSheet exposes frame entry', (await page.locator('.ps-frame-entry').count()) === 1, await page.locator('.ps-frame-entry').innerText().then((t) => t.replace(/\n/g, ' ')));
await page.screenshot({ path: 'scripts/shots/photo-sheet-frame-entry.png' });
await page.locator('.ps-frame-entry').click();
await page.waitForTimeout(2400);
const caption = await page.locator('input[aria-label="边框标题"]').inputValue();
log('PhotoSheet → Frame Studio carries selected photo', (await page.locator('.frame-screen').count()) === 1 && caption.includes(cardTitle), `card="${cardTitle}" caption="${caption}"`);

log('No console errors during Frame Studio flow', errors.length === 0, JSON.stringify(errors.slice(0, 4)));
await page.waitForTimeout(500);
await browser.close();
console.log('\n=== SUMMARY ===');
console.log(JSON.stringify(results, null, 2));
if (results.some((r) => !r.ok)) process.exitCode = 2;
