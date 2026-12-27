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

// open featured recipe -> editor
await page.locator('.home-cover-cta').click();
await page.waitForTimeout(2600);
await page.screenshot({ path: 'scripts/shots/editor-1.png' });
console.log('editor open:', await page.locator('.ed-root').count(), 'name:', await page.locator('.ed-look-name').first().textContent().catch(() => 'n/a'));

// adjust
await page.locator('.ed-tool', { hasText: '微调' }).click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'scripts/shots/editor-adjust.png' });
await page.locator('.sheet.dark .sheet-close').click();
await page.waitForTimeout(500);

// export
await page.locator('.ed-export-btn').click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'scripts/shots/editor-export-options.png' });
const downloadPromise = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
await page.locator('.sheet.dark .sheet-footer .btn-accent').click();
await page.waitForTimeout(6000);
await page.screenshot({ path: 'scripts/shots/editor-export-done.png' });
const dl = await downloadPromise;
console.log('download:', dl ? dl.suggestedFilename() : 'none');
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
