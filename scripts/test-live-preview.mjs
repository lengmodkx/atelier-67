/**
 * Issue #2 / R2 · 实时滤镜预览验收
 * 运行：先 `npm run dev`（5173），再 `node scripts/test-live-preview.mjs`
 *
 * 覆盖：
 *  A. 渲染器确定性色差（WebGL2 3D-LUT strip vs CPU renderRgbaBuffer）、方向、暗角、颗粒
 *  B. 预览 vs 成片管线一致性（零颗粒 / 同尺寸 / 同 look，允许 JPEG 损失）
 *  C. 实时取景集成：外观 / 强度 / 原片隐藏恢复 / 按住对比原片（pointer + 键盘）/
 *     可见性暂停恢复 / 前后摄镜像与成片一致 / 重拍与关闭清理
 *  D. WebGL 不可用 → CPU 回退；WebGL + 2D 都失败 → off，保留原片取景且快门可用
 */
import { chromium } from 'playwright-core';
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

/* ---------- deterministic canvas-stream camera ---------- */
const deterministicStreamInit = () => {
  window.__a67Streams = [];
  const makeStream = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const c = canvas.getContext('2d');
    const draw = () => {
      // Left half bright, right half dark; top brighter than bottom. Asymmetric on both axes.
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
};

const disableWebGlInit = () => {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null;
    return orig.call(this, type, ...rest);
  };
};

const disablePreviewRendererInit = () => {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null;
    if (type === '2d' && this.classList && this.classList.contains('cap-preview')) return null;
    return orig.call(this, type, ...rest);
  };
};

const trackFakeCameraStreamsInit = () => {
  window.__a67Streams = [];
  const md = navigator.mediaDevices;
  if (md && typeof md.getUserMedia === 'function') {
    const orig = md.getUserMedia.bind(md);
    md.getUserMedia = async (constraints) => {
      const stream = await orig(constraints);
      window.__a67Streams.push(stream);
      return stream;
    };
  }
};

/* ---------- shared helpers ---------- */
async function openCapture(page) {
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(4200);
  await page.locator('.hm-card-capture').click();
  await page.waitForSelector('.cap-root', { timeout: 10000 });
  await page.waitForFunction(
    () => {
      const v = document.querySelector('.cap-video');
      return v && v.readyState >= 2 && v.videoWidth > 0 && !v.paused;
    },
    null,
    { timeout: 20000 },
  );
}

const debugStats = (page) =>
  page.evaluate(() => {
    const s = window.__atelierLivePreview;
    if (!s) return null;
    return {
      mode: s.mode,
      fps: s.fps,
      width: s.width,
      height: s.height,
      renderedFrames: s.renderedFrames,
      reason: s.reason,
      hasReason: 'reason' in s,
    };
  });

async function waitPreviewVisible(page, timeout = 25000) {
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector('.cap-preview');
      const stats = window.__atelierLivePreview;
      if (!canvas || !stats) return false;
      const hidden =
        canvas.classList.contains('is-hidden') || getComputedStyle(canvas).visibility === 'hidden';
      return !hidden && stats.mode !== 'off' && stats.renderedFrames > 0;
    },
    null,
    { timeout },
  );
}

async function waitFramesAdvance(page, delta = 1, timeout = 8000) {
  const start = await page.evaluate(() => window.__atelierLivePreview?.renderedFrames ?? 0);
  await page.waitForFunction(
    ({ start, delta }) => (window.__atelierLivePreview?.renderedFrames ?? 0) >= start + delta,
    { start, delta },
    { timeout },
  );
  const end = await page.evaluate(() => window.__atelierLivePreview?.renderedFrames ?? 0);
  return { start, end };
}

const previewState = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('.cap-preview');
    const video = document.querySelector('.cap-video');
    const btn = document.querySelector('.cap-compare-btn');
    const stats = window.__atelierLivePreview;
    return {
      previewHidden:
        !canvas ||
        canvas.classList.contains('is-hidden') ||
        getComputedStyle(canvas).visibility === 'hidden',
      previewVisibility: canvas ? getComputedStyle(canvas).visibility : null,
      videoVisibility: video ? getComputedStyle(video).visibility : null,
      statusText: document.querySelector('.cap-preview-status')?.textContent ?? '',
      statusKind: document.querySelector('.cap-preview-status')?.getAttribute('data-live-status') ?? '',
      pressed: btn?.getAttribute('aria-pressed') ?? null,
      heldClass: btn?.classList.contains('is-held') ?? false,
      result: Boolean(document.querySelector('.cap-result')),
      processing: Boolean(document.querySelector('.cap-processing')),
      shutterDisabled: document.querySelector('.cap-shutter')?.disabled ?? null,
      frames: stats?.renderedFrames ?? -1,
      mode: stats?.mode ?? 'none',
      title: document.querySelector('.cap-top-title')?.innerText ?? '',
      meta: document.querySelector('.cap-live-meta')?.innerText ?? '',
      looks: [...document.querySelectorAll('.cap-looks .cap-look')].map((el) => el.getAttribute('aria-label')),
      hint: document.querySelector('.cap-look-hint')?.textContent ?? '',
      legal: document.querySelector('.cap-legal')?.textContent ?? '',
    };
  });

const snapshotPreview = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('.cap-preview');
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const w = canvas.width;
    const h = canvas.height;
    const data = ctx.getImageData(0, 0, w, h).data;
    window.__a67PrevPreview = { w, h, data: new Uint8ClampedArray(data) };
    return { w, h };
  });

const diffPreviewSnapshot = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('.cap-preview');
    const prev = window.__a67PrevPreview;
    if (!canvas || !prev) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const w = canvas.width;
    const h = canvas.height;
    if (w !== prev.w || h !== prev.h) {
      return { resized: true, mean: 255, max: 255, changedRatio: 1, w, h };
    }
    const data = ctx.getImageData(0, 0, w, h).data;
    let sum = 0;
    let max = 0;
    let count = 0;
    let changed = 0;
    for (let i = 0; i < data.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const d = Math.abs(data[i + c] - prev.data[i + c]);
        sum += d;
        count++;
        if (d > max) max = d;
        if (d > 2) changed++;
      }
    }
    return { resized: false, mean: sum / count, max, changedRatio: changed / count, w, h };
  });

async function waitPreviewChange(page, minMean, timeout = 6000) {
  await page.waitForFunction(
    (threshold) => {
      const canvas = document.querySelector('.cap-preview');
      const prev = window.__a67PrevPreview;
      if (!canvas || !prev) return false;
      if (canvas.width !== prev.w || canvas.height !== prev.h) return true;
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let sum = 0;
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        for (let c = 0; c < 3; c++) {
          sum += Math.abs(data[i + c] - prev.data[i + c]);
          count++;
        }
      }
      return sum / count >= threshold;
    },
    minMean,
    { timeout },
  );
  return diffPreviewSnapshot(page);
}

const previewVsRawDiff = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('.cap-preview');
    const video = document.querySelector('.cap-video');
    if (!canvas || !video) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const w = canvas.width;
    const h = canvas.height;
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const tctx = tmp.getContext('2d', { willReadFrequently: true });
    tctx.drawImage(video, 0, 0, w, h);
    const raw = tctx.getImageData(0, 0, w, h).data;
    const preview = ctx.getImageData(0, 0, w, h).data;
    let sum = 0;
    let max = 0;
    let count = 0;
    for (let i = 0; i < preview.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const d = Math.abs(preview[i + c] - raw[i + c]);
        sum += d;
        count++;
        if (d > max) max = d;
      }
    }
    return { mean: sum / count, max, w, h };
  });

const dispatchComparePointer = (page, type, pointerId) =>
  page.evaluate(
    ({ type, pointerId }) => {
      const btn = document.querySelector('.cap-compare-btn');
      if (!btn) return false;
      const ev = new PointerEvent(type, {
        pointerId,
        pointerType: 'touch',
        bubbles: true,
        cancelable: true,
        button: 0,
        buttons: type === 'pointerdown' ? 1 : 0,
      });
      btn.dispatchEvent(ev);
      return true;
    },
    { type, pointerId },
  );

