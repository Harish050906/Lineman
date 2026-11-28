import type Database from 'better-sqlite3';
import type { GlossaryEntry } from '@linekural/shared';
export declare function listGlossary(db: Database.Database, status?: string): GlossaryEntry[];
export declare function createGlossaryEntry(db: Database.Database, params: {
    raw_phrase: string;
    normalized_phrase: string;
    region: string;
    added_by: string;
}): GlossaryEntry;
export declare function updateGlossaryStatus(db: Database.Database, id: string, status: 'approved' | 'rejected', actor: string): GlossaryEntry;
