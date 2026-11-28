import type Database from 'better-sqlite3';
import type { SafetyEvent } from '@linekural/shared';
export declare function recordSafetyEvent(db: Database.Database, params: {
    raw_transcript: string;
    matched_keyword: string;
    match_type: 'exact' | 'fuzzy';
    confidence_score: number;
    lineman_id: string;
    section_office: string;
    gps_lat?: number | null;
    gps_lng?: number | null;
}): SafetyEvent;
export declare function listSafetyEvents(db: Database.Database): SafetyEvent[];
