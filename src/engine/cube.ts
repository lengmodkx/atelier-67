/**
 * 3D LUT toolkit — parses, samples, resamples and serialises Adobe `.cube`
 * files. All LUT data is stored as 8-bit RGB triples in 0..255, ordered with
 * red varying fastest, green next, blue slowest (the `.cube` convention).
 */
export interface Lut3D {
  size: number;
  /** length = size^3 * 3, values 0..255, index = (b*N*N + g*N + r) * 3 */
  data: Uint8Array;
  title?: string;
}

export interface LutSampler {
  size: number;
  max: number;
  data: Uint8Array;
  strideG: number;
  strideB: number;
  r0: Uint16Array;
  r1: Uint16Array;
  rf: Float32Array;
  g0: Uint16Array;
  g1: Uint16Array;
  gf: Float32Array;
  b0: Uint16Array;
  b1: Uint16Array;
  bf: Float32Array;
}

export class CubeParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CubeParseError';
  }
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/** Parse an Adobe `.cube` 3D LUT. Supports 17/33/65 (any 2..65) grids. */
export function parseCube(text: string): Lut3D {
  if (!text || typeof text !== 'string') throw new CubeParseError('LUT 文件为空');
  const clean = text.replace(/^\uFEFF/, '');
  const lines = clean.split(/\r?\n/);
  let size = 0;
  let title: string | undefined;
  let domainMin: [number, number, number] = [0, 0, 0];
  let domainMax: [number, number, number] = [1, 1, 1];
  let saw1D = false;
  const values: number[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (/^TITLE\b/i.test(line)) {
      const m = line.match(/^TITLE\s+"?(.*?)"?\s*$/i);
      if (m) title = m[1];
      continue;
    }
    if (/^LUT_3D_SIZE\b/i.test(line)) {
      const m = line.match(/^LUT_3D_SIZE\s+(\d+)/i);
      size = m ? parseInt(m[1], 10) : 0;
      continue;
    }
    if (/^LUT_1D_SIZE\b/i.test(line)) {
      saw1D = true;
      continue;
    }
    if (/^DOMAIN_MIN\b/i.test(line)) {
      const p = line.split(/\s+/).slice(1).map(Number);
      if (p.length >= 3 && p.every(Number.isFinite)) domainMin = [p[0], p[1], p[2]];
      continue;
    }
    if (/^DOMAIN_MAX\b/i.test(line)) {
      const p = line.split(/\s+/).slice(1).map(Number);
      if (p.length >= 3 && p.every(Number.isFinite)) domainMax = [p[0], p[1], p[2]];
      continue;
    }
    if (/^(LUT_3D_INPUT_RANGE|LUT_1D_INPUT_RANGE)\b/i.test(line)) continue;
    if (/^[A-Za-z_]/.test(line)) continue; // tolerate unknown header keys
    const parts = line.split(/\s+/);
    if (parts.length < 3) continue;
    const r = Number(parts[0]);
    const g = Number(parts[1]);
    const b = Number(parts[2]);
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) continue;
    values.push(r, g, b);
  }

  if (saw1D && !size) throw new CubeParseError('这是 1D LUT，Atelier 67 仅支持 3D .cube LUT');
  if (!size) throw new CubeParseError('未找到 LUT_3D_SIZE，无法识别该 .cube 文件');
  if (size < 2 || size > 65) throw new CubeParseError(`不支持的 LUT 尺寸 ${size}（支持 2–65 点）`);
  const expected = size * size * size * 3;
  if (values.length < expected) {
    throw new CubeParseError(`LUT 数据不完整：期望 ${expected / 3} 行，实际 ${values.length / 3} 行`);
  }

  // Remap non-unit domains to 0..1 so every internal LUT shares one domain.
  const customDomain =
    domainMin[0] !== 0 || domainMin[1] !== 0 || domainMin[2] !== 0 ||
    domainMax[0] !== 1 || domainMax[1] !== 1 || domainMax[2] !== 1;

  const data = new Uint8Array(expected);
  if (!customDomain) {
    for (let i = 0; i < expected; i++) data[i] = Math.round(clamp01(values[i]) * 255);
  } else {
    // Sample the parsed cube at normalized 0..1 inputs, accounting for domain.
    const src = new Float32Array(expected);
    for (let i = 0; i < expected; i++) src[i] = clamp01(values[i]);
    const N = size;
    for (let b = 0; b < N; b++) {
      for (let g = 0; g < N; g++) {
        for (let r = 0; r < N; r++) {
          const nr = domainMin[0] + (r / (N - 1)) * (domainMax[0] - domainMin[0]);
          const ng = domainMin[1] + (g / (N - 1)) * (domainMax[1] - domainMin[1]);
          const nb = domainMin[2] + (b / (N - 1)) * (domainMax[2] - domainMin[2]);
          const out = sampleCubeFloat(src, N, clamp01(nr), clamp01(ng), clamp01(nb));
          const di = (b * N * N + g * N + r) * 3;
          data[di] = Math.round(clamp01(out[0]) * 255);
          data[di + 1] = Math.round(clamp01(out[1]) * 255);
          data[di + 2] = Math.round(clamp01(out[2]) * 255);
        }
      }
    }
  }

  return { size, data, title };
}

