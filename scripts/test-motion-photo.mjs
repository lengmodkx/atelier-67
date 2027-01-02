/**
 * Issue #1 / R1 · App 内动态照片（静帧 + 短动态视频）验收
 *
 * Run against a Vite dev server:
 *   node scripts/test-motion-photo.mjs
 *   ATOR_BASE=http://127.0.0.1:5199/ node scripts/test-motion-photo.mjs
 *
 * Covers:
 *  A. Pure parser (via Vite module import) with ffmpeg-generated MP4/JPEG fixtures:
 *     Motion Photo 1.0, legacy MicroVideoOffset, off-by-N + secondary padding,
 *     no-XMP ftyp-scan + vendor trailer, plain JPEG / truncated / fake ftyp /
 *     garbage after EOI / isolated ftyp / XMP without bytes.
 *  B. Capture E2E: 动态 toggle, 2.5s recording, concurrent still, original look,
 *     creative look + 1:1 crop + front mirror, result playback + save video,
 *     library owner badges, PhotoSheet play/pause/replay, source-clip label.
 *  C. Local import: synthetic Motion Photo playback, decode-error fallback,
 *     XMP-without-bytes fallback, plain JPEG silently imported.
 *  D. Ownership/cleanup: lazy hydration, recursive delete cascade, IDB motion
 *     key deletion, unique URL revocations, reset cleanup.
 *  E. Failure honesty: missing MediaRecorder / unsupported MIME / recorder
 *     error / captureStream failure -> still saved + fallback notice.
 *  F. Zero horizontal overflow at 375×834 & 390×844; zero console/page errors.
 */
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const BASE = process.env.ATOR_BASE ?? 'http://127.0.0.1:5173/';
const tmpDir = mkdtempSync(join(tmpdir(), 'a67-r1-'));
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
const sha = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 16);
const mobile = (width = 390, height = 844) => ({
  viewport: { width, height },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  acceptDownloads: true,
});

/* ------------------------------------------------------------------ */
/*  Fixture builders (ffmpeg -> JPEG + MP4 -> synthetic Motion Photos) */
/* ------------------------------------------------------------------ */

function runFfmpeg(args) {
  execFileSync('ffmpeg', args, { stdio: 'ignore' });
}

function findJpegEoi(jpg) {
  let pos = 2;
  while (pos + 4 <= jpg.length) {
    if (jpg[pos] !== 0xff) throw new Error('bad JPEG marker');
    let m = pos;
    while (m < jpg.length && jpg[m] === 0xff) m++;
    const marker = jpg[m];
    pos = m + 1;
    if (marker === 0xd9) return { eoiStart: m - 1, eoiEnd: m + 1 };
    if (marker === 0xda) {
      const len = jpg.readUInt16BE(pos);
      pos += len;
      while (pos < jpg.length) {
        if (jpg[pos] !== 0xff) {
          pos++;
          continue;
        }
        let q = pos + 1;
        while (q < jpg.length && jpg[q] === 0xff) q++;
        if (q >= jpg.length) break;
        const code = jpg[q];
        if (code === 0x00 || (code >= 0xd0 && code <= 0xd7)) {
          pos = q + 1;
          continue;
        }
        if (code === 0xd9) return { eoiStart: q - 1, eoiEnd: q + 1 };
        pos = q - 1;
        break;
      }
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    const len = jpg.readUInt16BE(pos);
    pos += len;
  }
  throw new Error('JPEG EOI not found');
}

function stripJpegTrailing(jpg) {
  const { eoiEnd } = findJpegEoi(jpg);
  return jpg.subarray(0, eoiEnd);
}

function injectXmp(jpeg, xmp) {
  const header = Buffer.from('http://ns.adobe.com/xap/1.0/\0', 'latin1');
  const payload = Buffer.concat([header, Buffer.from(xmp, 'utf8')]);
  if (payload.length + 2 > 0xffff) throw new Error('XMP APP1 too large');
  const app1 = Buffer.alloc(4);
  app1[0] = 0xff;
  app1[1] = 0xe1;
  app1.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), app1, payload, jpeg.subarray(2)]);
}

