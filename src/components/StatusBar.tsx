import { useEffect, useState } from 'react';

/** Faux status bar shown only inside the desktop phone frame. */
export function StatusBar({ dark = false }: { dark?: boolean }) {
  const [time, setTime] = useState(() => formatTime());
  useEffect(() => {
    const t = setInterval(() => setTime(formatTime()), 20000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className={`statusbar ${dark ? 'is-dark' : ''}`} aria-hidden="true">
      <span className="statusbar-time">{time}</span>
      <span className="statusbar-icons">
        <svg width="17" height="12" viewBox="0 0 17 12" fill="currentColor">
          <rect x="0" y="7.5" width="3" height="4.5" rx="1" />
          <rect x="4.6" y="5.4" width="3" height="6.6" rx="1" />
          <rect x="9.2" y="3" width="3" height="9" rx="1" />
          <rect x="13.8" y="0.4" width="3" height="11.6" rx="1" />
        </svg>
        <svg width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <path d="M1.2 4.2C3.2 2.2 5.5 1.2 8 1.2s4.8 1 6.8 3" />
          <path d="M3.6 6.6c1.3-1.2 2.8-1.8 4.4-1.8s3.1.6 4.4 1.8" />
          <circle cx="8" cy="10" r="1.1" fill="currentColor" stroke="none" />
        </svg>
        <svg width="25" height="12" viewBox="0 0 25 12" fill="none">
          <rect x="0.7" y="0.7" width="20" height="10.6" rx="3.2" stroke="currentColor" strokeOpacity="0.48" />
          <rect x="2.5" y="2.5" width="14" height="7" rx="1.8" fill="currentColor" />
          <path d="M22.6 4v4c1.1-.3 1.6-1 1.6-2s-.5-1.7-1.6-2Z" fill="currentColor" fillOpacity="0.55" />
        </svg>
      </span>
    </div>
  );
}

function formatTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
