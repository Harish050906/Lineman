import React, { useMemo, useState } from 'react';
import type { Ticket } from '@linekural/shared';
import { Badge } from '@/components/ui/Badge';

interface TamilNaduMapProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
}

// Tamil Nadu bounding box for lightweight offline SVG projection
const LAT_MIN = 8.0;
const LAT_MAX = 13.6;
const LNG_MIN = 76.2;
const LNG_MAX = 80.4;

function project(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * 320 + 40;
  const y = 410 - ((lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * 370;
  return {
    x: Math.min(380, Math.max(20, x)),
    y: Math.min(420, Math.max(20, y)),
  };
}

const REGION_LABELS = [
  { name: 'Chennai', lat: 13.08, lng: 80.22 },
  { name: 'Vellore', lat: 12.91, lng: 79.13 },
  { name: 'Salem', lat: 11.66, lng: 78.15 },
  { name: 'Coimbatore (Kongu)', lat: 11.01, lng: 76.96 },
  { name: 'Tiruchirappalli', lat: 10.79, lng: 78.70 },
  { name: 'Madurai', lat: 9.93, lng: 78.12 },
  { name: 'Tirunelveli', lat: 8.71, lng: 77.75 },
];

export function TamilNaduMap({ tickets, onSelectTicket }: TamilNaduMapProps) {
  const [hovered, setHovered] = useState<Ticket | null>(null);

  const pinnedTickets = useMemo(
    () => tickets.filter((t) => typeof t.gps_lat === 'number' && typeof t.gps_lng === 'number'),
    [tickets]
  );

  return (
    <div className="rounded-lg border border-[#E2DDD5] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DDD5] pb-3">
        <div>
          <h3 className="font-serif text-base font-semibold text-slate-900">
            Tamil Nadu Distribution Map (Offline Vector)
          </h3>
          <p className="text-xs text-slate-600">
            Zero-tile SVG projection showing {pinnedTickets.length} geo-tagged tickets by severity
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" /> P1 Critical
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> P2 Major
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-500" /> P3 Minor
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 flex items-center justify-center rounded-md border border-[#E2DDD5] bg-[#F7F5F0] p-2">
          <svg
            viewBox="0 0 400 440"
            className="h-[340px] w-full max-w-[380px]"
            role="img"
            aria-label="Offline map of Tamil Nadu distribution fault pins"
          >
            {/* Simplified Tamil Nadu state silhouette */}
            <path
              d="M 285 38 L 352 48 L 350 115 L 330 165 L 312 215 L 308 265 L 278 295 L 252 340 L 208 395 L 182 418 L 152 395 L 142 335 L 118 282 L 82 248 L 62 195 L 95 162 L 152 130 L 205 102 L 245 62 Z"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="2"
            />
            {/* Grid lines */}
            <line x1="40" y1="140" x2="360" y2="140" stroke="#E2E8F0" strokeDasharray="3 3" />
            <line x1="40" y1="260" x2="360" y2="260" stroke="#E2E8F0" strokeDasharray="3 3" />
            <line x1="200" y1="30" x2="200" y2="415" stroke="#E2E8F0" strokeDasharray="3 3" />

            {/* Region labels */}
            {REGION_LABELS.map((r) => {
              const pt = project(r.lat, r.lng);
              return (
                <text
                  key={r.name}
                  x={pt.x}
                  y={pt.y + 12}
                  textAnchor="middle"
                  className="fill-slate-400 text-[9px] font-medium"
                >
                  {r.name}
                </text>
              );
            })}

            {/* Ticket pins */}
            {pinnedTickets.map((t) => {
              const pt = project(t.gps_lat!, t.gps_lng!);
              const fill =
                t.status === 'closed'
                  ? '#10B981'
                  : t.severity === 'P1'
                  ? '#DC2626'
                  : t.severity === 'P2'
                  ? '#D97706'
                  : '#475569';
              return (
                <g
                  key={t.id}
                  transform={`translate(${pt.x}, ${pt.y})`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHovered(t)}
                  onClick={() => onSelectTicket(t)}
                >
                  <circle r="7" fill={fill} stroke="#FFFFFF" strokeWidth="2" />
                  <title>{`${t.short_id} · ${t.location} (${t.severity})`}</title>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between space-y-3">
          {hovered ? (
            <div className="rounded-md border border-[#E2DDD5] bg-[#F7F5F0] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-slate-900">{hovered.short_id}</span>
                <Badge variant={hovered.severity === 'P1' ? 'p1' : hovered.severity === 'P2' ? 'p2' : 'p3'}>
                  {hovered.severity}
                </Badge>
              </div>
              <p className="mt-1.5 font-medium text-slate-900">{hovered.location}</p>
              <p className="mt-0.5 text-slate-600">
                {hovered.equipment} · {hovered.fault_type}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">{hovered.severity_reason}</p>
              <button
                type="button"
                onClick={() => onSelectTicket(hovered)}
                className="mt-2.5 min-h-[36px] rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-800 hover:bg-slate-50"
              >
                Open audit drawer
              </button>
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-[#E2DDD5] p-4 text-xs text-slate-500">
              Hover or click any pin on the map to inspect fault location and open the Audit Diff Drawer.
            </div>
          )}

          <div className="max-h-[210px] space-y-1.5 overflow-y-auto pr-1">
            {pinnedTickets.slice(0, 8).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTicket(t)}
                className="flex w-full items-center justify-between rounded border border-[#E2DDD5] bg-white px-2.5 py-2 text-left text-xs hover:bg-[#F7F5F0]"
              >
                <div className="min-w-0 truncate">
                  <span className="font-mono font-medium text-slate-800">{t.short_id}</span>{' '}
                  <span className="text-slate-600">{t.location}</span>
                </div>
                <Badge variant={t.severity === 'P1' ? 'p1' : t.severity === 'P2' ? 'p2' : 'p3'}>
                  {t.severity}
                </Badge>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
