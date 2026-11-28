import type Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import type { SafetyEvent } from '@linekural/shared';
import { appendAuditLog } from './auditService.js';
import { broadcastSse } from '../lib/sse.js';

export function recordSafetyEvent(
  db: Database.Database,
  params: {
    raw_transcript: string;
    matched_keyword: string;
    match_type: 'exact' | 'fuzzy';
    confidence_score: number;
    lineman_id: string;
    section_office: string;
    gps_lat?: number | null;
    gps_lng?: number | null;
  }
): SafetyEvent {
  const event: SafetyEvent = {
    id: `saf-${uuidv4().slice(0, 8)}`,
    raw_transcript: params.raw_transcript,
    matched_keyword: params.matched_keyword,
    match_type: params.match_type,
    confidence_score: params.confidence_score,
    lineman_id: params.lineman_id,
    section_office: params.section_office,
    gps_lat: params.gps_lat ?? null,
    gps_lng: params.gps_lng ?? null,
    created_at: new Date().toISOString(),
  };

  db.prepare(
    `INSERT INTO safety_events (id, raw_transcript, matched_keyword, match_type, confidence_score, lineman_id, section_office, gps_lat, gps_lng, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    event.id,
    event.raw_transcript,
    event.matched_keyword,
    event.match_type,
    event.confidence_score,
    event.lineman_id,
    event.section_office,
    event.gps_lat,
    event.gps_lng,
    event.created_at
  );

  appendAuditLog(db, {
    entity: 'safety_event',
    entity_id: event.id,
    action: 'safety_block',
    actor: params.lineman_id,
    payload: {
      matched_keyword: event.matched_keyword,
      match_type: event.match_type,
      confidence_score: event.confidence_score,
    },
  });

  broadcastSse('safety.event', event);
  return event;
}

export function listSafetyEvents(db: Database.Database): SafetyEvent[] {
  return db.prepare('SELECT * FROM safety_events ORDER BY created_at DESC LIMIT 100').all() as SafetyEvent[];
}