function makeXmp({ items = [], motionLength, primaryPadding = 0, legacy = false, extra = '' }) {
  const attrs = legacy
    ? `GCamera:MotionPhoto="1" GCamera:MotionPhotoVersion="1" GCamera:MicroVideo="1" GCamera:MicroVideoVersion="1" GCamera:MicroVideoOffset="${motionLength}" GCamera:MicroVideoPresentationTimestampUs="0"`
    : `GCamera:MotionPhoto="1" GCamera:MotionPhotoVersion="1" GCamera:MotionPhotoPresentationTimestampUs="0"`;
  const itemXml = items
    .map(
      (it) =>
        `<rdf:li rdf:parseType="Resource"><Container:Item Item:Mime="${it.mime ?? 'image/jpeg'}" Item:Semantic="${it.semantic}" Item:Length="${it.length ?? 0}"${it.padding !== undefined ? ` Item:Padding="${it.padding}"` : ''}/></rdf:li>`,
    )
    .join('\n');
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:GCamera="http://ns.google.com/photos/1.0/camera/"
    xmlns:Container="http://ns.google.com/photos/1.0/container/"
    xmlns:Item="http://ns.google.com/photos/1.0/container/item/"
    ${attrs}${extra}>
   <Container:Directory>
    <rdf:Seq>
${itemXml}
    </rdf:Seq>
   </Container:Directory>
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

function makeLegacyXmp(offset) {
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:GCamera="http://ns.google.com/photos/1.0/camera/"
    GCamera:MicroVideo="1"
    GCamera:MicroVideoVersion="1"
    GCamera:MicroVideoOffset="${offset}"
    GCamera:MicroVideoPresentationTimestampUs="0"/>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

function buildStandardMotion(jpeg, mp4) {
  const xmp = makeXmp({
    items: [
      { semantic: 'Primary', mime: 'image/jpeg', length: 0, padding: 0 },
      { semantic: 'MotionPhoto', mime: 'video/mp4', length: mp4.length },
    ],
  });
  return Buffer.concat([injectXmp(jpeg, xmp), mp4]);
}

function buildLegacyMotion(jpeg, mp4) {
  return Buffer.concat([injectXmp(jpeg, makeLegacyXmp(mp4.length)), mp4]);
}

function buildOffByNWithSecondaryPadding(jpeg, mp4) {
  const wrongLength = Math.max(16, mp4.length - 131);
  const xmp = makeXmp({
    items: [
      { semantic: 'Primary', mime: 'image/jpeg', length: 0, padding: 16 },
      { semantic: 'GainMap', mime: 'image/jpeg', length: 32, padding: 8 },
      { semantic: 'MotionPhoto', mime: 'video/mp4', length: wrongLength },
    ],
  });
  // 16 primary padding + (32 gainmap bytes + 8 gainmap padding) = 56 bytes.
  return Buffer.concat([injectXmp(jpeg, xmp), Buffer.alloc(56, 0x5a), mp4]);
}

function buildNoXmpWithVendorTrailer(jpeg, mp4) {
  const vendorHeader = Buffer.concat([Buffer.from('SEF\0', 'latin1'), Buffer.alloc(20, 0)]);
  const vendorTrailer = Buffer.concat([Buffer.from('SEFH', 'ascii'), Buffer.alloc(60, 0x11)]);
  return Buffer.concat([jpeg, vendorHeader, mp4, vendorTrailer]);
}

function buildCorruptMp4() {
  const ftyp = Buffer.alloc(20);
  ftyp.writeUInt32BE(20, 0);
  ftyp.write('ftyp', 4, 'ascii');
  ftyp.write('isom', 8, 'ascii');
  ftyp.writeUInt32BE(0, 12);
  const moov = Buffer.alloc(8);
  moov.writeUInt32BE(8, 0);
  moov.write('moov', 4, 'ascii');
  const mdat = Buffer.alloc(32, 0x44);
  mdat.writeUInt32BE(32, 0);
  mdat.write('mdat', 4, 'ascii');
  return Buffer.concat([ftyp, moov, mdat]);
}

function buildXmpWithoutBytes(jpeg, mp4Length) {
  const xmp = makeXmp({
    items: [
      { semantic: 'Primary', mime: 'image/jpeg', length: 0, padding: 0 },
      { semantic: 'MotionPhoto', mime: 'video/mp4', length: mp4Length },
    ],
  });
  return injectXmp(jpeg, xmp);
}

function buildFakeFtypInMeta(jpeg) {
  const fake = Buffer.alloc(32);
  fake.writeUInt32BE(24, 0);
  fake.write('ftyp', 4, 'ascii');
  fake.write('isom', 8, 'ascii');
  fake.writeUInt32BE(0, 12);
  fake.write('mdat', 16, 'ascii');
  const segment = Buffer.alloc(4 + fake.length);
  segment[0] = 0xff;
  segment[1] = 0xe2;
  segment.writeUInt16BE(fake.length + 2, 2);
  fake.copy(segment, 4);
  return Buffer.concat([jpeg.subarray(0, 2), segment, jpeg.subarray(2)]);
}

function buildFakeFtypInEntropy(jpeg) {
  const { eoiStart } = findJpegEoi(jpeg);
  const fake = Buffer.alloc(32, 0);
  fake.writeUInt32BE(24, 0);
  fake.write('ftyp', 4, 'ascii');
  fake.write('isom', 8, 'ascii');
  return Buffer.concat([jpeg.subarray(0, eoiStart), fake, jpeg.subarray(eoiStart)]);
}

function buildIsolatedFtyp(jpeg) {
  const ftyp = Buffer.alloc(20);
  ftyp.writeUInt32BE(20, 0);
  ftyp.write('ftyp', 4, 'ascii');
  ftyp.write('isom', 8, 'ascii');
  ftyp.writeUInt32BE(0, 12);
  return Buffer.concat([jpeg, ftyp]);
}

function buildOutOfBoundsBoxes(jpeg) {
  const ftyp = Buffer.alloc(20);
  ftyp.writeUInt32BE(20, 0);
  ftyp.write('ftyp', 4, 'ascii');
  ftyp.write('isom', 8, 'ascii');
  ftyp.writeUInt32BE(0, 12);
  const moov = Buffer.alloc(8);
  moov.writeUInt32BE(8, 0);
  moov.write('moov', 4, 'ascii');
  const mdatHead = Buffer.alloc(8);
  mdatHead.writeUInt32BE(0xffffff00, 0);
  mdatHead.write('mdat', 4, 'ascii');
  return Buffer.concat([jpeg, ftyp, moov, mdatHead, Buffer.alloc(16, 0x22)]);
}

const FIXTURE_NAMES = [
  'standard',
  'legacy',
  'offByN',
  'noXmpTrailer',
  'plain',
  'truncated',
  'fakeMeta',
  'fakeEntropy',
  'garbage',
  'isolatedFtyp',
  'outOfBounds',
  'xmpNoBytes',
  'corruptMp4',
  'corruptMotion',
];

function buildFixtures() {
  const clipPath = join(tmpDir, 'clip.mp4');
  const stillPath = join(tmpDir, 'still.jpg');
  runFfmpeg([
    '-y',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=960x540:rate=30:duration=1.2',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=440:duration=1.2',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-profile:v',
    'high',
    '-preset',
    'veryfast',
    '-b:v',
    '800k',
    '-c:a',
    'aac',
    '-b:a',
    '64k',
    '-shortest',
    '-movflags',
    '+faststart',
    clipPath,
  ]);
  runFfmpeg(['-y', '-ss', '0.6', '-i', clipPath, '-frames:v', '1', '-q:v', '2', stillPath]);
  const mp4 = readFileSync(clipPath);
  const jpeg = stripJpegTrailing(readFileSync(stillPath));
  const corruptMp4 = buildCorruptMp4();

  const fixtures = {
    standard: buildStandardMotion(jpeg, mp4),
    legacy: buildLegacyMotion(jpeg, mp4),
    offByN: buildOffByNWithSecondaryPadding(jpeg, mp4),
    noXmpTrailer: buildNoXmpWithVendorTrailer(jpeg, mp4),
    plain: jpeg,
    truncated: Buffer.concat([jpeg, mp4.subarray(0, 80)]),
    fakeMeta: buildFakeFtypInMeta(jpeg),
    fakeEntropy: buildFakeFtypInEntropy(jpeg),
    garbage: Buffer.concat([jpeg, Buffer.from('not an mp4 00 00 00 20 ftypjunk trailing garbage', 'ascii')]),
    isolatedFtyp: buildIsolatedFtyp(jpeg),
    outOfBounds: buildOutOfBoundsBoxes(jpeg),
    xmpNoBytes: buildXmpWithoutBytes(jpeg, mp4.length),
    corruptMp4,
    corruptMotion: buildStandardMotion(jpeg, corruptMp4),
  };
  const paths = {};
  for (const name of FIXTURE_NAMES) {
    paths[name] = join(tmpDir, `${name}.jpg`);
    writeFileSync(paths[name], fixtures[name]);
  }
  return { mp4, jpeg, corruptMp4, fixtures, paths };
}

/* ------------------------------------------------------------------ */
/*  Browser helpers                                                    */
/* ------------------------------------------------------------------ */

const deterministicCameraInit = () => {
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

const urlTrackerInit = () => {
  const created = [];
  const revoked = [];
  window.__a67Urls = { created, revoked };
  const originalCreate = URL.createObjectURL.bind(URL);
  const originalRevoke = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (obj) => {
    const url = originalCreate(obj);
    const entry = { url, size: obj && typeof obj.size === 'number' ? obj.size : 0, type: obj?.type ?? '' };
    created.push(entry);
    try {
      const prev = JSON.parse(sessionStorage.getItem('a67-url-created') || '[]');
      prev.push(entry);
      sessionStorage.setItem('a67-url-created', JSON.stringify(prev.slice(-200)));
    } catch {
      /* noop */
    }
    return url;
  };
  URL.revokeObjectURL = (url) => {
    revoked.push(url);
    try {
      const prev = JSON.parse(sessionStorage.getItem('a67-url-revoked') || '[]');
      prev.push(url);
      sessionStorage.setItem('a67-url-revoked', JSON.stringify(prev.slice(-200)));
    } catch {
      /* noop */
    }
    return originalRevoke(url);
  };
};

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
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2200);
  await page.locator('.hm-card-capture').click();
  await page.waitForSelector('.cap-root', { timeout: 10000 });
  await waitLive(page);
}

async function goLibraryMine(page) {
  await page.locator('.tabbar .tab-item', { hasText: '图库' }).click();
  await page.waitForTimeout(700);
  await page.locator('.lib-tabs-wrap .segmented-item', { hasText: '我的图库' }).click();
  await page.waitForTimeout(900);
}

async function captureDownload(page, action) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    action(),
  ]);
  const suggested = download.suggestedFilename();
  const dest = join(
    tmpDir,
    `dl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${suggested}`,
  );
  await download.saveAs(dest);
  return { suggested, path: dest, buf: readFileSync(dest) };
}

function videoSignature(buf) {
  if (buf.length > 1024 && buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
    return 'mp4';
  }
  if (
    buf.length > 1024 &&
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    return 'webm';
  }
  return null;
}

function extForSignature(sig) {
  return sig === 'webm' ? '.webm' : '.mp4';
}

async function checkNoOverflow(page, label) {
  const info = await page.evaluate(() => ({
    docW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    bodyW: document.body.scrollWidth,
  }));
  log(
    `No horizontal overflow ${label}`,
    info.docW <= info.innerW + 1 && info.bodyW <= info.innerW + 1,
    JSON.stringify(info),
  );
  return info;
}

async function readSessionUrls(page) {
  return page.evaluate(() => ({
    created: JSON.parse(sessionStorage.getItem('a67-url-created') || '[]'),
    revoked: JSON.parse(sessionStorage.getItem('a67-url-revoked') || '[]'),
  }));
}

