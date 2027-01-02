import type { ColorParams, Adjustments, LookTextureParams } from './engine/color';
import type { CaptureSettingsRecord } from './camera/params';

export type TabId = 'home' | 'color' | 'frame' | 'library' | 'camera';
export type Transport = 'wifi' | 'ble' | 'usb';
export type CategoryId = 'portrait' | 'street' | 'landscape' | 'still' | 'mono';

export type CameraSeries = 'full' | 'aps-c' | 'cinema' | 'vlog' | 'compact';

/** A Sony camera body in the demo catalog. Capabilities are display/selection metadata;
 *  real wireless capture is gated by the per-model transfer tier (see docs/FEASIBILITY.md). */
export interface SonyCamera {
  id: string;
  model: string;
  name: string;
  /** series label, e.g. "α7 / 全画幅" */
  family: string;
  series: CameraSeries;
  sensor: string;
  year: number;
  wifi: boolean;
  ble: boolean;
  usb: boolean;
  creativeLook: boolean | 'unverified';
  /** official photo app for relaying photos to the phone: Creators' App or Imaging Edge Mobile */
  photoRead: 'ca' | 'iem';
  /** access-authentication mode: α7 V / α7R VI / RX10 V require SSH (no Off switch) */
  ssh: 'required' | 'optional' | 'legacy' | 'none';
  /** Camera Remote SDK 2.02 (desktop-only, enterprise) lists this model */
  sdk: boolean;
  /** Camera Remote Command 2.02 (enterprise; possible mobile path) lists this model */
  command: boolean;
  note?: string;
  demo: {
    battery: number;
    storageFreeGB: number;
    storageShots: number;
    ssid: string;
    ip: string;
    bleName: string;
    serial: string;
  };
}

export interface CameraLook {
  /** Creative Look base: ST, PT, NT, VV, VV2, FL, IN, SH, BW, SE */
  creativeLook: 'ST' | 'PT' | 'NT' | 'VV' | 'VV2' | 'FL' | 'IN' | 'SH' | 'BW' | 'SE';
  /** a6700 Creative Look fine-tune ranges: contrast/highlights/shadows/saturation -9..+9, fade 0..9, sharpness/clarity 0..9 */
  contrast: number;
  highlights: number;
  shadows: number;
  fade: number;
  saturation: number;
  sharpness: number;
  sharpnessRange: number;
  clarity: number;
}

export interface Recipe {
  id: string;
  name: string;
  en: string;
  tagline: string;
  description: string;
  story: string;
  categories: CategoryId[];
  author: string;
  authorRole: string;
  coverSample: string;
  sampleIds: string[];
  /** app-side LUT/colour recipe */
  look: ColorParams;
  /** approximate in-camera Sony Creative Look settings (availability differs by model) */
  cameraLook: CameraLook;
  palette: string[];
  badge?: string;
  featured?: boolean;
}

export interface SamplePhoto {
  id: string;
  file: string;
  title: string;
  scene: string;
  fileName: string;
  width: number;
  height: number;
  meta: PhotoMeta;
}

export interface PhotoMeta {
  camera: string;
  lens: string;
  focal: string;
  aperture: string;
  shutter: string;
  iso: number;
  date: string;
  location?: string;
  captureSettings?: CaptureSettingsRecord;
  metaSource?: 'device-exif' | 'capture-fallback' | 'album-fallback';
}

export interface LutDef {
  id: string;
  packId: string;
  name: string;
  en: string;
  description: string;
  coverSample: string;
  look: ColorParams;
}

export interface LutPack {
  id: string;
  name: string;
  en: string;
  tagline: string;
  description: string;
  author: string;
  price: 'free' | 'pro';
  coverSample: string;
  luts: LutDef[];
  note?: string;
}

export interface DeviceState {
  cameraId: string;
  model: string;
  name: string;
  battery: number;
  storageFreeGB: number;
  storageShots: number;
  ssid: string;
  ip: string;
  port: number;
  serial: string;
  wifi: boolean;
  ble: boolean;
  usb: boolean;
  bleName: string;
}

export interface InstalledLut {
  id: string;
  packId?: string;
  name: string;
  en?: string;
  description?: string;
  coverSample: string;
  look?: ColorParams;
  source: 'pack' | 'import';
  installedAt: number;
  size?: number;
  sourceName?: string;
}

