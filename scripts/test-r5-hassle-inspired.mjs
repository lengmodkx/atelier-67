/**
 * Issue #5 / R5 · 宽幅 65:24、黄金螺旋、水平仪、快门声音 / 显影过渡 / 触感验收
 * Run: `npm run dev` (5173) then `node scripts/test-r5-hassle-inspired.mjs`
 *
 * Covers:
 *  1. Model / persistence / defaults / malformed / 65:24 resolver / hardware-vs-UI race
 *  2. Guides off -> thirds -> golden (geometry, bounds, DOM-only pixel proof)
 *  3. Spirit level pure math + browser aligned/tilted/flat/timeout/toggle/iOS permission
 *  4. 65:24 panorama: live still, viewfinder WYSIWYG, album + system fallbacks,
 *     Frame Studio handoff, 1280x472 motion
 *  5. Ritual: sound off default, persisted toggle, WebAudio mock gesture/play/cancel/dispose,
 *     3-tier haptics, developing reveal + reduced motion
 *  6. Recursive compliance scan, R4 copy preservation, 375/390 zero overflow, no errors
 */
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const BASE = process.env.ATOR_BASE ?? 'http://127.0.0.1:5173/';
const origin = new URL(BASE).origin;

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

/* ============================================================
   Shared init scripts / fixtures
   ============================================================ */
const deterministicStreamInit = ({ w, h }) => {
  window.__a67Streams = [];
  const makeStream = () => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    const draw = () => {
      c.fillStyle = 'rgb(32, 32, 36)';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgb(20, 210, 220)';
      c.fillRect(0, 0, w, Math.round(h * 0.1));
      c.fillStyle = 'rgb(230, 30, 200)';
      c.fillRect(0, Math.round(h * 0.9), w, Math.ceil(h * 0.1));
      c.fillStyle = 'rgb(30, 200, 70)';
      c.fillRect(0, Math.round(h * 0.45), Math.round(w * 0.1), Math.round(h * 0.1));
      c.fillStyle = 'rgb(230, 220, 30)';
      c.fillRect(Math.round(w * 0.9), Math.round(h * 0.45), Math.round(w * 0.1), Math.round(h * 0.1));
      c.fillStyle = 'rgb(235, 120, 35)';
      c.fillRect(
        Math.round(w * 0.35),
        Math.round(h * 0.42),
        Math.round(w * 0.3),
        Math.round(h * 0.16),
      );
    };
    draw();
    const stream = canvas.captureStream(30);
    window.__a67Streams.push(stream);
    window.setInterval(draw, 100);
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

const trackMocksInit = ({ delayMs = 450 }) => {
  window.__a67ApplyCalls = [];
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
    window.__a67ApplyCalls.push({ ...adv, t: Date.now() });
    return new Promise((resolve) => {
      setTimeout(() => {
        Object.assign(window.__a67Settings, adv);
        resolve();
      }, delayMs);
    });
  });
};

const audioMockInit = () => {
  window.__a67Audio = {
    constructed: 0,
    resumed: 0,
    closed: 0,
    oscillators: 0,
    oscStarts: 0,
    bufferSources: 0,
    buffers: 0,
    contexts: [],
  };
  class MockParam {
    constructor() {
      this.value = 0;
      this.events = 0;
    }
    setValueAtTime(v) {
      this.value = v;
      this.events += 1;
      return this;
    }
    exponentialRampToValueAtTime(v) {
      this.value = v;
      this.events += 1;
      return this;
    }
  }
  class MockNode {
    constructor() {
      this.gain = new MockParam();
      this.frequency = new MockParam();
      this.Q = new MockParam();
      this.type = '';
    }
    connect(dest) {
      return dest;
    }
  }
  class MockOscillator extends MockNode {
    start() {
      window.__a67Audio.oscStarts += 1;
    }
    stop() {}
  }
  class MockBufferSource extends MockNode {
    constructor() {
      super();
      this.buffer = null;
    }
    start() {
      window.__a67Audio.bufferSources += 1;
    }
    stop() {}
  }
  class MockAudioContext {
    constructor() {
      window.__a67Audio.constructed += 1;
      this.currentTime = 0;
      this.sampleRate = 48000;
      this.state = 'suspended';
      this.destination = {};
      window.__a67Audio.contexts.push(this);
    }
    createBuffer(channels, length, sampleRate) {
      window.__a67Audio.buffers += 1;
      return {
        channels,
        length,
        sampleRate,
        getChannelData: () => new Float32Array(length),
      };
    }
    createBufferSource() {
      return new MockBufferSource();
    }
    createBiquadFilter() {
      return new MockNode();
    }
    createGain() {
      return new MockNode();
    }
    createOscillator() {
      window.__a67Audio.oscillators += 1;
      return new MockOscillator();
    }
    resume() {
      window.__a67Audio.resumed += 1;
      this.state = 'running';
      return Promise.resolve();
    }
    close() {
      window.__a67Audio.closed += 1;
      this.state = 'closed';
      return Promise.resolve();
    }
  }
  window.AudioContext = MockAudioContext;
  window.webkitAudioContext = MockAudioContext;
};

const permissionMockInit = ({ initialMode = 'denied' } = {}) => {
  try {
    localStorage.setItem('atelier67.captureParams.v1', JSON.stringify({ levelEnabled: false }));
  } catch {
    /* noop */
  }
  window.__a67Perm = { calls: 0, mode: initialMode };
  const MockDeviceOrientation = class MockDeviceOrientationEvent extends Event {
    constructor(type, init = {}) {
      super(type);
      this.beta = init.beta;
      this.gamma = init.gamma;
      this.alpha = init.alpha;
    }
    static requestPermission() {
      window.__a67Perm.calls += 1;
      if (window.__a67Perm.mode === 'throw') throw new Error('mock permission failure');
      return Promise.resolve(window.__a67Perm.mode);
    }
  };
  try {
    Object.defineProperty(window, 'DeviceOrientationEvent', {
      value: MockDeviceOrientation,
      configurable: true,
      writable: true,
    });
  } catch {
    try {
      window.DeviceOrientationEvent.requestPermission = MockDeviceOrientation.requestPermission;
    } catch {
      /* noop */
    }
  }
};

function makeFixturePng(w, h) {
  const buf = Buffer.alloc(w * h * 3);
  const fill = (x0, y0, x1, y1, r, g, b) => {
    const sx = Math.max(0, Math.round(x0 * w));
    const sy = Math.max(0, Math.round(y0 * h));
    const ex = Math.min(w, Math.round(x1 * w));
    const ey = Math.min(h, Math.round(y1 * h));
    for (let y = sy; y < ey; y++) {
      for (let x = sx; x < ex; x++) {
        const i = (y * w + x) * 3;
        buf[i] = r;
        buf[i + 1] = g;
        buf[i + 2] = b;
      }
    }
  };
  fill(0, 0, 1, 1, 32, 32, 36);
  fill(0, 0, 1, 0.1, 20, 210, 220);
  fill(0, 0.9, 1, 1, 230, 30, 200);
  fill(0, 0.45, 0.1, 0.55, 30, 200, 70);
  fill(0.9, 0.45, 1, 0.55, 230, 220, 30);
  fill(0.35, 0.42, 0.65, 0.58, 235, 120, 35);
  return sharp(buf, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
}

async function analyzeBuffer(buffer) {
  const { data, info } = await sharp(buffer)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels } = info;
  const avg = (x0, y0, x1, y1) => {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let n = 0;
    for (let y = Math.floor(y0 * h); y < Math.floor(y1 * h); y++) {
      for (let x = Math.floor(x0 * w); x < Math.floor(x1 * w); x++) {
        const i = (y * w + x) * channels;
        sumR += data[i];
        sumG += data[i + 1];
        sumB += data[i + 2];
        n++;
      }
    }
    return [sumR / n, sumG / n, sumB / n];
  };
  return {
    w,
    h,
    center: avg(0.4, 0.42, 0.6, 0.58),
    left: avg(0.02, 0.45, 0.08, 0.55),
    right: avg(0.92, 0.45, 0.98, 0.55),
    top: avg(0.4, 0.02, 0.6, 0.12),
    bottom: avg(0.4, 0.88, 0.6, 0.98),
  };
}

