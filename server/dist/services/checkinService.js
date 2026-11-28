import { v4 as uuidv4 } from 'uuid';
import { appendAuditLog } from './auditService.js';
import { broadcastSse } from '../lib/sse.js';
export function recordCheckIn(db, params) {
    const entry = {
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
    db.prepare(`INSERT INTO checkins (id, lineman_id, lineman_name, section_office, status, trigger_type, location, gps_lat, gps_lng, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(entry.id, entry.lineman_id, entry.lineman_name, entry.section_office, entry.status, entry.trigger_type, entry.location, entry.gps_lat, entry.gps_lng, entry.notes, entry.created_at);
    appendAuditLog(db, {
        entity: 'checkin',
        entity_id: entry.id,
        action: entry.status,
        actor: entry.lineman_id,
        payload: { trigger_type: entry.trigger_type, location: entry.location },
    });
    if (entry.status === 'missed' || entry.status === 'sos') {
        broadcastSse('checkin.missed', entry);
    }
    else {
        broadcastSse('checkin.updated', entry);
    }
    return entry;
}
export function getCrewStatus(db) {
    const rows = db.prepare('SELECT * FROM checkins ORDER BY created_at DESC LIMIT 200').all();
    const seen = new Map();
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