export interface CustomRecipe {
  id: string;
  name: string;
  createdAt: number;
  coverSample: string;
  /** LUT stored in IndexedDB under key `lut:<id>` */
  lutId: string;
  grain: number;
  vignette: number;
  intensity: number;
  baseLabel: string;
  /** Optional spatial texture snapshot (halation/bloom, grain size/chroma, vignette softness). */
  texture?: LookTextureParams;
}

export interface EditSnapshot {
  /** built-in/custom recipe or LUT label */
  label: string;
  recipeId?: string;
  lutId?: string;
  /** snapshot of the colour look for built-in recipes & pack LUTs */
  look?: ColorParams;
  /** 0..1 effective spatial defaults */
  grain: number;
  vignette: number;
  intensity: number;
  /** Effective spatial texture override captured at export/shot time. */
  texture?: LookTextureParams;
  /** Deterministic grain seed captured at export/shot time. */
  seed?: number | string;
  adjustments: Adjustments;
  /** captured & baked in the in-app direct camera (已直出) */
  direct?: boolean;
}

export type SourceRef =
  | { kind: 'sample'; sampleId: string }
  | { kind: 'library'; itemId: string };

export interface MotionClipMeta {
  blobKey: string;
  mime: string;
  durationMs: number;
  mode: 'capture' | 'motion-photo';
  hasAudio?: boolean;
  width?: number;
  height?: number;
}

export interface LibraryPhoto {
  id: string;
  kind: 'photo';
  source: 'camera' | 'local' | 'capture';
  sampleId?: string;
  blobKey?: string;
  /** smaller display copy stored in IndexedDB for local imports */
  previewKey?: string;
  fileName: string;
  title: string;
  addedAt: number;
  width: number;
  height: number;
  meta?: PhotoMeta;
  motion?: MotionClipMeta;
}

export interface LibraryEdit {
  id: string;
  kind: 'edit';
  sourceRef: SourceRef;
  edit: EditSnapshot;
  previewKey?: string;
  fileName: string;
  title: string;
  addedAt: number;
  width: number;
  height: number;
  meta?: PhotoMeta;
  exportedAt?: number;
  motion?: MotionClipMeta;
}

export type LibraryItem = LibraryPhoto | LibraryEdit;

export interface EditorInit {
  sourceRef: SourceRef;
  /** hydrate from an existing edit */
  snapshot?: EditSnapshot;
  /** or start from a built-in recipe */
  recipeId?: string;
  /** or start from an installed / custom LUT */
  lutId?: string;
  customRecipeId?: string;
  sourceLabel?: string;
  /** open on a specific recipe cover; used from Color tab */
  autoApply?: boolean;
}

export interface EditMeta {
  originalName: string;
  recipeLabel?: string;
}

/* ---------------- Frame Studio (相机参数 + 自定义边框) ---------------- */

export type FrameTemplateId =
  | 'silver-print'
  | 'darkroom-mat'
  | 'film-rebate'
  | 'gallery-caption'
  | 'spec-plate'
  | 'instant';

export type FramePaperId = 'paper' | 'white' | 'cream' | 'ink' | 'graphite';
export type FrameInkId = 'auto' | 'accent';
export type FrameFormat = 'jpeg' | 'png';

export interface FrameMetaFields {
  camera: boolean;
  lens: boolean;
  focal: boolean;
  aperture: boolean;
  shutter: boolean;
  iso: boolean;
  date: boolean;
  location: boolean;
}

export interface FrameConfig {
  templateId: FrameTemplateId;
  paper: FramePaperId;
  ink: FrameInkId;
  /** outer margin, % of canvas width */
  margin: number;
  /** caption area height, % of canvas width */
  bottom: number;
  /** photo corner radius at 1000px base width */
  radius: number;
  filmEdge: boolean;
  seal: boolean;
  texture: boolean;
  showCaption: boolean;
  caption: string;
  showAuthor: boolean;
  author: string;
  showMeta: boolean;
  metaFields: FrameMetaFields;
  metaLayout: 'line' | 'grid';
  titleSize: 'sm' | 'md' | 'lg';
  align: 'left' | 'center';
  format: FrameFormat;
}

export interface FramePreset {
  id: string;
  name: string;
  createdAt: number;
  config: FrameConfig;
}

export interface FrameInit {
  itemId?: string;
  sampleId?: string;
}
