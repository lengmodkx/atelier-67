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

await page.locator('.tabbar .tab-item', { hasText: '相机' }).click();
await page.waitForTimeout(2000);
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 560 }));
await page.waitForTimeout(900);
await page.screenshot({ path: 'scripts/shots/cam-scroll.png' });

// connect wifi sheet -> disconnect -> connect usb
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 0 }));
await page.waitForTimeout(500);
await page.locator('.conn-row').first().click();
await page.waitForTimeout(900);
await page.screenshot({ path: 'scripts/shots/connect-wifi.png' });
await page.locator('.sheet-footer .btn-outline').click();
await page.waitForTimeout(1000);
await page.locator('.sheet-close').click();
await page.waitForTimeout(700);

await page.locator('.conn-row').nth(1).click();
await page.waitForTimeout(800);
await page.screenshot({ path: 'scripts/shots/connect-usb.png' });
await page.locator('.sheet-footer .btn-accent').click();
await page.waitForTimeout(1800);
await page.screenshot({ path: 'scripts/shots/connect-usb-connected.png' });
await page.locator('.sheet-footer .btn-ink').click();
await page.waitForTimeout(700);

// firmware
await page.locator('.cam-hero-actions .btn', { hasText: '固件中心' }).click();
await page.waitForTimeout(1500);
await page.screenshot({ path: 'scripts/shots/fw-idle.png' });
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 420 }));
await page.waitForTimeout(700);
await page.screenshot({ path: 'scripts/shots/fw-idle-scroll.png' });
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 0 }));
await page.waitForTimeout(500);
await page.locator('.fw-cta-main').click();
await page.waitForTimeout(1800);
await page.screenshot({ path: 'scripts/shots/fw-flow.png' });
await page.waitForTimeout(8200);
await page.screenshot({ path: 'scripts/shots/fw-done.png' });
await page.locator('.fw-done-actions .btn-accent').click();
await page.waitForTimeout(2200);
await page.screenshot({ path: 'scripts/shots/cam-after-update.png' });
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