function sampleCubeFloat(src: Float32Array, N: number, r: number, g: number, b: number): [number, number, number] {
  const m = N - 1;
  const rx = r * m, gx = g * m, bx = b * m;
  const r0 = Math.min(m, Math.floor(rx)), g0 = Math.min(m, Math.floor(gx)), b0 = Math.min(m, Math.floor(bx));
  const r1 = Math.min(m, r0 + 1), g1 = Math.min(m, g0 + 1), b1 = Math.min(m, b0 + 1);
  const fr = rx - r0, fg = gx - g0, fb = bx - b0;
  const at = (ri: number, gi: number, bi: number, c: number) => src[(bi * N * N + gi * N + ri) * 3 + c];
  const out: [number, number, number] = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const c00 = at(r0, g0, b0, c) * (1 - fr) + at(r1, g0, b0, c) * fr;
    const c10 = at(r0, g1, b0, c) * (1 - fr) + at(r1, g1, b0, c) * fr;
    const c01 = at(r0, g0, b1, c) * (1 - fr) + at(r1, g0, b1, c) * fr;
    const c11 = at(r0, g1, b1, c) * (1 - fr) + at(r1, g1, b1, c) * fr;
    const c0 = c00 * (1 - fg) + c10 * fg;
    const c1 = c01 * (1 - fg) + c11 * fg;
    out[c] = c0 * (1 - fb) + c1 * fb;
  }
  return out;
}

/** Sample a LUT with input channels in 0..255. Returns RGB in 0..255. */
export function sampleLut(lut: Lut3D, r: number, g: number, b: number): [number, number, number] {
  const m = lut.size - 1;
  const data = lut.data;
  const N = lut.size;
  const rx = (clamp255(r) / 255) * m;
  const gx = (clamp255(g) / 255) * m;
  const bx = (clamp255(b) / 255) * m;
  const r0 = Math.min(m, Math.floor(rx)), g0 = Math.min(m, Math.floor(gx)), b0 = Math.min(m, Math.floor(bx));
  const r1 = Math.min(m, r0 + 1), g1 = Math.min(m, g0 + 1), b1 = Math.min(m, b0 + 1);
  const fr = rx - r0, fg = gx - g0, fb = bx - b0;
  const n2 = N * N;
  const i000 = (b0 * n2 + g0 * N + r0) * 3;
  const i100 = i000 + (r1 - r0) * 3;
  const i010 = i000 + (g1 - g0) * N * 3;
  const i110 = i010 + (r1 - r0) * 3;
  const i001 = i000 + (b1 - b0) * n2 * 3;
  const i101 = i001 + (r1 - r0) * 3;
  const i011 = i001 + (g1 - g0) * N * 3;
  const i111 = i011 + (r1 - r0) * 3;
  const out: [number, number, number] = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const c00 = data[i000 + c] * (1 - fr) + data[i100 + c] * fr;
    const c10 = data[i010 + c] * (1 - fr) + data[i110 + c] * fr;
    const c01 = data[i001 + c] * (1 - fr) + data[i101 + c] * fr;
    const c11 = data[i011 + c] * (1 - fr) + data[i111 + c] * fr;
    const c0 = c00 * (1 - fg) + c10 * fg;
    const c1 = c01 * (1 - fg) + c11 * fg;
    out[c] = c0 * (1 - fb) + c1 * fb;
  }
  return out;
}

