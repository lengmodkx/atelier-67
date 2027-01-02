import exifr from 'exifr';
import type { PhotoMeta } from '../types';

export type CaptureAspect = '4:3' | '1:1' | '4:5' | '16:9' | '65:24';
export type CaptureTimer = 0 | 3 | 5 | 10;
export type CaptureGrid = 'off' | 'thirds' | 'golden';
export type CaptureStillQuality = 'high' | 'standard';
export type CaptureFillLight = 'off' | 'auto' | 'flash';
export type HapticStrength = 'light' | 'medium' | 'heavy';

export interface CaptureParams {
  aspect: CaptureAspect;
  timer: CaptureTimer;
  grid: CaptureGrid;
  stillQuality: CaptureStillQuality;
  levelEnabled: boolean;
  shutterSound: boolean;
  developReveal: boolean;
  hapticStrength: HapticStrength;
  exposureCompensation: number | null;
  iso: number | null;
  exposureTime: number | null; // MediaStreamTrack units: 100 µs
  colorTemperature: number | null;
  focusDistance: number | null;
  torch: boolean;
  fillLightMode: CaptureFillLight;
}

export interface CaptureSettingsRecord {
  aspect: CaptureAspect;
  timer: CaptureTimer;
  stillQuality: CaptureStillQuality;
  ev: number | null;
  iso: number | null;
  shutter: number | null; // 100 µs units
  wb: number | null; // kelvin
  focus: number | null; // browser-reported focusDistance units
  torch: boolean;
  fillLight: CaptureFillLight;
}

export interface CaptureRange {
  min: number;
  max: number;
  step?: number;
}

export interface CaptureCapabilities {
  exposureCompensation?: CaptureRange;
  iso?: CaptureRange;
  exposureTime?: CaptureRange;
  colorTemperature?: CaptureRange;
  focusDistance?: CaptureRange;
  exposureMode: string[];
  whiteBalanceMode: string[];
  focusMode: string[];
  torch: boolean;
  fillLightMode: CaptureFillLight[];
  imageWidth?: CaptureRange;
  imageHeight?: CaptureRange;
  imageCaptureAvailable: boolean;
}

export interface CaptureReadback {
  exposureCompensation: number | null;
  iso: number | null;
  exposureTime: number | null;
  colorTemperature: number | null;
  focusDistance: number | null;
  exposureMode: string | null;
  whiteBalanceMode: string | null;
  focusMode: string | null;
  torch: boolean | null;
}

export interface ApplyCaptureResult {
  params: CaptureParams;
  readback: CaptureReadback;
  warning: string | null;
  restartRequired: boolean;
}

export const CAPTURE_PARAMS_STORAGE_KEY = 'atelier67.captureParams.v1';

export const CAPTURE_ASPECT_RATIOS: Record<CaptureAspect, number> = {
  '4:3': 4 / 3,
  '1:1': 1,
  '4:5': 4 / 5,
  '16:9': 16 / 9,
  '65:24': 65 / 24,
};

export const DEFAULT_CAPTURE_PARAMS: CaptureParams = {
  aspect: '4:3',
  timer: 0,
  grid: 'off',
  stillQuality: 'high',
  levelEnabled: true,
  shutterSound: false,
  developReveal: true,
  hapticStrength: 'medium',
  exposureCompensation: null,
  iso: null,
  exposureTime: null,
  colorTemperature: null,
  focusDistance: null,
  torch: false,
  fillLightMode: 'off',
};

const ASPECTS: CaptureAspect[] = ['4:3', '1:1', '4:5', '16:9', '65:24'];
const TIMERS: CaptureTimer[] = [0, 3, 5, 10];
const GRIDS: CaptureGrid[] = ['off', 'thirds', 'golden'];
const QUALITIES: CaptureStillQuality[] = ['high', 'standard'];
const FILL_LIGHTS: CaptureFillLight[] = ['off', 'auto', 'flash'];
const HAPTIC_STRENGTHS: HapticStrength[] = ['light', 'medium', 'heavy'];

export const CAPTURE_HARDWARE_PARAM_KEYS = [
  'exposureCompensation',
  'iso',
  'exposureTime',
  'colorTemperature',
  'focusDistance',
  'torch',
  'fillLightMode',
] as const;

export type CaptureHardwareKey = (typeof CAPTURE_HARDWARE_PARAM_KEYS)[number];
export type CaptureHardwareParams = Pick<CaptureParams, CaptureHardwareKey>;

const EMPTY_READBACK: CaptureReadback = {
  exposureCompensation: null,
  iso: null,
  exposureTime: null,
  colorTemperature: null,
  focusDistance: null,
  exposureMode: null,
  whiteBalanceMode: null,
  focusMode: null,
  torch: null,
};

function clampNumber(value: number, range: CaptureRange): number {
  return Math.min(range.max, Math.max(range.min, value));
}

function quantizeNumber(value: number, range: CaptureRange): number {
  let next = clampNumber(value, range);
  if (typeof range.step === 'number' && Number.isFinite(range.step) && range.step > 0) {
    const steps = Math.round((next - range.min) / range.step);
    next = range.min + steps * range.step;
    next = clampNumber(next, range);
    next = Math.round(next * 1e6) / 1e6;
  }
  return next;
}

function validNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function validString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function toArrayOfStrings(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
  }
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  return [];
}

function toRange(value: unknown): CaptureRange | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as { min?: unknown; max?: unknown; step?: unknown };
  if (typeof raw.min !== 'number' || !Number.isFinite(raw.min)) return undefined;
  if (typeof raw.max !== 'number' || !Number.isFinite(raw.max)) return undefined;
  if (raw.max < raw.min) return undefined;
  const range: CaptureRange = { min: raw.min, max: raw.max };
  if (typeof raw.step === 'number' && Number.isFinite(raw.step) && raw.step > 0) {
    range.step = raw.step;
  }
  return range;
}

