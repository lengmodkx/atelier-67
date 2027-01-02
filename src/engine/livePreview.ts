import { normalizeSeed, renderRgbaBuffer } from './cpu';
import type { Lut3D } from './cube';

export type LivePreviewMode = 'webgl' | 'cpu' | 'off';

export interface LivePreviewEffects {
  lut: Lut3D;
  intensity: number;
  grain: number;
  vignette: number;
  seed?: number | string;
}

export interface LivePreviewStats {
  mode: LivePreviewMode;
  fps: number;
  width: number;
  height: number;
  renderedFrames: number;
  reason?: string;
}

export interface LivePreviewRenderer {
  readonly mode: LivePreviewMode;
  resize(width: number, height: number): void;
  render(source: CanvasImageSource, effects: LivePreviewEffects): void;
  dispose(): void;
}

const REASON = Symbol('atelier67.livePreview.reason');
type InternalRenderer = LivePreviewRenderer & { [REASON]?: () => string | undefined };

const VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec2 aUv;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;

uniform sampler2D uSource;
uniform sampler2D uLut;
uniform float uIntensity;
uniform float uGrain;
uniform float uVignette;
uniform float uSeed;
uniform vec2 uResolution;
uniform int uLutSize;

in vec2 vUv;
out vec4 outColor;

