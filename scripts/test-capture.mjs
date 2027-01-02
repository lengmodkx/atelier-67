/**
 * v0.4 · 手机直出相机 + 本地照片 → 滤镜 / 边框 端到端验收
 * 运行：先 `npm run dev`（5173），再 `node scripts/test-capture.mjs`
 * 使用 Edge 虚拟摄像头（fake device）驱动真实 getUserMedia，并覆盖：
 *  - 实时取景 → 选创意外观 → 快门直出（真实 33³ LUT 烘焙）→ 保存 → 图库 / 加边框
 *  - 原片直出 + 再拍一张
 *  - 相机不可用时的系统相机 / 相册回退
 *  - 手机本地照片导入 → 调色 / 加边框（含 2000px 导出校验）
 *  - 边框工作室源条直接导入手机照片
 */
import { chromium } from 'playwright-core';
import { mkdirSync, statSync } from 'node:fs';
import sharp from 'sharp';

const BASE = process.env.ATOR_BASE ?? 'http://127.0.0.1:5173/';
const SAMPLE_A = 'public/samples/portrait-window-light.jpg';
const SAMPLE_B = 'public/samples/coast-morning-haze.jpg';
mkdirSync('scripts/shots', { recursive: true });
mkdirSync('scripts/downloads', { recursive: true });

