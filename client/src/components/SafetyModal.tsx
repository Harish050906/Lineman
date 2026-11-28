import React from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { SAFETY_NOTICE_MESSAGE, SAFETY_NOTICE_TAMIL } from '@linekural/shared';

interface SafetyModalProps {
  open: boolean;
  rawTranscript: string;
  matchedKeyword: string;
  matchType: 'exact' | 'fuzzy';
  onClose: () => void;
}

export function SafetyModal({
  open,
  rawTranscript,
  matchedKeyword,
  matchType,
  onClose,
}: SafetyModalProps) {
  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="safety-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
    >
      <div className="w-full max-w-lg rounded-lg border-2 border-red-600 bg-white text-slate-900 shadow-lg">
        <div className="flex items-start justify-between gap-3 border-b border-red-200 bg-red-600 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-6 w-6 shrink-0" />
            <div>
              <h2 id="safety-modal-title" className="font-serif text-lg font-semibold">
                PTW / Isolation Safety Block
              </h2>
              <p className="text-xs text-red-100">Session aborted — incident logged to Safety Events</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close safety notice"
            className="rounded p-1 text-red-100 hover:bg-red-700 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-sm font-semibold leading-relaxed text-red-900">{SAFETY_NOTICE_MESSAGE}</p>
          <p className="font-tamil text-xs leading-relaxed text-slate-700">{SAFETY_NOTICE_TAMIL}</p>

          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs">
            <div className="flex items-center justify-between text-red-800">
              <span className="font-semibold">
                Matched keyword: <span className="font-mono">{matchedKeyword}</span>
              </span>
              <span className="rounded border border-red-300 bg-white px-1.5 py-0.5 font-mono text-[11px]">
                {matchType === 'fuzzy' ? 'Fail-safe (<50% conf)' : 'Exact guard'}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-slate-700">“{rawTranscript}”</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] w-full rounded-md bg-red-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-800"
          >
            Acknowledge safety notice & return to Idle
          </button>
        </div>
      </div>
    </div>
  );
}
