/* End-to-end test of the v0.3.0 debug APK on the Android 16 emulator.
   Drives the WebView through raw CDP (works even though Playwright's
   connectOverCDP rejects WebView browser targets) and uses adb for native
   verification (gallery files, back key, share sheet, relaunch). */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { ADB, adb, connectAndroid, sleep } from './android-cdp.mjs';

const OUT = 'docs/screenshots/android';
mkdirSync(OUT, { recursive: true });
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

/* ---------- 6. Frame Studio: template, params edit, native album export ---------- */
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
}

/* ---------- 7. Settings sheet + hardware back ---------- */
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

/* ---------- 8. Console errors ---------- */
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