async function readIdbKeys(page) {
  return page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('atelier67', 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv');
      };
    });
    return await new Promise((resolve, reject) => {
      if (!db.objectStoreNames.contains('kv')) return resolve([]);
      const tx = db.transaction('kv', 'readonly');
      const req = tx.objectStore('kv').getAllKeys();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  });
}

async function readPersistedState(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('atelier67-app-v1');
    if (!raw) return null;
    return JSON.parse(raw).state;
  });
}

async function sampleResultVideo(page, selector = '.cap-result-video') {
  return await page.evaluate(async (sel) => {
    const v = document.querySelector(sel);
    if (!v) return null;
    if (v.readyState < 2) {
      const loaded = await new Promise((resolve) => {
        const timer = setTimeout(() => resolve(false), 6000);
        const done = () => {
          clearTimeout(timer);
          resolve(true);
        };
        v.addEventListener('loadeddata', done, { once: true });
        v.addEventListener('canplay', done, { once: true });
        v.addEventListener('error', () => {
          clearTimeout(timer);
          resolve(false);
        }, { once: true });
      });
      if (!loaded) return null;
    }
    try {
      v.pause();
    } catch {
      /* noop */
    }
    if (Number.isFinite(v.duration) && v.duration > 0.25) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 1200);
        v.addEventListener(
          'seeked',
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true },
        );
        try {
          v.currentTime = Math.min(0.35, Math.max(0.05, v.duration / 2));
        } catch {
          clearTimeout(timer);
          resolve();
        }
      });
    } else {
      try {
        await v.play();
        await new Promise((r) => setTimeout(r, 350));
        v.pause();
      } catch {
        /* noop */
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 120;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(v, 0, 0, 160, 120);
    const data = ctx.getImageData(0, 0, 160, 120).data;
    const avg = (x0, y0, x1, y1) => {
      let sum = 0;
      let n = 0;
      for (let y = y0; y < y1; y += 2) {
        for (let x = x0; x < x1; x += 2) {
          const i = (y * 160 + x) * 4;
          sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
          n++;
        }
      }
      return n ? sum / n : 0;
    };
    return {
      left: avg(0, 0, 80, 120),
      right: avg(80, 0, 160, 120),
      w: v.videoWidth,
      h: v.videoHeight,
      duration: v.duration,
      readyState: v.readyState,
    };
  }, selector);
}

/* ------------------------------------------------------------------ */
/*  Main                                                              */
/* ------------------------------------------------------------------ */