function toFillLights(value: unknown): CaptureFillLight[] {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
  const out: CaptureFillLight[] = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const v = item.trim().toLowerCase();
    if (v === 'off' || v === 'auto' || v === 'flash') {
      if (!out.includes(v)) out.push(v);
    }
  }
  return out;
}

export function resolveOrientedAspectRatio(aspect: CaptureAspect, srcW: number, srcH: number): number {
  if (aspect === '1:1') return 1;
  if (aspect === '4:5') return 4 / 5;
  if (aspect === '65:24') return 65 / 24;
  const ratio = CAPTURE_ASPECT_RATIOS[aspect];
  if (typeof srcW !== 'number' || typeof srcH !== 'number' || !(srcW > 0) || !(srcH > 0)) {
    return ratio;
  }
  return srcW >= srcH ? ratio : 1 / ratio;
}

function sanitizeAspect(value: unknown): CaptureAspect {
  return typeof value === 'string' && (ASPECTS as string[]).includes(value)
    ? (value as CaptureAspect)
    : DEFAULT_CAPTURE_PARAMS.aspect;
}

function sanitizeTimer(value: unknown): CaptureTimer {
  return typeof value === 'number' && (TIMERS as number[]).includes(value)
    ? (value as CaptureTimer)
    : DEFAULT_CAPTURE_PARAMS.timer;
}

function sanitizeGrid(value: unknown): CaptureGrid {
  return typeof value === 'string' && (GRIDS as string[]).includes(value)
    ? (value as CaptureGrid)
    : DEFAULT_CAPTURE_PARAMS.grid;
}

function sanitizeQuality(value: unknown): CaptureStillQuality {
  return value === 'high' || value === 'standard' ? value : DEFAULT_CAPTURE_PARAMS.stillQuality;
}

function sanitizeBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function sanitizeHapticStrength(value: unknown): HapticStrength {
  return typeof value === 'string' && (HAPTIC_STRENGTHS as string[]).includes(value)
    ? (value as HapticStrength)
    : DEFAULT_CAPTURE_PARAMS.hapticStrength;
}

function sanitizeFillLight(value: unknown): CaptureFillLight {
  return typeof value === 'string' && (FILL_LIGHTS as string[]).includes(value)
    ? (value as CaptureFillLight)
    : DEFAULT_CAPTURE_PARAMS.fillLightMode;
}

export function loadCaptureParams(): CaptureParams {
  const defaults = { ...DEFAULT_CAPTURE_PARAMS };
  let raw: unknown = null;
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const text = localStorage.getItem(CAPTURE_PARAMS_STORAGE_KEY);
    if (!text) return defaults;
    raw = JSON.parse(text);
  } catch {
    return defaults;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaults;
  const record = raw as Record<string, unknown>;
  const readNullable = (key: string): number | null => {
    const value = record[key];
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  };
  return {
    aspect: sanitizeAspect(record.aspect),
    timer: sanitizeTimer(record.timer),
    grid: sanitizeGrid(record.grid),
    stillQuality: sanitizeQuality(record.stillQuality),
    levelEnabled: sanitizeBoolean(record.levelEnabled, DEFAULT_CAPTURE_PARAMS.levelEnabled),
    shutterSound: sanitizeBoolean(record.shutterSound, DEFAULT_CAPTURE_PARAMS.shutterSound),
    developReveal: sanitizeBoolean(record.developReveal, DEFAULT_CAPTURE_PARAMS.developReveal),
    hapticStrength: sanitizeHapticStrength(record.hapticStrength),
    exposureCompensation: readNullable('exposureCompensation'),
    iso: readNullable('iso'),
    exposureTime: readNullable('exposureTime'),
    colorTemperature: readNullable('colorTemperature'),
    focusDistance: readNullable('focusDistance'),
    // Torch is intentionally never persisted.
    torch: false,
    fillLightMode: sanitizeFillLight(record.fillLightMode),
  };
}

export function saveCaptureParams(params: CaptureParams): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const payload = {
      aspect: sanitizeAspect(params.aspect),
      timer: sanitizeTimer(params.timer),
      grid: sanitizeGrid(params.grid),
      stillQuality: sanitizeQuality(params.stillQuality),
      levelEnabled: sanitizeBoolean(params.levelEnabled, DEFAULT_CAPTURE_PARAMS.levelEnabled),
      shutterSound: sanitizeBoolean(params.shutterSound, DEFAULT_CAPTURE_PARAMS.shutterSound),
      developReveal: sanitizeBoolean(params.developReveal, DEFAULT_CAPTURE_PARAMS.developReveal),
      hapticStrength: sanitizeHapticStrength(params.hapticStrength),
      exposureCompensation: validNumber(params.exposureCompensation),
      iso: validNumber(params.iso),
      exposureTime: validNumber(params.exposureTime),
      colorTemperature: validNumber(params.colorTemperature),
      focusDistance: validNumber(params.focusDistance),
      fillLightMode: sanitizeFillLight(params.fillLightMode),
    };
    localStorage.setItem(CAPTURE_PARAMS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* storage may be unavailable or full; parameter persistence is best-effort */
  }
}

function formatTrimmedNumber(value: number, decimals = 3): string {
  const rounded = Math.round(value * 10 ** decimals) / 10 ** decimals;
  return String(rounded);
}

