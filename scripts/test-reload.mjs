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

// install city pack via market
await page.locator('.tabbar .tab-item', { hasText: '外观' }).click();
await page.waitForTimeout(1500);
await page.locator('.color-tabs-wrap .segmented-item', { hasText: 'LUT 市场' }).click();
await page.waitForTimeout(1500);
await page.locator('.pack-card').first().click();
await page.waitForTimeout(1200);
await page.locator('.sheet-footer .btn-accent').click();
await page.waitForTimeout(2200);
await page.locator('.sheet-close').click();
await page.waitForTimeout(600);

// open a recipe editor, save custom recipe
await page.locator('.color-tabs-wrap .segmented-item', { hasText: '创意外观' }).click();
await page.waitForTimeout(1600);
await page.locator('.feature-card, .recipe-feature-btn').first().click().catch(async () => {
  await page.locator('.recipe-feature-btn').first().click();
});
await page.waitForTimeout(2600);
await page.locator('.ed-tool', { hasText: '保存配方' }).click();
await page.waitForTimeout(800);
await page.locator('#recipe-name-input').fill('持久化测试');
await page.locator('.sheet-footer .btn-accent', { hasText: '保存配方' }).click();
await page.waitForTimeout(1600);
await page.locator('.ed-top .icon-btn').first().click();
await page.waitForTimeout(700);

// reload
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(3400);
await page.locator('.tabbar .tab-item', { hasText: '外观' }).click();
await page.waitForTimeout(1600);
await page.locator('.color-tabs-wrap .segmented-item', { hasText: '我的' }).click();
await page.waitForTimeout(2200);
await page.screenshot({ path: 'scripts/shots/reload-mine.png' });
const rows = await page.locator('.lut-row').count();
const names = await page.locator('.lut-row-name').allTextContents();
console.log('rows:', rows, 'names:', names.map((s) => s.replace(/\s+/g, ' ').trim()));

// apply installed LUT after reload
await page.locator('.lut-row .btn', { hasText: '套用' }).first().click();
await page.waitForTimeout(2600);
await page.screenshot({ path: 'scripts/shots/reload-applied-lut.png' });
console.log('editor LUT label:', await page.locator('.ed-look-name').first().textContent().catch(() => 'n/a'));
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
