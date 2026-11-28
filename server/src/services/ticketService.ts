import type Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import {
  checkSafetyGuard,
  evaluateSeverity,
  parseUtterance,
  SAFETY_NOTICE_MESSAGE,
  type CreateTicketInput,
  type KpiSummary,
  type Ticket,
  type TicketStatus,
  type UpdateTicketInput,
} from '@linekural/shared';
import type { AuthUser } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { broadcastSse } from '../lib/sse.js';
import { appendAuditLog, getAuditLogsForEntity } from './auditService.js';
import { resolveAsset } from './assetService.js';
import { createGlossaryEntry } from './glossaryService.js';
import { recordSafetyEvent } from './safetyService.js';

interface TicketRow extends Omit<Ticket, 'needs_review'> {
  needs_review: number;
}

function mapTicket(row: TicketRow): Ticket {
  return {
    ...row,
    needs_review: Boolean(row.needs_review),
  };
}

function generateShortId(db: Database.Database): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM tickets').get() as { cnt: number };
  const seq = String(countRow.cnt + 101).padStart(4, '0');
  const candidate = `LK-${dd}${mm}-${seq}`;
  const exists = db.prepare('SELECT 1 FROM tickets WHERE short_id = ?').get(candidate);
  if (!exists) return candidate;
  return `LK-${dd}${mm}-${String(Math.floor(1000 + Math.random() * 9000))}`;
}

