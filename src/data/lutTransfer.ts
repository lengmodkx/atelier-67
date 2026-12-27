import { cubeFromLook } from './lutRepository';
import { getCubeTextForLut, makeCubeFileName } from './lutRuntime';
import { buildSdCardZip } from './sdPack';
import { saveFileToDevice, type DeliveryResult } from '../native/bridge';
import type { CustomRecipe, InstalledLut, Recipe } from '../types';

export async function downloadRecipeCube(recipe: Recipe): Promise<DeliveryResult> {
  const { text } = cubeFromLook(recipe.look, `${recipe.en} — Atelier 67`);
  const fileName = makeCubeFileName(recipe.id);
  return saveFileToDevice(text, fileName, 'text/plain', `${recipe.name} · .cube`);
}

export async function downloadLutCube(
  lutId: string,
  installed: Record<string, InstalledLut>,
  customRecipes: CustomRecipe[],
  label?: string,
): Promise<DeliveryResult> {
  const text = await getCubeTextForLut(lutId, installed, customRecipes);
  if (!text) throw new Error('找不到该 LUT 的数据，请重新下载');
  const fileName = makeCubeFileName(lutId);
  return saveFileToDevice(text, fileName, 'text/plain', `${label ?? lutId} · .cube`);
}

export async function downloadSdPack(
  lutIds: string[],
  installed: Record<string, InstalledLut>,
  customRecipes: CustomRecipe[],
  labelFor: (id: string) => string,
): Promise<{ result: DeliveryResult; count: number }> {
  const entries: Array<{ fileName: string; label: string; text: string }> = [];
  const used = new Set<string>();
  for (const id of lutIds) {
    const text = await getCubeTextForLut(id, installed, customRecipes);
    if (!text) continue;
    let fileName = makeCubeFileName(id);
    let seq = 2;
    while (used.has(fileName)) {
      fileName = makeCubeFileName(`${id}-${seq++}`);
    }
    used.add(fileName);
    entries.push({ fileName, label: labelFor(id), text });
  }
  if (!entries.length) throw new Error('暂无可导出的 LUT');
  const blob = buildSdCardZip(entries);
  const result = await saveFileToDevice(blob, 'Atelier67_SD_LUT.zip', 'application/zip', 'Atelier 67 · SD 卡 LUT 包');
  return { result, count: entries.length };
}
