import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { LUT_DEF_BY_ID, LUT_PACK_BY_ID } from '../data/lutPacks';
import { inspectLocalFile } from '../data/localImport';
import { cubeFromState, deleteLutData, ensurePackLut, getLutText, putLutText } from '../data/lutRepository';
import { RECIPE_BY_ID, FEATURED_RECIPE } from '../data/recipes';
import { INITIAL_IMPORTED_SAMPLE_IDS, SAMPLE_BY_ID, sampleUrl } from '../data/samples';
import {
  DEFAULT_CAMERA_ID,
  SONY_CAMERA_BY_ID,
  deviceFromCamera,
  findCameraByModel,
} from '../data/sonyCameras';
import { parseCube } from '../engine/cube';
import { DEFAULT_ADJUSTMENTS, type LookTextureParams } from '../engine/color';
import { renderPhotoToBlob } from '../engine/render';
import type {
  CustomRecipe,
  DeviceState,
  EditSnapshot,
  FrameConfig,
  FramePreset,
  InstalledLut,
  LibraryEdit,
  LibraryItem,
  LibraryPhoto,
  MotionClipMeta,
  PhotoMeta,
  SourceRef,
  Transport,
} from '../types';
import { idbClear, idbGet, idbPut, idbDel } from './idb';

export const APP_STORAGE_KEY = 'atelier67-app-v1';

const motionPendingLoads = new Map<string, Promise<string | undefined>>();
const motionKeyEpochs = new Map<string, number>();
let motionGlobalEpoch = 0;

function motionKeyReferenced(library: LibraryItem[], blobKey: string): boolean {
  return library.some((item) => item.motion?.blobKey === blobKey);
}

function invalidateMotionKey(blobKey: string): void {
  motionKeyEpochs.set(blobKey, (motionKeyEpochs.get(blobKey) ?? 0) + 1);
}

function assertMotionPair(
  motionBlob?: Blob,
  motionMeta?: Omit<MotionClipMeta, 'blobKey'>,
): void {
  if (Boolean(motionBlob) !== Boolean(motionMeta)) {
    throw new Error('动态片段与元数据必须同时提供');
  }
}

async function saveMotionClip(
  id: string,
  motionBlob: Blob,
  motionMeta: Omit<MotionClipMeta, 'blobKey'>,
): Promise<MotionClipMeta | undefined> {
  const blobKey = `motion:${id}`;
  try {
    await idbPut(blobKey, motionBlob);
    return {
      ...motionMeta,
      blobKey,
      mime: motionMeta.mime || motionBlob.type || 'video/mp4',
    };
  } catch {
    try {
      await idbDel(blobKey);
    } catch {
      /* noop */
    }
    return undefined;
  }
}

const INITIAL_DEVICE: DeviceState = deviceFromCamera(SONY_CAMERA_BY_ID[DEFAULT_CAMERA_ID]);

const BASE_ADDED_AT = Date.parse('2026-12-24T18:00:00+08:00');

function initialLibrary(): LibraryItem[] {
  return INITIAL_IMPORTED_SAMPLE_IDS.map((sampleId, idx) => {
    const s = SAMPLE_BY_ID[sampleId];
    return {
      id: `lib-${sampleId}`,
      kind: 'photo',
      source: 'camera',
      sampleId,
      fileName: s.fileName,
      title: s.title,
      addedAt: BASE_ADDED_AT - idx * 60000,
      width: s.width,
      height: s.height,
      meta: s.meta,
    } satisfies LibraryPhoto;
  });
}

export function activeTransport(device: DeviceState): 'usb' | 'wifi' | null {
  if (device.usb) return 'usb';
  if (device.wifi) return 'wifi';
  return null;
}

export function isConnected(device: DeviceState): boolean {
  return activeTransport(device) !== null;
}

export function importedSampleIds(library: LibraryItem[]): Set<string> {
  const ids = new Set<string>();
  for (const item of library) {
    if (item.kind === 'photo' && item.sampleId) ids.add(item.sampleId);
  }
  return ids;
}

export interface AddEditInput {
  sourceRef: SourceRef;
  edit: EditSnapshot;
  previewBlob: Blob;
  width: number;
  height: number;
  fileName: string;
  title: string;
  meta?: PhotoMeta;
  motionBlob?: Blob;
  motionMeta?: Omit<MotionClipMeta, 'blobKey'>;
}