export function formatExposureTime(value: number | null): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return '自动';
  const seconds = value * 0.0001;
  if (seconds >= 0.5) {
    return `${formatTrimmedNumber(seconds)}s`;
  }
  const denom = Math.round(1 / seconds);
  if (!Number.isFinite(denom) || denom <= 0) return '自动';
  return `1/${denom}s`;
}

/* ---------------- narrow browser interfaces ---------------- */

interface RawRange {
  min?: unknown;
  max?: unknown;
  step?: unknown;
}

interface RawTrackCapabilities {
  exposureCompensation?: RawRange;
  iso?: RawRange;
  exposureTime?: RawRange;
  colorTemperature?: RawRange;
  focusDistance?: RawRange;
  exposureMode?: unknown;
  whiteBalanceMode?: unknown;
  focusMode?: unknown;
  torch?: unknown;
  fillLightMode?: unknown;
  imageWidth?: RawRange;
  imageHeight?: RawRange;
}

interface RawTrackSettings {
  exposureCompensation?: unknown;
  iso?: unknown;
  exposureTime?: unknown;
  colorTemperature?: unknown;
  focusDistance?: unknown;
  exposureMode?: unknown;
  whiteBalanceMode?: unknown;
  focusMode?: unknown;
  torch?: unknown;
}

interface RawPhotoCapabilities {
  fillLightMode?: unknown;
  imageWidth?: RawRange;
  imageHeight?: RawRange;
}

interface ImageCaptureLike {
  getPhotoCapabilities?: () => Promise<RawPhotoCapabilities>;
  takePhoto?: (options?: Record<string, unknown>) => Promise<Blob>;
}

type ImageCaptureConstructor = new (track: MediaStreamTrack) => ImageCaptureLike;

interface ExtensibleTrack {
  getCapabilities?: () => unknown;
  getSettings?: () => unknown;
}

function getImageCaptureCtor(): ImageCaptureConstructor | null {
  const g = globalThis as unknown as { ImageCapture?: unknown };
  return typeof g.ImageCapture === 'function' ? (g.ImageCapture as ImageCaptureConstructor) : null;
}

export function isImageCaptureSupported(): boolean {
  return getImageCaptureCtor() !== null;
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(message));
    }, ms);
    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export function readCaptureSettings(track: MediaStreamTrack): CaptureReadback {
  let raw: RawTrackSettings | null = null;
  try {
    const source = track as ExtensibleTrack;
    if (typeof source.getSettings === 'function') {
      const settings = source.getSettings();
      if (settings && typeof settings === 'object') raw = settings as RawTrackSettings;
    }
  } catch {
    raw = null;
  }
  if (!raw) return { ...EMPTY_READBACK };
  return {
    exposureCompensation: validNumber(raw.exposureCompensation),
    iso: validNumber(raw.iso),
    exposureTime: validNumber(raw.exposureTime),
    colorTemperature: validNumber(raw.colorTemperature),
    focusDistance: validNumber(raw.focusDistance),
    exposureMode: validString(raw.exposureMode),
    whiteBalanceMode: validString(raw.whiteBalanceMode),
    focusMode: validString(raw.focusMode),
    torch: typeof raw.torch === 'boolean' ? raw.torch : null,
  };
}

export async function probeCaptureCapabilities(track: MediaStreamTrack): Promise<CaptureCapabilities> {
  let rawCaps: RawTrackCapabilities = {};
  try {
    const source = track as ExtensibleTrack;
    if (typeof source.getCapabilities === 'function') {
      const caps = source.getCapabilities();
      if (caps && typeof caps === 'object') rawCaps = caps as RawTrackCapabilities;
    }
  } catch {
    rawCaps = {};
  }

  let photoCaps: RawPhotoCapabilities | null = null;
  const Ctor = getImageCaptureCtor();
  if (Ctor) {
    try {
      const imageCapture = new Ctor(track);
      if (typeof imageCapture.getPhotoCapabilities === 'function') {
        photoCaps = await withTimeout(imageCapture.getPhotoCapabilities(), 2000, '相机能力探测超时').catch(
          () => null,
        );
      }
    } catch {
      photoCaps = null;
    }
  }

  const fillLights = toFillLights(photoCaps?.fillLightMode ?? rawCaps.fillLightMode);

  return {
    exposureCompensation: toRange(rawCaps.exposureCompensation),
    iso: toRange(rawCaps.iso),
    exposureTime: toRange(rawCaps.exposureTime),
    colorTemperature: toRange(rawCaps.colorTemperature),
    focusDistance: toRange(rawCaps.focusDistance),
    exposureMode: toArrayOfStrings(rawCaps.exposureMode),
    whiteBalanceMode: toArrayOfStrings(rawCaps.whiteBalanceMode),
    focusMode: toArrayOfStrings(rawCaps.focusMode),
    torch: rawCaps.torch === true,
    fillLightMode: fillLights,
    imageWidth: toRange(photoCaps?.imageWidth ?? rawCaps.imageWidth),
    imageHeight: toRange(photoCaps?.imageHeight ?? rawCaps.imageHeight),
    imageCaptureAvailable: Boolean(Ctor),
  };
}

/* ---------------- validation / quantization ---------------- */

export interface SanitizeCaptureResult {
  params: CaptureParams;
  changed: (keyof CaptureParams)[];
  notice: string | null;
}

function normalizeRangeValue(
  value: number | null,
  range: CaptureRange | undefined,
  modes: string[],
  requiredMode: string,
): { value: number | null; changed: boolean; unsupported: boolean } {
  if (value === null) return { value: null, changed: false, unsupported: false };
  if (!range || (modes.length > 0 && !modes.includes(requiredMode))) {
    return { value: null, changed: true, unsupported: true };
  }
  const next = quantizeNumber(value, range);
  return { value: next, changed: next !== value, unsupported: false };
}

