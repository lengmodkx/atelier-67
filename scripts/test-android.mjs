/* End-to-end test of the v0.4.0 debug APK on the Android 16 emulator.
   Drives the WebView through raw CDP (works even though Playwright's
   connectOverCDP rejects WebView browser targets) and uses adb for native
   verification (gallery files, back key, share sheet, relaunch).
   v0.4 adds: direct camera (phone viewfinder → baked look → native album),
   direct work → Frame Studio, and local photo (Photo Picker) → 调色 / 边框. */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { ADB, adb, connectAndroid, sleep } from './android-cdp.mjs';

const OUT = 'docs/screenshots/android';
mkdirSync(OUT, { recursive: true });
mkdirSync('scripts/shots', { recursive: true });
const results = [];
const log = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${step}${detail ? ' — ' + detail : ''}`);
};
function nativeShot(name) {
  adb(['shell', 'screencap', '-p', '/sdcard/_a67_shot.png']);
  adb(['pull', '/sdcard/_a67_shot.png', `${OUT}/${name}.png`]);
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
function focusWindow() {
  return adb(['shell', 'sh', '-c', 'dumpsys window | grep -E "mCurrentFocus|mFocusedApp" | head -4']);
}
function dumpUiNodes() {
  adb(['shell', 'uiautomator', 'dump', '/sdcard/_a67_ui.xml']);
  const xml = adb(['shell', 'cat', '/sdcard/_a67_ui.xml']);
  return [...xml.matchAll(/<node[^>]*>/g)].map((m) => {
    const n = m[0];
    const attr = (k) => (n.match(new RegExp(`\\s${k}="([^"]*)"`)) || [])[1] ?? '';
    return { text: attr('text'), desc: attr('content-desc'), clickable: attr('clickable'), bounds: attr('bounds') };
  });
}
function tapBounds(bounds) {
  const m = bounds.match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/);
  if (!m) return null;
  const x = Math.round((+m[1] + +m[3]) / 2);
  const y = Math.round((+m[2] + +m[4]) / 2);
  adb(['shell', 'input', 'tap', String(x), String(y)]);
  return { x, y };
}
/** Real pointer click through CDP — required for gestures that open native
 *  choosers (a JS el.click() is not treated as user activation by WebView). */
async function realClick(page, selector) {
  const rect = await page.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    return { x: 0, y: 0 };
  })()`);
  if (!rect) return false;
  await sleep(600);
  const pt = await page.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
  })()`);
  if (!pt) return false;
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y });
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
  return true;
}

const cdp = await connectAndroid({ screenshotsDir: OUT });

/* ---------- 1. Home → Editor ---------- */
await cdp.clickByText('.tabbar .tab-item', '首页');
await cdp.waitFor(`document.querySelector('.home-cover')`, { label: 'home cover' });
await sleep(1200);
const homeInfo = await cdp.evaluate(`({ cover: !!document.querySelector('.home-cover-img')?.complete, ledger: !!document.querySelector('.device-ledger') })`);
log('Home renders in native WebView', Boolean(homeInfo.cover && homeInfo.ledger), JSON.stringify(homeInfo));
nativeShot('01-launch');
await cdp.clickByText('.tabbar .tab-item', '外观');
await sleep(2000);
await cdp.shot('02-color-native');
nativeShot('02-color-native');
await cdp.clickByText('.tabbar .tab-item', '首页');
await sleep(1200);

assert(await cdp.click('.home-cover-cta'), 'home CTA missing');
await cdp.waitFor(`document.querySelector('.ed-root')`, { label: 'editor open' });
await sleep(2600);
await cdp.shot('04-editor-cdp');
nativeShot('04-editor-native');
const lookName = await cdp.text('.ed-look-name');
log('Open editor from home cover', lookName === '金阳', `look=${lookName}`);

