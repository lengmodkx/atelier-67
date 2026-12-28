import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const OUT = 'docs/screenshots';
mkdirSync(OUT, { recursive: true });

// v0.4: a photographic Y4M feed for the fake camera, so the direct-capture
// screenshots show a real photo instead of Chromium's green test pattern.
// Requires ffmpeg (build-time only); falls back to the built-in fake device.
let fakeCamArgs = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
try {
  if (!existsSync('scripts/fake-camera.y4m')) {
    execFileSync(
      'ffmpeg',
      ['-y', '-loglevel', 'error', '-loop', '1', '-i', 'public/samples/coast-morning-haze.jpg', '-vf', 'scale=960:720:force_original_aspect_ratio=increase,crop=960:720', '-t', '3', '-r', '8', '-pix_fmt', 'yuv420p', 'scripts/fake-camera.y4m'],
      { stdio: 'ignore' },
    );
  }
  fakeCamArgs.push('--use-file-for-fake-video-capture=' + resolve('scripts/fake-camera.y4m'));
} catch {
  console.log('ffmpeg unavailable — using default fake camera feed');
}

const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: ['--force-color-profile=srgb', ...fakeCamArgs],
});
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
  await page.waitForTimeout(3400);
  return { context, page };
}
const shot = async (page, name, wait = 800) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('shot', name);
};
const tab = async (page, name) => {
  await page.locator('.tabbar .tab-item', { hasText: name }).click();
  await page.waitForTimeout(2000);
};
const scrollTo = async (page, selector, offset = 0, wait = 800) => {
  await page.evaluate(
    ([sel, off]) => {
      const el = document.querySelector(sel);
      if (el) {
        const top = el.getBoundingClientRect().top + (document.querySelector('.screen-scroll')?.scrollTop ?? 0) + off;
        document.querySelector('.screen-scroll')?.scrollTo({ top });
      }
    },
    [selector, offset],
  );
  await page.waitForTimeout(wait);
};
const scrollTop = async (page) => {
  await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 0 }));
  await page.waitForTimeout(500);
};

/* ---------- group 1: home, color, frame, editor ---------- */
{
  const { context, page } = await openMobile();
  await shot(page, '01-home', 600);
  await scrollTo(page, '.home-device', -70);
  await shot(page, '02-home-ledger');
  await scrollTo(page, '.home-frame', -70);
  await shot(page, '03-home-frame-band');
  await scrollTo(page, '.home-strip', -70);
  await shot(page, '04-home-contact');
  await scrollTop(page);

  // color / looks
  await tab(page, '外观');
  await shot(page, '05-color-looks', 1400);
  await page.locator('.rf-info').first().click();
  await page.waitForTimeout(1500);
  await shot(page, '06-recipe-detail', 700);
  await page.evaluate(() => document.querySelector('.sheet-body')?.scrollTo({ top: 560 }));
  await shot(page, '07-recipe-incamera');
  await page.locator('.sheet-close').click();
  await page.waitForTimeout(700);

  // editor
  await tab(page, '首页');
  await page.locator('.home-cover-cta').click();
  await page.waitForTimeout(3000);
  await shot(page, '08-editor', 700);
  await page.locator('.ed-top-btn', { hasText: '对比' }).click();
  await shot(page, '09-editor-compare');
  await page.locator('.ed-top-btn', { hasText: '对比' }).click();
  await page.waitForTimeout(500);
  await page.locator('.ed-tool', { hasText: '微调' }).click();
  await shot(page, '10-editor-adjust');
  await page.locator('.sheet-footer .btn-cream', { hasText: '完成' }).click();
  await page.waitForTimeout(700);
  await page.locator('.ed-export-btn').click();
  await shot(page, '11-export-options');
  await page.locator('.sheet-footer .btn-accent', { hasText: '导出 JPEG' }).click();
  await page.waitForTimeout(14000);
  await shot(page, '12-export-done', 600);
  await page.locator('.sheet-close').click().catch(async () => {
    await page.locator('.ed-done-actions .btn-cream-outline, .sheet-footer .btn-cream-outline').first().click().catch(() => {});
  });
  await page.waitForTimeout(700);
  await page.locator('.ed-top .icon-btn').first().click().catch(() => {});
  await page.waitForTimeout(900);
  await context.close();
}