const isOrange = (c) => c[0] > 130 && c[1] > 50 && c[1] < 200 && c[2] < 110 && c[0] > c[1] + 35;
const isGreen = (c) => c[1] > 85 && c[1] > c[0] + 30 && c[1] > c[2] + 20;
const isYellow = (c) => c[0] > 105 && c[1] > 95 && c[2] < 95 && c[0] > c[2] + 45;
const isDark = (c) => c[0] < 105 && c[1] < 115 && c[2] < 125;
const landmarksOk = (a) =>
  isOrange(a.center) && isGreen(a.left) && isYellow(a.right) && isDark(a.top) && isDark(a.bottom);

async function gotoApp(page) {
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForSelector('.hm-card-capture', { timeout: 20000 });
  await page.waitForSelector('.boot', { state: 'detached', timeout: 15000 }).catch(() => {});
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

async function openCapture(page) {
  await gotoApp(page);
  await page.locator('.hm-card-capture').click();
  await page.waitForSelector('.cap-root', { timeout: 10000 });
  await waitLive(page);
}

async function resultBuffer(page) {
  const dataUrl = await page.evaluate(() => {
    const img = document.querySelector('.cap-result-img-wrap img');
    if (!img || !img.complete || !img.naturalWidth) return null;
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    return c.toDataURL('image/png');
  });
  if (!dataUrl) return null;
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

async function analyzeResult(page) {
  const buf = await resultBuffer(page);
  if (!buf) return null;
  return analyzeBuffer(buf);
}

async function dispatchOrientation(page, { beta, gamma, type = 'deviceorientation' }) {
  await page.evaluate(
    ({ beta, gamma, type }) => {
      const ev = new Event(type);
      Object.defineProperty(ev, 'beta', { value: beta, configurable: true });
      Object.defineProperty(ev, 'gamma', { value: gamma, configurable: true });
      window.dispatchEvent(ev);
    },
    { beta, gamma, type },
  );
}

async function openSheet(page) {
  await page.locator('button[aria-label="拍摄参数"]').click();
  await page.waitForSelector('.cap-params-sheet', { timeout: 4000 });
}

async function closeSheet(page) {
  await page.keyboard.press('Escape');
  await page.waitForSelector('.cap-params-sheet', { state: 'detached', timeout: 3000 });
}

async function setAspect(page, label) {
  await openSheet(page);
  await page.getByRole('button', { name: `画幅 ${label}` }).click();
  await page.waitForTimeout(120);
  await closeSheet(page);
}

/* ============================================================
   Browser launch
   ============================================================ */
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
     1. Model / persistence / resolver / hardware-vs-UI race
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(deterministicStreamInit, { w: 640, h: 480 });
    await ctx.addInitScript(trackMocksInit, { delayMs: 420 });
    const page = await ctx.newPage();
    watch(page, 'model-race');
    await gotoApp(page);

    const checks = await page.evaluate(async () => {
      const M = await import('/src/camera/params.ts');
      const out = [];
      const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
      const close = (a, b) => Math.abs(a - b) < 1e-6;
      const D = M.DEFAULT_CAPTURE_PARAMS;
      check(
        'Default capture params expose new fields with intact existing defaults',
        D.aspect === '4:3' &&
          D.timer === 0 &&
          D.grid === 'off' &&
          D.stillQuality === 'high' &&
          D.levelEnabled === true &&
          D.shutterSound === false &&
          D.developReveal === true &&
          D.hapticStrength === 'medium' &&
          D.exposureCompensation === null &&
          D.iso === null &&
          D.exposureTime === null &&
          D.colorTemperature === null &&
          D.focusDistance === null &&
          D.torch === false &&
          D.fillLightMode === 'off',
        JSON.stringify(D),
      );
      check(
        '65:24 aspect ratio + golden grid enum exist',
        close(M.CAPTURE_ASPECT_RATIOS['65:24'], 65 / 24) &&
          close(M.resolveOrientedAspectRatio('65:24', 640, 480), 65 / 24) &&
          close(M.resolveOrientedAspectRatio('65:24', 480, 640), 65 / 24) &&
          close(M.resolveOrientedAspectRatio('65:24', 100, 100), 65 / 24) &&
          close(M.resolveOrientedAspectRatio('16:9', 1080, 1920), 9 / 16) &&
          close(M.resolveOrientedAspectRatio('4:5', 1600, 1200), 4 / 5) &&
          close(M.resolveOrientedAspectRatio('1:1', 1600, 1200), 1),
        JSON.stringify({
          ratio65: M.CAPTURE_ASPECT_RATIOS['65:24'],
          portrait: M.resolveOrientedAspectRatio('65:24', 480, 640),
          landscape: M.resolveOrientedAspectRatio('65:24', 640, 480),
        }),
      );
      const KEY = M.CAPTURE_PARAMS_STORAGE_KEY;
      localStorage.removeItem(KEY);
      const defaults = M.loadCaptureParams();
      check(
        'Empty storage loads new defaults',
        defaults.levelEnabled === true &&
          defaults.shutterSound === false &&
          defaults.developReveal === true &&
          defaults.hapticStrength === 'medium',
        JSON.stringify(defaults),
      );
      localStorage.setItem(KEY, JSON.stringify({ aspect: '16:9', timer: 5, grid: 'thirds' }));
      const oldRecord = M.loadCaptureParams();
      check(
        'Old record without new fields loads clean defaults',
        oldRecord.aspect === '16:9' &&
          oldRecord.grid === 'thirds' &&
          oldRecord.levelEnabled === true &&
          oldRecord.shutterSound === false &&
          oldRecord.developReveal === true &&
          oldRecord.hapticStrength === 'medium',
        JSON.stringify(oldRecord),
      );
      localStorage.setItem(
        KEY,
        JSON.stringify({
          aspect: '65:24',
          timer: 5,
          grid: 'golden',
          stillQuality: 'standard',
          levelEnabled: false,
          shutterSound: true,
          developReveal: false,
          hapticStrength: 'heavy',
          torch: true,
          fillLightMode: 'off',
        }),
      );
      const valid = M.loadCaptureParams();
      check(
        'Valid new fields persist; torch never persists',
        valid.aspect === '65:24' &&
          valid.grid === 'golden' &&
          valid.levelEnabled === false &&
          valid.shutterSound === true &&
          valid.developReveal === false &&
          valid.hapticStrength === 'heavy' &&
          valid.torch === false,
        JSON.stringify(valid),
      );
      localStorage.setItem(
        KEY,
        JSON.stringify({
          aspect: '99:1',
          grid: 'diagonal',
          levelEnabled: 'yes',
          shutterSound: 1,
          developReveal: null,
          hapticStrength: 'extreme',
        }),
      );
      const malformed = M.loadCaptureParams();
      check(
        'Malformed booleans / enums sanitize to defaults (booleans only when typeof boolean)',
        malformed.aspect === '4:3' &&
          malformed.grid === 'off' &&
          malformed.levelEnabled === true &&
          malformed.shutterSound === false &&
          malformed.developReveal === true &&
          malformed.hapticStrength === 'medium',
        JSON.stringify(malformed),
      );
      M.saveCaptureParams({
        ...M.DEFAULT_CAPTURE_PARAMS,
        aspect: '65:24',
        grid: 'golden',
        levelEnabled: false,
        shutterSound: true,
        developReveal: false,
        hapticStrength: 'light',
        torch: true,
      });
      const savedRaw = JSON.parse(localStorage.getItem(KEY) || '{}');
      check(
        'saveCaptureParams persists new fields, omits torch',
        savedRaw.aspect === '65:24' &&
          savedRaw.grid === 'golden' &&
          savedRaw.levelEnabled === false &&
          savedRaw.shutterSound === true &&
          savedRaw.developReveal === false &&
          savedRaw.hapticStrength === 'light' &&
          !('torch' in savedRaw),
        JSON.stringify(savedRaw),
      );
      const minimalCaps = {
        exposureMode: [],
        whiteBalanceMode: [],
        focusMode: [],
        torch: false,
        fillLightMode: [],
        imageCaptureAvailable: false,
      };
      const dirty = {
        ...M.DEFAULT_CAPTURE_PARAMS,
        aspect: 'bad',
        grid: 'diagonal',
        levelEnabled: 'yes',
        shutterSound: 1,
        developReveal: null,
        hapticStrength: 'extreme',
      };
      const sanitized = M.sanitizeCaptureParams(minimalCaps, dirty);
      check(
        'sanitizeCaptureParams validates new UI fields and reports changes',
        sanitized.params.aspect === '4:3' &&
          sanitized.params.grid === 'off' &&
          sanitized.params.levelEnabled === true &&
          sanitized.params.shutterSound === false &&
          sanitized.params.developReveal === true &&
          sanitized.params.hapticStrength === 'medium' &&
          sanitized.changed.includes('levelEnabled') &&
          sanitized.changed.includes('shutterSound') &&
          sanitized.changed.includes('developReveal') &&
          sanitized.changed.includes('hapticStrength') &&
          sanitized.changed.includes('grid') &&
          sanitized.changed.includes('aspect'),
        JSON.stringify(sanitized),
      );
      const dummyTrack = {
        getCapabilities: () => ({}),
        getSettings: () => ({
          exposureMode: 'continuous',
          whiteBalanceMode: 'continuous',
          focusMode: 'continuous',
          torch: false,
        }),
        applyConstraints: async () => {},
      };
      const dummyCaps = await M.probeCaptureCapabilities(dummyTrack);
      const reset = await M.resetCaptureParams(dummyTrack, dummyCaps, {
        ...M.DEFAULT_CAPTURE_PARAMS,
        aspect: '65:24',
        timer: 5,
        grid: 'golden',
        stillQuality: 'standard',
        levelEnabled: false,
        shutterSound: true,
        developReveal: false,
        hapticStrength: 'heavy',
      });
      check(
        'resetCaptureParams preserves all UI-only fields (incl. new ones)',
        reset.params.aspect === '65:24' &&
          reset.params.timer === 5 &&
          reset.params.grid === 'golden' &&
          reset.params.stillQuality === 'standard' &&
          reset.params.levelEnabled === false &&
          reset.params.shutterSound === true &&
          reset.params.developReveal === false &&
          reset.params.hapticStrength === 'heavy',
        JSON.stringify(reset.params),
      );
      const current = {
        ...M.DEFAULT_CAPTURE_PARAMS,
        aspect: '65:24',
        grid: 'golden',
        levelEnabled: false,
        shutterSound: true,
        developReveal: false,
        hapticStrength: 'heavy',
        stillQuality: 'standard',
        timer: 5,
      };
      const stale = {
        ...M.DEFAULT_CAPTURE_PARAMS,
        aspect: '4:3',
        grid: 'off',
        torch: true,
        exposureCompensation: 0.5,
      };
      const merged = M.mergeHardwareParams(current, stale);
      check(
        'mergeHardwareParams merges only hardware keys into latest UI prefs',
        merged.aspect === '65:24' &&
          merged.grid === 'golden' &&
          merged.levelEnabled === false &&
          merged.shutterSound === true &&
          merged.developReveal === false &&
          merged.hapticStrength === 'heavy' &&
          merged.stillQuality === 'standard' &&
          merged.timer === 5 &&
          merged.torch === true &&
          merged.exposureCompensation === 0.5,
        JSON.stringify(merged),
      );
      check(
        'didHardwareParamsChange ignores UI-only changes and detects hardware changes',
        M.didHardwareParamsChange(current, { ...current, aspect: '16:9', grid: 'off', timer: 0 }) === false &&
          M.didHardwareParamsChange(current, { ...current, torch: true }) === true,
      );
      localStorage.removeItem(KEY);
      return out;
    });
    for (const c of checks) log(c.name, c.ok, c.detail);

    await page.locator('.hm-card-capture').click();
    await page.waitForSelector('.cap-root', { timeout: 10000 });
    await waitLive(page);
    await page.waitForFunction(() => Boolean(window.__atelierCameraParams?.capabilities), null, {
      timeout: 5000,
    });
    await openSheet(page);
    await page.getByRole('button', { name: '手电筒' }).click();
    await page.getByRole('button', { name: '画幅 宽幅 65:24' }).click();
    await page.getByRole('button', { name: '网格 黄金螺旋' }).click();
    await page.getByRole('button', { name: '定时 5 秒' }).click();
    await page.getByRole('button', { name: '快门触感 重' }).click();
    await page.getByRole('button', { name: '水平仪' }).click();
    await page.waitForTimeout(900);
    const raceAfterHardware = await page.evaluate(() => ({
      params: window.__atelierCameraParams?.params,
      readback: window.__atelierCameraParams?.readback,
      calls: (window.__a67ApplyCalls || []).slice(),
    }));
    log(
      'Late hardware apply never overwrites newer UI-only preferences',
      raceAfterHardware.params?.torch === true &&
        raceAfterHardware.readback?.torch === true &&
        raceAfterHardware.params?.aspect === '65:24' &&
        raceAfterHardware.params?.grid === 'golden' &&
        raceAfterHardware.params?.timer === 5 &&
        raceAfterHardware.params?.hapticStrength === 'heavy' &&
        raceAfterHardware.params?.levelEnabled === false &&
        raceAfterHardware.calls.length === 1,
      JSON.stringify({
        params: raceAfterHardware.params,
        calls: raceAfterHardware.calls.length,
      }),
    );
    const callsBeforeUiOnly = raceAfterHardware.calls.length;
    await page.getByRole('button', { name: '快门声音' }).click();
    await page.getByRole('button', { name: '显影过渡' }).click();
    await page.getByRole('button', { name: '画质 标准' }).click();
    await page.waitForTimeout(500);
    const callsAfterUiOnly = await page.evaluate(() => (window.__a67ApplyCalls || []).length);
    log(
      'UI-only changes skip hardware apply calls',
      callsAfterUiOnly === callsBeforeUiOnly,
      `${callsBeforeUiOnly} -> ${callsAfterUiOnly}`,
    );
    await page.getByRole('button', { name: '恢复自动', exact: true }).click();
    await page.getByRole('button', { name: '定时 3 秒' }).click();
    await page.waitForTimeout(1100);
    const afterReset = await page.evaluate(() => window.__atelierCameraParams?.params);
    log(
      'Async reset merges hardware only and preserves latest UI preferences',
      afterReset?.torch === false &&
        afterReset?.exposureCompensation === null &&
        afterReset?.fillLightMode === 'off' &&
        afterReset?.aspect === '65:24' &&
        afterReset?.grid === 'golden' &&
        afterReset?.timer === 3 &&
        afterReset?.levelEnabled === false &&
        afterReset?.shutterSound === true &&
        afterReset?.developReveal === false &&
        afterReset?.hapticStrength === 'heavy' &&
        afterReset?.stillQuality === 'standard',
      JSON.stringify(afterReset),
    );
    await ctx.close();
  }

  /* ============================================================
     2. Guides off -> thirds -> golden + DOM-only pixel proof
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(deterministicStreamInit, { w: 640, h: 480 });
    const page = await ctx.newPage();
    watch(page, 'guides');
    await openCapture(page);
    await page.getByRole('button', { name: '原片直出' }).click();
    await page.waitForTimeout(200);
    log(
      'Guide off renders no grid/golden overlay',
      (await page.locator('.cap-grid').count()) === 0 &&
        (await page.locator('.cap-golden-svg').count()) === 0,
    );
    await openSheet(page);
    await page.getByRole('button', { name: '网格 三分线' }).click();
    await closeSheet(page);
    const thirds = await page.evaluate(() => {
      const grid = document.querySelector('.cap-grid');
      const lines = document.querySelectorAll('.cap-grid-line');
      if (!grid) return null;
      const r = grid.getBoundingClientRect();
      const root = document.querySelector('.cap-root')?.getBoundingClientRect();
      return {
        pointerEvents: getComputedStyle(grid).pointerEvents,
        lines: lines.length,
        matchesRoot: root && Math.abs(r.width - root.width) < 1 && Math.abs(r.height - root.height) < 1,
      };
    });
    log(
      'Thirds guide preserved (4 lines, pointer-events none)',
      thirds && thirds.pointerEvents === 'none' && thirds.lines === 4 && thirds.matchesRoot,
      JSON.stringify(thirds),
    );
    await openSheet(page);
    await page.getByRole('button', { name: '画幅 1:1' }).click();
    await page.getByRole('button', { name: '网格 黄金螺旋' }).click();
    await closeSheet(page);
    await page.waitForTimeout(200);
    const goldenDom = await page.evaluate(() => {
      const grid = document.querySelector('.cap-grid.is-golden');
      const frame = document.querySelector('.cap-crop-frame');
      const svg = document.querySelector('.cap-golden-svg');
      if (!grid || !frame || !svg) return null;
      const gr = grid.getBoundingClientRect();
      const fr = frame.getBoundingClientRect();
      const sr = svg.getBoundingClientRect();
      const boxes = [...svg.querySelectorAll('rect,line,path')].map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      });
      const allInside = boxes.every(
        (b) =>
          b.x >= sr.x - 1 &&
          b.y >= sr.y - 1 &&
          b.x + b.w <= sr.x + sr.width + 1 &&
          b.y + b.h <= sr.y + sr.height + 1,
      );
      return {
        ariaHidden: grid.getAttribute('aria-hidden'),
        pointerEvents: getComputedStyle(grid).pointerEvents,
        svgPointerEvents: getComputedStyle(svg).pointerEvents,
        overflow: getComputedStyle(grid).overflow,
        gridInsideFrame:
          Math.abs(gr.x - fr.x) < 1 &&
          Math.abs(gr.y - fr.y) < 1 &&
          Math.abs(gr.width - fr.width) < 1 &&
          Math.abs(gr.height - fr.height) < 1,
        frameRatio: fr.width / fr.height,
        subdivisions: Number(grid.getAttribute('data-subdivisions')),
        frameRects: svg.querySelectorAll('.cap-golden-frame').length,
        dividers: svg.querySelectorAll('.cap-golden-divider').length,
        arcs: svg.querySelectorAll('.cap-golden-arc').length,
        allInside,
      };
    });
    log(
      'Golden guide is DOM-only SVG clipped inside active crop frame',
      goldenDom &&
        goldenDom.ariaHidden === 'true' &&
        goldenDom.pointerEvents === 'none' &&
        goldenDom.svgPointerEvents === 'none' &&
        goldenDom.overflow === 'hidden' &&
        goldenDom.gridInsideFrame &&
        goldenDom.subdivisions >= 7 &&
        goldenDom.frameRects === 1 &&
        goldenDom.dividers >= 6 &&
        goldenDom.arcs >= 7 &&
        goldenDom.allInside,
      JSON.stringify(goldenDom),
    );
    const geometry = await page.evaluate(async () => {
      const G = await import('/src/camera/guides.ts');
      const phi = (1 + Math.sqrt(5)) / 2;
      const checkGeom = (w, h) => {
        const g = G.buildGoldenSpiralGeometry(w, h, 7);
        const insideFrame = g.squares.every(
          (s) =>
            s.x >= g.frame.x - 1e-6 &&
            s.y >= g.frame.y - 1e-6 &&
            s.x + s.w <= g.frame.x + g.frame.w + 1e-6 &&
            s.y + s.h <= g.frame.y + g.frame.h + 1e-6,
        );
        const arcsInside = g.arcs.every(
          (a) =>
            a.start.x >= g.frame.x - 1e-6 &&
            a.start.y >= g.frame.y - 1e-6 &&
            a.end.x <= g.frame.x + g.frame.w + 1e-6 &&
            a.end.y <= g.frame.y + g.frame.h + 1e-6,
        );
        // Uniform scale: square side ratios follow phi subdivision, not raw frame aspect.
        const centered = Math.abs(g.frame.x + g.frame.w / 2 - w / 2) < 1e-6 &&
          Math.abs(g.frame.y + g.frame.h / 2 - h / 2) < 1e-6;
        return {
          w,
          h,
          ratio: g.frame.w / g.frame.h,
          centered,
          squares: g.squares.length,
          arcs: g.arcs.length,
          insideFrame,
          arcsInside,
          spiralStartsM: g.spiralPath.startsWith('M '),
          phi,
        };
      };
      const square = checkGeom(390, 390);
      const panorama = checkGeom(390, 144);
      return { square, panorama };
    });
    log(
      'Golden spiral geometry: centered phi:1 rect, uniform scale, >=7 subdivisions, arcs inside',
      geometry.square &&
        geometry.panorama &&
        Math.abs(geometry.square.ratio - geometry.square.phi) < 1e-6 &&
        Math.abs(geometry.panorama.ratio - geometry.panorama.phi) < 1e-6 &&
        geometry.square.centered &&
        geometry.panorama.centered &&
        geometry.square.squares >= 7 &&
        geometry.panorama.squares >= 7 &&
        geometry.square.arcs >= 7 &&
        geometry.panorama.arcs >= 7 &&
        geometry.square.insideFrame &&
        geometry.panorama.insideFrame &&
        geometry.square.arcsInside &&
        geometry.panorama.arcsInside &&
        geometry.square.spiralStartsM &&
        geometry.panorama.spiralStartsM,
      JSON.stringify({ square: geometry.square, panorama: geometry.panorama }),
    );

    // Raw pixel proof: golden + spirit level overlay visible vs off.
    await page.evaluate(() => {
      const ev = new Event('deviceorientationabsolute');
      Object.defineProperty(ev, 'beta', { value: 90 });
      Object.defineProperty(ev, 'gamma', { value: 0 });
      window.dispatchEvent(ev);
    });
    await page.waitForSelector('.cap-level', { timeout: 3000 });
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const img = document.querySelector('.cap-result-img-wrap img');
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      window.__a67GuidePixels = {
        w: c.width,
        h: c.height,
        data: new Uint8ClampedArray(ctx.getImageData(0, 0, c.width, c.height).data),
      };
    });
    await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
    await waitLive(page);
    await openSheet(page);
    await page.getByRole('button', { name: '网格 关闭' }).click();
    await page.getByRole('button', { name: '水平仪' }).click();
    await closeSheet(page);
    await page.waitForTimeout(150);
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(300);
    const rawDiff = await page.evaluate(() => {
      const img = document.querySelector('.cap-result-img-wrap img');
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const cur = ctx.getImageData(0, 0, c.width, c.height).data;
      const prev = window.__a67GuidePixels;
      if (!prev || prev.w !== c.width || prev.h !== c.height) return { mismatch: true };
      let sum = 0;
      let max = 0;
      let count = 0;
      for (let i = 0; i < cur.length; i += 4) {
        for (let ch = 0; ch < 3; ch++) {
          const d = Math.abs(cur[i + ch] - prev.data[i + ch]);
          sum += d;
          if (d > max) max = d;
          count++;
        }
      }
      return { mismatch: false, mean: sum / count, max, w: c.width, h: c.height };
    });
    log(
      'Golden guide + spirit level never enter raw captured pixels',
      rawDiff && !rawDiff.mismatch && rawDiff.mean < 1.5 && rawDiff.max <= 12,
      JSON.stringify(rawDiff),
    );

    // Baked pixel proof: same look, same frozen seed, guides+level on vs off.
    await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
    await waitLive(page);
    await page.getByRole('button', { name: '直出外观：夜航' }).click();
    await page.waitForTimeout(200);
    await openSheet(page);
    await page.getByRole('button', { name: '网格 黄金螺旋' }).click();
    await page.getByRole('button', { name: '水平仪' }).click();
    await closeSheet(page);
    await page.evaluate(() => {
      window.__a67OrigNow = Date.now;
      Date.now = () => 1700000000123;
    });
    await dispatchOrientation(page, { beta: 90, gamma: 0, type: 'deviceorientationabsolute' });
    await page.waitForSelector('.cap-level', { timeout: 3000 });
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(350);
    await page.evaluate(() => {
      const img = document.querySelector('.cap-result-img-wrap img');
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      window.__a67BakedPixels = {
        w: c.width,
        h: c.height,
        data: new Uint8ClampedArray(ctx.getImageData(0, 0, c.width, c.height).data),
      };
    });
    await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
    await waitLive(page);
    await openSheet(page);
    await page.getByRole('button', { name: '网格 关闭' }).click();
    await page.getByRole('button', { name: '水平仪' }).click();
    await closeSheet(page);
    await page.waitForTimeout(150);
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(350);
    const bakedDiff = await page.evaluate(() => {
      const img = document.querySelector('.cap-result-img-wrap img');
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const cur = ctx.getImageData(0, 0, c.width, c.height).data;
      const prev = window.__a67BakedPixels;
      Date.now = window.__a67OrigNow;
      if (!prev || prev.w !== c.width || prev.h !== c.height) return { mismatch: true };
      let sum = 0;
      let max = 0;
      let count = 0;
      for (let i = 0; i < cur.length; i += 4) {
        for (let ch = 0; ch < 3; ch++) {
          const d = Math.abs(cur[i + ch] - prev.data[i + ch]);
          sum += d;
          if (d > max) max = d;
          count++;
        }
      }
      return { mismatch: false, mean: sum / count, max, w: c.width, h: c.height };
    });
    log(
      'Golden guide + spirit level never enter baked look pixels',
      bakedDiff && !bakedDiff.mismatch && bakedDiff.mean < 1.5 && bakedDiff.max <= 16,
      JSON.stringify(bakedDiff),
    );
    await ctx.close();
  }

  /* ============================================================
     3. Spirit level pure math + browser behavior
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    const page = await ctx.newPage();
    watch(page, 'spirit-unit');
    await gotoApp(page);
    const unit = await page.evaluate(async () => {
      const S = await import('/src/camera/useSpiritLevel.ts');
      const f = S.computeSpiritLevelRoll;
      return {
        a0: f(90, 0, 0),
        a90: f(90, 0, 90),
        a180: f(90, 0, 180),
        a270: f(90, 0, 270),
        aligned90: f(0, -90, 90),
        aligned270: f(0, 90, 270),
        tilted: f(80, 10, 0),
        flat: f(0, 0, 0),
        nearFlat: f(5, 5, 0),
        bad: f(Number.NaN, 0, 0),
      };
    });
    const near = (a, b, tol = 1e-4) => typeof a === 'number' && Math.abs(a - b) <= tol;
    log(
      'computeSpiritLevelRoll unit checks at 0/90/180/270 deg + flat/invalid',
      near(unit.a0, 0) &&
        near(unit.a90, -90) &&
        near(unit.a180, -180, 1e-3) &&
        near(unit.a270, 90) &&
        near(unit.aligned90, 0) &&
        near(unit.aligned270, 0) &&
        typeof unit.tilted === 'number' &&
        Math.abs(unit.tilted) > 1.5 &&
        unit.flat === null &&
        unit.nearFlat === null &&
        unit.bad === null,
      JSON.stringify(unit),
    );
    await ctx.close();
  }
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(deterministicStreamInit, { w: 640, h: 480 });
    const page = await ctx.newPage();
    watch(page, 'spirit-browser');
    await openCapture(page);
    log('Spirit level starts hidden (no event)', (await page.locator('.cap-level').count()) === 0);
    await dispatchOrientation(page, { beta: 90, gamma: 0, type: 'deviceorientationabsolute' });
    await page.waitForSelector('.cap-level', { timeout: 3000 });
    const alignedState = await page.evaluate(() => {
      const el = document.querySelector('.cap-level');
      return {
        aligned: el?.getAttribute('data-level-aligned'),
        text: el?.textContent?.trim() ?? '',
        pointerEvents: el ? getComputedStyle(el).pointerEvents : null,
        ariaHidden: el?.getAttribute('aria-hidden'),
      };
    });
    log(
      'Aligned device shows level 0.0° with data-level-aligned=true (non-interactive)',
      alignedState.aligned === 'true' &&
        alignedState.text.includes('0.0°') &&
        alignedState.pointerEvents === 'none' &&
        alignedState.ariaHidden === 'true',
      JSON.stringify(alignedState),
    );
    await dispatchOrientation(page, { beta: 80, gamma: 10, type: 'deviceorientationabsolute' });
    await page.waitForFunction(
      () => document.querySelector('.cap-level')?.getAttribute('data-level-aligned') === 'false',
      null,
      { timeout: 3000 },
    );
    const tiltedState = await page.evaluate(async () => {
      const S = await import('/src/camera/useSpiritLevel.ts');
      const expected = S.computeSpiritLevelRoll(80, 10, 0).toFixed(1);
      const el = document.querySelector('.cap-level');
      return { text: el?.textContent?.trim() ?? '', aligned: el?.getAttribute('data-level-aligned'), expected };
    });
    log(
      'Tilted device shows 1-decimal angle and data-level-aligned=false',
      tiltedState.aligned === 'false' && tiltedState.text.includes(`${tiltedState.expected}°`),
      JSON.stringify(tiltedState),
    );
    // Absolute primary remains preferred over relative fallback.
    await dispatchOrientation(page, { beta: 80, gamma: 10, type: 'deviceorientation' });
    await page.waitForTimeout(120);
    const stillAligned = await page.evaluate(
      () => document.querySelector('.cap-level')?.getAttribute('data-level-aligned'),
    );
    log(
      'deviceorientationabsolute is preferred as primary source',
      stillAligned === 'false',
      `aligned=${stillAligned}`,
    );
    await dispatchOrientation(page, { beta: 0, gamma: 0, type: 'deviceorientationabsolute' });
    await page.waitForSelector('.cap-level', { state: 'detached', timeout: 2000 });
    log('Flat device (hypot < 0.25) hides level immediately', true);
    await dispatchOrientation(page, { beta: 90, gamma: 0, type: 'deviceorientationabsolute' });
    await page.waitForSelector('.cap-level', { timeout: 2000 });
    const shownAt = Date.now();
    await page.waitForSelector('.cap-level', { state: 'detached', timeout: 7500 });
    const hiddenAfter = Date.now() - shownAt;
    log(
      'Spirit level auto-hides after ~5s without valid events',
      hiddenAfter >= 4500 && hiddenAfter <= 7000,
      `elapsed=${hiddenAfter}ms`,
    );
    await dispatchOrientation(page, { beta: 90, gamma: 0, type: 'deviceorientationabsolute' });
    await page.waitForSelector('.cap-level', { timeout: 2000 });
    await openSheet(page);
    await page.getByRole('button', { name: '水平仪' }).click();
    await page.waitForSelector('.cap-level', { state: 'detached', timeout: 2000 });
    await dispatchOrientation(page, { beta: 90, gamma: 0, type: 'deviceorientationabsolute' });
    await page.waitForTimeout(150);
    log(
      'Toggling level off hides immediately and ignores events',
      (await page.locator('.cap-level').count()) === 0,
    );
    await closeSheet(page);
    const storedSensor = await page.evaluate(() =>
      JSON.stringify(Object.fromEntries(Object.entries(localStorage))),
    );
    log(
      'Sensor readings are never persisted',
      !/"beta"|"gamma"|"alpha"|"roll"/i.test(storedSensor),
    );
    // Level hidden when non-live (result).
    await page.getByRole('button', { name: '原片直出' }).click();
    await openSheet(page);
    await page.getByRole('button', { name: '水平仪' }).click();
    await closeSheet(page);
    await dispatchOrientation(page, { beta: 90, gamma: 0, type: 'deviceorientationabsolute' });
    await page.waitForSelector('.cap-level', { timeout: 2000 });
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    log(
      'Spirit level hidden when non-live (result phase)',
      (await page.locator('.cap-level').count()) === 0,
    );
    await ctx.close();
  }
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(deterministicStreamInit, { w: 640, h: 480 });
    await ctx.addInitScript(permissionMockInit, { initialMode: 'denied' });
    const page = await ctx.newPage();
    watch(page, 'spirit-ios');
    await gotoApp(page);
    const seeded = await page.evaluate(() => window.__a67Perm);
    await page.locator('.hm-card-capture').click();
    await page.waitForSelector('.cap-root', { timeout: 10000 });
    await waitLive(page);
    await page.waitForTimeout(300);
    const callsOnMount = await page.evaluate(() => window.__a67Perm.calls);
    log(
      'iOS DeviceOrientationEvent.requestPermission is not called on mount/effect',
      Boolean(seeded) && callsOnMount === 0,
      `seeded=${JSON.stringify(seeded)} calls=${callsOnMount}`,
    );
    await openSheet(page);
    await page.getByRole('button', { name: '水平仪' }).click();
    const callsAfterEnable = await page.evaluate(() => window.__a67Perm.calls);
    await page.waitForTimeout(200);
    const afterDenied = await page.evaluate(() => ({
      calls: window.__a67Perm.calls,
      level: Boolean(document.querySelector('.cap-level')),
      params: window.__atelierCameraParams?.params?.levelEnabled,
    }));
    log(
      'Enable-level gesture calls requestPermission synchronously; denial stays silent/hidden',
      callsAfterEnable === 1 &&
        afterDenied.calls === 1 &&
        !afterDenied.level &&
        afterDenied.params === true,
      JSON.stringify(afterDenied),
    );
    await page.getByRole('button', { name: '水平仪' }).click();
    await page.evaluate(() => {
      window.__a67Perm.mode = 'throw';
    });
    await page.getByRole('button', { name: '水平仪' }).click();
    await page.waitForTimeout(150);
    const afterThrow = await page.evaluate(() => ({
      calls: window.__a67Perm.calls,
      level: Boolean(document.querySelector('.cap-level')),
    }));
    log(
      'Permission request errors are swallowed silently',
      afterThrow.calls === 2 && !afterThrow.level,
      JSON.stringify(afterThrow),
    );
    await page.getByRole('button', { name: '水平仪' }).click();
    await page.evaluate(() => {
      window.__a67Perm.mode = 'granted';
    });
    await page.getByRole('button', { name: '水平仪' }).click();
    await closeSheet(page);
    await dispatchOrientation(page, { beta: 90, gamma: 0, type: 'deviceorientationabsolute' });
    await page.waitForSelector('.cap-level', { timeout: 2500 });
    log(
      'Granted permission attaches listeners and shows aligned level',
      (await page.locator('.cap-level').getAttribute('data-level-aligned')) === 'true',
    );
    await ctx.close();
  }

  /* ============================================================
     4. 65:24 panorama: live still, WYSIWYG, album/system fallbacks,
        handoff to Frame Studio, motion 1280x472
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(deterministicStreamInit, { w: 640, h: 480 });
    const page = await ctx.newPage();
    watch(page, 'pano-live-landscape');
    await openCapture(page);
    await page.getByRole('button', { name: '原片直出' }).click();
    await page.waitForTimeout(150);
    await setAspect(page, '宽幅 65:24');
    await page.waitForTimeout(250);
    const viewfinder = await page.evaluate(() => {
      const frame = document.querySelector('.cap-crop-frame');
      const video = document.querySelector('.cap-video');
      const canvas = document.querySelector('.cap-preview');
      if (!frame || !video) return null;
      const fr = frame.getBoundingClientRect();
      const vr = video.getBoundingClientRect();
      const vcs = getComputedStyle(video);
      return {
        frame: { x: fr.x, y: fr.y, w: fr.width, h: fr.height },
        ratio: fr.width / fr.height,
        video: { x: vr.x, y: vr.y, w: vr.width, h: vr.height },
        objectFit: vcs.objectFit,
        framed: video.getAttribute('data-framed'),
        canvasHasStyle: Boolean(canvas?.getAttribute('style')),
        matches:
          Math.abs(vr.x - fr.x) < 1 &&
          Math.abs(vr.y - fr.y) < 1 &&
          Math.abs(vr.width - fr.width) < 1 &&
          Math.abs(vr.height - fr.height) < 1,
      };
    });
    log(
      '65:24 viewfinder video box matches exact crop frame (no double crop)',
      viewfinder &&
        Math.abs(viewfinder.ratio - 65 / 24) < 0.02 &&
        viewfinder.objectFit === 'cover' &&
        viewfinder.framed === 'true' &&
        viewfinder.canvasHasStyle &&
        viewfinder.matches,
      JSON.stringify(viewfinder),
    );
    await page.waitForTimeout(300);
    const viewShot = await page.locator('.cap-video').screenshot();
    const viewColors = await analyzeBuffer(viewShot);
    log(
      '65:24 landscape viewfinder shows centered horizontal crop landmarks',
      viewColors.w > 0 &&
        isOrange(viewColors.center) &&
        isGreen(viewColors.left) &&
        isYellow(viewColors.right) &&
        isDark(viewColors.top) &&
        isDark(viewColors.bottom),
      JSON.stringify(viewColors),
    );
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(300);
    const resultColors = await analyzeResult(page);
    log(
      '65:24 live still from 640x480 fixture is 640x236 with visible centered landmarks',
      resultColors &&
        resultColors.w === 640 &&
        resultColors.h === 236 &&
        Math.abs(resultColors.w / resultColors.h - 65 / 24) < 0.03 &&
        landmarksOk(resultColors),
      JSON.stringify(resultColors),
    );
    // Handoff to Frame Studio.
    await page.getByRole('button', { name: '给这张直出加边框' }).click();
    await page.waitForSelector('.frame-screen', { timeout: 10000 });
    await page.waitForTimeout(1400);
    const frameMeta = await page.locator('.fr-source-wrap .fr-sec-meta').innerText();
    const frameCaptureSettings = await page.locator('.fr-capture-settings').innerText();
    log(
      '65:24 capture hands off to Frame Studio with captureSettings aspect preserved',
      frameMeta.includes('直拍原片') &&
        frameCaptureSettings.includes('画幅 65:24') &&
        (await page.locator('.fr-source.is-active').count()) === 1,
      `${frameMeta.replace(/\n/g, ' ')} / ${frameCaptureSettings}`,
    );
    await ctx.close();
  }
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(deterministicStreamInit, { w: 480, h: 640 });
    const page = await ctx.newPage();
    watch(page, 'pano-live-portrait-motion');
    await openCapture(page);
    await page.getByRole('button', { name: '原片直出' }).click();
    await page.waitForTimeout(150);
    await setAspect(page, '宽幅 65:24');
    await page.waitForTimeout(200);
    const viewfinderPortrait = await page.evaluate(() => {
      const frame = document.querySelector('.cap-crop-frame');
      const video = document.querySelector('.cap-video');
      if (!frame || !video) return null;
      const fr = frame.getBoundingClientRect();
      const vr = video.getBoundingClientRect();
      return {
        ratio: fr.width / fr.height,
        matches:
          Math.abs(vr.x - fr.x) < 1 &&
          Math.abs(vr.y - fr.y) < 1 &&
          Math.abs(vr.width - fr.width) < 1 &&
          Math.abs(vr.height - fr.height) < 1,
      };
    });
    log(
      '65:24 portrait video viewfinder frame stays horizontal (65:24) with exact box',
      viewfinderPortrait &&
        Math.abs(viewfinderPortrait.ratio - 65 / 24) < 0.02 &&
        viewfinderPortrait.matches,
      JSON.stringify(viewfinderPortrait),
    );
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(300);
    const portraitColors = await analyzeResult(page);
    log(
      '65:24 live still from 480x640 fixture is 480x177 horizontal panorama with landmarks',
      portraitColors &&
        portraitColors.w === 480 &&
        portraitColors.h === 177 &&
        Math.abs(portraitColors.w / portraitColors.h - 65 / 24) < 0.03 &&
        landmarksOk(portraitColors),
      JSON.stringify(portraitColors),
    );
    // Motion capture at 65:24 from the same portrait fixture.
    await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
    await waitLive(page);
    await page.locator('.cap-motion-toggle').click();
    await page.waitForFunction(
      () => document.querySelector('.cap-motion-toggle')?.getAttribute('aria-pressed') === 'true',
      null,
      { timeout: 3000 },
    );
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-motion-progress', { timeout: 4000 });
    await page.waitForSelector('.cap-result', { timeout: 25000 });
    await page.waitForTimeout(450);
    const motionDebug = await page.evaluate(() => window.__atelierMotionDebug ?? null);
    const motionMeta = await page.locator('.cap-result-motion-meta').innerText();
    log(
      '65:24 motion capture uses fixed even 1280x472 output',
      motionDebug &&
        motionDebug.width === 1280 &&
        motionDebug.height === 472 &&
        motionDebug.dimensions?.width === 1280 &&
        motionDebug.dimensions?.height === 472 &&
        motionDebug.mime?.startsWith('video/') &&
        motionDebug.renderedFrames >= 15 &&
        motionMeta.includes('1280×472'),
      JSON.stringify({ debug: motionDebug, meta: motionMeta }),
    );
    await ctx.close();
  }
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem(
          'atelier67.captureParams.v1',
          JSON.stringify({
            aspect: '65:24',
            timer: 0,
            grid: 'off',
            stillQuality: 'high',
            levelEnabled: true,
            shutterSound: false,
            developReveal: true,
            hapticStrength: 'medium',
          }),
        );
      } catch {
        /* noop */
      }
      Object.defineProperty(navigator, 'mediaDevices', {
        value: { getUserMedia: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) },
        configurable: true,
      });
    });
    const page = await ctx.newPage();
    watch(page, 'pano-fallbacks');
    await gotoApp(page);
    await page.locator('.hm-card-capture').click();
    await page.waitForSelector('.cap-error-card', { timeout: 12000 });
    const landscapeFixture = await makeFixturePng(640, 480);
    await page
      .locator('input.cap-file[aria-label="从相册选一张"]')
      .setInputFiles({ name: 'landscape-65x24.png', mimeType: 'image/png', buffer: landscapeFixture });
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(300);
    const albumColors = await analyzeResult(page);
    const albumSub = await page.locator('.cap-result-sub').innerText();
    log(
      '65:24 album fallback crops 640x480 fixture to 640x236 with landmarks',
      albumColors &&
        albumColors.w === 640 &&
        albumColors.h === 236 &&
        Math.abs(albumColors.w / albumColors.h - 65 / 24) < 0.03 &&
        landmarksOk(albumColors) &&
        albumSub.includes('手机相册'),
      JSON.stringify({ colors: albumColors, sub: albumSub }),
    );
    await page.locator('.cap-result-done').click();
    await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
    await page.locator('.hm-card-capture').click();
    await page.waitForSelector('.cap-error-card', { timeout: 12000 });
    const portraitFixture = await makeFixturePng(480, 640);
    await page
      .locator('input.cap-file[aria-label="用系统相机拍"]')
      .setInputFiles({ name: 'portrait-65x24.png', mimeType: 'image/png', buffer: portraitFixture });
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(300);
    const systemColors = await analyzeResult(page);
    const systemSub = await page.locator('.cap-result-sub').innerText();
    log(
      '65:24 system-camera fallback crops 480x640 fixture to 480x177 with landmarks',
      systemColors &&
        systemColors.w === 480 &&
        systemColors.h === 177 &&
        Math.abs(systemColors.w / systemColors.h - 65 / 24) < 0.03 &&
        landmarksOk(systemColors) &&
        systemSub.includes('手机摄像头'),
      JSON.stringify({ colors: systemColors, sub: systemSub }),
    );
    await page.locator('.cap-result-done').click();
    await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
    await page.locator('.hm-card-capture').click();
    await page.waitForSelector('.cap-error-card', { timeout: 12000 });
    await page.locator('input.cap-file[aria-label="从相册选一张"]').setInputFiles({
      name: 'broken-65x24.png',
      mimeType: 'image/png',
      buffer: Buffer.from('not-a-real-image'),
    });
    await page.waitForSelector('.cap-error-card', { timeout: 12000 });
    await page.waitForTimeout(300);
    const errorText = (await page.locator('.cap-error-card').innerText()).replace(/\n/g, ' / ');
    log(
      '65:24 fallback errors honestly on undecodable input (never returns uncropped image)',
      (await page.locator('.cap-result').count()) === 0 &&
        /读取照片失败|无法解码|图片加载失败/.test(errorText),
      errorText.slice(0, 180),
    );
    await ctx.close();
  }

  /* ============================================================
     5. Ritual: sound OFF default, WebAudio, haptics, develop reveal
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(deterministicStreamInit, { w: 640, h: 480 });
    await ctx.addInitScript(audioMockInit);
    const page = await ctx.newPage();
    watch(page, 'ritual');
    await openCapture(page);
    await page.getByRole('button', { name: '原片直出' }).click();
    await page.waitForTimeout(150);
    const ritualDefaults = await page.evaluate(() => ({
      params: window.__atelierCameraParams?.params,
      audio: window.__a67Audio,
    }));
    log(
      'Ritual defaults: shutter sound OFF, develop reveal ON, haptic medium; no AudioContext on mount',
      ritualDefaults.params?.shutterSound === false &&
        ritualDefaults.params?.developReveal === true &&
        ritualDefaults.params?.hapticStrength === 'medium' &&
        ritualDefaults.audio.constructed === 0,
      JSON.stringify({ params: ritualDefaults.params, constructed: ritualDefaults.audio.constructed }),
    );
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(300);
    const afterSilentShot = await page.evaluate(() => ({
      audio: window.__a67Audio,
      developClass: document.querySelector('.cap-result-img-wrap')?.classList.contains('is-develop-reveal'),
      animName: getComputedStyle(document.querySelector('.cap-result-img-wrap img')).animationName,
      animDuration: getComputedStyle(document.querySelector('.cap-result-img-wrap img')).animationDuration,
      actionsEnabled: !document.querySelector('.cap-result-actions .btn')?.disabled,
    }));
    log(
      'Default sound OFF never constructs AudioContext; developing reveal class + 520ms animation present',
      afterSilentShot.audio.constructed === 0 &&
        afterSilentShot.developClass === true &&
        afterSilentShot.animName.includes('cap-develop-reveal') &&
        afterSilentShot.animDuration === '0.52s' &&
        afterSilentShot.actionsEnabled === true,
      JSON.stringify(afterSilentShot),
    );
    log(
      'Developing reveal never blocks result actions',
      afterSilentShot.actionsEnabled === true,
    );
    // Toggle sound + haptics + reveal off; verify persistence.
    await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
    await waitLive(page);
    await openSheet(page);
    await page.getByRole('button', { name: '快门声音' }).click();
    await page.getByRole('button', { name: '快门触感 重' }).click();
    await page.waitForTimeout(150);
    const storedRitual = await page.evaluate(() => {
      const raw = localStorage.getItem('atelier67.captureParams.v1');
      return raw ? JSON.parse(raw) : null;
    });
    const beforeGestureAudio = await page.evaluate(() => window.__a67Audio.constructed);
    log(
      'Sound/haptics toggles persist and do not create AudioContext before shutter gesture',
      storedRitual?.shutterSound === true &&
        storedRitual?.hapticStrength === 'heavy' &&
        beforeGestureAudio === 0,
      JSON.stringify({ stored: storedRitual, constructed: beforeGestureAudio }),
    );
    await closeSheet(page);
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(300);
    const afterSoundShot = await page.evaluate(() => window.__a67Audio);
    log(
      'Shutter gesture creates/resumes AudioContext once and plays synthesized noise + click',
      afterSoundShot.constructed === 1 &&
        afterSoundShot.resumed >= 1 &&
        afterSoundShot.oscillators >= 1 &&
        afterSoundShot.oscStarts >= 1 &&
        afterSoundShot.bufferSources >= 1 &&
        afterSoundShot.buffers >= 1,
      JSON.stringify(afterSoundShot),
    );
    // Developing reveal disabled -> class omitted.
    await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
    await waitLive(page);
    await openSheet(page);
    await page.getByRole('button', { name: '显影过渡' }).click();
    await page.getByRole('button', { name: '定时 3 秒' }).click();
    await closeSheet(page);
    // Countdown complete: prepare on click, play only at exposure.
    const oscBeforeCountdown = await page.evaluate(() => window.__a67Audio.oscillators);
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-countdown', { timeout: 3000 });
    await page.waitForTimeout(800);
    const oscDuringCountdown = await page.evaluate(() => window.__a67Audio.oscillators);
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(250);
    const afterCountdown = await page.evaluate(() => ({
      audio: window.__a67Audio,
      developClass: document.querySelector('.cap-result-img-wrap')?.classList.contains('is-develop-reveal'),
    }));
    log(
      'Countdown prepares on gesture and plays only at exposure; reveal class omitted when disabled',
      oscDuringCountdown === oscBeforeCountdown &&
        afterCountdown.audio.oscillators === oscBeforeCountdown + 1 &&
        afterCountdown.developClass === false,
      JSON.stringify({
        before: oscBeforeCountdown,
        during: oscDuringCountdown,
        after: afterCountdown.audio.oscillators,
        developClass: afterCountdown.developClass,
      }),
    );
    // Countdown cancel never plays; then dispose on close.
    await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
    await waitLive(page);
    const oscBeforeCancel = await page.evaluate(() => window.__a67Audio.oscillators);
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-countdown', { timeout: 3000 });
    await page.getByRole('button', { name: '取消倒计时' }).click();
    await page.waitForSelector('.cap-countdown', { state: 'detached', timeout: 3000 });
    await page.waitForTimeout(3200);
    const afterCancel = await page.evaluate(() => ({
      audio: window.__a67Audio,
      result: Boolean(document.querySelector('.cap-result')),
    }));
    log(
      'Cancelled countdown never plays shutter sound',
      afterCancel.audio.oscillators === oscBeforeCancel && afterCancel.result === false,
      JSON.stringify({ before: oscBeforeCancel, after: afterCancel.audio.oscillators, result: afterCancel.result }),
    );
    // Reduced motion: re-enable reveal, emulate reduce.
    await openSheet(page);
    await page.getByRole('button', { name: '显影过渡' }).click();
    await page.getByRole('button', { name: '定时 关闭' }).click();
    await closeSheet(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 20000 });
    await page.waitForTimeout(200);
    const reduced = await page.evaluate(() => {
      const wrap = document.querySelector('.cap-result-img-wrap');
      const img = wrap?.querySelector('img');
      const cs = img ? getComputedStyle(img) : null;
      return {
        developClass: wrap?.classList.contains('is-develop-reveal'),
        animationName: cs?.animationName,
        filter: cs?.filter,
      };
    });
    log(
      'prefers-reduced-motion wins: animation-name none + filter none',
      reduced.developClass === true &&
        reduced.animationName === 'none' &&
        reduced.filter === 'none',
      JSON.stringify(reduced),
    );
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.locator('.cap-result-done').click();
    await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
    await page.waitForTimeout(300);
    const disposed = await page.evaluate(() => window.__a67Audio);
    log(
      'Closing capture disposes AudioContext',
      disposed.closed >= 1,
      JSON.stringify(disposed),
    );
    const source = readFileSync(resolve('src/screens/CaptureScreen.tsx'), 'utf8');
    const triggerBlock = source.slice(
      source.indexOf('const triggerShutter'),
      source.indexOf('const handleFallbackFile'),
    );
    log(
      'Shutter haptic uses 3-tier snapshot strength without fixed medium duplicate',
      source.includes('haptic(snapshot.params.hapticStrength)') &&
        !triggerBlock.includes("haptic('medium')") &&
        !triggerBlock.includes('haptic("medium")'),
      'CaptureScreen trigger wiring',
    );
    await ctx.close();
  }

  /* ============================================================
     6. Compliance scan + R4 copy + 375/390 overflow + controls
     ============================================================ */
  {
    const TEXT_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.json', '.html', '.css', '.md', '.txt', '.csv', '.svg']);
    const FORBIDDEN_RE = /HASSELBLAD|XPAN|X2D|LUNA|Hassle-Kam|Hassle Kam|Leica|LiveArt/i;
    const walk = (dir) => {
      const out = [];
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walk(p));
        else if (TEXT_EXT.has(extname(entry.name).toLowerCase())) out.push(p);
      }
      return out;
    };
    const files = [...walk(resolve('src')), ...walk(resolve('public'))];
    const hits = [];
    let copyJoined = '';
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      if (file.startsWith(resolve('src'))) copyJoined += text;
      const lines = text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        if (FORBIDDEN_RE.test(lines[i])) hits.push(`${file}:${i + 1}`);
      }
    }
    log(
      'Recursive case-insensitive scan: zero forbidden third-party names in src/ and public/',
      hits.length === 0,
      hits.slice(0, 5).join(', ') || `${files.length} text files clean`,
    );
    log(
      'R4 copy preservation: 复框 · 只装框，不再调色 / 给这张照片加边框 / 给这张直出加边框',
      copyJoined.includes('复框 · 只装框，不再调色') &&
        copyJoined.includes('给这张照片加边框') &&
        copyJoined.includes('给这张直出加边框'),
    );

    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(deterministicStreamInit, { w: 640, h: 480 });
    const page = await ctx.newPage();
    watch(page, 'layout-compliance');
    await openCapture(page);
    for (const vp of [
      { width: 375, height: 834 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(200);
      const base = await page.evaluate(() => ({
        docW: document.documentElement.scrollWidth,
        vw: window.innerWidth,
      }));
      log(
        `Capture live has zero horizontal overflow at ${vp.width}x${vp.height}`,
        base.docW === vp.width && base.vw === vp.width,
        JSON.stringify(base),
      );
      await openSheet(page);
      const sheet = await page.evaluate(() => {
        const root = document.querySelector('.cap-params-sheet');
        const body = document.querySelector('.cap-param-body');
        const controls = [...document.querySelectorAll('.cap-param-seg, .cap-param-toggle')].map((el) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
        });
        const labels = [...document.querySelectorAll('.cap-param-group b, .cap-param-group [role="group"]')].map(
          (el) => el.textContent ?? '',
        );
        return {
          docW: document.documentElement.scrollWidth,
          vw: window.innerWidth,
          sheetLeft: root?.getBoundingClientRect().left,
          sheetRight: root?.getBoundingClientRect().right,
          bodyOverflow: body ? body.scrollWidth - body.clientWidth : 99,
          controlsInside: controls.every(
            (c) => c.left >= -0.5 && c.right <= window.innerWidth + 0.5,
          ),
          controlsWrapped: controls.length >= 18,
          hasLevel: document.querySelector('button[aria-label="水平仪"]') !== null,
          hasSound: document.querySelector('button[aria-label="快门声音"]') !== null,
          hasReveal: document.querySelector('button[aria-label="显影过渡"]') !== null,
          hasHaptic: ['轻', '中', '重'].every((l) =>
            [...document.querySelectorAll('button[aria-label^="快门触感"]')].some((b) =>
              (b.getAttribute('aria-label') ?? '').includes(l),
            ),
          ),
          has65: Boolean(document.querySelector('button[aria-label="画幅 宽幅 65:24"]')),
          hasGolden: Boolean(document.querySelector('button[aria-label="网格 黄金螺旋"]')),
          labels: labels.slice(0, 30),
        };
      });
      log(
        `Params sheet wraps cleanly with zero horizontal overflow at ${vp.width}x${vp.height}`,
        sheet.docW === vp.width &&
          sheet.vw === vp.width &&
          sheet.sheetLeft >= -0.5 &&
          sheet.sheetRight <= vp.width + 0.5 &&
          sheet.bodyOverflow <= 1 &&
          sheet.controlsInside &&
          sheet.controlsWrapped &&
          sheet.hasLevel &&
          sheet.hasSound &&
          sheet.hasReveal &&
          sheet.hasHaptic &&
          sheet.has65 &&
          sheet.hasGolden,
        JSON.stringify({
          docW: sheet.docW,
          bodyOverflow: sheet.bodyOverflow,
          sheet: [sheet.sheetLeft, sheet.sheetRight],
          controlsInside: sheet.controlsInside,
          controls: sheet.controlsWrapped,
          flags: [sheet.hasLevel, sheet.hasSound, sheet.hasReveal, sheet.hasHaptic, sheet.has65, sheet.hasGolden],
        }),
      );
      await closeSheet(page);
    }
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
