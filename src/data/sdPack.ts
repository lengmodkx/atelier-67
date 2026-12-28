import { strToU8, zipSync } from 'fflate';

export interface SdLutEntry {
  fileName: string;
  label: string;
  text: string;
}

/**
 * Package LUTs with the exact folder layout Sony's user-LUT cameras expect:
 *   /Private/Sony/PRO/LUT/*.cube
 * Unzip the archive at the root of the SD card.
 */
export function buildSdCardZip(entries: SdLutEntry[]): Blob {
  const files: Record<string, Uint8Array> = {};
  const lines = [
    '\uFEFFAtelier 67 · Sony 相机 SD 卡 LUT 导入包',
    '====================================',
    '',
    '1. 将本压缩包解压到 SD 卡的根目录（解压后应得到 Private/Sony/PRO/LUT 文件夹）。',
    '2. 确认每个 .cube 文件位于：SD 卡 /Private/Sony/PRO/LUT/。',
    '3. 将 SD 卡插入支持用户 LUT 的 Sony 相机（User1–User16 槽位因机型而异）。',
    '4. 相机菜单：MENU → 曝光/颜色 → 颜色/色调 → 管理用户 LUT → 导入/编辑。',
    '5. 选择 User1–User16 槽位 → 选择存储卡 → 选择对应 .cube 文件 → 确定。',
    '6. 视频 Log 拍摄时：MENU → 曝光/颜色 → 颜色/色调 → 选择 LUT；',
    '   监看用「显示 LUT」，若要烧录进视频请使用 PPLUT1–PPLUT4。',
    '',
    '重要说明：',
    '· 机内用户 LUT 仅适用于支持该功能的 Sony 相机的 S-Log3 视频（17 或 33 点 .cube，单字节文件名 ≤63 字符，含 .cube）。',
    '· 照片不支持机内 LUT；照片风格请在 Atelier 67 内套用创意外观后导出。不同机型菜单与槽位不同，以相机实际菜单为准。',
    '· 文件名已按相机要求改为 ASCII 短名；下方为对应关系：',
    '',
    ...entries.map((e) => `  ${e.fileName}  ←  ${e.label}`),
    '',
    '· 本包由 Atelier 67 生成；LUT 为演示内容，导出的 .cube 可自由用于个人调色。',
    '· 请先备份 SD 卡内原有数据。更多步骤见 app 内「把 LUT 装进相机」指南。',
    '',
  ];
  for (const entry of entries) {
    files[`Private/Sony/PRO/LUT/${entry.fileName}`] = strToU8(entry.text);
  }
  files['Atelier67_LUT_README.txt'] = strToU8(lines.join('\r\n'));
  const zipped = zipSync(files, { level: 6 });
  return new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' });
}
