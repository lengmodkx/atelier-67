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
await page.waitForTimeout(3200);

await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
await page.waitForTimeout(2600);
await page.screenshot({ path: 'scripts/shots/lib-camera.png' });

// select two un-imported tiles: choose by index 4 and 5 (not imported)
const tiles = page.locator('.roll-tile:not(.is-imported)');
console.log('unimported tiles:', await tiles.count());
await tiles.nth(0).click();
await tiles.nth(1).click();
await page.waitForTimeout(500);
await page.screenshot({ path: 'scripts/shots/lib-selected.png' });
await page.locator('.select-bar-go').click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'scripts/shots/lib-importing.png' });
await page.waitForTimeout(2600);
await page.screenshot({ path: 'scripts/shots/lib-imported.png' });
await page.locator('.sheet .sheet-footer .btn-accent').click();
await page.waitForTimeout(2800);
await page.screenshot({ path: 'scripts/shots/editor-from-import.png' });
console.log('editor open:', await page.locator('.ed-root').count(), 'name:', await page.locator('.ed-look-name').first().textContent().catch(() => 'n/a'));
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
