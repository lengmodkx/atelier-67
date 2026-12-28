import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';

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

await page.locator('.tabbar .tab-item', { hasText: '外观' }).click();
await page.waitForTimeout(1800);
await page.locator('.color-tabs-wrap .segmented-item', { hasText: 'LUT 市场' }).click();
await page.waitForTimeout(2200);
await page.screenshot({ path: 'scripts/shots/market-1.png' });

await page.locator('.pack-card').first().click();
await page.waitForTimeout(1800);
await page.screenshot({ path: 'scripts/shots/market-pack.png' });

// download single first LUT
await page.locator('.ps-lut .ps-mini-btn').first().click();
await page.waitForTimeout(1600);
await page.screenshot({ path: 'scripts/shots/market-pack-one.png' });

// install all remaining
const allBtn = page.locator('.sheet-footer .btn-accent');
await allBtn.click();
await page.waitForTimeout(2300);
await page.screenshot({ path: 'scripts/shots/market-pack-all.png' });

// SD pack download
const dlPromise = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
await page.locator('.sheet-footer .btn-outline').click();
const dl = await dlPromise;
if (dl) {
  const p = 'scripts/downloads/' + dl.suggestedFilename();
  await dl.saveAs(p);
  console.log('sd download:', dl.suggestedFilename(), readFileSync(p).length, 'bytes');
} else console.log('no sd download');
await page.waitForTimeout(900);
await page.screenshot({ path: 'scripts/shots/market-pack-sd.png' });
await page.locator('.sheet.dark .sheet-close, .sheet .sheet-close').first().click();
await page.waitForTimeout(900);

// go mine
await page.locator('.color-tabs-wrap .segmented-item', { hasText: '我的' }).click();
await page.waitForTimeout(2000);
await page.screenshot({ path: 'scripts/shots/mine-1.png' });
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 600 }));
await page.waitForTimeout(800);
await page.screenshot({ path: 'scripts/shots/mine-2.png' });

// import cube
await page.locator('input[type=file][accept=".cube"]').setInputFiles('scripts/sample-import.cube');
await page.waitForTimeout(2000);
await page.screenshot({ path: 'scripts/shots/mine-after-import.png' });
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
