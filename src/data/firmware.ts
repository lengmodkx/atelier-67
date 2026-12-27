import type { FirmwareRelease } from '../types';

/**
 * Verified against Sony support pages (accessed 2026-12-27):
 * - ILCE-6700 Ver. 2.00, published 2025-06-10, BODYDATA.DAT ~1,024 MB.
 * - Battery must be above 51% (fully charged NP-FZ100 recommended).
 * - Ver. 1.03 published 2024-04-09.
 */
export const FIRMWARE_RELEASES: FirmwareRelease[] = [
  {
    version: '2.00',
    date: '2025-06-10',
    title: '更稳的连接，更顺的传输',
    summary:
      'a6700 迄今最完整的一次系统更新：传输时继续拍摄、断点续传、Wi-Fi 信号显示与 WPA3 支持，同时提升用户 LUT 画质。',
    highlights: [
      '传输照片 / 视频到手机时，可以继续拍摄',
      '传输中断后可断点续传，并只发送新增内容',
      'Wi-Fi 开启时显示信号强度；支持更安全的 WPA2 / WPA3',
      '使用用户 LUT 时画质提升；单个文件夹可记录 9,999 张',
      '有最新固件时显示通知；配套 Creators\' App 2.9.0 及以上版本',
    ],
    important: [
      '固件包约 1.0 GB（BODYDATA.DAT），建议使用 USB-C 或稳定 Wi-Fi 下载',
      '2.00 的传输新特性需 Creators\' App 2.9.0 及以上版本；App 内固件升级为后续新增能力',
      '升级完成后相机将自动重启，首次启动可能稍慢',
    ],
  },
  {
    version: '1.03',
    date: '2024-04-09',
    title: '稳定性与视频记录修复',
    summary: '修复部分拍摄条件下视频未记录、多人脸识别时相机可能重启等问题，并改善扩展 ISO 曝光稳定性。',
    highlights: [
      '修复某些拍摄条件下视频可能无法记录的问题',
      '修复同时识别多张人脸时相机可能重启的问题',
      '改善视频拍摄时扩展 ISO 的曝光稳定性与整机操作稳定性',
    ],
  },
  {
    version: '1.02',
    date: '2023-10-19',
    title: '视频元数据与 JPEG 播放修复',
    summary: '修复部分视频元数据（快门、光圈、ISO）未记录，以及部分 JPEG 无法放大播放的问题。',
    highlights: ['修复部分视频元数据未记录的问题', '修复部分 JPEG 文件无法放大与播放的问题'],
  },
];

export const LATEST_FIRMWARE = FIRMWARE_RELEASES[0];
/** Demo camera starts one version behind so the upgrade flow can be experienced end to end. */
export const DEMO_START_FIRMWARE = '1.03';

export const FIRMWARE_SAFETY = {
  minBattery: 51,
  packageMB: 1024,
  officialGuideUrl: 'https://service.sony.com.cn/download/firm/00003046.html',
  creatorsAppGuideUrl: 'https://service.sony.com.cn/eclassroom/00000298.html',
  productSupportUrl: 'https://www.sony.com/electronics/support/e-mount-body-ilce-6000-series/ilce-6700/software/00298441',
};

export function compareFirmware(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}