/* compare + adjust */
await cdp.clickByText('.ed-top-btn', '对比');
await sleep(900);
await cdp.shot('05-compare-cdp');
const compareOn = await cdp.evaluate(`!!document.querySelector('.ed-split-handle')`);
log('Compare mode renders split handle', compareOn);
await cdp.clickByText('.ed-top-btn', '对比');
await sleep(500);
await cdp.clickByText('.ed-tool', '微调');
await cdp.waitFor(`document.querySelector('.ed-adjust-sheet')`, { label: 'adjust sheet' });
await sleep(700);
await cdp.shot('06-adjust-cdp');
await cdp.clickByText('.sheet-footer .btn-cream', '完成');
await sleep(700);
log('Adjust sheet opens and closes', (await cdp.evaluate(`!!document.querySelector('.ed-adjust-sheet')`)) === false);

/* ---------- 2. Export to phone gallery ---------- */
await cdp.click('.ed-export-btn');
await cdp.waitFor(`document.querySelector('.ed-export-options')`, { label: 'export options' });
await sleep(700);
await cdp.shot('07-export-options-cdp');
assert(await cdp.clickByText('.sheet-footer .btn-accent', '导出 JPEG'), 'export button missing');
let exportState = '';
try {
  await cdp.waitFor(`document.querySelector('.ed-export-done') || document.querySelector('.ed-export-error')`, { timeout: 45000, label: 'export finish' });
  exportState = await cdp.evaluate(`document.querySelector('.ed-export-done') ? 'done' : 'error'`);
} catch (e) {
  exportState = 'timeout';
}
await sleep(900);
await cdp.shot('08-export-result-cdp');
nativeShot('08-export-result-native');
const doneInfo = await cdp.evaluate(`({
  title: document.querySelector('.ed-done-title')?.textContent?.trim() ?? null,
  sub: document.querySelector('.ed-done-sub')?.textContent?.trim() ?? null,
  file: document.querySelector('.ed-done-file')?.textContent?.trim() ?? null,
  err: document.querySelector('.ed-export-error')?.textContent?.trim()?.slice(0, 220) ?? null,
  shareBtn: document.querySelector('.sheet-footer .btn-accent')?.textContent?.trim() ?? null
})`);
const delivered = /相册|分享/.test(doneInfo.sub ?? '');
log('Export flow finished in native WebView', exportState === 'done', JSON.stringify(doneInfo));
log('Export reports native delivery (album or share sheet)', delivered, doneInfo.sub ?? '');

/* check gallery via adb: @capacitor-community/media writes into the app's
   external media album (Android/media/<pkg>/<album>) and registers it with MediaStore. */
await sleep(1200);
const albumFiles = adb(['shell', 'find', '/sdcard/Android/media/studio.atelier67.app', '-type', 'f']);
const exportedJpg = albumFiles.split(/\r?\n/).find((f) => /\.(jpe?g)$/i.test(f));
log('Exported JPEG exists in Atelier 67 album', Boolean(exportedJpg), albumFiles.replace(/\r?\n/g, ' | ').slice(0, 240));
let pulled = false;
if (exportedJpg) {
  const pulledPath = 'scripts/android-export.jpg';
  adb(['pull', exportedJpg, pulledPath]);
  const fs = await import('node:fs');
  pulled = fs.existsSync(pulledPath) && fs.statSync(pulledPath).size > 50_000;
  log('Exported JPEG pulls back from device', pulled, pulled ? `${fs.statSync(pulledPath).size} bytes` : 'missing');
}
const mediaRows = adb(['shell', 'content', 'query', '--uri', 'content://media/external/images/media', '--projection', '_display_name']);
log('Exported JPEG is indexed in MediaStore (visible to gallery)', /Atelier67/.test(mediaRows), mediaRows.replace(/\r?\n/g, ' | ').slice(0, 240));

