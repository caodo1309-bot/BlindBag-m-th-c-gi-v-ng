import { useEffect } from 'react';

export default function ToastBanner({ toast, onDone }) {
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(onDone, toast.duration ?? 3800);
    return () => clearTimeout(t);
  }, [toast, onDone]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed bottom-24 left-1/2 z-[60] w-max max-w-[min(520px,calc(100%-32px))] -translate-x-1/2 rounded-2xl bg-slate-900 px-4 py-3 font-medium text-white shadow-card transition-opacity md:bottom-6 ${toast ? 'opacity-100' : 'opacity-0'}`}
    >
      {toast?.message}
    </div>
  );
}
