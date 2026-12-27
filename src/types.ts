import type { ColorParams, Adjustments } from './engine/color';

export type TabId = 'home' | 'color' | 'library' | 'camera';
export type Transport = 'wifi' | 'ble' | 'usb';
export type CategoryId = 'portrait' | 'street' | 'landscape' | 'still' | 'mono';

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
  /** approximate in-camera a6700 Creative Look settings */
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

export interface FirmwareRelease {
  version: string;
  date: string;
  title: string;
  summary: string;
  highlights: string[];
  important?: string[];
}

export interface DeviceState {
  model: string;
  name: string;
  firmware: string;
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
  adjustments: Adjustments;
}

export type SourceRef =
  | { kind: 'sample'; sampleId: string }
  | { kind: 'library'; itemId: string };

export interface LibraryPhoto {
  id: string;
  kind: 'photo';
  source: 'camera' | 'local';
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