/* ---------- 3. Share sheet (native) ---------- */
const errorsBeforeShare = cdp.consoleErrors.length;
log('No WebView console errors before share', errorsBeforeShare === 0 && cdp.exceptions.length === 0, JSON.stringify({ consoleErrors: cdp.consoleErrors.slice(0, 3), exceptions: cdp.exceptions.slice(0, 2) }));
if (exportState === 'done' && doneInfo.shareBtn) {
  await cdp.clickByText('.sheet-footer .btn-accent', '分享');
  await sleep(2200);
  nativeShot('09-share-sheet-native');
  const focus = adb(['shell', 'sh', '-c', 'dumpsys window | grep -E "mCurrentFocus|mFocusedApp" | head -3']);
  log('Share opens Android chooser / share sheet', /ResolverActivity|ChooserActivity|IntentResolver|TransientLauncher|studio\.atelier67/.test(focus) && !/studio\.atelier67\.app\/studio\.atelier67\.app\.MainActivity/.test(focus.replace(/\n/g, ' ')), focus.replace(/\n/g, ' | ').slice(0, 240));
  adb(['shell', 'input', 'keyevent', '4']);
  await sleep(1300);
  const afterCancel = await cdp.evaluate(`({
    errorToasts: document.querySelectorAll('.toast.error').length,
    doneVisible: !!document.querySelector('.ed-export-done'),
    delivery: document.querySelector('.ed-done-sub')?.textContent?.trim() ?? null
  })`);
  log('Share cancellation is handled gracefully', afterCancel.errorToasts === 0 && afterCancel.doneVisible, JSON.stringify(afterCancel));
}

/* ---------- 4. View in library ---------- */
if (exportState === 'done') {
  await cdp.clickByText('.ed-done-library-link', '在图库中查看');
  await sleep(1800);
  await cdp.shot('10-photo-sheet-cdp');
  const sheetTitle = await cdp.text('.sheet-head h2');
  log('Done → “在图库中查看” opens saved edit', Boolean(sheetTitle), `title=${sheetTitle}`);
  const closeBtns = await cdp.evaluate(`[...document.querySelectorAll('.sheet-close')].length`);
  if (closeBtns) await cdp.click('.sheet-close');
  await sleep(800);
  await cdp.clickByText('.tabbar .tab-item', '图库');
  await sleep(1600);
  await cdp.clickByText('.lib-tabs-wrap .segmented-item', '我的图库');
  await sleep(1400);
  const libCount = await cdp.evaluate(`document.querySelectorAll('.lib-card').length`);
  await cdp.shot('11-library-native-cdp');
  log('Saved edit appears in My Library', libCount >= 6, `cards=${libCount}`);
  await cdp.clickByText('.lib-tabs-wrap .segmented-item', '相机照片');
  await sleep(900);
  await cdp.shot('12-camera-roll-cdp');
  await cdp.click('.roll-tile:not(.is-imported)');
  await sleep(600);
  const selected = await cdp.evaluate(`document.querySelectorAll('.roll-tile.is-selected').length`);
  log('Camera roll selection works', selected === 1, `selected=${selected}`);
} else {
  log('View saved edit & library checks', false, 'skipped because export did not finish');
}

/* ---------- 5. Camera: Sony 全系 picker (no firmware) ---------- */
await cdp.clickByText('.tabbar .tab-item', '相机');
await sleep(1800);
await cdp.shot('13-camera-cdp');
const noFirmware = await cdp.evaluate(`!document.body.innerText.includes('固件中心')`);
log('No in-app firmware center in Camera screen', noFirmware);
await cdp.clickByText('.cam-hero-actions .btn', '更换相机');
await cdp.waitFor(`document.querySelector('.cp-sheet')`, { label: 'camera picker' });
await sleep(1100);
nativeShot('14-camera-picker-native');
await cdp.clickByText('.cp-camera', 'α7 V');
await sleep(1400);
const modelText = await cdp.evaluate(`document.querySelector('.cam-hero-model')?.textContent.replace(/\\s+/g, ' ').trim()`);
log('Sony 全系 picker switches camera (α7 V)', Boolean(modelText && modelText.includes('7 V')), `model=${modelText}`);
await cdp.shot('15-camera-a7v-cdp');
nativeShot('15-camera-a7v-native');
await sleep(500);

