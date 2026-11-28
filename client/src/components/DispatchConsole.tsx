import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Download,
  Map as MapIcon,
  List,
  ShieldAlert,
  FileText,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Eye,
  GitMerge,
  BookOpen,
  UserCheck,
} from 'lucide-react';
import { LineChart, Line, ResponsiveContainer } from 'recharts';
import {
  detectOutageClusters,
  estimateAffectedConsumers,
  type CheckIn,
  type GlossaryEntry,
  type KpiSummary,
  type SafetyEvent,
  type Ticket,
  type User,
} from '@linekural/shared';
import { Badge, PlannedBadge, SkeletonRow } from '@/components/ui/Badge';
import { EvaluationTab } from '@/components/EvaluationTab';
import { TamilNaduMap } from '@/components/TamilNaduMap';
import { cn, formatTimeShort, formatDateTime } from '@/lib/utils';

interface DispatchConsoleProps {
  user: User;
  tickets: Ticket[];
  kpis: KpiSummary | null;
  safetyEvents: SafetyEvent[];
  crewStatus: { latestByCrew: CheckIn[]; alerts: CheckIn[] };
  glossary: GlossaryEntry[];
  loading: boolean;
  error: string | null;
  searchInputRef: React.RefObject<HTMLInputElement>;
  onAcknowledge: (ticket: Ticket, etaMinutes?: number) => void;
  onCloseTicket: (ticket: Ticket) => void;
  onMergeDuplicate: (ticket: Ticket) => void;
  onInspectTicket: (ticket: Ticket) => void;
  onExportFsmapp: (ticket: Ticket) => void;
  onReviewGlossary: (id: string, status: 'approved' | 'rejected') => void;
  onOpenHandover: () => void;
  shift: string;
  onChangeShift: (s: string) => void;
}

type ConsoleTab = 'queue' | 'safety' | 'evaluation';
type FilterStatus = 'all' | 'pending' | 'needs_review' | 'offline_synced' | 'closed';

