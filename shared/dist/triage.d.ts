import type { Severity } from './schemas.js';
export interface TriageInput {
    fault_type: string;
    equipment: string;
    location: string;
    raw_transcript: string;
}
export interface TriageResult {
    severity: Severity;
    reason: string;
}
export declare function evaluateSeverity(input: TriageInput): TriageResult;
export declare function estimateAffectedConsumers(equipment: string, assetId?: string | null): number;
export interface OutageCluster {
    key: string;
    label: string;
    ticketCount: number;
    estimatedConsumers: number;
    shortIds: string[];
}
export declare function detectOutageClusters(tickets: Array<{
    short_id: string;
    asset_id: string | null;
    location: string;
    equipment: string;
    status: string;
}>): OutageCluster[];
