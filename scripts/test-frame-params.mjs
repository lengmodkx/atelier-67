/**
 * Issue #4 / R4 · 边框参数摘要、来源判定、渲染器与导出验收
 * 运行：先 `npm run dev`（5173），再 `node scripts/test-frame-params.mjs`
 *
 * 覆盖：
 *  1. Placement & initial-viewport visibility at 375×834 & 390×844 + 8 ordered fields.
 *  2. All provenance kinds, hints, PhotoSheet consistency, orphaned/cyclic edits.
 *  3. Real EXIF capture (ImageCapture.takePhoto mocked with real EXIF+GPS JPEG)
 *     -> 给这张直出加边框 -> 手机直拍 EXIF + real fields in summary & canvas.
 *  4. Video-frame fallback (App 拍摄记录) & album fallback (手机相册)
 *     -> 未记录 placeholders, no fake zeros.
 *  5. Local EXIF import -> 本地原片 EXIF + edit provenance independent of blob hydration.
 *  6. 补全参数/编辑参数 scroll & focus, edit updates summary/badges/preview/export,
 *     reset restores, rapid source switch never leaks metadata.
 *  7. All 6 templates paint metadata (fillText/measureText bounds), export 2000px JPEG/PNG,
 *     long names, missing camera, invalid zero tokens, valid zero-containing values,
 *     toggles, showMeta: false.
 *  8. Privacy: source fixture has EXIF+GPS; exported JPEG & PNG have ZERO EXIF/GPS.
 *  9. Zero horizontal overflow at 375×834 & 390×844, zero console/page errors.
 */
import { chromium } from 'playwright-core';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import exifr from 'exifr';
import sharp from 'sharp';

const BASE = process.env.ATOR_BASE ?? 'http://127.0.0.1:5173/';
const tmpDir = mkdtempSync(join(tmpdir(), 'a67-r4-'));
mkdirSync('scripts/downloads', { recursive: true });

