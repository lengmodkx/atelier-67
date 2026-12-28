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

// camera tab: all-Sony direction, no in-app firmware
await page.locator('.tabbar .tab-item', { hasText: '相机' }).click();
await page.waitForTimeout(2000);
console.log('h1:', (await page.locator('.cam-head .page-title').innerText()).replace(/\n/g, ' / '));
console.log('firmware center buttons:', await page.getByText('固件中心').count());
console.log('model:', await page.locator('.cam-hero-model').innerText());
await page.screenshot({ path: 'scripts/shots/v03-cam-top.png' });
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 660 }));
await page.waitForTimeout(800);
await page.screenshot({ path: 'scripts/shots/v03-cam-read.png' });
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 1700 }));
await page.waitForTimeout(800);
await page.screenshot({ path: 'scripts/shots/v03-cam-models.png' });
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 0 }));
await page.waitForTimeout(400);

// camera picker: search + SSH badge + select
await page.locator('.cam-hero-actions .btn', { hasText: '更换相机' }).click();
await page.waitForTimeout(1100);
await page.screenshot({ path: 'scripts/shots/v03-cam-picker.png' });
console.log('picker count:', await page.locator('.cp-camera').count());
await page.locator('.cp-search input').fill('α7 V');
await page.waitForTimeout(700);
const topPick = await page.locator('.cp-camera').first().innerText();
console.log('search α7 V:', topPick.replace(/\n/g, ' | ').slice(0, 140));
await page.locator('.cp-camera', { hasText: 'α7 V' }).first().click();
await page.waitForTimeout(1400);
console.log('model after switch:', await page.locator('.cam-hero-model').innerText());
await page.screenshot({ path: 'scripts/shots/v03-cam-a7v.png' });

// filter cinema & switch to FX30
await page.locator('.cam-hero-actions .btn', { hasText: '更换相机' }).click();
await page.waitForTimeout(900);
await page.locator('.cp-series-chip', { hasText: '电影机' }).click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'scripts/shots/v03-cam-cinema.png' });
await page.locator('.cp-camera', { hasText: 'FX30' }).first().click();
await page.waitForTimeout(1300);
console.log('model after FX30:', await page.locator('.cam-hero-model').innerText());
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 0 }));
await page.waitForTimeout(500);
await page.screenshot({ path: 'scripts/shots/v03-cam-fx30.png' });

// Wi-Fi connect: disconnect -> reconnect; USB connect
await page.locator('.conn-row').first().click();
await page.waitForTimeout(900);
await page.screenshot({ path: 'scripts/shots/v03-connect-wifi.png' });
await page.locator('.sheet-footer .btn-outline').click();
await page.waitForTimeout(1100);
await page.locator('.sheet-footer .btn-accent').click();
await page.waitForTimeout(1600);
await page.locator('.sheet-footer .btn-ink').click();
await page.waitForTimeout(700);
await page.locator('.conn-row').nth(2).click();
await page.waitForTimeout(800);
await page.screenshot({ path: 'scripts/shots/v03-connect-usb.png' });
await page.locator('.sheet-footer .btn-accent').click();
await page.waitForTimeout(1700);
await page.locator('.sheet-footer .btn-ink').click();
await page.waitForTimeout(700);

// read camera photos -> camera roll
await page.locator('.cam-hero-actions .btn', { hasText: '读取相机照片' }).click().catch(async () => {
  await page.locator('.cam-read-actions .btn', { hasText: '读取相机照片' }).click();
});
await page.waitForTimeout(1600);
console.log('roll tab:', await page.locator('.lib-tabs-wrap .segmented-item.is-active').innerText().catch(() => 'n/a'));
console.log('camera roll tiles:', await page.locator('.roll-tile').count());
console.log('roll tiles:', await page.locator('.roll-tile').count());
await page.screenshot({ path: 'scripts/shots/v03-cam-roll.png' });

// guides: no firmware guide, new connection/realdevice/frame guides
await page.locator('.tabbar .tab-item', { hasText: '相机' }).click();
await page.waitForTimeout(1000);
await page.locator('.cam-head-actions .icon-btn').first().click();
await page.waitForTimeout(1300);
console.log('realdevice guide title:', await page.locator('.sheet-head h2').innerText());
await page.screenshot({ path: 'scripts/shots/v03-guide-realdevice.png' });
await page.locator('.sheet-close').click();
await page.waitForTimeout(600);

console.log('errors:', errors.length ? errors : 'none');
await browser.close();
