import type { CameraLook, Recipe } from '../types';

export const CREATIVE_LOOKS: Record<
  CameraLook['creativeLook'],
  { name: string; en: string; desc: string }
> = {
  ST: { name: '标准', en: 'Standard', desc: '通用标准，适合大多数场景' },
  PT: { name: '人像', en: 'Portrait', desc: '柔和肤色，适合人像' },
  NT: { name: '中性', en: 'Neutral', desc: '降低饱和与锐度，适合后期' },
  VV: { name: '鲜明', en: 'Vivid', desc: '高饱和与高对比，适合风景花卉' },
  VV2: { name: '鲜明 2', en: 'Vivid 2', desc: '明亮鲜艳，清晰度更丰富' },
  FL: { name: '胶片', en: 'Film', desc: '沉稳色调与锐利对比，适合天空与绿意' },
  IN: { name: '即刻', en: 'Instant', desc: '低对比低饱和的哑光质感' },
  SH: { name: '柔高调', en: 'Soft Highkey', desc: '明亮、通透、柔和' },
  BW: { name: '黑白', en: 'Black & White', desc: '黑白单色' },
  SE: { name: '棕褐', en: 'Sepia', desc: '棕褐单色' },
};

export function signedText(v: number, zeroLabel = '0'): string {
  if (v === 0) return zeroLabel;
  return v > 0 ? `+${v}` : `${v}`;
}

export function cameraLookSummary(recipe: Recipe): string {
  const c = recipe.cameraLook;
  const look = CREATIVE_LOOKS[c.creativeLook];
  return [
    `Atelier 67 · ${recipe.name}（${recipe.en}）Sony 机内 Creative Look 参考`,
    `Creative Look: ${c.creativeLook} ${look.name} / ${look.en}`,
    `对比度 ${signedText(c.contrast)} · 高光 ${signedText(c.highlights)} · 阴影 ${signedText(c.shadows)} · 褪色 ${c.fade > 0 ? '+' : ''}${c.fade}`,
    `饱和度 ${signedText(c.saturation)} · 锐度 ${c.sharpness} · 锐度范围 ${c.sharpnessRange} · 清晰度 ${c.clarity}`,
    '路径：MENU → 曝光/颜色 → 颜色/色调 → Creative Look → 选择基础 Look 后逐项微调（支持机型可存入 Custom Look 1–6）',
    '注：机内参数为近似参考，非精确映射；Creative Look 仅部分机型支持，菜单与项数因机型 / 固件而异。',
  ].join('\n');
}
