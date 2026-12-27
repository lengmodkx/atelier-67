import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import { useUiStore } from '../store/useUiStore';

export function ToastStack() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);
  if (!toasts.length) return null;
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`toast ${t.tone}`}
          onClick={() => dismiss(t.id)}
          title="点击关闭"
        >
          {t.tone === 'success' ? (
            <CircleCheck size={16} strokeWidth={2} aria-hidden="true" />
          ) : t.tone === 'error' ? (
            <CircleAlert size={16} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Info size={16} strokeWidth={2} aria-hidden="true" />
          )}
          <span>{t.message}</span>
        </button>
      ))}
    </div>
  );
}
