import React from 'react';
import { Wifi, WifiOff, Keyboard, LogOut, CloudUpload } from 'lucide-react';
import type { User } from '@linekural/shared';
import { cn } from '@/lib/utils';

interface HeaderBarProps {
  user: User;
  isOnline: boolean;
  onToggleOnline: () => void;
  queuedCount: number;
  isDemoMode: boolean;
  onOpenShortcuts: () => void;
  onLogout: () => void;
}

export function HeaderBar({
  user,
  isOnline,
  onToggleOnline,
  queuedCount,
  isDemoMode,
  onOpenShortcuts,
  onLogout,
}: HeaderBarProps) {
  return (
    <header className="no-print border-b border-slate-800 bg-[#0B1120] px-4 py-2.5 text-slate-100">
      <div className="mx-auto flex flex-wrap items-center justify-between gap-3">
        {/* TNPDCL-style identity */}
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-blue-400/50 bg-[#1D4ED8]/20 text-blue-300"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" className="opacity-40" />
              <path d="M13 4L6 13h6l-1 7 7-9h-6l1-7z" fill="currentColor" stroke="none" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-lg font-semibold tracking-tight text-white">
                LineKural <span className="text-slate-400">|</span>{' '}
                <span className="font-tamil text-base font-medium text-blue-200">லைன்குரல்</span>
              </h1>
              <span className="hidden rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 text-[11px] font-medium text-slate-300 sm:inline-block">
                TNPDCL
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Voice fault reporting for distribution field crews · {user.section_office}
            </p>
          </div>
        </div>

        {/* Status pills & controls */}
        <div className="flex flex-wrap items-center gap-2">
          {isDemoMode && (
            <span
              title="Backend server unreachable — operating in localStorage demo mode"
              className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-950/50 px-2 py-1 text-xs font-medium text-amber-200"
            >
              Demo mode (no server)
            </span>
          )}

          {queuedCount > 0 && (
            <span
              className="inline-flex items-center gap-1.5 rounded border border-violet-500/40 bg-violet-950/60 px-2.5 py-1 text-xs font-medium text-violet-200 tabular-nums"
              title="Tickets waiting in local offline sync queue"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              Queue: {queuedCount}
            </span>
          )}

          <button
            type="button"
            onClick={onToggleOnline}
            title="Click to simulate network offline / online state"
            className={cn(
              'inline-flex min-h-[36px] items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition-colors',
              isOnline
                ? 'border-emerald-700/60 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/60'
                : 'border-amber-600/70 bg-amber-950/70 text-amber-200 hover:bg-amber-900/70'
            )}
          >
            {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {isOnline ? 'Online' : 'Offline'}
          </button>

          <div className="flex items-center gap-2 rounded border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs">
            <span className="font-mono font-medium text-blue-200">{user.lineman_id}</span>
            <span className="hidden text-slate-400 sm:inline">({user.role})</span>
          </div>

          <button
            type="button"
            onClick={onOpenShortcuts}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <Keyboard className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onLogout}
            aria-label="Switch user or sign out"
            title="Switch account / Sign out"
            className="inline-flex min-h-[36px] items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Switch</span>
          </button>
        </div>
      </div>
    </header>
  );
}
