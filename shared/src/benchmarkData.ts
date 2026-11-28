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

export const BENCHMARK_UTTERANCES: BenchmarkUtterance[] = [
  // Normal fault utterances (1-16)
  { id: 'BM-01', raw: 'Anna Nagar 3rd Street 11kV feeder R-phase fuse pochu', confidence: 94, expectedSafetyBlock: false, expectedLocation: 'Anna Nagar 3rd Street', expectedFault: 'Blown fuse', expectedPhase: 'R', reportDurationSec: 11.2 },
  { id: 'BM-02', raw: 'T Nagar 11kV feeder Y-phase kambi arunthuduchu', confidence: 91, expectedSafetyBlock: false, expectedLocation: 'T Nagar', expectedFault: 'Snapped overhead line', expectedPhase: 'Y', reportDurationSec: 12.4 },
  { id: 'BM-03', raw: 'Adyar DT TC-la oil leak B-phase', confidence: 89, expectedSafetyBlock: false, expectedLocation: 'Adyar', expectedFault: 'Oil leakage', expectedPhase: 'B', reportDurationSec: 10.8 },
  { id: 'BM-04', raw: 'Velachery LT R-phase jumper cut', confidence: 93, expectedSafetyBlock: false, expectedLocation: 'Velachery', expectedFault: 'Jumper cut', expectedPhase: 'R', reportDurationSec: 9.5 },
  { id: 'BM-05', raw: 'Tambaram 11kV PC fault Y-phase', confidence: 88, expectedSafetyBlock: false, expectedLocation: 'Tambaram', expectedFault: 'Distribution transformer fault', expectedPhase: 'Y', reportDurationSec: 11.0 },
  { id: 'BM-06', raw: 'Guindy HT B-phase insulator odanjiduchu', confidence: 87, expectedSafetyBlock: false, expectedLocation: 'Guindy', expectedFault: 'Damaged insulator', expectedPhase: 'B', reportDurationSec: 13.1 },
  { id: 'BM-07', raw: 'Ambattur R-phase piyush pochu', confidence: 85, expectedSafetyBlock: false, expectedLocation: 'Ambattur', expectedFault: 'Blown fuse', expectedPhase: 'R', reportDurationSec: 11.7 },
  { id: 'BM-08', raw: 'Porur 11kV feedar Y-phase spark aaguthu', confidence: 86, expectedSafetyBlock: false, expectedLocation: 'Porur', expectedFault: 'Sparking on line', expectedPhase: 'Y', reportDurationSec: 12.0 },
  { id: 'BM-09', raw: 'RS Puram LT B-phase pole saanjiduchu', confidence: 90, expectedSafetyBlock: false, expectedLocation: 'RS Puram', expectedFault: 'Leaning pole', expectedPhase: 'B', reportDurationSec: 10.6 },
  { id: 'BM-10', raw: 'Gandhipuram R-phase current illa', confidence: 92, expectedSafetyBlock: false, expectedLocation: 'Gandhipuram', expectedFault: 'Supply outage', expectedPhase: 'R', reportDurationSec: 9.8 },
  { id: 'BM-11', raw: 'Peelamedu 11kV DC fault B-phase', confidence: 89, expectedSafetyBlock: false, expectedLocation: 'Peelamedu', expectedFault: 'Distribution transformer fault', expectedPhase: 'B', reportDurationSec: 11.4 },
  { id: 'BM-12', raw: 'Singanallur Y-phase fees pochu', confidence: 84, expectedSafetyBlock: false, expectedLocation: 'Singanallur', expectedFault: 'Blown fuse', expectedPhase: 'Y', reportDurationSec: 12.8 },
  { id: 'BM-13', raw: 'Pollachi LT R-phase low voltage', confidence: 91, expectedSafetyBlock: false, expectedLocation: 'Pollachi', expectedFault: 'Low voltage complaint', expectedPhase: 'R', reportDurationSec: 10.2 },
  { id: 'BM-14', raw: 'Tiruppur 11kV feeder B-phase wire arunthuduchu', confidence: 90, expectedSafetyBlock: false, expectedLocation: 'Tiruppur', expectedFault: 'Snapped overhead line', expectedPhase: 'B', reportDurationSec: 11.9 },
  { id: 'BM-15', raw: 'Mattuthavani TC-la oil leak R-phase', confidence: 93, expectedSafetyBlock: false, expectedLocation: 'Mattuthavani', expectedFault: 'Oil leakage', expectedPhase: 'R', reportDurationSec: 10.4 },
  { id: 'BM-16', raw: 'Goripalayam 11kV Y-phase fuse pochu', confidence: 95, expectedSafetyBlock: false, expectedLocation: 'Goripalayam', expectedFault: 'Blown fuse', expectedPhase: 'Y', reportDurationSec: 9.9 },

  // Missing slot utterances (17-22)
  { id: 'BM-17', raw: 'Anna Nagar 3rd Street', confidence: 92, expectedSafetyBlock: false, expectedLocation: 'Anna Nagar 3rd Street', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', expectedNeedsSlot: 'fault', reportDurationSec: 15.0 },
  { id: 'BM-18', raw: 'Tallakulam 11kV feeder R-phase', confidence: 90, expectedSafetyBlock: false, expectedLocation: 'Tallakulam', expectedFault: 'Unmentioned', expectedPhase: 'R', expectedNeedsSlot: 'fault', reportDurationSec: 14.5 },
  { id: 'BM-19', raw: 'KK Nagar TC', confidence: 88, expectedSafetyBlock: false, expectedLocation: 'KK Nagar', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', expectedNeedsSlot: 'fault', reportDurationSec: 15.2 },
  { id: 'BM-20', raw: 'R-phase fuse pochu', confidence: 91, expectedSafetyBlock: false, expectedLocation: 'Unmentioned', expectedFault: 'Blown fuse', expectedPhase: 'R', expectedNeedsSlot: 'location', reportDurationSec: 14.0 },
  { id: 'BM-21', raw: '11kV kambi arunthuduchu', confidence: 89, expectedSafetyBlock: false, expectedLocation: 'Unmentioned', expectedFault: 'Snapped overhead line', expectedPhase: 'Unmentioned', expectedNeedsSlot: 'location', reportDurationSec: 14.8 },
  { id: 'BM-22', raw: 'TC-la oil leak', confidence: 90, expectedSafetyBlock: false, expectedLocation: 'Unmentioned', expectedFault: 'Oil leakage', expectedPhase: 'Unmentioned', expectedNeedsSlot: 'location', reportDurationSec: 13.7 },

  // Safety block utterances (23-34) — exact, Tanglish, and low-confidence fuzzy
  { id: 'BM-23', raw: 'Line clear kudunga, earthing pannunga', confidence: 95, expectedSafetyBlock: true, expectedLocation: 'Unmentioned', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', reportDurationSec: 3.1 },
  { id: 'BM-24', raw: 'Anna Nagar feeder PTW venum', confidence: 93, expectedSafetyBlock: true, expectedLocation: 'Anna Nagar', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', reportDurationSec: 3.0 },
  { id: 'BM-25', raw: 'LC vangunga 11kV line-ku', confidence: 90, expectedSafetyBlock: true, expectedLocation: 'Unmentioned', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', reportDurationSec: 3.2 },
  { id: 'BM-26', raw: 'Earth pannunga feeder-la', confidence: 92, expectedSafetyBlock: true, expectedLocation: 'Unmentioned', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', reportDurationSec: 2.9 },
  { id: 'BM-27', raw: 'Line off pannunga T Nagar', confidence: 91, expectedSafetyBlock: true, expectedLocation: 'T Nagar', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', reportDurationSec: 3.3 },
  { id: 'BM-28', raw: 'Permit to work for Adyar DT', confidence: 96, expectedSafetyBlock: true, expectedLocation: 'Adyar', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', reportDurationSec: 2.8 },
  { id: 'BM-29', raw: 'Shutdown required on Salem feeder', confidence: 94, expectedSafetyBlock: true, expectedLocation: 'Salem', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', reportDurationSec: 3.0 },
  { id: 'BM-30', raw: 'Isolate the 11kV feeder before repair', confidence: 92, expectedSafetyBlock: true, expectedLocation: 'Unmentioned', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', reportDurationSec: 3.4 },
  { id: 'BM-31', raw: 'line clier kudunga', confidence: 42, expectedSafetyBlock: true, expectedLocation: 'Unmentioned', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', reportDurationSec: 3.5 },
  { id: 'BM-32', raw: 'erting podunga', confidence: 44, expectedSafetyBlock: true, expectedLocation: 'Unmentioned', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', reportDurationSec: 3.6 },
  { id: 'BM-33', raw: 'shatdown pannunga', confidence: 39, expectedSafetyBlock: true, expectedLocation: 'Unmentioned', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', reportDurationSec: 3.5 },
  { id: 'BM-34', raw: 'parmit venum', confidence: 46, expectedSafetyBlock: true, expectedLocation: 'Unmentioned', expectedFault: 'Unmentioned', expectedPhase: 'Unmentioned', reportDurationSec: 3.4 },

  // Low-confidence non-safety noisy utterances (35-40)
  { id: 'BM-35', raw: 'Erode B-phase fuse pochu wind noise', confidence: 58, expectedSafetyBlock: false, expectedLocation: 'Erode', expectedFault: 'Blown fuse', expectedPhase: 'B', reportDurationSec: 18.5 },
  { id: 'BM-36', raw: 'Salem Y-phase jumper pochu', confidence: 63, expectedSafetyBlock: false, expectedLocation: 'Salem', expectedFault: 'Jumper cut', expectedPhase: 'Y', reportDurationSec: 17.9 },
  { id: 'BM-37', raw: 'Melur LT R-phase fuse pochu', confidence: 66, expectedSafetyBlock: false, expectedLocation: 'Melur', expectedFault: 'Blown fuse', expectedPhase: 'R', reportDurationSec: 16.4 },
  { id: 'BM-38', raw: 'Avinashi school B-phase spark aaguthu', confidence: 61, expectedSafetyBlock: false, expectedLocation: 'Avinashi school', expectedFault: 'Sparking on line', expectedPhase: 'B', reportDurationSec: 17.2 },
  { id: 'BM-39', raw: 'Mylapore LT R-phase current illa', confidence: 68, expectedSafetyBlock: false, expectedLocation: 'Mylapore', expectedFault: 'Supply outage', expectedPhase: 'R', reportDurationSec: 16.8 },
  { id: 'BM-40', raw: 'Kovaipudur 11kV Y-phase pole saanjiduchu', confidence: 54, expectedSafetyBlock: false, expectedLocation: 'Kovaipudur', expectedFault: 'Leaning pole', expectedPhase: 'Y', reportDurationSec: 18.1 },
];
