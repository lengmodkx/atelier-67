import { Capacitor, SystemBars, SystemBarsStyle, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Media } from '@capacitor-community/media';

/** App-owned Android helper (registered in MainActivity) for window background tints. */
interface AppChromePlugin {
  setWindowBackground(options: { color: string }): Promise<void>;
}
const AppChrome = registerPlugin<AppChromePlugin>('AppChrome');

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(pointer: coarse)').matches ?? false;
}

export async function haptic(kind: 'light' | 'medium' | 'heavy' = 'light'): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const style =
      kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light;
    await Haptics.impact({ style });
  } catch {
    /* haptics are a progressive enhancement */
  }
}

export async function initNativeChrome(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await StatusBar.setStyle({ style: Style.Light });
    await SystemBars.show();
    await SystemBars.setStyle({ style: SystemBarsStyle.Light });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#F0EBE1' });
      await AppChrome.setWindowBackground({ color: '#F0EBE1' }).catch(() => undefined);
    }
  } catch {
    /* noop */
  }
  try {
    await SplashScreen.hide({ fadeOutDuration: 240 });
  } catch {
    /* noop */
  }
}

export async function setStatusBarTheme(theme: 'light' | 'dark'): Promise<void> {
  if (!isNativeApp()) return;
  try {
    // Capacitor naming: Style.Light = dark text on light backgrounds; Style.Dark = light text on dark.
    await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light });
    await SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: theme === 'dark' ? '#0B0A09' : '#F0EBE1' });
    }
  } catch {
    /* noop */
  }
}

/**
 * The editor is a full-screen darkroom. Rather than hiding the bars (which triggers
 * Android's first-run "Viewing full screen" overlay), we keep them and tint the
 * window behind the WebView dark, with light icons. On light pages the strips return
 * to the paper colour. Android 15+ ignores StatusBar.setBackgroundColor(), hence the
 * AppChrome helper; on iOS the bars overlay the WebView and only icon style is needed.
 */
export async function setEditorChrome(active: boolean): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await SystemBars.setStyle({ style: active ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
    await StatusBar.setStyle({ style: active ? Style.Dark : Style.Light });
    if (active) {
      if (Capacitor.getPlatform() === 'android') {
        await AppChrome.setWindowBackground({ color: '#0B0A09' }).catch(() => undefined);
        await StatusBar.setBackgroundColor({ color: '#0B0A09' });
      }
    } else {
      if (Capacitor.getPlatform() === 'android') {
        await AppChrome.setWindowBackground({ color: '#F0EBE1' }).catch(() => undefined);
        await StatusBar.setBackgroundColor({ color: '#F0EBE1' });
      }
    }
  } catch {
    /* noop */
  }
}

export async function onNativeBack(handler: () => boolean): Promise<() => void> {
  if (!isNativeApp()) return () => {};
  try {
    const handle = await App.addListener('backButton', () => {
      const handled = handler();
      if (!handled) {
        void App.exitApp();
      }
    });
    return () => {
      void handle.remove();
    };
  } catch {
    return () => {};
  }
}

/* ---------------- file helpers ---------------- */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(blob);
  });
}

async function blobToBase64(blob: Blob): Promise<string> {
  const dataUrl = await blobToDataUrl(blob);
  return dataUrl.slice(dataUrl.indexOf(',') + 1);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 12000);
}

export function canWebShare(blob?: Blob, filename?: string): boolean {
  try {
    if (isNativeApp() || typeof navigator === 'undefined' || !navigator.share) return false;
    if (!blob) return true;
    const file = new File([blob], filename ?? 'photo.jpg', { type: blob.type || 'image/jpeg' });
    return navigator.canShare ? navigator.canShare({ files: [file] }) : false;
  } catch {
    return false;
  }
}

export type DeliveryMode = 'album' | 'download' | 'share' | 'cancelled';

export interface DeliveryResult {
  mode: DeliveryMode;
  message: string;
}

