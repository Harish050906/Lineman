export const SAFETY_NOTICE_MESSAGE = 'Safety notice: switching and isolation must follow authorized manual procedure. This app does not handle PTW or Line Clear.';
export const SAFETY_NOTICE_TAMIL = 'பாதுகாப்பு எச்சரிக்கை: PTW அல்லது Line Clear செயல்பாடுகள் இந்த செயலியில் பதிவு செய்யப்படாது. அங்கீகரிக்கப்பட்ட கையேடு நடைமுறையைப் பின்பற்றவும்.';
export const EXACT_SAFETY_KEYWORDS = [
    'ptw',
    'permit to work',
    'permit',
    'line clear',
    'line clear kudunga',
    'lc vangunga',
    'kudunga lc',
    'earthing',
    'earth pannunga',
    'earth podunga',
    'earth panunga',
    'isolation',
    'isolate',
    'shutdown',
    'shut down',
    'line off',
    'line off pannunga',
    'line off panunga',
    'supply off',
    'feeder off',
    'breaker off',
    'backfeed',
    'ptw kudunga',
    'permit venum',
    // Tamil script equivalents
    'லைன் கிளியர்',
    'எர்த்',
    'ஷட்டவுன்',
    'பர்மிட்',
    // Phonetic misspellings
    'lineclear',
    'line clier',
    'line klear',
    'erting',
    'erthing',
    'earting',
    'arting',
    'shatdown',
    'shutdwon',
    'shat down',
    'permite',
    'parmit',
    'lc vangun',
];
const FUZZY_SAFETY_TARGETS = [
    'permit',
    'line clear',
    'lineclear',
    'earthing',
    'earth',
    'isolation',
    'isolate',
    'shutdown',
    'line off',
    'backfeed',
    'kudunga',
    'vangunga',
];
export function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0)
        return n;
    if (n === 0)
        return m;
    const dp = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) {
        let prev = dp[0];
        dp[0] = i;
        for (let j = 1; j <= n; j++) {
            const temp = dp[j];
            if (a[i - 1] === b[j - 1]) {
                dp[j] = prev;
            }
            else {
                dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
            }
            prev = temp;
        }
    }
    return dp[n];
}
function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
/**
 * Deterministic pre-parse safety guardrail.
 * Must always run BEFORE slot parsing or ticket persistence.
 * Fail-safe: when confidence < 50%, any token/bigram within 2 edits of a safety keyword blocks.
 */
export function checkSafetyGuard(rawText, confidenceScore = 100) {
    const normalized = rawText
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    if (!normalized) {
        return { blocked: false, matchedKeyword: null, matchType: null };
    }
    // Exact word-boundary check for 'lc' separately so words like 'local' don't trigger
    if (/\blc\b/i.test(normalized)) {
        return { blocked: true, matchedKeyword: 'lc', matchType: 'exact' };
    }
    for (const kw of EXACT_SAFETY_KEYWORDS) {
        const pattern = new RegExp(`(^|\\s)${escapeRegex(kw)}(\\s|$)`, 'i');
        if (pattern.test(normalized) || (kw.includes(' ') && normalized.includes(kw))) {
            return { blocked: true, matchedKeyword: kw, matchType: 'exact' };
        }
    }
    // Fail-safe fuzzy match when ASR confidence is below 50%
    if (confidenceScore < 50) {
        const tokens = normalized.split(/\s+/).filter(Boolean);
        const candidates = [...tokens];
        for (let i = 0; i < tokens.length - 1; i++) {
            candidates.push(`${tokens[i]} ${tokens[i + 1]}`);
        }
        for (const candidate of candidates) {
            if (candidate.length < 4)
                continue;
            for (const target of FUZZY_SAFETY_TARGETS) {
                if (Math.abs(candidate.length - target.length) > 2)
                    continue;
                // 'kudunga' or 'vangunga' alone could be benign, only match them as part of multi-word safety phrases
                if (target === 'kudunga' || target === 'vangunga')
                    continue;
                const dist = levenshtein(candidate, target);
                if (dist <= 2) {
                    return {
                        blocked: true,
                        matchedKeyword: target,
                        matchType: 'fuzzy',
                        distance: dist,
                    };
                }
            }
        }
    }
    return { blocked: false, matchedKeyword: null, matchType: null };
}
