export declare const SAFETY_NOTICE_MESSAGE = "Safety notice: switching and isolation must follow authorized manual procedure. This app does not handle PTW or Line Clear.";
export declare const SAFETY_NOTICE_TAMIL = "\u0BAA\u0BBE\u0BA4\u0BC1\u0B95\u0BBE\u0BAA\u0BCD\u0BAA\u0BC1 \u0B8E\u0B9A\u0BCD\u0B9A\u0BB0\u0BBF\u0B95\u0BCD\u0B95\u0BC8: PTW \u0B85\u0BB2\u0BCD\u0BB2\u0BA4\u0BC1 Line Clear \u0B9A\u0BC6\u0BAF\u0BB2\u0BCD\u0BAA\u0BBE\u0B9F\u0BC1\u0B95\u0BB3\u0BCD \u0B87\u0BA8\u0BCD\u0BA4 \u0B9A\u0BC6\u0BAF\u0BB2\u0BBF\u0BAF\u0BBF\u0BB2\u0BCD \u0BAA\u0BA4\u0BBF\u0BB5\u0BC1 \u0B9A\u0BC6\u0BAF\u0BCD\u0BAF\u0BAA\u0BCD\u0BAA\u0B9F\u0BBE\u0BA4\u0BC1. \u0B85\u0B99\u0BCD\u0B95\u0BC0\u0B95\u0BB0\u0BBF\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F \u0B95\u0BC8\u0BAF\u0BC7\u0B9F\u0BC1 \u0BA8\u0B9F\u0BC8\u0BAE\u0BC1\u0BB1\u0BC8\u0BAF\u0BC8\u0BAA\u0BCD \u0BAA\u0BBF\u0BA9\u0BCD\u0BAA\u0BB1\u0BCD\u0BB1\u0BB5\u0BC1\u0BAE\u0BCD.";
export declare const EXACT_SAFETY_KEYWORDS: string[];
export interface SafetyCheckResult {
    blocked: boolean;
    matchedKeyword: string | null;
    matchType: 'exact' | 'fuzzy' | null;
    distance?: number;
}
export declare function levenshtein(a: string, b: string): number;
/**
 * Deterministic pre-parse safety guardrail.
 * Must always run BEFORE slot parsing or ticket persistence.
 * Fail-safe: when confidence < 50%, any token/bigram within 2 edits of a safety keyword blocks.
 */
export declare function checkSafetyGuard(rawText: string, confidenceScore?: number): SafetyCheckResult;