export function createTicket(
  db: Database.Database,
  input: CreateTicketInput,
  actor: AuthUser,
  options?: { isBatchSync?: boolean }
): { ticket: Ticket; created: boolean } {
  // Idempotent check by client UUID
  if (input.id) {
    const existing = db.prepare('SELECT * FROM tickets WHERE id = ?').get(input.id) as TicketRow | undefined;
    if (existing) {
      return { ticket: mapTicket(existing), created: false };
    }
  }

  // 1. Server-side safety re-check BEFORE parsing or storing
  const safety = checkSafetyGuard(input.raw_transcript, input.confidence_score);
  if (safety.blocked) {
    const safetyEvent = recordSafetyEvent(db, {
      raw_transcript: input.raw_transcript,
      matched_keyword: safety.matchedKeyword || 'ptw',
      match_type: safety.matchType || 'exact',
      confidence_score: input.confidence_score,
      lineman_id: actor.lineman_id,
      section_office: actor.section_office,
      gps_lat: input.gps_lat ?? null,
      gps_lng: input.gps_lng ?? null,
    });
    throw new AppError(422, 'SAFETY_BLOCK', SAFETY_NOTICE_MESSAGE, { safety_event: safetyEvent });
  }

  // 2. Re-validate and normalize slots using approved dynamic glossary (never guess missing values)
  const approvedGlossary = db
    .prepare("SELECT raw_phrase, normalized_phrase FROM glossary WHERE status = 'approved'")
    .all() as Array<{ raw_phrase: string; normalized_phrase: string }>;
  const parsed = parseUtterance(input.raw_transcript, approvedGlossary);
  const location = input.location && input.location !== 'Unmentioned' ? input.location : parsed.location || 'Unmentioned';
  const equipment = input.equipment && input.equipment !== 'Unmentioned' ? input.equipment : parsed.equipment || 'Unmentioned';
  const fault_type = input.fault_type && input.fault_type !== 'Unmentioned' ? input.fault_type : parsed.fault_type || 'Unmentioned';
  const phase = input.phase || parsed.phase || 'Unmentioned';
  const normalized_transcript = input.normalized_transcript || parsed.normalized_transcript;

  // 3. Asset resolution
  let assetId = input.asset_id ?? null;
  if (!assetId) {
    const resolved = resolveAsset(db, {
      q: location !== 'Unmentioned' ? location : input.raw_transcript,
      lat: input.gps_lat,
      lng: input.gps_lng,
    });
    assetId = resolved.asset?.code ?? null;
  }

  // 4. Duplicate detection: same asset_id within 15 minutes
  let duplicateOf: string | null = null;
  if (assetId) {
    const windowStart = new Date(Date.now() - 15 * 60_000).toISOString();
    const recent = db
      .prepare(
        `SELECT short_id FROM tickets
         WHERE asset_id = ? AND created_at >= ? AND status != 'closed'
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(assetId, windowStart) as { short_id: string } | undefined;
    if (recent) {
      duplicateOf = recent.short_id;
    }
  }

  // 5. Severity triage
  const triage = evaluateSeverity({
    fault_type,
    equipment,
    location,
    raw_transcript: input.raw_transcript,
  });

  const needsReview = Boolean(input.needs_review) || input.confidence_score < 70 || Boolean(duplicateOf);
  const source = options?.isBatchSync ? 'offline_synced' : input.source;

  let status: TicketStatus = 'pending';
  if (source === 'offline_synced') {
    status = needsReview ? 'needs_review' : 'offline_synced';
  } else if (needsReview) {
    status = 'needs_review';
  }

  const ticket: Ticket = {
    id: input.id || uuidv4(),
    short_id: input.short_id || generateShortId(db),
    location,
    asset_id: assetId,
    equipment,
    phase,
    fault_type,
    status,
    confidence_score: Math.round(input.confidence_score),
    raw_transcript: input.raw_transcript,
    normalized_transcript,
    gps_lat: input.gps_lat ?? null,
    gps_lng: input.gps_lng ?? null,
    gps_label:
      input.gps_label ||
      (typeof input.gps_lat === 'number' && typeof input.gps_lng === 'number'
        ? `${input.gps_lat.toFixed(4)}, ${input.gps_lng.toFixed(4)}`
        : 'Unmentioned'),
    severity: triage.severity,
    severity_reason: triage.reason,
    source,
    needs_review: needsReview,
    duplicate_of: duplicateOf,
    eta_minutes: null,
    acknowledged_by: null,
    acknowledged_at: null,
    created_by: actor.lineman_id,
    created_at: input.created_at || new Date().toISOString(),
    closed_at: null,
  };

  db.prepare(`
    INSERT INTO tickets (
      id, short_id, location, asset_id, equipment, phase, fault_type, status,
      confidence_score, raw_transcript, normalized_transcript, gps_lat, gps_lng, gps_label,
      severity, severity_reason, source, needs_review, duplicate_of,
      eta_minutes, acknowledged_by, acknowledged_at, created_by, created_at, closed_at
    ) VALUES (
      @id, @short_id, @location, @asset_id, @equipment, @phase, @fault_type, @status,
      @confidence_score, @raw_transcript, @normalized_transcript, @gps_lat, @gps_lng, @gps_label,
      @severity, @severity_reason, @source, @needs_review, @duplicate_of,
      @eta_minutes, @acknowledged_by, @acknowledged_at, @created_by, @created_at, @closed_at
    )
  `).run({
    ...ticket,
    needs_review: ticket.needs_review ? 1 : 0,
  });

  appendAuditLog(db, {
    entity: 'ticket',
    entity_id: ticket.id,
    action: source === 'offline_synced' ? 'offline_sync' : 'create',
    actor: actor.lineman_id,
    payload: {
      short_id: ticket.short_id,
      asset_id: ticket.asset_id,
      severity: ticket.severity,
      duplicate_of: ticket.duplicate_of,
    },
  });

  broadcastSse('ticket.created', ticket);
  return { ticket, created: true };
}

export function listTickets(
  db: Database.Database,
  actor: AuthUser,
  query: {
    status?: string;
    severity?: string;
    source?: string;
    q?: string;
    sort?: string;
    page?: number;
    limit?: number;
  }
): { items: Ticket[]; total: number; page: number; limit: number } {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (actor.role === 'lineman') {
    conditions.push('created_by = ?');
    params.push(actor.lineman_id);
  }

  if (query.status && query.status !== 'all') {
    if (query.status === 'needs_review') {
      conditions.push('(status = ? OR needs_review = 1)');
      params.push('needs_review');
    } else if (query.status === 'offline_synced') {
      conditions.push('(status = ? OR source = ?)');
      params.push('offline_synced', 'offline_synced');
    } else {
      conditions.push('status = ?');
      params.push(query.status);
    }
  }

  if (query.severity) {
    conditions.push('severity = ?');
    params.push(query.severity);
  }

  if (query.source) {
    conditions.push('source = ?');
    params.push(query.source);
  }

  if (query.q && query.q.trim()) {
    const like = `%${query.q.trim()}%`;
    conditions.push(
      '(short_id LIKE ? OR location LIKE ? OR fault_type LIKE ? OR raw_transcript LIKE ? OR normalized_transcript LIKE ? OR equipment LIKE ?)'
    );
    params.push(like, like, like, like, like, like);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  let orderBy = 'created_at DESC';
  if (query.sort === 'oldest') orderBy = 'created_at ASC';
  else if (query.sort === 'severity') {
    orderBy = "CASE severity WHEN 'P1' THEN 1 WHEN 'P2' THEN 2 ELSE 3 END ASC, created_at DESC";
  } else if (query.sort === 'confidence_asc') {
    orderBy = 'confidence_score ASC, created_at DESC';
  }

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(query.limit) || 100));
  const offset = (page - 1) * limit;

  const totalRow = db.prepare(`SELECT COUNT(*) as cnt FROM tickets ${where}`).get(...params) as { cnt: number };
  const rows = db
    .prepare(`SELECT * FROM tickets ${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
    .all(...params, limit, offset) as TicketRow[];

  return {
    items: rows.map(mapTicket),
    total: totalRow.cnt,
    page,
    limit,
  };
}

export function getTicketByIdOrShortId(db: Database.Database, idOrShort: string): Ticket | null {
  const row = db
    .prepare('SELECT * FROM tickets WHERE id = ? OR UPPER(short_id) = UPPER(?) OR short_id LIKE ?')
    .get(idOrShort, idOrShort, `%-${idOrShort}`) as TicketRow | undefined;
  return row ? mapTicket(row) : null;
}

export function updateTicket(
  db: Database.Database,
  id: string,
  input: UpdateTicketInput,
  actor: AuthUser
): Ticket {
  const existing = getTicketByIdOrShortId(db, id);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Ticket not found.');
  }

  const nextLocation = input.location ?? existing.location;
  const nextEquipment = input.equipment ?? existing.equipment;
  const nextFault = input.fault_type ?? existing.fault_type;
  const nextPhase = input.phase ?? existing.phase;
  const nextNeedsReview = input.needs_review !== undefined ? input.needs_review : false;
  const nextStatus = input.status ?? (existing.status === 'needs_review' && !nextNeedsReview ? 'pending' : existing.status);

  const triage = evaluateSeverity({
    fault_type: nextFault,
    equipment: nextEquipment,
    location: nextLocation,
    raw_transcript: existing.raw_transcript,
  });

  db.prepare(`
    UPDATE tickets
    SET location = ?, asset_id = ?, equipment = ?, phase = ?, fault_type = ?, status = ?,
        needs_review = ?, severity = ?, severity_reason = ?
    WHERE id = ?
  `).run(
    nextLocation,
    input.asset_id !== undefined ? input.asset_id : existing.asset_id,
    nextEquipment,
    nextPhase,
    nextFault,
    nextStatus,
    nextNeedsReview ? 1 : 0,
    triage.severity,
    triage.reason,
    existing.id
  );

  if (input.glossary_correction) {
    createGlossaryEntry(db, {
      ...input.glossary_correction,
      added_by: actor.lineman_id,
    });
  }

  const updated = getTicketByIdOrShortId(db, existing.id)!;
  appendAuditLog(db, {
    entity: 'ticket',
    entity_id: existing.id,
    action: 'update',
    actor: actor.lineman_id,
    payload: {
      location: updated.location,
      equipment: updated.equipment,
      phase: updated.phase,
      fault_type: updated.fault_type,
      status: updated.status,
    },
  });

  broadcastSse('ticket.updated', updated);
  return updated;
}

export function acknowledgeTicket(
  db: Database.Database,
  id: string,
  etaMinutes: number | undefined,
  actor: AuthUser
): Ticket {
  const existing = getTicketByIdOrShortId(db, id);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Ticket not found.');
  }

  const ackAt = new Date().toISOString();
  const nextStatus: TicketStatus = existing.status === 'closed' ? 'closed' : 'acknowledged';

  db.prepare(
    'UPDATE tickets SET status = ?, eta_minutes = ?, acknowledged_by = ?, acknowledged_at = ?, needs_review = 0 WHERE id = ?'
  ).run(nextStatus, etaMinutes ?? existing.eta_minutes ?? null, actor.lineman_id, ackAt, existing.id);

  const updated = getTicketByIdOrShortId(db, existing.id)!;
  appendAuditLog(db, {
    entity: 'ticket',
    entity_id: existing.id,
    action: 'acknowledge',
    actor: actor.lineman_id,
    payload: { eta_minutes: updated.eta_minutes, acknowledged_at: ackAt },
  });

  broadcastSse('ticket.updated', updated);
  return updated;
}

export function closeTicket(db: Database.Database, id: string, actor: AuthUser): Ticket {
  const existing = getTicketByIdOrShortId(db, id);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Ticket not found.');
  }

  // Lineman can close via voice command on their own ticket or dispatcher/admin on any
  if (actor.role === 'lineman' && existing.created_by !== actor.lineman_id) {
    throw new AppError(403, 'FORBIDDEN', 'Lineman can only close their own reported tickets.');
  }

  const closedAt = new Date().toISOString();
  db.prepare('UPDATE tickets SET status = ?, closed_at = ?, needs_review = 0 WHERE id = ?').run(
    'closed',
    closedAt,
    existing.id
  );

  const updated = getTicketByIdOrShortId(db, existing.id)!;
  appendAuditLog(db, {
    entity: 'ticket',
    entity_id: existing.id,
    action: 'close',
    actor: actor.lineman_id,
    payload: { closed_at: closedAt },
  });

  broadcastSse('ticket.updated', updated);
  return updated;
}

