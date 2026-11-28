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

const SENSITIVE_LOCATIONS: Array<{ keyword: string; label: string }> = [
  { keyword: 'hospital', label: 'hospital zone' },
  { keyword: 'clinic', label: 'medical clinic' },
  { keyword: 'school', label: 'school zone' },
  { keyword: 'college', label: 'college campus' },
  { keyword: 'main road', label: 'main road corridor' },
  { keyword: 'highway', label: 'highway crossing' },
  { keyword: 'bus stand', label: 'bus stand' },
  { keyword: 'railway', label: 'railway crossing' },
  { keyword: 'market', label: 'public market' },
  { keyword: 'junction', label: 'traffic junction' },
];

export function evaluateSeverity(input: TriageInput): TriageResult {
  const combined = `${input.fault_type} ${input.equipment} ${input.location} ${input.raw_transcript}`.toLowerCase();
  const faultLower = input.fault_type.toLowerCase();
  const equipLower = input.equipment.toLowerCase();

  const sensitiveHit = SENSITIVE_LOCATIONS.find((s) => combined.includes(s.keyword));

  // P1: Snapped overhead line / conductor snap
  if (faultLower.includes('snapped') || combined.includes('kambi arunth') || combined.includes('wire cut')) {
    if (sensitiveHit) {
      return {
        severity: 'P1',
        reason: `Snapped conductor near ${sensitiveHit.label} — immediate live hazard`,
      };
    }
    return {
      severity: 'P1',
      reason: 'Snapped overhead conductor — live electrocution hazard',
    };
  }

  // P1: DT Oil leakage (fire risk)
  if (faultLower.includes('oil leak') || combined.includes('oil leak')) {
    return {
      severity: 'P1',
      reason: 'Distribution transformer oil leakage — fire and asset failure risk',
    };
  }

  // P1: Fire, sparking, or pole collapse
  if (
    faultLower.includes('spark') ||
    faultLower.includes('fire') ||
    faultLower.includes('pole') ||
    combined.includes('thee') ||
    combined.includes('spark')
  ) {
    return {
      severity: 'P1',
      reason: 'Active sparking or structural pole hazard',
    };
  }

  // P1: Any confirmed fault near sensitive public zone
  if (sensitiveHit && input.fault_type !== 'Unmentioned') {
    return {
      severity: 'P1',
      reason: `Fault adjacent to ${sensitiveHit.label}`,
    };
  }

  // P2: Distribution transformer fault or 11kV / HT feeder outage
  if (
    faultLower.includes('transformer') ||
    equipLower.includes('transformer') ||
    equipLower.includes('11kv') ||
    equipLower.includes('feeder') ||
    equipLower.includes('ht') ||
    faultLower.includes('insulator') ||
    faultLower.includes('jumper')
  ) {
    return {
      severity: 'P2',
      reason: '11kV feeder or DT fault affecting downstream consumers',
    };
  }

  // P3: Blown fuse on rural/residential LT
  if (faultLower.includes('fuse') || equipLower.includes('lt') || combined.includes('rural')) {
    return {
      severity: 'P3',
      reason: 'Localized LT fuse or service-level interruption',
    };
  }

  return {
    severity: 'P2',
    reason: 'Distribution fault awaiting field verification',
  };
}

export function estimateAffectedConsumers(equipment: string, assetId?: string | null): number {
  const eq = equipment.toLowerCase();
  const id = (assetId || '').toLowerCase();
  if (eq.includes('feeder') || id.startsWith('fdr-')) return 420;
  if (eq.includes('transformer') || eq.includes('dt') || id.startsWith('dt-')) return 85;
  if (eq.includes('ht')) return 260;
  return 18;
}

export interface OutageCluster {
  key: string;
  label: string;
  ticketCount: number;
  estimatedConsumers: number;
  shortIds: string[];
}

export function detectOutageClusters(
  tickets: Array<{ short_id: string; asset_id: string | null; location: string; equipment: string; status: string }>
): OutageCluster[] {
  const open = tickets.filter((t) => t.status !== 'closed');
  const groups = new Map<string, typeof open>();

  for (const t of open) {
    const key = t.asset_id || (t.location !== 'Unmentioned' ? t.location.toLowerCase() : '');
    if (!key) continue;
    const list = groups.get(key) || [];
    list.push(t);
    groups.set(key, list);
  }

  const clusters: OutageCluster[] = [];
  for (const [key, list] of groups.entries()) {
    if (list.length >= 2) {
      clusters.push({
        key,
        label: list[0].asset_id ? `${list[0].asset_id} (${list[0].location})` : list[0].location,
        ticketCount: list.length,
        estimatedConsumers: estimateAffectedConsumers(list[0].equipment, list[0].asset_id),
        shortIds: list.map((x) => x.short_id),
      });
    }
  }
  return clusters;
}
