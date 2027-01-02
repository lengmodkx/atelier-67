import { useEffect, useRef, useState } from 'react';

export const SPIRIT_LEVEL_ALIGN_TOLERANCE = 1.5;
export const SPIRIT_LEVEL_TIMEOUT_MS = 5000;

function normalizeRoll(value: number): number {
  const wrapped = (((value + 180) % 360) + 360) % 360 - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

/**
 * Pure screen-relative roll calculation. Returns null when the device lies
 * flat (or inputs are not finite), otherwise roll in degrees in [-180, 180).
 */
export function computeSpiritLevelRoll(
  beta: number,
  gamma: number,
  screenAngleDeg: number,
): number | null {
  if (
    typeof beta !== 'number' ||
    typeof gamma !== 'number' ||
    !Number.isFinite(beta) ||
    !Number.isFinite(gamma)
  ) {
    return null;
  }
  const angle = typeof screenAngleDeg === 'number' && Number.isFinite(screenAngleDeg)
    ? screenAngleDeg
    : 0;
  const b = (beta * Math.PI) / 180;
  const g = (gamma * Math.PI) / 180;
  const gx = -Math.cos(b) * Math.sin(g);
  const gy = Math.sin(b);
  if (Math.hypot(gx, gy) < 0.25) return null;
  const theta = (angle * Math.PI) / 180;
  const screenX = gx * Math.cos(theta) - gy * Math.sin(theta);
  const screenY = gx * Math.sin(theta) + gy * Math.cos(theta);
  if (Math.hypot(screenX, screenY) < 0.25) return null;
  return normalizeRoll((Math.atan2(screenX, screenY) * 180) / Math.PI);
}

export function readScreenOrientationAngle(): number {
  try {
    if (typeof window === 'undefined') return 0;
    const orientation = (window.screen as Screen & { orientation?: { angle?: unknown } })?.orientation;
    const raw = orientation?.angle ?? (window as unknown as { orientation?: unknown }).orientation ?? 0;
    return typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
  } catch {
    return 0;
  }
}

/**
 * Call synchronously inside the user's enable-level toggle gesture (iOS).
 * Never called on mount/effect. Any denial/error stays silent.
 */
export function requestSpiritLevelPermission(): void {
  try {
    const ctor = (globalThis as unknown as { DeviceOrientationEvent?: { requestPermission?: unknown } })
      .DeviceOrientationEvent;
    if (ctor && typeof ctor.requestPermission === 'function') {
      const result = (ctor.requestPermission as () => unknown)();
      if (result && typeof (result as Promise<unknown>).then === 'function') {
        (result as Promise<unknown>).then(
          () => undefined,
          () => undefined,
        );
      }
    }
  } catch {
    /* permission request is best-effort and must never break the UI */
  }
}

export interface SpiritLevelState {
  visible: boolean;
  roll: number;
  aligned: boolean;
  requestPermission: typeof requestSpiritLevelPermission;
}

interface OrientationSample {
  beta: number;
  gamma: number;
  source: 'absolute' | 'relative';
}

export function useSpiritLevel(active: boolean): SpiritLevelState {
  const [state, setState] = useState<{ visible: boolean; roll: number }>({
    visible: false,
    roll: 0,
  });
  const preferAbsoluteRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const latestRef = useRef<OrientationSample | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    if (!active) {
      preferAbsoluteRef.current = false;
      latestRef.current = null;
      setState((prev) => (prev.visible ? { visible: false, roll: prev.roll } : prev));
      return;
    }
    if (typeof window === 'undefined') return;

    let cancelled = false;
    preferAbsoluteRef.current = false;
    latestRef.current = null;
    setState({ visible: false, roll: 0 });

    const clearHideTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const hide = () => {
      clearHideTimer();
      if (!cancelled) {
        setState((prev) => (prev.visible ? { visible: false, roll: prev.roll } : prev));
      }
    };

    const scheduleHideTimer = () => {
      clearHideTimer();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (cancelled) return;
        setState((prev) => (prev.visible ? { visible: false, roll: prev.roll } : prev));
      }, SPIRIT_LEVEL_TIMEOUT_MS);
    };

    const processSample = () => {
      rafRef.current = null;
      if (cancelled || !activeRef.current) return;
      const sample = latestRef.current;
      latestRef.current = null;
      if (!sample) return;
      const roll = computeSpiritLevelRoll(sample.beta, sample.gamma, readScreenOrientationAngle());
      scheduleHideTimer();
      if (roll === null) {
        setState((prev) => (prev.visible ? { visible: false, roll: prev.roll } : prev));
        return;
      }
      setState({ visible: true, roll });
    };

    const onOrientation = (event: Event) => {
      if (cancelled || !activeRef.current) return;
      const data = event as Event & { beta?: unknown; gamma?: unknown };
      if (typeof data.beta !== 'number' || !Number.isFinite(data.beta)) return;
      if (typeof data.gamma !== 'number' || !Number.isFinite(data.gamma)) return;
      const source: 'absolute' | 'relative' = event.type === 'deviceorientationabsolute' ? 'absolute' : 'relative';
      if (source === 'absolute') {
        preferAbsoluteRef.current = true;
      } else if (preferAbsoluteRef.current) {
        return;
      }
      latestRef.current = { beta: data.beta, gamma: data.gamma, source };
      if (rafRef.current === null) {
        if (typeof window.requestAnimationFrame === 'function') {
          rafRef.current = window.requestAnimationFrame(processSample);
        } else {
          processSample();
        }
      }
    };

    window.addEventListener('deviceorientationabsolute', onOrientation);
    window.addEventListener('deviceorientation', onOrientation);

    return () => {
      cancelled = true;
      clearHideTimer();
      if (rafRef.current !== null) {
        try {
          window.cancelAnimationFrame(rafRef.current);
        } catch {
          /* noop */
        }
        rafRef.current = null;
      }
      window.removeEventListener('deviceorientationabsolute', onOrientation);
      window.removeEventListener('deviceorientation', onOrientation);
      latestRef.current = null;
      preferAbsoluteRef.current = false;
      hide();
    };
  }, [active]);

  const visible = active && state.visible;
  const roll = state.roll;
  return {
    visible,
    roll,
    aligned: Math.abs(roll) <= SPIRIT_LEVEL_ALIGN_TOLERANCE,
    requestPermission: requestSpiritLevelPermission,
  };
}
