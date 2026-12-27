import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

mkdirSync('scripts/shots', { recursive: true });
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

await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
await page.waitForTimeout(1800);
// local import using header icon
await page.locator('.lib-head-row .icon-btn').click();
// input is hidden; use setInputFiles directly
await page.locator('input[type=file][accept="image/*"]').setInputFiles('public/samples/portrait-window-light.jpg');
await page.waitForTimeout(3600);
await page.screenshot({ path: 'scripts/shots/local-imported.png' });
let count = await page.locator('.lib-card').count();
console.log('cards after local import:', count);

// open local item (first card) and inspect PhotoSheet
await page.locator('.lib-card').first().click();
await page.waitForTimeout(1200);
await page.screenshot({ path: 'scripts/shots/local-photo-sheet.png' });
await page.locator('.sheet-body').evaluate((el) => el.scrollTo({ top: 420 }));
await page.waitForTimeout(500);
await page.screenshot({ path: 'scripts/shots/local-photo-sheet-2.png' });
await page.locator('.sheet-close').click();
await page.waitForTimeout(500);

// reload & check persistence
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(3600);
await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
await page.waitForTimeout(1500);
await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
await page.waitForTimeout(1500);
count = await page.locator('.lib-card').count();
console.log('cards after reload:', count);
await page.screenshot({ path: 'scripts/shots/local-persisted.png' });
const imgs = await page.evaluate(() =>
  [...document.querySelectorAll('.lib-card-img img')].map((i) => ({ src: i.src.slice(0, 40), ok: i.complete && i.naturalWidth > 0 })),
);
console.log('imgs:', JSON.stringify(imgs));
console.log('errors:', errors.length ? errors.slice(0, 5) : 'none');
await browser.close();
