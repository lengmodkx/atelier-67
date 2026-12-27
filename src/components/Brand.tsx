import type { CSSProperties } from 'react';

export function BrandWordmark({
  size = 'md',
  onDark = false,
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  onDark?: boolean;
  className?: string;
}) {
  return (
    <span className={`brand-word brand-word-${size} ${onDark ? 'on-dark' : ''} ${className}`}>
      Atelier <em>67</em>
    </span>
  );
}

export function BrandSeal({
  size = 44,
  className = '',
  style,
  variant = 'solid',
}: {
  size?: number;
  className?: string;
  style?: CSSProperties;
  variant?: 'solid' | 'outline';
}) {
  return (
    <span
      className={`brand-seal brand-seal-${variant} ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.42, ...style }}
      aria-hidden="true"
    >
      <span className="brand-seal-inner">67</span>
    </span>
  );
}

export function BrandSplashMark({ size = 92 }: { size?: number }) {
  return (
    <div className="brand-splash-mark" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 120 120" width={size} height={size} fill="none">
        <rect x="2" y="2" width="116" height="116" rx="34" fill="#171512" />
        <circle cx="93" cy="27" r="9" fill="#E24A2A" />
        <text
          x="58"
          y="82"
          textAnchor="middle"
          fontFamily="'Instrument Serif', Georgia, serif"
          fontSize="62"
          fill="#F7F2E8"
          fontStyle="italic"
        >
          67
        </text>
        <path d="M22 96H98" stroke="#F7F2E8" strokeOpacity="0.24" strokeWidth="1" />
      </svg>
    </div>
  );
}