/* ---------- 6. Direct camera: phone viewfinder → bake 夜航 → native album ---------- */
// CAMERA is a runtime permission; the runner does `pm clear` first, so grant it
// explicitly. (The first-run permission dialog itself is a real-device check.)
adb(['shell', 'pm', 'grant', 'studio.atelier67.app', 'android.permission.CAMERA']);
const permDump = adb(['shell', 'dumpsys', 'package', 'studio.atelier67.app']);
log('CAMERA runtime permission is granted for direct capture', /android\.permission\.CAMERA: granted=true/.test(permDump));

let captureOk = false;
let captureInfo = null;
await cdp.click('.cam-mobile-card.is-dark');
await cdp.waitFor(`document.querySelector('.cap-root')`, { label: 'direct capture screen' });
await cdp.waitFor(
  `(() => { const v = document.querySelector('.cap-video'); const s = document.querySelector('.cap-shutter'); return v && v.videoWidth > 0 && v.readyState >= 2 && s && !s.disabled; })()`,
  { timeout: 30000, label: 'live viewfinder' },
);
const liveInfo = await cdp.evaluate(`(() => {
  const v = document.querySelector('.cap-video');
  return {
    w: v.videoWidth, h: v.videoHeight, ready: v.readyState,
    looks: document.querySelectorAll('.cap-looks .cap-look').length,
    pill: document.querySelector('.cap-live-meta')?.innerText?.replace(/\\n/g, ' ') ?? '',
  };
})()`);
log('Direct camera renders live phone-camera viewfinder (15 looks, honest label)', liveInfo.w > 0 && liveInfo.h > 0 && liveInfo.looks === 15 && /手机摄像头/.test(liveInfo.pill), JSON.stringify(liveInfo));
await cdp.evaluate(`document.querySelector('[aria-label="直出外观：夜航"]')?.click()`);
await sleep(900);
const previewInfo = await cdp.evaluate(`(() => {
  const root = document.querySelector('.cap-root');
  const c = document.querySelector('.cap-preview');
  return {
    mode: root?.getAttribute('data-preview-mode'),
    frames: Number(root?.getAttribute('data-preview-frames') || 0),
    size: root?.getAttribute('data-preview-size'),
    visible: c ? getComputedStyle(c).visibility === 'visible' : false,
    compareBtn: Boolean(document.querySelector('.cap-compare-btn')),
  };
})()`);
log('R2 live filter preview renders on canvas with compare control', (previewInfo.mode === 'webgl' || previewInfo.mode === 'cpu') && previewInfo.frames > 0 && previewInfo.visible && previewInfo.compareBtn, JSON.stringify(previewInfo));
await cdp.click('button[aria-label="拍摄参数"]');
await sleep(500);
const paramsSheetOk = await cdp.evaluate(`(() => {
  const s = document.querySelector('.cap-params-sheet');
  const groups = s ? s.querySelectorAll('.cap-param-group').length : 0;
  const txt = s?.innerText || '';
  const hasR5 = txt.includes('65:24') && txt.includes('黄金螺旋') && txt.includes('水平仪') && txt.includes('快门声音') && txt.includes('显影过渡') && txt.includes('快门触感');
  const closeBtn = s?.querySelector('button[aria-label="关闭"]');
  if (closeBtn) closeBtn.click();
  return { open: Boolean(s), groups, hasR5 };
})()`);
await sleep(400);
log('R3/R5 camera parameters sheet exposes hardware, 65:24, golden spiral & ritual controls', paramsSheetOk.open && paramsSheetOk.groups === 5 && paramsSheetOk.hasR5, JSON.stringify(paramsSheetOk));
const motionToggleOk = await cdp.evaluate(`(() => {
  const b = document.querySelector('button[aria-label="动态照片"]');
  if (!b) return { present: false };
  const initial = b.getAttribute('aria-pressed');
  b.click();
  const afterOn = b.getAttribute('aria-pressed');
  b.click();
  const afterOff = b.getAttribute('aria-pressed');
  return { present: true, initial, afterOn, afterOff };
})()`);
log('R1 motion photo toggle switches cleanly and defaults off', motionToggleOk.present && motionToggleOk.initial === 'false' && motionToggleOk.afterOn === 'true' && motionToggleOk.afterOff === 'false', JSON.stringify(motionToggleOk));
// CDP's captureScreenshot cannot see WebView's <video> SurfaceView (the live
// feed area comes out black), so the viewfinder evidence is a native screencap.
nativeShot('25-capture-live-native');
await cdp.shot('25-capture-live-cdp');
await cdp.click('.cap-shutter');
try {
  await cdp.waitFor(`document.querySelector('.cap-result') || document.querySelector('.cap-error-card')`, { timeout: 45000, label: 'direct result' });
  await sleep(1300);
  captureInfo = await cdp.evaluate(`(() => {
    const r = document.querySelector('.cap-result');
    if (!r) return { err: document.querySelector('.cap-error-card')?.innerText?.slice(0, 260) ?? 'no result' };
    const img = r.querySelector('.cap-result-img-wrap img');
    return {
      title: r.querySelector('.cap-result-info h2')?.textContent?.trim(),
      sub: r.querySelector('.cap-result-sub')?.textContent?.trim(),
      delivery: r.querySelector('.cap-result-delivery')?.textContent?.trim(),
      file: r.querySelector('.cap-result-kicker')?.textContent?.trim(),
      badge: r.querySelector('.cap-result-badge')?.textContent?.trim(),
      imgW: img?.naturalWidth ?? 0, imgH: img?.naturalHeight ?? 0,
    };
  })()`);
  captureOk = Boolean(captureInfo && captureInfo.title === '直出 · 夜航' && /已保存到相册/.test(captureInfo.delivery ?? ''));
  log('Shutter bakes 夜航 and reports native album delivery', captureOk && /手机摄像头/.test(captureInfo.sub ?? '') && /Atelier67_Direct_NightFlight_/.test(captureInfo.file ?? ''), JSON.stringify(captureInfo));
  await cdp.shot('26-capture-result-cdp');
  await sleep(1500);
  const directFiles = adb(['shell', 'find', '/sdcard/Android/media/studio.atelier67.app', '-type', 'f', '-name', 'Atelier67_Direct_NightFlight_*']);
  const directJpg = directFiles.split(/\r?\n/).find((f) => /\.jpe?g$/i.test(f));
  let directBytes = 0;
  let directDims = null;
  if (directJpg) {
    adb(['pull', directJpg, `${OUT}/27-capture-export-file.jpg`]);
    directBytes = statSync(`${OUT}/27-capture-export-file.jpg`).size;
    const sharp = (await import('sharp')).default;
    const m = await sharp(`${OUT}/27-capture-export-file.jpg`).metadata();
    directDims = { w: m.width, h: m.height, format: m.format };
  }
  log('Direct JPEG saved to native album and pulls back', Boolean(directJpg) && directBytes > 100_000 && directDims?.format === 'jpeg', `${directJpg ?? 'not found'} · ${directBytes} bytes · ${JSON.stringify(directDims)}`);
  const directRows = adb(['shell', 'content', 'query', '--uri', 'content://media/external/images/media', '--projection', '_display_name']);
  log('Direct JPEG is indexed in MediaStore', /Atelier67_Direct_NightFlight_/.test(directRows), directRows.split(/\r?\n/).filter((l) => /Atelier67_Direct/.test(l)).join(' | ').slice(0, 220));
} catch (e) {
  captureInfo = { err: e instanceof Error ? e.message : String(e) };
  log('Direct capture flow', false, JSON.stringify(captureInfo));
}
if (captureOk) {
  await cdp.click('.cap-cta-primary');
  await cdp.waitFor(`document.querySelector('.frame-screen')`, { label: 'direct → frame' });
  await cdp.waitFor(`document.querySelector('.fr-canvas.is-ready')`, { timeout: 20000, label: 'direct frame preview' });
  await sleep(1600);
  const directFrameMeta = await cdp.evaluate(`document.querySelector('.fr-source-wrap .fr-sec-meta')?.textContent?.trim() ?? null`);
  log('Direct work carries into Frame Studio', Boolean(directFrameMeta && /直出 · 夜航/.test(directFrameMeta) && /直出作品/.test(directFrameMeta)), directFrameMeta ?? '');
  const frSummary = await cdp.evaluate(`(() => {
    const s = document.querySelector('.fr-param-summary');
    return { present: Boolean(s), badge: s?.querySelector('.fr-source-badge')?.textContent?.trim() ?? '', count: s?.querySelectorAll('.fr-param-item').length ?? 0 };
  })()`);
  log('R4 Frame Studio displays parameter summary with honest provenance badge', frSummary.present && frSummary.count === 8 && /^(App 拍摄记录|手机直拍 EXIF)$/.test(frSummary.badge), JSON.stringify(frSummary));
} else {
  await cdp.evaluate(`document.querySelector('.cap-top-btn')?.click()`);
  await sleep(800);
}