export function sanitizeCaptureParams(capabilities: CaptureCapabilities, params: CaptureParams): SanitizeCaptureResult {
  const changed: (keyof CaptureParams)[] = [];
  let unsupported = false;
  const change = (key: keyof CaptureParams) => {
    if (!changed.includes(key)) changed.push(key);
  };

  const next: CaptureParams = { ...params };

  const aspect = sanitizeAspect(params.aspect);
  if (aspect !== params.aspect) {
    next.aspect = aspect;
    change('aspect');
  }
  const timer = sanitizeTimer(params.timer);
  if (timer !== params.timer) {
    next.timer = timer;
    change('timer');
  }
  const grid = sanitizeGrid(params.grid);
  if (grid !== params.grid) {
    next.grid = grid;
    change('grid');
  }
  const quality = sanitizeQuality(params.stillQuality);
  if (quality !== params.stillQuality) {
    next.stillQuality = quality;
    change('stillQuality');
  }
  const levelEnabled = sanitizeBoolean(params.levelEnabled, DEFAULT_CAPTURE_PARAMS.levelEnabled);
  if (typeof params.levelEnabled !== 'boolean' || levelEnabled !== params.levelEnabled) {
    next.levelEnabled = levelEnabled;
    change('levelEnabled');
  }
  const shutterSound = sanitizeBoolean(params.shutterSound, DEFAULT_CAPTURE_PARAMS.shutterSound);
  if (typeof params.shutterSound !== 'boolean' || shutterSound !== params.shutterSound) {
    next.shutterSound = shutterSound;
    change('shutterSound');
  }
  const developReveal = sanitizeBoolean(params.developReveal, DEFAULT_CAPTURE_PARAMS.developReveal);
  if (typeof params.developReveal !== 'boolean' || developReveal !== params.developReveal) {
    next.developReveal = developReveal;
    change('developReveal');
  }
  const hapticStrength = sanitizeHapticStrength(params.hapticStrength);
  if (hapticStrength !== params.hapticStrength) {
    next.hapticStrength = hapticStrength;
    change('hapticStrength');
  }

  const ev = normalizeRangeValue(
    validNumber(params.exposureCompensation),
    capabilities.exposureCompensation,
    capabilities.exposureMode,
    'continuous',
  );
  if (ev.value !== params.exposureCompensation) {
    if (params.exposureCompensation !== null && ev.value === null) unsupported = true;
    next.exposureCompensation = ev.value;
    change('exposureCompensation');
  }

  const iso = normalizeRangeValue(
    validNumber(params.iso),
    capabilities.iso,
    capabilities.exposureMode,
    'manual',
  );
  if (iso.value !== params.iso) {
    if (params.iso !== null && iso.value === null) unsupported = true;
    next.iso = iso.value;
    change('iso');
  }

  const shutter = normalizeRangeValue(
    validNumber(params.exposureTime),
    capabilities.exposureTime,
    capabilities.exposureMode,
    'manual',
  );
  if (shutter.value !== params.exposureTime) {
    if (params.exposureTime !== null && shutter.value === null) unsupported = true;
    next.exposureTime = shutter.value;
    change('exposureTime');
  }

  const wb = normalizeRangeValue(
    validNumber(params.colorTemperature),
    capabilities.colorTemperature,
    capabilities.whiteBalanceMode,
    'manual',
  );
  if (wb.value !== params.colorTemperature) {
    if (params.colorTemperature !== null && wb.value === null) unsupported = true;
    next.colorTemperature = wb.value;
    change('colorTemperature');
  }

  const focus = normalizeRangeValue(
    validNumber(params.focusDistance),
    capabilities.focusDistance,
    capabilities.focusMode,
    'manual',
  );
  if (focus.value !== params.focusDistance) {
    if (params.focusDistance !== null && focus.value === null) unsupported = true;
    next.focusDistance = focus.value;
    change('focusDistance');
  }

  const torch = Boolean(params.torch) && capabilities.torch;
  if (torch !== params.torch) {
    if (params.torch) unsupported = true;
    next.torch = torch;
    change('torch');
  }

  let fillLightMode = sanitizeFillLight(params.fillLightMode);
  if (fillLightMode !== 'off' && !capabilities.fillLightMode.includes(fillLightMode)) {
    fillLightMode = 'off';
    unsupported = true;
  }
  if (fillLightMode !== params.fillLightMode) {
    next.fillLightMode = fillLightMode;
    change('fillLightMode');
  }

  return {
    params: next,
    changed,
    notice: unsupported ? '当前设备不支持已选的部分手动参数，已恢复自动' : null,
  };
}

/**
 * Merge only hardware-facing capture fields from an async hardware apply/reset
 * response into the latest params snapshot. UI-only preferences (aspect, timer,
 * grid, level, sound, reveal, haptics, quality) must never be rolled back by a
 * late hardware response.
 */
export function mergeHardwareParams(
  current: CaptureParams,
  hardware: Partial<CaptureHardwareParams> | CaptureParams,
): CaptureParams {
  const next: CaptureParams = { ...current };
  for (const key of CAPTURE_HARDWARE_PARAM_KEYS) {
    if (key in hardware) {
      (next as unknown as Record<string, unknown>)[key] = (
        hardware as unknown as Record<string, unknown>
      )[key];
    }
  }
  return next;
}

export function didHardwareParamsChange(previous: CaptureParams, next: CaptureParams): boolean {
  for (const key of CAPTURE_HARDWARE_PARAM_KEYS) {
    if (previous[key] !== next[key]) return true;
  }
  return false;
}

