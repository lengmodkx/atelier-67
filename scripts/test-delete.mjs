import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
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
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(3000);

// camera roll: click imported tile 窗边，午后
await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
await page.waitForTimeout(1600);
await page.locator('.roll-tile.is-imported').first().click();
await page.waitForTimeout(1200);
await page.screenshot({ path: 'scripts/shots/photo-sheet-original.png' });
await page.locator('.sheet-footer .btn-accent', { hasText: '开始调色' }).click();
await page.waitForTimeout(2600);
// pick a different look: 海雾 (filmstrip nth 2? custom first; recipes: 金阳 0? no custom; so recipe order: 金阳, 海雾...) -> click label 海雾
await page.locator('.film-item', { hasText: '海雾' }).click();
await page.waitForTimeout(1800);
await page.screenshot({ path: 'scripts/shots/editor-mist-on-s01.png' });

// export options 1080
await page.locator('.ed-export-btn').click();
await page.waitForTimeout(800);
await page.locator('.ed-size-opt', { hasText: '1080 px' }).click();
await page.waitForTimeout(400);
await page.screenshot({ path: 'scripts/shots/export-1080-options.png' });
const dlPromise = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
await page.locator('.sheet-footer .btn-accent', { hasText: '导出 JPEG' }).click();
await page.waitForTimeout(5500);
const dl = await dlPromise;
if (dl) {
  const p = 'scripts/downloads/' + dl.suggestedFilename();
  await dl.saveAs(p);
  const meta = await sharp(p).metadata();
  console.log('exported:', dl.suggestedFilename(), meta.width + 'x' + meta.height, meta.format);
} else console.log('no download');
await page.screenshot({ path: 'scripts/shots/export-1080-done.png' });
// view in library
await page.locator('.ed-done-library-link').filter({ hasText: '在图库中查看' }).click();
await page.waitForTimeout(1600);
await page.screenshot({ path: 'scripts/shots/photo-sheet-new-edit.png' });
await page.locator('.sheet-close').click();
await page.waitForTimeout(800);

// delete original photo 窗边，午后 (now has 1 linked edit)
const card = page.locator('.lib-card', { hasText: '窗边，午后' }).first();
await card.click();
await page.waitForTimeout(1100);
await page.locator('.sheet-danger-btn').click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'scripts/shots/delete-photo-confirm.png' });
const warnText = await page.locator('.ps-danger-note').textContent();
console.log('delete warning:', warnText?.replace(/\s+/g, ' ').trim());
await page.locator('.sheet-footer .btn-accent', { hasText: '确认移除' }).click();
await page.waitForTimeout(1600);
await page.screenshot({ path: 'scripts/shots/after-delete-photo.png' });
console.log('cards after delete:', await page.locator('.lib-card').count());
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
