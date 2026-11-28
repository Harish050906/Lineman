import type Database from 'better-sqlite3';
import { type CreateTicketInput, type KpiSummary, type Ticket, type UpdateTicketInput } from '@linekural/shared';
import type { AuthUser } from '../middleware/auth.js';
export declare function createTicket(db: Database.Database, input: CreateTicketInput, actor: AuthUser, options?: {
    isBatchSync?: boolean;
}): {
    ticket: Ticket;
    created: boolean;
};
export declare function listTickets(db: Database.Database, actor: AuthUser, query: {
    status?: string;
    severity?: string;
    source?: string;
    q?: string;
    sort?: string;
    page?: number;
    limit?: number;
}): {
    items: Ticket[];
    total: number;
    page: number;
    limit: number;
};
export declare function getTicketByIdOrShortId(db: Database.Database, idOrShort: string): Ticket | null;
export declare function updateTicket(db: Database.Database, id: string, input: UpdateTicketInput, actor: AuthUser): Ticket;
export declare function acknowledgeTicket(db: Database.Database, id: string, etaMinutes: number | undefined, actor: AuthUser): Ticket;
export declare function closeTicket(db: Database.Database, id: string, actor: AuthUser): Ticket;
export declare function mergeDuplicateTicket(db: Database.Database, id: string, actor: AuthUser): Ticket;
export declare function getTicketAudit(db: Database.Database, id: string): {
    ticket: {
        status: "pending" | "acknowledged" | "needs_review" | "queued" | "offline_synced" | "closed";
        needs_review: boolean;
        id: string;
        short_id: string;
        location: string;
        asset_id: string | null;
        equipment: string;
        phase: "R" | "Y" | "B" | "Unmentioned";
        fault_type: string;
        confidence_score: number;
        raw_transcript: string;
        normalized_transcript: string;
        gps_lat: number | null;
        gps_lng: number | null;
        gps_label: string;
        severity: "P1" | "P2" | "P3";
        severity_reason: string;
        source: "offline_synced" | "voice" | "text";
        duplicate_of: string | null;
        created_by: string;
        created_at: string;
        closed_at: string | null;
        eta_minutes?: number | null | undefined;
        acknowledged_by?: string | null | undefined;
        acknowledged_at?: string | null | undefined;
    };
    audit_entries: {
        id: number;
        created_at: string;
        entity: string;
        entity_id: string;
        action: string;
        actor: string;
        payload: string;
        prev_hash: string;
        hash: string;
    }[];
};
export declare function exportTicketFsmapp(db: Database.Database, id: string): {
    schema: string;
    exported_at: string;
    tneb_circle: string;
    ticket_ref: string;
    uuid: string;
    asset_code: string;
    location_text: string;
    coordinates: {
        lat: number | null;
        lng: number | null;
    };
    equipment_type: string;
    phase_affected: "Y" | "R" | "B" | "Unmentioned";
    fault_classification: string;
    priority_code: "P1" | "P2" | "P3";
    triage_rationale: string;
    lifecycle_status: "pending" | "needs_review" | "acknowledged" | "queued" | "offline_synced" | "closed";
    asr_confidence_pct: number;
    source_channel: "text" | "offline_synced" | "voice";
    transcript_raw: string;
    transcript_normalized: string;
    reported_by: string;
    reported_at: string;
    closed_at: string | null;
};
export declare function getKpis(db: Database.Database, actor: AuthUser): KpiSummary;