/* ---------------- constraint building & apply ---------------- */

type ConstraintGroupKind = 'exposure' | 'whiteBalance' | 'focus' | 'torch';

interface ConstraintPlanGroup {
  kind: ConstraintGroupKind;
  constraint: Record<string, unknown>;
}

type ConstraintSet = Record<string, unknown>;

function pickAutoMode(modes: string[], preferred = 'continuous'): string {
  if (modes.length === 0) return preferred;
  if (modes.includes(preferred)) return preferred;
  if (modes.includes('auto')) return 'auto';
  if (modes.includes('single-shot')) return 'single-shot';
  const firstAuto = modes.find((m) => m !== 'manual');
  return firstAuto ?? preferred;
}

function companionValue(live: number | null, previous: number | null, range: CaptureRange | undefined): number | null {
  if (!range) return null;
  const raw = validNumber(live) ?? validNumber(previous);
  if (raw === null) return null;
  return quantizeNumber(raw, range);
}

function buildForwardPlan(
  previous: CaptureParams,
  next: CaptureParams,
  capabilities: CaptureCapabilities,
  before: CaptureReadback,
  includeReadbackManual = false,
): ConstraintPlanGroup[] {
  const plan: ConstraintPlanGroup[] = [];

  const nextManual = next.iso !== null || next.exposureTime !== null;
  const prevManual = previous.iso !== null || previous.exposureTime !== null;
  const exposureChanged =
    previous.exposureCompensation !== next.exposureCompensation ||
    previous.iso !== next.iso ||
    previous.exposureTime !== next.exposureTime;

  if (nextManual) {
    if (exposureChanged || before.exposureMode !== 'manual') {
      const constraint: ConstraintSet = { exposureMode: 'manual' };
      if (next.iso !== null) {
        constraint.iso = next.iso;
      } else if (capabilities.iso) {
        const isoCompanion = companionValue(before.iso, previous.iso, capabilities.iso);
        if (isoCompanion !== null) constraint.iso = isoCompanion;
      }
      if (next.exposureTime !== null) {
        constraint.exposureTime = next.exposureTime;
      } else if (capabilities.exposureTime) {
        const shutterCompanion = companionValue(
          before.exposureTime,
          previous.exposureTime,
          capabilities.exposureTime,
        );
        if (shutterCompanion !== null) constraint.exposureTime = shutterCompanion;
      }
      plan.push({ kind: 'exposure', constraint });
    }
  } else if (next.exposureCompensation !== null) {
    if (
      exposureChanged ||
      before.exposureMode !== 'continuous' ||
      before.exposureCompensation !== next.exposureCompensation
    ) {
      plan.push({
        kind: 'exposure',
        constraint: { exposureMode: 'continuous', exposureCompensation: next.exposureCompensation },
      });
    }
  } else if (
    previous.exposureCompensation !== null ||
    prevManual ||
    (includeReadbackManual && (before.exposureMode === 'manual' || before.exposureMode === 'none'))
  ) {
    const constraint: ConstraintSet = { exposureMode: 'continuous' };
    if (
      previous.exposureCompensation !== null &&
      capabilities.exposureCompensation &&
      capabilities.exposureCompensation.min <= 0 &&
      capabilities.exposureCompensation.max >= 0
    ) {
      constraint.exposureCompensation = quantizeNumber(0, capabilities.exposureCompensation);
    }
    plan.push({ kind: 'exposure', constraint });
  }

  const wbChanged =
    previous.colorTemperature !== next.colorTemperature ||
    before.whiteBalanceMode !== (next.colorTemperature !== null ? 'manual' : before.whiteBalanceMode);
  if (next.colorTemperature !== null) {
    if (wbChanged || before.whiteBalanceMode !== 'manual') {
      plan.push({
        kind: 'whiteBalance',
        constraint: { whiteBalanceMode: 'manual', colorTemperature: next.colorTemperature },
      });
    }
  } else if (
    previous.colorTemperature !== null ||
    (includeReadbackManual && before.whiteBalanceMode === 'manual')
  ) {
    plan.push({
      kind: 'whiteBalance',
      constraint: { whiteBalanceMode: pickAutoMode(capabilities.whiteBalanceMode) },
    });
  }

  const focusChanged = previous.focusDistance !== next.focusDistance;
  if (next.focusDistance !== null) {
    if (focusChanged || before.focusMode !== 'manual') {
      plan.push({
        kind: 'focus',
        constraint: { focusMode: 'manual', focusDistance: next.focusDistance },
      });
    }
  } else if (
    previous.focusDistance !== null ||
    (includeReadbackManual && before.focusMode === 'manual')
  ) {
    plan.push({
      kind: 'focus',
      constraint: { focusMode: pickAutoMode(capabilities.focusMode) },
    });
  }

  const torchChanged =
    previous.torch !== next.torch ||
    (includeReadbackManual && before.torch !== null && before.torch !== next.torch);
  if (torchChanged) {
    plan.push({ kind: 'torch', constraint: { torch: next.torch } });
  }

  return plan;
}

