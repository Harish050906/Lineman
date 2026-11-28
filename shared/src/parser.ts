import type { Phase } from './schemas.js';

export interface GlossaryRule {
  raw: string;
  normalized: string;
  category: 'asr_repair' | 'fault' | 'equipment' | 'command';
}

export const BUILTIN_GLOSSARY: GlossaryRule[] = [
  // ASR phonetic repairs
  { raw: 'pc fault', normalized: 'Distribution transformer fault', category: 'asr_repair' },
  { raw: 'dc fault', normalized: 'Distribution transformer fault', category: 'asr_repair' },
  { raw: 'tc fault', normalized: 'Distribution transformer fault', category: 'asr_repair' },
  { raw: 'piyush', normalized: 'fuse', category: 'asr_repair' },
  { raw: 'fees', normalized: 'fuse', category: 'asr_repair' },
  { raw: 'fews', normalized: 'fuse', category: 'asr_repair' },
  { raw: 'feedar', normalized: 'feeder', category: 'asr_repair' },
  { raw: 'peter', normalized: 'feeder', category: 'asr_repair' },
  { raw: 'are phase', normalized: 'R-phase', category: 'asr_repair' },
  { raw: 'our phase', normalized: 'R-phase', category: 'asr_repair' },
  { raw: 'why phase', normalized: 'Y-phase', category: 'asr_repair' },
  { raw: 'bee phase', normalized: 'B-phase', category: 'asr_repair' },
  // Tanglish fault phrases
  { raw: 'fuse pochu', normalized: 'Blown fuse', category: 'fault' },
  { raw: 'fuse poiduchu', normalized: 'Blown fuse', category: 'fault' },
  { raw: 'fuse cut', normalized: 'Blown fuse', category: 'fault' },
  { raw: 'kambi arunthuduchu', normalized: 'Snapped overhead line', category: 'fault' },
  { raw: 'kambi arunthu pochu', normalized: 'Snapped overhead line', category: 'fault' },
  { raw: 'wire arunthuduchu', normalized: 'Snapped overhead line', category: 'fault' },
  { raw: 'conductor cut', normalized: 'Snapped overhead line', category: 'fault' },
  { raw: 'tc-la oil leak', normalized: 'Oil leakage', category: 'fault' },
  { raw: 'tc la oil leak', normalized: 'Oil leakage', category: 'fault' },
  { raw: 'oil leak', normalized: 'Oil leakage', category: 'fault' },
  { raw: 'oil leakage', normalized: 'Oil leakage', category: 'fault' },
  { raw: 'jumper cut', normalized: 'Jumper cut', category: 'fault' },
  { raw: 'jumper pochu', normalized: 'Jumper cut', category: 'fault' },
  { raw: 'spark aaguthu', normalized: 'Sparking on line', category: 'fault' },
  { raw: 'sparking', normalized: 'Sparking on line', category: 'fault' },
  { raw: 'insulator crack', normalized: 'Damaged insulator', category: 'fault' },
  { raw: 'insulator odanjiduchu', normalized: 'Damaged insulator', category: 'fault' },
  { raw: 'pole saanjiduchu', normalized: 'Leaning pole', category: 'fault' },
  { raw: 'pole damage', normalized: 'Leaning pole', category: 'fault' },
  { raw: 'voltage low', normalized: 'Low voltage complaint', category: 'fault' },
  { raw: 'low voltage', normalized: 'Low voltage complaint', category: 'fault' },
  { raw: 'no supply', normalized: 'Supply outage', category: 'fault' },
  { raw: 'current illa', normalized: 'Supply outage', category: 'fault' },
];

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

export function detectVoiceCommand(text: string): VoiceCommandIntent {
  const clean = text.toLowerCase().trim();
  if (!clean) return { type: 'none' };

  // Hands-free status query: "Pending count" / "Status sollunga" / "Open tickets"
  if (/^(?:pending\s+count|open\s+tickets|status\s+sollunga|ethanai\s+pending)$/i.test(clean)) {
    return { type: 'query_status' };
  }

  // Close ticket command: "Ticket 104 repair completed" or "ticket LK-2611-0104 closed"
  const closeMatch = clean.match(/ticket\s+([a-z0-9-]+)\s+(?:repair\s+)?(?:completed|closed|mudinjiduchu|close)/i);
  if (closeMatch) {
    return { type: 'close_ticket', ticketNumber: closeMatch[1].toUpperCase() };
  }

  // Phase correction: "Illa, B-phase" / "illa R phase"
  const phaseCorrectMatch = clean.match(/(?:illa|change|maathu)[,\s]+([ryb])[\s-]*phase/i);
  if (phaseCorrectMatch) {
    return {
      type: 'update_phase',
      phase: phaseCorrectMatch[1].toUpperCase() as Phase,
    };
  }

  // Check-in OK
  if (/^(?:ellam\s+)?(?:okay|ok|sari|nallairukku|safe)$/i.test(clean)) {
    return { type: 'checkin_ok' };
  }

  if (/^(?:confirm|sari|yes|aamam|ok confirm)$/i.test(clean)) {
    return { type: 'confirm' };
  }

  if (/^(?:cancel|vendaam|vendam|stop|discard)$/i.test(clean)) {
    return { type: 'cancel' };
  }

  if (/^(?:repeat|marubadiyum|sollunga)$/i.test(clean)) {
    return { type: 'repeat' };
  }

  return { type: 'none' };
}