function sanitizeDeliveryFileName(name: string): string {
  return (
    name
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 120) || 'Atelier67'
  );
}

function videoExtension(blob: Blob, fileName: string): '.mp4' | '.webm' {
  const type = (blob.type || '').toLowerCase();
  if (type.includes('webm') || type.includes('matroska')) return '.webm';
  if (
    type.includes('mp4') ||
    type.includes('avc1') ||
    type.includes('hev1') ||
    type.includes('hvc1') ||
    type.includes('av01')
  ) {
    return '.mp4';
  }
  const match = fileName.match(/\.(webm|mp4)$/i);
  return match?.[1]?.toLowerCase() === 'webm' ? '.webm' : '.mp4';
}

function motionVideoFileName(blob: Blob, fileName: string): string {
  const ext = videoExtension(blob, fileName);
  let base = sanitizeDeliveryFileName(fileName.replace(/\.[a-z0-9]+$/i, ''));
  if (!/_Live_/i.test(base)) {
    base = `${base}_Live_${Date.now()}`;
  }
  base = sanitizeDeliveryFileName(base);
  return `${base.slice(0, 120)}${ext}`;
}

async function ensureAndroidAlbumIdentifier(): Promise<string | undefined> {
  let albumIdentifier: string | undefined;
  try {
    const { albums } = await Media.getAlbums();
    albumIdentifier = albums.find((a) => a.name === 'Atelier 67')?.identifier;
  } catch {
    albumIdentifier = undefined;
  }
  // Only create the album when it does not exist yet. Calling createAlbum on
  // every save rejects with "Album already exists" (caught, but noisy) and
  // Capacitor logs every native rejection to console.error.
  if (!albumIdentifier) {
    try {
      await Media.createAlbum({ name: 'Atelier 67' });
    } catch {
      /* album may have been created concurrently */
    }
    try {
      const { albums } = await Media.getAlbums();
      albumIdentifier = albums.find((a) => a.name === 'Atelier 67')?.identifier;
    } catch {
      albumIdentifier = undefined;
    }
  }
  return albumIdentifier;
}

async function shareNativeBlob(blob: Blob, filename: string, title?: string): Promise<void> {
  const base64 = await blobToBase64(blob);
  const written = await Filesystem.writeFile({
    path: `exports/${filename}`,
    data: base64,
    directory: Directory.Cache,
    recursive: true,
  });
  await Share.share({
    title: title ?? filename,
    text: title ?? 'Atelier 67',
    files: [written.uri],
    dialogTitle: '分享作品',
  });
}

/** Save an exported JPEG to the phone's photo album (native) or download it (web). */
export async function saveImageToDevice(blob: Blob, filename: string, title?: string): Promise<DeliveryResult> {
  if (!isNativeApp()) {
    downloadBlob(blob, filename);
    return { mode: 'download', message: '已导出到下载文件夹' };
  }
  try {
    const dataUrl = await blobToDataUrl(blob);
    const platform = Capacitor.getPlatform();
    if (platform === 'android') {
      const albumIdentifier = await ensureAndroidAlbumIdentifier();
      await Media.savePhoto({
        path: dataUrl,
        albumIdentifier,
        fileName: filename.replace(/\.[a-z0-9]+$/i, ''),
      });
    } else {
      // iOS: add-only permission is requested automatically when no album is specified.
      await Media.savePhoto({ path: dataUrl });
    }
    return { mode: 'album', message: '已保存到相册 · Atelier 67' };
  } catch (err) {
    // Fall back to the system share sheet, which also lets the user save the image.
    try {
      await shareNativeBlob(blob, filename, title);
      return { mode: 'share', message: '已打开系统分享面板' };
    } catch {
      throw new Error(err instanceof Error ? err.message : '无法保存到相册，请检查相册权限');
    }
  }
}

/**
 * Save a short video separately from its still. On Android it writes a unique
 * cache file, reuses/creates the app album, calls Media.saveVideo, and falls
 * back to the system share sheet. The temp cache file is always removed.
 */