interface InstallImportedLutInput {
  name: string;
  lutText: string;
  sourceName?: string;
}

interface SaveCustomRecipeInput {
  name: string;
  lutText: string;
  coverSample: string;
  grain: number;
  vignette: number;
  intensity: number;
  baseLabel: string;
  texture?: LookTextureParams;
}

export interface AddCaptureInput {
  blob: Blob;
  width: number;
  height: number;
  meta: PhotoMeta;
  title: string;
  fileName: string;
  motionBlob?: Blob;
  motionMeta?: Omit<MotionClipMeta, 'blobKey'>;
}

export interface ImportLocalFilesResult {
  added: number;
  errors: string[];
  warnings: string[];
  ids: string[];
}

interface AppState {
  device: DeviceState;
  library: LibraryItem[];
  installedLuts: Record<string, InstalledLut>;
  customRecipes: CustomRecipe[];
  framePresets: FramePreset[];
  proUnlocked: boolean;
  lastRecipeId: string;
  demoSeedDone: boolean;
  hydrated: boolean;
  hydrating: boolean;
  blobUrls: Record<string, string>;

  hydrate: () => Promise<void>;
  resetDemo: () => Promise<void>;
  connectTransport: (transport: Transport, on: boolean) => void;
  selectCamera: (cameraId: string) => void;
  saveFramePreset: (name: string, config: FrameConfig) => FramePreset;
  removeFramePreset: (id: string) => void;
  importSamples: (sampleIds: string[]) => number;
  importLocalFiles: (files: File[]) => Promise<ImportLocalFilesResult>;
  addCapturePhoto: (input: AddCaptureInput) => Promise<LibraryPhoto>;
  removeLibraryItem: (id: string) => Promise<void>;
  addEditFromExport: (input: AddEditInput) => Promise<LibraryEdit>;
  ensureMotionUrl: (blobKey: string) => Promise<string | undefined>;
  installPack: (packId: string) => Promise<number>;
  installPackLut: (packId: string, lutId: string) => Promise<boolean>;
  unlockPro: () => void;
  installImportedLut: (input: InstallImportedLutInput) => Promise<InstalledLut>;
  removeInstalledLut: (id: string) => Promise<void>;
  saveCustomRecipe: (input: SaveCustomRecipeInput) => Promise<CustomRecipe>;
  removeCustomRecipe: (id: string) => Promise<void>;
  touchLastRecipe: (id: string) => void;
}