/* ---------- 7. Frame Studio: template, params edit, native album export ---------- */
await cdp.clickByText('.tabbar .tab-item', '边框');
await cdp.waitFor(`document.querySelector('.fr-canvas.is-ready')`, { timeout: 20000, label: 'frame preview' });
await sleep(1200);
await cdp.shot('16-frame-cdp');
nativeShot('16-frame-native');
await cdp.clickByText('.fr-template', '参数铭牌');
await sleep(1200);
await cdp.evaluate(`(() => {
  const el = document.querySelector('input[aria-label="相机"]');
  if (!el) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(el, 'Sony α7R V');
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
})()`);
await sleep(900);
await cdp.click('.fr-head-export');
await cdp.waitFor(`document.querySelector('.toast')?.textContent?.includes('已保存到相册') || document.querySelector('.toast')?.textContent?.includes('已导出')`, { timeout: 30000, label: 'frame export' });
await sleep(1200);
await cdp.shot('17-frame-export-cdp');
nativeShot('17-frame-export-native');
const frameFiles = adb(['shell', 'find', '/sdcard/Android/media/studio.atelier67.app', '-type', 'f', '-name', '*参数铭牌*']);
const frameJpg = frameFiles.split(/\r?\n/).find((f) => /\.(jpe?g|png)$/i.test(f));
log('Frame export saved to native album', Boolean(frameJpg), frameFiles.replace(/\r?\n/g, ' | ').slice(0, 220));
if (frameJpg) {
  adb(['pull', frameJpg, 'scripts/android-frame-export.jpg']);
  const fs = await import('node:fs');
  const size = fs.existsSync('scripts/android-frame-export.jpg') ? fs.statSync('scripts/android-frame-export.jpg').size : 0;
  log('Frame export pulls back from device', size > 80_000, `${size} bytes`);
  log('Frame export uses the direct work as its source', captureOk && Boolean(frameJpg && /直出/.test(frameJpg)), frameJpg ?? '');
}

