import React from 'react';
import { Printer, X } from 'lucide-react';
import type { CheckIn, SafetyEvent, Ticket, User } from '@linekural/shared';
import { formatDateTime } from '@/lib/utils';

interface ShiftHandoverModalProps {
  open: boolean;
  onClose: () => void;
  user: User;
  shift: string;
  tickets: Ticket[];
  safetyEvents: SafetyEvent[];
  crewAlerts: CheckIn[];
}

export function ShiftHandoverModal({
  open,
  onClose,
  user,
  shift,
  tickets,
  safetyEvents,
  crewAlerts,
}: ShiftHandoverModalProps) {
  if (!open) return null;

  const openTickets = tickets.filter((t) => t.status !== 'closed');
  const p1Tickets = openTickets.filter((t) => t.severity === 'P1');
  const closedTickets = tickets.filter((t) => t.status === 'closed');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shift Handover Report"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-lg border border-slate-300 bg-white text-slate-900 shadow-xl">
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-3.5">
          <h2 className="font-serif text-lg font-semibold">Print-Friendly Shift Handover Report</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close handover report"
              className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-6 space-y-6">
          {/* Formal Serif Utility Header */}
          <div className="border-b-2 border-slate-900 pb-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Tamil Nadu Power Distribution Corporation Limited (TNPDCL)
                </p>
                <h3 className="mt-1 font-serif text-2xl font-bold text-slate-900">
                  Section Shift Handover Register
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  {user.section_office} · Shift: {shift} · Prepared by {user.name} ({user.lineman_id})
                </p>
              </div>
              <div className="text-right font-mono text-xs text-slate-600">
                <div>Generated: {formatDateTime(new Date().toISOString())}</div>
                <div>System: LineKural | லைன்குரல்</div>
              </div>
            </div>
          </div>

          {/* Summary counts */}
          <div className="grid grid-cols-4 gap-3 border border-slate-300 p-3 text-center text-xs">
            <div>
              <div className="text-slate-600">Open Faults</div>
              <div className="font-serif text-xl font-bold tabular-nums">{openTickets.length}</div>
            </div>
            <div>
              <div className="text-slate-600">P1 Critical Open</div>
              <div className="font-serif text-xl font-bold text-red-700 tabular-nums">{p1Tickets.length}</div>
            </div>
            <div>
              <div className="text-slate-600">Closed This Register</div>
              <div className="font-serif text-xl font-bold text-emerald-700 tabular-nums">{closedTickets.length}</div>
            </div>
            <div>
              <div className="text-slate-600">Safety / SOS Events</div>
              <div className="font-serif text-xl font-bold text-amber-700 tabular-nums">
                {safetyEvents.length + crewAlerts.length}
              </div>
            </div>
          </div>

          {/* Open Faults Table */}
          <div>
            <h4 className="font-serif text-base font-semibold text-slate-900">
              1. Active & Pending Distribution Faults ({openTickets.length})
            </h4>
            <table className="mt-2 w-full border-collapse border border-slate-300 text-left text-xs">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-300 px-2.5 py-1.5">Ticket</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Severity</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Location & Asset</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Fault & Phase</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {openTickets.map((t) => (
                  <tr key={t.id}>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-mono">{t.short_id}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">{t.severity}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5">
                      {t.location} {t.asset_id ? `(${t.asset_id})` : ''}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5">
                      {t.fault_type} · Phase {t.phase}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{t.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Safety Guardrail Events */}
          <div>
            <h4 className="font-serif text-base font-semibold text-slate-900">
              2. PTW / Isolation Safety Blocks ({safetyEvents.length})
            </h4>
            {safetyEvents.length === 0 ? (
              <p className="mt-1 text-xs text-slate-600">No PTW or Line Clear block events recorded during this shift.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-xs">
                {safetyEvents.map((ev) => (
                  <li key={ev.id} className="border-b border-slate-200 py-1">
                    <span className="font-mono">{formatDateTime(ev.created_at)}</span> · Crew{' '}
                    <span className="font-mono">{ev.lineman_id}</span> · Keyword{' '}
                    <strong>{ev.matched_keyword}</strong> — “{ev.raw_transcript}”
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Missed Check-ins & SOS */}
          <div>
            <h4 className="font-serif text-base font-semibold text-slate-900">
              3. Lone-Worker Missed Check-ins & SOS Alerts ({crewAlerts.length})
            </h4>
            {crewAlerts.length === 0 ? (
              <p className="mt-1 text-xs text-slate-600">All field crew safety check-ins accounted for.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-xs">
                {crewAlerts.map((a) => (
                  <li key={a.id} className="border-b border-slate-200 py-1">
                    <span className="font-mono">{formatDateTime(a.created_at)}</span> ·{' '}
                    <strong>{a.status.toUpperCase()}</strong> ({a.lineman_id} {a.lineman_name}) · {a.location}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