async function seedDemoEditIfNeeded(
  get: () => AppState,
  set: (partial: Partial<AppState>) => void,
): Promise<void> {
  const state = get();
  if (state.demoSeedDone) return;
  if (state.library.some((i) => i.id === 'edit-demo-sol200')) {
    set({ demoSeedDone: true });
    return;
  }
  const recipe = RECIPE_BY_ID['sol-200'] ?? FEATURED_RECIPE;
  const sample = SAMPLE_BY_ID['s02'];
  const previewKey = 'preview:edit-demo-sol200';
  let blob = await idbGet<Blob>(previewKey);
  if (!blob) {
    blob = await renderPhotoToBlob({
      src: sampleUrl(sample.file),
      look: recipe.look,
      intensity: recipe.look.intensity ?? 0.92,
      grain: recipe.look.grain ?? 0.3,
      vignette: recipe.look.vignette ?? 0.22,
      seed: 'demo:sol-200:s02',
      texture: recipe.look.texture,
      maxWidth: 1100,
      quality: 0.82,
    });
    await idbPut(previewKey, blob);
  }
  const previewUrl = URL.createObjectURL(blob);
  const snapshot: EditSnapshot = {
    label: recipe.name,
    recipeId: recipe.id,
    look: { ...recipe.look },
    grain: recipe.look.grain ?? 0.3,
    vignette: recipe.look.vignette ?? 0.22,
    intensity: recipe.look.intensity ?? 0.92,
    texture: recipe.look.texture ? { ...recipe.look.texture } : undefined,
    seed: 'demo:sol-200:s02',
    adjustments: { ...DEFAULT_ADJUSTMENTS },
  };
  const item: LibraryEdit = {
    id: 'edit-demo-sol200',
    kind: 'edit',
    sourceRef: { kind: 'sample', sampleId: 's02' },
    edit: snapshot,
    previewKey,
    fileName: 'DSC06718_Atelier67_金阳.jpg',
    title: '逆光里 · 金阳',
    addedAt: Date.now(),
    exportedAt: Date.now(),
    width: sample.width,
    height: sample.height,
    meta: sample.meta,
  };
  set({
    library: [item, ...get().library],
    blobUrls: { ...get().blobUrls, [previewKey]: previewUrl },
    demoSeedDone: true,
    lastRecipeId: recipe.id,
  });
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      device: INITIAL_DEVICE,
      library: initialLibrary(),
      installedLuts: {},
      customRecipes: [],
      framePresets: [],
      proUnlocked: false,
      lastRecipeId: FEATURED_RECIPE.id,
      demoSeedDone: false,
      hydrated: false,
      hydrating: false,
      blobUrls: {},

      hydrate: async () => {
        if (get().hydrating || get().hydrated) return;
        set({ hydrating: true });
        const urls: Record<string, string> = {};
        for (const item of get().library) {
          const keys: string[] = [];
          if (item.kind === 'edit') {
            if (item.previewKey) keys.push(item.previewKey);
          } else {
            if (item.blobKey) keys.push(item.blobKey);
            if (item.previewKey) keys.push(item.previewKey);
          }
          for (const key of keys) {
            if (urls[key]) continue;
            try {
              const blob = await idbGet<Blob>(key);
              if (blob) urls[key] = URL.createObjectURL(blob);
            } catch {
              /* ignore individual missing blobs */
            }
          }
        }
        set({ blobUrls: urls });
        try {
          await seedDemoEditIfNeeded(get, set);
        } catch (e) {
          console.warn('[Atelier 67] demo seed skipped:', e);
        }
        set({ hydrated: true, hydrating: false });
      },

      resetDemo: async () => {
        motionGlobalEpoch += 1;
        motionPendingLoads.clear();
        const liveUrls = new Set(Object.values(get().blobUrls));
        for (const url of liveUrls) {
          try {
            URL.revokeObjectURL(url);
          } catch {
            /* noop */
          }
        }
        set({ blobUrls: {} });
        try {
          await idbClear();
        } catch {
          /* noop */
        }
        try {
          localStorage.removeItem(APP_STORAGE_KEY);
        } catch {
          /* noop */
        }
        window.location.reload();
      },

      connectTransport: (transport, on) => {
        const device = get().device;
        if (transport === 'wifi') set({ device: { ...device, wifi: on } });
        if (transport === 'ble') set({ device: { ...device, ble: on } });
        if (transport === 'usb') set({ device: { ...device, usb: on } });
      },

      selectCamera: (cameraId) => {
        const camera = SONY_CAMERA_BY_ID[cameraId];
        if (!camera) return;
        const prev = get().device;
        set({ device: deviceFromCamera(camera, { wifi: prev.wifi, ble: prev.ble, usb: prev.usb }) });
      },

      saveFramePreset: (name, config) => {
        const preset: FramePreset = {
          id: `frame-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          name: name.trim() || '我的边框',
          createdAt: Date.now(),
          config: { ...config, metaFields: { ...config.metaFields } },
        };
        set({ framePresets: [preset, ...get().framePresets].slice(0, 24) });
        return preset;
      },

      removeFramePreset: (id) => set({ framePresets: get().framePresets.filter((p) => p.id !== id) }),

      importSamples: (sampleIds) => {
        const existing = importedSampleIds(get().library);
        const now = Date.now();
        const added: LibraryPhoto[] = [];
        let seq = 0;
        for (const id of sampleIds) {
          if (existing.has(id)) continue;
          const s = SAMPLE_BY_ID[id];
          if (!s) continue;
          added.push({
            id: `lib-${id}-${now}-${seq}`,
            kind: 'photo',
            source: 'camera',
            sampleId: id,
            fileName: s.fileName,
            title: s.title,
            addedAt: now - seq,
            width: s.width,
            height: s.height,
            meta: s.meta,
          });
          seq++;
        }
        if (added.length) set({ library: [...added, ...get().library] });
        return added.length;
      },

      importLocalFiles: async (files) => {
        const errors: string[] = [];
        const warnings: string[] = [];
        const ids: string[] = [];
        let added = 0;
        const state = get();
        let library = [...state.library];
        const blobUrls = { ...state.blobUrls };
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          try {
            const info = await inspectLocalFile(file);
            const id = `local-${Date.now()}-${i}`;
            const photoKey = `photo:${id}`;
            const previewKey = `preview:${id}`;
            await idbPut(photoKey, file);
            await idbPut(previewKey, info.previewBlob);
            // Reuse the object URL created during inspection for the original.
            blobUrls[photoKey] = info.src;
            blobUrls[previewKey] = URL.createObjectURL(info.previewBlob);
            let motion: MotionClipMeta | undefined;
            if (info.motionBlob && info.motionMeta) {
              const motionKey = `motion:${id}`;
              try {
                await idbPut(motionKey, info.motionBlob);
                motion = {
                  ...info.motionMeta,
                  blobKey: motionKey,
                  mime: info.motionMeta.mime || info.motionBlob.type || 'video/mp4',
                };
              } catch {
                try {
                  await idbDel(motionKey);
                } catch {
                  /* noop */
                }
                warnings.push('动态视频保存失败，已保留静帧');
              }
            }
            if (info.warning) warnings.push(info.warning);
            const item: LibraryPhoto = {
              id,
              kind: 'photo',
              source: 'local',
              blobKey: photoKey,
              previewKey,
              fileName: info.fileName,
              title: info.title,
              addedAt: Date.now() - i,
              width: info.width,
              height: info.height,
              meta: info.meta,
              ...(motion ? { motion } : {}),
            };
            library = [item, ...library];
            ids.push(id);
            added++;
          } catch (e) {
            errors.push(e instanceof Error ? e.message : `导入 ${file.name} 失败`);
          }
        }
        if (added > 0) set({ library, blobUrls });
        return { added, errors, warnings, ids };
      },

      addCapturePhoto: async (input) => {
        assertMotionPair(input.motionBlob, input.motionMeta);
        const id = `capture-${Date.now()}-${Math.floor(Math.random() * 999)}`;
        const photoKey = `photo:${id}`;
        const previewKey = `preview:${id}`;
        await idbPut(photoKey, input.blob);
        await idbPut(previewKey, input.blob);
        const url = URL.createObjectURL(input.blob);
        const motion =
          input.motionBlob && input.motionMeta
            ? await saveMotionClip(id, input.motionBlob, input.motionMeta)
            : undefined;
        const item: LibraryPhoto = {
          id,
          kind: 'photo',
          source: 'capture',
          blobKey: photoKey,
          previewKey,
          fileName: input.fileName,
          title: input.title,
          addedAt: Date.now(),
          width: input.width,
          height: input.height,
          meta: input.meta,
          ...(motion ? { motion } : {}),
        };
        set({
          library: [item, ...get().library],
          blobUrls: { ...get().blobUrls, [photoKey]: url, [previewKey]: url },
        });
        return item;
      },

      removeLibraryItem: async (id) => {
        const state = get();
        const target = state.library.find((i) => i.id === id);
        if (!target) return;
        const toRemove = new Set<string>([id]);
        const queue: string[] = [id];
        while (queue.length > 0) {
          const current = queue.shift()!;
          for (const it of state.library) {
            if (
              it.kind === 'edit' &&
              it.sourceRef.kind === 'library' &&
              it.sourceRef.itemId === current &&
              !toRemove.has(it.id)
            ) {
              toRemove.add(it.id);
              queue.push(it.id);
            }
          }
        }
        const removed = state.library.filter((it) => toRemove.has(it.id));
        const surviving = state.library.filter((it) => !toRemove.has(it.id));
        const survivingMotionKeys = new Set<string>();
        for (const it of surviving) {
          if (it.motion?.blobKey) survivingMotionKeys.add(it.motion.blobKey);
        }
        const keysToDelete = new Set<string>();
        const motionKeysToDelete = new Set<string>();
        for (const it of removed) {
          if (it.kind === 'edit') {
            if (it.previewKey) keysToDelete.add(it.previewKey);
          } else {
            if (it.blobKey) keysToDelete.add(it.blobKey);
            if (it.previewKey) keysToDelete.add(it.previewKey);
          }
          if (it.motion?.blobKey && !survivingMotionKeys.has(it.motion.blobKey)) {
            keysToDelete.add(it.motion.blobKey);
            motionKeysToDelete.add(it.motion.blobKey);
          }
        }
        for (const key of motionKeysToDelete) invalidateMotionKey(key);
        // Unpublish first: any in-flight lazy load checks the current library
        // after its await and will abort instead of recreating a URL.
        set({ library: surviving });
        for (const key of keysToDelete) {
          try {
            await idbDel(key);
          } catch {
            /* noop */
          }
        }
        const currentUrls = get().blobUrls;
        const nextUrls = { ...currentUrls };
        const revokedCandidates = new Set<string>();
        for (const key of keysToDelete) {
          const url = nextUrls[key];
          if (url) {
            revokedCandidates.add(url);
            delete nextUrls[key];
          }
        }
        const remainingUrls = new Set(Object.values(nextUrls));
        for (const url of revokedCandidates) {
          if (remainingUrls.has(url)) continue;
          try {
            URL.revokeObjectURL(url);
          } catch {
            /* noop */
          }
        }
        set({ blobUrls: nextUrls });
      },

      addEditFromExport: async (input) => {
        assertMotionPair(input.motionBlob, input.motionMeta);
        const id = `edit-${Date.now()}-${Math.floor(Math.random() * 999)}`;
        const previewKey = `preview:${id}`;
        await idbPut(previewKey, input.previewBlob);
        const previewUrl = URL.createObjectURL(input.previewBlob);
        const motion =
          input.motionBlob && input.motionMeta
            ? await saveMotionClip(id, input.motionBlob, input.motionMeta)
            : undefined;
        const now = Date.now();
        const item: LibraryEdit = {
          id,
          kind: 'edit',
          sourceRef: input.sourceRef,
          edit: input.edit,
          previewKey,
          fileName: input.fileName,
          title: input.title,
          addedAt: now,
          exportedAt: now,
          width: input.width,
          height: input.height,
          meta: input.meta,
          ...(motion ? { motion } : {}),
        };
        set({
          library: [item, ...get().library],
          blobUrls: { ...get().blobUrls, [previewKey]: previewUrl },
        });
        return item;
      },

      ensureMotionUrl: (blobKey) => {
        if (!blobKey) return Promise.resolve(undefined);
        const existing = get().blobUrls[blobKey];
        if (existing) return Promise.resolve(existing);
        const pending = motionPendingLoads.get(blobKey);
        if (pending) return pending;
        const globalEpoch = motionGlobalEpoch;
        const keyEpoch = motionKeyEpochs.get(blobKey) ?? 0;
        let task!: Promise<string | undefined>;
        task = (async () => {
          try {
            const blob = await idbGet<Blob>(blobKey);
            if (!blob) return undefined;
            const stale = () =>
              globalEpoch !== motionGlobalEpoch ||
              (motionKeyEpochs.get(blobKey) ?? 0) !== keyEpoch ||
              !motionKeyReferenced(get().library, blobKey);
            if (stale()) return undefined;
            const already = get().blobUrls[blobKey];
            if (already) return already;
            const url = URL.createObjectURL(blob);
            if (stale()) {
              try {
                URL.revokeObjectURL(url);
              } catch {
                /* noop */
              }
              return undefined;
            }
            set((state) => ({ blobUrls: { ...state.blobUrls, [blobKey]: url } }));
            return url;
          } catch {
            return undefined;
          } finally {
            if (motionPendingLoads.get(blobKey) === task) {
              motionPendingLoads.delete(blobKey);
            }
          }
        })();
        motionPendingLoads.set(blobKey, task);
        return task;
      },

      installPack: async (packId) => {
        const pack = LUT_PACK_BY_ID[packId];
        if (!pack) throw new Error('未找到该 LUT 包');
        if (pack.price === 'pro' && !get().proUnlocked) throw new Error('请先解锁 Pro 体验包');
        let count = 0;
        const installed = { ...get().installedLuts };
        let order = Date.now();
        for (const lut of pack.luts) {
          if (installed[lut.id]) continue;
          await ensurePackLut(lut.id, lut.look, lut.name);
          installed[lut.id] = {
            id: lut.id,
            packId: pack.id,
            name: lut.name,
            en: lut.en,
            description: lut.description,
            coverSample: lut.coverSample,
            look: { ...lut.look },
            source: 'pack',
            installedAt: order++,
            size: 33,
          };
          count++;
        }
        set({ installedLuts: installed });
        return count;
      },

      installPackLut: async (packId, lutId) => {
        const pack = LUT_PACK_BY_ID[packId];
        if (!pack) throw new Error('未找到该 LUT 包');
        if (pack.price === 'pro' && !get().proUnlocked) throw new Error('请先解锁 Pro 体验包');
        const lut = pack.luts.find((l) => l.id === lutId);
        if (!lut) throw new Error('未找到该 LUT');
        if (get().installedLuts[lutId]) return false;
        await ensurePackLut(lut.id, lut.look, lut.name);
        const installed = {
          ...get().installedLuts,
          [lut.id]: {
            id: lut.id,
            packId: pack.id,
            name: lut.name,
            en: lut.en,
            description: lut.description,
            coverSample: lut.coverSample,
            look: { ...lut.look },
            source: 'pack' as const,
            installedAt: Date.now(),
            size: 33,
          },
        };
        set({ installedLuts: installed });
        return true;
      },

      unlockPro: () => set({ proUnlocked: true }),

      installImportedLut: async ({ name, lutText, sourceName }) => {
        const parsed = parseCube(lutText);
        const id = `imported-${Date.now()}`;
        await putLutText(id, lutText);
        const item: InstalledLut = {
          id,
          name: name.trim() || '我的 LUT',
          en: 'Imported LUT',
          description: sourceName ? `从 ${sourceName} 导入` : '用户导入的 3D LUT',
          coverSample: 's01',
          source: 'import',
          installedAt: Date.now(),
          size: parsed.size,
          sourceName,
        };
        set({ installedLuts: { ...get().installedLuts, [id]: item } });
        return item;
      },

      removeInstalledLut: async (id) => {
        const installed = { ...get().installedLuts };
        if (!installed[id]) return;
        delete installed[id];
        await deleteLutData(id);
        set({ installedLuts: installed });
      },

      saveCustomRecipe: async (input) => {
        const id = `custom-${Date.now()}`;
        await putLutText(id, input.lutText);
        const recipe: CustomRecipe = {
          id,
          name: input.name.trim() || '我的配方',
          createdAt: Date.now(),
          coverSample: input.coverSample,
          lutId: id,
          grain: input.grain,
          vignette: input.vignette,
          intensity: input.intensity,
          baseLabel: input.baseLabel,
          ...(input.texture ? { texture: { ...input.texture } } : {}),
        };
        set({ customRecipes: [recipe, ...get().customRecipes] });
        return recipe;
      },

      removeCustomRecipe: async (id) => {
        const recipe = get().customRecipes.find((r) => r.id === id);
        if (!recipe) return;
        await deleteLutData(recipe.lutId);
        set({ customRecipes: get().customRecipes.filter((r) => r.id !== id) });
      },

      touchLastRecipe: (id) => set({ lastRecipeId: id }),
    }),
    {
      name: APP_STORAGE_KEY,
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        device: state.device,
        library: state.library,
        installedLuts: state.installedLuts,
        customRecipes: state.customRecipes,
        framePresets: state.framePresets,
        proUnlocked: state.proUnlocked,
        lastRecipeId: state.lastRecipeId,
        demoSeedDone: state.demoSeedDone,
      }),
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<AppState> & { device?: Partial<DeviceState> & { firmware?: string } };
        if (version < 2) {
          const oldDevice = (p.device ?? {}) as Partial<DeviceState> & { firmware?: string };
          const camera =
            SONY_CAMERA_BY_ID[oldDevice.cameraId ?? ''] ??
            findCameraByModel(oldDevice.model) ??
            SONY_CAMERA_BY_ID[DEFAULT_CAMERA_ID];
          const migrated = deviceFromCamera(camera, {
            wifi: oldDevice.wifi,
            ble: oldDevice.ble,
            usb: oldDevice.usb,
          });
          p.device = { ...migrated, battery: oldDevice.battery ?? migrated.battery };
          p.framePresets = p.framePresets ?? [];
        }
        return p as AppState;
      },
      onRehydrateStorage: () => (state) => {
        // ensure new fields exist if an older snapshot lacked them
        if (!state) return;
        const patch: Partial<AppState> = {};
        if (!state.blobUrls) patch.blobUrls = {};
        if (!Array.isArray(state.framePresets)) patch.framePresets = [];
        if (!state.device?.cameraId) {
          const cam = SONY_CAMERA_BY_ID[DEFAULT_CAMERA_ID];
          patch.device = deviceFromCamera(cam, { wifi: state.device?.wifi, ble: state.device?.ble, usb: state.device?.usb });
        }
        if (Object.keys(patch).length) useAppStore.setState(patch);
      },
    },
  ),
);

export { cubeFromState, getLutText, LUT_DEF_BY_ID };