/* ---------- 8. Library: direct records + local photo → filter / border ---------- */
await cdp.clickByText('.tabbar .tab-item', '图库');
await sleep(1600);
await cdp.clickByText('.lib-tabs-wrap .segmented-item', '我的图库');
await sleep(1400);
const mineCards = await cdp.evaluate(`[...document.querySelectorAll('.lib-card')].map(e => e.innerText.replace(/\\n/g, ' / '))`);
log('My Library lists raw capture + direct edit', mineCards.some((c) => c.includes('手机直拍')) && mineCards.some((c) => c.includes('直出 · 夜航')), `cards=${mineCards.length}`);
if (captureOk) {
  await cdp.evaluate(`[...document.querySelectorAll('.lib-card')].find(e => e.innerText.includes('直出 · 夜航'))?.click()`);
  await cdp.waitFor(`document.querySelector('.photo-sheet')`, { label: 'direct photo sheet' });
  await sleep(1100);
  const directSheet = await cdp.evaluate(`({
    head: document.querySelector('.sheet-head')?.innerText?.replace(/\\n/g, ' / ') ?? '',
    edit: document.querySelector('.ps-edit-name')?.innerText?.replace(/\\n/g, ' / ') ?? '',
    pill: document.querySelector('.ps-edit-card .pill')?.innerText?.trim() ?? '',
    metaNote: document.querySelector('.ps-meta-note')?.innerText?.trim() ?? '',
    demoNote: document.querySelector('.ps-demo-note')?.innerText?.trim() ?? '',
  })`);
  log('PhotoSheet labels the direct work honestly', /直出作品 · 夜航/.test(directSheet.head) && /Atelier 67 直出/.test(directSheet.edit) && /直出烘焙 JPEG/.test(directSheet.pill) && directSheet.metaNote === '手机直拍记录' && /不编造/.test(directSheet.demoNote), JSON.stringify(directSheet));
  await cdp.click('.sheet-close');
  await sleep(900);
}

