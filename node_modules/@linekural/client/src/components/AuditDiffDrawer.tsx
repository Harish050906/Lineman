import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, Save, Download, AlertTriangle } from 'lucide-react';
import { repairTranscript, type AuditLogEntry, type Phase, type Ticket, type User } from '@linekural/shared';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { formatDateTime } from '@/lib/utils';

interface AuditDiffDrawerProps {
  ticket: Ticket | null;
  user: User;
  onClose: () => void;
  onUpdated: (ticket: Ticket) => void;
  onToast: (title: string, tone: 'success' | 'danger' | 'info' | 'warning') => void;
}

export function AuditDiffDrawer({
  ticket,
  user,
  onClose,
  onUpdated,
  onToast,
}: AuditDiffDrawerProps) {
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [chainValid, setChainValid] = useState<boolean | null>(null);
  const [fsmappJson, setFsmappJson] = useState<Record<string, unknown> | null>(null);
  const [showFsmapp, setShowFsmapp] = useState(false);

  // Edit form state
  const [location, setLocation] = useState('');
  const [equipment, setEquipment] = useState('');
  const [phase, setPhase] = useState<Phase>('Unmentioned');
  const [faultType, setFaultType] = useState('');
  const [rawPhrase, setRawPhrase] = useState('');
  const [normPhrase, setNormPhrase] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ticket) return;
    setLocation(ticket.location);
    setEquipment(ticket.equipment);
    setPhase(ticket.phase);
    setFaultType(ticket.fault_type);
    setRawPhrase('');
    setNormPhrase('');
    setShowFsmapp(false);

    api
      .getTicketAudit(ticket.id)
      .then((res) => setAuditEntries(res.audit_entries))
      .catch(() => setAuditEntries([]));

    api
      .verifyAuditChain()
      .then((res) => setChainValid(res.valid))
      .catch(() => setChainValid(null));

    api
      .exportFsmapp(ticket.id)
      .then(setFsmappJson)
      .catch(() => setFsmappJson(null));
  }, [ticket]);

  if (!ticket) return null;

  const { diffTokens } = repairTranscript(ticket.raw_transcript);
  const canEdit = user.role === 'dispatcher' || user.role === 'admin';

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateTicket(
        ticket.id,
        {
          location: location.trim() || 'Unmentioned',
          equipment: equipment.trim() || 'Unmentioned',
          phase,
          fault_type: faultType.trim() || 'Unmentioned',
          needs_review: false,
          glossary_correction:
            rawPhrase.trim() && normPhrase.trim()
              ? {
                  raw_phrase: rawPhrase.trim(),
                  normalized_phrase: normPhrase.trim(),
                  region: 'Tamil Nadu',
                }
              : undefined,
        },
        user
      );
      onUpdated(updated);
      onToast(
        rawPhrase.trim() ? 'Ticket updated and glossary correction queued for review' : 'Ticket slots updated',
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update ticket', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadFsmapp = () => {
    if (!fsmappJson) return;
    const blob = new Blob([JSON.stringify(fsmappJson, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ticket.short_id}-proposed-fsmapp.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Audit drawer for ${ticket.short_id}`}
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/50"
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[#E2DDD5] bg-white text-slate-900 shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E2DDD5] bg-[#F7F5F0] px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-bold text-slate-900">{ticket.short_id}</span>
              <Badge variant={ticket.severity === 'P1' ? 'p1' : ticket.severity === 'P2' ? 'p2' : 'p3'}>
                {ticket.severity}
              </Badge>
              {ticket.needs_review && <Badge variant="danger">Needs review</Badge>}
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">UUID: {ticket.id}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit drawer"
            className="min-h-[36px] min-w-[36px] rounded p-1.5 text-slate-500 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
          {/* Severity rationale */}
          <div className="rounded-md border border-[#E2DDD5] bg-[#F7F5F0] p-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              Severity triage rationale
            </div>
            <p className="mt-1 text-slate-700">{ticket.severity_reason}</p>
          </div>

          {/* Raw vs Normalized transcript diff */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Raw vs Normalized Transcript Diff
            </h4>
            <div className="mt-2 space-y-2 rounded-md border border-[#E2DDD5] p-3 text-xs">
              <div>
                <span className="font-semibold text-slate-500">Raw ASR:</span>
                <p className="mt-0.5 font-mono text-slate-800">{ticket.raw_transcript}</p>
              </div>
              <div className="border-t border-[#E2DDD5] pt-2">
                <span className="font-semibold text-slate-500">Normalized (repairs highlighted):</span>
                <p className="mt-1 leading-relaxed">
                  {diffTokens.map((tok, i) => (
                    <React.Fragment key={i}>
                      <span
                        className={
                          tok.changed
                            ? 'rounded bg-blue-100 px-1 py-0.5 font-medium text-blue-900 underline decoration-blue-500'
                            : 'text-slate-800'
                        }
                      >
                        {tok.text}
                      </span>{' '}
                    </React.Fragment>
                  ))}
                </p>
              </div>
            </div>
          </div>

          {/* Confidence breakdown */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wide text-slate-600">
                Confidence breakdown
              </span>
              <span className="font-mono font-semibold tabular-nums">
                {ticket.confidence_score}% (threshold 70%)
              </span>
            </div>
            <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={ticket.confidence_score < 70 ? 'h-full bg-red-600' : 'h-full bg-emerald-600'}
                style={{ width: `${ticket.confidence_score}%` }}
              />
              <div className="absolute top-0 bottom-0 left-[70%] w-0.5 bg-slate-900" />
            </div>
          </div>

          {/* 10 Extracted fields */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Extracted 10-Field Record
            </h4>
            <dl className="mt-2 divide-y divide-[#E2DDD5] rounded-md border border-[#E2DDD5] text-xs">
              {[
                ['ticket_id', ticket.short_id],
                ['location', ticket.location],
                ['asset_id', ticket.asset_id || 'Unmentioned'],
                ['equipment', ticket.equipment],
                ['phase', ticket.phase],
                ['fault_type', ticket.fault_type],
                ['status', ticket.status],
                ['gps', ticket.gps_label],
                ['created_by', ticket.created_by],
                ['timestamp', formatDateTime(ticket.created_at)],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between px-3 py-1.5">
                  <dt className="font-mono text-slate-500">{k}</dt>
                  <dd className="font-medium text-slate-900">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Edit & Correct Form */}
          <form onSubmit={handleSaveCorrection} className="space-y-3 rounded-md border border-[#E2DDD5] bg-[#F7F5F0] p-3.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-800">
                Edit and correct slots
              </h4>
              {!canEdit && (
                <span className="text-[11px] text-amber-700">Dispatcher role required to save edits</span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
              <div>
                <label className="block font-medium text-slate-700">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  disabled={!canEdit}
                  className="mt-1 min-h-[38px] w-full rounded border border-slate-300 bg-white px-2.5 text-xs disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700">Equipment</label>
                <input
                  type="text"
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                  disabled={!canEdit}
                  className="mt-1 min-h-[38px] w-full rounded border border-slate-300 bg-white px-2.5 text-xs disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700">Phase</label>
                <select
                  value={phase}
                  onChange={(e) => setPhase(e.target.value as Phase)}
                  disabled={!canEdit}
                  className="mt-1 min-h-[38px] w-full rounded border border-slate-300 bg-white px-2.5 text-xs disabled:bg-slate-100"
                >
                  <option value="R">R</option>
                  <option value="Y">Y</option>
                  <option value="B">B</option>
                  <option value="Unmentioned">Unmentioned</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700">Fault type</label>
                <input
                  type="text"
                  value={faultType}
                  onChange={(e) => setFaultType(e.target.value)}
                  disabled={!canEdit}
                  className="mt-1 min-h-[38px] w-full rounded border border-slate-300 bg-white px-2.5 text-xs disabled:bg-slate-100"
                />
              </div>
            </div>

            <div className="border-t border-[#E2DDD5] pt-2.5">
              <p className="text-[11px] font-medium text-slate-700">
                Optional: Save phrase correction to Dialect Glossary
              </p>
              <div className="mt-1.5 grid grid-cols-2 gap-2 text-xs">
                <input
                  type="text"
                  value={rawPhrase}
                  onChange={(e) => setRawPhrase(e.target.value)}
                  disabled={!canEdit}
                  placeholder="Raw Tanglish phrase"
                  className="min-h-[36px] rounded border border-slate-300 bg-white px-2.5 text-xs disabled:bg-slate-100"
                />
                <input
                  type="text"
                  value={normPhrase}
                  onChange={(e) => setNormPhrase(e.target.value)}
                  disabled={!canEdit}
                  placeholder="Normalized term"
                  className="min-h-[36px] rounded border border-slate-300 bg-white px-2.5 text-xs disabled:bg-slate-100"
                />
              </div>
            </div>

            {canEdit && (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save correction'}
              </button>
            )}
          </form>

          {/* Proposed FSMAPP schema JSON export */}
          <div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowFsmapp((s) => !s)}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                {showFsmapp ? 'Hide' : 'Preview'} Proposed FSMAPP schema JSON
              </button>
              <button
                type="button"
                onClick={handleDownloadFsmapp}
                className="inline-flex min-h-[36px] items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export Proposed FSMAPP JSON
              </button>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Simulated export format — live FSMAPP bridge planned for production.
            </p>
            {showFsmapp && fsmappJson && (
              <pre className="mt-2 max-h-48 overflow-auto rounded border border-slate-300 bg-slate-900 p-3 font-mono text-[11px] text-slate-100">
                {JSON.stringify(fsmappJson, null, 2)}
              </pre>
            )}
          </div>

          {/* Hash-chained Audit Log */}
          <div>
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                SHA-256 Audit Hash Chain
              </h4>
              {chainValid !== null && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {chainValid ? 'Chain intact' : 'Chain mismatch'}
                </span>
              )}
            </div>
            <div className="mt-2 space-y-1.5">
              {auditEntries.map((entry) => (
                <div key={entry.id} className="rounded border border-[#E2DDD5] p-2 text-[11px]">
                  <div className="flex items-center justify-between font-medium text-slate-800">
                    <span>
                      #{entry.id} · {entry.action} ({entry.actor})
                    </span>
                    <span className="font-mono text-slate-500">{formatDateTime(entry.created_at)}</span>
                  </div>
                  <div className="mt-1 truncate font-mono text-[10px] text-slate-500">
                    hash: {entry.hash}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