function buildRestoreConstraint(
  kind: ConstraintGroupKind,
  previous: CaptureParams,
  capabilities: CaptureCapabilities,
  before: CaptureReadback,
): ConstraintSet | null {
  if (kind === 'exposure') {
    if (previous.iso !== null || previous.exposureTime !== null) {
      const constraint: ConstraintSet = { exposureMode: 'manual' };
      if (previous.iso !== null) {
        constraint.iso = previous.iso;
      } else if (capabilities.iso) {
        const iso = companionValue(before.iso, previous.iso, capabilities.iso);
        if (iso !== null) constraint.iso = iso;
      }
      if (previous.exposureTime !== null) {
        constraint.exposureTime = previous.exposureTime;
      } else if (capabilities.exposureTime) {
        const shutter = companionValue(before.exposureTime, previous.exposureTime, capabilities.exposureTime);
        if (shutter !== null) constraint.exposureTime = shutter;
      }
      return constraint;
    }
    if (previous.exposureCompensation !== null) {
      return { exposureMode: 'continuous', exposureCompensation: previous.exposureCompensation };
    }
    if (before.exposureMode === 'manual') {
      const constraint: ConstraintSet = { exposureMode: 'manual' };
      if (before.iso !== null) constraint.iso = before.iso;
      if (before.exposureTime !== null) constraint.exposureTime = before.exposureTime;
      return constraint;
    }
    if (before.exposureMode && before.exposureMode !== 'continuous') {
      const constraint: ConstraintSet = { exposureMode: before.exposureMode };
      if (before.exposureCompensation !== null) constraint.exposureCompensation = before.exposureCompensation;
      return constraint;
    }
    const constraint: ConstraintSet = { exposureMode: 'continuous' };
    if (before.exposureCompensation !== null) constraint.exposureCompensation = before.exposureCompensation;
    return constraint;
  }
  if (kind === 'whiteBalance') {
    if (previous.colorTemperature !== null) {
      return { whiteBalanceMode: 'manual', colorTemperature: previous.colorTemperature };
    }
    if (before.whiteBalanceMode === 'manual' && before.colorTemperature !== null) {
      return { whiteBalanceMode: 'manual', colorTemperature: before.colorTemperature };
    }
    if (before.whiteBalanceMode && before.whiteBalanceMode !== 'manual') {
      return { whiteBalanceMode: before.whiteBalanceMode };
    }
    return { whiteBalanceMode: pickAutoMode(capabilities.whiteBalanceMode) };
  }
  if (kind === 'focus') {
    if (previous.focusDistance !== null) {
      return { focusMode: 'manual', focusDistance: previous.focusDistance };
    }
    if (before.focusMode === 'manual' && before.focusDistance !== null) {
      return { focusMode: 'manual', focusDistance: before.focusDistance };
    }
    if (before.focusMode && before.focusMode !== 'manual') {
      return { focusMode: before.focusMode };
    }
    return { focusMode: pickAutoMode(capabilities.focusMode) };
  }
  if (kind === 'torch') {
    return { torch: previous.torch };
  }
  return null;
}

function toleranceFor(range: CaptureRange | undefined, expected: number): number {
  const rel = Math.abs(expected) * 0.02;
  if (range && typeof range.step === 'number' && range.step > 0) {
    return Math.max(1e-3, range.step * 0.51, rel);
  }
  return Math.max(1e-3, rel);
}

function numbersMatch(actual: number | null, expected: unknown, range: CaptureRange | undefined): boolean {
  if (typeof expected !== 'number' || !Number.isFinite(expected)) return true;
  if (actual === null || !Number.isFinite(actual)) return false;
  return Math.abs(actual - expected) <= toleranceFor(range, expected);
}

function verifyConstraint(
  constraint: ConstraintSet,
  settings: CaptureReadback,
  capabilities: CaptureCapabilities,
): boolean {
  if ('exposureMode' in constraint) {
    const manualNumeric = constraint.exposureMode === 'manual' && ('iso' in constraint || 'exposureTime' in constraint);
    // Android Camera2 / WebView 159 often reports exposureMode='none' when manual ISO/shutter is active.
    const modeOk =
      settings.exposureMode === constraint.exposureMode ||
      (manualNumeric && settings.exposureMode === 'none');
    if (!modeOk) return false;
  }
  if ('exposureCompensation' in constraint) {
    if (!numbersMatch(settings.exposureCompensation, constraint.exposureCompensation, capabilities.exposureCompensation)) {
      return false;
    }
  }
  if ('iso' in constraint) {
    if (!numbersMatch(settings.iso, constraint.iso, capabilities.iso)) return false;
  }
  if ('exposureTime' in constraint) {
    if (!numbersMatch(settings.exposureTime, constraint.exposureTime, capabilities.exposureTime)) return false;
  }
  if ('whiteBalanceMode' in constraint) {
    if (settings.whiteBalanceMode !== constraint.whiteBalanceMode) return false;
  }
  if ('colorTemperature' in constraint) {
    const exactOk = numbersMatch(settings.colorTemperature, constraint.colorTemperature, capabilities.colorTemperature);
    // Android Camera2 snaps manual Kelvin to discrete hardware WB presets (e.g. 2950K / 4000K / 5500K / 6000K)
    // while confirming whiteBalanceMode === 'manual'.
    const presetOk =
      constraint.whiteBalanceMode === 'manual' &&
      settings.whiteBalanceMode === 'manual' &&
      settings.colorTemperature !== null &&
      settings.colorTemperature > 0 &&
      (!capabilities.colorTemperature ||
        (settings.colorTemperature >= capabilities.colorTemperature.min - 100 &&
          settings.colorTemperature <= capabilities.colorTemperature.max + 100));
    if (!exactOk && !presetOk) return false;
  }
  if ('focusMode' in constraint) {
    if (settings.focusMode !== constraint.focusMode) return false;
  }
  if ('focusDistance' in constraint) {
    if (!numbersMatch(settings.focusDistance, constraint.focusDistance, capabilities.focusDistance)) {
      return false;
    }
  }
  if ('torch' in constraint) {
    if (settings.torch !== constraint.torch) return false;
  }
  return true;
}