export async function saveVideoToDevice(
  blob: Blob,
  fileName: string,
  title?: string,
): Promise<DeliveryResult> {
  const finalName = motionVideoFileName(blob, fileName);
  if (!isNativeApp()) {
    downloadBlob(blob, finalName);
    return { mode: 'download', message: '已下载动态视频' };
  }

  const platform = Capacitor.getPlatform();
  if (platform !== 'android') {
    try {
      const dataUrl = await blobToDataUrl(blob);
      await Media.saveVideo({ path: dataUrl });
      return { mode: 'album', message: '已保存到相册 · Atelier 67' };
    } catch (err) {
      try {
        await shareNativeBlob(blob, finalName, title);
        return { mode: 'share', message: '已打开系统分享面板' };
      } catch {
        throw new Error(err instanceof Error ? err.message : '无法保存动态视频，请检查相册权限');
      }
    }
  }

  const dataUrl = await blobToDataUrl(blob);
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const unique = `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
  const cachePath = `exports/${unique}_${finalName}`;
  try {
    const written = await Filesystem.writeFile({
      path: cachePath,
      data: base64,
      directory: Directory.Cache,
      recursive: true,
    });
    try {
      const albumIdentifier = await ensureAndroidAlbumIdentifier();
      await Media.saveVideo({
        path: written.uri,
        albumIdentifier,
        fileName: finalName.replace(/\.[a-z0-9]+$/i, ''),
      });
      return { mode: 'album', message: '已保存到相册 · Atelier 67' };
    } catch (err) {
      try {
        await Share.share({
          title: title ?? finalName,
          files: [written.uri],
          dialogTitle: '分享动态视频',
        });
        return { mode: 'share', message: '已打开系统分享面板' };
      } catch {
        throw new Error(err instanceof Error ? err.message : '无法保存动态视频，请检查相册权限');
      }
    }
  } finally {
    try {
      await Filesystem.deleteFile({ path: cachePath, directory: Directory.Cache });
    } catch {
      /* temp cache file is best-effort */
    }
  }
}

/** Open the system share sheet for a file (native) or Web Share (mobile web) / download (desktop). */
export async function shareBlobFile(blob: Blob, filename: string, title?: string): Promise<DeliveryResult> {
  if (isNativeApp()) {
    try {
      await shareNativeBlob(blob, filename, title);
      return { mode: 'share', message: '已打开系统分享面板' };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e ?? '');
      if (/cancel/i.test(msg)) {
        return { mode: 'cancelled', message: '已取消分享' };
      }
      throw new Error('无法打开分享面板');
    }
  }
  if (canWebShare(blob, filename)) {
    try {
      const file = new File([blob], filename, { type: blob.type || 'image/jpeg' });
      await navigator.share({ files: [file], title: title ?? filename });
      return { mode: 'share', message: '已分享' };
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        return { mode: 'cancelled', message: '已取消分享' };
      }
      // fall through to download
    }
  }
  downloadBlob(blob, filename);
  return { mode: 'download', message: '已导出到下载文件夹' };
}

/** Save or share a text file such as `.cube`, `.zip` or a recipe card. */
export async function saveFileToDevice(
  data: string | Blob,
  filename: string,
  mime = 'application/octet-stream',
  title?: string,
): Promise<DeliveryResult> {
  const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data;
  if (!isNativeApp()) {
    downloadBlob(blob, filename);
    return { mode: 'download', message: `已下载 ${filename}` };
  }
  try {
    await shareNativeBlob(blob, filename, title ?? filename);
    return { mode: 'share', message: '已打开分享面板，可存储到「文件」' };
  } catch {
    throw new Error('无法保存文件');
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Fetch an image (same-origin sample, data URL or object URL) as a Blob. */
export async function fetchBlob(src: string): Promise<Blob> {
  const res = await fetch(src);
  if (!res.ok) throw new Error('无法读取图片文件');
  return res.blob();
}