// Local photo → Photo Picker. Push a fresh JPEG to the device gallery so it is
// the newest (and therefore first) cell in the picker, then select it + Done.
// Unique name each run so MediaStore gives it a fresh date_added → newest cell.
const localName = `a67-e2e-local-${Date.now()}.jpg`;
copyFileSync('public/samples/portrait-window-light.jpg', `scripts/shots/${localName}`);
adb(['push', `scripts/shots/${localName}`, `/sdcard/Pictures/${localName}`]);
adb(['shell', 'touch', `/sdcard/Pictures/${localName}`]);
adb(['shell', 'content', 'call', '--uri', 'content://media', '--method', 'scan_file', '--arg', `/sdcard/Pictures/${localName}`]);
await sleep(1500);
await realClick(cdp, '.lib-head-actions .btn');
let pickerOpen = false;
let pickerFocus = '';
for (let i = 0; i < 24; i++) {
  const focus = focusWindow();
  if (/photopicker|PhotoPicker|DocumentsUI|PickVisualMedia/i.test(focus)) {
    pickerOpen = true;
    pickerFocus = focus;
    break;
  }
  await sleep(500);
}
if (pickerOpen) {
  await sleep(1500);
  let nodes = dumpUiNodes();
  const cell = nodes.find((n) => /Photo taken on/i.test(n.desc));
  if (cell) tapBounds(cell.bounds);
  await sleep(1400);
  nodes = dumpUiNodes();
  const done = nodes.find((n) => /^Done$/i.test(n.text) || /^Done$/i.test(n.desc));
  if (done) tapBounds(done.bounds);
  await sleep(3800);
}
log('Android Photo Picker opens from “从手机相册导入”', pickerOpen, pickerFocus.replace(/\r?\n/g, ' | ').slice(0, 160));
await cdp.waitFor(`[...document.querySelectorAll('.lib-card')].some(e => e.innerText.includes('本地导入'))`, { timeout: 20000, label: 'local import card' }).catch(() => {});
const localCards = await cdp.evaluate(`[...document.querySelectorAll('.lib-card')].map(e => e.innerText.replace(/\\n/g, ' / '))`);
const localCard = localCards.find((c) => c.includes('本地导入'));
log('Local photo imported into My Library', Boolean(localCard), localCard ?? `cards=${localCards.length}`);
log('Numeric Photo Picker name falls back to a dated title + export name', Boolean(localCard && /本地照片 · \d{2}\.\d{2}/.test(localCard) && /Atelier67_Local_/.test(localCard)), localCard ?? '');
if (localCard) {
  await cdp.evaluate(`[...document.querySelectorAll('.lib-card')].find(e => e.innerText.includes('本地导入'))?.click()`);
  await cdp.waitFor(`document.querySelector('.photo-sheet')`, { label: 'local photo sheet' });
  await sleep(1100);
  const localSheet = await cdp.evaluate(`({
    head: document.querySelector('.sheet-head')?.innerText?.replace(/\\n/g, ' / ') ?? '',
    frameEntry: !!document.querySelector('.ps-frame-entry'),
    editBtn: [...document.querySelectorAll('.sheet-footer .btn')].some(b => b.innerText.includes('开始调色')),
    note: document.querySelector('.ps-meta-note')?.innerText?.trim() ?? '',
  })`);
  log('Local photo sheet offers 开始调色 + 加边框', /本地导入 · 原片/.test(localSheet.head) && localSheet.frameEntry && localSheet.editBtn, JSON.stringify(localSheet));
  await cdp.shot('28-local-photosheet-cdp');
  await cdp.click('.ps-frame-entry');
  await cdp.waitFor(`document.querySelector('.frame-screen')`, { label: 'local → frame' });
  await cdp.waitFor(`document.querySelector('.fr-canvas.is-ready')`, { timeout: 20000, label: 'local frame preview' });
  await sleep(1700);
  const localFrameMeta = await cdp.evaluate(`document.querySelector('.fr-source-wrap .fr-sec-meta')?.textContent?.trim() ?? null`);
  log('Local photo carries into Frame Studio', Boolean(localFrameMeta && /本地导入/.test(localFrameMeta)), localFrameMeta ?? '');
}

