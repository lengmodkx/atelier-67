/**
 * Map Sony model codes (EXIF Model / ILCE / ZV / DSC / ILME) to the public
 * marketing names used across Atelier 67. Factual product names only; Atelier 67
 * is not affiliated with Sony and never uses Sony logos as its own brand.
 */
const CODE_TO_NAME: Record<string, string> = {
  'ILCE-1M2': 'α1 II',
  'ILCE-1': 'α1',
  'ILCE-9M3': 'α9 III',
  'ILCE-9M2': 'α9 II',
  'ILCE-7RM5': 'α7R V',
  'ILCE-7RM4': 'α7R IV',
  'ILCE-7RM3': 'α7R III',
  'ILCE-7SM3': 'α7S III',
  'ILCE-7M4': 'α7 IV',
  'ILCE-7M3': 'α7 III',
  'ILCE-7CM2': 'α7C II',
  'ILCE-7CR': 'α7CR',
  'ILCE-7C': 'α7C',
  'ILCE-6700': 'α6700',
  'ILCE-6600': 'α6600',
  'ILCE-6400': 'α6400',
  'ILCE-6100': 'α6100',
  'ILME-FX3': 'FX3',
  'ILME-FX30': 'FX30',
  'ILME-FX6': 'FX6',
  'ZV-E10M2': 'ZV-E10 II',
  'ZV-E10': 'ZV-E10',
  'ZV-E1': 'ZV-E1',
  'ZV-1M2': 'ZV-1 II',
  'ZV-1': 'ZV-1',
  'DSC-RX100M7': 'RX100 VII',
  'DSC-RX10M4': 'RX10 IV',
  'DSC-RX1RM2': 'RX1R II',
  'DSC-RX1RM3': 'RX1R III',
};

export function friendlyCameraName(raw: string | undefined | null): string {
  if (!raw) return '';
  const text = String(raw).trim();
  if (!text) return '';
  const upper = text.toUpperCase();
  // Longest codes first so ZV-E10M2 wins over ZV-E10, ILCE-7RM5 over ILCE-7.
  const codes = Object.keys(CODE_TO_NAME).sort((a, b) => b.length - a.length);
  for (const code of codes) {
    if (upper.includes(code)) {
      const label = CODE_TO_NAME[code];
      return text.toUpperCase().startsWith('SONY') ? text.replace(/^sony\s*/i, 'Sony ').replace(/ILCE-[\w-]+|ILME-[\w-]+|ZV-[\w-]+|DSC-[\w-]+/i, label) : `Sony ${label}`;
    }
  }
  if (/^sony\b/i.test(text)) return text;
  if (/^[αa]\d/i.test(text)) return `Sony ${text}`;
  return text;
}