let browser;
try {
  const fixtures = buildFixtures();
  log(
    'Built ffmpeg fixtures in temp dir',
    fixtures.mp4.length > 1000 && fixtures.jpeg.length > 1000,
    `mp4=${fixtures.mp4.length}B jpeg=${fixtures.jpeg.length}B`,
  );

  browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: [
      '--force-color-profile=srgb',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  });

  /* ================================================================
     A. Parser tests via Vite import
     ================================================================ */
  const parserCtx = await browser.newContext(mobile());
  const parserPage = await parserCtx.newPage();
  await parserPage.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await parserPage.waitForTimeout(400);
  const parseFixture = async (buf) => {
    const b64 = buf.toString('base64');
    return await parserPage.evaluate(async (base64) => {
      const mod = await import('/src/data/motionPhoto.ts');
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'image/jpeg' });
      const result = await mod.parseMotionPhoto(blob);
      let videoBase64 = '';
      let videoSize = 0;
      let videoType = '';
      if (result.videoBlob) {
        videoSize = result.videoBlob.size;
        videoType = result.videoBlob.type;
        const arr = new Uint8Array(await result.videoBlob.arrayBuffer());
        let out = '';
        for (let i = 0; i < arr.length; i += 0x8000) {
          out += String.fromCharCode(...arr.subarray(i, i + 0x8000));
        }
        videoBase64 = btoa(out);
      }
      return {
        detected: result.detected,
        format: result.format ?? null,
        mime: result.mime ?? null,
        reason: result.reason ?? null,
        videoSize,
        videoType,
        videoBase64,
      };
    }, b64);
  };

  const mp4B64 = fixtures.mp4.toString('base64');
  const mp4Hash = sha(fixtures.mp4);
  for (const [name, expectedFormat] of [
    ['standard', 'motion-photo-1'],
    ['legacy', 'micro-video'],
    ['offByN', 'motion-photo-1'],
    ['noXmpTrailer', 'ftyp-scan'],
  ]) {
    const parsed = await parseFixture(fixtures.fixtures[name]);
    const matches = parsed.videoBase64 === mp4B64;
    log(
      `Parser: ${name} -> ${expectedFormat}, exact video/mp4 slice`,
      parsed.detected &&
        parsed.format === expectedFormat &&
        parsed.mime === 'video/mp4' &&
        parsed.videoType === 'video/mp4' &&
        matches &&
        parsed.videoSize === fixtures.mp4.length,
      `detected=${parsed.detected} format=${parsed.format} size=${parsed.videoSize} sha=${sha(Buffer.from(parsed.videoBase64, 'base64'))} expected=${mp4Hash}`,
    );
  }
  for (const name of [
    'plain',
    'truncated',
    'fakeMeta',
    'fakeEntropy',
    'garbage',
    'isolatedFtyp',
    'outOfBounds',
  ]) {
    const parsed = await parseFixture(fixtures.fixtures[name]);
    log(
      `Parser: ${name} rejected (detected:false, no throw)`,
      parsed.detected === false && !parsed.videoBlob,
      `detected=${parsed.detected} reason=${parsed.reason}`,
    );
  }
  const xmpMissing = await parseFixture(fixtures.fixtures.xmpNoBytes);
  log(
    'Parser: XMP MotionPhoto without bytes -> detected:false + reason',
    xmpMissing.detected === false && Boolean(xmpMissing.reason),
    `detected=${xmpMissing.detected} reason=${xmpMissing.reason}`,
  );
  const corruptParsed = await parseFixture(fixtures.fixtures.corruptMotion);
  log(
    'Parser: structurally valid corrupt MP4 still extracts for decode fallback',
    corruptParsed.detected &&
      corruptParsed.format === 'motion-photo-1' &&
      Buffer.from(corruptParsed.videoBase64, 'base64').equals(fixtures.corruptMp4),
    `detected=${corruptParsed.detected} size=${corruptParsed.videoSize}`,
  );
  await parserCtx.close();

  /* ================================================================
     B. Capture E2E: original + creative/crop/mirror + result/library/sheet
     ================================================================ */
  const mainCtx = await browser.newContext(mobile());
  await mainCtx.addInitScript(deterministicCameraInit);
  await mainCtx.addInitScript(urlTrackerInit);
  const page = await mainCtx.newPage();
  watch(page, 'main');
  await openCapture(page);
  await page.getByRole('button', { name: '原片直出' }).click();
  await page.waitForTimeout(350);

  const toggle = page.getByRole('button', { name: '动态照片' });
  log(
    'Dynamic mode defaults OFF with accessible 动态照片 toggle',
    (await toggle.count()) === 1 && (await toggle.getAttribute('aria-pressed')) === 'false',
    `pressed=${await toggle.getAttribute('aria-pressed')}`,
  );
  await toggle.click();
  log(
    'Clicking 动态照片 toggles aria-pressed true',
    (await toggle.getAttribute('aria-pressed')) === 'true',
  );

  await page.locator('.cap-shutter').click();
  await page.waitForSelector('.cap-motion-progress', { timeout: 4000 });
  const recordingShot = await page.evaluate(() => ({
    statusText: document.querySelector('.cap-motion-progress')?.innerText ?? '',
    shutterDisabled: document.querySelector('.cap-shutter')?.disabled ?? false,
    closeDisabled: document.querySelector('.cap-top-btn[aria-label="关闭直出相机"]')?.disabled ?? true,
    cancelDisabled: document.querySelector('.cap-motion-cancel')?.disabled ?? true,
    lookDisabled: document.querySelector('.cap-looks .cap-look')?.disabled ?? false,
    motionPressed: document.querySelector('.cap-motion-toggle')?.getAttribute('aria-pressed'),
    progressMax: document.querySelector('.cap-motion-progress-bar')?.getAttribute('aria-valuemax'),
  }));
  log(
    'Recording shows accessible progress and locks snapshot controls, keeps close/cancel',
    recordingShot.statusText.includes('动态录制中 2.5s') &&
      recordingShot.shutterDisabled &&
      !recordingShot.closeDisabled &&
      !recordingShot.cancelDisabled &&
      recordingShot.lookDisabled &&
      recordingShot.motionPressed === 'true' &&
      recordingShot.progressMax === '2500',
    JSON.stringify(recordingShot),
  );

  await page.waitForSelector('.cap-result', { timeout: 20000 });
  await page.waitForTimeout(400);
  const debugOriginal = await page.evaluate(() => window.__atelierMotionDebug ?? null);
  log(
    'Original motion recording ~2.5s concurrent with still; 4:3 960×720, muted video-only',
    debugOriginal &&
      debugOriginal.mime &&
      debugOriginal.mime.startsWith('video/') &&
      debugOriginal.width === 960 &&
      debugOriginal.height === 720 &&
      debugOriginal.durationMs >= 2200 &&
      debugOriginal.durationMs <= 2800 &&
      debugOriginal.renderedFrames >= 20 &&
      debugOriginal.rendererMode === 'original' &&
      debugOriginal.dimensions?.width === 960 &&
      debugOriginal.dimensions?.height === 720,
    JSON.stringify(debugOriginal),
  );
  const resultOriginal = await page.evaluate(() => {
    const video = document.querySelector('.cap-result-video');
    const img = document.querySelector('.cap-result-img-wrap img');
    const text = document.querySelector('.cap-result')?.innerText ?? '';
    return {
      badge: document.querySelector('.cap-result-motion-badge')?.innerText ?? '',
      imgOk: Boolean(img && img.complete && img.naturalWidth > 0),
      hasVideo: Boolean(video),
      playsInline: video?.playsInline ?? false,
      muted: video?.muted ?? false,
      loop: video?.loop ?? false,
      text,
      badgeLegacy: document.querySelector('.cap-result-badge')?.innerText ?? '',
    };
  });
  log(
    'Result shows still initially + 动态 badge + video + copy + all existing actions',
    resultOriginal.badge.includes('动态') &&
      resultOriginal.imgOk &&
      resultOriginal.hasVideo &&
      resultOriginal.playsInline &&
      resultOriginal.muted &&
      resultOriginal.loop &&
      resultOriginal.text.includes('App 内动态照片（静帧 + 短动态视频）') &&
      resultOriginal.text.includes('播放动态') &&
      resultOriginal.text.includes('保存动态视频') &&
      resultOriginal.text.includes('给这张直出加边框') &&
      resultOriginal.text.includes('再拍一张') &&
      resultOriginal.text.includes('继续调整') &&
      resultOriginal.text.includes('完成 · 返回') &&
      resultOriginal.badgeLegacy.includes('原片'),
    `badge=${resultOriginal.badge.replace(/\n/g, ' ')} legacy=${resultOriginal.badgeLegacy.replace(/\n/g, ' ')}`,
  );
  await page.getByRole('button', { name: /播放动态/ }).click();
  await page.waitForFunction(
    () => {
      const v = document.querySelector('.cap-result-video');
      return v && !v.paused && v.currentTime > 0.05;
    },
    null,
    { timeout: 6000 },
  );
  const playingLabel = await page.locator('.cap-result-motion-actions .btn').first().innerText();
  await page.locator('.cap-result-motion-actions .btn').first().click();
  await page.waitForFunction(
    () => {
      const v = document.querySelector('.cap-result-video');
      return v && v.paused;
    },
    null,
    { timeout: 4000 },
  );
  const pausedLabel = await page.locator('.cap-result-motion-actions .btn').first().innerText();
  log(
    'Result 播放动态 / 暂停 toggle controls video playback',
    playingLabel.includes('暂停') && pausedLabel.includes('播放动态'),
    `${playingLabel.replace(/\n/g, ' ')} → ${pausedLabel.replace(/\n/g, ' ')}`,
  );
  const dlResultVideo = await captureDownload(page, () =>
    page.getByRole('button', { name: /保存动态视频/ }).click(),
  );
  const sigResultVideo = videoSignature(dlResultVideo.buf);
  log(
    'Result 保存动态视频 downloads sanitized *_Live_* file (>1KB valid MP4/WebM)',
    /_Live_/.test(dlResultVideo.suggested) &&
      dlResultVideo.suggested.endsWith(extForSignature(sigResultVideo)) &&
      Boolean(sigResultVideo) &&
      dlResultVideo.buf.length > 1024,
    `${dlResultVideo.suggested} ${dlResultVideo.buf.length}B sig=${sigResultVideo}`,
  );
  await checkNoOverflow(page, 'capture result @390×844');
  await page.setViewportSize({ width: 375, height: 834 });
  await page.waitForTimeout(250);
  await checkNoOverflow(page, 'capture result @375×834');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);

  const stateAfterOriginal = await readPersistedState(page);
  const capturedMotionItem = stateAfterOriginal?.library?.find(
    (it) => it.source === 'capture' && it.motion && it.motion.mode === 'capture',
  );
  const idbAfterOriginal = await readIdbKeys(page);
  const persistedJson = await page.evaluate(() => localStorage.getItem('atelier67-app-v1') ?? '');
  log(
    'Persisted state stores only motion metadata + blobKey; blob lives in IDB',
    Boolean(capturedMotionItem) &&
      capturedMotionItem.motion.blobKey === `motion:${capturedMotionItem.id}` &&
      idbAfterOriginal.includes(capturedMotionItem.motion.blobKey) &&
      !capturedMotionItem.motion.blob &&
      !persistedJson.includes('data:video') &&
      !persistedJson.includes('data:image/jpeg;base64'),
    `key=${capturedMotionItem?.motion?.blobKey} idbKeys=${idbAfterOriginal.length}`,
  );

  // Retake -> creative look + 1:1 crop + front mirror
  await page.locator('.cap-result-secondary .btn', { hasText: '再拍一张' }).click();
  await waitLive(page);
  if ((await toggle.getAttribute('aria-pressed')) !== 'true') await toggle.click();
  await page.getByRole('button', { name: '直出外观：夜航' }).click();
  await page.waitForTimeout(350);
  await page.getByRole('button', { name: '拍摄参数' }).click();
  await page.waitForSelector('.cap-params-sheet', { timeout: 4000 });
  await page.getByRole('button', { name: '画幅 1:1' }).click();
  await page.waitForTimeout(250);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.cap-params-sheet', { state: 'detached', timeout: 3000 });
  await page.getByRole('button', { name: '切换前后摄像头' }).click();
  await waitLive(page);
  await page.waitForTimeout(400);
  await page.locator('.cap-shutter').click();
  await page.waitForSelector('.cap-motion-progress', { timeout: 4000 });
  await page.waitForSelector('.cap-result', { timeout: 20000 });
  await page.waitForTimeout(450);
  const debugCreative = await page.evaluate(() => window.__atelierMotionDebug ?? null);
  const creativeFrame = await sampleResultVideo(page);
  log(
    'Creative look + 1:1 crop + front mirror records 720×720 via R2 renderer',
    debugCreative &&
      debugCreative.width === 720 &&
      debugCreative.height === 720 &&
      debugCreative.mime?.startsWith('video/') &&
      debugCreative.durationMs >= 2200 &&
      debugCreative.durationMs <= 2800 &&
      ['webgl', 'cpu'].includes(debugCreative.rendererMode) &&
      debugCreative.rendererMode !== 'original' &&
      debugCreative.renderedFrames >= 20,
    JSON.stringify(debugCreative),
  );
  log(
    'Front-facing dynamic clip is horizontally mirrored relative to the deterministic source',
    creativeFrame && creativeFrame.right > creativeFrame.left + 12,
    JSON.stringify(creativeFrame),
  );
  const stateAfterCreative = await readPersistedState(page);
  const creativeEdit = stateAfterCreative?.library?.find(
    (it) => it.kind === 'edit' && it.edit?.label === '夜航' && it.edit?.direct,
  );
  const creativeRaw = stateAfterCreative?.library?.find(
    (it) => it.kind === 'photo' && it.source === 'capture' && !it.motion && it.addedAt > capturedMotionItem.addedAt,
  );
  log(
    'Creative capture attaches baked clip to direct edit and leaves raw photo without motion',
    Boolean(creativeEdit?.motion) &&
      creativeEdit.motion.mode === 'capture' &&
      Boolean(creativeRaw) &&
      !creativeRaw.motion,
    `editMotion=${creativeEdit?.motion?.blobKey ?? 'none'} rawMotion=${creativeRaw?.motion ? 'yes' : 'no'}`,
  );

  await page.locator('.cap-result-done').click();
  await page.waitForSelector('.cap-root', { state: 'detached', timeout: 8000 });
  await goLibraryMine(page);
  const cardInfo = await page.evaluate(() => {
    return [...document.querySelectorAll('.lib-card')].map((card) => ({
      text: card.innerText.replace(/\n/g, ' / '),
      label: card.getAttribute('aria-label') ?? '',
      motion: card.querySelector('.lib-motion-badge')?.innerText ?? '',
    }));
  });
  const motionCards = cardInfo.filter((c) => c.motion === '动态');
  const editCard = cardInfo.find((c) => c.text.includes('直出 · 夜航'));
  const rawBadgeCards = cardInfo.filter((c) => c.text.includes('直拍原片') && c.motion === '动态');
  const rawNoBadgeCards = cardInfo.filter((c) => c.text.includes('直拍原片') && !c.motion);
  log(
    'Library badges only owners (original raw + creative edit) and reflects 动态 in aria-label',
    motionCards.length === 2 &&
      Boolean(editCard?.motion === '动态') &&
      rawBadgeCards.length === 1 &&
      rawNoBadgeCards.length >= 1 &&
      motionCards.every((c) => c.label.includes('动态照片')),
    `motionCards=${motionCards.length} labels=${motionCards.map((c) => c.label).join(' | ')}`,
  );

  // PhotoSheet of original capture motion
  const originalCardLocator = page.locator('.lib-card', { hasText: '直拍原片' }).filter({
    has: page.locator('.lib-motion-badge'),
  });
  await originalCardLocator.first().click();
  await page.waitForSelector('.ps-motion-card', { timeout: 8000 });
  await page.waitForSelector('.ps-motion-video', { state: 'attached', timeout: 5000 });
  await page.waitForFunction(
    () => {
      const v = document.querySelector('.ps-motion-video');
      return v && v.readyState >= 1 && v.getAttribute('src');
    },
    null,
    { timeout: 8000 },
  );
  const sheetInfo = await page.evaluate(() => {
    const card = document.querySelector('.ps-motion-card');
    const video = document.querySelector('.ps-motion-video');
    return {
      text: card?.innerText ?? '',
      body: document.querySelector('.photo-sheet')?.innerText ?? '',
      badge: document.querySelector('.ps-photo-motion-badge')?.innerText ?? '',
      sourceNote: document.querySelector('.ps-motion-source-note')?.innerText ?? '',
      playsInline: video?.playsInline ?? false,
      muted: video?.muted ?? false,
      loop: video?.loop ?? false,
      frameEntry: Boolean(document.querySelector('.ps-frame-entry')),
    };
  });
  log(
    'PhotoSheet motion card shows still + 动态 badge + copy + playback/save controls + frame entry',
    sheetInfo.badge.includes('动态') &&
      sheetInfo.text.includes('App 内动态照片（静帧 + 短动态视频）') &&
      sheetInfo.text.includes('播放动态') &&
      sheetInfo.text.includes('暂停') &&
      sheetInfo.text.includes('重播') &&
      sheetInfo.text.includes('保存静帧') &&
      sheetInfo.text.includes('保存动态') &&
      sheetInfo.playsInline &&
      sheetInfo.muted &&
      sheetInfo.loop &&
      sheetInfo.sourceNote === '' &&
      sheetInfo.frameEntry,
    `badge=${sheetInfo.badge.replace(/\n/g, ' ')} source="${sheetInfo.sourceNote}"`,
  );
  await page.getByRole('button', { name: /播放动态/ }).click();
  await page.waitForFunction(
    () => {
      const v = document.querySelector('.ps-motion-video');
      return v && !v.paused && v.currentTime > 0.03;
    },
    null,
    { timeout: 6000 },
  );
  await page.getByRole('button', { name: /暂停/ }).click();
  await page.waitForFunction(
    () => {
      const v = document.querySelector('.ps-motion-video');
      return v && v.paused;
    },
    null,
    { timeout: 4000 },
  );
  const replayEnabled = await page.getByRole('button', { name: /重播/ }).isEnabled();
  await page.getByRole('button', { name: /重播/ }).click();
  await page.waitForFunction(
    () => {
      const v = document.querySelector('.ps-motion-video');
      return v && !v.paused && v.currentTime >= 0;
    },
    null,
    { timeout: 6000 },
  );
  log('PhotoSheet 播放动态 → 暂停 → 重播 controls work', replayEnabled);
  await page.getByRole('button', { name: /暂停/ }).click();
  await checkNoOverflow(page, 'PhotoSheet @390×844');
  await page.setViewportSize({ width: 375, height: 834 });
  await page.waitForTimeout(250);
  await checkNoOverflow(page, 'PhotoSheet @375×834');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const dlSheetVideo = await captureDownload(page, () =>
    page.getByRole('button', { name: /保存动态/ }).click(),
  );
  const sigSheetVideo = videoSignature(dlSheetVideo.buf);
  log(
    'PhotoSheet 保存动态 reads IDB blob and downloads *_Live_* video (>1KB valid)',
    /_Live_/.test(dlSheetVideo.suggested) &&
      dlSheetVideo.suggested.endsWith(extForSignature(sigSheetVideo)) &&
      Boolean(sigSheetVideo) &&
      dlSheetVideo.buf.length > 1024,
    `${dlSheetVideo.suggested} ${dlSheetVideo.buf.length}B sig=${sigSheetVideo}`,
  );
  const dlSheetStill = await captureDownload(page, () =>
    page.getByRole('button', { name: /保存静帧/ }).click(),
  );
  log(
    'PhotoSheet explicit 保存静帧 downloads a JPEG still',
    dlSheetStill.suggested.toLowerCase().endsWith('.jpg') &&
      dlSheetStill.buf[0] === 0xff &&
      dlSheetStill.buf[1] === 0xd8 &&
      dlSheetStill.buf.length > 1024,
    `${dlSheetStill.suggested} ${dlSheetStill.buf.length}B`,
  );
  await page.locator('.sheet-close').click();
  await page.waitForTimeout(400);

  // Source-clip resolution for an edit without its own motion + cycle-safe label.
  const stateBeforeInject = await readPersistedState(page);
  const ownerPhoto = stateBeforeInject.library.find(
    (it) => it.kind === 'photo' && it.motion && it.source === 'capture',
  );
  const injectedEditId = 'edit-source-motion-test';
  const injectedEdit = {
    id: injectedEditId,
    kind: 'edit',
    sourceRef: { kind: 'library', itemId: ownerPhoto.id },
    edit: {
      label: '来源动态测试',
      grain: 0.2,
      vignette: 0.2,
      intensity: 0.8,
      adjustments: { exposure: 0, contrast: 0, temperature: 0, fade: 0, grain: 0, vignette: 0 },
    },
    previewKey: ownerPhoto.previewKey,
    fileName: 'source-motion-test.jpg',
    title: '来源动态测试作品',
    addedAt: ownerPhoto.addedAt + 1000,
    width: ownerPhoto.width,
    height: ownerPhoto.height,
    meta: ownerPhoto.meta,
  };
  await page.evaluate(
    ({ edit, id }) => {
      const raw = JSON.parse(localStorage.getItem('atelier67-app-v1'));
      raw.state.library = [edit, ...raw.state.library];
      localStorage.setItem('atelier67-app-v1', JSON.stringify(raw));
    },
    { edit: injectedEdit, id: injectedEditId },
  );
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2400);
  await goLibraryMine(page);
  const injectedCard = page.locator('.lib-card', { hasText: '来源动态测试作品' });
  log(
    'Edit without own motion is not badged in Library',
    (await injectedCard.count()) === 1 &&
      (await injectedCard.locator('.lib-motion-badge').count()) === 0,
  );
  await injectedCard.click();
  await page.waitForSelector('.ps-motion-card', { timeout: 8000 });
  const sourceSheet = await page.evaluate(() => ({
    sourceNote: document.querySelector('.ps-motion-source-note')?.innerText ?? '',
    copy: document.querySelector('.ps-motion-card')?.innerText ?? '',
  }));
  log(
    'PhotoSheet resolves source clip cycle-safely and labels 原照片动态视频，未应用本次调整',
    sourceSheet.sourceNote === '原照片动态视频，未应用本次调整' &&
      sourceSheet.copy.includes('保存动态'),
    sourceSheet.sourceNote,
  );
  await page.waitForFunction(
    () => {
      const v = document.querySelector('.ps-motion-video');
      return v && v.readyState >= 1 && v.getAttribute('src');
    },
    null,
    { timeout: 8000 },
  );
  await page.getByRole('button', { name: /播放动态/ }).click();
  await page.waitForFunction(
    () => {
      const v = document.querySelector('.ps-motion-video');
      return v && !v.paused;
    },
    null,
    { timeout: 6000 },
  );
  await page.getByRole('button', { name: /暂停/ }).click();
  log('Source motion clip plays in PhotoSheet', true);
  await page.locator('.sheet-close').click();
  await page.waitForTimeout(300);
  await mainCtx.close();

  /* ================================================================
     C. Local import: synthetic Motion Photo, decode fallback, XMP fallback, plain
     ================================================================ */
  const importCtx = await browser.newContext(mobile());
  await importCtx.addInitScript(urlTrackerInit);
  const importPage = await importCtx.newPage();
  watch(importPage, 'import');
  await importPage.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await importPage.waitForTimeout(2200);
  await importPage.locator('.tabbar .tab-item', { hasText: '图库' }).click();
  await importPage.waitForTimeout(800);
  const importInput = importPage.locator('.library-screen input[type=file]');

  await importInput.setInputFiles(fixtures.paths.standard);
  await importPage.waitForTimeout(1500);
  const importedCard = importPage.locator('.lib-card', { hasText: 'standard' });
  log(
    'Local Motion Photo import succeeds with 动态 badge and accessible label',
    (await importedCard.count()) === 1 &&
      (await importedCard.locator('.lib-motion-badge').innerText()) === '动态' &&
      (await importedCard.getAttribute('aria-label'))?.includes('动态照片'),
    await importedCard.getAttribute('aria-label').catch(() => ''),
  );
  await importedCard.click();
  await importPage.waitForSelector('.ps-motion-card', { timeout: 8000 });
  await importPage.waitForFunction(
    () => {
      const v = document.querySelector('.ps-motion-video');
      return v && v.readyState >= 1 && v.videoWidth > 0;
    },
    null,
    { timeout: 8000 },
  );
  const importedSheetInfo = await importPage.evaluate(() => {
    const video = document.querySelector('.ps-motion-video');
    return {
      text: document.querySelector('.ps-motion-card')?.innerText ?? '',
      videoW: video?.videoWidth ?? 0,
      videoH: video?.videoHeight ?? 0,
      sourceNote: document.querySelector('.ps-motion-source-note')?.innerText ?? '',
    };
  });
  log(
    'Imported Motion Photo sheet shows 动态 badge/copy and playable clip metadata',
    importedSheetInfo.text.includes('动态照片（静帧 + 短动态视频）') &&
      importedSheetInfo.videoW > 0 &&
      importedSheetInfo.videoH > 0 &&
      importedSheetInfo.sourceNote === '',
    `video=${importedSheetInfo.videoW}×${importedSheetInfo.videoH}`,
  );
  await importPage.getByRole('button', { name: /播放动态/ }).click();
  await importPage.waitForFunction(
    () => {
      const v = document.querySelector('.ps-motion-video');
      return v && !v.paused && v.currentTime > 0.03;
    },
    null,
    { timeout: 6000 },
  );
  await importPage.getByRole('button', { name: /暂停/ }).click();
  await importPage.getByRole('button', { name: /重播/ }).click();
  await importPage.waitForFunction(
    () => {
      const v = document.querySelector('.ps-motion-video');
      return v && !v.paused;
    },
    null,
    { timeout: 6000 },
  );
  await importPage.getByRole('button', { name: /暂停/ }).click();
  const dlImported = await captureDownload(importPage, () =>
    importPage.getByRole('button', { name: /保存动态/ }).click(),
  );
  log(
    'Imported Motion Photo 保存动态 downloads exact extracted MP4 (>1KB valid signature)',
    /_Live_/.test(dlImported.suggested) &&
      dlImported.suggested.endsWith('.mp4') &&
      videoSignature(dlImported.buf) === 'mp4' &&
      dlImported.buf.equals(fixtures.mp4),
    `${dlImported.suggested} ${dlImported.buf.length}B matches=${dlImported.buf.equals(fixtures.mp4)}`,
  );
  await importPage.locator('.sheet-close').click();
  await importPage.waitForTimeout(300);

  // Also import plain JPEG silently.
  await importInput.setInputFiles(fixtures.paths.plain);
  await importPage.waitForTimeout(1400);
  const toastAfterPlain = await importPage.locator('.toast').allInnerTexts();
  const plainCard = importPage.locator('.lib-card', { hasText: 'plain' });
  log(
    'Plain JPEG imports silently (no motion warning) and has no badge',
    (await plainCard.count()) === 1 &&
      (await plainCard.locator('.lib-motion-badge').count()) === 0 &&
      !toastAfterPlain.some((t) => t.includes('动态照片只拿到静帧') || t.includes('无法解码该动态视频')),
    toastAfterPlain.join(' | '),
  );
  await importCtx.close();

  // XMP without bytes fallback
  const xmpCtx = await browser.newContext(mobile());
  const xmpPage = await xmpCtx.newPage();
  watch(xmpPage, 'xmp-fallback');
  await xmpPage.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await xmpPage.waitForTimeout(2200);
  await xmpPage.locator('.tabbar .tab-item', { hasText: '图库' }).click();
  await xmpPage.waitForTimeout(600);
  await xmpPage.locator('.library-screen input[type=file]').setInputFiles(fixtures.paths.xmpNoBytes);
  await xmpPage.waitForTimeout(1300);
  const xmpToasts = await xmpPage.locator('.toast').allInnerTexts();
  const xmpCard = xmpPage.locator('.lib-card', { hasText: 'xmpNoBytes' });
  const xmpState = await readPersistedState(xmpPage);
  const xmpItem = xmpState?.library?.find((it) => it.fileName.includes('xmpNoBytes'));
  log(
    'XMP motion evidence without bytes keeps still, counts success, surfaces qualified notice, no motion meta',
    (await xmpCard.count()) === 1 &&
      (await xmpCard.locator('.lib-motion-badge').count()) === 0 &&
      xmpToasts.some((t) => t.includes('这张动态照片只拿到静帧，动态片段不可用')) &&
      Boolean(xmpItem) &&
      !xmpItem.motion,
    xmpToasts.join(' | '),
  );
  await xmpCtx.close();

  // Decode-error fallback (structurally valid MP4 bytes, undecodable)
  const decodeCtx = await browser.newContext(mobile());
  await decodeCtx.addInitScript(urlTrackerInit);
  const decodePage = await decodeCtx.newPage();
  watch(decodePage, 'decode-fallback');
  await decodePage.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await decodePage.waitForTimeout(2200);
  await decodePage.locator('.tabbar .tab-item', { hasText: '图库' }).click();
  await decodePage.waitForTimeout(600);
  await decodePage.locator('.library-screen input[type=file]').setInputFiles(fixtures.paths.corruptMotion);
  await decodePage
    .locator('.toast', { hasText: '当前浏览器无法解码该动态视频，仅显示静帧' })
    .waitFor({ timeout: 6000 })
    .catch(() => {});
  const decodeToasts = await decodePage.locator('.toast').allInnerTexts();
  const decodeCard = decodePage.locator('.lib-card', { hasText: 'corruptMotion' });
  const decodeState = await readPersistedState(decodePage);
  const decodeItem = decodeState?.library?.find((it) => it.fileName.includes('corruptMotion'));
  const decodeIdbKeys = await readIdbKeys(decodePage);
  log(
    'Decode-error Motion Photo keeps still + valid motionBlob/metadata + one-time decode notice',
    (await decodeCard.count()) === 1 &&
      decodeToasts.some((t) => t.includes('当前浏览器无法解码该动态视频，仅显示静帧')) &&
      Boolean(decodeItem?.motion) &&
      decodeIdbKeys.includes(decodeItem.motion.blobKey) &&
      decodeItem.motion.durationMs === 0,
    `toasts=${decodeToasts.join(' | ')} motion=${decodeItem?.motion?.blobKey}`,
  );
  if (await decodeCard.count()) {
    await decodeCard.click();
    await decodePage.waitForSelector('.ps-motion-card', { timeout: 8000 });
    await decodePage.waitForTimeout(800);
    const decodeSheet = await decodePage.evaluate(() => ({
      still: Boolean(document.querySelector('.ps-photo img')),
      status: document.querySelector('.ps-motion-status.is-error')?.innerText ?? '',
      toast: [...document.querySelectorAll('.toast')].map((t) => t.innerText).join(' | '),
    }));
    log(
      'Decode-error PhotoSheet remains graceful (still shown, decode status/notice, no crash)',
      decodeSheet.still &&
        (decodeSheet.status.includes('当前浏览器无法解码该动态视频，仅显示静帧') ||
          decodeSheet.toast.includes('当前浏览器无法解码该动态视频，仅显示静帧')),
      JSON.stringify(decodeSheet),
    );
  }
  await decodeCtx.close();

  /* ================================================================
     D. Lazy hydration, recursive delete cascade, reset cleanup
     ================================================================ */
  const cascadeCtx = await browser.newContext(mobile());
  await cascadeCtx.addInitScript(urlTrackerInit);
  const cascadePage = await cascadeCtx.newPage();
  watch(cascadePage, 'cascade');
  await cascadePage.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await cascadePage.waitForTimeout(2200);
  await cascadePage.locator('.tabbar .tab-item', { hasText: '图库' }).click();
  await cascadePage.waitForTimeout(600);
  await cascadePage.locator('.library-screen input[type=file]').setInputFiles(fixtures.paths.standard);
  await cascadePage.waitForTimeout(1500);
  const cascadeState = await readPersistedState(cascadePage);
  const motionPhoto = cascadeState?.library?.find(
    (it) => it.kind === 'photo' && it.motion && it.motion.mode === 'motion-photo',
  );
  const motionKey = `motion:${motionPhoto.id}`;
  const idbBefore = await readIdbKeys(cascadePage);
  log(
    'Imported Motion Photo saves motion blob in IDB under motion:<id>',
    Boolean(motionPhoto) && idbBefore.includes(motionKey),
    `key=${motionKey}`,
  );

  // Add dependent edit chain (photo -> edit1 -> edit2) to prove recursive cascade.
  const edit1Id = 'edit-chain-1';
  const edit2Id = 'edit-chain-2';
  const makeEdit = (id, sourceId, addedAt) => ({
    id,
    kind: 'edit',
    sourceRef: { kind: 'library', itemId: sourceId },
    edit: {
      label: '链式调整',
      grain: 0.2,
      vignette: 0.2,
      intensity: 0.8,
      adjustments: { exposure: 0, contrast: 0, temperature: 0, fade: 0, grain: 0, vignette: 0 },
    },
    previewKey: motionPhoto.previewKey,
    fileName: `${id}.jpg`,
    title: id,
    addedAt,
    width: motionPhoto.width,
    height: motionPhoto.height,
    meta: motionPhoto.meta,
  });
  await cascadePage.evaluate(
    ({ photoId, edit1, edit2 }) => {
      const raw = JSON.parse(localStorage.getItem('atelier67-app-v1'));
      raw.state.library = [edit2, edit1, ...raw.state.library];
      localStorage.setItem('atelier67-app-v1', JSON.stringify(raw));
      sessionStorage.removeItem('a67-url-created');
      sessionStorage.removeItem('a67-url-revoked');
    },
    {
      photoId: motionPhoto.id,
      edit1: makeEdit(edit1Id, motionPhoto.id, motionPhoto.addedAt + 1),
      edit2: makeEdit(edit2Id, edit1Id, motionPhoto.addedAt + 2),
    },
  );
  await cascadePage.reload({ waitUntil: 'networkidle' });
  await cascadePage.waitForTimeout(2600);
  await goLibraryMine(cascadePage);
  const createdAfterReload = await readSessionUrls(cascadePage);
  const motionUrlBeforeOpen = createdAfterReload.created.find(
    (e) => e.size === fixtures.mp4.length && e.type === 'video/mp4',
  );
  log(
    'Lazy hydration: motion blob URL is not created until PhotoSheet opens',
    !motionUrlBeforeOpen,
    `created=${createdAfterReload.created.length}`,
  );
  const cascadeCard = cascadePage.locator('.lib-card', { hasText: motionPhoto.title });
  await cascadeCard.click();
  await cascadePage.waitForSelector('.ps-motion-card', { timeout: 8000 });
  await cascadePage.waitForFunction(
    () => {
      const v = document.querySelector('.ps-motion-video');
      return v && v.readyState >= 1 && v.getAttribute('src');
    },
    null,
    { timeout: 8000 },
  );
  const urlsAfterOpen = await readSessionUrls(cascadePage);
  const motionUrl = urlsAfterOpen.created.find(
    (e) => e.size === fixtures.mp4.length && e.type === 'video/mp4',
  );
  log(
    'PhotoSheet lazy-loads motion URL via ensureMotionUrl on open',
    Boolean(motionUrl),
    `urls=${urlsAfterOpen.created.length} motionUrl=${motionUrl?.url?.slice(0, 24)}`,
  );
  await cascadePage.locator('.sheet-danger-btn').click();
  await cascadePage.waitForSelector('.ps-danger-note', { timeout: 3000 });
  await cascadePage.locator('.sheet-footer .btn-accent', { hasText: '确认移除' }).click();
  await cascadePage.waitForSelector('.sheet', { state: 'detached', timeout: 8000 });
  await cascadePage.waitForTimeout(700);
  const finalState = await readPersistedState(cascadePage);
  const remainingIds = new Set(finalState.library.map((it) => it.id));
  const idbAfterDelete = await readIdbKeys(cascadePage);
  const urlsAfterDelete = await readSessionUrls(cascadePage);
  const motionRevokedCount = urlsAfterDelete.revoked.filter((u) => u === motionUrl?.url).length;
  log(
    'Delete cascade removes target + recursive dependent edits, deletes motion IDB key, revokes URL once',
    !remainingIds.has(motionPhoto.id) &&
      !remainingIds.has(edit1Id) &&
      !remainingIds.has(edit2Id) &&
      !idbAfterDelete.includes(motionKey) &&
      !idbAfterDelete.includes(motionPhoto.previewKey) &&
      !idbAfterDelete.includes(motionPhoto.blobKey) &&
      motionRevokedCount === 1,
    `remaining=${remainingIds.size} idbKeys=${idbAfterDelete.length} revoked=${motionRevokedCount}`,
  );
  await cascadeCtx.close();

  // Reset cleanup from a fresh context with motion URL live
  const resetCtx = await browser.newContext(mobile());
  await resetCtx.addInitScript(urlTrackerInit);
  const resetPage = await resetCtx.newPage();
  watch(resetPage, 'reset');
  await resetPage.goto(BASE, { waitUntil: 'networkidle', timeout: 60000 });
  await resetPage.waitForTimeout(2200);
  await resetPage.locator('.tabbar .tab-item', { hasText: '图库' }).click();
  await resetPage.waitForTimeout(600);
  await resetPage.locator('.library-screen input[type=file]').setInputFiles(fixtures.paths.standard);
  await resetPage.waitForTimeout(1500);
  const resetStateBefore = await readPersistedState(resetPage);
  const resetImported = resetStateBefore?.library?.find((it) =>
    String(it.fileName || '').includes('standard'),
  );
  const resetCard = resetPage.locator('.lib-card', { hasText: 'standard' });
  await resetCard.click();
  await resetPage.waitForSelector('.ps-motion-card', { timeout: 8000 });
  await resetPage.waitForFunction(
    () => {
      const v = document.querySelector('.ps-motion-video');
      return v && v.getAttribute('src');
    },
    null,
    { timeout: 8000 },
  );
  const resetUrlsBefore = await readSessionUrls(resetPage);
  const liveMotionUrl = resetUrlsBefore.created.find(
    (e) => e.size === fixtures.mp4.length && e.type === 'video/mp4',
  );
  await resetPage.locator('.sheet-close').click();
  await resetPage.waitForTimeout(300);
  await resetPage.locator('.tabbar .tab-item', { hasText: '首页' }).click();
  await resetPage.waitForTimeout(800);
  await resetPage.locator('.home-cover-top .icon-btn').click();
  await resetPage.waitForTimeout(800);
  await resetPage.locator('.sheet-body').evaluate((el) => el.scrollTo({ top: 800 }));
  await resetPage.waitForTimeout(400);
  await resetPage.locator('.settings-reset-btn').click();
  await resetPage.waitForTimeout(400);
  await resetPage.locator('.settings-reset-actions .btn-accent').click();
  await resetPage.waitForTimeout(4200);
  const resetIdbKeys = await readIdbKeys(resetPage);
  const resetState = await readPersistedState(resetPage);
  const resetUrlsAfter = await readSessionUrls(resetPage);
  const liveMotionRevoked = resetUrlsAfter.revoked.filter((u) => u === liveMotionUrl?.url).length;
  log(
    'resetDemo clears IDB + persisted state, revokes unique live motion URL',
    resetIdbKeys.every(
      (k) =>
        !k.startsWith('motion:') &&
        !k.startsWith('photo:') &&
        !k.startsWith('local:') &&
        k !== motionPhoto.previewKey &&
        k !== `motion:${resetImported?.id}` &&
        k !== `photo:${resetImported?.id}` &&
        k !== `preview:${resetImported?.id}`,
    ) &&
      Boolean(resetState) &&
      !resetState.library.some((it) => it.motion) &&
      Boolean(liveMotionUrl) &&
      liveMotionRevoked === 1,
    `idbKeys=${resetIdbKeys.length} lib=${resetState?.library?.length} revoked=${liveMotionRevoked}`,
  );
  await resetCtx.close();

  /* ================================================================
     E. Failure honesty: missing MediaRecorder / MIME / error / captureStream
     ================================================================ */
  const failureCases = [
    {
      name: 'missing MediaRecorder',
      init: () => {
        try {
          Object.defineProperty(window, 'MediaRecorder', {
            value: undefined,
            configurable: true,
            writable: true,
          });
        } catch {
          delete window.MediaRecorder;
        }
      },
    },
    {
      name: 'unsupported MIME',
      init: () => {
        const patch = () => {
          if (window.MediaRecorder) {
            try {
              window.MediaRecorder.isTypeSupported = () => false;
            } catch {
              /* noop */
            }
          }
        };
        patch();
        setTimeout(patch, 0);
      },
    },
    {
      name: 'recorder error',
      init: () => {
        class FakeMediaRecorder extends EventTarget {
          constructor(stream, options) {
            super();
            this.stream = stream;
            this.mimeType = options?.mimeType || 'video/mp4';
            this.state = 'inactive';
          }
          static isTypeSupported() {
            return true;
          }
          start() {
            this.state = 'recording';
            setTimeout(() => {
              if (this.state === 'inactive') return;
              this.state = 'inactive';
              const ev = new Event('error');
              if (typeof this.onerror === 'function') this.onerror(ev);
              this.dispatchEvent(ev);
            }, 250);
          }
          stop() {
            if (this.state === 'inactive') return;
            this.state = 'inactive';
            const ev = new Event('stop');
            if (typeof this.onstop === 'function') this.onstop(ev);
            this.dispatchEvent(ev);
          }
        }
        try {
          Object.defineProperty(window, 'MediaRecorder', {
            value: FakeMediaRecorder,
            configurable: true,
            writable: true,
          });
        } catch {
          /* noop */
        }
      },
    },
    {
      name: 'captureStream failure',
      init: () => {},
      beforeShutter: (page) =>
        page.evaluate(() => {
          HTMLCanvasElement.prototype.captureStream = () => {
            throw new Error('captureStream blocked');
          };
        }),
    },
  ];
  for (const failure of failureCases) {
    const ctx = await browser.newContext(mobile());
    await ctx.addInitScript(deterministicCameraInit);
    if (failure.init) await ctx.addInitScript(failure.init);
    const fpage = await ctx.newPage();
    watch(fpage, `failure:${failure.name}`);
    await openCapture(fpage);
    if (failure.beforeShutter) await failure.beforeShutter(fpage);
    const toggleBtn = fpage.getByRole('button', { name: '动态照片' });
    if ((await toggleBtn.getAttribute('aria-pressed')) !== 'true') await toggleBtn.click();
    await fpage.locator('.cap-shutter').click();
    await fpage.waitForSelector('.cap-result', { timeout: 20000 });
    await fpage.waitForTimeout(400);
    const failInfo = await fpage.evaluate(() => ({
      text: document.querySelector('.cap-result')?.innerText ?? '',
      notice: document.querySelector('.cap-result-motion-notice')?.innerText ?? '',
      hasVideo: Boolean(document.querySelector('.cap-result-video')),
      imgOk: Boolean(
        document.querySelector('.cap-result-img-wrap img')?.complete &&
          document.querySelector('.cap-result-img-wrap img')?.naturalWidth > 0,
      ),
      badge: document.querySelector('.cap-result-motion-badge')?.innerText ?? '',
    }));
    const failState = await readPersistedState(fpage);
    const rawSaved = failState?.library?.some(
      (it) => it.kind === 'photo' && it.source === 'capture',
    );
    log(
      `Failure fallback (${failure.name}): still saved normally + honest notice, no motion`,
      failInfo.notice.includes('当前环境不支持动态录制，已保留静帧') &&
        failInfo.imgOk &&
        !failInfo.hasVideo &&
        !failInfo.badge.includes('动态') &&
        Boolean(rawSaved),
      `notice="${failInfo.notice}"`,
    );
    await ctx.close();
  }
} catch (e) {
  log('FATAL: unexpected error', false, e instanceof Error ? e.message.split('\n')[0] : String(e));
  errors.push('FATAL: ' + (e instanceof Error ? e.stack : String(e)));
} finally {
  try {
    if (browser) await browser.close();
  } catch {
    /* noop */
  }
  try {
    rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    /* noop */
  }
}

const errOk = errors.length === 0;
log('No console / page errors across flows', errOk, JSON.stringify(errors.slice(0, 6)));
console.log('\n=== SUMMARY ===');
console.log(JSON.stringify(results, null, 2));
if (results.some((r) => !r.ok)) process.exitCode = 2;
