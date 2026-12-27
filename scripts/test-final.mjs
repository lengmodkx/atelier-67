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
const URL = 'http://127.0.0.1:4173/';
await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(3200);

// export original
await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
await page.waitForTimeout(1600);
await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
await page.waitForTimeout(1400);
await page.locator('.lib-card').filter({ has: page.locator('.lib-card-title', { hasText: /^窗边，午后$/ }) }).first().click();
await page.waitForTimeout(1100);
const dlPromise = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
await page.locator('.sheet-footer .btn-outline', { hasText: '导出原图' }).click();
const dl = await dlPromise;
console.log('original export:', dl ? dl.suggestedFilename() : 'none');
await page.waitForTimeout(600);
await page.locator('.sheet-close').click();
await page.waitForTimeout(600);

// BLE connect
await page.locator('.tabbar .tab-item', { hasText: '相机' }).click();
await page.waitForTimeout(1700);
await page.locator('.conn-row').nth(2).click();
await page.waitForTimeout(900);
await page.screenshot({ path: 'scripts/shots/ble-sheet.png' });
// BLE starts paired; unpair then pair again to exercise both branches.
await page.locator('.sheet-footer .btn-outline').click();
await page.waitForTimeout(1100);
await page.locator('.sheet-footer .btn-accent').click();
await page.waitForTimeout(1800);
await page.screenshot({ path: 'scripts/shots/ble-paired.png' });
await page.locator('.sheet-close').click();
await page.waitForTimeout(600);

// firmware -> official guide -> return
await page.locator('.cam-hero-actions .btn', { hasText: '固件中心' }).click();
await page.waitForTimeout(1400);
await page.locator('.fw-cta-ghost', { hasText: '官方升级方式' }).click();
await page.waitForTimeout(1300);
await page.screenshot({ path: 'scripts/shots/guide-firmware-official.png' });
await page.locator('.sheet-footer .btn-ink', { hasText: '返回固件中心' }).click();
await page.waitForTimeout(1200);
console.log('returned to firmware:', await page.locator('.fw-screen').count());
await page.locator('.overlay-top .icon-btn').click();
await page.waitForTimeout(700);

// sdcard guide via setup helper
await page.locator('.assist-row').nth(1).click();
await page.waitForTimeout(1300);
await page.screenshot({ path: 'scripts/shots/guide-sdcard.png' });
await page.locator('.sheet-close').click();
await page.waitForTimeout(500);

// PWA offline test
const sw = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.ready.catch(() => null);
  return reg ? 'ready' : 'none';
});
console.log('service worker:', sw);
await context.setOffline(true);
await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 }).catch((e) => console.log('offline reload err', e.message));
await page.waitForTimeout(3200);
console.log('offline home cover:', await page.locator('.home-cover').count(), 'ledger:', await page.locator('.device-ledger').count());
await page.screenshot({ path: 'scripts/shots/pwa-offline.png' });
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