const layoutInfo = (page) =>
  page.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
    };
    const overlap = (a, b) =>
      Boolean(a && b && a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y);
    const btn = rect('.cap-compare-btn');
    const status = rect('.cap-preview-status');
    const top = rect('.cap-top');
    const looks = rect('.cap-looks');
    const shutter = rect('.cap-shutter');
    const bottom = rect('.cap-bottom');
    const preview = rect('.cap-preview');
    const video = rect('.cap-video');
    const shade = rect('.cap-shade');
    const previewEl = document.querySelector('.cap-preview');
    const videoEl = document.querySelector('.cap-video');
    const shadeEl = document.querySelector('.cap-shade');
    const btnEl = document.querySelector('.cap-compare-btn');
    const pcs = previewEl ? getComputedStyle(previewEl) : null;
    const vcs = videoEl ? getComputedStyle(videoEl) : null;
    const scs = shadeEl ? getComputedStyle(shadeEl) : null;
    const bcs = btnEl ? getComputedStyle(btnEl) : null;
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      btn,
      status,
      top,
      looks,
      shutter,
      bottom,
      preview,
      video,
      btnMin44: btn ? btn.w >= 44 && btn.h >= 44 : false,
      btnOverlapTop: overlap(btn, top),
      btnOverlapLooks: overlap(btn, looks),
      btnOverlapShutter: overlap(btn, shutter),
      btnAboveBottom: Boolean(btn && bottom && btn.bottom <= bottom.y + 1.5),
      statusOverlapTop: overlap(status, top),
      statusOverlapBottom: overlap(status, bottom),
      statusOverlapLooks: overlap(status, looks),
      withinViewport: Boolean(
        btn && btn.x >= 0 && btn.y >= 0 && btn.right <= window.innerWidth && btn.bottom <= window.innerHeight,
      ),
      previewPointerEvents: pcs?.pointerEvents,
      previewVisibility: pcs?.visibility,
      previewZ: pcs?.zIndex,
      videoZ: vcs?.zIndex,
      shadeZ: scs?.zIndex,
      previewObjectFit: pcs?.objectFit,
      videoObjectFit: vcs?.objectFit,
      previewTransformOrigin: pcs?.transformOrigin,
      videoTransformOrigin: vcs?.transformOrigin,
      boundsEqual: Boolean(
        preview &&
          video &&
          Math.abs(preview.x - video.x) < 0.5 &&
          Math.abs(preview.y - video.y) < 0.5 &&
          Math.abs(preview.w - video.w) < 0.5 &&
          Math.abs(preview.h - video.h) < 0.5,
      ),
      touchAction: bcs?.touchAction,
      userSelect: bcs?.userSelect,
    };
  });

const allCssText = (page) =>
  page.evaluate(async () => {
    const parts = [];
    for (const style of Array.from(document.querySelectorAll('style'))) {
      parts.push(style.textContent || '');
    }
    for (const link of Array.from(document.querySelectorAll('link[rel="stylesheet"]'))) {
      try {
        const res = await fetch(link.href);
        if (res.ok) parts.push(await res.text());
      } catch {
        /* noop */
      }
    }
    return parts.join('\n');
  });

const resultImageQuads = (page) =>
  page.evaluate(() => {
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
    };
  });

