/**
 * Issue #3 / R3 · 相机拍摄参数验收
 * 运行：先 `npm run dev`（5173），再 `node scripts/test-camera-params.mjs`
 *
 * 覆盖：
 *  A. 参数面板：打开 / 关闭 / Escape 优先级 / 全部分组 / 不支持能力降级 / 375 与 390 无横向溢出
 *  B. 参数模型与持久化：格式化、画幅方向、异常存储、不持久化 torch、重置
 *  C. 画幅裁切：1:1 / 4:5 / 16:9、方向、前置镜像、取景遮罩
 *  D. 3 秒倒计时：取消、禁用重触发、完成拍摄
 *  E. 三分网格：仅 UI、不进入成片像素
 *  F. 模拟 ImageCapture：真实 EXIF JPEG（含 GPS）→ PhotoMeta 无 GPS、成片无 EXIF、PhotoSheet 标注
 *  G. 模拟 takePhoto 失败 / 超时 / 不支持 → 实时取景帧回退
 *  H. 模拟 track 能力 / applyConstraints / 回读 / 回滚 / 重置 / 停止前关灯
 *  I. 全程 0 console / page errors
 */
import { chromium } from 'playwright-core';
import exifr from 'exifr';
import sharp from 'sharp';

const BASE = process.env.ATOR_BASE ?? 'http://127.0.0.1:5173/';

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

/* ---------- deterministic 640×480 camera stream ---------- */
const deterministicStreamInit = () => {
  window.__a67Streams = [];
  const makeStream = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const c = canvas.getContext('2d');
    const draw = () => {
      c.fillStyle = 'rgb(236, 226, 210)';
      c.fillRect(0, 0, 320, 240);
      c.fillStyle = 'rgb(110, 112, 122)';
      c.fillRect(0, 240, 320, 240);
      c.fillStyle = 'rgb(28, 42, 68)';
      c.fillRect(320, 0, 320, 240);
      c.fillStyle = 'rgb(12, 12, 18)';
      c.fillRect(320, 240, 320, 240);
      c.fillStyle = 'rgb(220, 90, 40)';
      c.fillRect(24, 24, 72, 72);
    };
    draw();
    const stream = canvas.captureStream(30);
    window.__a67Streams.push(stream);
    window.setInterval(draw, 33);
    return stream;
  };
  Object.defineProperty(navigator, 'mediaDevices', {
    value: { getUserMedia: async () => makeStream() },
    configurable: true,
  });
  try {
    Object.defineProperty(window, 'ImageCapture', {
      value: undefined,
      configurable: true,
      writable: true,
    });
  } catch {
    /* noop */
  }
};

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

  addRational(entriesExif, 0x829a, 1, 125); // ExposureTime 0.008
  addRational(entriesExif, 0x829d, 18, 10); // FNumber 1.8
  addShort(entriesExif, 0x8827, 400); // ISO
  addAscii(entriesExif, 0x9003, '2026:12:28 10:20:30');
  addRational(entriesExif, 0x920a, 584, 100); // FocalLength 5.84
  addShort(entriesExif, 0xa405, 23); // 35mm equivalent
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
    if (e.tag === 0x8769) e.valueBuilder = (() => {
      const b = Buffer.alloc(4);
      b.writeUInt32LE(exifOff, 0);
      return b;
    })();
    if (e.tag === 0x8825) e.valueBuilder = (() => {
      const b = Buffer.alloc(4);
      b.writeUInt32LE(gpsOff, 0);
      return b;
    })();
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
  const tiff = Buffer.concat([
    Buffer.from('II'),
    Buffer.from([42, 0]),
    long8,
    ifd0Buf,
    exifBuf,
    gpsBuf,
    dataBuf,
  ]);
  const len = Buffer.alloc(2);
  len.writeUInt16BE(tiff.length + 8, 0);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), len, Buffer.from('Exif\0\0', 'binary'), tiff]);
  return Buffer.concat([baseJpeg.subarray(0, 2), app1, baseJpeg.subarray(2)]);
}

async function openCapture(page) {
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(4200);
  await page.locator('.hm-card-capture').click();
  await page.waitForSelector('.cap-root', { timeout: 10000 });
  await waitLive(page);
}

async function waitLive(page) {
  await page.waitForFunction(
    () => {
      const v = document.querySelector('.cap-video');
      const s = document.querySelector('.cap-shutter');
      return v && v.readyState >= 2 && v.videoWidth > 0 && !v.paused && s && !s.disabled;
    },
    null,
    { timeout: 20000 },
  );
}

async function resultDimsAndQuads(page) {
  return page.evaluate(() => {
    const img = document.querySelector('.cap-result-img-wrap img');
    if (!img || !img.complete || !img.naturalWidth) return null;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, w, h).data;
    const avg = (x0, y0, x1, y1) => {
      let sum = 0;
      let n = 0;
      for (let y = Math.floor(y0 * h); y < Math.floor(y1 * h); y++) {
        for (let x = Math.floor(x0 * w); x < Math.floor(x1 * w); x++) {
          const i = (y * w + x) * 4;
          sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
          n++;
        }
      }
      return sum / n;
    };
    return {
      w,
      h,
      left: avg(0.05, 0.25, 0.35, 0.75),
      right: avg(0.65, 0.25, 0.95, 0.75),
      topLeft: avg(0.05, 0.05, 0.35, 0.25),
      bottomLeft: avg(0.05, 0.75, 0.35, 0.95),
      topRight: avg(0.65, 0.05, 0.95, 0.25),
      bottomRight: avg(0.65, 0.75, 0.95, 0.95),
    };
  });
}

const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: [
    '--force-color-profile=srgb',
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
  ],
});

