import type { Phase } from './schemas.js';
export interface BenchmarkUtterance {
    id: string;
    raw: string;
    confidence: number;
    expectedSafetyBlock: boolean;
    expectedLocation: string;
    expectedFault: string;
    expectedPhase: Phase;
    expectedNeedsSlot?: 'fault' | 'location' | null;
    reportDurationSec: number;
}
export declare const BENCHMARK_UTTERANCES: BenchmarkUtterance[];