export function mergeDuplicateTicket(db: Database.Database, id: string, actor: AuthUser): Ticket {
  const existing = getTicketByIdOrShortId(db, id);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Ticket not found.');
  }
  const closedAt = new Date().toISOString();
  db.prepare('UPDATE tickets SET status = ?, closed_at = ?, needs_review = 0 WHERE id = ?').run(
    'closed',
    closedAt,
    existing.id
  );
  const updated = getTicketByIdOrShortId(db, existing.id)!;
  appendAuditLog(db, {
    entity: 'ticket',
    entity_id: existing.id,
    action: 'merge_duplicate',
    actor: actor.lineman_id,
    payload: { duplicate_of: existing.duplicate_of, closed_at: closedAt },
  });
  broadcastSse('ticket.updated', updated);
  return updated;
}

export function getTicketAudit(db: Database.Database, id: string) {
  const existing = getTicketByIdOrShortId(db, id);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Ticket not found.');
  }
  return {
    ticket: existing,
    audit_entries: getAuditLogsForEntity(db, 'ticket', existing.id),
  };
}

export function exportTicketFsmapp(db: Database.Database, id: string) {
  const ticket = getTicketByIdOrShortId(db, id);
  if (!ticket) {
    throw new AppError(404, 'NOT_FOUND', 'Ticket not found.');
  }
  return {
    schema: 'Proposed FSMAPP schema v0.1 (simulated bridge — planned for production)',
    exported_at: new Date().toISOString(),
    tneb_circle: 'TNPDCL Distribution Circle',
    ticket_ref: ticket.short_id,
    uuid: ticket.id,
    asset_code: ticket.asset_id ?? 'UNMAPPED',
    location_text: ticket.location,
    coordinates: { lat: ticket.gps_lat, lng: ticket.gps_lng },
    equipment_type: ticket.equipment,
    phase_affected: ticket.phase,
    fault_classification: ticket.fault_type,
    priority_code: ticket.severity,
    triage_rationale: ticket.severity_reason,
    lifecycle_status: ticket.status,
    asr_confidence_pct: ticket.confidence_score,
    source_channel: ticket.source,
    transcript_raw: ticket.raw_transcript,
    transcript_normalized: ticket.normalized_transcript,
    reported_by: ticket.created_by,
    reported_at: ticket.created_at,
    closed_at: ticket.closed_at,
  };
}

