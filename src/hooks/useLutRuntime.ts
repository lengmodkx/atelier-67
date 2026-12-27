import { useEffect, useState } from 'react';
import { resolveLutRuntime, type LutRuntime } from '../data/lutRuntime';
import { useAppStore } from '../store/useAppStore';

export function useLutRuntime(lutId?: string | null): { runtime: LutRuntime | null; loading: boolean } {
  const installed = useAppStore((s) => s.installedLuts);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const [runtime, setRuntime] = useState<LutRuntime | null>(null);
  const [loading, setLoading] = useState(Boolean(lutId));

  useEffect(() => {
    if (!lutId) {
      setRuntime(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    resolveLutRuntime(lutId, installed, customRecipes)
      .then((r) => {
        if (!cancelled) {
          setRuntime(r);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRuntime(null);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [lutId, installed, customRecipes]);

  return { runtime, loading };
}
