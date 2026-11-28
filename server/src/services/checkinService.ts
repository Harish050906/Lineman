import type Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import type { CheckIn } from '@linekural/shared';
import { appendAuditLog } from './auditService.js';
import { broadcastSse } from '../lib/sse.js';

export function recordCheckIn(
  db: Database.Database,
  params: {
    lineman_id: string;
    lineman_name: string;
    section_office: string;
    status: 'ok' | 'due' | 'missed' | 'sos';
    trigger_type: 'periodic' | 'manual_sos' | 'fall_detected' | 'missed_timeout';
    location: string;
    gps_lat?: number | null;
    gps_lng?: number | null;
    notes?: string;
  }
): CheckIn {
  const entry: CheckIn = {
    id: `chk-${uuidv4().slice(0, 8)}`,
    lineman_id: params.lineman_id,
    lineman_name: params.lineman_name,
    section_office: params.section_office,
    status: params.status,
    trigger_type: params.trigger_type,
    location: params.location,
    gps_lat: params.gps_lat ?? null,
    gps_lng: params.gps_lng ?? null,
    notes: params.notes ?? null,
    created_at: new Date().toISOString(),
  };

  db.prepare(
    `INSERT INTO checkins (id, lineman_id, lineman_name, section_office, status, trigger_type, location, gps_lat, gps_lng, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entry.id,
    entry.lineman_id,
    entry.lineman_name,
    entry.section_office,
    entry.status,
    entry.trigger_type,
    entry.location,
    entry.gps_lat,
    entry.gps_lng,
    entry.notes,
    entry.created_at
  );

  appendAuditLog(db, {
    entity: 'checkin',
    entity_id: entry.id,
    action: entry.status,
    actor: entry.lineman_id,
    payload: { trigger_type: entry.trigger_type, location: entry.location },
  });

  if (entry.status === 'missed' || entry.status === 'sos') {
    broadcastSse('checkin.missed', entry);
  } else {
    broadcastSse('checkin.updated', entry);
  }

  return entry;
}

export function getCrewStatus(db: Database.Database): {
  latestByCrew: CheckIn[];
  alerts: CheckIn[];
} {
  const rows = db.prepare('SELECT * FROM checkins ORDER BY created_at DESC LIMIT 200').all() as CheckIn[];
  const seen = new Map<string, CheckIn>();
  for (const r of rows) {
    if (!seen.has(r.lineman_id)) {
      seen.set(r.lineman_id, r);
    }
  }
  const alerts = rows.filter((r) => r.status === 'missed' || r.status === 'sos').slice(0, 25);
  return {
    latestByCrew: Array.from(seen.values()),
    alerts,
  };
}