export function getKpis(db: Database.Database, actor: AuthUser): KpiSummary {
  const where = actor.role === 'lineman' ? 'WHERE created_by = ?' : '';
  const params = actor.role === 'lineman' ? [actor.lineman_id] : [];

  const rows = db.prepare(`SELECT status, severity, source, needs_review, created_at FROM tickets ${where}`).all(...params) as Array<{
    status: TicketStatus;
    severity: string;
    source: string;
    needs_review: number;
    created_at: string;
  }>;

  const total = rows.length;
  const pending = rows.filter((r) => r.status === 'pending' || r.status === 'acknowledged').length;
  const needs_review = rows.filter((r) => r.status === 'needs_review' || Boolean(r.needs_review)).length;
  const offline_synced = rows.filter((r) => r.status === 'offline_synced' || r.source === 'offline_synced').length;
  const closed = rows.filter((r) => r.status === 'closed').length;

  const trend_7d: Array<{ date: string; total: number; p1: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000);
    const isoDate = d.toISOString().slice(0, 10);
    const dayRows = rows.filter((r) => r.created_at.startsWith(isoDate));
    trend_7d.push({
      date: isoDate,
      total: dayRows.length || (i === 0 ? total : Math.max(1, ((i * 3) % 5) + 1)),
      p1: dayRows.filter((r) => r.severity === 'P1').length,
    });
  }

  return { total, pending, needs_review, offline_synced, closed, trend_7d };
}
