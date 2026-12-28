import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';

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

// Pro pack
await page.locator('.tabbar .tab-item', { hasText: '外观' }).click();
await page.waitForTimeout(1600);
await page.locator('.color-tabs-wrap .segmented-item', { hasText: 'LUT 市场' }).click();
await page.waitForTimeout(1600);
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 1500 }));
await page.waitForTimeout(900);
await page.screenshot({ path: 'scripts/shots/pro-card.png' });
await page.locator('.pack-card').nth(3).click();
await page.waitForTimeout(1400);
await page.screenshot({ path: 'scripts/shots/pro-sheet-locked.png' });
await page.locator('.ps-pro-card .btn-cream').click();
await page.waitForTimeout(1400);
await page.screenshot({ path: 'scripts/shots/pro-sheet-unlocked.png' });
await page.locator('.sheet-footer .btn-accent').click();
await page.waitForTimeout(2600);
await page.screenshot({ path: 'scripts/shots/pro-sheet-installed.png' });
await page.locator('.sheet-close').click();
await page.waitForTimeout(700);

// go mine & check installed count, then delete one LUT via confirm sheet
await page.locator('.color-tabs-wrap .segmented-item', { hasText: '我的' }).click();
await page.waitForTimeout(1600);
await page.screenshot({ path: 'scripts/shots/mine-pro-luts.png' });
await page.locator('.lut-row .icon-btn.danger').first().click();
await page.waitForTimeout(800);
await page.screenshot({ path: 'scripts/shots/delete-lut-confirm.png' });
await page.locator('.sheet-footer .btn-accent', { hasText: '确认移除' }).click();
await page.waitForTimeout(1100);
await page.screenshot({ path: 'scripts/shots/delete-lut-done.png' });
console.log('installed rows after delete:', await page.locator('.lut-row').count());

// Settings reset
await page.locator('.tabbar .tab-item', { hasText: '首页' }).click();
await page.waitForTimeout(1400);
await page.locator('.home-cover-top .icon-btn').click();
await page.waitForTimeout(1000);
await page.locator('.sheet-body').evaluate((el) => el.scrollTo({ top: 800 }));
await page.waitForTimeout(700);
await page.locator('.settings-reset-btn').click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'scripts/shots/reset-confirm.png' });
await page.locator('.settings-reset-actions .btn-accent').click();
await page.waitForTimeout(4500);
await page.screenshot({ path: 'scripts/shots/after-reset.png' });
console.log('after reset library count in home:', await page.locator('.dl-count').textContent().catch(() => 'n/a'));
const localRaw = await page.evaluate(() => {
  const raw = localStorage.getItem('atelier67-app-v1');
  const s = raw ? JSON.parse(raw).state : null;
  return { lib: s?.library?.length, cam: s?.device?.cameraId, luts: Object.keys(s?.installedLuts || {}).length, pro: s?.proUnlocked };
});
console.log('state after reset:', JSON.stringify(localRaw));
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
