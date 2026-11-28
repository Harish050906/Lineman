import React from 'react';
import { cn } from '@/lib/utils';

export function Badge({
  children,
  variant = 'neutral',
  className,
}: {
  children: React.ReactNode;
  variant?: 'neutral' | 'pending' | 'danger' | 'closed' | 'offline' | 'info' | 'p1' | 'p2' | 'p3';
  className?: string;
}) {
  const styles: Record<string, string> = {
    neutral: 'bg-slate-100 text-slate-700 border-slate-300',
    pending: 'bg-amber-50 text-amber-800 border-amber-300',
    danger: 'bg-red-50 text-red-800 border-red-300',
    closed: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    offline: 'bg-violet-50 text-violet-800 border-violet-300',
    info: 'bg-blue-50 text-blue-800 border-blue-300',
    p1: 'bg-red-600 text-white border-red-700',
    p2: 'bg-amber-100 text-amber-900 border-amber-300',
    p3: 'bg-slate-100 text-slate-700 border-slate-300',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium leading-tight whitespace-nowrap',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function PlannedBadge({ label = 'Planned for production' }: { label?: string }) {
  return (
    <span
      title={label}
      className="inline-flex items-center rounded border border-slate-600/50 bg-slate-800/60 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 cursor-help"
    >
      Simulated
    </span>
  );
}

export function SkeletonRow() {
  return (
    <tr className="border-b border-[#E2DDD5]">
      {Array.from({ length: 10 }).map((_, idx) => (
        <td key={idx} className="px-3 py-3">
          <div className="h-3.5 w-full animate-pulse rounded bg-slate-200" />
        </td>
      ))}
    </tr>
  );
}
