import React, { useState } from 'react';
import {
  Mic,
  MicOff,
  Headphones,
  Wifi,
  WifiOff,
  ShieldAlert,
  Volume2,
  Check,
  X,
  RotateCcw,
  Send,
  ChevronDown,
  ChevronUp,
  Code2,
  AlertTriangle,
  BellRing,
  Activity,
} from 'lucide-react';
import type { DiffToken, Phase, Severity } from '@linekural/shared';
import type { AsrLang } from '@/lib/asr';
import { cn } from '@/lib/utils';
import { Badge, PlannedBadge } from '@/components/ui/Badge';

export type OrbState = 'IDLE' | 'LISTENING' | 'PROCESSING' | 'SPEAKING' | 'SAFETY_BLOCK';

export interface DraftTicketView {
  ticket_id: string;
  location: string;
  equipment: string;
  phase: Phase;
  fault_type: string;
  status: string;
  confidence_score: number | null;
  raw_transcript: string;
  normalized_transcript: string;
  diffTokens: DiffToken[];
  gps: string;
  timestamp: string;
  severity?: Severity;
  severity_reason?: string;
  lockedLocation?: boolean;
}

interface LinemanTerminalProps {
  orbState: OrbState;
  onOrbTap: () => void;
  lang: AsrLang;
  onToggleLang: () => void;
  earpieceConnected: boolean;
  onToggleEarpiece: () => void;
  isOnline: boolean;
  noiseLevel: 1 | 2 | 3;
  retryAttempt: number; // 0, 1, or 2
  draft: DraftTicketView;
  asrPrompt: string;
  dispatcherReply: { shortId: string; etaMinutes?: number | null; message: string } | null;
  onDismissDispatcherReply: () => void;
  onConfirm: () => void;
  onCancel: () => void;
  onRepeat: () => void;
  onSubmitText: (text: string, simulatedConfidence?: number) => void;
  onRunScenario: (scenarioId: 1 | 2 | 3 | 4 | 5) => void;
  // Lone-worker check-in props
  checkInEnabled: boolean;
  onToggleCheckIn: () => void;
  checkInIntervalMin: 10 | 20 | 30;
  onChangeCheckInInterval: (min: 10 | 20 | 30) => void;
  checkInCountdown: number | null; // null if not currently prompting, 60..0 when waiting
  onTriggerCheckInPrompt: () => void;
  onAckCheckIn: () => void;
  onManualSos: () => void;
  onSimulateFall: () => void;
  onPpeCheck: () => void;
}

const STATE_LABELS: Record<OrbState, { en: string; ta: string }> = {
  IDLE: {
    en: 'Tap orb or press Space to start',
    ta: 'தொடங்க தட்டவும் அல்லது Space அழுத்தவும்',
  },
  LISTENING: {
    en: 'Listening — speak fault details',
    ta: 'கேட்கிறது — பழுதை சொல்லவும்',
  },
  PROCESSING: {
    en: 'Processing Tanglish & safety guard...',
    ta: 'தமிழ்-ஆங்கில பழுது விவரம் சரிபார்க்கிறது...',
  },
  SPEAKING: {
    en: 'Speaking read-back — mic paused',
    ta: 'மீள வாசிக்கிறது — மைக் நிறுத்தப்பட்டது',
  },
  SAFETY_BLOCK: {
    en: 'PTW / Isolation blocked',
    ta: 'பாதுகாப்பு தடை — PTW அனுமதியில்லை',
  },
};

