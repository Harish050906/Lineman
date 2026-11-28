import { v4 as uuidv4 } from 'uuid';
import { AppError } from '../middleware/errorHandler.js';
import { appendAuditLog } from './auditService.js';
export function listGlossary(db, status) {
    if (status) {
        return db
            .prepare('SELECT * FROM glossary WHERE status = ? ORDER BY created_at DESC')
            .all(status);
    }
    return db.prepare('SELECT * FROM glossary ORDER BY created_at DESC').all();
}
export function createGlossaryEntry(db, params) {
    const entry = {
        id: `gls-${uuidv4().slice(0, 8)}`,
        raw_phrase: params.raw_phrase.trim(),
        normalized_phrase: params.normalized_phrase.trim(),
        region: params.region.trim() || 'Tamil Nadu',
        added_by: params.added_by,
        status: 'pending',
        created_at: new Date().toISOString(),
    };
    db.prepare('INSERT INTO glossary (id, raw_phrase, normalized_phrase, region, added_by, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(entry.id, entry.raw_phrase, entry.normalized_phrase, entry.region, entry.added_by, entry.status, entry.created_at);
    appendAuditLog(db, {
        entity: 'glossary',
        entity_id: entry.id,
        action: 'create',
        actor: params.added_by,
        payload: { raw_phrase: entry.raw_phrase, normalized_phrase: entry.normalized_phrase },
    });
    return entry;
}
export function updateGlossaryStatus(db, id, status, actor) {
    const existing = db.prepare('SELECT * FROM glossary WHERE id = ?').get(id);
    if (!existing) {
        throw new AppError(404, 'NOT_FOUND', 'Glossary entry not found.');
    }
    db.prepare('UPDATE glossary SET status = ? WHERE id = ?').run(status, id);
    const updated = db.prepare('SELECT * FROM glossary WHERE id = ?').get(id);
    appendAuditLog(db, {
        entity: 'glossary',
        entity_id: id,
        action: `glossary_${status}`,
        actor,
        payload: { raw_phrase: existing.raw_phrase, status },
    });
    return updated;
}