const APPLY_TIMEOUT_MS = 1500;

class ConstraintFailure extends Error {
  reason: 'rejected' | 'timeout' | 'unverified';
  constructor(reason: 'rejected' | 'timeout' | 'unverified', message: string) {
    super(message);
    this.name = 'ConstraintFailure';
    this.reason = reason;
  }
}

async function applyConstraintSet(
  track: MediaStreamTrack,
  constraint: ConstraintSet,
  capabilities: CaptureCapabilities,
): Promise<CaptureReadback> {
  const advanced = [constraint] as unknown as MediaTrackConstraintSet[];
  try {
    await withTimeout(
      Promise.resolve(track.applyConstraints({ advanced } as MediaTrackConstraints)),
      APPLY_TIMEOUT_MS,
      'timeout',
    );
  } catch (err) {
    if (err instanceof Error && err.message === 'timeout') {
      throw new ConstraintFailure('timeout', '设置相机参数超时');
    }
    throw new ConstraintFailure('rejected', '设备拒绝了该相机参数');
  }
  const settings = readCaptureSettings(track);
  if (!verifyConstraint(constraint, settings, capabilities)) {
    throw new ConstraintFailure('unverified', '设备未确认该相机参数');
  }
  return settings;
}

const trackQueues = new WeakMap<MediaStreamTrack, Promise<unknown>>();

function enqueueTrack<T>(track: MediaStreamTrack, task: () => Promise<T>): Promise<T> {
  const previous = trackQueues.get(track) ?? Promise.resolve();
  const run = previous.catch(() => undefined).then(task);
  trackQueues.set(
    track,
    run.then(
      () => undefined,
      () => undefined,
    ),
  );
  return run;
}

function warningFor(reason: 'rejected' | 'timeout' | 'unverified'): string {
  if (reason === 'timeout') return '设置相机参数超时，已恢复上一次参数';
  if (reason === 'unverified') return '设备未确认该相机参数，已恢复上一次参数';
  return '当前设备拒绝了该参数，已恢复上一次参数';
}

async function restorePlan(
  track: MediaStreamTrack,
  plan: ConstraintPlanGroup[],
  previous: CaptureParams,
  capabilities: CaptureCapabilities,
  before: CaptureReadback,
): Promise<{ ok: boolean; readback: CaptureReadback }> {
  let ok = true;
  let readback = readCaptureSettings(track);
  for (const group of plan) {
    const constraint = buildRestoreConstraint(group.kind, previous, capabilities, before);
    if (!constraint) continue;
    try {
      readback = await applyConstraintSet(track, constraint, capabilities);
    } catch {
      ok = false;
      readback = readCaptureSettings(track);
    }
  }
  if (plan.length === 0) {
    readback = readCaptureSettings(track);
  }
  return { ok, readback };
}

async function applyInternal(
  track: MediaStreamTrack,
  capabilities: CaptureCapabilities,
  previous: CaptureParams,
  next: CaptureParams,
  mode: 'apply' | 'reset',
): Promise<ApplyCaptureResult> {
  const sanitized = sanitizeCaptureParams(capabilities, next);
  const target = sanitized.params;
  const before = readCaptureSettings(track);

  if (mode === 'reset') {
    const manualActive =
      previous.iso !== null ||
      previous.exposureTime !== null ||
      previous.colorTemperature !== null ||
      previous.focusDistance !== null ||
      before.exposureMode === 'manual' ||
      before.exposureMode === 'none' ||
      before.whiteBalanceMode === 'manual' ||
      before.focusMode === 'manual';

    const plan = buildForwardPlan(previous, target, capabilities, before, true);
    if (plan.length === 0) {
      return {
        params: target,
        readback: readCaptureSettings(track),
        warning: null,
        restartRequired: manualActive,
      };
    }
    try {
      let readback = before;
      for (const group of plan) {
        readback = await applyConstraintSet(track, group.constraint, capabilities);
      }
      return {
        params: target,
        readback: readCaptureSettings(track) ?? readback,
        warning: null,
        restartRequired: manualActive,
      };
    } catch (err) {
      const reason = err instanceof ConstraintFailure ? err.reason : 'rejected';
      // Resetting manual modes (especially WB/exposure on Android Camera2/WebView) often requires
      // restarting the camera stream. Always commit the auto target params so the restarted stream
      // does not re-apply old manual settings.
      await turnOffTorchBeforeStop(track, 200);
      return {
        params: target,
        readback: readCaptureSettings(track),
        warning: manualActive ? null : warningFor(reason),
        restartRequired: true,
      };
    }
  }

  const plan = buildForwardPlan(previous, target, capabilities, before);
  const manualToEvNotice =
    mode === 'apply' &&
    (previous.iso !== null || previous.exposureTime !== null) &&
    target.exposureCompensation !== null &&
    target.iso === null &&
    target.exposureTime === null
      ? '已切回自动曝光，ISO / 快门已恢复自动'
      : null;
  const successWarning = sanitized.notice ?? manualToEvNotice;
  if (plan.length === 0) {
    return {
      params: target,
      readback: readCaptureSettings(track),
      warning: successWarning,
      restartRequired: false,
    };
  }

  try {
    let readback = before;
    for (const group of plan) {
      readback = await applyConstraintSet(track, group.constraint, capabilities);
    }
    return {
      params: target,
      readback: readCaptureSettings(track) ?? readback,
      warning: successWarning,
      restartRequired: false,
    };
  } catch (err) {
    const reason = err instanceof ConstraintFailure ? err.reason : 'rejected';
    const restore = await restorePlan(track, plan, previous, capabilities, before);
    const warning = restore.ok ? warningFor(reason) : `${warningFor(reason)}；请重新启动取景以恢复自动`;
    return {
      params: previous,
      readback: restore.readback,
      warning,
      restartRequired: !restore.ok,
    };
  }
}

