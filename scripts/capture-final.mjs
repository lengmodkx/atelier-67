import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const OUT = 'docs/screenshots';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--force-color-profile=srgb'] });
const errors = [];
const URL = 'http://127.0.0.1:4173/';

async function openMobile() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(3200);
  return { context, page };
}
const shot = async (page, name, wait = 900) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('shot', name);
};
const tab = async (page, name) => {
  await page.locator('.tabbar .tab-item', { hasText: name }).click();
  await page.waitForTimeout(2200);
};

/* ---------- group 1: home, color, editor ---------- */
{
  const { context, page } = await openMobile();
  await shot(page, '01-home', 500);
  await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 400 }));
  await shot(page, '28-home-ledger', 900);
  await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 1010 }));
  await shot(page, '29-home-contact', 900);
  await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 0 }));
  await page.waitForTimeout(500);

  await tab(page, '色彩');
  await shot(page, '02-color-recipes', 1600);

  await page.locator('.recipe-feature-btn').first().click();
  await page.waitForTimeout(3000);
  await shot(page, '03-editor', 800);
  await page.locator('.ed-top-btn', { hasText: '对比' }).click();
  await shot(page, '04-editor-compare', 900);
  await page.locator('.ed-top-btn', { hasText: '对比' }).click();
  await page.waitForTimeout(500);
  await page.locator('.ed-tool', { hasText: '微调' }).click();
  await shot(page, '05-editor-adjust', 900);
  await page.locator('.sheet-footer .btn-cream', { hasText: '完成' }).click();
  await page.waitForTimeout(600);
  await page.locator('.ed-export-btn').click();
  await shot(page, '06-export-options', 900);
  await page.locator('.sheet-footer .btn-cream-outline', { hasText: '取消' }).click();
  await page.waitForTimeout(500);
  await page.locator('.ed-top .icon-btn').first().click();
  await page.waitForTimeout(900);

  await page.locator('.color-tabs-wrap .segmented-item', { hasText: '配方' }).click();
  await page.waitForTimeout(800);
  await page.locator('.rf-info').first().click();
  await page.waitForTimeout(1500);
  await shot(page, '07-recipe-detail', 700);
  await page.evaluate(() => document.querySelector('.sheet-body')?.scrollTo({ top: 560 }));
  await shot(page, '08-recipe-incamera', 800);
  await page.locator('.sheet-close').click();
  await context.close();
}

/* ---------- group 2: lut market, pack, my luts ---------- */
{
  const { context, page } = await openMobile();
  await tab(page, '色彩');
  await page.locator('.color-tabs-wrap .segmented-item', { hasText: 'LUT 市场' }).click();
  await page.waitForTimeout(1800);
  await shot(page, '09-lut-market', 1400);
  await page.locator('.pack-card').first().click();
  await page.waitForTimeout(1600);
  await shot(page, '10-lut-pack', 600);
  await page.locator('.sheet-footer .btn-accent').click();
  await page.waitForTimeout(3300);
  await shot(page, '11-lut-pack-installed', 600);
  await page.locator('.sheet-close').click();
  await page.waitForTimeout(700);
  await page.locator('.color-tabs-wrap .segmented-item', { hasText: '我的' }).click();
  await page.waitForTimeout(1900);
  await shot(page, '12-my-luts', 1000);
  await context.close();
}

/* ---------- group 3: library & import ---------- */
{
  const { context, page } = await openMobile();
  await tab(page, '图库');
  await page.waitForTimeout(1600);
  await shot(page, '13-camera-roll', 800);
  const tiles = page.locator('.roll-tile:not(.is-imported)');
  await tiles.nth(0).click();
  await tiles.nth(1).click();
  await shot(page, '14-camera-roll-selected', 700);
  await page.locator('.select-bar-go').click();
  await page.waitForTimeout(850);
  await shot(page, '15-importing', 100);
  await page.waitForTimeout(2500);
  await shot(page, '16-import-complete', 500);
  await page.locator('.sheet-footer .btn-outline', { hasText: '查看图库' }).click();
  await page.waitForTimeout(1500);
  await shot(page, '17-library-mine', 900);
  await page.evaluate(() => document.querySelector('.lib-tabs-wrap .segmented-item')?.click());
  await page.waitForTimeout(500);
  await context.close();
}

/* ---------- group 4: camera, connect, firmware, guides ---------- */
{
  const { context, page } = await openMobile();
  await tab(page, '相机');
  await page.waitForTimeout(1400);
  await shot(page, '18-camera', 900);
  await page.locator('.conn-row').first().click();
  await page.waitForTimeout(1000);
  await shot(page, '19-connect-wifi', 700);
  await page.locator('.sheet-close').click();
  await page.waitForTimeout(600);
  await page.locator('.cam-hero-actions .btn', { hasText: '固件中心' }).click();
  await page.waitForTimeout(1600);
  await shot(page, '20-firmware', 800);
  await page.locator('.fw-cta-main').click();
  await page.waitForTimeout(1600);
  await shot(page, '21-firmware-updating', 400);
  await page.waitForTimeout(10400);
  await shot(page, '22-firmware-done', 500);
  await page.locator('.fw-done-actions .btn-accent').click();
  await page.waitForTimeout(1900);

  await page.locator('.cam-head-actions .icon-btn').nth(1).click();
  await page.waitForTimeout(1100);
  await shot(page, '23-settings', 700);
  await page.locator('.settings-row', { hasText: '真机接入' }).click();
  await page.waitForTimeout(1500);
  await shot(page, '24-realdevice-guide', 900);
  await context.close();
}

/* ---------- group 5: desktop cover story ---------- */
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(3600);
  await shot(page, '25-desktop-showcase', 500);

  // switch the cover to Night Flight, then open the editor from the cover CTA
  await page.locator('.cover-thumb').nth(1).click();
  await page.waitForTimeout(1300);
  await shot(page, '30-showcase-night', 500);
  await page.locator('.cover-cta').click();
  await page.waitForTimeout(3200);
  await shot(page, '26-desktop-editor', 700);
  await page.locator('.ed-top .icon-btn').first().click();
  await page.waitForTimeout(900);

  await page.locator('.cover-link', { hasText: '胶片配方' }).click();
  await page.waitForTimeout(3000);
  await shot(page, '27-desktop-color', 800);
  await context.close();
}

console.log('errors:', errors.length ? errors : 'none');
await browser.close();
