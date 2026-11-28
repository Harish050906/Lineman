import crypto from 'node:crypto';
export function appendAuditLog(db, params) {
    const lastRow = db
        .prepare('SELECT hash FROM audit_log ORDER BY id DESC LIMIT 1')
        .get();
    const prevHash = lastRow?.hash ?? 'GENESIS';
    const payloadStr = JSON.stringify(params.payload);
    const hash = crypto.createHash('sha256').update(prevHash + payloadStr).digest('hex');
    const createdAt = new Date().toISOString();
    const info = db
        .prepare('INSERT INTO audit_log (entity, entity_id, action, actor, payload, prev_hash, hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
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
export function getAuditLogsForEntity(db, entity, entityId) {
    return db
        .prepare('SELECT * FROM audit_log WHERE entity = ? AND entity_id = ? ORDER BY id ASC')
        .all(entity, entityId);
}
export function verifyAuditChain(db) {
    const rows = db.prepare('SELECT * FROM audit_log ORDER BY id ASC').all();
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
