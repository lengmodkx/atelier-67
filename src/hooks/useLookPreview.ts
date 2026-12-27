import { useEffect, useMemo, useRef, useState } from 'react';
import type { ColorParams } from '../engine/color';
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
  const { key, src, look, baseLut, intensity, grain, vignette, seed, maxWidth, enabled = true } = opts;
  const [state, setState] = useState<LookPreviewState>(() => {
    if (!enabled || !src) return { loading: false };
    const cached = getCachedLookPreview(key);
    return cached ? { loading: true } : { loading: true };
  });
  const keyRef = useRef(key);
  keyRef.current = key;

  const stableLook = useMemo(() => (look ? JSON.stringify(look) : ''), [look]);
  const stableLutSize = baseLut ? `${baseLut.size}:${baseLut.data.length}` : '';

  useEffect(() => {
    if (!enabled || !src) {
      setState({ loading: false });
      return;
    }
    let cancelled = false;
    setState((prev) => (prev.url && prev.url !== undefined ? { ...prev, loading: true } : { loading: true }));
    const cached = getCachedLookPreview(key);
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
      key,
      src,
      look,
      baseLut,
      intensity,
      grain,
      vignette,
      seed,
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
  }, [key, src, enabled, stableLook, stableLutSize, intensity, grain, vignette, seed, maxWidth]);

  return state;
}
