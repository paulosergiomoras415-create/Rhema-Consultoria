import {AlertCircle, CheckCircle2, Info, X} from 'lucide-react';
import type {ToastMessage} from '../types';

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

const TONE_CLASSES = {
  success: 'border-emerald-200 bg-white text-emerald-900',
  error: 'border-rose-200 bg-white text-rose-900',
  info: 'border-sky-200 bg-white text-sky-900',
} as const;

export function Toast({toast, onDismiss}: ToastProps) {
  if (!toast) return null;

  const Icon =
    toast.tone === 'success'
      ? CheckCircle2
      : toast.tone === 'error'
        ? AlertCircle
        : Info;

  const iconClass =
    toast.tone === 'success'
      ? 'text-emerald-600'
      : toast.tone === 'error'
        ? 'text-rose-600'
        : 'text-sky-600';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`no-print fixed right-4 bottom-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border px-4 py-3 shadow-lg ${TONE_CLASSES[toast.tone]}`}
    >
      <Icon className={`h-5 w-5 shrink-0 ${iconClass}`} aria-hidden="true" />
      <p className="text-sm font-medium">{toast.text}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Fechar aviso"
        className="ml-1 shrink-0 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