export function prepareSampler(lut: Lut3D): LutSampler {
  const N = lut.size;
  const m = N - 1;
  const r0 = new Uint16Array(256), r1 = new Uint16Array(256), rf = new Float32Array(256);
  for (let v = 0; v < 256; v++) {
    const x = (v / 255) * m;
    const i0 = Math.min(m, Math.floor(x));
    r0[v] = i0;
    r1[v] = Math.min(m, i0 + 1);
    rf[v] = x - i0;
  }
  return {
    size: N,
    max: m,
    data: lut.data,
    strideG: N * 3,
    strideB: N * N * 3,
    r0, r1, rf,
    g0: r0, g1: r1, gf: rf,
    b0: r0, b1: r1, bf: rf,
  };
}

export function resampleLut(lut: Lut3D, size = 33): Lut3D {
  if (lut.size === size) return { ...lut, data: new Uint8Array(lut.data) };
  const N = size;
  const out = new Uint8Array(N * N * N * 3);
  for (let b = 0; b < N; b++) {
    const bv = (b / (N - 1)) * 255;
    for (let g = 0; g < N; g++) {
      const gv = (g / (N - 1)) * 255;
      for (let r = 0; r < N; r++) {
        const rv = (r / (N - 1)) * 255;
        const s = sampleLut(lut, rv, gv, bv);
        const di = (b * N * N + g * N + r) * 3;
        out[di] = Math.round(clamp255(s[0]));
        out[di + 1] = Math.round(clamp255(s[1]));
        out[di + 2] = Math.round(clamp255(s[2]));
      }
    }
  }
  return { size: N, data: out, title: lut.title };
}

/** Serialise to Adobe `.cube` text (values 0..1, six decimals). */
export function serializeCube(lut: Lut3D, title = 'Atelier 67 LUT'): string {
  const N = lut.size;
  const lines: string[] = [];
  lines.push(`TITLE "${title.replace(/"/g, "'")}"`);
  lines.push('# Generated by Atelier 67 — for Sony camera creators');
  lines.push(`LUT_3D_SIZE ${N}`);
  lines.push('DOMAIN_MIN 0.0 0.0 0.0');
  lines.push('DOMAIN_MAX 1.0 1.0 1.0');
  const fmt = (v: number) => (v / 255).toFixed(6);
  const d = lut.data;
  for (let b = 0; b < N; b++) {
    for (let g = 0; g < N; g++) {
      for (let r = 0; r < N; r++) {
        const i = (b * N * N + g * N + r) * 3;
        lines.push(`${fmt(d[i])} ${fmt(d[i + 1])} ${fmt(d[i + 2])}`);
      }
    }
  }
  return lines.join('\n') + '\n';
}

export function identityLut(size = 33): Lut3D {
  const N = size;
  const data = new Uint8Array(N * N * N * 3);
  for (let b = 0; b < N; b++) {
    for (let g = 0; g < N; g++) {
      for (let r = 0; r < N; r++) {
        const i = (b * N * N + g * N + r) * 3;
        data[i] = Math.round((r / (N - 1)) * 255);
        data[i + 1] = Math.round((g / (N - 1)) * 255);
        data[i + 2] = Math.round((b / (N - 1)) * 255);
      }
    }
  }
  return { size, data };
}