vec3 fetchLut(float ri, float gi, float bi) {
  float n = float(uLutSize);
  float x = bi * n + ri;
  float y = gi;
  vec2 uv = vec2((x + 0.5) / (n * n), (y + 0.5) / n);
  return texture(uLut, uv).rgb;
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noiseAt(vec2 p) {
  float a = hash21(p) * 2.0 - 1.0;
  float b = hash21(p + vec2(17.0, 41.0)) * 2.0 - 1.0;
  return (a + b) * 0.72;
}

void main() {
  vec3 src = texture(uSource, vUv).rgb;
  vec3 bytes = floor(clamp(src, 0.0, 1.0) * 255.0 + 0.5);

  float m = float(uLutSize - 1);
  vec3 coord = (bytes / 255.0) * m;
  vec3 i0 = clamp(floor(coord), vec3(0.0), vec3(m));
  vec3 i1 = min(vec3(m), i0 + 1.0);
  vec3 f = clamp(coord - i0, vec3(0.0), vec3(1.0));

  vec3 c000 = fetchLut(i0.r, i0.g, i0.b);
  vec3 c100 = fetchLut(i1.r, i0.g, i0.b);
  vec3 c010 = fetchLut(i0.r, i1.g, i0.b);
  vec3 c110 = fetchLut(i1.r, i1.g, i0.b);
  vec3 c001 = fetchLut(i0.r, i0.g, i1.b);
  vec3 c101 = fetchLut(i1.r, i0.g, i1.b);
  vec3 c011 = fetchLut(i0.r, i1.g, i1.b);
  vec3 c111 = fetchLut(i1.r, i1.g, i1.b);

  vec3 c00 = mix(c000, c100, f.r);
  vec3 c10 = mix(c010, c110, f.r);
  vec3 c01 = mix(c001, c101, f.r);
  vec3 c11 = mix(c011, c111, f.r);
  vec3 c0 = mix(c00, c10, f.g);
  vec3 c1 = mix(c01, c11, f.g);
  vec3 lutCol = mix(c0, c1, f.b);

  vec3 orig = bytes / 255.0;
  float intensity = clamp(uIntensity, 0.0, 1.0);
  vec3 col = intensity < 0.999 ? mix(orig, lutCol, intensity) : lutCol;

  float grain = clamp(uGrain, 0.0, 1.0);
  if (grain > 0.0) {
    vec2 pixel = vec2(floor(gl_FragCoord.x), uResolution.y - 1.0 - floor(gl_FragCoord.y));
    vec2 p = pixel + vec2(mod(uSeed * 17.0, 97.0), mod(uSeed * 29.0, 113.0));
    float n = noiseAt(p);
    float luma = (col.r + col.g + col.b) / 3.0;
    float falloff = 0.56 + 0.44 * (1.0 - min(1.0, abs(luma - 0.45) * 1.55));
    col += vec3(n * grain * 0.115 * falloff);
  }

  float vignette = clamp(uVignette, 0.0, 1.0);
  if (vignette > 0.0) {
    float px = floor(gl_FragCoord.x);
    float py = uResolution.y - 1.0 - floor(gl_FragCoord.y);
    float w = uResolution.x;
    float h = uResolution.y;
    float dx = (px / (w > 1.0 ? w - 1.0 : 1.0) - 0.5) * 2.0;
    float dy = (py / (h > 1.0 ? h - 1.0 : 1.0) - 0.5) * 2.0;
    float d = sqrt(dx * dx + dy * dy) * 0.70710678;
    float t = clamp((d - 0.36) / 0.6, 0.0, 1.0);
    float mask = 1.0 - vignette * 0.62 * t * t * (3.0 - 2.0 * t);
    col *= mask;
  }

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function linkProgram(gl: WebGL2RenderingContext): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  if (!vs) return null;
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!fs) {
    gl.deleteShader(vs);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function packLutStrip(lut: Lut3D): Uint8Array {
  const n = lut.size;
  const plane = n * n;
  const out = new Uint8Array(plane * n * 4);
  const data = lut.data;
  for (let b = 0; b < n; b++) {
    for (let g = 0; g < n; g++) {
      for (let r = 0; r < n; r++) {
        const si = (b * plane + g * n + r) * 3;
        const di = (g * (plane) + (b * n + r)) * 4;
        out[di] = data[si];
        out[di + 1] = data[si + 1];
        out[di + 2] = data[si + 2];
        out[di + 3] = 255;
      }
    }
  }
  return out;
}

interface GlLocations {
  source: WebGLUniformLocation | null;
  lut: WebGLUniformLocation | null;
  intensity: WebGLUniformLocation | null;
  grain: WebGLUniformLocation | null;
  vignette: WebGLUniformLocation | null;
  seed: WebGLUniformLocation | null;
  resolution: WebGLUniformLocation | null;
  lutSize: WebGLUniformLocation | null;
}

interface GlState {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  sourceTex: WebGLTexture;
  lutTex: WebGLTexture;
  vbo: WebGLBuffer;
  vao: WebGLVertexArrayObject;
  locations: GlLocations;
  uploadedLut: Lut3D | null;
  onLost: (event: Event) => void;
}

export function createLivePreviewRenderer(target: HTMLCanvasElement): LivePreviewRenderer {
  let mode: LivePreviewMode = 'off';
  let reason: string | undefined;
  let disposed = false;
  let width = Math.max(1, Math.round(target.width || 1));
  let height = Math.max(1, Math.round(target.height || 1));

  let targetCtx: CanvasRenderingContext2D | null = null;
  try {
    targetCtx = target.getContext('2d', { alpha: false });
  } catch {
    targetCtx = null;
  }

  let glState: GlState | null = null;
  let cpuCanvas: HTMLCanvasElement | null = null;
  let cpuCtx: CanvasRenderingContext2D | null = null;

  const releaseCpu = () => {
    if (cpuCanvas) {
      try {
        cpuCanvas.width = 0;
        cpuCanvas.height = 0;
      } catch {
        /* noop */
      }
    }
    cpuCanvas = null;
    cpuCtx = null;
  };

  const releaseGl = () => {
    const state = glState;
    glState = null;
    if (!state) return;
    try {
      state.canvas.removeEventListener('webglcontextlost', state.onLost);
    } catch {
      /* noop */
    }
    try {
      const gl = state.gl;
      gl.deleteTexture(state.sourceTex);
      gl.deleteTexture(state.lutTex);
      gl.deleteBuffer(state.vbo);
      gl.deleteVertexArray(state.vao);
      gl.deleteProgram(state.program);
    } catch {
      /* context may already be lost */
    }
    try {
      state.canvas.width = 0;
      state.canvas.height = 0;
    } catch {
      /* noop */
    }
  };

  const setupCpu = (why: string): boolean => {
    if (!targetCtx) {
      mode = 'off';
      reason = '2d-unavailable';
      return false;
    }
    try {
      if (!cpuCanvas || !cpuCtx) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          releaseCpu();
          mode = 'off';
          reason = 'cpu-2d-unavailable';
          return false;
        }
        cpuCanvas = canvas;
        cpuCtx = ctx;
      } else {
        if (cpuCanvas.width !== width) cpuCanvas.width = width;
        if (cpuCanvas.height !== height) cpuCanvas.height = height;
      }
      mode = 'cpu';
      reason = why;
      return true;
    } catch {
      releaseCpu();
      mode = 'off';
      reason = 'cpu-init-failed';
      return false;
    }
  };

  const fallbackToCpu = (why: string): boolean => {
    releaseGl();
    return setupCpu(why);
  };

  const initWebGl = (): boolean => {
    if (typeof document === 'undefined') return false;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    let gl: WebGL2RenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let sourceTex: WebGLTexture | null = null;
    let lutTex: WebGLTexture | null = null;
    let vbo: WebGLBuffer | null = null;
    let vao: WebGLVertexArrayObject | null = null;
    let onLost: ((event: Event) => void) | null = null;

    const cleanup = () => {
      if (!gl) return;
      try {
        if (sourceTex) gl.deleteTexture(sourceTex);
        if (lutTex) gl.deleteTexture(lutTex);
        if (vbo) gl.deleteBuffer(vbo);
        if (vao) gl.deleteVertexArray(vao);
        if (program) gl.deleteProgram(program);
      } catch {
        /* noop */
      }
    };

    try {
      gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      }) as WebGL2RenderingContext | null;
      if (!gl) {
        cleanup();
        return false;
      }

      program = linkProgram(gl);
      if (!program) {
        cleanup();
        return false;
      }

      const locations: GlLocations = {
        source: gl.getUniformLocation(program, 'uSource'),
        lut: gl.getUniformLocation(program, 'uLut'),
        intensity: gl.getUniformLocation(program, 'uIntensity'),
        grain: gl.getUniformLocation(program, 'uGrain'),
        vignette: gl.getUniformLocation(program, 'uVignette'),
        seed: gl.getUniformLocation(program, 'uSeed'),
        resolution: gl.getUniformLocation(program, 'uResolution'),
        lutSize: gl.getUniformLocation(program, 'uLutSize'),
      };
      if (
        locations.source === null ||
        locations.lut === null ||
        locations.intensity === null ||
        locations.grain === null ||
        locations.vignette === null ||
        locations.seed === null ||
        locations.resolution === null ||
        locations.lutSize === null
      ) {
        cleanup();
        return false;
      }

      sourceTex = gl.createTexture();
      lutTex = gl.createTexture();
      vbo = gl.createBuffer();
      vao = gl.createVertexArray();
      if (!sourceTex || !lutTex || !vbo || !vao) {
        cleanup();
        return false;
      }

      gl.bindTexture(gl.TEXTURE_2D, sourceTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      gl.bindTexture(gl.TEXTURE_2D, lutTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([
          -1, 1, 0, 0,
          1, 1, 1, 0,
          -1, -1, 0, 1,
          1, -1, 1, 1,
        ]),
        gl.STATIC_DRAW,
      );
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
      gl.bindVertexArray(null);

      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);

      if (gl.getError() !== gl.NO_ERROR) {
        cleanup();
        return false;
      }

      onLost = (event: Event) => {
        event.preventDefault();
        if (disposed) return;
        fallbackToCpu('webgl-context-lost');
      };
      canvas.addEventListener('webglcontextlost', onLost, false);

      glState = {
        canvas,
        gl,
        program,
        sourceTex,
        lutTex,
        vbo,
        vao,
        locations,
        uploadedLut: null,
        onLost,
      };
      mode = 'webgl';
      reason = undefined;
      return true;
    } catch {
      if (gl && onLost) {
        try {
          canvas.removeEventListener('webglcontextlost', onLost);
        } catch {
          /* noop */
        }
      }
      cleanup();
      return false;
    }
  };

  const renderWebGl = (source: CanvasImageSource, effects: LivePreviewEffects): boolean => {
    const state = glState;
    if (!state) return false;
    const gl = state.gl;
    try {
      if (gl.isContextLost()) return false;

      if (state.uploadedLut !== effects.lut) {
        const lut = effects.lut;
        if (!lut || lut.size < 2 || lut.data.length !== lut.size * lut.size * lut.size * 3) {
          return false;
        }
        const strip = packLutStrip(lut);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, state.lutTex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          lut.size * lut.size,
          lut.size,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          strip,
        );
        if (gl.getError() !== gl.NO_ERROR) return false;
        state.uploadedLut = lut;
      }

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, state.sourceTex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source as TexImageSource,
      );
      if (gl.getError() !== gl.NO_ERROR) return false;

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(state.program);
      gl.bindVertexArray(state.vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, state.sourceTex);
      gl.uniform1i(state.locations.source, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, state.lutTex);
      gl.uniform1i(state.locations.lut, 1);
      gl.uniform1f(state.locations.intensity, Number.isFinite(effects.intensity) ? effects.intensity : 1);
      gl.uniform1f(state.locations.grain, Number.isFinite(effects.grain) ? effects.grain : 0);
      gl.uniform1f(state.locations.vignette, Number.isFinite(effects.vignette) ? effects.vignette : 0);
      gl.uniform1f(state.locations.seed, (normalizeSeed(effects.seed) % 997) + 1);
      gl.uniform2f(state.locations.resolution, width, height);
      gl.uniform1i(state.locations.lutSize, effects.lut.size);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (gl.getError() !== gl.NO_ERROR) return false;
      if (!targetCtx) return false;
      targetCtx.drawImage(state.canvas, 0, 0, width, height);
      return true;
    } catch {
      return false;
    }
  };

  const renderCpu = (source: CanvasImageSource, effects: LivePreviewEffects): boolean => {
    if (!targetCtx) {
      mode = 'off';
      reason = '2d-unavailable';
      return false;
    }
    try {
      if (!cpuCanvas || !cpuCtx) {
        if (!setupCpu('cpu')) return false;
      }
      const canvas = cpuCanvas;
      const ctx = cpuCtx;
      if (!canvas || !ctx) {
        mode = 'off';
        reason = 'cpu-2d-unavailable';
        return false;
      }
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);
      const out = renderRgbaBuffer(imageData.data, width, height, {
        lut: effects.lut,
        intensity: effects.intensity,
        grain: effects.grain,
        vignette: effects.vignette,
        seed: effects.seed,
      });
      const outImage = new ImageData(out as unknown as Uint8ClampedArray<ArrayBuffer>, width, height);
      targetCtx.putImageData(outImage, 0, 0);
      return true;
    } catch {
      releaseCpu();
      mode = 'off';
      reason = 'cpu-render-failed';
      return false;
    }
  };

  if (targetCtx) {
    let webglOk = false;
    try {
      webglOk = initWebGl();
    } catch {
      webglOk = false;
    }
    if (!webglOk) {
      releaseGl();
      setupCpu('webgl-unavailable');
    }
  } else {
    mode = 'off';
    reason = '2d-unavailable';
  }

  const renderer: InternalRenderer = {
    get mode() {
      return mode;
    },
    resize(nextWidth: number, nextHeight: number) {
      if (disposed) return;
      const w = Math.max(1, Math.round(Number.isFinite(nextWidth) ? nextWidth : 1));
      const h = Math.max(1, Math.round(Number.isFinite(nextHeight) ? nextHeight : 1));
      if (w === width && h === height && target.width === w && target.height === h) return;
      width = w;
      height = h;
      try {
        if (target.width !== w) target.width = w;
        if (target.height !== h) target.height = h;
      } catch {
        /* noop */
      }
      if (glState) {
        try {
          glState.canvas.width = w;
          glState.canvas.height = h;
        } catch {
          /* noop */
        }
      }
      if (cpuCanvas) {
        try {
          cpuCanvas.width = w;
          cpuCanvas.height = h;
        } catch {
          /* noop */
        }
      }
    },
    render(source: CanvasImageSource, effects: LivePreviewEffects) {
      if (disposed) return;
      if (!source || !effects || !effects.lut) return;
      if (mode === 'webgl' && glState) {
        if (renderWebGl(source, effects)) return;
        fallbackToCpu('webgl-render-failed');
      }
      if (mode === 'cpu') {
        renderCpu(source, effects);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      releaseGl();
      releaseCpu();
      mode = 'off';
      reason = 'disposed';
    },
    [REASON]: () => reason,
  };

  return renderer;
}