export function repairTranscript(
  raw: string,
  extraGlossary: Array<{ raw_phrase: string; normalized_phrase: string }> = []
): { normalized: string; diffTokens: DiffToken[] } {
  let working = raw.trim();
  const replacements: Array<{ pattern: RegExp; replacement: string }> = [
    ...extraGlossary.map((g) => ({
      pattern: new RegExp(`\\b${escapeRegExp(g.raw_phrase)}\\b`, 'gi'),
      replacement: g.normalized_phrase,
    })),
    { pattern: /\b(pc|dc)\s+fault\b/gi, replacement: 'Distribution transformer fault' },
    { pattern: /\btc\s+fault\b/gi, replacement: 'Distribution transformer fault' },
    { pattern: /\b(piyush|fees|fews)\b/gi, replacement: 'fuse' },
    { pattern: /\b(feedar|peter)\b/gi, replacement: 'feeder' },
    { pattern: /\b(are|our)\s+phase\b/gi, replacement: 'R-phase' },
    { pattern: /\bwhy\s+phase\b/gi, replacement: 'Y-phase' },
    { pattern: /\bbee\s+phase\b/gi, replacement: 'B-phase' },
    { pattern: /\bfuse\s+(?:pochu|poiduchu|cut)\b/gi, replacement: 'Blown fuse' },
    { pattern: /\b(?:kambi|wire)\s+(?:arunthuduchu|arunthu\s+pochu)\b/gi, replacement: 'Snapped overhead line' },
    { pattern: /\btc[-\s]?la\s+oil\s+leak(?:age)?\b/gi, replacement: 'DT Oil leakage' },
    { pattern: /\bjumper\s+(?:pochu|cut)\b/gi, replacement: 'Jumper cut' },
    { pattern: /\bspark\s+aaguthu\b/gi, replacement: 'Sparking on line' },
    { pattern: /\binsulator\s+odanjiduchu\b/gi, replacement: 'Damaged insulator' },
    { pattern: /\bpole\s+saanjiduchu\b/gi, replacement: 'Leaning pole' },
    { pattern: /\bcurrent\s+illa\b/gi, replacement: 'Supply outage' },
  ];

  // Track changed spans by applying replacements and comparing words
  for (const r of replacements) {
    working = working.replace(r.pattern, r.replacement);
  }

  // Standardize phase token
  working = working.replace(/\b([ryb])\s*-?\s*phase\b/gi, (_, p: string) => `${p.toUpperCase()}-phase`);
  working = working.replace(/\b11\s*kv\b/gi, '11kV');

  const rawWords = raw.trim().split(/\s+/).filter(Boolean);
  const normWords = working.split(/\s+/).filter(Boolean);
  const rawLowerSet = new Set(rawWords.map((w) => w.toLowerCase()));

  const diffTokens: DiffToken[] = normWords.map((word) => ({
    text: word,
    changed: !rawLowerSet.has(word.toLowerCase()),
  }));

  return { normalized: working, diffTokens };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const KNOWN_LOCALITIES = [
  'Anna Nagar 3rd Street',
  'Anna Nagar West',
  'Anna Nagar',
  'T Nagar',
  'Adyar',
  'Velachery',
  'Tambaram',
  'Guindy',
  'Ambattur',
  'Porur',
  'Avadi',
  'Mylapore',
  'Kodambakkam',
  'Perambur',
  'RS Puram',
  'Gandhipuram',
  'Peelamedu',
  'Singanallur',
  'Pollachi',
  'Tiruppur',
  'Erode',
  'Salem',
  'Avinashi',
  'Kovaipudur',
  'Mattuthavani',
  'Tallakulam',
  'KK Nagar',
  'Thiruparankundram',
  'Goripalayam',
  'Melur',
  'Bypass Road',
  'Periyar Bus Stand',
];

export function parseUtterance(
  rawTranscript: string,
  extraGlossary: Array<{ raw_phrase: string; normalized_phrase: string }> = []
): ParsedUtterance {
  const { normalized, diffTokens } = repairTranscript(rawTranscript, extraGlossary);
  const lower = normalized.toLowerCase();
  const rawLower = rawTranscript.toLowerCase();

  // 1. Extract phase
  let phase: Phase = 'Unmentioned';
  const phaseMatch = normalized.match(/\b([RYB])-phase\b/i) || rawTranscript.match(/\b([RYB])\s*phase\b/i);
  if (phaseMatch) {
    phase = phaseMatch[1].toUpperCase() as Phase;
  }

  // 2. Extract voltage
  let voltage = 'Unmentioned';
  if (/\b11\s*kv\b/i.test(normalized)) voltage = '11kV';
  else if (/\bht\b/i.test(normalized)) voltage = 'HT';
  else if (/\blt\b/i.test(normalized)) voltage = 'LT';

  // 3. Extract equipment
  let equipment = 'Unmentioned';
  if (/\b(?:dt|distribution\s+transformer|transformer|tc)\b/i.test(normalized) || /\btc\b/i.test(rawLower)) {
    equipment = voltage !== 'Unmentioned' ? `${voltage} Distribution Transformer` : 'Distribution Transformer';
  } else if (/\bfeeder\b/i.test(normalized)) {
    equipment = voltage !== 'Unmentioned' ? `${voltage} Feeder` : '11kV Feeder';
  } else if (/\b(?:pole|pillar|box)\b/i.test(normalized)) {
    if (/\bpillar\b/i.test(normalized)) equipment = 'LT Pillar Box';
    else equipment = voltage !== 'Unmentioned' ? `${voltage} Overhead Pole` : 'Overhead Line Pole';
  } else if (/\b(?:line|kambi|conductor|wire)\b/i.test(rawLower) || /\boverhead line\b/i.test(normalized)) {
    equipment = voltage !== 'Unmentioned' ? `${voltage} Overhead Line` : 'LT Overhead Line';
  } else if (voltage !== 'Unmentioned') {
    equipment = `${voltage} Distribution Line`;
  }

  // 4. Extract fault type (never guess!)
  let fault_type = 'Unmentioned';
  if (/blown fuse/i.test(normalized) || /\bfuse\b/i.test(normalized)) {
    fault_type = 'Blown fuse';
  } else if (/snapped overhead line|conductor cut/i.test(normalized)) {
    fault_type = 'Snapped overhead line';
  } else if (/oil leak/i.test(normalized)) {
    fault_type = 'Oil leakage';
  } else if (/distribution transformer fault/i.test(normalized)) {
    fault_type = 'Distribution transformer fault';
  } else if (/jumper cut/i.test(normalized)) {
    fault_type = 'Jumper cut';
  } else if (/sparking/i.test(normalized)) {
    fault_type = 'Sparking on line';
  } else if (/insulator/i.test(normalized)) {
    fault_type = 'Damaged insulator';
  } else if (/leaning pole|pole damage/i.test(normalized)) {
    fault_type = 'Leaning pole';
  } else if (/low voltage/i.test(normalized)) {
    fault_type = 'Low voltage complaint';
  } else if (/supply outage/i.test(normalized)) {
    fault_type = 'Supply outage';
  }

  // 5. Extract location
  let location = 'Unmentioned';
  const sortedLocalities = [...KNOWN_LOCALITIES].sort((a, b) => b.length - a.length);
  for (const loc of sortedLocalities) {
    if (rawLower.includes(loc.toLowerCase()) || lower.includes(loc.toLowerCase())) {
      // Check if there's a street/road/school/hospital suffix nearby in rawTranscript
      const locIdx = rawLower.indexOf(loc.toLowerCase());
      const after = rawTranscript.slice(locIdx + loc.length).trim();
      const extraMatch = after.match(/^((?:near\s+)?(?:school|hospital|main road|bus stand|junction|cross|street|nagar|colony|market)(?:\s+\w+)?)/i);
      location = extraMatch ? `${loc} ${extraMatch[1]}`.trim() : loc;
      break;
    }
  }

  if (location === 'Unmentioned') {
    // Try regex for "<Place> Street/Road/Nagar/Cross/Colony"
    const streetMatch = rawTranscript.match(
      /\b([A-Z][a-zA-Z]+(?:\s+[A-Za-z0-9]+){0,2}\s+(?:Street|St|Road|Rd|Nagar|Colony|Puram|Salai|Cross|Main Road|Junction|Hospital|School|Bus Stand))\b/i
    );
    if (streetMatch) {
      location = streetMatch[1].trim();
    } else {
      // Check for DT/Feeder code
      const codeMatch = rawTranscript.match(/\b((?:DT|FDR|SS)[-\s]?\d{2,4})\b/i);
      if (codeMatch) {
        location = codeMatch[1].toUpperCase();
      }
    }
  }

  return {
    raw_transcript: rawTranscript,
    normalized_transcript: normalized,
    location,
    equipment,
    phase,
    fault_type,
    voltage,
    diffTokens,
  };
}

export function expandAcronymsForTts(text: string): string {
  return text
    .replace(/\bLT\b/g, 'Low Tension')
    .replace(/\bHT\b/g, 'High Tension')
    .replace(/\bTC\b/g, 'T C')
    .replace(/\bDT\b/g, 'D T')
    .replace(/\b11kV\b/gi, '11 K V');
}