export function LinemanTerminal({
  orbState,
  onOrbTap,
  lang,
  onToggleLang,
  earpieceConnected,
  onToggleEarpiece,
  isOnline,
  noiseLevel,
  retryAttempt,
  draft,
  asrPrompt,
  dispatcherReply,
  onDismissDispatcherReply,
  onConfirm,
  onCancel,
  onRepeat,
  onSubmitText,
  onRunScenario,
  checkInEnabled,
  onToggleCheckIn,
  checkInIntervalMin,
  onChangeCheckInInterval,
  checkInCountdown,
  onTriggerCheckInPrompt,
  onAckCheckIn,
  onManualSos,
  onSimulateFall,
  onPpeCheck,
}: LinemanTerminalProps) {
  const [typedText, setTypedText] = useState('');
  const [viewJson, setViewJson] = useState(false);
  const [harnessOpen, setHarnessOpen] = useState(true);
  const [ppeOpen, setPpeOpen] = useState(false);
  const [ppeChecked, setPpeChecked] = useState<Record<string, boolean>>({
    gloves: false,
    tester: false,
    helmet: false,
  });

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedText.trim()) return;
    onSubmitText(typedText.trim());
    setTypedText('');
  };

  const hasDraft = Boolean(draft.raw_transcript);
  const confidence = draft.confidence_score ?? 0;

  const tenFields: Array<{ key: string; value: string; mono?: boolean }> = [
    { key: 'ticket_id', value: draft.ticket_id || 'Unmentioned', mono: true },
    { key: 'location', value: draft.location },
    { key: 'equipment', value: draft.equipment },
    { key: 'phase', value: draft.phase },
    { key: 'fault_type', value: draft.fault_type },
    { key: 'status', value: draft.status },
    {
      key: 'confidence_score',
      value: draft.confidence_score !== null ? `${draft.confidence_score}%` : 'Unmentioned',
      mono: true,
    },
    { key: 'raw_transcript', value: draft.raw_transcript || 'Unmentioned' },
    { key: 'gps', value: draft.gps || 'Unmentioned', mono: true },
    { key: 'timestamp', value: draft.timestamp || 'Unmentioned', mono: true },
  ];

  return (
    <section
      aria-label="Lineman Hands-Free Voice Terminal"
      className="flex flex-col gap-4 bg-[#0F172A] p-4 text-slate-100 sm:p-5"
    >
      {/* Status Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#1E293B] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleEarpiece}
            className={cn(
              'inline-flex min-h-[32px] items-center gap-1.5 rounded border px-2 py-1 font-medium',
              earpieceConnected
                ? 'border-emerald-700/60 bg-emerald-950/50 text-emerald-200'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            )}
          >
            <Headphones className="h-3.5 w-3.5" />
            {earpieceConnected ? 'Earpiece: Connected' : 'Earpiece: Not connected'}
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex min-h-[32px] items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono font-medium text-blue-200 hover:border-blue-500"
            title="Switch speech recognition language"
          >
            {lang}
          </button>

          <PlannedBadge label="On-device ASR & Noise Cancellation planned for production" />
        </div>

        <div className="flex items-center gap-3">
          {/* 3-bar Noise meter */}
          <div className="flex items-end gap-0.5" title={`Ambient noise level ${noiseLevel}/3`}>
            <span className="mr-1 text-[11px] text-slate-400">Noise</span>
            {[1, 2, 3].map((bar) => (
              <span
                key={bar}
                className={cn(
                  'w-1 rounded-sm transition-colors',
                  bar === 1 ? 'h-2' : bar === 2 ? 'h-3' : 'h-4',
                  noiseLevel >= bar
                    ? noiseLevel === 3
                      ? 'bg-amber-400'
                      : 'bg-blue-400'
                    : 'bg-slate-700'
                )}
              />
            ))}
          </div>

          {/* Battery / Signal indicator */}
          <div className="flex items-center gap-1 text-[11px] text-slate-300" title="Terminal signal & battery">
            <span className="inline-block h-2.5 w-4 rounded-sm border border-slate-400 p-0.5">
              <span className="block h-full w-3/4 bg-emerald-400" />
            </span>
            <span className="font-mono">84%</span>
          </div>

          {/* Online/Offline */}
          <span
            className={cn(
              'inline-flex items-center gap-1 font-medium',
              isOnline ? 'text-emerald-300' : 'text-amber-300'
            )}
          >
            {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {isOnline ? 'Online' : 'Offline'}
          </span>
        </div>
      </div>

      {/* Dispatcher Spoken Reply Banner */}
      {dispatcherReply && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start justify-between gap-2 rounded-lg border border-blue-500/50 bg-blue-950/60 px-3.5 py-2.5 text-xs text-blue-100"
        >
          <div className="flex items-start gap-2">
            <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />
            <div>
              <p className="font-semibold text-white">
                Dispatcher acknowledged {dispatcherReply.shortId}
                {dispatcherReply.etaMinutes ? ` · ETA ${dispatcherReply.etaMinutes} min` : ''}
              </p>
              <p className="mt-0.5 text-blue-200">{dispatcherReply.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissDispatcherReply}
            aria-label="Dismiss dispatcher reply"
            className="rounded p-1 text-blue-300 hover:bg-blue-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Oversized Circular Mic Orb */}
      <div className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-[#1E293B] px-4 py-6">
        <div className="relative flex items-center justify-center">
          {orbState === 'SPEAKING' && (
            <span
              aria-hidden="true"
              className="orb-speaking-ripple absolute h-[200px] w-[200px] rounded-full border-2 border-blue-400/60"
            />
          )}
          {orbState === 'PROCESSING' && (
            <span
              aria-hidden="true"
              className="orb-processing-arc absolute h-[212px] w-[212px] rounded-full border-2 border-transparent border-t-blue-400 border-r-blue-400"
            />
          )}
          <button
            type="button"
            onClick={onOrbTap}
            aria-label={`Voice terminal orb, state ${orbState}. Tap or press Spacebar to toggle.`}
            className={cn(
              'relative flex h-[196px] w-[196px] flex-col items-center justify-center rounded-full border-4 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/60',
              orbState === 'IDLE' && 'border-slate-500 bg-[#0F172A] text-slate-200 hover:border-slate-400',
              orbState === 'LISTENING' &&
                'orb-listening-ring border-[#1D4ED8] bg-[#1D4ED8]/20 text-white',
              orbState === 'PROCESSING' && 'border-slate-600 bg-[#0F172A] text-blue-200',
              orbState === 'SPEAKING' && 'border-blue-400 bg-blue-950/60 text-blue-100',
              orbState === 'SAFETY_BLOCK' && 'border-red-600 bg-red-950/70 text-red-100'
            )}
          >
            {orbState === 'SAFETY_BLOCK' ? (
              <ShieldAlert className="h-12 w-12 text-red-400" />
            ) : orbState === 'SPEAKING' ? (
              <Volume2 className="h-12 w-12 text-blue-300" />
            ) : orbState === 'IDLE' ? (
              <MicOff className="h-12 w-12 text-slate-300" />
            ) : (
              <Mic className="h-12 w-12 text-blue-300" />
            )}
            <span className="mt-2 font-mono text-xs font-semibold tracking-wider uppercase">
              {orbState}
            </span>
            {retryAttempt > 0 && (
              <span className="mt-1 rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-medium text-amber-200">
                Attempt {retryAttempt}/2
              </span>
            )}
          </button>
        </div>

        {/* Large bilingual state text */}
        <div aria-live="polite" className="mt-4 text-center">
          <p className="text-base font-semibold text-white">{STATE_LABELS[orbState].en}</p>
          <p className="font-tamil mt-0.5 text-sm text-slate-300">{STATE_LABELS[orbState].ta}</p>
          {asrPrompt && (
            <p className="mt-2 rounded border border-blue-500/40 bg-blue-950/50 px-3 py-1.5 text-xs font-medium text-blue-200">
              “{asrPrompt}”
            </p>
          )}
        </div>
      </div>

      {/* Lone-worker Safety Check-in & SOS Bar */}
      <div className="rounded-lg border border-slate-800 bg-[#1E293B] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={checkInEnabled}
              onClick={onToggleCheckIn}
              className={cn(
                'inline-flex min-h-[36px] items-center gap-2 rounded border px-2.5 py-1 text-xs font-medium',
                checkInEnabled
                  ? 'border-emerald-600 bg-emerald-950/60 text-emerald-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              )}
            >
              <Activity className="h-3.5 w-3.5" />
              Safety check-in: {checkInEnabled ? 'ON' : 'OFF'}
            </button>

            <select
              aria-label="Safety check-in interval minutes"
              value={checkInIntervalMin}
              onChange={(e) => onChangeCheckInInterval(Number(e.target.value) as 10 | 20 | 30)}
              className="min-h-[36px] rounded border border-slate-700 bg-slate-900 px-2 text-xs text-slate-200"
            >
              <option value={10}>10 min</option>
              <option value={20}>20 min</option>
              <option value={30}>30 min</option>
            </select>

            <button
              type="button"
              onClick={onTriggerCheckInPrompt}
              className="min-h-[36px] rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:border-slate-500"
              title="Trigger check-in prompt now for testing"
            >
              Test prompt
            </button>

            <button
              type="button"
              onClick={() => {
                setPpeOpen((p) => !p);
                onPpeCheck();
              }}
              className="min-h-[36px] rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-blue-200 hover:border-blue-500"
              title="Read-only PPE safety reminder checklist (never authorizes PTW or switching)"
            >
              PPE check
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSimulateFall}
              className="min-h-[36px] rounded border border-amber-600/70 bg-amber-950/60 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-900/70"
            >
              Simulate fall
            </button>
            <button
              type="button"
              onClick={onManualSos}
              className="min-h-[36px] rounded border border-red-600 bg-red-700 px-3 py-1 text-xs font-semibold text-white hover:bg-red-800"
            >
              Manual SOS
            </button>
          </div>
        </div>

        {ppeOpen && (
          <div className="mt-2.5 rounded border border-slate-700 bg-[#0F172A] px-3 py-2 text-xs text-slate-200">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Read-only PPE reminder (does not authorize switching or PTW)</span>
              <span className="font-mono">
                {Object.values(ppeChecked).filter(Boolean).length}/3
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-3">
              {[
                ['gloves', 'Insulated gloves'],
                ['tester', 'Non-contact voltage tester'],
                ['helmet', 'Safety helmet'],
              ].map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ppeChecked[key]}
                    onChange={(e) => setPpeChecked((prev) => ({ ...prev, [key]: e.target.checked }))}
                    className="h-3.5 w-3.5 accent-[#1D4ED8]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {checkInCountdown !== null && (
          <div
            role="alert"
            className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded border border-amber-500 bg-amber-950/70 px-3 py-2 text-xs text-amber-100"
          >
            <div className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-amber-300" />
              <span>
                <strong>“Ellam okay-aa?”</strong> — Confirm within{' '}
                <span className="font-mono font-bold tabular-nums">{checkInCountdown}s</span>
              </span>
            </div>
            <button
              type="button"
              onClick={onAckCheckIn}
              className="min-h-[36px] rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Okay / Sari
            </button>
          </div>
        )}
      </div>

      {/* Live Transcript Card */}
      <div className="rounded-lg border border-slate-800 bg-[#1E293B] p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-400">Live transcript & ASR normalization</span>
          <span className="font-mono text-[11px] text-slate-400">Tanglish → Standard</span>
        </div>
        <div aria-live="polite" className="mt-2 space-y-2">
          <p className="min-h-[20px] font-mono text-xs text-slate-300">
            {draft.raw_transcript || 'Waiting for voice or text input...'}
          </p>
          {draft.normalized_transcript && (
            <div className="rounded border border-slate-700 bg-[#0F172A] px-2.5 py-2 text-xs leading-relaxed">
              {draft.diffTokens.map((tok, i) => (
                <React.Fragment key={i}>
                  <span
                    className={
                      tok.changed
                        ? 'rounded bg-blue-500/20 px-1 py-0.5 font-medium text-blue-200 underline decoration-blue-400'
                        : 'text-slate-200'
                    }
                  >
                    {tok.text}
                  </span>{' '}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        {/* Confidence bar with 70% threshold marker */}
        <div className="mt-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">ASR confidence</span>
            <span
              className={cn(
                'font-mono font-medium tabular-nums',
                draft.confidence_score === null
                  ? 'text-slate-500'
                  : confidence < 70
                  ? 'text-red-300'
                  : 'text-emerald-300'
              )}
            >
              {draft.confidence_score !== null ? `${confidence}%` : '—'} (70% threshold)
            </span>
          </div>
          <div className="relative mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={cn(
                'h-full transition-all duration-200',
                confidence < 70 ? 'bg-red-500' : 'bg-emerald-500'
              )}
              style={{ width: `${Math.min(100, Math.max(0, confidence))}%` }}
            />
            <div
              aria-hidden="true"
              title="70% review threshold"
              className="absolute top-0 bottom-0 left-[70%] w-0.5 bg-amber-300"
            />
          </div>
        </div>
      </div>

      {/* Live 10-Field Extraction Card */}
      <div className="rounded-lg border border-slate-800 bg-[#1E293B] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-300">Extracted fault record (10 fields)</span>
            {draft.severity && (
              <Badge variant={draft.severity === 'P1' ? 'p1' : draft.severity === 'P2' ? 'p2' : 'p3'}>
                {draft.severity}
              </Badge>
            )}
          </div>
          <button
            type="button"
            onClick={() => setViewJson((v) => !v)}
            className="inline-flex min-h-[32px] items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-slate-500"
          >
            <Code2 className="h-3.5 w-3.5" />
            {viewJson ? 'Key-value view' : 'View JSON'}
          </button>
        </div>

        {draft.severity_reason && (
          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {draft.severity_reason}
          </p>
        )}

        {viewJson ? (
          <pre className="mt-2.5 max-h-60 overflow-auto rounded border border-slate-700 bg-[#0F172A] p-2.5 font-mono text-[11px] text-slate-200">
            {JSON.stringify(
              Object.fromEntries(tenFields.map((f) => [f.key, f.value])),
              null,
              2
            )}
          </pre>
        ) : (
          <dl className="mt-2.5 grid grid-cols-1 gap-1.5 text-xs">
            {tenFields.map((field) => {
              const isUnmentioned = field.value === 'Unmentioned';
              return (
                <div
                  key={field.key}
                  className="flex items-baseline justify-between gap-3 border-b border-slate-800/80 py-1 last:border-b-0"
                >
                  <dt className="font-mono text-[11px] text-slate-400">{field.key}</dt>
                  <dd className="text-right">
                    {isUnmentioned ? (
                      <span className="inline-block rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] text-slate-500">
                        Unmentioned
                      </span>
                    ) : (
                      <span
                        className={cn(
                          'text-slate-100 break-words',
                          field.mono && 'font-mono text-[11px]',
                          field.key === 'location' && draft.lockedLocation && 'text-blue-200 font-medium'
                        )}
                      >
                        {field.value}
                      </span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </div>

      {/* Large Quick Controls (56px tall) */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onConfirm}
          disabled={!hasDraft}
          className="flex h-[56px] flex-col items-center justify-center rounded-lg bg-[#1D4ED8] px-2 text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
        >
          <span className="flex items-center gap-1 text-sm font-semibold">
            <Check className="h-4 w-4" /> Confirm
          </span>
          <span className="font-tamil text-[11px] text-blue-100">சரி (Sari)</span>
        </button>

        <button
          type="button"
          onClick={onCancel}
          disabled={!hasDraft && orbState === 'IDLE'}
          className="flex h-[56px] flex-col items-center justify-center rounded-lg border border-slate-700 bg-[#1E293B] px-2 text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:text-slate-500"
        >
          <span className="flex items-center gap-1 text-sm font-semibold">
            <X className="h-4 w-4" /> Cancel
          </span>
          <span className="font-tamil text-[11px] text-slate-400">வேண்டாம்</span>
        </button>

        <button
          type="button"
          onClick={onRepeat}
          disabled={!hasDraft}
          className="flex h-[56px] flex-col items-center justify-center rounded-lg border border-slate-700 bg-[#1E293B] px-2 text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:text-slate-500"
        >
          <span className="flex items-center gap-1 text-sm font-semibold">
            <RotateCcw className="h-4 w-4" /> Repeat
          </span>
          <span className="font-tamil text-[11px] text-slate-400">மீண்டும்</span>
        </button>
      </div>

      {/* Fallback Text Input */}
      <form onSubmit={handleTextSubmit} className="space-y-1.5">
        <label htmlFor="fallback-utterance-input" className="block text-xs font-medium text-slate-300">
          Type instead of speaking
        </label>
        <div className="flex gap-2">
          <input
            id="fallback-utterance-input"
            type="text"
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder="e.g. Anna Nagar 3rd Street 11kV feeder R-phase fuse pochu"
            className="min-h-[44px] flex-1 rounded-lg border border-slate-700 bg-[#1E293B] px-3 text-sm text-white placeholder-slate-500 focus:border-[#1D4ED8] focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Send typed fault report"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg bg-[#1D4ED8] px-3.5 text-sm font-medium text-white hover:bg-blue-600"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>

      {/* Collapsible Evaluator Test Scenarios */}
      <div className="rounded-lg border border-slate-800 bg-[#1E293B]">
        <button
          type="button"
          onClick={() => setHarnessOpen((o) => !o)}
          aria-expanded={harnessOpen}
          className="flex min-h-[44px] w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-slate-200 hover:bg-slate-800/60"
        >
          <span>Evaluator test scenarios (zero-mic harness)</span>
          {harnessOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {harnessOpen && (
          <div className="grid grid-cols-1 gap-2 border-t border-slate-800 p-3">
            <button
              type="button"
              onClick={() => onRunScenario(1)}
              className="min-h-[44px] rounded border border-slate-700 bg-[#0F172A] px-3 py-2 text-left text-xs hover:border-blue-500"
            >
              <div className="font-semibold text-blue-200">1. Normal fault</div>
              <div className="font-mono text-[11px] text-slate-400">
                “Anna Nagar 3rd Street 11kV feeder R-phase fuse pochu”
              </div>
            </button>

            <button
              type="button"
              onClick={() => onRunScenario(2)}
              className="min-h-[44px] rounded border border-slate-700 bg-[#0F172A] px-3 py-2 text-left text-xs hover:border-amber-500"
            >
              <div className="font-semibold text-amber-200">2. Noisy retry (&lt;70% confidence)</div>
              <div className="text-[11px] text-slate-400">
                Attempt 1/2 prompts quiet retry, Attempt 2/2 logs flagged Needs review
              </div>
            </button>

            <button
              type="button"
              onClick={() => onRunScenario(3)}
              className="min-h-[44px] rounded border border-slate-700 bg-[#0F172A] px-3 py-2 text-left text-xs hover:border-blue-500"
            >
              <div className="font-semibold text-blue-200">3. Missing fault slot clarification</div>
              <div className="font-mono text-[11px] text-slate-400">
                “Anna Nagar 3rd Street” → locks location & asks fault
              </div>
            </button>

            <button
              type="button"
              onClick={() => onRunScenario(4)}
              className="min-h-[44px] rounded border border-slate-700 bg-[#0F172A] px-3 py-2 text-left text-xs hover:border-red-500"
            >
              <div className="font-semibold text-red-300">4. PTW safety guardrail</div>
              <div className="font-mono text-[11px] text-slate-400">
                “Line clear kudunga, earthing pannunga” → hard block
              </div>
            </button>

            <button
              type="button"
              onClick={() => onRunScenario(5)}
              className="min-h-[44px] rounded border border-slate-700 bg-[#0F172A] px-3 py-2 text-left text-xs hover:border-violet-500"
            >
              <div className="font-semibold text-violet-300">5. Offline queue & auto-sync</div>
              <div className="text-[11px] text-slate-400">
                Goes offline, queues ticket locally, reconnects & syncs as Offline synced
              </div>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