const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: [
    '--force-color-profile=srgb',
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
  ],
});
const errors = [];
const results = [];
const log = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${step}${detail ? ' — ' + detail : ''}`);
};
const watch = (page) => {
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
};
const mobile = () => ({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  acceptDownloads: true,
});

try {
  /* ============================================================
     A. 实时取景直出（虚拟摄像头）
     ============================================================ */
  const ctxA = await browser.newContext(mobile());
  await ctxA.grantPermissions(['camera'], { origin: new URL(BASE).origin });
  const page = await ctxA.newPage();
  watch(page);
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(4200);

  const homeDirect = await page.locator('.hm-card-capture').innerText();
  const homePill = await page.locator('.home-cover-direct').count();
  log('Home exposes direct camera entry', homeDirect.includes('直出相机') && homePill === 1, homeDirect.replace(/\n/g, ' / '));
  const homeLocal = await page.locator('.hm-card', { hasText: '本地照片' }).count();
  log('Home exposes local-photo entry', homeLocal === 1, '本地照片 → 调色 / 加边框');
  await page.screenshot({ path: 'scripts/shots/v04-home-entries.png' });

  await page.locator('.hm-card-capture').click();
  await page.waitForSelector('.cap-root', { timeout: 10000 });
  await page.waitForFunction(() => {
    const v = document.querySelector('.cap-video');
    return v && v.readyState >= 2 && v.videoWidth > 0 && !v.paused;
  }, null, { timeout: 15000 });
  const video = await page.locator('.cap-video').evaluate((v) => ({ w: v.videoWidth, h: v.videoHeight, ready: v.readyState }));
  log('Live viewfinder renders phone camera frames', video.w > 0 && video.h > 0, `${video.w}×${video.h}, readyState=${video.ready}`);
  const metaPill = await page.locator('.cap-live-meta').innerText();
  log('Live view labels phone camera (not Sony camera)', metaPill.includes('手机摄像头') && metaPill.includes('非 Sony 相机取景'), metaPill.replace(/\n/g, ' '));
  const lookCount = await page.locator('.cap-looks .cap-look').count();
  const lookNames = await page.locator('.cap-looks .cap-look').allInnerTexts();
  log('15 direct looks (原片 + 14 创意外观)', lookCount === 15 && lookNames.includes('夜航') && lookNames.includes('余晖印相') && lookNames.includes('霜白'), `${lookCount} looks`);
  log('Shutter enabled while live', !(await page.locator('.cap-shutter').isDisabled()));
  await page.screenshot({ path: 'scripts/shots/v04-capture-live.png' });

  await page.getByRole('button', { name: '直出外观：夜航' }).click();
  await page.waitForTimeout(400);
  const liveTitle = await page.locator('.cap-top-title').innerText();
  log('Selecting a look updates viewfinder header', liveTitle.includes('DIRECT · 夜航'), liveTitle.replace(/\n/g, ' / '));
  const slider = page.locator('input[aria-label="直出外观强度"]');
  await slider.fill('0.8');
  await page.waitForTimeout(300);
  log('Look intensity slider updates', (await page.locator('.cap-intensity b').innerText()) === '80');

  await page.locator('.cap-shutter').click();
  await page.waitForSelector('.cap-result', { timeout: 20000 });
  await page.waitForTimeout(600);
  const resTitle = await page.locator('.cap-result-info h2').innerText();
  const resSub = await page.locator('.cap-result-sub').innerText();
  const resDelivery = await page.locator('.cap-result-delivery').innerText();
  const resFile = await page.locator('.cap-result-kicker').innerText();
  log('Shutter bakes the selected look into a result', resTitle === '直出 · 夜航', `${resTitle} / ${resSub}`);
  log('Result records phone-camera origin and dimensions', resSub.includes('手机摄像头') && /1600×1200/.test(resSub), resSub);
  log('Result is saved to device + library', /已下载直出照片|已保存到相册/.test(resDelivery) && resFile.includes('Atelier67_Direct_NightFlight_'), `${resDelivery} / ${resFile}`);
  const resultImgOk = await page.locator('.cap-result-img-wrap img').evaluate((img) => img.complete && img.naturalWidth > 0);
  log('Result preview image is decodable', resultImgOk);
  await page.screenshot({ path: 'scripts/shots/v04-capture-result.png' });

  // 再拍一张 → 原片直出
  await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
  await page.waitForFunction(() => {
    const v = document.querySelector('.cap-video');
    const s = document.querySelector('.cap-shutter');
    return v && v.readyState >= 2 && v.videoWidth > 0 && s && !s.disabled;
  }, null, { timeout: 15000 });
  log('Retake restarts the live viewfinder', (await page.locator('.cap-root .cap-video').count()) === 1 && (await page.locator('.cap-looks .cap-look').count()) === 15);
  await page.getByRole('button', { name: '原片直出' }).click();
  await page.waitForTimeout(300);
  await page.locator('.cap-shutter').click();
  await page.waitForSelector('.cap-result', { timeout: 20000 });
  await page.waitForTimeout(500);
  const rawTop = await page.locator('.cap-result-top b').innerText();
  const rawKind = await page.locator('.cap-result-badge').innerText();
  log('原片直出 keeps the raw frame without baking a look', rawTop === '已直出原片' && rawKind.includes('原片') && (await page.locator('.cap-result-kicker').innerText()).includes('Direct_RAW'), `${rawTop} / ${rawKind}`);

  await page.locator('.cap-result-done').click();
  await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
  log('Result “完成 · 返回” closes capture', true);

  // 图库中应有 手机直拍 raw ×2 + 直出 · 夜航 作品
  await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
  await page.waitForTimeout(900);
  await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
  await page.waitForTimeout(1300);
  const cards = await page.locator('.lib-card').allInnerTexts();
  const rawCards = cards.filter((c) => c.includes('手机直拍'));
  const editCards = cards.filter((c) => c.includes('直出 · 夜航'));
  log('Library stores both raw captures and the baked direct edit', rawCards.length >= 2 && editCards.length === 1, `raw=${rawCards.length}, edit=${editCards.length}, total=${cards.length}`);

  // PhotoSheet of the direct edit
  await page.locator('.lib-card', { hasText: '直出 · 夜航' }).click();
  await page.waitForTimeout(1100);
  const sheetHead = (await page.locator('.sheet-head').innerText()).replace(/\n/g, ' / ');
  const editName = await page.locator('.ps-edit-name').innerText();
  const editPill = await page.locator('.ps-edit-card .pill').innerText();
  const metaNote = await page.locator('.ps-meta-note').innerText();
  const demoNote = await page.locator('.ps-demo-note').innerText();
  log('PhotoSheet labels the direct work correctly', sheetHead.includes('直出作品 · 夜航') && editName.includes('Atelier 67 直出') && editPill.includes('直出烘焙 JPEG'), `${sheetHead} / ${editPill}`);
  log('PhotoSheet marks phone capture metadata, no fake EXIF', metaNote === '手机直拍记录' && demoNote.includes('手机直拍记录') && demoNote.includes('不编造'), metaNote);
  await page.screenshot({ path: 'scripts/shots/v04-direct-photosheet.png' });

  await page.locator('.ps-frame-entry').click();
  await page.waitForSelector('.frame-screen', { timeout: 10000 });
  await page.waitForTimeout(2000);
  const frMeta = await page.locator('.fr-source-wrap .fr-sec-meta').innerText();
  const frSelected = await page.locator('.fr-source.is-active').count();
  const frExportDisabled = await page.locator('.fr-head-export').isDisabled();
  log('Direct work can be handed to Frame Studio', frMeta.includes('直出 · 夜航') && frMeta.includes('直出作品') && frSelected === 1 && !frExportDisabled, frMeta.replace(/\n/g, ' '));
  await page.screenshot({ path: 'scripts/shots/v04-direct-to-frame.png' });

  // Frame Studio: import a phone-local photo directly from the source strip
  const beforeSources = await page.locator('.fr-source').count();
  await page.locator('.fr-source-import').click();
  await page.locator('input[aria-label="选择手机照片导入边框工作室"]').setInputFiles(SAMPLE_B);
  await page.waitForTimeout(2400);
  const afterSources = await page.locator('.fr-source').count();
  const importedMeta = await page.locator('.fr-source-wrap .fr-sec-meta').innerText();
  log('Frame Studio source strip imports a local photo and selects it', afterSources === beforeSources + 1 && importedMeta.includes('coast-morning-haze') && importedMeta.includes('本地导入'), `${beforeSources}→${afterSources} / ${importedMeta.replace(/\n/g, ' ')}`);
  const [dl] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    page.locator('.fr-head-export').click(),
  ]);
  const frPath = 'scripts/downloads/' + dl.suggestedFilename();
  await dl.saveAs(frPath);
  const frMetaImg = await sharp(frPath).metadata();
  const frSize = statSync(frPath).size;
  log('Local photo → Frame Studio exports 2000px JPEG', Math.max(frMetaImg.width, frMetaImg.height) === 2000 && frMetaImg.format === 'jpeg' && frSize > 50000, `${dl.suggestedFilename()} ${frMetaImg.width}×${frMetaImg.height}, ${frSize} bytes`);
  await ctxA.close();

  /* ============================================================
     B. 相机不可用 → 系统相机 / 相册回退
     ============================================================ */
  const ctxB = await browser.newContext(mobile());
  await ctxB.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) },
      configurable: true,
    });
  });
  const pageB = await ctxB.newPage();
  watch(pageB);
  await pageB.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await pageB.waitForTimeout(4200);
  await pageB.locator('.tabbar .tab-item', { hasText: '相机' }).click();
  await pageB.waitForTimeout(1200);
  const camCards = await pageB.locator('.cam-mobile-card').allInnerTexts();
  log('Camera page offers direct capture + local import', camCards.length === 2 && camCards[0].includes('直出相机') && camCards[1].includes('从手机相册导入'), camCards.map((t) => t.replace(/\n/g, ' / ')).join(' || ').slice(0, 110));
  await pageB.screenshot({ path: 'scripts/shots/v04-camera-mobile.png' });
  await pageB.locator('.cam-mobile-card.is-dark').click();
  await pageB.waitForSelector('.cap-error-card', { timeout: 12000 });
  const errText = (await pageB.locator('.cap-error-card').innerText()).replace(/\n/g, ' / ');
  const fallbackBtns = await pageB.locator('.cap-fallback-actions .btn').allInnerTexts();
  log('Denied camera shows a clear error + fallbacks', errText.includes('实时取景不可用') && errText.includes('相机权限未开启') && fallbackBtns.some((b) => b.includes('用系统相机拍')) && fallbackBtns.some((b) => b.includes('从相册选一张')), fallbackBtns.join(' | '));
  await pageB.screenshot({ path: 'scripts/shots/v04-capture-error.png' });

  // 从相册选一张（隐藏 input）→ 仍走直出烘焙
  await pageB.locator('input.cap-file[aria-label="从相册选一张"]').setInputFiles(SAMPLE_A);
  await pageB.waitForSelector('.cap-result', { timeout: 20000 });
  await pageB.waitForTimeout(600);
  const fbTitle = await pageB.locator('.cap-result-info h2').innerText();
  const fbSub = await pageB.locator('.cap-result-sub').innerText();
log('Album fallback bakes the look and records album origin (not phone camera)', fbTitle === '直出 · 金阳' && fbSub.includes('手机相册') && !fbSub.includes('手机摄像头') && fbSub.includes('1200×1800'), `${fbTitle} / ${fbSub}`);

  await pageB.locator('.cap-result-secondary .btn', { hasText: '继续调整' }).click();
  await pageB.waitForSelector('.ed-root', { timeout: 12000 });
  await pageB.waitForTimeout(1600);
  log('“继续调整” opens the editor with the direct snapshot', (await pageB.locator('.ed-root').count()) === 1);
  await pageB.locator('.ed-top .icon-btn').first().click();
  await pageB.waitForSelector('.ed-root', { state: 'detached', timeout: 8000 });
  await pageB.waitForTimeout(500);
  await pageB.locator('.tabbar .tab-item', { hasText: '图库' }).click();
  await pageB.waitForTimeout(900);
  await pageB.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
  await pageB.waitForTimeout(1200);
  const capCard = pageB.locator('.lib-card', { hasText: '手机相册' }).first();
  const capCardText = (await capCard.innerText()).replace(/\n/g, ' / ');
  log('Album fallback raw is labelled 手机相册 in My Library', capCardText.includes('手机相册'), capCardText);
  await capCard.click();
  await pageB.waitForTimeout(1000);
  const capHead = (await pageB.locator('.sheet-head').innerText()).replace(/\n/g, ' / ');
  const capMeta = await pageB.locator('.ps-meta-note').innerText();
log('Album raw opens as 手机相册 with honest meta and frame entry', capHead.includes('手机相册 · 原片') && capMeta === '相册直出记录' && (await pageB.locator('.ps-frame-entry').count()) === 1, capHead);
  await ctxB.close();

  /* ============================================================
     C. 本地照片 → 调色 / 边框
     ============================================================ */
  const ctxC = await browser.newContext(mobile());
  const pageC = await ctxC.newPage();
  watch(pageC);
  await pageC.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await pageC.waitForTimeout(4200);

  const homeChooser = pageC.waitForEvent('filechooser', { timeout: 6000 }).catch(() => null);
  await pageC.locator('.hm-card', { hasText: '本地照片' }).click();
  const chooser = await homeChooser;
  log('Home “本地照片” opens the phone album picker', Boolean(chooser));
  if (chooser) await chooser.setFiles(SAMPLE_A);
  await pageC.waitForTimeout(2800);
  const libCards = await pageC.locator('.lib-card').allInnerTexts();
  log('Imported local photo lands in 我的图库', libCards.length >= 1 && libCards[0].includes('本地导入 · portrait-window-light.jpg'), libCards[0]?.replace(/\n/g, ' / '));
  const headerBtns = await pageC.locator('.lib-head-actions .btn').allInnerTexts();
  log('Library header exposes import + direct capture buttons', headerBtns.some((b) => b.includes('从手机相册导入')) && headerBtns.some((b) => b.includes('直出拍照')), headerBtns.join(' | '));
  await pageC.screenshot({ path: 'scripts/shots/v04-library-actions.png' });

  // 本地照片 → PhotoSheet → 调色
  await pageC.locator('.lib-card').first().click();
  await pageC.waitForTimeout(1100);
  const localHead = (await pageC.locator('.sheet-head').innerText()).replace(/\n/g, ' / ');
  const localNote = await pageC.locator('.ps-demo-note').innerText();
  const localFrameEntry = await pageC.locator('.ps-frame-entry').count();
  log('Local photo sheet offers filter + frame entry', localHead.includes('本地导入 · 原片') && localNote.includes('EXIF 由本机读取') && localFrameEntry === 1, localHead);
  await pageC.screenshot({ path: 'scripts/shots/v04-local-photosheet.png' });
  await pageC.locator('.sheet-footer .btn', { hasText: '开始调色' }).click();
  await pageC.waitForSelector('.ed-root', { timeout: 12000 });
  await pageC.waitForTimeout(1800);
  const editorReady = await pageC.locator('.ed-root .ed-canvas, .ed-root canvas').count();
  log('Local photo → 开始调色 opens the editor', editorReady >= 1, `canvas=${editorReady}`);
  await pageC.locator('.ed-top .icon-btn').first().click();
  await pageC.waitForSelector('.ed-root', { state: 'detached', timeout: 8000 }).catch(() => {});
  await pageC.waitForTimeout(800);

  // 本地照片 → 边框
  await pageC.locator('.tabbar .tab-item', { hasText: '边框' }).click();
  await pageC.waitForSelector('.frame-screen', { timeout: 10000 });
  await pageC.waitForTimeout(2200);
  const localTile = pageC.locator('.fr-source[title*="portrait-window-light"]');
  log('Local photo is available in Frame Studio source strip', (await localTile.count()) === 1);
  await localTile.click();
  await pageC.waitForTimeout(1400);
  const localInFrame = await pageC.locator('.fr-source-wrap .fr-sec-meta').innerText();
  log('Selecting local photo in Frame Studio', localInFrame.includes('portrait-window-light') && localInFrame.includes('本地导入'), localInFrame.replace(/\n/g, ' '));
  const [dlC] = await Promise.all([
    pageC.waitForEvent('download', { timeout: 30000 }),
    pageC.locator('.fr-head-export').click(),
  ]);
  const localPath = 'scripts/downloads/' + dlC.suggestedFilename();
  await dlC.saveAs(localPath);
  const localMeta = await sharp(localPath).metadata();
  log('Local photo → framed JPEG exported at 2000px', localMeta.format === 'jpeg' && Math.max(localMeta.width, localMeta.height) === 2000 && statSync(localPath).size > 50000, `${dlC.suggestedFilename()} ${localMeta.width}×${localMeta.height}, ${statSync(localPath).size} bytes`);
  log('No horizontal overflow at 390px', (await pageC.evaluate(() => document.documentElement.scrollWidth)) === 390, 'docW=390');
  await ctxC.close();

  /* ============================================================
     D. 桌面 Showcase 仍可交互
     ============================================================ */
  const ctxD = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const pageD = await ctxD.newPage();
  watch(pageD);
  await pageD.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await pageD.waitForTimeout(1600);
  const live = await pageD.locator('.cover-live').innerText();
  log('Desktop Showcase shows v0.4.1 and new entries', live.includes('v0.4.1') && (await pageD.locator('.hm-card').count()) === 2, live);
  await ctxD.close();
} catch (e) {
  log('FATAL: unexpected error', false, e instanceof Error ? e.message.split('\n')[0] : String(e));
  errors.push('FATAL: ' + (e instanceof Error ? e.stack : String(e)));
}

const errOk = errors.length === 0;
log('No console / page errors across flows', errOk, JSON.stringify(errors.slice(0, 4)));
await browser.close();
console.log('\n=== SUMMARY ===');
console.log(JSON.stringify(results, null, 2));
if (results.some((r) => !r.ok)) process.exitCode = 2;
