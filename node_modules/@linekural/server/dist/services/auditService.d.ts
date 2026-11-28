import type Database from 'better-sqlite3';
import type { AuditLogEntry } from '@linekural/shared';
export declare function appendAuditLog(db: Database.Database, params: {
    entity: string;
    entity_id: string;
    action: string;
    actor: string;
    payload: Record<string, unknown>;
}): AuditLogEntry;
export declare function getAuditLogsForEntity(db: Database.Database, entity: string, entityId: string): AuditLogEntry[];
export declare function verifyAuditChain(db: Database.Database): {
    valid: boolean;
    totalEntries: number;
    brokenAtId: number | null;
};
