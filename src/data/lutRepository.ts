import { buildLookLut, composeLut, type Adjustments, type ColorParams } from '../engine/color';
import { parseCube, resampleLut, serializeCube, type Lut3D } from '../engine/cube';
import { idbDel, idbGet, idbPut } from '../store/idb';

const lutCache = new Map<string, Lut3D>();

export function lutStorageKey(lutId: string): string {
  return `lut:${lutId}`;
}

export async function putLutText(lutId: string, text: string): Promise<void> {
  await idbPut(lutStorageKey(lutId), text);
  lutCache.delete(lutId);
}

export async function getLutText(lutId: string): Promise<string | undefined> {
  return idbGet<string>(lutStorageKey(lutId));
}

export async function deleteLutData(lutId: string): Promise<void> {
  lutCache.delete(lutId);
  await idbDel(lutStorageKey(lutId));
}

/** Load a 3D LUT from IndexedDB by id (33³ normalised). */
export async function loadStoredLut(lutId: string): Promise<Lut3D | undefined> {
  const cached = lutCache.get(lutId);
  if (cached) return cached;
  const text = await getLutText(lutId);
  if (!text) return undefined;
  try {
    const parsed = resampleLut(parseCube(text), 33);
    lutCache.set(lutId, parsed);
    return parsed;
  } catch {
    return undefined;
  }
}

export function cacheLut(lutId: string, lut: Lut3D): void {
  lutCache.set(lutId, lut);
}

export function clearLutCache(): void {
  lutCache.clear();
}

/** Build a `.cube` from a look definition. */
export function cubeFromLook(look: ColorParams, title: string): { text: string; lut: Lut3D } {
  const lut = buildLookLut(look, 33);
  return { text: serializeCube(lut, title), lut };
}

/** Build a `.cube` from a base look or LUT plus colour adjustments (no grain/vignette). */
export function cubeFromState(input: {
  look?: ColorParams;
  baseLut?: Lut3D | null;
  adjustments?: Adjustments | null;
  title: string;
}): { text: string; lut: Lut3D } {
  let base: Lut3D;
  if (input.baseLut) base = resampleLut(input.baseLut, 33);
  else base = buildLookLut(input.look ?? {}, 33);
  const finalLut = input.adjustments ? composeLut(base, input.adjustments, 33) : base;
  return { text: serializeCube(finalLut, input.title), lut: finalLut };
}

/** Ensure a pack LUT exists in IndexedDB (generate from its look definition on first download). */
export async function ensurePackLut(lutId: string, look: ColorParams, title: string): Promise<{ text: string; lut: Lut3D }> {
  const existing = await getLutText(lutId);
  if (existing) {
    try {
      const lut = resampleLut(parseCube(existing), 33);
      lutCache.set(lutId, lut);
      return { text: existing, lut };
    } catch {
      /* regenerate below */
    }
  }
  const generated = cubeFromLook(look, title);
  await putLutText(lutId, generated.text);
  lutCache.set(lutId, generated.lut);
  return generated;
}

/** Get a LUT by id, falling back to generating it from `look` when available. */
export async function resolveLut(lutId: string, look?: ColorParams, title?: string): Promise<Lut3D | undefined> {
  const stored = await loadStoredLut(lutId);
  if (stored) return stored;
  if (look) {
    const generated = cubeFromLook(look, title ?? lutId);
    lutCache.set(lutId, generated.lut);
    return generated.lut;
  }
  return undefined;
}
