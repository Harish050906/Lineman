import type Database from 'better-sqlite3';
import type { CheckIn } from '@linekural/shared';
export declare function recordCheckIn(db: Database.Database, params: {
    lineman_id: string;
    lineman_name: string;
    section_office: string;
    status: 'ok' | 'due' | 'missed' | 'sos';
    trigger_type: 'periodic' | 'manual_sos' | 'fall_detected' | 'missed_timeout';
    location: string;
    gps_lat?: number | null;
    gps_lng?: number | null;
    notes?: string;
}): CheckIn;
export declare function getCrewStatus(db: Database.Database): {
    latestByCrew: CheckIn[];
    alerts: CheckIn[];
};
