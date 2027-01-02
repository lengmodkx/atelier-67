import { useEffect, useRef, useState } from 'react';
import type { ColorParams, LookTextureParams } from '../engine/color';
import type { Lut3D } from '../engine/cube';
import { useLookPreview } from '../hooks/useLookPreview';

interface LookImageProps {
  src: string;
  alt: string;
  cacheKey: string;
  look?: ColorParams;
  baseLut?: Lut3D | null;
  intensity: number;
  grain: number;
  vignette: number;
  seed?: string;
  texture?: LookTextureParams;
  maxWidth?: number;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
  /** optional object-position for cover crops */
  objectPosition?: string;
}

/**
 * Renders a photo with a film look applied on-device. Shows a paper shimmer
 * while the first render is queued, and fades in when ready.
 */
export function LookImage({
  src,
  alt,
  cacheKey,
  look,
  baseLut,
  intensity,
  grain,
  vignette,
  seed,
  texture,
  maxWidth = 760,
  className = '',
  imgClassName = '',
  eager = false,
  objectPosition,
}: LookImageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(eager);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const key = `${cacheKey}@${maxWidth}`;

  useEffect(() => {
    if (eager || inView) return;
    const el = containerRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: '420px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [eager, inView]);

  const { url, error } = useLookPreview({
    key,
    src,
    look,
    baseLut,
    intensity,
    grain,
    vignette,
    seed,
    texture,
    maxWidth,
    enabled: eager || inView,
  });

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [url, src]);

  const displaySrc = failed || error ? src : url;
  const showSkeleton = !displaySrc || (!loaded && !failed);

  return (
    <div ref={containerRef} className={`look-img ${className}`}>
      {showSkeleton ? <div className="look-skeleton img-shell" aria-hidden="true" /> : null}
      {displaySrc ? (
        <img
          src={displaySrc}
          alt={alt}
          className={`look-img-el ${loaded ? 'is-loaded' : ''} ${imgClassName}`}
          style={objectPosition ? { objectPosition } : undefined}
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (!failed && url) {
              setFailed(true);
              setLoaded(false);
            }
          }}
          decoding="async"
          draggable={false}
        />
      ) : null}
    </div>
  );
}
