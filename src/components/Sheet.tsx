import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface SheetProps {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  dark?: boolean;
  className?: string;
  headerExtra?: ReactNode;
}

export function Sheet({ title, subtitle, onClose, children, footer, dark = false, className = '', headerExtra }: SheetProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<Element | null>(null);

  useEffect(() => {
    previousFocus.current = document.activeElement;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    const t = setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 80);
    return () => {
      window.removeEventListener('keydown', onKey);
      clearTimeout(t);
      if (previousFocus.current instanceof HTMLElement) {
        previousFocus.current.focus({ preventScroll: true });
      }
    };
  }, [onClose]);

  return (
    <div className="sheet-layer">
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <section
        className={`sheet ${dark ? 'dark' : ''} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="sheet-handle" aria-hidden="true" />
        <header className="sheet-head">
          <div style={{ minWidth: 0 }}>
            <h2 id={titleId}>{title}</h2>
            {subtitle ? <div className="sheet-sub">{subtitle}</div> : null}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {headerExtra}
            <button ref={closeRef} type="button" className="sheet-close" onClick={onClose} aria-label="关闭">
              <X size={17} strokeWidth={1.8} />
            </button>
          </div>
        </header>
        <div className="sheet-body hide-scrollbar">{children}</div>
        {footer ? <div className="sheet-footer">{footer}</div> : null}
      </section>
    </div>
  );
}
