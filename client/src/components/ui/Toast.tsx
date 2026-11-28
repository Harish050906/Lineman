import React from 'react';
import { X, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="no-print fixed bottom-16 right-4 z-50 flex w-full max-w-sm flex-col gap-2 sm:bottom-4"
    >
      {toasts.map((t) => {
        const icon =
          t.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : t.tone === 'danger' || t.tone === 'warning' ? (
            <AlertTriangle
              className={cn('h-4 w-4 shrink-0', t.tone === 'danger' ? 'text-red-600' : 'text-amber-600')}
            />
          ) : (
            <Info className="h-4 w-4 text-blue-700 shrink-0" />
          );

        const borderTone =
          t.tone === 'danger'
            ? 'border-l-4 border-l-red-600'
            : t.tone === 'warning'
            ? 'border-l-4 border-l-amber-600'
            : t.tone === 'success'
            ? 'border-l-4 border-l-emerald-600'
            : 'border-l-4 border-l-[#1D4ED8]';

        return (
          <div
            key={t.id}
            className={cn(
              'flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 text-slate-900 shadow-sm',
              borderTone
            )}
          >
            {icon}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-snug">{t.title}</p>
              {t.description && <p className="mt-0.5 text-xs text-slate-600">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
