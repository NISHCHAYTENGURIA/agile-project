'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { ToastVariant, useToastStore } from '@/lib/toast-store';

const VARIANT_STYLES: Record<ToastVariant, string> = {
  info: 'border-slate-200 bg-white text-slate-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  error: 'border-rose-200 bg-rose-50 text-rose-900',
};

const VARIANT_ICONS: Record<ToastVariant, React.ReactNode> = {
  info: <Info className="h-4 w-4 text-indigo-600 shrink-0" />,
  success: <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />,
  warning: <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />,
  error: <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />,
};

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  const dismissToast = useToastStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 bottom-4 z-[60] flex max-w-sm flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 shadow-lg ${VARIANT_STYLES[toast.variant]}`}
        >
          <div className="mt-0.5">{VARIANT_ICONS[toast.variant]}</div>
          <div className="flex-1 text-xs">
            <p className="font-semibold">{toast.title}</p>
            {toast.description && <p className="mt-0.5 opacity-90">{toast.description}</p>}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="rounded p-0.5 opacity-60 hover:opacity-100"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