async function displayedPreviewQuads(page) {
  const clip = { x: 20, y: 150, width: 350, height: 220 };
  const buffer = await page.screenshot({ clip });
  const { data, info } = await sharp(buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const avg = (x0, x1) => {
    let sum = 0;
    let n = 0;
    for (let y = Math.floor(height * 0.15); y < Math.floor(height * 0.85); y++) {
      for (let x = Math.floor(width * x0); x < Math.floor(width * x1); x++) {
        const i = (y * width + x) * channels;
        sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
        n++;
      }
    }
    return sum / n;
  };
  return { left: avg(0.06, 0.4), right: avg(0.6, 0.94), width, height };
}

const streamStates = (page) =>
  page.evaluate(() =>
    (window.__a67Streams || []).map((stream) =>
      stream.getTracks().map((track) => ({
        kind: track.kind,
        state: track.readyState,
      })),
    ),
  );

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
     A. Deterministic renderer parity + pipeline parity (Vite modules)
     ============================================================ */
  {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } });
    const page = await ctx.newPage();
    watch(page, 'parity');
    await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
    const data = await page.evaluate(async () => {
      const { createLivePreviewRenderer } = await import('/src/engine/livePreview.ts');
      const { buildLookLut } = await import('/src/engine/color.ts');
      const { renderRgbaBuffer } = await import('/src/engine/cpu.ts');
      const { renderPhotoToBlob } = await import('/src/engine/render.ts');
      const { RECIPE_BY_ID } = await import('/src/data/recipes.ts');

      const glProbe = document.createElement('canvas');
      const webglAvailable = Boolean(glProbe.getContext('webgl2'));

      const w = 96;
      const h = 64;
      const src = document.createElement('canvas');
      src.width = w;
      src.height = h;
      const sctx = src.getContext('2d', { willReadFrequently: true });
      const simg = sctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          simg.data[i] = Math.round((x / (w - 1)) * 255);
          simg.data[i + 1] = Math.round((y / (h - 1)) * 255);
          simg.data[i + 2] = Math.round((((x * 5 + y * 9) % 17) / 16) * 255);
          simg.data[i + 3] = 255;
        }
      }
      sctx.putImageData(simg, 0, 0);
      sctx.fillStyle = 'rgb(240, 20, 20)';
      sctx.fillRect(0, 0, 12, 10);
      sctx.fillStyle = 'rgb(20, 230, 20)';
      sctx.fillRect(w - 12, 0, 12, 10);
      sctx.fillStyle = 'rgb(20, 20, 240)';
      sctx.fillRect(0, h - 10, 12, 10);
      sctx.fillStyle = 'rgb(240, 230, 20)';
      sctx.fillRect(w - 12, h - 10, 12, 10);
      const srcData = sctx.getImageData(0, 0, w, h);

      const target = document.createElement('canvas');
      const renderer = createLivePreviewRenderer(target);
      const mode0 = renderer.mode;
      if (!renderer.mode) throw new Error('renderer mode missing');
      renderer.resize(w, h);
      const targetCtx = target.getContext('2d');

      const diffStats = (a, b, width, height) => {
        let sum = 0;
        let max = 0;
        let count = 0;
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            for (let c = 0; c < 3; c++) {
              const i = (y * width + x) * 4 + c;
              const d = Math.abs(a[i] - b[i]);
              sum += d;
              count++;
              if (d > max) max = d;
            }
          }
        }
        return { mean: sum / count, max };
      };
      const flippedError = (gpu, cpu, width, height, flipX, flipY) => {
        let sum = 0;
        let count = 0;
        let max = 0;
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const sx = flipX ? width - 1 - x : x;
            const sy = flipY ? height - 1 - y : y;
            for (let c = 0; c < 3; c++) {
              const gi = (y * width + x) * 4 + c;
              const ci = (sy * width + sx) * 4 + c;
              const d = Math.abs(gpu[gi] - cpu[ci]);
              sum += d;
              count++;
              if (d > max) max = d;
            }
          }
        }
        return { mean: sum / count, max };
      };

      const parity = [];
      for (const look of ['night-flight', 'sol-200']) {
        const lut = buildLookLut(RECIPE_BY_ID[look].look, 33);
        for (const intensity of [0, 0.5, 1]) {
          renderer.render(src, { lut, intensity, grain: 0, vignette: 0, seed: 'parity' });
          const gpu = targetCtx.getImageData(0, 0, w, h).data;
          const cpu = renderRgbaBuffer(srcData.data, w, h, {
            lut,
            intensity,
            grain: 0,
            vignette: 0,
            seed: 'parity',
          });
          const st = diffStats(gpu, cpu, w, h);
          parity.push({
            look,
            intensity,
            mode: renderer.mode,
            mean: st.mean,
            max: st.max,
          });
          if (look === 'night-flight' && intensity === 1) {
            const normal = st;
            const hflip = flippedError(gpu, cpu, w, h, true, false);
            const vflip = flippedError(gpu, cpu, w, h, false, true);
            const cornerPts = [
              [4, 4],
              [w - 5, 4],
              [4, h - 5],
              [w - 5, h - 5],
            ];
            let cornerMax = 0;
            for (const [cx, cy] of cornerPts) {
              for (let c = 0; c < 3; c++) {
                const i = (cy * w + cx) * 4 + c;
                cornerMax = Math.max(cornerMax, Math.abs(gpu[i] - cpu[i]));
              }
            }
            window.__a67Orientation = {
              normalMean: normal.mean,
              normalMax: normal.max,
              hflipMean: hflip.mean,
              vflipMean: vflip.mean,
              cornerMax,
            };
          }
        }
      }
      const orientation = window.__a67Orientation;

      // Vignette: spatial falloff on a uniform grey source, plus GPU/CPU parity.
      const gray = document.createElement('canvas');
      gray.width = 64;
      gray.height = 48;
      const gctx = gray.getContext('2d', { willReadFrequently: true });
      gctx.fillStyle = 'rgb(128, 128, 128)';
      gctx.fillRect(0, 0, 64, 48);
      const grayData = gctx.getImageData(0, 0, 64, 48);
      const nightLut = buildLookLut(RECIPE_BY_ID['night-flight'].look, 33);
      renderer.resize(64, 48);
      renderer.render(gray, { lut: nightLut, intensity: 1, grain: 0, vignette: 0.8, seed: 'vig' });
      const vigGpu = targetCtx.getImageData(0, 0, 64, 48).data;
      const vigCpu = renderRgbaBuffer(grayData.data, 64, 48, {
        lut: nightLut,
        intensity: 1,
        grain: 0,
        vignette: 0.8,
        seed: 'vig',
      });
      const vigParity = diffStats(vigGpu, vigCpu, 64, 48);
      const avgRect = (d, x0, y0, x1, y1) => {
        let sum = 0;
        let n = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = (y * 64 + x) * 4;
            sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
            n++;
          }
        }
        return sum / n;
      };
      const vignette = {
        gpuCenter: avgRect(vigGpu, 26, 19, 38, 29),
        gpuCorner:
          (avgRect(vigGpu, 0, 0, 6, 4) +
            avgRect(vigGpu, 58, 0, 64, 4) +
            avgRect(vigGpu, 0, 44, 6, 48) +
            avgRect(vigGpu, 58, 44, 64, 48)) /
          4,
        cpuCenter: avgRect(vigCpu, 26, 19, 38, 29),
        cpuCorner:
          (avgRect(vigCpu, 0, 0, 6, 4) +
            avgRect(vigCpu, 58, 0, 64, 4) +
            avgRect(vigCpu, 0, 44, 6, 48) +
            avgRect(vigCpu, 58, 44, 64, 48)) /
          4,
        parityMean: vigParity.mean,
        parityMax: vigParity.max,
      };

      // Grain: bounded, stable for same seed, changes with seed.
      renderer.render(gray, { lut: nightLut, intensity: 1, grain: 0, vignette: 0, seed: 'grain' });
      const grainBase = new Uint8ClampedArray(targetCtx.getImageData(0, 0, 64, 48).data);
      renderer.render(gray, { lut: nightLut, intensity: 1, grain: 0.8, vignette: 0, seed: 'grain' });
      const grainA = new Uint8ClampedArray(targetCtx.getImageData(0, 0, 64, 48).data);
      renderer.render(gray, { lut: nightLut, intensity: 1, grain: 0.8, vignette: 0, seed: 'grain' });
      const grainB = new Uint8ClampedArray(targetCtx.getImageData(0, 0, 64, 48).data);
      renderer.render(gray, { lut: nightLut, intensity: 1, grain: 0.8, vignette: 0, seed: 'grain-2' });
      const grainC = new Uint8ClampedArray(targetCtx.getImageData(0, 0, 64, 48).data);
      let gSum = 0;
      let gMax = 0;
      let gCount = 0;
      let gChanged = 0;
      let stableMax = 0;
      let seedSum = 0;
      for (let i = 0; i < grainA.length; i += 4) {
        for (let c = 0; c < 3; c++) {
          const d = Math.abs(grainA[i + c] - grainBase[i + c]);
          gSum += d;
          gCount++;
          if (d > gMax) gMax = d;
          if (d > 0) gChanged++;
          stableMax = Math.max(stableMax, Math.abs(grainA[i + c] - grainB[i + c]));
          seedSum += Math.abs(grainA[i + c] - grainC[i + c]);
        }
      }
      const grain = {
        meanDiff: gSum / gCount,
        maxDiff: gMax,
        changedRatio: gChanged / gCount,
        stableMax,
        seedChangedMean: seedSum / gCount,
      };

      // Arbitrary resize (future 720p/960p callers) must work and keep colour parity.
      const w2 = 160;
      const h2 = 90;
      const src2 = document.createElement('canvas');
      src2.width = w2;
      src2.height = h2;
      const s2ctx = src2.getContext('2d', { willReadFrequently: true });
      s2ctx.drawImage(src, 0, 0, w2, h2);
      const src2Data = s2ctx.getImageData(0, 0, w2, h2);
      renderer.resize(w2, h2);
      renderer.render(src2, { lut: nightLut, intensity: 1, grain: 0, vignette: 0, seed: 'resize' });
      const gpu2 = targetCtx.getImageData(0, 0, w2, h2).data;
      const cpu2 = renderRgbaBuffer(src2Data.data, w2, h2, {
        lut: nightLut,
        intensity: 1,
        grain: 0,
        vignette: 0,
        seed: 'resize',
      });
      const resizeParity = diffStats(gpu2, cpu2, w2, h2);
      const resizeTest = {
        w: target.width,
        h: target.height,
        mode: renderer.mode,
        mean: resizeParity.mean,
        max: resizeParity.max,
      };

      // Preview vs still pipeline parity: zero grain/vignette, same dims & look, JPEG loss allowed.
      const img = new Image();
      img.src = '/samples/portrait-window-light.jpg';
      await img.decode();
      const pw = 480;
      const ph = 360;
      const photo = document.createElement('canvas');
      photo.width = pw;
      photo.height = ph;
      const pctx = photo.getContext('2d', { willReadFrequently: true });
      const scale = Math.max(pw / img.naturalWidth, ph / img.naturalHeight);
      const sw = img.naturalWidth * scale;
      const sh = img.naturalHeight * scale;
      pctx.drawImage(img, (pw - sw) / 2, (ph - sh) / 2, sw, sh);
      const photoUrl = photo.toDataURL('image/png');
      renderer.resize(pw, ph);
      const pipeline = [];
      for (const [lookId, intensity] of [
        ['night-flight', 0.8],
        ['sol-200', 0.8],
      ]) {
        const recipe = RECIPE_BY_ID[lookId];
        const lut = buildLookLut(recipe.look, 33);
        renderer.render(photo, { lut, intensity, grain: 0, vignette: 0, seed: 'pipeline' });
        const preview = new Uint8ClampedArray(targetCtx.getImageData(0, 0, pw, ph).data);
        const blob = await renderPhotoToBlob({
          src: photoUrl,
          look: recipe.look,
          intensity,
          grain: 0,
          vignette: 0,
          seed: 'pipeline',
          maxWidth: 480,
          quality: 0.92,
        });
        const bmp = await createImageBitmap(blob);
        const stillW = bmp.width;
        const stillH = bmp.height;
        const stillCanvas = document.createElement('canvas');
        stillCanvas.width = stillW;
        stillCanvas.height = stillH;
        const stillCtx = stillCanvas.getContext('2d', { willReadFrequently: true });
        stillCtx.drawImage(bmp, 0, 0);
        const still = stillCtx.getImageData(0, 0, stillW, stillH).data;
        bmp.close();
        const diffs = [];
        let sum = 0;
        for (let i = 0; i < preview.length; i += 4) {
          for (let c = 0; c < 3; c++) {
            const d = Math.abs(preview[i + c] - still[i + c]);
            sum += d;
            diffs.push(d);
          }
        }
        const mean = sum / diffs.length;
        diffs.sort((a, b) => a - b);
        const p99 = diffs[Math.floor(diffs.length * 0.99)];
        pipeline.push({
          look: lookId,
          intensity,
          dims: [stillW, stillH],
          mean,
          p99,
          max: diffs[diffs.length - 1],
        });
      }

      // Context loss must release WebGL resources and seamlessly continue on CPU.
      const lossTarget = document.createElement('canvas');
      let capturedGl = null;
      const origGetContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        const ctx = origGetContext.call(this, type, ...rest);
        if (type === 'webgl2' && ctx) capturedGl = ctx;
        return ctx;
      };
      const lossRenderer = createLivePreviewRenderer(lossTarget);
      HTMLCanvasElement.prototype.getContext = origGetContext;
      const lw = 64;
      const lh = 48;
      lossRenderer.resize(lw, lh);
      const lossSrc = document.createElement('canvas');
      lossSrc.width = lw;
      lossSrc.height = lh;
      const lsc = lossSrc.getContext('2d', { willReadFrequently: true });
      lsc.fillStyle = 'rgb(200, 120, 60)';
      lsc.fillRect(0, 0, lw, lh);
      lsc.fillStyle = 'rgb(30, 90, 180)';
      lsc.fillRect(0, 0, 20, 20);
      lossRenderer.render(lossSrc, {
        lut: nightLut,
        intensity: 0.8,
        grain: 0,
        vignette: 0,
        seed: 'loss',
      });
      const lossModeBefore = lossRenderer.mode;
      let hadLossExt = false;
      if (capturedGl) {
        const ext = capturedGl.getExtension('WEBGL_lose_context');
        if (ext) {
          hadLossExt = true;
          ext.loseContext();
          await new Promise((resolve) => setTimeout(resolve, 150));
        }
      }
      const lossModeAfterLoss = lossRenderer.mode;
      lossRenderer.render(lossSrc, {
        lut: nightLut,
        intensity: 0.8,
        grain: 0,
        vignette: 0,
        seed: 'loss',
      });
      const lossModeAfterRender = lossRenderer.mode;
      const lossGpu = lossTarget.getContext('2d').getImageData(0, 0, lw, lh).data;
      const lossCpu = renderRgbaBuffer(lsc.getImageData(0, 0, lw, lh).data, lw, lh, {
        lut: nightLut,
        intensity: 0.8,
        grain: 0,
        vignette: 0,
        seed: 'loss',
      });
      let lossMax = 0;
      for (let i = 0; i < lossGpu.length; i += 4) {
        for (let c = 0; c < 3; c++) {
          lossMax = Math.max(lossMax, Math.abs(lossGpu[i + c] - lossCpu[i + c]));
        }
      }
      lossRenderer.dispose();
      lossRenderer.dispose();
      const contextLoss = {
        hadLossExt,
        modeBefore: lossModeBefore,
        modeAfterLoss: lossModeAfterLoss,
        modeAfterRender: lossModeAfterRender,
        max: lossMax,
      };

      renderer.dispose();
      renderer.dispose();
      return {
        webglAvailable,
        mode0,
        parity,
        orientation,
        vignette,
        grain,
        resizeTest,
        pipeline,
        contextLoss,
      };
    });

    log('WebGL2 is available for primary preview renderer', data.webglAvailable && data.mode0 === 'webgl', `mode=${data.mode0}`);
    for (const item of data.parity) {
      log(
        `Renderer parity ${item.look} @ ${item.intensity}`,
        item.mode === 'webgl' && item.mean <= 2 && item.max <= 4,
        `mode=${item.mode} mean=${item.mean.toFixed(3)} max=${item.max}`,
      );
    }
    log(
      'Renderer orientation matches source (not H/V flipped)',
      data.orientation.normalMean <= 2 &&
        data.orientation.normalMax <= 4 &&
        data.orientation.hflipMean > 5 &&
        data.orientation.vflipMean > 5 &&
        data.orientation.cornerMax <= 4,
      JSON.stringify(data.orientation),
    );
    log(
      'Renderer vignette darkens corners spatially with CPU parity',
      data.vignette.gpuCenter - data.vignette.gpuCorner > 10 &&
        data.vignette.cpuCenter - data.vignette.cpuCorner > 10 &&
        data.vignette.parityMean <= 2 &&
        data.vignette.parityMax <= 4,
      JSON.stringify(data.vignette),
    );
    log(
      'Renderer grain is visible, bounded, stable, and seed-dependent',
      data.grain.meanDiff > 1.5 &&
        data.grain.maxDiff <= 50 &&
        data.grain.changedRatio > 0.3 &&
        data.grain.stableMax === 0 &&
        data.grain.seedChangedMean > 0.1,
      JSON.stringify(data.grain),
    );
    log(
      'Renderer supports arbitrary resize (160x90) with parity',
      data.resizeTest.mode === 'webgl' &&
        data.resizeTest.w === 160 &&
        data.resizeTest.h === 90 &&
        data.resizeTest.mean <= 2 &&
        data.resizeTest.max <= 4,
      JSON.stringify(data.resizeTest),
    );
    for (const item of data.pipeline) {
      log(
        `Preview vs still pipeline parity ${item.look} @ ${item.intensity}`,
        item.dims[0] === 480 &&
          item.dims[1] === 360 &&
          item.mean <= 5 &&
          item.p99 <= 15,
        `dims=${item.dims.join('x')} mean=${item.mean.toFixed(2)} p99=${item.p99} max=${item.max}`,
      );
    }
    log(
      'WebGL context loss releases resources and continues on CPU with parity',
      data.contextLoss.hadLossExt &&
        data.contextLoss.modeBefore === 'webgl' &&
        data.contextLoss.modeAfterLoss === 'cpu' &&
        data.contextLoss.modeAfterRender === 'cpu' &&
        data.contextLoss.max <= 4,
      JSON.stringify(data.contextLoss),
    );
    await ctx.close();
  }

  /* ============================================================
     B. Fake-camera integration: UI, selectors, compare, visibility, layout
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.grantPermissions(['camera'], { origin: new URL(BASE).origin });
    await ctx.addInitScript(trackFakeCameraStreamsInit);
    const page = await ctx.newPage();
    watch(page, 'fake-camera');
    await openCapture(page);
    await waitPreviewVisible(page);
    await waitFramesAdvance(page, 3, 8000);
    await page.waitForTimeout(400);

    const state = await previewState(page);
    const stats = await debugStats(page);
    const expectedLabels = [
      '原片直出',
      '直出外观：金阳',
      '直出外观：海雾',
      '直出外观：暖房',
      '直出外观：夜航',
      '直出外观：银盐',
      '直出外观：青岚',
      '直出外观：绯红',
      '直出外观：蜜桃',
      '直出外观：暗房',
      '直出外观：白昼',
      '直出外观：暮行',
      '直出外观：素瓷',
      '直出外观：余晖印相',
      '直出外观：霜白',
    ];
    log(
      'Preserved selectors: meta, title, 15 exact looks',
      state.meta.includes('手机摄像头') &&
        state.meta.includes('非 Sony 相机取景') &&
        state.title.includes('DIRECT · ') &&
        state.looks.length === 15 &&
        expectedLabels.every((label, index) => state.looks[index] === label),
      `looks=${state.looks.length} title=${state.title.replace(/\n/g, ' / ')}`,
    );
    log(
      'Updated hint/legal describe live preview honestly',
      state.hint.includes('实时预览') &&
        state.hint.includes('低分辨率') &&
        state.legal.includes('低分辨率') &&
        state.legal.includes('全分辨率') &&
        state.legal.includes('不是 Sony') &&
        state.legal.includes('EXIF') &&
        state.legal.includes('GPS'),
      state.hint.trim(),
    );
    const attrState = await page.evaluate(() => {
      const root = document.querySelector('.cap-root');
      return {
        mode: root?.getAttribute('data-preview-mode'),
        fps: root?.getAttribute('data-preview-fps'),
        size: root?.getAttribute('data-preview-size'),
        frames: root?.getAttribute('data-preview-frames'),
        videoW: document.querySelector('.cap-video')?.videoWidth ?? 0,
        videoH: document.querySelector('.cap-video')?.videoHeight ?? 0,
        canvasW: document.querySelector('.cap-preview')?.width ?? 0,
        canvasH: document.querySelector('.cap-preview')?.height ?? 0,
        getterDesc: typeof Object.getOwnPropertyDescriptor(window, '__atelierLivePreview')?.get,
      };
    });
    const aspectOk =
      attrState.canvasW > 0 &&
      attrState.canvasH > 0 &&
      Math.abs(attrState.canvasW / attrState.canvasH - attrState.videoW / attrState.videoH) < 0.03 &&
      Math.max(attrState.canvasW, attrState.canvasH) <= Math.max(attrState.videoW, attrState.videoH);
    log(
      'Preview canvas data attrs, no-upscale aspect, debug getter present',
      attrState.mode === 'webgl' &&
        Number(attrState.fps) > 0 &&
        /^\d+x\d+$/.test(attrState.size ?? '') &&
        Number(attrState.frames) > 0 &&
        aspectOk &&
        attrState.getterDesc === 'function' &&
        stats &&
        typeof stats.mode === 'string' &&
        typeof stats.fps === 'number' &&
        typeof stats.width === 'number' &&
        typeof stats.height === 'number' &&
        typeof stats.renderedFrames === 'number' &&
        stats.hasReason === true,
      JSON.stringify({ attrState, stats }),
    );
    log('Preview status shows graded live look with intensity', state.statusKind === 'graded' && state.statusText.includes('实时预览') && state.statusText.includes('强度'), state.statusText);

    // Synthetic preview vs raw diff with fake camera (looks differ strongly with 夜航 at 100%).
    const framesAttrBefore = Number(await page.locator('.cap-root').getAttribute('data-preview-frames'));
    await page.getByRole('button', { name: '直出外观：夜航' }).click();
    await page.waitForFunction(
      (prev) => Number(document.querySelector('.cap-root')?.getAttribute('data-preview-frames')) > prev,
      framesAttrBefore,
      { timeout: 6000 },
    );
    await page.waitForTimeout(300);
    await waitFramesAdvance(page, 2, 6000);
    const rawDiff = await previewVsRawDiff(page);
    log(
      'Selecting creative look keeps preview visible and differs from raw video',
      rawDiff && rawDiff.mean > 3,
      rawDiff ? `mean=${rawDiff.mean.toFixed(2)} max=${rawDiff.max}` : 'null',
    );
    const titleAfterLook = await page.locator('.cap-top-title').innerText();
    log('Look switch updates header and status without recreating controller', titleAfterLook.includes('DIRECT · 夜航'), titleAfterLook.replace(/\n/g, ' / '));

    // Controller continuity across look/intensity changes.
    const framesBeforeLook = stats?.renderedFrames ?? 0;
    const curStats = await debugStats(page);
    log('Controller is not recreated on look/intensity changes', (curStats?.renderedFrames ?? 0) > framesBeforeLook, `${framesBeforeLook}→${curStats?.renderedFrames}`);

    // Compare button CSS guards / focus rule.
    const css = await allCssText(page);
    log(
      'Compare button CSS guards (touch/selection/callout, focus-visible, hidden preview)',
      /touch-action:\s*none/.test(css) &&
        /user-select:\s*none/.test(css) &&
        /-webkit-user-select:\s*none/.test(css) &&
        /-webkit-touch-callout:\s*none/.test(css) &&
        /\.cap-compare-btn:focus-visible/.test(css) &&
        /\.cap-preview\.is-hidden[\s\S]*?visibility:\s*hidden/.test(css),
      'capture.css guards',
    );

    // Layout at 390x844 and 375x834.
    for (const vp of [
      { width: 390, height: 844 },
      { width: 375, height: 834 },
    ]) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(250);
      const info = await layoutInfo(page);
      const ok =
        info.btnMin44 &&
        !info.btnOverlapTop &&
        !info.btnOverlapLooks &&
        !info.btnOverlapShutter &&
        info.btnAboveBottom &&
        !info.statusOverlapTop &&
        !info.statusOverlapBottom &&
        !info.statusOverlapLooks &&
        info.withinViewport &&
        info.previewPointerEvents === 'none' &&
        Number(info.previewZ) > Number(info.videoZ) &&
        Number(info.previewZ) < Number(info.shadeZ) &&
        info.previewObjectFit === 'cover' &&
        info.videoObjectFit === 'cover' &&
        info.previewTransformOrigin === info.videoTransformOrigin &&
        info.boundsEqual &&
        info.touchAction === 'none' &&
        info.userSelect === 'none';
      log(
        `Layout ${vp.width}x${vp.height}: compare/status/preview clean`,
        ok,
        JSON.stringify({
          btn: info.btn,
          status: info.status,
          shutter: info.shutter,
          looks: info.looks,
          bottom: info.bottom,
          z: [info.videoZ, info.previewZ, info.shadeZ],
          touchAction: info.touchAction,
          userSelect: info.userSelect,
        }),
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);

    // Compare hold: real mouse pointer down/up.
    const btnBox = await page.locator('.cap-compare-btn').boundingBox();
    await page.mouse.move(btnBox.x + btnBox.width / 2, btnBox.y + btnBox.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(180);
    const heldMouse = await previewState(page);
    log(
      'Compare pointer down hides preview, exposes raw video, no shutter',
      heldMouse.previewHidden &&
        heldMouse.videoVisibility === 'visible' &&
        heldMouse.statusKind === 'compare' &&
        heldMouse.pressed === 'true' &&
        !heldMouse.result &&
        !heldMouse.processing &&
        heldMouse.shutterDisabled === false,
      JSON.stringify(heldMouse),
    );
    await page.mouse.up();
    await page.waitForTimeout(150);
    await page.waitForFunction(
      () => {
        const c = document.querySelector('.cap-preview');
        return c && !c.classList.contains('is-hidden') && getComputedStyle(c).visibility !== 'hidden';
      },
      null,
      { timeout: 5000 },
    );
    const releasedMouse = await previewState(page);
    log(
      'Compare pointer up restores graded preview fresh frame',
      !releasedMouse.previewHidden &&
        releasedMouse.pressed === 'false' &&
        !releasedMouse.result &&
        releasedMouse.frames > heldMouse.frames &&
        releasedMouse.statusKind === 'graded',
      JSON.stringify({ frames: `${heldMouse.frames}→${releasedMouse.frames}`, status: releasedMouse.statusText }),
    );

    // pointercancel
    await dispatchComparePointer(page, 'pointerdown', 41);
    await page.waitForTimeout(150);
    const heldCancel = await previewState(page);
    await dispatchComparePointer(page, 'pointercancel', 41);
    await page.waitForTimeout(150);
    await page.waitForFunction(() => {
      const c = document.querySelector('.cap-preview');
      return c && getComputedStyle(c).visibility !== 'hidden';
    }, null, { timeout: 5000 });
    const releasedCancel = await previewState(page);
    log(
      'Compare pointercancel restores graded preview',
      heldCancel.pressed === 'true' &&
        heldCancel.previewHidden &&
        releasedCancel.pressed === 'false' &&
        !releasedCancel.previewHidden &&
        !releasedCancel.result &&
        releasedCancel.frames > heldCancel.frames,
      JSON.stringify({ held: heldCancel.pressed, released: releasedCancel.pressed, frames: `${heldCancel.frames}→${releasedCancel.frames}` }),
    );

    // lostpointercapture
    await dispatchComparePointer(page, 'pointerdown', 42);
    await page.waitForTimeout(150);
    const heldLost = await previewState(page);
    await dispatchComparePointer(page, 'lostpointercapture', 42);
    await page.waitForTimeout(150);
    await page.waitForFunction(() => {
      const c = document.querySelector('.cap-preview');
      return c && getComputedStyle(c).visibility !== 'hidden';
    }, null, { timeout: 5000 });
    const releasedLost = await previewState(page);
    log(
      'Compare lostpointercapture restores graded preview',
      heldLost.pressed === 'true' &&
        heldLost.previewHidden &&
        releasedLost.pressed === 'false' &&
        !releasedLost.previewHidden &&
        !releasedLost.result,
      JSON.stringify({ frames: `${heldLost.frames}→${releasedLost.frames}` }),
    );

    // Keyboard Space / Enter (ignore repeat, no shutter).
    for (const key of ['Space', 'Enter']) {
      await page.locator('.cap-compare-btn').focus();
      await page.keyboard.down(key);
      await page.waitForTimeout(150);
      const held = await previewState(page);
      if (key === 'Space') {
        await page.evaluate(() => {
          const btn = document.querySelector('.cap-compare-btn');
          btn?.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: ' ',
              code: 'Space',
              bubbles: true,
              cancelable: true,
              repeat: true,
            }),
          );
        });
      }
      const heldRepeat = await previewState(page);
      await page.keyboard.up(key);
      await page.waitForTimeout(180);
      await page.waitForFunction(() => {
        const c = document.querySelector('.cap-preview');
        return c && getComputedStyle(c).visibility !== 'hidden';
      }, null, { timeout: 5000 });
      const released = await previewState(page);
      log(
        `Compare keyboard ${key} down/up (repeat ignored) restores preview`,
        held.pressed === 'true' &&
          held.previewHidden &&
          held.statusKind === 'compare' &&
          heldRepeat.pressed === 'true' &&
          released.pressed === 'false' &&
          !released.previewHidden &&
          !released.result &&
          !released.processing,
        JSON.stringify({ held: held.statusText, frames: `${held.frames}→${released.frames}` }),
      );
    }

    // Blur release (button blur + window blur).
    await page.locator('.cap-compare-btn').focus();
    await dispatchComparePointer(page, 'pointerdown', 51);
    await page.waitForTimeout(120);
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(180);
    const blurReleased = await previewState(page);
    await dispatchComparePointer(page, 'pointerdown', 52);
    await page.waitForTimeout(120);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.waitForTimeout(180);
    const winBlurReleased = await previewState(page);
    log(
      'Compare releases on button blur and window blur',
      blurReleased.pressed === 'false' && !blurReleased.previewHidden && winBlurReleased.pressed === 'false' && !winBlurReleased.previewHidden && !winBlurReleased.result,
      JSON.stringify({ buttonBlur: blurReleased.pressed, windowBlur: winBlurReleased.pressed }),
    );

    // Visibility pause/resume.
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(180);
    const hiddenA = await debugStats(page);
    const hiddenFps = await page.locator('.cap-root').getAttribute('data-preview-fps');
    await page.waitForTimeout(500);
    const hiddenB = await debugStats(page);
    log(
      'Visibility hidden pauses preview rendering (fps 0)',
      hiddenA && hiddenB && hiddenA.renderedFrames === hiddenB.renderedFrames && Number(hiddenFps) === 0,
      JSON.stringify({ frames: `${hiddenA?.renderedFrames}→${hiddenB?.renderedFrames}`, fpsAttr: hiddenFps }),
    );
    await page.evaluate(() => {
      delete document.hidden;
      delete document.visibilityState;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(200);
    const visibleStats = await waitFramesAdvance(page, 2, 6000);
    const visibleState = await previewState(page);
    log(
      'Visibility visible resumes preview rendering',
      visibleState.mode === 'webgl' &&
        !visibleState.previewHidden &&
        (await debugStats(page)).renderedFrames > hiddenB.renderedFrames,
      JSON.stringify({ frames: `${hiddenB.renderedFrames}→${(await debugStats(page)).renderedFrames}`, status: visibleState.statusText }),
    );

    // Visibility loss while compare held must release compare and restore after return.
    await dispatchComparePointer(page, 'pointerdown', 61);
    await page.waitForTimeout(120);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(180);
    const hiddenCompare = await previewState(page);
    await page.evaluate(() => {
      delete document.hidden;
      delete document.visibilityState;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(250);
    await page.waitForFunction(() => {
      const c = document.querySelector('.cap-preview');
      return c && !c.classList.contains('is-hidden') && getComputedStyle(c).visibility !== 'hidden';
    }, null, { timeout: 5000 });
    const restoredCompare = await previewState(page);
    log(
      'Visibility loss releases compare and restores graded preview on return',
      hiddenCompare.pressed === 'false' &&
        restoredCompare.pressed === 'false' &&
        !restoredCompare.previewHidden &&
        !restoredCompare.result &&
        (restoredCompare.statusKind === 'graded' || restoredCompare.statusKind === 'cpu'),
      JSON.stringify({ hiddenPressed: hiddenCompare.pressed, restored: restoredCompare.statusText }),
    );

    // Close from live view cleans up controller, debug getter, streams.
    await page.locator('.cap-top-btn[aria-label="关闭直出相机"]').click();
    await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
    await page.waitForTimeout(150);
    const closed = await page.evaluate(() => ({
      hasGetter: '__atelierLivePreview' in window,
      streams: (window.__a67Streams || []).map((s) => s.getTracks().map((t) => t.readyState)),
    }));
    const allEnded = closed.streams.length > 0 && closed.streams.every((tracks) => tracks.every((s) => s === 'ended'));
    log(
      'Close from live cleans up controller, debug getter, and camera tracks',
      !closed.hasGetter && allEnded,
      JSON.stringify(closed),
    );
    await ctx.close();
  }

  /* ============================================================
     C. Deterministic stream integration: pixel changes, original restore, mirror + cleanup
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(deterministicStreamInit);
    const page = await ctx.newPage();
    watch(page, 'deterministic');
    await openCapture(page);
    await waitPreviewVisible(page);
    await waitFramesAdvance(page, 3, 8000);
    await page.waitForTimeout(200);

    const before = await previewState(page);
    const rawDiff = await previewVsRawDiff(page);
    log(
      'Live preview visible, frames advance, graded pixels differ from raw video',
      !before.previewHidden && rawDiff && rawDiff.mean > 4,
      rawDiff ? `mean=${rawDiff.mean.toFixed(2)} max=${rawDiff.max} frames=${before.frames}` : 'null',
    );

    // Snapshot, switch look, wait for rendered pixels to change.
    await snapshotPreview(page);
    const framesBeforeSwitch = (await debugStats(page)).renderedFrames;
    await page.getByRole('button', { name: '直出外观：夜航' }).click();
    await page.waitForTimeout(120);
    const lookChange = await waitPreviewChange(page, 1.5, 6000).catch(() => null);
    const afterLook = await debugStats(page);
    log(
      'Switching look changes rendered preview pixels (controller reused)',
      lookChange && lookChange.mean > 1.5 && afterLook.renderedFrames > framesBeforeSwitch,
      lookChange ? `meanDiff=${lookChange.mean.toFixed(2)} max=${lookChange.max} frames=${framesBeforeSwitch}→${afterLook.renderedFrames}` : 'no change',
    );

    // Change intensity, wait for rendered pixels to change.
    await snapshotPreview(page);
    await page.locator('input[aria-label="直出外观强度"]').fill('0.4');
    await page.waitForTimeout(120);
    const intensityChange = await waitPreviewChange(page, 0.8, 6000).catch(() => null);
    const intensityState = await previewState(page);
    log(
      'Changing intensity updates preview pixels and status',
      intensityChange && intensityChange.mean > 0.8 && intensityState.statusText.includes('强度 40%'),
      intensityChange ? `meanDiff=${intensityChange.mean.toFixed(2)} status=${intensityState.statusText}` : 'no change',
    );

    // Original hides preview, selecting look restores fresh frame.
    await page.getByRole('button', { name: '原片直出' }).click();
    await page.waitForTimeout(220);
    const originalState = await previewState(page);
    const originalHidden =
      originalState.previewHidden &&
      originalState.videoVisibility === 'visible' &&
      originalState.statusKind === 'original' &&
      originalState.statusText.includes('原片') &&
      originalState.looks.length === 15;
    const originalFrames = originalState.frames;
    await page.waitForTimeout(350);
    const originalFrames2 = (await debugStats(page)).renderedFrames;
    const compareHiddenOnOriginal = await page.locator('.cap-compare-btn').count();
    log(
      'Selecting 原片 hides preview, stops rendering, hides compare button',
      originalHidden && originalFrames === originalFrames2 && compareHiddenOnOriginal === 0,
      JSON.stringify({ status: originalState.statusText, frames: `${originalFrames}→${originalFrames2}`, compareBtns: compareHiddenOnOriginal }),
    );

    await page.getByRole('button', { name: '直出外观：夜航' }).click();
    await page.waitForTimeout(150);
    const restoredStats = await debugStats(page);
    await page.waitForFunction(() => {
      const c = document.querySelector('.cap-preview');
      return c && !c.classList.contains('is-hidden') && getComputedStyle(c).visibility !== 'hidden';
    }, null, { timeout: 5000 });
    const restoredState = await previewState(page);
    const restoredRawDiff = await previewVsRawDiff(page);
    const compareReturned = await page.locator('.cap-compare-btn').count();
    log(
      'Selecting look again shows preview only after fresh graded frame',
      !restoredState.previewHidden &&
        restoredState.statusKind === 'graded' &&
        restoredStats.renderedFrames > originalFrames &&
        restoredRawDiff &&
        restoredRawDiff.mean > 4 &&
        compareReturned === 1,
      JSON.stringify({ frames: `${originalFrames}→${restoredStats.renderedFrames}`, status: restoredState.statusText }),
    );

    // Mirror orientation: rear unchanged, front mirrored preview matches captured frame.
    await page.getByRole('button', { name: '直出外观：白昼' }).click();
    await page.waitForTimeout(300);
    await waitFramesAdvance(page, 2, 6000);
    const rearTransform = await page.evaluate(() => ({
      previewClass: document.querySelector('.cap-preview')?.className ?? '',
      videoClass: document.querySelector('.cap-video')?.className ?? '',
      previewTransform: getComputedStyle(document.querySelector('.cap-preview')).transform,
      videoTransform: getComputedStyle(document.querySelector('.cap-video')).transform,
    }));
    const rearCanvasQuads = await page.evaluate(() => {
      const c = document.querySelector('.cap-preview');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const w = c.width;
      const h = c.height;
      const avg = (x0, y0, x1, y1) => {
        let s = 0;
        let n = 0;
        for (let y = Math.floor(y0 * h); y < Math.floor(y1 * h); y++) {
          for (let x = Math.floor(x0 * w); x < Math.floor(x1 * w); x++) {
            const i = (y * w + x) * 4;
            s += (d[i] + d[i + 1] + d[i + 2]) / 3;
            n++;
          }
        }
        return s / n;
      };
      return {
        left: avg(0.05, 0.25, 0.4, 0.75),
        right: avg(0.6, 0.25, 0.95, 0.75),
        topLeft: avg(0.05, 0.05, 0.35, 0.25),
        bottomLeft: avg(0.05, 0.75, 0.35, 0.95),
      };
    });
    const rearDisplay = await displayedPreviewQuads(page);
    log(
      'Rear camera preview is unmirrored with expected orientation',
      !rearTransform.previewClass.includes('is-mirror') &&
        !rearTransform.videoClass.includes('is-mirror') &&
        rearTransform.previewTransform === 'none' &&
        rearCanvasQuads.left > rearCanvasQuads.right + 30 &&
        rearCanvasQuads.topLeft > rearCanvasQuads.bottomLeft + 20 &&
        rearDisplay.left > rearDisplay.right + 15,
      JSON.stringify({ quads: rearCanvasQuads, display: rearDisplay }),
    );
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 30000 });
    await page.waitForFunction(() => {
      const img = document.querySelector('.cap-result-img-wrap img');
      return img && img.complete && img.naturalWidth > 0;
    }, null, { timeout: 10000 });
    await page.waitForTimeout(400);
    const rearResult = await resultImageQuads(page);
    log(
      'Rear capture keeps unmirrored orientation matching preview',
      rearResult &&
        rearResult.left > rearResult.right + 30 &&
        rearResult.topLeft > rearResult.bottomLeft + 20 &&
        (rearResult.left > rearResult.right) === (rearCanvasQuads.left > rearCanvasQuads.right),
      JSON.stringify(rearResult),
    );

    // Retake: old stream disposed, fresh stream/controller, preview resumes.
    const streamsBeforeRetake = (await streamStates(page)).length;
    await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
    await page.waitForFunction(
      () => {
        const v = document.querySelector('.cap-video');
        const s = document.querySelector('.cap-shutter');
        return v && v.srcObject && v.videoWidth > 0 && v.readyState >= 2 && s && !s.disabled;
      },
      null,
      { timeout: 20000 },
    );
    await waitPreviewVisible(page, 20000);
    await waitFramesAdvance(page, 2, 8000);
    const afterRetake = await page.evaluate(() => ({
      streams: (window.__a67Streams || []).map((s) => s.getTracks().map((t) => t.readyState)),
      stats: window.__atelierLivePreview,
      previewClass: document.querySelector('.cap-preview')?.className ?? '',
      statusKind: document.querySelector('.cap-preview-status')?.getAttribute('data-live-status'),
      compareCount: document.querySelectorAll('.cap-compare-btn').length,
    }));
    log(
      'Retake disposes old stream, creates fresh controller, preview resumes',
      afterRetake.streams.length === streamsBeforeRetake + 1 &&
        afterRetake.streams.slice(0, streamsBeforeRetake).every((tracks) => tracks.every((s) => s === 'ended')) &&
        afterRetake.stats &&
        afterRetake.stats.renderedFrames > 0 &&
        afterRetake.statusKind === 'graded' &&
        afterRetake.previewClass.includes('cap-preview') &&
        !afterRetake.previewClass.includes('is-hidden') &&
        afterRetake.compareCount === 1,
      JSON.stringify({ streams: afterRetake.streams, stats: afterRetake.stats }),
    );

    // Front camera mirror orientation.
    await page.locator('.cap-top-btn[aria-label="切换前后摄像头"]').click();
    await page.waitForFunction(
      () => {
        const v = document.querySelector('.cap-video');
        return v && v.srcObject && v.videoWidth > 0 && v.readyState >= 2 && v.classList.contains('is-mirror');
      },
      null,
      { timeout: 20000 },
    );
    await waitPreviewVisible(page, 20000);
    await waitFramesAdvance(page, 2, 8000);
    if ((await page.locator('.cap-look.is-active').getAttribute('aria-label')) !== '直出外观：白昼') {
      await page.getByRole('button', { name: '直出外观：白昼' }).click();
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(300);
    const frontTransform = await page.evaluate(() => ({
      previewClass: document.querySelector('.cap-preview')?.className ?? '',
      videoClass: document.querySelector('.cap-video')?.className ?? '',
      previewTransform: getComputedStyle(document.querySelector('.cap-preview')).transform,
      videoTransform: getComputedStyle(document.querySelector('.cap-video')).transform,
    }));
    const frontCanvasQuads = await page.evaluate(() => {
      const c = document.querySelector('.cap-preview');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const w = c.width;
      const h = c.height;
      const avg = (x0, y0, x1, y1) => {
        let s = 0;
        let n = 0;
        for (let y = Math.floor(y0 * h); y < Math.floor(y1 * h); y++) {
          for (let x = Math.floor(x0 * w); x < Math.floor(x1 * w); x++) {
            const i = (y * w + x) * 4;
            s += (d[i] + d[i + 1] + d[i + 2]) / 3;
            n++;
          }
        }
        return s / n;
      };
      return {
        left: avg(0.05, 0.25, 0.4, 0.75),
        right: avg(0.6, 0.25, 0.95, 0.75),
        topLeft: avg(0.05, 0.05, 0.35, 0.25),
        bottomLeft: avg(0.05, 0.75, 0.35, 0.95),
      };
    });
    const frontDisplay = await displayedPreviewQuads(page);
    log(
      'Front camera applies identical CSS mirror to preview and video',
      frontTransform.previewClass.includes('is-mirror') &&
        frontTransform.videoClass.includes('is-mirror') &&
        frontTransform.previewTransform === frontTransform.videoTransform &&
        frontTransform.previewTransform !== 'none' &&
        // Canvas pixel data stays unmirrored; CSS mirrors the displayed view.
        frontCanvasQuads.left > frontCanvasQuads.right + 30 &&
        frontCanvasQuads.topLeft > frontCanvasQuads.bottomLeft + 20 &&
        // Displayed (CSS-mirrored) preview matches the captured bake.
        frontDisplay.left < frontDisplay.right - 15,
      JSON.stringify({ transform: frontTransform, quads: frontCanvasQuads, display: frontDisplay }),
    );
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 30000 });
    await page.waitForFunction(() => {
      const img = document.querySelector('.cap-result-img-wrap img');
      return img && img.complete && img.naturalWidth > 0;
    }, null, { timeout: 10000 });
    await page.waitForTimeout(400);
    const frontResult = await resultImageQuads(page);
    log(
      'Front captured frame is horizontally mirrored like displayed preview (not vertically flipped)',
      frontResult &&
        frontResult.left < frontResult.right - 30 &&
        frontResult.topLeft > frontResult.bottomLeft + 15 &&
        (frontResult.left < frontResult.right) === (frontDisplay.left < frontDisplay.right),
      JSON.stringify(frontResult),
    );

    // Close result and verify cleanup.
    await page.locator('.cap-result-done').click();
    await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
    await page.waitForTimeout(150);
    const closeInfo = await page.evaluate(() => ({
      hasGetter: '__atelierLivePreview' in window,
      streams: (window.__a67Streams || []).map((s) => s.getTracks().map((t) => t.readyState)),
    }));
    log(
      'Close cleans up debug getter and all camera streams',
      !closeInfo.hasGetter &&
        closeInfo.streams.length >= 2 &&
        closeInfo.streams.every((tracks) => tracks.every((s) => s === 'ended')),
      JSON.stringify(closeInfo),
    );
    await ctx.close();
  }

  /* ============================================================
     D. CPU fallback when WebGL is disabled before app load
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(deterministicStreamInit);
    await ctx.addInitScript(disableWebGlInit);
    const page = await ctx.newPage();
    watch(page, 'cpu-fallback');
    await openCapture(page);
    await waitPreviewVisible(page, 25000);
    await waitFramesAdvance(page, 2, 10000);
    const cpuState = await previewState(page);
    const cpuStats = await debugStats(page);
    const cpuModeAttr = await page.locator('.cap-root').getAttribute('data-preview-mode');
    const cpuDiff = await previewVsRawDiff(page);
    log(
      'WebGL disabled before load falls back to CPU preview with visible graded pixels',
      cpuModeAttr === 'cpu' &&
        cpuStats?.mode === 'cpu' &&
        cpuStats?.reason === 'webgl-unavailable' &&
        !cpuState.previewHidden &&
        cpuState.statusKind === 'cpu' &&
        cpuState.statusText.includes('CPU') &&
        cpuDiff &&
        cpuDiff.mean > 4,
      JSON.stringify({ modeAttr: cpuModeAttr, stats: cpuStats, status: cpuState.statusText, rawDiff: cpuDiff }),
    );

    await snapshotPreview(page);
    const cpuFramesBefore = (await debugStats(page)).renderedFrames;
    await page.getByRole('button', { name: '直出外观：夜航' }).click();
    await page.waitForTimeout(150);
    const lookChange = await waitPreviewChange(page, 1.5, 6000).catch(() => null);
    const lookState = await previewState(page);
    const lookStats = await debugStats(page);
    log(
      'CPU fallback look switching updates pixels, mode and status',
      lookChange &&
        lookChange.mean > 1.5 &&
        lookState.statusKind === 'cpu' &&
        lookState.statusText.includes('夜航') &&
        lookStats?.mode === 'cpu' &&
        lookStats.renderedFrames > cpuFramesBefore,
      lookChange
        ? JSON.stringify({ meanDiff: lookChange.mean.toFixed(2), status: lookState.statusText, frames: `${cpuFramesBefore}→${lookStats?.renderedFrames}` })
        : 'no change',
    );

    await snapshotPreview(page);
    await page.locator('input[aria-label="直出外观强度"]').fill('0.4');
    await page.waitForTimeout(150);
    const intensityChange = await waitPreviewChange(page, 0.8, 6000).catch(() => null);
    const intensityState = await previewState(page);
    log(
      'CPU fallback intensity changes pixels and status',
      intensityChange &&
        intensityChange.mean > 0.8 &&
        intensityState.statusKind === 'cpu' &&
        intensityState.statusText.includes('强度 40%'),
      intensityChange
        ? JSON.stringify({ meanDiff: intensityChange.mean.toFixed(2), status: intensityState.statusText })
        : 'no change',
    );
    await ctx.close();
  }

  /* ============================================================
     E. Both WebGL and preview 2D fail -> off, raw video kept, shutter usable
     ============================================================ */
  {
    const ctx = await browser.newContext(mobile(390, 844));
    await ctx.addInitScript(deterministicStreamInit);
    await ctx.addInitScript(disablePreviewRendererInit);
    const page = await ctx.newPage();
    watch(page, 'renderer-off');
    await openCapture(page);
    await page.waitForFunction(
      () => {
        const root = document.querySelector('.cap-root');
        const status = document.querySelector('.cap-preview-status');
        return (
          window.__atelierLivePreview?.mode === 'off' &&
          root?.getAttribute('data-preview-mode') === 'off' &&
          status?.getAttribute('data-live-status') === 'unavailable'
        );
      },
      null,
      { timeout: 15000 },
    );
    await page.waitForTimeout(250);
    const offState = await previewState(page);
    const offStats = await debugStats(page);
    const offDetails = await page.evaluate(() => {
      const preview = document.querySelector('.cap-preview');
      const video = document.querySelector('.cap-video');
      return {
        previewHidden:
          !preview ||
          preview.classList.contains('is-hidden') ||
          getComputedStyle(preview).visibility === 'hidden',
        videoVisibility: video ? getComputedStyle(video).visibility : null,
        videoReady: Boolean(video && video.readyState >= 2 && video.videoWidth > 0 && !video.paused),
        shutterDisabled: document.querySelector('.cap-shutter')?.disabled ?? null,
        statusText: document.querySelector('.cap-preview-status')?.textContent ?? '',
        statusKind: document.querySelector('.cap-preview-status')?.getAttribute('data-live-status'),
        framesAttr: document.querySelector('.cap-root')?.getAttribute('data-preview-frames'),
      };
    });
    log(
      'Both WebGL and 2D failure -> mode off, unavailable status, raw video retained',
      offStats?.mode === 'off' &&
        Boolean(offStats.reason) &&
        offDetails.previewHidden &&
        offDetails.videoVisibility === 'visible' &&
        offDetails.videoReady &&
        offDetails.statusKind === 'unavailable' &&
        offDetails.statusText.includes('不可用') &&
        offDetails.framesAttr === '0' &&
        offState.mode === 'off' &&
        offDetails.shutterDisabled === false,
      JSON.stringify({ stats: offStats, details: offDetails }),
    );
    await page.locator('.cap-shutter').click();
    await page.waitForSelector('.cap-result', { timeout: 25000 });
    const resultTitle = await page.locator('.cap-result-info h2').innerText();
    log('Shutter remains usable when live preview renderer is unavailable', Boolean(resultTitle), resultTitle);
    await ctx.close();
  }
} catch (e) {
  log('FATAL: unexpected error', false, e instanceof Error ? e.message.split('\n')[0] : String(e));
  errors.push(`FATAL: ${e instanceof Error ? e.stack : String(e)}`);
}

log('No unexpected console / page errors across flows', errors.length === 0, JSON.stringify(errors.slice(0, 6)));
await browser.close();
console.log('\n=== SUMMARY ===');
console.log(JSON.stringify(results, null, 2));
if (results.some((r) => !r.ok)) process.exitCode = 2;
