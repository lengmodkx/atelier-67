import { useEffect, useMemo, useRef, useState } from 'react';
import type { ColorParams, LookTextureParams } from '../engine/color';
import type { Lut3D } from '../engine/cube';
import { getCachedLookPreview, getLookPreviewUrl } from '../engine/lookPreview';

export interface UseLookPreviewOptions {
  key: string;
  src?: string;
  look?: ColorParams;
  baseLut?: Lut3D | null;
  intensity: number;
  grain: number;
  vignette: number;
  seed?: string;
  texture?: LookTextureParams;
  maxWidth: number;
  enabled?: boolean;
}

export interface LookPreviewState {
  url?: string;
  loading: boolean;
  error?: string;
}

/** React hook around the shared look render queue + cache. */
export function useLookPreview(opts: UseLookPreviewOptions): LookPreviewState {
  const { key, src, look, baseLut, intensity, grain, vignette, seed, texture, maxWidth, enabled = true } = opts;
  const stableTexture = useMemo(() => (texture ? JSON.stringify(texture) : ''), [texture]);
  const resolvedKey = stableTexture ? `${key}#texture=${stableTexture}` : key;
  const [state, setState] = useState<LookPreviewState>(() => {
    if (!enabled || !src) return { loading: false };
    const cached = getCachedLookPreview(resolvedKey);
    return cached ? { loading: true } : { loading: true };
  });
  const keyRef = useRef(resolvedKey);
  keyRef.current = resolvedKey;

  const stableLook = useMemo(() => (look ? JSON.stringify(look) : ''), [look]);
  const stableLutSize = baseLut ? `${baseLut.size}:${baseLut.data.length}` : '';

  useEffect(() => {
    if (!enabled || !src) {
      setState({ loading: false });
      return;
    }
    let cancelled = false;
    setState((prev) => (prev.url && prev.url !== undefined ? { ...prev, loading: true } : { loading: true }));
    const cached = getCachedLookPreview(resolvedKey);
    if (cached) {
      cached
        .then((url) => {
          if (!cancelled) setState({ url, loading: false });
        })
        .catch((e) => {
          if (!cancelled) setState({ loading: false, error: e instanceof Error ? e.message : '预览生成失败' });
        });
      return () => {
        cancelled = true;
      };
    }
    getLookPreviewUrl({
      key: resolvedKey,
      src,
      look,
      baseLut,
      intensity,
      grain,
      vignette,
      seed,
      texture,
      maxWidth,
    })
      .then((url) => {
        if (!cancelled) setState({ url, loading: false });
      })
      .catch((e) => {
        if (!cancelled) setState({ loading: false, error: e instanceof Error ? e.message : '预览生成失败' });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedKey, src, enabled, stableLook, stableLutSize, intensity, grain, vignette, seed, stableTexture, maxWidth]);

  return state;
}
