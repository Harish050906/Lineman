import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import type { AuditLogEntry } from '@linekural/shared';

export function appendAuditLog(
  db: Database.Database,
  params: {
    entity: string;
    entity_id: string;
    action: string;
    actor: string;
    payload: Record<string, unknown>;
  }
): AuditLogEntry {
  const lastRow = db
    .prepare('SELECT hash FROM audit_log ORDER BY id DESC LIMIT 1')
    .get() as { hash: string } | undefined;

  const prevHash = lastRow?.hash ?? 'GENESIS';
  const payloadStr = JSON.stringify(params.payload);
  const hash = crypto.createHash('sha256').update(prevHash + payloadStr).digest('hex');
  const createdAt = new Date().toISOString();

  const info = db
    .prepare(
      'INSERT INTO audit_log (entity, entity_id, action, actor, payload, prev_hash, hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(params.entity, params.entity_id, params.action, params.actor, payloadStr, prevHash, hash, createdAt);

  return {
    id: Number(info.lastInsertRowid),
    entity: params.entity,
    entity_id: params.entity_id,
    action: params.action,
    actor: params.actor,
    payload: payloadStr,
    prev_hash: prevHash,
    hash,
    created_at: createdAt,
  };
}

export function getAuditLogsForEntity(db: Database.Database, entity: string, entityId: string): AuditLogEntry[] {
  return db
    .prepare('SELECT * FROM audit_log WHERE entity = ? AND entity_id = ? ORDER BY id ASC')
    .all(entity, entityId) as AuditLogEntry[];
}

export function verifyAuditChain(db: Database.Database): {
  valid: boolean;
  totalEntries: number;
  brokenAtId: number | null;
} {
  const rows = db.prepare('SELECT * FROM audit_log ORDER BY id ASC').all() as AuditLogEntry[];
  let expectedPrevHash = 'GENESIS';

  for (const row of rows) {
    if (row.prev_hash !== expectedPrevHash) {
      return { valid: false, totalEntries: rows.length, brokenAtId: row.id };
    }
    const recomputed = crypto.createHash('sha256').update(row.prev_hash + row.payload).digest('hex');
    if (recomputed !== row.hash) {
      return { valid: false, totalEntries: rows.length, brokenAtId: row.id };
    }
    expectedPrevHash = row.hash;
  }

  return { valid: true, totalEntries: rows.length, brokenAtId: null };
}
