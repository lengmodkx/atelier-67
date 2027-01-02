import type { ColorParams, LookTextureParams } from './color';
import type { Lut3D } from './cube';
import { renderPhotoToBlob } from './render';

export interface LookPreviewRequest {
  key: string;
  src: string;
  look?: ColorParams;
  baseLut?: Lut3D | null;
  intensity: number;
  grain: number;
  vignette: number;
  seed?: string;
  texture?: LookTextureParams;
  maxWidth: number;
}

const cache = new Map<string, Promise<string>>();
const order: string[] = [];
let active = 0;
const queue: Array<() => void> = [];
const MAX_CONCURRENT = 3;
const MAX_CACHE = 180;

function pump(): void {
  while (active < MAX_CONCURRENT && queue.length) {
    const next = queue.shift()!;
    active++;
    next();
  }
}

function schedule<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    queue.push(() => {
      task()
        .then(resolve, reject)
        .finally(() => {
          active--;
          pump();
        });
    });
    pump();
  });
}

function trimCache(): void {
  while (cache.size > MAX_CACHE && order.length > 0) {
    const oldest = order.shift()!;
    const p = cache.get(oldest);
    cache.delete(oldest);
    if (p) {
      p.then((url) => {
        // Only revoke if this URL is still the one associated with the evicted key.
        if (![...cache.values()].includes(p)) {
          try {
            URL.revokeObjectURL(url);
          } catch {
            /* noop */
          }
        }
      }).catch(() => {});
    }
  }
}

export function getCachedLookPreview(key: string): Promise<string> | undefined {
  return cache.get(key);
}

/**
 * Render a processed preview of `src` with a look, returning a cached blob URL.
 * Calls are queued to keep mobile browsers responsive while a gallery loads.
 */
export function getLookPreviewUrl(req: LookPreviewRequest): Promise<string> {
  const existing = cache.get(req.key);
  if (existing) return existing;
  const promise = schedule(async () => {
    const blob = await renderPhotoToBlob({
      src: req.src,
      look: req.look,
      baseLut: req.baseLut,
      intensity: req.intensity,
      grain: req.grain,
      vignette: req.vignette,
      seed: req.seed,
      texture: req.texture,
      maxWidth: req.maxWidth,
      quality: 0.84,
    });
    return URL.createObjectURL(blob);
  });
  cache.set(req.key, promise);
  order.push(req.key);
  trimCache();
  promise.catch(() => {
    cache.delete(req.key);
  });
  return promise;
}

export function clearLookPreviewCache(): void {
  for (const p of cache.values()) {
    p.then((url) => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* noop */
      }
    }).catch(() => {});
  }
  cache.clear();
  order.length = 0;
}