/* ---------- 9. Settings sheet + hardware back ---------- */
await cdp.clickByText('.tabbar .tab-item', '相机');
await sleep(1400);
await cdp.evaluate(`document.querySelectorAll('.cam-head-actions .icon-btn')[1].click()`);
await cdp.waitFor(`document.querySelector('.settings-sheet')`, { label: 'settings sheet' });
await sleep(900);
await cdp.shot('18-settings-cdp');
await cdp.clickByText('.settings-row', '真机接入');
await cdp.waitFor(`document.querySelector('.guide-sheet, .sheet-head h2')`, { label: 'guide' });
await sleep(1200);
await cdp.shot('19-guide-cdp');
adb(['shell', 'input', 'keyevent', '4']);
await sleep(1000);
const guideClosed = await cdp.evaluate(`!document.querySelector('.guide-sheet') && !document.querySelector('.settings-sheet')`);
log('Hardware back closes guide sheet', guideClosed);

/* ---------- 10. Console errors ---------- */
// Capacitor's Android bridge logs every native plugin rejection to console.error even
// when JS catches it. The one expected entry here is the Share "Share canceled" rejection
// from pressing back on the system share sheet; everything else is unexpected.
const unexpectedErrors = cdp.consoleErrors.filter((e) => e !== 'Object');
log(
  'No unexpected WebView errors (share-cancel bridge log excluded)',
  unexpectedErrors.length === 0 && cdp.exceptions.length === 0,
  JSON.stringify({ unexpected: unexpectedErrors.slice(0, 4), bridgeLogs: cdp.consoleErrors.length, exceptions: cdp.exceptions.slice(0, 3) }),
);

await cdp.close();
console.log('\n=== SUMMARY ===');
console.log(JSON.stringify(results, null, 2));
if (results.some((r) => !r.ok)) process.exitCode = 2;