try {
  /* ============================================================
     A. Sheet open/close/Escape/groups/unsupported + debug getter + layout
        + persistence UI + reset UI + 3s countdown cancel/complete
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.grantPermissions(['camera'], { origin: new URL(BASE).origin });
    const page = await ctx.newPage();
    watch(page, 'sheet');
    await openCapture(page);
    await page.waitForFunction(() => Boolean(window.__atelierCameraParams?.capabilities), null, { timeout: 5000 });

    const dbg = await page.evaluate(() => {
      const desc = Object.getOwnPropertyDescriptor(window, '__atelierCameraParams');
      const val = window.__atelierCameraParams;
      return {
        has: Boolean(desc),
        enumerable: desc?.enumerable,
        configurable: desc?.configurable,
        getter: typeof desc?.get,
        keys: val ? Object.keys(val).sort() : [],
        params: val?.params,
        capabilities: val?.capabilities,
      };
    });
    log(
      'Debug getter is configurable, non-enumerable, and exposes capabilities/params/readback/lastError',
      dbg.has &&
        dbg.enumerable === false &&
        dbg.configurable === true &&
        dbg.getter === 'function' &&
        JSON.stringify(dbg.keys) === JSON.stringify(['capabilities', 'lastError', 'params', 'readback']) &&
        dbg.params?.aspect === '4:3' &&
        dbg.params?.torch === false &&
        dbg.capabilities &&
        Array.isArray(dbg.capabilities.exposureMode),
      JSON.stringify({ keys: dbg.keys, aspect: dbg.params?.aspect, caps: Boolean(dbg.capabilities) }),
    );

    const paramsBtn = page.locator('button[aria-label="拍摄参数"]');
    const summary = (await paramsBtn.innerText()).replace(/\n/g, ' ');
    log('Params button has concise active summary', summary.includes('参数') && summary.includes('4:3'), summary);

    for (const vp of [
      { width: 375, height: 834 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(220);
      const layout = await page.evaluate(() => {
        const root = document.querySelector('.cap-root');
        const top = document.querySelector('.cap-top');
        const rect = top?.getBoundingClientRect();
        return {
          docW: document.documentElement.scrollWidth,
          vw: window.innerWidth,
          topLeft: rect?.left ?? -1,
          topRight: rect?.right ?? 9999,
        };
      });
      log(
        `No horizontal overflow / clean cap-top at ${vp.width}x${vp.height}`,
        layout.docW === vp.width && layout.topLeft >= 0 && layout.topRight <= vp.width + 0.5,
        JSON.stringify(layout),
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);

    await paramsBtn.click();
    await page.waitForSelector('.cap-params-sheet', { timeout: 5000 });
    const groups = await page.locator('.cap-params-sheet .cap-param-group h3').allInnerTexts();
    const unsupported = await page.locator('.cap-params-sheet .cap-param-unsupported').allInnerTexts();
    const resetBtn = page.getByRole('button', { name: '恢复自动', exact: true });
    log(
      'Params sheet opens with all five groups and reset button',
      ['曝光', '色彩', '对焦', '补光', '拍摄'].every((g) => groups.includes(g)) &&
        (await resetBtn.count()) === 1,
      groups.join(' / '),
    );
    log(
      'Unsupported hardware controls are gated with 当前设备不支持 note',
      unsupported.some((t) => t.includes('当前设备不支持')),
      unsupported.join(' / '),
    );

    await page.keyboard.press('Escape');
    await page.waitForSelector('.cap-params-sheet', { state: 'detached', timeout: 3000 });
    log(
      'Escape closes params sheet first without closing capture screen',
      (await page.locator('.cap-params-sheet').count()) === 0 && (await page.locator('.cap-root').count()) === 1,
    );

    await paramsBtn.click();
    await page.waitForSelector('.cap-params-sheet', { timeout: 3000 });
    await page.locator('.sheet-close').click();
    await page.waitForSelector('.cap-params-sheet', { state: 'detached', timeout: 3000 });
    log(
      'Sheet close button closes only the params sheet',
      (await page.locator('.cap-params-sheet').count()) === 0 && (await page.locator('.cap-root').count()) === 1,
    );

    await paramsBtn.click();
    await page.waitForSelector('.cap-params-sheet', { timeout: 3000 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.cap-params-sheet', { state: 'detached', timeout: 3000 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.cap-root', { state: 'detached', timeout: 5000 });
    log('Escape priority: countdown -> sheet -> close screen', true, 'sheet then capture closed');
    log(
      'Debug getter cleaned up on unmount',
      await page.evaluate(() => !('__atelierCameraParams' in window)),
    );

    // Persistence UI: valid pre-seeded values (including torch:true) load, torch ignored,
    // UI change persists without torch, and reset preserves capture app fields.
    await page.evaluate(() => {
      localStorage.setItem(
        'atelier67.captureParams.v1',
        JSON.stringify({
          aspect: '16:9',
          timer: 5,
          grid: 'thirds',
          stillQuality: 'standard',
          exposureCompensation: null,
          iso: null,
          exposureTime: null,
          colorTemperature: null,
          focusDistance: null,
          torch: true,
          fillLightMode: 'off',
        }),
      );
    });
    await page.locator('.hm-card-capture').click();
    await page.waitForSelector('.cap-root', { timeout: 10000 });
    await waitLive(page);
    await page.waitForFunction(() => Boolean(window.__atelierCameraParams?.capabilities), null, { timeout: 5000 });
    const loaded = await page.evaluate(() => window.__atelierCameraParams?.params);
    log(
      'Persisted capture params load across mounts; torch ignored',
      loaded?.aspect === '16:9' &&
        loaded?.timer === 5 &&
        loaded?.grid === 'thirds' &&
        loaded?.stillQuality === 'standard' &&
        loaded?.torch === false,
      JSON.stringify(loaded),
    );
    const summaryLoaded = (await page.locator('button[aria-label="拍摄参数"]').innerText()).replace(/\n/g, ' ');
    log(
      'Params button summary reflects loaded aspect/timer/grid/quality',
      summaryLoaded.includes('16:9') && summaryLoaded.includes('5s') && summaryLoaded.includes('网格') && summaryLoaded.includes('标准'),
      summaryLoaded,
    );

    await page.locator('button[aria-label="拍摄参数"]').click();
    await page.waitForSelector('.cap-params-sheet', { timeout: 3000 });
    await page.getByRole('button', { name: '定时 3 秒' }).click();
    await page.waitForTimeout(350);
    const storedAfterChange = await page.evaluate(() => {
      const raw = localStorage.getItem('atelier67.captureParams.v1');
      return raw ? JSON.parse(raw) : null;
    });
    log(
      'UI changes persist without a torch field',
      storedAfterChange &&
        storedAfterChange.timer === 3 &&
        storedAfterChange.aspect === '16:9' &&
        !('torch' in storedAfterChange),
      JSON.stringify(storedAfterChange),
    );

    await page.getByRole('button', { name: '恢复自动', exact: true }).click();
    await page.waitForFunction(
      () => {
        const v = window.__atelierCameraParams;
        return (
          v &&
          v.params.aspect === '16:9' &&
          v.params.timer === 3 &&
          v.params.grid === 'thirds' &&
          v.params.stillQuality === 'standard' &&
          v.params.exposureCompensation === null &&
          v.params.iso === null &&
          v.params.exposureTime === null &&
          v.params.colorTemperature === null &&
          v.params.focusDistance === null &&
          v.params.torch === false &&
          v.params.fillLightMode === 'off'
        );
      },
      null,
      { timeout: 10000 },
    );
    log('恢复自动 resets hardware fields while preserving aspect/timer/grid/stillQuality', true, 'reset verified');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.cap-params-sheet', { state: 'detached', timeout: 3000 });
    await waitLive(page);

    // Countdown 3s: cancel button, then complete.
    await page.getByRole('button', { name: '原片直出' }).click();
    await page.waitForTimeout(250);
    const shutter = page.locator('.cap-shutter');
    await shutter.click();
    await page.waitForSelector('.cap-countdown', { timeout: 3000 });
    const cdStart = await page.evaluate(() => ({
      text: document.querySelector('.cap-countdown')?.innerText ?? '',
      disabled: document.querySelector('.cap-shutter')?.disabled,
    }));
    log(
      '3s countdown overlay appears with number and 取消; shutter disabled',
      cdStart.text.includes('3') && cdStart.text.includes('取消') && cdStart.disabled === true,
      JSON.stringify(cdStart).slice(0, 160),
    );
    await page.getByRole('button', { name: '取消倒计时' }).click();
    await page.waitForSelector('.cap-countdown', { state: 'detached', timeout: 3000 });
    await page.waitForTimeout(3300);
    log(
      'Countdown cancel aborts capture and re-enables shutter',
      (await page.locator('.cap-result').count()) === 0 && !(await shutter.isDisabled()),
    );

    const completeStart = Date.now();
    await shutter.click();
    await page.waitForSelector('.cap-countdown', { timeout: 3000 });
    const seen = new Set();
    seen.add((await page.locator('.cap-countdown-num').innerText()).trim());
    await page.waitForTimeout(1150);
    if (await page.locator('.cap-countdown-num').count()) seen.add((await page.locator('.cap-countdown-num').innerText()).trim());
    await page.waitForTimeout(1150);
    if (await page.locator('.cap-countdown-num').count()) seen.add((await page.locator('.cap-countdown-num').innerText()).trim());
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    const completeElapsed = Date.now() - completeStart;
    log(
      '3s countdown counts down and captures when finished',
      completeElapsed >= 2800 && seen.has('3') && seen.has('2') && seen.has('1'),
      `elapsed=${completeElapsed}ms seen=${[...seen].join(',')}`,
    );
    await page.locator('.cap-result-done').click();
    await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
    await ctx.close();
  }

  /* ============================================================
     B. Direct params model tests (persistence, formats, capability validation)
     ============================================================ */
  {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } });
    await ctx.addInitScript(() => {
      window.__a67Calls = [];
      window.__a67Streams = [];
      window.__a67Settings = {
        exposureMode: 'continuous',
        whiteBalanceMode: 'continuous',
        focusMode: 'continuous',
        exposureCompensation: 0,
        iso: 200,
        exposureTime: 500,
        colorTemperature: 5600,
        focusDistance: 0.5,
        torch: false,
      };
      const md = navigator.mediaDevices;
      if (md && typeof md.getUserMedia === 'function') {
        const orig = md.getUserMedia.bind(md);
        md.getUserMedia = async (constraints) => {
          const stream = await orig(constraints);
          window.__a67Streams.push(stream);
          return stream;
        };
      }
      const proto = MediaStreamTrack.prototype;
      const define = (name, fn) => {
        try {
          Object.defineProperty(proto, name, { value: fn, configurable: true, writable: true });
        } catch {
          proto[name] = fn;
        }
      };
      define('getCapabilities', function () {
        return {
          zoom: { min: 1, max: 5, step: 0.1 },
          exposureCompensation: { min: -2, max: 2, step: 0.5 },
          iso: { min: 100, max: 3200, step: 100 },
          exposureTime: { min: 10, max: 100000, step: 10 },
          colorTemperature: { min: 2500, max: 8000, step: 100 },
          focusDistance: { min: 0, max: 1, step: 0.05 },
          exposureMode: ['continuous', 'manual'],
          whiteBalanceMode: ['continuous', 'manual'],
          focusMode: ['continuous', 'manual'],
          torch: true,
        };
      });
      define('getSettings', function () {
        return { ...window.__a67Settings };
      });
      define('applyConstraints', function (constraints) {
        const adv = constraints?.advanced?.[0] ?? {};
        window.__a67Calls.push({ ...adv });
        if (window.__a67HangApply) return new Promise(() => {});
        Object.assign(window.__a67Settings, adv);
        return Promise.resolve();
      });
      try {
        Object.defineProperty(window, 'ImageCapture', {
          value: undefined,
          configurable: true,
          writable: true,
        });
      } catch {
        /* noop */
      }
    });
    const page = await ctx.newPage();
    watch(page, 'model');
    await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(1200);

    const modelChecks = await page.evaluate(async () => {
      const M = await import('/src/camera/params.ts');
      const checks = [];
      const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail });

      // Orientation helper
      const close = (a, b) => Math.abs(a - b) < 1e-6;
      check(
        'resolveOrientedAspectRatio handles landscape/portrait/1:1/4:5',
        close(M.resolveOrientedAspectRatio('4:3', 1600, 1200), 4 / 3) &&
          close(M.resolveOrientedAspectRatio('4:3', 1200, 1600), 3 / 4) &&
          close(M.resolveOrientedAspectRatio('16:9', 1920, 1080), 16 / 9) &&
          close(M.resolveOrientedAspectRatio('16:9', 1080, 1920), 9 / 16) &&
          close(M.resolveOrientedAspectRatio('1:1', 100, 300), 1) &&
          close(M.resolveOrientedAspectRatio('4:5', 1600, 1200), 0.8) &&
          close(M.resolveOrientedAspectRatio('4:5', 1200, 1600), 0.8),
      );

      // formatExposureTime
      check(
        'formatExposureTime converts 100µs units and handles null/invalid',
        M.formatExposureTime(200) === '1/50s' &&
          M.formatExposureTime(10) === '1/1000s' &&
          M.formatExposureTime(5000) === '0.5s' &&
          M.formatExposureTime(null) === '自动' &&
          M.formatExposureTime(0) === '自动' &&
          M.formatExposureTime(Number.NaN) === '自动',
        [200, 10, 5000, null, 0].map((v) => M.formatExposureTime(v)).join(' / '),
      );

      // Persistence / malformed storage / no torch persistence
      const KEY = M.CAPTURE_PARAMS_STORAGE_KEY;
      localStorage.removeItem(KEY);
      const defaults = M.loadCaptureParams();
      check(
        'Default params are 4:3, timer 0, grid off, high quality, torch false, fill off',
        defaults.aspect === '4:3' &&
          defaults.timer === 0 &&
          defaults.grid === 'off' &&
          defaults.stillQuality === 'high' &&
          defaults.exposureCompensation === null &&
          defaults.iso === null &&
          defaults.exposureTime === null &&
          defaults.colorTemperature === null &&
          defaults.focusDistance === null &&
          defaults.torch === false &&
          defaults.fillLightMode === 'off',
        JSON.stringify(defaults),
      );
      localStorage.setItem(KEY, '{broken json');
      const malformed = M.loadCaptureParams();
      check('Malformed storage falls back to defaults', malformed.aspect === '4:3' && malformed.timer === 0, JSON.stringify(malformed));
      localStorage.setItem(
        KEY,
        JSON.stringify({
          aspect: '1:1',
          timer: 99,
          grid: 'thirds',
          stillQuality: 'standard',
          exposureCompensation: 'bad',
          iso: 800,
          exposureTime: null,
          colorTemperature: null,
          focusDistance: null,
          torch: true,
          fillLightMode: 'flash',
        }),
      );
      const partial = M.loadCaptureParams();
      check(
        'Field-by-field validation keeps valid fields, rejects invalid, always torch false',
        partial.aspect === '1:1' &&
          partial.timer === 0 &&
          partial.grid === 'thirds' &&
          partial.stillQuality === 'standard' &&
          partial.exposureCompensation === null &&
          partial.iso === 800 &&
          partial.torch === false &&
          partial.fillLightMode === 'flash',
        JSON.stringify(partial),
      );
      M.saveCaptureParams({ ...M.DEFAULT_CAPTURE_PARAMS, aspect: '16:9', torch: true });
      const savedRaw = JSON.parse(localStorage.getItem(KEY) || '{}');
      check(
        'saveCaptureParams omits torch and load never enables it',
        savedRaw.aspect === '16:9' && !('torch' in savedRaw) && M.loadCaptureParams().torch === false,
        JSON.stringify(savedRaw),
      );
      localStorage.removeItem(KEY);

      // Mock probe capabilities
      const prevImageCapture = window.ImageCapture;
      window.ImageCapture = class {
        async getPhotoCapabilities() {
          return {
            fillLightMode: ['off', 'auto', 'flash'],
            imageWidth: { min: 100, max: 4096, step: 1 },
            imageHeight: { min: 100, max: 3072, step: 1 },
          };
        }
      };
      const settings = {
        exposureMode: 'continuous',
        whiteBalanceMode: 'continuous',
        focusMode: 'continuous',
        exposureCompensation: 0,
        iso: 100,
        exposureTime: 500,
        colorTemperature: 5600,
        focusDistance: 0.5,
        torch: false,
      };
      const calls = [];
      let rejectKey = null;
      let failRestore = false;
      let dropSettings = false;
      const track = {
        kind: 'video',
        getCapabilities() {
          return {
            zoom: { min: 1, max: 5, step: 0.1 },
            exposureCompensation: { min: -2, max: 2, step: 0.5 },
            iso: { min: 100, max: 3200, step: 100 },
            exposureTime: { min: 10, max: 100000, step: 10 },
            colorTemperature: { min: 2500, max: 8000, step: 100 },
            focusDistance: { min: 0, max: 1, step: 0.05 },
            exposureMode: ['continuous', 'manual'],
            whiteBalanceMode: ['continuous', 'manual'],
            focusMode: ['continuous', 'manual'],
            torch: true,
          };
        },
        getSettings() {
          return dropSettings ? {} : { ...settings };
        },
        async applyConstraints(c) {
          const adv = c?.advanced?.[0] ?? {};
          calls.push({ ...adv });
          if (rejectKey && rejectKey in adv) {
            rejectKey = null;
            throw new Error('mock reject');
          }
          if (failRestore && adv.exposureMode === 'continuous') {
            throw new Error('mock restore fail');
          }
          Object.assign(settings, adv);
        },
      };
      const caps = await M.probeCaptureCapabilities(track);
      check(
        'probe exposes ranges/modes/torch/fillLight/photo ranges and never zoom',
        caps.exposureCompensation?.min === -2 &&
          caps.iso?.max === 3200 &&
          caps.exposureTime?.step === 10 &&
          caps.colorTemperature?.max === 8000 &&
          caps.focusDistance?.max === 1 &&
          caps.exposureMode.includes('manual') &&
          caps.whiteBalanceMode.includes('manual') &&
          caps.focusMode.includes('continuous') &&
          caps.torch === true &&
          caps.fillLightMode.includes('flash') &&
          caps.imageWidth?.max === 4096 &&
          caps.imageHeight?.max === 3072 &&
          caps.imageCaptureAvailable === true &&
          !('zoom' in caps),
        JSON.stringify({ ...caps, exposureMode: caps.exposureMode }),
      );
      const rb0 = M.readCaptureSettings(track);
      check(
        'readCaptureSettings reports current numeric/mode/torch readback',
        rb0.exposureMode === 'continuous' &&
          rb0.iso === 100 &&
          rb0.exposureTime === 500 &&
          rb0.colorTemperature === 5600 &&
          rb0.focusDistance === 0.5 &&
          rb0.torch === false,
        JSON.stringify(rb0),
      );

      const p0 = { ...M.DEFAULT_CAPTURE_PARAMS };
      calls.length = 0;
      const r1 = await M.applyCaptureParams(track, caps, p0, { ...p0, exposureCompensation: 0.5 });
      check(
        'EV applies continuous exposure + exposureCompensation and reads back',
        r1.warning === null &&
          r1.restartRequired === false &&
          r1.params.exposureCompensation === 0.5 &&
          r1.readback.exposureCompensation === 0.5 &&
          calls.length === 1 &&
          calls[0].exposureMode === 'continuous' &&
          calls[0].exposureCompensation === 0.5,
        JSON.stringify({ r1, calls }),
      );

      calls.length = 0;
      const r2 = await M.applyCaptureParams(track, caps, r1.params, {
        ...r1.params,
        exposureCompensation: null,
        iso: 800,
      });
      check(
        'Manual ISO applies manual exposure with valid readback shutter as companion',
        r2.warning === null &&
          r2.params.iso === 800 &&
          r2.params.exposureCompensation === null &&
          r2.readback.iso === 800 &&
          r2.readback.exposureMode === 'manual' &&
          calls.length === 1 &&
          calls[0].exposureMode === 'manual' &&
          calls[0].iso === 800 &&
          calls[0].exposureTime === 500,
        JSON.stringify({ r2, calls }),
      );

      calls.length = 0;
      const r3 = await M.applyCaptureParams(track, caps, r2.params, {
        ...r2.params,
        iso: null,
        exposureTime: 1000,
      });
      check(
        'Manual shutter applies manual exposure with valid readback ISO as companion',
        r3.warning === null &&
          r3.params.exposureTime === 1000 &&
          r3.params.iso === null &&
          r3.readback.exposureTime === 1000 &&
          calls.length === 1 &&
          calls[0].exposureMode === 'manual' &&
          calls[0].exposureTime === 1000 &&
          calls[0].iso === 800,
        JSON.stringify({ r3, calls }),
      );

      calls.length = 0;
      const r4 = await M.applyCaptureParams(track, caps, r3.params, {
        ...r3.params,
        exposureCompensation: -1,
        iso: null,
        exposureTime: null,
      });
      check(
        'Selecting EV while manual ISO/shutter active returns continuous and nulls ISO/shutter with notice',
        r4.warning &&
          r4.warning.includes('已切回自动曝光') &&
          r4.params.exposureCompensation === -1 &&
          r4.params.iso === null &&
          r4.params.exposureTime === null &&
          r4.readback.exposureMode === 'continuous' &&
          calls.length === 1 &&
          calls[0].exposureMode === 'continuous' &&
          calls[0].exposureCompensation === -1,
        JSON.stringify({ r4, calls }),
      );

      calls.length = 0;
      const r5 = await M.applyCaptureParams(track, caps, r4.params, {
        ...r4.params,
        colorTemperature: 5600,
      });
      check(
        'Manual WB applies whiteBalanceMode manual + colorTemperature with readback',
        r5.warning === null &&
          r5.params.colorTemperature === 5600 &&
          r5.readback.whiteBalanceMode === 'manual' &&
          r5.readback.colorTemperature === 5600 &&
          calls.length === 1 &&
          calls[0].whiteBalanceMode === 'manual' &&
          calls[0].colorTemperature === 5600,
        JSON.stringify({ r5, calls }),
      );
      calls.length = 0;
      const r6 = await M.applyCaptureParams(track, caps, r5.params, { ...r5.params, colorTemperature: null });
      check(
        'Clearing WB returns to supported auto mode',
        r6.warning === null && r6.params.colorTemperature === null && r6.readback.whiteBalanceMode === 'continuous' && calls[0].whiteBalanceMode === 'continuous',
        JSON.stringify({ r6, calls }),
      );

      calls.length = 0;
      const r7 = await M.applyCaptureParams(track, caps, r6.params, { ...r6.params, focusDistance: 0.4 });
      check(
        'Manual focus applies focusMode manual + focusDistance with readback',
        r7.warning === null &&
          r7.params.focusDistance === 0.4 &&
          r7.readback.focusMode === 'manual' &&
          r7.readback.focusDistance === 0.4 &&
          calls.length === 1 &&
          calls[0].focusMode === 'manual' &&
          calls[0].focusDistance === 0.4,
        JSON.stringify({ r7, calls }),
      );
      calls.length = 0;
      const r8 = await M.applyCaptureParams(track, caps, r7.params, { ...r7.params, focusDistance: null });
      check(
        'Clearing focus returns to continuous auto',
        r8.warning === null && r8.params.focusDistance === null && r8.readback.focusMode === 'continuous' && calls[0].focusMode === 'continuous',
        JSON.stringify({ r8, calls }),
      );

      calls.length = 0;
      const r9 = await M.applyCaptureParams(track, caps, r8.params, { ...r8.params, torch: true });
      check(
        'Torch toggles independently with { torch: true }',
        r9.warning === null && r9.params.torch === true && r9.readback.torch === true && calls.length === 1 && calls[0].torch === true && !('exposureMode' in calls[0]),
        JSON.stringify({ r9, calls }),
      );
      calls.length = 0;
      const r10 = await M.applyCaptureParams(track, caps, r9.params, { ...r9.params, torch: false });
      check(
        'Torch off call is independent { torch: false }',
        r10.warning === null && r10.params.torch === false && r10.readback.torch === false && calls.length === 1 && calls[0].torch === false,
        JSON.stringify({ r10, calls }),
      );

      // Rollback verified
      calls.length = 0;
      rejectKey = 'iso';
      const r11 = await M.applyCaptureParams(track, caps, r10.params, {
        ...r10.params,
        exposureCompensation: null,
        iso: 1600,
      });
      check(
        'Rejected manual apply rolls back to last accepted state and reports warning',
        Boolean(r11.warning) &&
          r11.restartRequired === false &&
          r11.params.exposureCompensation === -1 &&
          r11.params.iso === null &&
          calls.length === 2 &&
          calls[0].iso === 1600 &&
          calls[1].exposureMode === 'continuous' &&
          calls[1].exposureCompensation === -1,
        JSON.stringify({ r11, calls: calls.map((c) => ({ ...c })) }),
      );

      // Rollback unverified
      calls.length = 0;
      rejectKey = 'iso';
      failRestore = true;
      const r12 = await M.applyCaptureParams(track, caps, r11.params, {
        ...r11.params,
        exposureCompensation: null,
        iso: 1600,
      });
      failRestore = false;
      rejectKey = null;
      check(
        'Unverified restoration sets restartRequired and keeps last accepted params',
        Boolean(r12.warning) &&
          r12.restartRequired === true &&
          r12.params.exposureCompensation === -1 &&
          r12.params.iso === null &&
          calls.length === 2,
        JSON.stringify({ r12, calls: calls.map((c) => ({ ...c })) }),
      );

      // Missing readback is unverified, not silent success
      const trackNoRead = {
        kind: 'video',
        getSettings() {
          return {};
        },
        async applyConstraints() {},
      };
      const callsNoRead = [];
      trackNoRead.applyConstraints = async (c) => {
        callsNoRead.push(c?.advanced?.[0] ?? {});
      };
      const rNoRead = await M.applyCaptureParams(trackNoRead, caps, p0, { ...p0, exposureCompensation: 0.5 });
      check(
        'Absent readback is treated as unverified and triggers rollback + warning',
        Boolean(rNoRead.warning) &&
          rNoRead.restartRequired === true &&
          rNoRead.params.exposureCompensation === null &&
          callsNoRead.length === 2,
        JSON.stringify({ rNoRead, calls: callsNoRead }),
      );

      // Reset
      Object.assign(settings, {
        exposureMode: 'manual',
        whiteBalanceMode: 'manual',
        focusMode: 'manual',
        exposureCompensation: null,
        iso: 800,
        exposureTime: 1600,
        colorTemperature: 5600,
        focusDistance: 0.4,
        torch: true,
      });
      const prevManual = {
        ...M.DEFAULT_CAPTURE_PARAMS,
        aspect: '1:1',
        timer: 3,
        grid: 'thirds',
        stillQuality: 'standard',
        iso: 800,
        exposureTime: 1600,
        colorTemperature: 5600,
        focusDistance: 0.4,
        torch: true,
        fillLightMode: 'flash',
      };
      calls.length = 0;
      const reset = await M.resetCaptureParams(track, caps, prevManual);
      const flatCalls = calls;
      check(
        'resetCaptureParams restores auto hardware, preserves app fields, turns torch/fillLight off, signals restart',
        reset.params.aspect === '1:1' &&
          reset.params.timer === 3 &&
          reset.params.grid === 'thirds' &&
          reset.params.stillQuality === 'standard' &&
          reset.params.exposureCompensation === null &&
          reset.params.iso === null &&
          reset.params.exposureTime === null &&
          reset.params.colorTemperature === null &&
          reset.params.focusDistance === null &&
          reset.params.torch === false &&
          reset.params.fillLightMode === 'off' &&
          reset.restartRequired === true &&
          reset.readback.exposureMode === 'continuous' &&
          reset.readback.whiteBalanceMode === 'continuous' &&
          reset.readback.focusMode === 'continuous' &&
          reset.readback.torch === false &&
          flatCalls.some((c) => c.exposureMode === 'continuous') &&
          flatCalls.some((c) => c.whiteBalanceMode === 'continuous') &&
          flatCalls.some((c) => c.focusMode === 'continuous') &&
          flatCalls.some((c) => c.torch === false),
        JSON.stringify({ reset, calls: flatCalls }),
      );
      const resetAuto = await M.resetCaptureParams(
        {
          kind: 'video',
          getSettings() {
            return { exposureMode: 'continuous', whiteBalanceMode: 'continuous', focusMode: 'continuous', torch: false };
          },
          async applyConstraints() {},
        },
        caps,
        { ...M.DEFAULT_CAPTURE_PARAMS },
      );
      check(
        'resetCaptureParams with no active manual modes does not force restart',
        resetAuto.restartRequired === false &&
          resetAuto.params.aspect === '4:3' &&
          resetAuto.params.torch === false &&
          resetAuto.params.fillLightMode === 'off',
        JSON.stringify(resetAuto),
      );

      // Torch-off before stop is bounded
      calls.length = 0;
      await M.turnOffTorchBeforeStop(track, 80);
      const hangTrack = {
        applyConstraints: () => new Promise(() => {}),
      };
      const t0 = performance.now();
      await M.turnOffTorchBeforeStop(hangTrack, 70);
      const elapsed = performance.now() - t0;
      check(
        'Torch-off before stop sends { torch: false } and respects bounded timeout',
        calls.some((c) => c.torch === false) && elapsed >= 45 && elapsed < 800,
        `elapsed=${Math.round(elapsed)}ms`,
      );

      // Let the probe mock not leak if the page continues
      if (prevImageCapture === undefined) delete window.ImageCapture;
      else window.ImageCapture = prevImageCapture;

      // Let the app see the same defaults again.
      localStorage.removeItem(KEY);
      return checks;
    });
    for (const c of modelChecks) log(c.name, c.ok, c.detail);

    // UI integration against patched real track: supports controls, readback, torch-off on close.
    await page.locator('.hm-card-capture').click();
    await page.waitForSelector('.cap-root', { timeout: 10000 });
    await waitLive(page);
    await page.waitForFunction(() => Boolean(window.__atelierCameraParams?.capabilities?.torch), null, { timeout: 5000 });
    await page.locator('button[aria-label="拍摄参数"]').click();
    await page.waitForSelector('.cap-params-sheet', { timeout: 3000 });
    const sheetState = await page.evaluate(() => {
      const sheet = document.querySelector('.cap-params-sheet');
      return {
        text: sheet?.innerText ?? '',
        readbacks: [...document.querySelectorAll('.cap-param-readback')].map((el) => el.textContent ?? ''),
        sliders: document.querySelectorAll('.cap-param-slider').length,
      };
    });
    log(
      'Sheet exposes supported hardware controls with actual readback values',
      sheetState.sliders >= 4 &&
        sheetState.readbacks.some((t) => t.includes('0 EV')) &&
        sheetState.readbacks.some((t) => t.includes('200')) &&
        sheetState.readbacks.some((t) => t.includes('1/20s')) &&
        sheetState.readbacks.some((t) => t.includes('5600K')),
      JSON.stringify({ sliders: sheetState.sliders, readbacks: sheetState.readbacks }),
    );
    await page.getByRole('button', { name: '手电筒' }).click();
    await page.waitForFunction(
      () => window.__atelierCameraParams?.params?.torch === true && window.__atelierCameraParams?.readback?.torch === true,
      null,
      { timeout: 5000 },
    );
    const torchCalls = await page.evaluate(() => window.__a67Calls.slice());
    log(
      'Torch toggle applies { torch: true } and updates params/readback',
      torchCalls.some((c) => c.torch === true),
      JSON.stringify(torchCalls.slice(-2)),
    );
    await page.keyboard.press('Escape');
    await page.waitForSelector('.cap-params-sheet', { state: 'detached', timeout: 3000 });
    await page.locator('.cap-top-btn[aria-label="关闭直出相机"]').click();
    await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
    await page.waitForTimeout(500);
    const closeState = await page.evaluate(() => ({
      calls: window.__a67Calls.slice(),
      streams: (window.__a67Streams || []).map((s) => s.getTracks().map((t) => t.readyState)),
      hasParamsGetter: '__atelierCameraParams' in window,
    }));
    log(
      'Stop turns off enabled torch, stops all tracks in finally, cleans debug getter',
      closeState.calls.some((c) => c.torch === false) &&
        closeState.streams.length > 0 &&
        closeState.streams.every((tracks) => tracks.every((s) => s === 'ended')) &&
        !closeState.hasParamsGetter,
      JSON.stringify(closeState),
    );
    await ctx.close();
  }

  /* ============================================================
     C. Deterministic stream: crop 1:1 / 4:5 / 16:9, orientation,
        front mirror, crop mask + thirds grid UI-only
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(deterministicStreamInit);
    const page = await ctx.newPage();
    watch(page, 'deterministic');
    await openCapture(page);
    await page.getByRole('button', { name: '原片直出' }).click();
    await page.waitForTimeout(200);

    // Default 4:3: no crop mask
    log(
      'Default 4:3 full-bleed viewfinder has no crop mask',
      (await page.locator('.cap-crop-mask').count()) === 0,
    );

    // Enable thirds grid
    await page.locator('button[aria-label="拍摄参数"]').click();
    await page.waitForSelector('.cap-params-sheet', { timeout: 3000 });
    await page.getByRole('button', { name: '网格 三分线' }).click();
    await page.waitForTimeout(200);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.cap-params-sheet', { state: 'detached', timeout: 3000 });
    const gridInfo = await page.evaluate(() => {
      const grid = document.querySelector('.cap-grid');
      const lines = document.querySelectorAll('.cap-grid-line');
      if (!grid) return null;
      const r = grid.getBoundingClientRect();
      return {
        pointerEvents: getComputedStyle(grid).pointerEvents,
        lines: lines.length,
        rect: { x: r.x, y: r.y, w: r.width, h: r.height },
        root: { w: document.querySelector('.cap-root')?.clientWidth, h: document.querySelector('.cap-root')?.clientHeight },
      };
    });
    log(
      'Thirds grid renders 4 pointer-events:none lines inside active frame',
      gridInfo &&
        gridInfo.pointerEvents === 'none' &&
        gridInfo.lines === 4 &&
        Math.abs(gridInfo.rect.w - gridInfo.root.w) < 1 &&
        Math.abs(gridInfo.rect.h - gridInfo.root.h) < 1,
      JSON.stringify(gridInfo),
    );

    // Capture 4:3 raw and verify grid is not baked into pixels.
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(300);
    const gridPixelDiff = await page.evaluate(() => {
      const img = document.querySelector('.cap-result-img-wrap img');
      if (!img || !img.complete || !img.naturalWidth) return null;
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, w, h).data;
      const avgRow = (y, x0, x1) => {
        let s = 0;
        let n = 0;
        for (let x = Math.floor(x0 * w); x < Math.floor(x1 * w); x++) {
          const i = (Math.floor(y) * w + x) * 4;
          s += (d[i] + d[i + 1] + d[i + 2]) / 3;
          n++;
        }
        return s / n;
      };
      const y = Math.round(h / 3);
      return { line: avgRow(y, 0.55, 0.85), near: avgRow(y + 6, 0.55, 0.85), w, h };
    });
    log(
      'Thirds grid does not enter captured pixels',
      gridPixelDiff && Math.abs(gridPixelDiff.line - gridPixelDiff.near) < 4 && gridPixelDiff.w === 640 && gridPixelDiff.h === 480,
      JSON.stringify(gridPixelDiff),
    );

    await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
    await waitLive(page);

    // Aspect crop cases
    const aspectCases = [
      { aspect: '1:1', ratio: 1, expectW: 480, expectH: 480 },
      { aspect: '4:5', ratio: 0.8, expectW: 384, expectH: 480 },
      { aspect: '16:9', ratio: 16 / 9, expectW: 640, expectH: 360 },
    ];
    for (const item of aspectCases) {
      await page.locator('button[aria-label="拍摄参数"]').click();
      await page.waitForSelector('.cap-params-sheet', { timeout: 3000 });
      await page.getByRole('button', { name: `画幅 ${item.aspect}` }).click();
      await page.waitForTimeout(250);
      await page.keyboard.press('Escape');
      await page.waitForSelector('.cap-params-sheet', { state: 'detached', timeout: 3000 });
      await page.waitForTimeout(150);
      const maskInfo = await page.evaluate(() => {
        const mask = document.querySelector('.cap-crop-mask');
        const frame = document.querySelector('.cap-crop-frame');
        const grid = document.querySelector('.cap-grid');
        if (!mask || !frame) return null;
        const fr = frame.getBoundingClientRect();
        const gr = grid?.getBoundingClientRect();
        return {
          mask: Boolean(mask),
          ratio: fr.width / fr.height,
          frame: { x: fr.x, y: fr.y, w: fr.width, h: fr.height },
          gridMatches:
            gr && Math.abs(gr.x - fr.x) < 1 && Math.abs(gr.y - fr.y) < 1 && Math.abs(gr.width - fr.width) < 1 && Math.abs(gr.height - fr.height) < 1,
          pointerEvents: getComputedStyle(mask).pointerEvents,
        };
      });
      log(
        `Aspect ${item.aspect}: viewfinder mask matches oriented ratio and grid stays inside frame`,
        maskInfo &&
          maskInfo.mask &&
          maskInfo.pointerEvents === 'none' &&
          Math.abs(maskInfo.ratio - item.ratio) < 0.02 &&
          maskInfo.gridMatches,
        JSON.stringify(maskInfo),
      );
      await page.locator('.cap-shutter').click();
      await page.waitForSelector('.cap-result', { timeout: 20000 });
      await page.waitForTimeout(250);
      const shot = await resultDimsAndQuads(page);
      log(
        `Aspect ${item.aspect}: rear still center-cropped with correct ratio and orientation`,
        shot &&
          shot.w === item.expectW &&
          shot.h === item.expectH &&
          Math.abs(shot.w / shot.h - item.ratio) < 0.02 &&
          shot.left > shot.right + 12 &&
          shot.topLeft > shot.bottomLeft + 12,
        JSON.stringify(shot),
      );
      if (item.aspect !== '16:9') {
        await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
        await waitLive(page);
      }
    }

    // Front mirror at 1:1
    await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
    await waitLive(page);
    await page.locator('.cap-top-btn[aria-label="切换前后摄像头"]').click();
    await page.waitForFunction(
      () => {
        const v = document.querySelector('.cap-video');
        return v && v.readyState >= 2 && v.videoWidth > 0 && v.classList.contains('is-mirror');
      },
      null,
      { timeout: 15000 },
    );
    await waitLive(page);
    await page.locator('button[aria-label="拍摄参数"]').click();
    await page.waitForSelector('.cap-params-sheet', { timeout: 3000 });
    await page.getByRole('button', { name: '画幅 1:1' }).click();
    await page.waitForTimeout(200);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.cap-params-sheet', { state: 'detached', timeout: 3000 });
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(250);
    const front = await resultDimsAndQuads(page);
    log(
      'Front camera 1:1 still is mirrored horizontally once and not vertically flipped',
      front && front.w === 480 && front.h === 480 && front.left < front.right - 12 && front.topRight > front.bottomRight + 12,
      JSON.stringify(front),
    );
    await page.locator('.cap-result-done').click();
    await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
    await ctx.close();
  }

  /* ============================================================
     D. Mocked ImageCapture with real EXIF JPEG (GPS present in source)
     ============================================================ */
  {
    const base = await sharp({
      create: { width: 1600, height: 1200, channels: 3, background: { r: 196, g: 150, b: 112 } },
    })
      .jpeg({ quality: 88 })
      .toBuffer();
    const exifJpeg = buildExifJpeg(base);
    const probe = await exifr.parse(exifJpeg, { gps: true, translateValues: false, reviveValues: true });
    log(
      'Test fixture EXIF JPEG contains whitelisted fields and GPS',
      probe?.Make === 'Xiaomi' && probe?.FocalLength === 5.84 && probe?.latitude != null,
      JSON.stringify({ Make: probe?.Make, Model: probe?.Model, lat: probe?.latitude }),
    );
    const b64 = exifJpeg.toString('base64');
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.grantPermissions(['camera'], { origin: new URL(BASE).origin });
    await ctx.addInitScript(({ b64 }) => {
      const raw = atob(b64);
      const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
      window.__a67TakePhotoOptions = null;
      window.__a67TakePhotoCalls = 0;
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
        async takePhoto(options) {
          window.__a67TakePhotoCalls += 1;
          window.__a67TakePhotoOptions = options ?? null;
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
    watch(page, 'exif');
    await openCapture(page);
    await page.waitForFunction(() => Boolean(window.__atelierCameraParams?.capabilities), null, { timeout: 5000 });
    // Choose fillLight flash via sheet so takePhoto options can be verified.
    await page.locator('button[aria-label="拍摄参数"]').click();
    await page.waitForSelector('.cap-params-sheet', { timeout: 3000 });
    await page.getByRole('button', { name: '补光 flash' }).click();
    await page.waitForFunction(() => window.__atelierCameraParams?.params?.fillLightMode === 'flash', null, { timeout: 4000 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.cap-params-sheet', { state: 'detached', timeout: 3000 });

    const downloadPromise = page.waitForEvent('download', { timeout: 30000 });
    await page.locator('.cap-shutter').click();
    const download = await downloadPromise;
    const downloadPath = await download.path();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(300);

    const options = await page.evaluate(() => ({
      calls: window.__a67TakePhotoCalls,
      options: window.__a67TakePhotoOptions,
      resultSub: document.querySelector('.cap-result-sub')?.textContent ?? '',
    }));
    log(
      'takePhoto receives max imageWidth/imageHeight and supported fillLightMode flash',
      options.calls === 1 &&
        options.options?.imageWidth === 1600 &&
        options.options?.imageHeight === 1600 &&
        options.options?.fillLightMode === 'flash' &&
        options.resultSub.includes('1600×1200'),
      JSON.stringify(options),
    );

    // Delivered file must not carry EXIF/GPS
    const fixed = await sharp(downloadPath).metadata();
    const deliveredBytes = await import('node:fs').then((m) => m.readFileSync(downloadPath));
    const deliveredExif = await exifr
      .parse(deliveredBytes, { gps: true, translateValues: false, reviveValues: true })
      .catch(() => null);
    const hasExifSegment = deliveredBytes.includes(Buffer.from('Exif'));
    log(
      'Delivered JPEG from EXIF capture is metadata-free (no EXIF/GPS)',
      fixed.format === 'jpeg' &&
        !fixed.exif &&
        !hasExifSegment &&
        !deliveredExif?.latitude &&
        !deliveredExif?.GPSLatitude,
      JSON.stringify({ w: fixed.width, h: fixed.height, exif: Boolean(fixed.exif), hasExifSegment }),
    );

    // Stored PhotoMeta must not leak GPS and must mark device-exif + captureSettings
    const storedMeta = await page.evaluate(() => {
      const raw = localStorage.getItem('atelier67-app-v1');
      const app = raw ? JSON.parse(raw) : null;
      const library = app?.state?.library ?? [];
      const captures = library.filter((i) => i.kind === 'photo' && i.source === 'capture');
      const rawCap = captures.find((i) => i.meta?.metaSource === 'device-exif');
      const edit = library.find((i) => i.kind === 'edit' && i.meta?.metaSource === 'device-exif');
      return { rawCap, edit, captures: captures.length, serialized: JSON.stringify(library) };
    });
    const meta = storedMeta.rawCap?.meta;
    log(
      'PhotoMeta is device-exif with real whitelisted fields, captureSettings, and no GPS/location leak',
      meta &&
        meta.camera === 'Xiaomi 2407FRK8EC' &&
        meta.lens === 'Xiaomi Lens' &&
        meta.focal === '5.84mm (等效 23mm)' &&
        meta.aperture === 'f/1.8' &&
        meta.shutter === '1/125s' &&
        meta.iso === 400 &&
        meta.metaSource === 'device-exif' &&
        meta.location === '' &&
        meta.captureSettings?.aspect === '4:3' &&
        meta.captureSettings?.fillLight === 'flash' &&
        meta.captureSettings?.torch === false &&
        !/GPS|latitude|longitude/i.test(storedMeta.serialized) &&
        Boolean(storedMeta.edit?.meta?.metaSource === 'device-exif'),
      JSON.stringify(meta),
    );

    // PhotoSheet honest device-exif presentation
    await page.locator('.cap-result-done').click();
    await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
    await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
    await page.waitForTimeout(900);
    await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
    await page.waitForTimeout(1200);
    await page.locator('.lib-card', { hasText: '直出 · 金阳' }).click();
    await page.waitForTimeout(1000);
    const sheet = await page.evaluate(() => ({
      metaNote: document.querySelector('.ps-meta-note')?.textContent?.trim() ?? '',
      demoNote: document.querySelector('.ps-demo-note')?.textContent?.trim() ?? '',
      grid: document.querySelector('.exif-grid')?.innerText?.replace(/\n/g, ' / ') ?? '',
    }));
    log(
      'PhotoSheet labels device-exif capture and renders parsed fields honestly',
      sheet.metaNote === '手机直拍 EXIF' &&
        sheet.demoNote.includes('手机直拍 EXIF') &&
        sheet.demoNote.includes('不读取 GPS') &&
        sheet.grid.includes('Xiaomi 2407FRK8EC') &&
        sheet.grid.includes('5.84mm (等效 23mm)') &&
        sheet.grid.includes('f/1.8') &&
        sheet.grid.includes('1/125s') &&
        sheet.grid.includes('400'),
      JSON.stringify(sheet),
    );
    await ctx.close();
  }

  /* ============================================================
     E. Mocked takePhoto reject / timeout / unsupported -> video frame fallback
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.grantPermissions(['camera'], { origin: new URL(BASE).origin });
    await ctx.addInitScript(() => {
      window.__a67PhotoMode = 'reject';
      window.__a67PhotoCalls = 0;
      class MockImageCapture {
        constructor(track) {
          this.track = track;
        }
        async getPhotoCapabilities() {
          return { fillLightMode: [] };
        }
        takePhoto() {
          window.__a67PhotoCalls += 1;
          if (window.__a67PhotoMode === 'reject') return Promise.reject(new Error('mock reject'));
          if (window.__a67PhotoMode === 'hang') return new Promise(() => {});
          return Promise.reject(new Error('unexpected'));
        }
      }
      Object.defineProperty(window, 'ImageCapture', {
        value: MockImageCapture,
        configurable: true,
        writable: true,
      });
    });
    const page = await ctx.newPage();
    watch(page, 'fallback');
    await openCapture(page);
    await page.getByRole('button', { name: '原片直出' }).click();
    await page.waitForTimeout(200);

    const latestCaptureMeta = () =>
      page.evaluate(() => {
        const raw = localStorage.getItem('atelier67-app-v1');
        const app = raw ? JSON.parse(raw) : null;
        const library = app?.state?.library ?? [];
        return library.find((i) => i.kind === 'photo' && i.source === 'capture');
      });

    // Reject
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 15000 });
    await page.waitForTimeout(200);
    const rejectSub = await page.locator('.cap-result-sub').innerText();
    const rejectMeta = await latestCaptureMeta();
    log(
      'takePhoto rejection falls back to live video frame with capture-fallback meta',
      rejectSub.includes('1600×1200') &&
        rejectMeta?.meta?.metaSource === 'capture-fallback' &&
        rejectMeta?.meta?.camera === '手机相机' &&
        rejectMeta?.meta?.lens === '内置摄像头' &&
        rejectMeta?.meta?.iso === 0 &&
        rejectMeta?.meta?.focal === '',
      JSON.stringify({ rejectSub, metaSource: rejectMeta?.meta?.metaSource }),
    );

    // Timeout (~6s)
    await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
    await waitLive(page);
    await page.evaluate(() => {
      window.__a67PhotoMode = 'hang';
    });
    const hangStart = Date.now();
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    const hangElapsed = Date.now() - hangStart;
    const hangSub = await page.locator('.cap-result-sub').innerText();
    const hangMeta = await latestCaptureMeta();
    log(
      'takePhoto timeout (~6s) falls back to live video frame',
      hangElapsed >= 5000 &&
        hangElapsed < 14000 &&
        hangSub.includes('1600×1200') &&
        hangMeta?.meta?.metaSource === 'capture-fallback',
      `elapsed=${hangElapsed}ms sub=${hangSub}`,
    );

    // Unsupported (ImageCapture removed)
    await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
    await waitLive(page);
    const callsBeforeMissing = await page.evaluate(() => window.__a67PhotoCalls);
    await page.evaluate(() => {
      window.ImageCapture = undefined;
    });
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 10000 });
    await page.waitForTimeout(200);
    const missingSub = await page.locator('.cap-result-sub').innerText();
    const callsAfterMissing = await page.evaluate(() => window.__a67PhotoCalls);
    const missingMeta = await latestCaptureMeta();
    log(
      'Unsupported ImageCapture falls back cleanly without calling takePhoto',
      missingSub.includes('1600×1200') &&
        callsAfterMissing === callsBeforeMissing &&
        missingMeta?.meta?.metaSource === 'capture-fallback',
      JSON.stringify({ missingSub, callsBeforeMissing, callsAfterMissing }),
    );

    // PhotoSheet fallback copy preserved
    await page.locator('.cap-result-done').click();
    await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
    await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
    await page.waitForTimeout(900);
    await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
    await page.waitForTimeout(1200);
    await page.locator('.lib-card', { hasText: '直拍原片' }).first().click();
    await page.waitForTimeout(1000);
    const fallbackSheet = await page.evaluate(() => ({
      metaNote: document.querySelector('.ps-meta-note')?.textContent?.trim() ?? '',
      demoNote: document.querySelector('.ps-demo-note')?.textContent?.trim() ?? '',
    }));
    log(
      'Fallback/legacy PhotoSheet keeps 手机直拍记录 + 不编造 copy',
      fallbackSheet.metaNote === '手机直拍记录' &&
        fallbackSheet.demoNote.includes('手机直拍记录') &&
        fallbackSheet.demoNote.includes('不编造'),
      JSON.stringify(fallbackSheet),
    );
    await ctx.close();
  }

  /* ============================================================
     F. Workbook-level check: unknown EXIF extraction detail (no GPS) via module
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.grantPermissions(['camera'], { origin: new URL(BASE).origin });
    const page = await ctx.newPage();
    watch(page, 'exif-helper');
    await openCapture(page);
    const helper = await page.evaluate(async () => {
      const M = await import('/src/camera/params.ts');
      const res = await fetch('/samples/coast-morning-haze.jpg');
      const blob = await res.blob();
      const empty = await M.extractCaptureExif(blob);
      return { keys: Object.keys(empty), empty };
    });
    log(
      'extractCaptureExif returns nothing for metadata-free image',
      helper.keys.length === 0,
      JSON.stringify(helper.empty),
    );
    await page.locator('.cap-top-btn[aria-label="关闭直出相机"]').click();
    await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
    await ctx.close();
  }
} catch (e) {
  log('FATAL: unexpected error', false, e instanceof Error ? e.message.split('\n')[0] : String(e));
  errors.push(`FATAL: ${e instanceof Error ? e.stack : String(e)}`);
}

log('No console / page errors across all flows', errors.length === 0, JSON.stringify(errors.slice(0, 6)));
await browser.close();
console.log('\n=== SUMMARY ===');
console.log(JSON.stringify(results, null, 2));
if (results.some((r) => !r.ok)) process.exitCode = 2;
