import type { Phase } from './schemas.js';
export interface GlossaryRule {
    raw: string;
    normalized: string;
    category: 'asr_repair' | 'fault' | 'equipment' | 'command';
}
export declare const BUILTIN_GLOSSARY: GlossaryRule[];
export interface DiffToken {
    text: string;
    changed: boolean;
    original?: string;
}
export interface ParsedUtterance {
    raw_transcript: string;
    normalized_transcript: string;
    location: string;
    equipment: string;
    phase: Phase;
    fault_type: string;
    voltage: string;
    diffTokens: DiffToken[];
}
export interface VoiceCommandIntent {
    type: 'confirm' | 'cancel' | 'repeat' | 'update_phase' | 'close_ticket' | 'checkin_ok' | 'query_status' | 'none';
    phase?: Phase;
    ticketNumber?: string;
}
export declare function detectVoiceCommand(text: string): VoiceCommandIntent;
export declare function repairTranscript(raw: string, extraGlossary?: Array<{
    raw_phrase: string;
    normalized_phrase: string;
}>): {
    normalized: string;
    diffTokens: DiffToken[];
};
export declare function parseUtterance(rawTranscript: string, extraGlossary?: Array<{
    raw_phrase: string;
    normalized_phrase: string;
}>): ParsedUtterance;
export declare function expandAcronymsForTts(text: string): string;