export async function applyCaptureParams(
  track: MediaStreamTrack,
  capabilities: CaptureCapabilities,
  previous: CaptureParams,
  next: CaptureParams,
): Promise<ApplyCaptureResult> {
  return enqueueTrack(track, () => applyInternal(track, capabilities, previous, next, 'apply'));
}

export async function resetCaptureParams(
  track: MediaStreamTrack,
  capabilities: CaptureCapabilities,
  previous: CaptureParams,
): Promise<ApplyCaptureResult> {
  const next: CaptureParams = {
    ...previous,
    exposureCompensation: null,
    iso: null,
    exposureTime: null,
    colorTemperature: null,
    focusDistance: null,
    torch: false,
    fillLightMode: 'off',
  };
  return enqueueTrack(track, () => applyInternal(track, capabilities, previous, next, 'reset'));
}

/** Best-effort, bounded torch-off used before stopping a stream. Never throws. */
export async function turnOffTorchBeforeStop(track: MediaStreamTrack, timeoutMs = 300): Promise<void> {
  try {
    const constraint = { torch: false } as unknown as MediaTrackConstraintSet;
    await withTimeout(
      Promise.resolve(track.applyConstraints({ advanced: [constraint] } as MediaTrackConstraints)),
      timeoutMs,
      'torch-off-timeout',
    );
  } catch {
    /* stop the track in finally regardless */
  }
}

/* ---------------- EXIF (whitelisted, no GPS) ---------------- */

function parseExifNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (Array.isArray(value) && value.length === 2) {
    const n = Number(value[0]);
    const d = Number(value[1]);
    if (Number.isFinite(n) && Number.isFinite(d) && d !== 0) return n / d;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (trimmed.includes('/')) {
      const [a, b] = trimmed.split('/');
      const n = Number(a);
      const d = Number(b);
      if (Number.isFinite(n) && Number.isFinite(d) && d !== 0) return n / d;
      return null;
    }
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function parseExifExposureSeconds(value: unknown): number | null {
  const n = parseExifNumber(value);
  if (n !== null && n > 0) return n;
  if (typeof value === 'string' && value.includes('/')) {
    const parsed = parseExifNumber(value);
    if (parsed !== null && parsed > 0) return parsed;
  }
  return null;
}

function formatExifSeconds(seconds: number): string {
  if (seconds >= 0.5) {
    return `${formatTrimmedNumber(seconds, 2)}s`;
  }
  const denom = Math.round(1 / seconds);
  if (!Number.isFinite(denom) || denom <= 0) return '—';
  return `1/${denom}s`;
}

function formatExifFocalLength(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return `${String(rounded)}mm`;
}

function parseExifDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  if (typeof value === 'string' && value.trim()) {
    const normalized = value.trim().replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3');
    const parsed = new Date(normalized);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return null;
}

function combineMakeModel(make: string | null, model: string | null): string | null {
  const m = make?.trim() ?? '';
  const modelText = model?.trim() ?? '';
  if (m && modelText) {
    if (modelText.toLowerCase().startsWith(m.toLowerCase())) return modelText;
    return `${m} ${modelText}`.replace(/\s+/g, ' ').trim();
  }
  return m || modelText || null;
}

export async function extractCaptureExif(blob: Blob): Promise<Partial<PhotoMeta>> {
  let exif: Record<string, unknown> | null = null;
  try {
    exif = (await exifr.parse(blob, {
      pick: [
        'Make',
        'Model',
        'LensModel',
        'FocalLength',
        'FocalLengthIn35mmFormat',
        'FNumber',
        'ExposureTime',
        'ISO',
        'DateTimeOriginal',
      ],
      gps: false,
      translateValues: false,
      reviveValues: true,
    })) as Record<string, unknown> | null;
  } catch {
    return {};
  }
  if (!exif || typeof exif !== 'object') return {};

  const out: Partial<PhotoMeta> = {};
  const camera = combineMakeModel(
    typeof exif.Make === 'string' ? exif.Make : null,
    typeof exif.Model === 'string' ? exif.Model : null,
  );
  if (camera) out.camera = camera;

  if (typeof exif.LensModel === 'string' && exif.LensModel.trim()) {
    out.lens = exif.LensModel.trim();
  }

  const focal = parseExifNumber(exif.FocalLength);
  const focal35 = parseExifNumber(exif.FocalLengthIn35mmFormat);
  if (focal !== null && focal > 0) {
    out.focal = focal35 !== null && focal35 > 0
      ? `${formatExifFocalLength(focal)} (等效 ${Math.round(focal35)}mm)`
      : formatExifFocalLength(focal);
  } else if (focal35 !== null && focal35 > 0) {
    out.focal = `等效 ${Math.round(focal35)}mm`;
  }

  const fnumber = parseExifNumber(exif.FNumber);
  if (fnumber !== null && fnumber > 0) {
    out.aperture = `f/${String(Math.round(fnumber * 100) / 100)}`;
  }

  const seconds = parseExifExposureSeconds(exif.ExposureTime);
  if (seconds !== null) out.shutter = formatExifSeconds(seconds);

  const iso = parseExifNumber(exif.ISO);
  if (iso !== null && iso > 0) out.iso = Math.round(iso);

  const date = parseExifDate(exif.DateTimeOriginal);
  if (date) out.date = date;

  return out;
}