/* ---------- group 2: LUT market, library, camera, frame, settings ---------- */
{
  const { context, page } = await openMobile();
  await tab(page, '外观');
  await page.locator('.color-tabs-wrap .segmented-item', { hasText: 'LUT 市场' }).click();
  await shot(page, '13-lut-market', 1600);
  await page.locator('.pack-card').first().click();
  await shot(page, '14-lut-pack', 900);
  await page.locator('.sheet-close').click();
  await page.waitForTimeout(700);

  // library
  await tab(page, '图库');
  await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
  await shot(page, '15-library-mine', 1400);
  await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '相机照片' }).click();
  await shot(page, '16-camera-roll', 1300);
  const tiles = page.locator('.roll-tile:not(.is-imported)');
  await tiles.nth(0).click();
  await tiles.nth(1).click();
  await shot(page, '17-camera-roll-selected', 600);
  await page.locator('.select-bar-go').click();
  await page.waitForTimeout(900);
  await shot(page, '18-import-progress', 100);
  await page.waitForTimeout(2800);
  await shot(page, '19-import-complete', 500);
  await page.locator('.sheet-footer .btn-outline', { hasText: '查看图库' }).click();
  await page.waitForTimeout(1000);

  // camera & all-Sony
  await tab(page, '相机');
  await scrollTop(page);
  await shot(page, '20-camera-top', 900);
  await scrollTo(page, '.cam-read-card', -300);
  await shot(page, '21-camera-read');
  await scrollTo(page, '.cam-pick', -220);
  await shot(page, '22-camera-models');
  await scrollTop(page);
  await page.locator('.cam-hero-actions .btn', { hasText: '更换相机' }).click();
  await page.waitForTimeout(1200);
  await shot(page, '23-camera-picker');
  await page.locator('.cp-search input').fill('α7 V');
  await page.waitForTimeout(700);
  await page.locator('.cp-camera', { hasText: 'α7 V' }).first().click();
  await page.waitForTimeout(1400);
  await shot(page, '24-camera-a7v', 500);
  await page.locator('.cam-head-actions .icon-btn').first().click();
  await page.waitForTimeout(1200);
  await shot(page, '25-realdevice-guide');
  await page.locator('.sheet-close').click();
  await page.waitForTimeout(700);

  // frame studio
  await tab(page, '边框');
  await page.waitForTimeout(1400);
  await shot(page, '26-frame-studio', 900);
  await page.locator('.fr-template', { hasText: '参数铭牌' }).click();
  await page.waitForTimeout(1300);
  await shot(page, '27-frame-spec');
  await page.locator('.fr-template', { hasText: '胶片齿孔' }).click();
  await page.waitForTimeout(1300);
  await shot(page, '28-frame-film');
  await page.locator('.fr-template', { hasText: '画廊留白' }).click();
  await page.waitForTimeout(1300);
  await shot(page, '29-frame-gallery');
  await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 760 }));
  await page.waitForTimeout(900);
  await shot(page, '30-frame-panel');
  await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 2100 }));
  await page.waitForTimeout(900);
  await shot(page, '31-frame-params');
  await page.locator('.fr-template', { hasText: '参数铭牌' }).click();
  await page.waitForTimeout(900);
  await page.locator('.fr-head-export').click();
  await page.waitForTimeout(1800);
  await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 0 }));
  await page.waitForTimeout(700);
  await shot(page, '32-frame-exported');

  // settings
  await tab(page, '相机');
  await scrollTop(page);
  await page.locator('.cam-head-actions .icon-btn').nth(1).click();
  await page.waitForTimeout(1200);
  await shot(page, '33-settings');
  await context.close();
}

/* ---------- group 3: desktop ---------- */
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(3800);
  await shot(page, '34-desktop-showcase', 500);
  await page.locator('.cover-thumb').nth(1).click();
  await page.waitForTimeout(1300);
  await page.locator('.cover-cta').click();
  await page.waitForTimeout(3200);
  await shot(page, '35-desktop-editor', 700);
  await page.locator('.ed-top .icon-btn').first().click();
  await page.waitForTimeout(900);
  await page.locator('.cover-link', { hasText: '创意外观' }).click();
  await page.waitForTimeout(2800);
  await shot(page, '36-desktop-color', 800);
  await context.close();
}

/* ---------- group 4: v0.4 direct capture + local photo ---------- */
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    acceptDownloads: true,
  });
  await context.grantPermissions(['camera'], { origin: 'http://127.0.0.1:4173' });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(3200);
  await page.locator('.hm-card-capture').click();
  await page.waitForSelector('.cap-root', { timeout: 10000 });
  await page.waitForFunction(
    () => {
      const v = document.querySelector('.cap-video');
      return v && v.readyState >= 2 && v.videoWidth > 0 && !v.paused;
    },
    null,
    { timeout: 15000 },
  );
  await page.getByRole('button', { name: '直出外观：夜航' }).click();
  await shot(page, '37-capture-live', 1100);
  await page.locator('.cap-shutter').click();
  await page.waitForSelector('.cap-result', { timeout: 20000 });
  await shot(page, '38-capture-result', 1300);
  await page.locator('.cap-cta-primary').click();
  await page.waitForSelector('.frame-screen', { timeout: 10000 });
  await shot(page, '39-capture-to-frame', 2600);
  await context.close();
}
{
  // local photo → PhotoSheet (调色 / 加边框 entry)
  const { context, page } = await openMobile();
  await tab(page, '图库');
  await page.locator('.library-screen input[type=file][accept="image/*"]').setInputFiles('public/samples/portrait-window-light.jpg');
  await page.waitForTimeout(2600);
  await page.locator('.lib-card').first().click();
  await shot(page, '40-local-photosheet', 1400);
  await context.close();
}
{
  // camera denied → fallback card (also shows the Camera page mobile section)
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) },
      configurable: true,
    });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(3200);
  await tab(page, '相机');
  await scrollTo(page, '.cam-mobile-grid', -150);
  await shot(page, '41-camera-mobile', 900);
  await page.locator('.cam-mobile-card.is-dark').click();
  await page.waitForSelector('.cap-error-card', { timeout: 12000 });
  await shot(page, '42-capture-error', 800);
  await context.close();
}

console.log('errors:', errors.length ? errors : 'none');
await browser.close();