const results = [];
const errors = [];
const log = (step, ok, detail = '') => {
  results.push({ step, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${step}${detail ? ' — ' + detail : ''}`);
};
const watch = (page, label) => {
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[${label}] ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`[${label}] PAGEERROR: ${e.message}`));
};
const mobile = (width = 390, height = 844) => ({
  viewport: { width, height },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  acceptDownloads: true,
});

/* ---------- EXIF JPEG builder (includes GPS so stripping can be verified) ---------- */
function buildExifJpeg(baseJpeg) {
  const entries0 = [];
  const entriesExif = [];
  const entriesGps = [];
  const dataParts = [];
  const rat = (n, d) => {
    const b = Buffer.alloc(8);
    b.writeUInt32LE(n, 0);
    b.writeUInt32LE(d, 4);
    return b;
  };
  const addAscii = (arr, tag, str) => {
    const bytes = Buffer.from(str + '\0', 'utf8');
    arr.push({ tag, type: 2, count: bytes.length, valueBuilder: bytes });
  };
  const addShort = (arr, tag, value) => {
    const b = Buffer.alloc(2);
    b.writeUInt16LE(value, 0);
    arr.push({ tag, type: 3, count: 1, valueBuilder: b });
  };
  const addLong = (arr, tag, value) => {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(value, 0);
    arr.push({ tag, type: 4, count: 1, valueBuilder: b });
  };
  const addRational = (arr, tag, n, d) => {
    arr.push({ tag, type: 5, count: 1, valueBuilder: rat(n, d) });
  };
  const addRationals = (arr, tag, pairs) => {
    arr.push({
      tag,
      type: 5,
      count: pairs.length,
      valueBuilder: Buffer.concat(pairs.map(([n, d]) => rat(n, d))),
    });
  };

  addAscii(entries0, 0x010f, 'Xiaomi');
  addAscii(entries0, 0x0110, 'Xiaomi 2407FRK8EC');
  addShort(entries0, 0x0112, 1);
  addLong(entries0, 0x8769, 0);
  addLong(entries0, 0x8825, 0);

  addRational(entriesExif, 0x829a, 1, 125);
  addRational(entriesExif, 0x829d, 18, 10);
  addShort(entriesExif, 0x8827, 400);
  addAscii(entriesExif, 0x9003, '2026:12:28 10:20:30');
  addRational(entriesExif, 0x920a, 584, 100);
  addShort(entriesExif, 0xa405, 23);
  addAscii(entriesExif, 0xa434, 'Xiaomi Lens');

  entriesGps.push({ tag: 0x0000, type: 1, count: 4, valueBuilder: Buffer.from([2, 3, 0, 0]) });
  addAscii(entriesGps, 0x0001, 'N');
  addRationals(entriesGps, 0x0002, [
    [31, 1],
    [12, 1],
    [3456, 100],
  ]);
  addAscii(entriesGps, 0x0003, 'E');
  addRationals(entriesGps, 0x0004, [
    [121, 1],
    [28, 1],
    [1234, 100],
  ]);

  const ifdSize = (arr) => 2 + arr.length * 12 + 4;
  for (const arr of [entries0, entriesExif, entriesGps]) arr.sort((a, b) => a.tag - b.tag);
  const ifd0Off = 8;
  const exifOff = ifd0Off + ifdSize(entries0);
  const gpsOff = exifOff + ifdSize(entriesExif);
  const dataOff = gpsOff + ifdSize(entriesGps);
  for (const e of entries0) {
    if (e.tag === 0x8769) {
      e.valueBuilder = (() => {
        const b = Buffer.alloc(4);
        b.writeUInt32LE(exifOff, 0);
        return b;
      })();
    }
    if (e.tag === 0x8825) {
      e.valueBuilder = (() => {
        const b = Buffer.alloc(4);
        b.writeUInt32LE(gpsOff, 0);
        return b;
      })();
    }
  }

  const typeSize = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8 };
  let cursor = dataOff;
  const buildIfd = (arr) => {
    const parts = [];
    const count = Buffer.alloc(2);
    count.writeUInt16LE(arr.length, 0);
    parts.push(count);
    for (const e of arr) {
      const total = e.count * typeSize[e.type];
      const head = Buffer.alloc(12);
      head.writeUInt16LE(e.tag, 0);
      head.writeUInt16LE(e.type, 2);
      head.writeUInt32LE(e.count, 4);
      if (total <= 4) {
        e.valueBuilder.copy(head, 8, 0, Math.min(e.valueBuilder.length, 4));
      } else {
        head.writeUInt32LE(cursor, 8);
        dataParts.push({ offset: cursor, bytes: e.valueBuilder });
        cursor += e.valueBuilder.length;
        if (cursor % 2) {
          cursor += 1;
          dataParts.push({ offset: cursor - 1, bytes: Buffer.from([0]) });
        }
      }
      parts.push(head);
    }
    const next = Buffer.alloc(4);
    next.writeUInt32LE(0, 0);
    parts.push(next);
    return Buffer.concat(parts);
  };
  const ifd0Buf = buildIfd(entries0);
  const exifBuf = buildIfd(entriesExif);
  const gpsBuf = buildIfd(entriesGps);
  const dataBuf = Buffer.alloc(cursor - dataOff);
  for (const p of dataParts) p.bytes.copy(dataBuf, p.offset - dataOff);
  const long8 = Buffer.alloc(4);
  long8.writeUInt32LE(8, 0);
  const tiff = Buffer.concat([Buffer.from('II'), Buffer.from([42, 0]), long8, ifd0Buf, exifBuf, gpsBuf, dataBuf]);
  const len = Buffer.alloc(2);
  len.writeUInt16BE(tiff.length + 8, 0);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), len, Buffer.from('Exif\0\0', 'binary'), tiff]);
  return Buffer.concat([baseJpeg.subarray(0, 2), app1, baseJpeg.subarray(2)]);
}

/* ---------- shared page helpers ---------- */
function installRecorder() {
  window.__fillCalls = [];
  const proto = CanvasRenderingContext2D.prototype;
  if (proto.__a67FillRec) return;
  const orig = proto.fillText;
  proto.fillText = function (text, x, y, ...rest) {
    try {
      window.__fillCalls.push({
        text: String(text),
        x: Number(x),
        y: Number(y),
        cw: this.canvas?.width || 0,
        ch: this.canvas?.height || 0,
        cls: String(this.canvas?.className || ''),
      });
    } catch {
      /* noop */
    }
    return orig.call(this, text, x, y, ...rest);
  };
  proto.__a67FillRec = true;
}

function installFocusSpy() {
  window.__focusCalls = [];
  const orig = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (opts) {
    try {
      window.__focusCalls.push({
        label: this.getAttribute?.('aria-label') || '',
        preventScroll: Boolean(opts && opts.preventScroll),
      });
    } catch {
      /* noop */
    }
    return orig.call(this, opts);
  };
}

async function openApp(page) {
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForSelector('.tabbar .tab-item', { timeout: 20000 });
  await page.waitForTimeout(3200);
}

async function openFrame(page) {
  await page.locator('.tabbar .tab-item', { hasText: '边框' }).click();
  await page.waitForSelector('.frame-screen', { timeout: 12000 });
  await page.waitForSelector('.fr-param-summary', { timeout: 12000 });
  await page.waitForTimeout(500);
}

async function waitCanvasReady(page) {
  await page.waitForFunction(
    () => {
      const c = document.querySelector('.fr-canvas');
      return Boolean(c && c.classList.contains('is-ready') && c.width > 0);
    },
    null,
    { timeout: 15000 },
  );
  await page.waitForTimeout(500);
}

async function summaryState(page) {
  return page.evaluate(() => {
    const summary = document.querySelector('.fr-param-summary');
    const items = [...(summary?.querySelectorAll('.fr-param-item') ?? [])].map((el) => ({
      field: el.getAttribute('data-field') ?? '',
      label: el.querySelector('.fr-param-label')?.textContent?.trim() ?? '',
      value: el.querySelector('.fr-param-value')?.textContent?.trim() ?? '',
    }));
    const badge = summary?.querySelector('.fr-source-badge');
    const cardBadge = document.querySelector('.fr-camera-params .fr-source-badge');
    const scroller = document.querySelector('.screen-scroll');
    const summaryRect = summary?.getBoundingClientRect();
    return {
      text: summary?.innerText ?? '',
      items,
      badge: badge?.textContent?.trim() ?? '',
      badgeClass: badge?.className ?? '',
      cardBadge: cardBadge?.textContent?.trim() ?? '',
      cardBadgeClass: cardBadge?.className ?? '',
      hint: document.querySelector('.fr-camera-params .fr-group-hint')?.textContent?.trim() ?? '',
      captureSettings: summary?.querySelector('.fr-capture-settings')?.textContent?.trim() ?? '',
      button: summary?.querySelector('.fr-param-edit-btn')?.textContent?.trim() ?? '',
      scrollTop: scroller?.scrollTop ?? 0,
      rect: summaryRect
        ? { top: summaryRect.top, bottom: summaryRect.bottom, left: summaryRect.left, right: summaryRect.right }
        : null,
      activeLabel: document.activeElement?.getAttribute?.('aria-label') ?? '',
    };
  });
}

async function canvasHash(page) {
  await page.waitForTimeout(700);
  const url = await page.evaluate(() => document.querySelector('.fr-canvas')?.toDataURL('image/png') ?? '');
  return createHash('sha1').update(url).digest('hex').slice(0, 12);
}

async function exportDownload(page, triggerLocator, outPath) {
  const [dl] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    triggerLocator.click(),
  ]);
  await dl.saveAs(outPath);
  return outPath;
}

/* ---------- fixtures ---------- */
const baseJpeg = await sharp({
  create: { width: 1200, height: 900, channels: 3, background: { r: 196, g: 150, b: 112 } },
})
  .jpeg({ quality: 88 })
  .toBuffer();
const exifJpeg = buildExifJpeg(baseJpeg);
const exifFixturePath = join(tmpDir, 'exif-fixture.jpg');
const noExifFixturePath = join(tmpDir, 'no-exif-fixture.jpg');
writeFileSync(exifFixturePath, exifJpeg);
writeFileSync(noExifFixturePath, baseJpeg);

const fixtureProbe = await exifr.parse(exifJpeg, { gps: true, translateValues: false, reviveValues: true });
const fixtureSharp = await sharp(exifJpeg).metadata();
log(
  'Source fixture contains real EXIF + GPS',
  Boolean(fixtureSharp.exif) && fixtureProbe?.Make === 'Xiaomi' && fixtureProbe?.latitude != null,
  JSON.stringify({ make: fixtureProbe?.Make, lat: fixtureProbe?.latitude, exif: Boolean(fixtureSharp.exif) }),
);

let browser;
try {
  browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: [
      '--force-color-profile=srgb',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  });

  /* ============================================================
     1 + 2 + 7. Layout, provenance classification, renderer audit
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    const page = await ctx.newPage();
    watch(page, 'layout-provenance');
    await openApp(page);
    await openFrame(page);
    await waitCanvasReady(page);

    const initial = await summaryState(page);
    const structure = await page.evaluate(() => {
      const summary = document.querySelector('.fr-param-summary');
      const prev = summary?.previousElementSibling;
      const next = summary?.nextElementSibling;
      const scroller = document.querySelector('.screen-scroll');
      return {
        prevClass: prev?.className ?? '',
        nextClass: next?.className ?? '',
        docW: document.documentElement.scrollWidth,
        vw: window.innerWidth,
        scrollW: scroller?.scrollWidth ?? 0,
        clientW: scroller?.clientWidth ?? 0,
      };
    });
    log(
      'Summary follows .fr-source-wrap and precedes .fr-stage-wrap',
      structure.prevClass.includes('fr-source-wrap') && structure.nextClass.includes('fr-stage-wrap'),
      `${structure.prevClass} / ${structure.nextClass}`,
    );
    const expectedOrder = ['camera', 'lens', 'focal', 'aperture', 'shutter', 'iso', 'date', 'location'];
    const expectedLabels = ['相机', '镜头', '焦距', '光圈', '快门', 'ISO', '日期', '地点'];
    log(
      'Summary renders 8 ordered fields with data-field + labels',
      initial.items.length === 8 &&
        initial.items.every((it, i) => it.field === expectedOrder[i] && it.label === expectedLabels[i]),
      initial.items.map((i) => `${i.field}:${i.label}`).join(' '),
    );
    log(
      'Initial demo source shows 演示样片参数 with sample fields and missing-free values',
      initial.badge === '演示样片参数' &&
        initial.cardBadge === '演示样片参数' &&
        initial.badgeClass.includes('is-demo') &&
        initial.cardBadgeClass.includes('is-demo') &&
        initial.items[0].value === 'Sony α6700' &&
        initial.items[1].value === 'FE 50mm F1.4 GM' &&
        initial.items[6].value === '2026.12.23' &&
        initial.items[7].value === '大理 · 洱海' &&
        !initial.text.includes('未记录'),
      JSON.stringify({ badge: initial.badge, card: initial.cardBadge, values: initial.items.map((i) => i.value) }),
    );

    for (const vp of [
      { width: 375, height: 834 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(250);
      await page.evaluate(() => document.querySelector('.screen-scroll')?.scrollTo({ top: 0 }));
      await page.waitForTimeout(150);
      const m = await page.evaluate(() => {
        const summary = document.querySelector('.fr-param-summary');
        const r = summary?.getBoundingClientRect();
        return {
          docW: document.documentElement.scrollWidth,
          vw: window.innerWidth,
          top: r?.top ?? -1,
          bottom: r?.bottom ?? 9999,
          innerH: window.innerHeight,
        };
      });
      log(
        `Summary visible in initial viewport + zero horizontal overflow at ${vp.width}x${vp.height}`,
        m.docW === vp.width && m.top >= 0 && m.bottom <= m.innerH + 1,
        JSON.stringify(m),
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);

    // Provenance classifier unit coverage
    const provenanceChecks = await page.evaluate(async () => {
      const M = await import('/src/data/library.ts');
      const checks = [];
      const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail });
      const meta = {
        camera: 'ILCE-6700',
        lens: 'FE 50mm F1.4 GM',
        focal: '50mm',
        aperture: 'f/1.8',
        shutter: '1/1000s',
        iso: 100,
        date: '2026-12-23T17:12:00+08:00',
        location: '大理 · 洱海',
      };
      const photo = (id, source, extra = {}) => ({
        id,
        kind: 'photo',
        source,
        fileName: `${id}.jpg`,
        title: id,
        addedAt: 1,
        width: 100,
        height: 100,
        meta,
        ...extra,
      });
      const edit = (id, sourceRef, extra = {}) => ({
        id,
        kind: 'edit',
        sourceRef,
        edit: { label: 'look', grain: 0, vignette: 0, intensity: 1, adjustments: {}, ...(extra.edit ?? {}) },
        fileName: `${id}.jpg`,
        title: id,
        addedAt: 1,
        width: 100,
        height: 100,
        meta: extra.meta,
      });

      const demoPhoto = photo('p-demo', 'camera', { sampleId: 's02' });
      const cameraPhoto = photo('p-camera', 'camera');
      const localPhoto = photo('p-local', 'local', { blobKey: undefined, previewKey: undefined });
      const legacyCapture = photo('p-capture', 'capture', {
        meta: { ...meta, camera: '手机相机', lens: '内置摄像头', focal: '', aperture: '', shutter: '', iso: 0, location: '', metaSource: undefined },
      });
      const fallbackCapture = photo('p-capture-fb', 'capture', {
        meta: { ...meta, camera: '手机相机', lens: '内置摄像头', focal: '', aperture: '', shutter: '', iso: 0, location: '', metaSource: 'capture-fallback' },
      });
      const albumCapture = photo('p-capture-album', 'capture', {
        meta: { ...meta, camera: '手机相册', lens: '来自相册', focal: '', aperture: '', shutter: '', iso: 0, location: '', metaSource: 'album-fallback' },
      });
      const legacyAlbum = photo('p-capture-album2', 'capture', {
        meta: { ...meta, camera: '手机相册', lens: '来自相册', focal: '', aperture: '', shutter: '', iso: 0, location: '' },
      });
      const exifCapture = photo('p-capture-exif', 'capture', {
        meta: { ...meta, camera: 'Xiaomi 2407FRK8EC', lens: 'Xiaomi Lens', metaSource: 'device-exif' },
      });
      const library = [
        demoPhoto,
        cameraPhoto,
        localPhoto,
        legacyCapture,
        fallbackCapture,
        albumCapture,
        legacyAlbum,
        exifCapture,
      ];
      const call = (args) => M.describePhotoMetaSource({ library, ...args });

      const expectKind = (label, desc, kind, badge, note) =>
        check(
          label,
          desc.kind === kind && desc.frameBadge === badge && desc.photoSheetNote === note && Boolean(desc.frameHint),
          JSON.stringify(desc),
        );

      expectKind('demo via sample item', call({ item: demoPhoto }), 'demo', '演示样片参数', '演示拍摄参数');
      expectKind('demo via explicit isDemo', call({ isDemo: true, item: cameraPhoto }), 'demo', '演示样片参数', '演示拍摄参数');
      expectKind('demo via sampleId arg', call({ sampleId: 's02' }), 'demo', '演示样片参数', '演示拍摄参数');
      expectKind(
        'demo via edit sourceRef sample',
        call({ item: edit('e-demo-ref', { kind: 'sample', sampleId: 's02' }) }),
        'demo',
        '演示样片参数',
        '演示拍摄参数',
      );
      expectKind(
        'camera photo',
        call({ item: cameraPhoto }),
        'camera',
        '原片 EXIF',
        '读取自原文件',
      );
      expectKind(
        'edit of camera photo',
        call({ item: edit('e-camera', { kind: 'library', itemId: 'p-camera' }), library }),
        'camera',
        '原片 EXIF',
        '读取自原文件',
      );
      expectKind(
        'local photo without hydrated blob key',
        call({ item: localPhoto }),
        'local',
        '本地原片 EXIF',
        '读取自原文件',
      );
      expectKind(
        'edit of local photo independent of blob hydration',
        call({ item: edit('e-local', { kind: 'library', itemId: 'p-local' }), library }),
        'local',
        '本地原片 EXIF',
        '读取自原文件',
      );
      expectKind(
        'legacy capture without metaSource',
        call({ item: legacyCapture }),
        'capture-fallback',
        'App 拍摄记录',
        '手机直拍记录',
      );
      expectKind(
        'capture-fallback',
        call({ item: fallbackCapture }),
        'capture-fallback',
        'App 拍摄记录',
        '手机直拍记录',
      );
      expectKind(
        'edit of capture-fallback',
        call({ item: edit('e-fallback', { kind: 'library', itemId: 'p-capture-fb' }), library }),
        'capture-fallback',
        'App 拍摄记录',
        '手机直拍记录',
      );
      expectKind(
        'album-fallback',
        call({ item: albumCapture }),
        'album-fallback',
        '手机相册',
        '相册直出记录',
      );
      expectKind(
        'legacy album capture via camera label',
        call({ item: legacyAlbum }),
        'album-fallback',
        '手机相册',
        '相册直出记录',
      );
      expectKind(
        'device-exif capture',
        call({ item: exifCapture }),
        'device-exif',
        '手机直拍 EXIF',
        '手机直拍 EXIF',
      );
      expectKind(
        'edit of device-exif capture',
        call({ item: edit('e-exif', { kind: 'library', itemId: 'p-capture-exif' }), library }),
        'device-exif',
        '手机直拍 EXIF',
        '手机直拍 EXIF',
      );

      const orphanExif = edit('orphan-exif', { kind: 'library', itemId: 'missing-1' }, {
        meta: { ...meta, metaSource: 'device-exif' },
      });
      const orphanAlbum = edit('orphan-album', { kind: 'library', itemId: 'missing-2' }, {
        meta: { ...meta, camera: '手机相册', metaSource: 'album-fallback' },
      });
      const orphanDirectAlbum = edit('orphan-direct-album', { kind: 'library', itemId: 'missing-3' }, {
        edit: { direct: true },
        meta: { ...meta, camera: '手机相册', lens: '来自相册', focal: '', aperture: '', shutter: '', iso: 0 },
      });
      const orphanDirectFallback = edit('orphan-direct-fb', { kind: 'library', itemId: 'missing-4' }, {
        edit: { direct: true },
        meta: { ...meta, camera: '手机相机', lens: '内置摄像头', focal: '', aperture: '', shutter: '', iso: 0 },
      });
      const orphanDirectEvidence = edit('orphan-direct-evidence', { kind: 'library', itemId: 'missing-5' }, {
        edit: { direct: true },
        meta: { ...meta, camera: 'Some Camera', focal: '50mm', iso: 200 },
      });
      const orphanNonDirect = edit('orphan-nondirect', { kind: 'library', itemId: 'missing-6' }, {
        meta: { ...meta, camera: 'Sony' },
      });
      const cycleA = edit('cycle-a', { kind: 'library', itemId: 'cycle-b' }, {
        edit: { direct: true },
        meta: { ...meta, camera: '手机相机', lens: '内置摄像头', focal: '', aperture: '', shutter: '', iso: 0 },
      });
      const cycleB = edit('cycle-b', { kind: 'library', itemId: 'cycle-a' }, { meta });
      const selfCycle = edit('self-cycle', { kind: 'library', itemId: 'self-cycle' }, { meta });
      const chainLibrary = [...library, orphanExif, orphanAlbum, cycleA, cycleB, selfCycle];
      const call2 = (args) => M.describePhotoMetaSource({ library: chainLibrary, ...args });

      expectKind('orphan edit metaSource device-exif', call2({ item: orphanExif }), 'device-exif', '手机直拍 EXIF', '手机直拍 EXIF');
      expectKind('orphan edit metaSource album-fallback', call2({ item: orphanAlbum }), 'album-fallback', '手机相册', '相册直出记录');
      expectKind(
        'orphan direct edit camera 手机相册',
        call2({ item: orphanDirectAlbum }),
        'album-fallback',
        '手机相册',
        '相册直出记录',
      );
      expectKind(
        'orphan direct edit without EXIF evidence',
        call2({ item: orphanDirectFallback }),
        'capture-fallback',
        'App 拍摄记录',
        '手机直拍记录',
      );
      expectKind(
        'orphan direct edit with EXIF evidence but no metaSource',
        call2({ item: orphanDirectEvidence }),
        'unknown',
        '来源未明',
        '来源未明',
      );
      expectKind('orphan non-direct edit', call2({ item: orphanNonDirect }), 'unknown', '来源未明', '来源未明');
      const cycleDesc = call2({ item: cycleA });
      expectKind(
        'cyclic edit chain terminates and classifies orphan',
        cycleDesc,
        'capture-fallback',
        'App 拍摄记录',
        '手机直拍记录',
      );
      const selfDesc = call2({ item: selfCycle });
      expectKind('self-referencing edit terminates as unknown', selfDesc, 'unknown', '来源未明', '来源未明');

      const editedDesc = M.describePhotoMetaSource({
        item: fallbackCapture,
        library,
        metaEdited: true,
      });
      check(
        'metaEdited keeps kind and changes badge + hint',
        editedDesc.kind === 'capture-fallback' &&
          editedDesc.frameBadge === '已手动修改' &&
          editedDesc.frameHint !== M.describePhotoMetaSource({ item: fallbackCapture, library }).frameHint &&
          editedDesc.photoSheetNote === '手机直拍记录',
        JSON.stringify(editedDesc),
      );
      const captureKinds = [
        call({ item: fallbackCapture }),
        call({ item: albumCapture }),
        call({ item: legacyCapture }),
        call({ item: legacyAlbum }),
      ];
      check(
        'capture-fallback / album-fallback never described as 原片 EXIF',
        captureKinds.every(
          (d) =>
            !d.frameBadge.includes('原片 EXIF') &&
            !d.frameHint.includes('原片 EXIF') &&
            !d.photoSheetNote.includes('原片 EXIF'),
        ),
        captureKinds.map((d) => `${d.kind}:${d.frameBadge}`).join(' / '),
      );
      return checks;
    });
    for (const c of provenanceChecks) log(c.name, c.ok, c.detail);

    // Renderer + shared field helper audit
    const rendererChecks = await page.evaluate(async () => {
      const F = await import('/src/engine/frame.ts');
      const D = await import('/src/data/frames.ts');
      const img = await F.loadFrameImage('/samples/portrait-window-light.jpg');
      await F.ensureFrameFonts();
      const proto = CanvasRenderingContext2D.prototype;
      const origFill = proto.fillText;
      const origMeasure = proto.measureText;
      let calls = [];
      let measureCalls = 0;
      proto.measureText = function (text) {
        measureCalls += 1;
        return origMeasure.call(this, text);
      };
      proto.fillText = function (text, x, y, maxWidth) {
        const str = String(text);
        const m = origMeasure.call(this, str);
        const t = this.getTransform();
        const fontPx = parseFloat((/(\d+(?:\.\d+)?)px/.exec(this.font) || [])[1] || '0');
        const align = this.textAlign;
        const baseline = this.textBaseline;
        let left = x;
        if (align === 'center') left = x - m.width / 2;
        else if (align === 'right' || align === 'end') left = x - m.width;
        let top = y;
        if (baseline === 'middle') top = y - fontPx / 2;
        else if (baseline !== 'top' && baseline !== 'hanging') top = y - fontPx;
        const pts = [
          new DOMPoint(left, top).matrixTransform(t),
          new DOMPoint(left + m.width, top).matrixTransform(t),
          new DOMPoint(left, top + fontPx).matrixTransform(t),
          new DOMPoint(left + m.width, top + fontPx).matrixTransform(t),
        ];
        calls.push({
          text: str,
          width: m.width,
          rawX: x,
          rawY: y,
          canvasW: this.canvas.width,
          canvasH: this.canvas.height,
          minX: Math.min(...pts.map((p) => p.x)),
          maxX: Math.max(...pts.map((p) => p.x)),
          minY: Math.min(...pts.map((p) => p.y)),
          maxY: Math.max(...pts.map((p) => p.y)),
        });
        return origFill.call(this, text, x, y, maxWidth);
      };
      const draw = (templateId, overrides, meta) => {
        const cfg = D.makeFrameConfig(templateId, overrides);
        const layout = F.computeFrameLayout(img.naturalWidth || 1200, img.naturalHeight || 800, cfg, 1080);
        const canvas = document.createElement('canvas');
        canvas.width = layout.W;
        canvas.height = layout.H;
        const ctx = canvas.getContext('2d');
        calls = [];
        const beforeMeasure = measureCalls;
        F.drawFrame(ctx, img, cfg, meta, cfg.caption || '测试标题', layout);
        return {
          calls: calls.slice(),
          measureCount: measureCalls - beforeMeasure,
          layout,
          cfg,
        };
      };
      const joined = (res) => res.calls.map((c) => c.text).join(' | ');
      const bounded = (res) =>
        res.calls.length > 0 &&
        res.calls.every(
          (c) =>
            c.minX >= -1 &&
            c.maxX <= res.layout.W + 1 &&
            c.minY >= -1 &&
            c.maxY <= res.layout.H + 1,
        );
      const checks = [];
      const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail });

      // Shared field helper validity/formatting
      const zeros = {
        camera: 'Test Cam',
        lens: 'Test Lens',
        focal: '0mm',
        aperture: 'f/0.0',
        shutter: '0.0s',
        iso: 0,
        date: '',
        location: '',
      };
      const zerosMissing = [
        ['focal', 'focal', '0mm'],
        ['aperture', 'aperture', 'f/0.0'],
        ['shutter', 'shutter', '0.0s'],
        ['iso', 'iso', 0],
        ['focal', 'focal', '0'],
        ['aperture', 'aperture', 'f/0'],
        ['shutter', 'shutter', '0s'],
      ].every(([field, key, val]) => {
        const meta = field === 'iso' ? { ...zeros, iso: val } : { ...zeros, [field]: val };
        return !F.resolveFrameMetaField(meta, key).present;
      });
      const dashMissing = ['', '—', '-', '  '].every(
        (v) => !F.resolveFrameMetaField({ ...zeros, focal: v, aperture: v, shutter: v, lens: v }, 'focal').present &&
          !F.resolveFrameMetaField({ ...zeros, lens: v }, 'lens').present,
      );
      const invalidIso = [0, -1, NaN, Infinity].every(
        (v) => !F.resolveFrameMetaField({ ...zeros, iso: v }, 'iso').present,
      );
      const validZeroContaining =
        F.resolveFrameMetaField({ ...zeros, focal: '50mm' }, 'focal').present &&
        F.resolveFrameMetaField({ ...zeros, aperture: 'f/1.0' }, 'aperture').present &&
        F.resolveFrameMetaField({ ...zeros, shutter: '1/1000s' }, 'shutter').present &&
        F.resolveFrameMetaField({ ...zeros, iso: 100 }, 'iso').present;
      check(
        'Shared field helper: trims, rejects empty/dash/zero tokens, accepts zero-containing valid values',
        zerosMissing && dashMissing && invalidIso && validZeroContaining,
        JSON.stringify({
          trimmed: F.resolveFrameMetaField({ ...zeros, camera: '  Test Cam  ' }, 'camera'),
          zerosMissing,
          dashMissing,
          invalidIso,
          validZeroContaining,
        }),
      );
      const fieldsAll = {
        camera: true,
        lens: true,
        focal: true,
        aperture: true,
        shutter: true,
        iso: true,
        date: true,
        location: true,
      };
      const fullMeta = {
        camera: 'Sony α7R V',
        lens: 'FE 50mm F1.4 GM',
        focal: '35mm',
        aperture: 'f/1.8',
        shutter: '1/250s',
        iso: 400,
        date: '2026-12-28T10:20:30+08:00',
        location: '大理 · 洱海',
      };
      const line = F.frameMetaLine(fullMeta, fieldsAll, true);
      const lineHidden = F.frameMetaLine(fullMeta, fieldsAll, false);
      const lineDisabled = F.frameMetaLine(fullMeta, { ...fieldsAll, camera: false, iso: false }, true);
      const lineZeros = F.frameMetaLine(zeros, fieldsAll, true);
      check(
        'frameMetaLine honors showMeta & metaFields and filters zero tokens',
        line.includes('Sony α7R V') &&
          line.includes('FE 50mm F1.4 GM') &&
          line.includes('35mm') &&
          line.includes('f/1.8') &&
          line.includes('1/250s') &&
          line.includes('ISO 400') &&
          line.includes('2026.12.28') &&
          line.includes('大理 · 洱海') &&
          lineHidden === '' &&
          !lineDisabled.includes('Sony α7R V') &&
          !lineDisabled.includes('ISO') &&
          lineDisabled.includes('35mm') &&
          lineZeros.includes('Test Cam') &&
          !/0mm|f\/0|0\.0s|ISO 0/.test(lineZeros),
        JSON.stringify({ line, lineHidden, lineDisabled, lineZeros }),
      );

      // All 6 templates paint available metadata at default settings
      for (const tpl of D.FRAME_TEMPLATES) {
        const res = draw(tpl.id, { caption: '测试标题', author: 'Atelier 67' }, fullMeta);
        const text = joined(res);
        const expected = ['Sony α7R V', 'FE 50mm F1.4 GM', '35mm', 'f/1.8', '1/250s', '400', '2026.12.28'];
        const missing = expected.filter((tok) => !text.includes(tok));
        check(
          `${tpl.id}: default settings paint available metadata within bounds`,
          missing.length === 0 && res.measureCount > 0 && bounded(res),
          `missing=${missing.join(',')} calls=${res.calls.length} layout=${res.layout.W}x${res.layout.H}`,
        );
      }

      // Spec plate grid cell bounds + enabled date/location with missing camera/lens
      {
        const res = draw('spec-plate', { caption: '测试标题', author: 'Atelier 67' }, fullMeta);
        const layout = res.layout;
        const reserve = layout.W * 0.0245 * 2.9;
        const contentW = layout.photoW - reserve;
        const colW = contentW / 4;
        const specValues = ['35mm', 'f/1.8', '1/250s', '400'];
        const cellChecks = specValues.map((val, i) => {
          const call = res.calls.find((c) => c.text === val);
          if (!call) return false;
          const cx = layout.photoX + i * colW;
          return call.minX >= cx - 1 && call.maxX <= cx + colW + 1;
        });
        check(
          'spec-plate grid values stay inside their four cell bounds',
          cellChecks.every(Boolean) && bounded(res),
          JSON.stringify({ cellChecks, contentW, colW }),
        );

        const noCamMeta = {
          camera: '',
          lens: '',
          focal: '',
          aperture: '',
          shutter: '',
          iso: 0,
          date: '2026-12-28T10:20:30+08:00',
          location: '大理 · 洱海',
        };
        const gridNoCam = draw(
          'spec-plate',
          { caption: '测试标题', author: 'Atelier 67', metaFields: fieldsAll },
          noCamMeta,
        );
        const gridText = joined(gridNoCam);
        check(
          'spec-plate grid renders enabled date + location when camera/lens are missing',
          gridText.includes('2026.12.28') && gridText.includes('大理 · 洱海') && bounded(gridNoCam) &&
            !/0mm|f\/0|0\.0s|ISO 0/.test(gridText),
          gridText.slice(0, 180),
        );
        const lineNoCam = draw(
          'spec-plate',
          { caption: '测试标题', author: 'Atelier 67', metaFields: fieldsAll, metaLayout: 'line' },
          noCamMeta,
        );
        const lineText = joined(lineNoCam);
        check(
          'spec-plate line layout renders enabled date + location when camera/lens are missing',
          lineText.includes('2026.12.28') && lineText.includes('大理 · 洱海') && bounded(lineNoCam),
          lineText.slice(0, 180),
        );
      }

      // Invalid zero tokens never painted
      {
        const allOk = D.FRAME_TEMPLATES.every((tpl) => {
          const res = draw(
            tpl.id,
            { caption: '测试标题', author: 'Atelier 67', metaFields: fieldsAll },
            zeros,
          );
          const text = joined(res);
          return (
            !text.includes('0mm') &&
            !text.includes('f/0') &&
            !text.includes('0.0s') &&
            !text.includes('ISO 0') &&
            text.includes('Test Cam') &&
            bounded(res)
          );
        });
        check('Invalid zero/dash tokens are not painted by any template', allOk, '6 templates checked');
      }

      // Valid values containing zero are painted
      {
        const validZero = {
          camera: 'Sony α7R V',
          lens: 'FE 50mm F1.4 GM',
          focal: '50mm',
          aperture: 'f/1.0',
          shutter: '1/1000s',
          iso: 100,
          date: '',
          location: '',
        };
        const allOk = D.FRAME_TEMPLATES.every((tpl) => {
          const res = draw(tpl.id, { caption: '测试标题', author: 'Atelier 67' }, validZero);
          const text = joined(res);
          return (
            text.includes('f/1.0') &&
            text.includes('1/1000s') &&
            text.includes('50mm') &&
            text.includes('100') &&
            bounded(res)
          );
        });
        check('Valid zero-containing values (50mm, f/1.0, 1/1000s, ISO 100) are painted', allOk);
      }

      // Toggles: showMeta false + metaFields subset
      {
        const toggleMeta = {
          camera: 'UniqueCamXYZ',
          lens: 'UniqueLensXYZ',
          focal: '77mm',
          aperture: 'f/9.0',
          shutter: '1/77s',
          iso: 777,
          date: '2026-12-28T10:20:30+08:00',
          location: 'UniquePlaceXYZ',
        };
        const forbidden = [
          'UniqueCamXYZ',
          'UniqueLensXYZ',
          '77mm',
          'f/9.0',
          '1/77s',
          '777',
          '2026.12.28',
          'UniquePlaceXYZ',
        ];
        let hideOk = true;
        let subsetOk = true;
        for (const tpl of D.FRAME_TEMPLATES) {
          const hidden = draw(
            tpl.id,
            { caption: '测试标题', author: 'Atelier 67', showMeta: false, metaFields: fieldsAll },
            toggleMeta,
          );
          const hiddenText = joined(hidden);
          if (forbidden.some((tok) => hiddenText.includes(tok)) || !bounded(hidden)) hideOk = false;
          const subsetFields = {
            camera: false,
            lens: false,
            focal: true,
            aperture: false,
            shutter: false,
            iso: false,
            date: false,
            location: true,
          };
          const subset = draw(
            tpl.id,
            { caption: '测试标题', author: 'Atelier 67', showMeta: true, metaFields: subsetFields },
            toggleMeta,
          );
          const subsetText = joined(subset);
          if (
            !subsetText.includes('77mm') ||
            !subsetText.includes('UniquePlaceXYZ') ||
            subsetText.includes('UniqueCamXYZ') ||
            subsetText.includes('UniqueLensXYZ') ||
            subsetText.includes('f/9.0') ||
            subsetText.includes('1/77s') ||
            subsetText.includes('2026.12.28') ||
            !bounded(subset)
          ) {
            subsetOk = false;
          }
        }
        check('showMeta:false paints no metadata in any template', hideOk);
        check('metaFields toggles paint only enabled fields in any template', subsetOk);
      }

      // Long names + extreme margin/bottom bounds in all templates
      {
        const longMeta = {
          camera: 'Sony Alpha 7R V Mirrorless Camera Extra Long Name 1234567890',
          lens: 'FE 24-70mm F2.8 GM II Ultra Wide Angle Zoom Lens 9876543210',
          focal: '24mm',
          aperture: 'f/2.8',
          shutter: '1/8000s',
          iso: 12800,
          date: '2026-12-28T10:20:30+08:00',
          location: 'Some Extremely Long Location Name That Must Not Overflow The Frame 1234567890',
        };
        const configs = [
          { margin: 3, bottom: 12, metaFields: fieldsAll },
          { margin: 14, bottom: 36, metaFields: fieldsAll },
          { margin: 14, bottom: 12, metaFields: fieldsAll },
          { margin: 3, bottom: 36, metaFields: fieldsAll },
          { margin: 6.5, bottom: 24, metaFields: fieldsAll },
        ];
        const failures = [];
        for (const tpl of D.FRAME_TEMPLATES) {
          for (const cfgOverrides of configs) {
            const res = draw(
              tpl.id,
              { caption: '一个非常非常长的标题用于测试边框内文字换行与不溢出 1234567890', author: 'Very Long Author Name 1234567890', ...cfgOverrides },
              longMeta,
            );
            if (!bounded(res)) {
              const bad = res.calls.find(
                (c) =>
                  c.minX < -1 ||
                  c.maxX > res.layout.W + 1 ||
                  c.minY < -1 ||
                  c.maxY > res.layout.H + 1,
              );
              failures.push(`${tpl.id} ${JSON.stringify(cfgOverrides)} ${JSON.stringify(bad)} canvas=${res.layout.W}x${res.layout.H}`);
            }
          }
        }
        check(
          'Long names + extreme margin/bottom stay within canvas bounds in all 6 templates',
          failures.length === 0,
          failures.slice(0, 3).join(' || '),
        );
      }

      proto.fillText = origFill;
      proto.measureText = origMeasure;
      return checks;
    });
    for (const c of rendererChecks) log(c.name, c.ok, c.detail);

    await ctx.close();
  }

  /* ============================================================
     3. Real EXIF capture via mocked ImageCapture -> Frame Studio
     ============================================================ */
  {
    const b64 = exifJpeg.toString('base64');
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.grantPermissions(['camera'], { origin: new URL(BASE).origin });
    await ctx.addInitScript(installRecorder);
    await ctx.addInitScript(({ b64 }) => {
      const raw = atob(b64);
      const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
      class MockImageCapture {
        constructor(track) {
          this.track = track;
        }
        async getPhotoCapabilities() {
          return {
            fillLightMode: ['off', 'auto', 'flash'],
            imageWidth: { min: 100, max: 1600, step: 1 },
            imageHeight: { min: 100, max: 1600, step: 1 },
          };
        }
        async takePhoto() {
          return new Blob([bytes], { type: 'image/jpeg' });
        }
      }
      Object.defineProperty(window, 'ImageCapture', {
        value: MockImageCapture,
        configurable: true,
        writable: true,
      });
    }, { b64 });
    const page = await ctx.newPage();
    watch(page, 'exif-capture');
    await openApp(page);
    await page.locator('.hm-card-capture').click();
    await page.waitForSelector('.cap-root', { timeout: 10000 });
    await page.waitForFunction(
      () => {
        const v = document.querySelector('.cap-video');
        const s = document.querySelector('.cap-shutter');
        return v && v.readyState >= 2 && v.videoWidth > 0 && !v.paused && s && !s.disabled;
      },
      null,
      { timeout: 20000 },
    );
    await page.getByRole('button', { name: '直出外观：夜航' }).click();
    await page.waitForTimeout(300);
    const shutterDownload = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await shutterDownload;
    await page.evaluate(() => {
      window.__fillCalls = [];
    });
    const frameBtn = page.getByRole('button', { name: /给这张直出加边框/ });
    const hadFrameBtn = (await frameBtn.count()) === 1;
    await frameBtn.click();
    await page.waitForSelector('.frame-screen', { timeout: 12000 });
    await page.waitForSelector('.fr-param-summary', { timeout: 12000 });
    await page.waitForFunction(
      () => document.querySelector('.fr-param-summary .fr-source-badge')?.textContent?.trim() === '手机直拍 EXIF',
      null,
      { timeout: 10000 },
    );
    await waitCanvasReady(page);
    const state = await summaryState(page);
    const values = Object.fromEntries(state.items.map((i) => [i.field, i.value]));
    log(
      'Real EXIF capture → 给这张直出加边框 → 手机直拍 EXIF + real fields in summary',
      hadFrameBtn &&
        state.badge === '手机直拍 EXIF' &&
        state.cardBadge === '手机直拍 EXIF' &&
        values.camera === 'Xiaomi 2407FRK8EC' &&
        values.lens === 'Xiaomi Lens' &&
        values.focal === '5.84mm (等效 23mm)' &&
        values.aperture === 'f/1.8' &&
        values.shutter === '1/125s' &&
        values.iso === '400' &&
        values.date === '2026.12.28' &&
        values.location === '未记录',
      JSON.stringify({ badge: state.badge, values }),
    );
    const canvasText = await page.evaluate(() =>
      (window.__fillCalls || [])
        .filter((c) => c.cls.includes('fr-canvas'))
        .map((c) => c.text)
        .join(' | '),
    );
    log(
      'Real EXIF fields are painted on the Frame Studio preview canvas',
      canvasText.includes('Xiaomi 2407FRK8EC') &&
        canvasText.includes('Xiaomi Lens') &&
        canvasText.includes('5.84mm (等效 23mm)') &&
        canvasText.includes('f/1.8') &&
        canvasText.includes('1/125s') &&
        canvasText.includes('ISO 400') &&
        canvasText.includes('2026.12.28') &&
        !/ISO 0|f\/0|0\.0s|0mm/.test(canvasText),
      canvasText.slice(0, 260),
    );
    log(
      'App capture settings row is separate, muted, prefixed App 拍摄设置： and uses human shutter/format',
      state.captureSettings.startsWith('App 拍摄设置：') &&
        state.captureSettings.includes('画幅 4:3') &&
        state.captureSettings.includes('高画质') &&
        !state.captureSettings.includes('EXIF'),
      state.captureSettings,
    );

    // Edit preserves captureSettings + metaSource, reset restores badge/meta
    const beforeEditHint = state.hint;
    const beforeEditBadge = state.badge;
    await page.locator('input[aria-label="相机"]').fill('Xiaomi Edited New Name');
    await page.waitForTimeout(500);
    const editedState = await summaryState(page);
    const editedValues = Object.fromEntries(editedState.items.map((i) => [i.field, i.value]));
    log(
      'Manual edit updates summary immediately, preserves captureSettings + source truth in hint',
      editedValues.camera === 'Xiaomi Edited New Name' &&
        editedState.badge === '已手动修改' &&
        editedState.badgeClass.includes('is-edited') &&
        editedState.cardBadge === '已手动修改' &&
        editedState.cardBadgeClass.includes('is-edited') &&
        editedState.captureSettings === state.captureSettings &&
        editedState.hint.includes('已手动修改') &&
        editedState.hint.includes('原始来源：手机直拍 EXIF') &&
        editedState.hint !== beforeEditHint,
      JSON.stringify({ hint: editedState.hint, capture: editedState.captureSettings }),
    );
    await page.getByRole('button', { name: /恢复原片参数/ }).click();
    await page.waitForTimeout(500);
    const resetState = await summaryState(page);
    const resetValues = Object.fromEntries(resetState.items.map((i) => [i.field, i.value]));
    log(
      '恢复原片参数 restores original EXIF metadata and badge without writing back',
      resetValues.camera === 'Xiaomi 2407FRK8EC' &&
        resetState.badge === beforeEditBadge &&
        resetState.badgeClass.includes('is-demo') === false &&
        resetState.captureSettings === state.captureSettings,
      JSON.stringify({ badge: resetState.badge, camera: resetValues.camera }),
    );

    // PhotoSheet consistency with shared classifier + frame entry copy
    await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
    await page.waitForTimeout(800);
    await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
    await page.waitForTimeout(900);
    await page.locator('.lib-card', { hasText: '直出 · 夜航' }).click();
    await page.waitForTimeout(900);
    const sheet = await page.evaluate(() => ({
      metaNote: document.querySelector('.ps-meta-note')?.textContent?.trim() ?? '',
      demoNote: document.querySelector('.ps-demo-note')?.textContent?.trim() ?? '',
      entryB: document.querySelector('.ps-frame-entry .ps-fe-copy b')?.textContent?.trim() ?? '',
      entryEm: document.querySelector('.ps-frame-entry .ps-fe-copy em')?.textContent?.trim() ?? '',
    }));
    log(
      'PhotoSheet uses same classifier note and preserves frame-entry copy + 复框 phrase',
      sheet.metaNote === '手机直拍 EXIF' &&
        sheet.demoNote.includes('不读取 GPS') &&
        sheet.demoNote.includes('不编造') &&
        sheet.entryB === '给这张照片加边框' &&
        sheet.entryEm.includes('复框 · 只装框，不再调色') &&
        sheet.entryEm.includes('相机参数'),
      JSON.stringify(sheet),
    );
    await ctx.close();
  }

  /* ============================================================
     4a. Video-frame fallback -> App 拍摄记录, 未记录 placeholders
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.grantPermissions(['camera'], { origin: new URL(BASE).origin });
    await ctx.addInitScript(installRecorder);
    await ctx.addInitScript(() => {
      Object.defineProperty(window, 'ImageCapture', {
        value: undefined,
        configurable: true,
        writable: true,
      });
    });
    const page = await ctx.newPage();
    watch(page, 'video-fallback');
    await openApp(page);
    await page.locator('.hm-card-capture').click();
    await page.waitForSelector('.cap-root', { timeout: 10000 });
    await page.waitForFunction(
      () => {
        const v = document.querySelector('.cap-video');
        const s = document.querySelector('.cap-shutter');
        return v && v.readyState >= 2 && v.videoWidth > 0 && !v.paused && s && !s.disabled;
      },
      null,
      { timeout: 20000 },
    );
    await page.getByRole('button', { name: '原片直出' }).click();
    await page.waitForTimeout(200);
    const dl = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await dl;
    await page.evaluate(() => {
      window.__fillCalls = [];
    });
    await page.getByRole('button', { name: /给这张直出加边框/ }).click();
    await page.waitForSelector('.frame-screen', { timeout: 12000 });
    await page.waitForFunction(
      () => document.querySelector('.fr-param-summary .fr-source-badge')?.textContent?.trim() === 'App 拍摄记录',
      null,
      { timeout: 10000 },
    );
    await waitCanvasReady(page);
    const state = await summaryState(page);
    const values = Object.fromEntries(state.items.map((i) => [i.field, i.value]));
    const canvasText = await page.evaluate(() =>
      (window.__fillCalls || [])
        .filter((c) => c.cls.includes('fr-canvas'))
        .map((c) => c.text)
        .join(' | '),
    );
    log(
      'Video-frame fallback: App 拍摄记录 + 未记录 core placeholders, no fake zeros',
      state.badge === 'App 拍摄记录' &&
        values.camera === '手机相机' &&
        values.lens === '内置摄像头' &&
        ['focal', 'aperture', 'shutter', 'iso', 'location'].every((k) => values[k] === '未记录') &&
        values.date !== '未记录' &&
        state.captureSettings.startsWith('App 拍摄设置：') &&
        !/ISO 0|f\/0|0\.0s|0mm/.test(state.text) &&
        !/ISO 0|f\/0|0\.0s|0mm/.test(canvasText),
      JSON.stringify({ badge: state.badge, values }),
    );
    await ctx.close();
  }

  /* ============================================================
     4b. Album fallback -> 手机相册, 未记录 placeholders
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(installRecorder);
    await ctx.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        value: { getUserMedia: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) },
        configurable: true,
      });
      Object.defineProperty(window, 'ImageCapture', {
        value: undefined,
        configurable: true,
        writable: true,
      });
    });
    const page = await ctx.newPage();
    watch(page, 'album-fallback');
    await openApp(page);
    await page.locator('.hm-card-capture').click();
    await page.waitForSelector('.cap-error-card', { timeout: 12000 });
    await page.locator('input.cap-file[aria-label="从相册选一张"]').setInputFiles(exifFixturePath);
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      window.__fillCalls = [];
    });
    await page.getByRole('button', { name: /给这张直出加边框/ }).click();
    await page.waitForSelector('.frame-screen', { timeout: 12000 });
    await page.waitForFunction(
      () => document.querySelector('.fr-param-summary .fr-source-badge')?.textContent?.trim() === '手机相册',
      null,
      { timeout: 10000 },
    );
    await waitCanvasReady(page);
    const state = await summaryState(page);
    const values = Object.fromEntries(state.items.map((i) => [i.field, i.value]));
    const canvasText = await page.evaluate(() =>
      (window.__fillCalls || [])
        .filter((c) => c.cls.includes('fr-canvas'))
        .map((c) => c.text)
        .join(' | '),
    );
    log(
      'Album fallback: 手机相册 + 未记录 core placeholders, no EXIF fabrication or fake zeros',
      state.badge === '手机相册' &&
        values.camera === '手机相册' &&
        values.lens === '来自相册' &&
        ['focal', 'aperture', 'shutter', 'iso', 'location'].every((k) => values[k] === '未记录') &&
        values.date !== '未记录' &&
        !/ISO 0|f\/0|0\.0s|0mm/.test(state.text) &&
        !/ISO 0|f\/0|0\.0s|0mm/.test(canvasText) &&
        !/Xiaomi 2407FRK8EC|Xiaomi Lens/.test(state.text + canvasText),
      JSON.stringify({ badge: state.badge, values }),
    );
    await ctx.close();
  }

  /* ============================================================
     5 + 8. Local EXIF import, exports valid 2000px JPEG/PNG, privacy
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(installRecorder);
    const page = await ctx.newPage();
    watch(page, 'local-exif-export');
    await openApp(page);
    await openFrame(page);
    await page.locator('.fr-source-import').click();
    await page.locator('input[aria-label="选择手机照片导入边框工作室"]').setInputFiles(exifFixturePath);
    await page.waitForFunction(
      () => document.querySelector('.fr-param-summary .fr-source-badge')?.textContent?.trim() === '本地原片 EXIF',
      null,
      { timeout: 12000 },
    );
    await waitCanvasReady(page);
    const state = await summaryState(page);
    const values = Object.fromEntries(state.items.map((i) => [i.field, i.value]));
    log(
      'Local EXIF import: 本地原片 EXIF + parsed fields in summary, missing location as 未记录',
      state.badge === '本地原片 EXIF' &&
        state.cardBadge === '本地原片 EXIF' &&
        !state.badgeClass.includes('is-demo') &&
        values.camera === 'Xiaomi 2407FRK8EC' &&
        values.lens === 'Xiaomi Lens' &&
        values.focal === '6mm' &&
        values.aperture === 'f/1.8' &&
        values.shutter === '1/125s' &&
        values.iso === '400' &&
        values.date === '2026.12.28' &&
        values.location === '未记录',
      JSON.stringify({ badge: state.badge, values }),
    );
    await page.waitForFunction(
      () => !document.querySelector('.fr-head-export')?.disabled,
      null,
      { timeout: 12000 },
    );

    const jpgPath = await exportDownload(
      page,
      page.locator('.fr-head-export'),
      join(tmpDir, 'frame-export.jpg'),
    );
    await page.locator('.fr-format button', { hasText: 'PNG' }).click();
    await page.locator('.fr-export-btn').scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    const pngPath = await exportDownload(
      page,
      page.locator('.fr-export-btn'),
      join(tmpDir, 'frame-export.png'),
    );

    const jpgBuf = readFileSync(jpgPath);
    const pngBuf = readFileSync(pngPath);
    const jpgMeta = await sharp(jpgBuf).metadata();
    const pngMeta = await sharp(pngBuf).metadata();
    const jpgStats = await sharp(jpgBuf).stats();
    const pngStats = await sharp(pngBuf).stats();
    log(
      'Export valid 2000px JPEG & PNG (non-blank frames)',
      jpgMeta.format === 'jpeg' &&
        Math.max(jpgMeta.width, jpgMeta.height) === 2000 &&
        pngMeta.format === 'png' &&
        Math.max(pngMeta.width, pngMeta.height) === 2000 &&
        jpgStats.channels.some((c) => c.stdev > 10) &&
        pngStats.channels.some((c) => c.stdev > 10),
      JSON.stringify({
        jpg: { format: jpgMeta.format, w: jpgMeta.width, h: jpgMeta.height, size: jpgBuf.length },
        png: { format: pngMeta.format, w: pngMeta.width, h: pngMeta.height, size: pngBuf.length },
      }),
    );
    const jpgExif = await exifr
      .parse(jpgBuf, { gps: true, translateValues: false, reviveValues: true })
      .catch(() => null);
    const pngExif = await exifr
      .parse(pngBuf, { gps: true, translateValues: false, reviveValues: true })
      .catch(() => null);
    const jpgHasExifMarker = jpgBuf.includes(Buffer.from('Exif'));
    const pngHasExifChunk = pngBuf.includes(Buffer.from('eXIf'));
    log(
      'Exported JPEG & PNG contain ZERO EXIF/GPS while source fixture had EXIF+GPS',
      Boolean(fixtureSharp.exif) &&
        !jpgMeta.exif &&
        !pngMeta.exif &&
        !jpgHasExifMarker &&
        !pngHasExifChunk &&
        jpgExif?.latitude == null &&
        jpgExif?.GPSLatitude == null &&
        pngExif?.latitude == null &&
        pngExif?.GPSLatitude == null,
      JSON.stringify({
        sourceExif: Boolean(fixtureSharp.exif),
        jpgExif: Boolean(jpgMeta.exif),
        pngExif: Boolean(pngMeta.exif),
        jpgMarker: jpgHasExifMarker,
        pngChunk: pngHasExifChunk,
      }),
    );

    // Local PhotoSheet consistency + frame entry phrase
    await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
    await page.waitForTimeout(800);
    await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
    await page.waitForTimeout(900);
    await page.locator('.lib-card', { hasText: 'exif-fixture' }).first().click();
    await page.waitForTimeout(900);
    const sheet = await page.evaluate(() => ({
      metaNote: document.querySelector('.ps-meta-note')?.textContent?.trim() ?? '',
      demoNote: document.querySelector('.ps-demo-note')?.textContent?.trim() ?? '',
      entryEm: document.querySelector('.ps-frame-entry .ps-fe-copy em')?.textContent?.trim() ?? '',
    }));
    log(
      'Local PhotoSheet keeps 读取自原文件 + EXIF 由本机读取 + 复框 phrase',
      sheet.metaNote === '读取自原文件' &&
        sheet.demoNote.includes('EXIF 由本机读取') &&
        sheet.entryEm.includes('复框 · 只装框，不再调色'),
      JSON.stringify(sheet),
    );
    await ctx.close();
  }

  /* ============================================================
     6. Scroll/focus, edit, reset, rapid source switch isolation
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(installRecorder);
    await ctx.addInitScript(installFocusSpy);
    const page = await ctx.newPage();
    watch(page, 'interaction');
    await openApp(page);
    await openFrame(page);
    await page.locator('.fr-source-import').click();
    await page.locator('input[aria-label="选择手机照片导入边框工作室"]').setInputFiles(noExifFixturePath);
    await page.waitForFunction(
      () =>
        document.querySelector('.fr-param-summary .fr-source-badge')?.textContent?.trim() === '本地原片 EXIF' &&
        document.querySelector('.fr-source-wrap .fr-sec-meta')?.textContent?.includes('no-exif-fixture'),
      null,
      { timeout: 12000 },
    );
    await waitCanvasReady(page);
    const state = await summaryState(page);
    const values = Object.fromEntries(state.items.map((i) => [i.field, i.value]));
    log(
      'Missing core fields show 未记录 + 补全参数 prompt',
      ['focal', 'aperture', 'shutter', 'iso'].every((k) => values[k] === '未记录') &&
        state.button === '补全参数' &&
        state.text.includes('部分参数未记录，可点击补全') &&
        !/ISO 0|f\/0|0\.0s|0mm/.test(state.text),
      JSON.stringify({ button: state.button, values }),
    );

    await page.evaluate(() => {
      document.querySelector('.screen-scroll')?.scrollTo({ top: 0 });
      window.__focusCalls = [];
    });
    await page.waitForTimeout(150);
    await page.locator('.fr-param-edit-btn').click();
    await page.waitForFunction(
      () => {
        const top = document.querySelector('.fr-camera-params')?.getBoundingClientRect().top ?? 9999;
        return top < window.innerHeight * 0.5;
      },
      null,
      { timeout: 4000 },
    );
    const focusAfterMissing = await page.evaluate(() => ({
      active: document.activeElement?.getAttribute?.('aria-label') ?? '',
      calls: window.__focusCalls || [],
      scrollTop: document.querySelector('.screen-scroll')?.scrollTop ?? 0,
      targetTop: document.querySelector('.fr-camera-params')?.getBoundingClientRect().top ?? 9999,
    }));
    log(
      '补全参数 scrolls .screen-scroll to .fr-camera-params and focuses first missing core input (焦距) with preventScroll',
      focusAfterMissing.scrollTop > 20 &&
        focusAfterMissing.active === '焦距' &&
        focusAfterMissing.calls.some((c) => c.label === '焦距' && c.preventScroll === true) &&
        focusAfterMissing.targetTop < 844,
      JSON.stringify(focusAfterMissing),
    );

    const baselineCanvas = await canvasHash(page);
    await page.locator('input[aria-label="相机"]').fill('LEAK-TEST-CAMERA');
    await page.locator('input[aria-label="镜头"]').fill('LEAK-LENS');
    await page.locator('input[aria-label="焦距"]').fill('50mm');
    await page.locator('input[aria-label="光圈"]').fill('f/1.0');
    await page.locator('input[aria-label="快门"]').fill('1/1000s');
    await page.locator('input[aria-label="ISO"]').fill('100');
    await page.waitForTimeout(700);
    const edited = await summaryState(page);
    const editedValues = Object.fromEntries(edited.items.map((i) => [i.field, i.value]));
    const editedCanvas = await canvasHash(page);
    log(
      'Manual edits update summary, badges, prompt and preview immediately',
      editedValues.camera === 'LEAK-TEST-CAMERA' &&
        editedValues.lens === 'LEAK-LENS' &&
        editedValues.focal === '50mm' &&
        editedValues.aperture === 'f/1.0' &&
        editedValues.shutter === '1/1000s' &&
        editedValues.iso === '100' &&
        edited.badge === '已手动修改' &&
        edited.cardBadge === '已手动修改' &&
        edited.badgeClass.includes('is-edited') &&
        edited.cardBadgeClass.includes('is-edited') &&
        edited.button === '编辑参数' &&
        !edited.text.includes('部分参数未记录，可点击补全') &&
        editedCanvas !== baselineCanvas,
      JSON.stringify({ values: editedValues, button: edited.button, before: baselineCanvas, after: editedCanvas }),
    );

    await page.evaluate(() => {
      window.__fillCalls = [];
    });
    await page.waitForFunction(
      () => !document.querySelector('.fr-head-export')?.disabled,
      null,
      { timeout: 12000 },
    );
    const editedExportPath = await exportDownload(
      page,
      page.locator('.fr-head-export'),
      join(tmpDir, 'edited-export.jpg'),
    );
    const exportCallText = await page.evaluate(() =>
      (window.__fillCalls || [])
        .filter((c) => Math.max(c.cw, c.ch) === 2000)
        .map((c) => c.text)
        .join(' | '),
    );
    const editedExportMeta = await sharp(editedExportPath).metadata();
    log(
      'Immediate export uses edited metadata (2000px JPEG)',
      Math.max(editedExportMeta.width, editedExportMeta.height) === 2000 &&
        exportCallText.includes('LEAK-TEST-CAMERA') &&
        exportCallText.includes('LEAK-LENS') &&
        exportCallText.includes('f/1.0') &&
        exportCallText.includes('1/1000s') &&
        exportCallText.includes('ISO 100'),
      exportCallText.slice(0, 220),
    );

    await page.getByRole('button', { name: /恢复原片参数/ }).click();
    await page.waitForTimeout(700);
    const reset = await summaryState(page);
    const resetValues = Object.fromEntries(reset.items.map((i) => [i.field, i.value]));
    const resetCanvas = await canvasHash(page);
    const storedCamera = await page.evaluate(() => {
      const raw = localStorage.getItem('atelier67-app-v1');
      const lib = raw ? JSON.parse(raw)?.state?.library ?? [] : [];
      const local = lib.find((i) => i.kind === 'photo' && i.source === 'local');
      return local?.meta?.camera ?? '';
    });
    log(
      '恢复原片参数 restores metadata/badge but does not write back to library',
      resetValues.camera === '本地照片' &&
        resetValues.lens === '未记录镜头' &&
        ['focal', 'aperture', 'shutter', 'iso'].every((k) => resetValues[k] === '未记录') &&
        reset.badge === '本地原片 EXIF' &&
        !reset.badgeClass.includes('is-edited') &&
        !reset.cardBadgeClass.includes('is-edited') &&
        reset.button === '补全参数' &&
        resetCanvas === baselineCanvas &&
        storedCamera === '本地照片',
      JSON.stringify({ badge: reset.badge, camera: resetValues.camera, storedCamera, before: baselineCanvas, after: resetCanvas }),
    );

    // Edit A again, then switch to B and immediately read summary (synchronous derived fallback)
    await page.locator('input[aria-label="相机"]').fill('LEAK-TEST-CAMERA');
    await page.waitForTimeout(200);
    const rapid = await page.evaluate(async () => {
      const target = [...document.querySelectorAll('.fr-source')].find((b) =>
        (b.getAttribute('title') || '').includes('逆光里'),
      );
      if (!target) return { error: 'target source not found' };
      window.__fillCalls = [];
      target.click();
      await Promise.resolve();
      const immediate = document.querySelector('.fr-param-summary')?.innerText ?? '';
      const immediateInput = document.querySelector('input[aria-label="相机"]')?.value ?? '';
      await new Promise((resolve) => requestAnimationFrame(() => resolve()));
      const afterFrame = document.querySelector('.fr-param-summary')?.innerText ?? '';
      return { immediate, immediateInput, afterFrame };
    });
    log(
      'Rapid source switch never leaks previous edited metadata into summary or input',
      !rapid.error &&
        !rapid.immediate.includes('LEAK-TEST-CAMERA') &&
        !rapid.afterFrame.includes('LEAK-TEST-CAMERA') &&
        rapid.immediateInput === 'ILCE-6700' &&
        rapid.immediate.includes('Sony α6700') &&
        rapid.immediate.includes('演示样片参数'),
      JSON.stringify({ error: rapid.error, input: rapid.immediateInput, text: rapid.immediate.slice(0, 120) }),
    );
    await waitCanvasReady(page);
    const afterSwitchCanvasText = await page.evaluate(() =>
      (window.__fillCalls || [])
        .filter((c) => c.cls.includes('fr-canvas'))
        .map((c) => c.text)
        .join(' | '),
    );
    log(
      'Rapid source switch preview canvas does not carry previous metadata',
      !afterSwitchCanvasText.includes('LEAK-TEST-CAMERA') &&
        !afterSwitchCanvasText.includes('LEAK-LENS'),
      afterSwitchCanvasText.slice(0, 140),
    );

    // Switch back to A: previous edits were discarded, not resurrected
    await page.evaluate(() => {
      const target = [...document.querySelectorAll('.fr-source')].find((b) =>
        (b.getAttribute('title') || '').includes('no-exif-fixture'),
      );
      target?.click();
    });
    await page.waitForFunction(
      () => document.querySelector('.fr-param-summary .fr-source-badge')?.textContent?.trim() === '本地原片 EXIF',
      null,
      { timeout: 8000 },
    );
    await waitCanvasReady(page);
    const backState = await summaryState(page);
    const backValues = Object.fromEntries(backState.items.map((i) => [i.field, i.value]));
    log(
      'Switching away and back discards prior edits instead of resurrecting them',
      backValues.camera === '本地照片' &&
        backState.badge === '本地原片 EXIF' &&
        !backState.badgeClass.includes('is-edited'),
      JSON.stringify({ badge: backState.badge, camera: backValues.camera }),
    );

    // All-core-present action is 编辑参数 and focuses camera input; reduced-motion scroll is immediate
    await page.evaluate(() => {
      const target = [...document.querySelectorAll('.fr-source')].find((b) =>
        (b.getAttribute('title') || '').includes('逆光里'),
      );
      target?.click();
    });
    await page.waitForFunction(
      () => document.querySelector('.fr-param-edit-btn')?.textContent?.trim() === '编辑参数',
      null,
      { timeout: 8000 },
    );
    await page.evaluate(() => {
      document.querySelector('.screen-scroll')?.scrollTo({ top: 0 });
      window.__focusCalls = [];
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('.fr-param-edit-btn').click();
    const editFocus = await page.evaluate(() => ({
      active: document.activeElement?.getAttribute?.('aria-label') ?? '',
      calls: window.__focusCalls || [],
      scrollTop: document.querySelector('.screen-scroll')?.scrollTop ?? 0,
    }));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    log(
      '编辑参数 (all core present) focuses 相机 with preventScroll and respects reduced motion',
      editFocus.active === '相机' &&
        editFocus.calls.some((c) => c.label === '相机' && c.preventScroll === true) &&
        editFocus.scrollTop > 20,
      JSON.stringify(editFocus),
    );
    await ctx.close();
  }
} catch (e) {
  log('FATAL: unexpected error', false, e instanceof Error ? e.message.split('\n')[0] : String(e));
  errors.push(`FATAL: ${e instanceof Error ? e.stack : String(e)}`);
} finally {
  if (browser) await browser.close();
  try {
    rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    /* noop */
  }
}

const errOk = errors.length === 0;
log('No console / page errors across all flows', errOk, JSON.stringify(errors.slice(0, 6)));
console.log('\n=== SUMMARY ===');
console.log(JSON.stringify(results, null, 2));
if (results.some((r) => !r.ok)) process.exitCode = 2;