export interface LivePreviewControllerOptions {
  video: HTMLVideoElement;
  target: HTMLCanvasElement;
  getEffects: () => LivePreviewEffects | null;
  isEnabled: () => boolean;
  onStats?: (stats: LivePreviewStats) => void;
  /** Default [480, 360, 240], descending long-edge limits. */
  longEdges?: readonly number[];
}

export interface LivePreviewController {
  start(): void;
  /** Re-evaluate eligibility immediately after look, compare, or phase changes. */
  refresh(): void;
  getStats(): LivePreviewStats;
  dispose(): void;
}

const DEFAULT_LONG_EDGES: readonly number[] = [480, 360, 240];
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

type VideoWithFrameCallback = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: (now: number, metadata: unknown) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

export function createLivePreviewController(options: LivePreviewControllerOptions): LivePreviewController {
  const { video, target, getEffects, isEnabled, onStats } = options;
  const longEdges = (options.longEdges && options.longEdges.length > 0 ? options.longEdges : DEFAULT_LONG_EDGES)
    .filter((value) => Number.isFinite(value) && value > 0)
    .slice()
    .sort((a, b) => b - a);
  if (longEdges.length === 0) longEdges.push(480);

  const renderer = createLivePreviewRenderer(target) as InternalRenderer;
  const readReason = () => renderer[REASON]?.();

  let disposed = false;
  let started = false;
  let scaleIndex = 0;
  let baseVideoW = video.videoWidth;
  let baseVideoH = video.videoHeight;
  let currentW = 0;
  let currentH = 0;
  let renderedFrames = 0;
  let statsMode: LivePreviewMode = renderer.mode;
  let statsReason: string | undefined = readReason();
  let statsFps = 0;

  const computeSizeFor = (index: number): { w: number; h: number } | null => {
    if (!(baseVideoW > 0 && baseVideoH > 0)) return null;
    const limit = longEdges[Math.max(0, Math.min(index, longEdges.length - 1))];
    const scale = Math.min(1, limit / Math.max(baseVideoW, baseVideoH));
    return {
      w: Math.max(1, Math.round(baseVideoW * scale)),
      h: Math.max(1, Math.round(baseVideoH * scale)),
    };
  };

  const initialSize = computeSizeFor(scaleIndex);
  if (initialSize) {
    renderer.resize(initialSize.w, initialSize.h);
    currentW = initialSize.w;
    currentH = initialSize.h;
  }

  let lastMode: LivePreviewMode = renderer.mode;
  let lastReason: string | undefined = readReason();

  const snapshot = (): LivePreviewStats => {
    const result: LivePreviewStats = {
      mode: statsMode,
      fps: statsFps,
      width: currentW,
      height: currentH,
      renderedFrames,
      reason: statsReason,
    };
    return result;
  };

  const observeRenderer = (): boolean => {
    const nextMode = renderer.mode;
    const nextReason = readReason();
    let changed = false;
    if (nextMode !== lastMode) {
      lastMode = nextMode;
      changed = true;
    }
    if (nextReason !== lastReason) {
      lastReason = nextReason;
      changed = true;
    }
    statsMode = nextMode;
    statsReason = nextReason;
    return changed;
  };

  let lastPublishAt = -Infinity;
  let hasPublished = false;
  const publishStats = (force: boolean) => {
    if (disposed) return;
    const t = nowMs();
    if (!force && t - lastPublishAt < 500) return;
    lastPublishAt = t;
    hasPublished = true;
    if (onStats) onStats(snapshot());
  };

  let windowStart = 0;
  let windowFrames = 0;
  let windowWork = 0;
  let lowWindows = 0;
  let goodSeconds = 0;
  const frameTimes: number[] = [];

  const resetMeasurements = (clearFps: boolean) => {
    windowStart = 0;
    windowFrames = 0;
    windowWork = 0;
    lowWindows = 0;
    goodSeconds = 0;
    if (clearFps) {
      frameTimes.length = 0;
      statsFps = 0;
    }
  };

  const applyScaleIndex = (index: number): boolean => {
    if (index < 0 || index >= longEdges.length || index === scaleIndex) return false;
    const size = computeSizeFor(index);
    if (!size) return false;
    if (size.w === currentW && size.h === currentH) return false;
    scaleIndex = index;
    renderer.resize(size.w, size.h);
    currentW = size.w;
    currentH = size.h;
    resetMeasurements(true);
    return true;
  };

  const tryDownscale = (): boolean => {
    for (let i = scaleIndex + 1; i < longEdges.length; i++) {
      const size = computeSizeFor(i);
      if (size && (size.w < currentW || size.h < currentH)) return applyScaleIndex(i);
    }
    return false;
  };

  const tryUpscale = (): boolean => {
    for (let i = scaleIndex - 1; i >= 0; i--) {
      const size = computeSizeFor(i);
      if (size && (size.w > currentW || size.h > currentH)) return applyScaleIndex(i);
    }
    return false;
  };

  const maybeAdaptScale = (at: number): boolean => {
    if (windowStart === 0) return false;
    const elapsed = at - windowStart;
    if (elapsed < 1000) return false;
    if (windowFrames > 0) {
      const fpsWindow = windowFrames / (elapsed / 1000);
      const avgWork = windowWork / windowFrames;
      const poor = fpsWindow < 24 || avgWork > 33;
      const good = fpsWindow >= 27 && avgWork < 20;
      lowWindows = poor ? lowWindows + 1 : 0;
      goodSeconds = good ? goodSeconds + elapsed / 1000 : 0;
      if (lowWindows >= 2) {
        lowWindows = 0;
        if (tryDownscale()) return true;
      } else if (goodSeconds >= 5) {
        goodSeconds = 0;
        if (tryUpscale()) return true;
      }
    }
    windowStart = at;
    windowFrames = 0;
    windowWork = 0;
    return false;
  };

  const recordDelivery = (at: number, work: number) => {
    frameTimes.push(at);
    while (frameTimes.length > 1 && at - frameTimes[0] > 1000) frameTimes.shift();
    if (frameTimes.length >= 2) {
      const span = frameTimes[frameTimes.length - 1] - frameTimes[0];
      statsFps = span > 0 ? Math.round((((frameTimes.length - 1) * 1000) / span) * 10) / 10 : 0;
    } else {
      statsFps = 0;
    }
    if (windowStart === 0) {
      windowStart = at;
      windowFrames = 0;
      windowWork = 0;
    }
    windowFrames++;
    windowWork += work;
  };

  const syncVideoSize = (): boolean => {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!(vw > 0 && vh > 0)) return false;
    if (vw === baseVideoW && vh === baseVideoH && currentW > 0 && currentH > 0) return false;
    baseVideoW = vw;
    baseVideoH = vh;
    const size = computeSizeFor(scaleIndex);
    if (!size) return false;
    renderer.resize(size.w, size.h);
    currentW = size.w;
    currentH = size.h;
    resetMeasurements(true);
    return true;
  };

  let handle: number | null = null;
  let scheduleKind: 'rvfc' | 'raf' | null = null;
  let lastFrameTime = Number.NaN;
  let forcedRedraw = false;
  let active = false;
  let pendingFirstFramePublish = false;

  const rvfcVideo = video as VideoWithFrameCallback;
  let useRvfc =
    typeof rvfcVideo.requestVideoFrameCallback === 'function' &&
    typeof rvfcVideo.cancelVideoFrameCallback === 'function';

  const cancelScheduled = () => {
    const scheduled = handle;
    const kind = scheduleKind;
    handle = null;
    scheduleKind = null;
    if (scheduled == null) return;
    try {
      if (kind === 'rvfc' && typeof rvfcVideo.cancelVideoFrameCallback === 'function') {
        rvfcVideo.cancelVideoFrameCallback(scheduled);
      } else if (kind === 'raf' && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(scheduled);
      }
    } catch {
      /* noop */
    }
  };

  const eligibleEffects = (): LivePreviewEffects | null => {
    if (disposed) return null;
    if (renderer.mode === 'off') return null;
    if (!isEnabled()) return null;
    if (typeof document !== 'undefined' && document.hidden) return null;
    if (video.readyState < 2) return null;
    if (!(video.videoWidth > 0 && video.videoHeight > 0)) return null;
    return getEffects();
  };

  const renderFrame = (effects: LivePreviewEffects): boolean => {
    if (disposed) return false;
    const tStart = nowMs();
    const modeChangedBefore = observeRenderer();
    const sizeChangedSync = syncVideoSize();
    const sizeChangedAdapt = maybeAdaptScale(tStart);
    const sizeChanged = sizeChangedSync || sizeChangedAdapt;
    try {
      renderer.render(video, effects);
    } catch {
      /* renderer records its own failures */
    }
    const tEnd = nowMs();
    const work = Math.max(0, tEnd - tStart);
    const modeChangedAfter = observeRenderer();
    if (statsMode === 'off') {
      pendingFirstFramePublish = false;
      publishStats(true);
      return false;
    }
    renderedFrames++;
    lastFrameTime = video.currentTime;
    forcedRedraw = false;
    recordDelivery(tEnd, work);
    const immediate =
      pendingFirstFramePublish ||
      modeChangedBefore ||
      modeChangedAfter ||
      sizeChanged ||
      renderedFrames === 1;
    if (immediate) pendingFirstFramePublish = false;
    publishStats(immediate);
    return true;
  };

  const goInactive = () => {
    cancelScheduled();
    const wasActive = active;
    active = false;
    pendingFirstFramePublish = false;
    if (wasActive) {
      resetMeasurements(true);
      observeRenderer();
      publishStats(true);
    }
  };

  const onVideoFrame = () => {
    if (disposed) return;
    const effects = eligibleEffects();
    if (!effects) {
      goInactive();
      return;
    }
    if (!active) {
      active = true;
      resetMeasurements(true);
      pendingFirstFramePublish = true;
    }
    if (!renderFrame(effects)) {
      active = false;
      cancelScheduled();
      pendingFirstFramePublish = false;
      return;
    }
    if (!eligibleEffects()) {
      goInactive();
      return;
    }
    scheduleNext();
  };

  const onAnimationFrame = () => {
    if (disposed) return;
    const effects = eligibleEffects();
    if (!effects) {
      goInactive();
      return;
    }
    if (!active) {
      active = true;
      resetMeasurements(true);
      pendingFirstFramePublish = true;
    }
    if (forcedRedraw || video.currentTime !== lastFrameTime) {
      if (!renderFrame(effects)) {
        active = false;
        cancelScheduled();
        pendingFirstFramePublish = false;
        return;
      }
    }
    if (!eligibleEffects()) {
      goInactive();
      return;
    }
    scheduleNext();
  };

  function scheduleNext(): boolean {
    if (disposed || handle != null) return false;
    if (!eligibleEffects()) return false;
    if (useRvfc && typeof rvfcVideo.requestVideoFrameCallback === 'function') {
      try {
        scheduleKind = 'rvfc';
        const requested = rvfcVideo.requestVideoFrameCallback(() => {
          handle = null;
          scheduleKind = null;
          onVideoFrame();
        });
        handle = requested;
        if (typeof requested !== 'number') {
          handle = null;
          scheduleKind = null;
          return false;
        }
        return true;
      } catch {
        useRvfc = false;
        handle = null;
        scheduleKind = null;
      }
    }
    if (typeof requestAnimationFrame !== 'function') return false;
    try {
      scheduleKind = 'raf';
      handle = requestAnimationFrame(() => {
        handle = null;
        scheduleKind = null;
        onAnimationFrame();
      });
      return handle != null;
    } catch {
      handle = null;
      scheduleKind = null;
      return false;
    }
  }

  const refresh = () => {
    if (disposed) return;
    const modeChanged = observeRenderer();
    const effects = eligibleEffects();
    if (!effects) {
      const wasActive = active || handle != null;
      active = false;
      pendingFirstFramePublish = false;
      if (wasActive) {
        cancelScheduled();
        resetMeasurements(true);
        observeRenderer();
        publishStats(true);
      } else {
        cancelScheduled();
        if (!hasPublished || modeChanged) {
          observeRenderer();
          publishStats(true);
        }
      }
      return;
    }
    const wasActive = active;
    active = true;
    if (!wasActive) {
      resetMeasurements(true);
      pendingFirstFramePublish = true;
    }
    if (!wasActive || handle == null) scheduleNext();
    forcedRedraw = true;
    if (!renderFrame(effects)) {
      active = false;
      cancelScheduled();
      pendingFirstFramePublish = false;
      resetMeasurements(true);
      return;
    }
    if (!eligibleEffects()) {
      goInactive();
      return;
    }
    if (handle == null && active) scheduleNext();
  };

  const onVisibilityChange = () => {
    if (disposed) return;
    refresh();
  };

  const onVideoReady = () => {
    if (disposed) return;
    refresh();
  };

  const start = () => {
    if (disposed) return;
    if (started) {
      refresh();
      return;
    }
    started = true;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    video.addEventListener('loadedmetadata', onVideoReady);
    video.addEventListener('loadeddata', onVideoReady);
    video.addEventListener('canplay', onVideoReady);
    video.addEventListener('playing', onVideoReady);
    video.addEventListener('resize', onVideoReady);
    refresh();
    if (!hasPublished) publishStats(true);
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancelScheduled();
    active = false;
    pendingFirstFramePublish = false;
    if (started) {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      video.removeEventListener('loadedmetadata', onVideoReady);
      video.removeEventListener('loadeddata', onVideoReady);
      video.removeEventListener('canplay', onVideoReady);
      video.removeEventListener('playing', onVideoReady);
      video.removeEventListener('resize', onVideoReady);
    }
    started = false;
    frameTimes.length = 0;
    try {
      renderer.dispose();
    } catch {
      /* noop */
    }
    statsMode = 'off';
    statsReason = 'disposed';
    observeRenderer();
  };

  return {
    start,
    refresh,
    getStats: () => snapshot(),
    dispose,
  };
}
