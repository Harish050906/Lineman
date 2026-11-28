import React from 'react';
import { X, Keyboard } from 'lucide-react';

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  const shortcuts = [
    { key: 'Space', desc: 'Start or pause the hands-free voice orb (when not typing in a text field)' },
    { key: 'Enter', desc: 'Confirm current fault draft (Sari)' },
    { key: 'Esc', desc: 'Cancel active draft / close open modal or drawer' },
    { key: 'R', desc: 'Repeat Tamil-English voice read-back' },
    { key: '/', desc: 'Focus Dispatch Console search bar' },
    { key: '?', desc: 'Toggle this keyboard shortcuts dialog' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
    >
      <div className="w-full max-w-md rounded-lg border border-slate-300 bg-white text-slate-900 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-[#1D4ED8]" />
            <h2 id="shortcuts-title" className="font-serif text-base font-semibold">
              Keyboard shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="divide-y divide-slate-100 px-5 py-2">
          {shortcuts.map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <span className="text-slate-700">{s.desc}</span>
              <kbd className="shrink-0 rounded border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
