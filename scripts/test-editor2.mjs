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

// library -> mine -> first edit -> re-edit
await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
await page.waitForTimeout(1500);
await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
await page.waitForTimeout(1400);
await page.locator('.lib-card').first().click();
await page.waitForTimeout(1300);
await page.locator('.sheet-footer .btn-accent').click();
await page.waitForTimeout(2500);
await page.screenshot({ path: 'scripts/shots/editor-reedit.png' });
console.log('reedit label:', await page.locator('.ed-look-name').first().textContent());

// compare mode
await page.locator('.ed-top-btn', { hasText: '对比' }).click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'scripts/shots/editor-compare.png' });
const stageBox = await page.locator('.ed-photo-wrap').boundingBox();
if (stageBox) {
  await page.mouse.move(stageBox.x + stageBox.width * 0.5, stageBox.y + stageBox.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(stageBox.x + stageBox.width * 0.25, stageBox.y + stageBox.height * 0.5, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'scripts/shots/editor-compare-drag.png' });
}
await page.locator('.ed-top-btn', { hasText: '对比' }).click();
await page.waitForTimeout(500);

// adjustments
await page.locator('.ed-tool', { hasText: '微调' }).click();
await page.waitForTimeout(700);
const sliders = page.locator('.ed-adjust-sheet input[type=range]');
await sliders.nth(0).focus();
for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight');
await sliders.nth(1).focus();
for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
await page.waitForTimeout(900);
await page.screenshot({ path: 'scripts/shots/editor-adjust-moved.png' });
console.log('exposure:', await page.locator('.ed-adjust-head b').nth(0).textContent(), 'contrast:', await page.locator('.ed-adjust-head b').nth(1).textContent());
await page.locator('.ed-adjust-sheet').evaluate((el) => el.closest('.sheet-body')?.scrollTo({ top: 360 }));
await page.waitForTimeout(500);
await page.screenshot({ path: 'scripts/shots/editor-adjust-scrolled.png' });
await page.locator('.sheet-footer .btn-cream', { hasText: '完成' }).click();
await page.waitForTimeout(600);

// change photo
await page.locator('.ed-top-btn', { hasText: '换图' }).click();
await page.waitForTimeout(1200);
await page.screenshot({ path: 'scripts/shots/editor-picker.png' });
await page.locator('.ed-picker-grid .ed-pick-item').nth(0).click();
await page.waitForTimeout(2200);
await page.screenshot({ path: 'scripts/shots/editor-photo-changed.png' });

// save custom recipe
await page.locator('.ed-tool', { hasText: '保存配方' }).click();
await page.waitForTimeout(900);
await page.screenshot({ path: 'scripts/shots/editor-save-sheet.png' });
await page.locator('#recipe-name-input').fill('金阳 · 暖调实验');
await page.locator('.sheet-footer .btn-accent', { hasText: '保存配方' }).click();
await page.waitForTimeout(1600);
await page.screenshot({ path: 'scripts/shots/editor-saved.png' });
await page.locator('.ed-top .icon-btn').first().click();
await page.waitForTimeout(900);

// color -> mine -> custom recipe
await page.locator('.tabbar .tab-item', { hasText: '色彩' }).click();
await page.waitForTimeout(1500);
await page.locator('.color-tabs-wrap .segmented-item', { hasText: '我的' }).click();
await page.waitForTimeout(1600);
await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 620 }));
await page.waitForTimeout(900);
await page.screenshot({ path: 'scripts/shots/mine-custom.png' });
const applyBtn = page.locator('.mine-section').last().locator('.lut-row .btn', { hasText: '套用' }).first();
if (await applyBtn.count()) {
  await applyBtn.click();
  await page.waitForTimeout(2600);
  await page.screenshot({ path: 'scripts/shots/editor-custom-applied.png' });
  console.log('custom editor label:', await page.locator('.ed-look-name').first().textContent().catch(() => 'n/a'));
}

console.log('errors:', errors.length ? errors : 'none');
await browser.close();
