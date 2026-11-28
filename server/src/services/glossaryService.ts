import type Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import type { GlossaryEntry } from '@linekural/shared';
import { AppError } from '../middleware/errorHandler.js';
import { appendAuditLog } from './auditService.js';

export function listGlossary(db: Database.Database, status?: string): GlossaryEntry[] {
  if (status) {
    return db
      .prepare('SELECT * FROM glossary WHERE status = ? ORDER BY created_at DESC')
      .all(status) as GlossaryEntry[];
  }
  return db.prepare('SELECT * FROM glossary ORDER BY created_at DESC').all() as GlossaryEntry[];
}

export function createGlossaryEntry(
  db: Database.Database,
  params: { raw_phrase: string; normalized_phrase: string; region: string; added_by: string }
): GlossaryEntry {
  const entry: GlossaryEntry = {
    id: `gls-${uuidv4().slice(0, 8)}`,
    raw_phrase: params.raw_phrase.trim(),
    normalized_phrase: params.normalized_phrase.trim(),
    region: params.region.trim() || 'Tamil Nadu',
    added_by: params.added_by,
    status: 'pending',
    created_at: new Date().toISOString(),
  };

  db.prepare(
    'INSERT INTO glossary (id, raw_phrase, normalized_phrase, region, added_by, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(
    entry.id,
    entry.raw_phrase,
    entry.normalized_phrase,
    entry.region,
    entry.added_by,
    entry.status,
    entry.created_at
  );

  appendAuditLog(db, {
    entity: 'glossary',
    entity_id: entry.id,
    action: 'create',
    actor: params.added_by,
    payload: { raw_phrase: entry.raw_phrase, normalized_phrase: entry.normalized_phrase },
  });

  return entry;
}

export function updateGlossaryStatus(
  db: Database.Database,
  id: string,
  status: 'approved' | 'rejected',
  actor: string
): GlossaryEntry {
  const existing = db.prepare('SELECT * FROM glossary WHERE id = ?').get(id) as GlossaryEntry | undefined;
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Glossary entry not found.');
  }

  db.prepare('UPDATE glossary SET status = ? WHERE id = ?').run(status, id);
  const updated = db.prepare('SELECT * FROM glossary WHERE id = ?').get(id) as GlossaryEntry;

  appendAuditLog(db, {
    entity: 'glossary',
    entity_id: id,
    action: `glossary_${status}`,
    actor,
    payload: { raw_phrase: existing.raw_phrase, status },
  });

  return updated;
}