export function DispatchConsole({
  user,
  tickets,
  kpis,
  safetyEvents,
  crewStatus,
  glossary,
  loading,
  error,
  searchInputRef,
  onAcknowledge,
  onCloseTicket,
  onMergeDuplicate,
  onInspectTicket,
  onExportFsmapp,
  onReviewGlossary,
  onOpenHandover,
  shift,
  onChangeShift,
}: DispatchConsoleProps) {
  const [activeTab, setActiveTab] = useState<ConsoleTab>('queue');
  const [viewMode, setViewMode] = useState<'table' | 'map'>('table');
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'severity' | 'confidence'>('newest');
  const [nowClock, setNowClock] = useState(() => new Date());
  const [ackPromptTicket, setAckPromptTicket] = useState<Ticket | null>(null);
  const [etaInput, setEtaInput] = useState('15');

  useEffect(() => {
    const timer = setInterval(() => setNowClock(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const filteredTickets = useMemo(() => {
    let list = [...tickets];
    if (filter !== 'all') {
      if (filter === 'needs_review') {
        list = list.filter((t) => t.status === 'needs_review' || t.needs_review);
      } else if (filter === 'offline_synced') {
        list = list.filter((t) => t.status === 'offline_synced' || t.source === 'offline_synced');
      } else if (filter === 'pending') {
        list = list.filter((t) => t.status === 'pending' || t.status === 'acknowledged' || t.status === 'queued');
      } else {
        list = list.filter((t) => t.status === filter);
      }
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.short_id.toLowerCase().includes(q) ||
          t.location.toLowerCase().includes(q) ||
          t.fault_type.toLowerCase().includes(q) ||
          t.raw_transcript.toLowerCase().includes(q) ||
          t.normalized_transcript.toLowerCase().includes(q)
      );
    }

    if (sortBy === 'oldest') {
      list.sort((a, b) => a.created_at.localeCompare(b.created_at));
    } else if (sortBy === 'severity') {
      list.sort((a, b) => a.severity.localeCompare(b.severity) || b.created_at.localeCompare(a.created_at));
    } else if (sortBy === 'confidence') {
      list.sort((a, b) => a.confidence_score - b.confidence_score);
    } else {
      list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    }

    return list;
  }, [tickets, filter, search, sortBy]);

  const outageClusters = useMemo(() => detectOutageClusters(tickets), [tickets]);

  const sparkData = useMemo(
    () =>
      kpis?.trend_7d ?? [
        { date: 'D-6', total: 4, p1: 1 },
        { date: 'D-5', total: 6, p1: 2 },
        { date: 'D-4', total: 5, p1: 1 },
        { date: 'D-3', total: 8, p1: 2 },
        { date: 'D-2', total: 7, p1: 1 },
        { date: 'D-1', total: 9, p1: 3 },
        { date: 'Today', total: tickets.length, p1: 3 },
      ],
    [kpis, tickets.length]
  );

  const kpiCards = [
    { label: 'Total', value: kpis?.total ?? tickets.length, caption: 'All section logs', color: 'text-slate-900', stroke: '#1D4ED8' },
    { label: 'Pending', value: kpis?.pending ?? tickets.filter((t) => t.status === 'pending' || t.status === 'acknowledged').length, caption: 'Awaiting closure', color: 'text-amber-700', stroke: '#D97706' },
    { label: 'Needs review', value: kpis?.needs_review ?? tickets.filter((t) => t.needs_review).length, caption: '<70% or duplicate', color: 'text-red-700', stroke: '#DC2626' },
    { label: 'Offline synced', value: kpis?.offline_synced ?? tickets.filter((t) => t.source === 'offline_synced').length, caption: 'Batch reconciled', color: 'text-violet-700', stroke: '#6D28D9' },
    { label: 'Closed', value: kpis?.closed ?? tickets.filter((t) => t.status === 'closed').length, caption: 'Restored supply', color: 'text-emerald-700', stroke: '#059669' },
  ];

  const handleExportAll = () => {
    const payload = {
      schema: 'Proposed FSMAPP batch export v0.1 (planned for production)',
      exported_at: new Date().toISOString(),
      section_office: user.section_office,
      count: filteredTickets.length,
      tickets: filteredTickets,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `linekural-dispatch-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const canDispatch = user.role === 'dispatcher' || user.role === 'admin';

  return (
    <section
      aria-label="Section Dispatch Console"
      className="flex flex-col gap-4 bg-[#F7F5F0] p-4 text-slate-900 sm:p-6"
    >
      {/* Console Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DDD5] pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-serif text-xl font-semibold text-slate-900">Section Dispatch Console</h2>
            <PlannedBadge label="FSMAPP live bridge & SQLite edge queue planned for production" />
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            {user.section_office} ·{' '}
            <span className="font-mono">
              {nowClock.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}{' '}
              {nowClock.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select operational shift"
            value={shift}
            onChange={(e) => onChangeShift(e.target.value)}
            className="min-h-[40px] rounded-md border border-[#E2DDD5] bg-white px-3 text-xs font-medium text-slate-800"
          >
            <option value="Morning (06:00–14:00)">Shift: Morning (06:00–14:00)</option>
            <option value="Afternoon (14:00–22:00)">Shift: Afternoon (14:00–22:00)</option>
            <option value="Night (22:00–06:00)">Shift: Night (22:00–06:00)</option>
          </select>

          <button
            type="button"
            onClick={onOpenHandover}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#E2DDD5] bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5 text-[#1D4ED8]" />
            Shift handover
          </button>
        </div>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="flex flex-col justify-between rounded-lg border border-[#E2DDD5] bg-white p-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-slate-600">{card.label}</span>
                <div className={cn('mt-1 font-serif text-2xl font-bold tabular-nums', card.color)}>
                  {card.value}
                </div>
              </div>
              <div className="h-8 w-16" aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sparkData}>
                    <Line type="monotone" dataKey="total" stroke={card.stroke} strokeWidth={1.75} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">{card.caption}</p>
          </div>
        ))}
      </div>

      {/* Main Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DDD5]">
        <div role="tablist" aria-label="Dispatch console sections" className="flex items-center gap-1">
          {[
            { id: 'queue' as const, label: 'Fault Queue' },
            {
              id: 'safety' as const,
              label: `Safety & Crew (${safetyEvents.length + crewStatus.alerts.length})`,
            },
            { id: 'evaluation' as const, label: 'Evaluation' },
          ].map((tab) => (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'min-h-[44px] border-b-2 px-3.5 py-2 text-xs font-semibold transition-colors',
                activeTab === tab.id
                  ? 'border-[#1D4ED8] text-[#1D4ED8]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'queue' && (
          <div className="flex items-center gap-1 pb-1.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={cn(
                'inline-flex min-h-[36px] items-center gap-1 rounded border px-2.5 text-xs font-medium',
                viewMode === 'table'
                  ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                  : 'border-[#E2DDD5] bg-white text-slate-700'
              )}
            >
              <List className="h-3.5 w-3.5" /> Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={cn(
                'inline-flex min-h-[36px] items-center gap-1 rounded border px-2.5 text-xs font-medium',
                viewMode === 'map'
                  ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                  : 'border-[#E2DDD5] bg-white text-slate-700'
              )}
            >
              <MapIcon className="h-3.5 w-3.5" /> Map
            </button>
          </div>
        )}
      </div>

      {/* Acknowledge ETA Inline Modal */}
      {ackPromptTicket && (
        <div
          role="dialog"
          aria-modal="true"
          className="rounded-lg border border-[#1D4ED8] bg-white p-3.5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs">
              <p className="font-semibold text-slate-900">
                Acknowledge {ackPromptTicket.short_id} ({ackPromptTicket.location})
              </p>
              <p className="text-slate-600">
                Set crew dispatch ETA — triggers a Tamil-English spoken notification on the field terminal.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="eta-minutes" className="text-xs font-medium text-slate-700">
                ETA (min):
              </label>
              <input
                id="eta-minutes"
                type="number"
                min={5}
                max={240}
                value={etaInput}
                onChange={(e) => setEtaInput(e.target.value)}
                className="min-h-[36px] w-20 rounded border border-slate-300 px-2 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  onAcknowledge(ackPromptTicket, Number(etaInput) || 15);
                  setAckPromptTicket(null);
                }}
                className="min-h-[36px] rounded bg-[#1D4ED8] px-3 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Send & speak
              </button>
              <button
                type="button"
                onClick={() => setAckPromptTicket(null)}
                className="min-h-[36px] rounded border border-slate-300 px-2.5 text-xs text-slate-700"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'queue' && (
        <>
          {outageClusters.length > 0 && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-950"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
                <span>
                  <strong>Outage cluster detected:</strong>{' '}
                  {outageClusters
                    .map((c) => `${c.label} (${c.ticketCount} open faults · ~${c.estimatedConsumers} consumers)`)
                    .join(' | ')}
                </span>
              </div>
            </div>
          )}
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ticket ID, location, fault, or transcript (press /)"
                className="min-h-[44px] w-full rounded-md border border-[#E2DDD5] bg-white pr-3 pl-9 text-xs text-slate-900 placeholder-slate-400 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Sort tickets"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="min-h-[44px] rounded-md border border-[#E2DDD5] bg-white px-2.5 text-xs text-slate-800"
              >
                <option value="newest">Sort: Newest</option>
                <option value="severity">Sort: Severity (P1 first)</option>
                <option value="confidence">Sort: Lowest confidence</option>
                <option value="oldest">Sort: Oldest</option>
              </select>

              <button
                type="button"
                onClick={handleExportAll}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E2DDD5] bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All'],
                ['pending', 'Pending'],
                ['needs_review', 'Needs review'],
                ['offline_synced', 'Offline synced'],
                ['closed', 'Closed'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={cn(
                  'min-h-[36px] rounded-md border px-3 py-1 text-xs font-medium transition-colors',
                  filter === key
                    ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                    : 'border-[#E2DDD5] bg-white text-slate-700 hover:bg-slate-50'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {error && (
            <div role="alert" className="rounded-md border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              {error}
            </div>
          )}

          {viewMode === 'map' ? (
            <TamilNaduMap tickets={filteredTickets} onSelectTicket={onInspectTicket} />
          ) : (
            <div className="overflow-hidden rounded-lg border border-[#E2DDD5] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2DDD5] bg-[#F7F5F0] text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      <th className="px-3 py-2.5">Ticket ID</th>
                      <th className="px-3 py-2.5">Time</th>
                      <th className="px-3 py-2.5">Location</th>
                      <th className="px-3 py-2.5">Equipment</th>
                      <th className="px-3 py-2.5">Phase</th>
                      <th className="px-3 py-2.5">Fault type</th>
                      <th className="px-3 py-2.5">Severity</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Conf</th>
                      <th className="px-3 py-2.5">Source</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DDD5]">
                    {loading ? (
                      <>
                        <SkeletonRow />
                        <SkeletonRow />
                        <SkeletonRow />
                      </>
                    ) : filteredTickets.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="px-6 py-12 text-center">
                          <div className="mx-auto max-w-sm space-y-2 text-slate-500">
                            <svg
                              viewBox="0 0 64 40"
                              className="mx-auto h-10 w-16 text-slate-300"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              aria-hidden="true"
                            >
                              <path d="M8 32h48M16 32V12l16-6 16 6v20M26 32v-8h12v8" />
                            </svg>
                            <p className="text-sm font-medium text-slate-700">
                              No faults reported yet. Use the voice terminal or a test scenario.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredTickets.map((t) => (
                        <tr
                          key={t.id}
                          className={cn(
                            'transition-colors hover:bg-[#F7F5F0]/80',
                            t.needs_review && 'border-l-4 border-l-red-600 bg-red-50/30'
                          )}
                        >
                          <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            <div>{t.short_id}</div>
                            {t.duplicate_of && (
                              <div className="mt-1">
                                <Badge variant="danger">Possible dup: {t.duplicate_of}</Badge>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {formatTimeShort(t.created_at)}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-slate-900">{t.location}</div>
                            {t.asset_id && (
                              <div className="font-mono text-[10px] text-slate-500">{t.asset_id}</div>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="text-slate-700">{t.equipment}</div>
                            <div className="text-[10px] text-slate-500 tabular-nums">
                              ~{estimateAffectedConsumers(t.equipment, t.asset_id)} consumers
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-mono font-medium text-slate-800">{t.phase}</td>
                          <td className="px-3 py-2.5 text-slate-900">{t.fault_type}</td>
                          <td className="px-3 py-2.5">
                            <div title={t.severity_reason}>
                              <Badge variant={t.severity === 'P1' ? 'p1' : t.severity === 'P2' ? 'p2' : 'p3'}>
                                {t.severity}
                              </Badge>
                              <div className="mt-0.5 max-w-[140px] truncate text-[10px] text-slate-500">
                                {t.severity_reason}
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-col gap-1">
                              {t.status === 'closed' ? (
                                <Badge variant="closed">Closed</Badge>
                              ) : t.status === 'acknowledged' ? (
                                <Badge variant="info">
                                  Ack {t.eta_minutes ? `· ${t.eta_minutes}m` : ''}
                                </Badge>
                              ) : t.status === 'queued' ? (
                                <Badge variant="offline">Queued</Badge>
                              ) : t.status === 'offline_synced' ? (
                                <Badge variant="offline">Offline synced</Badge>
                              ) : t.status === 'needs_review' ? (
                                <Badge variant="danger">Needs review</Badge>
                              ) : (
                                <Badge variant="pending">Pending</Badge>
                              )}
                              {t.needs_review && t.status !== 'needs_review' && (
                                <Badge variant="danger">Needs review</Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            <span className={t.confidence_score < 70 ? 'font-semibold text-red-700' : 'text-slate-700'}>
                              {t.confidence_score}%
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            {t.source === 'offline_synced' ? (
                              <Badge variant="offline">Offline synced</Badge>
                            ) : t.source === 'text' ? (
                              <Badge variant="neutral">Text</Badge>
                            ) : (
                              <Badge variant="neutral">Voice</Badge>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {canDispatch && t.status !== 'closed' && (
                                <button
                                  type="button"
                                  onClick={() => setAckPromptTicket(t)}
                                  title="Acknowledge & speak Tamil ETA"
                                  className="min-h-[32px] rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-medium text-[#1D4ED8] hover:bg-blue-100"
                                >
                                  Ack
                                </button>
                              )}
                              {t.duplicate_of && canDispatch && t.status !== 'closed' && (
                                <button
                                  type="button"
                                  onClick={() => onMergeDuplicate(t)}
                                  title="Merge duplicate into parent ticket"
                                  className="min-h-[32px] rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100"
                                >
                                  <GitMerge className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {t.status !== 'closed' && (canDispatch || t.created_by === user.lineman_id) && (
                                <button
                                  type="button"
                                  onClick={() => onCloseTicket(t)}
                                  title="Mark closed"
                                  className="min-h-[32px] rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                                >
                                  Close
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onInspectTicket(t)}
                                title="View audit diff & edit"
                                className="min-h-[32px] rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onExportFsmapp(t)}
                                title="Export Proposed FSMAPP JSON"
                                className="min-h-[32px] rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Compact Dialect Glossary Card */}
          <div className="rounded-lg border border-[#E2DDD5] bg-white p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[#1D4ED8]" />
                <h3 className="text-xs font-semibold text-slate-900">Dialect glossary & pending corrections</h3>
              </div>
              <span className="text-[11px] text-slate-500">
                {glossary.filter((g) => g.status === 'pending').length} pending review
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {glossary.slice(0, 6).map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-2 rounded border border-[#E2DDD5] bg-[#F7F5F0] px-2.5 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-mono text-[11px] text-slate-800">
                      “{g.raw_phrase}” → <strong>{g.normalized_phrase}</strong>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {g.region} · {g.added_by}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {g.status === 'pending' && canDispatch ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onReviewGlossary(g.id, 'approved')}
                          className="rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => onReviewGlossary(g.id, 'rejected')}
                          className="rounded border border-red-300 bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-800 hover:bg-red-100"
                        >
                          Reject
                        </button>
                      </>
                    ) : (
                      <Badge
                        variant={
                          g.status === 'approved' ? 'closed' : g.status === 'rejected' ? 'danger' : 'pending'
                        }
                      >
                        {g.status}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {activeTab === 'safety' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Safety Events Panel */}
          <div className="rounded-lg border border-[#E2DDD5] bg-white p-4">
            <div className="flex items-center justify-between border-b border-[#E2DDD5] pb-2.5">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-red-600" />
                <h3 className="font-serif text-base font-semibold text-slate-900">Safety events</h3>
              </div>
              <span className="text-xs text-slate-500">{safetyEvents.length} logged</span>
            </div>
            <div className="mt-3 space-y-2 max-h-80 overflow-y-auto">
              {safetyEvents.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No PTW / Line Clear / Isolation blocks triggered yet. Run scenario 4 to test the guardrail.
                </p>
              ) : (
                safetyEvents.map((ev) => (
                  <div key={ev.id} className="rounded border-l-4 border-l-red-600 border border-red-200 bg-red-50/40 p-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-red-800">
                        {ev.matched_keyword} ({ev.match_type})
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {formatDateTime(ev.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-slate-800">“{ev.raw_transcript}”</p>
                    <p className="mt-1 text-[11px] text-slate-600">
                      Crew: {ev.lineman_id} · Conf: {ev.confidence_score}%
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Lone-Worker Crew Status & Missed Alerts */}
          <div className="rounded-lg border border-[#E2DDD5] bg-white p-4">
            <div className="flex items-center justify-between border-b border-[#E2DDD5] pb-2.5">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[#1D4ED8]" />
                <h3 className="font-serif text-base font-semibold text-slate-900">Lone-worker crew status</h3>
              </div>
              <span className="text-xs text-slate-500">{crewStatus.latestByCrew.length} active</span>
            </div>

            <div className="mt-3 space-y-2">
              {crewStatus.latestByCrew.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded border border-[#E2DDD5] bg-[#F7F5F0] px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-medium text-slate-900">
                      <span className="font-mono">{c.lineman_id}</span> · {c.lineman_name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {c.location} · {formatDateTime(c.created_at)}
                    </div>
                  </div>
                  <Badge
                    variant={
                      c.status === 'ok'
                        ? 'closed'
                        : c.status === 'due'
                        ? 'pending'
                        : 'danger'
                    }
                  >
                    {c.status === 'ok'
                      ? 'OK'
                      : c.status === 'due'
                      ? 'Check-in due'
                      : c.status === 'sos'
                      ? 'SOS ALERT'
                      : 'Missed check-in'}
                  </Badge>
                </div>
              ))}
            </div>

            {crewStatus.alerts.length > 0 && (
              <div className="mt-4 border-t border-[#E2DDD5] pt-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-red-700">
                  Escalated Alerts
                </h4>
                <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto">
                  {crewStatus.alerts.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-start gap-2 rounded border border-red-300 bg-red-50 p-2 text-xs text-red-900"
                    >
                      {a.status === 'sos' ? (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                      ) : (
                        <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                      )}
                      <div>
                        <p className="font-semibold">
                          {a.status === 'sos' ? 'SOS / Fall Alert' : 'Missed check-in'} — {a.lineman_id}
                        </p>
                        <p className="text-[11px]">
                          {a.location} · {formatDateTime(a.created_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'evaluation' && <EvaluationTab />}
    </section>
  );
}
