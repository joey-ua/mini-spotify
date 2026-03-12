import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ToastContext = createContext(null);

export const useToast = () => useContext(ToastContext);

const TOAST_LIFE_MS = 3200;

const mapSeverity = (severity) => {
  switch (severity) {
    case 'error':
      return 'error';
    case 'success':
      return 'success';
    case 'warn':
    case 'warning':
      return 'warning';
    case 'info':
    default:
      return 'info';
  }
};

const styleBySeverity = {
  error: 'border-red-500/70 bg-red-500/10 text-red-300',
  warning: 'border-amber-400/70 bg-amber-400/10 text-amber-200',
  info: 'border-cyan-400/70 bg-cyan-400/10 text-cyan-200',
  success: 'border-emerald-400/70 bg-emerald-400/10 text-emerald-200',
};

const titleBySeverity = {
  error: 'Error',
  warning: 'Warning',
  info: 'Info',
  success: 'Success',
};

const ToastViewport = ({ toasts, onDismiss }) => (
  <div className="pointer-events-none fixed top-3 left-1/2 z-100 flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4 sm:px-0">
    {toasts.map((toast) => (
      <article
        key={toast.id}
        role="status"
        className={`pointer-events-auto border px-3 py-2 shadow-lg backdrop-blur ${styleBySeverity[toast.severity]}`}
      >
        <div className="flex items-start gap-2">
          <div className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-current" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{toast.summary || titleBySeverity[toast.severity]}</p>
            <p className="mt-1 text-xs text-zinc-200/90">{toast.detail}</p>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="ml-1 shrink-0 text-zinc-300 hover:text-white"
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      </article>
    ))}
  </div>
);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timeoutRef = useRef(new Map());

  useEffect(() => {
    return () => {
      timeoutRef.current.forEach((timer) => clearTimeout(timer));
      timeoutRef.current.clear();
    };
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));

    const timer = timeoutRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timeoutRef.current.delete(id);
    }
  }, []);

  const showToast = useCallback(
    (severity, summary, detail) => {
      const normalized = mapSeverity(severity);
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const toast = {
        id,
        severity: normalized,
        summary,
        detail,
      };

      setToasts((current) => [...current, toast]);

      const timer = setTimeout(() => {
        dismissToast(id);
      }, TOAST_LIFE_MS);
      timeoutRef.current.set(id, timer);
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={showToast}>
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      {children}
    </ToastContext.Provider>
  );
};
