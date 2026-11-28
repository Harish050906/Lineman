import { z } from 'zod';
export declare const RoleSchema: z.ZodEnum<["lineman", "dispatcher", "admin"]>;
export type Role = z.infer<typeof RoleSchema>;
export declare const PhaseSchema: z.ZodEnum<["R", "Y", "B", "Unmentioned"]>;
export type Phase = z.infer<typeof PhaseSchema>;
export declare const TicketStatusSchema: z.ZodEnum<["pending", "acknowledged", "needs_review", "queued", "offline_synced", "closed"]>;
export type TicketStatus = z.infer<typeof TicketStatusSchema>;
export declare const SeveritySchema: z.ZodEnum<["P1", "P2", "P3"]>;
export type Severity = z.infer<typeof SeveritySchema>;
export declare const TicketSourceSchema: z.ZodEnum<["voice", "offline_synced", "text"]>;
export type TicketSource = z.infer<typeof TicketSourceSchema>;
export declare const UserSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    lineman_id: z.ZodString;
    role: z.ZodEnum<["lineman", "dispatcher", "admin"]>;
    section_office: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
    name: string;
    lineman_id: string;
    role: "lineman" | "dispatcher" | "admin";
    section_office: string;
}, {
    id: string;
    name: string;
    lineman_id: string;
    role: "lineman" | "dispatcher" | "admin";
    section_office: string;
}>;
export type User = z.infer<typeof UserSchema>;
export declare const TicketSchema: z.ZodObject<{
    id: z.ZodString;
    short_id: z.ZodString;
    location: z.ZodString;
    asset_id: z.ZodNullable<z.ZodString>;
    equipment: z.ZodString;
    phase: z.ZodEnum<["R", "Y", "B", "Unmentioned"]>;
    fault_type: z.ZodString;
    status: z.ZodEnum<["pending", "acknowledged", "needs_review", "queued", "offline_synced", "closed"]>;
    confidence_score: z.ZodNumber;
    raw_transcript: z.ZodString;
    normalized_transcript: z.ZodString;
    gps_lat: z.ZodNullable<z.ZodNumber>;
    gps_lng: z.ZodNullable<z.ZodNumber>;
    gps_label: z.ZodString;
    severity: z.ZodEnum<["P1", "P2", "P3"]>;
    severity_reason: z.ZodString;
    source: z.ZodEnum<["voice", "offline_synced", "text"]>;
    needs_review: z.ZodBoolean;
    duplicate_of: z.ZodNullable<z.ZodString>;
    eta_minutes: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    acknowledged_by: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    acknowledged_at: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    created_by: z.ZodString;
    created_at: z.ZodString;
    closed_at: z.ZodNullable<z.ZodString>;
}, "strip", z.ZodTypeAny, {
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
}, {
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
}>;
export type Ticket = z.infer<typeof TicketSchema>;
export declare const CreateTicketInputSchema: z.ZodObject<{
    id: z.ZodOptional<z.ZodString>;
    short_id: z.ZodOptional<z.ZodString>;
    location: z.ZodDefault<z.ZodString>;
    asset_id: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    equipment: z.ZodDefault<z.ZodString>;
    phase: z.ZodDefault<z.ZodEnum<["R", "Y", "B", "Unmentioned"]>>;
    fault_type: z.ZodDefault<z.ZodString>;
    confidence_score: z.ZodNumber;
    raw_transcript: z.ZodString;
    normalized_transcript: z.ZodOptional<z.ZodString>;
    gps_lat: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    gps_lng: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    gps_label: z.ZodOptional<z.ZodString>;
    source: z.ZodDefault<z.ZodEnum<["voice", "offline_synced", "text"]>>;
    needs_review: z.ZodOptional<z.ZodBoolean>;
    created_at: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    location: string;
    equipment: string;
    phase: "R" | "Y" | "B" | "Unmentioned";
    fault_type: string;
    confidence_score: number;
    raw_transcript: string;
    source: "offline_synced" | "voice" | "text";
    needs_review?: boolean | undefined;
    id?: string | undefined;
    short_id?: string | undefined;
    asset_id?: string | null | undefined;
    normalized_transcript?: string | undefined;
    gps_lat?: number | null | undefined;
    gps_lng?: number | null | undefined;
    gps_label?: string | undefined;
    created_at?: string | undefined;
}, {
    confidence_score: number;
    raw_transcript: string;
    needs_review?: boolean | undefined;
    id?: string | undefined;
    short_id?: string | undefined;
    location?: string | undefined;
    asset_id?: string | null | undefined;
    equipment?: string | undefined;
    phase?: "R" | "Y" | "B" | "Unmentioned" | undefined;
    fault_type?: string | undefined;
    normalized_transcript?: string | undefined;
    gps_lat?: number | null | undefined;
    gps_lng?: number | null | undefined;
    gps_label?: string | undefined;
    source?: "offline_synced" | "voice" | "text" | undefined;
    created_at?: string | undefined;
}>;
export type CreateTicketInput = z.infer<typeof CreateTicketInputSchema>;
export declare const BatchCreateTicketsSchema: z.ZodObject<{
    tickets: z.ZodArray<z.ZodObject<{
        id: z.ZodOptional<z.ZodString>;
        short_id: z.ZodOptional<z.ZodString>;
        location: z.ZodDefault<z.ZodString>;
        asset_id: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        equipment: z.ZodDefault<z.ZodString>;
        phase: z.ZodDefault<z.ZodEnum<["R", "Y", "B", "Unmentioned"]>>;
        fault_type: z.ZodDefault<z.ZodString>;
        confidence_score: z.ZodNumber;
        raw_transcript: z.ZodString;
        normalized_transcript: z.ZodOptional<z.ZodString>;
        gps_lat: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
        gps_lng: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
        gps_label: z.ZodOptional<z.ZodString>;
        source: z.ZodDefault<z.ZodEnum<["voice", "offline_synced", "text"]>>;
        needs_review: z.ZodOptional<z.ZodBoolean>;
        created_at: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        location: string;
        equipment: string;
        phase: "R" | "Y" | "B" | "Unmentioned";
        fault_type: string;
        confidence_score: number;
        raw_transcript: string;
        source: "offline_synced" | "voice" | "text";
        needs_review?: boolean | undefined;
        id?: string | undefined;
        short_id?: string | undefined;
        asset_id?: string | null | undefined;
        normalized_transcript?: string | undefined;
        gps_lat?: number | null | undefined;
        gps_lng?: number | null | undefined;
        gps_label?: string | undefined;
        created_at?: string | undefined;
    }, {
        confidence_score: number;
        raw_transcript: string;
        needs_review?: boolean | undefined;
        id?: string | undefined;
        short_id?: string | undefined;
        location?: string | undefined;
        asset_id?: string | null | undefined;
        equipment?: string | undefined;
        phase?: "R" | "Y" | "B" | "Unmentioned" | undefined;
        fault_type?: string | undefined;
        normalized_transcript?: string | undefined;
        gps_lat?: number | null | undefined;
        gps_lng?: number | null | undefined;
        gps_label?: string | undefined;
        source?: "offline_synced" | "voice" | "text" | undefined;
        created_at?: string | undefined;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    tickets: {
        location: string;
        equipment: string;
        phase: "R" | "Y" | "B" | "Unmentioned";
        fault_type: string;
        confidence_score: number;
        raw_transcript: string;
        source: "offline_synced" | "voice" | "text";
        needs_review?: boolean | undefined;
        id?: string | undefined;
        short_id?: string | undefined;
        asset_id?: string | null | undefined;
        normalized_transcript?: string | undefined;
        gps_lat?: number | null | undefined;
        gps_lng?: number | null | undefined;
        gps_label?: string | undefined;
        created_at?: string | undefined;
    }[];
}, {
    tickets: {
        confidence_score: number;
        raw_transcript: string;
        needs_review?: boolean | undefined;
        id?: string | undefined;
        short_id?: string | undefined;
        location?: string | undefined;
        asset_id?: string | null | undefined;
        equipment?: string | undefined;
        phase?: "R" | "Y" | "B" | "Unmentioned" | undefined;
        fault_type?: string | undefined;
        normalized_transcript?: string | undefined;
        gps_lat?: number | null | undefined;
        gps_lng?: number | null | undefined;
        gps_label?: string | undefined;
        source?: "offline_synced" | "voice" | "text" | undefined;
        created_at?: string | undefined;
    }[];
}>;
export declare const UpdateTicketInputSchema: z.ZodObject<{
    location: z.ZodOptional<z.ZodString>;
    asset_id: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    equipment: z.ZodOptional<z.ZodString>;
    phase: z.ZodOptional<z.ZodEnum<["R", "Y", "B", "Unmentioned"]>>;
    fault_type: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodEnum<["pending", "acknowledged", "needs_review", "queued", "offline_synced", "closed"]>>;
    needs_review: z.ZodOptional<z.ZodBoolean>;
    glossary_correction: z.ZodOptional<z.ZodObject<{
        raw_phrase: z.ZodString;
        normalized_phrase: z.ZodString;
        region: z.ZodDefault<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        raw_phrase: string;
        normalized_phrase: string;
        region: string;
    }, {
        raw_phrase: string;
        normalized_phrase: string;
        region?: string | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    status?: "pending" | "acknowledged" | "needs_review" | "queued" | "offline_synced" | "closed" | undefined;
    needs_review?: boolean | undefined;
    location?: string | undefined;
    asset_id?: string | null | undefined;
    equipment?: string | undefined;
    phase?: "R" | "Y" | "B" | "Unmentioned" | undefined;
    fault_type?: string | undefined;
    glossary_correction?: {
        raw_phrase: string;
        normalized_phrase: string;
        region: string;
    } | undefined;
}, {
    status?: "pending" | "acknowledged" | "needs_review" | "queued" | "offline_synced" | "closed" | undefined;
    needs_review?: boolean | undefined;
    location?: string | undefined;
    asset_id?: string | null | undefined;
    equipment?: string | undefined;
    phase?: "R" | "Y" | "B" | "Unmentioned" | undefined;
    fault_type?: string | undefined;
    glossary_correction?: {
        raw_phrase: string;
        normalized_phrase: string;
        region?: string | undefined;
    } | undefined;
}>;
export type UpdateTicketInput = z.infer<typeof UpdateTicketInputSchema>;
export declare const AcknowledgeTicketInputSchema: z.ZodObject<{
    eta_minutes: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    eta_minutes?: number | undefined;
}, {
    eta_minutes?: number | undefined;
}>;
export declare const SafetyEventSchema: z.ZodObject<{
    id: z.ZodString;
    raw_transcript: z.ZodString;
    matched_keyword: z.ZodString;
    match_type: z.ZodEnum<["exact", "fuzzy"]>;
    confidence_score: z.ZodNumber;
    lineman_id: z.ZodString;
    section_office: z.ZodString;
    gps_lat: z.ZodNullable<z.ZodNumber>;
    gps_lng: z.ZodNullable<z.ZodNumber>;
    created_at: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
    lineman_id: string;
    section_office: string;
    confidence_score: number;
    raw_transcript: string;
    gps_lat: number | null;
    gps_lng: number | null;
    created_at: string;
    matched_keyword: string;
    match_type: "exact" | "fuzzy";
}, {
    id: string;
    lineman_id: string;
    section_office: string;
    confidence_score: number;
    raw_transcript: string;
    gps_lat: number | null;
    gps_lng: number | null;
    created_at: string;
    matched_keyword: string;
    match_type: "exact" | "fuzzy";
}>;
export type SafetyEvent = z.infer<typeof SafetyEventSchema>;
export declare const CreateSafetyEventInputSchema: z.ZodObject<{
    raw_transcript: z.ZodString;
    matched_keyword: z.ZodString;
    match_type: z.ZodDefault<z.ZodEnum<["exact", "fuzzy"]>>;
    confidence_score: z.ZodDefault<z.ZodNumber>;
    gps_lat: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    gps_lng: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
}, "strip", z.ZodTypeAny, {
    confidence_score: number;
    raw_transcript: string;
    matched_keyword: string;
    match_type: "exact" | "fuzzy";
    gps_lat?: number | null | undefined;
    gps_lng?: number | null | undefined;
}, {
    raw_transcript: string;
    matched_keyword: string;
    confidence_score?: number | undefined;
    gps_lat?: number | null | undefined;
    gps_lng?: number | null | undefined;
    match_type?: "exact" | "fuzzy" | undefined;
}>;
export declare const CheckInStatusSchema: z.ZodEnum<["ok", "due", "missed", "sos"]>;
export type CheckInStatus = z.infer<typeof CheckInStatusSchema>;
export declare const CheckInTriggerSchema: z.ZodEnum<["periodic", "manual_sos", "fall_detected", "missed_timeout"]>;
export declare const CheckInSchema: z.ZodObject<{
    id: z.ZodString;
    lineman_id: z.ZodString;
    lineman_name: z.ZodString;
    section_office: z.ZodString;
    status: z.ZodEnum<["ok", "due", "missed", "sos"]>;
    trigger_type: z.ZodEnum<["periodic", "manual_sos", "fall_detected", "missed_timeout"]>;
    location: z.ZodString;
    gps_lat: z.ZodNullable<z.ZodNumber>;
    gps_lng: z.ZodNullable<z.ZodNumber>;
    notes: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    created_at: z.ZodString;
}, "strip", z.ZodTypeAny, {
    status: "ok" | "due" | "missed" | "sos";
    id: string;
    lineman_id: string;
    section_office: string;
    location: string;
    gps_lat: number | null;
    gps_lng: number | null;
    created_at: string;
    lineman_name: string;
    trigger_type: "periodic" | "manual_sos" | "fall_detected" | "missed_timeout";
    notes?: string | null | undefined;
}, {
    status: "ok" | "due" | "missed" | "sos";
    id: string;
    lineman_id: string;
    section_office: string;
    location: string;
    gps_lat: number | null;
    gps_lng: number | null;
    created_at: string;
    lineman_name: string;
    trigger_type: "periodic" | "manual_sos" | "fall_detected" | "missed_timeout";
    notes?: string | null | undefined;
}>;
export type CheckIn = z.infer<typeof CheckInSchema>;
export declare const CreateCheckInInputSchema: z.ZodObject<{
    location: z.ZodDefault<z.ZodString>;
    gps_lat: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    gps_lng: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    notes: z.ZodOptional<z.ZodString>;
    trigger_type: z.ZodOptional<z.ZodEnum<["periodic", "manual_sos", "fall_detected", "missed_timeout"]>>;
}, "strip", z.ZodTypeAny, {
    location: string;
    gps_lat?: number | null | undefined;
    gps_lng?: number | null | undefined;
    trigger_type?: "periodic" | "manual_sos" | "fall_detected" | "missed_timeout" | undefined;
    notes?: string | undefined;
}, {
    location?: string | undefined;
    gps_lat?: number | null | undefined;
    gps_lng?: number | null | undefined;
    trigger_type?: "periodic" | "manual_sos" | "fall_detected" | "missed_timeout" | undefined;
    notes?: string | undefined;
}>;
export declare const AssetSchema: z.ZodObject<{
    id: z.ZodString;
    code: z.ZodString;
    name: z.ZodString;
    asset_type: z.ZodEnum<["DT", "Feeder"]>;
    voltage: z.ZodEnum<["LT", "11kV", "HT"]>;
    section: z.ZodString;
    district: z.ZodString;
    lat: z.ZodNumber;
    lng: z.ZodNumber;
    keywords: z.ZodArray<z.ZodString, "many">;
}, "strip", z.ZodTypeAny, {
    code: string;
    id: string;
    name: string;
    asset_type: "DT" | "Feeder";
    voltage: "LT" | "11kV" | "HT";
    section: string;
    district: string;
    lat: number;
    lng: number;
    keywords: string[];
}, {
    code: string;
    id: string;
    name: string;
    asset_type: "DT" | "Feeder";
    voltage: "LT" | "11kV" | "HT";
    section: string;
    district: string;
    lat: number;
    lng: number;
    keywords: string[];
}>;
export type Asset = z.infer<typeof AssetSchema>;
export declare const GlossaryStatusSchema: z.ZodEnum<["pending", "approved", "rejected"]>;
export type GlossaryStatus = z.infer<typeof GlossaryStatusSchema>;
export declare const GlossaryEntrySchema: z.ZodObject<{
    id: z.ZodString;
    raw_phrase: z.ZodString;
    normalized_phrase: z.ZodString;
    region: z.ZodString;
    added_by: z.ZodString;
    status: z.ZodEnum<["pending", "approved", "rejected"]>;
    created_at: z.ZodString;
}, "strip", z.ZodTypeAny, {
    status: "pending" | "approved" | "rejected";
    id: string;
    created_at: string;
    raw_phrase: string;
    normalized_phrase: string;
    region: string;
    added_by: string;
}, {
    status: "pending" | "approved" | "rejected";
    id: string;
    created_at: string;
    raw_phrase: string;
    normalized_phrase: string;
    region: string;
    added_by: string;
}>;
export type GlossaryEntry = z.infer<typeof GlossaryEntrySchema>;
export declare const CreateGlossaryInputSchema: z.ZodObject<{
    raw_phrase: z.ZodString;
    normalized_phrase: z.ZodString;
    region: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    raw_phrase: string;
    normalized_phrase: string;
    region: string;
}, {
    raw_phrase: string;
    normalized_phrase: string;
    region?: string | undefined;
}>;
export declare const UpdateGlossaryInputSchema: z.ZodObject<{
    status: z.ZodEnum<["approved", "rejected"]>;
}, "strip", z.ZodTypeAny, {
    status: "approved" | "rejected";
}, {
    status: "approved" | "rejected";
}>;
export declare const AuditLogEntrySchema: z.ZodObject<{
    id: z.ZodNumber;
    entity: z.ZodString;
    entity_id: z.ZodString;
    action: z.ZodString;
    actor: z.ZodString;
    payload: z.ZodString;
    prev_hash: z.ZodString;
    hash: z.ZodString;
    created_at: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: number;
    created_at: string;
    entity: string;
    entity_id: string;
    action: string;
    actor: string;
    payload: string;
    prev_hash: string;
    hash: string;
}, {
    id: number;
    created_at: string;
    entity: string;
    entity_id: string;
    action: string;
    actor: string;
    payload: string;
    prev_hash: string;
    hash: string;
}>;
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;
export declare const KpiSummarySchema: z.ZodObject<{
    total: z.ZodNumber;
    pending: z.ZodNumber;
    needs_review: z.ZodNumber;
    offline_synced: z.ZodNumber;
    closed: z.ZodNumber;
    trend_7d: z.ZodArray<z.ZodObject<{
        date: z.ZodString;
        total: z.ZodNumber;
        p1: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        date: string;
        total: number;
        p1: number;
    }, {
        date: string;
        total: number;
        p1: number;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    pending: number;
    needs_review: number;
    offline_synced: number;
    closed: number;
    total: number;
    trend_7d: {
        date: string;
        total: number;
        p1: number;
    }[];
}, {
    pending: number;
    needs_review: number;
    offline_synced: number;
    closed: number;
    total: number;
    trend_7d: {
        date: string;
        total: number;
        p1: number;
    }[];
}>;
export type KpiSummary = z.infer<typeof KpiSummarySchema>;
export declare const LoginInputSchema: z.ZodObject<{
    user_id: z.ZodString;
    pin: z.ZodString;
}, "strip", z.ZodTypeAny, {
    user_id: string;
    pin: string;
}, {
    user_id: string;
    pin: string;
}>;
