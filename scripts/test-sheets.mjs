import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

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

// recipe sheet
await page.locator('.tabbar .tab-item', { hasText: '色彩' }).click();
await page.waitForTimeout(1800);
await page.locator('.rf-info').first().click();
await page.waitForTimeout(1600);
await page.screenshot({ path: 'scripts/shots/recipe-sheet-1.png' });
const dlPromise = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
await page.locator('.sheet-footer .btn-outline').click();
const dl = await dlPromise;
if (dl) {
  const p = 'scripts/downloads/' + dl.suggestedFilename();
  await dl.saveAs(p);
  console.log('recipe cube:', dl.suggestedFilename());
} else console.log('no recipe cube download');
await page.waitForTimeout(800);
await page.evaluate(() => document.querySelector('.sheet-body')?.scrollTo({ top: 520 }));
await page.waitForTimeout(600);
await page.screenshot({ path: 'scripts/shots/recipe-sheet-2.png' });
await page.locator('.sheet-close').click();
await page.waitForTimeout(700);

// settings
await page.locator('.tabbar .tab-item', { hasText: '首页' }).click();
await page.waitForTimeout(1400);
await page.locator('.home-cover-top .icon-btn').click();
await page.waitForTimeout(1000);
await page.screenshot({ path: 'scripts/shots/settings.png' });
await page.evaluate(() => document.querySelector('.sheet-body')?.scrollTo({ top: 520 }));
await page.waitForTimeout(500);
await page.screenshot({ path: 'scripts/shots/settings-2.png' });
await page.locator('.sheet-body').evaluate((el) => el.scrollTo({ top: 0 }));
await page.waitForTimeout(400);
await page.locator('.settings-row', { hasText: '真机接入' }).click();
await page.waitForTimeout(1400);
await page.screenshot({ path: 'scripts/shots/guide-realdevice.png' });
await page.evaluate(() => document.querySelector('.sheet-body')?.scrollTo({ top: 560 }));
await page.waitForTimeout(600);
await page.screenshot({ path: 'scripts/shots/guide-realdevice-2.png' });
await page.locator('.sheet-footer .btn').click();
await page.waitForTimeout(900);
await page.screenshot({ path: 'scripts/shots/settings-returned.png' });
await page.locator('.sheet-close').click();
await page.waitForTimeout(700);

// photo sheet from mine
await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
await page.waitForTimeout(1800);
await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
await page.waitForTimeout(1200);
await page.locator('.lib-card').first().click();
await page.waitForTimeout(1200);
await page.screenshot({ path: 'scripts/shots/photo-sheet.png' });
await page.evaluate(() => document.querySelector('.sheet-body')?.scrollTo({ top: 430 }));
await page.waitForTimeout(600);
await page.screenshot({ path: 'scripts/shots/photo-sheet-2.png' });

console.log('errors:', errors.length ? errors : 'none');
await browser.close();
