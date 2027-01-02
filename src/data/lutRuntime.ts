import type { ColorParams, LookTextureParams } from '../engine/color';
import type { Lut3D } from '../engine/cube';
import { LUT_DEF_BY_ID } from './lutPacks';
import { ensurePackLut, getLutText, resolveLut } from './lutRepository';
import type { CustomRecipe, InstalledLut } from '../types';

export interface LutRuntime {
  lutId: string;
  label: string;
  en?: string;
  description?: string;
  coverSample: string;
  /** generated LUT packs can render from their look definition */
  look?: ColorParams;
  /** imported & custom recipes render from stored `.cube` data */
  baseLut?: Lut3D | null;
  grain: number;
  vignette: number;
  intensity: number;
  /** Spatial texture (custom recipe snapshot or look texture). */
  texture?: LookTextureParams;
  customRecipeId?: string;
  source: 'pack' | 'import' | 'custom';
}

/**
 * Resolve everything the UI needs to preview or apply a LUT id.
 * Pack LUTs render from their original look; imported/custom LUTs load `.cube` from IndexedDB.
 */
export async function resolveLutRuntime(
  lutId: string,
  installed: Record<string, InstalledLut>,
  customRecipes: CustomRecipe[],
): Promise<LutRuntime | null> {
  const custom = customRecipes.find((c) => c.lutId === lutId || c.id === lutId);
  if (custom) {
    const baseLut = await resolveLut(custom.lutId);
    if (!baseLut) return null;
    return {
      lutId: custom.lutId,
      label: custom.name,
      en: 'My Recipe',
      description: `从「${custom.baseLabel}」保存的自定义配方`,
      coverSample: custom.coverSample,
      baseLut,
      grain: custom.grain,
      vignette: custom.vignette,
      intensity: custom.intensity,
      texture: custom.texture,
      customRecipeId: custom.id,
      source: 'custom',
    };
  }
  const inst = installed[lutId];
  if (inst) {
    if (inst.source === 'pack' || inst.look) {
      const look = inst.look ?? LUT_DEF_BY_ID[lutId]?.look;
      if (look) {
        return {
          lutId,
          label: inst.name,
          en: inst.en,
          description: inst.description,
          coverSample: inst.coverSample,
          look,
          grain: look.grain ?? 0,
          vignette: look.vignette ?? 0,
          intensity: look.intensity ?? 1,
          texture: look.texture,
          source: inst.source,
        };
      }
    }
    const baseLut = await resolveLut(lutId);
    if (!baseLut) return null;
    return {
      lutId,
      label: inst.name,
      en: inst.en,
      description: inst.description,
      coverSample: inst.coverSample,
      baseLut,
      grain: 0,
      vignette: 0,
      intensity: 1,
      source: inst.source,
    };
  }
  const def = LUT_DEF_BY_ID[lutId];
  if (def) {
    return {
      lutId: def.id,
      label: def.name,
      en: def.en,
      description: def.description,
      coverSample: def.coverSample,
      look: def.look,
      grain: def.look.grain ?? 0,
      vignette: def.look.vignette ?? 0,
      intensity: def.look.intensity ?? 1,
      texture: def.look.texture,
      source: 'pack',
    };
  }
  // Unknown id: maybe an installed custom recipe LUT that was stored directly.
  const baseLut = await resolveLut(lutId);
  if (!baseLut) return null;
  return {
    lutId,
    label: '我的 LUT',
    coverSample: 's01',
    baseLut,
    grain: 0,
    vignette: 0,
    intensity: 1,
    source: 'import',
  };
}

/** Return `.cube` text for a LUT (generating and persisting pack LUTs on demand). */
export async function getCubeTextForLut(
  lutId: string,
  installed: Record<string, InstalledLut>,
  customRecipes: CustomRecipe[],
): Promise<string | null> {
  const custom = customRecipes.find((c) => c.lutId === lutId || c.id === lutId);
  if (custom) return (await getLutText(custom.lutId)) ?? null;
  const inst = installed[lutId];
  const def = LUT_DEF_BY_ID[lutId];
  const look = inst?.look ?? def?.look;
  if (look) {
    const title = inst?.name ?? def?.name ?? lutId;
    return (await ensurePackLut(lutId, look, title)).text;
  }
  return (await getLutText(lutId)) ?? null;
}

/** ASCII-safe, ≤63-character `.cube` filename for Sony SD-card user LUTs (single-byte limit). */
export function makeCubeFileName(id: string, label?: string): string {
  let slug = id.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (!slug) slug = 'look';
  let name = `A67_${slug}`;
  if (name.length > 59) name = name.slice(0, 59);
  return `${name}.cube`;
}

export function prettyLutLabel(lutId: string, installed: Record<string, InstalledLut>, customRecipes: CustomRecipe[]): string {
  if (customRecipes.some((c) => c.lutId === lutId || c.id === lutId)) {
    return customRecipes.find((c) => c.lutId === lutId || c.id === lutId)?.name ?? '我的配方';
  }
  return installed[lutId]?.name ?? LUT_DEF_BY_ID[lutId]?.name ?? 'LUT';
}
